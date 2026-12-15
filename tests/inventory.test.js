import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CATEGORIES, COLLECTIBLES, HOLD_SHAPES, collectibleById, isHoldable, normalizeCollection, ownedQuantity,
  inventoryView, reconcile, filterView, hold, stow, deposit, withdraw, HOW_TO_GET
} from '../dist/collectibles.js';
import {GRIPS, HIDE_AT, STOW_TARGETS, handPosition, torsoClearance, stowPose, drawPose, stowTarget, actionDuration, REST} from '../dist/held-pose.js';
import {emptyWallet, purchase} from '../dist/wallet.js';
import {emptyScore, applyAction} from '../dist/ranking.js';
import {OBJECTS} from '../dist/objects.js';
import {ROOMS, CATALOG} from '../dist/catalog.js';
import {roomLayout, nearestInteractable, isWalkable, LOCKER, findPath} from '../dist/world.js';

const layoutOf = id => roomLayout({roomId: id, count: CATALOG.filter(p => p.room === id).length});
const T0 = new Date('2026-12-01T12:00:00Z');
function buy(wallet, itemId, quantity, requestId) {
  const r = purchase(wallet, {itemId, quantity, requestId, at: T0.toISOString()});
  assert.equal(r.ok, true, r.reason); return r.wallet;
}
function examined(...ids) {
  let s = emptyScore();
  for (const id of ids) { const r = applyAction(s, {type: 'object', id}, T0); assert.equal(r.ok, true, r.reason); s = r.state; }
  return s;
}

test('catálogo do inventário: ids únicos, categorias conhecidas e forma de obter documentada', () => {
  const ids = new Set(); const cats = new Set(CATEGORIES.map(c => c.id));
  for (const c of COLLECTIBLES) {
    assert.ok(!ids.has(c.id), 'id repetido: ' + c.id); ids.add(c.id);
    assert.ok(cats.has(c.category), c.id + ' em categoria desconhecida ' + c.category);
    assert.ok(c.name && c.description, c.id + ' sem nome ou descrição');
    if (c.shape) assert.ok(HOLD_SHAPES[c.shape], c.id + ' com forma sem pegada');
  }
  for (const cat of CATEGORIES) if (cat.id !== 'equipados') assert.ok(HOW_TO_GET[cat.id], 'sem explicação de como obter ' + cat.id);
  // Toda peça histórica tem uma reprodução digital correspondente (o original fica na vitrine).
  for (const o of OBJECTS) assert.ok(collectibleById('repro:' + o.id), 'sem reprodução para ' + o.id);
});

test('nada aparece no inventário sem ter sido conquistado', () => {
  assert.deepEqual(inventoryView({score: emptyScore(), wallet: emptyWallet(), collection: null}), []);
});

test('examinar um objeto dá uma única reprodução, mesmo examinando de novo', () => {
  let s = examined('decreto-1-1889');
  const again = applyAction(s, {type: 'object', id: 'decreto-1-1889'}, T0);
  if (again.ok) s = again.state;
  const view = inventoryView({score: s, wallet: emptyWallet()});
  const repro = view.filter(v => v.item.id === 'repro:decreto-1-1889');
  assert.equal(repro.length, 1); assert.equal(repro[0].owned, 1);
  assert.equal(repro[0].state, 'guardado');
});

test('compra na cantina vira alimento com a quantidade da carteira e ficha da moeda única', () => {
  let w = buy(emptyWallet(), '1:cafe', 2, 'pedido-a1');
  w = buy(w, '1:cafe', 1, 'pedido-a2');
  const view = inventoryView({score: emptyScore(), wallet: w});
  const cafe = view.find(v => v.item.id === 'food:1:cafe');
  assert.equal(cafe.owned, 3); assert.equal(cafe.carried, 3);
  assert.equal(view.filter(v => v.item.category === 'moedas').length, 1, 'uma ficha por moeda, não por compra');
});

