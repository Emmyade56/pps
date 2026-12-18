/* Profile, seasons, custom metrics, backups & account */
(function (P) {
  const { esc, D } = P;
  const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 10) || 'x';
  const fmtBytes = n => (n > 1e6 ? (n / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1e3)) + ' KB');

  function seasonForm(season) {
    const S = P.S, ex = season || null, d = D.today();
    const def = P.auth.defaultSeason();
    P.modal({
      title: ex ? 'Edit season' : 'Add season', size: 'sm',
      body: `<form id="sf" class="stack" novalidate><label class="f"><span>Name</span><input type="text" name="n" maxlength="30" value="${esc(ex ? ex.name : '')}" placeholder="${esc(def.name)}"></label>
        <div class="fgrid c2"><label class="f"><span>Starts</span><input type="date" name="s" value="${ex ? ex.start : def.start}"></label><label class="f"><span>Ends</span><input type="date" name="e" value="${ex ? ex.end : def.end}"></label></div>
        <p class="tiny muted" style="margin:0">Sessions are assigned to a season by date, so you can change these any time.</p><div class="banner bad small hide" id="serr"></div></form>`,
      footer: `<button class="btn" data-close>Cancel</button><button class="btn primary" data-save>Save</button>`,
      onMount: (el, api) => {
        el.querySelector('[data-save]').onclick = async () => {
          const f = el.querySelector('#sf'), box = el.querySelector('#serr'), bad = m => { box.textContent = m; box.classList.remove('hide'); };
          const name = f.n.value.trim(); if (!name) return bad('Give the season a name.');
          if (!f.s.value || !f.e.value || f.e.value <= f.s.value) return bad('End date must be after the start date.');
          if (ex) Object.assign(ex, { name, start: f.s.value, end: f.e.value }); else S.user.seasons.push({ id: P.uid(), name, start: f.s.value, end: f.e.value });
          await P.store.saveUser(); api.close();
          if (S.user.seasons.some(a => a.id !== (ex && ex.id) && a.start <= f.e.value && f.s.value <= a.end)) P.toast('Heads up: this overlaps another season — sessions use the first match.', { tone: 'bad', ms: 5000 });
        };
      },
    });
  }

  function simpleForm(title, bodyHtml, onSave) {
    P.modal({
      title, size: 'sm', body: `<form id="xf" class="stack" novalidate>${bodyHtml}<div class="banner bad small hide" id="xerr"></div></form>`,
      footer: `<button class="btn" data-close>Cancel</button><button class="btn primary" data-save>Save</button>`,
      onMount: (el, api) => {
        el.querySelector('[data-save]').onclick = async () => {
          const box = el.querySelector('#xerr');
          try { await onSave(el.querySelector('#xf'), api); } catch (e) { box.textContent = e.message; box.classList.remove('hide'); }
        };
      },
    });
  }

  function importDialog(data) {
    P.modal({
      title: 'Import backup', size: 'sm',
      body: `<p style="margin-top:0">Backup from <b>${esc((data.profile && data.profile.displayName) || 'unknown')}</b>, saved ${esc((data.exportedAt || '').slice(0, 10))}.<br><span class="muted small">${data.entries.length} sessions · ${(data.tests || []).length} fitness results · ${(data.goals || []).length} goals</span></p>
        <div class="stack"><button class="btn primary" style="width:100%" data-mode="merge">Merge into my data (skip duplicates)</button><button class="btn danger" style="width:100%" data-mode="replace">Replace everything with this backup</button></div>`,
      footer: `<button class="btn" data-close>Cancel</button>`,
      onMount: (el, api) => {
        el.querySelectorAll('[data-mode]').forEach(b => (b.onclick = async () => {
          const mode = b.dataset.mode;
          if (mode === 'replace' && !(await P.confirm('This deletes your current sessions, tests and goals first. A safety snapshot is taken before replacing.', { ok: 'Replace', danger: true, title: 'Replace all data?' }))) return;
          try { await P.backup.snapshot('before-import'); await P.backup.restore(data, mode); api.close(); P.toast('Backup imported', { tone: 'good' }); } catch (e) { P.toast(e.message, { tone: 'bad' }); }
        }));
      },
    });
  }

  function passwordDialog() {
    simpleForm('Change password', `<label class="f"><span>Current password</span><input type="password" name="o" autocomplete="current-password"></label><label class="f"><span>New password (8+)</span><input type="password" name="n" autocomplete="new-password"></label>`, async (f, api) => {
      const { recoveryKey } = await P.auth.changePassword(P.S.user, f.o.value, f.n.value);
      api.close(); P.showRecoveryKey(recoveryKey, () => P.toast('Password changed', { tone: 'good' }), 'Password changed — save your NEW recovery key');
    });
  }
  function deleteAccountDialog() {
    simpleForm('Delete account', `<p style="margin:0" class="small">This permanently deletes <b>all</b> your data on this device — sessions, tests, goals and backups. Export a backup first if you might want it again.</p><label class="f"><span>Type your password to confirm</span><input type="password" name="p" autocomplete="current-password"></label>`, async (f, api) => {
      if (!(await P.auth.verifyPassword(P.S.user, f.p.value))) throw new Error('Password is not correct.');
      const uid = P.S.user.id; await P.db.deleteUserData(uid); await P.db.del('users', uid); localStorage.removeItem('pps.season.' + uid); api.close(); P.logout();
    });
  }

  P.views.profile = function (el) {
    const S = P.S, u = S.user, pr = u.profile, st = u.settings;
    const seasons = u.seasons.slice().sort((a, b) => (a.start < b.start ? 1 : -1));
    const demoCount = S.entries.filter(e => e.demo).length + S.tests.filter(t => t.demo).length;
    const inp = (n, l, v, extra = '') => `<label class="f"><span>${l}</span><input type="text" name="${n}" value="${esc(v || '')}" maxlength="40" ${extra}></label>`;
    el.innerHTML = `
    <div class="grid g2">
      <div class="card"><h3>Player profile</h3><form id="pf" class="stack" novalidate>
        <div class="fgrid c2">${inp('displayName', 'Display name', pr.displayName)}${inp('number', 'Shirt no.', pr.number, 'inputmode="numeric" maxlength="3"')}</div>
        <div class="fgrid c2"><label class="f"><span>Position</span><select name="position"><option value="">–</option>${P.POSITIONS.map(p => `<option ${pr.position === p ? 'selected' : ''}>${p}</option>`).join('')}</select></label>
        <label class="f"><span>Preferred foot</span><select name="foot">${['', 'Right', 'Left', 'Both'].map(x => `<option ${pr.foot === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label></div>
        <div class="fgrid c2">${inp('team', 'Team / club', pr.team)}${inp('league', 'League / competition', pr.league)}</div>
        <div class="fgrid">${inp('heightCm', 'Height (cm)', pr.heightCm, 'inputmode="decimal"')}${inp('weightKg', 'Weight (kg)', pr.weightKg, 'inputmode="decimal"')}${inp('country', 'Country', pr.country)}</div>
        <button class="btn primary" style="align-self:flex-start">Save profile</button></form></div>

      <div class="card"><div class="card-h"><h3>Seasons</h3><button class="btn sm" data-act="addseason">+ Add</button></div>
        <p class="small muted" style="margin-top:0">Sessions are grouped into seasons by date.</p>
        <div class="list">${seasons.map(s => `<div class="item" style="grid-template-columns:1fr auto;cursor:default"><div><div class="t">${esc(s.name)}</div><div class="m">${D.short(s.start)} ${s.start.slice(0, 4)} → ${D.short(s.end)} ${s.end.slice(0, 4)} · ${S.entries.filter(e => e.date >= s.start && e.date <= s.end).length} sessions</div></div><div class="row"><button class="btn sm" data-act="editseason" data-id="${esc(s.id)}">Edit</button><button class="btn sm danger" data-act="delseason" data-id="${esc(s.id)}">✕</button></div></div>`).join('') || '<div class="empty">No seasons yet</div>'}</div></div>

      <div class="card"><div class="card-h"><h3>Custom stats</h3><button class="btn sm" data-act="addstat">+ Add</button></div>
        <p class="small muted" style="margin-top:0">Track anything your position needs — “Counters stopped”, “Goal-line clearances”, “Progressive carries”. They appear in the session form, trends and goals.</p>
        <div class="row wrap" style="gap:6px">${u.customStats.map(c => `<span class="chip">${esc(c.label)} <button class="icon-btn" style="width:20px;height:20px;border:0;background:none" data-act="delstat" data-k="${esc(c.key)}" aria-label="Remove">✕</button></span>`).join('') || '<span class="muted small">None yet</span>'}</div>
        <div class="card-h" style="margin-top:18px"><h3 style="font-size:16px">Custom fitness tests</h3><button class="btn sm" data-act="addtest">+ Add</button></div>
        <div class="row wrap" style="gap:6px">${u.customTests.map(c => `<span class="chip">${esc(c.label)} (${esc(c.unit)}) <button class="icon-btn" style="width:20px;height:20px;border:0;background:none" data-act="deltest" data-k="${esc(c.key)}" aria-label="Remove">✕</button></span>`).join('') || '<span class="muted small">None yet</span>'}</div></div>

      <div class="card"><h3>Preferences</h3><div class="stack">
        <label class="chk"><input type="checkbox" id="ptheme" ${(st.theme || 'dark') === 'light' ? 'checked' : ''}> Light theme</label>
        <label class="chk"><input type="checkbox" id="pab" ${st.autoBackup ? 'checked' : ''}> Automatic daily backup snapshots (stored in this browser)</label>
        <label class="chk"><input type="checkbox" id="par" ${st.autoReport ? 'checked' : ''}> Monthly report reminder</label>
        <div id="installBox"></div></div></div>

      <div class="card" style="grid-column:1/-1"><h3>Data &amp; backup</h3>
        <p class="small muted" style="margin-top:0">Your data lives in this browser's IndexedDB — no server. <b>Export a backup file regularly</b> (and before clearing browser data or changing phones). Importing it on another device brings everything across.</p>
        <div class="row wrap"><button class="btn" data-act="export">${P.ICON('download')} Export backup (.json)</button><button class="btn" data-act="import">Import backup</button><button class="btn" data-act="snap">Snapshot now</button><input type="file" id="ifile" accept=".json,application/json" class="hide"></div>
        <div id="storeinfo" class="tiny muted" style="margin-top:10px"></div>
        <div class="tiny muted mono" style="margin:16px 0 6px">SNAPSHOTS (last 8)</div><div id="snaps" class="list"></div>
        ${demoCount ? `<div class="banner warn" style="margin-top:14px"><div class="grow">Sample data is loaded (${demoCount} items).</div><button class="btn sm" data-act="rmdemo">Remove sample data</button></div>` : S.entries.length ? '' : `<div style="margin-top:14px"><button class="btn" data-act="demo">Load sample data</button></div>`}</div>

      <div class="card" style="grid-column:1/-1"><h3>Account</h3><p class="small muted" style="margin-top:0">Signed in as <b>@${esc(u.username)}</b> · created ${D.long(D.iso(new Date(u.createdAt)))}</p>
        <div class="row wrap"><button class="btn" data-act="pw">Change password</button><button class="btn" data-act="out">${P.ICON('logout')} Sign out</button><button class="btn danger" data-act="delacct">Delete account</button></div></div>
    </div>`;

    el.querySelector('#pf').onsubmit = async e => {
      e.preventDefault(); const f = e.target;
      ['displayName', 'number', 'position', 'foot', 'team', 'league', 'heightCm', 'weightKg', 'country'].forEach(k => (pr[k] = f[k].value.trim()));
      if (!pr.displayName) pr.displayName = u.name;
      await P.db.put('users', u); P.renderShell(); P.toast('Profile saved', { tone: 'good' });
    };
    el.querySelector('#ptheme').onchange = async e => { st.theme = e.target.checked ? 'light' : 'dark'; document.documentElement.dataset.theme = st.theme; localStorage.setItem('pps.theme', st.theme); await P.db.put('users', u); };
    el.querySelector('#pab').onchange = async e => { st.autoBackup = e.target.checked; await P.db.put('users', u); };
    el.querySelector('#par').onchange = async e => { st.autoReport = e.target.checked; await P.db.put('users', u); };

    // install + storage info
    const ib = el.querySelector('#installBox');
    const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    if (standalone) ib.innerHTML = '<span class="pill green">Installed</span> <span class="small muted">Running as an app.</span>';
    else if (P.installEvt) { ib.innerHTML = '<button class="btn" data-act="install">Install app on this device</button>'; }
    else ib.innerHTML = `<div class="small muted">To install: ${/iphone|ipad/i.test(navigator.userAgent) ? 'tap Share → “Add to Home Screen”.' : 'use your browser menu → “Install app” / “Add to Home screen”.'}${location.protocol === 'file:' ? ' (Offline install needs the app served over https.)' : ''}</div>`;
    (async () => {
      const box = el.querySelector('#storeinfo'); if (!box) return;
      let t = '';
      try { if (navigator.storage && navigator.storage.estimate) { const est = await navigator.storage.estimate(); t += `Using ${fmtBytes(est.usage || 0)} of browser storage. `; } if (navigator.storage && navigator.storage.persist) { const p = (await navigator.storage.persisted()) || (await navigator.storage.persist()); t += p ? 'Storage is protected from automatic clean-up.' : 'The browser may clear this data if the device runs low on space — keep backups.'; } } catch (e) { }
      box.textContent = t;
      const snaps = await P.backup.list(), sl = el.querySelector('#snaps'); if (!sl) return;
      sl.innerHTML = snaps.map(b => `<div class="item" style="grid-template-columns:1fr auto;cursor:default"><div><div class="t">${new Date(b.createdAt).toLocaleString()}</div><div class="m">${esc(b.reason)} · ${b.counts.entries} sessions · ${b.counts.tests} tests · ${b.counts.goals} goals</div></div><div class="row"><button class="btn sm" data-act="restore" data-id="${esc(b.id)}">Restore</button><button class="btn sm danger" data-act="delsnap" data-id="${esc(b.id)}">✕</button></div></div>`).join('') || '<div class="muted small">No snapshots yet — one is created automatically each day you use the app.</div>';
      sl.dataset.ready = '1';
    })();

    const file = el.querySelector('#ifile');
    file.onchange = async () => {
      const f = file.files[0]; file.value = ''; if (!f) return;
      try { const data = JSON.parse(await f.text()); if (data.app !== 'pps-pro') throw new Error('This file is not a PPS Pro backup.'); importDialog(data); } catch (e) { P.toast(e.message.startsWith('This file') ? e.message : 'Could not read that file.', { tone: 'bad' }); }
    };
    P.bind(el, {
      addseason: () => seasonForm(),
      editseason: t => seasonForm(u.seasons.find(s => s.id === t.dataset.id)),
      delseason: async t => { if (await P.confirm('Remove this season? Your sessions are kept; they just become unassigned.', { ok: 'Remove', danger: true })) { u.seasons = u.seasons.filter(s => s.id !== t.dataset.id); if (S.season === t.dataset.id) S.season = 'all'; await P.store.saveUser(); } },
      addstat: () => simpleForm('Add custom stat', '<label class="f"><span>Name</span><input type="text" name="n" maxlength="30" placeholder="e.g. Counters stopped"></label>', async (f, api) => { const n = f.n.value.trim(); if (!n) throw new Error('Enter a name.'); u.customStats.push({ key: `cs_${slug(n)}_${Math.random().toString(36).slice(2, 5)}`, label: n }); await P.store.saveUser(); api.close(); }),
      delstat: async t => { if (await P.confirm('Remove this stat from the form? Values already logged stay in your history.', { ok: 'Remove', danger: true })) { u.customStats = u.customStats.filter(c => c.key !== t.dataset.k); await P.store.saveUser(); } },
      addtest: () => simpleForm('Add custom test', '<label class="f"><span>Test name</span><input type="text" name="n" maxlength="30" placeholder="e.g. 40 m sprint"></label><div class="fgrid c2"><label class="f"><span>Unit</span><input type="text" name="u" maxlength="8" placeholder="s, kg, cm…"></label><label class="f"><span>Better is</span><select name="b"><option value="lower">Lower</option><option value="higher">Higher</option></select></label></div>', async (f, api) => { const n = f.n.value.trim(); if (!n) throw new Error('Enter a name.'); u.customTests.push({ key: `ct_${slug(n)}_${Math.random().toString(36).slice(2, 5)}`, label: n, unit: f.u.value.trim(), better: f.b.value }); await P.store.saveUser(); api.close(); }),
      deltest: async t => { if (await P.confirm('Remove this test type? Logged results are kept but hidden.', { ok: 'Remove', danger: true })) { u.customTests = u.customTests.filter(c => c.key !== t.dataset.k); await P.store.saveUser(); } },
      export: () => { P.download(`pps-pro-backup-${u.username}-${D.today()}.json`, JSON.stringify(P.backup.blob(), null, 1), 'application/json'); P.toast('Backup file downloaded', { tone: 'good' }); },
      import: () => file.click(),
      snap: async () => { await P.backup.snapshot('manual'); P.toast('Snapshot saved', { tone: 'good' }); P.render(); },
      restore: async t => { const b = (await P.backup.list()).find(x => x.id === t.dataset.id); if (b && await P.confirm('Replace your current data with this snapshot? A safety snapshot is taken first.', { ok: 'Restore', danger: true })) { await P.backup.snapshot('before-restore'); await P.backup.restore(b.data, 'replace'); P.toast('Snapshot restored', { tone: 'good' }); } },
      delsnap: async t => { await P.db.del('backups', t.dataset.id); P.render(); },
      demo: () => P.store.addDemo(), rmdemo: async () => { await P.store.removeDemo(); P.toast('Sample data removed'); },
      install: async () => { if (P.installEvt) { P.installEvt.prompt(); await P.installEvt.userChoice; P.installEvt = null; P.render(); } },
      pw: passwordDialog, delacct: deleteAccountDialog,
      out: async () => { if (await P.confirm('Sign out of this account?', { ok: 'Sign out' })) P.logout(); },
    });
  };
})(window.PPS);
