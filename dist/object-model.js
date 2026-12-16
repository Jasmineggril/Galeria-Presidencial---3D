/** Vitrine com um objeto histórico recriado (conteúdo em objects.js).
 *
 * Tudo é montado com peças simples do Three.js, sem arquivos externos: um
 * pedestal, uma redoma de vidro e o objeto sobre um suporte inclinado. Os
 * materiais são compartilhados dentro da vitrine e liberados por `dispose()`.
 * A frente da vitrine fica em -z (mesma convenção dos guias).
 */
import {OBJECT_KINDS} from './objects.js';

export const VITRINE = Object.freeze({width: 0.7, depth: 0.7, height: 0.95, glass: 0.42});

/** Monta a vitrine. Devolve {group, piece, dispose, meshes}; `piece` é só o objeto, sem pedestal nem redoma. */
export function buildObjectModel(THREE, obj, {accent = '#b08d57'} = {}) {
  const materials = new Map(), geometries = [];
  const mat = (color, {rough = 0.7, metal = 0, opacity = 1, emissive = null} = {}) => {
    const key = [color, rough, metal, opacity, emissive].join('|');
    if (!materials.has(key)) materials.set(key, new THREE.MeshStandardMaterial({
      color, roughness: rough, metalness: metal, transparent: opacity < 1, opacity, depthWrite: opacity >= 1,
      ...(emissive ? {emissive: new THREE.Color(emissive), emissiveIntensity: 0.25} : {})
    }));
    return materials.get(key);
  };
  const geo = g => { geometries.push(g); return g; };
  const box = (w, h, d) => geo(new THREE.BoxGeometry(w, h, d));
  const cyl = (r, h, s = 12) => geo(new THREE.CylinderGeometry(r, r, h, s));
  const group = new THREE.Group(); group.name = 'Vitrine ' + obj.title;
  let meshes = 0;
  const add = (parent, g, m, pos, rot = [0, 0, 0]) => { const mesh = new THREE.Mesh(g, m); mesh.position.set(...pos); mesh.rotation.set(...rot); parent.add(mesh); meshes++; return mesh; };

  const {width: W, depth: D, height: H, glass: G} = VITRINE;
  // Pedestal de madeira com rodapé e friso na cor da era.
  add(group, box(W, H, D), mat('#4a3626', {rough: 0.6}), [0, H / 2, 0]);
  add(group, box(W + 0.06, 0.06, D + 0.06), mat('#2f2219'), [0, 0.03, 0]);
  add(group, box(W + 0.02, 0.03, D + 0.02), mat(accent, {rough: 0.4, metal: 0.5}), [0, H - 0.015, 0]);
  // Placa de identificação na frente (-z).
  add(group, box(0.46, 0.12, 0.012), mat('#e8dcc0', {rough: 0.5}), [0, H - 0.2, -D / 2 - 0.007]);
  add(group, box(0.5, 0.16, 0.008), mat(accent, {rough: 0.4, metal: 0.5}), [0, H - 0.2, -D / 2 - 0.002]);
  // Redoma de vidro e moldura.
  add(group, box(W - 0.04, G, D - 0.04), mat('#d8ecf2', {rough: 0.05, opacity: 0.16}), [0, H + G / 2, 0]);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(group, box(0.02, G, 0.02), mat('#2f2219'), [x * (W / 2 - 0.03), H + G / 2, z * (D / 2 - 0.03)]);
  add(group, box(W - 0.02, 0.02, D - 0.02), mat('#2f2219'), [0, H + G, 0]);

  // Suporte inclinado. O suporte é girado 180°: dentro dele, +z aponta para a frente (-z da vitrine).
  const holder = new THREE.Group(); holder.rotation.y = Math.PI; group.add(holder);
  const stand = new THREE.Group(); stand.position.set(0, H + 0.05, 0.02); stand.rotation.x = -0.45; holder.add(stand);
  const shape = OBJECT_KINDS[obj.kind]?.shape || 'sheet';
  const paper = mat('#efe6cf', {rough: 0.9}), ink = mat('#2b2a26', {rough: 0.9});
  const lines = (parent, w, rows, y0, gap, color = ink, z = 0.004) => { for (let i = 0; i < rows; i++) add(parent, box(w * (i % 3 === 2 ? 0.6 : 1), 0.004, 0.004), color, [0, y0 - i * gap, z]); };

  if (shape === 'sheet') {
    add(stand, box(0.34, 0.44, 0.004), paper, [0, 0, 0]);
    add(stand, box(0.24, 0.02, 0.004), ink, [0, 0.17, 0.004]);
    lines(stand, 0.26, 9, 0.11, 0.028);
  } else if (shape === 'book') {
    const cover = mat(obj.id === 'constituicao-1988' ? '#1f5a3a' : '#5a2a22', {rough: 0.6});
    for (const s of [-1, 1]) {
      add(stand, box(0.2, 0.28, 0.012), cover, [s * 0.1, 0, -0.008], [0, s * 0.12, 0]);
      const page = add(stand, box(0.18, 0.26, 0.01), paper, [s * 0.095, 0, 0.002], [0, s * 0.12, 0]);
      lines(page, 0.13, 7, 0.08, 0.026, ink, 0.006);
    }
  } else if (shape === 'map' || shape === 'blueprint') {
    const blue = shape === 'blueprint';
    add(stand, box(0.5, 0.36, 0.004), blue ? mat('#1f4f8a', {rough: 0.8}) : mat('#e4d6b0', {rough: 0.9}), [0, 0, 0]);
    const line = blue ? mat('#e8f1ff', {rough: 0.8}) : mat('#6b3b22', {rough: 0.8});
    if (blue) {
      add(stand, box(0.36, 0.006, 0.004), line, [0, 0, 0.004]);
      add(stand, box(0.006, 0.26, 0.004), line, [0, 0, 0.004], [0, 0, 0.35]);
      add(stand, box(0.006, 0.26, 0.004), line, [0, 0, 0.004], [0, 0, -0.35]);
      for (const r of [0.05, 0.09]) add(stand, geo(new THREE.TorusGeometry(r, 0.003, 4, 24)), line, [0, 0, 0.004]);
    } else {
      // Linhas de trem do interior até um porto (círculo).
      for (const [x, y, a] of [[-0.12, 0.06, 0.4], [0.02, -0.02, -0.2], [0.13, -0.08, 0.6]]) add(stand, box(0.16, 0.006, 0.004), line, [x, y, 0.004], [0, 0, a]);
      add(stand, cyl(0.02, 0.004), mat('#2a4f6a'), [0.2, -0.12, 0.004], [Math.PI / 2, 0, 0]);
      for (const [x, y] of [[-0.18, 0.1], [-0.06, 0.12], [0.06, 0.02]]) add(stand, cyl(0.012, 0.004, 8), mat('#3d6b2f'), [x, y, 0.004], [Math.PI / 2, 0, 0]);
    }
  } else if (shape === 'ballot') {
    add(stand, box(0.3, 0.2, 0.01), mat('#d9c9a0', {rough: 0.9}), [-0.06, -0.03, 0]);
    add(stand, box(0.3, 0.004, 0.012), mat('#b8a57a'), [-0.06, 0.03, 0.004], [0, 0, 0.3]);
    add(stand, box(0.18, 0.24, 0.004), paper, [0.1, 0.04, 0.008], [0, 0, -0.12]);
    lines(stand, 0.12, 4, 0.1, 0.035, ink, 0.012);
  } else if (shape === 'banknote') {
    add(stand, box(0.4, 0.2, 0.004), mat('#b9d3c2', {rough: 0.85}), [0, 0, 0]);
    add(stand, box(0.36, 0.16, 0.002), mat('#7fa58e', {rough: 0.85}), [0, 0, 0.003]);
    add(stand, cyl(0.045, 0.004, 20), mat('#e8efe9'), [0.1, 0, 0.006], [Math.PI / 2, 0, 0]);
  } else if (shape === 'letter') {
    // Envelope fechado com aba e lacre, sem texto.
    add(stand, box(0.36, 0.22, 0.008), mat('#e9dcc0', {rough: 0.9}), [0, 0, 0]);
    for (const s of [-1, 1]) add(stand, box(0.21, 0.004, 0.004), mat('#b9a77f'), [s * 0.085, 0.05, 0.006], [0, 0, s * -0.55]);
    add(stand, cyl(0.026, 0.006, 16), mat('#8a2b22', {rough: 0.5}), [0, -0.005, 0.008], [Math.PI / 2, 0, 0]);
  } else if (shape === 'typewriter') {
    stand.rotation.x = 0; stand.position.y = H + 0.02;
    const metal = mat('#262a2c', {rough: 0.4, metal: 0.6});
    add(stand, box(0.4, 0.1, 0.28), metal, [0, 0.05, 0]);
    // Rolo e folha atrás; teclado na frente (+z, voltado para o visitante).
    add(stand, box(0.36, 0.06, 0.16), metal, [0, 0.12, -0.07], [0.5, 0, 0]);
    add(stand, cyl(0.025, 0.42), mat('#141618'), [0, 0.17, -0.12], [0, 0, Math.PI / 2]);
    add(stand, box(0.28, 0.2, 0.003), paper, [0, 0.27, -0.13], [-0.15, 0, 0]);
    const key = cyl(0.012, 0.012, 8), keyMat = mat('#e6e1d4');
    for (let r = 0; r < 3; r++) for (let c = 0; c < 8; c++) add(stand, key, keyMat, [-0.14 + c * 0.04, 0.1 + r * 0.012, 0.09 - r * 0.035]);
  }

  return {
    group, piece: stand, meshes: () => meshes,
    dispose() { for (const g of geometries) g.dispose(); for (const m of materials.values()) m.dispose(); }
  };
}
