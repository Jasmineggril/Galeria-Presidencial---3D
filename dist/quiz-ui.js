/** Interface HTML do quiz, sobre a cena.
 *
 * Regras de pergunta e pontuação vêm de model.js (createQuiz) e as sessões de
 * quiz-bank.js; o quiz em RV (scene.js · showXRQuiz) usa o mesmo objeto `quiz`.
 * Fluxo de cada pergunta: escolher uma alternativa → confirmar → ver explicação
 * e fonte → avançar. A resposta confirmada não muda e não pontua duas vezes.
 */
import {createQuiz} from './model.js';
import {roomSession, generalSession, reviewTopics, QUESTION_BANK} from './quiz-bank.js';
import {quizBadge} from './progress.js';

const $ = id => document.getElementById(id);
const el = (tag, text, cls) => { const n = document.createElement(tag); if (text !== undefined) n.textContent = text; if (cls) n.className = cls; return n; };
const link = (text, href) => { const a = el('a', text); a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; };
const pad2 = n => String(n).padStart(2, '0');
/** Tempo em que um clique gerado por teclado logo após abrir é ignorado (tecla que abriu o quiz). */
const OPEN_GUARD_MS = 450;

/**
 * @param {object} deps
 *  room(id) → sala; find(id) → presidente; openDialog(dialog); isXR(); showXRQuiz(quiz, handlers)
 *  stopNarration(); save(scope, score, total) → progresso salvo; storageNote() → texto
 *  openPanel(id) abre a ficha; reviewContent(roomId|null) leva ao acervo; continueVisit() fecha
 */
