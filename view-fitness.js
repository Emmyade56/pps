/* Fitness testing module */
(function (P) {
  const { esc, D } = P, ST = P.stats, C = P.charts;
  const F = { sel: null };

  P.openTestForm = (presetKey, edit) => {
    const S = P.S, T = S.T;
    const cats = [...new Set(T.list.map(t => t.cat))];
    const opts = cats.map(c => `<optgroup label="${esc(c)}">${T.list.filter(t => t.cat === c).map(t => `<option value="${esc(t.key)}" ${t.key === presetKey ? 'selected' : ''}>${esc(t.label)} (${esc(t.unit)})</option>`).join('')}</optgroup>`).join('');
    P.modal({
      title: edit ? 'Edit result' : 'Log fitness result', size: 'sm',
      body: `<form id="tf" class="stack" novalidate>
        <label class="f"><span>Test</span><select name="key">${opts}</select></label>
        <div class="fgrid c2"><label class="f"><span>Result <b id="tu"></b></span><input type="number" name="value" step="any" inputmode="decimal" required></label>
        <label class="f"><span>Date</span><input type="date" name="date" value="${edit ? edit.date : D.today()}"></label></div>
        <div class="tiny muted" id="thint"></div>
        <label class="f"><span>Notes (optional)</span><input type="text" name="notes" maxlength="120" placeholder="Surface, conditions, who timed it…"></label>
        <div class="banner bad small hide" id="terr"></div></form>`,
      footer: `${edit ? '<button class="btn danger" data-del style="margin-right:auto">Delete</button>' : ''}<button class="btn" data-close>Cancel</button><button class="btn primary" data-save>Save</button>`,
      onMount: (el, api) => {
        const f = el.querySelector('#tf');
        const sync = () => { const d = T.map[f.key.value]; el.querySelector('#tu').textContent = d ? `(${d.unit})` : ''; el.querySelector('#thint').textContent = d ? [d.hint, d.better === 'lower' ? 'Lower is better.' : d.better === 'higher' ? 'Higher is better.' : ''].filter(Boolean).join(' ') : ''; };
        f.key.onchange = sync; sync();
        if (edit) { f.key.value = edit.key; f.value.value = edit.value; f.notes.value = edit.notes || ''; f.key.disabled = true; sync(); }
        el.querySelector('[data-save]').onclick = async () => {
          const v = P.num(f.value.value), box = el.querySelector('#terr');
          if (v === undefined || v < 0) { box.textContent = 'Enter a valid result.'; box.classList.remove('hide'); return; }
          if (!/^\d{4}-\d{2}-\d{2}$/.test(f.date.value)) { box.textContent = 'Choose a date.'; box.classList.remove('hide'); return; }
          await P.store.saveTest(Object.assign({}, edit || {}, { id: edit ? edit.id : P.uid(), key: f.key.value, value: v, date: f.date.value, notes: f.notes.value.trim() }));
          api.close(); P.toast('Result saved', { tone: 'good' });
        };
        const del = el.querySelector('[data-del]');
        if (del) del.onclick = async () => { if (await P.confirm('Delete this result?', { ok: 'Delete', danger: true })) { await P.store.deleteTest(edit.id); api.close(); } };
      },
    });
  };

  P.views.fitness = function (el) {
    const S = P.S, T = S.T;
    const withData = T.list.map(d => ({ d, s: ST.testSummary(d, S.tests) })).filter(x => x.s);
    if (!withData.length) {
      el.innerHTML = `<div class="card empty"><h3>No fitness tests yet</h3><p>Record sprints, Yo-Yo, jumps and strength lifts to see personal bests and progress over time.</p>
        <div class="row wrap" style="justify-content:center"><button class="btn primary" data-act="add">+ Log a result</button>${S.entries.length ? '' : '<button class="btn" data-act="demo">Load sample data</button>'}</div></div>`;
      P.bind(el, { add: () => P.openTestForm(), demo: () => P.store.addDemo() }); return;
    }
    if (!F.sel || !withData.some(x => x.d.key === F.sel)) F.sel = withData[0].d.key;
    const sel = withData.find(x => x.d.key === F.sel), d = sel.d, s = sel.s;
    const bw = ST.testSummary(T.map.bodyweight, S.tests), sq = ST.testSummary(T.map.squat, S.tests);
    const yy = ST.testSummary(T.map.yoyo, S.tests);
    const cats = [...new Set(withData.map(x => x.d.cat))];

    const card = ({ d: dd, s: ss }) => {
      const good = ST.deltaGood(dd, ss.delta);
      return `<div class="kpi" data-act="sel" data-k="${esc(dd.key)}" style="cursor:pointer;${dd.key === F.sel ? 'outline:2px solid var(--gold)' : ''}">
        <div class="l">${esc(dd.label)}</div><div class="v">${(+ss.latest.value).toFixed(dd.dec)}<span class="muted" style="font-size:15px"> ${esc(dd.unit)}</span></div>
        ${C.spark(ss.recs.map(r => r.value), good === false ? 'var(--c4)' : 'var(--c2)')}
        <div class="s">${ss.best ? `PB ${(+ss.best.value).toFixed(dd.dec)}` : ''} ${ss.n > 1 ? `· <span style="color:var(${good === null ? '--muted' : good ? '--green' : '--red'})">${ss.delta > 0 ? '+' : ''}${ss.delta.toFixed(dd.dec)}</span>` : ''}</div></div>`;
    };

    el.innerHTML = `
    <div class="row between wrap" style="margin-bottom:14px"><p class="muted small" style="margin:0">Tests are tracked across all seasons.</p><button class="btn primary" data-act="add">+ Log result</button></div>
    ${cats.map(c => `<h3 style="margin:16px 0 8px">${esc(c)}</h3><div class="kpis">${withData.filter(x => x.d.cat === c).map(card).join('')}</div>`).join('')}
    <div class="card" style="margin-top:18px"><div class="card-h"><h3>${esc(d.label)} progress</h3><button class="btn sm" data-act="addsel">+ Add ${esc(d.label)}</button></div>
      ${C.line({ labels: s.recs.map(r => D.short(r.date)), series: [{ name: d.label, values: s.recs.map(r => r.value), color: 'var(--c1)', area: true }], h: 220, unit: d.unit, valFmt: v => (+v).toFixed(d.dec), empty: 'Log this test a second time to see a trend' })}
      <p class="small muted" style="margin:8px 0 0">${d.better === 'lower' ? 'Lower is better — a downward line is progress.' : d.better === 'higher' ? 'Higher is better.' : ''}</p>
      <div class="scroll-x" style="margin-top:8px"><table class="tbl"><thead><tr><th>Date</th><th class="r">Result</th><th>Notes</th><th></th></tr></thead><tbody>
      ${s.recs.slice().reverse().map(r => `<tr><td>${D.long(r.date)}</td><td class="r">${(+r.value).toFixed(d.dec)} ${esc(d.unit)} ${s.pbIds.has(r.id) && r.id === s.best.id ? '<span class="pill gold">PB</span>' : ''}</td><td class="muted">${esc(r.notes || '')}</td><td class="r"><button class="btn sm" data-act="edit" data-id="${esc(r.id)}">Edit</button></td></tr>`).join('')}</tbody></table></div></div>
    ${bw || yy ? `<div class="grid g2" style="margin-top:14px">
      ${sq && bw ? `<div class="card"><h3>Relative strength</h3><div class="kpi" style="border:0;padding:0"><div class="v">${(sq.latest.value / bw.latest.value).toFixed(2)}<span class="muted" style="font-size:16px"> × bodyweight</span></div></div><p class="small muted" style="margin:6px 0 0">Latest squat ${(+sq.latest.value).toFixed(1)} kg ÷ body weight ${(+bw.latest.value).toFixed(1)} kg.</p></div>` : ''}
      ${yy ? `<div class="card"><h3>Estimated VO₂max</h3><div class="kpi" style="border:0;padding:0"><div class="v">${ST.vo2FromYoYo(yy.latest.value).toFixed(1)}<span class="muted" style="font-size:16px"> ml/kg/min</span></div></div><p class="small muted" style="margin:6px 0 0">Estimated from your latest Yo-Yo IR1 distance (${yy.latest.value} m). A rough guide, not a lab measurement.</p></div>` : ''}</div>` : ''}`;
    P.bind(el, {
      add: () => P.openTestForm(), addsel: () => P.openTestForm(F.sel),
      sel: t => { F.sel = t.dataset.k; P.render(); },
      edit: t => P.openTestForm(null, S.tests.find(r => r.id === t.dataset.id)),
      demo: () => P.store.addDemo(),
    });
  };
})(window.PPS);
