import test from 'node:test';
import assert from 'node:assert/strict';
import {CAMERA_MODES, cameraPose, clampZoom, clampPitch, moveDirection, headingFor, turnToward, nextMode, forward, insideVolume, ZOOM_LIMITS} from '../dist/camera-rig.js';
import {InputState, stepVelocity, isTypingTarget} from '../dist/input.js';
import {roomLayout} from '../dist/world.js';

const L = roomLayout({roomId: 2, count: 11});
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;

test('três modos de câmera em ciclo, com zoom e inclinação limitados', () => {
  assert.deepEqual(CAMERA_MODES, ['first', 'third', 'iso']);
  assert.equal(nextMode('iso'), 'first');
  assert.equal(clampZoom('third', 99), ZOOM_LIMITS.third[1]);
  assert.equal(clampZoom('iso', 0), ZOOM_LIMITS.iso[0]);
  assert.ok(clampPitch('third', -5) > -1 && clampPitch('iso', 5) < Math.PI / 2);
});

test('trocar o modo não altera a posição do visitante e o avatar some só em primeira pessoa', () => {
  const v = {x: 1, y: 0, z: -3};
  for (const mode of CAMERA_MODES) {
    const pose = cameraPose(mode, v, 0.4, 0.3, 4, L.volume);
    assert.equal(pose.hideAvatar, mode === 'first');
    assert.ok(Math.hypot(pose.target.x - v.x, pose.target.z - v.z) < 1.01);
  }
  assert.deepEqual(v, {x: 1, y: 0, z: -3});
});

test('terceira pessoa fica atrás e acima e não atravessa a parede', () => {
  const free = cameraPose('third', {x: 0, y: 0, z: -2}, 0, 0.3, 4, L.volume);
  assert.ok(free.position.z > -2 && free.position.y > 1.35 && near(free.distance, 4));
  const wall = cameraPose('third', {x: -7.3, y: 0, z: -2}, -Math.PI / 2, 0.2, 6, L.volume);
  assert.ok(wall.position.x > -L.halfWidth, 'câmera dentro da sala');
  assert.ok(wall.distance < 6);
  assert.ok(insideVolume(L.volume, wall.position, undefined, 0.15));
  const ceiling = cameraPose('third', {x: 0, y: 0, z: -2}, 0, 0.95, 6, L.volume);
  assert.ok(ceiling.position.y < L.ceiling);
});

test('movimento relativo à câmera e rotação do avatar na direção do passo', () => {
  const f = moveDirection({forward: 1, right: 0}, 0);
  assert.ok(near(f.x, 0) && near(f.z, -1));
  const r = moveDirection({forward: 0, right: 1}, Math.PI / 2);
  assert.ok(near(r.x, 0) && near(r.z, -1));
  const diag = moveDirection({forward: 1, right: 1}, 0);
  assert.ok(diag.length <= 1 + 1e-9);
  assert.ok(near(headingFor(forward(1.2).x, forward(1.2).z), 1.2));
  assert.ok(near(turnToward(3, -3, 10), -3));
  assert.ok(Math.abs(turnToward(3.1, -3.1, 0.01) - 3.1) <= 0.0100001, 'gira pelo menor caminho');
});

test('entrada: teclado, joystick, pausa e limpeza', () => {
  const s = new InputState();
  s.press('KeyW'); s.press('KeyD');
  const a = s.axis();
  assert.ok(near(Math.hypot(a.forward, a.right), 1));
  s.setEnabled(false);
  assert.deepEqual(s.axis(), {forward: 0, right: 0});
  assert.equal(s.press('KeyW'), false);
  s.setEnabled(true);
  assert.equal(s.keys.size, 0, 'pausa limpa comandos');
  s.setJoystick(0.05, 0.05);
  assert.deepEqual(s.joystick, {x: 0, y: 0}, 'zona morta');
  s.setJoystick(3, 0);
  assert.ok(near(s.axis().right, 1));
  s.clear();
  assert.equal(s.active, false);
  s.press('ArrowLeft'); assert.equal(s.turn(), 1);
});

test('não move ao digitar em campos de formulário', () => {
  assert.equal(isTypingTarget({tagName: 'INPUT', type: 'text'}), true);
  assert.equal(isTypingTarget({tagName: 'INPUT', type: 'password'}), true);
  assert.equal(isTypingTarget({tagName: 'TEXTAREA'}), true);
  assert.equal(isTypingTarget({tagName: 'BUTTON'}), false);
  assert.equal(isTypingTarget({tagName: 'DIV', isContentEditable: true}), true);
});

test('aceleração e frenagem suaves, sem passar do alvo', () => {
  let v = {x: 0, z: 0};
  v = stepVelocity(v, {x: 0, z: -2.4}, 1 / 60);
  assert.ok(v.z < 0 && v.z > -2.4);
  for (let i = 0; i < 60; i++) v = stepVelocity(v, {x: 0, z: -2.4}, 1 / 60);
  assert.ok(near(v.z, -2.4));
  for (let i = 0; i < 30; i++) v = stepVelocity(v, {x: 0, z: 0}, 1 / 60);
  assert.deepEqual(v, {x: 0, z: 0});
});
