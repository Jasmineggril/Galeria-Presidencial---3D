// Modos de experiência (Automático, Completo 3D, Leve 3D e 2D acessível):
// detecção de capacidade, decisões do modo Automático com folga e consentimento,
// prioridade do modo manual, recuperação de falhas e fiação das mudanças no
// museu, na cena, nas configurações e no CSS.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  EXPERIENCE_MODES, RENDER_LEVELS, DEFAULT_MODE, MODE_LABELS, LEVEL_LABELS,
  normalizeMode, normalizeLevel, detectCapabilities, initialLevel,
  createQualityManager, DEFAULT_THRESHOLDS
} from '../dist/quality.js';
import {normalizePrefs, DEFAULT_PREFS, PREF_OPTIONS} from '../dist/prefs.js';

const html = fs.readFileSync(new URL('../dist/index.html', import.meta.url), 'utf8');
const museum = fs.readFileSync(new URL('../dist/museum.js', import.meta.url), 'utf8');
const scene = fs.readFileSync(new URL('../dist/scene.js', import.meta.url), 'utf8');
const css = fs.readFileSync(new URL('../dist/museum.css', import.meta.url), 'utf8');
const qualitySrc = fs.readFileSync(new URL('../dist/quality.js', import.meta.url), 'utf8');

/* ---------------- utilitários de medição simulada (relógio injetado) */
/** Alimenta `windows` janelas de 2 s no FPS pedido e devolve as decisões. */
function feed(qm, fps, windows, t) {
  const dt = 1000 / fps, out = [];
  for (let w = 0; w < windows; w++) {
    for (let i = 0; i < Math.round(fps * 2); i++) { t += dt; const d = qm.frame(t); if (d) out.push(d); }
  }
  return {out, t};
}
function autoManager(caps = {}, clock = {t: 0}) {
  return createQualityManager({mode: 'auto', caps, now: () => clock.t});
}

/* ---------------- 1. rótulos e validação */
test('quatro modos, três níveis e rótulos em português', () => {
  assert.deepEqual([...EXPERIENCE_MODES], ['auto', 'full', 'light', '2d']);
  assert.deepEqual([...RENDER_LEVELS], ['full', 'light', '2d']);
  assert.equal(DEFAULT_MODE, 'auto');
  for (const m of EXPERIENCE_MODES) assert.equal(normalizeMode(m), m);
  for (const l of RENDER_LEVELS) assert.equal(normalizeLevel(l), l);
  assert.equal(normalizeMode('potato'), 'auto');
  assert.equal(normalizeMode(undefined), 'auto');
  assert.equal(normalizeLevel('ultra'), 'full');
  assert.equal(MODE_LABELS['2d'], '2D acessível');
  assert.equal(LEVEL_LABELS.light, 'Leve');
});

test('a preferência padrão é o modo Automático e valores inválidos voltam ao padrão', () => {
  assert.equal(DEFAULT_PREFS.mode, 'auto');
  assert.deepEqual([...PREF_OPTIONS.mode], ['auto', 'full', 'light', '2d']);
  assert.equal(normalizePrefs({}).mode, 'auto');
  assert.equal(normalizePrefs({mode: 'light'}).mode, 'light');
  assert.equal(normalizePrefs({mode: 'ultra'}).mode, 'auto');
  assert.equal(normalizePrefs({mode: 2}).mode, 'auto');
});

/* ---------------- 2. capacidade: só informações do navegador */
test('sinais do navegador mudam o nível inicial; ponteiro ou resolução, não', () => {
  const base = {webgl: true, deviceMemory: 8, hardwareConcurrency: 8, saveData: false, effectiveType: '4g'};
  assert.equal(detectCapabilities(base).lowEnd, false);
  assert.equal(detectCapabilities({...base, saveData: true}).lowEnd, true);
  assert.equal(detectCapabilities({...base, effectiveType: '2g'}).lowEnd, true);
  assert.equal(detectCapabilities({...base, effectiveType: '3g'}).lowEnd, true);
  assert.equal(detectCapabilities({...base, effectiveType: '4g'}).lowEnd, false);
  assert.equal(detectCapabilities({...base, deviceMemory: 1}).lowEnd, true);
  assert.equal(detectCapabilities({...base, hardwareConcurrency: 2}).lowEnd, true);
  // Toque grande e tela cheia não significam aparelho fraco: não decidem sozinhos.
  assert.equal(detectCapabilities({...base, coarsePointer: true}).lowEnd, false);
  assert.equal(detectCapabilities({...base, coarsePointer: true}).coarsePointer, true);
});

