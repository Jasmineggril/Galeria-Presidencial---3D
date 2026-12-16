/** Inventário Histórico: itens colecionáveis, categorias, segurar e guarda-volumes.
 *
 * Módulo puro (sem DOM nem Three.js), testado em Node.
 *
 * De onde vêm os itens
 * - Nada aqui concede itens por conta própria. Cada colecionável é DERIVADO de
 *   algo que o museu já registra sem duplicar: o placar (ranking.js: objetos
 *   examinados, guias, quizzes, missões, conquistas, salas) e a carteira
 *   (wallet.js: compras na cantina). Para contas, o servidor valida os dois.
 *   Por isso um item não pode ser ganho duas vezes: ou a condição foi cumprida,
 *   ou não foi.
 * - Os objetos do acervo continuam nas vitrines. O visitante recebe uma
 *   REPRODUÇÃO DIGITAL ilustrativa, nunca a peça.
 * - Textos históricos reaproveitam conteúdo já fundamentado (objects.js,
 *   history-data.js, guides.js); este módulo não acrescenta fatos novos.
 *
 * O que muda aqui
 * - Só o lugar de cada item: com o visitante, na mão (segurando) ou no
 *   guarda-volumes. As quantidades nunca são criadas nem apagadas.
 */
import {OBJECTS, OBJECT_KINDS, OBJECT_NOTICE} from './objects.js';
import {CURRENCIES, PERIODS, PRODUCTS, menuItem} from './history-data.js';
import {GUIDES} from './guides.js';
import {ACHIEVEMENTS, normalizeScore} from './ranking.js';
import {INVESTIGATIONS} from './missions.js';
import {ROOMS} from './catalog.js';

export const COLLECTION_VERSION = 1;

/** Categorias, na ordem da interface. `equipped` é um filtro (o item na mão), não um tipo. */
export const CATEGORIES = Object.freeze([
  {id: 'alimentos', label: 'Alimentos e bebidas', icon: '☕'},
  {id: 'objetos', label: 'Objetos históricos', icon: '🏺'},
  {id: 'documentos', label: 'Documentos e reproduções', icon: '📜'},
  {id: 'moedas', label: 'Moedas históricas', icon: '🪙'},
  {id: 'lembrancas', label: 'Lembranças do museu', icon: '🎟️'},
  {id: 'conquistas', label: 'Conquistas e medalhas', icon: '🏅'},
  {id: 'equipados', label: 'Itens equipados', icon: '✋'}
]);

/** Estado de um item para a interface. */
export const STATES = Object.freeze({guardado: 'Guardado', equipado: 'Equipado (na mão)', armazenado: 'No guarda-volumes'});

/**
 * Formas que o avatar sabe segurar (avatar-model.js / held-models.js).
 * `grip`: 'cup' (vertical, pela alça), 'flat' (folha ou cartão na palma),
 * 'book' (volume apoiado), 'coin' (entre os dedos).
 */
export const HOLD_SHAPES = Object.freeze({
  cup: {grip: 'cup', size: [0.09, 0.11, 0.09]},
  glass: {grip: 'cup', size: [0.08, 0.13, 0.08]},
  bottle: {grip: 'cup', size: [0.07, 0.2, 0.07]},
  bowl: {grip: 'cup', size: [0.13, 0.07, 0.13]},
  sweet: {grip: 'cup', size: [0.12, 0.05, 0.12]},
  block: {grip: 'cup', size: [0.12, 0.05, 0.12]},
  icecream: {grip: 'cup', size: [0.08, 0.14, 0.08]},
  pudding: {grip: 'cup', size: [0.12, 0.06, 0.12]},
  sheet: {grip: 'flat', size: [0.21, 0.003, 0.29]},
  ballot: {grip: 'flat', size: [0.16, 0.01, 0.11]},
  map: {grip: 'flat', size: [0.3, 0.003, 0.22]},
  blueprint: {grip: 'flat', size: [0.3, 0.003, 0.22]},
  banknote: {grip: 'flat', size: [0.16, 0.002, 0.07]},
  card: {grip: 'flat', size: [0.09, 0.002, 0.055]},
  ticket: {grip: 'flat', size: [0.12, 0.002, 0.05]},
  book: {grip: 'book', size: [0.16, 0.04, 0.22]},
  coin: {grip: 'coin', size: [0.03, 0.004, 0.03]},
  medal: {grip: 'coin', size: [0.05, 0.006, 0.05]}
});

const pad2 = n => String(n).padStart(2, '0');
const roomTitle = room => ROOMS.find(r => r.id === room)?.title || '';
const roomYears = room => ROOMS.find(r => r.id === room)?.years || '';

