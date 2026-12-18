/* PPS Pro — analytics engine. Pure functions, no DOM. */
(function (P) {
  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const D = {
    iso, parse, pad,
    today: () => iso(new Date()),
    addDays: (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); },
    weekStart: s => { const d = parse(s); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return iso(d); },
    monthKey: s => s.slice(0, 7),
    diff: (a, b) => Math.round((parse(b) - parse(a)) / 864e5),
    short: s => parse(s).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }),
    long: s => parse(s).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }),
    monthLabel: k => parse(k + '-01').toLocaleDateString(undefined, { month: 'short', year: '2-digit' }),
    monthName: k => parse(k + '-01').toLocaleDateString(undefined, { month: 'long', year: 'numeric' }),
    addMonths: (k, n) => { const [y, m] = k.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; },
    lastDayOfMonth: k => { const [y, m] = k.split('-').map(Number); return iso(new Date(y, m, 0)); },
  };

  const KINDS = {
    match: { label: 'Match', game: true, minutes: 90 },
    friendly: { label: 'Friendly', game: true, minutes: 90 },
    training: { label: 'Training', game: false, minutes: 60 },
    gym: { label: 'Gym', game: false, minutes: 45 },
    recovery: { label: 'Recovery', game: false, minutes: 30 },
  };
  const isGame = e => !!(KINDS[e.kind] && KINDS[e.kind].game);
  const num = v => (v === undefined || v === null || v === '' || Number.isNaN(+v) ? undefined : +v);

  /* [key, label, decimals] */
  const STAT_GROUPS = [
    { id: 'attack', label: 'Attacking', fields: [['goals', 'Goals'], ['assists', 'Assists'], ['shots', 'Shots'], ['sot', 'Shots on target'], ['xg', 'xG (expected goals)', 2], ['xa', 'xA (expected assists)', 2], ['keyPasses', 'Key passes'], ['bigChances', 'Big chances created'], ['dribblesW', 'Dribbles won'], ['dribblesA', 'Dribbles attempted']] },
    { id: 'passing', label: 'Passing', fields: [['passC', 'Passes completed'], ['passA', 'Passes attempted'], ['longC', 'Long balls completed'], ['longA', 'Long balls attempted']] },
    { id: 'defence', label: 'Defending & duels', fields: [['tackW', 'Tackles won'], ['tackA', 'Tackles attempted'], ['intercept', 'Interceptions'], ['clearances', 'Clearances'], ['blocks', 'Blocks'], ['recoveries', 'Ball recoveries'], ['aerialW', 'Aerials won'], ['aerialA', 'Aerials contested'], ['duelsW', 'Ground duels won'], ['duelsA', 'Ground duels contested']] },
    { id: 'discipline', label: 'Discipline', fields: [['foulsC', 'Fouls committed'], ['foulsW', 'Fouls won'], ['yellow', 'Yellow cards'], ['red', 'Red cards']] },
  ];
  /* pairs where the first value can never exceed the second */
  const PAIRS = [['passC', 'passA'], ['longC', 'longA'], ['tackW', 'tackA'], ['aerialW', 'aerialA'], ['duelsW', 'duelsA'], ['dribblesW', 'dribblesA'], ['sot', 'shots']];
  const LOWER_BETTER = new Set(['foulsC', 'yellow', 'red', 'cards']);

  const loadOf = e => (num(e.minutes) > 0 && num(e.rpe) > 0 ? e.minutes * e.rpe : 0);
  const st = k => e => num(e.stats && e.stats[k]);

  function buildMetrics(user) {
    const list = [];
    const add = m => list.push(m);
    STAT_GROUPS.forEach(g => g.fields.forEach(([k, label, dec]) => add({ key: k, label, group: g.label, type: 'sum', get: st(k), dec: dec || 0, lower: LOWER_BETTER.has(k) })));
    const pct = (key, label, n, d) => add({ key, label, group: 'Efficiency', type: 'pct', num: st(n), den: st(d), get: e => { const a = st(n)(e), b = st(d)(e); return a !== undefined && b > 0 ? a / b * 100 : undefined; } });
    pct('passPct', 'Pass completion %', 'passC', 'passA');
    pct('longPct', 'Long-ball accuracy %', 'longC', 'longA');
    pct('tackPct', 'Tackle success %', 'tackW', 'tackA');
    pct('aerialPct', 'Aerial duel win %', 'aerialW', 'aerialA');
    pct('duelsPct', 'Ground duel win %', 'duelsW', 'duelsA');
    pct('dribblePct', 'Dribble success %', 'dribblesW', 'dribblesA');
    pct('sotPct', 'Shot accuracy %', 'sot', 'shots');
    const sum2 = (a, b) => e => { const x = st(a)(e), y = st(b)(e); return x === undefined && y === undefined ? undefined : (x || 0) + (y || 0); };
    add({ key: 'ga', label: 'Goal contributions (G+A)', group: 'Attacking', type: 'sum', get: sum2('goals', 'assists'), dec: 0 });
    add({ key: 'xgi', label: 'xG + xA', group: 'Attacking', type: 'sum', get: sum2('xg', 'xa'), dec: 2 });
    add({ key: 'gMinusXg', label: 'Goals minus xG', group: 'Attacking', type: 'sum', get: e => { const g = st('goals')(e), x = st('xg')(e); return g !== undefined && x !== undefined ? g - x : undefined; }, dec: 2 });
    add({ key: 'cards', label: 'Cards (Y+R)', group: 'Discipline', type: 'sum', get: sum2('yellow', 'red'), dec: 0, lower: true });
    add({ key: 'rating', label: 'Self-rating', group: 'Overall', type: 'avg', get: e => num(e.rating), dec: 1 });
    add({ key: 'minutes', label: 'Minutes', group: 'Overall', type: 'sum', get: e => num(e.minutes), dec: 0 });
    add({ key: 'rpe', label: 'Effort (RPE)', group: 'Overall', type: 'avg', get: e => num(e.rpe), dec: 1 });
    add({ key: 'load', label: 'Session load (min × RPE)', group: 'Overall', type: 'sum', get: e => (loadOf(e) > 0 ? loadOf(e) : undefined), dec: 0 });
    ((user && user.customStats) || []).forEach(c => add({ key: c.key, label: c.label, group: 'Custom', type: 'sum', get: e => num(e.custom && e.custom[c.key]), dec: 0 }));
    const map = {}; list.forEach(m => (map[m.key] = m));
    return { list, map };
  }

  const perEntry = (m, e) => m.get(e);

  /** mode: 'total' | 'perGame' | 'per90'. Returns null when no data. */
  function aggregate(m, entries, mode = 'total') {
    if (m.type === 'pct') {
      let n = 0, d = 0;
      entries.forEach(e => { const a = m.num(e), b = m.den(e); if (a !== undefined && b !== undefined && b > 0) { n += a; d += b; } });
      return d > 0 ? n / d * 100 : null;
    }
    const vals = [];
    entries.forEach(e => { const v = m.get(e); if (v !== undefined) vals.push([v, e]); });
    if (!vals.length) return null;
    const total = vals.reduce((a, [v]) => a + v, 0);
    if (m.type === 'avg' || mode === 'perGame') return total / vals.length;
    if (mode === 'per90') {
      let mins = 0, t = 0;
      vals.forEach(([v, e]) => { if (num(e.minutes) > 0) { mins += e.minutes; t += v; } });
      return mins > 0 ? t / mins * 90 : null;
    }
    return total;
  }

  function fmtVal(m, v) {
    if (v === null || v === undefined || Number.isNaN(v)) return '–';
    if (m && m.type === 'pct') return Math.round(v) + '%';
    const dec = m && m.dec ? m.dec : (Number.isInteger(v) ? 0 : 1);
    if (m && m.dec === 0 && !Number.isInteger(v)) return v.toFixed(1);
    return v.toFixed(dec);
  }

  const seasonOf = (user, date) => ((user && user.seasons) || []).find(s => s.start <= date && date <= s.end) || null;
  function inSeason(user, e, sid) {
    if (!sid || sid === 'all') return true;
    const s = seasonOf(user, e.date);
    return sid === 'none' ? !s : !!s && s.id === sid;
  }
  const byDate = (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.createdAt || 0) - (b.createdAt || 0));

  function results(entries) {
    const r = { W: 0, D: 0, L: 0, gf: 0, ga: 0, n: 0 };
    entries.filter(isGame).forEach(e => {
      if (e.result === 'W' || e.result === 'D' || e.result === 'L') { r[e.result]++; r.n++; }
      if (num(e.gf) !== undefined) r.gf += e.gf;
      if (num(e.ga) !== undefined) r.ga += e.ga;
    });
    r.pts = r.W * 3 + r.D;
    r.ppg = r.n ? r.pts / r.n : null;
    return r;
  }

  function summary(entries, M) {
    const games = entries.filter(isGame);
    const played = games.filter(e => e.appearance !== 'unused');
    const g = k => aggregate(M.map[k], played, 'total');
    return {
      games: games.length, apps: played.length,
      starts: played.filter(e => e.appearance === 'start').length,
      subs: played.filter(e => e.appearance === 'sub').length,
      unused: games.length - played.length,
      minutes: played.reduce((a, e) => a + (num(e.minutes) || 0), 0),
      goals: g('goals') || 0, assists: g('assists') || 0,
      xg: g('xg'), xa: g('xa'),
      yellow: g('yellow') || 0, red: g('red') || 0,
      rating: aggregate(M.map.rating, played, 'perGame'),
      res: results(games),
      training: entries.filter(e => !isGame(e) && e.kind === 'training').length,
      sessions: entries.filter(e => (num(e.minutes) || 0) > 0).length,
    };
  }

  /* ---------- workload ---------- */
  function weekly(entries, { weeks = 12, end = D.today() } = {}) {
    const pre = 3, total = weeks + pre;
    const endW = D.weekStart(end), startW = D.addDays(endW, -7 * (total - 1));
    const rows = [];
    const map = {};
    for (let i = 0; i < total; i++) {
      const w = D.addDays(startW, 7 * i);
      const r = { week: w, load: 0, minutes: 0, sessions: 0, rpeSum: 0, rpeN: 0, byKind: {}, days: Array(7).fill(0) };
      rows.push(r); map[w] = r;
    }
    entries.forEach(e => {
      const r = map[D.weekStart(e.date)]; if (!r) return;
      const L = loadOf(e), mins = num(e.minutes) || 0;
      r.load += L; r.minutes += mins; if (mins > 0) r.sessions++;
      if (num(e.rpe) > 0 && mins > 0) { r.rpeSum += e.rpe; r.rpeN++; }
      r.byKind[e.kind] = (r.byKind[e.kind] || 0) + L;
      r.days[(D.parse(e.date).getDay() + 6) % 7] += L;
    });
    rows.forEach((r, i) => {
      r.rpe = r.rpeN ? r.rpeSum / r.rpeN : null;
      if (i >= 3) {
        const chronic = (rows[i].load + rows[i - 1].load + rows[i - 2].load + rows[i - 3].load) / 4;
        r.chronic = chronic; r.acwr = chronic > 0 ? r.load / chronic : null;
      } else { r.chronic = null; r.acwr = null; }
      const mean = r.days.reduce((a, b) => a + b, 0) / 7;
      const sd = Math.sqrt(r.days.reduce((a, b) => a + (b - mean) ** 2, 0) / 7);
      r.monotony = sd > 0 ? mean / sd : null;
      r.strain = r.monotony ? r.load * r.monotony : null;
    });
    return rows.slice(pre);
  }

  function monthly(entries, { months = 6, end = D.today() } = {}) {
    const endK = D.monthKey(end), rows = [];
    for (let i = months - 1; i >= 0; i--) rows.push({ month: D.addMonths(endK, -i), load: 0, minutes: 0, sessions: 0, games: 0, rpeSum: 0, rpeN: 0, byKind: {} });
    const map = {}; rows.forEach(r => (map[r.month] = r));
    entries.forEach(e => {
      const r = map[D.monthKey(e.date)]; if (!r) return;
      const L = loadOf(e), mins = num(e.minutes) || 0;
      r.load += L; r.minutes += mins; if (mins > 0) r.sessions++;
      if (isGame(e) && e.appearance !== 'unused') r.games++;
      if (num(e.rpe) > 0 && mins > 0) { r.rpeSum += e.rpe; r.rpeN++; }
      r.byKind[e.kind] = (r.byKind[e.kind] || 0) + L;
    });
    rows.forEach(r => (r.rpe = r.rpeN ? r.rpeSum / r.rpeN : null));
    return rows;
  }

  function dailyLoads(entries, days = 182, end = D.today()) {
    const start = D.addDays(end, -(days - 1)), map = {};
    entries.forEach(e => { if (e.date >= start && e.date <= end) map[e.date] = (map[e.date] || 0) + loadOf(e); });
    return { start, end, map };
  }

  function acwrBand(v) {
    if (v === null || v === undefined) return { key: 'na', label: 'Not enough data', tone: 'muted' };
    if (v < 0.8) return { key: 'low', label: 'Below usual load', tone: 'blue' };
    if (v <= 1.3) return { key: 'ok', label: 'In the sweet spot', tone: 'green' };
    if (v <= 1.5) return { key: 'high', label: 'Load rising fast', tone: 'gold' };
    return { key: 'spike', label: 'Load spike', tone: 'red' };
  }

  /* ---------- fitness ---------- */
  const TESTS = [
    { key: 'sprint10', label: '10 m sprint', unit: 's', better: 'lower', dec: 2, cat: 'Speed' },
    { key: 'sprint20', label: '20 m sprint', unit: 's', better: 'lower', dec: 2, cat: 'Speed' },
    { key: 'sprint30', label: '30 m sprint', unit: 's', better: 'lower', dec: 2, cat: 'Speed' },
    { key: 'agility', label: '5-10-5 agility', unit: 's', better: 'lower', dec: 2, cat: 'Speed' },
    { key: 'yoyo', label: 'Yo-Yo IR1 distance', unit: 'm', better: 'higher', dec: 0, cat: 'Endurance', hint: 'Total metres covered when you stopped.' },
    { key: 'vjump', label: 'Vertical jump', unit: 'cm', better: 'higher', dec: 0, cat: 'Power' },
    { key: 'bjump', label: 'Standing broad jump', unit: 'cm', better: 'higher', dec: 0, cat: 'Power' },
    { key: 'squat', label: 'Back squat 1RM', unit: 'kg', better: 'higher', dec: 1, cat: 'Strength' },
    { key: 'bench', label: 'Bench press 1RM', unit: 'kg', better: 'higher', dec: 1, cat: 'Strength' },
    { key: 'deadlift', label: 'Deadlift 1RM', unit: 'kg', better: 'higher', dec: 1, cat: 'Strength' },
    { key: 'pullups', label: 'Pull-ups (max reps)', unit: 'reps', better: 'higher', dec: 0, cat: 'Strength' },
    { key: 'plank', label: 'Plank hold', unit: 's', better: 'higher', dec: 0, cat: 'Strength' },
    { key: 'rhr', label: 'Resting heart rate', unit: 'bpm', better: 'lower', dec: 0, cat: 'Body' },
    { key: 'bodyweight', label: 'Body weight', unit: 'kg', better: 'neutral', dec: 1, cat: 'Body' },
  ];
  function testDefs(user) {
    const custom = ((user && user.customTests) || []).map(c => ({ key: c.key, label: c.label, unit: c.unit || '', better: c.better || 'higher', dec: 2, cat: 'Custom' }));
    const list = TESTS.concat(custom), map = {};
    list.forEach(t => (map[t.key] = t));
    return { list, map };
  }
  const fmtTest = (def, v) => (v === null || v === undefined ? '–' : (+v).toFixed(def && def.dec !== undefined ? def.dec : 1) + (def && def.unit ? ' ' + def.unit : ''));
  const isBetter = (def, a, b) => (def.better === 'lower' ? a < b : a > b);

  function testSummary(def, records) {
    const recs = records.filter(r => r.key === def.key).sort(byDate);
    if (!recs.length) return null;
    let best = null; const pbIds = new Set();
    if (def.better !== 'neutral') recs.forEach(r => { if (best === null || isBetter(def, r.value, best.value)) { best = r; pbIds.add(r.id); } });
    const first = recs[0], latest = recs[recs.length - 1];
    return { recs, first, latest, best, pbIds, delta: latest.value - first.value, n: recs.length };
  }
  const deltaGood = (def, d) => (def.better === 'neutral' || d === 0 ? null : def.better === 'lower' ? d < 0 : d > 0);
  const vo2FromYoYo = m => m * 0.0084 + 36.4; // Bangsbo et al. 2008 (Yo-Yo IR1) estimate

  /* ---------- goals ---------- */
  const GOAL_CATS = ['Performance', 'Technical', 'Tactical', 'Physical', 'Fitness', 'Mental', 'Injury prevention', 'Other'];

  function goalProgress(g, ctx) {
    const { entries, tests, M, T } = ctx;
    const dir = g.direction === 'down' ? 'down' : 'up';
    const target = num(g.target);
    let cur = null, base = num(g.baseline), label = '';
    if (g.metric && g.metric.startsWith('test:')) {
      const def = T.map[g.metric.slice(5)];
      if (def) {
        const recs = tests.filter(r => r.key === def.key && r.date >= (g.start || '0000')).sort(byDate);
        const all = tests.filter(r => r.key === def.key).sort(byDate);
        if (recs.length) {
          cur = recs.reduce((b, r) => (b === null || (dir === 'down' ? r.value < b : r.value > b) ? r.value : b), null);
          if (base === undefined) { const prior = all.filter(r => r.date < (g.start || '0000')); base = prior.length ? prior[prior.length - 1].value : recs[0].value; }
        } else if (all.length && base === undefined) base = all[all.length - 1].value;
        label = def.label;
      }
    } else if (g.metric && M.map[g.metric]) {
      const m = M.map[g.metric], mode = g.mode || 'total';
      const inRange = entries.filter(e => e.date >= (g.start || '0000') && (!g.end || e.date <= g.end));
      cur = aggregate(m, inRange, mode);
      if (base === undefined) {
        if (m.type === 'sum' && mode === 'total') base = 0;
        else { const prior = aggregate(m, entries.filter(e => e.date < (g.start || '0000')), mode); base = prior === null ? (dir === 'up' ? 0 : undefined) : prior; }
      }
      label = m.label;
    } else {
      const p = Math.max(0, Math.min(100, num(g.manual) || 0)) / 100;
      return { pct: p, cur: null, base: null, target: null, done: p >= 1, manual: true, label: '' };
    }
    let pct = 0;
    if (cur !== null && target !== undefined && base !== undefined) {
      pct = base === target ? (dir === 'up' ? cur >= target : cur <= target) ? 1 : 0 : (cur - base) / (target - base);
    }
    pct = Math.max(0, Math.min(1, Number.isFinite(pct) ? pct : 0));
    const done = cur !== null && target !== undefined && (dir === 'up' ? cur >= target : cur <= target);
    return { pct: done ? 1 : pct, cur, base, target, done, manual: false, label };
  }

  /* ---------- csv ---------- */
  function toCSV(entries, M) {
    const keys = M.list.filter(m => m.type === 'sum' && ['Attacking', 'Defending & duels', 'Passing', 'Discipline', 'Custom'].includes(m.group) && !['ga', 'xgi', 'gMinusXg', 'cards'].includes(m.key)).map(m => m.key);
    const head = ['date', 'kind', 'opponent', 'competition', 'venue', 'result', 'gf', 'ga', 'appearance', 'position', 'minutes', 'rpe', 'load', 'rating', ...keys, 'tags', 'notes'];
    const q = v => { const s = v === undefined || v === null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const rows = entries.slice().sort(byDate).map(e => head.map(h => {
      if (keys.includes(h)) return q(M.map[h].get(e));
      if (h === 'tags') return q((e.tags || []).join(' | '));
      if (h === 'load') return q(loadOf(e) || '');
      return q(e[h]);
    }).join(','));
    return [head.join(','), ...rows].join('\n');
  }

  /* ---------- demo data ---------- */
  function demo(uid, endDate = D.today(), weeks = 14) {
    let s = 20260 >>> 0;
    const rand = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const ri = (a, b) => Math.floor(rand() * (b - a + 1)) + a;
    const opp = ['Jos Strikers', 'Bukuru FC', 'Rayfield United', 'Plateau Rovers', 'Terminus Stars', 'Hill Station FC', 'Angwan Rukuba', 'Tudun Wada FC'];
    const entries = [], tests = [];
    const endW = D.weekStart(endDate);
    const mk = (date, o) => entries.push(Object.assign({ id: P.uid(), uid, date, demo: true, createdAt: Date.now() + entries.length, tags: [], stats: {}, custom: {} }, o));
    for (let w = weeks - 1; w >= 0; w--) {
      const ws = D.addDays(endW, -7 * w);
      const d = n => D.addDays(ws, n);
      const hard = w % 4 === 1 ? 1.25 : 1;
      if (d(1) <= endDate) mk(d(1), { kind: 'training', minutes: 75, rpe: Math.min(10, Math.round(6 * hard)), tags: ['team'], rating: 6 + ri(0, 2), stats: { tackW: ri(3, 8), tackA: ri(8, 11), intercept: ri(2, 6), passC: ri(30, 45), passA: ri(46, 52) } });
      if (d(2) <= endDate) mk(d(2), { kind: 'gym', minutes: 45, rpe: Math.round(6 * hard), tags: ['strength'] });
      if (d(3) <= endDate) mk(d(3), { kind: 'training', minutes: 60, rpe: Math.min(10, Math.round(5 * hard) + 1), tags: ['tactical'] });
      if (d(5) <= endDate) {
        const gf = ri(0, 3), ga = ri(0, 3), start = rand() > 0.25, mins = start ? ri(70, 90) : ri(12, 35);
        const tw = ri(3, 8), tA = tw + ri(1, 4), pa = ri(35, 60), pc = Math.round(pa * (0.72 + rand() * 0.22));
        mk(d(5), { kind: 'match', opponent: opp[(w + 3) % opp.length], competition: 'League', venue: ['home', 'away'][w % 2], gf, ga, result: gf > ga ? 'W' : gf < ga ? 'L' : 'D', appearance: start ? 'start' : 'sub', position: 'CB', minutes: mins, rpe: ri(6, 9), rating: +(5.5 + rand() * 3).toFixed(1), tags: ['league'], stats: { goals: rand() > 0.85 ? 1 : 0, assists: rand() > 0.85 ? 1 : 0, xg: +(rand() * 0.4).toFixed(2), xa: +(rand() * 0.3).toFixed(2), shots: ri(0, 2), sot: 0, tackW: tw, tackA: tA, intercept: ri(2, 8), clearances: ri(2, 9), blocks: ri(0, 3), aerialW: ri(1, 5), aerialA: ri(4, 7), passC: pc, passA: pa, foulsC: ri(0, 3), yellow: rand() > 0.9 ? 1 : 0, red: 0 } });
      }
      if (rand() > 0.5 && d(6) <= endDate) mk(d(6), { kind: 'recovery', minutes: 30, rpe: 2, tags: ['mobility'] });
    }
    const base = D.addDays(endDate, -weeks * 7 + 3);
    [[0, 3.05, 4.62, 1880, 41, 120], [Math.floor(weeks / 2), 3.0, 4.55, 2040, 43, 125], [weeks - 1, 2.95, 4.49, 2240, 45, 130]].forEach(([wk, s20, s30, yy, vj, sq]) => {
      const dt = D.addDays(base, wk * 7 > weeks * 7 - 4 ? weeks * 7 - 4 : wk * 7);
      if (dt > endDate) return;
      [['sprint20', s20], ['sprint30', s30], ['yoyo', yy], ['vjump', vj], ['squat', sq], ['bodyweight', 72]].forEach(([key, value]) => tests.push({ id: P.uid(), uid, key, date: dt, value, demo: true, createdAt: Date.now() }));
    });
    return { entries, tests };
  }

  P.D = D; P.KINDS = KINDS; P.isGame = isGame; P.num = num; P.STAT_GROUPS = STAT_GROUPS; P.PAIRS = PAIRS;
  P.stats = { buildMetrics, aggregate, perEntry, fmtVal, seasonOf, inSeason, byDate, results, summary, weekly, monthly, dailyLoads, acwrBand, loadOf, testDefs, fmtTest, testSummary, deltaGood, vo2FromYoYo, goalProgress, GOAL_CATS, toCSV, demo, TESTS };
})(window.PPS);
