/** Janela do Inventário Histórico e do guarda-volumes.
 *
 * Grade de itens com filtros por categoria, período e nome; prévia do item
 * (3D giratória quando há WebGL e o modo não é 2D; ícone e descrição nos
 * demais casos); informações históricas e as ações Examinar, Segurar,
 * Guardar e, perto do guarda-volumes, Deixar e Retirar.
 *
 * As regras ficam em collectibles.js; a gravação, em collection-store.js; a
 * animação do avatar, em scene.js (via deps.onHold / deps.onStow).
 */
import {CATEGORIES, STATES, HOW_TO_GET, REASONS, filterView, collectibleById} from './collectibles.js';
import {loadInventory, loadCollection, holdItem, stowItem, depositItem, withdrawItem} from './collection-store.js';
import {GUIDE_SOURCES} from './sources.js';
import {SOURCES as HISTORY_SOURCES} from './history-data.js';
import {ROOMS} from './catalog.js';
import {mountPreview} from './model-preview.js';
import {buildHeldModel} from './held-models.js';

const $ = id => document.getElementById(id);
const el = (tag, text, cls) => { const n = document.createElement(tag); if (text !== undefined) n.textContent = text; if (cls) n.className = cls; return n; };
const pad2 = n => String(n).padStart(2, '0');

/** Ícone de cada forma, usado na grade e como prévia sem WebGL. */
export const SHAPE_ICONS = Object.freeze({
  cup: '☕', glass: '🥤', bottle: '🧃', bowl: '🥣', sweet: '🍬', block: '🧱', icecream: '🍨', pudding: '🍮',
  sheet: '📄', ballot: '🗳️', map: '🗺️', blueprint: '📐', banknote: '💵', card: '🪪', ticket: '🎟️', book: '📘', coin: '🪙', medal: '🏅'
});
export const itemIcon = item => SHAPE_ICONS[item?.shape] || (item?.kindLabel === 'Máquina de escrever' ? '⌨️' : '🏺');
const sourceOf = key => GUIDE_SOURCES[key] || HISTORY_SOURCES[key] || null;

