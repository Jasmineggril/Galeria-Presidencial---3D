import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn, execSync, execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {QUESTION_BANK} from '../dist/quiz-bank.js';
import {CATALOG} from '../dist/catalog.js';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gp-rank-'));
const dataFile = path.join(tmpDir, 'db.json');
let server, baseUrl;

function request(method, p, body, token) {
  const headers = {'Content-Type': 'application/json'};
  if (token) headers.Authorization = 'Bearer ' + token;
  return fetch(baseUrl + p, {method, headers, body: body ? JSON.stringify(body) : undefined})
    .then(async r => ({status: r.status, json: await r.json().catch(() => null)}));
}
const db = () => JSON.parse(fs.readFileSync(dataFile, 'utf8'));
let seq = 0;
async function signup(extra = {}) {
  const n = ++seq;
  const body = {name: 'Pessoa ' + n, nickname: 'explorador' + n, email: `p${n}@test.org`, password: 'senha1234', acceptTerms: true, ...extra};
  const r = await request('POST', '/auth/signup', body);
  assert.equal(r.status, 200, JSON.stringify(r.json));
  return {token: r.json.session.access_token, user: r.json.session.user, ...body};
}
const roomQuiz = (room, correct, ids = QUESTION_BANK[room].slice(0, 5)) => ({type: 'quiz', scope: 'room', room, answers: ids.map((q, i) => ({id: q.id, option: i < correct ? q.options[q.answer] : q.options[(q.answer + 1) % q.options.length]}))});

test.before(async () => {
  const port = 19600 + Math.floor(Math.random() * 300);
  baseUrl = 'http://127.0.0.1:' + port;
  server = spawn('node', ['server/server.js'], {env: {...process.env, PORT: String(port), GP_DATA_FILE: dataFile, GP_RATE_SIGNUP: '500', GP_RATE_SIGNIN: '500'}, stdio: 'ignore'});
  for (let i = 0; i < 50; i++) { try { if ((await fetch(baseUrl + '/health')).ok) break; } catch {} await new Promise(r => setTimeout(r, 100)); }
});
test.after(async () => {
  if (server?.pid) { if (process.platform === 'win32') { try { execSync('taskkill /F /PID ' + server.pid, {stdio: 'ignore'}); } catch {} } else server.kill('SIGTERM'); }
  await new Promise(r => setTimeout(r, 400));
  try { fs.rmSync(tmpDir, {recursive: true, force: true}); } catch {}
  process.exit(0);
});

test('cadastro: termos obrigatórios, senha fraca, apelido inválido e e-mail inválido são recusados', async () => {
  const base = {name: 'Ana', nickname: 'ana_teste', email: 'ana@test.org', password: 'senha1234'};
  for (const body of [{...base}, {...base, acceptTerms: true, password: 'curta1'}, {...base, acceptTerms: true, password: 'somenteletras'}, {...base, acceptTerms: true, nickname: 'a b'}, {...base, acceptTerms: true, nickname: 'Admin123'}, {...base, acceptTerms: true, email: 'sem-arroba'}]) {
    const r = await request('POST', '/auth/signup', body);
    assert.equal(r.status, 400, JSON.stringify(body)); assert.ok(r.json.message);
  }
});

test('apelido exclusivo (sem diferenciar maiúsculas, acentos ou separadores) e e-mail único', async () => {
  const a = await signup({nickname: 'Exploradora_2026'});
  const dupNick = await request('POST', '/auth/signup', {name: 'B', nickname: 'exploradora2026', email: 'outra@test.org', password: 'senha1234', acceptTerms: true});
  assert.equal(dupNick.status, 409); assert.match(dupNick.json.message, /apelido/);
  const dupMail = await request('POST', '/auth/signup', {name: 'B', nickname: 'outro_nick', email: a.email.toUpperCase(), password: 'senha1234', acceptTerms: true});
  assert.equal(dupMail.status, 409); assert.match(dupMail.json.message, /e-mail/);
  const check = await request('GET', '/auth/nickname?value=EXPLORADORA-2026');
  assert.equal(check.json.available, false);
  assert.equal((await request('GET', '/auth/nickname?value=livre_123')).json.available, true);
});

