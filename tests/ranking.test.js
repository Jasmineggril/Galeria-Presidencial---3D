import test from 'node:test';
import assert from 'node:assert/strict';
import {
  POINTS, LEVELS, MAX_POINTS, MIN_QUIZ_INTERVAL_MS, applyAction, applyActions, emptyScore, normalizeScore,
  pointsOf, levelFor, rankEntries, summarize, achievementsFor, periodStart
} from '../dist/ranking.js';
import {QUESTION_BANK, ROOM_SESSION_SIZE, roomSession, generalSession} from '../dist/quiz-bank.js';
import {CATALOG} from '../dist/catalog.js';
import {passwordStrength, validateNickname, validateSignUp, validatePassword, nicknameKey, validatePasswordChange} from '../dist/forms.js';

const T0 = new Date('2026-12-07T15:00:00Z'); // segunda-feira
const later = (ms) => new Date(T0.getTime() + ms);
/** Responde um quiz da sala acertando `correct` questões (as primeiras). */
function quiz(room, correct, ids = QUESTION_BANK[room].slice(0, ROOM_SESSION_SIZE)) {
  return {type: 'quiz', scope: 'room', room, answers: ids.map((q, i) => ({id: q.id, option: i < correct ? q.options[q.answer] : q.options[(q.answer + 1) % q.options.length]}))};
}

test('pontuação por atividade segue a tabela', () => {
  assert.deepEqual({...POINTS}, {meet: 10, quiz: 50, firstTry: 20, mission: 100, explore: 50, tour: 200, object: 10, investigation: 80});
  let r = applyAction(emptyScore(), {type: 'meet', id: 'deodoro'}, T0);
  assert.equal(r.ok, true); assert.equal(pointsOf(r.state).points, 10);
  r = applyAction(r.state, quiz(1, 3), T0);
  // 3 acertos na 1ª tentativa (60) + quiz concluído (50)
  assert.equal(pointsOf(r.state).points, 10 + 60 + 50);
  assert.ok(r.gained.some(g => g.id === 'quiz:sala-1'));
});

test('sem pontuação duplicada: repetir ação, recarregar ou refazer quiz não pontua de novo', () => {
  let s = applyAction(emptyScore(), {type: 'meet', id: 'lula'}, T0).state;
  const again = applyAction(s, {type: 'meet', id: 'lula'}, T0);
  assert.equal(again.gained.length, 0);
  // "Recarregar": serializar e normalizar mantém as recompensas já obtidas.
  s = normalizeScore(JSON.parse(JSON.stringify(again.state)));
  assert.equal(applyAction(s, {type: 'meet', id: 'lula'}, T0).gained.length, 0);
  s = applyAction(s, quiz(6, 5), T0).state;
  const before = pointsOf(s).points;
  const redo = applyAction(s, quiz(6, 5), later(MIN_QUIZ_INTERVAL_MS));
  assert.equal(redo.ok, true);
  assert.equal(pointsOf(redo.state).points, before, 'mesmas questões e mesmo quiz: nenhum ponto novo');
});

test('primeira tentativa: errar e depois acertar a mesma questão não dá os 20 pontos', () => {
  const ids = QUESTION_BANK[2].slice(0, 5);
  let s = applyAction(emptyScore(), quiz(2, 0, ids), T0).state;
  assert.equal(Object.values(s.awards).filter(a => a.kind === 'firstTry').length, 0);
  s = applyAction(s, quiz(2, 5, ids), later(MIN_QUIZ_INTERVAL_MS)).state;
  assert.equal(Object.values(s.awards).filter(a => a.kind === 'firstTry').length, 0);
  // Questões novas ainda podem render pontos de primeira tentativa.
  s = applyAction(s, quiz(2, 5, QUESTION_BANK[2].slice(5, 10)), later(2 * MIN_QUIZ_INTERVAL_MS)).state;
  assert.equal(Object.values(s.awards).filter(a => a.kind === 'firstTry').length, 5);
});

