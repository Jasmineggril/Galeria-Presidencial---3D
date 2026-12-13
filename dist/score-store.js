/** Onde fica a pontuação do Ranking dos Exploradores da História.
 *
 * Convidado (ou sem backend): neste navegador, dentro do progresso do visitante.
 * É apenas uma pontuação LOCAL DEMONSTRATIVA: não entra em nenhum ranking público
 * e pode ser apagada ao limpar os dados do site.
 *
 * Conta conectada com backend: o navegador envia somente AÇÕES (conhecer um
 * presidente, entrar numa sala, respostas de um quiz); o servidor confere e
 * calcula os pontos. A cópia local serve apenas para exibir sem esperar a rede.
 * Ações que falham por falta de rede ficam numa fila e são reenviadas depois.
 */
import {loadProgress, saveProgress, PROGRESS_STORAGE_KEY} from './progress.js';
import {backendConfig, loadSession, api} from './account.js';
import {normalizeScore, applyAction, summarize, pointsOf, awardLabel} from './ranking.js';

const QUEUE_KEY = 'gp.score.pending.v1';

function remote() {
  try { const cfg = backendConfig(), s = loadSession(); return cfg.configured && s?.accessToken ? s : null; } catch { return null; }
}
export function scoreMode() { return remote() ? 'conta' : 'convidado'; }

export function loadScore() { return normalizeScore(loadProgress().score); }
function storeLocal(score) { const p = loadProgress(); p.score = normalizeScore(score); saveProgress(p); return p.score; }

function queueKey() { const s = remote(); return QUEUE_KEY + ':' + String(s?.user?.id || 'x'); }
function readQueue() { try { return JSON.parse(localStorage.getItem(queueKey()) || '[]'); } catch { return []; } }
function writeQueue(list) { try { localStorage.setItem(queueKey(), JSON.stringify(list.slice(-50))); } catch {} }

/**
 * Registra uma ação educativa. Devolve {ok, gained:[{id, points, label}], summary, mode}.
 * Repetir a mesma ação não pontua de novo (nem localmente, nem no servidor).
 */
export async function recordAction(action) {
  if (!remote()) {
    const r = applyAction(loadScore(), action);
    if (r.ok) storeLocal(r.state);
    return {ok: r.ok, reason: r.reason, gained: r.gained.map(g => ({...g, label: awardLabel(g.id)})), summary: summarize(r.state), mode: 'convidado'};
  }
  const actions = [...readQueue(), action];
  const r = await api('POST', '/score/actions', {actions});
  if (!r.ok) {
    // Sem rede: guarda para reenviar. Sessão expirada: a ação é descartada (o login pede de novo).
    if (r.reason === 'network') writeQueue(actions);
    return {ok: false, reason: r.reason, message: r.message, gained: [], summary: summarize(loadScore()), mode: 'conta'};
  }
  writeQueue([]);
  if (r.score) storeLocal(r.score);
  const quizRejected = action.type === 'quiz' && (r.rejected || []).some(x => x.type === 'quiz');
  return {ok: !quizRejected, reason: quizRejected ? r.rejected.find(x => x.type === 'quiz').reason : null, gained: r.gained || [], summary: r.summary, mode: 'conta'};
}

/** Passaporte: resumo da pontuação, posições e participação no ranking. */
export async function loadPassport() {
  if (!remote()) {
    const score = loadScore();
    return {mode: 'convidado', summary: summarize(score), positions: null, participating: false};
  }
  const r = await api('GET', '/score/me');
  if (r.ok && r.score) storeLocal(r.score);
  return {mode: 'conta', summary: r.ok ? r.summary : summarize(loadScore()), positions: r.ok ? r.positions : null, participating: !!r.participating, offline: !r.ok, message: r.ok ? null : r.message};
}

/**
 * Classificação. Com conta: ranking real do servidor (só quem optou por participar).
 * Convidado: ranking LOCAL DEMONSTRATIVO com uma única entrada (este dispositivo) — nenhum
 * participante fictício é exibido.
 */
export async function loadRanking({period = 'all', room = null} = {}) {
  if (!remote()) {
    const {points} = pointsOf(loadScore(), {period, room});
    const entries = points > 0 ? [{position: 1, nickname: 'Você (convidado neste dispositivo)', points, level: summarize(loadScore()).level.name, me: true}] : [];
    return {ok: true, demo: true, entries, me: {participating: false, points, position: null}, participants: entries.length};
  }
  const q = new URLSearchParams({period});
  if (room) q.set('room', String(room));
  const r = await api('GET', '/ranking?' + q);
  return {ok: r.ok, demo: false, entries: r.entries || [], me: r.me || null, participants: r.participants || 0, message: r.ok ? null : r.message};
}

/** Progresso de convidado guardado neste navegador (antes do login), para migração. */
export function guestSnapshot() {
  try {
    const raw = JSON.parse(localStorage.getItem(PROGRESS_STORAGE_KEY) || 'null');
    if (!raw) return null;
    const score = normalizeScore(raw.score);
    const met = [...new Set([...Object.keys(score.met), ...(Array.isArray(raw.visited) ? raw.visited : [])])];
    const rooms = Object.keys(score.rooms).map(Number);
    if (!met.length && !rooms.length) return null;
    return {met, rooms, importedTo: raw.scoreImportedTo || null};
  } catch { return null; }
}

/** Traz o progresso de convidado para a conta (após confirmação de quem usa o site). */
export async function importGuestProgress() {
  const snap = guestSnapshot(), session = remote();
  if (!snap || !session) return {ok: false, message: 'Não há progresso de convidado para trazer.'};
  const r = await api('POST', '/score/import', {met: snap.met, rooms: snap.rooms});
  if (r.ok || r.status === 409) {
    try {
      const raw = JSON.parse(localStorage.getItem(PROGRESS_STORAGE_KEY) || '{}');
      raw.scoreImportedTo = session.user.id;
      localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(raw));
    } catch {}
    if (r.score) storeLocal(r.score);
  }
  return r;
}