/* ------------------------------------------------------------------ catálogo */
/** Reprodução de cada objeto das vitrines. A máquina de escrever não cabe na mão. */
const OBJECT_CATEGORY = {documento: 'documentos', livro: 'documentos', mapa: 'documentos', planta: 'documentos', cedula: 'documentos', maquina: 'objetos', dinheiro: 'moedas', carta: 'documentos'};
const OBJECT_SHAPE = {documento: 'sheet', livro: 'book', mapa: 'map', planta: 'blueprint', cedula: 'ballot', maquina: null, dinheiro: 'banknote', carta: 'sheet'};

function reproductions() {
  return OBJECTS.map(o => ({
    id: 'repro:' + o.id, category: OBJECT_CATEGORY[o.kind] || 'objetos', room: o.room,
    name: 'Reprodução digital: ' + o.title,
    period: roomTitle(o.room) + ' · ' + o.date,
    description: o.look,
    origin: 'Recebida ao examinar a vitrine "' + o.title + '" na Sala ' + pad2(o.room) + '.',
    context: OBJECT_NOTICE + ' A peça continua exposta; a reprodução é um registro da sua visita.',
    shape: OBJECT_SHAPE[o.kind] || null, kindLabel: OBJECT_KINDS[o.kind]?.label || 'Objeto',
    objectId: o.id, sources: o.sources,
    earned: s => s.objects[o.id] || null
  }));
}

/** Ficha ilustrativa de cada moeda usada nas cantinas (desenho do museu, não a moeda real). */
function currencyCards() {
  const used = new Map();
  for (const p of PERIODS) if (!used.has(p.currency)) used.set(p.currency, []);
  for (const p of PERIODS) used.get(p.currency).push(p.room);
  return [...used].map(([currency, rooms]) => {
    const c = CURRENCIES.find(x => x.id === currency);
    const span = (c.start ? c.start.slice(0, 4) : 'Império') + '–' + (c.end ? c.end.slice(0, 4) : 'hoje');
    return {
      id: 'moeda:' + currency, category: 'moedas', room: rooms[0], rooms,
      name: 'Ficha da moeda: ' + c.name + ' (' + c.symbol + ')',
      period: 'Em circulação de ' + span,
      description: 'Ficha ilustrativa desenhada pelo museu com o nome e o símbolo da moeda. Não reproduz moedas ou cédulas verdadeiras.',
      origin: 'Recebida na primeira compra na cantina da Sala ' + rooms.map(pad2).join(' ou da Sala ') + ', que usa ' + c.unitName + '.',
      context: [c.conversion, c.note].filter(Boolean).join(' '),
      shape: 'coin', currency, sources: c.sources,
      earned: (s, w) => firstPurchase(w, p => p.currency === currency)
    };
  });
}
function firstPurchase(wallet, test) {
  let at = null;
  for (const r of Object.values(wallet?.purchases || {})) if (test(r) && (!at || r.at < at)) at = r.at;
  return at;
}

function guideCards() {
  return GUIDES.map(g => ({
    id: 'cartao:' + g.id, category: 'lembrancas', room: g.room,
    name: 'Cartão do guia: ' + g.short.replace(/^(O|A) /, '').replace(/^./, m => m.toUpperCase()),
    period: roomTitle(g.room) + ' · ' + roomYears(g.room),
    description: 'Cartão de visita do museu com o perfil do guia: ' + g.role + '.',
    origin: 'Recebido ao conversar com o guia da Sala ' + pad2(g.room) + '.',
    context: g.profile + ' O guia é uma personagem educativa, não uma pessoa histórica real.',
    shape: 'card', sources: [],
    earned: s => s.guides[g.room] || null
  }));
}

function museumTicket() {
  return {
    id: 'lembranca:ingresso', category: 'lembrancas', room: 1,
    name: 'Ingresso da Galeria Presidencial', period: 'Sua visita',
    description: 'Ingresso comemorativo do museu virtual.',
    origin: 'Recebido ao entrar na primeira sala.',
    context: 'Lembrança da própria visita; não representa um documento histórico.',
    shape: 'ticket', sources: [],
    earned: s => Object.values(s.rooms).sort()[0] || null
  };
}

function quizMedals() {
  return ROOMS.map(r => ({
    id: 'medalha:quiz-sala-' + r.id, category: 'conquistas', room: r.id,
    name: 'Medalha do quiz: ' + r.title, period: r.years,
    description: 'Medalha do museu por concluir o quiz da Sala ' + pad2(r.id) + '.',
    origin: 'Recebida ao concluir o quiz da sala (uma vez por visitante).',
    context: 'Reconhece a participação no quiz; o aproveitamento aparece no passaporte.',
    shape: 'medal', sources: [],
    earned: s => s.quizzes['sala-' + r.id]?.lastAt || (s.awards['quiz:sala-' + r.id]?.at) || null
  }));
}

