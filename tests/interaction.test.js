import test from 'node:test';
import assert from 'node:assert/strict';
import {interactionKeyAction, isNativeControl, INTERACT_CODES} from '../dist/input.js';
import {roomLayout, nearestInteractable, isWalkable, QUIZ_RADIUS} from '../dist/world.js';

const el = (tagName, extra = {}) => ({tagName, getAttribute: k => extra[k] ?? null, ...extra});
const key = (code, target, extra = {}) => ({code, target, repeat: false, ...extra});
const scene = {enabled: true, sceneFocused: true};

test('Espaço, Enter e E acionam uma única interação com a sala em foco', () => {
  const canvas = el('CANVAS');
  for (const code of ['Space', 'Enter', 'KeyE', 'NumpadEnter']) {
    assert.deepEqual(interactionKeyAction(key(code, canvas), scene), {interact: true, preventDefault: true}, code);
  }
  assert.deepEqual(INTERACT_CODES.sort(), ['Enter', 'KeyE', 'NumpadEnter', 'Space']);
});

test('repetição automática da tecla mantida não repete a interação', () => {
  const r = interactionKeyAction(key('Space', el('DIV'), {repeat: true}), scene);
  assert.equal(r.interact, false);
  assert.equal(r.preventDefault, true, 'Espaço mantido não rola a página durante o jogo');
});

test('teclas são ignoradas em campos de texto e formulários', () => {
  for (const t of [el('INPUT', {type: 'text'}), el('INPUT', {type: 'email'}), el('TEXTAREA'), el('SELECT'), el('DIV', {isContentEditable: true})]) {
    for (const code of ['Space', 'Enter', 'KeyE']) {
      assert.deepEqual(interactionKeyAction(key(code, t), {enabled: true, sceneFocused: false}), {interact: false, preventDefault: false}, t.tagName + ' ' + code);
    }
  }
});

test('Espaço e Enter em botões e links ficam com o navegador (sem acionamento duplicado)', () => {
  for (const t of [el('BUTTON'), el('A'), el('SUMMARY'), el('DIV', {role: 'button'}), el('DIV', {role: 'tab'})]) {
    assert.equal(isNativeControl(t), true);
    for (const code of ['Space', 'Enter']) {
      assert.deepEqual(interactionKeyAction(key(code, t), {enabled: true, sceneFocused: false}), {interact: false, preventDefault: false}, t.tagName + ' ' + code);
    }
  }
  assert.equal(isNativeControl(el('CANVAS')), false);
});

test('sem controle ativo (diálogo aberto, menu ou fora da visita) nada é capturado e o Espaço rola a página', () => {
  const body = el('BODY');
  assert.deepEqual(interactionKeyAction(key('Space', body), {enabled: false, sceneFocused: true}), {interact: false, preventDefault: false});
  assert.deepEqual(interactionKeyAction(key('Space', body), {enabled: true, blocked: true, sceneFocused: true}), {interact: false, preventDefault: false});
  assert.deepEqual(interactionKeyAction(key('Space', body, {ctrlKey: true}), scene), {interact: false, preventDefault: false});
  assert.deepEqual(interactionKeyAction(key('KeyW', body), scene), {interact: false, preventDefault: false});
});

test('cada sala tem um totem de quiz alcançável, fora do corredor e das chegadas', () => {
  const counts = [2, 10, 2, 9, 5, 8];
  counts.forEach((count, i) => {
    const L = roomLayout({roomId: i + 1, count});
    assert.ok(L.quiz, 'sala ' + (i + 1));
    assert.ok(L.obstacles.some(o => o.kind === 'quiz'));
    // O visitante consegue ficar ao lado do totem, e ele vira o objeto selecionado.
    const spot = {x: L.quiz.x - QUIZ_RADIUS - 0.9, y: 0, z: L.quiz.z};
    assert.ok(isWalkable(L, spot.x, spot.z, new Set()), 'ponto ao lado do totem');
    const near = nearestInteractable(L, spot, -Math.PI / 2);
    assert.equal(near?.type, 'quiz', 'sala ' + (i + 1));
    // Chegadas não ficam dentro do totem e não o selecionam de imediato.
    for (const s of Object.values(L.spawns).filter(Boolean)) {
      assert.ok(Math.hypot(s.x - L.quiz.x, s.z - L.quiz.z) > QUIZ_RADIUS + 0.6);
      assert.notEqual(nearestInteractable(L, {x: s.x, y: 0, z: s.z}, 0)?.type, 'quiz', 'chegada seleciona o quiz');
    }
    // O totem não é selecionado a partir do meio do corredor.
    assert.notEqual(nearestInteractable(L, {x: 0, y: 0, z: L.quiz.z}, 0)?.type, 'quiz');
  });
});

