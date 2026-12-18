/* PPS Pro — tiny SVG chart library. Returns SVG strings; colours come from CSS variables. */
(function (P) {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const COLORS = ['var(--c1)', 'var(--c2)', 'var(--c3)', 'var(--c4)', 'var(--c5)'];

  function niceTicks(min, max, n = 4) {
    if (!(isFinite(min) && isFinite(max))) return [0, 1];
    if (min === max) { max = min + (min === 0 ? 1 : Math.abs(min) * 0.2); min = min - (min === 0 ? 0 : Math.abs(min) * 0.2); }
    const step0 = (max - min) / n, mag = Math.pow(10, Math.floor(Math.log10(step0))), norm = step0 / mag;
    const step = (norm < 1.5 ? 1 : norm < 3 ? 2 : norm < 7 ? 5 : 10) * mag;
    const lo = Math.floor(min / step + 1e-9) * step, hi = Math.ceil(max / step - 1e-9) * step, t = [];
    for (let v = lo; v <= hi + step / 2; v += step) t.push(+v.toFixed(10));
    return t;
  }
  const fmtDefault = v => (Math.abs(v) >= 1000 ? (v / 1000).toFixed(v % 1000 === 0 ? 0 : 1) + 'k' : Number.isInteger(v) ? String(v) : (+v.toFixed(2)).toString());
  const empty = (msg, h = 140) => `<div class="empty-chart" style="min-height:${h}px">${esc(msg || 'No data yet')}</div>`;

  function frame(w, h, inner, label) {
    return `<svg class="chart" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${esc(label || 'chart')}">${inner}</svg>`;
  }

  function axes(o, w, h, pad, ticks, ymin, ymax, labels, xAt) {
    const { l, r, t, b } = pad, ph = h - t - b, pw = w - l - r;
    const yAt = v => t + ph - ((v - ymin) / (ymax - ymin || 1)) * ph;
    const fmt = o.yFmt || fmtDefault;
    let s = '';
    ticks.forEach(v => { const y = yAt(v); s += `<line class="grid" x1="${l}" x2="${w - r}" y1="${y}" y2="${y}"/><text class="tick" x="${l - 6}" y="${y + 3}" text-anchor="end">${esc(fmt(v))}</text>`; });
    const n = labels.length, step = Math.max(1, Math.ceil(n / 7));
    labels.forEach((lb, i) => { if (i % step === 0 || i === n - 1) { if (i === n - 1 && (n - 1) % step !== 0 && (n - 1 - Math.floor((n - 1) / step) * step) < step / 2 && n > 7) return; s += `<text class="tick" x="${xAt(i)}" y="${h - 8}" text-anchor="middle">${esc(lb)}</text>`; } });
    return { s, yAt };
  }

  /** o: {labels, series:[{name,color,values,dash,area}], h, yFmt, zero, band:[lo,hi], unit, ariaLabel} */
  function line(o) {
    const labels = o.labels || [], series = (o.series || []).filter(s => s.values && s.values.some(v => v !== null && v !== undefined));
    if (!labels.length || !series.length) return empty(o.empty);
    const w = 640, h = o.h || 220, pad = { l: 44, r: 12, t: 12, b: 26 };
    let vals = []; series.forEach(s => s.values.forEach(v => { if (v !== null && v !== undefined) vals.push(v); }));
    if (o.band) vals.push(o.band[0], o.band[1]);
    let mn = Math.min(...vals), mx = Math.max(...vals);
    if (o.zero) mn = Math.min(0, mn);
    else { const sp = (mx - mn) || Math.abs(mx) * 0.2 || 1; mn -= sp * 0.1; mx += sp * 0.1; }
    const ticks = niceTicks(mn, mx, 4), ymin = ticks[0], ymax = ticks[ticks.length - 1];
    const n = labels.length, pw = w - pad.l - pad.r;
    const xAt = i => pad.l + (n === 1 ? pw / 2 : (i * pw) / (n - 1));
    const { s: ax, yAt } = axes(o, w, h, pad, ticks, ymin, ymax, labels, xAt);
    let inner = ax;
    if (o.band) inner += `<rect class="band" x="${pad.l}" width="${pw}" y="${yAt(o.band[1])}" height="${Math.max(0, yAt(o.band[0]) - yAt(o.band[1]))}"/>`;
    series.forEach((s, si) => {
      const col = s.color || COLORS[si % COLORS.length];
      let d = '', pen = false;
      s.values.forEach((v, i) => { if (v === null || v === undefined) { pen = false; return; } d += `${pen ? 'L' : 'M'}${xAt(i).toFixed(1)},${yAt(v).toFixed(1)}`; pen = true; });
      if (s.area && !s.dash) {
        const pts = s.values.map((v, i) => [i, v]).filter(p => p[1] !== null && p[1] !== undefined);
        if (pts.length > 1) inner += `<path d="${pts.map((p, k) => `${k ? 'L' : 'M'}${xAt(p[0]).toFixed(1)},${yAt(p[1]).toFixed(1)}`).join('')}L${xAt(pts[pts.length - 1][0]).toFixed(1)},${yAt(ymin)}L${xAt(pts[0][0]).toFixed(1)},${yAt(ymin)}Z" fill="${col}" opacity=".12"/>`;
      }
      inner += `<path d="${d}" fill="none" stroke="${col}" stroke-width="${s.width || 2.2}" stroke-linejoin="round" stroke-linecap="round" ${s.dash ? 'stroke-dasharray="5 4"' : ''}/>`;
      if (!s.dash && n <= 60) s.values.forEach((v, i) => { if (v !== null && v !== undefined) inner += `<circle cx="${xAt(i).toFixed(1)}" cy="${yAt(v).toFixed(1)}" r="${n > 30 ? 2.2 : 3.2}" fill="${col}"><title>${esc(labels[i])} · ${esc(s.name || '')} ${esc((o.valFmt || (x => +(+x).toFixed(2)))(v))}${o.unit ? ' ' + esc(o.unit) : ''}</title></circle>`; });
    });
    return frame(w, h, inner, o.ariaLabel);
  }

  /** o: {labels, series:[{name,color,values}], stacked, h, yFmt} */
  function bars(o) {
    const labels = o.labels || [], series = o.series || [];
    if (!labels.length || !series.length) return empty(o.empty);
    const w = 640, h = o.h || 220, pad = { l: 44, r: 12, t: 12, b: 26 }, n = labels.length, pw = w - pad.l - pad.r;
    let mx = 0;
    labels.forEach((_, i) => { const vs = series.map(s => s.values[i] || 0); mx = Math.max(mx, o.stacked ? vs.reduce((a, b) => a + b, 0) : Math.max(...vs)); });
    if (mx === 0) return empty(o.empty);
    const ticks = niceTicks(0, mx, 4), ymax = ticks[ticks.length - 1], ymin = 0;
    const slot = pw / n, xAt = i => pad.l + slot * i + slot / 2;
    const { s: ax, yAt } = axes(o, w, h, pad, ticks, ymin, ymax, labels, xAt);
    let inner = ax;
    const bw = Math.min(40, slot * (o.stacked ? 0.66 : 0.78) / (o.stacked ? 1 : series.length));
    labels.forEach((lb, i) => {
      let acc = 0;
      series.forEach((s, si) => {
        const v = s.values[i] || 0; if (v <= 0) return;
        const col = s.color || COLORS[si % COLORS.length];
        const y0 = yAt(o.stacked ? acc : 0), y1 = yAt((o.stacked ? acc : 0) + v);
        const x = o.stacked ? xAt(i) - bw / 2 : xAt(i) - (bw * series.length) / 2 + si * bw;
        inner += `<rect x="${x.toFixed(1)}" y="${y1.toFixed(1)}" width="${(bw - 1).toFixed(1)}" height="${Math.max(0, y0 - y1).toFixed(1)}" rx="2" fill="${col}"><title>${esc(lb)} · ${esc(s.name || '')} ${esc((o.valFmt || (x => +(+x).toFixed(1)))(v))}</title></rect>`;
        if (o.stacked) acc += v;
      });
    });
    return frame(w, h, inner, o.ariaLabel);
  }

  /** parts: [{label,value,color}] */
  function donut(parts, o = {}) {
    const total = parts.reduce((a, p) => a + p.value, 0);
    if (!total) return empty(o.empty, 140);
    const R = 52, C = 2 * Math.PI * R; let off = 0, inner = '';
    parts.forEach(p => {
      if (!p.value) return;
      const len = (p.value / total) * C;
      inner += `<circle cx="70" cy="70" r="${R}" fill="none" stroke="${p.color}" stroke-width="18" stroke-dasharray="${len.toFixed(2)} ${(C - len).toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}" transform="rotate(-90 70 70)"><title>${esc(p.label)}: ${p.value}</title></circle>`;
      off += len;
    });
    inner += `<text x="70" y="68" text-anchor="middle" class="donut-n">${esc(o.center != null ? o.center : total)}</text><text x="70" y="84" text-anchor="middle" class="tick">${esc(o.sub || '')}</text>`;
    return `<svg class="donut" viewBox="0 0 140 140" role="img" aria-label="${esc(o.ariaLabel || 'breakdown')}">${inner}</svg>`;
  }

  /** map: {date: value}; start/end ISO; returns calendar-heat SVG (weeks as columns, Mon–Sun rows) */
  function heat(map, start, end) {
    const D = P.D, cell = 13, gap = 3, left = 22, top = 14;
    const first = D.weekStart(start), weeks = Math.ceil((D.diff(first, end) + 1) / 7);
    const vals = Object.values(map).filter(v => v > 0).sort((a, b) => a - b);
    const q = p => (vals.length ? vals[Math.min(vals.length - 1, Math.floor(p * vals.length))] : 1);
    const t1 = q(0.25), t2 = q(0.5), t3 = q(0.75);
    let inner = '', lastMonth = '';
    ['Mon', '', 'Wed', '', 'Fri', '', 'Sun'].forEach((d, i) => { if (d) inner += `<text class="tick" x="0" y="${top + i * (cell + gap) + 10}">${d}</text>`; });
    for (let w = 0; w < weeks; w++) {
      const ws = D.addDays(first, w * 7), mk = D.monthKey(ws);
      if (mk !== lastMonth) { inner += `<text class="tick" x="${left + w * (cell + gap)}" y="9">${esc(D.parse(ws).toLocaleDateString(undefined, { month: 'short' }))}</text>`; lastMonth = mk; }
      for (let d = 0; d < 7; d++) {
        const date = D.addDays(ws, d); if (date < start || date > end) continue;
        const v = map[date] || 0;
        const lvl = v <= 0 ? 0 : v <= t1 ? 1 : v <= t2 ? 2 : v <= t3 ? 3 : 4;
        inner += `<rect class="hc h${lvl}" x="${left + w * (cell + gap)}" y="${top + d * (cell + gap)}" width="${cell}" height="${cell}" rx="3"><title>${esc(D.short(date))}: ${v ? Math.round(v) + ' AU' : 'rest'}</title></rect>`;
      }
    }
    const W = left + weeks * (cell + gap), H = top + 7 * (cell + gap);
    return `<svg class="heat" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMinYMid meet" role="img" aria-label="Training load calendar">${inner}</svg>`;
  }

  function spark(values, color = 'var(--c1)') {
    const v = values.filter(x => x !== null && x !== undefined);
    if (v.length < 2) return '<svg class="spark" viewBox="0 0 100 28"></svg>';
    const mn = Math.min(...v), mx = Math.max(...v), sp = mx - mn || 1;
    const pts = values.map((x, i) => (x === null || x === undefined ? null : [(i / (values.length - 1)) * 96 + 2, 24 - ((x - mn) / sp) * 20 + 2])).filter(Boolean);
    return `<svg class="spark" viewBox="0 0 100 28" preserveAspectRatio="none"><path d="${pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join('')}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${pts[pts.length - 1][0].toFixed(1)}" cy="${pts[pts.length - 1][1].toFixed(1)}" r="2.6" fill="${color}"/></svg>`;
  }

  const legend = items => `<div class="legend">${items.map(i => `<span><i style="background:${i.color}"></i>${esc(i.name)}</span>`).join('')}</div>`;
  const progress = (p, tone = 'gold') => `<div class="prog"><i class="${tone}" style="width:${Math.round(Math.max(0, Math.min(1, p)) * 100)}%"></i></div>`;

  P.charts = { line, bars, donut, heat, spark, legend, progress, COLORS, niceTicks };
})(window.PPS);
