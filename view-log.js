/* History list + session entry form (match events, workload, session tags) */
(function (P) {
  const { esc, D } = P, ST = P.stats;
  const SUGGEST_TAGS = ['league', 'cup', 'derby', 'high-intensity', 'tactical', 'technical', 'strength', 'speed', 'set-pieces', 'injury-return', 'trial', 'tournament'];
  const RPE_WORDS = ['', 'Very light', 'Light', 'Light', 'Moderate', 'Moderate', 'Somewhat hard', 'Hard', 'Very hard', 'Very hard', 'Max effort'];
  const fmtScore = e => (P.num(e.gf) !== undefined && P.num(e.ga) !== undefined ? `${e.gf}–${e.ga}` : '');

  P.entryTitle = e => {
    if (P.isGame(e)) return `${e.opponent ? 'vs ' + e.opponent : P.KINDS[e.kind].label}${fmtScore(e) ? '  ' + fmtScore(e) : ''}`;
    return e.title || P.KINDS[e.kind].label;
  };
  P.entryRow = e => {
    const d = D.parse(e.date), load = ST.loadOf(e);
    const g = P.num(e.stats && e.stats.goals), a = P.num(e.stats && e.stats.assists);
    return `<div class="item" data-act="entry" data-id="${esc(e.id)}" tabindex="0" role="button">
      <div class="d"><b>${d.getDate()}</b>${d.toLocaleDateString(undefined, { month: 'short' })}</div>
      <div style="min-width:0"><div class="t">${esc(P.entryTitle(e))}</div>
        <div class="m"><span class="kind ${e.kind}">${P.KINDS[e.kind].label}</span>
          ${e.result ? `<span class="pill ${e.result === 'W' ? 'green' : e.result === 'D' ? 'gold' : 'red'}">${e.result}</span>` : ''}
          ${e.appearance === 'sub' ? '<span>Sub</span>' : e.appearance === 'unused' ? '<span>Unused sub</span>' : ''}
          ${P.num(e.minutes) !== undefined ? `<span>${e.minutes}′</span>` : ''}
          ${g || a ? `<span>${g || 0}G ${a || 0}A</span>` : ''}
          ${(e.tags || []).slice(0, 3).map(t => `<span class="tag">${esc(t)}</span>`).join('')}${e.demo ? '<span class="pill muted">demo</span>' : ''}</div></div>
      <div class="r"><b>${P.num(e.rating) !== undefined ? e.rating : load ? Math.round(load) : '–'}</b>${P.num(e.rating) !== undefined ? 'rating' : load ? 'load' : ''}</div></div>`;
  };

  /* ---------- history view ---------- */
  const H = { q: '', kinds: new Set(), tag: '', limit: 60 };
  P.views.history = function (el) {
    const S = P.S;
    if (!S.entries.length) { el.innerHTML = P.emptyState(); P.bind(el, { log: () => P.openEntryForm(null), demo: () => P.store.addDemo() }); return; }
    const all = P.scoped();
    const tags = [...new Set(all.flatMap(e => e.tags || []))].sort();
    el.innerHTML = `
      <div class="card" style="margin-bottom:14px"><div class="row wrap">
        <input type="search" id="hq" placeholder="Search opponent, notes, tag…" value="${esc(H.q)}" style="flex:1;min-width:180px">
        <select id="htag" class="compact"><option value="">All tags</option>${tags.map(t => `<option ${H.tag === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>
        <button class="btn sm" data-act="csv">${P.ICON('download')} CSV</button></div>
        <div class="row wrap" style="margin-top:10px">${Object.keys(P.KINDS).map(k => `<button class="chip ${H.kinds.has(k) ? 'on' : ''}" data-act="kind" data-k="${k}">${P.KINDS[k].label}</button>`).join('')}
        <span class="muted small" id="hcount" style="margin-left:auto"></span></div></div>
      <div class="list" id="hlist"></div><div style="text-align:center;margin-top:14px" id="hmore"></div>`;
    const list = el.querySelector('#hlist');
    const filtered = () => {
      const q = H.q.trim().toLowerCase();
      return all.filter(e => (!H.kinds.size || H.kinds.has(e.kind)) && (!H.tag || (e.tags || []).includes(H.tag)) &&
        (!q || [e.opponent, e.notes, e.title, e.competition, ...(e.tags || [])].some(x => x && String(x).toLowerCase().includes(q)))).reverse();
    };
    const draw = () => {
      const f = filtered();
      el.querySelector('#hcount').textContent = `${f.length} of ${all.length} sessions`;
      list.innerHTML = f.slice(0, H.limit).map(P.entryRow).join('') || '<div class="card empty">No sessions match your filters.</div>';
      el.querySelector('#hmore').innerHTML = f.length > H.limit ? `<button class="btn" data-act="more">Show more (${f.length - H.limit})</button>` : '';
      return f;
    };
    draw();
    el.querySelector('#hq').oninput = ev => { H.q = ev.target.value; H.limit = 60; draw(); };
    el.querySelector('#htag').onchange = ev => { H.tag = ev.target.value; H.limit = 60; draw(); };
    P.bind(el, {
      entry: t => P.openEntryForm(S.entries.find(e => e.id === t.dataset.id)),
      kind: t => { H.kinds.has(t.dataset.k) ? H.kinds.delete(t.dataset.k) : H.kinds.add(t.dataset.k); t.classList.toggle('on'); H.limit = 60; draw(); },
      more: () => { H.limit += 60; draw(); },
      csv: () => { const f = filtered(); P.download(`pps-sessions-${D.today()}.csv`, ST.toCSV(f, S.M), 'text/csv'); P.toast(`Exported ${f.length} session${f.length === 1 ? '' : 's'}`, { tone: 'good' }); },
    });
    list.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset.id) { e.preventDefault(); e.target.click(); } });
  };

  /* ---------- entry form ---------- */
  const fld = (label, inner, cls = '', attrs = '') => `<label class="f ${cls}" ${attrs}><span>${label}</span>${inner}</label>`;
  const stp = (name, { step = 1, min = 0, max, ph = '0' } = {}) =>
    `<div class="stp"><button type="button" data-step="-${step}" tabindex="-1" aria-label="decrease">−</button><input type="number" name="${name}" inputmode="${step < 1 ? 'decimal' : 'numeric'}" min="${min}" ${max != null ? `max="${max}"` : ''} step="${step < 1 ? 'any' : step}" placeholder="${ph}"><button type="button" data-step="${step}" tabindex="-1" aria-label="increase">+</button></div>`;
  const seg = (name, opts, cur) => `<div class="seg" data-seg="${name}">${opts.map(([v, l]) => `<button type="button" data-v="${v}" class="${cur === v ? 'on' : ''}">${l}</button>`).join('')}</div>`;

  P.openEntryForm = (entry, defaults = {}) => {
    const S = P.S, ex = entry || null, u = S.user;
    const opponents = [...new Set(S.entries.map(e => e.opponent).filter(Boolean))];
    const comps = [...new Set(['League', 'Cup', 'Friendly', 'Tournament', 'Trial', ...S.entries.map(e => e.competition).filter(Boolean)])];
    const allTags = [...new Set([...SUGGEST_TAGS, ...S.entries.flatMap(e => e.tags || [])])];
    const posDefault = P.POSITIONS.includes(u.profile.position) ? u.profile.position : '';
    const kind0 = ex ? ex.kind : defaults.kind || 'match';

    const statGroups = P.STAT_GROUPS.map((g, gi) => `<details class="grp" ${gi === 0 || (ex && g.fields.some(f => ex.stats && P.num(ex.stats[f[0]]) !== undefined)) ? 'open' : ''}><summary>${g.label}</summary><div><div class="fgrid">${g.fields.map(([k, l, dec]) => fld(l, stp(k, { step: dec ? 0.1 : 1, ph: '–' }))).join('')}</div></div></details>`).join('');
    const customGroup = (u.customStats || []).length ? `<details class="grp" open><summary>Your custom stats</summary><div><div class="fgrid">${u.customStats.map(c => fld(esc(c.label), stp('c_' + c.key, { ph: '–' }))).join('')}</div></div></details>` : '';

    const body = `<form id="ef" autocomplete="off" novalidate>
      <div class="seg" data-seg="kind" style="margin-bottom:14px">${Object.entries(P.KINDS).map(([k, v]) => `<button type="button" data-v="${k}" class="${k === kind0 ? 'on' : ''}">${v.label}</button>`).join('')}</div>
      <input type="hidden" name="kind" value="${kind0}"><input type="hidden" name="result"><input type="hidden" name="appearance"><input type="hidden" name="venue"><input type="hidden" name="rpe">
      <div class="fgrid c2">
        ${fld('Date', '<input type="date" name="date" required>')}
        <div data-for="training gym recovery">${fld('Focus / title', '<input type="text" name="title" maxlength="80" placeholder="e.g. Pressing drills">')}</div>
        <div data-for="match friendly">${fld('Opponent', '<input type="text" name="opponent" list="dl-opp" maxlength="60">')}</div>
        <div data-for="match friendly">${fld('Competition', '<input type="text" name="competition" list="dl-comp" maxlength="60" placeholder="League, Cup…">')}</div>
      </div>
      <datalist id="dl-opp">${opponents.map(o => `<option value="${esc(o)}">`).join('')}</datalist><datalist id="dl-comp">${comps.map(o => `<option value="${esc(o)}">`).join('')}</datalist>

      <div data-for="match friendly" class="stack" style="margin-top:12px">
        <div class="fgrid c2"><label class="f span2"><span>Your role</span>${seg('appearance', [['start', 'Started'], ['sub', 'Came on'], ['unused', 'Unused sub']], '')}</label>
          <label class="f span2"><span>Venue</span>${seg('venue', [['home', 'Home'], ['away', 'Away'], ['neutral', 'Neutral']], '')}</label></div>
        <div class="fgrid"><label class="f"><span>Goals for</span>${stp('gf', { ph: '–' })}</label><label class="f"><span>Goals against</span>${stp('ga', { ph: '–' })}</label>
          <label class="f"><span>Result</span>${seg('result', [['W', 'W'], ['D', 'D'], ['L', 'L']], '')}</label>
          <label class="f"><span>Position</span><select name="position"><option value="">–</option>${P.POSITIONS.map(p => `<option ${p === posDefault ? 'selected' : ''}>${p}</option>`).join('')}</select></label></div>
      </div>

      <div class="fgrid" style="margin-top:12px" id="mrow">
        ${fld('<span id="minlabel">Minutes</span>', stp('minutes', { step: 5, max: 300, ph: '0' }))}
        <div data-for="match friendly training" id="ratingBox">${fld('Self-rating (1–10)', stp('rating', { step: 0.5, min: 1, max: 10, ph: '–' }))}</div>
      </div>
      <div id="rpeBox" style="margin-top:12px"><label class="f"><span>Effort (RPE) — how hard was it? <b id="rpeWord" style="color:var(--gold);font-weight:700"></b></span>
        <div class="rpe-row" style="display:grid;grid-template-columns:repeat(10,1fr);gap:4px;margin-top:6px">${Array.from({ length: 10 }, (_, i) => `<button type="button" class="btn sm" data-rpe="${i + 1}" style="padding:6px 0;min-height:36px">${i + 1}</button>`).join('')}</div></label>
        <div class="tiny muted" style="margin-top:4px">Load = minutes × RPE. Tap again to clear.</div></div>

      <div data-for="match friendly training" id="perf"><div class="muted small" style="margin:14px 0 0">Match-event stats — fill in only what you tracked.</div>${statGroups}${customGroup}</div>

      <div class="fgrid c2" style="margin-top:14px"><div class="span2">${fld('Tags', '<input type="text" name="tags" maxlength="120" placeholder="league, derby, high-intensity">')}
        <div class="row wrap" style="margin-top:6px;gap:6px" id="tagchips">${allTags.slice(0, 18).map(t => `<button type="button" class="chip" data-tag="${esc(t)}">${esc(t)}</button>`).join('')}</div></div>
        <div class="span2">${fld('Notes', '<textarea name="notes" maxlength="1500" placeholder="What went well? What to fix? Coach feedback…"></textarea>')}</div></div>
      <div class="banner bad small hide" id="eerr" role="alert" style="margin-top:12px"></div>
    </form>`;

    const footer = `${ex ? `<button class="btn danger" data-act="del" style="margin-right:auto">${P.ICON('trash')} Delete</button><button class="btn" data-act="dup">Duplicate</button>` : ''}<button class="btn" data-close>Cancel</button><button class="btn primary" data-act="save">${ex ? 'Save changes' : 'Save session'}</button>`;
    let dirty = false;

    const m = P.modal({
      title: ex ? 'Edit session' : 'Log session', body, footer,
      guard: async () => !dirty || P.confirm('Discard what you entered?', { ok: 'Discard', danger: true, title: 'Unsaved changes' }),
      onMount: (el, api) => {
        const f = el.querySelector('#ef'), q = n => f.elements[n];
        const setv = (n, v) => { if (q(n) && v !== undefined && v !== null) q(n).value = v; };
        const kind = () => q('kind').value;
        let minTouched = !!ex;

        const syncSeg = name => { const val = q(name).value; el.querySelectorAll(`[data-seg=${name}] button`).forEach(b => b.classList.toggle('on', b.dataset.v === val)); };
        const syncRpe = () => {
          const v = +q('rpe').value || 0;
          el.querySelectorAll('[data-rpe]').forEach(b => { const n = +b.dataset.rpe; b.classList.toggle('primary', n === v); });
          el.querySelector('#rpeWord').textContent = v ? `${v} · ${RPE_WORDS[v]}` : '';
        };
        const apply = () => {
          const k = kind(), game = P.KINDS[k].game, unused = game && q('appearance').value === 'unused';
          el.querySelectorAll('[data-for]').forEach(n => n.classList.toggle('hide', !n.dataset.for.split(' ').includes(k) || (unused && (n.id === 'perf' || n.id === 'ratingBox'))));
          el.querySelector('#minlabel').textContent = game ? 'Minutes played' : 'Duration (min)';
          el.querySelector('#rpeBox').classList.toggle('hide', unused);
          q('minutes').disabled = unused; if (unused) q('minutes').value = 0;
          if (!minTouched && !unused) q('minutes').value = P.KINDS[k].minutes;
          el.querySelector('.modal-h h2').textContent = (ex ? 'Edit ' : 'Log ') + P.KINDS[k].label.toLowerCase();
          ['kind', 'venue', 'appearance', 'result'].forEach(syncSeg); syncRpe();
        };

        // prefill
        const v = ex || {};
        setv('date', v.date || D.today());
        ['title', 'opponent', 'competition', 'notes'].forEach(n => setv(n, v[n]));
        setv('gf', v.gf); setv('ga', v.ga); setv('minutes', v.minutes); setv('rating', v.rating);
        setv('result', v.result || ''); setv('venue', v.venue || ''); setv('rpe', v.rpe || '');
        setv('appearance', v.appearance || (P.KINDS[kind0].game ? 'start' : ''));
        if (ex && ex.position) setv('position', ex.position);
        setv('tags', (v.tags || []).join(', '));
        P.STAT_GROUPS.forEach(g => g.fields.forEach(([k]) => setv(k, v.stats && v.stats[k])));
        (u.customStats || []).forEach(c => setv('c_' + c.key, v.custom && v.custom[c.key]));
        if (ex) delete defaults.kind;
        apply();
        const chipSync = () => { const cur = q('tags').value.split(',').map(s => s.trim().toLowerCase()).filter(Boolean); el.querySelectorAll('[data-tag]').forEach(c => c.classList.toggle('on', cur.includes(c.dataset.tag.toLowerCase()))); };
        chipSync();

        f.addEventListener('input', e => { dirty = true; if (e.target.name === 'minutes') minTouched = true; if (e.target.name === 'tags') chipSync(); if (e.target.name === 'gf' || e.target.name === 'ga') autoResult(); });
        const autoResult = () => { const a = P.num(q('gf').value), b = P.num(q('ga').value); if (a !== undefined && b !== undefined) { q('result').value = a > b ? 'W' : a < b ? 'L' : 'D'; syncSeg('result'); } };
        f.addEventListener('click', e => {
          const b = e.target.closest('button'); if (!b) return;
          if (b.dataset.step) {
            const inp = b.parentNode.querySelector('input'); if (inp.disabled) return;
            const step = +b.dataset.step, min = inp.min !== '' ? +inp.min : 0, max = inp.max !== '' ? +inp.max : Infinity;
            let nv = (parseFloat(inp.value) || (step > 0 && min > 0 ? min - step : 0)) + step;
            nv = Math.min(max, Math.max(min, Math.round(nv * 100) / 100)); inp.value = nv;
            inp.dispatchEvent(new Event('input', { bubbles: true }));
          } else if (b.dataset.rpe) {
            q('rpe').value = q('rpe').value === b.dataset.rpe ? '' : b.dataset.rpe; dirty = true; syncRpe();
          } else if (b.dataset.tag) {
            const cur = q('tags').value.split(',').map(s => s.trim()).filter(Boolean), i = cur.findIndex(x => x.toLowerCase() === b.dataset.tag.toLowerCase());
            if (i >= 0) cur.splice(i, 1); else cur.push(b.dataset.tag);
            q('tags').value = cur.join(', '); dirty = true; chipSync();
          } else if (b.closest('[data-seg]')) {
            const name = b.closest('[data-seg]').dataset.seg, val = b.dataset.v; dirty = true;
            q(name).value = (name !== 'kind' && q(name).value === val && name !== 'appearance') ? '' : val;
            if (name === 'kind') { if (!ex) { minTouched = false; q('minutes').value = P.KINDS[val].minutes; } if (P.KINDS[val].game && !q('appearance').value) q('appearance').value = 'start'; }
            apply();
          }
        });

        const collect = () => {
          const k = kind(), game = P.KINDS[k].game, unused = game && q('appearance').value === 'unused';
          const errs = [];
          const date = q('date').value; if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) errs.push('Choose a date.');
          const e = Object.assign({}, ex || {}, { id: ex ? ex.id : P.uid(), kind: k, date, tags: [...new Set(q('tags').value.split(',').map(s => s.trim()).filter(Boolean))].slice(0, 12), notes: q('notes').value.trim() });
          const mins = unused ? 0 : P.num(q('minutes').value);
          if (mins !== undefined && (mins < 0 || mins > 300)) errs.push('Minutes must be 0–300.');
          e.minutes = mins; e.rpe = unused ? undefined : P.num(q('rpe').value) || undefined;
          const rt = P.num(q('rating').value); if (rt !== undefined && (rt < 1 || rt > 10)) errs.push('Rating must be 1–10.');
          e.rating = unused || !['match', 'friendly', 'training'].includes(k) ? undefined : rt;
          e.title = !game ? q('title').value.trim() : undefined;
          ['opponent', 'competition', 'venue', 'position'].forEach(n => (e[n] = game ? q(n).value.trim() || undefined : undefined));
          e.appearance = game ? q('appearance').value || 'start' : undefined;
          e.gf = game ? P.num(q('gf').value) : undefined; e.ga = game ? P.num(q('ga').value) : undefined;
          if (e.gf !== undefined && e.gf < 0 || e.ga !== undefined && e.ga < 0) errs.push('Scores cannot be negative.');
          e.result = game ? (e.gf !== undefined && e.ga !== undefined ? (e.gf > e.ga ? 'W' : e.gf < e.ga ? 'L' : 'D') : q('result').value || undefined) : undefined;
          e.stats = {}; e.custom = {};
          if (['match', 'friendly', 'training'].includes(k) && !unused) {
            P.STAT_GROUPS.forEach(g => g.fields.forEach(([key, label]) => { const n = P.num(q(key).value); if (n !== undefined) { if (n < 0) errs.push(`${label} cannot be negative.`); e.stats[key] = n; } }));
            P.PAIRS.forEach(([a, b]) => { if (e.stats[a] !== undefined && e.stats[b] !== undefined && e.stats[a] > e.stats[b]) { const lab = key => P.STAT_GROUPS.flatMap(g => g.fields).find(x => x[0] === key)[1]; errs.push(`${lab(a)} (${e.stats[a]}) can't exceed ${lab(b)} (${e.stats[b]}).`); } });
            (u.customStats || []).forEach(c => { const n = P.num(q('c_' + c.key).value); if (n !== undefined) e.custom[c.key] = n; });
          }
          return { e, errs };
        };

        el.addEventListener('click', async ev => {
          const b = ev.target.closest('[data-act]'); if (!b) return;
          if (b.dataset.act === 'save') {
            const { e, errs } = collect(), box = el.querySelector('#eerr');
            if (errs.length) { box.textContent = errs[0]; box.classList.remove('hide'); box.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
            await P.store.saveEntry(e); dirty = false; api.close(); P.toast(ex ? 'Session updated' : 'Session saved', { tone: 'good' });
          } else if (b.dataset.act === 'del') {
            if (await P.confirm('Delete this session permanently?', { ok: 'Delete', danger: true })) { await P.store.deleteEntry(ex.id); dirty = false; api.close(); P.toast('Session deleted'); }
          } else if (b.dataset.act === 'dup') {
            dirty = false; api.close();
            const copy = JSON.parse(JSON.stringify(ex)); delete copy.id; delete copy.createdAt; delete copy.demo; copy.date = D.today();
            P.openEntryForm(null, { kind: copy.kind }); // fresh form; prefill by saving draft
            setTimeout(() => { const nf = document.querySelector('#ef'); if (!nf) return; ['opponent', 'competition', 'title', 'minutes', 'tags', 'notes'].forEach(n => { if (copy[n] !== undefined && nf.elements[n]) nf.elements[n].value = Array.isArray(copy[n]) ? copy[n].join(', ') : copy[n]; }); nf.elements.minutes.dispatchEvent(new Event('input', { bubbles: true })); }, 0);
          }
        });
      },
    });
    return m;
  };
})(window.PPS);