test('sem WebGL o Automático começa no 2D; com sinal restrito, no Leve', () => {
  assert.equal(initialLevel('auto', {webgl: false}), '2d');
  assert.equal(initialLevel('auto', {webgl: true, lowEnd: true}), 'light');
  assert.equal(initialLevel('auto', {webgl: true}), 'full');
  // Escolha manual respeitada mesmo com capacidade diferente.
  assert.equal(initialLevel('full', {webgl: false}), 'full');
  assert.equal(initialLevel('2d', {webgl: true}), '2d');
  assert.equal(initialLevel('light', {webgl: true, lowEnd: false}), 'light');
  assert.equal(detectCapabilities({webgl: false}).webgl, false);
});

test('aparelho só de toque começa no Leve (sinal do navegador) e sobe se estabilizar', () => {
  const touch = detectCapabilities({coarsePointer: true, finePointer: false, webgl: true});
  assert.equal(touch.touchOnly, true);
  assert.equal(touch.lowEnd, false, 'toque não é restrição de recursos, é nível inicial');
  assert.equal(initialLevel('auto', touch), 'light');
  // Com mouse ou caneta, nada muda no nível inicial.
  assert.equal(initialLevel('auto', {webgl: true, coarsePointer: true, finePointer: true}), 'full');
  // Capacidade imposta e quadros estáveis: o Automático devolve o Completo.
  const clock = {t: 0}, qm = autoManager(touch, clock);
  assert.equal(qm.level, 'light');
  assert.equal(qm.status().levelSource, 'caps');
  let t = DEFAULT_THRESHOLDS.warmupMs, all = [];
  for (let i = 0; i < 40 && qm.level !== 'full'; i++) { const r = feed(qm, 60, 1, t); t = r.t; all = all.concat(r.out); }
  assert.equal(qm.level, 'full', 'nível devolvido com quadros estáveis');
  assert.equal(all.filter(d => d.type === 'level').length, 1, 'uma única subida, sem oscilar');
  assert.equal(qm.detail, 1);
});

/* ---------------- 3. abertura: nada é medido nos primeiros 8 s */
test('sem decisão durante o aquecimento (abertura da sala)', () => {
  const clock = {t: 0}, qm = autoManager({}, clock);
  const slow = feed(qm, 5, 3, 0);           // 6 s de 5 FPS logo de cara
  assert.equal(slow.out.length, 0, 'não há decisões antes de 8 s');
  assert.equal(qm.status().decisions, 0);
  assert.equal(qm.level, 'full');
});

/* ---------------- 4. ajuste fino antes de qualquer oferta */
test('quadros lentos primeiro reduzem o ajuste de baixo custo, não trocam de nível', () => {
  const clock = {t: 0}, qm = autoManager({}, clock);
  let t = DEFAULT_THRESHOLDS.warmupMs, all = [];
  // Janela a janela (2 s), sem deixar chegar a hora de uma oferta.
  for (let i = 0; i < 9; i++) { const r = feed(qm, 10, 1, t); t = r.t; all = all.concat(r.out); }
  assert.ok(all.length >= 3, 'houve decisões de ajuste fino: ' + all.length);
  assert.equal(all[0].type, 'detail');
  assert.equal(all[0].offer, false);
  assert.equal(qm.level, 'full', 'o nível não muda sem consentimento');
  assert.ok(qm.detail < 1 && qm.detail >= 0.5, 'o detalhe desce até o chão: ' + qm.detail);
  assert.ok(!all.some(d => d.type === 'offer'), 'nenhuma oferta antes do chão do detalhe');
});

test('com o detalhe no mínimo e quadros ainda lentos, oferece o Leve uma única vez', () => {
  const clock = {t: 0}, qm = autoManager({}, clock);
  let t = DEFAULT_THRESHOLDS.warmupMs, all = [];
  for (let i = 0; i < 40 && !all.some(d => d.type === 'offer'); i++) {
    const r = feed(qm, 10, 3, t); t = r.t; all = all.concat(r.out);
  }
  const offer = all.find(d => d.type === 'offer');
  assert.ok(offer, 'o modo Automático chegou a oferecer o Leve');
  assert.equal(offer.level, 'light');
  assert.equal(offer.offer, true);
  assert.equal(qm.level, 'full', 'oferta não é aplicação: o nível continua completo');
  // Recusa: nenhuma segunda oferta do mesmo nível nesta visita.
  qm.reject('light');
  const after = feed(qm, 10, 40, t);
  assert.equal(after.out.filter(d => d.type === 'offer').length, 0, 'a recusa encerra a sugestão');
  assert.equal(qm.level, 'full');
});

