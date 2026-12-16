/** Ranking dos Exploradores da História: regras de pontuação, níveis e conquistas.
 *
 * Módulo puro, usado pelo site (convidado, ranking local demonstrativo) e pelo
 * backend (conta, ranking competitivo), para que as regras sejam as mesmas.
 * Nada aqui confia em pontos enviados pelo navegador: o cliente envia apenas
 * AÇÕES (conhecer um presidente, entrar numa sala, responder um quiz) e as
 * recompensas são calculadas a partir delas.
 *
 * - Cada recompensa tem um ID estável e só conta uma vez por conta (recarregar
 *   a página, repetir o quiz ou reabrir uma ficha não pontua de novo).
 * - Acertos de quiz são conferidos contra o banco de questões (o texto da
 *   alternativa escolhida, porque a ordem das alternativas é sorteada).
 * - "Primeira tentativa" é a primeira vez que a conta responde aquela questão.
 * - Missões, exploração de sala e percurso completo são derivados do que já foi
 *   comprovado; o cliente não pode reivindicá-los diretamente.
 */
import {CATALOG, ROOMS} from './catalog.js';
import {QUESTION_BANK, ALL_QUESTIONS, ROOM_SESSION_SIZE, GENERAL_PER_ROOM} from './quiz-bank.js';
import {OBJECTS} from './objects.js';
import {INVESTIGATIONS, stepDone, investigationProgress} from './missions.js';

export const SCORE_VERSION = 1;

export const POINTS = Object.freeze({
  meet: 10,       // conhecer um presidente pela primeira vez
  quiz: 50,       // concluir um quiz (cada sala e a revisão geral, uma vez)
  firstTry: 20,   // acertar uma questão na primeira tentativa
  mission: 100,   // concluir uma missão histórica
  explore: 50,    // explorar todos os objetos educativos (presidentes) de uma sala
  tour: 200,      // finalizar a visita às seis salas
  object: 10,     // examinar um objeto histórico pela primeira vez
  investigation: 80 // concluir uma missão de investigação (todas as etapas)
});

/** Aproveitamento que caracteriza domínio do quiz (mesmo critério de progress.js). */
export const MASTERY = 0.8;
/** Intervalo mínimo entre dois quizzes enviados pela mesma conta (anti-automação). */
export const MIN_QUIZ_INTERVAL_MS = 15000;
/** Fuso usado para as janelas semanal e mensal (Brasília, sem horário de verão). */
const BRT_OFFSET_MS = -3 * 3600 * 1000;

const ROOM_IDS = ROOMS.map(r => r.id);
const OBJECT_IDS = new Set(OBJECTS.map(o => o.id));
const QUESTION_BY_ID = new Map(ALL_QUESTIONS.map(q => [q.id, q]));
const membersOf = room => CATALOG.filter(p => p.room === room).map(p => p.id);

/** Pontuação máxima possível: base para níveis equilibrados. */
export const MAX_POINTS =
  CATALOG.length * POINTS.meet +
  (ROOM_IDS.length + 1) * POINTS.quiz +
  ALL_QUESTIONS.length * POINTS.firstTry +
  ROOM_IDS.length * (POINTS.mission + POINTS.explore) +
  POINTS.tour +
  OBJECTS.length * POINTS.object +
  INVESTIGATIONS.length * POINTS.investigation;

/** Níveis progressivos (≈ 0%, 10%, 30%, 56% e 83% do máximo). */
export const LEVELS = Object.freeze([
  {id: 'iniciante', name: 'Iniciante da História', min: 0},
  {id: 'aprendiz', name: 'Aprendiz da República', min: 300},
  {id: 'explorador', name: 'Explorador Histórico', min: 900},
  {id: 'guardiao', name: 'Guardião da Memória', min: 1700},
  {id: 'mestre', name: 'Mestre da História Brasileira', min: 2500}
]);

export const MISSIONS = Object.freeze(ROOMS.map(r => ({
  id: 'mission:sala-' + r.id,
  room: r.id,
  title: 'Missão Sala ' + String(r.id).padStart(2, '0') + ' · ' + r.title,
  description: 'Conheça todos os presidentes da sala e alcance domínio (80% ou mais) no quiz da sala.'
})));

