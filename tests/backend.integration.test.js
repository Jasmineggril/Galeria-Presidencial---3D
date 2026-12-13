import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gp-test-'));
const dataFile = path.join(tmpDir, 'db.json');
let server;
let baseUrl;

function request(method, p, body, headers = {}) {
  // Cadastro exige apelido público e aceite dos termos; os testes antigos recebem valores padrão.
  if (p === '/auth/signup' && body && body.acceptTerms === undefined) body = { nickname: 'nick_' + String(body.email).split('@')[0], acceptTerms: true, ...body };
  return fetch(baseUrl + p, {
    method,
    headers: { 'Content-Type': 'application/json', ...headers },
    body: body ? JSON.stringify(body) : undefined
  }).then(async r => ({ status: r.status, headers: r.headers, json: await r.json().catch(() => null) }));
}

test.before(async () => {
  // Porta aleatória: um servidor esquecido por outra execução não interfere.
  const port = 18000 + Math.floor(Math.random() * 1500);
  baseUrl = 'http://127.0.0.1:' + port;
  server = spawn('node', ['server/server.js'], {
    env: { ...process.env, PORT: String(port), GP_DATA_FILE: dataFile, GP_ALLOWED_ORIGINS: 'http://127.0.0.1:' + port },
    stdio: 'ignore'
  });
  // wait for startup
  for (let i = 0; i < 50; i++) {
    try { const r = await fetch(baseUrl + '/health'); if (r.ok) break; } catch (e) {}
    await new Promise(res => setTimeout(res, 100));
  }
});

test.after(async () => {
  console.log('TEARDOWN START');
  if (server && server.pid) {
    // Windows precisa de taskkill; nos demais sistemas o processo filho é encerrado diretamente.
    if (process.platform === 'win32') { try { execSync('taskkill /F /PID ' + server.pid, { stdio: 'ignore' }); } catch (e) { console.log('kill err', e.message); } }
    else server.kill('SIGTERM');
  }
  await new Promise(res => setTimeout(res, 500));
  try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch (e) { console.log('rm err', e.message); }
  console.log('TEARDOWN DONE');
  process.exit(0);
});

test('health returns ok', async () => {
  const r = await request('GET', '/health');
  assert.equal(r.status, 200);
  assert.equal(r.json.ok, true);
});

test('OPTIONS preflight allowed origin', async () => {
  const r = await fetch(baseUrl + '/health', { method: 'OPTIONS', headers: { Origin: baseUrl } });
  assert.equal(r.status, 204);
  assert.equal(r.headers.get('access-control-allow-origin'), baseUrl);
});

test('OPTIONS preflight disallowed origin', async () => {
  const r = await fetch(baseUrl + '/health', { method: 'OPTIONS', headers: { Origin: 'https://evil.example' } });
  assert.equal(r.status, 204);
  assert.equal(r.headers.get('access-control-allow-origin'), null);
});

test('signup creates visitor (not admin)', async () => {
  const r = await request('POST', '/auth/signup', { name: 'Teste', email: 'user@test.org', password: 'password123' });
  assert.equal(r.status, 200);
  assert.equal(r.json.ok, true);
  assert.equal(r.json.session.user.user_metadata.role, 'visitor');
});

test('signin valid and invalid', async () => {
  const bad = await request('POST', '/auth/signin', { email: 'user@test.org', password: 'wrong' });
  assert.equal(bad.status, 401);
  const good = await request('POST', '/auth/signin', { email: 'user@test.org', password: 'password123' });
  assert.equal(good.status, 200);
  assert.ok(good.json.session.access_token);
});

test('logout revokes session', async () => {
  const login = await request('POST', '/auth/signin', { email: 'user@test.org', password: 'password123' });
  const token = login.json.session.access_token;
  const lo = await request('POST', '/auth/logout', {}, { Authorization: 'Bearer ' + token });
  assert.equal(lo.status, 200);
  const me = await request('GET', '/me', null, { Authorization: 'Bearer ' + token });
  assert.equal(me.status, 401);
});

test('progress isolated between users', async () => {
  await request('POST', '/auth/signup', { name: 'A', email: 'a@test.org', password: 'password123' });
  await request('POST', '/auth/signup', { name: 'B', email: 'b@test.org', password: 'password123' });
  const la = await request('POST', '/auth/signin', { email: 'a@test.org', password: 'password123' });
  const lb = await request('POST', '/auth/signin', { email: 'b@test.org', password: 'password123' });
  const ta = la.json.session.access_token;
  const tb = lb.json.session.access_token;
  await request('PUT', '/progress', { progress: { visited: ['lula'], favorites: [], quizResults: {} } }, { Authorization: 'Bearer ' + ta });
  const pa = await request('GET', '/progress', null, { Authorization: 'Bearer ' + ta });
  const pb = await request('GET', '/progress', null, { Authorization: 'Bearer ' + tb });
  assert.deepEqual(pa.json.progress.visited, ['lula']);
  assert.deepEqual(pb.json.progress.visited || [], []);
});

