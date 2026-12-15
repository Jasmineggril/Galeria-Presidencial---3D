import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildHistory, filterHistory, periodNarration, cleanDate, fold, PAGE_TITLE, PAGE_SUBTITLE} from '../dist/presidency-history.js';
import {CATALOG, ROOMS} from '../dist/catalog.js';

const read = f => readFileSync(new URL('../dist/' + f, import.meta.url), 'utf8');
const model = buildHistory();

test('seis períodos em ordem cronológica, com transições entre eles', () => {
  assert.deepEqual(model.periods.map(p => p.id), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(model.periods.map(p => p.years), ROOMS.map(r => r.years));
  for (const p of model.periods.slice(0, 5)) assert.ok(p.transition?.text, 'sem transição depois do período ' + p.id);
  assert.equal(model.periods[5].transition, null);
});

test('os 36 presidentes aparecem, com retrato, crédito e biografia oficial', () => {
  const ids = new Set(model.periods.flatMap(p => p.presidents.map(x => x.id)));
  assert.equal(ids.size, CATALOG.length);
  for (const p of model.periods) for (const pr of p.presidents) {
    assert.match(pr.image, /^assets\/portraits\/[a-z0-9-]+\.jpg$/);
    assert.ok(pr.credit?.license && pr.credit?.page?.startsWith('https://commons.wikimedia.org/'), 'crédito da foto: ' + pr.id);
    assert.match(pr.source, /^https:\/\/[a-z.]+\.gov\.br\//, 'biografia em fonte oficial: ' + pr.id);
    if (pr.credit.date) assert.doesNotMatch(pr.credit.date, /QS:|circa|between/);
  }
});

test('só fatos documentados e simplificações rotuladas; fatos sempre com base', () => {
  for (const p of model.periods) {
    assert.ok(p.sections.length >= 2, 'período sem conteúdo: ' + p.id);
    for (const s of p.sections) for (const seg of s.segments) {
      assert.ok(['fato', 'simplificacao'].includes(seg.kind));
      assert.ok(seg.label);
      if (seg.kind === 'fato') assert.ok(seg.sources.length, 'fato sem base: ' + seg.text);
      assert.doesNotMatch(seg.text, /^Sou /, 'dramatização em primeira pessoa não entra como texto histórico');
    }
  }
});

test('referências: documentos oficiais citados, todos com link https', () => {
  const r = model.references;
  assert.ok(r.documents.length >= 10);
  // Alguns sites oficiais (ex.: Comissão Nacional da Verdade) só existem em http.
  for (const d of [...r.documents, ...r.databases, ...r.biographies]) assert.match(d.url, /^https?:\/\/[^/]+\//);
  assert.equal(r.biographies.length, CATALOG.length);
});

test('busca sem acento e filtro por período', () => {
  assert.equal(fold('Getúlio'), 'getulio');
  const v = filterHistory(model, {query: 'getulio'});
  assert.equal(v.total, 1, 'Vargas conta uma vez, mesmo aparecendo em dois períodos');
  assert.deepEqual(v.periods.map(p => p.period), [3, 4]);
  assert.equal(filterHistory(model, {query: 'zzz'}).total, 0);
  const p5 = filterHistory(model, {period: '5'});
  assert.deepEqual(p5.periods.map(p => p.period), [5]);
  assert.deepEqual(p5.specials, [], 'filtro por período esconde a área de transições');
  assert.equal(filterHistory(model).total, CATALOG.length);
});

test('narração do período lê o texto mostrado na página', () => {
  const t = periodNarration(model.periods[0]);
  assert.match(t, /^República da Espada, 1889 a 1894\./);
  for (const s of model.periods[0].sections) for (const seg of s.segments) assert.ok(t.includes(seg.text));
  assert.equal(cleanDate('circa 1930\ndate QS:P,+1930'), 'cerca de 1930');
  assert.equal(cleanDate('2019-04-24 15:37:11'), '24/04/2019');
});

test('página acessível e sem motor 3D, ligada ao menu principal', () => {
  const html = read('historia.html');
  assert.match(html, /<html lang="pt-BR">/);
  assert.ok(html.includes('<h1 id="hp-title">' + PAGE_TITLE + '</h1>'));
  assert.ok(html.includes(PAGE_SUBTITLE));
  assert.doesNotMatch(html, /aframe|a-scene/i, 'a página não carrega A-Frame nem WebGL');
  assert.match(html, /<label for="hp-search">/);
  assert.match(html, /<label for="hp-period">/);
  assert.match(html, /role="status"/);
  assert.match(html, /class="skip-link"/);
  assert.match(html, /<nav class="hp-timeline" aria-label="Linha do tempo dos períodos">/);
  const index = read('index.html');
  assert.match(index, /<nav aria-label="Navegação principal">[^]*?<a id="history-link" class="nav-link" href="historia.html">História da Presidência<\/a>/);
  const museum = read('museum.js');
  assert.match(museum, /new URLSearchParams\(location\.search\)/, 'links ?sala= e ?ficha= vindos da página de história');
  const js = read('historia.js');
  assert.match(js, /voz sintética, não uma gravação histórica/);
  assert.match(js, /pagehide', \(\) => narrator\.stop\(\)/);
});
