/** Janela "Objeto histórico" (conteúdo em objects.js).
 *
 * Abre pela vitrine na sala 3D ou pelo botão "Objetos desta sala", sem precisar
 * caminhar. Mostra identificação, data, contexto e explicação (com o tipo de
 * cada trecho), "por que importa" (leitura do museu), uma pergunta para pensar,
 * as fontes e o aviso de recriação. Também traz a peça em 3D para girar (fora
 * do modo 2D), a narração pela voz do navegador e o registro no diário e no
 * inventário (a reprodução digital), que acontece ao abrir a ficha.
 */
import {OBJECTS, OBJECT_NOTICE, OBJECT_KINDS, OBJECT_IMPORTANCE, objectById, objectsByRoom, objectSources, objectPanels} from './objects.js';
import {Narrator} from './narrator.js';
import {buildObjectModel} from './object-model.js';
import {mountPreview} from './model-preview.js';
import {collectibleById} from './collectibles.js';
import {KIND_LABELS} from './guides.js';
import {CATALOG, ROOMS} from './catalog.js';

const $ = id => document.getElementById(id);
const el = (tag, text, cls) => { const n = document.createElement(tag); if (text !== undefined) n.textContent = text; if (cls) n.className = cls; return n; };
const pad2 = n => String(n).padStart(2, '0');

