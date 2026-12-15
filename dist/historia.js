/** Página "História da Presidência do Brasil" (conteúdo em presidency-history.js).
 *
 * Página comum, sem A-Frame nem WebGL: funciona em qualquer navegador e com
 * leitores de tela. Linha do tempo, busca por presidente, filtro por período,
 * links para as salas e fichas do museu e narração pela voz do navegador.
 */
import {buildHistory, filterHistory, periodNarration, METHOD_NOTICE, HISTORICAL_CUTOFF, COUNTING_NOTICE} from './presidency-history.js';
import {Narrator} from './narrator.js';

const $ = id => document.getElementById(id);
const el = (tag, text, cls) => { const n = document.createElement(tag); if (text !== undefined && text !== null) n.textContent = text; if (cls) n.className = cls; return n; };
const pad2 = n => String(n).padStart(2, '0');
const ext = (text, url) => { const a = el('a', text + ' ↗'); a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; };
const fmtDate = iso => { const [y, m, d] = String(iso).split('-'); return d && m && y ? `${d}/${m}/${y}` : iso; };

const model = buildHistory();
let speaking = null;
const narrator = new Narrator({onChange: renderVoice});

$('hp-method').textContent = METHOD_NOTICE;
$('hp-cutoff').textContent = 'Recorte histórico do acervo: até ' + fmtDate(HISTORICAL_CUTOFF) + '.';
$('hp-counting').textContent = COUNTING_NOTICE;

/* ---------------- linha do tempo e filtro */
for (const p of model.periods) {
  const li = el('li'); const a = el('a'); a.href = '#periodo-' + p.id;
  a.append(el('b', p.years), el('span', p.title)); li.append(a); $('hp-timeline').append(li);
  const o = el('option', pad2(p.id) + ' · ' + p.title + ' (' + p.years + ')'); o.value = String(p.id); $('hp-period').append(o);
}

/* ---------------- períodos */
function segmentList(segments) {
  const ul = el('ul', undefined, 'hp-segments');
  for (const seg of segments) {
    const li = el('li', undefined, 'hp-seg hp-' + seg.kind);
    li.append(el('span', seg.label, 'hp-kind'), document.createTextNode(' ' + seg.text));
    if (seg.sources.length) {
      const src = el('span', undefined, 'hp-seg-sources'); src.append(document.createTextNode(' Base: '));
      seg.sources.forEach((s, i) => {
        if (i) src.append(document.createTextNode(' · '));
        if (s.type === 'ficha' && s.panel) { const a = el('a', s.label.replace('Ficha do acervo: ', 'ficha de ')); a.href = 'index.html?ficha=' + encodeURIComponent(s.panel); src.append(a); }
        else if (s.url) src.append(ext(s.label, s.url));
        else src.append(document.createTextNode(s.label));
      });
      li.append(src);
    }
    ul.append(li);
  }
  return ul;
}

function presidentCard(pr, periodId) {
  const card = el('article', undefined, 'hp-card'); card.dataset.president = pr.id; card.id = 'presidente-' + pr.id + '-' + periodId;
  const fig = el('figure');
  const img = el('img'); img.src = pr.image; img.alt = 'Retrato oficial de ' + pr.name; img.loading = 'lazy'; img.width = 240; img.height = 300; fig.append(img);
  if (pr.credit) { const cap = el('figcaption'); cap.append(document.createTextNode((pr.credit.artist || 'Autor não identificado') + (pr.credit.date ? ', ' + pr.credit.date : '') + ' · ' + pr.credit.license + ' · ')); cap.append(ext('Wikimedia Commons', pr.credit.page)); fig.append(cap); }
  card.append(fig, el('h4', pr.name), el('p', pr.years, 'hp-years'));
  const dl = el('dl');
  const row = (k, v) => { if (v) dl.append(el('dt', k), el('dd', v)); };
  row('Acesso ao cargo', pr.accession); row('Origem', pr.military);
  if (pr.alsoIn.length) row('Também em', pr.alsoIn.map(r => 'Período ' + pad2(r)).join(', '));
  card.append(dl);
  const links = el('p', undefined, 'hp-card-links');
  const a = el('a', 'Ficha no museu'); a.href = 'index.html?ficha=' + encodeURIComponent(pr.id);
  links.append(a, document.createTextNode(' · '), ext('Biografia · ' + pr.sourceName, pr.source));
  card.append(links);
  return card;
}

