/*
 * Results. Opens on the best moment of the run (peak-end rule), then shows details,
 * new achievements and the questions you missed with their answers.
 */
(function () {
  'use strict';
  const { h, fmtInt, fmtSec, fmtPct, animate } = MB.util;

  function highlights(r) {
    const out = [];
    if (r.hiveMedal) out.push({ icon: MB.medals.get(r.hiveMedal).emoji, text: MB.medals.get(r.hiveMedal).name + ' medal' + (r.hiveNewMedal ? ': your best yet!' : '!'), cls: 'gold' });
    if (r.rankInfo && r.rankInfo.promoted) {
      out.push(MB.rank.isSecret(r.rankInfo.after.rank)
        ? { icon: '🐝✨', text: 'You became the Mythical Bee!', cls: 'gold' }
        : { icon: '🎖️', text: 'Promoted to ' + r.rankInfo.after.rank.name + '!', cls: 'gold' });
    }
    if (r.isPB && !r.firstPB) out.push({ icon: '🏆', text: 'New personal best! Previous: ' + r.prevPB.disp, cls: 'gold' });
    else if (r.firstPB) out.push({ icon: '🏆', text: 'First personal best set!', cls: 'gold' });
    if (r.goalMet) {
      const sr = r.streakResult;
      out.push({ icon: '🎯', text: 'Daily goal complete' + (sr ? ' · ' + sr.current + '-day streak 🔥' : '') });
      if (sr && sr.freezeEarned) out.push({ icon: '❄️', text: 'You earned a streak freeze' });
    }
    if (r.comboRecord) out.push({ icon: '🔥', text: 'New best combo: ' + r.bestCombo + ' in a row' });
    else if (r.bestCombo >= 10) out.push({ icon: '🔥', text: r.bestCombo + '-answer combo' });
    if (r.fastestRecord) out.push({ icon: '⚡', text: 'Fastest answer ever: ' + fmtSec(r.fastestMs, 2) });
    if (r.levelUps) out.push({ icon: '📈', text: 'Difficulty went up ' + r.levelUps + (r.levelUps > 1 ? ' times' : ' time') });
    if (r.mastered) out.push({ icon: '🎯', text: r.mastered + ' weak fact' + (r.mastered > 1 ? 's' : '') + ' mastered' });
    if (!out.length) {
      if (r.answered === 0) out.push({ icon: '🐝', text: 'Warm-up done. Try answering a few next time!' });
      else if (r.accuracy >= 0.8) out.push({ icon: '🧠', text: 'Right in the learning sweet spot. Keep it up.' });
      else out.push({ icon: '💪', text: 'Every attempt builds fluency. Missed facts are waiting in Weak Spots.' });
    }
    return out;
  }

  function unrankedReason(r) {
    if (r.modeId === 'zen') return 'Zen is unranked practice.';
    if (r.modeId === 'daily') return 'Practice run. Only your first Daily Challenge of the day is ranked.';
    if (r.setup && r.setup.difficulty && r.setup.difficulty !== 'adaptive') return 'Fixed difficulties are practice. Play on Adaptive to earn rank points.';
    if (!r.score) return 'No points this run, so no rank points.';
    return 'This mode is unranked.';
  }

  /** Rank card: RP gained, progress bar that fills from where you were, promotion celebration. */
  function rankPanel(r) {
    const ri = r.rankInfo;
    if (!ri) {
      const cur = MB.rank.current();
      return h('section', { class: 'card rank-panel unranked' },
        MB.rank.emblem(cur.rank, 44),
        h('div', { class: 'rank-panel-text' },
          h('div', { class: 'rank-panel-title' }, cur.rank.name, h('span', { class: 'rank-tag' }, 'Unranked run')),
          h('p', { class: 'muted tiny' }, unrankedReason(r))));
    }
    const a = ri.after;
    const startFrac = ri.promoted ? 0 : ri.before.fraction;
    const fill = h('span', { class: 'xpbar-fill rank-fill', style: { transform: 'scaleX(' + a.fraction + ')' } });
    const emblem = MB.rank.emblem(a.rank, 72);
    const panel = h('section', { class: 'card rank-panel' + (ri.promoted ? ' promoted' : '') },
      emblem,
      h('div', { class: 'rank-panel-text' },
        ri.promoted ? h('div', { class: 'promo-label' }, ri.tierUp ? 'New tier!' : 'Promoted!') : null,
        h('div', { class: 'rank-panel-title' }, a.rank.name, h('span', { class: 'rp-gain' }, '+' + fmtInt(ri.gained) + ' RP')),
        r.rpMult > 1 ? h('p', { class: 'tiny rp-mult' }, fmtInt(r.score) + ' pts × ' + r.rpMult.toFixed(2) + ' for ' + r.rpOpsCount + ' operations') : null,
        h('span', { class: 'xpbar wide rank-bar', 'aria-hidden': 'true' }, fill),
        h('p', { class: 'muted tiny' }, a.isMax
          ? fmtInt(a.rp) + ' RP · You have reached the top rank.'
          : (a.floored ? fmtInt(a.rp) + ' / ' + fmtInt(a.next.min) : fmtInt(a.into) + ' / ' + fmtInt(a.span)) + ' RP · ' + fmtInt(a.toNext) + ' to ' + MB.rank.nextName(a))));
    animate(fill, [{ transform: 'scaleX(' + startFrac + ')' }, { transform: 'scaleX(' + a.fraction + ')' }], { duration: 900, delay: 250, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
    if (ri.promoted) animate(emblem, [{ transform: 'scale(.3) rotate(-30deg)', opacity: 0 }, { transform: 'scale(1.15) rotate(6deg)', opacity: 1, offset: 0.7 }, { transform: 'none' }], { duration: 700, delay: 200, easing: 'ease-out', fill: 'backwards' });
    return panel;
  }

  /** Leaderboard status for this run: syncing → position, or "will sync later". */
  function onlineLine(r) {
    if (!MB.online.configured()) return null;
    const d = MB.store.data;
    const link = (text) => h('button', { type: 'button', class: 'linklike', onclick: () => MB.router.go('leaderboard') }, text);
    if (!d.online.enabled) return null; // offline mode: stay quiet
    if (!d.online.joined) return h('p', { class: 'online-line muted' }, '🏆 ', link('Join the online leaderboard →'));
    if (d.profile.flagged) return h('p', { class: 'online-line muted' }, '🔒 ' + MB.online.blocker());
    if (!r.onlineSync) return null;
    const el = h('p', { class: 'online-line muted' }, '🔄 Syncing with the leaderboard…');
    r.onlineSync.then((res) => {
      if (res && res.me) {
        const m = res.me;
        const t = MB.titles.forPosition(m.allTimePos);
        el.replaceChildren(t ? MB.titles.badge(m.allTimePos, 28) : '🏆 ', ' ', h('strong', null, '#' + m.allTimePos + ' all-time'),
          t ? ' · ' + t.name : '', m.weeklyPos ? ' · #' + m.weeklyPos + ' this week' : '', ' · ', link('View leaderboard'));
        el.classList.remove('muted');
        const prev = res.prevMe && res.prevMe.allTimePos;
        if (t && (!prev || prev > 3 || prev > m.allTimePos)) {
          MB.ui.toast('You are now the ' + t.name + '! (#' + m.allTimePos + ' all-time)', { icon: t.hat, ms: 5000 });
          MB.audio.fanfare();
        }
      } else {
        el.replaceChildren('🟠 Saved offline. Your score will sync automatically later. ', link('Leaderboard'));
      }
    });
    return el;
  }

  /** Honeycomb: medal times with yours. */
  function medalTable(r) {
    if (!r.medalTable) return null;
    const K = MB.hiveKit;
    return h('section', { class: 'card medal-table' },
      h('h3', null, 'Medal times'),
      h('ul', null, r.medalTable.map((m) => h('li', { class: m.got ? 'got' : '' },
        MB.medals.badge(m.id, 30), h('span', { class: 'mt-name' }, MB.medals.get(m.id).name),
        h('span', { class: 'mt-time' }, K.fmtTime(m.ms)), h('span', { class: 'mt-mult muted tiny' }, '×' + K.MEDALS.find((x) => x.id === m.id).mult)))),
      h('p', { class: 'tiny muted' }, r.yourMs ? 'Your time: ' + K.fmtTime(r.yourMs) : 'Board not finished: solved cells score the base only.'));
  }

  function tile(label, value, sub) {
    return h('div', { class: 'tile' }, h('span', { class: 'tile-val' }, value), h('span', { class: 'tile-label' }, label), sub ? h('span', { class: 'tile-sub' }, sub) : null);
  }

  MB.screens.register({
    id: 'results',
    render(root, params) {
      const r = params.results;
      const mode = MB.modes.get(params.modeId);
      const hl = highlights(r);

      const hero = h('section', { class: 'card results-hero' },
        h('p', { class: 'peak ' + (hl[0].cls || '') }, h('span', { 'aria-hidden': 'true' }, hl[0].icon + ' '), hl[0].text),
        h('div', { class: 'primary-val' }, r.primary ? r.primary.value : fmtInt(r.score)),
        h('div', { class: 'primary-label muted' }, r.primary ? r.primary.label : 'points'),
        r.subline ? h('p', { class: 'subline' }, r.subline) : null,
        hl.length > 1 ? h('ul', { class: 'hl-list' }, hl.slice(1).map((x) => h('li', { class: x.cls || '' }, h('span', { 'aria-hidden': 'true' }, x.icon + ' '), x.text))) : null);

      const tiles = h('section', { class: 'tiles' },
        r.showScore ? tile('Points', fmtInt(r.score)) : tile('Answered', String(r.answered)),
        tile('Correct', r.correct + '/' + r.answered),
        tile('Accuracy', fmtPct(r.accuracy)),
        tile('Avg time', fmtSec(r.avgMs, 2)),
        tile('Best combo', String(r.bestCombo)),
        tile('Fastest', fmtSec(r.fastestMs, 2)));

      const goal = r.goal ? h('p', { class: 'goal-line muted' }, 'Daily goal: ' + Math.min(r.goalAfter, r.goal) + '/' + r.goal + (r.goalAfter >= r.goal ? ' ✓' : ' · ' + (r.goal - r.goalAfter) + ' to go')) : null;

      const ach = r.newAchievements && r.newAchievements.length
        ? h('section', { class: 'card ach-new' }, h('h3', null, 'Achievement' + (r.newAchievements.length > 1 ? 's' : '') + ' unlocked'),
          h('div', { class: 'ach-grid' }, r.newAchievements.map((a) => h('div', { class: 'ach unlocked' }, h('span', { class: 'ach-icon', 'aria-hidden': 'true' }, a.icon), h('span', { class: 'ach-name' }, a.name), h('span', { class: 'ach-desc muted' }, a.desc)))))
        : null;

      const seen = new Set();
      const misses = r.log.filter((l) => !l.ok && !seen.has(l.text) && seen.add(l.text));
      const missList = misses.length
        ? h('section', { class: 'card misses' }, h('h3', null, 'Review your misses'),
          h('ul', null, misses.slice(0, 12).map((l) => h('li', null,
            h('span', { class: 'miss-q' }, MB.questions.reveal(l).lead), h('strong', { class: 'miss-a' }, MB.questions.reveal(l).answer),
            h('span', { class: 'muted miss-you' }, l.timedOut ? ' (out of time)' : ' (you said ' + l.given + ')')))),
          misses.length > 12 ? h('p', { class: 'tiny muted' }, '+' + (misses.length - 12) + ' more. They\'re saved to Weak Spots.') : h('p', { class: 'tiny muted' }, 'These are saved to Weak Spots for extra practice.'))
        : null;

      const again = h('button', { type: 'button', class: 'btn primary big again', onclick: () => MB.app.play(params.modeId, params.setup) }, 'Play again ', MB.ui.kbd('Enter'));
      const actions = h('div', { class: 'result-actions' },
        again,
        mode.options && mode.options.length ? h('button', { type: 'button', class: 'btn', onclick: () => MB.router.go('setup', { modeId: params.modeId }) }, 'Change setup') : null,
        h('button', { type: 'button', class: 'btn ghost', onclick: () => MB.router.go('home') }, 'Home ', MB.ui.kbd('Esc')));

      root.append(h('div', { class: 'screen-head' }, h('h2', { class: 'mode-heading' }, (mode.icon || '') + ' ' + mode.name)), hero, rankPanel(r), onlineLine(r), medalTable(r), tiles, goal, actions, ach, missList);

      animate(hero.querySelector('.primary-val'), [{ transform: 'scale(.7)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.2,1.4,.4,1)' });
      if (r.isPB || r.hiveMedal || (r.rankInfo && r.rankInfo.promoted) || (r.newAchievements && r.newAchievements.length)) setTimeout(() => MB.audio.fanfare(), 150);
      again.focus();
    },
    onKey(e) {
      if (e.key === 'Escape') { e.preventDefault(); MB.router.go('home'); return; }
      const onControl = e.target && e.target.closest && e.target.closest('button:not(.again)');
      if ((e.key === 'Enter' || e.key === ' ') && !onControl) { e.preventDefault(); document.querySelector('.again').click(); }
    },
  });
})();
