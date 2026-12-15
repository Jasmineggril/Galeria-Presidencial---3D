/** Poses do braço para segurar e guardar itens (avatar-model.js).
 *
 * Módulo puro, testado em Node. As medidas repetem as do personagem:
 * ombro direito em (+0,235; 1,23; 0) a partir dos pés, braço de 0,27 m e
 * antebraço de 0,25 m até o centro da mão. O personagem olha para -z, e uma
 * rotação x positiva leva o braço para a frente (mesma convenção do modelo).
 */
import {HOLD_SHAPES} from './collectibles.js';

export const ARM = Object.freeze({shoulder: [0.235, 1.23, 0], upper: 0.27, fore: 0.25, torsoFront: -0.15, torsoHalfWidth: 0.205});

/** Postura do braço direito para cada pegada (radianos). */
export const GRIPS = Object.freeze({
  // Xícara, copo ou doce: antebraço quase horizontal, mão à frente do peito.
  cup: {shoulder: 0.3, elbow: 1.3, spread: -0.08, item: {rot: [0, 0, 0], offset: [0, 0.05, -0.02]}},
  // Folha, cartão ou cédula: palma para cima, inclinada para o rosto, como quem lê.
  flat: {shoulder: 0.45, elbow: 1.25, spread: -0.12, item: {rot: [-0.95, 0, 0], offset: [0, 0.03, -0.06]}},
  // Livro: apoiado na mão e no antebraço, aberto para o visitante.
  book: {shoulder: 0.42, elbow: 1.2, spread: -0.14, item: {rot: [-1.0, 0, 0], offset: [0, 0.04, -0.07]}},
  // Moeda ou medalha: entre os dedos, levantada para observar.
  coin: {shoulder: 0.55, elbow: 1.55, spread: -0.06, item: {rot: [-1.45, 0, 0], offset: [0, 0.085, -0.055]}}
});

/** Posição relativa (y, z) ao girar um segmento de comprimento L, pendurado para baixo, por θ no eixo x. */
const seg = (L, th) => [-L * Math.cos(th), -L * Math.sin(th)];

/** Centro da mão para uma pose {shoulder, elbow, spread}, em metros a partir dos pés do personagem. */
export function handPosition({shoulder = 0, elbow = 0, spread = 0} = {}) {
  const [y1, z1] = seg(ARM.upper, shoulder), [y2, z2] = seg(ARM.fore, shoulder + elbow);
  // `spread` abre o braço para o lado (rotação z), afastando a mão do tronco.
  const drop = y1 + y2;
  return {x: ARM.shoulder[0] - Math.sin(spread) * drop, y: ARM.shoulder[1] + Math.cos(spread) * drop, z: ARM.shoulder[2] + z1 + z2};
}

/** Caixa (aproximada) do item na mão: centro e meias medidas, já rotacionadas. */
export function heldItemBox(shape) {
  const s = HOLD_SHAPES[shape]; if (!s) return null;
  const g = GRIPS[s.grip], hand = handPosition(g), [ox, oy, oz] = g.item.offset;
  const [w, h, d] = s.size, a = g.item.rot[0];
  // Rotação em x: altura e profundidade trocam de lugar conforme a inclinação.
  const hy = Math.abs(h / 2 * Math.cos(a)) + Math.abs(d / 2 * Math.sin(a));
  const hz = Math.abs(h / 2 * Math.sin(a)) + Math.abs(d / 2 * Math.cos(a));
  return {center: {x: hand.x + ox, y: hand.y + oy + h / 2 * Math.cos(a), z: hand.z + oz}, half: {x: w / 2, y: hy, z: hz}, grip: s.grip};
}

/** Folga entre a parte de trás do item e a frente do tronco (positiva = não atravessa). */
export function torsoClearance(shape) {
  const b = heldItemBox(shape); if (!b) return null;
  return ARM.torsoFront - (b.center.z + b.half.z);
}

/**
 * Animação de guardar: o braço leva o item até o bolso (ou a mochila) e volta.
 * `t` de 0 a 1. O item some da mão em `HIDE_AT`, quando a mão chega ao destino.
 */
export const HIDE_AT = 0.5;
export const STOW_TARGETS = Object.freeze({
  // Bolso lateral da calça: mão atrás do quadril.
  pocket: {shoulder: -0.38, elbow: 0.32, spread: 0.12, label: 'no bolso'},
  // Mochila (acessório): mão vai até a alça de trás, na altura das costas.
  backpack: {shoulder: -0.95, elbow: 1.35, spread: 0.32, label: 'na mochila'},
  // Guarda-volumes: braço estendido à frente, até o compartimento aberto.
  locker: {shoulder: 1.15, elbow: 0.25, spread: -0.04, label: 'no guarda-volumes'}
});
export function stowTarget(avatar) { return avatar?.accessory === 'backpack' ? 'backpack' : 'pocket'; }

const ease = x => x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2;
const mix = (a, b, k) => ({shoulder: a.shoulder + (b.shoulder - a.shoulder) * k, elbow: a.elbow + (b.elbow - a.elbow) * k, spread: a.spread + (b.spread - a.spread) * k});
export const REST = Object.freeze({shoulder: 0, elbow: 0.18, spread: 0});

/** Pose do braço no instante `t` ao guardar um item segurado com `grip` em `target`. */
export function stowPose(t, grip = 'cup', target = 'pocket') {
  const from = GRIPS[grip] || GRIPS.cup, to = STOW_TARGETS[target] || STOW_TARGETS.pocket;
  const k = Math.max(0, Math.min(1, t));
  if (k <= HIDE_AT) return mix(from, to, ease(k / HIDE_AT));
  return mix(to, REST, ease((k - HIDE_AT) / (1 - HIDE_AT)));
}
/** Pose ao tirar o item da bolsa: o inverso de guardar, terminando na pegada. */
export function drawPose(t, grip = 'cup', target = 'pocket') {
  const to = GRIPS[grip] || GRIPS.cup, from = STOW_TARGETS[target] || STOW_TARGETS.pocket;
  const k = Math.max(0, Math.min(1, t));
  if (k <= HIDE_AT) return mix(REST, from, ease(k / HIDE_AT));
  return mix(from, to, ease((k - HIDE_AT) / (1 - HIDE_AT)));
}

/** Duração da animação conforme o modo: completo, leve ou sem movimento. */
export function actionDuration({reducedMotion = false, quality = 'alta'} = {}) {
  if (reducedMotion) return 0;
  return quality === 'alta' ? 0.9 : 0.45;
}