test('segurar e guardar: só um item na mão, e só se for possível segurar', () => {
  const w = buy(emptyWallet(), '1:cafe', 1, 'pedido-b1');
  const ctx = {score: examined('decreto-1-1889'), wallet: w};
  let r = hold({...ctx, collection: null}, 'food:1:cafe');
  assert.equal(r.ok, true); assert.equal(r.collection.held, 'food:1:cafe');
  r = hold({...ctx, collection: r.collection}, 'repro:decreto-1-1889');
  assert.equal(r.ok, true); assert.equal(r.collection.held, 'repro:decreto-1-1889'); assert.equal(r.previous, 'food:1:cafe');
  const v = inventoryView({...ctx, collection: r.collection});
  assert.equal(v.filter(x => x.held).length, 1);
  assert.equal(v.find(x => x.item.id === 'food:1:cafe').state, 'guardado');
  r = stow({...ctx, collection: r.collection});
  assert.equal(r.ok, true); assert.equal(r.collection.held, null);
  assert.equal(stow({...ctx, collection: r.collection}).ok, false, 'nada na mão para guardar');
  // Itens não seguráveis e itens que o visitante não tem são recusados.
  const notOwned = hold({...ctx, collection: null}, 'food:2:mate');
  assert.equal(notOwned.ok, false);
  const typewriter = COLLECTIBLES.find(c => c.category !== 'alimentos' && !isHoldable(c));
  if (typewriter) assert.equal(hold({...ctx, collection: null}, typewriter.id).ok, false);
});

test('guarda-volumes conserva as quantidades: depositar e retirar não cria nem perde itens', () => {
  const w = buy(emptyWallet(), '1:cafe', 3, 'pedido-c1');
  const base = {score: emptyScore(), wallet: w};
  let c = hold({...base, collection: null}, 'food:1:cafe').collection;
  let r = deposit({...base, collection: c}, 'food:1:cafe', 2);
  assert.equal(r.ok, true); c = r.collection;
  let cafe = inventoryView({...base, collection: c}).find(v => v.item.id === 'food:1:cafe');
  assert.deepEqual([cafe.owned, cafe.carried, cafe.stored], [3, 1, 2]);
  assert.equal(c.held, 'food:1:cafe', 'ainda resta uma unidade com o visitante');
  // Depositar a última unidade tira o item da mão.
  r = deposit({...base, collection: c}, 'food:1:cafe', 1);
  assert.equal(r.ok, true); assert.equal(r.collection.held, null); assert.equal(r.stowedHeld, true); c = r.collection;
  assert.equal(deposit({...base, collection: c}, 'food:1:cafe', 1).ok, false, 'não deposita o que não carrega');
  assert.equal(hold({...base, collection: c}, 'food:1:cafe').ok, false, 'não segura o que está no guarda-volumes');
  assert.equal(withdraw({...base, collection: c}, 'food:1:cafe', 4).ok, false, 'não retira mais do que guardou');
  assert.equal(withdraw({...base, collection: c}, 'food:1:cafe', 0).ok, false);
  r = withdraw({...base, collection: c}, 'food:1:cafe', 3);
  assert.equal(r.ok, true); assert.deepEqual(r.collection.locker, {});
  cafe = inventoryView({...base, collection: r.collection}).find(v => v.item.id === 'food:1:cafe');
  assert.deepEqual([cafe.owned, cafe.carried, cafe.stored], [3, 3, 0]);
});

test('estado salvo adulterado ou desatualizado é corrigido', () => {
  const w = buy(emptyWallet(), '1:cafe', 1, 'pedido-d1');
  const c = normalizeCollection({held: 'item-inexistente', locker: {'food:1:cafe': 9, 'nao-existe': 1, 'food:2:mate': -1}});
  assert.equal(c.held, null); assert.deepEqual(Object.keys(c.locker), ['food:1:cafe']);
  const fixed = reconcile({score: emptyScore(), wallet: w, collection: c});
  assert.equal(fixed.locker['food:1:cafe'], 1, 'guarda-volumes não guarda mais do que o visitante possui');
  assert.equal(ownedQuantity(collectibleById('food:1:cafe'), {score: emptyScore(), wallet: w}), 1);
});

test('filtros por categoria, sala, busca e equipados', () => {
  const w = buy(emptyWallet(), '1:cafe', 1, 'pedido-e1');
  const score = examined('decreto-1-1889', 'mapa-cafe-ferrovias');
  const collection = hold({score, wallet: w, collection: null}, 'food:1:cafe').collection;
  const view = inventoryView({score, wallet: w, collection});
  assert.ok(filterView(view, {category: 'documentos'}).every(v => v.item.category === 'documentos'));
  assert.ok(filterView(view, {room: 2}).length >= 1);
  assert.ok(filterView(view, {room: 2}).every(v => v.item.room === 2 || (v.item.rooms || []).includes(2)));
  assert.deepEqual(filterView(view, {category: 'equipados'}).map(v => v.item.id), ['food:1:cafe']);
  assert.equal(filterView(view, {query: 'zzzz-nada'}).length, 0);
});

