/** Painel de conversa com o personagem narrador da sala.
 *
 * Painel não modal dentro da galeria (continua funcionando em tela cheia), com
 * × no topo, Esc, foco controlado e as três perguntas educativas. A voz usa a
 * narração gravada quando existe (com legendas sincronizadas pelas marcações
 * de tempo) e, sem gravação, a síntese de voz do navegador, com o roteiro
 * escrito sempre visível e o trecho falado destacado.
 *
 * @param {object} deps
 *  ui: gerenciador de ui-layers.js; context(room) → {members, period, currency, last};
 *  catalog: acervo (fontes); recording(key) → {src, cues} | null;
 *  scene: {talking(on), ghost(on), pointTo(id), guide(id)}; pause(); resume();
 *  stopOtherAudio(); store {get,set}; isXR(); toast(text)
 */
import { npcById, npcAnswer, checkNpcQuiz, npcSources, NPC_NOTICE } from './npcs.js';
import { AudioGuide } from './recorded-narrator.js';

export const NPC_PANEL_ID = 'npc-panel';

export function createNpcUI(deps) {
  const $ = id => document.getElementById(id);
  const panel = $(NPC_PANEL_ID);
  let current = null, topic = null, parts = [];
  let voiceOn = deps.store.get('gp.npc.voice') !== '0';
  let ghostOn = deps.store.get('gp.npc.ghost') !== '0';
  const status = {
    idle: '', loading: 'Carregando a voz…', paused: 'Voz pausada.', ended: 'Fala concluída.',
    unavailable: 'Voz indisponível neste navegador: leia o texto acima.', error: 'Não foi possível tocar a voz: leia o texto acima.'
  };
  const voice = new AudioGuide({ onChange: s => {
    deps.scene.talking(s.state === 'playing');
    if (s.mode === 'recorded' && s.synchronized) parts = s.parts;
    highlight(['playing', 'paused'].includes(s.state) ? s.index : -1);
    $('npc-audio-status').textContent = s.state === 'playing'
      ? (s.mode === 'recorded' ? (s.synchronized ? 'Narração gravada com legendas sincronizadas.' : 'Narração gravada.') : 'Voz sintética: o trecho falado fica destacado.')
      : (status[s.state] || '');
  } });

  function sentences(text) { return (String(text).match(/[^.!?]+[.!?]+|[^.!?]+$/g) || []).map(x => x.trim()).filter(Boolean); }
  function render(text) {
    parts = sentences(text);
    const box = $('npc-answer');
    box.replaceChildren(...parts.map(p => { const s = document.createElement('span'); s.textContent = p + ' '; return s; }));
  }
  function highlight(i) { [...$('npc-answer').children].forEach((s, k) => s.classList.toggle('spoken', k === i)); }
  function speak(text, key) {
    voice.stop();
    if (!voiceOn) return;
    deps.stopOtherAudio();
    voice.load(text, deps.recording(key));
    voice.play();
  }
  function showTopic(id) {
    if (!current) return;
    topic = id; $('npc-quiz').hidden = true;
    const text = npcAnswer(current, id, deps.context(current.room));
    render(text);
    panel.querySelectorAll('[data-topic]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.topic === id)));
    // Ao falar da sala, o personagem aponta para o busto que recomenda.
    deps.scene.pointTo(id === 'room' ? current.pointsTo : null);
    speak(text, 'npc-' + current.id + '-' + id);
  }
  function showQuiz() {
    if (!current) return;
    voice.stop(); topic = 'quiz';
    panel.querySelectorAll('[data-topic]').forEach(b => b.setAttribute('aria-pressed', 'false'));
    const q = current.quiz;
    $('npc-quiz').hidden = false; $('npc-quiz-question').textContent = q.question; $('npc-quiz-feedback').textContent = '';
    $('npc-quiz-options').replaceChildren(...q.options.map((o, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = o;
      b.onclick = () => {
        const r = checkNpcQuiz(current, i);
        $('npc-quiz-options').querySelectorAll('button').forEach((x, k) => { x.disabled = true; x.classList.toggle('right', k === q.answer); x.classList.toggle('wrong', k === i && !r.correct); });
        $('npc-quiz-feedback').textContent = (r.correct ? 'Isso mesmo! ' : 'Quase. A resposta é: ' + r.answer + '. ') + r.explanation;
      };
      return b;
    }));
    $('npc-quiz-options').querySelector('button')?.focus({ preventScroll: true });
  }
  function setVoice(on) {
    voiceOn = !!on; deps.store.set('gp.npc.voice', voiceOn ? '1' : '0');
    $('npc-voice').setAttribute('aria-pressed', String(voiceOn)); $('npc-voice').textContent = voiceOn ? 'Voz ligada' : 'Voz desligada';
    if (!voiceOn) voice.stop();
  }
  function setGhost(on) { ghostOn = !!on; deps.store.set('gp.npc.ghost', ghostOn ? '1' : '0'); $('npc-ghost').checked = ghostOn; deps.scene.ghost(ghostOn); }

  function open(id) {
    const npc = npcById(id);
    if (!npc) return false;
    if (deps.isXR()) { speak(npc.who, 'npc-' + npc.id + '-who'); deps.toast(npc.name + ': ' + npc.who); return true; }
    current = npc;
    $('npc-name').textContent = npc.name; $('npc-role').textContent = npc.role + ' · ' + npc.place + ', ' + npc.year;
    $('npc-notice').textContent = NPC_NOTICE + ' Ponto de vista: ' + npc.perspective + '.';
    $('npc-show').setAttribute('aria-label', 'Mostre-me o caminho até o ' + npc.pointLabel.split(',')[0]);
    $('npc-sources').replaceChildren(...npcSources(npc, deps.catalog).map(s => {
      const li = document.createElement('li'), a = document.createElement('a');
      a.href = s.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = s.name; li.append(a);
      return li;
    }));
    // A camada central fecha o que não pode conviver com a conversa (menu, ajuda) e segura a cena.
    deps.ui.open(NPC_PANEL_ID, { kind: 'panel', area: 'scene', blocksScene: true, closeOnModal: true, close: reason => close({ reason, fromUi: true }) });
    deps.pause();
    panel.hidden = false; panel.scrollTop = 0;
    showTopic('who');
    panel.querySelector('[data-topic="who"]').focus({ preventScroll: true });
    return true;
  }
  /** Fecha a conversa: para a voz, baixa o braço do personagem e devolve o controle à cena. */
  function close({ reason = 'user', fromUi = false } = {}) {
    if (panel.hidden) return;
    voice.stop(); deps.scene.talking(false); deps.scene.pointTo(null);
    panel.hidden = true; current = null; topic = null;
    if (!fromUi) deps.ui.closed(NPC_PANEL_ID);
    // Substituída por uma janela modal, a conversa só some (a janela cuida da cena);
    // nos outros casos (×, Esc, ajuda aberta, caminho guiado) o visitante volta a andar.
    if (!String(reason).startsWith('replaced:modal:')) deps.resume({ focusScene: !String(reason).startsWith('replaced:') });
  }

  panel.querySelectorAll('[data-topic]').forEach(b => { b.onclick = () => showTopic(b.dataset.topic); });
  $('npc-quiz-button').onclick = showQuiz;
  $('npc-show').onclick = () => {
    if (!current) return;
    const target = current.pointsTo; close({ reason: 'guide' });
    if (!deps.scene.guide(target)) deps.toast('Esse busto não está nesta sala.');
  };
  $('npc-skip').onclick = () => { voice.stop(); highlight(-1); };
  $('npc-voice').onclick = () => setVoice(!voiceOn);
  $('npc-ghost').onchange = e => setGhost(e.target.checked);
  $('npc-close').onclick = () => close();
  $('npc-end').onclick = () => close();
  setVoice(voiceOn); setGhost(ghostOn);

  return { open, close, get isOpen() { return !panel.hidden; }, get current() { return current?.id || null; }, get topic() { return topic; }, stopVoice: () => voice.stop() };
}