export function createInventoryUI(deps = {}) {
  const dialog = $('inventory-dialog');
  let mode = 'inventory', category = 'todos', selected = null, busy = false, preview = null;
  const level = () => deps.level?.() || 'full';

  function summary(view) {
    const total = view.reduce((n, v) => n + v.owned, 0), stored = view.reduce((n, v) => n + v.stored, 0);
    const held = view.find(v => v.held);
    $('inventory-summary').textContent = total
      ? `${view.length} ${view.length === 1 ? 'tipo de item' : 'tipos de item'} · ${total} ${total === 1 ? 'unidade' : 'unidades'}` + (stored ? ` · ${stored} no guarda-volumes` : '')
      : 'Nenhum item ainda.';
    $('inventory-held').textContent = held ? '✋ Na mão: ' + held.item.name : 'Mãos livres.';
  }

  function renderTabs(view) {
    const box = $('inventory-tabs'); box.replaceChildren();
    const tabs = [{id: 'todos', label: 'Todos', icon: '🗃️'}, ...CATEGORIES];
    for (const t of tabs) {
      const n = t.id === 'todos' ? view.length : filterView(view, {category: t.id}).length;
      const b = el('button', undefined, 'inventory-tab'); b.type = 'button'; b.dataset.category = t.id;
      b.setAttribute('aria-pressed', String(category === t.id));
      const icon = el('span', t.icon, 'inventory-tab-icon'); icon.setAttribute('aria-hidden', 'true');
      const count = el('span', String(n), 'inventory-count'); count.append(el('span', n === 1 ? ' item' : ' itens', 'visually-hidden'));
      b.append(icon, el('span', t.label + ' '), count);
      b.onclick = () => { category = t.id; render(); };
      box.append(b);
    }
  }

  function tile(v) {
    const li = el('li');
    const b = el('button', undefined, 'inventory-item' + (v.held ? ' held' : '') + (v.carried <= 0 ? ' stored' : '')); b.type = 'button';
    b.setAttribute('aria-pressed', String(selected === v.item.id));
    b.setAttribute('aria-label', `${v.item.name}. Quantidade ${v.owned}. ${STATES[v.state]}.`);
    b.append(el('span', itemIcon(v.item), 'inventory-icon'), el('span', v.item.name, 'inventory-name'));
    if (v.owned > 1) b.append(el('span', '×' + v.owned, 'inventory-qty'));
    if (v.held) b.append(el('span', '✋', 'inventory-badge'));
    else if (v.stored > 0) b.append(el('span', '🔒', 'inventory-badge'));
    b.onclick = () => { selected = v.item.id; render(); $('inventory-detail').focus({preventScroll: true}); };
    li.append(b);
    return li;
  }

  function render() {
    const view = loadInventory();
    summary(view); renderTabs(view);
    const list = filterView(view, {category, room: $('inventory-room').value, query: $('inventory-search').value});
    const grid = $('inventory-grid'); grid.replaceChildren();
    if (!list.some(v => v.item.id === selected)) selected = list[0]?.item.id || null;
    if (!list.length) {
      const hint = category === 'todos' ? 'Examine vitrines, converse com os guias, conclua quizzes e compre nas cantinas para reunir itens.' : HOW_TO_GET[category];
      const li = el('li', undefined, 'inventory-empty'); li.append(el('strong', 'Nenhum item aqui ainda.'), el('span', hint)); grid.append(li);
    } else for (const v of list) grid.append(tile(v));
    renderDetail(view.find(v => v.item.id === selected) || null);
  }

  function actionButton(label, cls, onClick, {disabled = false, title} = {}) {
    const b = el('button', label, cls); b.type = 'button'; b.disabled = disabled; if (title) b.title = title;
    b.onclick = async () => { if (busy) return; busy = true; try { await onClick(); } finally { busy = false; } };
    return b;
  }

  function renderDetail(v) {
    const box = $('inventory-detail'); stopPreview(); box.replaceChildren();
    if (!v) { box.append(el('p', mode === 'locker' ? 'Escolha um item para deixar ou retirar do guarda-volumes.' : 'Escolha um item da grade para ver os detalhes.', 'inventory-placeholder')); return; }
    const it = v.item, cat = CATEGORIES.find(c => c.id === it.category);
    const stage = el('div', undefined, 'inventory-stage'); box.append(stage);
    startPreview(stage, it);
    box.append(el('span', (cat ? cat.icon + ' ' + cat.label : '').toUpperCase(), 'eyebrow'));
    box.append(el('h3', it.name));
    const dl = el('dl', undefined, 'inventory-facts');
    const row = (k, val) => { if (val) dl.append(el('dt', k), el('dd', val)); };
    row('Período', it.period);
    row('Quantidade', v.owned + (v.owned === 1 ? ' unidade' : ' unidades') + (v.stored ? ` (${v.carried} com você, ${v.stored} no guarda-volumes)` : ''));
    row('Estado', STATES[v.state] + (v.holdable ? '' : ' · não cabe na mão'));
    row('Origem', it.origin);
    if (v.acquiredAt) row('Obtido em', new Date(v.acquiredAt).toLocaleDateString('pt-BR'));
    box.append(dl, el('p', it.description, 'inventory-description'));
    if (it.context) { const d = el('div', undefined, 'object-question'); d.append(el('h3', 'Contexto'), el('p', it.context)); box.append(d); }
    const srcs = (it.sources || []).map(sourceOf).filter(Boolean);
    if (srcs.length) {
      const det = el('details', undefined, 'canteen-more'); det.append(el('summary', 'Fontes'));
      const ul = el('ul', undefined, 'object-sources');
      for (const s of srcs) { const li = el('li'); const a = el('a', s.name + ' ↗'); a.href = s.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; li.append(a); ul.append(li); }
      det.append(ul); box.append(det);
    }
    const actions = el('div', undefined, 'inventory-actions'); box.append(actions);
    const status = el('p', '', 'inventory-status'); status.setAttribute('role', 'status'); box.append(status);
    const say = t => { status.textContent = t; deps.toast?.(t); };

    // Examinar: a ficha do objeto (reproduções) ou o item em destaque na prévia.
    actions.append(actionButton('🔎 Examinar', 'secondary', async () => {
      if (it.objectId && deps.openObject) { dialog.close(); deps.openObject(it.objectId); return; }
      stage.classList.add('inventory-stage-focus'); stage.focus?.(); say('Examinando: ' + it.name + '. Arraste a prévia ou use os botões para girar.');
    }));
    if (mode === 'locker') {
      if (v.carried > 0) actions.append(actionButton('📥 Deixar no guarda-volumes', 'primary', async () => {
        const wasHeld = v.held;
        const r = await depositItem(it.id, 1);
        if (!r.ok) { say(REASONS[r.reason] || 'Não foi possível guardar.'); return; }
        await deps.onDeposit?.(it, {wasHeld: wasHeld && !r.collection.held});
        say(it.name + ' ficou no guarda-volumes.'); render();
      }));
      if (v.stored > 0) actions.append(actionButton('📤 Retirar', v.carried > 0 ? 'secondary' : 'primary', async () => {
        const r = await withdrawItem(it.id, 1);
        if (!r.ok) { say(REASONS[r.reason] || 'Não foi possível retirar.'); return; }
        await deps.onWithdraw?.(it);
        say(it.name + ' voltou para o seu inventário.'); render();
      }));
    }
    if (v.holdable && !v.held) actions.append(actionButton('✋ Segurar', mode === 'locker' ? 'secondary' : 'primary', async () => {
      const r = await holdItem(it.id);
      if (!r.ok) { say(REASONS[r.reason] || 'Não foi possível segurar.'); return; }
      await deps.onHold?.(it, {previous: r.previous ? collectibleById(r.previous) : null});
      say('Segurando: ' + it.name + '.'); render();
    }, {disabled: v.carried <= 0, title: v.carried <= 0 ? REASONS['in-locker'] : undefined}));
    if (v.held) actions.append(actionButton('🎒 Guardar', 'primary', async () => {
      const r = await stowItem();
      if (!r.ok) { say(REASONS[r.reason] || 'Não foi possível guardar.'); return; }
      const where = await deps.onStow?.(it);
      say(it.name + ' guardado' + (where ? ' ' + where : '') + '.'); render();
    }));
  }

  /* ---------------- prévia 3D do item */
  function startPreview(stage, item) {
    stage.tabIndex = -1;
    stage.setAttribute('role', 'group');
    stage.setAttribute('aria-label', 'Representação ilustrativa: ' + item.name);
    const T = window.AFRAME?.THREE;
    const fallback = () => { stage.classList.add('inventory-stage-icon'); stage.append(el('span', itemIcon(item), 'inventory-big-icon')); };
    if (level() === '2d' || !T || !item.shape) { fallback(); return; }
    const model = buildHeldModel(T, item.shape, {detail: level() === 'full' ? 1 : 0});
    if (!model) { fallback(); return; }
    preview = mountPreview(stage, {THREE: T, object: model.group, dispose: () => model.dispose(), reducedMotion: !!deps.reducedMotion?.()});
    if (!preview) { model.dispose(); fallback(); }
  }
  function stopPreview() { preview?.dispose(); preview = null; }

  function setMode(next) {
    mode = next === 'locker' ? 'locker' : 'inventory';
    dialog.classList.toggle('locker-mode', mode === 'locker');
    dialog.querySelector('.dialog-kind').textContent = mode === 'locker' ? 'Guarda-volumes' : 'Inventário';
    $('inventory-title').textContent = mode === 'locker' ? 'Guarda-volumes do museu' : 'Inventário Histórico';
    $('inventory-lead').textContent = mode === 'locker'
      ? 'Deixe aqui o que não quer carregar. Os itens continuam seus e podem ser retirados a qualquer momento, nesta mesma entrada.'
      : 'Reproduções, lembranças, moedas e conquistas reunidas na visita. As peças originais continuam nas vitrines.';
  }

  /** Abre o inventário (ou o guarda-volumes, com mode 'locker'). */
  function open({mode: m = 'inventory', category: c = 'todos', select = null} = {}) {
    setMode(m); category = c; if (select) selected = select;
    loadCollection();
    deps.openDialog(dialog);
    render();
    $('inventory-title').focus({preventScroll: true});
  }

  const roomSel = $('inventory-room');
  if (roomSel && !roomSel.options.length) {
    roomSel.append(new Option('Todos os períodos', 'todas'));
    for (const r of ROOMS) roomSel.append(new Option(pad2(r.id) + ' · ' + r.title, String(r.id)));
  }
  roomSel?.addEventListener('change', render);
  $('inventory-search')?.addEventListener('input', render);
  dialog?.addEventListener('close', () => { stopPreview(); if (mode === 'locker') deps.onLockerClose?.(); });

  return {open, render, get mode() { return mode; }, get isOpen() { return !!dialog?.open; }};
}
