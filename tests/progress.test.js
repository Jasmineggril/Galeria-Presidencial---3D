import test from 'node:test';
import assert from 'node:assert/strict';

// localStorage e window mínimos para o módulo de progresso no Node.
const store = new Map();
globalThis.localStorage = { getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };
globalThis.window = { location: { origin: 'http://localhost:8000', hostname: 'localhost' } };
globalThis.fetch = async () => ({ ok: false, json: async () => ({}) });

const { loadProgress, saveQuizResult, quizBadge, progressKey, PROGRESS_STORAGE_KEY, MASTERY_RATIO } = await import('../dist/progress.js');
const { ACCOUNT_STORAGE_KEY } = await import('../dist/account.js');

test('convidado: resultado do quiz fica salvo neste dispositivo, com última, melhor e tentativas', () => {
  store.clear();
  assert.equal(progressKey(), PROGRESS_STORAGE_KEY);
  saveQuizResult('sala-1', 2, 5);
  saveQuizResult('sala-1', 5, 5);
  saveQuizResult('sala-1', 3, 5);
  const r = JSON.parse(store.get(PROGRESS_STORAGE_KEY)).quizResults['sala-1'];
  assert.equal(r.score, 3); assert.equal(r.total, 5); assert.equal(r.best, 1); assert.equal(r.attempts, 3);
  assert.deepEqual(loadProgress().quizResults['sala-1'], r, 'recarregar devolve o mesmo resultado');
});

test('resultados inválidos não são gravados', () => {
  store.clear();
  for (const [s, t] of [[6, 5], [-1, 5], [1, 0], [1.5, 5], ['3', 5]]) saveQuizResult('sala-2', s, t);
  assert.equal(loadProgress().quizResults['sala-2'], undefined);
});

test('selo: concluir não é o mesmo que dominar (80%)', () => {
  assert.equal(MASTERY_RATIO, 0.8);
  assert.deepEqual(quizBadge(undefined), { completed: false, mastered: false });
  assert.deepEqual(quizBadge({ score: 3, total: 5, best: 0.6 }), { completed: true, mastered: false });
  assert.deepEqual(quizBadge({ score: 4, total: 5 }), { completed: true, mastered: true });
  assert.deepEqual(quizBadge({ score: 2, total: 5, best: 1 }), { completed: true, mastered: true }, 'domínio alcançado antes continua');
});

test('contas diferentes no mesmo navegador não misturam resultados', () => {
  store.clear();
  window.GP_BACKEND = { provider: 'local', url: 'http://localhost:8787' };
  saveQuizResult('sala-1', 1, 5); // sem sessão: convidado
  store.set(ACCOUNT_STORAGE_KEY, JSON.stringify({ accessToken: 'a', user: { id: 'u1', email: 'a@x.org' } }));
  assert.equal(progressKey(), PROGRESS_STORAGE_KEY + ':u1');
  assert.equal(loadProgress().quizResults['sala-1'], undefined, 'conta nova não herda o convidado');
  saveQuizResult('sala-1', 5, 5);
  store.set(ACCOUNT_STORAGE_KEY, JSON.stringify({ accessToken: 'b', user: { id: 'u2', email: 'b@x.org' } }));
  assert.equal(loadProgress().quizResults['sala-1'], undefined, 'segunda conta não vê a primeira');
  store.delete(ACCOUNT_STORAGE_KEY);
  assert.equal(loadProgress().quizResults['sala-1'].score, 1, 'convidado mantém o seu');
  // Sem backend configurado, uma sessão antiga não cria perfil separado.
  delete window.GP_BACKEND;
  store.set(ACCOUNT_STORAGE_KEY, JSON.stringify({ accessToken: 'a', user: { id: 'u1' } }));
  assert.equal(progressKey(), PROGRESS_STORAGE_KEY);
});
