/** Gerenciador central dos modos de experiência: Automático, Completo 3D,
 * Leve 3D e 2D acessível.
 *
 * Módulo puro (sem DOM, sem WebGL, sem dependências): recebe o relógio e os
 * quadros e devolve decisões. Quem aplica é o museum.js; quem renderiza é o
 * scene.js. Testável em Node sem simular gráficos.
 *
 * Princípio: a capacidade do dispositivo não determina o direito ao conteúdo.
 * A escolha manual só muda por decisão do visitante — exceto quando a
 * execução técnica se torna impossível (perda do contexto WebGL), caso em que
 * o motivo é informado e uma alternativa é oferecida.
 *
 * Regras do modo Automático (somente informações que o próprio navegador
 * informa; sem sistema operacional, modelo do aparelho ou resolução):
 *   1. sem WebGL                      → nível 2D (impossibilidade técnica);
 *   2. sinal de aparelho restrito     → nível Leve (não é punição: é o
 *      (memória, núcleos, economia       primeiro nível que cabe no aparelho);
 *      de dados, conexão lenta)       o mesmo vale para o aparelho só de
 *                                      toque, que sobe sozinho se estabilizar;
 *   3. quadros lentos                 → primeiro reduz os ajustes de baixo
 *                                       custo (detalhe/resolução interna);
 *   4. ainda lento, com detalhe no    → oferece o Modo Leve (uma vez);
 *      mínimo
 *   5. crítico no Leve                → oferece o Modo 2D (uma vez);
 *   6. quadros estáveis               → devolve detalhe e, se o Leve foi
 *                                       aceito, sobe de volta ao Completo;
 *   7. perda de contexto WebGL        → informa e oferece o 2D.
 *
 * Nada é medido nos primeiros `warmupMs` (abertura da sala) e nenhuma decisão
 * acontece dentro do intervalo (`cooldownMs`) — sem rajadas de troca.
 */

export const EXPERIENCE_MODES = Object.freeze(['auto', 'full', 'light', '2d']);
export const RENDER_LEVELS = Object.freeze(['full', 'light', '2d']);
export const DEFAULT_MODE = 'auto';
export const MODE_LABELS = Object.freeze({
  auto: 'Automático',
  full: 'Completo 3D',
  light: 'Leve 3D',
  '2d': '2D acessível'
});
export const LEVEL_LABELS = Object.freeze({full: 'Completo', light: 'Leve', '2d': '2D acessível'});

/** Valida a escolha do visitante; o padrão é o modo Automático. */
export function normalizeMode(value) {
  return EXPERIENCE_MODES.includes(value) ? value : DEFAULT_MODE;
}

/** Valida um nível de renderização recebido de fora. */
export function normalizeLevel(value) {
  return RENDER_LEVELS.includes(value) ? value : 'full';
}

/** Conexões que pedem cuidado inicial (informação da API Network Information). */
const LOW_CONNECTIONS = new Set(['slow-2g', '2g', '3g']);

/**
 * Sinais de capacidade lidos apenas do que o navegador declara
 * (navigator.connection, deviceMemory, hardwareConcurrency, WebGL).
 * Nenhum dado é enviado a lugar algum: isto é uma checagem local.
 */
export function detectCapabilities(env = {}) {
  const nav = env.navigator || (typeof navigator !== 'undefined' ? navigator : {});
  const conn = env.connection || nav.connection || {};
  const deviceMemory = Number.isFinite(env.deviceMemory) ? env.deviceMemory : Number(nav.deviceMemory);
  const hardwareConcurrency = Number.isFinite(env.hardwareConcurrency) ? env.hardwareConcurrency : Number(nav.hardwareConcurrency);
  const saveData = env.saveData ?? !!conn.saveData;
  const effectiveType = env.effectiveType || conn.effectiveType || '';
  const coarsePointer = env.coarsePointer ?? !!nav.maxTouchPoints;
  // Ponteiro: informação do navegador (media query), não modelo nem resolução.
  const finePointer = env.finePointer ?? (typeof matchMedia === 'function' ? !!matchMedia('(any-pointer: fine)').matches : true);
  const touchOnly = !!coarsePointer && !finePointer;
  const webgl = env.webgl !== undefined ? env.webgl : probeWebGL();

  const reasons = [];
  if (saveData) reasons.push('economia de dados ativa');
  if (LOW_CONNECTIONS.has(effectiveType)) reasons.push('conexão ' + effectiveType);
  if (Number.isFinite(deviceMemory) && deviceMemory <= 2) reasons.push('memória limitada');
  if (Number.isFinite(hardwareConcurrency) && hardwareConcurrency <= 2) reasons.push('processador limitado');

  return {
    webgl: !!webgl,
    saveData,
    effectiveType,
    coarsePointer,
    finePointer,
    touchOnly,
    deviceMemory,
    hardwareConcurrency,
    lowEnd: reasons.length > 0,
    reasons
  };
}

