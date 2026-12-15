/** Planta das salas, áreas caminháveis, escadas, colisão e busca de caminho.
 *
 * Módulo puro (sem DOM nem Three.js), testado em Node. Coordenadas em metros:
 * cada sala corre no sentido -z, da porta de entrada (z positivo) até a parede
 * do fundo, onde ficam a escada de descida e o elevador acessível. Apenas a
 * sala atual é montada; a descida termina em um patamar com a porta da sala
 * seguinte, que é carregada ao interagir com essa porta.
 */
import { objectSpots, OBJECT_REACH } from './objects.js';

export const AVATAR_RADIUS = 0.32;
export const LEVEL_DROP = 1.5;
export const HALL_HALF_WIDTH = 8;
export const CEILING = 6;
export const STAIR_STEPS = 6;
export const STAIR_RUN = 0.5;
export const STAIR_LENGTH = STAIR_STEPS * STAIR_RUN;
export const LANDING_LENGTH = 4.2;
export const STATION_SPACING = 5.4;
export const STATION_X = 5;
export const PEDESTAL_RADIUS = 0.62;
export const BENCH_SEAT = 0.5;
export const QUIZ_X = 6.3;
export const QUIZ_RADIUS = 0.5;
/** Balcão da cantina: encostado na parede esquerda, perto da entrada, fora do corredor e das passagens. */
export const CANTEEN = { x: -7.25, width: 0.7, depth: 1.8 };
/** Guia histórico da sala: à direita do caminho de entrada, fora da passadeira
 * central, das portas, do elevador, do totem do quiz e dos bustos. Olha para a entrada. */
export const GUIDE = { x: 2.9, z: 2.4, radius: 0.45, lookAt: { x: 0, z: 5 } };
/** Guarda-volumes: só na Sala 01, encostado na parede da entrada, à esquerda da porta,
 * longe da cantina (x = -7,25), do caminho de chegada (x = 0) e do guia. Abre para a sala (-z). */
