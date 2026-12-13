/** Preferências do visitante: HUD, acessibilidade, áudio e transições.
 *
 * Módulo puro (a leitura e a gravação recebem o armazenamento como parâmetro),
 * testado em Node. Fica só neste navegador, também para quem tem conta.
 */
export const PREFS_KEY = 'gp.prefs.v1';

export const PREF_OPTIONS = Object.freeze({
  hud: ['completo', 'simples'],
  textScale: [1, 1.15, 1.3],
  motion: ['sistema', 'reduzido', 'normal'],
  transitions: ['completas', 'curtas'],
  // Modo de experiência: automático (padrão), completo 3D, leve 3D ou 2D acessível.
  mode: ['auto', 'full', 'light', '2d']
});

export const DEFAULT_PREFS = Object.freeze({hud: 'completo', textScale: 1, contrast: false, motion: 'sistema', transitions: 'completas', volume: 1, muted: false, captions: true, showFps: false, mode: 'auto'});

export function normalizePrefs(input) {
  const s = input && typeof input === 'object' ? input : {};
  const pick = (key) => PREF_OPTIONS[key].includes(s[key]) ? s[key] : DEFAULT_PREFS[key];
  const vol = Number(s.volume);
  return {
    hud: pick('hud'), textScale: pick('textScale'), motion: pick('motion'), transitions: pick('transitions'), mode: pick('mode'),
    contrast: s.contrast === true, muted: s.muted === true, captions: s.captions !== false, showFps: s.showFps === true,
    volume: Number.isFinite(vol) ? Math.max(0, Math.min(1, vol)) : DEFAULT_PREFS.volume
  };
}

export function loadPrefs(storage = globalThis.localStorage) {
  try { return normalizePrefs(JSON.parse(storage?.getItem(PREFS_KEY) || '{}')); } catch { return normalizePrefs({}); }
}
export function savePrefs(prefs, storage = globalThis.localStorage) {
  const p = normalizePrefs(prefs);
  try { storage?.setItem(PREFS_KEY, JSON.stringify(p)); } catch {}
  return p;
}

/** Movimento reduzido efetivo: a escolha do visitante vence a do sistema. */
export function wantsReducedMotion(prefs, systemReduced) {
  return prefs.motion === 'reduzido' ? true : prefs.motion === 'normal' ? false : !!systemReduced;
}

/** Volume efetivo da narração. */
export const effectiveVolume = prefs => (prefs.muted ? 0 : prefs.volume);

/** Duração da transição entre salas (ms), conforme preferência e movimento reduzido. */
export function transitionTiming(prefs, reduced) {
  if (reduced) return {fade: 0, hold: 1400};
  return prefs.transitions === 'curtas' ? {fade: 300, hold: 500} : {fade: 420, hold: 2600};
}
