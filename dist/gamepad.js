/** Controle de video game (Gamepad API, mapeamento "standard") e navegação por
 * foco para controle remoto de TV. Módulo puro, testado em Node.
 *
 * Mapeamento na sala: analógico esquerdo caminha; analógico direito gira a
 * câmera; A interage; Y troca a câmera; X mostra os controles; LB/RB vão à peça
 * anterior/seguinte; LT/RT aproximam/afastam; Start mostra a ajuda; Select
 * alterna a tela cheia. Em menus e fichas: direcional ou analógico move o foco,
 * A confirma e B volta/fecha.
 */
export const DEADZONE = 0.2;
export const BUTTONS = {a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, select: 8, start: 9, up: 12, down: 13, left: 14, right: 15};

export function applyDeadzone(v, dz = DEADZONE) {
  const n = Number(v) || 0, a = Math.abs(n);
  if (a < dz) return 0;
  return Math.sign(n) * Math.min(1, (a - dz) / (1 - dz));
}

/** Lê um objeto Gamepad (ou similar) em eixos e botões nomeados. */
export function readGamepad(gp) {
  if (!gp) return null;
  const axes = gp.axes || [], btn = gp.buttons || [];
  const pressed = i => { const b = btn[i]; return !!(b && (typeof b === 'object' ? b.pressed || b.value > 0.5 : b)); };
  const buttons = {};
  for (const [name, i] of Object.entries(BUTTONS)) buttons[name] = pressed(i);
  return {
    move: {x: applyDeadzone(axes[0]), y: applyDeadzone(axes[1])},
    look: {x: applyDeadzone(axes[2]), y: applyDeadzone(axes[3])},
    buttons
  };
}

/** Botões que acabaram de ser pressionados (borda de subida). */
export function newlyPressed(prev, cur) {
  if (!cur) return [];
  return Object.keys(cur.buttons).filter(k => cur.buttons[k] && !(prev && prev.buttons[k]));
}

/** Direção de navegação em menus a partir do direcional ou do analógico esquerdo. */
export function menuDirection(state, threshold = 0.6) {
  if (!state) return null;
  const {buttons: b, move} = state;
  if (b.up || move.y < -threshold) return 'up';
  if (b.down || move.y > threshold) return 'down';
  if (b.left || move.x < -threshold) return 'left';
  if (b.right || move.x > threshold) return 'right';
  return null;
}

/** Próximo índice de foco em uma lista linear (cima/esquerda volta, baixo/direita avança). */
export function nextFocusIndex(length, current, direction) {
  if (!length) return -1;
  if (current < 0 || current >= length) return direction === 'up' || direction === 'left' ? length - 1 : 0;
  const step = direction === 'up' || direction === 'left' ? -1 : 1;
  return (current + step + length) % length;
}

/** Repetição ao segurar uma direção: primeira vez na hora, depois em intervalos. */
export function shouldRepeat(heldMs, lastFiredMs, {delay = 380, interval = 150} = {}) {
  if (lastFiredMs === null) return true;
  if (heldMs < delay) return false;
  return heldMs - lastFiredMs >= interval;
}
