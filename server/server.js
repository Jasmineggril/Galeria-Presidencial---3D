// Backend opcional da Galeria Presidencial.
// Execução: node server/server.js
// Variáveis de ambiente:
//   PORT=8787
//   GP_DATA_FILE=./data/db.json
//   GP_ALLOWED_ORIGINS=http://localhost:8000,https://example.org
//   GP_SESSION_TTL_HOURS=168          (validade da sessão; padrão 7 dias)
//   GP_RATE_SIGNUP=5                  (cadastros por minuto por IP)
//   GP_RATE_SIGNIN=10                 (tentativas de login por minuto por IP)
//
// Provisionamento administrativo:
//   node server/server.js --promote admin@exemplo.org
//
// Envio de e-mail NÃO está configurado: a recuperação de senha registra o pedido
// e responde com honestidade que o envio não está disponível.

import http from 'http';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
// Mesmas regras da carteira usadas pelo site: preço e recompensas vêm do servidor.
import { normalizeWallet, claimReward, purchase, holdItem } from '../dist/wallet.js';
// Mesmas regras do ranking usadas pelo site: os pontos são calculados aqui a partir de ações.
import { normalizeScore, applyActions, summarize, pointsOf, levelFor, rankEntries, awardLabel } from '../dist/ranking.js';
import { validateEmail, validatePassword, validateNickname, validateName, nicknameKey, PROFILE_TYPES } from '../dist/forms.js';
import { normalizeAvatar } from '../dist/avatar.js';
import { CATALOG } from '../dist/catalog.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 8787);
const DATA_FILE = path.resolve(process.env.GP_DATA_FILE || path.join(__dirname, '..', 'data', 'db.json'));
const ALLOWED_ORIGINS = new Set((process.env.GP_ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean));
const SESSION_TTL_MS = Number(process.env.GP_SESSION_TTL_HOURS || 168) * 3600 * 1000;
const RATE_SIGNUP = Number(process.env.GP_RATE_SIGNUP || 5);
const RATE_SIGNIN = Number(process.env.GP_RATE_SIGNIN || 10);
const LOCKOUT_FAILURES = 5;
const LOCKOUT_MS = 15 * 60 * 1000;
const AUDIT_MAX = 1000;
const EMPTY_DB = () => ({ users: [], sessions: [], progress: {}, presidents: [], wallets: {}, scores: {}, classes: [], audit: [] });

let writeLock = Promise.resolve();

function withWriteLock(fn) {
  const next = writeLock.then(() => fn());
  writeLock = next.catch(() => {});
  return next;
}

function ensureData() {
  const dir = path.dirname(DATA_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  if (!fs.existsSync(DATA_FILE)) fs.writeFileSync(DATA_FILE, JSON.stringify(EMPTY_DB(), null, 2));
}

function readData() {
  ensureData();
  try {
    const parsed = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    if (!parsed || typeof parsed !== 'object') throw new Error('invalid');
    return { ...EMPTY_DB(), ...parsed };
  } catch (e) {
    const err = new Error('Banco de dados corrompido ou ilegível.');
    err.code = 'DB_CORRUPT';
    throw err;
  }
}

function writeData(data) {
  const dir = path.dirname(DATA_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  // Sessões expiradas ou revogadas não precisam ficar guardadas.
  const now = Date.now();
  data.sessions = (data.sessions || []).filter(s => !s.revoked && (!s.expiresAt || new Date(s.expiresAt).getTime() > now));
  if ((data.audit || []).length > AUDIT_MAX) data.audit = data.audit.slice(-AUDIT_MAX);
  const tmp = DATA_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, DATA_FILE);
}

/** Registro técnico: tipo de evento e IDs internos; nunca senhas, tokens ou e-mails. */
function audit(data, type, actor = null, detail = null) {
  (data.audit ||= []).push({ at: new Date().toISOString(), type, actor, detail });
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
// Hash fictício para gastar o mesmo tempo quando o e-mail não existe.
const DUMMY_HASH = hashPassword('senha-inexistente-0');

function hashToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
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
  if (res.headersSent) return;
  const origin = allowedOrigin(req);
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type,Authorization'
  };
  if (origin) { headers['Access-Control-Allow-Origin'] = origin; headers['Vary'] = 'Origin'; }
  res.writeHead(status, headers);
  if (status !== 204) res.end(JSON.stringify(body)); else res.end();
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
      try { const v = JSON.parse(raw); resolve(v && typeof v === 'object' ? v : {}); } catch (e) { reject(httpError(400, 'JSON inválido.')); }
    });
    req.on('error', reject);
  });
}

function tokenFromReq(req) {
  const m = (req.headers.authorization || '').match(/^Bearer\s+([A-Za-z0-9]+)$/i);
  return m ? m[1] : null;
}

