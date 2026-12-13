import test from 'node:test';
import assert from 'node:assert/strict';

// Ambiente mínimo de navegador para os módulos de progresso e pontuação.
const store = new Map();
globalThis.localStorage = {getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k)};
globalThis.window = {location: {origin: 'http://localhost:8000', hostname: 'localhost'}};
const calls = [];
globalThis.fetch = async (url, opts = {}) => { calls.push({url, opts}); return {ok: false, status: 0, json: async () => ({})}; };

const {recordAction, loadScore, loadRanking, loadPassport, scoreMode, guestSnapshot} = await import('../dist/score-store.js');
const {PROGRESS_STORAGE_KEY} = await import('../dist/progress.js');
const {ACCOUNT_STORAGE_KEY} = await import('../dist/account.js');
const {quizAction} = await import('../dist/explorer-ui.js');
const {roomSession} = await import('../dist/quiz-bank.js');

test('convidado: pontuação local persiste após "recarregar" e não duplica', async () => {
  store.clear(); delete window.GP_BACKEND;
  assert.equal(scoreMode(), 'convidado');
  const a = await recordAction({type: 'meet', id: 'deodoro'});
  assert.equal(a.gained[0].points, 10); assert.equal(a.mode, 'convidado');
  const b = await recordAction({type: 'meet', id: 'deodoro'});
  assert.equal(b.gained.length, 0);
  // Recarregar = ler de novo do armazenamento.
  assert.equal(JSON.parse(store.get(PROGRESS_STORAGE_KEY)).score.met.deodoro !== undefined, true);
  assert.equal((await loadPassport()).summary.points, 10);
  assert.equal(calls.length, 0, 'convidado não envia nada a servidores');
});

test('convidado: ranking é LOCAL DEMONSTRATIVO, só com este dispositivo, sem participantes fictícios', async () => {
  const r = await loadRanking({period: 'all'});
  assert.equal(r.demo, true); assert.equal(r.entries.length, 1); assert.equal(r.entries[0].me, true);
  assert.match(r.entries[0].nickname, /convidado/);
  store.clear();
  assert.equal((await loadRanking()).entries.length, 0, 'sem pontos, ranking vazio');
});

test('contas no mesmo navegador não misturam pontuação (isolamento por conta)', async () => {
  store.clear();
  window.GP_BACKEND = {provider: 'local', url: 'http://localhost:8787'};
  globalThis.fetch = async (url, opts = {}) => {
    const body = opts.body ? JSON.parse(opts.body) : {};
    // Servidor simulado: devolve o estado recebido como "validado".
    const {applyActions} = await import('../dist/ranking.js');
    const r = applyActions({}, body.actions || []);
    return {ok: true, status: 200, json: async () => ({ok: true, gained: r.gained, summary: {}, score: r.state, rejected: []})};
  };
  store.set(ACCOUNT_STORAGE_KEY, JSON.stringify({accessToken: 't1', user: {id: 'conta-1'}}));
  assert.equal(scoreMode(), 'conta');
  await recordAction({type: 'meet', id: 'lula'});
  assert.ok(loadScore().met.lula);
  store.set(ACCOUNT_STORAGE_KEY, JSON.stringify({accessToken: 't2', user: {id: 'conta-2'}}));
  assert.equal(loadScore().met.lula, undefined, 'a conta 2 não vê a pontuação da conta 1');
  store.delete(ACCOUNT_STORAGE_KEY);
  assert.equal(loadScore().met.lula, undefined, 'nem o convidado');
  delete window.GP_BACKEND;
});

test('sem rede, ações da conta ficam na fila e são reenviadas depois', async () => {
  store.clear();
  window.GP_BACKEND = {provider: 'local', url: 'http://localhost:8787'};
  store.set(ACCOUNT_STORAGE_KEY, JSON.stringify({accessToken: 't1', user: {id: 'conta-1'}}));
  globalThis.fetch = async () => { throw new Error('offline'); };
  const r = await recordAction({type: 'meet', id: 'jk'});
  assert.equal(r.ok, false); assert.equal(r.reason, 'network');
  let sent = null;
  globalThis.fetch = async (url, opts) => { if (String(url).endsWith('/score/actions')) sent = JSON.parse(opts.body); return {ok: true, status: 200, json: async () => ({ok: true, gained: [], score: {}, summary: {}, rejected: []})}; };
  await recordAction({type: 'meet', id: 'sarney'});
  assert.deepEqual(sent.actions.map(a => a.id), ['jk', 'sarney']);
  delete window.GP_BACKEND; store.clear();
});

test('migração: progresso de convidado é identificado para confirmação', () => {
  store.clear();
  store.set(PROGRESS_STORAGE_KEY, JSON.stringify({visited: ['deodoro', 'lula'], score: {rooms: {1: '2026-12-01'}}}));
  const snap = guestSnapshot();
  assert.deepEqual(snap.met.sort(), ['deodoro', 'lula']); assert.deepEqual(snap.rooms, [1]); assert.equal(snap.importedTo, null);
});

test('quiz concluído vira ação com o TEXTO da alternativa (ordem embaralhada)', () => {
  const qs = roomSession(2);
  const answers = qs.map(q => q.answer);
  const a = quizAction(qs, answers, 'room', 2);
  assert.equal(a.type, 'quiz'); assert.equal(a.answers.length, qs.length);
  a.answers.forEach((x, i) => assert.equal(x.option, qs[i].options[qs[i].answer]));
});
