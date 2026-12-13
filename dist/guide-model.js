/** Modelo 3D translúcido dos guias históricos (dados em guides.js).
 *
 * Figura humana de proporções realistas, roupas da época descritas em `look` e
 * um objeto de trabalho na mão. O efeito de "memória histórica" é discreto:
 * materiais semitransparentes com leve brilho próprio, uma aura vertical suave e
 * um anel de luz no piso. Geometrias simples e materiais compartilhados mantêm o
 * custo baixo no celular; partículas só existem em qualidade alta.
 * O modelo olha para -z (mesma convenção do avatar do visitante).
 */

export const MEMORY_TINT = '#d8e6ff';
export const GUIDE_OPACITY = 0.7;

function mix(a, b, t) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (n, s) => (n >> s) & 255;
  const c = s => Math.round(ch(pa, s) + (ch(pb, s) - ch(pa, s)) * t);
  return '#' + ((1 << 24) | (c(16) << 16) | (c(8) << 8) | c(0)).toString(16).slice(1);
}

/** Peças que o modelo terá (para testes e descrição acessível). */
export function guideParts(look) {
  const parts = ['cabeça', 'tronco', 'braços', 'pernas', 'aura', 'anel de luz'];
  for (const g of look.garments || []) parts.push('roupa:' + g);
  if (look.hairStyle) parts.push('cabelo:' + look.hairStyle);
  if (look.facialHair) parts.push('rosto:' + look.facialHair);
  if (look.glasses) parts.push('óculos');
  if (look.prop) parts.push('objeto:' + look.prop);
  return parts;
}

