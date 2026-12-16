// Regressão das janelas (pop-ups), da responsividade e da trava de acionamento.
// Os problemas cobertos aqui foram medidos no navegador em 12/2026; veja
// docs/melhorias-interface-2026-12.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createInteractionLock } from '../dist/input.js';

const dist = new URL('../dist/', import.meta.url);
// Quebras de linha normalizadas: o Git pode gravar CRLF no Windows.
const read = f => fs.readFileSync(new URL(f, dist), 'utf8').replace(/\r\n/g, '\n');
const css = read('museum.css');
const html = read('index.html');
const museum = read('museum.js');
const scene = read('scene.js');

test('trava de acionamento: um gesto, uma ação; libera depois da janela de tempo', () => {
  let t = 1000;
  const claim = createInteractionLock(300, () => t);
  assert.equal(claim(), true, 'primeiro pedido passa');
  t += 5; assert.equal(claim(), false, 'tecla + clique quase juntos: o segundo é ignorado');
  t += 200; assert.equal(claim(), false, 'ainda dentro dos 300 ms');
  t += 100; assert.equal(claim(), true, 'depois da janela, aceita de novo');
});

test('clique/toque nos objetos 3D e a tecla de interação usam a mesma trava', () => {
  assert.match(scene, /const claimInteraction = createInteractionLock\(300\)/);
  assert.match(scene, /function onSelect\(el, fn\)[^\n]*if \(!claimInteraction\(\)\) return;/);
  assert.match(scene, /export function interact\(\)[\s\S]{0,200}if \(!claimInteraction\(\)\) return false;/);
});