function renderPeriods() {
  const root = $('hp-periods');
  for (const p of model.periods) {
    const sec = el('section', undefined, 'hp-period'); sec.id = 'periodo-' + p.id; sec.dataset.period = String(p.id);
    sec.setAttribute('aria-labelledby', 'periodo-' + p.id + '-title');
    const head = el('header', undefined, 'hp-period-head');
    head.append(el('span', 'PERÍODO ' + pad2(p.id) + ' · ' + p.years, 'hp-eyebrow'));
    const h2 = el('h2', p.title); h2.id = 'periodo-' + p.id + '-title'; head.append(h2);
    const lead = el('p', undefined, 'hp-lead'); lead.append(el('span', 'Resumo do museu', 'hp-kind hp-kind-plain'), document.createTextNode(' ' + p.description)); head.append(lead);
    const actions = el('div', undefined, 'hp-actions');
    const room = el('a', 'Visitar a Sala ' + pad2(p.id) + ' no museu', 'hp-button'); room.href = 'index.html?sala=' + p.id;
    const listen = el('button', 'Ouvir resumo do período', 'hp-button hp-listen'); listen.type = 'button'; listen.dataset.period = String(p.id); listen.setAttribute('aria-pressed', 'false');
    listen.onclick = () => togglePeriod(p);
    const stop = el('button', 'Parar', 'hp-text-button hp-stop'); stop.type = 'button'; stop.hidden = true; stop.dataset.period = String(p.id); stop.onclick = () => narrator.stop();
    actions.append(room, listen, stop); head.append(actions);
    const cap = el('p', '', 'hp-caption'); cap.dataset.period = String(p.id); cap.hidden = true; cap.setAttribute('aria-live', 'off'); head.append(cap);
    sec.append(head);

    for (const s of p.sections) { const block = el('div', undefined, 'hp-block'); block.append(el('h3', s.title), segmentList(s.segments)); sec.append(block); }

    if (p.objects.length) {
      const block = el('div', undefined, 'hp-block hp-objects'); block.append(el('h3', 'Objetos do período no museu'));
      const ul = el('ul');
      for (const o of p.objects) {
        const li = el('li'); li.append(el('strong', o.title), document.createTextNode(' · ' + o.date + '. '));
        if (o.importance) li.append(el('span', 'Leitura do museu', 'hp-kind hp-kind-plain'), document.createTextNode(' ' + o.importance + ' '));
        o.sources.forEach(s => li.append(ext(s.name, s.url), document.createTextNode(' ')));
        ul.append(li);
      }
      block.append(ul, el('p', 'Os objetos aparecem no museu como recriações ilustrativas, não como peças originais.', 'hp-note')); sec.append(block);
    }

    const pres = el('div', undefined, 'hp-block'); pres.append(el('h3', 'Presidentes do período (' + p.presidents.length + ')'));
    const grid = el('div', undefined, 'hp-grid'); for (const pr of p.presidents) grid.append(presidentCard(pr, p.id)); pres.append(grid); sec.append(pres);

    if (p.transition) {
      const tr = el('aside', undefined, 'hp-transition'); tr.setAttribute('aria-label', 'Transição para o período ' + pad2(p.transition.to));
      tr.append(el('span', 'Transição · síntese do museu', 'hp-eyebrow'), el('p', p.transition.text)); sec.append(tr);
    }
    root.append(sec);
  }
  for (const s of model.specials) {
    const a = el('article', undefined, 'hp-special'); a.dataset.special = s.id;
    a.append(el('small', s.kind), el('h3', s.name), el('p', s.years, 'hp-years'), el('p', s.summary));
    if (s.source) a.append(ext('Fonte: ' + s.sourceName, s.source));
    $('hp-specials').append(a);
  }
  const r = model.references;
  for (const d of r.documents) { const li = el('li'); li.append(ext(d.name, d.url)); if (d.read) li.append(document.createTextNode(' — consultado em ' + fmtDate(d.read) + '.')); $('hp-ref-docs').append(li); }
  for (const d of r.databases) { const li = el('li'); li.append(ext(d.name, d.url)); if (d.use) li.append(document.createTextNode(' — ' + d.use)); $('hp-ref-data').append(li); }
  for (const d of r.biographies) { const li = el('li'); li.append(ext(d.name, d.url)); $('hp-ref-bios').append(li); }
}

