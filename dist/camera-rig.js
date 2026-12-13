/** Modos de câmera: primeira pessoa, terceira pessoa e visão elevada.
 *
 * Módulo puro. A câmera nunca é filha do avatar: a pose é calculada a partir
 * da posição do visitante, do giro horizontal (yaw), da inclinação (pitch) e
 * do zoom. Em terceira pessoa o braço da câmera é encurtado para não
 * atravessar paredes nem teto. Na visão elevada a sala é exibida em corte
 * (teto oculto e paredes rebaixadas pela cena), por isso não há colisão.
 */
export const CAMERA_MODES = ['first', 'third', 'iso'];
export const CAMERA_LABELS = { first: 'Primeira pessoa', third: 'Terceira pessoa', iso: 'Visão elevada' };
export const EYE_HEIGHT = 1.58;
export const ZOOM_LIMITS = { first: [0, 0], third: [2.2, 6], iso: [9, 22] };
export const DEFAULT_ZOOM = { first: 0, third: 3.6, iso: 14 };
// Pitch positivo = câmera olhando para baixo.
export const PITCH_LIMITS = { first: [-1.1, 1.1], third: [-0.3, 0.95], iso: [0.7, 1.2] };
export const DEFAULT_PITCH = { first: 0.05, third: 0.32, iso: 0.92 };
export const FOV = { first: 72, third: 66, iso: 40 };

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function nextMode(mode) {
  const i = CAMERA_MODES.indexOf(mode);
  return CAMERA_MODES[(i + 1) % CAMERA_MODES.length];
}
export function clampZoom(mode, zoom) { const [a, b] = ZOOM_LIMITS[mode] || [0, 0]; return clamp(Number.isFinite(zoom) ? zoom : DEFAULT_ZOOM[mode], a, b); }
export function clampPitch(mode, pitch) { const [a, b] = PITCH_LIMITS[mode] || [-1, 1]; return clamp(Number.isFinite(pitch) ? pitch : DEFAULT_PITCH[mode], a, b); }

/** Vetor "para frente" de um yaw (yaw 0 olha para -z, como no Three.js). */
export function forward(yaw) { return { x: -Math.sin(yaw), z: -Math.cos(yaw) }; }
export function right(yaw) { return { x: Math.cos(yaw), z: -Math.sin(yaw) }; }

/** Converte eixo de entrada (frente/direita) em deslocamento no mundo segundo a câmera. */
export function moveDirection(axis, yaw) {
  const f = forward(yaw), r = right(yaw);
  const x = f.x * axis.forward + r.x * axis.right, z = f.z * axis.forward + r.z * axis.right;
  const len = Math.hypot(x, z);
  if (len < 1e-6) return { x: 0, z: 0, length: 0 };
  const k = Math.min(1, len) / len;
  return { x: x * k, z: z * k, length: Math.min(1, len) };
}

/** Yaw para o qual o avatar deve virar ao andar na direção (dx, dz). */
export function headingFor(dx, dz) { return Math.atan2(-dx, -dz); }

/** Interpola ângulos pelo menor caminho. */
export function turnToward(current, target, maxStep) {
  let d = ((target - current + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  if (Math.abs(d) <= maxStep) return target;
  return current + Math.sign(d) * maxStep;
}

export function insideVolume(volume, p, open, margin = 0.2) {
  return volume.some(v => {
    if (v.requires && !(open && (open.has ? open.has(v.requires) : open.includes(v.requires)))) return false;
    return p.x > v.x0 + margin && p.x < v.x1 - margin && p.z > v.z0 + margin && p.z < v.z1 - margin && p.y > v.yMin + margin && p.y < v.yMax - margin;
  });
}

/** Calcula a pose da câmera. `volume` vem de roomLayout().volume. */
export function cameraPose(mode, visitor, yaw, pitch, zoom, volume = [], open) {
  pitch = clampPitch(mode, pitch);
  const y0 = visitor.y ?? 0;
  if (mode === 'first') {
    const eye = { x: visitor.x, y: y0 + EYE_HEIGHT, z: visitor.z };
    const f = forward(yaw), c = Math.cos(pitch);
    return { position: eye, target: { x: eye.x + f.x * c, y: eye.y - Math.sin(pitch), z: eye.z + f.z * c }, hideAvatar: true, distance: 0 };
  }
  zoom = clampZoom(mode, zoom);
  // Em terceira pessoa a câmera fica sobre o ombro direito, para o avatar não tapar a peça.
  const side = mode === 'third' ? right(yaw) : { x: 0, z: 0 }, shoulder = mode === 'third' ? 0.42 : 0;
  const pivot = { x: visitor.x + side.x * shoulder, y: y0 + (mode === 'iso' ? 0.8 : 1.45), z: visitor.z + side.z * shoulder };
  const f = forward(yaw), horiz = Math.cos(pitch) * zoom, up = Math.sin(pitch) * zoom;
  const ideal = { x: pivot.x - f.x * horiz, y: pivot.y + up, z: pivot.z - f.z * horiz };
  if (mode === 'iso' || !volume.length) return { position: ideal, target: pivot, hideAvatar: false, distance: zoom };
  // Encurta o braço da câmera até o último ponto livre dentro da sala.
  let t = 1;
  const samples = 28;
  for (let i = 1; i <= samples; i++) {
    const k = i / samples;
    const p = { x: pivot.x + (ideal.x - pivot.x) * k, y: pivot.y + (ideal.y - pivot.y) * k, z: pivot.z + (ideal.z - pivot.z) * k };
    if (!insideVolume(volume, p, open)) { t = (i - 1) / samples; break; }
  }
  const distance = zoom * t;
  const position = { x: pivot.x + (ideal.x - pivot.x) * t, y: pivot.y + (ideal.y - pivot.y) * t, z: pivot.z + (ideal.z - pivot.z) * t };
  return { position, target: pivot, hideAvatar: distance < 0.75, distance };
}
