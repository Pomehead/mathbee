/* Home: streak + daily goal, one big Quick Play button, and the game-mode cards. */
(function () {
  'use strict';
  const { h } = MB.util;
  const ui = () => MB.ui;

  function setupSummary(modeId, setup) {
    const m = MB.modes.get(modeId);
    const parts = [m.name];
    const o = m.options || [];
    if (o.indexOf('duration') >= 0) parts.push(setup.duration + 's');
    if (o.indexOf('difficulty') >= 0) parts.push(MB.questions.difficulty(setup.difficulty).label);
    if (o.indexOf('ops') >= 0) parts.push(MB.modeKit.opsLabel(setup.ops || []));
    return parts.join(' · ');
  }

  function header() {
    const ri = MB.rank.current();
    const sub = ri.isMax ? MB.util.fmtInt(ri.rp) + ' RP · top rank' : MB.util.fmtInt(ri.toNext) + ' RP to ' + MB.rank.nextName(ri);
    return h('header', { class: 'top' },
      h('div', { class: 'brand' },
        h('img', { src: 'assets/logo-placeholder.svg', alt: '', width: 40, height: 40, class: 'logo' }),
        h('h1', { class: 'wordmark' }, 'MathBee')),
      h('div', { class: 'top-right' },
      titleChip(),
      h('button', {
        type: 'button', class: 'rank-chip', 'aria-label': 'Rank ' + ri.rank.name + ', ' + sub + '. Open ladder.',
        onclick: () => MB.router.go('stats', { focus: 'rank' }),
      },
      MB.rank.emblem(ri.rank, 40),
      h('span', { class: 'rank-chip-text' },
        h('span', { class: 'rank-name' }, ri.rank.name),
        h('span', { class: 'xpbar', 'aria-hidden': 'true' }, h('span', { class: 'xpbar-fill rank-fill', style: { transform: 'scaleX(' + ri.fraction + ')' } })),
        h('span', { class: 'rank-sub' }, sub)))));
  }

  /** Queen / Royal / Aristo Bee badge for all-time top 3, with the player's name. */
  function titleChip() {
    const t = MB.titles.mine();
    if (!t) return null;
    const name = MB.online.displayName(MB.store.data.profile.username);
    return h('button', {
      type: 'button', class: 'title-chip ' + t.cls, title: '#' + t.pos + ' on the all-time leaderboard',
      'aria-label': t.name + ', number ' + t.pos + ' on the all-time leaderboard. Open leaderboard.',
      onclick: () => MB.router.go('leaderboard'),
    },
    MB.titles.badge(t.pos, 40),
    h('span', { class: 'title-text' }, h('span', { class: 'title-name' }, t.name), h('span', { class: 'title-sub' }, '#' + t.pos + ' · ' + name)));
  }

  function dailyCard() {
    const d = MB.store.data;
    const today = MB.time.today();
    const done = (d.history[today] || {}).c || 0;
    const goal = d.settings.dailyGoal;
    const streak = MB.streak.display(d.streak, today);
    const metToday = d.streak.lastDate === today;
    let msg;
    if (metToday) msg = 'Goal complete. Your streak is safe today. 🎉';
    else if (streak > 0) msg = (goal - done) + ' more correct answers to keep your ' + streak + '-day streak.';
    else msg = 'Get ' + goal + ' correct answers today to start a streak.';

    const freezes = d.streak.freezes;
    return h('section', { class: 'card daily-card', 'aria-label': 'Daily progress' },
      h('div', { class: 'goal-ring' },
        ui().ring(done / goal, 88, 9, done + ' of ' + goal + ' correct answers today'),
        h('div', { class: 'goal-ring-text', 'aria-hidden': 'true' }, h('strong', null, String(done)), h('span', null, '/' + goal))),
      h('div', { class: 'daily-info' },
        h('div', { class: 'streak-line' },
          h('span', { class: 'flame' + (streak ? ' lit' : ''), 'aria-hidden': 'true' }, '🔥'),
          h('span', { class: 'streak-num' }, String(streak)),
          h('span', { class: 'streak-label' }, 'day streak'),
          freezes ? h('span', { class: 'freeze', title: freezes + ' streak freeze' + (freezes > 1 ? 's' : '') + ': covers a missed day automatically' }, '❄️ ×' + freezes) : null),
        h('p', { class: 'muted daily-msg' }, msg),
        h('p', { class: 'tiny muted' }, 'Best streak: ' + d.streak.best + ' · Earn a ❄️ freeze every 7 days')));
  }

  function quickPlay() {
    const d = MB.store.data;
    const modeId = MB.modes.has(d.lastMode) ? d.lastMode : 'timeAttack';
    const mode = MB.modes.get(modeId);
    const setup = Object.assign({}, mode.defaults, d.setups[modeId] || {});
    return h('button', { type: 'button', class: 'btn primary quick-play', onclick: () => MB.app.play(modeId, setup) },
      h('span', { class: 'qp-main' }, '▶ Quick Play'),
      h('span', { class: 'qp-sub' }, setupSummary(modeId, setup)),
      h('span', { class: 'qp-key', 'aria-hidden': 'true' }, MB.ui.kbd('Enter')));
  }

  function modeGrid() {
    const d = MB.store.data;
    return h('section', { class: 'mode-grid', 'aria-label': 'Game modes' },
      MB.modes.list().map((m, i) => {
        const badge = m.badge ? m.badge(d) : null;
        return h('button', { type: 'button', class: 'card mode-card', onclick: () => MB.app.openMode(m.id) },
          h('span', { class: 'mode-icon', 'aria-hidden': 'true' }, m.icon || '•'),
          h('span', { class: 'mode-text' },
            h('span', { class: 'mode-name' }, m.name, badge ? h('span', { class: 'badge' }, badge) : null),
            h('span', { class: 'mode-tag muted' }, m.tagline || '')),
          i < 9 ? h('span', { class: 'mode-key', 'aria-hidden': 'true' }, MB.ui.kbd(String(i + 1))) : null);
      }).concat(MB.elec && MB.elec.enabled() ? [h('button', { type: 'button', class: 'card mode-card elec-entry', onclick: () => MB.router.go('electrical') },
        h('span', { class: 'mode-icon', 'aria-hidden': 'true' }, '⚡'),
        h('span', { class: 'mode-text' },
          h('span', { class: 'mode-name' }, 'Electrical games', h('span', { class: 'badge' }, 'Practice')),
          h('span', { class: 'mode-tag muted' }, 'Resistor colour codes, step by step.')))] : []));
  }

  function footer() {
    return h('footer', { class: 'foot' },
      h('nav', { class: 'foot-nav' },
        h('button', { type: 'button', class: 'btn ghost', onclick: () => MB.router.go('stats') }, '📊 Stats'),
        MB.online.configured() ? h('button', { type: 'button', class: 'btn ghost', onclick: () => MB.router.go('leaderboard') },
          '🏆 Leaderboard', MB.store.data.online.seenBoard ? null : h('span', { class: 'badge' }, 'New')) : null,
        h('button', { type: 'button', class: 'btn ghost', onclick: () => MB.router.go('settings') }, '⚙️ Settings'),
        h('button', { type: 'button', class: 'btn ghost', onclick: () => MB.app.whatsNew() }, '✨ What\'s new')),
      h('span', { class: 'tiny muted' }, 'v' + MB.VERSION));
  }

  MB.screens.register({
    id: 'home',
    render(root) {
      let hdr = header();
      root.append(hdr, dailyCard(), quickPlay(), h('h2', { class: 'section-title' }, 'Game modes'), modeGrid(), footer());
      // A sync on start-up may land after the first paint: refresh the header (title can change).
      return MB.bus.on('online:update', () => { const next = header(); hdr.replaceWith(next); hdr = next; });
    },
    onKey(e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const onControl = e.target && e.target.closest && e.target.closest('button, input, select, a');
      if (e.key === 'Enter' && !onControl) {
        e.preventDefault();
        document.querySelector('.quick-play').click();
      } else if (/^[1-9]$/.test(e.key)) {
        const m = MB.modes.list()[+e.key - 1];
        if (m) { e.preventDefault(); MB.app.openMode(m.id); }
      } else if (e.key === 's' || e.key === 'S') {
        MB.router.go('stats');
      } else if ((e.key === 'l' || e.key === 'L') && MB.online.configured()) {
        MB.router.go('leaderboard');
      }
    },
  });
})();
