import test from 'node:test';
import assert from 'node:assert/strict';
import {CATALOG, ROOMS} from '../dist/catalog.js';
import {QUESTION_BANK, ALL_QUESTIONS, shuffle, sample, shuffleOptions, roomSession, generalSession, ROOM_SESSION_SIZE} from '../dist/quiz-bank.js';
import {createQuiz} from '../dist/model.js';

// Gerador determinístico para os testes de sorteio.
function seeded(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; }; }
const norm = s => s.normalize('NFC').toLowerCase();

test('banco tem 10 questões por sala e 60 no total, com IDs únicos', () => {
  for (const r of ROOMS) assert.equal(QUESTION_BANK[r.id].length, 10, 'sala ' + r.id);
  assert.equal(ALL_QUESTIONS.length, 60);
  assert.equal(new Set(ALL_QUESTIONS.map(q => q.id)).size, 60);
  assert.equal(new Set(ALL_QUESTIONS.map(q => norm(q.question))).size, 60, 'enunciados distintos');
});

test('cada questão é válida: sala, quatro alternativas distintas, resposta, explicação e fonte', () => {
  for (const q of ALL_QUESTIONS) {
    assert.ok(ROOMS.some(r => r.id === q.room), q.id);
    assert.ok(q.period.includes(ROOMS.find(r => r.id === q.room).years), q.id);
    assert.ok(q.question.trim().endsWith('?'), q.id);
    assert.equal(q.options.length, 4, q.id);
    assert.equal(new Set(q.options.map(norm)).size, 4, q.id + ': alternativas duplicadas');
    assert.ok(q.options.every(o => o.trim().length > 0), q.id);
    assert.ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 4, q.id);
    assert.ok(q.explanation.length > 20, q.id);
    assert.match(q.source, /^https:\/\//, q.id);
    assert.ok(q.sourceName, q.id);
  }
});

test('cada questão tem apoio no texto da ficha correspondente (sem conteúdo inventado)', () => {
  for (const q of ALL_QUESTIONS) {
    const p = CATALOG.find(x => x.id === q.panel);
    assert.ok(p, q.id + ': ficha inexistente');
    assert.ok(p.room === q.room || p.relatedRooms?.includes(q.room), q.id + ': ficha de outra sala');
    assert.ok(norm(p.narration).includes(norm(q.evidence)), q.id + ': trecho não encontrado na ficha de ' + p.id);
    assert.equal(q.source, p.source, q.id);
  }
});

test('embaralhamento preserva elementos e a resposta correta', () => {
  const rng = seeded(7);
  assert.deepEqual(shuffle([1, 2, 3, 4, 5], rng).sort(), [1, 2, 3, 4, 5]);
  for (const q of ALL_QUESTIONS) for (let k = 0; k < 5; k++) {
    const s = shuffleOptions(q, rng);
    assert.equal(s.options[s.answer], q.options[q.answer], q.id);
    assert.deepEqual([...s.options].sort(), [...q.options].sort(), q.id);
  }
  // A resposta certa não fica sempre na primeira posição.
  const positions = new Set(ALL_QUESTIONS.map(q => shuffleOptions(q, rng).answer));
  assert.ok(positions.size >= 3);
});

test('sessão da sala tem 5 questões sorteadas, sem repetição, todas da sala', () => {
  for (const r of ROOMS) for (let seed = 1; seed < 30; seed++) {
    const s = roomSession(r.id, seeded(seed));
    assert.equal(s.length, ROOM_SESSION_SIZE);
    assert.equal(new Set(s.map(q => q.id)).size, ROOM_SESSION_SIZE);
    assert.ok(s.every(q => q.room === r.id));
  }
  assert.equal(sample([1, 2], 5).length, 2);
  // Sorteios diferentes produzem conjuntos diferentes.
  const sets = new Set(Array.from({length: 20}, (_, i) => roomSession(2, seeded(i + 1)).map(q => q.id).sort().join()));
  assert.ok(sets.size > 1);
});

test('revisão geral tem 12 questões, 2 de cada sala, sem repetição', () => {
  for (let seed = 1; seed < 30; seed++) {
    const s = generalSession(seeded(seed));
    assert.equal(s.length, 12);
    assert.equal(new Set(s.map(q => q.id)).size, 12);
    for (const r of ROOMS) assert.equal(s.filter(q => q.room === r.id).length, 2);
  }
});

test('pontuação não duplica com cliques repetidos e reinício zera o placar', () => {
  const qs = roomSession(1, seeded(3)), quiz = createQuiz(qs);
  assert.equal(quiz.answer(qs[0].answer), true);
  for (let i = 0; i < 5; i++) assert.equal(quiz.answer(qs[0].answer), false);
  assert.equal(quiz.answer((qs[0].answer + 1) % 4), false, 'não troca a resposta já dada');
  assert.equal(quiz.score, 1);
  assert.equal(quiz.next(), true);
  assert.equal(quiz.next(), false, 'não avança sem responder');
  for (let i = 1; i < qs.length; i++) { quiz.answer(qs[i].answer); quiz.answer(qs[i].answer); quiz.next(); }
  assert.equal(quiz.complete, true);
  assert.equal(quiz.score, qs.length);
  assert.equal(quiz.answer(0), false, 'quiz concluído não aceita respostas');
  quiz.reset();
  assert.equal(quiz.score, 0);
  assert.equal(quiz.index, 0);
});

test('questões distribuídas por temas em todas as salas', async () => {
  const {TOPICS} = await import('../dist/quiz-bank.js');
  for (const q of ALL_QUESTIONS) assert.ok(TOPICS[q.topic], q.id + ': tema inválido');
  for (const r of ROOMS) assert.ok(new Set(QUESTION_BANK[r.id].map(q => q.topic)).size >= 3, 'sala ' + r.id);
  assert.equal(new Set(ALL_QUESTIONS.map(q => q.topic)).size, Object.keys(TOPICS).length, 'todos os temas aparecem');
});

test('temas para revisar agrupam só as questões erradas, com a ficha relacionada', async () => {
  const {reviewTopics} = await import('../dist/quiz-bank.js');
  const qs = roomSession(4, seeded(11));
  const allRight = qs.map(q => q.answer);
  assert.deepEqual(reviewTopics(qs, allRight), []);
  const wrong = qs.map((q, i) => i < 2 ? (q.answer + 1) % 4 : q.answer);
  const groups = reviewTopics(qs, wrong);
  const panels = groups.flatMap(g => g.panels);
  assert.ok(panels.includes(qs[0].panel) && panels.includes(qs[1].panel));
  assert.ok(groups.every(g => g.label));
});

test('resposta confirmada não muda e não se avança sem responder', () => {
  const qs = roomSession(6, seeded(5)), quiz = createQuiz(qs);
  assert.equal(quiz.next(), false);
  const wrong = (qs[0].answer + 1) % 4;
  assert.equal(quiz.answer(wrong), true);
  assert.equal(quiz.answer(qs[0].answer), false, 'não troca para a certa depois de confirmar');
  assert.equal(quiz.answers[0], wrong);
  assert.equal(quiz.score, 0);
});
