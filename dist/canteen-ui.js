/** Interface HTML da cantina de cada sala: cardápio, carteira, compra e inventário.
 *
 * Abre numa janela sobre a cena (ou no acervo em texto, sem WebGL). Dados em
 * history-data.js; regras em wallet.js; armazenamento em wallet-store.js.
 */
import {PERIODS, PRODUCTS, SOURCES, CURRENCIES, FICTIONAL_PRICE_NOTICE, VIRTUAL_MONEY_NOTICE, WALLET_RULES, currencyById, periodByRoom, menuFor, menuItem} from './history-data.js';
import {quote, formatMoney, spokenMoney, newRequestId, MAX_QUANTITY} from './wallet.js';
import {loadWallet, refreshWallet, buy, hold, walletMode} from './wallet-store.js';

const $ = id => document.getElementById(id);
const el = (tag, text, cls) => { const n = document.createElement(tag); if (text !== undefined) n.textContent = text; if (cls) n.className = cls; return n; };
const link = (text, href) => { const a = el('a', text); a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; };
const pad2 = n => String(n).padStart(2, '0');
const fmtDate = iso => iso ? iso.split('-').reverse().join('/') : 'hoje';
const EVIDENCE = {documentado: 'Presença documentada no período', continuidade: 'Ingrediente documentado; preparo sem data precisa', tradicao: 'Tradição de longa data (sem data precisa)'};

/* Representações originais, desenhadas em SVG pelo próprio projeto (sem marcas nem embalagens). */
const ICONS = {
  cup: '<path d="M14 26h30v14a12 12 0 0 1-12 12h-6a12 12 0 0 1-12-12z" fill="#efe4cc" stroke="#233e34" stroke-width="2.5"/><path d="M44 30h4a6 6 0 0 1 0 12h-4" fill="none" stroke="#233e34" stroke-width="2.5"/><path d="M16 30h26" stroke="#6b4a2b" stroke-width="5"/><path d="M22 12c0 5 4 5 4 10M30 10c0 5 4 5 4 10" stroke="#b08d57" stroke-width="2" fill="none"/>',
  glass: '<path d="M18 14h28l-4 40H22z" fill="#f2e6c7" stroke="#233e34" stroke-width="2.5"/><path d="M20 26h24l-3 26H23z" fill="#c98f3d" opacity=".8"/><rect x="25" y="30" width="8" height="6" fill="#fff" opacity=".7"/>',
  bottle: '<path d="M28 6h8v10l6 8v30a4 4 0 0 1-4 4H26a4 4 0 0 1-4-4V24l6-8z" fill="#8e5b2e" stroke="#233e34" stroke-width="2.5"/><rect x="24" y="32" width="16" height="12" fill="#efe4cc"/>',
  bowl: '<path d="M10 30h44a22 18 0 0 1-44 0z" fill="#efe4cc" stroke="#233e34" stroke-width="2.5"/><ellipse cx="32" cy="30" rx="20" ry="5" fill="#4b1f45"/>',
  sweet: '<circle cx="22" cy="38" r="10" fill="#e9d8a6" stroke="#233e34" stroke-width="2.5"/><circle cx="42" cy="38" r="10" fill="#e9d8a6" stroke="#233e34" stroke-width="2.5"/><circle cx="32" cy="24" r="10" fill="#d9b86c" stroke="#233e34" stroke-width="2.5"/>',
  block: '<path d="M12 28l20-10 20 10v16L32 54 12 44z" fill="#a8323a" stroke="#233e34" stroke-width="2.5"/><path d="M12 28l20 10 20-10M32 38v16" stroke="#233e34" stroke-width="2" fill="none"/>',
  icecream: '<path d="M22 30l10 26 10-26z" fill="#d9b86c" stroke="#233e34" stroke-width="2.5"/><circle cx="32" cy="24" r="11" fill="#f2c9c0" stroke="#233e34" stroke-width="2.5"/>',
  pudding: '<path d="M14 46h36l-6-22H20z" fill="#e8c27a" stroke="#233e34" stroke-width="2.5"/><path d="M20 24h24l-2-6H22z" fill="#8a4b1d"/><ellipse cx="32" cy="48" rx="22" ry="4" fill="#efe4cc" stroke="#233e34" stroke-width="2"/>'
};
function icon(kind, label) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 64 64'); s.setAttribute('role', 'img'); s.setAttribute('aria-label', 'Ilustração original: ' + label);
  s.innerHTML = ICONS[kind] || ICONS.cup; s.classList.add('canteen-icon');
  return s;
}

