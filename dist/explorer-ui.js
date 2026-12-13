/** Interface de conta, perfil de explorador, passaporte histórico e ranking.
 *
 * - Cadastro com validação em tempo real, força da senha, mostrar/ocultar senha,
 *   aceite dos termos e consentimento separado (opcional) para o ranking público.
 * - Perfil: avatar, nível, pontos, posição, salas, quizzes, missões, medalhas,
 *   diário de descobertas, data de ingresso, edição, privacidade, turmas, senha,
 *   exportação e exclusão de dados.
 * - Ranking: geral, semanal, mensal e por sala. Sem conta/servidor, apenas um
 *   ranking LOCAL DEMONSTRATIVO identificado como tal (nenhum participante fictício).
 *
 * Tudo acontece dentro de diálogos já existentes (um de cada vez), sem pop-ups sobrepostos.
 */
import {isGuestMode, currentAccountLabel, signUp, signIn, signOut, requestPasswordReset, loadSession, backendConfig,
  fetchMe, updateProfile, changePassword, deleteAccount, exportAccountData, checkNickname, api} from './account.js';
import {validateSignIn, validateSignUp, validateEmail, validateNickname, validateName, validatePasswordChange, passwordStrength, PROFILE_TYPES} from './forms.js';
import {recordAction, loadScore, loadPassport, loadRanking, scoreMode, guestSnapshot, importGuestProgress} from './score-store.js';
import {summarize, POINTS, LEVELS, MISSIONS, awardLabel, MAX_POINTS} from './ranking.js';
import {CATALOG, ROOMS} from './catalog.js';
import {OBJECTS, OBJECT_KINDS, objectById} from './objects.js';
import {GUIDES, guideByRoom} from './guides.js';
import {investigationProgress} from './missions.js';
import {loadAvatar, renderAvatarPreview} from './avatar.js';

const $ = id => document.getElementById(id);
const el = (tag, text, cls) => { const n = document.createElement(tag); if (text !== undefined && text !== null) n.textContent = text; if (cls) n.className = cls; return n; };
const wrap = (tag, child) => { const n = document.createElement(tag); n.append(child); return n; };
const pad2 = n => String(n).padStart(2, '0');
const fmtDate = iso => { try { return new Date(iso).toLocaleDateString('pt-BR'); } catch { return '—'; } };
const fmtPts = n => Number(n || 0).toLocaleString('pt-BR') + ' pts';
const PERIOD_LABEL = {all: 'Geral', week: 'Semanal', month: 'Mensal'};
const profileLabel = id => PROFILE_TYPES.find(t => t.id === id)?.label || 'Visitante';

/**
 * @param {object} deps
 *  openDialog(dialog) · openAvatar() · toast(text) · continueAsGuest()
 *  onSessionChange() → Promise (recarrega progresso e personagem após login/logout)
 */
