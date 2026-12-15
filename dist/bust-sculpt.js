/** Bustos estilizados — processo v2.
 *
 * Gera esculturas procedurais em bronze a partir de um perfil por presidente:
 * formato do rosto, mandíbula, nariz, sobrancelha, orelhas, cabelo, barba,
 * bigode, óculos e traje (farda, terno de época, terno moderno, blazer).
 * Os perfis vêm de uma revisão visual grosseira das fotografias públicas do
 * acervo: não são medições, digitalizações nem retratos fiéis. Deodoro e
 * Floriano (sala 1) foram o piloto com revisão manual mais detalhada; os demais
 * usam o mesmo processo e aguardam revisão individual.
 *
 * Os GLB da versão anterior foram removidos do repositório (continuam no histórico do git).
 * Não há modelos ou texturas externas: toda a geometria é gerada aqui.
 */
export const BUST_VERSION = 'v2';
export const REVIEWED_BUSTS = ['deodoro', 'floriano'];
export const ATTIRES = ['uniform', 'wing-collar', 'suit', 'modern-suit', 'blazer'];

// Revisão visual grosseira (cabelo, pelos faciais, óculos e forma do rosto).
export const SCULPT_OVERRIDES = {
  deodoro: {face: 'oval', hair: 'wavy', hairVolume: 1.3, hairline: 0.78, recede: 0.35, beard: 'full', beardLength: 1.35, beardWidth: 1.25, moustache: 'merged', brow: 1.3, attire: 'uniform', medals: 7, collar: 'high', reviewed: true},
  floriano: {face: 'long', hair: 'side-part', hairVolume: 1.2, hairline: 0.82, recede: 0.1, moustache: 'walrus', soulPatch: true, sideburns: true, brow: 1.0, attire: 'uniform', medals: 3, collar: 'embroidered', reviewed: true},
  prudente: {face: 'long', hair: 'swept', hairVolume: 1.15, beard: 'pointed', beardLength: 1.2, moustache: 'merged'},
  campos: {face: 'oval', hair: 'combed-back', moustache: 'walrus'},
  rodrigues: {face: 'oval', hair: 'receding', recede: 0.5, moustache: 'handlebar', beard: 'goatee', glasses: 'pince-nez'},
  afonso: {face: 'round', hair: 'combed-back', recede: 0.4, moustache: 'handlebar', beard: 'goatee'},
  nilo: {face: 'oval', hair: 'swept', moustache: 'handlebar', beard: 'goatee'},
  hermes: {face: 'oval', hair: 'combed-back', moustache: 'handlebar', attire: 'uniform', medals: 4, collar: 'high'},
  venceslau: {face: 'square', hair: 'side-part', moustache: 'brush'},
  delfim: {face: 'round', hair: 'side-part', moustache: 'brush'},
  epitacio: {face: 'oval', hair: 'swept', moustache: 'handlebar'},
  bernardes: {face: 'long', hair: 'receding', recede: 0.45, moustache: 'thin', glasses: 'round'},
  washington: {face: 'oval', hair: 'wavy', moustache: 'brush', beard: 'goatee'},
  vargas: {face: 'round', hair: 'combed-back', recede: 0.45, neck: 1.15, attire: 'suit'},
  linhares: {face: 'round', hair: 'bald-fringe', attire: 'suit'},
  dutra: {face: 'round', hair: 'receding', recede: 0.5, attire: 'uniform', medals: 3, collar: 'high'},
  cafe: {face: 'oval', hair: 'combed-back', glasses: 'round'},
  carlos: {face: 'long', hair: 'combed-back'},
  nereu: {face: 'round', hair: 'bald-fringe'},
  jk: {face: 'long', hair: 'combed-back', recede: 0.25, smile: 0.5},
  janio: {face: 'long', hair: 'wavy', hairVolume: 1.15, moustache: 'brush', glasses: 'thick'},
  mazzilli: {face: 'round', hair: 'combed-back'},
  goulart: {face: 'square', hair: 'combed-back'},
  castello: {face: 'round', hair: 'bald-fringe', neck: 1.2, ears: 1.25, attire: 'uniform', medals: 4, collar: 'high'},
  costa: {face: 'square', hair: 'combed-back', moustache: 'brush', attire: 'uniform', medals: 3, collar: 'high'},
  medici: {face: 'oval', hair: 'combed-back', attire: 'uniform', medals: 4, collar: 'high'},
  geisel: {face: 'long', hair: 'receding', recede: 0.55, glasses: 'thick', attire: 'uniform', medals: 3, collar: 'high'},
  figueiredo: {face: 'square', hair: 'receding', recede: 0.5, glasses: 'thick', attire: 'uniform', medals: 3, collar: 'high'},
  sarney: {face: 'oval', hair: 'combed-back', moustache: 'brush'},
  collor: {face: 'square', hair: 'side-part', hairVolume: 1.2},
  itamar: {face: 'long', hair: 'side-part', hairVolume: 1.1, glasses: 'round'},
  fhc: {face: 'oval', hair: 'swept', glasses: 'round'},
  lula: {face: 'round', hair: 'swept', beard: 'trimmed', beardLength: 0.75, moustache: 'merged', neck: 1.15},
  dilma: {face: 'round', hair: 'bob', hairVolume: 1.2, attire: 'blazer', necklace: true},
  temer: {face: 'long', hair: 'combed-back'},
  bolsonaro: {face: 'square', hair: 'side-part'}
};