export function buildGuideModel(THREE, guide, {quality = 'alta', glow = '#ffe8c2'} = {}) {
  const look = guide.look, C = look.colors || {};
  const has = g => (look.garments || []).includes(g);
  const materials = new Map(), geometries = [];
  const mat = (color, {rough = 0.72, metal = 0, side = THREE.FrontSide} = {}) => {
    const tinted = mix(color, MEMORY_TINT, 0.14);
    const key = tinted + rough + metal + side;
    if (!materials.has(key)) materials.set(key, new THREE.MeshStandardMaterial({
      color: tinted, roughness: rough, metalness: metal, side,
      transparent: true, opacity: GUIDE_OPACITY, emissive: new THREE.Color(mix(tinted, glow, 0.5)), emissiveIntensity: 0.22
    }));
    return materials.get(key);
  };
  const geo = g => { geometries.push(g); return g; };
  const root = new THREE.Group(); root.name = 'Guia ' + guide.short;
  const body = new THREE.Group(); root.add(body);
  const add = (parent, g, color, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1], opts) => {
    const m = new THREE.Mesh(geo(g), mat(color, opts)); m.position.set(...pos); m.rotation.set(...rot); m.scale.set(...scale); parent.add(m); return m;
  };
  const capsule = (r, len) => new THREE.CapsuleGeometry(r, len, 4, 10);
  const sphere = (r, w = 16, h = 12) => new THREE.SphereGeometry(r, w, h);
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const cyl = (rt, rb, h, s = 16, open = false) => new THREE.CylinderGeometry(rt, rb, h, s, 1, open);
  const skin = look.skin, shirt = C.shirt || '#e9e2cf', jacket = C.jacket || C.vest || shirt;
  const lower = C.trousers || C.skirt || shirt, shoes = C.shoes || '#2a1f17';
  const longSkirt = has('skirt-long'), workDress = has('dress-work');

  // Pernas.
  for (const side of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(side * 0.1, 0.86, 0); body.add(hip);
    const thigh = workDress ? shirt : lower, shin = workDress ? skin : lower;
    add(hip, capsule(0.075, 0.3), thigh, [0, -0.21, 0]);
    add(hip, capsule(0.066, 0.3), shin, [0, -0.6, 0]);
    const boot = has('boots');
    if (boot) add(hip, cyl(0.075, 0.08, 0.16), shoes, [0, -0.76, 0]);
    add(hip, box(0.12, 0.08, 0.26), has('sneakers') ? shoes : shoes, [0, -0.83, -0.05]);
    if (has('sneakers')) add(hip, box(0.13, 0.025, 0.27), '#d6d0c2', [0, -0.875, -0.05]);
  }
  // Saias.
  if (longSkirt) add(body, cyl(0.2, 0.34, 0.8, 22, true), C.skirt || lower, [0, 0.46, 0], [0, 0, 0], [1, 1, 0.86], {side: THREE.DoubleSide});
  if (workDress) add(body, cyl(0.2, 0.3, 0.5, 22, true), shirt, [0, 0.62, 0], [0, 0, 0], [1, 1, 0.86], {side: THREE.DoubleSide});
  // Quadril e tronco.
  add(body, cyl(0.18, 0.19, 0.16), longSkirt ? (C.skirt || lower) : workDress ? shirt : lower, [0, 0.9, 0], [0, 0, 0], [1, 1, 0.78]);
  const torso = new THREE.Group(); torso.position.set(0, 0.98, 0); body.add(torso);
  const top = has('blazer') ? jacket : shirt;
  add(torso, cyl(0.2, 0.18, 0.4, 18), top, [0, 0.2, 0], [0, 0, 0], [1, 1, 0.72]);
  add(torso, sphere(0.2, 18, 10), top, [0, 0.4, 0], [0, 0, 0], [1, 0.4, 0.72]);
  const front = -0.148;
  if (has('vest')) {
    add(torso, cyl(0.207, 0.187, 0.34, 18), C.vest, [0, 0.2, 0], [0, 0, 0], [1, 1, 0.75]);
    add(torso, box(0.06, 0.32, 0.01), shirt, [0, 0.22, front - 0.012]);
    for (const y of [0.1, 0.18, 0.26]) add(torso, sphere(0.011, 6, 5), '#b08d57', [0.035, y, front - 0.018], [0, 0, 0], [1, 1, 1], {metal: 0.6, rough: 0.35});
  }
  if (has('blazer')) {
    add(torso, box(0.1, 0.26, 0.01), shirt, [0, 0.26, front - 0.004]);
    for (const s of [-1, 1]) add(torso, box(0.07, 0.28, 0.012), mix(jacket, '#000000', 0.2), [s * 0.06, 0.25, front - 0.008], [0, 0, s * 0.3]);
  }
  if (has('overshirt')) for (const s of [-1, 1]) add(torso, box(0.12, 0.42, 0.02), C.jacket, [s * 0.13, 0.2, front - 0.004], [0, s * 0.2, 0]);
  if (has('blouse-high')) {
    add(torso, cyl(0.065, 0.075, 0.09, 12), shirt, [0, 0.47, 0]);
    add(torso, sphere(0.02, 8, 6), C.brooch || '#b08d57', [0, 0.4, front - 0.03], [0, 0, 0], [1, 1, 0.5], {metal: 0.6, rough: 0.35});
  }
  if (has('apron')) add(torso, box(0.34, workDress ? 0.72 : 0.78, 0.012), C.apron, [0, workDress ? -0.2 : -0.24, front - 0.03]);
  if (has('badge')) { add(torso, box(0.07, 0.09, 0.008), '#f3eee0', [-0.09, 0.26, front - 0.02]); add(torso, box(0.004, 0.16, 0.004), '#2f4a6a', [-0.09, 0.36, front - 0.016]); }
  // Pescoço e cabeça.
  add(torso, cyl(0.052, 0.058, 0.1, 10), skin, [0, 0.47, 0]);
  const head = new THREE.Group(); head.position.set(0, 0.63, 0); torso.add(head);
  add(head, sphere(0.13, 20, 16), skin, [0, 0, 0], [0, 0, 0], [1, 1.14, 1.02]);
  for (const s of [-1, 1]) {
    add(head, sphere(0.016, 8, 6), '#2a211c', [s * 0.045, 0.02, -0.122], [0, 0, 0], [1, 0.8, 0.5], {rough: 0.3});
    add(head, box(0.035, 0.008, 0.008), look.hair, [s * 0.046, 0.055, -0.122]);
    add(head, sphere(0.026, 8, 6), skin, [s * 0.13, 0, 0], [0, 0, 0], [0.5, 1, 0.8]);
  }
  add(head, sphere(0.018, 8, 6), skin, [0, -0.012, -0.133], [0, 0, 0], [0.9, 1.2, 1]);
  add(head, box(0.04, 0.008, 0.008), '#7a3b32', [0, -0.06, -0.122]);
  if (look.facialHair === 'mustache') add(head, box(0.07, 0.016, 0.014), look.hair, [0, -0.038, -0.13]);
  if (look.glasses) { for (const s of [-1, 1]) add(head, new THREE.TorusGeometry(0.026, 0.005, 6, 14), '#2a2a2a', [s * 0.045, 0.02, -0.135]); add(head, box(0.03, 0.005, 0.005), '#2a2a2a', [0, 0.022, -0.138]); }
  const cap = (theta, tilt = 0.3) => add(head, new THREE.SphereGeometry(0.138, 20, 10, 0, Math.PI * 2, 0, theta), look.hair, [0, 0.015, 0.006], [tilt, 0, 0], [1, 1.12, 1.04], {rough: 0.85});
  switch (look.hairStyle) {
    case 'short': cap(1.3); break;
    case 'bun': cap(1.45); add(head, sphere(0.06, 12, 8), look.hair, [0, 0.07, 0.13], [0, 0, 0], [1, 1, 1], {rough: 0.85}); break;
    case 'medium': cap(1.5); for (const s of [-1, 1]) add(head, capsule(0.04, 0.1), look.hair, [s * 0.11, -0.06, 0.03], [0, 0, 0], [1, 1, 1], {rough: 0.85}); add(head, sphere(0.11, 12, 10), look.hair, [0, -0.02, 0.06], [0, 0, 0], [1.1, 1.1, 0.8], {rough: 0.85}); break;
    case 'braids': cap(1.4); for (const s of [-1, 1]) for (let k = 0; k < 5; k++) add(head, sphere(0.026, 8, 6), look.hair, [s * 0.08, -0.06 - k * 0.05, 0.1 + k * 0.008], [0, 0, 0], [1, 1.2, 1], {rough: 0.85}); break;
    case 'scarf': add(head, new THREE.SphereGeometry(0.145, 20, 10, 0, Math.PI * 2, 0, 1.6), C.scarf || '#9a4a3a', [0, 0.01, 0.01], [0.35, 0, 0], [1, 1.12, 1.05]); add(head, sphere(0.035, 8, 6), C.scarf || '#9a4a3a', [0, -0.02, 0.15]); break;
    default: break;
  }
  if (has('hat')) { add(head, cyl(0.24, 0.24, 0.015, 22), C.hat, [0, 0.1, 0]); add(head, cyl(0.13, 0.145, 0.12, 18), C.hat, [0, 0.165, 0]); add(head, cyl(0.146, 0.146, 0.025, 18), '#5a4630', [0, 0.12, 0]); }

  // Braços: ombro e cotovelo, para repouso e gesto.
  const arms = [];
  const shortSleeve = has('shirt-short') || (has('tshirt') && !has('overshirt')) || workDress;
  const rolled = has('shirt-rolled');
  const sleeveColor = has('blazer') || has('overshirt') ? jacket : shirt;
  for (const side of [-1, 1]) {
    const shoulder = new THREE.Group(); shoulder.position.set(side * 0.225, 0.37, 0); torso.add(shoulder);
    add(shoulder, sphere(0.062, 10, 8), sleeveColor);
    add(shoulder, capsule(0.054, 0.2), sleeveColor, [0, -0.14, 0]);
    const elbow = new THREE.Group(); elbow.position.set(0, -0.29, 0); shoulder.add(elbow);
    add(elbow, capsule(0.047, 0.18), shortSleeve || rolled ? skin : sleeveColor, [0, -0.12, 0]);
    if (rolled) add(elbow, cyl(0.055, 0.055, 0.05, 10), shirt, [0, -0.01, 0]);
    const hand = new THREE.Group(); hand.position.set(0, -0.27, 0); elbow.add(hand);
    add(hand, sphere(0.048, 10, 8), skin, [0, 0, 0], [0, 0, 0], [0.85, 1.1, 0.7]);
    shoulder.rotation.z = side * 0.07;
    arms.push({shoulder, elbow, hand, side});
  }
  // Objeto de trabalho na mão esquerda (side -1); a direita (side 1) faz o gesto.
  const holder = arms.find(a => a.side === -1).hand;
  const prop = new THREE.Group(); prop.position.set(0, -0.04, -0.05); holder.add(prop);
  switch (look.prop) {
    case 'composing-stick': add(prop, box(0.04, 0.025, 0.24), '#9aa3a8', [0, 0, -0.06], [0, 0, 0], [1, 1, 1], {metal: 0.7, rough: 0.35}); add(prop, box(0.035, 0.02, 0.12), '#3a3530', [0, 0.02, -0.08]); break;
    case 'book': add(prop, box(0.16, 0.22, 0.04), '#5b3a2a', [0, 0, -0.03], [0.2, 0, 0]); add(prop, box(0.15, 0.2, 0.035), '#efe8d6', [0.006, 0, -0.03], [0.2, 0, 0]); break;
    case 'spool': add(prop, cyl(0.04, 0.04, 0.1, 12), '#e4dccb', [0, 0, -0.02]); for (const y of [-0.055, 0.055]) add(prop, cyl(0.055, 0.055, 0.012, 12), '#7a5a3a', [0, y, -0.02]); break;
    case 'blueprint': add(prop, cyl(0.03, 0.03, 0.4, 10), '#cfe0ec', [0, 0, -0.04], [0, 0, Math.PI / 2.4]); break;
    case 'notebook': add(prop, box(0.11, 0.16, 0.02), '#e9e2cf', [0, 0, -0.03], [0.4, 0, 0]); add(prop, cyl(0.006, 0.006, 0.14, 6), '#1f2a44', [0.07, 0.02, -0.04], [0, 0, 0.3]); break;
    case 'clipboard': add(prop, box(0.2, 0.26, 0.012), '#8a6a44', [0, 0, -0.04], [0.35, 0, 0]); add(prop, box(0.17, 0.2, 0.004), '#f3eee0', [0, -0.01, -0.048], [0.35, 0, 0]); add(prop, box(0.06, 0.02, 0.02), '#9aa3a8', [0, 0.12, -0.06], [0.35, 0, 0], [1, 1, 1], {metal: 0.6}); break;
    default: break;
  }

  // Aura vertical e anel de luz no piso (sem escrever profundidade, para não cortar a cena).
  const auraCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  let auraTex = null;
  if (auraCanvas) {
    auraCanvas.width = 4; auraCanvas.height = 64;
    const g = auraCanvas.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 64);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.55, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,.9)');
    g.fillStyle = gr; g.fillRect(0, 0, 4, 64);
    auraTex = new THREE.CanvasTexture(auraCanvas);
  }
  const fx = [];
  const auraMat = new THREE.MeshBasicMaterial({color: mix(MEMORY_TINT, glow, 0.4), map: auraTex, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending});
  const aura = new THREE.Mesh(geo(cyl(0.42, 0.5, 2.0, 24, true)), auraMat); aura.position.y = 1.0; aura.renderOrder = 2; root.add(aura); fx.push(auraMat);
  const ringMat = new THREE.MeshBasicMaterial({color: mix(MEMORY_TINT, glow, 0.4), transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending});
  const ring = new THREE.Mesh(geo(new THREE.RingGeometry(0.42, 0.52, 36)), ringMat); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.012; root.add(ring); fx.push(ringMat);
  let motes = null;
  if (quality === 'alta') {
    const n = 18, pos = new Float32Array(n * 3), seed = [];
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, r = 0.3 + (i % 3) * 0.08; pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = (i * 0.37) % 1.9; pos[i * 3 + 2] = Math.sin(a) * r; seed.push(a); }
    const pg = geo(new THREE.BufferGeometry()); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pm = new THREE.PointsMaterial({color: '#fff4dc', size: 0.035, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending});
    motes = new THREE.Points(pg, pm); root.add(motes); fx.push(pm); motes.userData.seed = seed;
  }

  root.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  root.userData = {kind: 'historical-guide', guide: guide.id, parts: guideParts(look)};

  let time = 0, gestureT = 0, lookYaw = 0;
  /** Inicia o gesto de saudação/explicação (mão levantada por ~1,6 s). */
  function gesture() { gestureT = 1.6; }
  /** Respiração, leve flutuação, cabeça acompanhando o visitante e gesto.
   * Com movimento reduzido, a figura fica estática (só a cabeça se orienta). */
  function update(dt, {reducedMotion = false, lookAt = null} = {}) {
    time += dt;
    const targetYaw = lookAt == null ? 0 : Math.max(-0.7, Math.min(0.7, lookAt));
    lookYaw = reducedMotion ? targetYaw : lookYaw + (targetYaw - lookYaw) * Math.min(1, dt * 3);
    head.rotation.y = lookYaw;
    if (reducedMotion) {
      body.position.y = 0; torso.scale.y = 1; gestureT = 0;
      for (const a of arms) { a.shoulder.rotation.x = 0.05; a.elbow.rotation.x = a.side < 0 ? 0.55 : 0.15; }
      return;
    }
    body.position.y = 0.02 + Math.sin(time * 1.1) * 0.012;
    torso.scale.y = 1 + Math.sin(time * 2.0) * 0.008;
    gestureT = Math.max(0, gestureT - dt);
    const g = gestureT > 0 ? Math.sin(Math.min(1, (1.6 - gestureT) / 0.35) * Math.PI / 2) * Math.min(1, gestureT / 0.35) : 0;
    for (const a of arms) {
      const idle = Math.sin(time * 1.2 + a.side) * 0.025;
      if (a.side > 0) { a.shoulder.rotation.x = idle + g * 1.25; a.elbow.rotation.x = 0.15 + g * 0.55; a.shoulder.rotation.z = a.side * 0.07 + g * Math.sin(time * 7) * 0.08; }
      else { a.shoulder.rotation.x = 0.05 + idle; a.elbow.rotation.x = 0.55; }
    }
    const pulse = 0.5 + 0.5 * Math.sin(time * 1.3);
    auraMat.opacity = 0.17 + pulse * 0.08; ringMat.opacity = 0.35 + pulse * 0.15;
    if (motes) {
      const p = motes.geometry.attributes.position, seed = motes.userData.seed;
      for (let i = 0; i < seed.length; i++) { let y = p.getY(i) + dt * 0.12; if (y > 1.95) y = 0.05; p.setY(i, y); const a = seed[i] + time * 0.15, r = 0.3 + (i % 3) * 0.08; p.setX(i, Math.cos(a) * r); p.setZ(i, Math.sin(a) * r); }
      p.needsUpdate = true;
    }
  }
  function dispose() { geometries.forEach(g => g.dispose()); materials.forEach(m => m.dispose()); fx.forEach(m => m.dispose()); auraTex?.dispose(); }
  update(0, {reducedMotion: true});
  return {group: root, update, gesture, dispose, height: 1.72};
}
