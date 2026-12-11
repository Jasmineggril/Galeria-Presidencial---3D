// Gerenciador central de interfaces (ui-layers.js): abertura, fechamento, Esc,
// bloqueio da cena, avisos e camadas espelhadas no CSS.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createSurfaceManager, createNoticeQueue, LAYERS } from '../dist/ui-layers.js';

const css = fs.readFileSync(new URL('../dist/museum.css', import.meta.url), 'utf8');
const museum = fs.readFileSync(new URL('../dist/museum.js', import.meta.url), 'utf8');
const scene = fs.readFileSync(new URL('../dist/scene.js', import.meta.url), 'utf8');

/** Superfície de teste que registra quando e por que foi fechada. */
function surface(ui, id, opts, log) {
  ui.open(id, { ...opts, close: reason => log.push(id + '←' + reason) });
}

test('um único modal por vez: abrir outro fecha o anterior', () => {
  const ui = createSurfaceManager(), log = [];
  surface(ui, 'quiz', { kind: 'modal' }, log);
  surface(ui, 'canteen', { kind: 'modal' }, log);
  assert.equal(ui.count('modal'), 1);
  assert.ok(ui.isOpen('canteen') && !ui.isOpen('quiz'));
  assert.deepEqual(log, ['quiz←replaced:modal:canteen']);
});

test('modal fecha menus e painéis marcados; painel comum continua por baixo', () => {
  const ui = createSurfaceManager(), log = [];
  surface(ui, 'ajuda', { kind: 'panel', area: 'cena' }, log);
  surface(ui, 'conversa', { kind: 'panel', area: 'lado', closeOnModal: true, blocksScene: true }, log);
  surface(ui, 'menu', { kind: 'menu' }, log);
  surface(ui, 'ficha', { kind: 'modal' }, log);
  assert.deepEqual(log.sort(), ['conversa←replaced:modal:ficha', 'menu←replaced:modal:ficha']);
  assert.ok(ui.isOpen('ajuda'));
  assert.equal(ui.top().id, 'ficha');
});

test('um painel por área: ajuda e conversa não ficam abertas juntas', () => {
  const ui = createSurfaceManager(), log = [];
  surface(ui, 'onboarding', { kind: 'panel', area: 'scene' }, log);
  surface(ui, 'npc-panel', { kind: 'panel', area: 'scene', blocksScene: true }, log);
  assert.deepEqual(log, ['onboarding←replaced:panel:npc-panel']);
  surface(ui, 'onboarding', { kind: 'panel', area: 'scene' }, log);
  assert.ok(!ui.isOpen('npc-panel'));
  assert.equal(ui.count('panel'), 1);
});

test('Esc fecha só o topo: modal, depois menu, depois o painel mais recente', () => {
  const ui = createSurfaceManager(), log = [];
  surface(ui, 'ajuda', { kind: 'panel', area: 'a' }, log);
  surface(ui, 'conversa', { kind: 'panel', area: 'b' }, log);
  ui.open('ficha', { kind: 'modal', close: r => log.push('ficha←' + r) });
  assert.equal(ui.escape(), 'ficha');
  assert.equal(ui.escape(), 'conversa');
  assert.equal(ui.escape(), 'ajuda');
  assert.equal(ui.escape(), null);
  assert.deepEqual(log.filter(x => x.endsWith('escape')), ['ficha←escape', 'conversa←escape', 'ajuda←escape']);
});

test('menu fica acima de painel no Esc e um menu substitui outro', () => {
  const ui = createSurfaceManager(), log = [];
  surface(ui, 'ajuda', { kind: 'panel', area: 'scene' }, log);
  surface(ui, 'mais', { kind: 'menu' }, log);
  assert.equal(ui.top().id, 'mais');
  surface(ui, 'outro', { kind: 'menu' }, log);
  assert.deepEqual(log, ['mais←replaced:menu:outro']);
  // Abrir um painel recolhe o menu aberto.
  surface(ui, 'conversa', { kind: 'panel', area: 'lado' }, log);
  assert.ok(!ui.isOpen('outro'));
});