export function createExplorerUI(deps) {
  const configured = () => !isGuestMode();
  const session = () => (configured() ? loadSession() : null);
  const meta = () => session()?.user?.user_metadata || {};

  /* ------------------------------------------------------------ utilidades de formulário */
  const prefix = form => form.id.replace(/-form$/, '');
  function setFieldError(form, field, msg) {
    const slot = $(prefix(form) + '-' + field + '-error');
    if (slot) slot.textContent = msg || '';
    const input = form.querySelector(`[name="${field}"]:not([type=radio])`);
    if (input) { if (msg) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid'); }
    return input;
  }
  /** Mostra erros; com `only`, atualiza apenas os campos já tocados. Devolve true se não houver erros. */
  function showErrors(form, errors, {only = null, focus = true} = {}) {
    const fields = new Set([...form.querySelectorAll('[name]')].map(i => i.name));
    let first = null;
    for (const f of fields) {
      if (only && !only.has(f)) continue;
      const input = setFieldError(form, f, errors[f]);
      if (errors[f] && !first) first = input;
    }
    if (focus && first) first.focus();
    return !Object.keys(errors).some(k => !only || only.has(k));
  }
  function liveValidate(form, read, validate) {
    const touched = new Set();
    const run = () => showErrors(form, validate(read()), {only: form._submitted ? null : touched, focus: false});
    form.addEventListener('focusout', e => { if (e.target.name && e.target.value !== '') { touched.add(e.target.name); run(); } });
    form.addEventListener('input', e => { if (touched.has(e.target.name) || form._submitted) run(); });
    form.addEventListener('change', e => { if (e.target.type === 'checkbox') { touched.add(e.target.name); run(); } });
    form._resetValidation = () => { touched.clear(); form._submitted = false; showErrors(form, {}, {focus: false}); };
  }
  async function submitWith(form, run, {keepDisabled = false} = {}) {
    const btn = form.querySelector('button[type=submit]'), status = form.querySelector('.form-status');
    const label = btn.textContent;
    btn.disabled = true; btn.textContent = 'Aguarde…'; form.setAttribute('aria-busy', 'true');
    status.textContent = 'Enviando…'; status.className = 'form-status';
    try {
      const r = await run();
      status.textContent = r.message || (r.ok ? 'Pronto.' : 'Não foi possível concluir.');
      status.className = 'form-status ' + (r.ok ? 'ok' : 'error');
      return r;
    } catch (e) {
      status.textContent = 'Não foi possível contatar o servidor. Verifique a conexão e tente novamente.';
      status.className = 'form-status error';
      return {ok: false};
    } finally {
      btn.disabled = keepDisabled; btn.textContent = label; form.removeAttribute('aria-busy');
    }
  }
  function setStatus(form, text, ok) { const s = form.querySelector('.form-status'); s.textContent = text; s.className = 'form-status ' + (ok ? 'ok' : 'error'); }

  document.querySelectorAll('.toggle-password').forEach(b => b.addEventListener('click', () => {
    const input = $(b.getAttribute('aria-controls'));
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    b.setAttribute('aria-pressed', String(show));
    b.setAttribute('aria-label', (show ? 'Ocultar ' : 'Mostrar ') + (b.getAttribute('aria-label') || '').replace(/^(Mostrar|Ocultar) /, ''));
    b.lastChild.textContent = show ? ' Ocultar' : ' Mostrar';
  }));

  /* ------------------------------------------------------------ abas da conta */
  function setTab(name) {
    document.querySelectorAll('.account-tabs [data-tab]').forEach(t => { const on = t.dataset.tab === name; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; });
    document.querySelectorAll('.account-panel').forEach(p => p.hidden = p.id !== 'panel-' + name);
  }
  function wireTabs(selector, attr, select) {
    document.querySelectorAll(selector).forEach(t => {
      t.addEventListener('click', () => select(t.dataset[attr]));
      t.addEventListener('keydown', e => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
        e.preventDefault();
        const tabs = [...document.querySelectorAll(selector + ':not([hidden])')];
        const i = tabs.indexOf(t);
        const n = e.key === 'Home' ? tabs[0] : e.key === 'End' ? tabs[tabs.length - 1] : tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
        n.focus(); select(n.dataset[attr]);
      });
    });
  }
  wireTabs('.account-tabs [data-tab]', 'tab', setTab);
  document.querySelectorAll('[data-goto-tab]').forEach(b => b.addEventListener('click', () => { setTab(b.dataset.gotoTab); $('tab-' + b.dataset.gotoTab).focus(); }));

  function openAccount(tab) {
    const cfg = configured(), s = session(), recovery = cfg && !!backendConfig().passwordRecovery;
    $('account-mode').textContent = s ? 'Conectado como ' + currentAccountLabel() + '.' : cfg ? 'Servidor de contas conectado.' : 'Esta publicação não tem servidor de contas configurado: a visita funciona como convidado e a pontuação é apenas local e demonstrativa.';
    $('tab-profile').hidden = !s;
    for (const id of ['signin-form', 'signup-form']) {
      const f = $(id);
      f.querySelectorAll('input,button[type=submit]').forEach(x => x.disabled = !cfg);
      f.querySelector('.form-status').textContent = cfg ? '' : 'Indisponível nesta publicação: não há servidor de contas configurado.';
      f.querySelector('.form-status').className = 'form-status';
    }
    $('recover-form').querySelectorAll('input,button[type=submit]').forEach(x => x.disabled = !recovery);
    $('recover-note').textContent = recovery ? 'Informe o e-mail da conta. Se ele estiver cadastrado, o servidor enviará as instruções.' : 'A recuperação por e-mail ainda não está configurada neste servidor: nenhum e-mail é enviado. Procure a equipe do projeto para redefinir a senha. Se você lembra a senha atual, altere-a no seu perfil.';
    if (s) renderProfile();
    setTab(tab || (s ? 'profile' : 'guest'));
    deps.openDialog($('account-dialog'));
  }

  /* ------------------------------------------------------------ login */
  const signinForm = $('signin-form');
  liveValidate(signinForm, () => ({email: signinForm.email.value, password: signinForm.password.value}), validateSignIn);
  signinForm.addEventListener('submit', async e => {
    e.preventDefault(); signinForm._submitted = true;
    const data = {email: signinForm.email.value.trim(), password: signinForm.password.value};
    if (!showErrors(signinForm, validateSignIn(data))) return;
    const r = await submitWith(signinForm, async () => {
      const res = await signIn(data);
      return res.ok ? {ok: true, message: 'Login realizado. Bem-vindo de volta!'} : res;
    }, {keepDisabled: false});
    if (r.ok) { signinForm.password.value = ''; signinForm._resetValidation(); await afterLogin(); }
  });

  /* ------------------------------------------------------------ cadastro */
  const signupForm = $('signup-form');
  const readSignup = () => ({
    name: signupForm.name.value, nickname: signupForm.nickname.value.trim(), email: signupForm.email.value.trim(),
    password: signupForm.password.value, confirm: signupForm.confirm.value, acceptTerms: signupForm.acceptTerms.checked,
    rankingOptIn: signupForm.rankingOptIn.checked, profileType: signupForm.querySelector('[name=profileType]:checked')?.value || 'visitante'
  });
  let nicknameTakenMsg = null, nickTimer = 0, nickRequest = 0;
  const validateSignupFull = d => { const e = validateSignUp(d, {full: true}); if (!e.nickname && nicknameTakenMsg) e.nickname = nicknameTakenMsg; return e; };
  liveValidate(signupForm, readSignup, validateSignupFull);
  signupForm.password.addEventListener('input', () => {
    const s = passwordStrength(signupForm.password.value);
    signupForm.querySelector('.strength').dataset.score = String(s.score);
    $('signup-password-strength').textContent = 'Força da senha: ' + s.label.toLowerCase();
  });
  signupForm.nickname.addEventListener('input', () => {
    nicknameTakenMsg = null; clearTimeout(nickTimer);
    const v = signupForm.nickname.value.trim();
    if (!configured() || validateNickname(v)) return;
    nickTimer = setTimeout(async () => {
      const req = ++nickRequest;
      const r = await checkNickname(v);
      if (req !== nickRequest || !r.ok) return;
      nicknameTakenMsg = r.available ? null : (r.message || 'Este apelido já está em uso.');
      setFieldError(signupForm, 'nickname', nicknameTakenMsg || '');
      if (r.available) $('signup-nickname-error').textContent = '';
    }, 450);
  });
  signupForm.addEventListener('submit', async e => {
    e.preventDefault(); signupForm._submitted = true;
    const data = readSignup();
    if (!showErrors(signupForm, validateSignupFull(data))) return;
    const r = await submitWith(signupForm, async () => {
      const res = await signUp(data);
      if (res.ok) return {ok: true, message: data.profileType === 'professor' ? 'Conta criada. O perfil de professor será verificado pela equipe antes de liberar turmas.' : 'Conta criada e conectada. Boas descobertas!'};
      if (res.status === 409 && /apelido/i.test(res.message || '')) setFieldError(signupForm, 'nickname', res.message);
      if (res.status === 409 && /e-mail/i.test(res.message || '')) setFieldError(signupForm, 'email', res.message);
      return res;
    });
    if (r.ok) {
      signupForm.reset(); signupForm._resetValidation();
      signupForm.querySelector('.strength').dataset.score = '0';
      $('signup-password-strength').textContent = 'Força da senha: digite uma senha';
      await afterLogin();
    }
  });

  /* ------------------------------------------------------------ recuperação */
  const recoverForm = $('recover-form');
  recoverForm.addEventListener('submit', async e => {
    e.preventDefault();
    const err = validateEmail(recoverForm.email.value);
    if (!showErrors(recoverForm, err ? {email: err} : {})) return;
    await submitWith(recoverForm, () => requestPasswordReset(recoverForm.email.value.trim()));
  });

  async function afterLogin() {
    await deps.onSessionChange();
    await fetchMe();
    updateHud();
    setTimeout(() => openAccount('profile'), 500);
  }

  /* ------------------------------------------------------------ perfil */
  async function renderProfile() {
    const m = meta(), s = session();
    if (!s) return;
    $('profile-heading').textContent = m.nickname || m.display_name || 'Seu perfil de explorador';
    const typeText = profileLabel(m.profile_type) + (m.profile_type === 'professor' ? (m.teacher_status === 'approved' ? ' verificado' : m.teacher_status === 'rejected' ? ' (verificação recusada)' : ' (aguardando verificação)') : '');
    $('profile-sub').textContent = (m.display_name || '') + ' · ' + typeText + (m.created_at ? ' · No museu desde ' + fmtDate(m.created_at) : '');
    renderAvatarPreview($('profile-avatar-preview'), loadAvatar());
    const pf = $('profile-form');
    pf.name.value = m.display_name || ''; pf.nickname.value = m.nickname || ''; pf.profileType.value = m.profile_type || 'visitante'; pf.rankingOptIn.checked = !!m.ranking_opt_in;
    pf._resetValidation?.();
    renderGuestImport();
    const stats = $('profile-stats');
    stats.replaceChildren(el('p', 'Carregando passaporte…'));
    const p = await loadPassport();
    stats.replaceChildren(statGrid(p, true));
    if (p.offline && p.message) stats.append(el('p', p.message, 'form-status error'));
    if ($('classes-section').open) renderClasses();
  }

  function statGrid(p, compact = false) {
    const s = p.summary, wrap = el('div', undefined, 'stat-grid');
    const pos = p.positions?.all;
    const items = [
      ['Nível', s.level.name],
      ['Pontuação', fmtPts(s.points)],
      ['Posição geral', p.mode === 'convidado' ? 'Sem ranking (convidado)' : !p.participating ? 'Não participa' : pos?.position ? pos.position + 'º' : 'Sem pontos ainda'],
      ['Salas visitadas', s.roomsVisited.length + ' de 6'],
      ['Quizzes realizados', String(s.quizzesDone)],
      ['Investigações concluídas', s.investigations.filter(x => x.complete).length + ' de ' + s.investigations.length],
      ['Desafios de domínio', s.missions.filter(x => x.done).length + ' de ' + s.missions.length],
      ['Personagens encontrados', s.guidesMet.length + ' de ' + GUIDES.length],
      ['Objetos examinados', s.objectsSeen.length + ' de ' + OBJECTS.length],
      ['Medalhas', s.achievements.filter(a => a.unlocked).length + ' de ' + s.achievements.length]
    ];
    if (!compact) items.push(['Presidentes conhecidos', s.met + ' de ' + CATALOG.length], ['Acertos na 1ª tentativa', String(s.firstTryCorrect)]);
    for (const [k, v] of items) { const d = el('div', undefined, 'stat'); d.append(el('span', k), el('strong', v)); wrap.append(d); }
    return wrap;
  }

  const profileForm = $('profile-form');
  const readProfile = () => ({name: profileForm.name.value, nickname: profileForm.nickname.value.trim()});
  const validateProfile = d => { const e = {}; const n = validateName(d.name); if (n) e.name = n; const k = validateNickname(d.nickname); if (k) e.nickname = k; return e; };
  liveValidate(profileForm, readProfile, validateProfile);
  profileForm.addEventListener('submit', async e => {
    e.preventDefault(); profileForm._submitted = true;
    const d = readProfile();
    if (!showErrors(profileForm, validateProfile(d))) return;
    const r = await submitWith(profileForm, async () => {
      const res = await updateProfile({...d, profileType: profileForm.profileType.value, rankingOptIn: profileForm.rankingOptIn.checked});
      if (res.status === 409) setFieldError(profileForm, 'nickname', res.message);
      return res.ok ? {ok: true, message: 'Perfil atualizado.' + (profileForm.rankingOptIn.checked ? ' Você participa do ranking.' : ' Você não aparece no ranking.')} : res;
    });
    if (r.ok) { renderProfile(); if (r.reason === 'session-expired') openAccount('signin'); }
    else if (r.reason === 'session-expired') { await deps.onSessionChange(); openAccount('signin'); }
  });

  const passwordForm = $('password-form');
  const readPw = () => ({current: passwordForm.current.value, next: passwordForm.next.value, confirm: passwordForm.confirm.value});
  liveValidate(passwordForm, readPw, validatePasswordChange);
  passwordForm.addEventListener('submit', async e => {
    e.preventDefault(); passwordForm._submitted = true;
    const d = readPw();
    if (!showErrors(passwordForm, validatePasswordChange(d))) return;
    const r = await submitWith(passwordForm, () => changePassword(d.current, d.next));
    if (r.ok) { passwordForm.reset(); passwordForm._resetValidation(); }
  });

  $('account-export').addEventListener('click', async () => {
    const r = await exportAccountData();
    if (!r.ok) { $('profile-status').textContent = r.message || 'Não foi possível exportar os dados.'; return; }
    const {ok, status, ...payload} = r;
    const blob = new Blob([JSON.stringify(payload, null, 2)], {type: 'application/json'});
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'galeria-presidencial-meus-dados.json';
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    $('profile-status').textContent = 'Arquivo com seus dados baixado.';
  });

  const deleteForm = $('delete-form');
  deleteForm.addEventListener('submit', async e => {
    e.preventDefault();
    const errs = {};
    if (!deleteForm.password.value) errs.password = 'Informe sua senha.';
    if (!deleteForm.confirmDelete.checked) errs.confirmDelete = 'Confirme que entende que a exclusão é permanente.';
    if (!showErrors(deleteForm, errs)) return;
    const r = await submitWith(deleteForm, () => deleteAccount(deleteForm.password.value));
    if (r.ok) { deleteForm.reset(); await deps.onSessionChange(); updateHud(); setTimeout(() => openAccount('guest'), 700); }
  });

  $('account-signout').addEventListener('click', async () => {
    await signOut();
    await deps.onSessionChange();
    updateHud();
    $('profile-status').textContent = 'Sessão encerrada. A visita continua como convidado.';
    setTimeout(() => openAccount('guest'), 600);
  });
  $('guest-continue').addEventListener('click', () => { $('account-dialog').close(); deps.continueAsGuest(); });
  $('guest-avatar').addEventListener('click', () => deps.openAvatar());
  $('guest-passport').addEventListener('click', () => openRanking('passport'));
  $('profile-avatar-edit').addEventListener('click', () => deps.openAvatar());
  $('profile-passport').addEventListener('click', () => openRanking('passport'));

  /* ------------------------------------------------------------ migração do convidado */
  const DISMISS_KEY = 'gp.guestImport.dismissed';
  function renderGuestImport() {
    const box = $('guest-import'), snap = guestSnapshot(), s = session();
    let dismissed = false; try { dismissed = sessionStorage.getItem(DISMISS_KEY) === s?.user?.id; } catch {}
    box.hidden = !(s && snap && !snap.importedTo && !dismissed);
    if (box.hidden) return;
    $('guest-import-text').textContent = 'Encontramos neste navegador um progresso de convidado: ' + snap.met.length + ' presidente(s) conhecido(s) e ' + snap.rooms.length + ' sala(s) visitada(s). Deseja trazê-lo para sua conta? Respostas de quiz não são transferidas e nenhuma recompensa é contada em dobro.';
  }
  $('guest-import-yes').addEventListener('click', async () => {
    const r = await importGuestProgress();
    $('profile-status').textContent = r.ok ? 'Progresso de convidado trazido para a conta (' + (r.gained || 0) + ' recompensa(s) nova(s)).' : (r.message || 'Não foi possível trazer o progresso.');
    $('guest-import').hidden = true; updateHud(); renderProfile();
  });
  $('guest-import-no').addEventListener('click', () => {
    try { sessionStorage.setItem(DISMISS_KEY, session()?.user?.id || ''); } catch {}
    $('guest-import').hidden = true;
  });

  /* ------------------------------------------------------------ turmas */
  $('classes-section').addEventListener('toggle', () => { if ($('classes-section').open) renderClasses(); });
  const roomOptions = (select, withAll) => { if (withAll) select.append(new Option('Qualquer sala', '')); ROOMS.forEach(r => select.append(new Option('Sala ' + pad2(r.id) + ' · ' + r.title, String(r.id)))); };
  function miniForm(fields, submitLabel, onSubmit) {
    const f = el('form', undefined, 'account-form inline-form'); f.noValidate = true;
    for (const x of fields) f.append(x);
    const b = el('button', submitLabel, 'primary'); b.type = 'submit';
    const st = el('p', undefined, 'form-status'); st.setAttribute('role', 'status');
    f.append(b, st);
    f.addEventListener('submit', async e => { e.preventDefault(); b.disabled = true; try { const r = await onSubmit(f); st.textContent = r.message || (r.ok ? 'Pronto.' : 'Não foi possível concluir.'); st.className = 'form-status ' + (r.ok ? 'ok' : 'error'); if (r.ok) setTimeout(renderClasses, 700); } finally { b.disabled = false; } });
    return f;
  }
  function labeled(text, input) { const id = 'f-' + Math.random().toString(36).slice(2, 8); input.id = id; const l = el('label', text); l.htmlFor = id; return [l, input]; }
  function checkbox(text, name) { const l = el('label', undefined, 'check'); const i = el('input'); i.type = 'checkbox'; i.name = name; l.append(i, el('span', ' ' + text)); return l; }
  async function renderClasses() {
    const box = $('classes-content');
    box.replaceChildren(el('p', 'Carregando turmas…'));
    const r = await api('GET', '/classes');
    box.replaceChildren();
    if (!r.ok) { box.append(el('p', r.message || 'Não foi possível carregar as turmas.', 'form-status error')); return; }
    // Estudante (e qualquer perfil): entrar em turma com código.
    if (r.enrolled.length) {
      box.append(el('h4', 'Turmas em que você participa'));
      for (const c of r.enrolled) {
        const card = el('div', undefined, 'class-card');
        card.append(el('strong', c.name), el('small', 'Professor(a): ' + c.teacher));
        if (c.activities.length) { const ul = el('ul'); c.activities.forEach(a => ul.append(el('li', activityText(a)))); card.append(ul); } else card.append(el('p', 'Nenhuma atividade proposta ainda.'));
        const leave = el('button', 'Sair da turma', 'text-button'); leave.type = 'button';
        leave.onclick = async () => { await api('POST', '/classes/' + c.id + '/leave', {}); renderClasses(); };
        card.append(leave); box.append(card);
      }
    }
    const code = el('input'); code.name = 'code'; code.maxLength = 6; code.autocomplete = 'off'; code.setAttribute('inputmode', 'text'); code.style.textTransform = 'uppercase';
    box.append(el('h4', 'Entrar em uma turma'), el('p', 'O professor vê seu nome e seu progresso educativo nesta turma, nunca seu e-mail. Você pode sair quando quiser.', 'form-hint'),
      miniForm([...labeled('Código da turma', code), checkbox('Tenho menos de 18 anos', 'minor'), checkbox('Tenho autorização do meu responsável para participar', 'guardianConsent')], 'Entrar na turma',
        f => { if (!f.code.value.trim()) return {ok: false, message: 'Informe o código da turma.'}; if (f.minor.checked && !f.guardianConsent.checked) return {ok: false, message: 'Menores de 18 anos precisam da autorização de um responsável.'}; return api('POST', '/classes/join', {code: f.code.value.trim(), minor: f.minor.checked, guardianConsent: f.guardianConsent.checked}).then(x => x.ok ? {ok: true, message: 'Você entrou na turma ' + x.class.name + '.'} : x); }));
    // Professor.
    if (r.teacherStatus && !r.canTeach) box.append(el('p', r.teacherStatus === 'rejected' ? 'A verificação do perfil de professor foi recusada. Procure a equipe do museu.' : 'Seu perfil de professor aguarda verificação pela equipe do museu. Depois disso você poderá criar turmas.', 'notice'));
    if (r.canTeach) {
      const nm = el('input'); nm.name = 'name'; nm.maxLength = 60;
      box.append(el('h4', 'Minhas turmas (professor)'), miniForm(labeled('Nome da nova turma', nm), 'Criar turma', f => api('POST', '/classes', {name: f.name.value}).then(x => x.ok ? {ok: true, message: 'Turma criada. Código: ' + x.class.code} : x)));
      for (const c of r.teaching) box.append(teacherCard(c));
    }
  }
  const KIND = {quiz: 'Quiz', missao: 'Missão', visita: 'Visita'};
  const activityText = a => KIND[a.kind] + ': ' + a.title + (a.room ? ' · Sala ' + pad2(a.room) : '');
  function teacherCard(c) {
    const card = el('div', undefined, 'class-card');
    card.append(el('strong', c.name), el('small', 'Código para os estudantes: ' + c.code + ' · ' + c.members.length + ' estudante(s)'));
    if (c.members.length) {
      const t = el('table', undefined, 'mini-table'); const cap = el('caption', 'Progresso dos estudantes de ' + c.name); t.append(cap);
      const head = el('tr'); ['Estudante', 'Pontos', 'Nível', 'Salas exploradas', 'Quizzes', 'Missões', ''].forEach(h => { const th = el('th', h); th.scope = 'col'; head.append(th); }); t.append(wrap('thead', head));
      const body = el('tbody');
      for (const m of c.members) {
        const tr = el('tr'); const th = el('th', m.name + (m.minor ? ' (menor; autorização: ' + (m.guardianConsent ? 'sim' : 'não') + ')' : '')); th.scope = 'row'; tr.append(th);
        [fmtPts(m.points), m.level, m.roomsExplored + '/6', String(m.quizzesDone), m.missionsDone + '/6'].forEach(v => tr.append(el('td', v)));
        const td = el('td'); const rm = el('button', 'Remover', 'text-button'); rm.type = 'button'; rm.setAttribute('aria-label', 'Remover ' + m.name + ' da turma');
        rm.onclick = async () => { if (rm.dataset.armed) { await api('DELETE', '/classes/' + c.id + '/members/' + m.userId); renderClasses(); } else { rm.dataset.armed = '1'; rm.textContent = 'Confirmar remoção'; } };
        td.append(rm); tr.append(td); body.append(tr);
      }
      t.append(body); const scroll = el('div', undefined, 'table-scroll'); scroll.append(t); card.append(scroll);
    }
    if (c.activities.length) { const ul = el('ul'); c.activities.forEach(a => ul.append(el('li', activityText(a)))); card.append(el('h5', 'Atividades propostas'), ul); }
    const title = el('input'); title.name = 'title'; title.maxLength = 80;
    const kind = el('select'); kind.name = 'kind'; Object.entries(KIND).forEach(([v, l]) => kind.append(new Option(l, v)));
    const room = el('select'); room.name = 'room'; roomOptions(room, true);
    card.append(miniForm([...labeled('Nova atividade', title), ...labeled('Tipo', kind), ...labeled('Sala', room)], 'Propor atividade',
      f => api('POST', '/classes/' + c.id + '/activities', {title: f.title.value, kind: f.kind.value, room: f.room.value || null}).then(x => x.ok ? {ok: true, message: 'Atividade proposta.'} : x)));
    const del = el('button', 'Excluir turma', 'text-button danger-text'); del.type = 'button';
    del.onclick = async () => { if (del.dataset.armed) { await api('DELETE', '/classes/' + c.id); renderClasses(); } else { del.dataset.armed = '1'; del.textContent = 'Confirmar exclusão da turma'; } };
    card.append(del);
    return card;
  }

  /* ------------------------------------------------------------ ranking e passaporte */
  let rankTab = 'passport', period = 'all';
  function setRankTab(name) {
    rankTab = name;
    document.querySelectorAll('[data-rtab]').forEach(t => { const on = t.dataset.rtab === name; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; });
    document.querySelectorAll('.ranking-panel').forEach(p => p.hidden = p.id !== 'rpanel-' + name);
    if (name === 'passport') renderPassport();
    if (name === 'board') renderBoard();
    if (name === 'rules') renderRules();
    if (name === 'diary') renderDiary();
  }
  wireTabs('[data-rtab]', 'rtab', setRankTab);
  roomOptions($('board-room'), false);
  $('board-room').addEventListener('change', renderBoard);
  document.querySelectorAll('[data-period]').forEach(b => b.addEventListener('click', () => {
    period = b.dataset.period;
    document.querySelectorAll('[data-period]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    renderBoard();
  }));

  function modeText(p) {
    if (scoreMode() === 'convidado') return 'Modo convidado · pontuação LOCAL DEMONSTRATIVA, salva só neste navegador. Não existe ranking público sem conta e servidor configurado.';
    return p?.participating ? 'Conta conectada · você participa do ranking público como «' + (meta().nickname || '') + '». Pontos validados pelo servidor.' : 'Conta conectada · você não participa do ranking público. Seus pontos continuam no passaporte; ative a participação no perfil quando quiser.';
  }

  function openRanking(tab = 'passport') {
    $('ranking-mode').textContent = modeText(null);
    deps.openDialog($('ranking-dialog'));
    setRankTab(tab);
  }

  async function renderPassport() {
    const root = $('rpanel-passport');
    root.replaceChildren(el('p', 'Carregando passaporte…'));
    const p = await loadPassport();
    $('ranking-mode').textContent = modeText(p);
    const s = p.summary;
    root.replaceChildren();
    const card = el('div', undefined, 'level-card');
    card.append(el('span', 'NÍVEL ' + (s.level.index + 1) + ' DE ' + LEVELS.length, 'eyebrow'), el('h3', s.level.name), el('p', fmtPts(s.points) + (s.level.next ? ' · faltam ' + fmtPts(s.level.toNext) + ' para ' + s.level.next.name : ' · nível máximo alcançado')));
    const bar = el('div', undefined, 'level-bar'); bar.setAttribute('role', 'progressbar'); bar.setAttribute('aria-label', 'Progresso até o próximo nível'); bar.setAttribute('aria-valuemin', '0'); bar.setAttribute('aria-valuemax', '100'); bar.setAttribute('aria-valuenow', String(Math.round(s.level.progress * 100)));
    const fill = el('span'); fill.style.width = (s.level.progress * 100) + '%'; bar.append(fill); card.append(bar);
    if (p.mode === 'conta' && p.positions) {
      const pos = el('p', undefined, 'positions');
      pos.textContent = p.participating ? ['all', 'week', 'month'].map(k => PERIOD_LABEL[k] + ': ' + (p.positions[k]?.position ? p.positions[k].position + 'º' : '—')).join(' · ') : 'Posição: você não participa do ranking público.';
      card.append(pos);
    } else if (p.mode === 'convidado') card.append(el('p', 'Sem posição: convidados não participam de ranking público.', 'positions'));
    if (p.offline && p.message) card.append(el('p', p.message, 'form-status error'));
    root.append(card, statGrid(p));

    root.append(el('h3', 'Medalhas e conquistas'));
    const medals = el('ul', undefined, 'medal-grid');
    for (const a of s.achievements) {
      const li = el('li', undefined, 'medal' + (a.unlocked ? ' unlocked' : ''));
      li.append(el('span', a.unlocked ? a.icon : '🔒', 'medal-icon'), el('strong', a.title), el('small', a.description), el('span', a.unlocked ? 'Desbloqueada' : 'Bloqueada', 'visually-hidden'));
      medals.append(li);
    }
    root.append(medals);

    // Carimbos: um por sala visitada.
    root.append(el('h3', 'Carimbos das salas'));
    const stamps = el('ul', undefined, 'stamp-grid');
    for (const r of ROOMS) {
      const at = loadScore().rooms[r.id], li = el('li', undefined, 'stamp' + (at ? ' stamped' : ''));
      li.append(el('span', pad2(r.id), 'stamp-num'), el('strong', r.title), el('small', at ? 'Visitada em ' + fmtDate(at) : 'Ainda não visitada'));
      stamps.append(li);
    }
    root.append(stamps);

    root.append(el('h3', 'Missões de investigação'));
    root.append(investigationList(s.investigations));

    root.append(el('h3', 'Desafios de domínio'));
    const ml = el('ul', undefined, 'mission-list');
    for (const m of s.missions) { const li = el('li', undefined, m.done ? 'done' : ''); li.append(el('strong', (m.done ? '✓ ' : '○ ') + m.title), el('small', m.description + (m.done ? ' Concluída.' : ''))); ml.append(li); }
    root.append(ml);

    const diary = el('details', undefined, 'profile-section'); diary.append(el('summary', 'Diário de descobertas (' + s.diary.length + ')'));
    if (s.diary.length) { const ol = el('ol', undefined, 'diary'); s.diary.forEach(d => ol.append(el('li', fmtDate(d.at) + ' · ' + (CATALOG.find(x => x.id === d.id)?.name || d.id)))); diary.append(ol); }
    else diary.append(el('p', 'Conheça um presidente abrindo a ficha de um busto para começar seu diário.'));
    const hist = el('details', undefined, 'profile-section'); hist.append(el('summary', 'Histórico de pontuação'));
    if (s.history.length) { const ol = el('ol', undefined, 'diary'); s.history.slice(0, 40).forEach(h => ol.append(el('li', fmtDate(h.at) + ' · +' + h.points + ' · ' + awardLabel(h.id)))); hist.append(ol); }
    else hist.append(el('p', 'Nenhum ponto ainda.'));
    root.append(diary, hist);
  }

  /** Lista de missões de investigação com etapas e retorno educativo. */
  function investigationList(list) {
    const ul = el('ul', undefined, 'mission-list investigations');
    for (const m of list) {
      const li = el('li', undefined, m.complete ? 'done' : '');
      li.append(el('strong', (m.complete ? '✓ ' : m.started ? '◐ ' : '○ ') + m.title + ' · Sala ' + pad2(m.room)), el('small', m.goal));
      const bar = el('div', undefined, 'level-bar mission-bar'); bar.setAttribute('role', 'progressbar'); bar.setAttribute('aria-label', 'Etapas de ' + m.title); bar.setAttribute('aria-valuemin', '0'); bar.setAttribute('aria-valuemax', String(m.total)); bar.setAttribute('aria-valuenow', String(m.done));
      const fill = el('span'); fill.style.width = (m.done / m.total * 100) + '%'; bar.append(fill);
      const steps = el('ol', undefined, 'mission-steps');
      for (const st of m.steps) { const s2 = el('li', (st.done ? '✓ ' : '○ ') + st.label, st.done ? 'done' : ''); steps.append(s2); }
      li.append(bar, el('small', m.done + ' de ' + m.total + ' etapas'), steps);
      if (m.complete) li.append(el('p', 'Retorno: ' + m.debrief, 'mission-debrief'));
      ul.append(li);
    }
    return ul;
  }

  /** Diário de descobertas: funciona sem a sala 3D, com atalhos para fichas, objetos e guias. */
  function renderDiary() {
    const root = $('rpanel-diary'), score = loadScore(), s = summarize(score);
    root.replaceChildren(el('p', 'Tudo o que você descobriu na visita, com atalhos para revisar. Nada aqui exige caminhar pela sala 3D.', 'ranking-mode'));
    const btn = (label, fn) => { const b = el('button', label, 'text-button'); b.type = 'button'; b.onclick = fn; return b; };
    const section = (title, count, build, empty) => {
      const d = el('details', undefined, 'profile-section diary-section'); d.open = count > 0;
      d.append(el('summary', title + ' (' + count + ')'));
      if (count) d.append(build()); else d.append(el('p', empty, 'empty-state'));
      root.append(d);
    };
    section('Presidentes conhecidos', s.diary.length, () => { const ol = el('ol', undefined, 'diary'); for (const d of s.diary) { const p = CATALOG.find(x => x.id === d.id); const li = el('li', fmtDate(d.at) + ' · ' + (p?.name || d.id) + ' '); if (p) li.append(btn('Abrir ficha', () => { $('ranking-dialog').close(); deps.openPanel?.(p.id); })); ol.append(li); } return ol; }, 'Abra a ficha de um presidente para começar.');
    const seen = s.objectsSeen.map(o => ({...o, obj: objectById(o.id)})).filter(o => o.obj);
    const docs = seen.filter(o => ['documento', 'livro', 'cedula'].includes(o.obj.kind)), things = seen.filter(o => !docs.includes(o));
    const objList = list => () => { const ol = el('ol', undefined, 'diary'); for (const o of list) { const li = el('li', fmtDate(o.at) + ' · ' + o.obj.title + ' (Sala ' + pad2(o.obj.room) + ') '); li.append(btn('Rever', () => { $('ranking-dialog').close(); deps.openObject?.(o.id); })); ol.append(li); } return ol; };
    section('Documentos encontrados', docs.length, objList(docs), 'Examine um documento numa vitrine ou pelo botão “Objetos desta sala”.');
    section('Objetos examinados', things.length, objList(things), 'Mapas, plantas, máquinas e cédulas aparecem aqui depois de examinados.');
    section('Personagens encontrados', s.guidesMet.length, () => { const ol = el('ol', undefined, 'diary'); for (const r of s.guidesMet) { const g = guideByRoom(r); const li = el('li', 'Sala ' + pad2(r) + ' · ' + g.short + ' (' + g.role + ') '); li.append(btn('Conversar de novo', () => { $('ranking-dialog').close(); deps.openGuide?.(r); })); ol.append(li); } return ol; }, 'Converse com o guia translúcido de uma sala.');
    section('Missões realizadas', s.investigations.filter(m => m.started).length, () => investigationList(s.investigations.filter(m => m.started)), 'Pergunte ao guia: “Você tem alguma missão para mim?”.');
    // Recomendações a partir do que falta, sem inventar conteúdo.
    const recs = [];
    for (const r of ROOMS) {
      const q = s.quizzes['sala-' + r.id];
      if (q && q.best < 0.8) recs.push({text: 'Sala ' + pad2(r.id) + ': seu melhor resultado no quiz foi ' + Math.round(q.best * 100) + '%. Reveja as fichas e tente de novo.', action: ['Refazer o quiz', () => { $('ranking-dialog').close(); deps.startRoomQuiz?.(r.id); }]});
      if (score.rooms[r.id]) {
        const pending = OBJECTS.filter(o => o.room === r.id && !score.objects[o.id]);
        if (pending.length) recs.push({text: 'Sala ' + pad2(r.id) + ': ainda falta examinar ' + pending.map(o => '“' + o.title + '”').join(' e ') + '.', action: ['Examinar', () => { $('ranking-dialog').close(); deps.openObject?.(pending[0].id); }]});
        if (!score.guides[r.id]) recs.push({text: 'Sala ' + pad2(r.id) + ': converse com ' + guideByRoom(r.id).short.toLowerCase() + ' para entender o contexto.', action: ['Conversar', () => { $('ranking-dialog').close(); deps.openGuide?.(r.id); }]});
      }
    }
    section('Conteúdos recomendados para revisar', recs.length, () => { const ul = el('ul', undefined, 'diary'); for (const r of recs) { const li = el('li', r.text + ' '); li.append(btn(r.action[0], r.action[1])); ul.append(li); } return ul; }, 'Nada pendente nas salas que você visitou. Que tal a revisão geral?');
  }

  async function renderBoard() {
    const root = $('board-content');
    const room = $('board-room').value ? Number($('board-room').value) : null;
    root.replaceChildren(el('p', 'Carregando classificação…'));
    const r = await loadRanking({period, room});
    root.replaceChildren();
    if (r.demo) root.append(el('p', 'Ranking local demonstrativo: mostra somente a pontuação deste dispositivo. Não há outros visitantes aqui e nenhum dado é enviado. Crie uma conta (com servidor configurado) para participar do ranking real.', 'notice'));
    if (!r.ok) { root.append(el('p', r.message || 'Não foi possível carregar o ranking.', 'form-status error')); return; }
    const scope = PERIOD_LABEL[period] + (room ? ' · Sala ' + pad2(room) + ' · ' + ROOMS.find(x => x.id === room).title : ' · todas as salas');
    if (!r.entries.length) root.append(el('p', 'Ainda não há pontuação nesta classificação (' + scope + ').', 'empty-state'));
    else {
      const t = el('table', undefined, 'rank-table');
      t.append(el('caption', 'Classificação ' + scope + (r.demo ? ' (demonstrativa)' : ' · ' + r.participants + ' participante(s)')));
      const head = el('tr'); ['Posição', 'Apelido', 'Nível', 'Pontos'].forEach(h => { const th = el('th', h); th.scope = 'col'; head.append(th); });
      t.append(wrap('thead', head));
      const body = el('tbody');
      for (const e of r.entries) {
        const tr = el('tr', undefined, e.me ? 'me' : '');
        if (e.me) tr.setAttribute('aria-current', 'true');
        tr.append(el('td', e.position + 'º' + (e.position <= 3 ? ' ' + ['🥇', '🥈', '🥉'][e.position - 1] : '')));
        const th = el('th', e.nickname + (e.me && !r.demo ? ' (você)' : '')); th.scope = 'row'; tr.append(th);
        tr.append(el('td', e.level), el('td', fmtPts(e.points)));
        body.append(tr);
      }
      t.append(body);
      const scroll = el('div', undefined, 'table-scroll'); scroll.append(t); root.append(scroll);
      root.append(el('p', 'Empates: mesma pontuação, mesma posição; aparece antes quem chegou primeiro a ela. Somente quem optou por participar é exibido, pelo apelido.', 'form-hint'));
    }
    if (!r.demo && r.me) {
      if (!r.me.participating) {
        const box = el('div', undefined, 'notice');
        box.append(el('p', 'Você tem ' + fmtPts(r.me.points) + ' nesta classificação, mas não aparece porque não participa do ranking público.'));
        const b = el('button', 'Participar do ranking', 'primary'); b.type = 'button';
        b.onclick = async () => { b.disabled = true; const x = await updateProfile({rankingOptIn: true}); if (x.ok) renderBoard(); else { b.disabled = false; box.append(el('p', x.message || 'Não foi possível alterar.', 'form-status error')); } };
        box.append(b); root.append(box);
      } else if (r.me.position && !r.entries.some(e => e.me)) root.append(el('p', 'Sua posição: ' + r.me.position + 'º, com ' + fmtPts(r.me.points) + '.', 'form-hint'));
    }
    if (!r.demo && !session()) root.append(el('p', 'Entre na sua conta para ver sua posição.', 'form-hint'));
  }

  function renderRules() {
    const root = $('rpanel-rules');
    if (root.childElementCount) return;
    root.append(el('p', 'O ranking reconhece aprendizagem, não repetição. Cada recompensa conta uma única vez por pessoa: recarregar a página, reabrir uma ficha ou refazer um quiz não gera pontos repetidos. A participação no ranking público é opcional.'));
    const t = el('table', undefined, 'rank-table'); t.append(el('caption', 'Pontuação por atividade educativa'));
    const rows = [['Conhecer um presidente pela primeira vez', POINTS.meet], ['Concluir um quiz (cada sala e a revisão geral, uma vez)', POINTS.quiz], ['Acertar uma questão na primeira tentativa', POINTS.firstTry], ['Explorar todos os presidentes de uma sala', POINTS.explore], ['Concluir uma missão histórica (sala explorada + 80% no quiz da sala)', POINTS.mission], ['Finalizar a visita às seis salas', POINTS.tour]];
    const head = el('tr'); ['Atividade', 'Pontos'].forEach(h => { const th = el('th', h); th.scope = 'col'; head.append(th); }); t.append(wrap('thead', head));
    const body = el('tbody'); rows.forEach(([a, p]) => { const tr = el('tr'); const th = el('th', a); th.scope = 'row'; tr.append(th, el('td', '+' + p)); body.append(tr); }); t.append(body);
    const lv = el('table', undefined, 'rank-table'); lv.append(el('caption', 'Níveis de explorador (máximo possível: ' + fmtPts(MAX_POINTS) + ')'));
    const lh = el('tr'); ['Nível', 'A partir de'].forEach(h => { const th = el('th', h); th.scope = 'col'; lh.append(th); }); lv.append(wrap('thead', lh));
    const lb = el('tbody'); LEVELS.forEach(l => { const tr = el('tr'); const th = el('th', l.name); th.scope = 'row'; tr.append(th, el('td', fmtPts(l.min))); lb.append(tr); }); lv.append(lb);
    const integrity = el('ul');
    ['Com conta, os pontos são calculados e validados pelo servidor a partir das suas ações; o navegador não envia pontos.', 'As respostas dos quizzes são conferidas no servidor; a "primeira tentativa" é a primeira vez que você responde aquela questão.', 'Missões, exploração de sala e percurso completo só são concedidos quando os requisitos foram cumpridos.', 'Quizzes enviados em sequência muito rápida não pontuam (proteção contra automação).', 'O ranking mostra apenas apelidos de quem escolheu participar. Nome e e-mail nunca aparecem.', 'Sem conta, a pontuação é local e demonstrativa.']
      .forEach(x => integrity.append(el('li', x)));
    root.append(t, lv, el('h3', 'Integridade e privacidade'), integrity);
  }

  /* ------------------------------------------------------------ pontuação e HUD */
  function updateHud() {
    const s = summarize(loadScore());
    const hud = $('hud-points');
    if (hud) hud.textContent = fmtPts(s.points) + (scoreMode() === 'convidado' ? ' (local)' : '');
  }

  /** Registra uma ação educativa e avisa os pontos ganhos. Ações já registradas não geram chamada à rede. */
  async function award(action) {
    const local = loadScore();
    if (action.type === 'meet' && local.met[action.id]) return;
    if (action.type === 'room' && local.rooms[action.room]) return;
    if (action.type === 'guide' && local.guides[action.room]) return;
    if (action.type === 'object' && local.objects[action.id]) return;
    const before = summarize(local);
    const r = await recordAction(action);
    updateHud();
    if (action.type === 'quiz' && r.reason === 'too-fast') { deps.toast('Quiz registrado sem novos pontos: aguarde alguns segundos entre um quiz e outro.'); return; }
    // Etapa de missão de investigação cumprida (mesmo sem pontos, como conversar com o guia).
    const prog = r.summary?.investigations || investigationProgress(loadScore());
    const advanced = prog.find(m => { const b = before.investigations.find(x => x.id === m.id); return b && m.done > b.done; });
    const finished = r.gained?.find(g => g.kind === 'investigation');
    if (!r.gained?.length) { if (advanced && !advanced.complete) deps.toast('Missão “' + advanced.title + '”: ' + advanced.done + ' de ' + advanced.total + ' etapas.'); return; }
    if (finished) { const m = prog.find(x => 'investigation:' + x.id === finished.id); if (m) { deps.toast('Missão concluída: ' + m.title + '. ' + m.debrief + ' (+' + finished.points + ' pts)'); return; } }
    if (advanced && !advanced.complete) setTimeout(() => deps.toast('Missão “' + advanced.title + '”: ' + advanced.done + ' de ' + advanced.total + ' etapas.'), 4600);
    const total = r.gained.reduce((n, g) => n + g.points, 0);
    const after = r.summary;
    const parts = ['+' + total + ' pontos de explorador' + (r.mode === 'convidado' ? ' (local)' : '') + ': ' + r.gained[0].label + (r.gained.length > 1 ? ' e mais ' + (r.gained.length - 1) + ' conquista(s)' : '') + '.'];
    if (after && after.level.id !== before.level.id) parts.push('Novo nível: ' + after.level.name + '!');
    const newMedals = after ? after.achievements.filter(a => a.unlocked && !before.achievements.find(b => b.id === a.id)?.unlocked) : [];
    if (newMedals.length) parts.push('Medalha: ' + newMedals.map(m => m.icon + ' ' + m.title).join(', ') + '.');
    deps.toast(parts.join(' '));
  }

  updateHud();
  return {openAccount, openRanking, award, updateHud, refreshProfile: () => session() && renderProfile()};
}

/** Converte um quiz concluído na ação enviada ao servidor (texto da alternativa, porque a ordem é sorteada). */
export function quizAction(questions, answers, scope, room) {
  return {type: 'quiz', scope: scope === 'all' ? 'all' : 'room', room, answers: questions.map((q, i) => ({id: q.id, option: q.options[answers[i]] ?? ''}))};
}