export const LOCKER = { x: -5.5, z: 6.62, width: 1.9, depth: 0.5, reach: 1.25 };
const ENTRY_Z = 7;
const STAIR_X0 = -3.4, STAIR_X1 = -0.6;
const LANDING_X0 = -4.6, LANDING_X1 = 0.6;
const LANDING_CEILING = 3.4;
export const STAIR_CEILING = 2.5;
export const DOOR_HEIGHT = 2.4;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Monta a planta de uma sala com `count` estações. */
export function roomLayout({ roomId = 1, count = 2, totalRooms = 6 } = {}) {
  const first = roomId === 1, last = roomId === totalRooms;
  const perSide = Math.max(1, Math.ceil(count / 2));
  const zEnd = Math.min(-11, -(perSide - 1) * STATION_SPACING - 6.5);
  const r = AVATAR_RADIUS;
  const stations = [];
  for (let i = 0; i < count; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const row = Math.floor(i / 2);
    const z = -row * STATION_SPACING;
    const x = side * STATION_X;
    stations.push({
      index: i, side, x, z,
      rotation: side < 0 ? 90 : -90,
      view: { x: side * (STATION_X - 2.1), z },
      heading: side < 0 ? 90 : -90
    });
  }
  const obstacles = stations.map(s => ({ x: s.x, z: s.z, radius: PEDESTAL_RADIUS + 0.12, kind: 'pedestal' }));
  const benches = [];
  // Bancos paralelos ao corredor, entre as fileiras: o centro (passadeira) fica livre.
  // Salas pequenas ganham um par de bancos depois da última fileira.
  const benchRows = perSide >= 3 ? [] : [-(perSide - 1) * STATION_SPACING - 4.6];
  for (let k = 0; k < perSide - 1 && perSide >= 3; k += 2) benchRows.push(-(k + 0.5) * STATION_SPACING);
  for (const z of benchRows) {
    for (const x of [-2.6, 2.6]) {
      // Sentado, o visitante olha para os bustos do mesmo lado do banco.
      benches.push({ index: benches.length, x, z, width: 0.62, depth: 2.0, seatY: BENCH_SEAT, facing: x < 0 ? 90 : -90 });
      for (const off of [-0.6, 0, 0.6]) obstacles.push({ x, z: z + off, radius: 0.42, kind: 'bench' });
    }
  }
  // Totem do quiz da sala: perto da entrada, à direita, voltado para o corredor.
  const quiz = { x: QUIZ_X, z: ENTRY_Z - 3, rotation: -90 };
  obstacles.push({ x: quiz.x, z: quiz.z, radius: QUIZ_RADIUS, kind: 'quiz' });
  // Cantina da época: balcão voltado para o corredor (o visitante fica em x > -6,9).
  const canteen = { x: CANTEEN.x, z: ENTRY_Z - 3.2, width: CANTEEN.width, depth: CANTEEN.depth, rotation: 90 };
  for (const off of [-0.6, 0, 0.6]) obstacles.push({ x: canteen.x, z: canteen.z + off, radius: 0.45, kind: 'canteen' });
  // Guia histórico da sala.
  const guide = { x: GUIDE.x, z: GUIDE.z, radius: GUIDE.radius, heading: Math.atan2(-(GUIDE.lookAt.x - GUIDE.x), -(GUIDE.lookAt.z - GUIDE.z)) };
  obstacles.push({ x: guide.x, z: guide.z, radius: guide.radius, kind: 'guide' });
  // Guarda-volumes da entrada do museu.
  const locker = first ? { x: LOCKER.x, z: LOCKER.z, width: LOCKER.width, depth: LOCKER.depth, rotation: 180 } : null;
  if (locker) for (const off of [-0.65, 0, 0.65]) obstacles.push({ x: locker.x + off, z: locker.z, radius: 0.36, kind: 'locker' });
  // Vitrines dos objetos históricos: junto às paredes, entre as fileiras de bustos.
  const objects = objectSpots(roomId);
  for (const o of objects) obstacles.push({ x: o.x, z: o.z, radius: o.radius, kind: 'object', id: o.id });
  const landingZ1 = zEnd - STAIR_LENGTH, landingZ0 = landingZ1 - LANDING_LENGTH;
  const doors = [];
  doors.push({ id: 'entry', kind: first ? 'lobby' : 'up', x: 0, z: ENTRY_Z, width: 2.4, facing: 180, target: first ? null : roomId - 1 });
  if (!first) doors.push({ id: 'elevator-up', kind: 'elevator-up', x: 4.2, z: ENTRY_Z, width: 1.6, facing: 180, target: roomId - 1 });
  if (last) {
    doors.push({ id: 'finish', kind: 'finish', x: 0, z: zEnd, width: 2.4, facing: 0, target: null });
  } else {
    doors.push({ id: 'stairs', kind: 'stairs', x: (STAIR_X0 + STAIR_X1) / 2, z: zEnd, width: STAIR_X1 - STAIR_X0, facing: 0, target: null, interior: true });
    doors.push({ id: 'elevator', kind: 'elevator', x: 4.2, z: zEnd, width: 1.6, facing: 0, target: roomId + 1 });
    doors.push({ id: 'down', kind: 'down', x: (STAIR_X0 + STAIR_X1) / 2, z: landingZ0, width: 2.4, facing: 0, target: roomId + 1, y: -LEVEL_DROP });
  }
  const walk = [
    { id: 'hall', x0: -HALL_HALF_WIDTH + r, x1: HALL_HALF_WIDTH - r, z0: zEnd + r, z1: ENTRY_Z - r, y: 0 }
  ];
  const volume = [
    { id: 'hall', x0: -HALL_HALF_WIDTH, x1: HALL_HALF_WIDTH, z0: zEnd, z1: ENTRY_Z, yMin: 0, yMax: CEILING }
  ];
  if (!last) {
    walk.push({ id: 'stairs', requires: 'stairs', x0: STAIR_X0 + r, x1: STAIR_X1 - r, z0: landingZ1 - r - 0.05, z1: zEnd + r + 0.05, stair: { zTop: zEnd, length: STAIR_LENGTH, steps: STAIR_STEPS, drop: LEVEL_DROP } });
    walk.push({ id: 'landing', x0: LANDING_X0 + r, x1: LANDING_X1 - r, z0: landingZ0 + r, z1: landingZ1 - r, y: -LEVEL_DROP });
    volume.push({ id: 'stairs', requires: 'stairs', x0: STAIR_X0, x1: STAIR_X1, z0: landingZ1 - 0.01, z1: zEnd + 0.01, yMin: -LEVEL_DROP, yMax: STAIR_CEILING });
    volume.push({ id: 'landing', x0: LANDING_X0, x1: LANDING_X1, z0: landingZ0, z1: landingZ1 + 0.01, yMin: -LEVEL_DROP, yMax: -LEVEL_DROP + LANDING_CEILING });
  }
  const spawns = {
    entry: { x: 0, z: ENTRY_Z - 3, yaw: 0, open: [] },
    landing: last ? null : { x: (STAIR_X0 + STAIR_X1) / 2, z: landingZ0 + 2.3, yaw: 180, open: ['stairs'] },
    elevator: last ? null : { x: 4.2, z: zEnd + 2, yaw: 180, open: [] },
    'elevator-up': first ? null : { x: 4.2, z: ENTRY_Z - 3, yaw: 0, open: [] }
  };
  return {
    roomId, first, last, count, zEnd, entryZ: ENTRY_Z, landingZ0, landingZ1,
    halfWidth: HALL_HALF_WIDTH, ceiling: CEILING, stair: { x0: STAIR_X0, x1: STAIR_X1 }, landing: { x0: LANDING_X0, x1: LANDING_X1, ceiling: LANDING_CEILING },
    stations, obstacles, benches, quiz, canteen, guide, objects, locker, doors, walk, volume, spawns
  };
}