function investigationBadges() {
  return INVESTIGATIONS.map(m => ({
    id: 'insignia:' + m.id, category: 'conquistas', room: m.room,
    name: 'Insígnia: ' + m.title, period: roomTitle(m.room),
    description: 'Insígnia do museu por concluir todas as etapas da missão de investigação.',
    origin: 'Recebida ao concluir a missão "' + m.title + '".',
    context: m.goal, shape: 'medal', sources: [],
    earned: s => s.awards['investigation:' + m.id]?.at || null
  }));
}

function achievementMedals() {
  return ACHIEVEMENTS.map(a => ({
    id: 'conquista:' + a.id, category: 'conquistas', room: null,
    name: a.icon + ' ' + a.title, period: 'Conquista do passaporte',
    description: a.description, origin: 'Liberada no passaporte histórico.',
    context: 'Conquista da sua visita, calculada pelas mesmas regras do ranking.',
    shape: 'medal', sources: [],
    earned: s => a.test(s) ? (latestAward(s) || 'sim') : null
  }));
}
function latestAward(s) { let at = null; for (const a of Object.values(s.awards)) if (!at || a.at > at) at = a.at; return at; }

/** Alimentos comprados nas cantinas (a quantidade vem da carteira). */
function foodItems() {
  const list = [];
  for (const p of PERIODS) {
    for (const product of Object.keys(PRODUCTS)) {
      const m = menuItem(p.room + ':' + product); if (!m) continue;
      list.push({
        id: 'food:' + m.id, category: 'alimentos', room: p.room, food: m.id,
        name: m.info.name + ' · Sala ' + pad2(p.room), period: roomTitle(p.room) + ' · cantina de ' + p.refLabel,
        description: m.info.description, origin: 'Comprado na cantina da Sala ' + pad2(p.room) + ' com o saldo educativo.',
        context: m.info.context, shape: m.info.icon, sources: m.info.sources
      });
    }
  }
  return list;
}

export const COLLECTIBLES = Object.freeze([
  ...foodItems(), ...reproductions(), ...currencyCards(), ...guideCards(), museumTicket(),
  ...quizMedals(), ...investigationBadges(), ...achievementMedals()
]);
export const collectibleById = id => COLLECTIBLES.find(c => c.id === id) || null;
export const isHoldable = item => !!item && !!HOLD_SHAPES[item.shape];

/* ------------------------------------------------------------------ estado */
/** Estado próprio do inventário: só o item na mão e o guarda-volumes. */
export function normalizeCollection(input) {
  const c = input && typeof input === 'object' ? input : {};
  const locker = {};
  for (const [id, n] of Object.entries(c.locker || {})) if (collectibleById(id) && Number.isSafeInteger(n) && n > 0) locker[id] = n;
  return {version: COLLECTION_VERSION, held: typeof c.held === 'string' && collectibleById(c.held) ? c.held : null, locker};
}

/** Quantidade total que o visitante possui (com ele, na mão ou no guarda-volumes). */
export function ownedQuantity(item, {score, wallet} = {}) {
  if (!item) return 0;
  if (item.category === 'alimentos') { const n = wallet?.inventory?.[item.food]; return Number.isSafeInteger(n) && n > 0 ? n : 0; }
  return item.earned(normalizeScore(score), wallet || {}) ? 1 : 0;
}
function acquiredAt(item, {score, wallet}) {
  if (item.category === 'alimentos') return firstPurchase(wallet, r => r.item === item.food);
  const at = item.earned(normalizeScore(score), wallet || {});
  return typeof at === 'string' && at !== 'sim' ? at : null;
}

/**
 * Lista do inventário: cada item possuído com quantidades por lugar e estado.
 * `carried` = com o visitante (inclui o que está na mão); `stored` = no guarda-volumes.
 */
export function inventoryView({score, wallet, collection} = {}) {
  const c = reconcile({score, wallet, collection});
  const out = [];
  for (const item of COLLECTIBLES) {
    const owned = ownedQuantity(item, {score, wallet});
    if (!owned) continue;
    const stored = c.locker[item.id] || 0, carried = owned - stored, held = c.held === item.id;
    out.push({item, owned, carried, stored, held, holdable: isHoldable(item),
      state: held ? 'equipado' : carried > 0 ? 'guardado' : 'armazenado', acquiredAt: acquiredAt(item, {score, wallet})});
  }
  return out;
}