test('quiz inválido é recusado: questão de outra sala, repetida, alternativa inexistente ou contagem errada', () => {
  const good = quiz(1, 5);
  const bad = [
    {...good, answers: [...good.answers.slice(0, 4), {id: QUESTION_BANK[2][0].id, option: QUESTION_BANK[2][0].options[0]}]},
    {...good, answers: [...good.answers.slice(0, 4), good.answers[0]]},
    {...good, answers: [...good.answers.slice(0, 4), {id: good.answers[4].id, option: 'Resposta inventada'}]},
    {...good, answers: good.answers.slice(0, 3)},
    {...good, room: 9},
    {type: 'quiz', scope: 'tudo', answers: []},
    {type: 'pontos', points: 99999}
  ];
  for (const a of bad) { const r = applyAction(emptyScore(), a, T0); assert.equal(r.ok, false); assert.equal(pointsOf(r.state).points, 0); }
  assert.equal(applyAction(emptyScore(), {type: 'meet', id: 'inexistente'}, T0).ok, false);
});

test('sessões reais do quiz (sala e geral, com alternativas embaralhadas) são aceitas', () => {
  const asAction = (qs, scope, room) => ({type: 'quiz', scope, room, answers: qs.map(q => ({id: q.id, option: q.options[q.answer]}))});
  const r1 = applyAction(emptyScore(), asAction(roomSession(4), 'room', 4), T0);
  assert.equal(r1.ok, true); assert.equal(r1.state.quizzes['sala-4'].best, 1);
  const r2 = applyAction(r1.state, asAction(generalSession(), 'all', null), later(MIN_QUIZ_INTERVAL_MS));
  assert.equal(r2.ok, true); assert.ok(r2.state.awards['quiz:geral']);
});

test('quizzes em sequência rápida demais não pontuam (anti-automação)', () => {
  const s = applyAction(emptyScore(), quiz(3, 5, QUESTION_BANK[3].slice(0, 5)), T0).state;
  const fast = applyAction(s, quiz(3, 5, QUESTION_BANK[3].slice(5, 10)), later(2000));
  assert.equal(fast.ok, false); assert.equal(fast.reason, 'too-fast');
});

test('exploração de sala, missão e percurso completo são derivados (não reivindicáveis)', () => {
  const room1 = CATALOG.filter(p => p.room === 1).map(p => p.id);
  let s = applyActions(emptyScore(), room1.map(id => ({type: 'meet', id})), T0).state;
  assert.ok(s.awards['explore:sala-1']); assert.ok(!s.awards['mission:sala-1'], 'missão exige domínio no quiz');
  s = applyAction(s, quiz(1, 3), T0).state; // 60%: não domina
  assert.ok(!s.awards['mission:sala-1']);
  s = applyAction(s, quiz(1, 4, QUESTION_BANK[1].slice(5, 10)), later(MIN_QUIZ_INTERVAL_MS)).state; // 80%
  assert.ok(s.awards['mission:sala-1']);
  // Passar pelas seis salas sem conhecer ninguém não completa o percurso.
  s = applyActions(emptyScore(), [1, 2, 3, 4, 5, 6].map(room => ({type: 'room', room})), T0).state;
  assert.ok(!s.awards['tour:seis-salas']);
  const firstOfEach = [1, 2, 3, 4, 5, 6].map(r => CATALOG.find(p => p.room === r).id);
  s = applyActions(s, firstOfEach.map(id => ({type: 'meet', id})), T0).state;
  assert.equal(s.awards['tour:seis-salas'].points, 200);
  // Pedir diretamente uma recompensa derivada não funciona.
  assert.equal(applyAction(emptyScore(), {type: 'mission', id: 'mission:sala-1'}, T0).ok, false);
});

test('níveis progressivos e máximo coerente', () => {
  assert.deepEqual(LEVELS.map(l => l.name), ['Iniciante da História', 'Aprendiz da República', 'Explorador Histórico', 'Guardião da Memória', 'Mestre da História Brasileira']);
  for (let i = 1; i < LEVELS.length; i++) assert.ok(LEVELS[i].min > LEVELS[i - 1].min);
  assert.ok(LEVELS.at(-1).min < MAX_POINTS, 'o nível máximo é alcançável');
  assert.equal(MAX_POINTS, 36 * 10 + 7 * 50 + 60 * 20 + 6 * 150 + 200 + 12 * 10 + 6 * 80);
  assert.equal(levelFor(0).name, 'Iniciante da História');
  assert.equal(levelFor(299).id, 'iniciante'); assert.equal(levelFor(300).id, 'aprendiz');
  assert.equal(levelFor(MAX_POINTS).id, 'mestre'); assert.equal(levelFor(MAX_POINTS).progress, 1);
});

