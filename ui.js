/* PPS Pro — UI core: state, persistence, backups, shell, router, modal/toast, auth screens. */
(function (P) {
  const D = P.D;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const PATHS = {
    home: '<path d="M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    activity: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
    bolt: '<path d="M13 2L3 14h9l-1 8 10-12h-9z"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    trend: '<path d="M3 17l6-6 4 4 8-8M15 7h6v6"/>',
    file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    more: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
    download: '<path d="M12 3v12m0 0l-4-4m4 4l4-4M4 21h16"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2M6 6l1 15h10l1-15"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
    x: '<path d="M18 6L6 18M6 6l12 12"/>',
    edit: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    check: '<path d="M20 6L9 17l-5-5"/>',
  };
  const ICON = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[n] || ''}</svg>`;

  const S = { user: null, entries: [], tests: [], goals: [], season: 'all', M: null, T: null, route: 'dashboard' };
  P.S = S; P.esc = esc; P.ICON = ICON; P.views = {};
  const $ = (s, r = document) => r.querySelector(s);
  P.$ = $;

  const ROUTES = [
    { id: 'dashboard', label: 'Dashboard', icon: 'home' },
    { id: 'history', label: 'History', icon: 'list' },
    { id: 'workload', label: 'Workload', icon: 'activity' },
    { id: 'fitness', label: 'Fitness', icon: 'bolt' },
    { id: 'goals', label: 'Goals', icon: 'target' },
    { id: 'trends', label: 'Trends', icon: 'trend' },
    { id: 'reports', label: 'Reports', icon: 'file' },
    { id: 'profile', label: 'Profile', icon: 'user' },
  ];
  const SEASON_VIEWS = new Set(['dashboard', 'history', 'trends']);

  /* ---------- helpers ---------- */
  P.bind = (root, handlers) => root.addEventListener('click', e => {
    const t = e.target.closest('[data-act]');
    if (t && root.contains(t) && handlers[t.dataset.act]) handlers[t.dataset.act](t, e);
  });
  P.download = (name, data, type) => {
    const blob = data instanceof Blob ? data : new Blob([data], { type: type || 'application/octet-stream' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  P.scoped = () => {
    let es = S.entries;
    if (S.season !== 'all') es = es.filter(e => P.stats.inSeason(S.user, e, S.season));
    return es.slice().sort(P.stats.byDate);
  };
  P.seasonLabel = () => (S.season === 'all' ? 'All seasons' : S.season === 'none' ? 'Unassigned dates' : ((S.user.seasons || []).find(s => s.id === S.season) || {}).name || 'All seasons');
  P.derive = () => { S.M = P.stats.buildMetrics(S.user); S.T = P.stats.testDefs(S.user); };
  P.go = r => { if (location.hash === '#/' + r) P.render(); else location.hash = '#/' + r; };

  /* ---------- toast / modal / confirm ---------- */
  P.toast = (msg, o = {}) => {
    const el = document.createElement('div');
    el.className = 'toast ' + (o.tone || '');
    el.innerHTML = `<div class="grow">${esc(msg)}</div>${o.action ? `<button class="btn sm primary">${esc(o.action.label)}</button>` : ''}`;
    if (o.action) el.querySelector('button').onclick = () => { o.action.fn(); el.remove(); };
    $('#toast-root').appendChild(el);
    setTimeout(() => el.remove(), o.ms || (o.action ? 9000 : 3600));
  };
  P.modal = ({ title, body, footer, size, onMount, onClose, locked, guard }) => {
    const root = $('#modal-root'), ov = document.createElement('div');
    ov.className = 'overlay'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
    ov.innerHTML = `<div class="modal ${size || ''}"><div class="modal-h"><h2>${esc(title)}</h2>${locked ? '' : `<button class="icon-btn" data-close aria-label="Close">${ICON('x')}</button>`}</div><div class="modal-b">${body}</div>${footer ? `<div class="modal-f">${footer}</div>` : ''}</div>`;
    root.appendChild(ov);
    document.body.style.overflow = 'hidden';
    const api = {
      el: ov,
      async attempt() { if (guard && !(await guard())) return; api.close(); },
      close(v) {
        ov.remove(); document.removeEventListener('keydown', key);
        if (!root.children.length) document.body.style.overflow = '';
        if (onClose) onClose(v);
      },
    };
    const key = e => { if (e.key === 'Escape' && !locked && root.lastElementChild === ov) api.attempt(); };
    document.addEventListener('keydown', key);
    ov.addEventListener('click', e => { if (e.target.closest('[data-close]')) api.attempt(); });
    if (onMount) onMount(ov, api);
    const first = ov.querySelector('input:not([type=hidden]),select,textarea'); if (first && matchMedia('(pointer:fine)').matches) first.focus();
    return api;
  };
  P.confirm = (msg, { ok = 'Confirm', danger = false, title = 'Are you sure?' } = {}) => new Promise(res => {
    let done = false;
    P.modal({
      title, size: 'sm', body: `<p style="margin:0">${esc(msg)}</p>`,
      footer: `<button class="btn" data-close>Cancel</button><button class="btn ${danger ? 'danger' : 'primary'}" data-ok>${esc(ok)}</button>`,
      onMount: (el, api) => { el.querySelector('[data-ok]').onclick = () => { done = true; api.close(); res(true); }; },
      onClose: () => { if (!done) res(false); },
    });
  });

  /* ---------- persistence ---------- */
  const upsert = (arr, item) => { const i = arr.findIndex(x => x.id === item.id); if (i >= 0) arr[i] = item; else arr.push(item); };
  let backupTimer = null;
  function changed() { P.render(); scheduleBackup(); }
  P.store = {
    async saveEntry(e) { e.uid = S.user.id; e.createdAt = e.createdAt || Date.now(); e.updatedAt = Date.now(); await P.db.put('entries', e); upsert(S.entries, e); changed(); },
    async deleteEntry(id) { await P.db.del('entries', id); S.entries = S.entries.filter(e => e.id !== id); changed(); },
    async saveTest(t) { t.uid = S.user.id; t.createdAt = t.createdAt || Date.now(); await P.db.put('tests', t); upsert(S.tests, t); changed(); },
    async deleteTest(id) { await P.db.del('tests', id); S.tests = S.tests.filter(t => t.id !== id); changed(); },
    async saveGoal(g) { g.uid = S.user.id; g.createdAt = g.createdAt || Date.now(); await P.db.put('goals', g); upsert(S.goals, g); changed(); },
    async deleteGoal(id) { await P.db.del('goals', id); S.goals = S.goals.filter(g => g.id !== id); changed(); },
    async saveUser() { await P.db.put('users', S.user); P.derive(); changed(); },
    async removeDemo() {
      const de = S.entries.filter(e => e.demo).map(e => e.id), dt = S.tests.filter(t => t.demo).map(t => t.id);
      await P.db.bulkDelete('entries', de); await P.db.bulkDelete('tests', dt);
      S.entries = S.entries.filter(e => !e.demo); S.tests = S.tests.filter(t => !t.demo); changed();
    },
    async addDemo() {
      const d = P.stats.demo(S.user.id);
      await P.db.bulkPut('entries', d.entries); await P.db.bulkPut('tests', d.tests);
      S.entries.push(...d.entries); S.tests.push(...d.tests); changed();
    },
  };

  /* ---------- backups (IndexedDB snapshots + JSON export/import) ---------- */
  const strip = ({ id, uid, ...r }) => r;
  P.backup = {
    blob() {
      const u = S.user;
      return { app: 'pps-pro', version: 1, exportedAt: new Date().toISOString(), profile: u.profile, seasons: u.seasons, customStats: u.customStats, customTests: u.customTests, settings: u.settings, entries: S.entries.map(strip), tests: S.tests.map(strip), goals: S.goals.map(strip) };
    },
    async snapshot(reason = 'auto') {
      const rec = { id: P.uid(), uid: S.user.id, createdAt: Date.now(), reason, counts: { entries: S.entries.length, tests: S.tests.length, goals: S.goals.length }, data: P.backup.blob() };
      await P.db.put('backups', rec);
      const all = (await P.db.byUser('backups', S.user.id)).sort((a, b) => b.createdAt - a.createdAt);
      await P.db.bulkDelete('backups', all.slice(8).map(b => b.id));
      return rec;
    },
    list: async () => (await P.db.byUser('backups', S.user.id)).sort((a, b) => b.createdAt - a.createdAt),
    /** mode: 'replace' | 'merge' */
    async restore(data, mode) {
      if (!data || data.app !== 'pps-pro' || !Array.isArray(data.entries)) throw new Error('This file is not a PPS Pro backup.');
      const u = S.user, uid = u.id;
      const sig = {
        entries: e => JSON.stringify([e.kind, e.date, e.opponent || '', e.minutes, e.rpe, e.stats || {}]),
        tests: t => [t.key, t.date, t.value].join('|'),
        goals: g => [g.title, g.start].join('|'),
      };
      const stores = { entries: S.entries, tests: S.tests, goals: S.goals };
      if (mode === 'replace') {
        await P.db.deleteUserData(uid, { keepBackups: true });
        S.entries = []; S.tests = []; S.goals = [];
      }
      for (const name of ['entries', 'tests', 'goals']) {
        const have = new Set((mode === 'replace' ? [] : stores[name]).map(sig[name]));
        const add = [];
        (data[name] || []).forEach(r => { if (have.has(sig[name](r))) return; have.add(sig[name](r)); add.push(Object.assign({}, r, { id: P.uid(), uid })); });
        await P.db.bulkPut(name, add);
        S[name].push(...add);
      }
      if (mode === 'replace' || !u.seasons.length) {
        ['profile', 'seasons', 'customStats', 'customTests'].forEach(k => { if (data[k]) u[k] = data[k]; });
        if (data.settings) u.settings = Object.assign({}, u.settings, data.settings);
      } else {
        const ids = new Set(u.seasons.map(s => s.name));
        (data.seasons || []).forEach(s => { if (!ids.has(s.name)) u.seasons.push(Object.assign({}, s, { id: P.uid() })); });
        const ck = new Set(u.customStats.map(c => c.key)); (data.customStats || []).forEach(c => { if (!ck.has(c.key)) u.customStats.push(c); });
        const tk = new Set(u.customTests.map(c => c.key)); (data.customTests || []).forEach(c => { if (!tk.has(c.key)) u.customTests.push(c); });
      }
      await P.db.put('users', u); P.derive(); changed();
    },
  };
  function scheduleBackup() {
    clearTimeout(backupTimer);
    if (!S.user || !S.user.settings.autoBackup) return;
    backupTimer = setTimeout(async () => {
      try {
        const last = (await P.backup.list())[0];
        if (!last || Date.now() - last.createdAt > 20 * 3600e3) await P.backup.snapshot('auto');
      } catch (e) { console.warn('backup failed', e); }
    }, 2500);
  }
  P.scheduleBackup = scheduleBackup;

  /* ---------- session load / shell / router ---------- */
  P.startSession = async user => {
    S.user = user;
    S.entries = await P.db.byUser('entries', user.id);
    S.tests = await P.db.byUser('tests', user.id);
    S.goals = await P.db.byUser('goals', user.id);
    S.season = localStorage.getItem('pps.season.' + user.id) || 'all';
    document.documentElement.dataset.theme = user.settings.theme || 'dark';
    P.derive();
    P.renderShell();
    scheduleBackup();
    setTimeout(() => P.autoReportPrompt && P.autoReportPrompt(), 1200);
  };
  P.logout = () => { P.auth.clearSession(); S.user = null; S.entries = []; S.tests = []; S.goals = []; location.hash = ''; P.renderAuth(); };

  P.renderShell = () => {
    const u = S.user, pr = u.profile || {};
    const nav = ROUTES.map(r => `<a href="#/${r.id}" data-route="${r.id}">${ICON(r.icon)}<span>${r.label}</span></a>`).join('');
    $('#root').innerHTML = `
    <div class="shell">
      <aside class="side">
        <div class="brand"><div class="badge-no">${esc(pr.number || 'PP')}</div><div><b>PPS PRO</b><span>PLAYER PERFORMANCE</span></div></div>
        <nav class="nav">${nav}</nav>
        <button class="btn primary" data-act="log" style="margin:12px 4px 0">${ICON('plus')} Log session</button>
        <div class="sidefoot">
          <div class="userchip"><div class="avatar">${esc((pr.displayName || u.name || '?')[0].toUpperCase())}</div><div class="grow"><div style="font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(pr.displayName || u.name)}</div><div class="tiny muted mono">@${esc(u.username)}</div></div>
          <button class="icon-btn" data-act="logout" title="Sign out" aria-label="Sign out">${ICON('logout')}</button></div>
        </div>
      </aside>
      <div class="content">
        <header class="top"><h1 id="title"></h1>
          <select id="seasonSel" class="compact hide" aria-label="Season"></select>
        </header>
        <main id="view"></main>
      </div>
      <nav class="bottom" aria-label="Main">
        <a href="#/dashboard" data-route="dashboard">${ICON('home')}Home</a>
        <a href="#/history" data-route="history">${ICON('list')}History</a>
        <button class="fab" data-act="log" aria-label="Log session"><span class="c">${ICON('plus')}</span></button>
        <a href="#/workload" data-route="workload">${ICON('activity')}Load</a>
        <button data-act="more" data-route="more">${ICON('more')}More</button>
      </nav>
    </div>`;
    const shell = $('.shell');
    P.bind(shell, {
      log: () => P.openEntryForm && P.openEntryForm(null),
      logout: async () => { if (await P.confirm('Sign out of this account?', { ok: 'Sign out' })) P.logout(); },
      more: () => {
        const m = P.modal({
          title: 'More', size: 'sm',
          body: `<div class="stack">${ROUTES.filter(r => ['fitness', 'goals', 'trends', 'reports', 'profile'].includes(r.id)).map(r => `<a class="btn" style="justify-content:flex-start" href="#/${r.id}" data-close>${ICON(r.icon)} ${r.label}</a>`).join('')}<button class="btn" style="justify-content:flex-start" data-act="logout2">${ICON('logout')} Sign out</button></div>`,
          onMount: el => { el.querySelector('[data-act=logout2]').onclick = async () => { m.close(); if (await P.confirm('Sign out of this account?', { ok: 'Sign out' })) P.logout(); }; },
        });
      },
    });
    $('#seasonSel').addEventListener('change', e => { S.season = e.target.value; localStorage.setItem('pps.season.' + S.user.id, S.season); P.render(); });
    P.render();
  };

  P.render = () => {
    if (!S.user || !$('#view')) return;
    const id = (location.hash.match(/^#\/(\w+)/) || [])[1];
    S.route = ROUTES.some(r => r.id === id) ? id : 'dashboard';
    const route = ROUTES.find(r => r.id === S.route);
    $('#title').textContent = route.label;
    document.title = `${route.label} · PPS Pro`;
    document.querySelectorAll('[data-route]').forEach(a => a.classList.toggle('on', a.dataset.route === S.route || (a.dataset.route === 'more' && ['fitness', 'goals', 'trends', 'reports', 'profile'].includes(S.route))));
    const sel = $('#seasonSel');
    sel.classList.toggle('hide', !SEASON_VIEWS.has(S.route));
    sel.innerHTML = `<option value="all">All seasons</option>${(S.user.seasons || []).slice().sort((a, b) => (a.start < b.start ? 1 : -1)).map(s => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('')}<option value="none">Unassigned dates</option>`;
    if (![...sel.options].some(o => o.value === S.season)) S.season = 'all';
    sel.value = S.season;
    const old = $('#view'), view = old.cloneNode(false); old.replaceWith(view); const y = window.scrollY; /* fresh node drops handlers bound by the previous render */
    try { P.views[S.route](view); } catch (err) { console.error(err); view.innerHTML = `<div class="card empty"><h3>Something went wrong</h3><p>${esc(err.message)}</p></div>`; }
    window.scrollTo(0, y);
  };
  window.addEventListener('hashchange', () => { if (S.user) { P.render(); window.scrollTo(0, 0); } });

  /* ---------- auth screens ---------- */
  const POSITIONS = ['GK', 'RB', 'CB', 'LB', 'RWB', 'LWB', 'CDM', 'CM', 'CAM', 'RW', 'LW', 'CF', 'ST', 'Other'];
  P.POSITIONS = POSITIONS;

  P.renderAuth = (tab = 'login') => {
    document.title = 'Sign in · PPS Pro';
    $('#root').innerHTML = `
    <div class="auth">
      <section class="auth-hero">
        <div class="brand"><div class="badge-no">PP</div><div><b>PPS PRO</b><span>PLAYER PERFORMANCE SYSTEM</span></div></div>
        <h1>Train it.<br>Track it.<br><em>Own it.</em></h1>
        <p class="muted" style="max-width:480px;margin:0">One home for every match, session, fitness test and goal. Grown out of the BLAZE 17 tracker, now built for any player, any position, anywhere.</p>
        <div class="feats">
          <div><b>◆</b> Match analytics with xG / xA fields</div><div><b>◆</b> Weekly &amp; monthly workload (ACWR)</div>
          <div><b>◆</b> Sprint, Yo-Yo &amp; strength tests</div><div><b>◆</b> Goals &amp; development plans</div>
          <div><b>◆</b> Seasons, tags &amp; trend charts</div><div><b>◆</b> Works offline, installs like an app</div>
          <div><b>◆</b> One-tap PDF performance report</div><div><b>◆</b> Private, stored on your device</div>
        </div>
      </section>
      <section class="auth-card"><div class="card" id="authCard"></div></section>
    </div>`;
    const card = $('#authCard');
    const tabs = t => `<div class="seg tabs"><button data-t="login" class="${t === 'login' ? 'on' : ''}">Sign in</button><button data-t="register" class="${t === 'register' ? 'on' : ''}">Create account</button></div>`;
    const err = m => `<div class="banner bad small hide" id="err" role="alert">${esc(m || '')}</div>`;
    const showErr = m => { const e = $('#err'); e.textContent = m; e.classList.remove('hide'); };
    card.addEventListener('click', e => { const t = e.target.closest('[data-t]'); if (t) P.renderAuth(t.dataset.t); });
    const note = '<p class="tiny muted" style="margin:14px 0 0">Accounts and data are stored on <b>this device</b> and never uploaded. Use Profile → Backup to move to another device.</p>';

    if (tab === 'login') {
      card.innerHTML = `${tabs('login')}<form class="stack" id="f" autocomplete="on">
        <label class="f"><span>Username</span><input type="text" name="u" autocomplete="username" autocapitalize="none" required></label>
        <label class="f"><span>Password</span><input type="password" name="p" autocomplete="current-password" required></label>
        <label class="chk"><input type="checkbox" name="r" checked> Keep me signed in on this device</label>
        ${err()}<button class="btn primary" style="width:100%" id="go">Sign in</button>
        <button type="button" class="btn sm" style="width:100%;border:0;background:none;color:var(--muted)" data-t="reset">Forgot password? Use recovery key</button></form>${note}`;
      $('#f').onsubmit = async ev => {
        ev.preventDefault(); const f = ev.target, b = $('#go'); b.disabled = true; b.textContent = 'Signing in…';
        try { const u = await P.auth.login(f.u.value, f.p.value); P.auth.setSession(u.id, f.r.checked); await P.startSession(u); }
        catch (e) { showErr(e.message); b.disabled = false; b.textContent = 'Sign in'; }
      };
    } else if (tab === 'register') {
      card.innerHTML = `${tabs('register')}<form class="stack" id="f" autocomplete="on" novalidate>
        <label class="f"><span>Your name</span><input type="text" name="n" autocomplete="name" required maxlength="60"></label>
        <label class="f"><span>Username</span><input type="text" name="u" autocomplete="username" autocapitalize="none" required placeholder="e.g. blaze17"></label>
        <div class="fgrid c2"><label class="f"><span>Shirt no.</span><input type="text" name="no" inputmode="numeric" maxlength="3" placeholder="17"></label>
        <label class="f"><span>Position</span><select name="pos"><option value="">–</option>${POSITIONS.map(p => `<option>${p}</option>`).join('')}</select></label></div>
        <label class="f"><span>Password (8+ characters)</span><input type="password" name="p" autocomplete="new-password" required minlength="8"></label>
        <label class="f"><span>Confirm password</span><input type="password" name="p2" autocomplete="new-password" required></label>
        <label class="chk"><input type="checkbox" name="r" checked> Keep me signed in on this device</label>
        ${err()}<button class="btn primary" style="width:100%" id="go">Create account</button></form>${note}`;
      $('#f').onsubmit = async ev => {
        ev.preventDefault(); const f = ev.target, b = $('#go');
        if (f.p.value !== f.p2.value) return showErr('Passwords do not match.');
        b.disabled = true; b.textContent = 'Creating…';
        try {
          const { user, recoveryKey } = await P.auth.register({ name: f.n.value, username: f.u.value, password: f.p.value, number: f.no.value.trim(), position: f.pos.value });
          P.auth.setSession(user.id, f.r.checked);
          P.showRecoveryKey(recoveryKey, () => P.startSession(user));
        } catch (e) { showErr(e.message); b.disabled = false; b.textContent = 'Create account'; }
      };
    } else {
      card.innerHTML = `<h2 style="margin-bottom:6px">Reset password</h2><p class="muted small" style="margin-top:0">Enter the recovery key you saved when you created your account.</p><form class="stack" id="f" novalidate>
        <label class="f"><span>Username</span><input type="text" name="u" autocapitalize="none" required></label>
        <label class="f"><span>Recovery key</span><input type="text" name="k" placeholder="XXXX-XXXX-XXXX-XXXX" autocapitalize="characters" required></label>
        <label class="f"><span>New password</span><input type="password" name="p" autocomplete="new-password" required minlength="8"></label>
        ${err()}<button class="btn primary" style="width:100%" id="go">Reset &amp; sign in</button>
        <button type="button" class="btn sm" style="width:100%;border:0;background:none;color:var(--muted)" data-t="login">← Back to sign in</button></form>`;
      $('#f').onsubmit = async ev => {
        ev.preventDefault(); const f = ev.target, b = $('#go'); b.disabled = true;
        try {
          const { user, recoveryKey } = await P.auth.resetPassword(f.u.value, f.k.value, f.p.value);
          P.auth.setSession(user.id, true);
          P.showRecoveryKey(recoveryKey, () => P.startSession(user), 'Password reset — save your NEW recovery key');
        } catch (e) { showErr(e.message); b.disabled = false; }
      };
    }
  };

  P.showRecoveryKey = (key, done, title = 'Save your recovery key') => {
    P.modal({
      title, size: 'sm', locked: true,
      body: `<p class="small muted" style="margin-top:0">There is no email reset, so this key is the <b>only way</b> to recover your account if you forget your password. Store it somewhere safe (notes app, screenshot, paper). It is shown once.</p>
        <div class="keybox" id="rk">${esc(key)}</div>
        <div class="row wrap" style="margin-top:12px;justify-content:center"><button class="btn sm" data-act="copy">Copy</button><button class="btn sm" data-act="dl">${ICON('download')} Save as file</button></div>
        <label class="chk" style="margin-top:16px"><input type="checkbox" id="ok"> I have saved my recovery key</label>`,
      footer: `<button class="btn primary" id="cont" disabled>Continue</button>`,
      onMount: (el, api) => {
        const ok = el.querySelector('#ok'), c = el.querySelector('#cont');
        ok.onchange = () => (c.disabled = !ok.checked);
        el.querySelector('[data-act=copy]').onclick = () => { navigator.clipboard && navigator.clipboard.writeText(key).then(() => P.toast('Copied', { tone: 'good' }), () => P.toast('Copy failed — select the key and copy manually', { tone: 'bad' })); };
        el.querySelector('[data-act=dl]').onclick = () => P.download('pps-pro-recovery-key.txt', `PPS Pro recovery key\n${key}\n\nKeep this private.`, 'text/plain');
        c.onclick = () => { api.close(); done(); };
      },
    });
  };
})(window.PPS);
