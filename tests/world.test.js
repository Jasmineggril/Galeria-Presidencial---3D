import test from 'node:test';
import assert from 'node:assert/strict';
import {CATALOG, ROOMS} from '../dist/catalog.js';
import {roomLayout, floorHeight, isWalkable, moveVisitor, findPath, lineWalkable, nearestInteractable, safePosition, insideObstacle, LEVEL_DROP, AVATAR_RADIUS} from '../dist/world.js';

const layouts = ROOMS.map(r => roomLayout({roomId: r.id, count: CATALOG.filter(p => p.room === r.id).length}));

test('cada sala tem uma estação por presidente, sem pedestais sobrepostos e com corredor livre', () => {
  layouts.forEach((L, i) => {
    assert.equal(L.stations.length, CATALOG.filter(p => p.room === ROOMS[i].id).length);
    for (const a of L.obstacles) for (const b of L.obstacles) if (a !== b && a.kind === 'pedestal' && b.kind === 'pedestal') assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > a.radius + b.radius + 1.2);
    for (const s of L.stations) {
      assert.ok(isWalkable(L, s.view.x, s.view.z), 'ponto de observação caminhável');
      assert.ok(Math.abs(s.x) < L.halfWidth - 0.8, 'pedestal afastado da parede');
    }
    // A linha central do hall permanece livre de ponta a ponta.
    assert.ok(lineWalkable(L, {x: 1.6, z: L.entryZ - 1}, {x: 1.6, z: L.zEnd + 1}));
  });
});

test('portas: salas 1-5 descem por escada ou elevador; sala 6 encerra; entrada volta', () => {
  layouts.forEach((L, i) => {
    const kinds = L.doors.map(d => d.kind);
    assert.ok(kinds.includes(i === 0 ? 'lobby' : 'up'));
    if (i < 5) { assert.ok(kinds.includes('stairs')); assert.ok(kinds.includes('down')); assert.ok(kinds.includes('elevator')); assert.equal(L.doors.find(d => d.kind === 'down').target, i + 2); }
    else assert.ok(kinds.includes('finish'));
    if (i > 0) assert.ok(kinds.includes('elevator-up'));
  });
});

test('escada fechada bloqueia; aberta permite descer degrau a degrau até o patamar sem cair', () => {
  const L = layouts[0];
  const door = L.doors.find(d => d.kind === 'stairs');
  let pos = {x: door.x, y: 0, z: L.zEnd + 1};
  const closed = new Set();
  for (let i = 0; i < 60; i++) pos = moveVisitor(L, pos, 0, -0.1, closed);
  assert.ok(pos.z > L.zEnd, 'porta fechada impede passagem');
  assert.equal(pos.y, 0);
  const open = new Set(['stairs']);
  let last = 0;
  for (let i = 0; i < 120; i++) {
    pos = moveVisitor(L, pos, 0, -0.1, open);
    assert.ok(pos.y <= last + 1e-9 && last - pos.y <= 0.25 + 1e-9, 'desce no máximo um degrau por passo');
    assert.ok(Number.isFinite(pos.y) && pos.y >= -LEVEL_DROP - 1e-9);
    last = pos.y;
  }
  assert.equal(pos.y, -LEVEL_DROP);
  assert.ok(pos.z > L.landingZ0, 'para na parede do patamar');
  // Volta a subir pela mesma escada.
  for (let i = 0; i < 120; i++) pos = moveVisitor(L, pos, 0, 0.1, open);
  assert.equal(pos.y, 0);
  assert.equal(floorHeight(L, door.x, L.zEnd - 0.01, open), -0.25);
});

test('colisão: o visitante desliza nas paredes e não atravessa pedestais', () => {
  const L = layouts[1];
  let pos = {x: 0, y: 0, z: 0};
  for (let i = 0; i < 200; i++) pos = moveVisitor(L, pos, -0.1, 0);
  assert.ok(pos.x >= -L.halfWidth + AVATAR_RADIUS - 1e-9);
  const s = L.stations[0];
  pos = {x: s.view.x, y: 0, z: s.z};
  for (let i = 0; i < 80; i++) { pos = moveVisitor(L, pos, s.side * 0.08, 0); assert.ok(!insideObstacle(L, pos.x, pos.z, AVATAR_RADIUS - 0.01)); }
  assert.ok(Math.abs(pos.x - s.x) > 0.6);
});

test('busca de caminho contorna o pedestal e respeita a porta fechada', () => {
  const L = layouts[1], s = L.stations[2];
  const from = {x: s.x, z: s.z + 2.2}, to = {x: s.x, z: s.z - 2.2};
  const path = findPath(L, from, to);
  assert.ok(path && path.length >= 2);
  let prev = from;
  for (const p of path) { assert.ok(lineWalkable(L, prev, p)); prev = p; }
  assert.ok(Math.hypot(prev.x - to.x, prev.z - to.z) < 0.5);
  const landing = {x: -2, z: L.landingZ0 + 1};
  assert.equal(findPath(L, {x: 0, z: 0}, landing, new Set()), null);
  assert.ok(findPath(L, {x: 0, z: 0}, landing, new Set(['stairs'])));
});

test('interação por proximidade escolhe a peça à frente e portas no nível certo', () => {
  const L = layouts[0], s = L.stations[0];
  const hit = nearestInteractable(L, {x: s.view.x, y: 0, z: s.z}, s.heading * Math.PI / 180);
  assert.equal(hit.type, 'station'); assert.equal(hit.index, 0);
  const down = L.doors.find(d => d.kind === 'down');
  assert.equal(nearestInteractable(L, {x: down.x, y: 0, z: down.z + 1}, 0)?.kind === 'down', false);
  assert.equal(nearestInteractable(L, {x: down.x, y: -LEVEL_DROP, z: down.z + 1}, 0).kind, 'down');
  assert.equal(nearestInteractable(L, {x: 0, y: 0, z: -4}, 0), null);
});

test('chegadas são seguras em todas as salas', () => {
  for (const L of layouts) for (const [name, s] of Object.entries(L.spawns)) {
    if (!s) continue;
    const open = new Set(s.open);
    assert.ok(isWalkable(L, s.x, s.z, open), name);
    const p = safePosition(L, {x: 99, z: 99}, open, name);
    assert.ok(isWalkable(L, p.x, p.z, open));
  }
});

test('todas as salas têm bancos fora do corredor, alcançáveis para sentar', () => {
  for (const L of layouts) {
    assert.ok(L.benches.length >= 2, 'sala ' + L.roomId);
    for (const b of L.benches) {
      assert.ok(Math.abs(b.x) - b.width / 2 > 1.1, 'banco fora da passadeira central');
      assert.equal(b.seatY, 0.5);
      assert.equal(b.facing, b.x < 0 ? 90 : -90, 'sentado, olha para os bustos do seu lado');
      // Ponto do lado do corredor, ao lado do banco: caminhável e com o banco como interação.
      const spot = {x: b.x + (b.x < 0 ? 1 : -1) * (b.width / 2 + 0.55), y: 0, z: b.z};
      assert.ok(isWalkable(L, spot.x, spot.z), 'há onde parar ao lado do banco');
      const near = nearestInteractable(L, spot, b.x < 0 ? Math.PI / 2 : -Math.PI / 2);
      assert.equal(near?.type, 'bench'); assert.equal(near.index, b.index);
    }
  }
});
