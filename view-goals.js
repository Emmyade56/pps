/* Goal-setting & development-plan tracking */
(function (P) {
  const { esc, D } = P, ST = P.stats, C = P.charts;
  const TEMPLATES = [
    { label: 'Score 5 goals', title: 'Score 5 goals', category: 'Performance', metric: 'goals', mode: 'total', direction: 'up', target: 5 },
    { label: '85% pass completion', title: 'Reach 85% pass completion', category: 'Technical', metric: 'passPct', direction: 'up', target: 85 },
    { label: 'Win 70% of aerials', title: 'Win 70% of aerial duels', category: 'Physical', metric: 'aerialPct', direction: 'up', target: 70 },
    { label: 'Cut fouls', title: 'Average under 1 foul per game', category: 'Tactical', metric: 'foulsC', mode: 'perGame', direction: 'down', target: 1 },
    { label: 'Play 900 minutes', title: 'Play 900 minutes', category: 'Performance', metric: 'minutes', mode: 'total', direction: 'up', target: 900 },
    { label: '20 m sprint < 2.9 s', title: '20 m sprint under 2.9 s', category: 'Fitness', metric: 'test:sprint20', direction: 'down', target: 2.9 },
    { label: 'Yo-Yo 2400 m', title: 'Reach 2400 m on the Yo-Yo test', category: 'Fitness', metric: 'test:yoyo', direction: 'up', target: 2400 },
  ];
  const STATUS = { active: ['Active', 'gold'], achieved: ['Achieved', 'green'], paused: ['Paused', 'muted'], dropped: ['Dropped', 'muted'] };

  const fmtCur = (g, p) => {
    const S = P.S;
    if (p.manual) return `${Math.round(p.pct * 100)}%`;
    const fmt = v => {
      if (v === null || v === undefined) return '–';
      if (g.metric.startsWith('test:')) return ST.fmtTest(S.T.map[g.metric.slice(5)], v);
      const m = S.M.map[g.metric]; return m ? ST.fmtVal(m, v) : String(v);
    };
    return `${fmt(p.cur)} → ${fmt(p.target)}`;
  };

  P.openGoalForm = (goal, preset) => {
    const S = P.S, ex = goal || null, v = Object.assign({ category: 'Performance', direction: 'up', mode: 'total', start: D.today(), status: 'active', steps: [], manual: 0, metric: '' }, preset || {}, ex || {});
    let steps = JSON.parse(JSON.stringify(v.steps || []));
    const groups = [...new Set(S.M.list.filter(m => m.group !== 'Overall' || ['rating', 'minutes'].includes(m.key)).map(m => m.group))];
    const metricOpts = `<option value="">Manual — I'll update progress myself</option>` +
      groups.map(g => `<optgroup label="${esc(g)}">${S.M.list.filter(m => m.group === g && !['rpe', 'load'].includes(m.key)).map(m => `<option value="${esc(m.key)}">${esc(m.label)}</option>`).join('')}</optgroup>`).join('') +
      `<optgroup label="Fitness tests">${S.T.list.filter(t => t.better !== 'neutral').map(t => `<option value="test:${esc(t.key)}">${esc(t.label)} (${esc(t.unit)})</option>`).join('')}</optgroup>`;
    P.modal({
      title: ex ? 'Edit goal' : 'New goal',
      body: `<form id="gf" novalidate class="stack">
        ${ex ? '' : `<div><div class="tiny muted mono" style="margin-bottom:6px">QUICK START</div><div class="row wrap" style="gap:6px">${TEMPLATES.map((t, i) => `<button type="button" class="chip" data-tpl="${i}">${esc(t.label)}</button>`).join('')}</div></div>`}
        <label class="f"><span>Goal</span><input type="text" name="title" maxlength="100" placeholder="e.g. Win 75% of aerial duels" required></label>
        <div class="fgrid c2"><label class="f"><span>Category</span><select name="category">${ST.GOAL_CATS.map(c => `<option>${c}</option>`).join('')}</select></label>
          <label class="f"><span>Status</span><select name="status">${Object.entries(STATUS).map(([k, [l]]) => `<option value="${k}">${l}</option>`).join('')}</select></label></div>
        <label class="f"><span>Track progress with</span><select name="metric">${metricOpts}</select></label>
        <div id="auto" class="stack">
          <div class="fgrid"><label class="f" id="modeBox"><span>Measured as</span><select name="mode"><option value="total">Total</option><option value="perGame">Per game</option><option value="per90">Per 90 min</option></select></label>
            <label class="f"><span>Direction</span><select name="direction"><option value="up">Increase to target</option><option value="down">Decrease to target</option></select></label>
            <label class="f"><span>Target</span><input type="number" name="target" step="any" inputmode="decimal"></label>
            <label class="f"><span>Starting point <i class="tiny">(optional)</i></span><input type="number" name="baseline" step="any" inputmode="decimal" placeholder="auto"></label></div></div>
        <label class="f hide" id="manBox"><span>Progress: <b id="manV"></b>%</span><input type="range" name="manual" min="0" max="100" step="5"></label>
        <div class="fgrid c2"><label class="f"><span>Start date</span><input type="date" name="start"></label><label class="f"><span>Deadline</span><input type="date" name="deadline"></label></div>
        <div><div class="tiny muted mono" style="margin-bottom:6px">DEVELOPMENT PLAN — ACTION STEPS</div><div id="steps" class="stack"></div>
          <div class="row" style="margin-top:8px"><input type="text" id="newstep" maxlength="120" placeholder="e.g. 15 min of heading practice after every session"><button type="button" class="btn" data-addstep>Add</button></div></div>
        <label class="f"><span>Notes</span><textarea name="notes" maxlength="800" placeholder="Why this matters, coach input, how you'll measure…"></textarea></label>
        <div class="banner bad small hide" id="gerr"></div></form>`,
      footer: `${ex ? '<button class="btn danger" data-del style="margin-right:auto">Delete</button>' : ''}<button class="btn" data-close>Cancel</button><button class="btn primary" data-save>${ex ? 'Save goal' : 'Create goal'}</button>`,
      onMount: (el, api) => {
        const f = el.querySelector('#gf');
        const drawSteps = () => {
          el.querySelector('#steps').innerHTML = steps.map((s, i) => `<div class="row"><input type="checkbox" ${s.done ? 'checked' : ''} data-sdone="${i}"><span class="grow" style="${s.done ? 'text-decoration:line-through;opacity:.6' : ''}">${esc(s.text)}</span><button type="button" class="icon-btn" data-sdel="${i}" aria-label="Remove step">${P.ICON('x')}</button></div>`).join('') || '<div class="tiny muted">No steps yet — break the goal into small habits.</div>';
        };
        const sync = () => {
          const man = !f.metric.value, m = S.M.map[f.metric.value];
          el.querySelector('#auto').classList.toggle('hide', man);
          el.querySelector('#manBox').classList.toggle('hide', !man);
          el.querySelector('#modeBox').classList.toggle('hide', !m || m.type !== 'sum');
          el.querySelector('#manV').textContent = f.manual.value;
        };
        const fill = d => {
          ['title', 'category', 'status', 'metric', 'mode', 'direction', 'target', 'baseline', 'start', 'deadline', 'notes', 'manual'].forEach(k => { if (d[k] !== undefined && d[k] !== null && f[k]) f[k].value = d[k]; });
          sync();
        };
        fill(v); drawSteps();
        f.addEventListener('input', sync); f.addEventListener('change', sync);
        el.addEventListener('click', async ev => {
          const b = ev.target.closest('button,input'); if (!b) return;
          if (b.dataset.tpl !== undefined) { const t = TEMPLATES[+b.dataset.tpl]; fill(Object.assign({ mode: 'total' }, t)); }
          else if (b.dataset.addstep !== undefined) { const i = el.querySelector('#newstep'); if (i.value.trim()) { steps.push({ id: P.uid(), text: i.value.trim(), done: false }); i.value = ''; drawSteps(); } }
          else if (b.dataset.sdel !== undefined) { steps.splice(+b.dataset.sdel, 1); drawSteps(); }
          else if (b.dataset.sdone !== undefined) { steps[+b.dataset.sdone].done = b.checked; drawSteps(); }
          else if (b.dataset.save !== undefined) {
            const box = el.querySelector('#gerr'), bad = m => { box.textContent = m; box.classList.remove('hide'); };
            const pending = el.querySelector('#newstep').value.trim(); if (pending) steps.push({ id: P.uid(), text: pending, done: false });
            if (!f.title.value.trim()) return bad('Give your goal a title.');
            const auto = !!f.metric.value, target = P.num(f.target.value);
            if (auto && target === undefined) return bad('Set a target number.');
            const g = Object.assign({}, ex || {}, {
              id: ex ? ex.id : P.uid(), title: f.title.value.trim(), category: f.category.value, status: f.status.value, metric: f.metric.value,
              mode: S.M.map[f.metric.value] && S.M.map[f.metric.value].type === 'sum' ? f.mode.value : 'total', direction: f.direction.value, target: auto ? target : undefined,
              baseline: auto ? P.num(f.baseline.value) : undefined, manual: +f.manual.value, start: f.start.value || D.today(), deadline: f.deadline.value || undefined, notes: f.notes.value.trim(), steps,
            });
            if (g.deadline && g.deadline < g.start) return bad('Deadline must be after the start date.');
            if (auto && g.baseline === undefined) { delete g.baseline; }
            await P.store.saveGoal(g); api.close(); P.toast(ex ? 'Goal updated' : 'Goal created', { tone: 'good' });
          } else if (b.dataset.del !== undefined) {
            if (await P.confirm('Delete this goal and its plan?', { ok: 'Delete', danger: true })) { await P.store.deleteGoal(ex.id); api.close(); }
          }
        });
      },
    });
  };

  P.views.goals = function (el) {
    const S = P.S, today = D.today();
    const sections = [['active', 'Active goals'], ['achieved', 'Achieved'], ['paused', 'Paused'], ['dropped', 'Dropped']];
    if (!S.goals.length) {
      el.innerHTML = `<div class="card empty"><h3>No goals yet</h3><p>Turn “I want to improve” into a number, a deadline and a few small steps.<br>Goals link to your logged stats and fitness tests, so progress updates itself.</p><button class="btn primary" data-act="new">+ Set your first goal</button></div>`;
      P.bind(el, { new: () => P.openGoalForm() }); return;
    }
    const card = g => {
      const p = P.gp(g), [sl, st] = STATUS[g.status] || STATUS.active;
      const left = g.deadline ? D.diff(today, g.deadline) : null;
      const dueTxt = left === null ? '' : left < 0 ? `<span class="pill red">${-left}d overdue</span>` : left === 0 ? '<span class="pill gold">due today</span>' : `<span class="pill muted">${left}d left</span>`;
      const steps = g.steps || [], done = steps.filter(s => s.done).length;
      return `<div class="card"><div class="card-h"><div><b style="font-size:16px">${esc(g.title)}</b><div class="row wrap" style="gap:6px;margin-top:4px"><span class="pill muted">${esc(g.category)}</span><span class="pill ${st}">${sl}</span>${g.status === 'active' ? dueTxt : ''}</div></div><button class="icon-btn" data-act="edit" data-id="${esc(g.id)}" aria-label="Edit goal">${P.ICON('edit')}</button></div>
        <div class="row between small" style="margin:8px 0 5px"><span class="mono">${esc(g.metric ? fmtCur(g, p) : 'Manual')}</span><b class="mono">${Math.round(p.pct * 100)}%</b></div>${C.progress(p.pct, p.done ? 'green' : 'gold')}
        ${g.status === 'active' && p.done ? `<div class="banner good small" style="margin-top:10px"><div class="grow">🎯 Target reached!</div><button class="btn sm primary" data-act="achieve" data-id="${esc(g.id)}">Mark achieved</button></div>` : ''}
        ${steps.length ? `<div style="margin-top:12px"><div class="tiny muted mono" style="margin-bottom:6px">PLAN · ${done}/${steps.length} STEPS</div>${steps.map(s => `<label class="chk" style="padding:3px 0"><input type="checkbox" data-act="step" data-g="${esc(g.id)}" data-s="${esc(s.id)}" ${s.done ? 'checked' : ''}><span style="${s.done ? 'text-decoration:line-through;opacity:.6' : ''}">${esc(s.text)}</span></label>`).join('')}</div>` : ''}
        ${g.notes ? `<p class="small muted" style="margin:10px 0 0">${esc(g.notes)}</p>` : ''}</div>`;
    };
    el.innerHTML = `<div class="row between wrap" style="margin-bottom:14px"><p class="muted small" style="margin:0">Goals tied to a stat or test update automatically from your logs.</p><button class="btn primary" data-act="new">+ New goal</button></div>
      ${sections.map(([k, label]) => { const gs = S.goals.filter(g => (g.status || 'active') === k).sort((a, b) => (a.deadline || '9') < (b.deadline || '9') ? -1 : 1); return gs.length ? `<h3 style="margin:18px 0 10px">${label} <span class="muted small mono">${gs.length}</span></h3><div class="grid g2">${gs.map(card).join('')}</div>` : ''; }).join('')}`;
    P.bind(el, {
      new: () => P.openGoalForm(),
      edit: t => P.openGoalForm(S.goals.find(g => g.id === t.dataset.id)),
      achieve: async t => { const g = S.goals.find(x => x.id === t.dataset.id); g.status = 'achieved'; await P.store.saveGoal(g); P.toast('Goal achieved — well done!', { tone: 'good' }); },
    });
    el.addEventListener('change', async e => {
      const t = e.target.closest('[data-act=step]'); if (!t) return;
      const g = S.goals.find(x => x.id === t.dataset.g), s = g.steps.find(x => x.id === t.dataset.s); s.done = t.checked; await P.store.saveGoal(g);
    });
  };
})(window.PPS);