export function createQuizUI(deps) {
  let quiz = createQuiz([]), scope = 'room', roomId = 1, label = '', selected = null, saved = false, openedAt = 0, lastResult = null;
  const dialog = $('quiz-dialog');

  function start(nextScope, nextRoom) {
    deps.stopNarration();
    scope = nextScope === 'all' ? 'all' : 'room'; roomId = nextRoom;
    label = scope === 'all' ? 'Revisão geral' : 'Sala ' + pad2(roomId) + ' · ' + deps.room(roomId).title;
    quiz = createQuiz(scope === 'all' ? generalSession() : roomSession(roomId));
    selected = null; saved = false; lastResult = null; openedAt = performance.now();
    draw();
    if (!deps.isXR()) { deps.openDialog(dialog); $('quiz-title').focus({preventScroll: true}); }
  }

  /** Resposta direta (RV e testes): confirma a alternativa `i`. */
  function answer(i) { if (!quiz.answer(i)) return false; selected = null; finishIfDone(); draw(); return true; }
  function confirm() { if (selected === null) return; if (answer(selected) && !deps.isXR()) $('quiz-next').focus({preventScroll: true}); }
  function next() {
    if (quiz.complete) { start(scope, roomId); return; }
    if (!quiz.answered) { confirm(); return; }
    if (!quiz.next()) return;
    selected = null; finishIfDone(); draw();
    if (!deps.isXR()) $('quiz-title').focus({preventScroll: true});
  }
  function finishIfDone() {
    // Ao chegar ao fim: salva uma única vez por partida.
    if (!quiz.complete || saved) return;
    saved = true;
    const key = scope === 'all' ? 'geral' : 'sala-' + roomId;
    const progress = deps.save(key, quiz.score, quiz.total);
    lastResult = progress?.quizResults?.[key] || null;
    deps.onFinished?.(quiz.questions, quiz.answers, scope, roomId);
  }

  function choose(i, ev) {
    // A tecla que abriu o quiz não escolhe a primeira alternativa.
    if (ev && ev.detail === 0 && performance.now() - openedAt < OPEN_GUARD_MS) return;
    if (quiz.answered || quiz.complete) return;
    selected = i; draw();
    $('quiz-options').children[i]?.focus({preventScroll: true});
  }

  function draw() {
    if (deps.isXR()) { deps.showXRQuiz(quiz, {answer, next, restart: () => start(scope, roomId)}); return; }
    const opts = $('quiz-options'), fb = $('quiz-feedback'), src = $('quiz-source'), nextBtn = $('quiz-next'), back = $('quiz-back'), review = $('quiz-review-content');
    opts.replaceChildren(); fb.textContent = ''; src.replaceChildren(); $('quiz-save-note').textContent = '';
    $('quiz-progress-bar').style.width = (quiz.index / Math.max(1, quiz.total) * 100) + '%';
    $('quiz-period').textContent = scope === 'all' ? 'Duas perguntas de cada uma das seis salas' : deps.room(roomId).years + ' · ' + quiz.total + ' perguntas sorteadas de ' + (QUESTION_BANK[roomId]?.length || 0);
    review.hidden = true; back.textContent = 'Voltar à exposição';
    if (quiz.complete) { drawResult(opts, fb, nextBtn, back, review); return; }

    const q = quiz.current;
    $('quiz-counter').textContent = label + ' · PERGUNTA ' + (quiz.index + 1) + ' DE ' + quiz.total;
    $('quiz-title').textContent = q.question;
    $('quiz-score').textContent = 'Acertos até agora: ' + quiz.score + ' de ' + (quiz.index + (quiz.answered ? 1 : 0)) + ' · Tema: ' + q.topicLabel;
    q.options.forEach((o, i) => {
      const b = el('button', undefined, 'quiz-option'); b.type = 'button';
      b.append(el('span', String.fromCharCode(65 + i), 'letter'), el('span', o));
      if (quiz.answered) {
        b.disabled = true;
        if (i === q.answer) { b.classList.add('correct'); b.append(el('span', 'Correta', 'state')); }
        else if (i === quiz.answers[quiz.index]) { b.classList.add('incorrect'); b.append(el('span', 'Sua resposta', 'state')); }
      } else {
        b.setAttribute('aria-pressed', String(selected === i));
        if (selected === i) { b.classList.add('selected'); b.append(el('span', 'Selecionada', 'state')); }
        b.onclick = ev => choose(i, ev);
      }
      opts.append(b);
    });
    if (quiz.answered) {
      const ok = quiz.answers[quiz.index] === q.answer;
      fb.textContent = (ok ? 'Resposta correta. ' : 'Resposta incorreta. A resposta é: ' + q.options[q.answer] + '. ') + q.explanation;
      fb.className = 'quiz-feedback ' + (ok ? 'ok' : 'error');
      src.append(document.createTextNode('Fonte: '), link(q.sourceName + ' ↗', q.source), document.createTextNode(' · '));
      const panel = el('button', 'Ver a ficha de ' + (deps.find(q.panel)?.name || ''), 'text-button inline'); panel.type = 'button'; panel.onclick = () => deps.openPanel(q.panel);
      src.append(panel);
      nextBtn.disabled = false; nextBtn.textContent = quiz.index === quiz.total - 1 ? 'Ver resultado →' : 'Próxima pergunta →';
    } else {
      fb.className = 'quiz-feedback';
      fb.textContent = selected === null ? 'Escolha uma alternativa e confirme.' : 'Confirme para ver a explicação.';
      nextBtn.disabled = selected === null; nextBtn.textContent = 'Confirmar resposta';
    }
  }

  function drawResult(opts, fb, nextBtn, back, review) {
    const qs = quiz.questions, ans = quiz.answers, badge = quizBadge(lastResult || {score: quiz.score, total: quiz.total});
    const thisRatio = quiz.score / quiz.total;
    $('quiz-counter').textContent = label + ' · RESULTADO';
    $('quiz-title').textContent = quiz.score === quiz.total ? 'Você acertou todas.' : thisRatio >= 0.8 ? 'Ótimo resultado.' : 'Quiz concluído.';
    $('quiz-score').textContent = '';
    opts.append(el('div', quiz.score + ' / ' + quiz.total, 'result-number'));
    const status = el('p', undefined, 'quiz-badge');
    status.textContent = scope === 'all'
      ? 'Revisão geral concluída.'
      : (thisRatio >= 0.8 ? 'Selo da sala: domínio do conteúdo (80% ou mais).' : badge.mastered ? 'Quiz concluído. Você já alcançou domínio desta sala em outra tentativa.' : 'Selo da sala: quiz concluído. Domínio do conteúdo exige 80% de acertos; tente de novo para outra seleção de perguntas.');
    opts.append(status);
    const topics = reviewTopics(qs, ans);
    if (topics.length) {
      const box = el('div', undefined, 'quiz-topics'); box.append(el('h3', 'Temas para revisar'));
      const ul = el('ul');
      for (const t of topics) {
        const li = el('li'); li.append(el('strong', t.label + ': '));
        t.panels.forEach((id, k) => { const b = el('button', deps.find(id)?.name || id, 'text-button inline'); b.type = 'button'; b.onclick = () => deps.openPanel(id); if (k) li.append(document.createTextNode(', ')); li.append(b); });
        ul.append(li);
      }
      box.append(ul); opts.append(box);
    }
    const list = el('ol', undefined, 'quiz-review');
    qs.forEach((q, i) => {
      const ok = ans[i] === q.answer, li = el('li', undefined, ok ? 'correct' : 'incorrect');
      li.append(el('strong', (ok ? '✓ ' : '✗ ') + q.question), el('span', 'Resposta: ' + q.options[q.answer] + '. ' + q.explanation));
      li.append(link('Fonte: ' + q.sourceName + ' ↗', q.source));
      list.append(li);
    });
    opts.append(list);
    fb.className = 'quiz-feedback';
    fb.textContent = 'Concluir um quiz não é o mesmo que dominar o conteúdo: revise as fichas e as fontes. Cada nova tentativa sorteia outras perguntas e outra ordem de alternativas.';
    $('quiz-save-note').textContent = deps.storageNote();
    nextBtn.disabled = false; nextBtn.textContent = 'Tentar novamente';
    review.hidden = false; review.onclick = () => deps.reviewContent(scope === 'all' ? null : roomId);
    back.textContent = 'Continuar visita';
  }

  return {
    start, draw, answer, next, confirm,
    get quiz() { return quiz; },
    get selected() { return selected; }
  };
}