/** Corrige o estado quando a posse muda (ex.: carteira sincronizada de outro aparelho). */
export function reconcile({score, wallet, collection} = {}) {
  const c = normalizeCollection(collection);
  for (const [id, n] of Object.entries(c.locker)) {
    const owned = ownedQuantity(collectibleById(id), {score, wallet});
    if (owned <= 0) delete c.locker[id]; else if (n > owned) c.locker[id] = owned;
  }
  if (c.held) {
    const item = collectibleById(c.held), owned = ownedQuantity(item, {score, wallet});
    if (!isHoldable(item) || owned - (c.locker[c.held] || 0) <= 0) c.held = null;
  }
  return c;
}

/** Filtro da grade: categoria (ou 'equipados'), sala e busca por nome. */
export function filterView(view, {category = 'todos', room = 'todas', query = ''} = {}) {
  const q = String(query).trim().toLowerCase();
  return view.filter(v => (category === 'todos' || (category === 'equipados' ? v.held : v.item.category === category))
    && (room === 'todas' || v.item.room === Number(room) || (v.item.rooms || []).includes(Number(room)))
    && (!q || v.item.name.toLowerCase().includes(q)));
}

/* ------------------------------------------------------------------ ações */
const fail = (reason, collection) => ({ok: false, reason, collection});

/** Segurar: só um item por vez, que precisa estar com o visitante e caber na mão. */
export function hold(ctx, id) {
  const c = reconcile(ctx), item = collectibleById(id);
  if (!item) return fail('invalid', c);
  if (!isHoldable(item)) return fail('not-holdable', c);
  const owned = ownedQuantity(item, ctx), carried = owned - (c.locker[id] || 0);
  if (carried <= 0) return fail(owned ? 'in-locker' : 'not-owned', c);
  return {ok: true, collection: {...c, held: id}, previous: c.held};
}
/** Guardar (na bolsa ou no bolso): tira o item da mão; ele continua com o visitante. */
export function stow(ctx) {
  const c = reconcile(ctx);
  if (!c.held) return fail('nothing-held', c);
  return {ok: true, collection: {...c, held: null}, previous: c.held};
}
/** Deixa `quantity` unidades no guarda-volumes. Se era o item da mão, ele é guardado antes. */
export function deposit(ctx, id, quantity = 1) {
  const c = reconcile(ctx), item = collectibleById(id);
  if (!item) return fail('invalid', c);
  if (!Number.isSafeInteger(quantity) || quantity < 1) return fail('quantity', c);
  const owned = ownedQuantity(item, ctx), stored = c.locker[id] || 0;
  if (owned - stored < quantity) return fail(owned ? 'quantity' : 'not-owned', c);
  const locker = {...c.locker, [id]: stored + quantity};
  const held = c.held === id && owned - locker[id] <= 0 ? null : c.held;
  return {ok: true, collection: {...c, locker, held}, stowedHeld: c.held === id && !held};
}
/** Retira `quantity` unidades do guarda-volumes. */
export function withdraw(ctx, id, quantity = 1) {
  const c = reconcile(ctx);
  if (!collectibleById(id)) return fail('invalid', c);
  if (!Number.isSafeInteger(quantity) || quantity < 1) return fail('quantity', c);
  const stored = c.locker[id] || 0;
  if (stored < quantity) return fail('quantity', c);
  const locker = {...c.locker};
  if (stored === quantity) delete locker[id]; else locker[id] = stored - quantity;
  return {ok: true, collection: {...c, locker}};
}

/** Mensagem curta para cada motivo de recusa. */
export const REASONS = Object.freeze({
  invalid: 'Item desconhecido.',
  'not-holdable': 'Este item é grande demais para segurar. Você pode examiná-lo.',
  'not-owned': 'Você ainda não tem este item.',
  'in-locker': 'Este item está no guarda-volumes. Retire-o antes de segurar.',
  'nothing-held': 'Você não está segurando nenhum item.',
  quantity: 'Quantidade indisponível.'
});

/** Dica de como obter cada categoria, para a grade vazia. */
export const HOW_TO_GET = Object.freeze({
  alimentos: 'Compre na cantina de qualquer sala.',
  objetos: 'Examine as vitrines das salas.',
  documentos: 'Examine as vitrines das salas para receber reproduções digitais.',
  moedas: 'Faça a primeira compra na cantina de cada período, ou examine a vitrine do real na Sala 06.',
  lembrancas: 'Entre no museu e converse com os guias das salas.',
  conquistas: 'Conclua quizzes, missões de investigação e conquistas do passaporte.',
  equipados: 'Escolha um item e toque em "Segurar".'
});

/** Itens que a sala oferece e como obtê-los (para a ficha da sala e o diário). */
export function roomCollectibles(room) {
  return COLLECTIBLES.filter(c => c.category !== 'alimentos' && (c.room === Number(room) || (c.rooms || []).includes(Number(room))));
}

