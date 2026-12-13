/** Gerenciador central das interfaces que ficam sobre a cena 3D.
 *
 * Módulo puro (sem DOM), testado em Node. O museu registra aqui cada superfície
 * (janela modal, menu, painel) e este módulo decide:
 * - quem fica aberto: um único modal por vez, um menu por vez e um painel por
 *   área da tela (ajuda e conversa com personagem dividem a mesma área);
 * - quem recebe o Esc: sempre a superfície do topo (modal > menu > painel);
 * - quando a cena 3D pode receber movimento e teclas de interação;
 * - em que ordem as camadas ficam (os valores de z-index espelham o CSS).
 *
 * Janelas <dialog> e o aviso (toast) ficam na camada superior do navegador
 * (top layer), acima de qualquer z-index; os números abaixo valem para o que
 * fica dentro da galeria.
 */

/** Camadas da galeria. Mesmos valores das variáveis --z-* de museum.css. */
export const LAYERS = Object.freeze({ scene: 0, caption: 7, label: 8, hud: 9, tools: 10, panel: 11, menu: 12, veil: 20, dock: 30 });

const RANK = { panel: 1, menu: 2, modal: 3 };

/**
 * Cria o gerenciador. Cada superfície aberta é {id, kind, area, close, blocksScene, closeOnModal}.
 * `closeOnModal`: painel que fecha quando um modal abre (ex.: conversa com narração).
 * `close(reason)` é chamado pelo gerenciador quando outra superfície precisa do lugar
 * ou quando o Esc a fecha; a superfície deve então chamar `closed(id)` (ou deixar
 * que o próprio gerenciador a remova, o que acontece logo após chamar `close`).
 */
export function createSurfaceManager({ onChange = () => {} } = {}) {
  const open = [];
  let seq = 0;
  const find = id => open.find(s => s.id === id);
  const remove = id => { const i = open.findIndex(s => s.id === id); if (i >= 0) open.splice(i, 1); };
  function closeSurface(s, reason) {
    remove(s.id);
    try { s.close?.(reason); } catch { /* a superfície já estava fechada */ }
  }
  function notify() { onChange(snapshot()); }
  function snapshot() { return open.map(({ id, kind, area, blocksScene }) => ({ id, kind, area, blocksScene })); }

  return {
    /** Registra uma superfície aberta e fecha as que não podem conviver com ela. */
    open(id, { kind = 'panel', area = null, close = null, blocksScene = kind === 'modal', closeOnModal = false } = {}) {
      if (!RANK[kind]) throw new Error('Tipo de superfície desconhecido: ' + kind);
      const closed = [];
      for (const s of [...open]) {
        if (s.id === id) continue;
        const clash = (kind === 'modal' && (s.kind === 'modal' || s.kind === 'menu' || s.closeOnModal)) ||
          (kind === 'menu' && s.kind === 'menu') ||
          (kind === 'panel' && (s.kind === 'menu' || (area && s.kind === 'panel' && s.area === area)));
        // O motivo diz quem tomou o lugar: 'replaced:modal:quiz-dialog', 'replaced:panel:onboarding'...
        if (clash) { closeSurface(s, 'replaced:' + kind + ':' + id); closed.push(s.id); }
      }
      const existing = find(id);
      if (existing) Object.assign(existing, { kind, area, close: close || existing.close, blocksScene, closeOnModal, order: ++seq });
      else open.push({ id, kind, area, close, blocksScene, closeOnModal, order: ++seq });
      notify();
      return closed;
    },
    /** Informa que a superfície fechou (pelo ×, Esc nativo, código). Não chama `close`. */
    closed(id) { if (find(id)) { remove(id); notify(); } },
    /** Fecha uma superfície pelo gerenciador (chama o `close` dela). */
    close(id, reason = 'code') { const s = find(id); if (!s) return false; closeSurface(s, reason); notify(); return true; },
    /** Superfície que recebe o Esc e o foco: maior prioridade e, no empate, a mais recente. */
    top() {
      let best = null;
      for (const s of open) if (!best || RANK[s.kind] > RANK[best.kind] || (RANK[s.kind] === RANK[best.kind] && s.order > best.order)) best = s;
      return best ? { id: best.id, kind: best.kind, area: best.area } : null;
    },
    /** Esc: fecha só a superfície do topo e devolve o id dela (ou null). */
    escape() { const t = this.top(); if (!t) return null; this.close(t.id, 'escape'); return t.id; },
    isOpen(id) { return !!find(id); },
    count(kind) { return kind ? open.filter(s => s.kind === kind).length : open.length; },
    /** A cena só recebe movimento e teclas de interação quando nada aberto a bloqueia. */
    blocksScene() { return open.some(s => s.blocksScene); },
    list: snapshot
  };
}

/**
 * Avisos numa única área: o mais novo substitui o anterior na hora (um aviso
 * antigo nunca aparece depois de um mais novo) e a mesma frase não se repete
 * em sequência, como "Aproxime-se..." a cada clique.
 */
export function createNoticeQueue({ show, repeatMs = 4000, now = () => Date.now() } = {}) {
  let lastText = '', lastAt = -Infinity;
  return {
    /** Devolve 'shown' ou 'skipped'. */
    push(text) {
      text = String(text || '').trim();
      if (!text) return 'skipped';
      const t = now();
      if (text === lastText && t - lastAt < repeatMs) return 'skipped';
      lastText = text; lastAt = t; show(text);
      return 'shown';
    },
    /** Esquece o último aviso (ex.: ao trocar de sala), para ele poder aparecer de novo. */
    reset() { lastText = ''; lastAt = -Infinity; }
  };
}