function enabled(rect, open) {
  return !rect.requires || (open && (open.has ? open.has(rect.requires) : open.includes(rect.requires)));
}

/** Altura do piso em um retângulo caminhável. A escada usa degraus reais. */
export function rectHeight(rect, z) {
  if (!rect.stair) return rect.y;
  const { zTop, length, steps, drop } = rect.stair;
  const t = clamp((zTop - z) / length, 0, 1);
  return -drop * Math.min(steps, Math.ceil(t * steps - 1e-9)) / steps;
}

/** Retorna a altura do piso em (x, z) ou null quando o ponto não é caminhável. */
export function floorHeight(layout, x, z, open) {
  let best = null;
  for (const rect of layout.walk) {
    if (!enabled(rect, open)) continue;
    if (x < rect.x0 || x > rect.x1 || z < rect.z0 || z > rect.z1) continue;
    const y = rectHeight(rect, z);
    if (best === null || y > best) best = y;
  }
  return best;
}

export function insideObstacle(layout, x, z, margin = AVATAR_RADIUS) {
  return layout.obstacles.some(o => Math.hypot(x - o.x, z - o.z) < o.radius + margin);
}

export function isWalkable(layout, x, z, open) {
  return floorHeight(layout, x, z, open) !== null && !insideObstacle(layout, x, z);
}

function pushOut(layout, x, z) {
  for (const o of layout.obstacles) {
    const dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz), min = o.radius + AVATAR_RADIUS + 0.001;
    if (d < min) {
      if (d < 1e-6) { x = o.x + min; continue; }
      x = o.x + dx / d * min; z = o.z + dz / d * min;
    }
  }
  return { x, z };
}

/** Desloca o visitante com colisão e deslizamento. Nunca retorna posição fora do piso. */
export function moveVisitor(layout, pos, dx, dz, open) {
  const dist = Math.hypot(dx, dz);
  const steps = Math.max(1, Math.ceil(dist / 0.12));
  let x = pos.x, z = pos.z;
  for (let i = 0; i < steps; i++) {
    const sx = dx / steps, sz = dz / steps;
    const tries = [[x + sx, z + sz], [x + sx, z], [x, z + sz]];
    let moved = false;
    for (const [tx, tz] of tries) {
      const p = pushOut(layout, tx, tz);
      if (isWalkable(layout, p.x, p.z, open)) { x = p.x; z = p.z; moved = true; break; }
    }
    if (!moved) break;
  }
  const y = floorHeight(layout, x, z, open);
  if (y === null) return { x: pos.x, y: pos.y ?? 0, z: pos.z, blocked: true };
  return { x, y, z, blocked: x === pos.x && z === pos.z && dist > 0 };
}

/** Garante um ponto seguro: se o ponto não for caminhável, usa o spawn indicado. */
export function safePosition(layout, pos, open, fallback = 'entry') {
  if (pos && isWalkable(layout, pos.x, pos.z, open)) return { x: pos.x, z: pos.z, y: floorHeight(layout, pos.x, pos.z, open) };
  const s = layout.spawns[fallback] || layout.spawns.entry;
  return { x: s.x, z: s.z, y: floorHeight(layout, s.x, s.z, new Set(s.open)) ?? 0 };
}

