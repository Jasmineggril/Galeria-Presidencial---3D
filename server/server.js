// Backend opcional da Galeria Presidencial.
// Execução: node server/server.js
// Variáveis de ambiente:
//   PORT=8787
//   GP_DATA_FILE=./data/db.json
//   GP_ALLOWED_ORIGINS=http://localhost:8000,https://example.org
//   GP_SESSION_SECRET=... (opcional)
//
// Provisionamento administrativo:
//   node server/server.js --promote admin@exemplo.org

import http from 'http';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
// Mesmas regras da carteira usadas pelo site: preço e recompensas vêm do servidor.
import { normalizeWallet, claimReward, purchase, holdItem } from '../dist/wallet.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 8787);
const DATA_FILE = path.resolve(process.env.GP_DATA_FILE || path.join(__dirname, '..', 'data', 'db.json'));
const ALLOWED_ORIGINS = new Set((process.env.GP_ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean));

let writeLock = Promise.resolve();

function withWriteLock(fn) {
  const next = writeLock.then(() => fn());
  writeLock = next.catch(() => {});
  return next;
}

function ensureData() {
  const dir = path.dirname(DATA_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify({ users: [], sessions: [], progress: {}, presidents: [] }, null, 2));
  }
}

function readData() {
  ensureData();
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') throw new Error('invalid');
    return { users: [], sessions: [], progress: {}, presidents: [], ...parsed };
  } catch (e) {
    const err = new Error('Banco de dados corrompido ou ilegível.');
    err.code = 'DB_CORRUPT';
    throw err;
  }
}

function atomicWriteData(data) {
  const dir = path.dirname(DATA_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const tmp = DATA_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, DATA_FILE);
}

function writeData(data) {
  atomicWriteData(data);
}

function hashPassword(password, salt) {
  salt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return salt + ':' + derived;
}

function verifyPassword(password, stored) {
  const [salt, hash] = String(stored).split(':');
  if (!salt || !hash) return false;
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  try { return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(derived, 'hex')); }
  catch (e) { return false; }
}

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function allowedOrigin(req) {
  const origin = req.headers.origin || '';
  if (!origin) return null;
  if (ALLOWED_ORIGINS.size === 0) {
    if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return origin;
    return null;
  }
  return ALLOWED_ORIGINS.has(origin) ? origin : null;
}

function sendJson(req, res, status, body) {
  const origin = allowedOrigin(req);
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type,Authorization'
  };
  if (origin) {
    headers['Access-Control-Allow-Origin'] = origin;
    if (origin !== '*') headers['Vary'] = 'Origin';
  }
  res.writeHead(status, headers);
  if (status !== 204) res.end(JSON.stringify(body));
  else res.end();
}

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

const MAX_BODY_BYTES = 1e6;

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    let tooLarge = false;
    req.on('data', c => {
      if (tooLarge) return;
      raw += c;
      if (raw.length > MAX_BODY_BYTES) {
        tooLarge = true;
        raw = '';
        // Para de ler o envio, mas mantém a conexão para responder 413.
        req.pause();
        reject(httpError(413, 'Envio grande demais.'));
      }
    });
    req.on('end', () => {
      if (tooLarge) return;
      if (!raw) return resolve({});
      try { resolve(JSON.parse(raw)); } catch (e) { reject(httpError(400, 'JSON inválido.')); }
    });
    req.on('error', reject);
  });
}

function tokenFromReq(req) {
  const h = req.headers.authorization || '';
  const m = h.match(/^Bearer\s+(.+)$/i);
  return m ? m[1] : null;
}

// O arquivo de dados guarda só o hash do token de sessão, como já acontece com
// o token de recuperação de senha. Registros antigos com `token` em texto puro
// continuam aceitos até expirarem.
function findSession(sessions, token) {
  if (!token) return null;
  const tokenHash = hashToken(token);
  return (sessions || []).find(x => x.tokenHash === tokenHash || (x.token && x.token === token)) || null;
}

function getSession(data, token) {
  const s = findSession(data.sessions, token);
  if (!s || s.revoked) return null;
  if (s.expiresAt && new Date(s.expiresAt) < new Date()) return null;
  return s;
}

// Formato mínimo de e-mail: algo@dominio.tld, sem espaços.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const SESSION_TTL_MS =7 * 24 * 3600 * 1000;

// Cria uma sessão e descarta as expiradas ou encerradas, para o arquivo não crescer sem limite.
function createSession(data, userId) {
  const now = new Date();
  data.sessions = (data.sessions || []).filter(s => !s.revoked && !(s.expiresAt && new Date(s.expiresAt) < now));
  const token = crypto.randomBytes(32).toString('hex');
  data.sessions.push({ tokenHash: hashToken(token), userId, createdAt: now.toISOString(), expiresAt: new Date(now.getTime() + SESSION_TTL_MS).toISOString() });
  return token;
}

