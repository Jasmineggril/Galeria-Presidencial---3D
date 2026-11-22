/** Validação dos formulários de conta (pura, testada em Node).
 * Mensagens em linguagem simples; a validação final continua no servidor.
 */
export const MIN_PASSWORD = 6;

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
  if (v.length > 128) return 'A senha pode ter no máximo 128 caracteres.';
  return null;
}
function collect(map) { const out = {}; for (const [k, v] of Object.entries(map)) if (v) out[k] = v; return out; }
export function validateSignIn({email, password} = {}) { return collect({email: validateEmail(email), password: password ? null : 'Informe sua senha.'}); }
export function validateSignUp({name, email, password} = {}) {
  const n = String(name || '').trim();
  return collect({name: !n ? 'Informe seu nome.' : n.length > 60 ? 'Use no máximo 60 caracteres.' : null, email: validateEmail(email), password: validatePassword(password)});
}
