/** Janela "Objeto histórico" (conteúdo em objects.js).
 *
 * Abre pela vitrine na sala 3D ou pelo botão "Objetos desta sala", sem precisar
 * caminhar. Mostra identificação, data, contexto e explicação (com o tipo de
 * cada trecho), uma pergunta para pensar, as fontes e o aviso de recriação.
 */
import {OBJECTS, OBJECT_NOTICE, OBJECT_KINDS, objectById, objectsByRoom, objectSources, objectPanels} from './objects.js';
import {KIND_LABELS} from './guides.js';
import {CATALOG, ROOMS} from './catalog.js';

const $ = id => document.getElementById(id);
const el = (tag, text, cls) => { const n = document.createElement(tag); if (text !== undefined) n.textContent = text; if (cls) n.className = cls; return n; };
const pad2 = n => String(n).padStart(2, '0');

export function createObjectUI({openDialog, onExamine = () => {}, openPanel = () => {}} = {}) {
  const dialog = $('object-dialog');
  let current = null;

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
    onExamine(obj.id);
  }

  function show(id) {
    const obj = objectById(id); if (!obj) return false;
    render(obj);
    if (!dialog.open) openDialog(dialog);
    dialog.scrollTop = 0;
    $('object-title').focus({preventScroll: true});
    return true;
  }

  /** Abre o primeiro objeto de uma sala (botão "Objetos desta sala"). */
  function openRoom(room) { const first = objectsByRoom(room)[0] || OBJECTS[0]; return show(first.id); }

  return {show, openRoom, get current() { return current; }};
}
