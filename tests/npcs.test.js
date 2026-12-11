// Personagens narradores: conteúdo, posição na sala, colisão, caminhos e painel.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { NPCS, NPC_TOPICS, NPC_SPOT, NPC_REACH, NPC_SOURCES, NPC_NOTICE, npcForRoom, npcAnswer, roomGuide, checkNpcQuiz, npcSources } from '../dist/npcs.js';
import { roomLayout, findPath, nearestInteractable, isWalkable, insideObstacle, AVATAR_RADIUS } from '../dist/world.js';
import { CATALOG, ROOMS } from '../dist/catalog.js';
import { periodByRoom, currencyById } from '../dist/history-data.js';
import { facingYaw, angleDelta, npcParts } from '../dist/npc-model.js';

const html = fs.readFileSync(new URL('../dist/index.html', import.meta.url), 'utf8');
const css = fs.readFileSync(new URL('../dist/museum.css', import.meta.url), 'utf8');
const scene = fs.readFileSync(new URL('../dist/scene.js', import.meta.url), 'utf8');
const npcUi = fs.readFileSync(new URL('../dist/npc-ui.js', import.meta.url), 'utf8');
const membersOf = room => CATALOG.filter(p => p.room === room);
const layoutOf = room => roomLayout({ roomId: room, count: membersOf(room).length });

test('um personagem por sala, seis ao todo, com identidade própria', () => {
  assert.equal(NPCS.length, 6);
  assert.deepEqual(NPCS.map(n => n.room), [1, 2, 3, 4, 5, 6]);
  assert.equal(new Set(NPCS.map(n => n.id)).size, 6);
  assert.equal(new Set(NPCS.map(n => n.name)).size, 6);
  assert.equal(new Set(NPCS.map(n => n.perspective)).size, 6, 'perspectivas históricas diferentes');
  for (const r of ROOMS) assert.equal(npcForRoom(r.id)?.room, r.id);
});