test('empates: mesma pontuação, mesma posição; quem chegou antes aparece primeiro; zero fica de fora', () => {
  const r = rankEntries([
    {key: 'a', nickname: 'Beta', points: 100, lastAt: '2026-12-02'},
    {key: 'b', nickname: 'Alfa', points: 100, lastAt: '2026-12-01'},
    {key: 'c', nickname: 'Gama', points: 300, lastAt: '2026-12-05'},
    {key: 'd', nickname: 'Delta', points: 50, lastAt: '2026-12-01'},
    {key: 'e', nickname: 'Zero', points: 0, lastAt: null}
  ]);
  assert.deepEqual(r.map(e => [e.nickname, e.position]), [['Gama', 1], ['Alfa', 2], ['Beta', 2], ['Delta', 4]]);
});

test('janelas semanal e mensal (horário de Brasília) e classificação por sala', () => {
  assert.equal(periodStart('week', new Date('2026-12-10T12:00:00Z')).toISOString(), '2026-12-07T03:00:00.000Z');
  assert.equal(periodStart('month', new Date('2026-12-10T12:00:00Z')).toISOString(), '2026-12-01T03:00:00.000Z');
  // Domingo 23h em Brasília ainda pertence à semana anterior.
  assert.equal(periodStart('week', new Date('2026-12-14T02:30:00Z')).toISOString(), '2026-12-07T03:00:00.000Z');
  let s = applyAction(emptyScore(), {type: 'meet', id: 'deodoro'}, new Date('2026-11-20T12:00:00Z')).state; // mês anterior
  s = applyAction(s, {type: 'meet', id: 'lula'}, new Date('2026-12-03T12:00:00Z')).state; // este mês, semana anterior
  s = applyAction(s, {type: 'meet', id: 'dilma'}, new Date('2026-12-09T12:00:00Z')).state; // esta semana
  const now = new Date('2026-12-10T12:00:00Z');
  assert.equal(pointsOf(s, {now}).points, 30);
  assert.equal(pointsOf(s, {period: 'month', now}).points, 20);
  assert.equal(pointsOf(s, {period: 'week', now}).points, 10);
  assert.equal(pointsOf(s, {room: 6, now}).points, 20);
  assert.equal(pointsOf(s, {room: 1, now}).points, 10);
});

test('passaporte resume nível, conquistas, missões e diário', () => {
  const s = applyActions(emptyScore(), [{type: 'room', room: 1}, {type: 'meet', id: 'deodoro'}], T0).state;
  const sum = summarize(s, T0);
  assert.equal(sum.points, 10); assert.equal(sum.met, 1); assert.deepEqual(sum.roomsVisited, [1]);
  assert.equal(sum.diary[0].id, 'deodoro'); assert.equal(sum.missions.length, 6);
  assert.ok(achievementsFor(s).find(a => a.id === 'primeiro-encontro').unlocked);
  assert.ok(!achievementsFor(s).find(a => a.id === 'galeria-completa').unlocked);
});

test('normalização descarta pontos injetados de forma inválida', () => {
  const s = normalizeScore({awards: {'x': {points: -50}, 'y': {points: 'muito'}, 'z': {points: 1.5}}, met: {fulano: 'x'}});
  assert.equal(pointsOf(s).points, 0); assert.deepEqual(s.met, {});
});

test('formulários: senha, força, apelido e confirmação', () => {
  assert.ok(validatePassword('abcdefgh')); assert.ok(validatePassword('12345678')); assert.equal(validatePassword('abcd1234'), null);
  assert.ok(passwordStrength('Abcdef1!xyz9').score >= 3); assert.equal(passwordStrength('aaaaaaaaaa').score, 0); assert.ok(passwordStrength('abc').score <= 1);
  assert.equal(validateNickname('Exploradora2026'), null);
  for (const bad of ['ab', 'tem espaço', 'a@b.com', 'Admin_Chefe', 'x'.repeat(21)]) assert.ok(validateNickname(bad), bad);
  assert.equal(nicknameKey('Exploradora_2026'), nicknameKey('exploradora2026'));
  assert.equal(nicknameKey('JOÃO'), nicknameKey('joao'));
  const e = validateSignUp({name: 'Ana', nickname: 'ana_r', email: 'ana@x.org', password: 'senha1234', confirm: 'outra123', acceptTerms: false}, {full: true});
  assert.deepEqual(Object.keys(e).sort(), ['acceptTerms', 'confirm']);
  assert.deepEqual(validatePasswordChange({current: 'abc12345', next: 'abc12345', confirm: 'abc12345'}).next, 'A nova senha deve ser diferente da atual.');
});
