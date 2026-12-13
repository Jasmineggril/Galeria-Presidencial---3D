/** Validação dos formulários de conta (pura, testada em Node e usada também pelo servidor).
 * Mensagens em linguagem simples; a validação final continua no servidor.
 */
export const MIN_PASSWORD = 8;
export const MAX_PASSWORD = 128;
export const NICKNAME_MIN = 3;
export const NICKNAME_MAX = 20;
export const PROFILE_TYPES = Object.freeze([
  {id: 'visitante', label: 'Visitante', description: 'Explora o museu individualmente.'},
  {id: 'estudante', label: 'Estudante', description: 'Acompanha missões, quizzes, progresso e conquistas; pode entrar em turmas.'},
  {id: 'professor', label: 'Professor', description: 'Organiza turmas e atividades após verificação pela equipe do museu.'}
]);

/** Termos reservados ou impróprios para apelidos públicos (lista mínima; a moderação completa é feita pela equipe). */
const BLOCKED_NICKNAME_PARTS = ['admin', 'moderador', 'moderadora', 'suporte', 'oficial', 'galeriapresidencial', 'root', 'sistema',
  'porra', 'caralho', 'merda', 'puta', 'buceta', 'viado', 'nazista', 'hitler'];

export function foldText(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}
/** Forma canônica para comparar apelidos (sem acento, maiúsculas nem separadores). */
export function nicknameKey(nickname) {
  return foldText(nickname).replace(/[._-]/g, '');
}

export function validateEmail(email) {
  const v = String(email || '').trim();
  if (!v) return 'Informe seu e-mail.';
  if (v.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return 'Confira o e-mail: ele deve ter o formato nome@exemplo.com.';
  return null;
}

export function validatePassword(password) {
  const v = String(password || '');
  if (!v) return 'Informe sua senha.';
  if (v.length < MIN_PASSWORD) return `A senha precisa ter pelo menos ${MIN_PASSWORD} caracteres.`;
  if (v.length > MAX_PASSWORD) return `A senha pode ter no máximo ${MAX_PASSWORD} caracteres.`;
  if (!/[A-Za-zÀ-ÿ]/.test(v) || !/\d/.test(v)) return 'Use letras e números na senha.';
  return null;
}

/** Força estimada da senha: 0 (muito fraca) a 4 (forte). Apenas orientação visual. */
export function passwordStrength(password) {
  const v = String(password || '');
  if (!v) return {score: 0, label: 'Digite uma senha'};
  let score = 0;
  if (v.length >= MIN_PASSWORD) score++;
  if (v.length >= 12) score++;
  if (/[a-z]/.test(v) && /[A-Z]/.test(v)) score++;
  if (/\d/.test(v) && /[^A-Za-z0-9]/.test(v)) score++;
  if (/^(.)\1+$/.test(v) || /^(12345678|password|senha123|abcdefgh|qwerty)/i.test(v)) score = 0;
  if (v.length < MIN_PASSWORD) score = Math.min(score, 1);
  const labels = ['Muito fraca', 'Fraca', 'Razoável', 'Boa', 'Forte'];
  return {score, label: labels[score]};
}

export function validateNickname(nickname) {
  const v = String(nickname || '').trim();
  if (!v) return 'Escolha um apelido público.';
  if (v.length < NICKNAME_MIN || v.length > NICKNAME_MAX) return `O apelido deve ter de ${NICKNAME_MIN} a ${NICKNAME_MAX} caracteres.`;
  if (!/^[\p{L}\p{N}._-]+$/u.test(v)) return 'Use apenas letras, números, ponto, hífen ou sublinhado, sem espaços.';
  if (v.includes('@')) return 'O apelido não pode ser um e-mail.';
  const key = nicknameKey(v);
  if (BLOCKED_NICKNAME_PARTS.some(w => key.includes(w))) return 'Este apelido não está disponível. Escolha outro.';
  return null;
}

export function validateName(name) {
  const n = String(name || '').trim();
  if (!n) return 'Informe seu nome.';
  if (n.length > 60) return 'Use no máximo 60 caracteres.';
  return null;
}

function collect(map) { const out = {}; for (const [k, v] of Object.entries(map)) if (v) out[k] = v; return out; }

export function validateSignIn({email, password} = {}) { return collect({email: validateEmail(email), password: password ? null : 'Informe sua senha.'}); }

/** Cadastro: o campo `confirm` e os aceites só são verificados quando presentes no formulário. */
export function validateSignUp({name, nickname, email, password, confirm, acceptTerms, profileType} = {}, {full = false} = {}) {
  return collect({
    name: validateName(name),
    nickname: full || nickname !== undefined ? validateNickname(nickname) : null,
    email: validateEmail(email),
    password: validatePassword(password),
    confirm: (full || confirm !== undefined) && confirm !== password ? 'As senhas não coincidem.' : null,
    acceptTerms: (full || acceptTerms !== undefined) && !acceptTerms ? 'É preciso aceitar os termos de uso e a política de privacidade.' : null,
    profileType: profileType !== undefined && !PROFILE_TYPES.some(t => t.id === profileType) ? 'Escolha um tipo de perfil.' : null
  });
}

export function validatePasswordChange({current, next, confirm} = {}) {
  return collect({
    current: current ? null : 'Informe a senha atual.',
    next: validatePassword(next) || (next === current ? 'A nova senha deve ser diferente da atual.' : null),
    confirm: confirm !== next ? 'As senhas não coincidem.' : null
  });
}
