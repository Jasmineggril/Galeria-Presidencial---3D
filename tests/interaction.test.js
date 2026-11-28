import test from 'node:test';
import assert from 'node:assert/strict';
import {interactionKeyAction, isNativeControl, INTERACT_CODES} from '../dist/input.js';
import {roomLayout, nearestInteractable, isWalkable, QUIZ_RADIUS} from '../dist/world.js';

const el = (tagName, extra = {}) => ({tagName, getAttribute: k => extra[k] ?? null, ...extra});
const key = (code, target, extra = {}) => ({code, target, repeat: false, ...extra});
const scene = {enabled: true, sceneFocused: true};

test('Espaço, Enter e E acionam uma única interação com a sala em foco', () => {
  const canvas = el('CANVAS');
  for (const code of ['Space', 'Enter', 'KeyE', 'NumpadEnter']) {
    assert.deepEqual(interactionKeyAction(key(code, canvas), scene), {interact: true, preventDefault: true}, code);
  }
  assert.deepEqual(INTERACT_CODES.sort(), ['Enter', 'KeyE', 'NumpadEnter', 'Space']);
});

test('repetição automática da tecla mantida não repete a interação', () => {
  const r = interactionKeyAction(key('Space', el('DIV'), {repeat: true}), scene);
  assert.equal(r.interact, false);
  assert.equal(r.preventDefault, true, 'Espaço mantido não rola a página durante o jogo');
});

test('teclas são ignoradas em campos de texto e formulários', () => {
  for (const t of [el('INPUT', {type: 'text'}), el('INPUT', {type: 'email'}), el('TEXTAREA'), el('SELECT'), el('DIV', {isContentEditable: true})]) {
    for (const code of ['Space', 'Enter', 'KeyE']) {
      assert.deepEqual(interactionKeyAction(key(code, t), {enabled: true, sceneFocused: false}), {interact: false, preventDefault: false}, t.tagName + ' ' + code);
    }
  }
});

test('Espaço e Enter em botões e links ficam com o navegador (sem acionamento duplicado)', () => {
  for (const t of [el('BUTTON'), el('A'), el('SUMMARY'), el('DIV', {role: 'button'}), el('DIV', {role: 'tab'})]) {
    assert.equal(isNativeControl(t), true);
    for (const code of ['Space', 'Enter']) {
      assert.deepEqual(interactionKeyAction(key(code, t), {enabled: true, sceneFocused: false}), {interact: false, preventDefault: false}, t.tagName + ' ' + code);
    }
  }
  assert.equal(isNativeControl(el('CANVAS')), false);
});

test('sem controle ativo (diálogo aberto, menu ou fora da visita) nada é capturado e o Espaço rola a página', () => {
  const body = el('BODY');
  assert.deepEqual(interactionKeyAction(key('Space', body), {enabled: false, sceneFocused: true}), {interact: false, preventDefault: false});
  assert.deepEqual(interactionKeyAction(key('Space', body), {enabled: true, blocked: true, sceneFocused: true}), {interact: false, preventDefault: false});
  assert.deepEqual(interactionKeyAction(key('Space', body, {ctrlKey: true}), scene), {interact: false, preventDefault: false});
  assert.deepEqual(interactionKeyAction(key('KeyW', body), scene), {interact: false, preventDefault: false});
});

test('cada sala tem um totem de quiz alcançável, fora do corredor e das chegadas', () => {
  const counts = [2, 10, 2, 9, 5, 8];
  counts.forEach((count, i) => {
    const L = roomLayout({roomId: i + 1, count});
    assert.ok(L.quiz, 'sala ' + (i + 1));
    assert.ok(L.obstacles.some(o => o.kind === 'quiz'));
    // O visitante consegue ficar ao lado do totem, e ele vira o objeto selecionado.
    const spot = {x: L.quiz.x - QUIZ_RADIUS - 0.9, y: 0, z: L.quiz.z};
    assert.ok(isWalkable(L, spot.x, spot.z, new Set()), 'ponto ao lado do totem');
    const near = nearestInteractable(L, spot, -Math.PI / 2);
    assert.equal(near?.type, 'quiz', 'sala ' + (i + 1));
    // Chegadas não ficam dentro do totem e não o selecionam de imediato.
    for (const s of Object.values(L.spawns).filter(Boolean)) {
      assert.ok(Math.hypot(s.x - L.quiz.x, s.z - L.quiz.z) > QUIZ_RADIUS + 0.6);
      assert.notEqual(nearestInteractable(L, {x: s.x, y: 0, z: s.z}, 0)?.type, 'quiz', 'chegada seleciona o quiz');
    }
    // O totem não é selecionado a partir do meio do corredor.
    assert.notEqual(nearestInteractable(L, {x: 0, y: 0, z: L.quiz.z}, 0)?.type, 'quiz');
  });
});