test('sessão: token guardado só como hash; sessão expirada é recusada; logout revoga', async () => {
  const a = await signup();
  const stored = db().sessions.filter(s => s.userId === a.user.id);
  assert.ok(stored.length && stored.every(s => s.tokenHash && !s.token), 'nenhum token em claro no banco');
  assert.ok(!JSON.stringify(db()).includes(a.token));
  assert.ok(!JSON.stringify(db()).includes('senha1234'), 'senha nunca guardada em claro');
  // Expira a sessão diretamente no banco.
  const data = db(); data.sessions.filter(s => s.userId === a.user.id).forEach(s => s.expiresAt = '2000-01-01T00:00:00Z'); fs.writeFileSync(dataFile, JSON.stringify(data));
  assert.equal((await request('GET', '/me', null, a.token)).status, 401);
  const login = await request('POST', '/auth/signin', {email: a.email, password: a.password});
  assert.equal(login.status, 200);
  await request('POST', '/auth/logout', {}, login.json.session.access_token);
  assert.equal((await request('GET', '/me', null, login.json.session.access_token)).status, 401);
});

test('proteção contra tentativas excessivas: bloqueio por conta após 5 falhas', async () => {
  const a = await signup();
  for (let i = 0; i < 5; i++) assert.equal((await request('POST', '/auth/signin', {email: a.email, password: 'errada123'})).status, 401);
  const locked = await request('POST', '/auth/signin', {email: a.email, password: a.password});
  assert.equal(locked.status, 429); assert.match(locked.json.message, /bloqueado/);
  // Mensagem de erro não revela se o e-mail existe.
  const ghost = await request('POST', '/auth/signin', {email: 'ninguem@test.org', password: 'errada123'});
  assert.equal(ghost.json.message, 'E-mail ou senha incorretos.');
});

test('alteração de senha encerra as outras sessões e exige a senha atual', async () => {
  const a = await signup();
  const other = (await request('POST', '/auth/signin', {email: a.email, password: a.password})).json.session.access_token;
  assert.equal((await request('POST', '/auth/password', {currentPassword: 'errada', newPassword: 'nova12345'}, a.token)).status, 400);
  const ok = await request('POST', '/auth/password', {currentPassword: a.password, newPassword: 'nova12345'}, a.token);
  assert.equal(ok.status, 200);
  assert.equal((await request('GET', '/me', null, a.token)).status, 200, 'sessão atual continua');
  assert.equal((await request('GET', '/me', null, other)).status, 401, 'outra sessão encerrada');
  assert.equal((await request('POST', '/auth/signin', {email: a.email, password: 'nova12345'})).status, 200);
});

test('pontuação validada no servidor: pontos enviados pelo navegador são ignorados; duplicidade bloqueada', async () => {
  const a = await signup({rankingOptIn: true});
  const r1 = await request('POST', '/score/actions', {actions: [{type: 'meet', id: 'deodoro'}, {type: 'meet', id: 'deodoro'}, {type: 'pontos', points: 99999}, {type: 'meet', id: 'deodoro', points: 5000}]}, a.token);
  assert.equal(r1.status, 200);
  assert.equal(r1.json.summary.points, 10);
  assert.equal(r1.json.rejected.length, 1);
  // Quiz com alternativa inventada: recusado.
  const bad = roomQuiz(1, 5); bad.answers[0].option = 'Inventada';
  assert.equal((await request('POST', '/score/actions', {actions: [bad]}, a.token)).json.summary.points, 10);
  const q = await request('POST', '/score/actions', {actions: [roomQuiz(1, 4)]}, a.token);
  assert.equal(q.json.summary.points, 10 + 4 * 20 + 50);
  // PUT /progress não altera a pontuação.
  await request('PUT', '/progress', {progress: {visited: [], score: {awards: {hack: {points: 100000, at: '2026-12-01'}}}}}, a.token);
  assert.equal((await request('GET', '/score/me', null, a.token)).json.summary.points, 140);
  assert.ok(db().audit.some(e => e.type === 'score-rejected'));
});