function hash(id, salt = 0) {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < id.length; i++) { h ^= id.charCodeAt(i); h = Math.imul(h, 16777619); }
  return ((h >>> 0) % 10000) / 10000;
}
const lerp = (a, b, t) => a + (b - a) * t;

/** Perfil completo de um presidente (puro, testável). */
export function sculptProfile(entry) {
  const id = entry.id, o = SCULPT_OVERRIDES[id] || {};
  const r = k => hash(id, k);
  const face = o.face || ['oval', 'round', 'square', 'long'][Math.floor(r(1) * 4)];
  const shape = {oval: [1, 1, 1, 0.18], round: [1.07, 0.95, 1.03, 0.1], square: [1.04, 1, 1.02, 0.04], long: [0.93, 1.07, 0.98, 0.2]}[face];
  const era = entry.room;
  const attire = o.attire || (entry.isMilitary && id !== 'bolsonaro' ? 'uniform' : era === 2 ? 'wing-collar' : era === 6 ? 'modern-suit' : 'suit');
  return {
    id, face, reviewed: !!o.reviewed,
    width: 0.262 * shape[0] * lerp(0.97, 1.03, r(2)),
    height: 0.345 * shape[1] * lerp(0.97, 1.03, r(3)),
    depth: 0.25 * shape[2] * lerp(0.97, 1.03, r(4)),
    jawTaper: shape[3] + lerp(-0.03, 0.03, r(5)),
    jawCorner: face === 'square' ? 0.06 : 0.02,
    chin: lerp(0.06, 0.14, r(6)),
    nose: lerp(0.85, 1.2, r(7)), noseWidth: lerp(0.85, 1.2, r(8)),
    brow: (o.brow ?? lerp(0.8, 1.25, r(9))),
    cheek: face === 'round' ? 1.25 : lerp(0.75, 1.1, r(10)),
    ears: o.ears ?? lerp(0.9, 1.12, r(11)),
    neck: o.neck ?? lerp(0.95, 1.08, r(12)),
    age: era >= 5 || ['afonso', 'linhares', 'nereu', 'castello', 'medici', 'itamar', 'fhc', 'temer'].includes(id) ? 1 : lerp(0.2, 0.7, r(13)),
    smile: o.smile ?? 0,
    hair: o.hair || 'swept', hairVolume: o.hairVolume ?? lerp(0.95, 1.1, r(14)), hairline: o.hairline ?? lerp(0.8, 0.95, r(15)), recede: o.recede ?? lerp(0, 0.25, r(16)),
    beard: o.beard || null, beardLength: o.beardLength ?? 1, beardWidth: o.beardWidth ?? 1,
    moustache: o.moustache || null, soulPatch: !!o.soulPatch, sideburns: !!o.sideburns,
    glasses: o.glasses || null,
    attire, medals: o.medals ?? (attire === 'uniform' ? 3 : 0), collar: o.collar || (attire === 'uniform' ? 'high' : null),
    tie: attire === 'wing-collar' ? 'bow' : attire === 'suit' || attire === 'modern-suit' ? 'tie' : null,
    necklace: !!o.necklace
  };
}

