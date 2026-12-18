/* Automatic PDF performance reports */
(function (P) {
  const { esc, D } = P, ST = P.stats;
  const R = { preset: 'season', from: '', to: '', opts: { summary: true, trends: true, workload: true, fitness: true, goals: true, log: true }, notes: '' };

  function range(preset) {
    const S = P.S, today = D.today();
    if (preset === 'month') { const k = D.monthKey(today); return { from: k + '-01', to: today, label: D.monthName(k) }; }
    if (preset === 'lastmonth') { const k = D.addMonths(D.monthKey(today), -1); return { from: k + '-01', to: D.lastDayOfMonth(k), label: D.monthName(k) }; }
    if (preset === '30') return { from: D.addDays(today, -29), to: today, label: 'Last 30 days' };
    if (preset === '90') return { from: D.addDays(today, -89), to: today, label: 'Last 90 days' };
    if (preset === 'custom') return { from: R.from || D.addDays(today, -29), to: R.to || today, label: 'Custom period' };
    if (preset === 'all') { const ds = S.entries.map(e => e.date).sort(); return { from: ds[0] || today, to: today, label: 'All time' }; }
    const s = S.season !== 'all' && S.season !== 'none' ? S.user.seasons.find(x => x.id === S.season) : (ST.seasonOf(S.user, today) || S.user.seasons[S.user.seasons.length - 1]);
    return s ? { from: s.start, to: s.end < today ? s.end : today, label: 'Season ' + s.name } : { from: D.addDays(today, -89), to: today, label: 'Last 90 days' };
  }

  P.makeReport = (rg, opts, notes) => {
    const S = P.S;
    const bytes = P.pdf.buildReport({ user: S.user, entries: S.entries, tests: S.tests, goals: S.goals, M: S.M, T: S.T, entries_all: S.entries, range: rg, opts, notes });
    return new Blob([bytes], { type: 'application/pdf' });
  };

  P.autoReportPrompt = () => {
    const S = P.S; if (!S.user || !S.user.settings.autoReport) return;
    const prevKey = D.addMonths(D.monthKey(D.today()), -1);
    if ((S.user.settings.lastReportMonth || '') >= prevKey) return;
    const has = S.entries.some(e => D.monthKey(e.date) === prevKey);
    S.user.settings.lastReportMonth = prevKey; P.db.put('users', S.user);
    if (!has) return;
    P.toast(`Your ${D.monthName(prevKey)} report is ready`, { action: { label: 'Download PDF', fn: () => { const rg = range('lastmonth'); P.download(`pps-report-${prevKey}.pdf`, P.makeReport(rg, { summary: true, trends: true, workload: true, fitness: true, goals: true, log: true }, '')); } }, ms: 12000 });
  };

  P.views.reports = function (el) {
    const S = P.S;
    if (!S.entries.length) { el.innerHTML = P.emptyState(); P.bind(el, { log: () => P.openEntryForm(null), demo: () => P.store.addDemo() }); return; }
    const rg = range(R.preset), inRange = S.entries.filter(e => e.date >= rg.from && e.date <= rg.to);
    const presets = [['season', 'Season'], ['month', 'This month'], ['lastmonth', 'Last month'], ['30', '30 days'], ['90', '90 days'], ['all', 'All time'], ['custom', 'Custom']];
    const secs = [['summary', 'Snapshot & key actions'], ['trends', 'Trend charts'], ['workload', 'Workload & ACWR'], ['fitness', 'Fitness tests'], ['goals', 'Goals & plan'], ['log', 'Session log']];
    el.innerHTML = `
    <div class="grid g2 g2r">
      <div class="card"><h3>Build a report</h3>
        <div class="tiny muted mono" style="margin-bottom:6px">PERIOD</div>
        <div class="row wrap" style="gap:6px">${presets.map(([k, l]) => `<button class="chip ${R.preset === k ? 'on' : ''}" data-act="preset" data-p="${k}">${l}</button>`).join('')}</div>
        ${R.preset === 'custom' ? `<div class="fgrid c2" style="margin-top:10px"><label class="f"><span>From</span><input type="date" id="rf" value="${rg.from}"></label><label class="f"><span>To</span><input type="date" id="rt" value="${rg.to}"></label></div>` : ''}
        <p class="small muted" style="margin:10px 0 0"><b>${esc(rg.label)}</b> · ${D.long(rg.from)} → ${D.long(rg.to)} · ${inRange.length} session${inRange.length === 1 ? '' : 's'}</p>
        <div class="tiny muted mono" style="margin:16px 0 6px">INCLUDE</div>
        <div class="fgrid c2">${secs.map(([k, l]) => `<label class="chk"><input type="checkbox" data-sec="${k}" ${R.opts[k] ? 'checked' : ''}> ${l}</label>`).join('')}</div>
        <label class="f" style="margin-top:16px"><span>Coach / personal notes (optional)</span><textarea id="rn" maxlength="1200" placeholder="Shown at the end of the report…">${esc(R.notes)}</textarea></label>
        <div class="row wrap" style="margin-top:16px"><button class="btn primary" data-act="gen" ${inRange.length ? '' : 'disabled'}>${P.ICON('download')} Download PDF report</button></div>
        ${inRange.length ? '' : '<p class="small" style="color:var(--gold);margin:8px 0 0">No sessions in this period.</p>'}</div>
      <div class="card"><h3>What's in it</h3><div class="small muted stack">
        <p>A clean A4 report with your name, shirt number and position — ready to send to a coach, scout or academy.</p>
        <p>Charts are drawn into the PDF itself, so it works fully offline and nothing is uploaded anywhere.</p>
        <label class="chk"><input type="checkbox" id="ar" ${S.user.settings.autoReport ? 'checked' : ''}> <span>Remind me with last month's report at the start of each month</span></label></div></div>
    </div>`;
    el.querySelectorAll('[data-sec]').forEach(c => (c.onchange = () => (R.opts[c.dataset.sec] = c.checked)));
    el.querySelector('#rn').oninput = e => (R.notes = e.target.value);
    const rf = el.querySelector('#rf'), rt = el.querySelector('#rt');
    if (rf) { rf.onchange = () => { R.from = rf.value; P.render(); }; rt.onchange = () => { R.to = rt.value; P.render(); }; }
    el.querySelector('#ar').onchange = async e => { S.user.settings.autoReport = e.target.checked; await P.db.put('users', S.user); };
    P.bind(el, {
      preset: t => { R.preset = t.dataset.p; P.render(); },
      gen: () => {
        const g = range(R.preset);
        if (g.from > g.to) return P.toast('“From” must be before “To”.', { tone: 'bad' });
        try {
          const blob = P.makeReport(g, R.opts, R.notes);
          P.download(`pps-report-${(S.user.profile.displayName || S.user.username).replace(/[^\w-]+/g, '_')}-${g.to}.pdf`, blob);
          P.toast('Report downloaded', { tone: 'good' });
        } catch (e) { console.error(e); P.toast('Could not build the report: ' + e.message, { tone: 'bad' }); }
      },
    });
  };
})(window.PPS);
