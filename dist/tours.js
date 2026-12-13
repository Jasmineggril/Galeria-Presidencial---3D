/** Visitas guiadas com roteiro fixo (rápida, intermediária e aprofundada).
 *
 * Módulo puro. Cada parada reaproveita conteúdo que o museu já apresenta com
 * fonte: a descrição da sala, o resumo da ficha do presidente, o perfil do
 * guia e o texto dos objetos. Nada novo é afirmado aqui.
 *
 * A duração de cada parada é estimada: tempo de leitura (cerca de 3 palavras
 * por segundo, ritmo de leitura em voz alta) mais o deslocamento e a
 * observação. As durações totais são aproximadas, como o próprio pedido diz.
 */
import {CATALOG, ROOMS} from './catalog.js';
import {guideByRoom} from './guides.js';
import {objectById, objectsByRoom} from './objects.js';

export const WORDS_PER_SECOND = 3;
// O quiz da sala tem algumas questões com confirmação e explicação: cerca de 2 minutos.
export const STOP_OVERHEAD = {room: 10, station: 20, guide: 20, object: 20, quiz: 120};

const words = t => String(t || '').trim().split(/\s+/).filter(Boolean).length;
const pad2 = n => String(n).padStart(2, '0');

/** Presidentes em destaque nos roteiros (os mesmos das missões de investigação). */
export const KEY_PRESIDENTS = Object.freeze({1: ['deodoro', 'floriano'], 2: ['campos', 'washington'], 3: ['vargas', 'linhares'], 4: ['jk', 'goulart'], 5: ['costa', 'geisel'], 6: ['sarney', 'collor']});

/** Monta uma parada com título, texto e duração estimada. */
export function makeStop(type, room, id = null) {
  const r = ROOMS.find(x => x.id === room);
  let title = '', text = '', ref = id;
  if (type === 'room') { title = 'Sala ' + pad2(room) + ' · ' + r.title + ' (' + r.years + ')'; text = r.description; ref = null; }
  else if (type === 'station') { const p = CATALOG.find(x => x.id === id); title = p.name + ' · ' + p.years; text = p.summary; }
  else if (type === 'guide') { const g = guideByRoom(room); title = 'Guia da sala: ' + g.short; text = g.profile + ' Converse com o guia para ouvir o contexto da época, com fontes.'; ref = null; }
  else if (type === 'object') { const o = objectById(id); title = 'Objeto: ' + o.title; text = o.text.filter(s => s.kind !== 'museu').slice(0, 2).map(s => s.text).join(' ') + ' (Recriação ilustrativa.)'; }
  else if (type === 'quiz') { title = 'Quiz da Sala ' + pad2(room); text = 'Responda ao quiz da sala para revisar o que viu. Ele é opcional e pode ser feito depois.'; ref = null; }
  const seconds = Math.round(STOP_OVERHEAD[type] + words(text) / WORDS_PER_SECOND);
  return {type, room, id: ref, title, text, seconds};
}

function build(plan) {
  const stops = [];
  for (const room of ROOMS.map(r => r.id)) for (const [type, pick] of plan) {
    if (type === 'station') for (const id of KEY_PRESIDENTS[room].slice(0, pick)) stops.push(makeStop('station', room, id));
    else if (type === 'object') for (const o of objectsByRoom(room).slice(0, pick)) stops.push(makeStop('object', room, o.id));
    else stops.push(makeStop(type, room));
  }
  return stops;
}

export const TOURS = Object.freeze([
  {id: 'rapida', title: 'Visita rápida', minutes: 5, summary: 'Uma parada por sala, com o essencial de cada período e um presidente em destaque.', stops: build([['room'], ['station', 1]])},
  {id: 'intermediaria', title: 'Visita intermediária', minutes: 15, summary: 'Em cada sala: o período, o guia, um objeto histórico e dois presidentes.', stops: build([['room'], ['guide'], ['object', 1], ['station', 2]])},
  {id: 'aprofundada', title: 'Visita aprofundada', minutes: 30, summary: 'Em cada sala: o período, o guia, os dois objetos, dois presidentes e o quiz da sala.', stops: build([['room'], ['guide'], ['object', 2], ['station', 2], ['quiz']])}
]);

export const tourById = id => TOURS.find(t => t.id === id) || null;
export const tourSeconds = tour => tour.stops.reduce((s, x) => s + x.seconds, 0);

/** Estado salvo de uma visita (para retomar depois). */
export function normalizeTourState(input) {
  const s = input && typeof input === 'object' ? input : {};
  const tour = tourById(s.id);
  if (!tour) return null;
  const index = Number.isInteger(s.index) ? Math.max(0, Math.min(tour.stops.length - 1, s.index)) : 0;
  const elapsed = Number.isFinite(s.elapsed) ? Math.max(0, Math.min(tour.stops[index].seconds, s.elapsed)) : 0;
  return {id: tour.id, index, elapsed, paused: s.paused !== false};
}

/** Avança o relógio da parada. Devolve o novo estado e se a parada terminou. */
export function tickTour(state, dt) {
  const tour = tourById(state.id); if (!tour || state.paused) return {state, advanced: false, finished: false};
  const stop = tour.stops[state.index];
  const elapsed = state.elapsed + dt;
  if (elapsed < stop.seconds) return {state: {...state, elapsed}, advanced: false, finished: false};
  if (state.index >= tour.stops.length - 1) return {state: {...state, elapsed: stop.seconds, paused: true}, advanced: false, finished: true};
  return {state: {...state, index: state.index + 1, elapsed: 0}, advanced: true, finished: false};
}

/** Pular (+1) ou voltar (-1) uma parada. */
export function stepTour(state, delta) {
  const tour = tourById(state.id); if (!tour) return state;
  return {...state, index: Math.max(0, Math.min(tour.stops.length - 1, state.index + delta)), elapsed: 0};
}