const gauss = (x, s) => Math.exp(-(x * x) / (s * s));
const smooth = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };

let shared = null;
export function bustMaterials(THREE) {
  if (shared && shared.THREE === THREE) return shared.m;
  const m = {
    bronze: new THREE.MeshStandardMaterial({color: '#8c6a3d', metalness: 0.82, roughness: 0.36}),
    dark: new THREE.MeshStandardMaterial({color: '#5d4526', metalness: 0.78, roughness: 0.5}),
    polish: new THREE.MeshStandardMaterial({color: '#c09a5e', metalness: 0.9, roughness: 0.24}),
    patina: new THREE.MeshStandardMaterial({color: '#4f5a44', metalness: 0.55, roughness: 0.62})
  };
  Object.values(m).forEach(x => { x.userData.keep = true; });
  shared = {THREE, m};
  return m;
}

/** Une geometrias por material para reduzir chamadas de desenho. */
export function mergeGeometries(THREE, list) {
  let vCount = 0, iCount = 0;
  const prepared = list.map(g => { const ng = g; if (!ng.index) { const idx = []; for (let i = 0; i < ng.attributes.position.count; i++) idx.push(i); ng.setIndex(idx); } if (!ng.attributes.normal) ng.computeVertexNormals(); vCount += ng.attributes.position.count; iCount += ng.index.count; return ng; });
  const pos = new Float32Array(vCount * 3), nor = new Float32Array(vCount * 3), idx = new Uint32Array(iCount);
  let vo = 0, io = 0;
  for (const g of prepared) {
    pos.set(g.attributes.position.array.subarray(0, g.attributes.position.count * 3), vo * 3);
    nor.set(g.attributes.normal.array.subarray(0, g.attributes.normal.count * 3), vo * 3);
    const src = g.index.array; for (let i = 0; i < src.length; i++) idx[io + i] = src[i] + vo;
    vo += g.attributes.position.count; io += src.length; g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  out.computeBoundingSphere();
  return out;
}

const cache = new Map();
/** Mantém em memória só os bustos indicados (sala atual e próxima); libera o resto. */
export function retainBusts(ids) {
  const keep = new Set(ids);
  for (const [id, entry] of cache) if (!keep.has(id)) { entry.forEach(({geometry}) => geometry.dispose()); cache.delete(id); }
  return cache.size;
}
export function clearBustCache() { cache.forEach(e => e.forEach(({geometry}) => geometry.dispose())); cache.clear(); }

/** Constrói (ou reaproveita) o busto: retorna um THREE.Group com poucas malhas. */
export function createSculptedBust(THREE, entry) {
  const p = sculptProfile(entry);
  const M = bustMaterials(THREE);
  if (!cache.has(p.id)) cache.set(p.id, buildGeometry(THREE, p, M));
  const group = new THREE.Group(); group.name = 'Busto estilizado v2 ' + p.id;
  for (const {material, geometry} of cache.get(p.id)) {
    const mesh = new THREE.Mesh(geometry, M[material]); mesh.userData.keep = true; group.add(mesh);
  }
  group.userData = {kind: 'stylized-bust', version: BUST_VERSION, presidentId: p.id, historicallyExact: false, reviewed: p.reviewed};
  return group;
}
export function prepareBusts(THREE, entries) { const M = bustMaterials(THREE); for (const e of entries) { const p = sculptProfile(e); if (!cache.has(p.id)) cache.set(p.id, buildGeometry(THREE, p, M)); } }

function buildGeometry(THREE, p, M) {
  const parts = {bronze: [], dark: [], polish: [], patina: []};
  const tmp = new THREE.Object3D();
  const put = (mat, geo, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1]) => {
    tmp.position.set(...pos); tmp.rotation.set(...rot); tmp.scale.set(...scale); tmp.updateMatrix();
    geo.applyMatrix4(tmp.matrix); parts[mat].push(geo); return geo;
  };
  const sphere = (r, w = 20, h = 14) => new THREE.SphereGeometry(r, w, h);
  const tube = (pts, r, seg = 20) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(v => new THREE.Vector3(...v))), seg, r, 6, false);
  const W = p.width, H = p.height, D = p.depth;
  const HY = 1.03; // centro da cabeça

  // Superfície paramétrica da cabeça com relevo facial.
  function headPoint(theta, phi, extra = 0) {
    const st = Math.sin(theta), ct = Math.cos(theta);
    let u = st * Math.sin(phi), v = ct, w = st * Math.cos(phi);
    const front = Math.max(0, Math.cos(phi)), f3 = front * front * front;
    let x = u * W, y = v * H, z = w * D;
    if (v < -0.2) { const t = smooth((-v - 0.2) / 0.8); x *= 1 - p.jawTaper * t - (p.jawCorner * gauss(v + 0.65, 0.2) * -1); z *= 1 - 0.1 * t * (1 - front); }
    if (w < 0) z *= 0.94;
    let dz = 0;
    dz += 0.07 * p.chin * 0 + p.chin * 0.6 * gauss(u, 0.28) * gauss(v + 0.86, 0.13) * f3;
    dz += 0.045 * p.brow * (gauss(u - 0.33, 0.24) + gauss(u + 0.33, 0.24)) * gauss(v - 0.27, 0.08) * f3;
    dz -= 0.05 * (gauss(u - 0.34, 0.13) + gauss(u + 0.34, 0.13)) * gauss(v - 0.15, 0.085) * f3;
    const nt = Math.max(0, Math.min(1, (0.22 - v) / 0.48));
    dz += 0.2 * p.nose * gauss(u, 0.085 * p.noseWidth * (0.8 + nt * 0.7)) * (0.25 + 0.75 * nt * nt) * (v > -0.3 ? 1 : gauss(v + 0.3, 0.05)) * (v < 0.26 ? 1 : 0) * f3;
    dz += 0.04 * p.cheek * (gauss(u - 0.52, 0.2) + gauss(u + 0.52, 0.2)) * gauss(v + 0.02, 0.16) * f3;
    dz += 0.035 * gauss(u, 0.26) * gauss(v + 0.45 - p.smile * 0.01, 0.045) * f3;
    dz -= 0.012 * gauss(u, 0.3 + p.smile * 0.06) * gauss(v + 0.49, 0.016) * f3;
    dz -= 0.018 * p.age * (gauss(u - 0.3 - v * 0.2, 0.05) + gauss(u + 0.3 + v * 0.2, 0.05)) * gauss(v + 0.3, 0.14) * f3;
    z += dz * D * 1;
    if (extra) { const n = Math.hypot(x / W, y / H, z / D) || 1; x += (x / W) / n * extra; y += (y / H) / n * extra; z += (z / D) / n * extra; }
    return [x, y + HY, z];
  }
  function surface(mat, thetaMax, thick, mask) {
    const nlat = 44, nlon = 72, pos = [], ind = [], keep = [];
    for (let j = 0; j <= nlat; j++) for (let i = 0; i <= nlon; i++) {
      const phi = i / nlon * Math.PI * 2 - Math.PI;
      const tm = thetaMax(phi), th = j / nlat * tm;
      const t = thick(th, phi);
      pos.push(...headPoint(th, phi, t));
      keep.push(mask ? mask(th, phi) : true);
      if (i && j) { const b = j * (nlon + 1) + i; if (keep[b] && keep[b - 1] && keep[b - nlon - 1] && keep[b - nlon - 2]) ind.push(b, b - nlon - 2, b - 1, b, b - nlon - 1, b - nlon - 2); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ind); g.computeVertexNormals(); parts[mat].push(g); return g;
  }
  // Cabeça (mesma ordem de triângulos das cascas: normais para fora).
  {
    const nlat = 56, nlon = 80, pos = [], ind = [];
    for (let j = 0; j <= nlat; j++) for (let i = 0; i <= nlon; i++) { pos.push(...headPoint(j / nlat * Math.PI, i / nlon * Math.PI * 2 - Math.PI)); if (i && j) { const b = j * (nlon + 1) + i; ind.push(b, b - nlon - 2, b - 1, b, b - nlon - 1, b - nlon - 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ind); g.computeVertexNormals(); parts.bronze.push(g);
  }
  // Olhos esculpidos, pálpebras e íris incisa.
  for (const s of [-1, 1]) {
    const [ex, ey, ez] = headPoint(Math.PI / 2 - 0.15 * 1.0, s * 0.37, -0.006);
    put('bronze', sphere(0.034, 16, 12), [ex, ey, ez - 0.006], [0, s * 0.25, 0], [1, 0.62, 0.55]);
    put('dark', sphere(0.012, 10, 8), [ex + s * 0.002, ey, ez + 0.012], [0, 0, 0], [1, 1, 0.3]);
    put('polish', tube([[ex - 0.04 * s, ey - 0.002, ez - 0.01], [ex, ey + 0.016, ez + 0.012], [ex + 0.042 * s, ey + 0.001, ez - 0.014]], 0.006, 12));
    put('bronze', tube([[ex - 0.036 * s, ey - 0.012, ez - 0.01], [ex, ey - 0.02, ez + 0.006], [ex + 0.038 * s, ey - 0.01, ez - 0.014]], 0.004, 12));
    const [bx, by, bz] = headPoint(Math.PI / 2 - 0.29, s * 0.36, 0.004);
    put('dark', tube([[bx - s * 0.055, by - 0.004, bz - 0.01], [bx, by + 0.008 * p.brow, bz + 0.004], [bx + s * 0.06, by - 0.01, bz - 0.022]], 0.008 + 0.003 * p.brow, 12));
    // Orelhas.
    const ear = [s * (W * 0.98), HY + 0.0, -0.01];
    put('bronze', sphere(0.05 * p.ears, 14, 12), ear, [0, s * 0.35, 0], [0.42, 1.05, 0.75]);
    put('dark', sphere(0.03 * p.ears, 10, 8), [ear[0] + s * 0.012, ear[1], ear[2] + 0.012], [0, s * 0.35, 0], [0.3, 0.8, 0.5]);
  }
  // Cabelo como casca sobre a cabeça.
  const vol = 0.024 * p.hairVolume;
  const hairline = phi => {
    const temple = gauss(Math.abs(phi) - 0.55, 0.25) * p.recede * 0.45;
    const c = Math.cos(phi), front = Math.max(0, c), back = Math.max(0, -c);
    // Laterais terminam acima das orelhas; a nuca desce mais; a frente segue a linha do cabelo.
    const side = 1.38 + 0.05 * p.hairVolume;
    if (c < 0) return lerp(side, 1.95, Math.pow(back, 0.7));
    return lerp(side, p.hairline + temple + p.recede * 0.25, Math.pow(front, 0.8));
  };
  if (p.hair === 'bald-fringe') {
    surface('dark', () => 2.0, () => 0.008, (th, phi) => th > 1.05 && Math.abs(phi) > 1.0);
  } else if (p.hair === 'bob') {
    surface('dark', phi => Math.max(hairline(phi), Math.abs(phi) > 0.9 ? 2.15 : 0), (th, phi) => vol * 2.2 + 0.02 * smooth((th - 0.9) / 0.9) + 0.004 * Math.sin(phi * 28));
  } else {
    const groove = {
      'combed-back': (th, phi) => 0.0032 * Math.sin(phi * 46),
      'swept': (th, phi) => 0.003 * Math.sin(phi * 34 + th * 6),
      'side-part': (th, phi) => 0.0035 * Math.sin(phi * 30 + th * 4) - 0.008 * gauss(phi - 0.55, 0.04) * (th < 1.2 ? 1 : 0) + 0.014 * gauss(phi + 0.25, 0.5) * gauss(th - 0.55, 0.35) * (p.hairVolume - 0.9),
      'wavy': (th, phi) => 0.006 * Math.sin(th * 14 + Math.sin(phi * 7) * 2) * Math.cos(phi * 9) + 0.006 * (p.hairVolume - 0.9),
      'receding': (th, phi) => 0.0025 * Math.sin(phi * 50)
    }[p.hair] || ((th, phi) => 0.003 * Math.sin(phi * 34));
    surface('dark', hairline, (th, phi) => {
      const crown = gauss(th - 0.35, 0.6) * vol * 1.6;
      const sides = smooth((th - 1.5) / 0.4) * -vol * 0.6;
      return vol + crown + sides + groove(th, phi);
    });
  }
  // Pelos faciais.
  // Barba: casca sobre bochechas e mandíbula, sem cobrir a boca.
  const lowerFace = (th, phi) => Math.abs(phi) < 1.62 && th > (Math.abs(phi) > 1.1 ? 1.62 : 1.9) && !(th < 2.3 && Math.abs(phi) < 0.45);
  if (p.beard === 'full' || p.beard === 'pointed' || p.beard === 'trimmed') {
    const L = p.beardLength, Wb = p.beardWidth, trimmed = p.beard === 'trimmed';
    const startAt = phi => Math.abs(phi) > 1.1 ? 1.62 : 1.9;
    surface('dark', () => Math.PI * 0.99, (th, phi) => smooth((th - startAt(phi)) / 0.2) * (smooth((1.62 - Math.abs(phi)) / 0.2)) * ((trimmed ? 0.012 : 0.02) + 0.012 * smooth((th - 1.9) / 0.7) * (trimmed ? 0.6 : 1) + 0.003 * Math.sin(phi * 38 + th * 22)), lowerFace);
    if (!trimmed) {
      // Massa esculpida abaixo do queixo: cheia (larga) ou em ponta.
      const g = new THREE.SphereGeometry(1, 30, 22), a = g.attributes.position;
      for (let i = 0; i < a.count; i++) {
        let x = a.getX(i), y = a.getY(i), z = a.getZ(i);
        const low = smooth(-y);
        if (p.beard === 'pointed') x *= 1 - 0.7 * low * low; else x *= 1 - 0.25 * low * low;
        const curl = 1 + 0.06 * Math.sin(Math.atan2(x, z) * 13 + y * 9) * Math.max(0, z + 0.3);
        a.setXYZ(i, x * curl, y, z * curl);
      }
      g.computeVertexNormals();
      const [cx, cy, cz] = headPoint(Math.PI * 0.84, 0, 0);
      // Forma de "pá" pendendo para a frente, sem envolver o pescoço.
      put('dark', g, [cx, cy - 0.07 * L, cz - 0.015], [-0.42, 0, 0], [W * 0.6 * Wb, 0.17 * L, D * 0.36]);
    }
  } else if (p.beard === 'goatee') {
    const [cx, cy, cz] = headPoint(Math.PI * 0.8, 0, 0.01);
    put('dark', sphere(0.05, 14, 12), [cx, cy - 0.02, cz - 0.01], [0.2, 0, 0], [0.9, 1.4, 0.75]);
  }
  if (p.soulPatch) { const [x, y, z] = headPoint(Math.PI * 0.69, 0, 0.004); put('dark', sphere(0.018, 10, 8), [x, y - 0.012, z], [0, 0, 0], [0.8, 1.3, 0.5]); }
  if (p.sideburns) for (const s of [-1, 1]) { const [x, y, z] = headPoint(Math.PI * 0.56, s * 1.35, 0.006); put('dark', sphere(0.03, 10, 8), [x, y, z], [0, 0, 0], [0.5, 1.6, 0.8]); }
  if (p.moustache) {
    const [mx, my, mz] = headPoint(Math.PI * 0.6, 0, 0.004);
    for (const s of [-1, 1]) {
      if (p.moustache === 'walrus' || p.moustache === 'merged') put('dark', sphere(0.055, 16, 12), [mx + s * 0.042, my - 0.012, mz - 0.012], [0.25, 0, s * 0.42], [1, 0.5 + (p.moustache === 'walrus' ? 0.2 : 0.1), 0.55]);
      else if (p.moustache === 'handlebar') put('dark', tube([[mx + s * 0.005, my + 0.002, mz + 0.004], [mx + s * 0.05, my - 0.004, mz - 0.006], [mx + s * 0.09, my + 0.012, mz - 0.04]], 0.011, 14));
      else if (p.moustache === 'brush') put('dark', sphere(0.04, 14, 10), [mx + s * 0.03, my - 0.003, mz - 0.006], [0.1, 0, s * 0.2], [1, 0.42, 0.45]);
      else put('dark', tube([[mx + s * 0.004, my, mz + 0.004], [mx + s * 0.055, my - 0.006, mz - 0.012]], 0.005, 8));
    }
  }
  if (p.glasses) {
    const [gx, gy, gz] = headPoint(Math.PI / 2 - 0.15, 0.37, 0.03);
    const R = p.glasses === 'pince-nez' ? 0.036 : p.glasses === 'thick' ? 0.05 : 0.045, T = p.glasses === 'thick' ? 0.009 : 0.004;
    for (const s of [-1, 1]) {
      put('polish', new THREE.TorusGeometry(R, T, 8, 24), [s * gx, gy, gz], [0, s * 0.22, 0], [1, p.glasses === 'thick' ? 0.8 : 0.95, 1]);
      if (p.glasses !== 'pince-nez') put('polish', tube([[s * (gx + R * 0.9), gy + 0.005, gz - 0.02], [s * W * 0.99, gy + 0.008, -0.04]], T * 0.8, 6));
    }
    put('polish', tube([[-gx + R * 0.8, gy + 0.004, gz + 0.004], [0, gy + 0.012, gz + 0.012], [gx - R * 0.8, gy + 0.004, gz + 0.004]], T * 0.8, 8));
  }
  // Pescoço e tronco.
  put('bronze', new THREE.CylinderGeometry(0.12 * p.neck, 0.14 * p.neck, 0.3, 24, 1, true), [0, 0.68, -0.015]);
  {
    const rings = [[0.0, 0.36, 0.18], [0.06, 0.43, 0.21], [0.16, 0.53, 0.24], [0.28, 0.6, 0.23], [0.37, 0.56, 0.21], [0.46, 0.43, 0.19], [0.54, 0.27, 0.16], [0.6, 0.15 * p.neck, 0.13], [0.61, 0.01, 0.01]];
    const seg = 72, pos = [], ind = [];
    rings.forEach(([y, rx, rz], j) => { for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2; pos.push(Math.sin(a) * rx, y, Math.cos(a) * rz); if (j && i) { const b = j * (seg + 1) + i; ind.push(b, b - 1, b - seg - 2, b, b - seg - 2, b - seg - 1); } } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ind); g.computeVertexNormals(); parts.bronze.push(g);
    // Base de corte do busto.
    put('patina', new THREE.CylinderGeometry(0.36, 0.38, 0.03, 48, 1), [0, 0.0, 0], [0, 0, 0], [1, 1, 0.5]);
  }
  const shape = (pts, depth = 0.012) => { const sh = new THREE.Shape(); pts.forEach((v, i) => i ? sh.lineTo(v[0], v[1]) : sh.moveTo(v[0], v[1])); sh.closePath(); return new THREE.ExtrudeGeometry(sh, {depth, bevelEnabled: false}); };
  const chestZ = y => 0.23 - Math.max(0, y - 0.38) * 0.35;
  if (p.attire === 'uniform') {
    for (let k = 0; k < 5; k++) put('polish', sphere(0.016, 10, 8), [0, 0.5 - k * 0.1, chestZ(0.5 - k * 0.1) + 0.012]);
    const collarH = p.collar === 'embroidered' ? 0.1 : 0.085;
    put('bronze', new THREE.CylinderGeometry(0.155 * p.neck, 0.165 * p.neck, collarH, 28, 1, true), [0, 0.6, -0.01]);
    put('polish', new THREE.TorusGeometry(0.156 * p.neck, 0.006, 6, 28), [0, 0.6 + collarH / 2, -0.01], [Math.PI / 2, 0, 0]);
    if (p.collar === 'embroidered') for (let k = 0; k < 9; k++) { const a = (k - 4) * 0.28; put('polish', sphere(0.012, 6, 6), [Math.sin(a) * 0.16, 0.6, Math.cos(a) * 0.16 - 0.01], [0, a, 0.6], [1.6, 0.7, 0.6]); }
    for (const s of [-1, 1]) {
      put('polish', sphere(0.13, 18, 10), [s * 0.47, 0.37, 0.0], [0, 0, s * -0.2], [1.1, 0.28, 1.1]);
      for (let k = 0; k < 7; k++) put('dark', new THREE.CylinderGeometry(0.009, 0.009, 0.12, 6), [s * (0.39 + k * 0.022), 0.29, 0.06 - k * 0.012], [0, 0, s * 0.1]);
    }
    for (let k = 0; k < p.medals; k++) {
      const col = k % 3, row = Math.floor(k / 3), x = -0.32 + col * 0.075 - row * 0.03, y = 0.3 - row * 0.09;
      put('dark', new THREE.BoxGeometry(0.04, 0.03, 0.008), [x, y + 0.04, chestZ(y) - 0.005]);
      put('polish', k % 2 ? new THREE.CylinderGeometry(0.024, 0.024, 0.008, 5) : new THREE.CylinderGeometry(0.022, 0.022, 0.008, 16), [x, y, chestZ(y) + 0.004], [Math.PI / 2, 0, 0]);
    }
  } else {
    const open = p.attire === 'blazer';
    put('polish', shape([[-0.12, 0.58], [-0.36, 0.4], [-0.23, 0.24], [-0.07, 0.1], [-0.025, 0.34]]), [0, 0, 0.205]);
    put('polish', shape([[0.12, 0.58], [0.36, 0.4], [0.23, 0.24], [0.07, 0.1], [0.025, 0.34]]), [0, 0, 0.205]);
    if (!open) {
      put('bronze', shape([[-0.09, 0.6], [-0.005, 0.5], [-0.055, 0.47]], 0.01), [0, 0, 0.21]);
      put('bronze', shape([[0.09, 0.6], [0.005, 0.5], [0.055, 0.47]], 0.01), [0, 0, 0.21]);
    }
    if (p.attire === 'wing-collar') put('bronze', new THREE.CylinderGeometry(0.13 * p.neck, 0.14 * p.neck, 0.07, 24, 1, true), [0, 0.62, -0.01]);
    if (p.tie === 'tie') { put('dark', shape([[-0.032, 0.48], [0.032, 0.48], [0.055, 0.16], [0, 0.09], [-0.055, 0.16]]), [0, 0, 0.225]); put('dark', sphere(0.034, 12, 10), [0, 0.5, 0.235], [0, 0, 0], [1, 0.9, 0.6]); }
    if (p.tie === 'bow') { put('dark', shape([[0, 0.53], [-0.08, 0.57], [-0.08, 0.49]]), [0, 0, 0.23]); put('dark', shape([[0, 0.53], [0.08, 0.57], [0.08, 0.49]]), [0, 0, 0.23]); put('dark', sphere(0.02, 10, 8), [0, 0.53, 0.245]); }
    for (const y of [0.2, 0.08]) put('polish', sphere(0.014, 10, 8), [0.04, y, chestZ(y) + 0.016]);
    if (p.necklace) for (let k = 0; k < 13; k++) { const a = (k - 6) * 0.17; put('polish', sphere(0.011, 8, 6), [Math.sin(a) * 0.12, 0.55 - Math.cos(a) * 0.05 + 0.05, 0.16 + Math.cos(a) * 0.04]); }
  }
  return Object.entries(parts).filter(([, list]) => list.length).map(([material, list]) => { const geometry = mergeGeometries(THREE, list); geometry.userData.keep = true; return {material, geometry}; });
}
