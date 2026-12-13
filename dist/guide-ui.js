/** Painel de conversa com o guia histórico da sala (conteúdo em guides.js).
 *
 * Abre numa janela acessível sobre a cena ou a partir do acervo em texto. Cada
 * resposta mostra o tipo de cada trecho (fato, simplificação, dramatização,
 * ambientação) e as fontes. A narração usa a síntese de voz do navegador, com
 * legenda da frase em andamento; sem síntese disponível, o texto continua completo.
 */
import {GUIDES, GUIDE_NOTICE, TOPICS, KIND_LABELS, guideByRoom, guideAnswer, sourcesFor, plainText, missionFor} from './guides.js';
import {investigationByRoom} from './missions.js';
import {ROOMS} from './catalog.js';
import {Narrator} from './narrator.js';

const $ = id => document.getElementById(id);
const el = (tag, text, cls) => { const n = document.createElement(tag); if (text !== undefined) n.textContent = text; if (cls) n.className = cls; return n; };
const pad2 = n => String(n).padStart(2, '0');

export function createGuideUI({openDialog, onSpeak = () => {}, openPanel = () => {}, startQuiz = () => {}, openPassport = () => {}, stopOtherAudio = () => {}, onMeet = () => {}, openObjects = () => {}} = {}) {
  const dialog = $('guide-dialog');
  let guide = null, topic = null, segments = [];
  const narrator = new Narrator({onChange: renderVoice});

  function renderVoice(snap) {
    const listen = $('guide-listen'), stop = $('guide-stop'), caption = $('guide-caption');
    if (!listen) return;
    const playing = snap.state === 'playing';
    listen.disabled = !snap.available;
    listen.textContent = !snap.available ? 'Narração indisponível neste navegador' : playing ? 'Pausar narração' : snap.state === 'paused' ? 'Continuar narração' : 'Ouvir resposta';
    listen.setAttribute('aria-pressed', String(playing));
    stop.hidden = !(playing || snap.state === 'paused');
    caption.textContent = playing || snap.state === 'paused' ? snap.caption : '';
    caption.hidden = !$('guide-captions').checked || !caption.textContent;
  }

  function renderHeader() {
    const room = ROOMS.find(r => r.id === guide.room);
    $('guide-room').textContent = 'SALA ' + pad2(guide.room) + ' · ' + room.title.toUpperCase() + ' · ' + room.years;
    $('guide-title').textContent = guide.short;
    $('guide-role').textContent = guide.role + '. ' + guide.profile;
    $('guide-portrait').textContent = pad2(guide.room);
    $('guide-portrait').dataset.room = String(guide.room);
    $('guide-notice').textContent = GUIDE_NOTICE;
    const about = $('guide-about'); about.replaceChildren();
    about.append(el('p', 'Aparência: ' + guide.look.description), el('p', 'A figura é translúcida para indicar que é uma reconstrução educativa, como uma memória do período, e não um retrato.'), el('p', 'Os trechos marcados como “Dramatização educativa” foram criados para a visita. Os “Fatos documentados” indicam a ficha do acervo ou o documento oficial em que se apoiam. As “Simplificações pedagógicas” resumem fatos documentados em linguagem acessível.'));
    const reflect = $('guide-reflect'); reflect.replaceChildren(...guide.reflect.map(q => el('li', q)));
    const inv = investigationByRoom(guide.room), mastery = missionFor(guide.room), box = $('guide-mission'); box.replaceChildren();
    if (inv) {
      box.append(el('p', inv.title, 'guide-mission-title'), el('p', inv.goal));
      const ol = el('ol', undefined, 'guide-mission-steps'); for (const st of inv.steps) ol.append(el('li', st.label)); box.append(ol);
      box.append(el('p', guide.route));
      if (mastery) box.append(el('p', 'Desafio de domínio: ' + mastery.description, 'quiz-save-note'));
      box.append(el('p', 'Missões são opcionais. O progresso de cada etapa aparece no passaporte e no diário.', 'quiz-save-note'));
      const row = el('div', undefined, 'guide-mission-actions');
      const o = el('button', 'Objetos desta sala', 'text-button'); o.type = 'button'; o.onclick = () => { dialog.close(); openObjects(guide.room); };
      const q = el('button', 'Fazer o quiz desta sala', 'text-button'); q.type = 'button'; q.onclick = () => { dialog.close(); startQuiz(); };
      const p = el('button', 'Ver meu passaporte', 'text-button'); p.type = 'button'; p.onclick = () => { dialog.close(); openPassport(); };
      row.append(o, q, p); box.append(row);
    }
  }

  function renderTopics() {
    const nav = $('guide-topics'); nav.replaceChildren();
    for (const t of TOPICS) {
      const b = el('button', t.label, 'guide-topic'); b.type = 'button'; b.dataset.topic = t.id;
      b.setAttribute('aria-pressed', String(topic === t.id));
      b.onclick = () => ask(t.id);
      nav.append(b);
    }
  }

  function renderSegments(list, heading) {
    const talk = $('guide-talk'); talk.replaceChildren();
    if (heading) talk.append(el('h3', heading, 'guide-question'));
    for (const s of list) {
      const p = el('p', undefined, 'guide-seg guide-' + s.kind);
      p.append(el('span', KIND_LABELS[s.kind] || s.kind, 'guide-kind'), document.createTextNode(' ' + s.text));
      talk.append(p);
    }
    const sources = sourcesFor(list);
    if (sources.length) {
      const d = el('details', undefined, 'guide-sources'); d.append(el('summary', 'Fontes desta resposta (' + sources.length + ')'));
      const ul = el('ul');
      for (const src of sources) {
        const li = el('li');
        if (src.url) { const a = el('a', src.label); a.href = src.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; li.append(a); } else li.append(document.createTextNode(src.label));
        if (src.panel) { const b = el('button', 'Abrir ficha', 'text-button guide-open-panel'); b.type = 'button'; b.onclick = () => { dialog.close(); openPanel(src.panel); }; li.append(' ', b); }
        ul.append(li);
      }
      d.append(ul); talk.append(d);
    }
    segments = list;
    narrator.load(plainText(list));
  }

  function ask(id) {
    topic = id;
    const t = TOPICS.find(x => x.id === id);
    renderSegments(guideAnswer(guide.room, id), t ? t.label : '');
    for (const b of $('guide-topics').children) b.setAttribute('aria-pressed', String(b.dataset.topic === id));
    onSpeak(guide);
    if ($('guide-autoplay').checked) play();
  }

  function play() {
    const snap = narrator.snapshot();
    if (snap.state === 'playing') { narrator.pause(); return; }
    stopOtherAudio();
    narrator.play();
  }

  function open(room) {
    guide = guideByRoom(room) || GUIDES[0];
    topic = null;
    renderHeader(); renderTopics();
    renderSegments(guide.greeting, '');
    openDialog(dialog);
    onSpeak(guide);
    onMeet(guide.room);
    $('guide-title').focus();
  }

  $('guide-listen').onclick = play;
  $('guide-stop').onclick = () => narrator.stop();
  $('guide-captions').onchange = () => renderVoice(narrator.snapshot());
  dialog.addEventListener('close', () => narrator.stop());
  renderVoice(narrator.snapshot());

  return {open, stop: () => narrator.stop(), setVolume: v => narrator.setVolume(v), get current() { return guide; }, get segments() { return segments; }};
}
