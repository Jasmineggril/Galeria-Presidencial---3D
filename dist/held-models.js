/** Modelos leves dos itens que o avatar segura (formas de collectibles.js).
 *
 * Peças simples do Three.js, sem arquivos externos. A origem de cada modelo é
 * o ponto de apoio na mão: base do copo, centro da folha ou da moeda. As
 * reproduções são genéricas e não imitam documentos, cédulas ou moedas reais.
 */
import {HOLD_SHAPES} from './collectibles.js';

/** Monta o item. Devolve {group, dispose} ou null para formas desconhecidas. */
export function buildHeldModel(THREE, shape, {accent = '#b08d57', detail = 1} = {}) {
  const spec = HOLD_SHAPES[shape]; if (!spec) return null;
  const mats = [], geos = [];
  const mat = (color, o = {}) => { const m = new THREE.MeshStandardMaterial({color, roughness: o.rough ?? 0.65, metalness: o.metal ?? 0, side: o.side ?? THREE.FrontSide}); mats.push(m); return m; };
  const g = x => { geos.push(x); return x; };
  const seg = detail >= 1 ? 18 : 10;
  const group = new THREE.Group(); group.name = 'held-' + shape;
  const add = (geo, m, pos = [0, 0, 0], rot = [0, 0, 0]) => { const mesh = new THREE.Mesh(g(geo), m); mesh.position.set(...pos); mesh.rotation.set(...rot); group.add(mesh); return mesh; };
  const [w, h, d] = spec.size;
  const flat = (color, band) => {
    add(new THREE.BoxGeometry(w, h, d), mat(color, {rough: 0.9}));
    if (band) add(new THREE.BoxGeometry(w * 0.8, h + 0.001, d * 0.12), mat(band, {rough: 0.8}), [0, 0.0005, -d * 0.34]);
  };
  switch (shape) {
    case 'cup': {
      const body = mat('#efe4cc', {rough: 0.4});
      add(new THREE.CylinderGeometry(0.045, 0.036, h, seg), body, [0, h / 2, 0]);
      add(new THREE.CylinderGeometry(0.041, 0.041, 0.004, seg), mat('#3b2416'), [0, h - 0.008, 0]);
      add(new THREE.TorusGeometry(0.025, 0.007, 6, 12, Math.PI), body, [0.046, h * 0.55, 0], [0, 0, -Math.PI / 2]);
      break;
    }
    case 'glass':
      add(new THREE.CylinderGeometry(0.04, 0.032, h, seg), mat('#d9eadf', {rough: 0.1}), [0, h / 2, 0]);
      add(new THREE.CylinderGeometry(0.036, 0.031, h * 0.7, seg), mat('#c98f3d', {rough: 0.3}), [0, h * 0.36, 0]);
      break;
    case 'bottle':
      add(new THREE.CylinderGeometry(0.035, 0.035, h * 0.65, seg), mat('#8e5b2e', {rough: 0.25}), [0, h * 0.33, 0]);
      add(new THREE.CylinderGeometry(0.014, 0.03, h * 0.3, seg), mat('#8e5b2e', {rough: 0.25}), [0, h * 0.8, 0]);
      add(new THREE.CylinderGeometry(0.016, 0.016, 0.02, seg), mat(accent, {metal: 0.5}), [0, h - 0.01, 0]);
      break;
    case 'bowl':
      add(new THREE.SphereGeometry(0.065, seg, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mat('#e8dcc4', {side: THREE.DoubleSide}), [0, h, 0]);
      add(new THREE.CylinderGeometry(0.058, 0.058, 0.006, seg), mat('#4b1f45'), [0, h - 0.012, 0]);
      break;
    case 'sweet': case 'block': case 'pudding': {
      add(new THREE.CylinderGeometry(0.065, 0.06, 0.008, seg), mat('#f5f1e6', {rough: 0.4}), [0, 0.004, 0]);
      if (shape === 'block') add(new THREE.BoxGeometry(0.08, 0.035, 0.05), mat('#a8323a', {rough: 0.5}), [0, 0.026, 0]);
      else if (shape === 'pudding') add(new THREE.CylinderGeometry(0.035, 0.045, 0.045, seg), mat('#e8c27a', {rough: 0.35}), [0, 0.031, 0]);
      else for (const [x, z] of [[-0.022, 0], [0.022, 0.01], [0, -0.022]]) add(new THREE.SphereGeometry(0.017, 10, 8), mat('#d9b86c'), [x, 0.022, z]);
      break;
    }
    case 'icecream':
      add(new THREE.ConeGeometry(0.03, 0.09, seg), mat('#c9965a', {rough: 0.8}), [0, 0.045, 0], [Math.PI, 0, 0]);
      add(new THREE.SphereGeometry(0.035, seg, 10), mat('#f2c9c0', {rough: 0.5}), [0, 0.105, 0]);
      break;
    case 'sheet': flat('#efe6cf', '#6b5a3a'); break;
    case 'ballot': flat('#e9e2cf', '#2f4f46'); break;
    case 'map':
      flat('#e6dcbc');
      for (let i = 0; i < 3; i++) add(new THREE.BoxGeometry(w * 0.7, h + 0.002, 0.004), mat('#7a3b2a'), [0, 0.001, -d * 0.3 + i * d * 0.3], [0, 0.4 - i * 0.3, 0]);
      break;
    case 'blueprint':
      flat('#2c5d8a');
      for (let i = 0; i < 3; i++) add(new THREE.BoxGeometry(w * 0.8, h + 0.002, 0.003), mat('#dfeaf4'), [0, 0.001, -d * 0.3 + i * d * 0.3]);
      break;
    case 'banknote': flat('#c9d8c0', '#5e7a58'); break;
    case 'card': flat('#f3eee0', accent); break;
    case 'ticket': flat('#e5d1ad', '#233e34'); break;
    case 'book': {
      add(new THREE.BoxGeometry(w, h, d), mat('#2f5b3f', {rough: 0.7}));
      add(new THREE.BoxGeometry(w * 0.94, h * 0.8, d * 0.96), mat('#f1ead8', {rough: 0.95}), [0.004, 0, 0]);
      add(new THREE.BoxGeometry(w * 0.6, 0.002, d * 0.12), mat(accent, {metal: 0.4}), [0, h / 2 + 0.001, -d * 0.25]);
      break;
    }
    case 'coin': case 'medal': {
      const metal = mat(shape === 'medal' ? '#c9a24a' : '#b7b2a6', {metal: 0.8, rough: 0.35});
      add(new THREE.CylinderGeometry(w / 2, w / 2, h, seg), metal);
      add(new THREE.CylinderGeometry(w / 2.8, w / 2.8, h + 0.001, seg), mat(shape === 'medal' ? '#a8832f' : '#8f8a7e', {metal: 0.8, rough: 0.4}));
      if (shape === 'medal') add(new THREE.BoxGeometry(0.02, 0.002, 0.05), mat('#2f4f8a'), [0, 0, w / 2 + 0.022]);
      break;
    }
    default: return null;
  }
  group.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  return {group, dispose: () => { geos.forEach(x => x.dispose()); mats.forEach(m => m.dispose()); }};
}