/* ---------------- 5. consentimento e volta automática */
test('aceitar o Leve aplica o nível e, com quadros estáveis, volta ao Completo', () => {
  const clock = {t: 0}, qm = autoManager({}, clock);
  const accepted = qm.accept('light');
  assert.equal(accepted.level, 'light');
  assert.equal(qm.level, 'light');
  assert.equal(qm.levelSource, 'accepted');
  // Estável: 3 janelas ≥ 50 FPS e intervalo mínimo de subida respeitado.
  clock.t = 60000;
  let t = 50000, all = [];
  for (let i = 0; i < 8; i++) { const r = feed(qm, 60, 1, t); t = r.t; all = all.concat(r.out); }
  const levelUp = all.find(d => d.type === 'level');
  assert.ok(levelUp, 'com estabilidade o Automático devolve o nível');
  assert.equal(levelUp.level, 'full');
  assert.equal(qm.level, 'full');
  assert.equal(qm.detail, 1);
});

test('no Leve com quadros críticos, oferece o 2D uma vez e não insiste', () => {
  const clock = {t: 0}, qm = autoManager({webgl: true, lowEnd: true}, clock); // começa no Leve
  assert.equal(qm.level, 'light');
  let t = DEFAULT_THRESHOLDS.warmupMs, all = [];
  for (let i = 0; i < 30 && !all.some(d => d.type === 'offer'); i++) {
    const r = feed(qm, 8, 3, t); t = r.t; all = all.concat(r.out);
  }
  const offer = all.find(d => d.type === 'offer');
  assert.ok(offer, 'há oferta do 2D em desempenho crítico');
  assert.equal(offer.level, '2d');
  assert.equal(qm.level, 'light', 'sem consentimento o nível não muda');
  qm.reject('2d');
  const after = feed(qm, 8, 30, t);
  assert.equal(after.out.filter(d => d.type === 'offer').length, 0);
});

/* ---------------- 6. modo manual nunca é rebaixado sozinho */
test('modo escolhido à mão não recebe nenhuma decisão automática', () => {
  for (const mode of ['full', 'light', '2d']) {
    const qm = createQualityManager({mode, caps: {}, now: () => 0});
    const r = feed(qm, 3, 60, DEFAULT_THRESHOLDS.warmupMs);
    assert.equal(r.out.length, 0, 'modo ' + mode + ' sem decisões');
    assert.equal(qm.level, mode === '2d' ? '2d' : mode, 'nível inicial do modo ' + mode);
    assert.equal(qm.status().levelSource, 'manual');
  }
});

/* ---------------- 7. perda de contexto: impossibilidade técnica */
test('perda do contexto vira nível 2D com motivo, e o modo manual é preservado', () => {
  const qm = createQualityManager({mode: 'full', caps: {}, now: () => 0});
  const d = qm.noteContextLost();
  assert.equal(d.type, 'context-lost');
  assert.equal(d.level, '2d');
  assert.equal(d.forced, true);
  assert.equal(d.reason, 'contexto-gráfico-perdido');
  assert.equal(qm.level, '2d');
  assert.equal(qm.mode, 'full', 'a escolha de modo continua sendo do visitante');
  assert.equal(qm.contextLosses, 1);
  assert.equal(qm.status().contextLosses, 1);
  // Recuperar devolve ao nível do modo (se houver WebGL).
  assert.equal(qm.resume().level, 'full');
  assert.equal(qm.resume().mode, 'full');
  const noGl = createQualityManager({mode: 'auto', caps: {webgl: false}, now: () => 0});
  noGl.noteContextLost();
  assert.equal(noGl.resume().level, '2d', 'sem WebGL não há volta para a sala 3D');
});

/* ---------------- 8. folgas: sem rajadas de troca */
test('intervalo mínimo entre decisões é respeitado (estabilidade do sistema)', () => {
  const th = DEFAULT_THRESHOLDS;
  assert.ok(th.warmupMs >= 5000, 'aquecimento de pelo menos 5 s');
  assert.ok(th.cooldownMs === undefined || th.offerCooldownMs >= 5000, 'ofertas com folga');
  assert.ok(th.upgradeCooldownMs > th.detailCooldownMs, 'subida é mais cautelosa que o ajuste fino');
  const clock = {t: 0}, qm = autoManager({}, clock);
  // Duas janelas coladas com o mesmo FPS não geram rajada de decisões.
  const r = feed(qm, 10, 2, th.warmupMs);
  assert.ok(r.out.length <= 1, 'no máximo uma decisão em 4 s: ' + r.out.length);
});

