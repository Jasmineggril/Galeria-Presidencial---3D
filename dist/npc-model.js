/** Modelo 3D dos personagens narradores ("memórias" de cada época).
 *
 * Peças simples do Three.js (cerca de 30 malhas, sem texturas externas nem
 * arquivos para baixar), com roupas da época descritas em npcs.js. Estilo
 * próprio do museu, sem personagens, roupas ou marcas de terceiros.
 *
 * Aparência "memória": materiais translúcidos com brilho azulado, halo suave e
 * flutuação lenta. Aparência sólida: cores normais, personagem no chão.
 * O personagem é construído olhando para -z (frente do Three.js).
 */

/** Ângulo (rotação em y) para um objeto que olha para -z ficar voltado para (dx, dz). */
export function facingYaw(dx, dz) { return Math.atan2(-dx, -dz); }

/** Menor diferença entre dois ângulos, em (-π, π]. */
export function angleDelta(a, b) { let d = (b - a) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d <= -Math.PI) d += 2 * Math.PI; return d; }

/** Peças que o modelo terá (usado em testes e na descrição acessível). */
export function npcParts(look = {}) {
  const parts = ['cabeça', 'olhos', 'pescoço', 'tronco', 'braço esquerdo', 'braço direito', 'mão esquerda', 'mão direita'];
  parts.push(look.bottom === 'skirt-long' ? 'saia longa' : look.bottom === 'skirt-mid' ? 'saia' : 'calça');
  if (look.bottom !== 'skirt-long') parts.push('pernas');
  parts.push('pés');
  if (look.hairStyle) parts.push('cabelo:' + look.hairStyle);
  if (look.hat) parts.push('chapéu:' + look.hat);
  if (look.apron) parts.push('avental');
  if (look.prop) parts.push('objeto:' + look.prop);
  return parts;
}