function getSession(data, token) {
  if (!token) return null;
  const h = hashToken(token);
  // Sessões novas guardam só o hash; `token` em claro é aceito apenas para bancos antigos.
  const s = (data.sessions || []).find(x => !x.revoked && (x.tokenHash === h || (x.token && x.token === token)));
  if (!s) return null;
  if (s.expiresAt && new Date(s.expiresAt) < new Date()) return null;
  return s;
}

function auth(data, req) {
  const session = getSession(data, tokenFromReq(req));
  if (!session) return null;
  const user = data.users.find(u => u.id === session.userId);
  if (!user || user.disabled) return null;
  return { session, user };
}

function newSession(data, userId) {
  const token = crypto.randomBytes(32).toString('hex');
  const now = new Date();
  data.sessions.push({ tokenHash: hashToken(token), userId, createdAt: now.toISOString(), expiresAt: new Date(now.getTime() + SESSION_TTL_MS).toISOString() });
  return token;
}

const isAdmin = user => !!user && user.role === 'admin';
const isApprovedTeacher = user => !!user && user.profileType === 'professor' && user.teacherStatus === 'approved';

function publicUser(user) {
  return {
    id: user.id,
    email: user.email,
    user_metadata: {
      display_name: user.name,
      nickname: user.nickname || null,
      role: user.role,
      profile_type: user.profileType || 'visitante',
      teacher_status: user.profileType === 'professor' ? (user.teacherStatus || 'pending') : null,
      ranking_opt_in: !!user.rankingOptIn,
      created_at: user.createdAt
    }
  };
}

