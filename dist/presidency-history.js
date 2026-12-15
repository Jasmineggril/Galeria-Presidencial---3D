/** Conteúdo da página "História da Presidência do Brasil" (sem DOM, testável).
 *
 * A página não traz texto histórico novo: reúne o que o museu já revisou e
 * documentou — as seis salas (catalog.js), as falas factuais dos guias com a
 * base de cada trecho (guides.js), as transições entre períodos
 * (history-data.js), os objetos históricos (objects.js), os governos coletivos e
 * eleitos não empossados (SPECIALS) e as fontes oficiais (sources.js). Cada
 * trecho mantém o rótulo do tipo: fato documentado ou simplificação pedagógica.
 * As falas em primeira pessoa (dramatizações) não entram como texto histórico.
 */
import {ROOMS, CATALOG, SPECIALS, HISTORICAL_CUTOFF, COUNTING_NOTICE} from './catalog.js';
import {GUIDES, GUIDE_SOURCES, KIND_LABELS, sourcesFor} from './guides.js';
import {TRANSITIONS} from './history-data.js';
import {OBJECTS, OBJECT_IMPORTANCE, objectSources} from './objects.js';
import {DATA_SOURCES} from './public-data.js';

export const PAGE_TITLE = 'História da Presidência do Brasil';
export const PAGE_SUBTITLE = 'Da Proclamação da República à Contemporaneidade';
export {HISTORICAL_CUTOFF, COUNTING_NOTICE, KIND_LABELS};

export const METHOD_NOTICE = 'Esta página reúne, em ordem cronológica, o conteúdo já revisado do museu. Cada trecho indica o tipo: '
  + '“fato documentado” (com a fonte ou a ficha em que se apoia) ou “simplificação pedagógica” (uma leitura resumida, feita pelo museu, para facilitar a compreensão). '
  + 'As falas em primeira pessoa dos bustos são dramatizações e ficam nas fichas do museu, não aqui.';

/** Seções que a página mostra para cada período, na ordem. */
export const SECTIONS = Object.freeze([
  {id: 'aconteceu', title: 'O que aconteceu'},
  {id: 'transformacoes', title: 'O que mudou'},
  {id: 'contexto', title: 'Como interpretar'}
]);

/** Data legível do crédito (o Commons às vezes traz marcação do Wikidata junto). */
export function cleanDate(d) {
  let t = String(d || '').split(/\s*date QS:|\n/)[0].trim();
  if (!t) return null;
  const iso = t.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T].*)?$/);
  if (iso) return `${iso[3]}/${iso[2]}/${iso[1]}`;
  return t.replace(/^(?:circa|c\.)\s*/i, 'cerca de ').replace(/^between (\d{4}) and (\d{4})$/i, 'entre $1 e $2');
}

/** Remove acentos e caixa, para a busca por nome. */
export const fold = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/** Modelo completo da página: períodos, transições, especiais e referências. */
export function buildHistory() {
  const periods = ROOMS.map((room, i) => {
    const guide = GUIDES.find(g => g.room === room.id);
    const sections = SECTIONS.map(s => {
      const segments = (guide?.answers?.[s.id] || []).filter(seg => seg.kind === 'fato' || seg.kind === 'simplificacao');
      return {...s, segments: segments.map(seg => ({kind: seg.kind, label: KIND_LABELS[seg.kind], text: seg.text, sources: sourcesFor([seg])}))};
    }).filter(s => s.segments.length);
    const presidents = CATALOG.filter(p => p.room === room.id || (p.relatedRooms || []).includes(room.id)).map(p => ({
      id: p.id, homeRoom: p.room, alsoIn: (p.relatedRooms || []).filter(r => r !== room.id), name: p.name, years: p.years, accession: p.accession, military: p.military, provisional: !!p.provisional,
      image: p.image, credit: p.portraitCredit ? {artist: p.portraitCredit.artist, license: p.portraitCredit.license, page: p.portraitCredit.page, date: cleanDate(p.portraitCredit.date)} : null,
      source: p.source, sourceName: p.sourceName
    }));
    const objects = OBJECTS.filter(o => o.room === room.id).map(o => ({id: o.id, title: o.title, date: o.date, importance: OBJECT_IMPORTANCE[o.id], sources: objectSources(o)}));
    const next = ROOMS[i + 1];
    const transition = next && TRANSITIONS[room.id + '-' + next.id] ? {to: next.id, text: TRANSITIONS[room.id + '-' + next.id]} : null;
    return {id: room.id, title: room.title, years: room.years, description: room.description, sections, presidents, objects, transition};
  });
  const specials = SPECIALS.map(s => ({id: s.id, name: s.name, years: s.years, kind: s.kind, summary: s.summary, source: s.source, sourceName: s.sourceName}));
  return {periods, specials, references: references(periods)};
}

/** Referências: documentos oficiais citados, bases de dados e biografias oficiais. */
export function references(periods) {
  const docs = new Map();
  for (const p of periods) {
    for (const s of p.sections) for (const seg of s.segments) for (const src of seg.sources) if (src.type === 'documento') docs.set(src.url, src.label);
    for (const o of p.objects) for (const src of o.sources) docs.set(src.url, src.name);
  }
  const used = Object.values(GUIDE_SOURCES).filter(s => docs.has(s.url)).map(s => ({name: s.name, url: s.url, read: s.read || null}));
  const bios = new Map();
  for (const p of periods) for (const pr of p.presidents) if (pr.source) bios.set(pr.source, pr.name + ' — ' + pr.sourceName);
  return {
    documents: used,
    databases: DATA_SOURCES.map(s => ({name: s.name, url: s.url, use: s.use})),
    biographies: [...bios].map(([url, name]) => ({name: 'Biografia de ' + name, url}))
  };
}

/** Busca por nome e filtro por período. Devolve os ids visíveis. */
export function filterHistory(model, {query = '', period = 'todos'} = {}) {
  const q = fold(query);
  const out = [];
  for (const p of model.periods) {
    if (period !== 'todos' && Number(period) !== p.id) continue;
    const presidents = p.presidents.filter(pr => !q || fold(pr.name).includes(q));
    if (q && !presidents.length) continue;
    out.push({period: p.id, presidents: presidents.map(pr => pr.id)});
  }
  const specials = model.specials.filter(s => (!q || fold(s.name).includes(q) || fold(s.summary).includes(q)) && period === 'todos').map(s => s.id);
  return {periods: out, specials, total: new Set(out.flatMap(p => p.presidents)).size};
}

/** Texto do resumo de um período, para a narração pela voz do navegador. */
export function periodNarration(period) {
  const parts = [period.title + ', ' + period.years.replace('–', ' a ') + '.', period.description];
  for (const s of period.sections) { parts.push(s.title + '.'); for (const seg of s.segments) parts.push(seg.text); }
  return parts.join(' ');
}