export function emptyScore() { return normalizeScore({}); }

const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const iso = d => (d instanceof Date ? d : new Date(d)).toISOString();

/** Completa estruturas ausentes e descarta entradas inválidas. */
export function normalizeScore(input) {
  const s = obj(input);
  const met = {}, rooms = {}, answered = {}, quizzes = {}, awards = {}, guides = {}, objects = {};
  for (const [id, at] of Object.entries(obj(s.met))) if (CATALOG.some(p => p.id === id)) met[id] = String(at);
  for (const [r, at] of Object.entries(obj(s.rooms))) if (ROOM_IDS.includes(Number(r))) rooms[r] = String(at);
  for (const [r, at] of Object.entries(obj(s.guides))) if (ROOM_IDS.includes(Number(r))) guides[r] = String(at);
  for (const [id, at] of Object.entries(obj(s.objects))) if (OBJECT_IDS.has(id)) objects[id] = String(at);
  for (const [id, a] of Object.entries(obj(s.answered))) if (QUESTION_BY_ID.has(id)) answered[id] = {firstCorrect: !!obj(a).firstCorrect, at: String(obj(a).at || '')};
  for (const [k, q] of Object.entries(obj(s.quizzes))) if (/^(sala-[1-6]|geral)$/.test(k)) {
    const v = obj(q);
    quizzes[k] = {best: Number.isFinite(v.best) ? Math.min(1, Math.max(0, v.best)) : 0, attempts: Number.isSafeInteger(v.attempts) ? v.attempts : 0, lastAt: String(v.lastAt || '')};
  }
  for (const [id, a] of Object.entries(obj(s.awards))) {
    const v = obj(a);
    if (Number.isSafeInteger(v.points) && v.points > 0) awards[id] = {points: v.points, room: Number.isInteger(v.room) ? v.room : null, kind: String(v.kind || ''), at: String(v.at || '')};
  }
  return {version: SCORE_VERSION, met, rooms, answered, quizzes, awards, guides, objects, lastQuizAt: s.lastQuizAt ? String(s.lastQuizAt) : null};
}

function grant(state, gained, id, kind, room, points, at) {
  if (state.awards[id]) return;
  state.awards[id] = {points, room: room ?? null, kind, at};
  gained.push({id, kind, room: room ?? null, points});
}

/** Recompensas derivadas: exploração de sala, missões e percurso completo. */
function derive(state, gained, at) {
  for (const room of ROOM_IDS) {
    const all = membersOf(room).every(id => state.met[id]);
    if (all) grant(state, gained, 'explore:sala-' + room, 'explore', room, POINTS.explore, at);
    const mastered = (state.quizzes['sala-' + room]?.best || 0) >= MASTERY;
    if (all && mastered) grant(state, gained, 'mission:sala-' + room, 'mission', room, POINTS.mission, at);
  }
  // Percurso completo: entrou nas seis salas e conheceu ao menos um presidente em cada uma
  // (passar pelas salas sem aprender nada não basta).
  const tour = ROOM_IDS.every(r => state.rooms[r] && membersOf(r).some(id => state.met[id]));
  if (tour) grant(state, gained, 'tour:seis-salas', 'tour', null, POINTS.tour, at);
  // Missões de investigação: todas as etapas cumpridas.
  for (const m of INVESTIGATIONS) if (m.steps.every(st => stepDone(state, st))) grant(state, gained, 'investigation:' + m.id, 'investigation', m.room, POINTS.investigation, at);
}