test('abrir o quiz pausa os controles e fechar restaura controles e foco', async () => {
  const {InputState, afterDialogClose} = await import('../dist/input.js');
  const input = new InputState();
  input.press('KeyW'); input.setJoystick(0.8, 0);
  assert.ok(input.active);
  // Abrir janela: controles desligados e entradas limpas (setMovement(false) + setJoystick(0,0)).
  input.setEnabled(false);
  assert.equal(input.active, false);
  assert.equal(input.press('KeyW'), false, 'teclas ignoradas com o quiz aberto');
  assert.deepEqual(input.axis(), {forward: 0, right: 0});
  // Fechar durante a visita: retoma e devolve o foco à sala.
  assert.deepEqual(afterDialogClose({entered: true}), {resume: true, focus: 'scene'});
  input.setEnabled(true);
  assert.equal(input.press('KeyW'), true);
  assert.equal(input.axis().forward, 1);
  // Outra janela ainda aberta ou troca de sala em andamento: não retoma.
  assert.deepEqual(afterDialogClose({entered: true, dialogOpen: true}), {resume: false, focus: null});
  assert.deepEqual(afterDialogClose({entered: true, travelling: true}), {resume: false, focus: null});
  // Fora da visita (menu ou acervo em texto): foco volta a quem abriu, sem ligar o movimento.
  assert.deepEqual(afterDialogClose({entered: false, openerConnected: true}), {resume: false, focus: 'opener'});
  assert.deepEqual(afterDialogClose({entered: false}), {resume: false, focus: null});
});

test('alvo fora do alcance, em outro nível ou atrás da parede não é selecionado', () => {
  const L = roomLayout({roomId: 2, count: 10});
  const st = L.stations[0];
  // Longe de tudo, no meio do corredor.
  assert.equal(nearestInteractable(L, {x: 0, y: 0, z: -8}, 0), null);
  // Dentro do alcance o busto é selecionado; logo além do alcance (2,3 m da borda do pedestal), não.
  const toward = Math.sign(-st.x), facing = toward > 0 ? -Math.PI / 2 : Math.PI / 2;
  assert.equal(nearestInteractable(L, {x: st.x + toward * 2.4, y: 0, z: st.z}, facing)?.index, st.index);
  const far = nearestInteractable(L, {x: st.x + toward * 3.1, y: 0, z: st.z}, facing);
  assert.ok(!(far?.type === 'station' && far.index === st.index), 'busto fora do alcance');
  // No patamar (nível de baixo), bustos e totem do salão não são selecionáveis.
  const below = {x: (L.stair.x0 + L.stair.x1) / 2, y: -1.5, z: L.landingZ0 + 2.3};
  const near = nearestInteractable(L, below, Math.PI);
  assert.ok(!near || near.type === 'door', 'só portas do patamar');
  // Do salão, a porta do patamar (um nível abaixo, atrás da parede do fundo) não é selecionada.
  const down = L.doors.find(d => d.kind === 'down');
  const top = nearestInteractable(L, {x: down.x, y: 0, z: L.zEnd + 0.4}, 0);
  assert.notEqual(top?.id, 'down');
});

test('com vários objetos próximos, a escolha é única e previsível', () => {
  const L = roomLayout({roomId: 3, count: 2});
  const pos = {x: -2.9, y: 0, z: 0};
  const a = nearestInteractable(L, pos, Math.PI / 2), b = nearestInteractable(L, pos, Math.PI / 2);
  assert.deepEqual(a, b);
  // Virar-se para o outro lado muda o alvo preferido para o que está à frente.
  const ahead = nearestInteractable(L, {x: 0, y: 0, z: 0}, Math.PI / 2), behind = nearestInteractable(L, {x: 0, y: 0, z: 0}, -Math.PI / 2);
  if (ahead && behind) assert.ok(ahead.x <= 0 && behind.x >= 0);
});

test('cantina alcançável em todas as salas, sem bloquear rotas, passagens nem chegadas', async () => {
  const {findPath} = await import('../dist/world.js');
  [2, 10, 2, 9, 5, 8].forEach((count, i) => {
    const L = roomLayout({roomId: i + 1, count});
    const c = L.canteen;
    const spot = {x: c.x + c.width / 2 + 0.6, y: 0, z: c.z};
    assert.ok(isWalkable(L, spot.x, spot.z, new Set()), 'sala ' + (i + 1) + ': ponto diante do balcão');
    assert.equal(nearestInteractable(L, spot, -Math.PI / 2)?.type, 'canteen', 'sala ' + (i + 1));
    // Da entrada, há caminho livre até cada busto, o totem, a cantina e as portas do fundo.
    const from = L.spawns.entry;
    const targets = [...L.stations.map(s => s.view), {x: L.quiz.x - 1.3, z: L.quiz.z}, spot, ...L.doors.filter(d => (d.y ?? 0) === 0).map(d => ({x: d.x, z: d.z + (d.facing === 0 ? 1 : -1)}))];
    for (const t of targets) assert.ok(findPath(L, from, t, new Set()), 'sala ' + (i + 1) + ': sem caminho até ' + JSON.stringify(t));
    // Chegadas não ficam dentro nem selecionam a cantina.
    for (const s of Object.values(L.spawns).filter(Boolean)) assert.notEqual(nearestInteractable(L, {x: s.x, y: 0, z: s.z}, 0)?.type, 'canteen');
    // O balcão fica longe da escada e do elevador.
    for (const d of L.doors) assert.ok(Math.hypot(d.x - c.x, d.z - c.z) > 4, 'sala ' + (i + 1) + ': cantina perto da passagem ' + d.id);
  });
});
