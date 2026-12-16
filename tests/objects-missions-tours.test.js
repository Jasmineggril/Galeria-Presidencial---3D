import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {OBJECTS, OBJECT_KINDS, OBJECT_NOTICE, objectById, objectsByRoom, objectSources, objectPanels} from '../dist/objects.js';
import {GUIDE_SOURCES} from '../dist/sources.js';
import {INVESTIGATIONS, STEP_KINDS, investigationByRoom, investigationProgress, stepDone} from '../dist/missions.js';
import {TOURS, tourById, tourSeconds, normalizeTourState, tickTour, stepTour, makeStop} from '../dist/tours.js';
import {normalizePrefs, loadPrefs, savePrefs, wantsReducedMotion, effectiveVolume, transitionTiming, DEFAULT_PREFS, PREFS_KEY} from '../dist/prefs.js';
import {createFpsMeter} from '../dist/fps.js';
import {applyAction, applyActions, emptyScore, summarize, awardLabel, POINTS} from '../dist/ranking.js';
import {CATALOG, SPECIALS, ROOMS} from '../dist/catalog.js';
import {roomLayout, isWalkable, findPath, nearestInteractable} from '../dist/world.js';
import {guideAnswer, TOPICS} from '../dist/guides.js';

const textOf = id => CATALOG.find(p => p.id === id)?.narration ?? SPECIALS.find(s => s.id === id)?.summary;
const html = readFileSync(new URL('../dist/index.html', import.meta.url), 'utf8');
const museum = readFileSync(new URL('../dist/museum.js', import.meta.url), 'utf8');
const memStore = () => { const m = new Map(); return {getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), m}; };

/* ---------------------------------------------------------------- objetos */
test('objetos: dois por sala (três na Sala 02), ids únicos, tipo conhecido e aviso de recriação', () => {
  assert.equal(OBJECTS.length, 13);
  assert.equal(new Set(OBJECTS.map(o => o.id)).size, OBJECTS.length);
  for (const r of ROOMS) assert.equal(objectsByRoom(r.id).length, r.id === 2 ? 3 : 2, 'sala ' + r.id);
  for (const r of ROOMS) assert.equal(new Set(objectsByRoom(r.id).map(o => o.slot)).size, objectsByRoom(r.id).length, 'vitrines distintas na sala ' + r.id);
  for (const o of OBJECTS) {
    assert.ok(OBJECT_KINDS[o.kind], o.id + ': tipo');
    assert.ok(o.title && o.date && o.look && o.question, o.id + ': campos');
    assert.equal(objectById(o.id), o);
  }
  assert.match(OBJECT_NOTICE, /recria/i);
  assert.match(OBJECT_NOTICE, /Não é o documento, a peça ou a fotografia original/);
  // O aviso aparece em toda janela de objeto e no rótulo 3D da vitrine.
  const ui = readFileSync(new URL('../dist/object-ui.js', import.meta.url), 'utf8'), scene = readFileSync(new URL('../dist/scene.js', import.meta.url), 'utf8');
  assert.match(ui, /\$\('object-notice'\)\.textContent = OBJECT_NOTICE \+ ' ' \+ obj\.look/);
  assert.match(scene, /RECRIAÇÃO/);
});

test('objetos: toda evidência é trecho literal de uma ficha e toda fonte existe', () => {
  for (const o of OBJECTS) {
    for (const seg of o.text) {
      if (seg.kind === 'museu') continue;
      assert.ok(seg.basis?.length, o.id + ': fato sem base');
      for (const b of seg.basis) {
        if (b.source) assert.ok(GUIDE_SOURCES[b.source], o.id + ': fonte ' + b.source);
        else assert.ok(textOf(b.panel)?.includes(b.evidence), o.id + ': evidência "' + b.evidence + '" na ficha ' + b.panel);
      }
    }
    for (const s of objectSources(o)) assert.match(s.url, /^https?:\/\/[^/]*(gov\.br|leg\.br|planalto\.gov\.br|camara\.leg\.br|senado\.leg\.br)/, o.id + ': fonte oficial');
    for (const id of objectPanels(o)) assert.ok(textOf(id), o.id + ': ficha ' + id);
  }
});