// Hash usado quando o e-mail não existe, para o login levar o mesmo tempo
// e não revelar quais e-mails estão cadastrados.
const DUMMY_PASSWORD_HASH = hashPassword(crypto.randomBytes(16).toString('hex'));

function isAdmin(user) {
  return !!user && user.role === 'admin';
}

function rateLimitMap() { return (rateLimitMap._m ||= new Map()); }
function checkRateLimit(key, max = 10, windowMs = 60000) {
  const map = rateLimitMap();
  const now = Date.now();
  // Limpa janelas vencidas de vez em quando, para o mapa não crescer sem limite.
  if (map.size > 1000) for (const [k, e] of map) if (now > e.reset) map.delete(k);
  const entry = map.get(key) || { count: 0, reset: now + windowMs };
  if (now > entry.reset) { entry.count = 0; entry.reset = now + windowMs; }
  entry.count++;
  map.set(key, entry);
  return entry.count <= max;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://' + (req.headers.host || 'localhost'));
  const pathName = url.pathname;

  if (req.method === 'OPTIONS') {
    sendJson(req, res, 204, {});
    return;
  }

  let data;
  try {
    data = readData();
  } catch (e) {
    sendJson(req, res, 503, { ok: false, message: 'Serviço temporariamente indisponível.' });
    return;
  }

  try {
    // Health
    if (pathName === '/health' && req.method === 'GET') {
      sendJson(req, res, 200, { ok: true, provider: 'galeria-local', configured: true });
      return;
    }

    // Signup
    if (pathName === '/auth/signup' && req.method === 'POST') {
      const ip = req.socket?.remoteAddress || 'unknown';
      // Valida antes de contar a tentativa: pedido malformado é barato (não chega
      // ao scrypt nem grava nada) e não deve gastar o limite de quem digitou errado.
      const body = await parseBody(req);
      const name = String(body.name || '').trim();
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');
      if (!name || !email || password.length < 6) {
        sendJson(req, res, 400, { ok: false, message: 'Nome, e-mail e senha (mín. 6 caracteres) são obrigatórios.' });
        return;
      }
      if (name.length > 80 || email.length > 254 || password.length > 200 || !EMAIL_PATTERN.test(email)) {
        sendJson(req, res, 400, { ok: false, message: 'Informe um e-mail válido, nome com até 80 caracteres e senha com até 200.' });
        return;
      }
      if (!checkRateLimit('signup:' + ip, 5, 60000)) {
        sendJson(req, res, 429, { ok: false, message: 'Muitas tentativas. Tente novamente mais tarde.' });
        return;
      }
      await withWriteLock(async () => {
        const fresh = readData();
        if (fresh.users.some(u => u.email === email)) {
          sendJson(req, res, 409, { ok: false, message: 'E-mail já cadastrado.' });
          return;
        }
        const user = { id: crypto.randomUUID(), name, email, passwordHash: hashPassword(password), createdAt: new Date().toISOString(), role: 'visitor' };
        fresh.users.push(user);
        const token = createSession(fresh, user.id);
        writeData(fresh);
        sendJson(req, res, 200, { ok: true, session: { access_token: token, user: { id: user.id, email: user.email, user_metadata: { display_name: user.name, role: user.role } } } });
      });
      return;
    }

    // Signin
    if (pathName === '/auth/signin' && req.method === 'POST') {
      const ip = req.socket?.remoteAddress || 'unknown';
      if (!checkRateLimit('signin:' + ip, 10, 60000)) {
        sendJson(req, res, 429, { ok: false, message: 'Muitas tentativas. Tente novamente mais tarde.' });
        return;
      }
      const body = await parseBody(req);
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');
      const user = data.users.find(u => u.email === email);
      // Verifica a senha mesmo sem usuário, para a resposta levar o mesmo tempo.
      const passwordOk = verifyPassword(password, user ? user.passwordHash : DUMMY_PASSWORD_HASH);
      if (!user || !passwordOk) {
        sendJson(req, res, 401, { ok: false, message: 'E-mail ou senha inválidos.' });
        return;
      }
      await withWriteLock(async () => {
        const fresh = readData();
        const token = createSession(fresh, user.id);
        writeData(fresh);
        sendJson(req, res, 200, { ok: true, session: { access_token: token, user: { id: user.id, email: user.email, user_metadata: { display_name: user.name, role: user.role } } } });
      });
      return;
    }

    // Logout
    if (pathName === '/auth/logout' && req.method === 'POST') {
      const token = tokenFromReq(req);
      await withWriteLock(async () => {
        const fresh = readData();
        const s = findSession(fresh.sessions, token);
        if (s) { s.revoked = true; writeData(fresh); }
      });
      sendJson(req, res, 200, { ok: true });
      return;
    }

    // Password reset request
    if (pathName === '/auth/recover' && req.method === 'POST') {
      const body = await parseBody(req);
      const email = String(body.email || '').trim().toLowerCase();
      const user = data.users.find(u => u.email === email);
      if (user) {
        const resetToken = crypto.randomBytes(24).toString('hex');
        await withWriteLock(async () => {
          const fresh = readData();
          const u = fresh.users.find(x => x.id === user.id);
          if (u) {
            u.resetTokenHash = hashToken(resetToken);
            u.resetExpires = new Date(Date.now() + 3600 * 1000).toISOString();
            u.resetUsed = false;
            writeData(fresh);
          }
        });
        // TODO: enviar resetToken por e-mail via provedor configurado.
      }
      // Resposta uniforme (não revela se o e-mail existe) e honesta: o envio ainda não está configurado.
      sendJson(req, res, 200, { ok: true, emailDelivery: false, message: 'Solicitação registrada. O envio de e-mail ainda não está configurado neste servidor; procure a equipe do projeto para concluir a redefinição.' });
      return;
    }

    // Reset password
    if (pathName === '/auth/reset' && req.method === 'POST') {
      const body = await parseBody(req);
      const token = String(body.token || '');
      const password = String(body.password || '');
      if (!token || password.length < 6) {
        sendJson(req, res, 400, { ok: false, message: 'Token e senha (mín. 6 caracteres) são obrigatórios.' });
        return;
      }
      let resetUser = null;
      await withWriteLock(async () => {
        const fresh = readData();
        const user = fresh.users.find(u => u.resetTokenHash === hashToken(token) && !u.resetUsed);
        if (!user || !user.resetExpires || new Date(user.resetExpires) < new Date()) {
          sendJson(req, res, 400, { ok: false, message: 'Token inválido ou expirado.' });
          return;
        }
        user.passwordHash = hashPassword(password);
        user.resetTokenHash = null;
        user.resetExpires = null;
        user.resetUsed = true;
        fresh.sessions = (fresh.sessions || []).filter(s => s.userId !== user.id);
        writeData(fresh);
        resetUser = user;
      });
      if (resetUser) {
        sendJson(req, res, 200, { ok: true, message: 'Senha atualizada. Faça login novamente.' });
      }
      return;
    }

    // Me
    if (pathName === '/me' && req.method === 'GET') {
      const s = getSession(data, tokenFromReq(req));
      if (!s) { sendJson(req, res, 401, { ok: false, message: 'Não autenticado.' }); return; }
      const user = data.users.find(u => u.id === s.userId);
      if (!user) { sendJson(req, res, 401, { ok: false, message: 'Usuário não encontrado.' }); return; }
      sendJson(req, res, 200, { ok: true, user: { id: user.id, email: user.email, user_metadata: { display_name: user.name, role: user.role } } });
      return;
    }

    // Progress
    if (pathName === '/progress' && req.method === 'GET') {
      const s = getSession(data, tokenFromReq(req));
      if (!s) { sendJson(req, res, 401, { ok: false, message: 'Não autenticado.' }); return; }
      const p = data.progress[s.userId] || { visited: [], favorites: [], quizResults: {} };
      sendJson(req, res, 200, { ok: true, progress: p });
      return;
    }
    if (pathName === '/progress' && req.method === 'PUT') {
      const s = getSession(data, tokenFromReq(req));
      if (!s) { sendJson(req, res, 401, { ok: false, message: 'Não autenticado.' }); return; }
      const body = await parseBody(req);
      const incoming = { ...(body.progress || body) };
      // A carteira nunca é aceita do cliente: só muda pelas rotas /wallet.
      delete incoming.wallet;
      await withWriteLock(async () => {
        const fresh = readData();
        fresh.progress = fresh.progress || {};
        fresh.progress[s.userId] = incoming;
        writeData(fresh);
      });
      sendJson(req, res, 200, { ok: true });
      return;
    }

    // Carteira educativa (virtual): saldo, recompensas e compras validados aqui,
    // dentro da trava de escrita (operação atômica por arquivo).
    if (pathName.startsWith('/wallet')) {
      const s = getSession(data, tokenFromReq(req));
      if (!s) { sendJson(req, res, 401, { ok: false, message: 'Não autenticado.' }); return; }
      if (pathName === '/wallet' && req.method === 'GET') {
        sendJson(req, res, 200, { ok: true, wallet: normalizeWallet((data.wallets || {})[s.userId]) });
        return;
      }
      const routes = {
        '/wallet/reward': (w, b) => claimReward(w, String(b.rewardId || '')),
        '/wallet/purchase': (w, b) => purchase(w, { itemId: String(b.itemId || ''), quantity: Number(b.quantity ?? 1), requestId: String(b.requestId || '') }),
        '/wallet/hold': (w, b) => ({ ok: true, wallet: holdItem(w, b.itemId ? String(b.itemId) : null) })
      };
      const run = routes[pathName];
      if (!run || req.method !== 'POST') { sendJson(req, res, 404, { ok: false, message: 'Rota não encontrada.' }); return; }
      if (!checkRateLimit('wallet:' + s.userId, 120, 60000)) { sendJson(req, res, 429, { ok: false, message: 'Muitas operações. Aguarde um instante.' }); return; }
      const body = await parseBody(req);
      let result;
      await withWriteLock(async () => {
        const fresh = readData();
        fresh.wallets = fresh.wallets || {};
        result = run(normalizeWallet(fresh.wallets[s.userId]), body || {});
        if (result.ok) { fresh.wallets[s.userId] = result.wallet; writeData(fresh); }
      });
      const status = result.ok || result.reason === 'duplicate' ? 200 : result.reason === 'insufficient' ? 409 : 400;
      sendJson(req, res, status, { ok: result.ok, reason: result.reason || null, wallet: result.wallet, receipt: result.receipt || null, amount: result.amount || 0 });
      return;
    }

    // Presidents (public)
    if (pathName === '/presidents' && req.method === 'GET') {
      const published = (data.presidents || []).filter(p => (p.status || 'published') === 'published');
      sendJson(req, res, 200, { ok: true, items: published });
      return;
    }

    // Admin presidents
    if (pathName === '/admin/presidents' && req.method === 'GET') {
      const s = getSession(data, tokenFromReq(req));
      const user = s ? data.users.find(u => u.id === s.userId) : null;
      if (!user || !isAdmin(user)) { sendJson(req, res, 403, { ok: false, message: 'Acesso administrativo negado.' }); return; }
      sendJson(req, res, 200, { ok: true, items: data.presidents || [] });
      return;
    }
    if (pathName === '/admin/presidents' && req.method === 'POST') {
      const s = getSession(data, tokenFromReq(req));
      const user = s ? data.users.find(u => u.id === s.userId) : null;
      if (!user || !isAdmin(user)) { sendJson(req, res, 403, { ok: false, message: 'Acesso administrativo negado.' }); return; }
      const body = await parseBody(req);
      const record = body.record || body;
      if (!record.id) { sendJson(req, res, 400, { ok: false, message: 'ID obrigatório.' }); return; }
      await withWriteLock(async () => {
        const fresh = readData();
        const idx = (fresh.presidents || []).findIndex(p => p.id === record.id);
        if (idx >= 0) fresh.presidents[idx] = record; else (fresh.presidents ||= []).push(record);
        writeData(fresh);
      });
      sendJson(req, res, 200, { ok: true, record });
      return;
    }
    if (pathName.startsWith('/admin/presidents/') && req.method === 'DELETE') {
      const s = getSession(data, tokenFromReq(req));
      const user = s ? data.users.find(u => u.id === s.userId) : null;
      if (!user || !isAdmin(user)) { sendJson(req, res, 403, { ok: false, message: 'Acesso administrativo negado.' }); return; }
      const id = decodeURIComponent(pathName.slice('/admin/presidents/'.length));
      await withWriteLock(async () => {
        const fresh = readData();
        fresh.presidents = (fresh.presidents || []).filter(p => p.id !== id);
        writeData(fresh);
      });
      sendJson(req, res, 200, { ok: true });
      return;
    }

    sendJson(req, res, 404, { ok: false, message: 'Rota não encontrada.' });
  } catch (e) {
    if (e && (e.status === 400 || e.status === 413)) {
      // Erro do envio (JSON inválido ou grande demais): responde e encerra a conexão.
      res.setHeader('Connection', 'close');
      sendJson(req, res, e.status, { ok: false, message: e.message });
      return;
    }
    console.error('Erro interno:', e?.message || e);
    sendJson(req, res, 500, { ok: false, message: 'Erro interno do servidor.' });
  }
});

// Provisionamento administrativo via CLI (executado localmente pelo responsável).
const promoteIdx = process.argv.indexOf('--promote');
if (promoteIdx >= 0 && process.argv[promoteIdx + 1]) {
  const email = String(process.argv[promoteIdx + 1]).trim().toLowerCase();
  ensureData();
  const data = readData();
  const user = data.users.find(u => u.email === email);
  if (!user) {
    console.error('Usuário não encontrado: ' + email);
    process.exit(1);
  }
  user.role = 'admin';
  writeData(data);
  console.log('Usuário promovido a administrador: ' + email);
  process.exit(0);
}

server.listen(PORT, () => {
  console.log('Galeria Presidencial backend em http://localhost:' + PORT);
  console.log('Dados: ' + DATA_FILE);
});
