/** Personagem 3D do visitante, construído a partir dos dados de avatar.js.
 *
 * Estilo próprio do projeto: proporções simpáticas (cabeça maior), juntas de
 * ombro, cotovelo, quadril e joelho para animar parado e caminhando. A mesma
 * função monta o personagem da sala e a prévia da personalização, para que as
 * duas imagens correspondam. Não usa sprites, roupas ou marcas de terceiros.
 * O personagem é construído olhando para -z (frente do Three.js).
 */
import {AVATAR_OPTIONS, normalizeAvatar} from './avatar.js';
import {GRIPS, HIDE_AT, stowPose, drawPose} from './held-pose.js';

const pick = (group, id) => (AVATAR_OPTIONS[group].find(o => o.id === id) || AVATAR_OPTIONS[group][0]);

export function shade(hex, f) {
  const n = parseInt(hex.replace('#', ''), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const mix = f < 0 ? 0 : 255, t = Math.abs(f);
  r = Math.round(r + (mix - r) * t); g = Math.round(g + (mix - g) * t); b = Math.round(b + (mix - b) * t);
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
}

/** Cores derivadas usadas pelo modelo e pela prévia. */
export function avatarPalette(input) {
  const a = normalizeAvatar(input);
  const outfit = pick('outfitColors', a.outfitColor).color;
  const light = ['cream', 'white', 'mustard'].includes(a.outfitColor);
  const bottoms = {blazer: '#2b2f38', shirt: '#36506e', hoodie: '#55595f', dress: null, coat: '#2b2f38', jumpsuit: outfit, tshirt: '#36506e'}[a.outfit];
  const shoes = {sneaker: '#f1efe8', loafer: '#4a2f1d', boot: '#3a2a1a', hightop: light ? '#233e34' : '#e9e4d6'}[a.shoes];
  return {
    skin: pick('skinTones', a.skinTone).color,
    hair: pick('hairColors', a.hairColor).color,
    outfit, trim: light ? shade(outfit, -0.35) : shade(outfit, 0.28),
    bottoms: bottoms || pick('skinTones', a.skinTone).color,
    shirt: light ? '#233e34' : '#f3eee0',
    shoes, sole: a.shoes === 'loafer' || a.shoes === 'boot' ? '#1e1712' : '#d6d0c2',
    accent: '#b08d57'
  };
}

/** Lista as peças que o modelo terá, usada em testes e na descrição acessível. */
export function avatarParts(input) {
  const a = normalizeAvatar(input);
  const parts = ['cabeça', 'olhos', 'boca', 'pescoço', 'tronco', 'braço esquerdo', 'braço direito', 'mão esquerda', 'mão direita', 'perna esquerda', 'perna direita', 'pé esquerdo', 'pé direito'];
  if (a.hairStyle !== 'bald') parts.push('cabelo:' + a.hairStyle);
  parts.push('roupa:' + a.outfit, 'calçado:' + a.shoes);
  if (a.accessory !== 'none') parts.push('acessório:' + a.accessory);
  return parts;
}

export function buildAvatar(THREE, input) {
  const a = normalizeAvatar(input);
  const c = avatarPalette(a);
  const materials = new Map();
  const mat = (color, opts = {}) => {
    const key = color + JSON.stringify(opts);
    if (!materials.has(key)) materials.set(key, new THREE.MeshStandardMaterial({color, roughness: opts.rough ?? 0.72, metalness: opts.metal ?? 0, side: opts.side ?? THREE.FrontSide}));
    return materials.get(key);
  };
  const root = new THREE.Group(); root.name = 'Avatar ' + a.displayName;
  const body = new THREE.Group(); root.add(body);
  const add = (parent, geo, color, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1], opts) => {
    const m = new THREE.Mesh(geo, mat(color, opts)); m.position.set(...pos); m.rotation.set(...rot); m.scale.set(...scale); parent.add(m); return m;
  };
  const capsule = (r, len) => new THREE.CapsuleGeometry(r, len, 6, 12);
  const sphere = (r, w = 18, h = 14) => new THREE.SphereGeometry(r, w, h);
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const cyl = (rt, rb, h, s = 18, open = false) => new THREE.CylinderGeometry(rt, rb, h, s, 1, open);

  // Pernas com quadril e joelho.
  const legs = [];
  const longSkirt = a.outfit === 'dress' || a.outfit === 'coat';
  for (const side of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(side * 0.095, 0.78, 0); body.add(hip);
    const thighColor = a.outfit === 'dress' ? c.skin : c.bottoms;
    add(hip, capsule(0.072, 0.24), thighColor, [0, -0.19, 0]);
    const knee = new THREE.Group(); knee.position.set(0, -0.38, 0); hip.add(knee);
    add(knee, capsule(0.064, 0.24), a.outfit === 'dress' ? c.skin : c.bottoms, [0, -0.17, 0]);
    const foot = new THREE.Group(); foot.position.set(0, -0.34, 0); knee.add(foot);
    if (a.shoes === 'boot' || a.shoes === 'hightop') add(foot, cyl(0.075, 0.08, 0.16), c.shoes, [0, 0.02, 0]);
    const toe = a.shoes === 'loafer' ? 0.055 : 0.07;
    add(foot, box(0.13, a.shoes === 'loafer' ? 0.06 : 0.08, 0.25), c.shoes, [0, -0.03, -0.045]);
    add(foot, sphere(toe, 14, 10), c.shoes, [0, -0.035, -0.15], [0, 0, 0], [1, 0.7, 1]);
    add(foot, box(0.14, 0.025, 0.27), c.sole, [0, -0.072, -0.05]);
    if (a.shoes === 'sneaker' || a.shoes === 'hightop') add(foot, box(0.135, 0.018, 0.12), c.outfit, [0, -0.005, -0.04]);
    legs.push({hip, knee, side});
  }
  // Quadril e tronco.
  add(body, cyl(0.17, 0.18, 0.16), a.outfit === 'dress' ? c.outfit : c.bottoms, [0, 0.82, 0], [0, 0, 0], [1, 1, 0.78]);
  const torso = new THREE.Group(); torso.position.set(0, 0.9, 0); body.add(torso);
  add(torso, cyl(0.205, 0.175, 0.36, 20), c.outfit, [0, 0.18, 0], [0, 0, 0], [1, 1, 0.74]);
  add(torso, sphere(0.205, 20, 12), c.outfit, [0, 0.36, 0], [0, 0, 0], [1, 0.42, 0.74]);
  const front = -0.15;
  if (a.outfit === 'blazer') {
    add(torso, box(0.1, 0.24, 0.01), c.shirt, [0, 0.24, front - 0.005]);
    for (const s of [-1, 1]) add(torso, box(0.07, 0.26, 0.012), c.trim, [s * 0.055, 0.23, front - 0.008], [0, 0, s * 0.33]);
    add(torso, box(0.028, 0.15, 0.01), '#7a2e2a', [0, 0.22, front - 0.012]);
    for (const y of [0.08, 0.15]) add(torso, sphere(0.013, 8, 6), c.accent, [0.03, y, front - 0.012], [0, 0, 0], [1, 1, 1], {metal: 0.6, rough: 0.35});
    add(torso, cyl(0.19, 0.2, 0.1, 20), c.outfit, [0, -0.02, 0], [0, 0, 0], [1, 1, 0.78]);
  } else if (a.outfit === 'shirt') {
    for (const s of [-1, 1]) add(torso, box(0.08, 0.05, 0.012), c.shirt === '#f3eee0' ? shade(c.outfit, 0.45) : c.trim, [s * 0.05, 0.37, front + 0.01], [0, 0, s * 0.5]);
    add(torso, box(0.06, 0.05, 0.01), c.trim, [-0.08, 0.26, front - 0.004]);
    for (const y of [0.06, 0.14, 0.22, 0.3]) add(torso, sphere(0.009, 8, 6), c.trim, [0, y, front - 0.006]);
  } else if (a.outfit === 'hoodie') {
    add(torso, new THREE.TorusGeometry(0.13, 0.055, 10, 20, Math.PI * 1.4), c.outfit, [0, 0.38, 0.05], [Math.PI / 2, 0, -Math.PI * 0.2]);
    add(torso, box(0.22, 0.1, 0.03), c.trim, [0, 0.08, front - 0.005]);
    for (const s of [-1, 1]) add(torso, cyl(0.006, 0.006, 0.12, 6), c.shirt, [s * 0.04, 0.3, front - 0.01]);
  } else if (a.outfit === 'dress') {
    add(torso, cyl(0.17, 0.33, 0.42, 22, true), c.outfit, [0, -0.2, 0], [0, 0, 0], [1, 1, 0.85], {side: THREE.DoubleSide});
    add(torso, cyl(0.172, 0.172, 0.035, 22), c.trim, [0, 0.0, 0], [0, 0, 0], [1, 1, 0.76]);
  } else if (a.outfit === 'coat') {
    add(torso, cyl(0.2, 0.27, 0.44, 22, true), c.outfit, [0, -0.2, 0], [0, 0, 0], [1, 1, 0.82], {side: THREE.DoubleSide});
    add(torso, cyl(0.208, 0.208, 0.04, 22), c.trim, [0, 0.03, 0], [0, 0, 0], [1, 1, 0.78]);
    for (const s of [-1, 1]) for (const y of [0.12, 0.22, -0.1]) add(torso, sphere(0.014, 8, 6), c.accent, [s * 0.06, y, front - 0.012 + (y < 0 ? -0.03 : 0)], [0, 0, 0], [1, 1, 1], {metal: 0.6, rough: 0.35});
    for (const s of [-1, 1]) add(torso, box(0.09, 0.08, 0.02), c.trim, [s * 0.07, 0.38, front + 0.02], [0.3, 0, s * 0.5]);
  } else if (a.outfit === 'jumpsuit') {
    add(torso, cyl(0.192, 0.192, 0.035, 20), c.trim, [0, 0.0, 0], [0, 0, 0], [1, 1, 0.78]);
    for (const s of [-1, 1]) add(torso, box(0.07, 0.06, 0.01), c.trim, [s * 0.08, 0.25, front - 0.004]);
    add(torso, box(0.012, 0.3, 0.008), c.accent, [0, 0.2, front - 0.008], [0, 0, 0], [1, 1, 1], {metal: 0.5});
  } else if (a.outfit === 'tshirt') {
    add(torso, box(0.16, 0.05, 0.01), c.trim, [0, 0.2, front - 0.004]);
    add(torso, new THREE.TorusGeometry(0.075, 0.012, 6, 16), c.trim, [0, 0.4, -0.06], [Math.PI / 2.4, 0, 0]);
  }
  // Pescoço e cabeça.
  add(torso, cyl(0.055, 0.06, 0.1, 12), c.skin, [0, 0.43, 0]);
  const head = new THREE.Group(); head.position.set(0, 0.62, 0); torso.add(head);
  add(head, sphere(0.2, 28, 20), c.skin, [0, 0, 0], [0, 0, 0], [1, 1.04, 0.95]);
  for (const s of [-1, 1]) {
    add(head, sphere(0.04, 10, 8), shade(c.skin, -0.08), [s * 0.195, -0.01, 0], [0, 0, 0], [0.6, 1, 0.8]);
    add(head, sphere(0.024, 12, 10), '#211a16', [s * 0.068, 0.015, -0.178], [0, 0, 0], [1, 1.25, 0.6], {rough: 0.25});
    add(head, sphere(0.008, 8, 6), '#ffffff', [s * 0.068 + 0.008, 0.027, -0.191], [0, 0, 0], [1, 1, 1], {rough: 0.2});
    add(head, box(0.05, 0.012, 0.012), a.hairStyle === 'bald' ? shade(c.skin, -0.35) : c.hair, [s * 0.07, 0.07, -0.178], [0, 0, s * -0.12]);
  }
  add(head, sphere(0.022, 10, 8), shade(c.skin, -0.06), [0, -0.025, -0.196]);
  add(head, new THREE.TorusGeometry(0.035, 0.008, 6, 14, Math.PI), '#7a3b32', [0, -0.07, -0.178], [0, 0, Math.PI]);

  // Cabelo.
  const cap = (r, theta, tilt = 0.35) => add(head, new THREE.SphereGeometry(r, 26, 14, 0, Math.PI * 2, 0, theta), c.hair, [0, 0.01, 0.005], [tilt, 0, 0], [1, 1.04, 0.97], {rough: 0.85});
  switch (a.hairStyle) {
    case 'short': cap(0.212, 1.35); add(head, box(0.22, 0.05, 0.06), c.hair, [0.02, 0.15, -0.15], [0.5, 0, -0.12], [1, 1, 1], {rough: 0.85}); break;
    case 'medium': cap(0.215, 1.45); for (const s of [-1, 1]) add(head, sphere(0.09, 14, 10), c.hair, [s * 0.15, -0.02, 0.04], [0, 0, 0], [0.7, 1.3, 1], {rough: 0.85}); add(head, sphere(0.16, 18, 12), c.hair, [0, 0.0, 0.08], [0, 0, 0], [1.2, 1.2, 0.9], {rough: 0.85}); break;
    case 'long': cap(0.216, 1.5); add(head, capsule(0.15, 0.25), c.hair, [0, -0.16, 0.1], [0.12, 0, 0], [1.25, 1, 0.55], {rough: 0.85}); for (const s of [-1, 1]) add(head, capsule(0.05, 0.22), c.hair, [s * 0.17, -0.12, -0.02], [0, 0, s * 0.08], [1, 1, 1], {rough: 0.85}); break;
    case 'curly': cap(0.2, 1.3); for (let i = 0; i < 22; i++) { const t = i / 22 * Math.PI * 2, ring = i % 2 ? 0.75 : 1.15; add(head, sphere(0.068, 10, 8), c.hair, [Math.sin(t) * 0.17 * (ring > 1 ? 1 : 0.72), 0.09 + (ring > 1 ? 0.02 : 0.11), Math.cos(t) * 0.16 * (ring > 1 ? 1 : 0.72) + 0.02], [0, 0, 0], [1, 1, 1], {rough: 0.9}); } break;
    case 'buzz': cap(0.204, 1.25, 0.3); break;
    case 'bun': cap(0.213, 1.4); add(head, sphere(0.085, 14, 10), c.hair, [0, 0.2, 0.1], [0, 0, 0], [1, 1, 1], {rough: 0.85}); break;
    case 'afro': add(head, sphere(0.3, 22, 16), c.hair, [0, 0.09, 0.05], [0, 0, 0], [1, 0.95, 0.95], {rough: 0.95}); break;
    case 'braids': cap(0.214, 1.42); for (const s of [-1, 1]) for (let k = 0; k < 5; k++) add(head, sphere(0.042 - k * 0.003, 10, 8), c.hair, [s * 0.12, -0.08 - k * 0.07, 0.15 + k * 0.012], [0, 0, 0], [1, 1.15, 1], {rough: 0.85}); break;
    default: break;
  }
  // Acessórios.
  if (a.accessory === 'glasses') { for (const s of [-1, 1]) add(head, new THREE.TorusGeometry(0.042, 0.007, 6, 18), '#1d1d1d', [s * 0.068, 0.015, -0.19]); add(head, box(0.05, 0.008, 0.008), '#1d1d1d', [0, 0.02, -0.195]); }
  if (a.accessory === 'hat') { add(head, cyl(0.31, 0.31, 0.02, 26), '#3a2a1a', [0, 0.14, 0]); add(head, cyl(0.19, 0.2, 0.15, 22), '#3a2a1a', [0, 0.22, 0]); add(head, cyl(0.201, 0.201, 0.035, 22), c.accent, [0, 0.165, 0]); }
  if (a.accessory === 'cap') { add(head, new THREE.SphereGeometry(0.215, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2), c.trim, [0, 0.06, 0]); add(head, cyl(0.12, 0.12, 0.015, 18, false), c.trim, [0, 0.09, -0.2], [0.2, 0, 0], [1, 1, 0.8]); }
  if (a.accessory === 'headphones') { add(head, new THREE.TorusGeometry(0.22, 0.016, 8, 24, Math.PI), '#2a2a2a', [0, 0.02, 0], [0, Math.PI / 2, 0]); for (const s of [-1, 1]) add(head, cyl(0.06, 0.06, 0.05, 16), '#2a2a2a', [s * 0.205, 0.0, 0], [0, 0, Math.PI / 2]); }
  if (a.accessory === 'scarf') { add(torso, new THREE.TorusGeometry(0.1, 0.045, 10, 20), '#b33a2a', [0, 0.43, 0], [Math.PI / 2, 0, 0]); add(torso, box(0.07, 0.22, 0.03), '#b33a2a', [0.06, 0.28, front - 0.02], [0, 0, 0.1]); }
  if (a.accessory === 'backpack') { add(torso, box(0.28, 0.32, 0.12), '#6b4b2e', [0, 0.2, 0.2], [0, 0, 0], [1, 1, 1], {rough: 0.8}); add(torso, box(0.22, 0.12, 0.04), shade('#6b4b2e', -0.2), [0, 0.1, 0.27]); for (const s of [-1, 1]) add(torso, box(0.035, 0.3, 0.02), '#3d2a19', [s * 0.1, 0.24, front - 0.006]); }

  // Braços com ombro e cotovelo.
  const arms = [];
  const sleeve = a.outfit === 'tshirt' || a.outfit === 'shirt' || a.outfit === 'dress' ? 'short' : 'long';
  for (const side of [-1, 1]) {
    const shoulder = new THREE.Group(); shoulder.position.set(side * 0.235, 0.33, 0); torso.add(shoulder);
    add(shoulder, sphere(0.068, 12, 10), c.outfit, [0, 0, 0]);
    add(shoulder, capsule(0.058, 0.17), sleeve === 'short' ? c.outfit : c.outfit, [0, -0.13, 0]);
    if (sleeve === 'short') add(shoulder, capsule(0.05, 0.08), c.skin, [0, -0.2, 0]);
    const elbow = new THREE.Group(); elbow.position.set(0, -0.27, 0); shoulder.add(elbow);
    add(elbow, capsule(0.052, 0.15), sleeve === 'short' ? c.skin : c.outfit, [0, -0.1, 0]);
    if (sleeve === 'long') add(elbow, cyl(0.056, 0.056, 0.03, 12), c.trim, [0, -0.19, 0]);
    add(elbow, sphere(0.058, 12, 10), c.skin, [0, -0.25, 0], [0, 0, 0], [0.9, 1.05, 0.8]);
    shoulder.rotation.z = side * 0.06;
    // Mão: âncora para itens segurados (só a direita, side = +1, segura objetos).
    const hand = new THREE.Group(); hand.position.set(0, -0.25, 0); hand.name = side > 0 ? 'hand-right' : 'hand-left'; elbow.add(hand);
    // `level` desfaz a rotação do braço: o item fica na pose pensada para o corpo (held-pose.js).
    const level = new THREE.Group(); level.name = 'held-level'; hand.add(level);
    arms.push({shoulder, elbow, side, hand, level});
  }
  if (longSkirt) for (const l of legs) l.hip.userData.skirt = true;

  root.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  root.userData = {kind: 'visitor-avatar', parts: avatarParts(a), avatar: a};

  let phase = 0, amount = 0, time = 0, pose = 'stand', sit = 0;
  // Item na mão direita: pegada atual, peso da pose (0–1) e ação em curso (guardar/tirar).
  const right = arms.find(x => x.side > 0);
  let grip = null, holdW = 0, action = null, heldObject = null;
  /** Coloca (ou tira) o objeto 3D na mão, já com o deslocamento e a inclinação da pegada. */
  function setHeldObject(obj, nextGrip) {
    if (heldObject) right.level.remove(heldObject);
    heldObject = obj || null; grip = obj ? (GRIPS[nextGrip] ? nextGrip : 'cup') : null;
    if (heldObject) {
      const g = GRIPS[grip]; heldObject.position.set(...g.item.offset); heldObject.rotation.set(...g.item.rot);
      right.level.add(heldObject);
    }
  }
  /**
   * Ação animada no braço direito. kind 'stow' (guardar: o item some em HIDE_AT,
   * com a mão no bolso ou na mochila) ou 'draw' (tirar: o item aparece em HIDE_AT).
   * duration 0 conclui na hora (movimento reduzido).
   */
  function play(kind, {target = 'pocket', duration = 0.9, grip: actionGrip = grip || 'cup', onHide, onShow, onDone} = {}) {
    if (action) { const a = action; action = null; a.finish(); }
    let fired = false;
    const fire = () => { if (fired) return; fired = true; if (kind === 'stow') { heldObject && (heldObject.visible = false); onHide?.(); } else { heldObject && (heldObject.visible = true); onShow?.(); } };
    const finish = () => { fire(); if (kind === 'stow') holdW = 0; else holdW = 1; onDone?.(); };
    if (kind === 'draw' && heldObject) heldObject.visible = false;
    if (!(duration > 0)) { finish(); return; }
    action = {kind, target, grip: actionGrip, t: 0, duration, fire, finish, fired: () => fired};
  }
  /** Postura: 'stand' (em pé/caminhando) ou 'sit' (sentado em um banco). */
  function setPose(next) { pose = next === 'sit' ? 'sit' : 'stand'; }
  /** Anima parado (respiração), caminhada proporcional à velocidade (0–1) e sentar.
   * Sinais (o personagem olha para -z): rotação x positiva leva perna/braço para a frente. */
  function update(dt, speed01, {reducedMotion = false} = {}) {
    time += dt;
    const target = pose === 'sit' ? 1 : 0;
    sit = reducedMotion ? target : sit + (target - sit) * Math.min(1, dt * 8);
    amount += (Math.min(1, pose === 'sit' ? 0 : speed01) - amount) * Math.min(1, dt * 10);
    phase += dt * (5.2 + 3.2 * amount) * (amount > 0.02 ? 1 : 0);
    const swing = Math.sin(phase) * amount;
    for (const l of legs) {
      const s = swing * l.side * (l.hip.userData.skirt ? 0.42 : 0.58);
      // O joelho dobra para trás quando a perna está atrás.
      const walkKnee = -Math.max(0, -Math.sin(phase + (l.side > 0 ? Math.PI : 0))) * 0.7 * amount;
      l.hip.rotation.x = s * (1 - sit) + 1.5 * sit;
      l.knee.rotation.x = walkKnee * (1 - sit) - 1.5 * sit;
    }
    // Peso da pose de segurar: sobe com um item na mão, desce sem item.
    const wantHold = heldObject && heldObject.visible && !action ? 1 : 0;
    holdW = reducedMotion ? wantHold : holdW + (wantHold - holdW) * Math.min(1, dt * 9);
    let override = null;
    if (action) {
      action.t += dt / action.duration;
      if (!action.fired() && action.t >= HIDE_AT) action.fire();
      const fn = action.kind === 'stow' ? stowPose : drawPose;
      override = fn(Math.min(1, action.t), action.grip, action.target);
      if (action.t >= 1) { const a = action; action = null; a.finish(); }
    }
    for (const arm of arms) {
      const walkShoulder = -swing * arm.side * 0.5 + (1 - amount) * Math.sin(time * 1.3 + arm.side) * 0.03;
      let sx = walkShoulder * (1 - sit) + 0.45 * sit, ex = (0.18 + 0.3 * amount) * (1 - sit) + 0.75 * sit, sz = arm.side * 0.06;
      if (arm === right) {
        const g = GRIPS[grip] || null;
        // Segurando: o braço sai do balanço da caminhada e fica na pegada (um leve balanço permanece).
        if (g && holdW > 0) { sx = sx * (1 - holdW) + (g.shoulder + sx * 0.15) * holdW; ex = ex * (1 - holdW) + g.elbow * holdW; sz = sz * (1 - holdW) + g.spread * holdW; }
        if (override) { sx = override.shoulder; ex = override.elbow; sz = override.spread; }
      }
      arm.shoulder.rotation.x = sx; arm.elbow.rotation.x = ex; arm.shoulder.rotation.z = sz;
      if (arm === right) { arm.level.rotation.x = -(sx + ex); arm.level.rotation.z = -sz; }
    }
    const bob = reducedMotion ? 0.012 : 0.03;
    // Sentado: quadril desce até o assento (0,5 m) e recua um pouco sobre o banco.
    body.position.y = Math.abs(Math.cos(phase)) * bob * amount * (1 - sit) - 0.21 * sit;
    body.position.z = 0.12 * sit;
    body.rotation.x = -0.07 * amount * (1 - sit);
    torso.scale.y = 1 + Math.sin(time * 2.1) * 0.01 * (1 - amount);
    head.rotation.y = (1 - amount) * Math.sin(time * 0.45) * 0.08;
  }
  function dispose() {
    root.traverse(o => { if (o.isMesh) o.geometry.dispose(); });
    materials.forEach(m => m.dispose());
  }
  update(0, 0);
  return {group: root, update, setPose, get pose() { return pose; }, dispose, height: 1.72,
    setHeldObject, play, hand: right.hand, get grip() { return grip; }, get holding() { return !!heldObject && heldObject.visible; }, get acting() { return action ? action.kind : null; }};
}