export function lineWalkable(layout, a, b, open, step = 0.12) {
  const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.ceil(d / step));
  let prevY = floorHeight(layout, a.x, a.z, open);
  for (let i = 1; i <= n; i++) {
    const x = a.x + (b.x - a.x) * i / n, z = a.z + (b.z - a.z) * i / n;
    if (!isWalkable(layout, x, z, open)) return false;
    const y = floorHeight(layout, x, z, open);
    if (prevY !== null && Math.abs(y - prevY) > 0.3) return false;
    prevY = y;
  }
  return true;
}

/** A* em grade com suavização por linha de visada. Retorna lista de pontos ou null. */
export function findPath(layout, from, to, open, { cell = 0.4, maxNodes = 20000 } = {}) {
  const xs = layout.walk.flatMap(r => [r.x0, r.x1]), zs = layout.walk.flatMap(r => [r.z0, r.z1]);
  const minX = Math.min(...xs), minZ = Math.min(...zs), maxX = Math.max(...xs), maxZ = Math.max(...zs);
  const cols = Math.ceil((maxX - minX) / cell) + 1, rows = Math.ceil((maxZ - minZ) / cell) + 1;
  const cx = i => minX + i * cell, cz = j => minZ + j * cell;
  const ok = new Uint8Array(cols * rows);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) ok[j * cols + i] = isWalkable(layout, cx(i), cz(j), open) ? 1 : 0;
  const nearest = (p, radius) => {
    const i0 = Math.round((p.x - minX) / cell), j0 = Math.round((p.z - minZ) / cell);
    let best = -1, bestD = Infinity;
    const R = Math.ceil(radius / cell);
    for (let j = j0 - R; j <= j0 + R; j++) for (let i = i0 - R; i <= i0 + R; i++) {
      if (i < 0 || j < 0 || i >= cols || j >= rows || !ok[j * cols + i]) continue;
      const d = Math.hypot(cx(i) - p.x, cz(j) - p.z);
      if (d < bestD) { bestD = d; best = j * cols + i; }
    }
    return best;
  };
  const start = nearest(from, 1), goal = nearest(to, 1.6);
  if (start < 0 || goal < 0) return null;
  const g = new Float32Array(cols * rows).fill(Infinity), came = new Int32Array(cols * rows).fill(-1), closed = new Uint8Array(cols * rows);
  const h = n => { const i = n % cols, j = (n / cols) | 0, gi = goal % cols, gj = (goal / cols) | 0, dx = Math.abs(i - gi), dz = Math.abs(j - gj); return (Math.max(dx, dz) + 0.4142 * Math.min(dx, dz)); };
  const openList = [start]; g[start] = 0;
  const f = new Float32Array(cols * rows).fill(Infinity); f[start] = h(start);
  let visited = 0;
  while (openList.length) {
    let bi = 0; for (let k = 1; k < openList.length; k++) if (f[openList[k]] < f[openList[bi]]) bi = k;
    const n = openList.splice(bi, 1)[0];
    if (n === goal) break;
    if (closed[n]) continue; closed[n] = 1;
    if (++visited > maxNodes) return null;
    const i = n % cols, j = (n / cols) | 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj) continue;
      const ni = i + di, nj = j + dj;
      if (ni < 0 || nj < 0 || ni >= cols || nj >= rows) continue;
      const m = nj * cols + ni;
      if (!ok[m] || closed[m]) continue;
      if (di && dj && (!ok[j * cols + ni] || !ok[nj * cols + i])) continue;
      const cost = g[n] + (di && dj ? 1.4142 : 1);
      if (cost < g[m]) { g[m] = cost; f[m] = cost + h(m); came[m] = n; openList.push(m); }
    }
  }
  if (goal !== start && came[goal] < 0) return null;
  const cells = [];
  for (let n = goal; n >= 0; n = came[n]) { cells.push({ x: cx(n % cols), z: cz((n / cols) | 0) }); if (n === start) break; }
  cells.reverse();
  const target = isWalkable(layout, to.x, to.z, open) ? { x: to.x, z: to.z } : cells[cells.length - 1];
  const raw = [{ x: from.x, z: from.z }, ...cells.slice(1), target];
  const smooth = [raw[0]];
  let anchor = 0;
  while (anchor < raw.length - 1) {
    let next = raw.length - 1;
    while (next > anchor + 1 && !lineWalkable(layout, raw[anchor], raw[next], open)) next--;
    smooth.push(raw[next]); anchor = next;
  }
  return smooth.slice(1);
}