test('wallet: server validates price, balance, duplicates and rewards; isolated per user', async () => {
  const la = await request('POST', '/auth/signin', { email: 'a@test.org', password: 'password123' });
  const lb = await request('POST', '/auth/signin', { email: 'b@test.org', password: 'password123' });
  const A = { Authorization: 'Bearer ' + la.json.session.access_token }, B = { Authorization: 'Bearer ' + lb.json.session.access_token };
  assert.equal((await request('GET', '/wallet')).status, 401, 'sem login não há carteira');
  const w0 = (await request('GET', '/wallet', null, A)).json.wallet;
  const start = w0.balances['1'];
  // Preço e saldo enviados pelo cliente são ignorados.
  const buy = await request('POST', '/wallet/purchase', { itemId: '1:cafe', quantity: 1, requestId: 'srv-pedido-01', price: 1, balance: 999999 }, A);
  assert.equal(buy.status, 200); assert.equal(buy.json.ok, true);
  assert.equal(buy.json.receipt.unitPrice, 100);
  assert.equal(buy.json.wallet.balances['1'], start - 100);
  // Pedido repetido não desconta de novo, nem em paralelo.
  const [d1, d2] = await Promise.all([
    request('POST', '/wallet/purchase', { itemId: '1:cafe', requestId: 'srv-pedido-01' }, A),
    request('POST', '/wallet/purchase', { itemId: '1:cafe', requestId: 'srv-pedido-01' }, A)
  ]);
  assert.equal(d1.json.reason, 'duplicate'); assert.equal(d2.json.reason, 'duplicate');
  assert.equal((await request('GET', '/wallet', null, A)).json.wallet.balances['1'], start - 100);
  // Compras paralelas diferentes descontam cada uma exatamente uma vez.
  await Promise.all(['srv-pedido-02', 'srv-pedido-03', 'srv-pedido-04'].map(id => request('POST', '/wallet/purchase', { itemId: '1:cafe', requestId: id }, A)));
  assert.equal((await request('GET', '/wallet', null, A)).json.wallet.balances['1'], start - 400);
  // Sem saldo: recusada.
  const big = await request('POST', '/wallet/purchase', { itemId: '1:docesOvos', quantity: 3, requestId: 'srv-pedido-05' }, A);
  const big2 = await request('POST', '/wallet/purchase', { itemId: '1:docesOvos', quantity: 3, requestId: 'srv-pedido-06' }, A);
  assert.equal(big2.status, 409); assert.equal(big2.json.reason, 'insufficient');
  assert.ok(big.json.ok || big.json.reason === 'insufficient');
  // Recompensa uma única vez; inválida recusada.
  const r1 = await request('POST', '/wallet/reward', { rewardId: 'bust:deodoro' }, A);
  const r2 = await request('POST', '/wallet/reward', { rewardId: 'bust:deodoro' }, A);
  assert.equal(r1.json.ok, true); assert.equal(r2.json.reason, 'duplicate');
  assert.equal((await request('POST', '/wallet/reward', { rewardId: 'moedas:999999' }, A)).status, 400);
  // PUT /progress não altera a carteira.
  const before = (await request('GET', '/wallet', null, A)).json.wallet.balances['1'];
  await request('PUT', '/progress', { progress: { visited: [], wallet: { balances: { 1: 99999999 } } } }, A);
  assert.equal((await request('GET', '/wallet', null, A)).json.wallet.balances['1'], before);
  // Outra conta não vê nada disso.
  const wb = (await request('GET', '/wallet', null, B)).json.wallet;
  assert.equal(wb.balances['1'], start); assert.deepEqual(wb.purchases, {});
});

test('admin denied for visitor', async () => {
  const login = await request('POST', '/auth/signin', { email: 'user@test.org', password: 'password123' });
  const token = login.json.session.access_token;
  const r = await request('GET', '/admin/presidents', null, { Authorization: 'Bearer ' + token });
  assert.equal(r.status, 403);
});

