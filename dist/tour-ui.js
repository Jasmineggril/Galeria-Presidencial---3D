/** Painel "Visita guiada" (roteiros em tours.js).
 *
 * Painel não modal: o visitante continua vendo a sala. Iniciar, pausar, pular,
 * voltar, retomar e encerrar. O progresso fica salvo neste navegador e pode ser
 * retomado depois. Abrir uma janela (ficha, objeto, guia, quiz) pausa a visita.
 * Sem a sala 3D, a visita funciona como roteiro de leitura com atalhos.
 */
import {TOURS, tourById, tourSeconds, normalizeTourState, tickTour, stepTour} from './tours.js';

const $ = id => document.getElementById(id);
const el = (tag, text, cls) => { const n = document.createElement(tag); if (text !== undefined) n.textContent = text; if (cls) n.className = cls; return n; };
export const TOUR_KEY = 'gp.tour.v1';

export function createTourUI({ui, store, goToStop = () => {}, openStop = () => {}, isBlocked = () => false, announce = () => {}} = {}) {
  const panel = $('tour-panel');
  let state = null, timer = 0, last = 0;

  const save = () => { try { store.set(TOUR_KEY, state ? JSON.stringify(state) : ''); } catch {} };
  const saved = () => { try { return normalizeTourState(JSON.parse(store.get(TOUR_KEY) || 'null')); } catch { return null; } };
  const OPEN_LABEL = {station: 'Abrir a ficha', object: 'Examinar o objeto', guide: 'Conversar com o guia', quiz: 'Fazer o quiz', room: ''};

  function setOpen(open) {
    if (open) ui.open('tour-panel', {kind: 'panel', area: 'tour', close: () => close(false)});
    else ui.closed('tour-panel');
    panel.hidden = !open;
    $('hud-tours')?.setAttribute('aria-expanded', String(open));
  }

  function renderChoose() {
    $('tour-title').textContent = 'Visitas guiadas';
    $('tour-run').hidden = true;
    const box = $('tour-choose'); box.hidden = false; box.replaceChildren();
    const prev = saved();
    if (prev) {
      const t = tourById(prev.id);
      const r = el('div', undefined, 'tour-resume');
      r.append(el('p', 'Você parou na parada ' + (prev.index + 1) + ' de ' + t.stops.length + ' da ' + t.title.toLowerCase() + '.'));
      const b = el('button', 'Retomar visita', 'primary'); b.type = 'button'; b.onclick = () => start(prev.id, prev);
      r.append(b); box.append(r);
    }
    for (const t of TOURS) {
      const b = el('button', undefined, 'tour-option'); b.type = 'button';
      b.append(el('strong', t.title + ' · cerca de ' + t.minutes + ' min'), el('small', t.summary + ' ' + t.stops.length + ' paradas, estimativa de ' + Math.round(tourSeconds(t) / 60) + ' min.'));
      b.onclick = () => start(t.id);
      box.append(b);
    }
    box.append(el('p', 'Durações aproximadas, estimadas pelo tempo de leitura de cada parada. Você pode pausar, pular ou encerrar quando quiser.', 'form-hint'));
  }

  function renderStop(focus = false) {
    const tour = tourById(state.id), stop = tour.stops[state.index];
    $('tour-title').textContent = tour.title;
    $('tour-choose').hidden = true; $('tour-run').hidden = false;
    $('tour-step').textContent = 'Parada ' + (state.index + 1) + ' de ' + tour.stops.length;
    $('tour-stop-title').textContent = stop.title;
    $('tour-stop-text').textContent = stop.text;
    $('tour-toggle').textContent = state.paused ? 'Retomar' : 'Pausar';
    $('tour-toggle').setAttribute('aria-pressed', String(!state.paused));
    $('tour-prev').disabled = state.index === 0;
    $('tour-skip').textContent = state.index === tour.stops.length - 1 ? 'Concluir ▶' : 'Pular ▶';
    const open = $('tour-open'); open.textContent = OPEN_LABEL[stop.type]; open.hidden = !OPEN_LABEL[stop.type];
    renderBar();
    if (focus) $('tour-stop-title').focus({preventScroll: true});
  }
  function renderBar() {
    const stop = tourById(state.id).stops[state.index], pct = Math.round(Math.min(1, state.elapsed / stop.seconds) * 100);
    const bar = $('tour-bar'); bar.setAttribute('aria-valuenow', String(pct)); bar.firstElementChild.style.width = pct + '%';
  }

  function arrive() { const stop = tourById(state.id).stops[state.index]; goToStop(stop); announce('Visita guiada: ' + stop.title); }

  function start(id, resume = null) {
    state = resume ? {...resume, paused: false} : {id, index: 0, elapsed: 0, paused: false};
    setOpen(true); save(); renderStop(true); arrive(); run();
  }
  function run() {
    cancelAnimationFrame(timer); last = performance.now();
    const loop = now => {
      if (!state) return;
      const dt = Math.min(1, (now - last) / 1000); last = now;
      // Uma janela aberta, o painel recolhido ou a aba escondida pausam o relógio.
      if (!state.paused && !document.hidden && !isBlocked()) {
        const r = tickTour(state, dt); state = r.state;
        if (r.advanced) { save(); renderStop(); arrive(); }
        else if (r.finished) { save(); finish(); return; }
        else renderBar();
      }
      timer = requestAnimationFrame(loop);
    };
    timer = requestAnimationFrame(loop);
  }
  function pause(on = true) { if (!state) return; state = {...state, paused: on}; save(); renderStop(); }
  function step(delta) {
    if (!state) return;
    const tour = tourById(state.id);
    if (delta > 0 && state.index === tour.stops.length - 1) { finish(); return; }
    state = stepTour(state, delta); save(); renderStop(true); arrive();
  }
  function finish() {
    cancelAnimationFrame(timer);
    const tour = tourById(state.id);
    state = null; save();
    renderChoose();
    $('tour-choose').prepend(el('p', 'Você concluiu a ' + tour.title.toLowerCase() + '. Veja no passaporte e no diário o que descobriu.', 'notice'));
    announce('Visita guiada concluída.');
  }
  function close(stopTour = false) {
    cancelAnimationFrame(timer);
    if (state) { state = {...state, paused: true}; save(); }
    if (stopTour) { state = null; save(); }
    setOpen(false);
  }
  function open() {
    const prev = saved();
    setOpen(true);
    if (state) { renderStop(true); run(); } else { renderChoose(); panel.focus({preventScroll: true}); }
    return prev;
  }

  $('tour-toggle').onclick = () => pause(!state?.paused);
  $('tour-skip').onclick = () => step(1);
  $('tour-prev').onclick = () => step(-1);
  $('tour-end').onclick = () => { close(true); announce('Visita guiada encerrada.'); };
  $('tour-close').onclick = () => close(false);
  $('tour-open').onclick = () => { if (!state) return; openStop(tourById(state.id).stops[state.index]); };

  return {open, close, pause, get state() { return state; }, get isOpen() { return !panel.hidden; }};
}