/* ---------------- busca e filtro */
function applyFilter() {
  const query = $('hp-search').value, period = $('hp-period').value;
  const res = filterHistory(model, {query, period});
  const visible = new Map(res.periods.map(p => [p.period, new Set(p.presidents)]));
  for (const sec of document.querySelectorAll('.hp-period')) {
    const id = Number(sec.dataset.period), show = visible.has(id); sec.hidden = !show;
    for (const card of sec.querySelectorAll('.hp-card')) card.hidden = !show || !visible.get(id).has(card.dataset.president);
    // Na busca por nome, o foco é o presidente: os textos do período ficam recolhidos.
    for (const b of sec.querySelectorAll('.hp-block:not(:last-of-type), .hp-transition')) b.hidden = !!query.trim();
  }
  for (const s of document.querySelectorAll('.hp-special')) s.hidden = !res.specials.includes(s.dataset.special);
  $('transicoes').hidden = !res.specials.length;
  const q = query.trim();
  $('hp-status').textContent = q
    ? (res.total ? res.total + (res.total === 1 ? ' presidente encontrado' : ' presidentes encontrados') + ' para “' + q + '”.' : 'Nenhum presidente encontrado para “' + q + '”. Confira a grafia ou limpe a busca.')
      + (res.specials.length ? ' Também há resultado em governos coletivos e eleitos não empossados.' : '')
    : period === 'todos' ? 'Mostrando os seis períodos.' : 'Mostrando o período ' + pad2(period) + '.';
}
$('hp-search').addEventListener('input', applyFilter);
$('hp-period').addEventListener('change', () => { applyFilter(); if ($('hp-period').value !== 'todos') document.getElementById('periodo-' + $('hp-period').value)?.scrollIntoView({block: 'start'}); });

/* ---------------- narração (voz sintética do navegador) */
function togglePeriod(p) {
  const snap = narrator.snapshot();
  if (speaking === p.id && snap.state === 'playing') { narrator.pause(); return; }
  if (speaking === p.id && snap.state === 'paused') { narrator.play(); return; }
  narrator.load(periodNarration(p)); speaking = p.id; narrator.play();
}
function renderVoice(snap) {
  for (const b of document.querySelectorAll('.hp-listen')) {
    const mine = Number(b.dataset.period) === speaking, playing = mine && snap.state === 'playing', paused = mine && snap.state === 'paused';
    b.disabled = !snap.available;
    b.textContent = !snap.available ? 'Narração indisponível neste navegador' : playing ? 'Pausar' : paused ? 'Continuar' : 'Ouvir resumo do período';
    b.setAttribute('aria-pressed', String(playing));
  }
  for (const s of document.querySelectorAll('.hp-stop')) s.hidden = !(Number(s.dataset.period) === speaking && (snap.state === 'playing' || snap.state === 'paused'));
  for (const c of document.querySelectorAll('.hp-caption')) {
    const mine = Number(c.dataset.period) === speaking && (snap.state === 'playing' || snap.state === 'paused');
    c.textContent = mine ? snap.caption : ''; c.hidden = !mine;
  }
}

renderPeriods();
applyFilter();
renderVoice(narrator.snapshot());
const note = el('p', 'A narração usa a síntese de voz do navegador: é uma voz sintética, não uma gravação histórica. Todo o conteúdo está em texto.', 'hp-note');
$('hp-status').after(note);
window.addEventListener('pagehide', () => narrator.stop());