export function buildNpc(THREE, look = {}, { ghost = true, label = '' } = {}) {
  const tint = new THREE.Color(look.tint || '#9fc0ff');
  const mats = [];
  const mat = (color, opts = {}) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness: opts.rough ?? 0.75, metalness: 0, side: opts.side ?? THREE.FrontSide });
    m.userData.base = new THREE.Color(color); mats.push(m); return m;
  };
  const root = new THREE.Group(); root.name = 'Personagem ' + (label || '');
  const body = new THREE.Group(); root.add(body);
  const add = (parent, geo, m, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1]) => {
    const mesh = new THREE.Mesh(geo, m); mesh.position.set(...pos); mesh.rotation.set(...rot); mesh.scale.set(...scale); parent.add(mesh); return mesh;
  };
  const skin = mat(look.skin || '#c48a64', { rough: 0.6 });
  const hair = mat(look.hair || '#2a1d14', { rough: 0.9 });
  const top = mat(look.topColor || '#5a6a78');
  const shirt = mat(look.shirt || look.topColor || '#e8e2d4');
  const bottom = mat(look.bottomColor || '#3a3a40');
  const shoe = mat('#2a1f18', { rough: 0.5 });
  const dark = mat('#1a1410', { rough: 0.4 });
  const skirt = look.bottom === 'skirt-long' || look.bottom === 'skirt-mid';

  // Pernas e saia.
  if (look.bottom === 'skirt-long') add(body, new THREE.CylinderGeometry(0.17, 0.3, 0.92, 18, 1, true), bottom, [0, 0.5, 0]).material.side = THREE.DoubleSide;
  else {
    const legMat = skirt ? mat(look.stockings || '#6a5446') : bottom;
    for (const s of [-1, 1]) add(body, new THREE.CapsuleGeometry(0.06, 0.62, 4, 10), legMat, [s * 0.085, 0.43, 0]);
    if (look.bottom === 'skirt-mid') add(body, new THREE.CylinderGeometry(0.17, 0.27, 0.5, 18, 1, true), bottom, [0, 0.72, 0]).material.side = THREE.DoubleSide;
  }
  for (const s of [-1, 1]) add(body, new THREE.BoxGeometry(0.1, 0.07, 0.22), shoe, [s * 0.085, 0.035, -0.04]);
  // Tronco.
  const torsoMat = look.top === 'vest' ? top : look.top === 'dress' ? bottom : top;
  add(body, new THREE.CylinderGeometry(0.16, 0.15, 0.52, 16), torsoMat, [0, 1.22, 0]);
  add(body, new THREE.SphereGeometry(0.165, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), torsoMat, [0, 1.47, 0], [0, 0, 0], [1, 0.45, 0.85]);
  if (look.top === 'vest' || look.top === 'jacket') add(body, new THREE.BoxGeometry(0.09, 0.3, 0.02), shirt, [0, 1.32, -0.15]);
  if (look.apron) add(body, new THREE.BoxGeometry(0.26, 0.5, 0.02), mat(look.apron), [0, 0.84, -0.17]);
  if (look.top === 'blouse' || look.top === 'shirt') add(body, new THREE.TorusGeometry(0.07, 0.02, 6, 14), shirt, [0, 1.5, -0.02], [Math.PI / 2, 0, 0]);
  // Pescoço e cabeça.
  add(body, new THREE.CylinderGeometry(0.05, 0.055, 0.1, 10), skin, [0, 1.55, 0]);
  const head = new THREE.Group(); head.position.set(0, 1.67, 0); body.add(head);
  add(head, new THREE.SphereGeometry(0.115, 18, 14), skin, [0, 0, 0], [0, 0, 0], [1, 1.1, 1]);
  for (const s of [-1, 1]) add(head, new THREE.SphereGeometry(0.014, 8, 6), dark, [s * 0.042, 0.02, -0.105]);
  add(head, new THREE.BoxGeometry(0.04, 0.008, 0.01), mat('#7a3d33'), [0, -0.05, -0.108]);
  const hs = look.hairStyle;
  if (hs) add(head, new THREE.SphereGeometry(0.122, 18, 10, 0, Math.PI * 2, 0, Math.PI * (hs === 'short' ? 0.42 : 0.55)), hair, [0, 0.012, 0.008], [-0.25, 0, 0]);
  if (hs === 'bun') add(head, new THREE.SphereGeometry(0.055, 12, 10), hair, [0, 0.06, 0.12]);
  if (hs === 'bob') add(head, new THREE.CylinderGeometry(0.125, 0.135, 0.13, 18, 1, true), hair, [0, -0.04, 0.012]).material.side = THREE.DoubleSide;
  if (hs === 'long') add(head, new THREE.BoxGeometry(0.22, 0.3, 0.05), hair, [0, -0.13, 0.09]);
  // Chapéu.
  if (look.hat) {
    const hm = mat(look.hatColor || '#3a3530');
    if (look.hat === 'flatcap') { add(head, new THREE.CylinderGeometry(0.13, 0.13, 0.05, 18), hm, [0, 0.1, 0.0], [-0.12, 0, 0]); add(head, new THREE.BoxGeometry(0.16, 0.012, 0.08), hm, [0, 0.085, -0.14], [0.15, 0, 0]); }
    if (look.hat === 'cloche') { add(head, new THREE.SphereGeometry(0.13, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), hm, [0, 0.02, 0]); add(head, new THREE.CylinderGeometry(0.16, 0.16, 0.012, 20), hm, [0, 0.02, 0]); }
    if (look.hat === 'helmet') { add(head, new THREE.SphereGeometry(0.135, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), hm, [0, 0.03, 0]); add(head, new THREE.CylinderGeometry(0.17, 0.17, 0.012, 20), hm, [0, 0.03, -0.02]); }
  }
  // Braços com ombro e cotovelo; o direito faz os gestos e aponta.
  const sleeve = look.top === 'vest' ? shirt : look.top === 'dress' ? bottom : top;
  const arms = {};
  for (const [side, s] of [['left', -1], ['right', 1]]) {
    const shoulder = new THREE.Group(); shoulder.position.set(s * 0.2, 1.44, 0); body.add(shoulder);
    add(shoulder, new THREE.CapsuleGeometry(0.045, 0.24, 4, 8), sleeve, [0, -0.15, 0]);
    const elbow = new THREE.Group(); elbow.position.set(0, -0.3, 0); shoulder.add(elbow);
    add(elbow, new THREE.CapsuleGeometry(0.04, 0.22, 4, 8), sleeve, [0, -0.13, 0]);
    const hand = add(elbow, new THREE.SphereGeometry(0.045, 10, 8), skin, [0, -0.28, 0]);
    shoulder.rotation.z = s * 0.08;
    arms[side] = { shoulder, elbow, hand };
  }
  // Objeto da profissão na mão esquerda.
  const propMat = mat({ paper: '#efe8d6', spool: '#c9b48a', ballot: '#f1ead8', blueprint: '#5f86b0', notebook: '#3c3328', book: '#7a2f2f' }[look.prop] || '#ddd');
  const propGeo = { paper: new THREE.BoxGeometry(0.2, 0.26, 0.008), spool: new THREE.CylinderGeometry(0.04, 0.04, 0.14, 12), ballot: new THREE.BoxGeometry(0.1, 0.07, 0.006), blueprint: new THREE.CylinderGeometry(0.025, 0.025, 0.42, 10), notebook: new THREE.BoxGeometry(0.11, 0.15, 0.02), book: new THREE.BoxGeometry(0.15, 0.2, 0.04) }[look.prop];
  if (propGeo) { const p = add(arms.left.hand, propGeo, propMat, [0.02, -0.05, -0.05]); if (look.prop === 'blueprint') p.rotation.z = Math.PI / 2.4; }
  arms.left.elbow.rotation.x = -0.9;

  // Halo e brilho no chão (somente na aparência de memória).
  const glowCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  let halo = null, floor = null;
  if (glowCanvas) {
    glowCanvas.width = glowCanvas.height = 128; const g = glowCanvas.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 4, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(0.4, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(glowCanvas);
    halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: tint, transparent: true, opacity: 0.35, depthWrite: false }));
    halo.scale.set(1.3, 2.1, 1); halo.position.set(0, 1.05, 0.05); body.add(halo);
    // Sprites ficam fora do raio do mouse: o raycaster do A-Frame não informa a câmera que o Sprite exige.
    halo.raycast = () => {};
    floor = new THREE.Mesh(new THREE.CircleGeometry(0.62, 28), new THREE.MeshBasicMaterial({ map: tex, color: tint, transparent: true, opacity: 0.5, depthWrite: false }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = 0.012; floor.raycast = () => {}; root.add(floor);
  }

  let ghostOn = ghost, t = 0, headYaw = 0, point = 0;
  function setGhost(on) {
    ghostOn = !!on;
    for (const m of mats) {
      m.transparent = ghostOn; m.opacity = ghostOn ? 0.58 : 1; m.depthWrite = !ghostOn;
      m.color.copy(m.userData.base); if (ghostOn) m.color.lerp(tint, 0.45);
      m.emissive.copy(ghostOn ? tint : new THREE.Color('#000')); m.emissiveIntensity = ghostOn ? 0.32 : 0;
      m.needsUpdate = true;
    }
    if (halo) halo.visible = ghostOn;
    if (floor) floor.material.opacity = ghostOn ? 0.5 : 0.18;
    body.position.y = 0;
  }
  setGhost(ghostOn);

  /**
   * Anima o personagem. `look`: ângulo (no espaço do personagem) para onde a cabeça vira;
   * `pointAt`: ângulo para onde o braço direito aponta (null = sem apontar);
   * `talking`: gesto leve de conversa. Movimento reduzido tira flutuação e gestos.
   */
  function update(dt, { look: lookYaw = 0, pointAt = null, talking = false, reducedMotion = false } = {}) {
    t += dt;
    const k = reducedMotion ? 1 : Math.min(1, dt * 5);
    headYaw += (Math.max(-1.1, Math.min(1.1, lookYaw)) - headYaw) * k;
    head.rotation.y = headYaw;
    body.position.y = ghostOn && !reducedMotion ? 0.06 + Math.sin(t * 1.4) * 0.035 : 0;
    const target = pointAt == null ? 0 : 1;
    point += (target - point) * (reducedMotion ? 1 : Math.min(1, dt * 4));
    const R = arms.right, L = arms.left;
    const idle = reducedMotion ? 0 : Math.sin(t * 1.2) * 0.04;
    const talk = talking && !reducedMotion ? Math.sin(t * 3.1) * 0.22 : 0;
    // Apontar: braço direito à frente e na direção do alvo (limitado ao lado direito do corpo).
    const aim = pointAt == null ? 0 : Math.max(-1.4, Math.min(0.6, pointAt));
    R.shoulder.rotation.x = -1.35 * point + (1 - point) * (talk * 0.6 - 0.05);
    R.shoulder.rotation.y = aim * point;
    R.shoulder.rotation.z = 0.08 + idle - point * 0.05;
    R.elbow.rotation.x = (1 - point) * (-0.25 + talk);
    L.shoulder.rotation.z = -0.08 - idle;
  }
  function dispose() {
    root.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { o.material.map?.dispose?.(); o.material.dispose(); } });
  }
  update(0);
  return { group: root, update, setGhost, get ghost() { return ghostOn; }, dispose, height: 1.8, meshCount: () => { let n = 0; root.traverse(o => { if (o.isMesh) n++; }); return n; } };
}