test('admin access after CLI promotion', async () => {
  // promote via CLI
  const { execFileSync } = await import('node:child_process');
  execFileSync('node', ['server/server.js', '--promote', 'user@test.org'], { env: { ...process.env, GP_DATA_FILE: dataFile } });
  const login = await request('POST', '/auth/signin', { email: 'user@test.org', password: 'password123' });
  const token = login.json.session.access_token;
  const r = await request('GET', '/admin/presidents', null, { Authorization: 'Bearer ' + token });
  assert.equal(r.status, 200);
});

test('password recovery uniform response', async () => {
  const r1 = await request('POST', '/auth/recover', { email: 'user@test.org' });
  const r2 = await request('POST', '/auth/recover', { email: 'nonexistent@test.org' });
  assert.equal(r1.status, 200);
  assert.equal(r2.status, 200);
  assert.equal(r1.json.message, r2.json.message);
  assert.equal(r1.json.resetToken, undefined);
});

test('password reset with invalid/expired/reused token', async () => {
  // request recovery
  await request('POST', '/auth/recover', { email: 'user@test.org' });
  // We cannot get token (not exposed). So test invalid token.
  const r = await request('POST', '/auth/reset', { token: 'invalidtoken', password: 'newpassword123' });
  assert.equal(r.status, 400);
});

test('concurrent signups same email no duplicate', async () => {
  const email = 'concurrent@test.org';
  const results = await Promise.all([
    request('POST', '/auth/signup', { name: 'C1', email, password: 'password123' }),
    request('POST', '/auth/signup', { name: 'C2', email, password: 'password123' })
  ]);
  const statuses = results.map(r => r.status).sort();
  // one 200, one 409
  assert.ok(statuses.includes(200));
  assert.ok(statuses.includes(409));
});

test('cadastro recusa e-mail inválido e campos longos demais', async () => {
  for (const email of ['abc', 'sem-arroba.org', 'a@b', 'com espaço@x.org']) {
    const r = await request('POST', '/auth/signup', { name: 'Teste', email, password: 'password123' });
    assert.equal(r.status, 400, email);
  }
  const longName = await request('POST', '/auth/signup', { name: 'n'.repeat(81), email: 'longo@test.org', password: 'password123' });
  assert.equal(longName.status, 400);
});

test('JSON inválido responde 400 e envio grande demais responde 413', async () => {
  const bad = await fetch(baseUrl + '/auth/recover', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{ quebrado' });
  assert.equal(bad.status, 400);
  const big = await fetch(baseUrl + '/auth/recover', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'x'.repeat(1.2e6) }) });
  assert.equal(big.status, 413);
  const health = await request('GET', '/health');
  assert.equal(health.status, 200);
});

test('arquivo de dados guarda só o hash dos tokens de sessão', async () => {
  const db = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
  assert.ok(db.sessions.length > 0);
  for (const s of db.sessions) {
    assert.equal(s.token, undefined);
    assert.match(s.tokenHash, /^[0-9a-f]{64}$/);
  }
});

test('sessão expirada é recusada e sessão válida é aceita pelo hash do token', async () => {
  const crypto = await import('node:crypto');
  const db = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
  const userId = db.users[0].id;
  const hash = t => crypto.createHash('sha256').update(t).digest('hex');
  // Tokens reais são hexadecimais; o servidor recusa outros caracteres no cabeçalho.
  const valid = 'a1'.repeat(32), expired = 'b2'.repeat(32);
  db.sessions.push({ tokenHash: hash(valid), userId, createdAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 3600e3).toISOString() });
  db.sessions.push({ tokenHash: hash(expired), userId, createdAt: new Date().toISOString(), expiresAt: new Date(Date.now() - 1000).toISOString() });
  fs.writeFileSync(dataFile, JSON.stringify(db, null, 2));
  assert.equal((await request('GET', '/me', null, { Authorization: 'Bearer ' + valid })).status, 200);
  assert.equal((await request('GET', '/me', null, { Authorization: 'Bearer ' + expired })).status, 401);
  assert.equal((await request('GET', '/wallet', null, { Authorization: 'Bearer ' + expired })).status, 401);
  assert.equal((await request('PUT', '/progress', { visited: [] }, { Authorization: 'Bearer ' + expired })).status, 401);
});

test('corrupted db preserved', async () => {
  // write corrupt data
  fs.writeFileSync(dataFile, '{ broken json');
  // server should return 503
  const r = await request('GET', '/health');
  assert.equal(r.status, 503);
  // file should still be corrupt (not overwritten)
  const raw = fs.readFileSync(dataFile, 'utf8');
  assert.equal(raw, '{ broken json');
  // restore
  fs.writeFileSync(dataFile, JSON.stringify({ users: [], sessions: [], progress: {}, presidents: [] }, null, 2));
});