test('ranking: só participantes optantes, só apelidos, posição própria, períodos e sala', async () => {
  const p1 = await signup({rankingOptIn: true});
  const p2 = await signup({rankingOptIn: true});
  const hidden = await signup({rankingOptIn: false});
  for (const [who, ids] of [[p1, ['lula', 'dilma', 'temer']], [p2, ['vargas']], [hidden, CATALOG.slice(0, 20).map(p => p.id)]]) {
    await request('POST', '/score/actions', {actions: ids.map(id => ({type: 'meet', id}))}, who.token);
  }
  const r = await request('GET', '/ranking?period=all', null, p2.token);
  const text = JSON.stringify(r.json);
  assert.ok(!text.includes('@test.org'), 'sem e-mails'); assert.ok(!text.includes('Pessoa '), 'sem nomes');
  assert.ok(!r.json.entries.some(e => e.nickname === hidden.nickname), 'quem não optou não aparece');
  const me = r.json.entries.find(e => e.me); assert.equal(me.nickname, p2.nickname);
  assert.equal(r.json.me.participating, true);
  const room6 = await request('GET', '/ranking?room=6', null, p1.token);
  assert.equal(room6.json.entries.find(e => e.me).points, 30);
  assert.ok(!room6.json.entries.some(e => e.nickname === p2.nickname), 'sem pontos na sala 6, não aparece');
  for (const period of ['week', 'month']) assert.ok((await request('GET', '/ranking?period=' + period)).json.entries.some(e => e.nickname === p1.nickname));
  const hiddenMe = await request('GET', '/ranking', null, hidden.token);
  assert.equal(hiddenMe.json.me.participating, false); assert.equal(hiddenMe.json.me.position, null); assert.equal(hiddenMe.json.me.points, 200 + 3 * 50, '20 presidentes + salas 1, 2 e 3 exploradas');
  // Sair do ranking remove a pessoa da classificação.
  await request('PUT', '/me', {rankingOptIn: false}, p1.token);
  assert.ok(!(await request('GET', '/ranking')).json.entries.some(e => e.nickname === p1.nickname));
});

test('isolamento entre contas: pontuação, progresso e passaporte', async () => {
  const a = await signup(), b = await signup();
  await request('POST', '/score/actions', {actions: [{type: 'meet', id: 'jk'}]}, a.token);
  assert.equal((await request('GET', '/score/me', null, b.token)).json.summary.points, 0);
  assert.equal((await request('GET', '/score/me')).status, 401);
});

test('migração de convidado: uma única vez, sem recompensas em dobro', async () => {
  const a = await signup();
  await request('POST', '/score/actions', {actions: [{type: 'meet', id: 'deodoro'}]}, a.token);
  const imp = await request('POST', '/score/import', {met: ['deodoro', 'floriano', 'nao-existe'], rooms: [1]}, a.token);
  assert.equal(imp.status, 200);
  assert.equal(imp.json.summary.points, 10 + 10 + 50, 'deodoro não conta de novo; sala 1 explorada');
  assert.equal((await request('POST', '/score/import', {met: ['lula']}, a.token)).status, 409);
});