/** Peça ou porta mais próxima, priorizando o que está à frente do visitante. */
export function nearestInteractable(layout, pos, heading = 0, { stationReach = 2.3, doorReach = 1.9, benchReach = 0.9, quizReach = 1.3, canteenReach = 1.2, guideReach = 1.5, objectReach = OBJECT_REACH, lockerReach = LOCKER.reach } = {}) {
  const fx = -Math.sin(heading), fz = -Math.cos(heading);
  const candidates = [];
  for (const s of layout.stations) {
    if (Math.abs((pos.y ?? 0)) > 0.5) continue;
    const d = Math.hypot(pos.x - s.x, pos.z - s.z) - PEDESTAL_RADIUS;
    if (d <= stationReach) candidates.push({ type: 'station', index: s.index, x: s.x, z: s.z, d });
  }
  for (const b of layout.benches || []) {
    if (Math.abs(pos.y ?? 0) > 0.5) continue;
    // Distância até a borda do banco (retângulo), não até o centro.
    const dx = Math.max(0, Math.abs(pos.x - b.x) - b.width / 2), dz = Math.max(0, Math.abs(pos.z - b.z) - b.depth / 2);
    const d = Math.hypot(dx, dz);
    if (d <= benchReach) candidates.push({ type: 'bench', index: b.index, x: b.x, z: b.z, d });
  }
  if (layout.quiz && Math.abs(pos.y ?? 0) <= 0.5) {
    const q = layout.quiz, d = Math.hypot(pos.x - q.x, pos.z - q.z) - QUIZ_RADIUS;
    if (d <= quizReach) candidates.push({ type: 'quiz', x: q.x, z: q.z, d });
  }
  if (layout.canteen && Math.abs(pos.y ?? 0) <= 0.5) {
    const c = layout.canteen;
    const dx = Math.max(0, Math.abs(pos.x - c.x) - c.width / 2), dz = Math.max(0, Math.abs(pos.z - c.z) - c.depth / 2);
    const d = Math.hypot(dx, dz);
    if (d <= canteenReach) candidates.push({ type: 'canteen', x: c.x, z: c.z, d });
  }
  if (layout.guide && Math.abs(pos.y ?? 0) <= 0.5) {
    const g = layout.guide, d = Math.hypot(pos.x - g.x, pos.z - g.z) - g.radius;
    if (d <= guideReach) candidates.push({ type: 'guide', x: g.x, z: g.z, d });
  }
  for (const o of layout.objects || []) {
    if (Math.abs(pos.y ?? 0) > 0.5) continue;
    const d = Math.hypot(pos.x - o.x, pos.z - o.z) - o.radius;
    if (d <= objectReach) candidates.push({ type: 'object', id: o.id, x: o.x, z: o.z, d });
  }
  if (layout.locker && Math.abs(pos.y ?? 0) <= 0.5) {
    const l = layout.locker;
    const dx = Math.max(0, Math.abs(pos.x - l.x) - l.width / 2), dz = Math.max(0, Math.abs(pos.z - l.z) - l.depth / 2);
    const d = Math.hypot(dx, dz);
    if (d <= lockerReach) candidates.push({ type: 'locker', x: l.x, z: l.z, d });
  }
  for (const door of layout.doors) {
    const dy = Math.abs((pos.y ?? 0) - (door.y ?? 0));
    if (dy > 0.5) continue;
    const d = Math.hypot(pos.x - door.x, pos.z - door.z);
    if (d <= doorReach) candidates.push({ type: 'door', id: door.id, kind: door.kind, x: door.x, z: door.z, d });
  }
  if (!candidates.length) return null;
  for (const c of candidates) {
    const dx = c.x - pos.x, dz = c.z - pos.z, len = Math.hypot(dx, dz) || 1;
    const facing = (dx * fx + dz * fz) / len;
    c.score = c.d - facing * 0.9;
  }
  // Um único alvo, de forma previsível: menor pontuação; empate desfeito pela
  // distância e depois por uma ordem fixa de tipo e identificador.
  const order = { station: 0, guide: 1, object: 2, quiz: 3, canteen: 4, locker: 5, door: 6, bench: 7 };
  candidates.sort((a, b) => (a.score - b.score) || (a.d - b.d) || (order[a.type] - order[b.type]) || String(a.index ?? a.id).localeCompare(String(b.index ?? b.id)));
  return candidates[0];
}

/** Área do piso onde o visitante está, para sinalização. */
export function zoneAt(layout, pos) {
  if ((pos.y ?? 0) <= -LEVEL_DROP + 0.01 && pos.z < layout.landingZ1) return 'landing';
  if (pos.z < layout.zEnd) return 'stairs';
  return 'hall';
}
