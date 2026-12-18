/* PPS Pro — boot */
(function (P) {
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); P.installEvt = e; if (P.S.user && P.S.route === 'profile') P.render(); });
  window.addEventListener('appinstalled', () => { P.installEvt = null; });
  window.addEventListener('error', e => console.error('[PPS]', e.message));
  window.addEventListener('unhandledrejection', e => console.error('[PPS]', e.reason));

  async function boot() {
    try {
      await P.db.open();
      const uid = P.auth.getSession();
      if (uid) {
        const user = await P.db.get('users', uid);
        if (user) { await P.startSession(user); return; }
        P.auth.clearSession();
      }
      P.renderAuth();
    } catch (e) {
      console.error(e);
      document.getElementById('root').innerHTML = `<div class="auth-card" style="min-height:100vh"><div class="card"><h2>Storage unavailable</h2><p>${P.esc(e.message)}</p><p class="small muted">PPS Pro stores your data in the browser's IndexedDB. Private/incognito windows in some browsers block it — open the app in a normal window.</p></div></div>`;
    }
  }

  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(err => console.warn('SW registration failed', err)));
  }
  boot();
})(window.PPS);