export function createObjectUI({openDialog, onExamine = () => {}, openPanel = () => {}, openDiary = null, openInventory = null,
  level = () => 'full', reducedMotion = () => false, stopOtherAudio = () => {}, volume = () => 1} = {}) {
  const dialog = $('object-dialog');
  let current = null, preview = null;
  const narrator = new Narrator({onChange: renderVoice, volume: volume()});

  function renderVoice(snap) {
    const listen = $('object-listen'), stop = $('object-stop'), restart = $('object-restart'), caption = $('object-caption');
    if (!listen) return;
    const playing = snap.state === 'playing', paused = snap.state === 'paused';
    listen.disabled = !snap.available;
    listen.textContent = !snap.available ? 'Narração indisponível neste navegador' : playing ? 'Pausar' : paused ? 'Continuar' : 'Ouvir ficha';
    listen.setAttribute('aria-pressed', String(playing));
    stop.hidden = restart.hidden = !(playing || paused);
    caption.textContent = playing || paused ? snap.caption : '';
    caption.hidden = !caption.textContent;
    $('object-voice-note').textContent = snap.available
      ? 'Narração pela síntese de voz do navegador: é uma voz sintética, não uma gravação histórica. O texto completo está na ficha.'
      : 'Este navegador não oferece síntese de voz. Todo o conteúdo da ficha está em texto.';
  }
  function narrationText(obj) {
    return [obj.title + '. ' + obj.date + '.', ...obj.text.map(t => t.text), 'Por que importa. ' + (OBJECT_IMPORTANCE[obj.id] || ''), 'Para pensar. ' + obj.question].join(' ');
  }

  function stopPreview() { preview?.dispose(); preview = null; }
  function renderStage(obj) {
    const stage = $('object-stage'); stopPreview(); stage.replaceChildren(); stage.className = 'object-stage inventory-stage';
    stage.setAttribute('role', 'group'); stage.setAttribute('aria-label', 'Recriação ilustrativa em 3D: ' + obj.title + '. Arraste ou use os botões para girar.');
    const T = window.AFRAME?.THREE;
    if (level() !== '2d' && T) {
      const model = buildObjectModel(T, obj);
      const piece = model.piece; piece.parent?.remove(piece);
      preview = mountPreview(stage, {THREE: T, object: piece, dispose: () => model.dispose(), reducedMotion: reducedMotion(), tilt: 0.15});
      if (preview) return;
      model.dispose();
    }
    stage.hidden = true;
  }

  function renderRecord(obj) {
    const box = $('object-record'); box.replaceChildren();
    const line = el('p', '✓ Registrado no seu diário de descobertas', 'object-record-line');
    if (openDiary) { const b = el('button', 'Abrir diário', 'text-button'); b.type = 'button'; b.onclick = () => { dialog.close(); openDiary(); }; line.append(' ', b); }
    box.append(line);
    const repro = collectibleById('repro:' + obj.id);
    if (repro) {
      const r = el('p', '✓ Adicionada ao seu inventário: ' + repro.name + '. O original continua na vitrine.', 'object-record-line');
      if (openInventory) { const b = el('button', 'Ver no inventário', 'text-button'); b.type = 'button'; b.onclick = () => { dialog.close(); openInventory(repro.id); }; r.append(' ', b); }
      box.append(r);
    }
  }

  function render(obj) {
    current = obj;
    const room = ROOMS.find(r => r.id === obj.room);
    $('object-room').textContent = 'SALA ' + pad2(obj.room) + ' · ' + room.title.toUpperCase();
    $('object-title').textContent = obj.title;
    $('object-meta').textContent = (OBJECT_KINDS[obj.kind]?.label || 'Objeto') + ' · ' + obj.date;
    $('object-notice').textContent = OBJECT_NOTICE + ' ' + obj.look;
    const body = $('object-body'); body.replaceChildren();
    for (const s of obj.text) {
      const p = el('p', undefined, 'guide-seg guide-' + s.kind);
      p.append(el('span', KIND_LABELS[s.kind] || s.kind, 'guide-kind'), document.createTextNode(' ' + s.text));
      body.append(p);
    }
    $('object-importance').textContent = OBJECT_IMPORTANCE[obj.id] || '';
    $('object-question').textContent = obj.question;
    const list = $('object-sources'); list.replaceChildren();
    for (const src of objectSources(obj)) { const li = el('li'); const a = el('a', src.name + ' ↗'); a.href = src.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; li.append(a); list.append(li); }
    for (const id of objectPanels(obj)) {
      const p = CATALOG.find(x => x.id === id); if (!p) continue;
      const li = el('li'); li.append(document.createTextNode('Ficha do acervo: ' + p.name + ' '));
      const b = el('button', 'Abrir ficha', 'text-button'); b.type = 'button'; b.onclick = () => { dialog.close(); openPanel(p.id); };
      li.append(b); list.append(li);
    }
    // Outros objetos da mesma sala.
    const nav = $('object-nav'); nav.replaceChildren();
    for (const o of objectsByRoom(obj.room)) {
      const b = el('button', o.title, 'guide-topic'); b.type = 'button'; b.setAttribute('aria-pressed', String(o.id === obj.id));
      b.onclick = () => { if (o.id !== current.id) show(o.id); };
      nav.append(b);
    }
    $('object-stage').hidden = false;
    narrator.load(narrationText(obj));
    onExamine(obj.id);
    renderRecord(obj);
  }

  function show(id) {
    const obj = objectById(id); if (!obj) return false;
    render(obj);
    if (!dialog.open) openDialog(dialog);
    renderStage(obj);
    dialog.scrollTop = 0;
    $('object-title').focus({preventScroll: true});
    return true;
  }

  /** Abre o primeiro objeto de uma sala (botão "Objetos desta sala"). */
  function openRoom(room) { const first = objectsByRoom(room)[0] || OBJECTS[0]; return show(first.id); }

  $('object-listen').onclick = () => {
    const snap = narrator.snapshot();
    if (snap.state === 'playing') { narrator.pause(); return; }
    stopOtherAudio(); narrator.setVolume(volume()); narrator.play();
  };
  $('object-stop').onclick = () => narrator.stop();
  $('object-restart').onclick = () => { narrator.stop(); stopOtherAudio(); narrator.play(); };
  dialog.addEventListener('close', () => { narrator.stop(); stopPreview(); });
  renderVoice(narrator.snapshot());

  return {show, openRoom, stop: () => narrator.stop(), setVolume: v => narrator.setVolume(v), get current() { return current; }, get narrating() { return narrator.snapshot().state; }};
}