test('mão: o item fica à frente do corpo, sem atravessar o tronco, para todas as formas', () => {
  for (const shape of Object.keys(HOLD_SHAPES)) {
    const clear = torsoClearance(shape);
    assert.ok(clear > 0.05, `${shape} atravessa o tronco (folga ${clear.toFixed(3)} m)`);
  }
  for (const [name, g] of Object.entries(GRIPS)) {
    const h = handPosition(g);
    assert.ok(h.z < -0.2, name + ': mão à frente do corpo');
    assert.ok(h.y > 0.75 && h.y < 1.25, name + ': mão entre a cintura e o peito');
  }
});

test('guardar: a mão chega ao destino quando o item some e volta ao repouso', () => {
  for (const target of Object.keys(STOW_TARGETS)) {
    const atHide = stowPose(HIDE_AT, 'cup', target);
    for (const k of ['shoulder', 'elbow', 'spread']) assert.ok(Math.abs(atHide[k] - STOW_TARGETS[target][k]) < 1e-9, target + '.' + k);
    const end = stowPose(1, 'cup', target);
    for (const k of ['shoulder', 'elbow', 'spread']) assert.ok(Math.abs(end[k] - REST[k]) < 1e-9);
    const drawEnd = drawPose(1, 'flat', target);
    for (const k of ['shoulder', 'elbow', 'spread']) assert.ok(Math.abs(drawEnd[k] - GRIPS.flat[k]) < 1e-9);
  }
  // O guarda-volumes fica à frente: a mão se estica para a frente, não para o bolso.
  assert.ok(handPosition(STOW_TARGETS.locker).z < handPosition(STOW_TARGETS.pocket).z - 0.2);
  assert.equal(stowTarget({accessory: 'backpack'}), 'backpack');
  assert.equal(stowTarget({}), 'pocket');
  assert.equal(actionDuration({reducedMotion: true}), 0, 'movimento reduzido: sem animação');
  assert.ok(actionDuration({quality: 'baixa'}) < actionDuration({quality: 'alta'}), 'modo leve: animação mais curta');
});

test('guarda-volumes: só na Sala 01, alcançável a partir da entrada e sem bloquear a passagem', () => {
  const L = layoutOf(1);
  assert.ok(L.locker); assert.equal(L.locker.x, LOCKER.x);
  for (let r = 2; r <= 6; r++) assert.equal(layoutOf(r).locker, null);
  const front = {x: LOCKER.x, z: LOCKER.z - LOCKER.depth / 2 - 0.75};
  assert.ok(isWalkable(L, front.x, front.z), 'o ponto diante do armário é caminhável');
  const near = nearestInteractable(L, {...front, y: 0}, 180);
  assert.equal(near?.type, 'locker');
  const path = findPath(L, L.spawns.entry, front);
  assert.ok(path && path.length, 'há caminho da entrada até o guarda-volumes');
  // A porta de entrada e o totem continuam livres.
  assert.ok(isWalkable(L, 0, 5.5));
});

test('ficha do objeto: "por que importa" para todos, prévia 3D, narração e registro', async () => {
  const {OBJECT_IMPORTANCE} = await import('../dist/objects.js');
  const {readFileSync} = await import('node:fs');
  for (const o of OBJECTS) {
    const t = OBJECT_IMPORTANCE[o.id];
    assert.ok(t && t.length > 60, 'sem "por que importa": ' + o.id);
  }
  const html = readFileSync(new URL('../dist/index.html', import.meta.url), 'utf8');
  const dialog = html.match(/<dialog id="object-dialog"[\s\S]*?<\/dialog>/)[0];
  for (const id of ['object-stage', 'object-listen', 'object-stop', 'object-restart', 'object-caption', 'object-voice-note', 'object-importance', 'object-record'])
    assert.match(dialog, new RegExp('id="' + id + '"'), 'falta ' + id);
  assert.match(dialog, /voz sintética, não uma gravação histórica/);
  assert.match(dialog, /class="close-dialog" data-close/);
  const ui = readFileSync(new URL('../dist/object-ui.js', import.meta.url), 'utf8');
  assert.match(ui, /dialog\.addEventListener\('close', \(\) => \{ narrator\.stop\(\); stopPreview\(\); \}\)/, 'fechar a ficha para a narração e libera a prévia');
  assert.match(ui, /level\(\) !== '2d'/, 'sem prévia WebGL no modo 2D');
});
