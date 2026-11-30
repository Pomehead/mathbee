/*
 * Play screen: renders one Session. DOM is built once; per-frame work is limited to the
 * timer bar (a GPU-composited transform) and text nodes that actually changed.
 */
(function () {
  'use strict';
  const { h, fmtInt, animate, clamp } = MB.util;
  const ADVANCE_OK_MS = 120;
  const ADVANCE_BAD_MS = 750;
  let S = null; // active play state

  function render(root, params) {
    const mode = MB.modes.get(params.modeId);
    const session = new MB.Session(mode, params.setup);
    const st = S = { session, mode, params, buf: '', raf: 0, timeouts: [], pendingAdvance: false, finishing: false, cache: {} };
    const showScore = mode.showScore !== false;

    // ---- DOM ----
    const pauseBtn = h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Pause', title: 'Pause (Esc)', onclick: () => { pauseBtn.blur(); pause(); } }, '❚❚');
    const hud = h('div', { class: 'hud' });
    const comboMult = h('span', { class: 'combo-mult' }, '×1.0');
    const comboCount = h('span', { class: 'combo-count' }, 'combo');
    const comboEl = h('div', { class: 'combo', title: 'Combo multiplier: grows with every correct answer in a row' }, comboMult, comboCount);
    const timerFill = h('div', { class: 'timer-fill' });
    const timerText = h('div', { class: 'timer-text' });
    const timer = h('div', { class: 'timer' }, h('div', { class: 'timer-track' }, timerFill), timerText);
    const goldenBadge = h('div', { class: 'golden-badge', hidden: true }, '★ Golden ×2');
    const qText = h('div', { class: 'q-text' });
    const ansText = h('span', { class: 'ans-text' });
    const answer = h('div', { class: 'answer', 'aria-hidden': 'true' }, ansText, h('span', { class: 'caret' }));
    const feedback = h('div', { class: 'feedback' });
    const flash = h('div', { class: 'flash', 'aria-hidden': 'true' });
    const choiceMode = mode.input === 'choice';
    const choiceKeys = [['←', 'F', '1'], ['→', 'J', '2']];
    const choiceBtns = choiceMode ? [0, 1].map((i) => h('button', {
      type: 'button', class: 'choice', tabindex: '-1',
      onpointerdown: (e) => { e.preventDefault(); pick(i); },
    }, h('span', { class: 'choice-label' }), h('span', { class: 'choice-key', 'aria-hidden': 'true' }, choiceKeys[i][0] + ' ' + choiceKeys[i][1]))) : null;
    const choicesEl = choiceMode ? h('div', { class: 'choices' }, choiceBtns) : null;
    const promptCap = h('div', { class: 'prompt-cap muted', hidden: true });
    const card = h('div', { class: 'q-card' + (choiceMode ? ' choice-card' : '') }, flash, goldenBadge, promptCap, qText, choiceMode ? null : answer, feedback);
    const floaters = h('div', { class: 'floaters', 'aria-hidden': 'true' });
    // Board modes (Honeycomb): a map of cells; tapping one switches the current problem.
    const board = mode.board ? MB.hive.create(session, (i) => { if (MB.hiveKit.select(session, i)) showQuestion(session.current); }) : null;
    const live = h('div', { class: 'sr-only', 'aria-live': 'polite' });
    const overlay = h('div', { class: 'overlay', hidden: true });
    const hint = board
      ? h('p', { class: 'play-hint muted tiny' }, 'Type answers · tap a cell or use ', MB.ui.kbd('←'), MB.ui.kbd('→'), MB.ui.kbd('↑'), MB.ui.kbd('↓'), ' / ', MB.ui.kbd('Tab'), ' to switch · ', MB.ui.kbd('Esc'), ' pause')
      : choiceMode
      ? h('p', { class: 'play-hint muted tiny' }, 'Pick with ', MB.ui.kbd('←'), MB.ui.kbd('→'), ' or ', MB.ui.kbd('F'), MB.ui.kbd('J'), ' or tap · ', MB.ui.kbd('Esc'), ' pause')
      : h('p', { class: 'play-hint muted tiny' },
        'Type your answer', MB.store.data.settings.autoSubmit ? ' (it submits automatically)' : '', ' · ', MB.ui.kbd('Enter'), ' submit · ', MB.ui.kbd('Esc'), ' pause');

    const wrap = h('div', { class: 'play' + (showScore ? '' : ' no-score') + (choiceMode ? ' choice-play' : '') + (board ? ' hive-play no-combo' : '') },
      h('div', { class: 'play-top' }, pauseBtn, hud, comboEl),
      timer,
      h('div', { class: 'stage' }, board ? board.el : null, card, floaters),
      choicesEl,
      !choiceMode && MB.keypad.shouldShow() ? MB.keypad.create(input) : hint,
      live, overlay);
    root.appendChild(wrap);
    if (!mode.timer) timer.hidden = true;
    if (board) { board.size(); board.update(); }

    // ---- rendering helpers ----
    function setText(node, key, val) {
      if (st.cache[key] === val) return;
      st.cache[key] = val;
      node.textContent = val;
    }
    function renderHud() {
      if (!mode.hud) return;
      const items = mode.hud(session);
      const sig = items.map((i) => i.label + i.value).join('|');
      if (st.cache.hud === sig) return;
      st.cache.hud = sig;
      hud.replaceChildren(...items.map((i) => h('div', { class: 'hud-item' }, h('span', { class: 'hud-val' }, String(i.value)), h('span', { class: 'hud-label' }, i.label))));
    }
    function renderCombo(combo, bump) {
      const m = MB.scoring.comboMult(Math.max(1, combo));
      setText(comboMult, 'cm', '×' + m.toFixed(1));
      setText(comboCount, 'cc', combo > 1 ? combo + ' in a row' : 'combo');
      comboEl.classList.toggle('hot', combo >= 10);
      comboEl.classList.toggle('max', m >= MB.scoring.COMBO_MAX);
      if (bump) animate(comboEl, [{ transform: 'scale(1)' }, { transform: 'scale(1.18)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' });
    }
    function renderAnswer() { ansText.textContent = st.buf; }
    function updateTimer(now) {
      if (!mode.timer) return;
      const t = mode.timer(session, now);
      timerFill.style.transform = 'scaleX(' + clamp(t.fraction, 0, 1).toFixed(4) + ')';
      setText(timerText, 'tt', t.text);
      if (t.marks && !st.marksDrawn) {
        st.marksDrawn = true;
        const track = timer.querySelector('.timer-track');
        t.marks.forEach((m) => track.appendChild(h('span', { class: 'timer-mark', style: 'left:' + (clamp(m.at, 0, 1) * 100).toFixed(2) + '%', title: m.label }, h('span', { class: 'timer-mark-icon' }, m.icon))));
      }
      if (st.cache.warn !== t.warn) { st.cache.warn = t.warn; timer.classList.toggle('warn', !!t.warn); }
    }
    function showQuestion(q) {
      const shown = q.prompt || q.text;
      qText.textContent = shown;
      qText.classList.toggle('long', shown.length > 9);
      qText.classList.toggle('xlong', shown.length > 14);
      promptCap.hidden = !q.caption;
      promptCap.textContent = q.caption || '';
      if (choiceMode) {
        choiceBtns.forEach((b, i) => {
          b.className = 'choice';
          b.firstChild.textContent = q.choices[i].label;
          b.firstChild.classList.toggle('long', q.choices[i].label.length > 9);
          b.setAttribute('aria-label', 'Option ' + (i + 1) + ': ' + q.choices[i].label);
        });
      }
      goldenBadge.hidden = !q.golden;
      card.classList.toggle('golden', !!q.golden);
      if (board) board.update();
      st.buf = '';
      ansText.className = 'ans-text';
      renderAnswer();
      feedback.textContent = '';
      feedback.className = 'feedback';
      const say = (t) => t.replace(/−/g, 'minus').replace(/×/g, 'times').replace(/÷/g, 'divided by');
      live.textContent = say(shown) + (choiceMode ? '. Options: ' + q.choices.map((c) => say(c.label)).join(' or ') : '');
      animate(qText, [{ opacity: 0.2, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 140, easing: 'ease-out' });
    }
    function floater(text, cls) {
      const el = h('div', { class: 'floater ' + (cls || '') }, text);
      floaters.appendChild(el);
      const a = animate(el, [
        { opacity: 0, transform: 'translate(-50%, 10px) scale(.9)' },
        { opacity: 1, transform: 'translate(-50%, -14px) scale(1.05)', offset: 0.25 },
        { opacity: 0, transform: 'translate(-50%, -70px) scale(1)' },
      ], { duration: 900, easing: 'ease-out' });
      if (a) a.onfinish = () => el.remove();
      else later(() => el.remove(), 700);
    }
    function flashCard(kind) {
      flash.className = 'flash ' + kind;
      animate(flash, [{ opacity: 0.55 }, { opacity: 0 }], { duration: kind === 'good' ? 260 : 600, easing: 'ease-out' });
    }
    function later(fn, ms) {
      const id = setTimeout(() => { st.timeouts = st.timeouts.filter((x) => x !== id); fn(); }, ms);
      st.timeouts.push(id);
    }

    // ---- game flow ----
    function onResult(res) {
      if (!res) return;
      const q = res.q;
      if (choiceMode) {
        const picked = q.choices.findIndex((c) => c.label === res.given);
        choiceBtns.forEach((b, i) => {
          if (i === q.correctIndex) b.classList.add('correct');
          else if (i === picked) b.classList.add('wrong');
          else b.classList.add('dim');
        });
      }
      if (!res.ok && mode.missPenaltyMs) floater('−' + mode.missPenaltyMs / 1000 + 's', 'penalty');
      if (res.ok) {
        flashCard('good');
        ansText.className = 'ans-text good';
        const p = res.points;
        feedback.textContent = p.tier.label;
        feedback.className = 'feedback good tier-' + p.tier.id;
        if (showScore) floater('+' + fmtInt(mode.pointsFor ? mode.pointsFor(session, res) : p.points), q.golden ? 'gold' : 'tier-' + p.tier.id);
        MB.audio.correct(res.combo, q.golden);
        const milestone = !board && MB.scoring.COMBO_MILESTONES.indexOf(res.combo) >= 0; // no combo in board modes
        renderCombo(res.combo, milestone);
        if (milestone) { floater('🔥 ' + res.combo + ' combo!', 'combo-pop'); MB.audio.milestone(); }
        live.textContent = 'Correct';
      } else {
        flashCard('bad');
        ansText.className = 'ans-text bad';
        if (res.timedOut) ansText.textContent = '…';
        const hide = mode.revealOnWrong === false; // e.g. Honeycomb: retry the cell, no answer shown
        feedback.textContent = hide ? 'Not quite. Try again, or pick another cell.' : (res.timedOut ? 'Out of time · ' : '') + MB.questions.revealText(q);
        feedback.className = 'feedback bad';
        animate(answer, [{ transform: 'translateX(0)' }, { transform: 'translateX(-8px)' }, { transform: 'translateX(8px)' }, { transform: 'translateX(-4px)' }, { transform: 'translateX(0)' }], { duration: 280 });
        MB.audio.wrong();
        renderCombo(0, false);
        live.textContent = hide ? 'Not quite. Try again.' : 'Not quite. ' + MB.questions.revealText(q);
      }
      if (res.levelChange > 0) floater('▲ ' + MB.operations.get(q.op).name + ' level ' + MB.adaptive.level(q.op, mode.adaptiveTrack), 'level');
      if (res.mastered) floater('🎯 Mastered!', 'level');
      renderHud();
      if (board) board.update();
      later(next, res.ok ? ADVANCE_OK_MS : ADVANCE_BAD_MS);
    }

    function next() {
      if (session.state === 'over') return finish();
      if (session.state === 'paused') { st.pendingAdvance = true; return; }
      showQuestion(session.advance());
    }

    function finish() {
      if (st.finishing) return;
      st.finishing = true;
      const r = session.results;
      MB.audio.finish();
      overlay.replaceChildren(h('div', { class: 'end-banner' }, r.reason === 'time' ? 'Time!' : 'Done!'));
      overlay.hidden = false;
      animate(overlay.firstChild, [{ transform: 'scale(.6)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.2,1.4,.4,1)' });
      later(() => MB.router.go('results', { results: r, modeId: mode.id, setup: params.setup }), 900);
    }

    function loop(now) {
      st.raf = 0;
      if (S !== st) return;
      session.tick(now);
      updateTimer(now);
      if (session.state === 'over') { finishSoon(); return; }
      st.raf = requestAnimationFrame(loop);
    }
    function finishSoon() {
      // Ended by the clock: show the last feedback briefly, then the end banner.
      if (st.finishScheduled) return;
      st.finishScheduled = true;
      later(finish, 250);
    }
    function startLoop() { if (!st.raf) st.raf = requestAnimationFrame(loop); }

    function input(k) {
      if (session.state !== 'playing' || session.locked) return;
      if (k === 'back') st.buf = st.buf.slice(0, -1);
      else if (k === 'enter') { if (st.buf && st.buf !== '-') session.submit(st.buf); return; }
      else if (k === '-') { if (st.buf !== '') return; st.buf = '-'; }
      else if (/^[0-9]$/.test(k)) { if (st.buf.length >= 10) return; st.buf += k; }
      else return;
      renderAnswer();
      if (MB.store.data.settings.autoSubmit && /^[0-9]$/.test(k) && st.buf.length >= String(session.current.answer).length) {
        session.submit(st.buf);
      }
    }
    function pick(i) {
      if (session.state !== 'playing' || session.locked) return;
      session.choose(i);
    }
    // Every result (typed answers, picks and engine timeouts alike) arrives through the bus.
    const offAnswer = MB.bus.on('answer', (res) => { if (S === st && res.q === session.current) onResult(res); });

    function pause() {
      if (!session.pause()) return;
      cancelAnimationFrame(st.raf); st.raf = 0;
      card.classList.add('hidden-q');
      if (choicesEl) choicesEl.style.visibility = 'hidden';
      const endable = !!mode.endable;
      const btn = (label, key, fn, kind) => h('button', { type: 'button', class: 'btn ' + (kind || ''), onclick: fn }, label, ' ', MB.ui.kbd(key));
      overlay.replaceChildren(h('div', { class: 'pause-card card', role: 'dialog', 'aria-label': 'Paused' },
        h('h2', null, 'Paused'),
        h('p', { class: 'muted' }, endable ? 'Take a breath. Finish whenever you like.' : 'The clock is stopped. Leaving now will not save this run.'),
        h('div', { class: 'pause-actions' },
          btn('Resume', 'Esc', resume, 'primary'),
          endable ? btn('Finish', 'F', () => { resume(); session.end('finished'); }, '') : null,
          btn('Restart', 'R', restart, ''),
          btn('Quit', 'Q', quit, 'ghost'))));
      overlay.hidden = false;
      overlay.querySelector('.btn.primary').focus();
    }
    function resume() {
      if (session.state !== 'paused') return;
      overlay.hidden = true;
      card.classList.remove('hidden-q');
      if (choicesEl) choicesEl.style.visibility = '';
      session.resume();
      if (st.pendingAdvance) { st.pendingAdvance = false; next(); }
      startLoop();
    }
    function restart() { session.abandon(); MB.router.go('play', params); }
    function quit() { session.abandon(); MB.router.go('home'); }

    function countdown() {
      let n = 3;
      overlay.hidden = false;
      const step = () => {
        if (S !== st) return;
        if (n === 0) {
          overlay.hidden = true;
          MB.audio.go();
          session.start();
          showQuestion(session.current);
          renderHud();
          startLoop();
          return;
        }
        overlay.replaceChildren(h('div', { class: 'countdown' }, String(n)));
        animate(overlay.firstChild, [{ transform: 'scale(1.4)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 220, easing: 'ease-out' });
        MB.audio.count();
        n--;
        later(step, 420);
      };
      step();
    }

    const onVis = () => { if (document.hidden && session.state === 'playing') pause(); };
    document.addEventListener('visibilitychange', onVis);

    st.input = input;
    st.board = board;
    st.selectNext = () => { const i = MB.hiveKit.nextUnsolved(session, session.cursor); if (i >= 0 && MB.hiveKit.select(session, i)) showQuestion(session.current); };
    st.pick = pick;
    st.choiceMode = choiceMode;
    st.pause = pause;
    st.resume = resume;
    st.restart = restart;
    st.quit = quit;
    st.endNow = () => { if (mode.endable && session.state === 'paused') { resume(); session.end('finished'); } };

    renderCombo(0, false);
    renderHud();
    updateTimer(performance.now());
    countdown();

    return function cleanup() {
      document.removeEventListener('visibilitychange', onVis);
      if (board) board.destroy();
      offAnswer();
      cancelAnimationFrame(st.raf);
      st.timeouts.forEach(clearTimeout);
      if (session.state !== 'over') session.abandon();
      if (S === st) S = null;
    };
  }

  MB.screens.register({
    id: 'play',
    render,
    onKey(e) {
      if (!S || e.ctrlKey || e.metaKey || e.altKey) return;
      const s = S.session;
      const k = e.key;
      if (s.state === 'paused') {
        if (k === 'Escape' || (k === 'Enter' && !(e.target && e.target.closest && e.target.closest('button')))) { e.preventDefault(); S.resume(); }
        else if (k === 'r' || k === 'R') { e.preventDefault(); S.restart(); }
        else if (k === 'q' || k === 'Q') { e.preventDefault(); S.quit(); }
        else if (k === 'f' || k === 'F') { e.preventDefault(); S.endNow(); }
        return;
      }
      if (k === 'Escape') { e.preventDefault(); S.pause(); return; }
      if (S.board && s.state === 'playing') {
        const dir = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' }[k];
        if (dir) { e.preventDefault(); if (!s.locked) S.board.move(dir); return; }
        if (k === 'Tab') { e.preventDefault(); if (!s.locked) S.selectNext(); return; }
      }
      if (S.choiceMode) {
        if (e.repeat) return; // holding a key must not machine-gun answers
        if (k === 'ArrowLeft' || k === 'f' || k === 'F' || k === '1') { e.preventDefault(); S.pick(0); }
        else if (k === 'ArrowRight' || k === 'j' || k === 'J' || k === '2') { e.preventDefault(); S.pick(1); }
        return;
      }
      if (/^[0-9]$/.test(k)) { e.preventDefault(); S.input(k); }
      else if (k === '-' || k === 'Subtract') { e.preventDefault(); S.input('-'); }
      else if (k === 'Backspace' || k === 'Delete') { e.preventDefault(); S.input('back'); }
      else if (k === 'Enter') { e.preventDefault(); S.input('enter'); }
    },
  });
})();
