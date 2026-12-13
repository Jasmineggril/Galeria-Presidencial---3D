import test from 'node:test';
import assert from 'node:assert/strict';
import {GUIDES, GUIDE_SOURCES, GUIDE_NOTICE, TOPICS, KIND_LABELS, guideByRoom, guideAnswer, sourcesFor, plainText, missionFor, presidentsAnswer} from '../dist/guides.js';
import {CATALOG, SPECIALS, ROOMS} from '../dist/catalog.js';
import {roomLayout, isWalkable, findPath, nearestInteractable, AVATAR_RADIUS, GUIDE} from '../dist/world.js';
import {guideParts} from '../dist/guide-model.js';

const textOf = id => CATALOG.find(p => p.id === id)?.narration ?? SPECIALS.find(s => s.id === id)?.summary;
const allSegments = g => [...g.greeting, ...TOPICS.flatMap(t => guideAnswer(g.room, t.id))];

test('há exatamente um guia por sala, nas seis salas do acervo', () => {
  assert.equal(GUIDES.length, 6);
  assert.deepEqual(GUIDES.map(g => g.room), ROOMS.map(r => r.id));
  assert.equal(new Set(GUIDES.map(g => g.id)).size, 6);
  for (const r of ROOMS) assert.equal(guideByRoom(r.id).room, r.id);
});

test('todo guia responde às sete opções de diálogo pedidas', () => {
  assert.deepEqual(TOPICS.map(t => t.label), [
    'Quem representa esta época?', 'O que aconteceu neste período?', 'Quais transformações marcaram esse momento histórico?',
    'Quais presidentes posso conhecer aqui?', 'O que devo observar nesta sala?', 'Você pode me explicar melhor este contexto?', 'Você tem alguma missão para mim?'
  ]);
  for (const g of GUIDES) for (const t of TOPICS) assert.ok(guideAnswer(g.room, t.id).length >= 2, g.id + ' → ' + t.id);
});

test('cada trecho tem um tipo conhecido e texto não vazio', () => {
  for (const g of GUIDES) for (const s of allSegments(g)) {
    assert.ok(KIND_LABELS[s.kind], g.id + ': tipo ' + s.kind);
    assert.ok(s.text && s.text.trim().length > 10, g.id + ': texto curto');
  }
});

test('fatos e simplificações sempre têm base; dramatização e ambientação não se passam por fonte', () => {
  for (const g of GUIDES) for (const s of allSegments(g)) {
    if (s.kind === 'fato' || s.kind === 'simplificacao') assert.ok(Array.isArray(s.basis) && s.basis.length, g.id + ': sem base → ' + s.text);
    else assert.ok(!s.basis || !s.basis.length, g.id + ': dramatização com base → ' + s.text);
  }
});

test('os trechos do acervo citados existem literalmente nas fichas (sem contradizer o acervo)', () => {
  let checked = 0;
  for (const g of GUIDES) for (const s of allSegments(g)) for (const b of s.basis || []) {
    if (b.source) { assert.ok(GUIDE_SOURCES[b.source], g.id + ': fonte desconhecida ' + b.source); continue; }
    const text = textOf(b.panel);
    assert.ok(text, g.id + ': ficha inexistente ' + b.panel);
    if (b.evidence) { assert.ok(text.includes(b.evidence), g.id + ': trecho não encontrado em ' + b.panel + ' → ' + b.evidence); checked++; }
  }
  assert.ok(checked >= 80, 'poucos trechos conferidos: ' + checked);
});

