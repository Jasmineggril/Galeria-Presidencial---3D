/** Conta e persistência do visitante.
 *
 * O modo convidado funciona sem backend. A sincronização entre dispositivos
 * exige um provedor configurado por variáveis de ambiente/infraestrutura.
 * Este módulo nunca armazena senhas e nunca simula autenticação com
 * localStorage: sem backend, apenas o modo convidado é anunciado.
 */
export const ACCOUNT_STORAGE_KEY = 'gp.account.session';

export function isAllowedBackendUrl(url) {
  if (!url) return false;
  try {
    const u = new URL(url, window.location.origin);
    if (u.origin === window.location.origin) return true;
    if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
      return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(u.origin);
    }
    const allow = (window.GP_ALLOWED_BACKENDS || []);
    if (Array.isArray(allow) && allow.includes(u.origin)) return /^https:/.test(u.protocol);
    return false;
  } catch (error) {
    return false;
  }
}

export function backendConfig() {
  const cfg = (typeof window !== 'undefined' && window.GP_BACKEND) || {};
  const url = (cfg.url || '').replace(/\/$/, '');
  const allowed = isAllowedBackendUrl(url);
  const provider = cfg.provider || 'none';
  const needsKey = provider !== 'local' && provider !== 'none';
  return {
    provider,
    url: allowed ? url : '',
    anonKey: cfg.anonKey || '',
    // Só anuncia recuperação por e-mail quando o servidor declara envio configurado.
    passwordRecovery: cfg.passwordRecovery === true,
    configured: Boolean(allowed && url && (needsKey ? cfg.anonKey : true))
  };
}

export function isGuestMode() {
  return !backendConfig().configured;
}

export function loadSession() {
  try {
    const raw = localStorage.getItem(ACCOUNT_STORAGE_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw);
    if (!session || !session.accessToken || !session.user) return null;
    return session;
  } catch (error) {
    return null;
  }
}

export function saveSession(session) {
  if (!session) {
    localStorage.removeItem(ACCOUNT_STORAGE_KEY);
    return null;
  }
  localStorage.setItem(ACCOUNT_STORAGE_KEY, JSON.stringify(session));
  return session;
}

export function clearSession() {
  localStorage.removeItem(ACCOUNT_STORAGE_KEY);
}

/** Chamada à API. Uma resposta 401 numa rota autenticada encerra a sessão local (expirada ou revogada). */
export async function api(method, path, body, {auth = true} = {}) {
  const cfg = backendConfig();
  if (!cfg.configured) return {ok: false, status: 0, reason: 'backend-unconfigured', message: 'Recurso disponível somente com servidor de contas configurado.'};
  const session = loadSession();
  const headers = {'Content-Type': 'application/json'};
  if (cfg.anonKey) headers['apikey'] = cfg.anonKey;
  if (auth && session?.accessToken) headers['Authorization'] = 'Bearer ' + session.accessToken;
  let response;
  try {
    response = await fetch(cfg.url + path, {method, headers, body: body === undefined ? undefined : JSON.stringify(body)});
  } catch (error) {
    return {ok: false, status: 0, reason: 'network', message: 'Não foi possível contatar o servidor. Verifique a conexão e tente novamente.'};
  }
  const data = await response.json().catch(() => ({}));
  if (response.status === 401 && auth && session?.accessToken) {
    clearSession();
    return {...data, ok: false, status: 401, reason: 'session-expired', message: 'Sua sessão expirou. Entre novamente.'};
  }
  return {...data, ok: response.ok && data?.ok !== false, status: response.status};
}

async function post(path, body, token) {
  const cfg = backendConfig();
  const headers = { 'Content-Type': 'application/json' };
  if (cfg.anonKey) headers['apikey'] = cfg.anonKey;
  if (token) headers['Authorization'] = 'Bearer ' + token;
  const response = await fetch(cfg.url + path, { method: 'POST', headers, body: JSON.stringify(body) });
  const data = await response.json().catch(() => ({}));
  return { response, data };
}

/** Cadastro: nome, apelido público, e-mail, senha, tipo de perfil, aceite dos termos e consentimento (separado) para o ranking. */
export async function signUp({name, nickname, email, password, profileType = 'visitante', acceptTerms = false, rankingOptIn = false}) {
  const cfg = backendConfig();
  if (!cfg.configured) {
    return {ok:false, reason:'backend-unconfigured', message:'Cadastro real requer backend configurado. O modo convidado continua disponível.'};
  }
  const {response, data} = await post('/auth/signup', {name, nickname, email, password, profileType, acceptTerms: acceptTerms === true, rankingOptIn: rankingOptIn === true});
  if (!response.ok) return {ok:false, reason:'signup-failed', status: response.status, message:data?.message || 'Não foi possível criar a conta.'};
  const session = data.session || data;
  if (session?.access_token) saveSession({accessToken: session.access_token, user: session.user});
  return {ok:true, session};
}

export async function signIn({email, password}) {
  const cfg = backendConfig();
  if (!cfg.configured) {
    return {ok:false, reason:'backend-unconfigured', message:'Login real requer backend configurado.'};
  }
  const {response, data} = await post('/auth/signin', {email, password});
  if (!response.ok) return {ok:false, reason:'signin-failed', status: response.status, message:data?.message || 'E-mail ou senha incorretos.'};
  const session = data.session || data;
  if (session?.access_token) saveSession({accessToken: session.access_token, refreshToken: session.refresh_token, user: session.user});
  return {ok:true, session};
}

/** Atualiza os dados da conta guardados localmente (nunca a senha). */
function storeUser(user) {
  const s = loadSession();
  if (s && user) saveSession({...s, user});
}

export async function fetchMe() {
  const r = await api('GET', '/me');
  if (r.ok && r.user) storeUser(r.user);
  return r;
}
export async function updateProfile(changes) {
  const r = await api('PUT', '/me', changes);
  if (r.ok && r.user) storeUser(r.user);
  return r;
}
export function changePassword(currentPassword, newPassword) { return api('POST', '/auth/password', {currentPassword, newPassword}); }
export async function deleteAccount(password) {
  const r = await api('DELETE', '/me', {password});
  if (r.ok) clearSession();
  return r;
}
export function exportAccountData() { return api('GET', '/me/export'); }
export function checkNickname(value) { return api('GET', '/auth/nickname?value=' + encodeURIComponent(value), undefined, {auth: false}); }

export async function signOut() {
  const session = loadSession();
  const cfg = backendConfig();
  clearSession();
  if (cfg.configured && session?.accessToken) {
    try { await post('/auth/logout', {}, session.accessToken); } catch (error) {}
  }
  return {ok:true};
}

export async function requestPasswordReset(email) {
  const cfg = backendConfig();
  if (!cfg.configured) {
    return {ok:false, reason:'backend-unconfigured', message:'Recuperação de senha requer backend configurado.'};
  }
  const {response, data} = await post('/auth/recover', {email});
  if (!response.ok) return {ok:false, reason:'reset-failed', message:data?.message || 'Não foi possível solicitar a recuperação.'};
  return {ok:true, message:data?.message || 'Se o e-mail existir, as instruções foram enviadas.'};
}

export function currentAccountLabel() {
  const session = loadSession();
  if (session?.user) return session.user.user_metadata?.nickname || session.user.email || 'Conta conectada';
  return 'Modo convidado';
}