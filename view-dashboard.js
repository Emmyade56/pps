/* Dashboard */
(function (P) {
  const { esc, D } = P, ST = P.stats, C = P.charts;
  const kpi = (l, v, s) => `<div class="kpi"><div class="l">${esc(l)}</div><div class="v">${v}</div>${s ? `<div class="s">${s}</div>` : ''}</div>`;
  P.roll = (vals, n) => vals.map((_, i) => { const w = vals.slice(Math.max(0, i - n + 1), i + 1).filter(v => v !== null && v !== undefined); return w.length >= Math.min(n, 2) ? w.reduce((a, b) => a + b, 0) / w.length : null; });
  P.gp = g => ST.goalProgress(g, { entries: P.S.entries, tests: P.S.tests, M: P.S.M, T: P.S.T });
  P.KIND_COLORS = { match: 'var(--c1)', friendly: 'var(--c3)', training: 'var(--c2)', gym: 'var(--c5)', recovery: 'var(--muted)' };

  P.emptyState = () => `<div class="card empty"><h3>Welcome${P.S.user.profile.displayName ? ', ' + esc(P.S.user.profile.displayName.split(' ')[0]) : ''}!</h3>
    <p>Log your first match or training session to light up your dashboard.<br>Want a look around first? Load sample data (you can remove it any time).</p>
    <div class="row wrap" style="justify-content:center"><button class="btn primary" data-act="log">+ Log first session</button><button class="btn" data-act="demo">Load sample data</button></div></div>`;

  P.views.dashboard = function (el) {
    const S = P.S, M = S.M;
    if (!S.entries.length) { el.innerHTML = P.emptyState(); P.bind(el, { log: () => P.openEntryForm(null), demo: () => P.store.addDemo() }); return; }
    const entries = P.scoped();
    const sm = ST.summary(entries, M), r = sm.res;
    const games = entries.filter(P.isGame).filter(e => e.appearance !== 'unused');
    const wk = ST.weekly(S.entries, { weeks: 8 });
    const cur = wk[wk.length - 1], band = ST.acwrBand(cur.acwr);
    const formList = entries.filter(P.isGame).slice().reverse().filter(e => e.result).slice(0, 5);

    const monthsMap = {};
    games.forEach(e => { const k = D.monthKey(e.date), m = (monthsMap[k] = monthsMap[k] || { g: 0, a: 0 }); m.g += P.num(e.stats && e.stats.goals) || 0; m.a += P.num(e.stats && e.stats.assists) || 0; });
    const mk = Object.keys(monthsMap).sort();

    const ratings = games.map(e => P.num(e.rating)), glabels = games.map(e => D.short(e.date));
    const goals = S.goals.filter(g => g.status === 'active').slice(0, 3);
    const recent = entries.slice().reverse().slice(0, 5);
    const none = !entries.length;

    el.innerHTML = `
    ${none ? `<div class="banner warn" style="margin-bottom:14px">No sessions in <b>${esc(P.seasonLabel())}</b>. Pick another season above or log a session.</div>` : ''}
    <div class="kpis">
      ${kpi('Games', sm.apps, `${sm.starts} starts · ${sm.subs} sub${sm.unused ? ` · ${sm.unused} unused` : ''}`)}
      ${kpi('Minutes', sm.minutes.toLocaleString(), sm.apps ? `${Math.round(sm.minutes / sm.apps)} per game` : '')}
      ${kpi('Goals / Assists', `${sm.goals}<span class="muted" style="font-size:22px"> / </span>${sm.assists}`, sm.xg !== null || sm.xa !== null ? `xG ${sm.xg === null ? '–' : sm.xg.toFixed(1)} · xA ${sm.xa === null ? '–' : sm.xa.toFixed(1)}` : 'Add xG/xA when logging')}
      ${kpi('Avg rating', sm.rating === null ? '–' : sm.rating.toFixed(1), 'self-rated, out of 10')}
      ${kpi('Record', `${r.W}-${r.D}-${r.L}`, r.ppg === null ? '' : `${r.ppg.toFixed(2)} pts/game`)}
      ${kpi('Cards', `${sm.yellow}<span class="muted" style="font-size:22px"> / </span>${sm.red}`, 'yellow / red')}
      ${kpi('Training', sm.training, `${sm.sessions} total sessions`)}
      ${kpi('Load this week', Math.round(cur.load).toLocaleString(), `<span class="pill ${band.tone}">${cur.acwr === null ? 'ACWR –' : 'ACWR ' + cur.acwr.toFixed(2)}</span> ${esc(band.label)}`)}
    </div>

    <div class="grid g2 g2r" style="margin-top:14px">
      <div class="card"><div class="card-h"><h3>Rating trend</h3><div class="form-chips" title="Last 5 results">${formList.map(e => `<span class="fc ${e.result}">${e.result}</span>`).join('') || '<span class="muted small">No results yet</span>'}</div></div>
        ${C.line({ labels: glabels, series: [{ name: 'Rating', values: ratings, color: 'var(--c1)', area: true }, { name: '3-game avg', values: P.roll(ratings, 3), color: 'var(--c2)', dash: true }], h: 210, empty: 'Rate your games (1–10) to see your form curve', ariaLabel: 'Rating by game' })}
        ${C.legend([{ name: 'Rating', color: 'var(--c1)' }, { name: '3-game average', color: 'var(--c2)' }])}</div>
      <div class="card"><h3>Results</h3><div class="row" style="gap:18px">
        ${C.donut([{ label: 'Wins', value: r.W, color: 'var(--green)' }, { label: 'Draws', value: r.D, color: 'var(--gold)' }, { label: 'Losses', value: r.L, color: 'var(--red)' }], { center: r.n || '', sub: 'GAMES', empty: 'No results logged' })}
        <div class="stack small"><div><span class="pill green">W</span> ${r.W}</div><div><span class="pill gold">D</span> ${r.D}</div><div><span class="pill red">L</span> ${r.L}</div><div class="muted mono">GF ${r.gf} · GA ${r.ga}</div></div></div></div>
    </div>

    <div class="grid g2" style="margin-top:14px">
      <div class="card"><div class="card-h"><h3>Weekly load · last 8 weeks</h3><a class="small" href="#/workload">Details →</a></div>
        ${C.bars({ labels: wk.map(w => D.short(w.week)), stacked: true, series: ['match', 'friendly', 'training', 'gym', 'recovery'].map(k => ({ name: P.KINDS[k].label, color: P.KIND_COLORS[k], values: wk.map(w => w.byKind[k] || 0) })), h: 190, empty: 'Add effort (RPE) to sessions to see workload' })}
        ${C.legend(['match', 'friendly', 'training', 'gym', 'recovery'].map(k => ({ name: P.KINDS[k].label, color: P.KIND_COLORS[k] })))}</div>
      <div class="card"><h3>Goals &amp; assists by month</h3>
        ${C.bars({ labels: mk.map(D.monthLabel), series: [{ name: 'Goals', color: 'var(--c1)', values: mk.map(k => monthsMap[k].g) }, { name: 'Assists', color: 'var(--c3)', values: mk.map(k => monthsMap[k].a) }], stacked: true, h: 190, empty: 'No goals or assists logged yet' })}
        ${C.legend([{ name: 'Goals', color: 'var(--c1)' }, { name: 'Assists', color: 'var(--c3)' }])}</div>
    </div>

    <div class="grid g2" style="margin-top:14px">
      <div class="card"><h3>Minutes by game</h3>
        ${C.bars({ labels: glabels, series: [{ name: 'Minutes', color: 'var(--c2)', values: games.map(e => P.num(e.minutes) || 0) }], h: 180, empty: 'No games yet' })}</div>
      <div class="card"><h3>Training consistency · 26 weeks</h3>
        <div class="scroll-x">${(() => { const dl = ST.dailyLoads(S.entries, 182); return C.heat(dl.map, dl.start, dl.end); })()}</div>
        <p class="tiny muted" style="margin:8px 0 0">Darker = heavier day (minutes × RPE). Gold = your hardest days.</p></div>
    </div>

    <div class="grid g2" style="margin-top:14px">
      <div class="card"><div class="card-h"><h3>Recent sessions</h3><a class="small" href="#/history">All →</a></div>
        <div class="list">${recent.map(e => P.entryRow(e)).join('') || '<div class="empty">Nothing here yet</div>'}</div></div>
      <div class="card"><div class="card-h"><h3>Active goals</h3><a class="small" href="#/goals">Manage →</a></div>
        ${goals.length ? goals.map(g => { const p = P.gp(g); return `<div style="margin-bottom:14px"><div class="row between"><b>${esc(g.title)}</b><span class="mono small">${Math.round(p.pct * 100)}%</span></div>${C.progress(p.pct, p.done ? 'green' : 'gold')}</div>`; }).join('') : `<div class="empty">No active goals.<br><a href="#/goals">Set your first goal →</a></div>`}</div>
    </div>`;
    P.bind(el, { entry: t => P.openEntryForm(S.entries.find(e => e.id === t.dataset.id)) });
  };
})(window.PPS);