/**
 * @param {object} deps openDialog(dialog); room(id); onHeld(itemId|null, product); toast(text)
 */
export function createCanteenUI(deps) {
  const dialog = $('canteen-dialog');
  let room = 1, pending = null, busy = false;

  async function open(r) {
    room = r; pending = null;
    draw(loadWallet());
    deps.openDialog(dialog);
    $('canteen-title').focus({preventScroll: true});
    const fresh = await refreshWallet();
    if (dialog.open && !pending) draw(fresh);
  }

  function draw(wallet) {
    const period = periodByRoom(room), cur = currencyById(period.currency), roomInfo = deps.room(room);
    const balance = wallet.balances[room];
    $('canteen-counter').textContent = 'SALA ' + pad2(room) + ' · ' + period.numeral + ' · ' + roomInfo.title.toUpperCase();
    $('canteen-title').textContent = 'Cantina da época · ' + period.refLabel;
    $('canteen-context').textContent = period.event + ' · ' + period.place + '.';
    const wal = $('canteen-wallet'); wal.replaceChildren();
    const money = el('p', undefined, 'canteen-balance');
    money.append(el('span', 'Saldo nesta cantina'), el('strong', formatMoney(cur.id, balance)));
    money.lastChild.setAttribute('aria-label', spokenMoney(cur.id, balance));
    wal.append(money);
    const curBox = el('p', undefined, 'canteen-currency');
    curBox.append(el('strong', cur.name + ' (' + cur.symbol + ')'), document.createTextNode(' · data de referência ' + period.refLabel + ' · circulou ' + (cur.start ? 'de ' + fmtDate(cur.start) : 'até') + (cur.start ? ' a ' + (cur.end ? fmtDate(cur.end) : 'hoje') : ' ' + fmtDate(cur.end)) + '. ' + (cur.note || '') + (cur.conversion ? ' Conversão oficial: ' + cur.conversion + '.' : '')));
    wal.append(curBox, el('p', VIRTUAL_MONEY_NOTICE + ' Cada cantina tem saldo próprio, na moeda da sua data: não há conversão entre moedas.', 'canteen-virtual'));
    $('canteen-storage').textContent = walletMode() === 'conta' ? 'Conta conectada: saldo, recompensas e compras são validados e guardados pelo servidor.' : 'Modo convidado: a carteira fica salva somente neste dispositivo e pode ser apagada ao limpar os dados do navegador.';
    drawMenu(wallet, cur, balance);
    drawInventory(wallet);
    drawRules(cur);
    drawTimeline(period);
  }

  function drawMenu(wallet, cur, balance) {
    const list = $('canteen-menu'); list.replaceChildren();
    for (const item of menuFor(room)) {
      const p = item.info, card = el('article', undefined, 'canteen-item');
      const affordable = balance >= item.price;
      card.append(icon(p.icon, p.name));
      const body = el('div', undefined, 'canteen-item-body');
      body.append(el('small', p.kind === 'bebida' ? 'BEBIDA' : 'DOCE', 'canteen-kind'), el('h3', p.name), el('p', p.description));
      const dl = el('dl');
      const row = (k, v) => { dl.append(el('dt', k), el('dd', v)); };
      row('Ingredientes principais', p.ingredients.join(', '));
      row('Alergênicos conhecidos', (p.allergens.length ? p.allergens.join(', ') : 'nenhum alergênico comum entre os ingredientes principais') + (p.contains.length ? ' · contém ' + p.contains.join(', ') : '') + '. Sem dados sobre preparo e contaminação cruzada: não afirmamos que seja seguro para pessoas com alergias.');
      if (p.region) row('Região', p.region);
      row('Contexto', p.context);
      row('Apoio documental', EVIDENCE[p.evidence] + (p.review ? ' · Pendente: ' + p.review : ''));
      body.append(dl);
      const src = el('p', 'Fontes: ', 'canteen-sources');
      p.sources.forEach((k, i) => { const s = SOURCES[k]; if (i) src.append(document.createTextNode(' · ')); src.append(link(s.name + (s.checked === 'busca' ? ' (localizada; leitura completa pendente)' : '') + ' ↗', s.url)); });
      body.append(src);
      const priceRow = el('div', undefined, 'canteen-price');
      const price = el('strong', formatMoney(cur.id, item.price)); price.setAttribute('aria-label', 'Preço: ' + spokenMoney(cur.id, item.price));
      priceRow.append(price, el('span', 'Preço ilustrativo', 'canteen-badge'));
      const btn = el('button', affordable ? 'Comprar' : 'Saldo insuficiente', affordable ? 'primary' : 'secondary'); btn.type = 'button';
      if (!affordable) { btn.disabled = true; priceRow.append(el('span', 'Faltam ' + formatMoney(cur.id, item.price - balance), 'canteen-missing')); }
      btn.onclick = () => confirm(item.id);
      priceRow.append(btn);
      body.append(priceRow, el('p', FICTIONAL_PRICE_NOTICE, 'canteen-fiction'));
      card.append(body); list.append(card);
    }
  }

  function confirm(itemId, quantity = 1) {
    const wallet = loadWallet(), q = quote(wallet, itemId, quantity), cur = currencyById(periodByRoom(room).currency);
    pending = {itemId, quantity, requestId: newRequestId()};
    const box = $('canteen-confirm'); box.replaceChildren(); box.hidden = false;
    box.append(el('h3', 'Confirmar compra'));
    const dl = el('dl');
    const row = (k, v) => { dl.append(el('dt', k), el('dd', v)); };
    row('Produto', q.item.info.name);
    const qty = el('select'); qty.id = 'canteen-qty'; qty.setAttribute('aria-label', 'Quantidade');
    for (let n = 1; n <= MAX_QUANTITY; n++) { const o = el('option', String(n)); o.value = n; if (n === quantity) o.selected = true; qty.append(o); }
    qty.onchange = () => confirm(itemId, Number(qty.value));
    dl.append(el('dt', 'Quantidade'), (() => { const dd = el('dd'); dd.append(qty); return dd; })());
    row('Preço unitário', formatMoney(cur.id, q.unitPrice) + ' (ilustrativo)');
    row('Total', formatMoney(cur.id, q.total));
    row('Saldo atual', formatMoney(cur.id, q.balance));
    row('Saldo depois', q.ok ? formatMoney(cur.id, q.after) : 'insuficiente');
    box.append(dl);
    const actions = el('div', undefined, 'canteen-actions');
    const ok = el('button', 'Confirmar compra', 'primary'); ok.type = 'button'; ok.id = 'canteen-confirm-buy'; ok.disabled = !q.ok;
    const cancel = el('button', 'Cancelar', 'text-button'); cancel.type = 'button';
    ok.onclick = () => finish(ok); cancel.onclick = () => { pending = null; box.hidden = true; draw(loadWallet()); };
    actions.append(cancel, ok); box.append(actions);
    if (!q.ok) box.append(el('p', 'Saldo insuficiente nesta cantina. Ganhe créditos conhecendo as peças desta sala e fazendo o quiz.', 'canteen-missing'));
    box.scrollIntoView?.({block: 'nearest'}); ok.disabled ? cancel.focus() : ok.focus();
  }

  async function finish(button) {
    if (!pending || busy) return;
    busy = true; button.disabled = true; button.textContent = 'Registrando…';
    const {itemId, quantity, requestId} = pending;
    const r = await buy(itemId, quantity, requestId);
    busy = false;
    const box = $('canteen-confirm'); box.replaceChildren();
    if (!r.ok && r.reason !== 'duplicate') {
      box.append(el('p', r.reason === 'insufficient' ? 'Compra não realizada: saldo insuficiente.' : r.reason === 'network' ? 'Não foi possível falar com o servidor. Nada foi descontado; tente de novo.' : 'Compra não realizada.', 'canteen-missing'));
      pending = null; draw(loadWallet()); return;
    }
    pending = null;
    const receipt = r.receipt, item = menuItem(receipt.item), cur = currencyById(receipt.currency);
    box.append(el('h3', 'Recibo educativo'));
    const dl = el('dl');
    const row = (k, v) => { dl.append(el('dt', k), el('dd', v)); };
    row('Produto', item.info.name + ' × ' + receipt.quantity);
    row('Total', formatMoney(cur.id, receipt.total) + ' (valor ilustrativo)');
    row('Saldo depois', formatMoney(cur.id, receipt.balanceAfter));
    row('Data de referência', periodByRoom(receipt.room).refLabel + ' · ' + cur.name);
    box.append(dl, el('p', item.info.context), el('p', 'O item foi para o seu inventário. Nenhum dinheiro real foi usado.', 'canteen-virtual'));
    // O segundo clique de um duplo clique em "Confirmar" não aciona o botão que aparece no mesmo lugar.
    const shownAt = performance.now(), settled = () => performance.now() - shownAt > 400;
    const actions = el('div', undefined, 'canteen-actions');
    const holdBtn = el('button', 'Segurar na sala', 'secondary'); holdBtn.type = 'button';
    holdBtn.onclick = async () => { if (!settled()) return; const w = await hold(item.id); deps.onHeld(w.held, w.held ? menuItem(w.held).info : null); draw(w); };
    const done = el('button', 'Continuar', 'primary'); done.type = 'button';
    done.onclick = () => { if (!settled()) return; box.hidden = true; draw(loadWallet()); $('canteen-title').focus({preventScroll: true}); };
    actions.append(holdBtn, done); box.append(actions);
    done.focus();
    deps.toast?.('Compra registrada: ' + item.info.name + '. Recibo na cantina.');
    // Atualiza saldo, cardápio e inventário sem fechar o recibo.
    draw(loadWallet()); $('canteen-confirm').hidden = false;
  }

  function drawInventory(wallet) {
    const box = $('canteen-inventory'); box.replaceChildren();
    const entries = Object.entries(wallet.inventory).filter(([, n]) => n > 0);
    if (!entries.length) {
      box.append(el('p', 'Nenhum alimento ainda. Compre algo em qualquer cantina.'));
      if (deps.openInventory) { const all = el('button', '🎒 Ver reproduções, moedas e conquistas no Inventário Histórico', 'text-button'); all.type = 'button'; all.onclick = () => deps.openInventory(); box.append(all); }
      return;
    }
    const ul = el('ul');
    for (const [id, n] of entries) {
      const item = menuItem(id); if (!item) continue;
      const li = el('li'); li.append(el('span', item.info.name + ' × ' + n + ' · Sala ' + pad2(item.room) + ' (' + periodByRoom(item.room).refLabel + ')'));
      const b = el('button', wallet.held === id ? 'Guardar' : 'Segurar', 'text-button inline'); b.type = 'button';
      b.onclick = async () => { const w = await hold(wallet.held === id ? null : id); deps.onHeld(w.held, w.held ? menuItem(w.held).info : null); drawInventory(w); };
      li.append(document.createTextNode(' '), b); ul.append(li);
    }
    box.append(ul);
    if (deps.openInventory) { const all = el('button', '🎒 Abrir o Inventário Histórico', 'text-button'); all.type = 'button'; all.onclick = () => deps.openInventory(); box.append(all); }
  }

  function drawRules(cur) {
    const r = WALLET_RULES[room], box = $('canteen-rules'); box.replaceChildren();
    const ul = el('ul');
    ul.append(el('li', 'Saldo inicial desta cantina: ' + formatMoney(cur.id, r.initial) + '.'),
      el('li', 'Conhecer cada presidente desta sala (abrir a ficha): +' + formatMoney(cur.id, r.bust) + ', uma vez por ficha.'),
      el('li', 'Concluir o quiz desta sala: +' + formatMoney(cur.id, r.quiz) + ', uma vez.'),
      el('li', 'Acertar cada pergunta desta sala pela primeira vez: +' + formatMoney(cur.id, r.correct) + '.'),
      el('li', 'Repetir a ação ou recarregar a página não credita de novo. Comprar e acertar o quiz não são necessários para avançar entre as salas.'));
    box.append(ul);
  }

  function drawTimeline(period) {
    const box = $('canteen-timeline'); box.replaceChildren();
    const ol = el('ol', undefined, 'currency-timeline');
    for (const c of CURRENCIES) {
      const li = el('li', undefined, c.id === period.currency ? 'current' : '');
      li.append(el('strong', c.name + ' · ' + c.symbol), el('span', (c.start ? fmtDate(c.start) : 'período colonial') + ' – ' + (c.end ? fmtDate(c.end) : 'hoje')));
      if (c.conversion) li.append(el('small', c.conversion));
      if (c.id === period.currency) li.setAttribute('aria-current', 'true');
      ol.append(li);
    }
    box.append(ol);
    const src = el('p', 'Fonte: ', 'canteen-sources');
    src.append(link(SOURCES.bcbReformas.name + ' ↗', SOURCES.bcbReformas.url), document.createTextNode(' · '), link(SOURCES.senadoMoedas.name + ' ↗', SOURCES.senadoMoedas.url));
    box.append(src);
  }

  return {open, get room() { return room; }};
}
