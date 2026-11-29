/** Onde a carteira fica guardada.
 *
 * Convidado (ou sem backend): neste navegador, dentro do progresso do visitante
 * (chave separada por conta em progress.js). Conta conectada com backend: o
 * servidor valida e guarda saldo, recompensas e compras; aqui fica só a cópia.
 */
import {loadProgress, saveProgress} from './progress.js';
import {backendConfig, loadSession} from './account.js';
import {normalizeWallet, claimReward, purchase, holdItem, newRequestId} from './wallet.js';

function remote() {
  try { const cfg = backendConfig(), s = loadSession(); return cfg.configured && s?.accessToken ? {cfg, token: s.accessToken} : null; } catch { return null; }
}
export function walletMode() { return remote() ? 'conta' : 'convidado'; }

export function loadWallet() { return normalizeWallet(loadProgress().wallet); }
function storeLocal(wallet) { const p = loadProgress(); p.wallet = wallet; saveProgress(p); return wallet; }

async function call(path, body) {
  const r = remote();
  const res = await fetch(r.cfg.url + path, {method: body ? 'POST' : 'GET', headers: {'Content-Type': 'application/json', Authorization: 'Bearer ' + r.token}, body: body ? JSON.stringify(body) : undefined});
  const data = await res.json().catch(() => ({}));
  if (data?.wallet) storeLocal(normalizeWallet(data.wallet));
  return {status: res.status, ...data};
}

/** Atualiza a cópia local a partir do servidor (conta conectada). */
export async function refreshWallet() {
  if (!remote()) return loadWallet();
  try { await call('/wallet'); } catch { /* sem rede: mantém a cópia local */ }
  return loadWallet();
}

/** Credita uma recompensa (uma vez por ID). */
export async function reward(rewardId) {
  if (!remote()) { const r = claimReward(loadWallet(), rewardId); if (r.ok) storeLocal(r.wallet); return r; }
  try { const r = await call('/wallet/reward', {rewardId}); return {ok: !!r.ok, reason: r.reason, amount: r.amount, wallet: loadWallet(), room: undefined}; }
  catch { return {ok: false, reason: 'network', wallet: loadWallet()}; }
}

/** Compra com um `requestId` fixo por tentativa: repetir não desconta de novo. */
export async function buy(itemId, quantity, requestId = newRequestId()) {
  if (!remote()) { const r = purchase(loadWallet(), {itemId, quantity, requestId}); if (r.ok) storeLocal(r.wallet); return r; }
  try { const r = await call('/wallet/purchase', {itemId, quantity, requestId}); return {ok: !!r.ok, reason: r.reason, receipt: r.receipt, wallet: loadWallet()}; }
  catch { return {ok: false, reason: 'network', wallet: loadWallet()}; }
}

export async function hold(itemId) {
  if (!remote()) return storeLocal(holdItem(loadWallet(), itemId));
  try { await call('/wallet/hold', {itemId}); } catch { /* mantém o estado anterior */ }
  return loadWallet();
}