test('objetos: nenhuma fala atribuída a pessoa histórica (sem aspas de citação)', () => {
  for (const o of OBJECTS) for (const s of o.text) assert.doesNotMatch(s.text, /["“][^"”]{20,}["”]/, o.id);
});

test('objetos: vitrines em piso livre, alcançáveis e interagíveis de perto', () => {
  for (const r of ROOMS) {
    const count = CATALOG.filter(p => p.room === r.id).length;
    const L = roomLayout({roomId: r.id, count});
    assert.equal(L.objects.length, objectsByRoom(r.id).length);
    for (const spot of L.objects) {
      assert.equal(isWalkable(L, spot.x, spot.z), false, 'vitrine é obstáculo');
      for (const d of L.doors) if ((d.y ?? 0) === 0) assert.ok(Math.hypot(spot.x - d.x, spot.z - d.z) > 2, 'longe da porta ' + d.id);
      const side = spot.x < 0 ? 1 : -1, view = {x: spot.x + side * 1.25, z: spot.z};
      assert.ok(findPath(L, L.spawns.entry, view, new Set(['stairs'])), 'sala ' + r.id + ': caminho até ' + spot.id);
      const heading = Math.atan2(-(spot.x - view.x), -(spot.z - view.z));
      assert.equal(nearestInteractable(L, {x: view.x, y: 0, z: view.z}, heading)?.type, 'object', 'sala ' + r.id + ': ' + spot.id);
    }
  }
});

test('janela do objeto: diálogo acessível com aviso, fontes e botão por sala', () => {
  assert.match(html, /<dialog id="object-dialog" class="guide-dialog object-dialog" aria-labelledby="object-title" aria-describedby="object-notice">/);
  for (const id of ['object-room', 'object-title', 'object-meta', 'object-notice', 'object-body', 'object-question', 'object-sources', 'object-nav', 'open-objects']) assert.ok(html.includes('id="' + id + '"'), id);
  assert.match(museum, /onExamine:id=>explorer\.award\(\{type:'object',id\}\)/);
});

/* ---------------------------------------------------------------- missões */
test('missões: uma por sala, etapas válidas e retorno educativo', () => {
  assert.equal(INVESTIGATIONS.length, 6);
  for (const r of ROOMS) assert.ok(investigationByRoom(r.id), 'sala ' + r.id);
  for (const m of INVESTIGATIONS) {
    assert.ok(m.title && m.goal && m.debrief && m.steps.length >= 3);
    for (const s of m.steps) {
      assert.ok(Object.hasOwn(STEP_KINDS, s.kind), s.kind);
      if (s.kind === 'meet') assert.ok(CATALOG.some(p => p.id === s.id), m.id + ': presidente ' + s.id);
      if (s.kind === 'object') assert.equal(objectById(s.id)?.room, m.room, m.id + ': objeto ' + s.id);
      assert.ok(s.label);
    }
    // Não exige a cantina nem compras.
    assert.ok(!m.steps.some(s => /cantina|compr/i.test(s.label)));
  }
});

test('missões: progresso parcial, conclusão e pontos uma única vez', () => {
  const m = investigationByRoom(1);
  let s = emptyScore();
  assert.equal(investigationProgress(s).find(x => x.id === m.id).done, 0);
  s = applyAction(s, {type: 'guide', room: 1}).state;
  const mid = investigationProgress(s).find(x => x.id === m.id);
  assert.equal(mid.done, 1); assert.equal(mid.started, true); assert.equal(mid.complete, false);
  const actions = m.steps.filter(st => st.kind !== 'guide').map(st => st.kind === 'object' ? {type: 'object', id: st.id} : {type: 'meet', id: st.id});
  const r = applyActions(s, actions);
  assert.ok(r.gained.some(g => g.id === 'investigation:' + m.id && g.points === POINTS.investigation));
  assert.ok(investigationProgress(r.state).find(x => x.id === m.id).complete);
  // Repetir não soma de novo.
  const again = applyActions(r.state, actions);
  assert.equal(again.gained.length, 0);
  assert.match(awardLabel('investigation:' + m.id), /investigação/);
  assert.equal(stepDone(r.state, m.steps[0]), true);
});

test('ranking: objeto dá 10 pts uma vez; guia registra sem pontos; ids inválidos são recusados', () => {
  let r = applyAction(emptyScore(), {type: 'object', id: 'decreto-1-1889'});
  assert.deepEqual(r.gained.map(g => [g.id, g.points]), [['object:decreto-1-1889', 10]]);
  assert.equal(applyAction(r.state, {type: 'object', id: 'decreto-1-1889'}).gained.length, 0);
  assert.equal(applyAction(emptyScore(), {type: 'object', id: 'nao-existe'}).ok, false);
  const g = applyAction(emptyScore(), {type: 'guide', room: 3});
  assert.equal(g.ok, true); assert.equal(g.gained.length, 0); assert.ok(g.state.guides[3]);
  assert.equal(applyAction(emptyScore(), {type: 'guide', room: 9}).ok, false);
  const s = summarize(applyActions(emptyScore(), [{type: 'guide', room: 2}, {type: 'object', id: 'cedula-1932'}]).state);
  assert.deepEqual(s.guidesMet, [2]);
  assert.equal(s.objectsSeen[0].id, 'cedula-1932');
});

test('guia: opção "Você tem alguma missão para mim?" responde com a missão da sala', () => {
  assert.ok(TOPICS.some(t => t.id === 'missao' && t.label === 'Você tem alguma missão para mim?'));
  for (const r of ROOMS) {
    const ans = guideAnswer(r.id, 'missao');
    const txt = ans.map(s => s.text).join(' ');
    assert.ok(txt.includes(investigationByRoom(r.id).title), 'sala ' + r.id);
    assert.ok(ans.every(s => s.kind === 'museu'), 'a missão é proposta do museu, não fato histórico');
  }
});

/* ---------------------------------------------------------------- visitas */
test('visitas: rápida, intermediária e aprofundada com cerca de 5, 15 e 30 minutos', () => {
  assert.deepEqual(TOURS.map(t => t.id), ['rapida', 'intermediaria', 'aprofundada']);
  for (const t of TOURS) {
    const min = tourSeconds(t) / 60;
    assert.ok(Math.abs(min - t.minutes) <= t.minutes * 0.2, t.id + ': ' + min.toFixed(1) + ' min');
    assert.ok(t.stops.every(s => s.title && s.text && s.seconds > 0));
    assert.deepEqual([...new Set(t.stops.map(s => s.room))], [1, 2, 3, 4, 5, 6], t.id + ': passa pelas 6 salas em ordem');
  }
  for (const s of tourById('aprofundada').stops) {
    if (s.type === 'station') assert.ok(CATALOG.some(p => p.id === s.id));
    if (s.type === 'object') { assert.ok(objectById(s.id)); assert.match(s.text, /Recriação/); }
  }
  assert.equal(makeStop('room', 1).text, ROOMS[0].description);
});

test('visitas: iniciar, avançar com o tempo, pausar, pular, voltar, concluir e retomar', () => {
  const t = tourById('rapida');
  let st = {id: 'rapida', index: 0, elapsed: 0, paused: false};
  let r = tickTour(st, 1); assert.equal(r.state.elapsed, 1); assert.equal(r.advanced, false);
  r = tickTour(st, t.stops[0].seconds); assert.equal(r.advanced, true); assert.equal(r.state.index, 1);
  const paused = {...r.state, paused: true};
  assert.deepEqual(tickTour(paused, 100).state, paused);
  assert.equal(stepTour(r.state, 1).index, 2);
  assert.equal(stepTour({...st, index: 0}, -1).index, 0);
  const last = {id: 'rapida', index: t.stops.length - 1, elapsed: 0, paused: false};
  r = tickTour(last, 9999); assert.equal(r.finished, true); assert.equal(r.state.paused, true);
  // Estado salvo: validado e sempre retomado pausado.
  assert.deepEqual(normalizeTourState({id: 'rapida', index: 3, elapsed: 2, paused: false}), {id: 'rapida', index: 3, elapsed: 2, paused: false});
  assert.equal(normalizeTourState({id: 'rapida', index: 999}).index, t.stops.length - 1);
  assert.equal(normalizeTourState({id: 'x'}), null);
  assert.equal(normalizeTourState(null), null);
});

test('visitas: painel não modal com controles e janelas abertas pausam o relógio', () => {
  assert.match(html, /<section class="tour-panel" id="tour-panel" hidden role="region" aria-labelledby="tour-title"/);
  for (const id of ['tour-prev', 'tour-toggle', 'tour-skip', 'tour-end', 'tour-close', 'hud-tours', 'open-tours']) assert.ok(html.includes('id="' + id + '"'), id);
  assert.match(museum, /isBlocked:\(\)=>!!document\.querySelector\('dialog\[open\]'\)\|\|travelling/);
});

/* ---------------------------------------------------------------- HUD e configurações */
test('HUD: salas, passaporte, visitas, diário, inventário, ranking, áudio, configurações e ajuda', () => {
  for (const id of ['hud-rooms', 'hud-passport', 'hud-tours', 'hud-diary', 'hud-inventory', 'hud-ranking', 'hud-audio', 'hud-settings', 'help-button', 'rooms-menu', 'fps-meter'])
    assert.ok(html.includes('id="' + id + '"'), id);
  // Cada atalho mostra o nome por extenso; o nome acessível é esse texto (sem aria-label diferente do visível).
  for (const m of html.matchAll(/<button id="(hud-[a-z]+)"[^>]*>[^]*?<\/button>/g)) {
    assert.match(m[0], /<span class="hud-label">[^<]+<\/span>/, m[1] + ': rótulo visível');
    assert.doesNotMatch(m[0], /aria-label=/, m[1] + ': sem aria-label divergente do rótulo');
  }
  assert.match(html, /id="hud-rooms"[^>]*aria-expanded="false" aria-controls="rooms-menu"/);
  assert.match(museum, /ui\.open\('rooms-menu',\{kind:'menu'/);
  assert.match(museum, /'rooms-menu':'hud-rooms','tour-panel':'hud-tours'/);
});

test('configurações: valores inválidos voltam ao padrão e a escolha de movimento vence a do sistema', () => {
  assert.deepEqual(normalizePrefs({hud: 'x', textScale: 7, volume: 5, motion: 'turbo'}), {...DEFAULT_PREFS, volume: 1});
  assert.equal(normalizePrefs({volume: -1}).volume, 0);
  assert.equal(wantsReducedMotion({motion: 'sistema'}, true), true);
  assert.equal(wantsReducedMotion({motion: 'normal'}, true), false);
  assert.equal(wantsReducedMotion({motion: 'reduzido'}, false), true);
  assert.equal(effectiveVolume({muted: true, volume: .8}), 0);
  assert.equal(effectiveVolume({muted: false, volume: .8}), .8);
  assert.equal(transitionTiming(DEFAULT_PREFS, true).fade, 0);
  assert.ok(transitionTiming(DEFAULT_PREFS, false).hold > transitionTiming({...DEFAULT_PREFS, transitions: 'curtas'}, false).hold);
  const store = memStore();
  savePrefs({hud: 'simples', contrast: true}, store);
  assert.equal(loadPrefs(store).hud, 'simples');
  assert.equal(loadPrefs(store).contrast, true);
  store.setItem(PREFS_KEY, '{quebrado');
  assert.deepEqual(loadPrefs(store), normalizePrefs({}));
  assert.match(html, /<dialog id="settings-dialog"/);
  assert.match(html, /id="veil-skip"[^>]*>Pular transição</);
});

test('medidor de FPS: média e pior quadro da janela', () => {
  const m = createFpsMeter({windowMs: 1000});
  assert.equal(m.stats().fps, 0);
  for (let t = 0; t <= 1000; t += 20) m.frame(t);
  assert.equal(m.stats().fps, 50);
  m.frame(1100);
  assert.equal(m.stats().worstMs, 100);
});
