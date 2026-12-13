import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyWallet, normalizeWallet, claimReward, purchase, quote, holdItem, formatMoney, spokenMoney, rewardFor, MAX_QUANTITY} from '../dist/wallet.js';
import {WALLET_RULES, menuItem} from '../dist/history-data.js';

test('saldo inicial separado por sala, na moeda da cantina', () => {
  const w = emptyWallet();
  for (const r of [1, 2, 3, 4, 5, 6]) assert.equal(w.balances[r], WALLET_RULES[r].initial);
});

test('compra com saldo suficiente desconta uma vez e vai para o inventário', () => {
  const w0 = emptyWallet();
  const r = purchase(w0, {itemId: '1:cafe', quantity: 2, requestId: 'pedido-0001'});
  assert.equal(r.ok, true);
  assert.equal(r.wallet.balances[1], WALLET_RULES[1].initial - 2 * menuItem('1:cafe').price);
  assert.equal(r.wallet.inventory['1:cafe'], 2);
  assert.equal(r.receipt.total, 200); assert.equal(r.receipt.currency, 'reis'); assert.equal(r.receipt.priceKind, 'ilustrativo');
  assert.equal(w0.balances[1], WALLET_RULES[1].initial, 'não altera a carteira original');
  // Mesmo pedido repetido (duplo clique, reenvio): não desconta de novo.
  const again = purchase(r.wallet, {itemId: '1:cafe', quantity: 2, requestId: 'pedido-0001'});
  assert.equal(again.ok, false); assert.equal(again.reason, 'duplicate');
  assert.equal(again.wallet.balances[1], r.wallet.balances[1]);
  assert.equal(again.wallet.inventory['1:cafe'], 2);
  // Outras salas não são afetadas (sem conversão entre moedas).
  assert.equal(r.wallet.balances[2], WALLET_RULES[2].initial);
});

test('compra sem saldo é recusada sem alterar nada', () => {
  let w = emptyWallet(); w.balances[3] = 40;
  const q = quote(w, '3:guarana');
  assert.equal(q.ok, false); assert.equal(q.reason, 'insufficient'); assert.equal(q.after, -60);
  const r = purchase(w, {itemId: '3:guarana', requestId: 'pedido-0002'});
  assert.equal(r.ok, false); assert.equal(r.reason, 'insufficient');
  assert.equal(r.wallet.balances[3], 40); assert.equal(r.wallet.inventory['3:guarana'], undefined);
});

test('pedidos inválidos são recusados', () => {
  const w = emptyWallet();
  assert.equal(purchase(w, {itemId: '1:acai', requestId: 'pedido-0003'}).reason, 'invalid');
  assert.equal(purchase(w, {itemId: '1:cafe', quantity: 0, requestId: 'pedido-0004'}).reason, 'quantity');
  assert.equal(purchase(w, {itemId: '1:cafe', quantity: MAX_QUANTITY + 1, requestId: 'pedido-0005'}).reason, 'quantity');
  assert.equal(purchase(w, {itemId: '1:cafe', quantity: 1.5, requestId: 'pedido-0006'}).reason, 'quantity');
  assert.equal(purchase(w, {itemId: '1:cafe', requestId: 'x'}).reason, 'request');
  // Preço enviado junto é ignorado: vale o do cardápio.
  const r = purchase(w, {itemId: '1:cafe', requestId: 'pedido-0007', price: 1});
  assert.equal(r.receipt.unitPrice, menuItem('1:cafe').price);
});

test('recompensas valem uma vez por ação, mesmo repetindo ou recarregando', () => {
  let w = emptyWallet();
  const a = claimReward(w, 'bust:deodoro');
  assert.equal(a.ok, true); assert.equal(a.room, 1); assert.equal(a.amount, WALLET_RULES[1].bust);
  w = a.wallet;
  assert.equal(claimReward(w, 'bust:deodoro').reason, 'duplicate');
  // Recarregar = carteira serializada e lida de novo.
  const reloaded = normalizeWallet(JSON.parse(JSON.stringify(w)));
  assert.equal(claimReward(reloaded, 'bust:deodoro').reason, 'duplicate');
  assert.equal(reloaded.balances[1], WALLET_RULES[1].initial + WALLET_RULES[1].bust);
  assert.equal(claimReward(w, 'quiz:sala-6').room, 6);
  assert.equal(claimReward(w, 'q:r4-01').room, 4);
  for (const bad of ['bust:ninguem', 'quiz:sala-9', 'q:r9-99', 'moedas:1000', '']) assert.equal(claimReward(w, bad).reason, 'invalid', bad);
  assert.equal(rewardFor('bust:vargas').room, 3);
});

test('valores lidos com estruturas corrompidas voltam a um estado seguro', () => {
  const w = normalizeWallet({balances: {1: -5, 2: 1.5, 3: 'x'}, claimed: null});
  assert.equal(w.balances[1], WALLET_RULES[1].initial); assert.equal(w.balances[2], WALLET_RULES[2].initial);
  assert.deepEqual(w.claimed, {});
});

test('segurar só itens do inventário', () => {
  let w = purchase(emptyWallet(), {itemId: '6:acai', requestId: 'pedido-0008'}).wallet;
  assert.equal(holdItem(w, '6:acai').held, '6:acai');
  assert.equal(holdItem(w, '6:cafe').held, null);
});

test('formatação exata de cada moeda, sem arredondamento', () => {
  assert.equal(formatMoney('reis', 200), '$200');
  assert.equal(formatMoney('reis', 2000), '2$000');
  assert.equal(formatMoney('reis', 4750400), '4:750$400');
  assert.equal(formatMoney('cruzeiro-1942', 150), 'Cr$ 1,50');
  assert.equal(formatMoney('cruzeiro-1942', 1000000), 'Cr$ 10.000,00');
  assert.equal(formatMoney('cruzeiro-novo', 30), 'NCr$ 0,30');
  assert.equal(formatMoney('real', 250), 'R$ 2,50');
  assert.equal(spokenMoney('reis', 300), '300 réis');
  assert.equal(spokenMoney('real', 250), '2 reais e 50 centavos');
  // 0,1 + 0,2 em centavos inteiros não perde precisão.
  assert.equal(formatMoney('real', 10 + 20), 'R$ 0,30');
});
