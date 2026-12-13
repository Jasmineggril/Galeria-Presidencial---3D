import test from 'node:test';
import assert from 'node:assert/strict';
import {ROOMS} from '../dist/catalog.js';
import {CURRENCIES, PERIODS, PRODUCTS, MENUS, SOURCES, WALLET_RULES, TRANSITIONS, FICTIONAL_PRICE_NOTICE, VIRTUAL_MONEY_NOTICE, currencyAt, currencyById, menuFor, menuItem, transitionText} from '../dist/history-data.js';

const yearOf = d => Number(d.slice(0, 4));
const roomYears = r => { const m = r.years.match(/(\d{4})\D+(\d{4}|atualidade)/); return [Number(m[1]), m[2] === 'atualidade' ? 9999 : Number(m[2])]; };

test('linha do tempo monetária contínua, sem lacunas nem sobreposições', () => {
  for (let i = 1; i < CURRENCIES.length; i++) {
    const prev = CURRENCIES[i - 1], cur = CURRENCIES[i];
    const next = new Date(prev.end + 'T00:00:00Z'); next.setUTCDate(next.getUTCDate() + 1);
    assert.equal(cur.start, next.toISOString().slice(0, 10), prev.id + ' → ' + cur.id);
    assert.ok(cur.symbol && cur.name && cur.sources.length, cur.id);
  }
  // Marcos conferidos na página do Banco Central.
  assert.equal(currencyAt('1942-10-31').id, 'reis');
  assert.equal(currencyAt('1942-11-01').id, 'cruzeiro-1942');
  assert.equal(currencyAt('1967-02-13').id, 'cruzeiro-novo');
  assert.equal(currencyAt('1986-02-28').id, 'cruzado');
  assert.equal(currencyAt('1993-08-01').id, 'cruzeiro-real');
  assert.equal(currencyAt('1994-07-01').id, 'real');
  assert.equal(currencyAt('2026-11-28').id, 'real');
  // A Nova República (1985–) teve várias moedas: as seis salas não são seis moedas.
  const nr = CURRENCIES.filter(c => !c.end || c.end >= '1985-03-15');
  assert.ok(nr.length >= 5);
});

test('cada cantina tem data de referência dentro da sala e a moeda vigente nessa data', () => {
  assert.equal(PERIODS.length, 6);
  for (const p of PERIODS) {
    const room = ROOMS.find(r => r.id === p.room);
    const [a, b] = roomYears(room);
    assert.ok(yearOf(p.refDate) >= a && yearOf(p.refDate) <= b, 'sala ' + p.room + ' fora do intervalo');
    assert.equal(currencyAt(p.refDate).id, p.currency, 'sala ' + p.room + ': moeda não vigente em ' + p.refDate);
    assert.ok(p.numeral && p.motif && p.place && p.event, 'sala ' + p.room + ': símbolo e contexto');
  }
});

test('produtos dos cardápios existem na data de referência e têm fonte, ingredientes e alergênicos', () => {
  for (const p of PERIODS) {
    const menu = menuFor(p.room);
    assert.ok(menu.length >= 4, 'sala ' + p.room);
    assert.ok(menu.some(m => m.info.kind === 'bebida') && menu.some(m => m.info.kind === 'doce'), 'bebidas e doces na sala ' + p.room);
    for (const m of menu) {
      const info = PRODUCTS[m.product];
      assert.ok(info, m.id);
      assert.ok(info.since <= yearOf(p.refDate), m.id + ': produto posterior à data de referência ' + p.refDate);
      assert.ok(info.sources.length && info.sources.every(s => SOURCES[s]?.url?.startsWith('https://')), m.id + ': fonte');
      assert.ok(['documentado', 'continuidade', 'tradicao'].includes(info.evidence), m.id);
      assert.ok(info.ingredients.length && Array.isArray(info.allergens), m.id);
      assert.ok(info.description && info.context, m.id);
    }
  }
  // Exemplos de anacronismo que não podem acontecer.
  for (const r of [1, 2, 3, 4, 5]) assert.ok(!menuFor(r).some(m => m.product === 'acai' || m.product === 'brigadeiro'), 'sala ' + r);
  for (const r of [1]) assert.ok(!menuFor(r).some(m => m.product === 'guarana'), 'guaraná só a partir de 1921');
  for (const r of [1, 2, 3]) assert.ok(!menuFor(r).some(m => m.product === 'mateGelado'), 'mate de praia só a partir dos anos 1950');
});

test('nenhuma bebida alcoólica e nenhum presidente associado a produtos', () => {
  for (const [id, p] of Object.entries(PRODUCTS)) {
    assert.ok(!/cerveja|cacha[cç]a|vinho|licor|álcool/i.test(p.ingredients.join(' ') + ' ' + p.name), id);
  }
  const names = /(Deodoro|Floriano|Vargas|Kubitschek|Goulart|Sarney|Collor|Lula|Dilma|Bolsonaro|Temer|Itamar|Cardoso)/;
  for (const [id, p] of Object.entries(PRODUCTS)) assert.ok(!names.test(p.context), id + ': cita presidente sem fonte');
});

test('preços inteiros, positivos e identificados como ilustrativos', () => {
  assert.match(FICTIONAL_PRICE_NOTICE, /Valor ilustrativo para a atividade educativa; não representa preço histórico comprovado\./);
  assert.match(VIRTUAL_MONEY_NOTICE, /virtual/);
  for (const [room, list] of Object.entries(MENUS)) for (const m of list) {
    assert.ok(Number.isSafeInteger(m.price) && m.price > 0, room + ':' + m.product);
    assert.equal(m.priceKind, 'ilustrativo', room + ':' + m.product + ' sem fonte de preço não pode ser documentado');
  }
  for (const r of PERIODS) {
    const rules = WALLET_RULES[r.room];
    assert.ok([rules.initial, rules.bust, rules.quiz, rules.correct].every(v => Number.isSafeInteger(v) && v > 0));
    assert.ok(rules.initial >= Math.min(...menuFor(r.room).map(m => m.price)) * 2, 'saldo inicial permite experimentar');
  }
  assert.equal(menuItem('2:guarana').price, 400);
  assert.equal(menuItem('9:cafe'), null);
});

test('fontes: lidas ou pendentes de conferência, e pendências registradas', () => {
  for (const [k, s] of Object.entries(SOURCES)) assert.ok(['lida', 'busca'].includes(s.checked), k);
  assert.equal(SOURCES.bcbReformas.checked, 'lida');
  assert.ok(Object.values(PRODUCTS).some(p => p.review), 'pendências documentais registradas');
});

test('cada passagem entre salas tem texto de transição nos dois sentidos', () => {
  for (let r = 1; r < 6; r++) {
    assert.ok(transitionText(r, r + 1).length > 40, r + '→' + (r + 1));
    assert.equal(transitionText(r + 1, r), transitionText(r, r + 1));
  }
  assert.equal(Object.keys(TRANSITIONS).length, 5);
});