test('personagens são fictícios e não citam falas de figuras históricas', () => {
  assert.match(NPC_NOTICE, /fictício/);
  for (const n of NPCS) {
    assert.match(n.who, /personage[mn] fictíci[oa]/, n.id + ' se apresenta como fictício');
    for (const text of [n.who, n.era, n.quiz.explanation])
      assert.ok(!/["“”«»]/.test(text), n.id + ': sem aspas de citação');
    // Nenhum personagem tem o nome de um presidente do acervo.
    assert.ok(!CATALOG.some(p => p.name.split(' ')[0] === n.name), n.id);
  }
});

test('três perguntas educativas com respostas do acervo de cada sala', () => {
  assert.deepEqual(NPC_TOPICS.map(t => t.label), ['Quem é você?', 'O que aconteceu nesta época?', 'O que posso conhecer nesta sala?']);
  for (const n of NPCS) {
    const period = periodByRoom(n.room);
    const ctx = { members: membersOf(n.room), period, currency: currencyById(period?.currency), last: n.room === 6 };
    for (const t of NPC_TOPICS) assert.ok(npcAnswer(n, t.id, ctx).length > 120, n.id + ':' + t.id);
    const guide = roomGuide(n, ctx);
    for (const p of ctx.members) assert.ok(guide.includes(p.name), n.id + ' cita ' + p.name);
    assert.ok(guide.includes(period.refLabel), 'cantina com a data da época');
    assert.match(guide, n.room === 6 ? /conclui a visita/ : /escada e o elevador/);
  }
});

test('cada personagem indica um busto da própria sala e tem fontes', () => {
  for (const n of NPCS) {
    const p = CATALOG.find(c => c.id === n.pointsTo);
    assert.ok(p, n.id + ' indica ' + n.pointsTo);
    assert.equal(p.room, n.room, n.id + ': busto indicado está na mesma sala');
    assert.ok(n.pointLabel.startsWith('busto de ' + p.name), n.pointLabel);
    const src = npcSources(n, CATALOG);
    assert.ok(src.length >= 1 && src.every(s => /^https:\/\//.test(s.url)), n.id);
    for (const k of n.sources) assert.ok(NPC_SOURCES[k], k);
  }
  for (const s of Object.values(NPC_SOURCES)) { assert.ok(['lida', 'busca'].includes(s.checked)); if (s.checked === 'lida') assert.match(s.read, /^\d{4}-\d{2}-\d{2}$/); }
});

test('pergunta rápida: três opções, uma correta, sem pontos nem carteira', () => {
  for (const n of NPCS) {
    assert.equal(n.quiz.options.length, 3);
    assert.ok(n.quiz.answer >= 0 && n.quiz.answer < 3);
    assert.equal(checkNpcQuiz(n, n.quiz.answer).correct, true);
    const wrong = (n.quiz.answer + 1) % 3;
    const r = checkNpcQuiz(n, wrong);
    assert.equal(r.correct, false); assert.equal(r.answer, n.quiz.options[n.quiz.answer]);
    assert.deepEqual(Object.keys(r).sort(), ['answer', 'correct', 'explanation']);
  }
});

test('posição: longe de portas, escada e elevador, sem invadir bustos, bancos ou totens', () => {
  for (const r of ROOMS) {
    const L = layoutOf(r.id);
    assert.deepEqual([L.npc.x, L.npc.z], [NPC_SPOT.x, NPC_SPOT.z]);
    for (const d of L.doors) assert.ok(Math.hypot(d.x - L.npc.x, d.z - L.npc.z) > 4, `sala ${r.id}: porta ${d.id}`);
    assert.ok(L.npc.z < L.entryZ - 2 && L.npc.z > L.zEnd + 2, 'dentro do salão, longe das paredes de entrada e do fundo');
    for (const o of L.obstacles) if (o.kind !== 'npc') assert.ok(Math.hypot(o.x - L.npc.x, o.z - L.npc.z) > o.radius + L.npc.radius + 0.6, `sala ${r.id}: folga até ${o.kind}`);
    assert.ok(Math.abs(L.npc.x) > 1.1 + L.npc.radius + AVATAR_RADIUS, 'fora da passadeira central');
    assert.ok(insideObstacle(L, L.npc.x, L.npc.z), 'tem colisão');
    assert.ok(!isWalkable(L, L.npc.x, L.npc.z, new Set()));
  }
});

test('caminhos continuam livres: entrada → bustos, escada, elevador e saída', () => {
  for (const r of ROOMS) {
    const L = layoutOf(r.id), from = L.spawns.entry;
    for (const s of L.stations) assert.ok(findPath(L, from, s.view, new Set()), `sala ${r.id}: busto ${s.index}`);
    for (const d of L.doors.filter(d => (d.y ?? 0) === 0 && d.kind !== 'lobby' && d.kind !== 'up' && d.kind !== 'elevator-up'))
      assert.ok(findPath(L, from, { x: d.x, z: d.z + 1 }, new Set()), `sala ${r.id}: porta ${d.id}`);
    // Dá para contornar o personagem pelos dois lados.
    assert.ok(findPath(L, { x: L.npc.x + 1.4, z: L.npc.z + 1.6 }, { x: L.npc.x + 1.4, z: L.npc.z - 1.6 }, new Set()));
  }
});

test('alcance: a conversa aparece perto do personagem e some ao se afastar', () => {
  const L = layoutOf(1);
  const near = nearestInteractable(L, { x: L.npc.x + L.npc.radius + 0.9, y: 0, z: L.npc.z }, facingYaw(-1, 0));
  assert.equal(near?.type, 'npc');
  const far = nearestInteractable(L, { x: L.npc.x + L.npc.radius + NPC_REACH + 0.6, y: 0, z: L.npc.z }, 0);
  assert.notEqual(far?.type, 'npc');
  // No patamar da escada (outro nível) não há conversa.
  assert.notEqual(nearestInteractable(L, { x: L.npc.x + 1, y: -1.5, z: L.npc.z }, 0)?.type, 'npc');
});

test('modelo: ângulos, peças da época e orientação para o corredor', () => {
  assert.ok(Math.abs(facingYaw(0, -1)) < 1e-9);
  assert.ok(Math.abs(facingYaw(1, 0) + Math.PI / 2) < 1e-9, 'olhar para +x = -90°');
  assert.equal(NPC_SPOT.facing, -90, 'voltado para o corredor');
  assert.ok(Math.abs(angleDelta(3, -3) - (2 * Math.PI - 6)) < 1e-9);
  for (const n of NPCS) {
    const parts = npcParts(n.look);
    assert.ok(parts.includes('cabeça') && parts.includes('braço direito'));
    if (n.look.hat) assert.ok(parts.includes('chapéu:' + n.look.hat));
    assert.ok(parts.includes('objeto:' + n.look.prop), n.id);
  }
  assert.ok(npcParts({ bottom: 'skirt-long' }).includes('saia longa'));
});

test('cena: personagem montado por sala, liberado na troca e respeitando movimento reduzido', () => {
  assert.match(scene, /buildNpcFigure\(L\.npc, style\);/);
  assert.match(scene, /export function switchRoom[^]*?disposeNpc\(\);/);
  assert.match(scene, /npc\.model\.update\(dt, \{look, pointAt: point, talking: npc\.talking, reducedMotion\}\);/);
  assert.match(scene, /if \(near\.type === 'npc'\) \{ openNpc\(\); return true; \}/);
  assert.match(scene, /action: 'Conversar'/);
  // Sprites fora do raio do mouse: o raycaster do A-Frame não informa a câmera e o Sprite do Three.js quebraria a cada quadro.
  assert.match(scene, /tag\.raycast = \(\) => \{\};/);
  assert.match(fs.readFileSync(new URL('../dist/npc-model.js', import.meta.url), 'utf8'), /halo\.raycast = \(\) => \{\};/);
});

test('painel de conversa acessível: rótulo, × no topo, perguntas, pular, encerrar e fontes', () => {
  assert.match(html, /<section class="npc-panel" id="npc-panel" hidden role="dialog" aria-modal="false" aria-labelledby="npc-name" aria-describedby="npc-notice" tabindex="-1"><div class="panel-head">[^]*?<button id="npc-close" class="close-dialog" aria-label="Fechar janela"/);
  for (const label of ['Quem é você?', 'O que aconteceu nesta época?', 'O que posso conhecer nesta sala?', 'Mostre-me o caminho', 'Pergunta rápida', 'Pular fala', 'Encerrar conversa'])
    assert.ok(html.includes('>' + label + '<'), label);
  assert.match(html, /<div class="npc-answer" id="npc-answer" aria-live="polite"><\/div>/);
  assert.match(html, /<input type="checkbox" id="npc-ghost" checked> Aparência de memória \(translúcida\)/);
  assert.match(npcUi, /deps\.ui\.open\(NPC_PANEL_ID, \{ kind: 'panel', area: 'scene', blocksScene: true, closeOnModal: true/);
  assert.match(npcUi, /deps\.recording\(key\)/, 'usa narração gravada quando houver');
  // Layout: à direita da cena no computador; painel inferior no celular; HUD de movimento escondido.
  assert.match(css, /\.npc-panel\{position:absolute;top:64px;right:12px;width:min\(420px,calc\(100% - 24px\)\);max-height:calc\(100% - 76px\);overflow:auto/);
  assert.match(css, /@media \(min-width:1101px\)\{\.npc-panel\{top:80px;/);
  assert.match(css, /\.npc-panel\{top:auto;left:0;right:0;bottom:0;width:auto;border-radius:16px 16px 0 0;max-height:65%/);
  assert.match(css, /\.gallery:has\(#npc-panel:not\(\[hidden\]\)\) \.touch-controls/);
  assert.match(css, /\.npc-panel button\{min-height:44px/);
});
