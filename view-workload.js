/* Weekly / monthly workload dashboard */
(function (P) {
  const { esc, D } = P, ST = P.stats, C = P.charts;
  const W = { mode: 'weekly', weeks: 12, months: 6 };
  const KS = ['match', 'friendly', 'training', 'gym', 'recovery'];

  P.views.workload = function (el) {
    const S = P.S;
    if (!S.entries.length) { el.innerHTML = P.emptyState(); P.bind(el, { log: () => P.openEntryForm(null), demo: () => P.store.addDemo() }); return; }
    const weekly = W.mode === 'weekly';
    const rows = weekly ? ST.weekly(S.entries, { weeks: W.weeks }) : ST.monthly(S.entries, { months: W.months });
    const labels = rows.map(r => (weekly ? D.short(r.week) : D.monthLabel(r.month)));
    const wk = weekly ? rows : ST.weekly(S.entries, { weeks: 8 });
    const cur = wk[wk.length - 1], prev = wk[wk.length - 2];
    const band = ST.acwrBand(cur.acwr);
    const noRpe = S.entries.every(e => !(P.num(e.rpe) > 0));
    const avg4 = wk.slice(-4).reduce((a, r) => a + r.load, 0) / Math.min(4, wk.length);
    const kpi = (l, v, s) => `<div class="kpi"><div class="l">${l}</div><div class="v">${v}</div><div class="s">${s || ''}</div></div>`;
    const delta = prev && prev.load > 0 ? Math.round(((cur.load - prev.load) / prev.load) * 100) : null;

    el.innerHTML = `
    <div class="row wrap between" style="margin-bottom:14px">
      <div class="seg" style="min-width:210px"><button data-act="mode" data-m="weekly" class="${weekly ? 'on' : ''}">Weekly</button><button data-act="mode" data-m="monthly" class="${weekly ? '' : 'on'}">Monthly</button></div>
      <select id="range" class="compact">${weekly ? [8, 12, 26, 52].map(n => `<option value="${n}" ${W.weeks === n ? 'selected' : ''}>Last ${n} weeks</option>`).join('') : [3, 6, 12].map(n => `<option value="${n}" ${W.months === n ? 'selected' : ''}>Last ${n} months</option>`).join('')}</select>
    </div>
    ${noRpe ? `<div class="banner warn" style="margin-bottom:14px"><div>Add an <b>effort (RPE 1–10)</b> when you log sessions — load is minutes × RPE, so sessions without RPE count as zero.</div></div>` : ''}
    <div class="banner ${band.tone === 'green' ? 'good' : band.tone === 'red' ? 'bad' : band.tone === 'gold' ? 'warn' : ''}" style="margin-bottom:14px">
      <div><b>${cur.acwr === null ? 'Building your baseline' : `Acute : chronic ratio ${cur.acwr.toFixed(2)} — ${esc(band.label)}`}</b>
      <div class="small muted">${cur.acwr === null ? 'ACWR needs four weeks of logged sessions.' : band.key === 'spike' ? 'This week is much heavier than your recent norm. Consider easing the next sessions and prioritising recovery; talk to your coach or physio if anything hurts.' : band.key === 'high' ? 'This week is noticeably heavier than your recent norm. Build gradually.' : band.key === 'low' ? 'You are doing less than your recent norm — fine for a taper or rest week.' : 'This week is in line with what your body has been handling recently.'}</div></div>
    </div>
    <div class="kpis">
      ${kpi('This week load', Math.round(cur.load).toLocaleString(), delta === null ? 'AU' : `${delta >= 0 ? '+' : ''}${delta}% vs last week`)}
      ${kpi('4-week average', Math.round(avg4).toLocaleString(), 'AU per week')}
      ${kpi('Sessions this week', cur.sessions, `${cur.minutes} min`)}
      ${kpi('Avg RPE', cur.rpe === null ? '–' : cur.rpe.toFixed(1), 'this week')}
      ${kpi('Monotony', cur.monotony === null ? '–' : cur.monotony.toFixed(2), cur.monotony > 2 ? 'high — vary your days' : 'daily load variation')}
      ${kpi('Strain', cur.strain === null ? '–' : Math.round(cur.strain).toLocaleString(), 'load × monotony')}
    </div>
    <div class="card" style="margin-top:14px"><h3>${weekly ? 'Weekly' : 'Monthly'} load by session type</h3>
      ${C.bars({ labels, stacked: true, series: KS.map(k => ({ name: P.KINDS[k].label, color: P.KIND_COLORS[k], values: rows.map(r => r.byKind[k] || 0) })), h: 230, empty: 'No load recorded in this period' })}
      ${C.legend(KS.map(k => ({ name: P.KINDS[k].label, color: P.KIND_COLORS[k] })))}</div>
    <div class="grid g2" style="margin-top:14px">
      ${weekly ? `<div class="card"><h3>Acute : chronic ratio</h3>${C.line({ labels, series: [{ name: 'ACWR', values: rows.map(r => (r.acwr === null ? null : +r.acwr.toFixed(2))), color: 'var(--c1)', area: true }], band: [0.8, 1.3], h: 200, valFmt: v => v.toFixed(2), empty: 'Needs 4+ weeks of data' })}<p class="tiny muted" style="margin:6px 0 0">Green band = 0.8–1.3, a commonly used “sweet spot”. Above 1.5 means a sharp rise in load.</p></div>` : ''}
      <div class="card"><h3>Minutes &amp; sessions</h3>
        ${C.bars({ labels, series: [{ name: 'Minutes', color: 'var(--c2)', values: rows.map(r => r.minutes) }], h: 200, empty: 'No sessions in this period' })}</div>
    </div>
    <div class="card" style="margin-top:14px"><h3>Breakdown</h3><div class="scroll-x"><table class="tbl"><thead><tr><th>${weekly ? 'Week of' : 'Month'}</th><th class="r">Sessions</th>${weekly ? '' : '<th class="r">Games</th>'}<th class="r">Minutes</th><th class="r">Avg RPE</th><th class="r">Load</th>${weekly ? '<th class="r">ACWR</th><th class="r">Monotony</th>' : ''}</tr></thead><tbody>
      ${rows.slice().reverse().map(r => `<tr><td>${weekly ? D.short(r.week) : D.monthName(r.month)}</td><td class="r">${r.sessions}</td>${weekly ? '' : `<td class="r">${r.games}</td>`}<td class="r">${r.minutes}</td><td class="r">${r.rpe === null ? '–' : r.rpe.toFixed(1)}</td><td class="r">${Math.round(r.load).toLocaleString()}</td>${weekly ? `<td class="r">${r.acwr === null ? '–' : `<span class="pill ${ST.acwrBand(r.acwr).tone}">${r.acwr.toFixed(2)}</span>`}</td><td class="r">${r.monotony === null ? '–' : r.monotony.toFixed(2)}</td>` : ''}</tr>`).join('')}
    </tbody></table></div></div>
    <details class="grp" style="margin-top:14px"><summary>How these numbers work</summary><div class="small muted stack">
      <p><b>Session load (AU)</b> = minutes × RPE (session-RPE method). A 60-minute session at RPE 7 = 420 AU.</p>
      <p><b>ACWR</b> compares this week's load with your average of the last four weeks. <b>Monotony</b> is average daily load divided by its spread: very similar hard days push it up. <b>Strain</b> = weekly load × monotony.</p>
      <p>These are self-monitoring guides built from what you log — not medical advice or injury predictions. Pain or unusual fatigue always deserves a conversation with a coach or physio.</p></div></details>`;

    el.querySelector('#range').onchange = ev => { if (weekly) W.weeks = +ev.target.value; else W.months = +ev.target.value; P.render(); };
    P.bind(el, { mode: t => { W.mode = t.dataset.m; P.render(); }, log: () => P.openEntryForm(null), demo: () => P.store.addDemo() });
  };
})(window.PPS);