/** Valida as respostas de um quiz contra o banco de questões. */
function checkQuiz(action) {
  const scope = action.scope === 'all' ? 'all' : action.scope === 'room' ? 'room' : null;
  if (!scope) return {error: 'invalid-scope'};
  const room = Number(action.room);
  if (scope === 'room' && !ROOM_IDS.includes(room)) return {error: 'invalid-room'};
  const answers = Array.isArray(action.answers) ? action.answers : null;
  const expected = scope === 'room' ? Math.min(ROOM_SESSION_SIZE, QUESTION_BANK[room]?.length || 0) : ROOM_IDS.length * GENERAL_PER_ROOM;
  if (!answers || answers.length !== expected) return {error: 'invalid-answers'};
  const seen = new Set(), perRoom = {};
  const checked = [];
  for (const a of answers) {
    const q = QUESTION_BY_ID.get(String(a?.id || ''));
    if (!q || seen.has(q.id)) return {error: 'invalid-answers'};
    if (scope === 'room' && q.room !== room) return {error: 'invalid-answers'};
    seen.add(q.id); perRoom[q.room] = (perRoom[q.room] || 0) + 1;
    const option = String(a.option ?? '');
    if (!q.options.includes(option)) return {error: 'invalid-answers'};
    checked.push({q, correct: option === q.options[q.answer]});
  }
  if (scope === 'all' && !ROOM_IDS.every(r => perRoom[r] === GENERAL_PER_ROOM)) return {error: 'invalid-answers'};
  return {scope, room, checked, key: scope === 'all' ? 'geral' : 'sala-' + room};
}

/**
 * Aplica uma ação e devolve {ok, reason?, state, gained}. Nunca altera `input`.
 * Ações: {type:'meet', id} · {type:'room', room} · {type:'guide', room} · {type:'object', id} ·
 * {type:'quiz', scope, room, answers:[{id, option}]}
 */
export function applyAction(input, action, now = new Date()) {
  const state = normalizeScore(input);
  const at = iso(now), gained = [];
  const type = action?.type;
  if (type === 'meet') {
    const p = CATALOG.find(x => x.id === String(action.id || ''));
    if (!p) return {ok: false, reason: 'invalid', state, gained};
    if (!state.met[p.id]) state.met[p.id] = at;
    grant(state, gained, 'meet:' + p.id, 'meet', p.room, POINTS.meet, at);
  } else if (type === 'room') {
    const r = Number(action.room);
    if (!ROOM_IDS.includes(r)) return {ok: false, reason: 'invalid', state, gained};
    if (!state.rooms[r]) state.rooms[r] = at;
  } else if (type === 'guide') {
    // Conversar com o guia da sala: registra o encontro (etapa de missão), sem pontos próprios.
    const r = Number(action.room);
    if (!ROOM_IDS.includes(r)) return {ok: false, reason: 'invalid', state, gained};
    if (!state.guides[r]) state.guides[r] = at;
  } else if (type === 'object') {
    const o = OBJECTS.find(x => x.id === String(action.id || ''));
    if (!o) return {ok: false, reason: 'invalid', state, gained};
    if (!state.objects[o.id]) state.objects[o.id] = at;
    grant(state, gained, 'object:' + o.id, 'object', o.room, POINTS.object, at);
  } else if (type === 'quiz') {
    const quiz = checkQuiz(action);
    if (quiz.error) return {ok: false, reason: quiz.error, state, gained};
    if (state.lastQuizAt && new Date(at) - new Date(state.lastQuizAt) < MIN_QUIZ_INTERVAL_MS) return {ok: false, reason: 'too-fast', state, gained};
    state.lastQuizAt = at;
    let correct = 0;
    for (const {q, correct: ok} of quiz.checked) {
      if (ok) correct++;
      if (!state.answered[q.id]) {
        state.answered[q.id] = {firstCorrect: ok, at};
        if (ok) grant(state, gained, 'first:' + q.id, 'firstTry', q.room, POINTS.firstTry, at);
      }
    }
    const ratio = correct / quiz.checked.length;
    const prev = state.quizzes[quiz.key] || {best: 0, attempts: 0};
    state.quizzes[quiz.key] = {best: Math.max(prev.best, ratio), attempts: prev.attempts + 1, lastAt: at};
    grant(state, gained, 'quiz:' + quiz.key, 'quiz', quiz.scope === 'room' ? quiz.room : null, POINTS.quiz, at);
  } else {
    return {ok: false, reason: 'invalid', state, gained};
  }
  derive(state, gained, at);
  return {ok: true, state, gained};
}