test('a cena só recebe movimento e teclas quando nada aberto a bloqueia', () => {
  const ui = createSurfaceManager();
  assert.equal(ui.blocksScene(), false);
  ui.open('ajuda', { kind: 'panel', area: 'scene' });
  assert.equal(ui.blocksScene(), false, 'a ajuda não pausa a visita');
  ui.open('conversa', { kind: 'panel', area: 'lado', blocksScene: true });
  assert.equal(ui.blocksScene(), true);
  ui.closed('conversa');
  ui.open('quiz', { kind: 'modal' });
  assert.equal(ui.blocksScene(), true, 'modal sempre bloqueia');
  ui.closed('quiz');
  assert.equal(ui.blocksScene(), false);
});

test('fechar duas vezes, reabrir e fechar pelo código não deixam restos', () => {
  const ui = createSurfaceManager(), log = [];
  for (let i = 0; i < 50; i++) {
    surface(ui, 'quiz', { kind: 'modal' }, log);
    ui.closed('quiz'); ui.closed('quiz');
    surface(ui, 'npc', { kind: 'panel', area: 'scene' }, log);
    assert.equal(ui.close('npc'), true); assert.equal(ui.close('npc'), false);
  }
  assert.equal(ui.count(), 0);
  assert.equal(ui.top(), null);
  assert.throws(() => ui.open('x', { kind: 'janela' }));
});

test('avisos: o mais novo aparece na hora e a mesma frase não se repete em sequência', () => {
  let t = 0; const shown = [];
  const q = createNoticeQueue({ show: x => shown.push(x), repeatMs: 4000, now: () => t });
  assert.equal(q.push('Aproxime-se do banco.'), 'shown');
  t = 500; assert.equal(q.push('Aproxime-se do banco.'), 'skipped');
  t = 600; assert.equal(q.push('Câmera: 3ª pessoa'), 'shown');
  t = 700; assert.equal(q.push('Câmera: visão elevada'), 'shown', 'troca rápida mostra a mais nova, nunca a antiga depois');
  t = 5000; assert.equal(q.push('Câmera: visão elevada'), 'shown', 'depois do intervalo pode repetir');
  assert.equal(q.push('  '), 'skipped');
  q.reset(); assert.equal(q.push('Câmera: visão elevada'), 'shown');
  assert.deepEqual(shown, ['Aproxime-se do banco.', 'Câmera: 3ª pessoa', 'Câmera: visão elevada', 'Câmera: visão elevada', 'Câmera: visão elevada']);
});

test('camadas do CSS espelham LAYERS e são usadas pelos elementos da galeria', () => {
  const vars = Object.fromEntries([...css.matchAll(/--z-([a-z]+):(\d+)/g)].map(([, k, v]) => [k, Number(v)]));
  for (const k of ['caption', 'label', 'hud', 'tools', 'panel', 'menu', 'veil', 'dock']) assert.equal(vars[k], LAYERS[k], '--z-' + k);
  assert.ok(LAYERS.caption < LAYERS.hud && LAYERS.hud < LAYERS.tools && LAYERS.tools < LAYERS.panel && LAYERS.panel < LAYERS.menu && LAYERS.menu < LAYERS.veil);
  assert.match(css, /\.gallery \.onboarding,\.npc-panel\{z-index:var\(--z-panel\)\}/);
  assert.match(css, /\.scene-more\{z-index:var\(--z-menu\)\}/);
  assert.match(css, /\.scene-tools\{z-index:var\(--z-tools\)\}/);
});

test('museu e cena usam o gerenciador: modais, ajuda, menu, Esc, avisos e bloqueio de teclas', () => {
  assert.match(museum, /const ui=createSurfaceManager\(\);/);
  assert.match(museum, /function openDialog\(d\)\{[^\n]*ui\.open\(d\.id,\{kind:'modal'/);
  assert.match(museum, /function afterClose\(d\)\{ui\.closed\(d\.id\);/);
  assert.match(museum, /ui\.open\('onboarding',\{kind:'panel',area:'scene'/);
  assert.match(museum, /ui\.open\('scene-more',\{kind:'menu'/);
  assert.match(museum, /const id=ui\.escape\(\);if\(!id\)return;e\.preventDefault\(\);\$\(ESC_FOCUS\[id\]\)/);
  assert.match(museum, /setInputGate\(\(\)=>ui\.blocksScene\(\)\);/);
  assert.match(museum, /inScene=entered&&!dialog&&!travelling&&!isXR\(\)&&!ui\.blocksScene\(\)/, 'controle de video game também respeita a conversa aberta');
  assert.match(scene, /const blocked = \(\) => !state\.enabled \|\| document\.querySelector\('dialog\[open\]'\) \|\| inputGate\(\);/);
});
