/** Estado de entrada do visitante: teclado, joystick virtual e suavização.
 *
 * Módulo puro. A cena consulta `axis()` a cada quadro. Teclas são ignoradas
 * quando o foco está em campos de texto, e todo o estado é limpo ao perder
 * foco, abrir diálogos ou cancelar um toque.
 */
export const MOVE_KEYS = {
  KeyW: ['forward', 1], ArrowUp: ['forward', 1],
  KeyS: ['forward', -1], ArrowDown: ['forward', -1],
  KeyA: ['right', -1], KeyD: ['right', 1]
};
export const TURN_KEYS = { ArrowLeft: 1, ArrowRight: -1 };
export const WALK_SPEED = 2.4;
export const TURN_SPEED = 1.9;

export function isTypingTarget(target) {
  if (!target) return false;
  const tag = (target.tagName || '').toLowerCase();
  if (tag === 'textarea' || tag === 'select') return true;
  if (tag === 'input') return !['button', 'checkbox', 'radio', 'range', 'submit', 'reset'].includes((target.type || 'text').toLowerCase());
  return !!target.isContentEditable;
}

export class InputState {
  constructor() { this.keys = new Set(); this.joystick = { x: 0, y: 0 }; this.enabled = true; }
  press(code) { if (!this.enabled) return false; if (MOVE_KEYS[code] || TURN_KEYS[code]) { this.keys.add(code); return true; } return false; }
  release(code) { this.keys.delete(code); }
  setJoystick(x, y) {
    if (!this.enabled) { this.joystick = { x: 0, y: 0 }; return; }
    const len = Math.hypot(x, y), k = len > 1 ? 1 / len : 1;
    // Zona morta pequena evita deriva do polegar.
    this.joystick = len < 0.12 ? { x: 0, y: 0 } : { x: x * k, y: y * k };
  }
  clear() { this.keys.clear(); this.joystick = { x: 0, y: 0 }; }
  setEnabled(on) { this.enabled = !!on; if (!on) this.clear(); }
  /** Eixo de movimento normalizado: forward (+ frente) e right (+ direita). */
  axis() {
    if (!this.enabled) return { forward: 0, right: 0 };
    let forward = 0, right = 0;
    for (const code of this.keys) { const m = MOVE_KEYS[code]; if (m) { if (m[0] === 'forward') forward += m[1]; else right += m[1]; } }
    forward += -this.joystick.y; right += this.joystick.x;
    const len = Math.hypot(forward, right);
    if (len > 1) { forward /= len; right /= len; }
    return { forward, right };
  }
  turn() { if (!this.enabled) return 0; let t = 0; for (const code of this.keys) t += TURN_KEYS[code] || 0; return Math.max(-1, Math.min(1, t)); }
  get active() { const a = this.axis(); return Math.hypot(a.forward, a.right) > 0 || this.turn() !== 0; }
}

/** Aproxima a velocidade atual da desejada com aceleração e frenagem limitadas. */
export function stepVelocity(vel, desired, dt, { accel = 11, decel = 15 } = {}) {
  const dx = desired.x - vel.x, dz = desired.z - vel.z, d = Math.hypot(dx, dz);
  if (d < 1e-6) return { x: desired.x, z: desired.z };
  const speeding = Math.hypot(desired.x, desired.z) >= Math.hypot(vel.x, vel.z);
  const max = (speeding ? accel : decel) * dt;
  if (d <= max) return { x: desired.x, z: desired.z };
  return { x: vel.x + dx / d * max, z: vel.z + dz / d * max };
}
