/** Carteira histórica educativa: saldos virtuais, recompensas, compras e inventário.
 *
 * Módulo puro, usado pelo site (convidado) e pelo backend (conta), para que as
 * regras sejam as mesmas. Valores são inteiros na menor unidade de cada moeda
 * (réis; ou centavos), sem ponto flutuante. Nada aqui tem valor financeiro.
 *
 * - Um saldo por sala (cada cantina usa a moeda da sua data de referência; não
 *   há conversão entre moedas).
 * - Recompensas têm ID estável e só são creditadas uma vez.
 * - Compras têm um `requestId`: repetir o mesmo pedido não desconta de novo.
 * - O preço vem sempre do cardápio, nunca de quem pede a compra.
 */
import {CATALOG} from './catalog.js';
import {ALL_QUESTIONS} from './quiz-bank.js';
import {PERIODS, WALLET_RULES, menuItem, currencyById, periodByRoom} from './history-data.js';

export const WALLET_VERSION = 1;
export const MAX_QUANTITY = 3;
const ROOM_IDS = PERIODS.map(p => p.room);
const isInt = n => Number.isSafeInteger(n);

export function emptyWallet() {
  return normalizeWallet({});
}
/** Completa saldos iniciais e estruturas ausentes, sem alterar o que já existe. */
export function normalizeWallet(input) {
  const w = input && typeof input === 'object' ? input : {};
  const balances = {};
  for (const room of ROOM_IDS) {
    const v = w.balances?.[room];
    balances[room] = isInt(v) && v >= 0 ? v : WALLET_RULES[room].initial;
  }
  return {
    version: WALLET_VERSION,
    balances,
    claimed: w.claimed && typeof w.claimed === 'object' ? {...w.claimed} : {},
    purchases: w.purchases && typeof w.purchases === 'object' ? {...w.purchases} : {},
    inventory: w.inventory && typeof w.inventory === 'object' ? {...w.inventory} : {},
    held: typeof w.held === 'string' ? w.held : null
  };
}

/** Recompensa válida para um ID: `bust:<presidente>`, `quiz:sala-<n>` ou `q:<questão>`. */
export function rewardFor(rewardId) {
  const [kind, ref] = String(rewardId || '').split(':');
  if (kind === 'bust') {
    const p = CATALOG.find(x => x.id === ref);
    return p ? {room: p.room, amount: WALLET_RULES[p.room].bust, label: 'Conhecer ' + p.name} : null;
  }
  if (kind === 'quiz') {
    const m = /^sala-([1-6])$/.exec(ref || '');
    if (!m) return null;
    const room = Number(m[1]);
    return {room, amount: WALLET_RULES[room].quiz, label: 'Concluir o quiz da Sala ' + String(room).padStart(2, '0')};
  }
  if (kind === 'q') {
    const q = ALL_QUESTIONS.find(x => x.id === ref);
    return q ? {room: q.room, amount: WALLET_RULES[q.room].correct, label: 'Acertar a pergunta ' + q.id} : null;
  }
  return null;
}

/** Credita a recompensa uma única vez. Não altera a carteira recebida. */
export function claimReward(wallet, rewardId, at = new Date().toISOString()) {
  const w = normalizeWallet(wallet);
  const r = rewardFor(rewardId);
  if (!r) return {ok: false, reason: 'invalid', wallet: w};
  if (w.claimed[rewardId]) return {ok: false, reason: 'duplicate', wallet: w};
  w.balances[r.room] += r.amount;
  w.claimed[rewardId] = {room: r.room, amount: r.amount, at};
  return {ok: true, wallet: w, amount: r.amount, room: r.room, label: r.label};
}

/** Prévia da compra para a confirmação: preço, total e saldo depois. */
export function quote(wallet, itemId, quantity = 1) {
  const w = normalizeWallet(wallet), item = menuItem(itemId);
  if (!item) return {ok: false, reason: 'invalid'};
  if (!isInt(quantity) || quantity < 1 || quantity > MAX_QUANTITY) return {ok: false, reason: 'quantity'};
  const total = item.price * quantity, balance = w.balances[item.room];
  return {ok: balance >= total, reason: balance >= total ? null : 'insufficient', item, quantity, unitPrice: item.price, total, balance, after: balance - total};
}

/** Compra validada pelo cardápio; o mesmo `requestId` nunca desconta duas vezes. */
export function purchase(wallet, {itemId, quantity = 1, requestId, at = new Date().toISOString()} = {}) {
  const w = normalizeWallet(wallet);
  if (typeof requestId !== 'string' || !/^[\w-]{8,64}$/.test(requestId)) return {ok: false, reason: 'request', wallet: w};
  if (w.purchases[requestId]) return {ok: false, reason: 'duplicate', wallet: w, receipt: w.purchases[requestId]};
  const q = quote(w, itemId, quantity);
  if (!q.item) return {ok: false, reason: q.reason, wallet: w};
  if (!q.ok) return {ok: false, reason: q.reason, wallet: w, quote: q};
  const period = periodByRoom(q.item.room);
  w.balances[q.item.room] = q.after;
  w.inventory[q.item.id] = (w.inventory[q.item.id] || 0) + quantity;
  const receipt = {requestId, item: q.item.id, room: q.item.room, quantity, unitPrice: q.unitPrice, total: q.total, balanceAfter: q.after, currency: period.currency, refDate: period.refDate, priceKind: q.item.priceKind, at};
  w.purchases[requestId] = receipt;
  return {ok: true, wallet: w, receipt};
}

/** Item que o personagem segura (só itens do inventário). */
export function holdItem(wallet, itemId) {
  const w = normalizeWallet(wallet);
  w.held = itemId && w.inventory[itemId] > 0 ? itemId : null;
  return w;
}

/** Identificador aleatório para um pedido de compra. */
export function newRequestId() {
  const c = globalThis.crypto;
  if (c?.randomUUID) return c.randomUUID();
  return 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

/* ------------------------------------------------------------------ formatação */
const group = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
/** Formata um valor inteiro (menor unidade) na notação da moeda. */
export function formatMoney(currencyId, amount) {
  const c = currencyById(currencyId);
  if (!c || !isInt(amount)) return '—';
  const neg = amount < 0 ? '−' : '';
  const v = Math.abs(amount);
  if (c.format === 'reis') {
    // Notação dos réis: contos:milhares$réis (ex.: 4:750$400; 2$000; $200).
    const contos = Math.floor(v / 1e6), mil = Math.floor(v / 1000) % 1000, reis = v % 1000;
    const r3 = String(reis).padStart(3, '0');
    if (contos) return neg + contos + ':' + String(mil).padStart(3, '0') + '$' + r3;
    return neg + (mil ? mil : '') + '$' + r3;
  }
  const units = Math.floor(v / c.minor), cents = v % c.minor;
  return neg + c.symbol + ' ' + group(units) + ',' + String(cents).padStart(2, '0');
}
/** Leitura por extenso curta, para leitores de tela (ex.: "200 réis"). */
export function spokenMoney(currencyId, amount) {
  const c = currencyById(currencyId);
  if (!c || !isInt(amount)) return '';
  if (c.format === 'reis') return group(amount) + ' réis';
  const units = Math.floor(amount / c.minor), cents = amount % c.minor;
  return group(units) + ' ' + c.unitName + (cents ? ' e ' + cents + ' centavos' : '');
}
