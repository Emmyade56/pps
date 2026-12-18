/* PPS Pro — dependency-free PDF writer + performance report composer.
   Produces a real A4 PDF (Helvetica, vector charts) entirely in the browser, offline. */
(function (P) {
  const W = 595.28, H = 841.89, M = 40;
  // Helvetica advance widths for ASCII 32..126 (per 1000 em)
  const HW = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
  const hex = h => { const n = parseInt(h.replace('#', ''), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
  const C = { ink: hex('#14231a'), mute: hex('#5c7366'), line: hex('#d5e0d9'), green: hex('#1f7a4a'), dgreen: hex('#0b1a12'), gold: hex('#c8961a'), goldL: hex('#f2c14e'), red: hex('#c4443c'), blue: hex('#3a86c8'), pale: hex('#eef4f0'), white: [1, 1, 1] };

  function clean(s) {
    return String(s == null ? '' : s)
      .replace(/[–—−]/g, '-').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/…/g, '...').replace(/→/g, '->').replace(/×/g, 'x').replace(/•/g, '-')
      .replace(/[^\x20-\x7E\xA0-\xFF\n]/g, '?').replace(/[\x80-\x9F]/g, '?');
  }
  const esc = s => clean(s).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)').replace(/\n/g, ' ');
  const f = n => (+n).toFixed(2);

  class Doc {
    constructor() { this.pages = []; this.cur = null; this.add(); }
    add() { this.cur = []; this.pages.push(this.cur); this.y = M; return this; }
    width(t, size, bold) { let w = 0; for (const ch of clean(t)) { const c = ch.charCodeAt(0); w += c >= 32 && c <= 126 ? HW[c - 32] : 556; } return (w / 1000) * size * (bold ? 1.06 : 1); }
    fill(c) { this.cur.push(`${f(c[0])} ${f(c[1])} ${f(c[2])} rg`); }
    stroke(c, w = 0.6) { this.cur.push(`${f(c[0])} ${f(c[1])} ${f(c[2])} RG ${f(w)} w`); }
    text(t, x, y, { size = 10, bold = false, color = C.ink, align = 'left' } = {}) {
      let xx = x; const w = this.width(t, size, bold);
      if (align === 'right') xx = x - w; else if (align === 'center') xx = x - w / 2;
      this.fill(color);
      this.cur.push(`BT /F${bold ? 2 : 1} ${f(size)} Tf ${f(xx)} ${f(H - y)} Td (${esc(t)}) Tj ET`);
    }
    rect(x, y, w, h, color, strokeOnly) {
      if (w <= 0 || h <= 0) return;
      if (strokeOnly) { this.stroke(color); this.cur.push(`${f(x)} ${f(H - y - h)} ${f(w)} ${f(h)} re S`); }
      else { this.fill(color); this.cur.push(`${f(x)} ${f(H - y - h)} ${f(w)} ${f(h)} re f`); }
    }
    line(x1, y1, x2, y2, color = C.line, w = 0.6) { this.stroke(color, w); this.cur.push(`${f(x1)} ${f(H - y1)} m ${f(x2)} ${f(H - y2)} l S`); }
    poly(pts, color, w = 1.6) {
      if (pts.length < 2) return; this.stroke(color, w); this.cur.push('1 j 1 J');
      this.cur.push(pts.map((p, i) => `${f(p[0])} ${f(H - p[1])} ${i ? 'l' : 'm'}`).join(' ') + ' S');
    }
    wrap(t, maxW, size, bold) {
      const out = [];
      String(t == null ? '' : t).split('\n').forEach(par => {
        let line = '';
        par.split(/\s+/).forEach(wd => {
          const test = line ? line + ' ' + wd : wd;
          if (this.width(test, size, bold) > maxW && line) { out.push(line); line = wd; } else line = test;
        });
        out.push(line);
      });
      return out;
    }
    need(h) { if (this.y + h > H - 50) this.add().y = M + 14; }
    output() {
      const objs = [];
      const addObj = s => { objs.push(s); return objs.length; };
      addObj('<< /Type /Catalog /Pages 2 0 R >>');
      addObj(''); // pages placeholder
      addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
      addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
      const kids = [];
      this.pages.forEach(ops => {
        const stream = ops.join('\n');
        const cid = addObj(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
        const pid = addObj(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${f(W)} ${f(H)}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${cid} 0 R >>`);
        kids.push(pid + ' 0 R');
      });
      objs[1] = `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${kids.length} >>`;
      let out = '%PDF-1.4\n', offs = [];
      objs.forEach((o, i) => { offs.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
      const xr = out.length;
      out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('');
      out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xr}\n%%EOF`;
      const bytes = new Uint8Array(out.length);
      for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 255;
      return bytes;
    }
  }

  /* ---------- report composer ---------- */
  function section(d, title) {
    d.need(40); d.y += 8;
    d.rect(M, d.y, 3, 13, C.gold);
    d.text(title.toUpperCase(), M + 9, d.y + 10.5, { size: 11, bold: true, color: C.dgreen });
    d.line(M, d.y + 18, W - M, d.y + 18); d.y += 26;
  }
  function kpiRow(d, items) {
    d.need(54);
    const n = items.length, gap = 8, w = (W - 2 * M - gap * (n - 1)) / n;
    items.forEach((it, i) => {
      const x = M + i * (w + gap);
      d.rect(x, d.y, w, 46, C.pale); d.rect(x, d.y, w, 2.5, C.gold);
      d.text(String(it[1]), x + 8, d.y + 26, { size: 16, bold: true, color: C.dgreen });
      d.text(it[0].toUpperCase(), x + 8, d.y + 38, { size: 6.5, color: C.mute, bold: true });
    });
    d.y += 56;
  }
  function table(d, cols, rows, { rowH = 15, head = true } = {}) {
    const tw = W - 2 * M, sum = cols.reduce((a, c) => a + c.w, 0), sc = tw / sum;
    const xs = []; let acc = M; cols.forEach(c => { xs.push(acc); acc += c.w * sc; });
    const drawHead = () => { d.rect(M, d.y, tw, rowH, C.dgreen); cols.forEach((c, i) => d.text(c.h, c.align === 'right' ? xs[i] + c.w * sc - 5 : xs[i] + 5, d.y + rowH - 4.5, { size: 7.5, bold: true, color: C.goldL, align: c.align === 'right' ? 'right' : 'left' })); d.y += rowH; };
    if (head) { d.need(rowH * 3); drawHead(); }
    rows.forEach((r, ri) => {
      if (d.y + rowH > H - 50) { d.add(); d.y = M + 14; if (head) drawHead(); }
      if (ri % 2) d.rect(M, d.y, tw, rowH, C.pale);
      cols.forEach((c, i) => {
        let t = String(r[i] == null ? '' : r[i]); const maxW = c.w * sc - 8;
        while (t.length > 1 && d.width(t, 8) > maxW) t = t.slice(0, -1);
        if (t !== String(r[i] == null ? '' : r[i])) t = t.slice(0, -1) + '...';
        d.text(t, c.align === 'right' ? xs[i] + c.w * sc - 5 : xs[i] + 5, d.y + rowH - 4.5, { size: 8, align: c.align === 'right' ? 'right' : 'left' });
      });
      d.y += rowH;
    });
    d.y += 6;
  }
  function chartBox(d, h, title) { d.need(h + 22); d.text(title, M, d.y + 8, { size: 8.5, bold: true, color: C.mute }); const y = d.y + 14; d.y += h + 22; return { x: M, y, w: W - 2 * M, h }; }
  function ticksFor(max) { return P.charts.niceTicks(0, max || 1, 4); }

  function barChart(d, title, labels, values, { color = C.green, h = 110, fmt = v => Math.round(v) } = {}) {
    const b = chartBox(d, h, title), pl = 34, pw = b.w - pl, ph = b.h - 16;
    const t = ticksFor(Math.max(...values, 1)), mx = t[t.length - 1];
    t.forEach(v => { const y = b.y + ph - (v / mx) * ph; d.line(b.x + pl, y, b.x + b.w, y); d.text(String(fmt(v)), b.x + pl - 4, y + 2.5, { size: 6.5, color: C.mute, align: 'right' }); });
    const slot = pw / labels.length, bw = Math.min(26, slot * 0.7), step = Math.ceil(labels.length / 12);
    labels.forEach((lb, i) => {
      const v = values[i] || 0, bh = (v / mx) * ph, x = b.x + pl + slot * i + (slot - bw) / 2;
      d.rect(x, b.y + ph - bh, bw, bh, color);
      if (i % step === 0) d.text(lb, x + bw / 2, b.y + b.h - 3, { size: 6.5, color: C.mute, align: 'center' });
    });
  }
  function lineChart(d, title, labels, values, { color = C.green, h = 110, fmt = v => +(+v).toFixed(1), band } = {}) {
    const pts = values.filter(v => v !== null && v !== undefined);
    if (pts.length < 2) { d.need(30); d.text(title + ': not enough data yet', M, d.y + 10, { size: 8.5, color: C.mute }); d.y += 24; return; }
    const b = chartBox(d, h, title), pl = 34, pw = b.w - pl - 6, ph = b.h - 16;
    let mn = Math.min(...pts), mx = Math.max(...pts); if (band) { mn = Math.min(mn, band[0]); mx = Math.max(mx, band[1]); }
    const sp = (mx - mn) || 1; mn -= sp * 0.1; mx += sp * 0.1;
    const t = P.charts.niceTicks(mn, mx, 4), lo = t[0], hi = t[t.length - 1];
    const yAt = v => b.y + ph - ((v - lo) / (hi - lo)) * ph;
    if (band) d.rect(b.x + pl, yAt(band[1]), pw, yAt(band[0]) - yAt(band[1]), C.pale);
    t.forEach(v => { d.line(b.x + pl, yAt(v), b.x + b.w - 6, yAt(v)); d.text(String(fmt(v)), b.x + pl - 4, yAt(v) + 2.5, { size: 6.5, color: C.mute, align: 'right' }); });
    const n = labels.length, xAt = i => b.x + pl + (n === 1 ? pw / 2 : (i * pw) / (n - 1)), step = Math.ceil(n / 10);
    const path = []; values.forEach((v, i) => { if (v !== null && v !== undefined) path.push([xAt(i), yAt(v)]); });
    d.poly(path, color, 1.6);
    path.forEach(p => d.rect(p[0] - 1.6, p[1] - 1.6, 3.2, 3.2, color));
    labels.forEach((lb, i) => { if (i % step === 0) d.text(lb, xAt(i), b.y + b.h - 3, { size: 6.5, color: C.mute, align: 'center' }); });
  }

  /** ctx: {user, entries(all), range:{from,to,label}, M, T, tests, goals, opts:{summary,log,trends,workload,fitness,goals}, notes} */
  function buildReport(ctx) {
    const { user, range, M: MET, T, opts, notes } = ctx, S = P.stats, D = P.D;
    const entries = ctx.entries.filter(e => e.date >= range.from && e.date <= range.to).sort(S.byDate);
    const d = new Doc(), pr = user.profile || {};
    // header band
    d.rect(0, 0, W, 96, C.dgreen); d.rect(0, 96, W, 3, C.gold);
    d.text('PLAYER PERFORMANCE REPORT', M, 34, { size: 9, bold: true, color: C.goldL });
    d.text(pr.displayName || user.name, M, 62, { size: 26, bold: true, color: C.white });
    const meta = [pr.position, pr.team, pr.league].filter(Boolean).join('  |  ');
    d.text(meta || 'Player Performance System Pro', M, 80, { size: 9, color: [0.78, 0.86, 0.81] });
    if (pr.number) d.text('#' + pr.number, W - M, 70, { size: 38, bold: true, color: C.goldL, align: 'right' });
    d.y = 112;
    d.text(`${range.label}   |   ${D.long(range.from)} - ${D.long(range.to)}`, M, d.y + 4, { size: 9, color: C.mute });
    d.text('Generated ' + D.long(D.today()), W - M, d.y + 4, { size: 9, color: C.mute, align: 'right' });
    d.y += 14;

    const sm = S.summary(entries, MET), r = sm.res;
    if (opts.summary) {
      section(d, 'Season snapshot');
      kpiRow(d, [['Games', sm.games], ['Starts / Subs', `${sm.starts}/${sm.subs}`], ['Minutes', sm.minutes], ['Goals / Assists', `${sm.goals}/${sm.assists}`], ['Avg rating', sm.rating === null ? '-' : sm.rating.toFixed(1)]]);
      kpiRow(d, [['W-D-L', `${r.W}-${r.D}-${r.L}`], ['Points / game', r.ppg === null ? '-' : r.ppg.toFixed(2)], ['Cards Y/R', `${sm.yellow}/${sm.red}`], ['xG / xA', `${sm.xg === null ? '-' : sm.xg.toFixed(1)}/${sm.xa === null ? '-' : sm.xa.toFixed(1)}`], ['Sessions', sm.sessions]]);
      const games = entries.filter(S.isGame || P.isGame).filter(e => e.appearance !== 'unused');
      const rows = [];
      ['tackW', 'intercept', 'clearances', 'blocks', 'keyPasses', 'passPct', 'tackPct', 'aerialPct'].forEach(k => {
        const m = MET.map[k]; if (!m) return;
        const tot = S.aggregate(m, games, 'total'), p90 = S.aggregate(m, games, 'per90');
        if (tot === null) return;
        rows.push([m.label, S.fmtVal(m, tot), m.type === 'pct' ? '-' : S.fmtVal({ dec: 2 }, p90)]);
      });
      if (rows.length) { d.text('Key actions (games only)', M, d.y + 8, { size: 8.5, bold: true, color: C.mute }); d.y += 12; table(d, [{ h: 'Metric', w: 5 }, { h: 'Total / rate', w: 2, align: 'right' }, { h: 'Per 90', w: 2, align: 'right' }], rows); }
    }

    if (opts.trends) {
      section(d, 'Trends');
      const games = entries.filter(P.isGame).filter(e => e.appearance !== 'unused');
      const lbl = games.map(e => D.short(e.date));
      lineChart(d, 'Self-rating by game', lbl, games.map(e => P.num(e.rating)), { color: C.gold, fmt: v => +(+v).toFixed(1) });
      lineChart(d, 'Pass completion % by game', lbl, games.map(e => MET.map.passPct.get(e)), { color: C.green, fmt: v => Math.round(v) });
      barChart(d, 'Minutes played by game', lbl, games.map(e => P.num(e.minutes) || 0), { color: C.blue });
    }

    if (opts.workload) {
      section(d, 'Workload');
      const weeks = Math.min(16, Math.max(4, Math.ceil(D.diff(range.from, range.to) / 7) + 1));
      const wk = S.weekly(ctx.entries, { weeks, end: range.to });
      barChart(d, 'Weekly load (minutes x RPE, arbitrary units)', wk.map(w => D.short(w.week)), wk.map(w => w.load), { color: C.green });
      lineChart(d, 'Acute:chronic workload ratio (sweet spot 0.8-1.3)', wk.map(w => D.short(w.week)), wk.map(w => (w.acwr === null ? null : +w.acwr.toFixed(2))), { color: C.gold, band: [0.8, 1.3], fmt: v => +(+v).toFixed(1) });
      table(d, [{ h: 'Week of', w: 3 }, { h: 'Sessions', w: 2, align: 'right' }, { h: 'Minutes', w: 2, align: 'right' }, { h: 'Avg RPE', w: 2, align: 'right' }, { h: 'Load', w: 2, align: 'right' }, { h: 'ACWR', w: 2, align: 'right' }],
        wk.slice(-8).reverse().map(w => [D.short(w.week), w.sessions, w.minutes, w.rpe === null ? '-' : w.rpe.toFixed(1), Math.round(w.load), w.acwr === null ? '-' : w.acwr.toFixed(2)]));
    }

    if (opts.fitness) {
      section(d, 'Fitness testing');
      const rows = [];
      T.list.forEach(def => {
        const recs = ctx.tests.filter(t => t.date <= range.to);
        const s = S.testSummary(def, recs); if (!s) return;
        rows.push([def.label, s.latest ? S.fmtTest(def, s.latest.value) : '-', s.best ? S.fmtTest(def, s.best.value) : '-', s.n > 1 ? (s.delta > 0 ? '+' : '') + s.delta.toFixed(def.dec) + ' ' + def.unit : '-', D.short(s.latest.date)]);
      });
      if (rows.length) table(d, [{ h: 'Test', w: 4 }, { h: 'Latest', w: 2, align: 'right' }, { h: 'Personal best', w: 2.4, align: 'right' }, { h: 'Change', w: 2, align: 'right' }, { h: 'Date', w: 2, align: 'right' }], rows);
      else { d.text('No fitness tests recorded yet.', M, d.y + 8, { size: 9, color: C.mute }); d.y += 22; }
    }

    if (opts.goals) {
      section(d, 'Goals & development plan');
      const gl = ctx.goals.filter(g => g.status !== 'dropped');
      if (!gl.length) { d.text('No goals set yet.', M, d.y + 8, { size: 9, color: C.mute }); d.y += 22; }
      gl.forEach(g => {
        const pg = S.goalProgress(g, ctx);
        const steps = (g.steps || []);
        d.need(46 + steps.length * 11);
        d.text(g.title, M, d.y + 9, { size: 10, bold: true });
        d.text(`${g.category || ''}${g.deadline ? '  |  due ' + D.short(g.deadline) : ''}  |  ${pg.done || g.status === 'achieved' ? 'ACHIEVED' : Math.round(pg.pct * 100) + '%'}`, W - M, d.y + 9, { size: 8, color: C.mute, align: 'right' });
        d.rect(M, d.y + 15, W - 2 * M, 6, C.line); d.rect(M, d.y + 15, (W - 2 * M) * pg.pct, 6, pg.done ? C.green : C.gold);
        d.y += 30;
        steps.forEach(s => { d.text(`${s.done ? '[x]' : '[ ]'} ${s.text}`, M + 8, d.y + 6, { size: 8, color: s.done ? C.mute : C.ink }); d.y += 11; });
        d.y += 4;
      });
    }

    if (opts.log) {
      section(d, 'Session log');
      const rows = entries.slice().reverse().map(e => {
        const sub = P.isGame(e) ? `${e.opponent ? 'v ' + e.opponent : P.KINDS[e.kind].label}${P.num(e.gf) !== undefined && P.num(e.ga) !== undefined ? '  ' + e.gf + '-' + e.ga : ''}${e.result ? ' ' + e.result : ''}` : P.KINDS[e.kind].label + ((e.tags || []).length ? ' - ' + e.tags.join(', ') : '');
        const g = P.num(e.stats && e.stats.goals), a = P.num(e.stats && e.stats.assists);
        return [D.short(e.date), sub, e.appearance === 'sub' ? 'Sub' : e.appearance === 'start' ? 'Start' : '', e.minutes == null ? '' : e.minutes, e.rpe == null ? '' : e.rpe, e.rating == null ? '' : e.rating, (g || a) ? `${g || 0}G ${a || 0}A` : ''];
      });
      if (rows.length) table(d, [{ h: 'Date', w: 1.6 }, { h: 'Session', w: 5 }, { h: 'Role', w: 1.2 }, { h: 'Min', w: 1.1, align: 'right' }, { h: 'RPE', w: 1, align: 'right' }, { h: 'Rating', w: 1.3, align: 'right' }, { h: 'G / A', w: 1.5, align: 'right' }], rows.slice(0, 120));
      else { d.text('No sessions in this period.', M, d.y + 8, { size: 9, color: C.mute }); d.y += 22; }
    }

    if (notes && notes.trim()) {
      section(d, 'Notes');
      d.wrap(notes.trim(), W - 2 * M, 9).forEach(l => { d.need(13); d.text(l, M, d.y + 9, { size: 9 }); d.y += 12; });
    }

    // footers
    const total = d.pages.length;
    d.pages.forEach((ops, i) => {
      d.cur = ops;
      d.line(M, H - 34, W - M, H - 34);
      d.text('Player Performance System Pro  |  ' + (pr.displayName || user.name), M, H - 22, { size: 7.5, color: C.mute });
      d.text(`Page ${i + 1} of ${total}`, W - M, H - 22, { size: 7.5, color: C.mute, align: 'right' });
      d.text('Self-reported data. Load figures are estimates, not medical advice.', W / 2, H - 11, { size: 6.5, color: C.mute, align: 'center' });
    });
    return d.output();
  }

  P.pdf = { Doc, buildReport };
})(window.PPS);