/* ---------------- 9. fiação: museu, cena, configurações e CSS */
test('o museu usa o gerenciador e aplica níveis com consentimento', () => {
  assert.match(museum, /import \{createQualityManager,detectCapabilities,normalizeMode/);
  assert.ok(museum.includes('createQualityManager({mode:normalizeMode(prefs.mode),caps})'));
  assert.ok(museum.includes('function enter2D('), 'modo 2D acessível implementado');
  assert.ok(museum.includes('function exit2D('), 'volta da sala 3D implementada');
  assert.ok(museum.includes('function in3D()'), 'guarda única para operar a cena');
  assert.ok(museum.includes("qm.accept(d.level)"), 'oferta só se aplica com consentimento');
  assert.ok(museum.includes("qm.reject(d.level)"), 'recusa registrada');
  assert.ok(museum.includes('qm.noteContextLost()'), 'perda de contexto tratada');
  assert.ok(museum.includes("contextLost()"), 'callback de contexto perdido');
  assert.ok(museum.includes("contextRestored()"), 'callback de restauração');
  assert.ok(museum.includes('requestAnimationFrame(autoTick)'), 'medição contínua por quadro');
  assert.ok(museum.includes("qm.mode!=='auto'"), 'medição só decide no modo Automático');
  assert.ok(museum.includes("name=mode]:checked"), 'modo ligado ao formulário de configurações');
  assert.ok(museum.includes("f.querySelectorAll('[name=mode]')"), 'radios sincronizados ao abrir');
  assert.ok(museum.includes("setPref({mode:"), 'modo salvo como preferência');
  assert.ok(museum.includes("order=['auto','full','light','2d']"), 'botão do menu ⋯ percorre os modos');
  assert.ok(museum.includes("$('fallback-retry').onclick"), 'recarregar na falha');
  assert.ok(museum.includes("$('fallback-mode').onclick"), 'sair para o 2D na falha');
  assert.ok(museum.includes('if(qm.level===\'2d\')'), 'abertura decide antes de criar a cena');
  assert.ok(museum.includes('else boot3D()'), 'sem WebGL/2D, a cena nem inicia');
});

test('a cena expõe níveis, reconstrução, pausa e perda de contexto', () => {
  assert.match(scene, /export function setQuality\(q, \{rebuild = false, detail = 1\} = \{\}\)/);
  assert.ok(scene.includes('qualityDetail'), 'ajuste fino de resolução interna');
  assert.ok(scene.includes('export function pauseScene()'), 'pausa da cena');
  assert.ok(scene.includes('export function resumeScene()'), 'retomada da cena');
  assert.ok(scene.includes('export function rebuildRoom()'), 'reconstrução da sala');
  assert.ok(scene.includes("addEventListener('webglcontextlost'"), 'escuta da perda de contexto');
  assert.ok(scene.includes("addEventListener('webglcontextrestored'"), 'escuta da restauração');
  assert.ok(scene.includes('function texSize('), 'texturas menores no modo Leve');
  assert.ok(scene.includes('function disposeExhibition()'), 'liberação de memória ao trocar de sala');
  assert.ok(scene.includes('function applyQualitySettings()'), 'ajustes de baixo custo na hora');
});

test('as quatro opções estão no painel de configurações, com o Automático primeiro', () => {
  const form = html.slice(html.indexOf('id="settings-form"'), html.indexOf('</form>', html.indexOf('id="settings-form"')));
  const values = [...form.matchAll(/name="mode" value="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(values, ['auto', 'full', 'light', '2d']);
  assert.match(form, /<legend>Modo de experiência<\/legend>/);
  assert.ok(form.includes('Funciona sem WebGL'), 'o 2D explica que dispensa gráfica');
  assert.ok(html.includes('id="mode2d-panel"'), 'painel do modo 2D na galeria');
  for (const id of ['mode2d-reason', 'mode2d-collection', 'mode2d-back']) {
    assert.ok(html.includes('id="' + id + '"'), 'elemento ' + id);
  }
  assert.ok(html.includes('id="fallback-retry"'), 'botão de tentar de novo');
  assert.ok(html.includes('id="fallback-mode"'), 'botão de ir para o 2D na falha');
});

test('status da galeria é região viva e o botão de qualidade anuncia o modo', () => {
  assert.match(html, /<span id="gallery-status" role="status">/);
  // O nome acessível é o próprio texto visível ("Modo: …"), sem aria-label divergente.
  assert.ok(museum.includes("$('quality-button').textContent='Modo: '+m;$('quality-button').removeAttribute('aria-label');"));
  assert.ok(css.includes('html.mode-2d'), 'CSS do modo 2D');
  assert.ok(css.includes('html.mode-2d #scene-container'), 'cena escondida no 2D');
  assert.ok(css.includes('.mode2d-panel'), 'estilo do painel 2D');
});

test('a biblioteca 3D é baixada sob demanda (o modo 2D não paga os 1,2 MB)', () => {
  assert.ok(!/<script[^>]*aframe\.min\.js/.test(html), 'sem A-Frame estático no HTML');
  assert.ok(museum.includes('function loadAFrame('), 'carregamento sob demanda');
  assert.ok(museum.includes('async function boot3D()'), 'abertura da cena espera a biblioteca');
  assert.ok(museum.includes('const ok=await loadAFrame();'), 'falha de rede vira aviso, não trava');
  assert.ok(museum.includes("s.onerror=()=>res(false)"), 'erro de download tratado');
  assert.ok(museum.includes('if(qm.level===\'2d\')'), 'modo 2D nunca chama boot3D');
});

test('falhas não previstas viram aviso único e não perdem a visita', () => {
  assert.ok(museum.includes("window.addEventListener('unhandledrejection'"), 'promessas rejeitadas tratadas');
  assert.ok(museum.includes("window.addEventListener('error'"), 'erros de download capturados');
  assert.ok(museum.includes('function reportFault('), 'aviso único por falha (sem repetição)');
  assert.ok(museum.includes('Sua visita continua salva'), 'mensagem compreensível com recuperação');
  // O A-Frame já tem tratamento próprio no loadAFrame (não duplica aviso).
  assert.ok(museum.includes("t.src.includes('aframe')"), 'falha da biblioteca 3D não gera aviso duplicado');
  // Falha da cena: mensagem + alternativa (recarregar ou ir para o 2D).
  assert.ok(museum.includes('function failed(reason)'), 'falha da cena com motivo explicado');
  assert.ok(museum.includes("$('fallback-retry').hidden=!(caps.webgl&&!sceneStarted)"), 'recarregar só quando faz sentido');
  assert.ok(museum.includes("$('fallback-mode').hidden=false"), 'alternativa 2D sempre oferecida');
  assert.ok(museum.includes("setExperienceMode('2d')"), 'saída para o 2D sem recarregar a página');
  // Preferências, progresso e carteira são gravados fora da cena: a troca de
  // modo e a falha gráfica não os tocam.
  assert.ok(museum.includes('saveProgress(') && museum.includes('loadProgress('), 'progresso persistido');
  // A carteira é lida pelo inventário (collection-store.js), que o museu consulta para o item na mão.
  assert.ok(museum.includes('saveWallet(') || museum.includes('loadWallet(') || museum.includes('heldItem('), 'carteira persistida');
});

test('o modo Automático vem marcado no HTML mesmo antes de abrir as configurações', () => {
  const form = html.slice(html.indexOf('id="settings-form"'), html.indexOf('</form>', html.indexOf('id="settings-form"')));
  assert.match(form, /<input type="radio" name="mode" value="auto" checked>/);
  const checked = [...form.matchAll(/name="mode" value="[^"]+" checked/g)].length;
  assert.equal(checked, 1, 'exatamente um modo marcado por padrão');
});

test('o texto do acervo não depende da cena 3D em nenhum modo', () => {
  // Os guardas impedem que a cena pausada/inexistente bloqueie o conteúdo textual.
  assert.ok(museum.includes('if(in3D()){switchRoom('), 'troca de sala só na cena viva');
  assert.ok(museum.includes('else if(mode2d){$(\'gallery-status\')'), 'status do 2D atualizado');
  assert.ok(museum.includes('if(mode2d){$(\'scene-tools\').hidden=true'), 'HUD 3D escondido no 2D');
  assert.ok(museum.includes('openDetail(p.id);toast(mode2d?'), 'ficha abre no modo 2D');
  // Preferências, progresso, quiz e carteira continuam fora do 3D.
  for (const fn of ['loadProgress', 'saveProgress', 'startQuiz', 'openDetail', 'renderCollection']) {
    assert.ok(museum.includes(fn + '('), fn + ' disponível em todos os modos');
  }
});