function sessionBody(user, token) {
  return { ok: true, session: { access_token: token, expires_in: Math.floor(SESSION_TTL_MS / 1000), user: publicUser(user) } };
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

// Bloqueio por conta após falhas seguidas (protege contra tentativas excessivas em um e-mail).
const failures = new Map();
function isLocked(email) {
  const f = failures.get(email);
  return !!f && f.count >= LOCKOUT_FAILURES && Date.now() - f.last < LOCKOUT_MS;
}
function registerFailure(email) {
  const f = failures.get(email);
  if (!f || Date.now() - f.last > LOCKOUT_MS) failures.set(email, { count: 1, last: Date.now() });
  else { f.count++; f.last = Date.now(); }
}

function nicknameTaken(data, nickname, exceptId = null) {
  const key = nicknameKey(nickname);
  return data.users.some(u => u.id !== exceptId && u.nickname && nicknameKey(u.nickname) === key);
}

/** Entradas públicas do ranking: apenas quem optou por participar; só o apelido é exibido. */
function rankingFor(data, { period = 'all', room = null, meId = null } = {}) {
  const now = new Date();
  const all = data.users.filter(u => !u.disabled && u.nickname).map(u => {
    const { points, lastAt } = pointsOf(data.scores?.[u.id], { period, room, now });
    return { key: u.id, nickname: u.nickname, points, lastAt, visible: !!u.rankingOptIn && !u.nicknameHidden };
  });
  const ranked = rankEntries(all.filter(e => e.visible));
  const entries = ranked.slice(0, 50).map(e => ({ position: e.position, nickname: e.nickname, points: e.points, level: levelFor(pointsOf(data.scores?.[e.key], { now }).points).name, me: e.key === meId }));
  let me = null;
  if (meId) {
    const own = all.find(e => e.key === meId);
    const pos = ranked.find(e => e.key === meId);
    me = { participating: !!own?.visible, points: own?.points || 0, position: pos ? pos.position : null };
  }
  return { entries, me, participants: ranked.length };
}

function memberSummary(data, userId) {
  const user = data.users.find(u => u.id === userId);
  const s = summarize(data.scores?.[userId]);
  return {
    userId,
    name: user?.name || '(conta removida)',
    nickname: user?.nickname || null,
    points: s.points,
    level: s.level.name,
    roomsVisited: s.roomsVisited.length,
    roomsExplored: s.roomsExplored.length,
    quizzesDone: s.quizzesDone,
    missionsDone: s.missions.filter(m => m.done).length,
    met: s.met
  };
}

const CLASS_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function newClassCode(data) {
  for (;;) {
    const code = Array.from(crypto.randomBytes(6), b => CLASS_ALPHABET[b % CLASS_ALPHABET.length]).join('');
    if (!(data.classes || []).some(c => c.code === code)) return code;
  }
}

function deleteUserData(data, userId) {
  data.users = data.users.filter(u => u.id !== userId);
  data.sessions = data.sessions.filter(s => s.userId !== userId);
  delete data.progress[userId];
  delete (data.wallets || {})[userId];
  delete (data.scores || {})[userId];
  data.classes = (data.classes || []).filter(c => c.teacherId !== userId).map(c => ({ ...c, members: (c.members || []).filter(m => m.userId !== userId) }));
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://' + (req.headers.host || 'localhost'));
  const pathName = url.pathname;
  const ip = req.socket?.remoteAddress || 'unknown';

  if (req.method === 'OPTIONS') { sendJson(req, res, 204, {}); return; }

  let data;
  try {
    data = readData();
  } catch (e) {
    sendJson(req, res, 503, { ok: false, message: 'Serviço temporariamente indisponível.' });
    return;
  }

  const deny = (status, message) => sendJson(req, res, status, { ok: false, message });
  const requireAuth = () => { const a = auth(data, req); if (!a) deny(401, 'Sessão expirada ou inválida. Entre novamente.'); return a; };
  const requireAdmin = () => { const a = auth(data, req); if (!a || !isAdmin(a.user)) { deny(403, 'Acesso administrativo negado.'); return null; } return a; };

  try {
    // ---------------------------------------------------------------- saúde
    if (pathName === '/health' && req.method === 'GET') {
      sendJson(req, res, 200, { ok: true, provider: 'galeria-local', configured: true, emailDelivery: false, features: { ranking: true, classes: true } });
      return;
    }

    // ---------------------------------------------------------------- cadastro
    if (pathName === '/auth/nickname' && req.method === 'GET') {
      if (!checkRateLimit('nick:' + ip, 60, 60000)) { deny(429, 'Muitas consultas. Aguarde um instante.'); return; }
      const value = String(url.searchParams.get('value') || '').trim();
      const error = validateNickname(value);
      sendJson(req, res, 200, { ok: true, available: !error && !nicknameTaken(data, value), message: error || (nicknameTaken(data, value) ? 'Este apelido já está em uso.' : null) });
      return;
    }

    if (pathName === '/auth/signup' && req.method === 'POST') {
      // Valida antes de contar a tentativa: pedido malformado é barato (não chega
      // ao scrypt nem grava nada) e não deve gastar o limite de quem digitou errado.
      const body = await parseBody(req);
      const name = String(body.name || '').trim();
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');
      const nickname = String(body.nickname || '').trim();
      const profileType = PROFILE_TYPES.some(t => t.id === body.profileType) ? body.profileType : 'visitante';
      const problem = validateName(name) || validateNickname(nickname) || validateEmail(email) || validatePassword(password)
        || (body.acceptTerms === true ? null : 'É preciso aceitar os termos de uso e a política de privacidade.');
      if (problem) { deny(400, problem); return; }
      if (!checkRateLimit('signup:' + ip, RATE_SIGNUP, 60000)) { deny(429, 'Muitas tentativas. Tente novamente mais tarde.'); return; }
      await withWriteLock(async () => {
        const fresh = readData();
        if (fresh.users.some(u => u.email === email)) { deny(409, 'Este e-mail já está cadastrado. Faça login ou recupere o acesso.'); return; }
        if (nicknameTaken(fresh, nickname)) { deny(409, 'Este apelido já está em uso. Escolha outro.'); return; }
        const now = new Date().toISOString();
        const user = {
          id: crypto.randomUUID(), name, nickname, email, passwordHash: hashPassword(password), createdAt: now,
          // Tipo de perfil não concede privilégios: `role` continua "visitor" e professores aguardam verificação.
          role: 'visitor', profileType, teacherStatus: profileType === 'professor' ? 'pending' : null,
          rankingOptIn: body.rankingOptIn === true, termsAcceptedAt: now
        };
        fresh.users.push(user);
        const token = newSession(fresh, user.id);
        audit(fresh, 'signup', user.id, { profileType });
        writeData(fresh);
        sendJson(req, res, 200, sessionBody(user, token));
      });
      return;
    }

    // ---------------------------------------------------------------- login
    if (pathName === '/auth/signin' && req.method === 'POST') {
      if (!checkRateLimit('signin:' + ip, RATE_SIGNIN, 60000)) { deny(429, 'Muitas tentativas. Tente novamente mais tarde.'); return; }
      const body = await parseBody(req);
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');
      if (isLocked(email)) { deny(429, 'Acesso temporariamente bloqueado por excesso de tentativas. Aguarde 15 minutos ou recupere a senha.'); return; }
      const user = data.users.find(u => u.email === email);
      const valid = verifyPassword(password, user ? user.passwordHash : DUMMY_HASH) && !!user;
      if (!valid) {
        registerFailure(email);
        await withWriteLock(async () => { const fresh = readData(); audit(fresh, 'signin-failed', user?.id || null); writeData(fresh); });
        deny(401, 'E-mail ou senha incorretos.');
        return;
      }
      if (user.disabled) { deny(403, 'Esta conta está suspensa. Procure a equipe do museu.'); return; }
      failures.delete(email);
      await withWriteLock(async () => {
        const fresh = readData();
        const token = newSession(fresh, user.id);
        audit(fresh, 'signin', user.id);
        writeData(fresh);
        sendJson(req, res, 200, sessionBody(user, token));
      });
      return;
    }

    if (pathName === '/auth/logout' && req.method === 'POST') {
      const token = tokenFromReq(req);
      if (token) {
        await withWriteLock(async () => {
          const fresh = readData();
          const s = getSession(fresh, token);
          if (s) { s.revoked = true; writeData(fresh); }
        });
      }
      sendJson(req, res, 200, { ok: true });
      return;
    }

    // ---------------------------------------------------------------- recuperação
    if (pathName === '/auth/recover' && req.method === 'POST') {
      if (!checkRateLimit('recover:' + ip, 5, 60000)) { deny(429, 'Muitas tentativas. Tente novamente mais tarde.'); return; }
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
            audit(fresh, 'recover-requested', u.id);
            writeData(fresh);
          }
        });
        // O token só seria entregue por um provedor de e-mail configurado (ainda inexistente).
      }
      // Resposta uniforme (não revela se o e-mail existe) e honesta: o envio ainda não está configurado.
      sendJson(req, res, 200, { ok: true, emailDelivery: false, message: 'Solicitação registrada. O envio de e-mail ainda não está configurado neste servidor; procure a equipe do projeto para concluir a redefinição.' });
      return;
    }

    if (pathName === '/auth/reset' && req.method === 'POST') {
      const body = await parseBody(req);
      const token = String(body.token || '');
      const password = String(body.password || '');
      const problem = !token ? 'Token obrigatório.' : validatePassword(password);
      if (problem) { deny(400, problem); return; }
      await withWriteLock(async () => {
        const fresh = readData();
        const user = fresh.users.find(u => u.resetTokenHash === hashToken(token) && !u.resetUsed);
        if (!user || !user.resetExpires || new Date(user.resetExpires) < new Date()) { deny(400, 'Token inválido ou expirado.'); return; }
        user.passwordHash = hashPassword(password);
        user.resetTokenHash = null; user.resetExpires = null; user.resetUsed = true;
        fresh.sessions = fresh.sessions.filter(s => s.userId !== user.id);
        audit(fresh, 'password-reset', user.id);
        writeData(fresh);
        sendJson(req, res, 200, { ok: true, message: 'Senha atualizada. Faça login novamente.' });
      });
      return;
    }

    // ---------------------------------------------------------------- alteração de senha
    if (pathName === '/auth/password' && req.method === 'POST') {
      const a = requireAuth(); if (!a) return;
      if (!checkRateLimit('password:' + a.user.id, 5, 60000)) { deny(429, 'Muitas tentativas. Aguarde um instante.'); return; }
      const body = await parseBody(req);
      const current = String(body.currentPassword || ''), next = String(body.newPassword || '');
      if (!verifyPassword(current, a.user.passwordHash)) { deny(400, 'A senha atual está incorreta.'); return; }
      const problem = validatePassword(next) || (next === current ? 'A nova senha deve ser diferente da atual.' : null);
      if (problem) { deny(400, problem); return; }
      await withWriteLock(async () => {
        const fresh = readData();
        const u = fresh.users.find(x => x.id === a.user.id);
        u.passwordHash = hashPassword(next);
        // Encerra as demais sessões; a atual continua válida.
        const keep = getSession(fresh, tokenFromReq(req));
        fresh.sessions = fresh.sessions.filter(s => s.userId !== u.id || s === keep);
        audit(fresh, 'password-changed', u.id);
        writeData(fresh);
      });
      sendJson(req, res, 200, { ok: true, message: 'Senha alterada. As outras sessões foram encerradas.' });
      return;
    }

    // ---------------------------------------------------------------- perfil
    if (pathName === '/me' && req.method === 'GET') {
      const a = requireAuth(); if (!a) return;
      sendJson(req, res, 200, { ok: true, user: publicUser(a.user) });
      return;
    }

    if (pathName === '/me' && req.method === 'PUT') {
      const a = requireAuth(); if (!a) return;
      const body = await parseBody(req);
      const changes = {};
      if (body.name !== undefined) { const p = validateName(body.name); if (p) { deny(400, p); return; } changes.name = String(body.name).trim(); }
      if (body.nickname !== undefined) { const p = validateNickname(body.nickname); if (p) { deny(400, p); return; } changes.nickname = String(body.nickname).trim(); }
      if (body.rankingOptIn !== undefined) changes.rankingOptIn = body.rankingOptIn === true;
      if (body.profileType !== undefined) {
        if (!PROFILE_TYPES.some(t => t.id === body.profileType)) { deny(400, 'Tipo de perfil inválido.'); return; }
        changes.profileType = body.profileType;
      }
      let updated;
      await withWriteLock(async () => {
        const fresh = readData();
        const u = fresh.users.find(x => x.id === a.user.id);
        if (changes.nickname && nicknameTaken(fresh, changes.nickname, u.id)) { deny(409, 'Este apelido já está em uso. Escolha outro.'); return; }
        if (changes.nickname && nicknameKey(changes.nickname) !== nicknameKey(u.nickname || '')) u.nicknameHidden = false;
        if (changes.profileType && changes.profileType !== u.profileType) u.teacherStatus = changes.profileType === 'professor' ? 'pending' : null;
        Object.assign(u, changes);
        audit(fresh, 'profile-updated', u.id, { fields: Object.keys(changes) });
        writeData(fresh);
        updated = u;
      });
      if (updated) sendJson(req, res, 200, { ok: true, user: publicUser(updated) });
      return;
    }

    if (pathName === '/me' && req.method === 'DELETE') {
      const a = requireAuth(); if (!a) return;
      const body = await parseBody(req);
      if (!verifyPassword(String(body.password || ''), a.user.passwordHash)) { deny(400, 'Confirme a exclusão com a senha atual.'); return; }
      await withWriteLock(async () => {
        const fresh = readData();
        deleteUserData(fresh, a.user.id);
        audit(fresh, 'account-deleted', null);
        writeData(fresh);
      });
      sendJson(req, res, 200, { ok: true, message: 'Conta e dados excluídos.' });
      return;
    }

    if (pathName === '/me/export' && req.method === 'GET') {
      const a = requireAuth(); if (!a) return;
      const { passwordHash, resetTokenHash, resetExpires, resetUsed, ...user } = a.user;
      const classes = (data.classes || []).filter(c => c.teacherId === a.user.id || (c.members || []).some(m => m.userId === a.user.id)).map(c => ({ id: c.id, name: c.name, role: c.teacherId === a.user.id ? 'professor' : 'estudante' }));
      sendJson(req, res, 200, { ok: true, exportedAt: new Date().toISOString(), user, progress: data.progress[a.user.id] || null, wallet: (data.wallets || {})[a.user.id] || null, score: (data.scores || {})[a.user.id] || null, classes });
      return;
    }

    // ---------------------------------------------------------------- progresso
    if (pathName === '/progress' && req.method === 'GET') {
      const a = requireAuth(); if (!a) return;
      sendJson(req, res, 200, { ok: true, progress: data.progress[a.user.id] || { visited: [], favorites: [], quizResults: {} } });
      return;
    }
    if (pathName === '/progress' && req.method === 'PUT') {
      const a = requireAuth(); if (!a) return;
      const body = await parseBody(req);
      const incoming = { ...(body.progress || body) };
      // Carteira e pontuação nunca são aceitas do cliente: só mudam pelas rotas /wallet e /score.
      delete incoming.wallet;
      delete incoming.score;
      if (incoming.avatar) incoming.avatar = normalizeAvatar(incoming.avatar);
      await withWriteLock(async () => {
        const fresh = readData();
        fresh.progress[a.user.id] = incoming;
        writeData(fresh);
      });
      sendJson(req, res, 200, { ok: true });
      return;
    }

    // ---------------------------------------------------------------- carteira (inalterada)
    if (pathName.startsWith('/wallet')) {
      const a = requireAuth(); if (!a) return;
      const uid = a.user.id;
      if (pathName === '/wallet' && req.method === 'GET') {
        sendJson(req, res, 200, { ok: true, wallet: normalizeWallet((data.wallets || {})[uid]) });
        return;
      }
      const routes = {
        '/wallet/reward': (w, b) => claimReward(w, String(b.rewardId || '')),
        '/wallet/purchase': (w, b) => purchase(w, { itemId: String(b.itemId || ''), quantity: Number(b.quantity ?? 1), requestId: String(b.requestId || '') }),
        '/wallet/hold': (w, b) => ({ ok: true, wallet: holdItem(w, b.itemId ? String(b.itemId) : null) })
      };
      const run = routes[pathName];
      if (!run || req.method !== 'POST') { deny(404, 'Rota não encontrada.'); return; }
      if (!checkRateLimit('wallet:' + uid, 120, 60000)) { deny(429, 'Muitas operações. Aguarde um instante.'); return; }
      const body = await parseBody(req);
      let result;
      await withWriteLock(async () => {
        const fresh = readData();
        fresh.wallets = fresh.wallets || {};
        result = run(normalizeWallet(fresh.wallets[uid]), body || {});
        if (result.ok) { fresh.wallets[uid] = result.wallet; writeData(fresh); }
      });
      const status = result.ok || result.reason === 'duplicate' ? 200 : result.reason === 'insufficient' ? 409 : 400;
      sendJson(req, res, status, { ok: result.ok, reason: result.reason || null, wallet: result.wallet, receipt: result.receipt || null, amount: result.amount || 0 });
      return;
    }

    // ---------------------------------------------------------------- pontuação e ranking
    if (pathName === '/score/me' && req.method === 'GET') {
      const a = requireAuth(); if (!a) return;
      const score = normalizeScore(data.scores?.[a.user.id]);
      const positions = {};
      for (const period of ['all', 'week', 'month']) positions[period] = rankingFor(data, { period, meId: a.user.id }).me;
      sendJson(req, res, 200, { ok: true, score, summary: summarize(score), positions, participating: !!a.user.rankingOptIn && !a.user.nicknameHidden });
      return;
    }

    if (pathName === '/score/actions' && req.method === 'POST') {
      const a = requireAuth(); if (!a) return;
      if (!checkRateLimit('score:' + a.user.id, 60, 60000)) { deny(429, 'Muitas ações em pouco tempo. Aguarde um instante.'); return; }
      const body = await parseBody(req);
      const actions = Array.isArray(body.actions) ? body.actions.slice(0, 20) : [];
      let result;
      await withWriteLock(async () => {
        const fresh = readData();
        fresh.scores ||= {};
        result = applyActions(fresh.scores[a.user.id], actions);
        fresh.scores[a.user.id] = result.state;
        fresh.rankingStats ||= { accepted: 0, rejected: 0 };
        fresh.rankingStats.accepted += result.gained.length;
        fresh.rankingStats.rejected += result.rejected.length;
        for (const r of result.rejected) audit(fresh, 'score-rejected', a.user.id, r);
        writeData(fresh);
      });
      sendJson(req, res, 200, { ok: true, gained: result.gained.map(g => ({ ...g, label: awardLabel(g.id) })), rejected: result.rejected, summary: summarize(result.state), score: result.state });
      return;
    }

    if (pathName === '/score/import' && req.method === 'POST') {
      // Migração do progresso de convidado: só presidentes conhecidos e salas visitadas
      // (respostas de quiz feitas como convidado não são importadas). Uma única vez por conta;
      // como cada recompensa tem ID próprio, nada é creditado em dobro.
      const a = requireAuth(); if (!a) return;
      const body = await parseBody(req);
      const met = (Array.isArray(body.met) ? body.met : []).slice(0, CATALOG.length).map(id => ({ type: 'meet', id: String(id) }));
      const rooms = (Array.isArray(body.rooms) ? body.rooms : []).slice(0, 6).map(r => ({ type: 'room', room: Number(r) }));
      let result = null;
      await withWriteLock(async () => {
        const fresh = readData();
        const u = fresh.users.find(x => x.id === a.user.id);
        if (u.guestImportedAt) { deny(409, 'O progresso de convidado já foi trazido para esta conta.'); return; }
        fresh.scores ||= {};
        result = applyActions(fresh.scores[u.id], [...rooms, ...met]);
        fresh.scores[u.id] = result.state;
        u.guestImportedAt = new Date().toISOString();
        audit(fresh, 'guest-import', u.id, { met: met.length, rooms: rooms.length });
        writeData(fresh);
      });
      if (result) sendJson(req, res, 200, { ok: true, gained: result.gained.length, summary: summarize(result.state), score: result.state });
      return;
    }

    if (pathName === '/ranking' && req.method === 'GET') {
      if (!checkRateLimit('ranking:' + ip, 120, 60000)) { deny(429, 'Muitas consultas. Aguarde um instante.'); return; }
      const period = ['week', 'month'].includes(url.searchParams.get('period')) ? url.searchParams.get('period') : 'all';
      const roomParam = Number(url.searchParams.get('room'));
      const room = Number.isInteger(roomParam) && roomParam >= 1 && roomParam <= 6 ? roomParam : null;
      const a = auth(data, req);
      sendJson(req, res, 200, { ok: true, period, room, ...rankingFor(data, { period, room, meId: a?.user.id || null }) });
      return;
    }

    // ---------------------------------------------------------------- turmas
    if (pathName === '/classes' && req.method === 'GET') {
      const a = requireAuth(); if (!a) return;
      const uid = a.user.id;
      const teaching = (data.classes || []).filter(c => c.teacherId === uid).map(c => ({
        id: c.id, name: c.name, code: c.code, createdAt: c.createdAt, activities: c.activities || [],
        members: (c.members || []).map(m => ({ ...memberSummary(data, m.userId), joinedAt: m.joinedAt, minor: !!m.minor, guardianConsent: !!m.guardianConsent }))
      }));
      const enrolled = (data.classes || []).filter(c => (c.members || []).some(m => m.userId === uid)).map(c => ({
        id: c.id, name: c.name, teacher: data.users.find(u => u.id === c.teacherId)?.name || '—', activities: c.activities || []
      }));
      sendJson(req, res, 200, { ok: true, canTeach: isApprovedTeacher(a.user), teacherStatus: a.user.profileType === 'professor' ? (a.user.teacherStatus || 'pending') : null, teaching, enrolled });
      return;
    }

    if (pathName === '/classes' && req.method === 'POST') {
      const a = requireAuth(); if (!a) return;
      if (!isApprovedTeacher(a.user)) { deny(403, 'Criar turmas exige perfil de professor verificado pela equipe do museu.'); return; }
      const body = await parseBody(req);
      const name = String(body.name || '').trim();
      if (!name || name.length > 60) { deny(400, 'Informe o nome da turma (até 60 caracteres).'); return; }
      let created;
      await withWriteLock(async () => {
        const fresh = readData();
        created = { id: crypto.randomUUID(), name, teacherId: a.user.id, code: newClassCode(fresh), createdAt: new Date().toISOString(), members: [], activities: [] };
        (fresh.classes ||= []).push(created);
        audit(fresh, 'class-created', a.user.id, { classId: created.id });
        writeData(fresh);
      });
      sendJson(req, res, 200, { ok: true, class: { id: created.id, name: created.name, code: created.code } });
      return;
    }

    if (pathName === '/classes/join' && req.method === 'POST') {
      const a = requireAuth(); if (!a) return;
      if (!checkRateLimit('join:' + a.user.id, 10, 60000)) { deny(429, 'Muitas tentativas. Aguarde um instante.'); return; }
      const body = await parseBody(req);
      const code = String(body.code || '').trim().toUpperCase();
      const minor = body.minor === true;
      if (minor && body.guardianConsent !== true) { deny(400, 'Estudantes menores de 18 anos precisam da autorização de um responsável para entrar na turma.'); return; }
      let joined = null;
      await withWriteLock(async () => {
        const fresh = readData();
        const c = (fresh.classes || []).find(x => x.code === code);
        if (!c) { deny(404, 'Código de turma não encontrado.'); return; }
        if (c.teacherId === a.user.id) { deny(400, 'Você é o professor desta turma.'); return; }
        c.members ||= [];
        if (!c.members.some(m => m.userId === a.user.id)) c.members.push({ userId: a.user.id, joinedAt: new Date().toISOString(), minor, guardianConsent: body.guardianConsent === true });
        audit(fresh, 'class-joined', a.user.id, { classId: c.id });
        writeData(fresh);
        joined = c;
      });
      if (joined) sendJson(req, res, 200, { ok: true, class: { id: joined.id, name: joined.name } });
      return;
    }

    const classMatch = pathName.match(/^\/classes\/([0-9a-f-]{36})(?:\/(leave|activities|members\/([0-9a-f-]{36})))?$/);
    if (classMatch) {
      const a = requireAuth(); if (!a) return;
      const [, classId, sub, memberId] = classMatch;
      const c = (data.classes || []).find(x => x.id === classId);
      if (!c) { deny(404, 'Turma não encontrada.'); return; }
      const owner = c.teacherId === a.user.id && isApprovedTeacher(a.user);
      const mutate = async fn => withWriteLock(async () => { const fresh = readData(); const fc = fresh.classes.find(x => x.id === classId); if (!fc) return; fn(fresh, fc); writeData(fresh); });
      if (sub === 'leave' && req.method === 'POST') {
        await mutate((fresh, fc) => { fc.members = (fc.members || []).filter(m => m.userId !== a.user.id); audit(fresh, 'class-left', a.user.id, { classId }); });
        sendJson(req, res, 200, { ok: true });
        return;
      }
      if (!owner) { deny(403, 'Somente o professor responsável pode gerenciar esta turma.'); return; }
      if (sub === 'activities' && req.method === 'POST') {
        const body = await parseBody(req);
        const title = String(body.title || '').trim();
        const kind = ['quiz', 'missao', 'visita'].includes(body.kind) ? body.kind : null;
        const room = body.room === null || body.room === undefined || body.room === '' ? null : Number(body.room);
        if (!title || title.length > 80 || !kind || (room !== null && !(room >= 1 && room <= 6))) { deny(400, 'Informe título (até 80 caracteres), tipo e sala válidos.'); return; }
        const activity = { id: crypto.randomUUID(), title, kind, room, createdAt: new Date().toISOString() };
        await mutate((fresh, fc) => { (fc.activities ||= []).push(activity); audit(fresh, 'activity-created', a.user.id, { classId }); });
        sendJson(req, res, 200, { ok: true, activity });
        return;
      }
      if (memberId && req.method === 'DELETE') {
        await mutate((fresh, fc) => { fc.members = (fc.members || []).filter(m => m.userId !== memberId); audit(fresh, 'class-member-removed', a.user.id, { classId }); });
        sendJson(req, res, 200, { ok: true });
        return;
      }
      if (!sub && req.method === 'DELETE') {
        await withWriteLock(async () => { const fresh = readData(); fresh.classes = fresh.classes.filter(x => x.id !== classId); audit(fresh, 'class-deleted', a.user.id, { classId }); writeData(fresh); });
        sendJson(req, res, 200, { ok: true });
        return;
      }
      deny(404, 'Rota não encontrada.');
      return;
    }

    // ---------------------------------------------------------------- acervo público
    if (pathName === '/presidents' && req.method === 'GET') {
      const published = (data.presidents || []).filter(p => (p.status || 'published') === 'published');
      sendJson(req, res, 200, { ok: true, items: published });
      return;
    }

    // ---------------------------------------------------------------- administração
    if (pathName.startsWith('/admin/')) {
      const a = requireAdmin(); if (!a) return;

      if (pathName === '/admin/presidents' && req.method === 'GET') {
        sendJson(req, res, 200, { ok: true, items: data.presidents || [] });
        return;
      }
      if (pathName === '/admin/presidents' && req.method === 'POST') {
        const body = await parseBody(req);
        const record = body.record || body;
        if (!record.id) { deny(400, 'ID obrigatório.'); return; }
        await withWriteLock(async () => {
          const fresh = readData();
          const idx = (fresh.presidents || []).findIndex(p => p.id === record.id);
          if (idx >= 0) fresh.presidents[idx] = record; else (fresh.presidents ||= []).push(record);
          audit(fresh, 'content-saved', a.user.id, { id: String(record.id) });
          writeData(fresh);
        });
        sendJson(req, res, 200, { ok: true, record });
        return;
      }
      if (pathName.startsWith('/admin/presidents/') && req.method === 'DELETE') {
        const id = decodeURIComponent(pathName.slice('/admin/presidents/'.length));
        await withWriteLock(async () => {
          const fresh = readData();
          fresh.presidents = (fresh.presidents || []).filter(p => p.id !== id);
          audit(fresh, 'content-deleted', a.user.id, { id });
          writeData(fresh);
        });
        sendJson(req, res, 200, { ok: true });
        return;
      }

      if (pathName === '/admin/users' && req.method === 'GET') {
        const items = data.users.map(u => ({
          id: u.id, name: u.name, nickname: u.nickname || null, email: u.email, role: u.role, profileType: u.profileType || 'visitante',
          teacherStatus: u.teacherStatus || null, rankingOptIn: !!u.rankingOptIn, nicknameHidden: !!u.nicknameHidden, disabled: !!u.disabled,
          createdAt: u.createdAt, points: pointsOf(data.scores?.[u.id]).points
        }));
        sendJson(req, res, 200, { ok: true, items });
        return;
      }
      const userMatch = pathName.match(/^\/admin\/users\/([0-9a-f-]{36})$/);
      if (userMatch && req.method === 'POST') {
        const body = await parseBody(req);
        const targetId = userMatch[1];
        if (targetId === a.user.id && (body.role !== undefined || body.disabled !== undefined)) { deny(400, 'Você não pode alterar o próprio papel nem suspender a própria conta.'); return; }
        let updated = null;
        await withWriteLock(async () => {
          const fresh = readData();
          const u = fresh.users.find(x => x.id === targetId);
          if (!u) { deny(404, 'Conta não encontrada.'); return; }
          const changed = [];
          if (body.role !== undefined) { if (!['visitor', 'admin'].includes(body.role)) { deny(400, 'Papel inválido.'); return; } u.role = body.role; changed.push('role'); }
          if (body.teacherStatus !== undefined) {
            if (!['pending', 'approved', 'rejected'].includes(body.teacherStatus) || u.profileType !== 'professor') { deny(400, 'Verificação de professor só se aplica a perfis de professor.'); return; }
            u.teacherStatus = body.teacherStatus; changed.push('teacherStatus');
          }
          if (body.nicknameHidden !== undefined) { u.nicknameHidden = body.nicknameHidden === true; changed.push('nicknameHidden'); }
          if (body.disabled !== undefined) {
            u.disabled = body.disabled === true; changed.push('disabled');
            if (u.disabled) fresh.sessions = fresh.sessions.filter(s => s.userId !== u.id);
          }
          audit(fresh, 'admin-user-updated', a.user.id, { target: u.id, fields: changed });
          writeData(fresh);
          updated = u;
        });
        if (updated) sendJson(req, res, 200, { ok: true });
        return;
      }

      if (pathName === '/admin/ranking' && req.method === 'GET') {
        const since = Date.now() - 24 * 3600 * 1000;
        const recent = (data.audit || []).filter(e => new Date(e.at).getTime() > since);
        const overall = rankingFor(data);
        sendJson(req, res, 200, {
          ok: true,
          users: data.users.length,
          optedIn: data.users.filter(u => u.rankingOptIn).length,
          hidden: data.users.filter(u => u.nicknameHidden).length,
          participants: overall.participants,
          stats: data.rankingStats || { accepted: 0, rejected: 0 },
          rejectedLast24h: recent.filter(e => e.type === 'score-rejected').length,
          failedSigninsLast24h: recent.filter(e => e.type === 'signin-failed').length,
          top: overall.entries.slice(0, 10)
        });
        return;
      }

      if (pathName === '/admin/logs' && req.method === 'GET') {
        sendJson(req, res, 200, { ok: true, items: (data.audit || []).slice(-200).reverse() });
        return;
      }

      deny(404, 'Rota não encontrada.');
      return;
    }

    deny(404, 'Rota não encontrada.');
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
  audit(data, 'cli-promote', user.id);
  writeData(data);
  console.log('Usuário promovido a administrador: ' + email);
  process.exit(0);
}

server.listen(PORT, () => {
  console.log('Galeria Presidencial backend em http://localhost:' + PORT);
  console.log('Dados: ' + DATA_FILE);
});
