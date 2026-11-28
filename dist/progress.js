/** Progresso do visitante: favoritos, peças visitadas e resultados de quiz.
 *
 * Convidados mantêm progresso local neste dispositivo. Contas autenticadas
 * sincronizam com o backend configurado. Sem backend, apenas o modo convidado.
 */
import {backendConfig, loadSession} from './account.js';

export const PROGRESS_STORAGE_KEY = 'gp.visitor.progress.v1';
/** Aproveitamento que caracteriza domínio do conteúdo (diferente de só concluir). */
export const MASTERY_RATIO = 0.8;

/**
 * Chave de armazenamento: o convidado usa a chave base; cada conta conectada,
 * com backend configurado, usa a sua. Assim resultados de pessoas diferentes
 * no mesmo navegador não se misturam.
 */
export function progressKey(session = safeSession(), configured = safeConfigured()) {
  const id = configured && session?.user ? (session.user.id || session.user.email) : null;
  return id ? PROGRESS_STORAGE_KEY + ':' + String(id).toLowerCase() : PROGRESS_STORAGE_KEY;
}
function safeSession() { try { return loadSession(); } catch { return null; } }
function safeConfigured() { try { return backendConfig().configured; } catch { return false; } }

export function defaultProgress() {
  return { visited: [], favorites: [], quizResults: {}, updatedAt: null };
}

export function loadProgress() {
  try {
    const raw = localStorage.getItem(progressKey());
    if (!raw) return defaultProgress();
    const parsed = JSON.parse(raw);
    return { ...defaultProgress(), ...parsed };
  } catch (error) {
    return defaultProgress();
  }
}

export function saveProgress(progress) {
  const normalized = { ...defaultProgress(), ...(progress || {}) };
  normalized.updatedAt = new Date().toISOString();
  try {
    localStorage.setItem(progressKey(), JSON.stringify(normalized));
  } catch (error) {
    // Storage unavailable; keep in memory only.
  }
  syncProgressRemote(normalized);
  return normalized;
}

export function markVisited(id) {
  const p = loadProgress();
  if (!p.visited.includes(id)) p.visited.push(id);
  return saveProgress(p);
}

export function toggleFavorite(id) {
  const p = loadProgress();
  const idx = p.favorites.indexOf(id);
  if (idx >= 0) p.favorites.splice(idx, 1);
  else p.favorites.push(id);
  return saveProgress(p);
}

/** Registra uma tentativa concluída. Guarda a última, a melhor e o número de tentativas. */
export function saveQuizResult(scope, score, total) {
  if (!Number.isInteger(score) || !Number.isInteger(total) || total <= 0 || score < 0 || score > total) return loadProgress();
  const p = loadProgress();
  const prev = p.quizResults[scope] || {};
  const best = Math.max(score / total, Number.isFinite(prev.best) ? prev.best : 0);
  p.quizResults[scope] = { score, total, at: new Date().toISOString(), best, attempts: (prev.attempts || 0) + 1 };
  return saveProgress(p);
}

/** Selo de uma sala: concluído (fez o quiz) e domínio (aproveitamento ≥ 80% em alguma tentativa). */
export function quizBadge(result) {
  if (!result || !result.total) return { completed: false, mastered: false };
  const best = Number.isFinite(result.best) ? result.best : result.score / result.total;
  return { completed: true, mastered: best >= MASTERY_RATIO };
}

export function clearProgress() {
  try { localStorage.removeItem(progressKey()); } catch (error) {}
  return defaultProgress();
}

export async function syncProgressRemote(progress) {
  const cfg = backendConfig();
  const session = loadSession();
  if (!cfg.configured || !session?.accessToken) return {ok:false, reason:'guest'};
  try {
    await fetch(cfg.url + '/progress', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + session.accessToken },
      body: JSON.stringify({ progress })
    });
    return {ok:true};
  } catch (error) {
    return {ok:false, reason:'network'};
  }
}

export async function loadRemoteProgress() {
  const cfg = backendConfig();
  const session = loadSession();
  if (!cfg.configured || !session?.accessToken) return null;
  try {
    const res = await fetch(cfg.url + '/progress', {
      headers: { 'Authorization': 'Bearer ' + session.accessToken }
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (data?.progress) {
      saveProgress(data.progress);
      return data.progress;
    }
    return null;
  } catch (error) {
    return null;
  }
}
