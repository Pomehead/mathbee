/* Setup: choose duration, difficulty and operations for a mode, then start. */
(function () {
  'use strict';
  const { h } = MB.util;
  const BASICS = ['add', 'sub', 'mul', 'div'];

  MB.screens.register({
    id: 'setup',
    render(root, params) {
      const mode = MB.modes.get(params.modeId);
      const d = MB.store.data;
      const setup = Object.assign({}, mode.defaults, d.setups[mode.id] || {});
      setup.ops = (setup.ops || BASICS).filter((id) => MB.operations.has(id));
      if (!setup.ops.length) setup.ops = BASICS.slice();
      const opts = mode.options || [];

      const pbLine = h('p', { class: 'pb-line' });
      const rankLine = h('p', { class: 'rank-line' });
      const medalLine = mode.board ? h('div', { class: 'medal-preview' }) : null;
      /** Honeycomb: approximate medal times for this setup and the best medal so far. */
      function refreshMedals() {
        if (!medalLine) return;
        const K = MB.hiveKit;
        const times = K.medalTimes(K.estimate(setup, setup.ops));
        const rec = d.hive[MB.modeKit.pb({ mode, setup, ops: setup.ops }).key];
        medalLine.replaceChildren(
          h('div', { class: 'medal-row' }, times.map((m) => h('span', { class: 'medal-chip' }, MB.medals.badge(m.id, 26),
            h('span', null, h('strong', null, m.name), ' ≈ ' + K.fmtTime(m.ms), h('span', { class: 'tiny muted' }, ' ×' + m.mult))))),
          h('p', { class: 'tiny muted' }, rec && rec.medal
            ? 'Your best: ' + MB.medals.get(rec.medal).name + ' medal' + (rec.bestMs ? ' · fastest ' + K.fmtTime(rec.bestMs) : '')
            : rec && rec.bestMs ? 'Your fastest: ' + K.fmtTime(rec.bestMs) + ' (no medal yet)' : 'Exact medal times appear when the board is ready.'),
          h('p', { class: 'tiny muted' }, 'Medal times adapt to your own pace from your other games: Bronze at your normal speed, Silver at your usual pace, Gold and Author faster.'));
      }
      function refreshPB() {
        refreshMedals();
        const pb = MB.modeKit.pb({ mode, setup, ops: setup.ops });
        const rec = d.pbs[pb.key];
        pbLine.textContent = rec ? '🏆 Your best with this setup: ' + rec.disp : 'No personal best for this setup yet. Set one!';
        const ranked = !!(mode.isRanked && mode.isRanked({ mode, setup, ops: setup.ops, official: true }, {}));
        rankLine.className = 'rank-line ' + (ranked ? 'ranked' : 'practice');
        const m = opts.indexOf('ops') >= 0 ? MB.rank.opsMultiplier(setup.ops) : null;
        rankLine.textContent = ranked
          ? '🎖️ Ranked: your points count toward your rank' + (m
            ? ' · RP ×' + m.mult.toFixed(2) + ' for ' + m.count + ' operation' + (m.count > 1 ? 's' : '') + (m.count < 4 ? ' (add more for a bigger bonus)' : '') + '.'
            : '.')
          : mode.isRanked ? '📝 Practice: fixed difficulties are unranked. Choose Adaptive to earn rank points.' : '📝 Practice: this mode is unranked.';
      }

      const sections = [];

      if (opts.indexOf('duration') >= 0) {
        sections.push(h('div', { class: 'field' },
          h('h3', { class: 'field-label' }, 'Duration'),
          MB.ui.segmented({
            label: 'Duration',
            value: setup.duration,
            options: (mode.durations || [30, 60, 120]).map((s) => ({ value: s, label: s >= 60 && s % 60 === 0 ? s / 60 + ' min' : s + 's' })),
            onChange: (v) => { setup.duration = v; refreshPB(); },
          })));
      }

      if (opts.indexOf('size') >= 0) {
        sections.push(h('div', { class: 'field' },
          h('h3', { class: 'field-label' }, 'Board'),
          MB.ui.segmented({
            label: 'Board size',
            value: setup.size,
            options: (mode.sizes || [25]).map((n) => ({ value: n, label: n + ' cells' })),
            onChange: (v) => { setup.size = v; refreshPB(); },
          })));
      }

      if (opts.indexOf('difficulty') >= 0) {
        const hint = h('p', { class: 'hint muted' }, MB.questions.difficulty(setup.difficulty).hint);
        sections.push(h('div', { class: 'field' },
          h('h3', { class: 'field-label' }, 'Difficulty'),
          MB.ui.segmented({
            label: 'Difficulty',
            value: setup.difficulty,
            options: MB.questions.DIFFICULTIES.map((x) => ({ value: x.id, label: x.label })),
            onChange: (v) => { setup.difficulty = v; hint.textContent = MB.questions.difficulty(v).hint; refreshPB(); },
          }),
          hint));
      }

      if (opts.indexOf('ops') >= 0) {
        const chips = MB.operations.list().map((op) => {
          const b = h('button', {
            type: 'button', class: 'chip', 'aria-pressed': String(setup.ops.indexOf(op.id) >= 0),
            onclick: () => {
              const i = setup.ops.indexOf(op.id);
              if (i >= 0) {
                if (setup.ops.length === 1) { MB.ui.toast('Keep at least one operation selected.', { icon: '☝️' }); return; }
                setup.ops.splice(i, 1);
              } else setup.ops.push(op.id);
              sync();
            },
          }, h('span', { class: 'chip-sym', 'aria-hidden': 'true' }, op.symbol), op.name);
          b._op = op.id;
          return b;
        });
        function sync() {
          chips.forEach((c) => c.setAttribute('aria-pressed', String(setup.ops.indexOf(c._op) >= 0)));
          refreshPB();
        }
        const preset = (label, ids) => h('button', { type: 'button', class: 'btn ghost small', onclick: () => { setup.ops = ids.slice(); sync(); } }, label);
        sections.push(h('div', { class: 'field' },
          h('div', { class: 'field-head' },
            h('h3', { class: 'field-label' }, 'Operations'),
            h('div', { class: 'presets' }, preset('Basics', BASICS), preset('All', MB.operations.ids()))),
          h('div', { class: 'chips' }, chips)));
      }

      const start = h('button', { type: 'button', class: 'btn primary big start-btn', onclick: () => MB.app.play(mode.id, setup) },
        'Start ', MB.ui.kbd('Enter'));

      root.append(
        h('div', { class: 'screen-head' }, MB.ui.backButton('Home', () => MB.router.go('home'))),
        h('section', { class: 'card setup-card' },
          h('div', { class: 'setup-title' }, h('span', { class: 'mode-icon big', 'aria-hidden': 'true' }, mode.icon), h('h2', null, mode.name)),
          h('p', { class: 'rules' }, mode.rules || mode.tagline || ''),
          sections,
          medalLine,
          rankLine,
          pbLine,
          start));
      refreshPB();
      start.focus();
    },
    onKey(e) {
      if (e.key === 'Escape') { e.preventDefault(); MB.router.go('home'); return; }
      const onControl = e.target && e.target.closest && e.target.closest('button:not(.start-btn), input, select');
      if (e.key === 'Enter' && !onControl) { e.preventDefault(); document.querySelector('.start-btn').click(); }
    },
  });
})();