test('bancos e portas ganham destaque visual por proximidade e por cursor', () => {
  assert.match(scene, /near\.type === 'bench'\) state\.benchSeats\[near\.index\]\?\.setAttribute\('material', 'emissive'/);
  assert.match(scene, /state\.doorHits\.get\(near\.id\)\?\.setAttribute\('material', 'opacity'/);
  assert.match(scene, /hoverHighlight\(seatEl, \{type: 'bench'/);
  assert.match(scene, /hoverHighlight\(hit, \{type: 'door'/);
});

test('toda janela é <dialog> com título ligado e cabeçalho fixo com × "Fechar janela" de 44 px', () => {
  const dialogs = [...html.matchAll(/<dialog id="([^"]+)"[^>]*aria-labelledby="([^"]+)"[^>]*>([\s\S]*?)<\/dialog>/g)];
  assert.equal(dialogs.length, 11);
  for (const [, id, label, body] of dialogs) {
    assert.ok(html.includes(`id="${label}"`), `${id}: título ${label} existe`);
    assert.match(body, /^<div class="dialog-head"><span class="dialog-kind" aria-hidden="true">[^<]+<\/span><button class="close-dialog" data-close aria-label="Fechar janela" title="Fechar \(Esc\)" type="button">×<\/button><\/div>/,
      `${id}: começa pelo cabeçalho com o ×`);
  }
  assert.match(css, /\.dialog-head,\.panel-head\{position:sticky;top:0;z-index:6/);
  assert.match(css, /\.dialog-head \.close-dialog,\.panel-head \.close-dialog,\.onboarding \.panel-head \.close-dialog\{position:static;flex:none;display:grid;place-items:center;width:44px;height:44px;min-width:44px;min-height:44px/);
  assert.match(css, /dialog\.detail-dialog>\.dialog-head\{grid-column:1\/-1/, 'na ficha em grade, o cabeçalho ocupa todas as colunas');
  assert.match(css, /scroll-padding-block:72px 24px/, 'Tab não esconde o item focado sob o cabeçalho fixo');
});

test('janela de informações tem rodapé "Fechar" fixo e a margem de rolagem o respeita', () => {
  assert.match(html, /<div id="info-content"><\/div><div class="dialog-footer"><button class="text-button" data-close type="button">Fechar<\/button><\/div><\/dialog>/);
  assert.match(css, /\.info-dialog \.dialog-footer\{position:sticky;bottom:0/);
  assert.match(css, /:root dialog\[open\]:has\(\.quiz-actions\),:root dialog\[open\]:has\(\.dialog-footer\)\{scroll-padding-block-end:104px\}/,
    'item focado por Tab não fica escondido atrás do rodapé fixo');
});

test('em telas grandes a altura máxima desconta o zoom: a janela não passa da tela', () => {
  assert.match(css, /@media \(min-width:1600px\) and \(min-height:860px\)\{:root\{--dz:1\.15\}\}/);
  assert.match(css, /@media \(min-width:2400px\) and \(min-height:1300px\)\{:root\{--dz:1\.6\}\}/);
  assert.match(css, /max-height:calc\(\(100dvh - 2 \* var\(--dlg-gap\) - env\(safe-area-inset-top\) - env\(safe-area-inset-bottom\)\) \/ var\(--dz\)\)/);
  // O zoom das peças da interface usa as mesmas faixas (largura E altura).
  assert.ok(!/@media \(min-width:1600px\)\{/.test(css), 'zoom de 1.15 não pode depender só da largura');
  assert.ok(!/@media \(min-width:2400px\)\{/.test(css), 'zoom de 1.6 não pode depender só da largura (ultrawide 2560×1080)');
});

test('celular: painel inferior com alça no cabeçalho; menos movimento desliga animação', () => {
  assert.match(css, /@media \(max-width:600px\) and \(min-height:480px\)\{\n :root dialog\[open\]\{inset:auto 0 0 0;margin:0;width:100%/);
  assert.match(css, /\.dialog-head::before\{content:"";position:absolute;top:6px/);
  assert.ok(!/dialog\[open\]>\.close-dialog\{position:sticky/.test(css), 'sem o × flutuante antigo: o cabeçalho cuida disso');
  assert.match(css, /@media \(prefers-reduced-motion:reduce\)\{dialog\[open\]\{animation:none\}\}/);
});

test('HUD: ajuda com × no topo, Esc e foco; menu "Mais opções" recolhível; botões de 44 px', () => {
  assert.match(html, /<aside class="onboarding" id="onboarding" hidden role="region" aria-labelledby="onboarding-title" tabindex="-1"><div class="panel-head">[^]*?<button id="close-onboarding" class="close-dialog" aria-label="Fechar janela"/);
  assert.match(html, /<button id="help-button" class="tool-button hud-button" type="button" aria-expanded="false" aria-controls="onboarding"[^>]*>[^]*?<span class="hud-label">Ajuda<\/span><\/button>/);
  // Menu do museu: rótulo visível e painel com título e × no topo.
  assert.match(html, /<button id="more-button" class="tool-button hud-button" aria-expanded="false" aria-controls="scene-more"[^>]*>[^]*?<span class="hud-label">Menu<\/span><\/button><div id="scene-more" class="scene-more hud-panel" role="group" aria-labelledby="scene-more-title"><div class="menu-head"><span class="menu-title" id="scene-more-title">Menu do museu<\/span><button type="button" class="menu-close" id="scene-more-close" aria-label="Fechar menu do museu"/);
  assert.match(html, /<div id="rooms-menu" class="rooms-menu hud-panel" role="group" aria-labelledby="rooms-menu-title"><div class="menu-head"><span class="menu-title" id="rooms-menu-title">Ir para outra sala<\/span><button type="button" class="menu-close" id="rooms-menu-close" aria-label="Fechar lista de salas"/);
  assert.match(museum, /\$\('scene-more-close'\)\.onclick=\(\)=>\{setMore\(false\);\$\('more-button'\)\.focus/, '× do menu fecha e devolve o foco');
  assert.match(museum, /\$\('rooms-menu-close'\)\.onclick=\(\)=>\{setRoomsMenu\(false\);\$\('hud-rooms'\)\.focus/, '× das salas fecha e devolve o foco');
  assert.match(museum, /function applyHudLayout\(\)\{[^\n]*placeHudButtons\(true\)/, 'barra completa passa sozinha ao modo compacto quando não cabe');
  assert.match(css, /\.hud-panel \.menu-head\{position:sticky;top:0/, 'título e × ficam no topo ao rolar');
  assert.match(css, /\.hud-panel \.menu-close\{[^}]*width:44px;height:44px/, '× com 44 px');
  assert.match(museum, /document\.addEventListener\('keydown',e=>\{if\(e\.key!=='Escape'\|\|document\.querySelector\('dialog\[open\]'\)\)return;\n const id=ui\.escape\(\);/);
  assert.match(museum, /function setHelp\(open,\{returnFocus=true\}=\{\}\)/);
  assert.match(museum, /new MutationObserver\(\(\)=>\{const open=!\$\('onboarding'\)\.hidden;\$\('help-button'\)\.setAttribute\('aria-expanded'/);
  assert.match(css, /\.gallery:has\(#onboarding:not\(\[hidden\]\)\) \.view-caption/, 'ajuda aberta não fica sobre a legenda');
  assert.match(css, /@media \(pointer:coarse\),\(max-width:700px\)\{\.gallery \.onboarding\{max-height:calc\(100% - 64px - 156px\)\}\}/, 'ajuda termina acima do joystick');
  assert.match(css, /\.scene-tools \.tool-button\{min-width:44px;min-height:44px\}/);
  assert.match(css, /\.mobile-move #prev-view,\.mobile-move #next-view\{min-width:44px;min-height:44px\}/);
});

test('fechar janela devolve o foco ao botão que a abriu; aberta pela cena, volta à cena', async () => {
  const { afterDialogClose } = await import('../dist/input.js');
  assert.deepEqual(afterDialogClose({ entered: true, openerConnected: true, openerOutsideScene: true }), { resume: true, focus: 'opener' });
  assert.deepEqual(afterDialogClose({ entered: true, openerConnected: true, openerOutsideScene: false }), { resume: true, focus: 'scene' });
  assert.deepEqual(afterDialogClose({ entered: true }), { resume: true, focus: 'scene' });
});

test('fundo travado com janela aberta e aviso (toast) acima das janelas', () => {
  assert.match(css, /html:has\(dialog\[open\]\)\{overflow:hidden\}/);
  assert.match(html, /<div id="toast" class="toast" role="status" popover="manual" hidden>/);
  assert.match(museum, /function toast\(text\)\{notices\.push\(text\);\}/, 'avisos passam pela fila central');
  assert.match(museum, /function showToast\(text\)\{[^\n]*showPopover/);
});

test('abrir janela: fecha a anterior, volta ao topo e o teclado virtual não esconde o campo', () => {
  assert.match(museum, /document\.querySelectorAll\('dialog\[open\]'\)\.forEach\(x=>\{if\(x!==d\)x\.close\(\);\}\)/);
  assert.match(museum, /if\(!d\.open\)\{d\.showModal\(\);d\.scrollTop=0;\}/);
  assert.match(museum, /addEventListener\('focusin'[^\n]*scrollIntoView\(\{block:'center'/);
  assert.match(html, /<meta name="viewport" content="[^"]*interactive-widget=resizes-content/);
});

test('entrar no museu rola a página até a galeria 3D, respeitando o movimento reduzido', () => {
  assert.match(museum, /\$\('enter-button'\)\.onclick=\(\)=>\{startVisit\(\);if\(entered&&!mode2d\)revealGallery\(\);\};/);
  assert.match(museum, /function revealGallery\(\)\{[^\n]*if\(r\.top>=0&&r\.bottom<=innerHeight\)return;/, 'não rola quando a galeria já está inteira na tela');
  assert.match(museum, /function revealGallery\(\)\{[^\n]*behavior:reducedMotion\?'auto':'smooth'/);
});

test('nomes acessíveis incluem o texto visível e o HUD do celular cabe numa linha', () => {
  assert.doesNotMatch(museum, /setAttribute\('aria-label','Sala '\+r\.id/, 'botões de sala usam o texto visível como nome');
  assert.doesNotMatch(museum, /setAttribute\('aria-label','Conhecer '\+p\.name\)/);
  assert.match(museum, /read\.append\(el\('span',' — '\+p\.name,'visually-hidden'\)\)/);
  assert.match(museum, /const HUD_ORDER=\['hud-passport'/);
  assert.match(museum, /inMenu=simple&&\(b\.hasAttribute\('data-secondary'\)\|\|narrowHud\.matches\)/);
});

test('auditoria 15/12: foco volta ao Menu, oferta de desempenho espera a janela fechar e nomes batem com o texto', () => {
  assert.match(museum, /function focusBack\(id\)\{[^\n]*closest\('#scene-more'\)\)t=\$\('more-button'\)/);
  assert.match(museum, /if\(d\._opener&&d\._opener\.checkVisibility&&!d\._opener\.checkVisibility\(\)&&d\._opener\.closest\('#scene-more'\)\)d\._opener=\$\('more-button'\)/);
  assert.match(museum, /if\(document\.querySelector\('dialog\[open\]'\)\)\{pendingOffer=d;return;\}/, 'a oferta não substitui uma janela aberta');
  assert.match(museum, /if\(pendingOffer&&!document\.querySelector\('dialog\[open\]'\)\)/);
  assert.match(museum, /setAttribute\('aria-label',\$\('camera-cycle'\)\.textContent\+' — câmera: '/);
  assert.match(html, /<button id="camera-cycle" aria-label="CÂM — trocar modo de câmera">CÂM/);
});

test('0.18: cartão de transição com identidade de cada época e ambientação do museu', () => {
  assert.match(html, /<small id="veil-note"><\/small><span class="veil-motif" id="veil-motif"><\/span>/);
  assert.match(museum, /veil\.dataset\.era=String\(to\);\$\('veil-motif'\)\.textContent='Ambientação do museu: '\+periodByRoom\(to\)\.motif\.toLowerCase\(\);/);
  assert.match(museum, /\+transitionText\(from\.id,to\):r\.description;\}/, 'sem sala de origem, o cartão mostra o contexto da sala');
  const css = read('museum.css');
  for (let n = 1; n <= 6; n++) assert.match(css, new RegExp('\\.transition-veil\\[data-era="' + n + '"\\]\\{--era-a:#[0-9a-f]{6};--era-b:#[0-9a-f]{6};--era-line:#[0-9a-f]{6}\\}'), 'era ' + n);
});

test('0.18: HUD cabe numa linha em 320 px e o inventário não rola para o lado', () => {
  const css = read('museum.css');
  assert.match(css, /@media \(max-width:359px\) and \(pointer:coarse\)\{html:not\(\.gamepad\) \.scene-tools \.camera-modes\{display:none\}\}/);
  assert.match(html, /<button id="camera-cycle"/, 'o botão de câmera junto ao joystick continua disponível');
  assert.match(css, /\.inventory-tab\{position:relative\}/);
});