/** Procura WebGL só quando há documento; em ambiente sem DOM não decide. */
function probeWebGL() {
  if (typeof document === 'undefined') return true;
  try {
    const canvas = document.createElement('canvas');
    return !!(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

/** Nível inicial do modo escolhido. */
export function initialLevel(mode, caps = {}) {
  const m = normalizeMode(mode);
  if (m === '2d') return '2d';
  if (m === 'light') return 'light';
  if (m === 'full') return 'full';
  if (caps.webgl === false) return '2d';
  // Sem sinal de restrição, mas só de toque: começa no Leve e sobe sozinho
  // se os quadros provarem que o aparelho aguenta (nada é perdido no Leve).
  if (caps.lowEnd || caps.touchOnly) return 'light';
  return 'full';
}

/** Origem do nível atual: capacidade medida, escolha automática ou manual. */
function sourceFor(mode, caps) {
  if (normalizeMode(mode) !== 'auto') return 'manual';
  return caps.lowEnd || caps.touchOnly || caps.webgl === false ? 'caps' : 'auto';
}

export const DEFAULT_THRESHOLDS = Object.freeze({
  warmupMs: 8000,          // nada é medido durante a abertura da sala
  windowMs: 2000,          // janela de amostragem de quadros
  downgradeFps: 24,        // abaixo disso: reduz o ajuste de baixo custo
  detailStep: 0.15,        // passo do ajuste fino (resolução interna)
  detailMin: 0.5,          // chão do ajuste fino
  detailCooldownMs: 6000,  // intervalo entre ajustes finos
  offerLightFps: 24,       // com detalhe no mínimo e ainda lento: oferece o Leve
  criticalFps: 14,         // no Leve: oferece o 2D
  criticalStreak: 2,
  offerCooldownMs: 15000,  // intervalo entre ofertas
  upgradeFps: 50,          // estável por 3 janelas: devolve o que foi cedido
  upgradeStreak: 3,
  upgradeCooldownMs: 45000
});

/**
 * Cria o gerenciador. `now` é injetado para permitir teste em Node.
 * `frame(t)` recebe o instante de cada quadro e devolve uma decisão ou null.
 *
 * Decisões possíveis:
 *   {type:'detail', detail}          ajuste fino silencioso (baixo custo)
 *   {type:'offer', level}            pede consentimento (Leve ou 2D)
 *   {type:'level', level, reason}    troca de nível automática (volta ao Completo)
 *   {type:'context-lost', level:'2d'} impossibilidade técnica, com motivo
 */
export function createQualityManager({mode = DEFAULT_MODE, caps = {}, now = defaultNow, thresholds = {}} = {}) {
  const th = {...DEFAULT_THRESHOLDS, ...thresholds};
  const startedAt = now();
  let currentMode = normalizeMode(mode);
  let level = initialLevel(currentMode, caps);
  let levelSource = sourceFor(currentMode, caps);
  let detail = 1;
  let samples = [];
  let windows = [];
  let lastChangeAt = startedAt;
  let lastDetailAt = startedAt;
  let contextLosses = 0;
  let decisions = 0;
  const offered = {light: false, '2d': false};

  function decide(fps, t) {
    if (currentMode !== 'auto' || level === '2d') return null;
    if (t - startedAt < th.warmupMs) return null;

    if (level === 'full') {
      if (fps < th.downgradeFps) {
        if (detail > th.detailMin) {
          if (t - lastDetailAt < th.detailCooldownMs) return null;
          lastDetailAt = t;
          detail = Math.max(th.detailMin, Math.round((detail - th.detailStep) * 100) / 100);
          decisions++;
          return {type: 'detail', detail, reason: 'fps-baixo', fps, offer: false};
        }
        if (t - lastChangeAt < th.offerCooldownMs) return null;
        lastChangeAt = t;
        if (!offered.light) {
          offered.light = true; decisions++;
          return {type: 'offer', level: 'light', reason: 'fps-baixo', fps, offer: true};
        }
        return null;
      }
      if (detail < 1 && fps >= th.upgradeFps && t - lastDetailAt >= th.detailCooldownMs) {
        lastDetailAt = t;
        detail = Math.min(1, Math.round((detail + th.detailStep) * 100) / 100);
        decisions++;
        return {type: 'detail', detail, reason: 'fps-estável', fps, offer: false};
      }
      return null;
    }

    // Nível Leve.
    const critical = windows.slice(-th.criticalStreak);
    if (critical.length === th.criticalStreak && critical.every(w => w < th.criticalFps)) {
      if (t - lastChangeAt < th.offerCooldownMs) return null;
      lastChangeAt = t;
      if (!offered['2d']) {
        offered['2d'] = true; decisions++;
        return {type: 'offer', level: '2d', reason: 'fps-crítico', fps, offer: true};
      }
      return null;
    }
    // Leve aceito pelo visitante ou imposto pela capacidade medida: com
    // quadros estáveis volta ao Completo (o modo continua Automático).
    if (levelSource !== 'manual') {
      const fast = windows.slice(-th.upgradeStreak);
      if (fast.length === th.upgradeStreak && fast.every(w => w >= th.upgradeFps) && t - lastChangeAt >= th.upgradeCooldownMs) {
        lastChangeAt = t; level = 'full'; detail = 1; levelSource = 'auto'; decisions++;
        return {type: 'level', level: 'full', reason: 'fps-estável', fps, offer: false};
      }
    }
    return null;
  }

  return {
    get mode() { return currentMode; },
    get level() { return level; },
    get detail() { return detail; },
    get levelSource() { return levelSource; },
    get contextLosses() { return contextLosses; },

    /** Troca o modo escolhido pelo visitante (manual nunca é rebaixado sozinho). */
    setMode(next) {
      currentMode = normalizeMode(next);
      level = initialLevel(currentMode, caps);
      levelSource = sourceFor(currentMode, caps);
      detail = 1; samples = []; windows = []; lastChangeAt = now(); lastDetailAt = lastChangeAt;
      return {mode: currentMode, level, detail};
    },

    /** Aplica uma decisão vinda de fora (oferta aceita/recusada, falha técnica). */
    accept(levelNext) {
      level = normalizeLevel(levelNext);
      levelSource = 'accepted';
      detail = 1;
      lastChangeAt = now();
      return {level, levelSource};
    },
    reject(levelNext) {
      // Recusa registrada: a mesma oferta não se repete nesta visita.
      if (levelNext === 'light' || levelNext === '2d') offered[levelNext] = true;
      lastChangeAt = now();
      return {level, levelSource};
    },

    /** Alvo forçado por impossibilidade técnica (contexto WebGL perdido). */
    forceLevel(next, reason = 'manual') {
      level = normalizeLevel(next);
      levelSource = 'manual';
      detail = 1;
      lastChangeAt = now();
      return {level, reason};
    },

    /** Recomeça o nível do modo atual (sai do 2D forçado; só há 3D se houver WebGL). */
    resume() {
      level = initialLevel(currentMode, caps);
      levelSource = sourceFor(currentMode, caps);
      detail = 1; samples = []; windows = []; lastChangeAt = now(); lastDetailAt = lastChangeAt;
      return {level, mode: currentMode};
    },

    /** Alimenta a medição; devolve a próxima decisão ou null. */
    frame(t) {
      if (!Number.isFinite(t)) return null;
      samples.push(t);
      const span = samples[samples.length - 1] - samples[0];
      if (span < th.windowMs) return null;
      const fps = Math.round(((samples.length - 1) * 1000 / span) * 10) / 10;
      samples = [];
      windows.push(fps);
      if (windows.length > 4) windows.shift();
      return decide(fps, t);
    },

    /** Perda de contexto WebGL: impossibilidade técnica, não é escolha de desempenho. */
    noteContextLost() {
      contextLosses++;
      decisions++;
      lastChangeAt = now();
      if (level === '2d') return {type: 'context-lost', level: '2d', reason: 'contexto-gráfico-perdido', offer: false, forced: true};
      level = '2d'; levelSource = 'manual';
      return {type: 'context-lost', level: '2d', reason: 'contexto-gráfico-perdido', offer: false, forced: true};
    },

    status() {
      const recent = windows.slice(-3);
      const fps = recent.length ? recent[recent.length - 1] : 0;
      return {
        mode: currentMode, level, detail, fps, windows: [...windows],
        contextLosses, decisions, levelSource, offered: {...offered}, startedAt
      };
    },

    thresholds: th
  };
}

function defaultNow() {
  return typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
}