test('fontes oficiais têm endereço https/http, nome e situação de conferência', () => {
  for (const [key, s] of Object.entries(GUIDE_SOURCES)) {
    assert.match(s.url, /^https?:\/\//, key);
    assert.ok(s.name.length > 10, key);
    assert.ok(['lida', 'portal'].includes(s.checked), key);
  }
});

test('cada guia se apresenta como personagem educativa e não como pessoa histórica', () => {
  assert.match(GUIDE_NOTICE, /não uma pessoa histórica real/);
  for (const g of GUIDES) {
    assert.ok(g.greeting.every(s => s.kind === 'dramatizacao'));
    assert.match(plainText(g.greeting), /personagem educativa, não uma pessoa histórica real/, g.id);
    // Sem aspas de citação atribuídas a pessoas reais nas falas do guia.
    for (const s of allSegments(g)) assert.doesNotMatch(s.text, /\b(disse|declarou|afirmou)\b/i, g.id);
  }
});

test('falas apresentadas como guia não usam primeira pessoa de presidentes', () => {
  for (const g of GUIDES) for (const s of allSegments(g)) assert.doesNotMatch(s.text, /\bSou (Deodoro|Floriano|Getúlio|Juscelino|João|José|Fernando|Luiz|Dilma|Michel|Jair|Itamar|Emílio|Ernesto|Artur|Humberto)/, g.id);
});

test('a lista de presidentes vem do acervo e cobre a sala inteira', () => {
  for (const r of ROOMS) {
    const text = plainText(presidentsAnswer(r.id));
    const members = CATALOG.filter(p => p.room === r.id);
    for (const p of members) assert.ok(text.includes(p.name + ' (' + p.years + ')'), r.id + ': falta ' + p.name);
    assert.ok(text.includes(String(members.length)), r.id);
  }
  // Registros especiais aparecem como contexto, sem entrar na contagem.
  assert.match(plainText(presidentsAnswer(5)), /Junta Militar de 1969/);
  assert.match(plainText(presidentsAnswer(5)), /não entram na contagem/);
});

test('contagens citadas pelos guias conferem com o acervo', () => {
  assert.equal(CATALOG.filter(p => p.room === 2).length, 11);
  assert.match(plainText(guideAnswer(2, 'quem')), /onze presidentes/);
  const room5 = CATALOG.filter(p => p.room === 5);
  assert.equal(room5.length, 5);
  assert.ok(room5.every(p => p.isMilitary));
  assert.match(plainText(guideAnswer(5, 'quem')), /cinco generais/);
  assert.equal(CATALOG.filter(p => p.room === 3).length, 2);
});

test('as fontes de uma resposta incluem a ficha oficial de cada presidente citado', () => {
  const src = sourcesFor(guideAnswer(1, 'aconteceu'));
  assert.ok(src.some(s => s.panel === 'deodoro' && /^https:/.test(s.url)));
  assert.ok(src.some(s => s.type === 'documento' && /d0001/.test(s.url)));
  assert.equal(new Set(src.map(s => s.label)).size, src.length, 'fontes repetidas');
});

test('a missão sugerida é a mesma do passaporte e o guia não promete pontos', () => {
  for (const g of GUIDES) {
    const m = missionFor(g.room);
    assert.equal(m.id, 'mission:sala-' + g.room);
    assert.doesNotMatch(plainText(allSegments(g)), /\bpontos?\b/);
  }
});

test('a observação da sala distingue ambientação do museu de peças históricas', () => {
  for (const g of GUIDES) {
    const obs = guideAnswer(g.room, 'observar');
    assert.ok(obs.some(s => s.kind === 'museu' && /não é peça original|não retratos oficiais/.test(s.text)), g.id);
    assert.ok(obs.some(s => /cantina/i.test(s.text)), g.id);
  }
});

test('a aparência descreve roupas, objeto e peças do modelo 3D', () => {
  for (const g of GUIDES) {
    assert.ok(g.look.description.length > 40, g.id);
    assert.ok(g.look.garments.length >= 2, g.id);
    const parts = guideParts(g.look);
    assert.ok(parts.includes('aura') && parts.includes('anel de luz'), g.id);
    assert.ok(parts.some(p => p.startsWith('objeto:')), g.id);
  }
});

test('o guia fica em piso livre e não bloqueia corredor, portas, escada nem elevador', () => {
  for (const r of ROOMS) {
    const count = CATALOG.filter(p => p.room === r.id).length;
    const L = roomLayout({roomId: r.id, count});
    const g = L.guide;
    assert.ok(g, 'sala ' + r.id);
    assert.ok(Math.abs(g.x) - g.radius > 1.1 + AVATAR_RADIUS, 'passadeira central livre');
    for (const d of L.doors) if ((d.y ?? 0) === 0) assert.ok(Math.hypot(g.x - d.x, g.z - d.z) > 2.5, 'longe da porta ' + d.id);
    for (const s of L.stations) assert.ok(Math.hypot(g.x - s.view.x, g.z - s.view.z) > 1.2, 'ponto de vista do busto livre');
    assert.ok(Math.hypot(g.x - L.quiz.x, g.z - L.quiz.z) > 2, 'longe do quiz');
    for (const [name, s] of Object.entries(L.spawns)) if (s) assert.ok(Math.hypot(g.x - s.x, g.z - s.z) > 1.5, 'longe da chegada ' + name);
    // O visitante não atravessa o guia, mas continua chegando a todos os destinos.
    assert.equal(isWalkable(L, g.x, g.z), false);
    const open = new Set(['stairs']);
    const from = L.spawns.entry;
    const targets = [...L.stations.map(s => s.view), ...L.doors.filter(d => (d.y ?? 0) === 0).map(d => ({x: d.x, z: d.z + (d.facing === 0 ? 0.8 : -0.8)})), {x: L.quiz.x - 1.2, z: L.quiz.z}, {x: g.x - 1.1, z: g.z + 0.6}];
    for (const t of targets) assert.ok(findPath(L, from, t, open), 'sala ' + r.id + ': sem caminho até ' + JSON.stringify(t));
    if (L.spawns['elevator-up']) assert.ok(findPath(L, L.spawns['elevator-up'], L.stations[0].view, open), 'elevador → bustos');
  }
});

test('o guia é interagível de perto e olha para a entrada', () => {
  const L = roomLayout({roomId: 1, count: 2});
  const near = nearestInteractable(L, {x: GUIDE.x - 1.2, y: 0, z: GUIDE.z + 0.5}, Math.atan2(1, -0.4));
  assert.equal(near?.type, 'guide');
  // Visto de longe (na chegada) o guia não captura a interação.
  assert.notEqual(nearestInteractable(L, {x: 0, y: 0, z: 4}, 0)?.type, 'guide');
  // A frente do modelo (-z) aponta para a área da entrada.
  const fx = -Math.sin(L.guide.heading), fz = -Math.cos(L.guide.heading);
  assert.ok(fx < 0 && fz > 0);
});
