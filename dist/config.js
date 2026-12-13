// Configuração opcional do backend. Não contém segredos.
// Exemplo: window.GP_BACKEND = { provider: 'local', url: 'http://localhost:8787' };
// O parâmetro ?backend= só vale em desenvolvimento local (localhost/127.0.0.1).
// Além disso, account.js só aceita servidores do mesmo domínio, de localhost
// ou da lista GP_ALLOWED_BACKENDS.
(function () {
  try {
    const host = window.location.hostname;
    if (host !== 'localhost' && host !== '127.0.0.1') return;
    const params = new URLSearchParams(window.location.search);
    const backend = params.get('backend');
    if (backend && !window.GP_BACKEND) {
      window.GP_BACKEND = { provider: 'local', url: backend };
    }
  } catch (error) {}
})();