/** Aplica várias ações em ordem; ações inválidas são contadas e ignoradas. */
export function applyActions(input, actions, now = new Date()) {
  let state = normalizeScore(input);
  const gained = [], rejected = [];
  for (const a of (Array.isArray(actions) ? actions : [])) {
    const r = applyAction(state, a, now);
    state = r.state;
    if (r.ok) gained.push(...r.gained); else rejected.push({type: a?.type || null, reason: r.reason});
  }
  return {state, gained, rejected};
}

/** Início da janela (semana começa na segunda-feira, 00h de Brasília). */
export function periodStart(period, now = new Date()) {
  if (period !== 'week' && period !== 'month') return null;
  const local = new Date(new Date(now).getTime() + BRT_OFFSET_MS);
  let y = local.getUTCFullYear(), m = local.getUTCMonth(), d = local.getUTCDate();
  if (period === 'week') d -= (local.getUTCDay() + 6) % 7; else d = 1;
  return new Date(Date.UTC(y, m, d) - BRT_OFFSET_MS);
}

/** Soma de pontos, opcionalmente numa janela de tempo e/ou numa sala. */
export function pointsOf(score, {period = 'all', room = null, now = new Date()} = {}) {
  const s = normalizeScore(score), start = periodStart(period, now);
  let points = 0, lastAt = null;
  for (const a of Object.values(s.awards)) {
    if (room !== null && room !== undefined && a.room !== Number(room)) continue;
    if (start && new Date(a.at) < start) continue;
    points += a.points;
    if (!lastAt || a.at > lastAt) lastAt = a.at;
  }
  return {points, lastAt};
}

export function levelFor(points) {
  let i = 0;
  for (let k = 0; k < LEVELS.length; k++) if (points >= LEVELS[k].min) i = k;
  const level = LEVELS[i], next = LEVELS[i + 1] || null;
  const progress = next ? (points - level.min) / (next.min - level.min) : 1;
  return {...level, index: i, next, progress: Math.max(0, Math.min(1, progress)), toNext: next ? next.min - points : 0};
}

export const ACHIEVEMENTS = Object.freeze([
  {id: 'primeiro-encontro', icon: '🤝', title: 'Primeiro encontro', description: 'Conheça o primeiro presidente.', test: s => Object.keys(s.met).length >= 1},
  {id: 'curiosidade', icon: '🔎', title: 'Curiosidade histórica', description: 'Conheça 12 presidentes.', test: s => Object.keys(s.met).length >= 12},
  {id: 'galeria-completa', icon: '🏛️', title: 'Galeria completa', description: 'Conheça os 36 presidentes do acervo.', test: s => Object.keys(s.met).length >= CATALOG.length},
  {id: 'primeiro-quiz', icon: '📝', title: 'Primeiro quiz', description: 'Conclua um quiz.', test: s => Object.keys(s.quizzes).length >= 1},
  {id: 'mente-afiada', icon: '💡', title: 'Mente afiada', description: 'Acerte 10 questões na primeira tentativa.', test: s => Object.values(s.answered).filter(a => a.firstCorrect).length >= 10},
  {id: 'memoria-viva', icon: '📚', title: 'Memória viva', description: 'Acerte 30 questões na primeira tentativa.', test: s => Object.values(s.answered).filter(a => a.firstCorrect).length >= 30},
  {id: 'primeira-missao', icon: '🎖️', title: 'Primeira missão', description: 'Conclua uma missão histórica.', test: s => Object.keys(s.awards).some(k => k.startsWith('mission:'))},
  {id: 'todas-missoes', icon: '🏅', title: 'Missões da República', description: 'Conclua as seis missões históricas.', test: s => ROOM_IDS.every(r => s.awards['mission:sala-' + r])},
  {id: 'percurso-completo', icon: '🧭', title: 'Percurso completo', description: 'Visite as seis salas conhecendo presidentes em cada uma.', test: s => !!s.awards['tour:seis-salas']},
  {id: 'revisao-geral', icon: '⭐', title: 'Revisão de mestre', description: 'Alcance 80% na revisão geral.', test: s => (s.quizzes.geral?.best || 0) >= MASTERY},
  {id: 'olhar-atento', icon: '🔍', title: 'Olhar atento', description: 'Examine os ' + OBJECTS.length + ' objetos históricos das salas.', test: s => OBJECTS.every(o => s.objects[o.id])},
  {id: 'conversas', icon: '💬', title: 'Seis conversas', description: 'Converse com os guias das seis salas.', test: s => ROOM_IDS.every(r => s.guides[r])},
  {id: 'investigador', icon: '🗂️', title: 'Investigador da República', description: 'Conclua as seis missões de investigação.', test: s => INVESTIGATIONS.every(m => s.awards['investigation:' + m.id])}
]);

