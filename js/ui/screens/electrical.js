/*
 * Electrical quick math: hub + play screens for the resistor colour-code games.
 * Practice only: nothing here touches rank points, the daily goal, streaks or the leaderboard.
 * Progress lives in MB.store.data.electrical: { diff, plays, bests: { 'game:diff': {...} }, learn: { 'colour:role': n } }.
 */
(function () {
  'use strict';
  const { h, fmtInt, animate } = MB.util;
  const R = MB.resistor;
  const E = () => MB.store.data.electrical;
  const MASTERED = 3; // correct answers in a row for a colour/position to count as learned

  function fmtTime(ms) { const s = ms / 1000; const m = Math.floor(s / 60); return m + ':' + (s - m * 60 < 10 ? '0' : '') + (s - m * 60).toFixed(1); }
  function svgEl(markup) { const w = h('div', { class: 'resistor-wrap' }); w.innerHTML = markup; return w; }

  /** Colour chart with the mnemonic. */
  function showChart() {
    const ML = MB.elec.MULT_LABEL;
    const rows = R.COLORS.map((c) => h('tr', null,
      h('td', null, h('span', { class: 'swatch', style: 'background:' + c.hex })),
      h('td', { class: 'chart-name' }, c.name),
      h('td', null, c.digit !== undefined ? String(c.digit) : '–'),
      h('td', null, c.exp !== undefined ? ML[c.exp] : '–'),
      h('td', null, c.tol !== undefined ? R.formatTol(c.tol) : '–')));
    MB.ui.modal({
      title: 'Resistor colour code',
      wide: true,
      body: h('div', { class: 'chart' },
        h('p', { class: 'muted tiny' }, 'Remember the order black → white: "', h('strong', null, 'B'), 'etter ', h('strong', null, 'B'), 'e ', h('strong', null, 'R'), 'ight ', h('strong', null, 'O'), 'r ', h('strong', null, 'Y'), 'our ', h('strong', null, 'G'), 'reat ', h('strong', null, 'B'), 'ig ', h('strong', null, 'V'), 'enture ', h('strong', null, 'G'), 'oes ', h('strong', null, 'W'), 'rong".'),
        h('table', { class: 'chart-table' },
          h('thead', null, h('tr', null, h('th'), h('th', null, 'Colour'), h('th', null, 'Digit'), h('th', null, 'Multiplier'), h('th', null, 'Tolerance'))),
          h('tbody', null, rows)),
        h('p', { class: 'muted tiny' }, '4-band: digit · digit · multiplier · tolerance. 5-band: digit · digit · digit · multiplier · tolerance. Read from the end with no gap; the tolerance band sits apart.')),
      actions: [{ label: 'Got it', kind: 'primary' }],
    });
  }

  // ------------------------------------------------------------------- hub
  MB.screens.register({
    id: 'electrical',
    render(root) {
      const e = E();
      e.diff = e.diff || 'easy';
      const cards = h('div', { class: 'elec-grid' });
      function paintCards() {
        cards.replaceChildren(...MB.elec.games.map((g, i) => {
          const best = e.bests[g.id + ':' + e.diff];
          let sub = 'Not played yet';
          if (g.id === 'learn') {
            const learned = Object.keys(e.learn || {}).filter((k) => e.learn[k] >= MASTERED).length;
            sub = (best ? 'Best ' + Math.round(best.acc * 100) + '% · ' : '') + learned + ' colour meanings learned';
          } else if (best) sub = 'Best ' + fmtInt(best.score) + ' · ' + Math.round(best.acc * 100) + '% · ' + fmtTime(best.ms);
          return h('button', { type: 'button', class: 'card elec-card', onclick: () => MB.router.go('electrical-play', { gameId: g.id, diff: e.diff }) },
            h('span', { class: 'elec-step', 'aria-hidden': 'true' }, String(i + 1)),
            h('span', { class: 'mode-icon', 'aria-hidden': 'true' }, g.icon),
            h('span', { class: 'mode-text' }, h('span', { class: 'mode-name' }, g.name), h('span', { class: 'mode-tag muted' }, g.blurb), h('span', { class: 'tiny elec-best' }, sub)));
        }));
      }
      const sample = { bands: 4, digits: 47, exp: 2, tol: 5 };
      root.append(
        h('div', { class: 'screen-head' }, MB.ui.backButton('Home', () => MB.router.go('home')), h('h2', null, '⚡ Electrical quick math')),
        h('section', { class: 'card elec-intro' },
          svgEl(R.svg(4, { colors: R.encode(sample), labels: true, aria: 'Example: 4.7 kilo-ohm, plus or minus 5 percent' })),
          h('div', null,
            h('h3', null, 'Resistor colour codes'),
            h('p', { class: 'muted' }, 'Learn to read resistors at a glance. Go step by step: learn the colours, then pick, type and finally colour resistors yourself.'),
            h('p', { class: 'tiny muted' }, 'Practice only: these games don\'t affect your MathBee rank, daily goal or leaderboard.'),
            h('div', { class: 'elec-controls' },
              MB.ui.segmented({ label: 'Difficulty', value: e.diff, options: MB.elec.DIFFS.map((d) => ({ value: d.id, label: d.label })), onChange: (v) => { e.diff = v; MB.store.save(); paintCards(); } }),
              h('button', { type: 'button', class: 'btn small', onclick: showChart }, '🎨 Colour chart')),
            h('p', { class: 'tiny muted' }, 'Easy: common 4-band values · Medium: all 4-band values, gold and silver multipliers · Hard: adds 5-band precision resistors.'))),
        cards);
      paintCards();
    },
    onKey(e) {
      if (e.key === 'Escape') { e.preventDefault(); MB.router.go('home'); return; }
      const n = +e.key;
      if (n >= 1 && n <= MB.elec.games.length && !(e.target && e.target.closest && e.target.closest('input'))) {
        e.preventDefault();
        MB.router.go('electrical-play', { gameId: MB.elec.games[n - 1].id, diff: E().diff || 'easy' });
      }
    },
  });

  // ------------------------------------------------------------------- play
  let P = null;

  MB.screens.register({
    id: 'electrical-play',
    render(root, params) {
      const game = MB.elec.get(params.gameId);
      const diff = params.diff || 'easy';
      const rng = MB.createRng();
      const st = P = { game, diff, i: 0, score: 0, correct: 0, streak: 0, bestStreak: 0, misses: [], started: performance.now(), qStart: 0, locked: false, buf: '', paint: [], sel: 0, timer: 0, timeouts: [], q: null };

      const qCount = h('span', { class: 'elec-count' });
      const timeEl = h('span', { class: 'elec-time' });
      const streakEl = h('span', { class: 'elec-streak' });
      const caption = h('div', { class: 'prompt-cap muted' });
      const prompt = h('div', { class: 'elec-prompt' });
      const view = h('div', { class: 'elec-view' });
      const feedback = h('div', { class: 'feedback' });
      const flash = h('div', { class: 'flash', 'aria-hidden': 'true' });
      const answer = h('div', { class: 'elec-answer' });
      const live = h('div', { class: 'sr-only', 'aria-live': 'polite' });
      const card = h('section', { class: 'card elec-card-q' }, flash, caption, prompt, view, feedback);
      root.append(
        h('div', { class: 'elec-top' },
          h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Quit round', title: 'Quit (Esc)', onclick: () => quit() }, '✕'),
          h('span', { class: 'elec-title' }, game.icon + ' ' + game.name),
          qCount, game.timed ? timeEl : null, streakEl),
        card, answer, live);

      function later(fn, ms) { const id = setTimeout(() => { st.timeouts = st.timeouts.filter((x) => x !== id); fn(); }, ms); st.timeouts.push(id); }
      function tickTime() { timeEl.textContent = '⏱ ' + fmtTime(performance.now() - st.started); }
      if (game.timed) st.timer = setInterval(tickTime, 100);

      function renderView() {
        const q = st.q;
        if (!q.view) { view.replaceChildren(); return; }
        const colors = game.kind === 'paint' ? st.paint : q.view.colors;
        const w = svgEl(R.svg(q.view.bands, { colors, highlight: q.view.highlight, ghost: q.view.ghost, selected: game.kind === 'paint' && !st.locked ? st.sel : undefined, labels: st.showLabels, aria: q.prompt }));
        if (game.kind === 'paint') {
          w.querySelectorAll('[data-band]').forEach((g) => g.addEventListener('pointerdown', (ev) => { ev.preventDefault(); if (!st.locked) { st.sel = +g.getAttribute('data-band'); renderView(); renderAnswer(); } }));
          w.classList.add('paintable');
        }
        view.replaceChildren(w);
      }

      function renderAnswer() {
        const q = st.q;
        if (game.kind === 'choice') {
          answer.className = 'elec-answer choices-4';
          answer.replaceChildren(...q.choices.map((c, i) => h('button', {
            type: 'button', class: 'elec-choice', 'data-i': i,
            onclick: () => submit(i),
          }, c.swatch ? h('span', { class: 'swatch big', style: 'background:' + c.swatch }) : null, h('span', null, c.label), h('span', { class: 'choice-key', 'aria-hidden': 'true' }, String(i + 1)))));
        } else if (game.kind === 'type') {
          answer.className = 'elec-answer';
          const keys = ['7', '8', '9', 'k', '4', '5', '6', 'M', '1', '2', '3', '⌫', '.', '0', 'R', 'Enter'];
          answer.replaceChildren(
            h('div', { class: 'elec-input' }, h('span', { class: 'elec-typed' }, st.buf || ''), h('span', { class: 'caret' }), h('span', { class: 'elec-unit muted' }, 'Ω')),
            h('div', { class: 'elec-keypad' }, keys.map((k) => h('button', {
              type: 'button', class: 'key' + (k === 'Enter' ? ' enter' : '') + (/[kMR⌫.]/.test(k) ? ' alt' : ''),
              onpointerdown: (ev) => { ev.preventDefault(); typeKey(k); },
            }, k === 'Enter' ? 'Check ⏎' : k))),
            h('p', { class: 'tiny muted' }, 'Examples: 470 · 4.7k or 4k7 · 1M5 · 4R7 (= 4.7 Ω)'));
        } else {
          answer.className = 'elec-answer';
          const roles = R.roles(q.res.bands);
          const role = roles[st.sel];
          const ML = MB.elec.MULT_LABEL;
          const hint = (c) => (role === 'mult' ? ML[c.exp] : role === 'tol' ? R.formatTol(c.tol) : String(c.digit));
          answer.replaceChildren(
            h('p', { class: 'tiny muted' }, 'Band ' + (st.sel + 1) + ' of ' + q.res.bands + ' · ' + ({ first: 'first digit', digit: 'digit', mult: 'multiplier', tol: 'tolerance' })[role] + ' · tap a band to change it'),
            h('div', { class: 'elec-palette' }, R.palette(role).map((c) => h('button', {
              type: 'button', class: 'pal' + (st.paint[st.sel] === c.id ? ' on' : ''), style: '--c:' + c.hex + ';--ink:' + c.ink,
              'aria-label': c.name + ' ' + hint(c), onclick: () => paintBand(c.id),
            }, h('span', { class: 'pal-name' }, c.name), h('span', { class: 'pal-hint' }, hint(c))))),
            h('div', { class: 'elec-actions' },
              h('button', { type: 'button', class: 'btn ghost', onclick: () => { st.paint[st.sel] = null; renderView(); renderAnswer(); } }, 'Clear band'),
              h('button', { type: 'button', class: 'btn primary', onclick: () => submitPaint() }, 'Check ', MB.ui.kbd('Enter'))));
        }
      }

      function typeKey(k) {
        if (st.locked) return;
        if (k === '⌫') st.buf = st.buf.slice(0, -1);
        else if (k === 'Enter') { if (st.buf) submit(st.buf); return; }
        else if (st.buf.length < 9) st.buf += k;
        const el = answer.querySelector('.elec-typed');
        if (el) el.textContent = st.buf;
      }
      function paintBand(id) {
        if (st.locked) return;
        st.paint[st.sel] = id;
        if (st.sel < st.q.res.bands - 1) st.sel++;
        renderView(); renderAnswer();
      }
      function submitPaint() {
        if (st.locked) return;
        const missing = st.paint.findIndex((x) => !x);
        if (missing >= 0) { st.sel = missing; renderView(); renderAnswer(); MB.ui.toast('Colour every band first.', { icon: '🖌️', ms: 1800 }); return; }
        submit(st.paint.slice());
      }

      function next() {
        if (st.i >= MB.elec.ROUND) return finish();
        st.i++;
        st.q = game.makeQuestion(diff, rng);
        st.locked = false; st.buf = ''; st.sel = 0; st.showLabels = false;
        st.paint = st.q.view && game.kind === 'paint' ? new Array(st.q.res.bands).fill(null) : [];
        qCount.textContent = st.i + '/' + MB.elec.ROUND;
        streakEl.textContent = st.streak > 1 ? '🔥 ' + st.streak : '';
        caption.textContent = st.q.caption || '';
        prompt.textContent = st.q.prompt;
        prompt.classList.toggle('big', game.kind === 'paint');
        feedback.textContent = ''; feedback.className = 'feedback';
        renderView(); renderAnswer();
        live.textContent = st.q.prompt;
        st.qStart = performance.now();
      }

      function submit(ans) {
        if (st.locked) return;
        st.locked = true;
        const q = st.q;
        const ok = game.check(q, ans);
        const ms = performance.now() - st.qStart;
        if (ok) {
          st.correct++; st.streak++; st.bestStreak = Math.max(st.bestStreak, st.streak);
          if (game.timed) {
            const speed = 1 + Math.max(0, Math.min(1, 1 - ms / game.parMs(q)));
            const streakMult = Math.min(1.5, 1 + 0.05 * (st.streak - 1));
            st.score += Math.round(100 * speed * streakMult);
          }
          MB.audio.correct(st.streak);
          feedback.textContent = '✓ ' + (game.kind === 'choice' && q.choices[q.correctIndex] ? q.choices[q.correctIndex].label : q.answerText);
          feedback.className = 'feedback good';
        } else {
          st.streak = 0;
          MB.audio.wrong();
          st.misses.push({ prompt: q.prompt, answer: q.answerText, res: q.res || null });
          feedback.textContent = 'Answer: ' + q.answerText;
          feedback.className = 'feedback bad';
        }
        if (q.learnKey) { const L = E().learn; L[q.learnKey] = ok ? (L[q.learnKey] || 0) + 1 : 0; }
        // show the correct resistor with colour names
        if (q.res) { st.paint = R.encode(q.res); st.q = Object.assign({}, q, { view: { bands: q.res.bands, colors: R.encode(q.res) } }); }
        st.showLabels = true;
        renderView();
        if (game.kind === 'choice') {
          answer.querySelectorAll('.elec-choice').forEach((b, i) => b.classList.add(i === q.correctIndex ? 'correct' : i === ans ? 'wrong' : 'dim'));
        }
        flash.className = 'flash ' + (ok ? 'good' : 'bad');
        animate(flash, [{ opacity: 0.5 }, { opacity: 0 }], { duration: ok ? 300 : 700 });
        live.textContent = ok ? 'Correct' : 'Not quite. ' + q.answerText;
        streakEl.textContent = st.streak > 1 ? '🔥 ' + st.streak : '';
        later(next, ok ? 750 : (game.timed ? 1700 : 2200));
      }

      function finish() {
        clearInterval(st.timer);
        const ms = performance.now() - st.started;
        const acc = st.correct / MB.elec.ROUND;
        const e = E();
        e.plays = (e.plays || 0) + 1;
        const key = game.id + ':' + diff;
        const prev = e.bests[key];
        const better = !prev || (game.timed ? st.score > prev.score : acc > prev.acc || (acc === prev.acc && ms < prev.ms));
        if (better) e.bests[key] = { score: st.score, acc, ms: Math.round(ms), date: MB.time.today() };
        MB.store.flush();
        if (better && prev) MB.audio.fanfare(); else MB.audio.finish();
        root.replaceChildren(...[
          h('div', { class: 'screen-head' }, h('h2', { class: 'mode-heading' }, game.icon + ' ' + game.name + ' · ' + MB.elec.DIFFS.find((d) => d.id === diff).label)),
          h('section', { class: 'card results-hero' },
            h('p', { class: 'peak gold' }, better ? (prev ? '🏆 New best!' : '🏆 First best set!') : acc >= 0.9 ? '⚡ Great reading!' : acc >= 0.7 ? '👍 Getting there' : '📘 Keep practising: try the colour chart'),
            h('div', { class: 'primary-val' }, game.timed ? fmtInt(st.score) : Math.round(acc * 100) + '%'),
            h('div', { class: 'primary-label muted' }, game.timed ? 'points' : 'correct'),
            h('p', { class: 'subline' }, st.correct + '/' + MB.elec.ROUND + ' correct · ' + fmtTime(ms) + ' · best streak ' + st.bestStreak + (prev ? ' · previous best ' + (game.timed ? fmtInt(prev.score) : Math.round(prev.acc * 100) + '%') : ''))),
          st.misses.length ? h('section', { class: 'card misses' }, h('h3', null, 'Review'),
            h('ul', { class: 'elec-misses' }, st.misses.slice(0, 10).map((m) => h('li', null,
              m.res ? svgEl(R.svg(m.res.bands, { colors: R.encode(m.res), labels: true })) : null,
              h('span', null, h('strong', null, m.answer), m.res ? '' : h('span', { class: 'muted' }, ' · ' + m.prompt)))))) : null,
          h('div', { class: 'result-actions' },
            h('button', { type: 'button', class: 'btn primary big again', onclick: () => MB.router.go('electrical-play', params) }, 'Play again ', MB.ui.kbd('Enter')),
            h('button', { type: 'button', class: 'btn', onclick: showChart }, '🎨 Colour chart'),
            h('button', { type: 'button', class: 'btn ghost', onclick: () => MB.router.go('electrical') }, 'All games ', MB.ui.kbd('Esc'))),
        ].filter(Boolean));
        st.done = true;
      }

      function quit() {
        if (st.done) { MB.router.go('electrical'); return; }
        MB.ui.modal({ title: 'Quit this round?', body: h('p', null, 'Your progress in this round won\'t be saved.'), actions: [{ label: 'Keep playing', kind: 'primary' }, { label: 'Quit', kind: 'ghost', onClick: () => MB.router.go('electrical') }] });
      }

      st.typeKey = typeKey; st.paintBand = paintBand; st.submit = submit; st.submitPaint = submitPaint; st.quit = quit;
      st.selBand = (d) => { if (st.locked || !st.q.res) return; st.sel = Math.max(0, Math.min(st.q.res.bands - 1, st.sel + d)); renderView(); renderAnswer(); };
      st.again = () => MB.router.go('electrical-play', params);
      next();
      return () => { clearInterval(st.timer); st.timeouts.forEach(clearTimeout); if (P === st) P = null; };
    },
    onKey(e) {
      const st = P;
      if (!st || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key;
      if (st.done) {
        if (k === 'Enter' && !(e.target && e.target.closest && e.target.closest('button:not(.again)'))) { e.preventDefault(); st.again(); }
        else if (k === 'Escape') { e.preventDefault(); MB.router.go('electrical'); }
        return;
      }
      if (k === 'Escape') { e.preventDefault(); st.quit(); return; }
      if (st.locked) return;
      const kind = st.game.kind;
      if (kind === 'choice') {
        const n = +k;
        if (n >= 1 && n <= 4) { e.preventDefault(); st.submit(n - 1); }
      } else if (kind === 'type') {
        if (/^[0-9.]$/.test(k)) { e.preventDefault(); st.typeKey(k); }
        else if (k === 'k' || k === 'K') { e.preventDefault(); st.typeKey('k'); }
        else if (k === 'm' || k === 'M') { e.preventDefault(); st.typeKey('M'); }
        else if (k === 'r' || k === 'R') { e.preventDefault(); st.typeKey('R'); }
        else if (k === 'Backspace') { e.preventDefault(); st.typeKey('⌫'); }
        else if (k === 'Enter') { e.preventDefault(); st.typeKey('Enter'); }
      } else {
        const role = R.roles(st.q.res.bands)[st.sel];
        const pal = R.palette(role);
        let pick = null;
        if (/^[0-9]$/.test(k)) pick = role === 'mult' ? pal.find((c) => c.exp === +k) : role === 'tol' ? null : pal.find((c) => c.digit === +k);
        else if (k === 'g' || k === 'G') pick = pal.find((c) => c.id === 'gold');
        else if (k === 's' || k === 'S') pick = pal.find((c) => c.id === 'silver');
        if (pick) { e.preventDefault(); st.paintBand(pick.id); return; }
        if (k === 'ArrowLeft') { e.preventDefault(); st.selBand(-1); }
        else if (k === 'ArrowRight') { e.preventDefault(); st.selBand(1); }
        else if (k === 'Enter') { e.preventDefault(); st.submitPaint(); }
        else if (k === 'Backspace') { e.preventDefault(); st.paint[st.sel] = null; st.selBand(0); }
      }
    },
  });

  MB.elecUI = { showChart };
})();
