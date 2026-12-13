/** Medidor de quadros por segundo, para o painel de configurações.
 *
 * Mede apenas: recebe os instantes dos quadros (ms) e devolve a média e o pior
 * intervalo da janela. Não altera a renderização.
 */
export function createFpsMeter({windowMs = 2000} = {}) {
  let times = [];
  return {
    frame(t) { times.push(t); const cut = t - windowMs; while (times.length > 2 && times[0] < cut) times.shift(); },
    reset() { times = []; },
    stats() {
      if (times.length < 2) return {fps: 0, worstMs: 0, frames: times.length};
      const span = times.at(-1) - times[0];
      let worst = 0; for (let i = 1; i < times.length; i++) worst = Math.max(worst, times[i] - times[i - 1]);
      return {fps: span > 0 ? Math.round(((times.length - 1) * 1000 / span) * 10) / 10 : 0, worstMs: Math.round(worst * 10) / 10, frames: times.length};
    }
  };
}
