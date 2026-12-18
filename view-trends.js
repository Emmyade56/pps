/* Trend visualisations */
(function (P) {
  const { esc, D } = P, ST = P.stats, C = P.charts;
  const T = { metric: 'rating', kinds: new Set(['match', 'friendly']), grain: 'session', measure: 'total', roll: 3 };
  const QUICK = ['rating', 'passPct', 'tackW', 'intercept', 'ga', 'minutes'];

  function series(m, entries, grain, measure) {
    const sorted = entries.slice().sort(ST.byDate);
    if (grain === 'session') {
      const pts = sorted.map(e => {
        let v = m.get(e);
        if (v !== undefined && m.type === 'sum' && measure === 'per90') v = P.num(e.minutes) > 0 ? v / e.minutes * 90 : undefined;
        return { label: D.short(e.date), v: v === undefined ? null : v, e };
      }).filter(p => p.v !== null);
      return pts;
    }
    const groups = {};
    sorted.forEach(e => { const k = grain === 'week' ? D.weekStart(e.date) : D.monthKey(e.date); (groups[k] = groups[k] || []).push(e); });
    return Object.keys(groups).sort().map(k => ({ label: grain === 'week' ? D.short(k) : D.monthLabel(k), v: ST.aggregate(m, groups[k], measure === 'per90' ? 'per90' : measure), n: groups[k].length })).filter(p => p.v !== null);
  }

  P.views.trends = function (el) {
    const S = P.S, M = S.M;
    if (!S.entries.length) { el.innerHTML = P.emptyState(); P.bind(el, { log: () => P.openEntryForm(null), demo: () => P.store.addDemo() }); return; }
    if (!M.map[T.metric]) T.metric = 'rating';
    const m = M.map[T.metric];
    const entries = P.scoped().filter(e => T.kinds.has(e.kind) && !(P.isGame(e) && e.appearance === 'unused'));
    const pts = series(m, entries, T.grain, T.measure);
    const vals = pts.map(p => p.v);
    const rolled = T.roll > 1 ? P.roll(vals, T.roll) : null;
    const groups = [...new Set(M.list.map(x => x.group))];
    const fv = v => ST.fmtVal(m, v);
    const best = vals.length ? (m.lower ? Math.min(...vals) : Math.max(...vals)) : null;
    const avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
    let change = null;
    if (vals.length >= 6) { const k = Math.min(5, Math.floor(vals.length / 2)), a = vals.slice(-k), b = vals.slice(-2 * k, -k); change = a.reduce((x, y) => x + y, 0) / k - b.reduce((x, y) => x + y, 0) / k; }
    const good = change === null || m.lower === undefined ? null : (change === 0 ? null : (m.lower ? change < 0 : change > 0));

    // by season (all seasons, same kinds)
    const allE = S.entries.filter(e => T.kinds.has(e.kind) && !(P.isGame(e) && e.appearance === 'unused'));
    const seasons = (S.user.seasons || []).slice().sort((a, b) => (a.start < b.start ? -1 : 1));
    const byS = seasons.map(s => ({ name: s.name, v: ST.aggregate(m, allE.filter(e => e.date >= s.start && e.date <= s.end), T.measure === 'per90' ? 'per90' : T.measure) })).filter(x => x.v !== null);

    const tile = (l, v, s, tone) => `<div class="kpi"><div class="l">${l}</div><div class="v" ${tone ? `style="color:var(--${tone})"` : ''}>${v}</div><div class="s">${s || ''}</div></div>`;
    el.innerHTML = `
    <div class="card" style="margin-bottom:14px"><div class="fgrid">
      <label class="f"><span>Metric</span><select id="tm">${groups.map(g => `<optgroup label="${esc(g)}">${M.list.filter(x => x.group === g).map(x => `<option value="${esc(x.key)}" ${x.key === T.metric ? 'selected' : ''}>${esc(x.label)}</option>`).join('')}</optgroup>`).join('')}</select></label>
      <label class="f"><span>Group by</span><select id="tg">${[['session', 'Each session'], ['week', 'Week'], ['month', 'Month']].map(([v, l]) => `<option value="${v}" ${T.grain === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      ${m.type === 'sum' ? `<label class="f"><span>Measured as</span><select id="tmeas">${[['total', T.grain === 'session' ? 'Raw value' : 'Total'], ['perGame', 'Average per session'], ['per90', 'Per 90 minutes']].filter(x => !(T.grain === 'session' && x[0] === 'perGame')).map(([v, l]) => `<option value="${v}" ${T.measure === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>` : ''}
      <label class="f"><span>Smoothing</span><select id="tr">${[[0, 'None'], [3, '3-point average'], [5, '5-point average']].map(([v, l]) => `<option value="${v}" ${T.roll === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
      <div class="row wrap" style="margin-top:12px">${Object.keys(P.KINDS).map(k => `<button class="chip ${T.kinds.has(k) ? 'on' : ''}" data-act="kind" data-k="${k}">${P.KINDS[k].label}</button>`).join('')}<span class="muted small" style="margin-left:auto">${esc(P.seasonLabel())}</span></div></div>

    <div class="kpis" style="margin-bottom:14px">
      ${tile('Latest', pts.length ? fv(vals[vals.length - 1]) : '–', pts.length ? esc(pts[pts.length - 1].label) : '')}
      ${tile('Average', avg === null ? '–' : fv(avg), `${pts.length} data point${pts.length === 1 ? '' : 's'}`)}
      ${tile(m.lower ? 'Lowest' : 'Best', best === null ? '–' : fv(best), '')}
      ${tile('Recent change', change === null ? '–' : (change > 0 ? '▲ ' : change < 0 ? '▼ ' : '') + fv(Math.abs(change)), change === null ? 'needs 6+ points' : 'last vs previous block', good === null ? '' : good ? 'green' : 'red')}</div>

    <div class="card"><h3>${esc(m.label)}</h3>
      ${C.line({ labels: pts.map(p => p.label), series: [{ name: m.label, values: vals, color: 'var(--c1)', area: !rolled }].concat(rolled ? [{ name: T.roll + '-point average', values: rolled, color: 'var(--c2)', dash: true }] : []), h: 260, zero: m.type === 'sum' || m.type === 'pct', valFmt: v => fv(v), yFmt: v => (m.type === 'pct' ? Math.round(v) + '%' : undefined) || (Math.abs(v) >= 1000 ? (v / 1000) + 'k' : +v.toFixed(2)), empty: 'No data for this metric with the current filters', ariaLabel: m.label + ' trend' })}
      ${rolled ? C.legend([{ name: m.label, color: 'var(--c1)' }, { name: T.roll + '-point average', color: 'var(--c2)' }]) : ''}</div>

    <div class="grid g2" style="margin-top:14px">
      <div class="card"><h3>By season</h3>${byS.length ? C.bars({ labels: byS.map(x => x.name), series: [{ name: m.label, color: 'var(--c2)', values: byS.map(x => x.v) }], h: 190, valFmt: v => fv(v) }) : '<div class="empty-chart" style="min-height:140px">No seasons with data</div>'}</div>
      <div class="card"><h3>Quick look</h3><div class="grid g2" style="gap:10px">${QUICK.map(k => {
        const mm = M.map[k]; if (!mm) return '';
        const p = series(mm, entries.filter(e => (k === 'minutes' ? true : true)), 'session', 'total').map(x => x.v).slice(-12);
        return `<div class="kpi" style="padding:10px 12px"><div class="l">${esc(mm.label)}</div><div class="v" style="font-size:24px">${p.length ? ST.fmtVal(mm, p[p.length - 1]) : '–'}</div>${C.spark(p)}</div>`;
      }).join('')}</div></div>
    </div>`;

    el.querySelector('#tm').onchange = e => { T.metric = e.target.value; P.render(); };
    el.querySelector('#tg').onchange = e => { T.grain = e.target.value; if (T.grain === 'session' && T.measure === 'perGame') T.measure = 'total'; P.render(); };
    const meas = el.querySelector('#tmeas'); if (meas) meas.onchange = e => { T.measure = e.target.value; P.render(); };
    el.querySelector('#tr').onchange = e => { T.roll = +e.target.value; P.render(); };
    P.bind(el, { kind: t => { T.kinds.has(t.dataset.k) ? (T.kinds.size > 1 && T.kinds.delete(t.dataset.k)) : T.kinds.add(t.dataset.k); P.render(); }, log: () => P.openEntryForm(null), demo: () => P.store.addDemo() });
  };
})(window.PPS);