export function achievementsFor(score) {
  const s = normalizeScore(score);
  return ACHIEVEMENTS.map(({test, ...a}) => ({...a, unlocked: !!test(s)}));
}

/** Resumo para o passaporte histórico (sem dados pessoais). */
export function summarize(score, now = new Date()) {
  const s = normalizeScore(score);
  const total = pointsOf(s, {now}).points;
  const missions = MISSIONS.map(m => ({...m, done: !!s.awards[m.id]}));
  const investigations = investigationProgress(s);
  const diary = Object.entries(s.met).map(([id, at]) => ({id, at})).sort((a, b) => a.at.localeCompare(b.at));
  const history = Object.entries(s.awards).map(([id, a]) => ({id, ...a})).sort((a, b) => b.at.localeCompare(a.at));
  return {
    points: total,
    week: pointsOf(s, {period: 'week', now}).points,
    month: pointsOf(s, {period: 'month', now}).points,
    level: levelFor(total),
    achievements: achievementsFor(s),
    missions,
    investigations,
    guidesMet: Object.keys(s.guides).map(Number).sort(),
    objectsSeen: Object.entries(s.objects).map(([id, at]) => ({id, at})).sort((a, b) => a.at.localeCompare(b.at)),
    roomsVisited: Object.keys(s.rooms).map(Number).sort(),
    roomsExplored: ROOM_IDS.filter(r => s.awards['explore:sala-' + r]),
    quizzesDone: Object.keys(s.quizzes).length,
    quizzes: s.quizzes,
    firstTryCorrect: Object.values(s.answered).filter(a => a.firstCorrect).length,
    met: Object.keys(s.met).length,
    diary,
    history,
    maxPoints: MAX_POINTS
  };
}

/** Descreve uma recompensa para o histórico e para os avisos. */
export function awardLabel(id) {
  const [kind, ref] = String(id).split(':');
  if (kind === 'meet') return 'Conheceu ' + (CATALOG.find(p => p.id === ref)?.name || ref);
  if (kind === 'quiz') return ref === 'geral' ? 'Concluiu a revisão geral' : 'Concluiu o quiz da ' + ref.replace('sala-', 'Sala ');
  if (kind === 'first') return 'Acertou na primeira tentativa (questão ' + ref + ')';
  if (kind === 'explore') return 'Explorou todos os presidentes da ' + ref.replace('sala-', 'Sala ');
  if (kind === 'mission') return 'Concluiu a missão da ' + ref.replace('sala-', 'Sala ');
  if (kind === 'tour') return 'Finalizou a visita às seis salas';
  if (kind === 'object') return 'Examinou: ' + (OBJECTS.find(o => o.id === ref)?.title || ref);
  if (kind === 'investigation') return 'Concluiu a investigação: ' + (INVESTIGATIONS.find(m => m.id === ref)?.title || ref);
  return id;
}

/**
 * Ordena entradas e atribui posições (classificação "1, 1, 3": mesma pontuação,
 * mesma posição). Dentro do empate, quem chegou primeiro à pontuação aparece antes;
 * depois, ordem alfabética do apelido. Entradas com 0 ponto ficam de fora.
 * entries: [{key, nickname, points, lastAt}]
 */
export function rankEntries(entries) {
  const list = entries.filter(e => e.points > 0).sort((a, b) =>
    b.points - a.points ||
    String(a.lastAt || '').localeCompare(String(b.lastAt || '')) ||
    String(a.nickname).localeCompare(String(b.nickname), 'pt-BR'));
  let position = 0, prev = null;
  return list.map((e, i) => {
    if (e.points !== prev) { position = i + 1; prev = e.points; }
    return {...e, position};
  });
}
