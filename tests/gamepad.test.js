import test from 'node:test';
import assert from 'node:assert/strict';
import {applyDeadzone, readGamepad, newlyPressed, menuDirection, nextFocusIndex, shouldRepeat, BUTTONS} from '../dist/gamepad.js';

const pad = (axes = [0, 0, 0, 0], down = []) => ({axes, buttons: Array.from({length: 17}, (_, i) => ({pressed: down.includes(i), value: down.includes(i) ? 1 : 0}))});

test('zona morta ignora deriva do analógico e mantém o curso total', () => {
  assert.equal(applyDeadzone(0.1), 0);
  assert.equal(applyDeadzone(-0.19), 0);
  assert.equal(applyDeadzone(1), 1);
  assert.equal(applyDeadzone(-1), -1);
  assert.ok(applyDeadzone(0.6) > 0 && applyDeadzone(0.6) < 0.6);
  assert.equal(applyDeadzone(undefined), 0);
});

test('mapeamento padrão: analógicos e botões nomeados', () => {
  const s = readGamepad(pad([0.05, -1, 0.8, 0], [BUTTONS.a, BUTTONS.down]));
  assert.equal(s.move.x, 0); assert.equal(s.move.y, -1);
  assert.ok(s.look.x > 0.7);
  assert.equal(s.buttons.a, true); assert.equal(s.buttons.b, false); assert.equal(s.buttons.down, true);
  assert.equal(readGamepad(null), null);
  // Controles com botões numéricos simples também funcionam.
  assert.equal(readGamepad({axes: [], buttons: [1]}).buttons.a, true);
});

test('borda de subida: segurar o botão não repete a ação', () => {
  const a = readGamepad(pad([0, 0, 0, 0], [BUTTONS.a])), none = readGamepad(pad());
  assert.deepEqual(newlyPressed(none, a), ['a']);
  assert.deepEqual(newlyPressed(a, a), []);
  assert.deepEqual(newlyPressed(null, a), ['a']);
});

test('navegação de menus por direcional, analógico e repetição', () => {
  assert.equal(menuDirection(readGamepad(pad([0, 0, 0, 0], [BUTTONS.up]))), 'up');
  assert.equal(menuDirection(readGamepad(pad([0, 0.9, 0, 0]))), 'down');
  assert.equal(menuDirection(readGamepad(pad([0.3, 0.3, 0, 0]))), null);
  assert.equal(nextFocusIndex(5, 4, 'down'), 0);
  assert.equal(nextFocusIndex(5, 0, 'up'), 4);
  assert.equal(nextFocusIndex(5, -1, 'down'), 0);
  assert.equal(nextFocusIndex(0, 0, 'down'), -1);
  assert.equal(shouldRepeat(0, null), true);
  assert.equal(shouldRepeat(200, 0), false);
  assert.equal(shouldRepeat(400, 0), true);
  assert.equal(shouldRepeat(450, 400), false);
});