test('perfis: professor não ganha privilégio; só cria turmas após aprovação do admin', async () => {
  const teacher = await signup({profileType: 'professor'});
  assert.equal(teacher.user.user_metadata.role, 'visitor');
  assert.equal(teacher.user.user_metadata.teacher_status, 'pending');
  assert.equal((await request('POST', '/classes', {name: 'Turma A'}, teacher.token)).status, 403);
  assert.equal((await request('GET', '/admin/users', null, teacher.token)).status, 403);
  // Promoção administrativa somente pela linha de comando do servidor.
  const admin = await signup();
  execFileSync('node', ['server/server.js', '--promote', admin.email], {env: {...process.env, GP_DATA_FILE: dataFile}});
  const users = await request('GET', '/admin/users', null, admin.token);
  assert.equal(users.status, 200);
  assert.equal((await request('POST', '/admin/users/' + teacher.user.id, {teacherStatus: 'approved'}, admin.token)).status, 200);
  const cls = await request('POST', '/classes', {name: 'Turma A'}, teacher.token);
  assert.equal(cls.status, 200); assert.match(cls.json.class.code, /^[A-Z0-9]{6}$/);

  const student = await signup({profileType: 'estudante'});
  const minorNoConsent = await request('POST', '/classes/join', {code: cls.json.class.code, minor: true}, student.token);
  assert.equal(minorNoConsent.status, 400); assert.match(minorNoConsent.json.message, /responsável/);
  assert.equal((await request('POST', '/classes/join', {code: cls.json.class.code, minor: true, guardianConsent: true}, student.token)).status, 200);
  await request('POST', '/score/actions', {actions: [{type: 'meet', id: 'lula'}]}, student.token);
  const view = await request('GET', '/classes', null, teacher.token);
  const member = view.json.teaching[0].members[0];
  assert.equal(member.points, 10); assert.equal(member.name, student.name);
  assert.ok(!JSON.stringify(view.json).includes(student.email), 'professor não vê e-mail');
  // Outro professor aprovado não gerencia a turma alheia.
  const intruder = await signup({profileType: 'professor'});
  await request('POST', '/admin/users/' + intruder.user.id, {teacherStatus: 'approved'}, admin.token);
  assert.equal((await request('POST', '/classes/' + cls.json.class.id + '/activities', {title: 'X', kind: 'quiz'}, intruder.token)).status, 403);
  assert.equal((await request('POST', '/classes/' + cls.json.class.id + '/activities', {title: 'Quiz da Sala 1', kind: 'quiz', room: 1}, teacher.token)).status, 200);
  assert.equal((await request('GET', '/classes', null, student.token)).json.enrolled[0].activities.length, 1);
});

test('administração: moderação de apelido, suspensão, autoproteção e logs sem dados sensíveis', async () => {
  const admin = await signup();
  execFileSync('node', ['server/server.js', '--promote', admin.email], {env: {...process.env, GP_DATA_FILE: dataFile}});
  const target = await signup({rankingOptIn: true});
  await request('POST', '/score/actions', {actions: [{type: 'meet', id: 'fhc'}]}, target.token);
  await request('POST', '/admin/users/' + target.user.id, {nicknameHidden: true}, admin.token);
  assert.ok(!(await request('GET', '/ranking')).json.entries.some(e => e.nickname === target.nickname));
  assert.equal((await request('POST', '/admin/users/' + admin.user.id, {role: 'visitor'}, admin.token)).status, 400);
  await request('POST', '/admin/users/' + target.user.id, {disabled: true}, admin.token);
  assert.equal((await request('GET', '/me', null, target.token)).status, 401);
  assert.equal((await request('POST', '/auth/signin', {email: target.email, password: target.password})).status, 403);
  const logs = await request('GET', '/admin/logs', null, admin.token);
  assert.ok(logs.json.items.length > 0);
  const t = JSON.stringify(logs.json);
  assert.ok(!t.includes('@test.org') && !t.includes('senha1234') && !t.includes(admin.token));
  assert.equal((await request('GET', '/admin/ranking', null, admin.token)).status, 200);
  assert.equal((await request('GET', '/admin/logs', null, target.token)).status, 403);
});

test('LGPD: exportação sem hash de senha e exclusão completa da conta', async () => {
  const a = await signup({rankingOptIn: true});
  await request('POST', '/score/actions', {actions: [{type: 'meet', id: 'itamar'}]}, a.token);
  const exp = await request('GET', '/me/export', null, a.token);
  assert.equal(exp.status, 200); assert.equal(exp.json.user.passwordHash, undefined); assert.ok(exp.json.score.met.itamar);
  assert.equal((await request('DELETE', '/me', {password: 'errada'}, a.token)).status, 400);
  assert.equal((await request('DELETE', '/me', {password: a.password}, a.token)).status, 200);
  const data = db();
  assert.ok(!data.users.some(u => u.id === a.user.id)); assert.equal(data.scores[a.user.id], undefined);
  assert.ok(!data.sessions.some(s => s.userId === a.user.id));
  assert.ok(!(await request('GET', '/ranking')).json.entries.some(e => e.nickname === a.nickname));
});
