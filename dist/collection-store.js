/** Onde fica o estado do Inventário Histórico (item na mão e guarda-volumes).
 *
 * Guardado no progresso do visitante (progress.js), na mesma chave por conta ou
 * convidado usada pela carteira e pelo placar. A posse dos itens não fica aqui:
 * ela vem do placar e da carteira (collectibles.js), por isso trocar de
 * aparelho ou sincronizar a conta não duplica nem apaga itens.
 *
 * Um único item fica na mão. Se for um alimento, a carteira também registra
 * (wallet.held), para que a conta conectada mostre o mesmo item no servidor.
 */
import {loadProgress, saveProgress} from './progress.js';
import {loadWallet, hold as holdWalletItem} from './wallet-store.js';
import {loadScore} from './score-store.js';
import {normalizeCollection, reconcile, inventoryView, hold, stow, deposit, withdraw, collectibleById} from './collectibles.js';

export function context() {
  return {score: loadScore(), wallet: loadWallet(), collection: normalizeCollection(loadProgress().collection)};
}
function store(collection) {
  const p = loadProgress(); p.collection = normalizeCollection(collection); saveProgress(p); return p.collection;
}
/** Estado atual, já conciliado com a posse (ex.: item consumido em outro aparelho). */
export function loadCollection() {
  const ctx = context(), c = reconcile(ctx);
  // Item segurado pela carteira antes deste inventário existir: passa a valer aqui.
  if (!c.held && ctx.wallet.held && collectibleById('food:' + ctx.wallet.held)) {
    const r = hold(ctx, 'food:' + ctx.wallet.held); if (r.ok) return store(r.collection);
  }
  if (JSON.stringify(c) !== JSON.stringify(ctx.collection)) store(c);
  return c;
}
export function loadInventory() { const ctx = context(); return inventoryView({...ctx, collection: loadCollection()}); }

async function syncWalletHeld(collection) {
  const item = collection.held ? collectibleById(collection.held) : null;
  const food = item?.category === 'alimentos' ? item.food : null;
  if ((loadWallet().held || null) !== food) { try { await holdWalletItem(food); } catch { /* sem rede: a cópia local continua valendo */ } }
}
async function act(fn) {
  const ctx = {...context(), collection: loadCollection()};
  const r = fn(ctx);
  if (r.ok) { r.collection = store(r.collection); await syncWalletHeld(r.collection); }
  return r;
}
export const holdItem = id => act(ctx => hold(ctx, id));
export const stowItem = () => act(ctx => stow(ctx));
export const depositItem = (id, quantity = 1) => act(ctx => deposit(ctx, id, quantity));
export const withdrawItem = (id, quantity = 1) => act(ctx => withdraw(ctx, id, quantity));
/** Item atualmente na mão (objeto do catálogo) ou null. */
export function heldItem() { const c = loadCollection(); return c.held ? collectibleById(c.held) : null; }
