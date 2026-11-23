/* Stats: totals, 12-week activity heatmap, per-operation skill, personal bests, achievements. */
(function () {
  'use strict';
  const { h, fmtInt, fmtSec, fmtPct } = MB.util;
  const WEEKS = 12;

  function tile(label, value) {
    return h('div', { class: 'tile' }, h('span', { class: 'tile-val' }, value), h('span', { class: 'tile-label' }, label));
  }

  function heatmap(d) {
    const today = MB.time.today();
    const goal = d.settings.dailyGoal;
    const frozen = new Set(d.streak.frozen);
    // Start on the Sunday WEEKS-1 weeks ago so columns are whole weeks.
    const start = MB.time.addDays(today, -(7 * (WEEKS - 1) + MB.time.weekday(today)));
    const cells = [];
    for (let i = 0; i < WEEKS * 7; i++) {
      const key = MB.time.addDays(start, i);
      const future = MB.time.daysBetween(today, key) > 0;
      const c = (d.history[key] || {}).c || 0;
      let lvl = 0;
      if (c > 0) lvl = c >= goal ? 3 : c >= goal / 2 ? 2 : 1;
      const cls = 'hm-cell' + (future ? ' future' : ' l' + lvl) + (frozen.has(key) ? ' frozen' : '') + (key === today ? ' today' : '');
      cells.push(h('span', { class: cls, title: future ? '' : key + ': ' + c + ' correct' + (frozen.has(key) ? ' (freeze used)' : '') }));
    }
    return h('div', { class: 'heatmap-wrap' },
      h('div', { class: 'heatmap', role: 'img', 'aria-label': 'Daily activity for the last ' + WEEKS + ' weeks' }, cells),
      h('div', { class: 'hm-legend tiny muted' }, 'Less ',
        h('span', { class: 'hm-cell l0' }), h('span', { class: 'hm-cell l1' }), h('span', { class: 'hm-cell l2' }), h('span', { class: 'hm-cell l3' }),
        ' Goal met · ', h('span', { class: 'hm-cell frozen' }), ' Freeze'));
  }

  function opTable(d) {
    const rows = MB.operations.list().map((op) => {
      const s = d.opStats[op.id] || { n: 0, c: 0, ms: 0 };
      const acc = s.n ? s.c / s.n : 0;
      return h('div', { class: 'op-row' },
        h('span', { class: 'op-sym', 'aria-hidden': 'true' }, op.symbol),
        h('span', { class: 'op-name' }, op.name, h('span', { class: 'tiny muted' }, ' · Lv ' + MB.adaptive.level(op.id))),
        h('span', { class: 'bar', title: fmtPct(acc) + ' accuracy' }, h('span', { class: 'bar-fill', style: { transform: 'scaleX(' + acc + ')' } })),
        h('span', { class: 'op-num' }, s.n ? fmtPct(acc) : '–'),
        h('span', { class: 'op-num muted' }, s.c ? fmtSec(s.ms / s.c, 1) : '–'));
    });
    return h('div', { class: 'op-table' },
      h('div', { class: 'op-row head tiny muted' }, h('span'), h('span', null, 'Operation · adaptive level'), h('span', null, 'Accuracy'), h('span', { class: 'op-num' }, ''), h('span', { class: 'op-num' }, 'Avg')),
      rows);
  }

  function pbList(d) {
    const keys = Object.keys(d.pbs);
    if (!keys.length) return h('p', { class: 'muted' }, 'Play any mode to set your first personal best.');
    keys.sort((a, b) => d.pbs[a].label.localeCompare(d.pbs[b].label));
    return h('ul', { class: 'pb-list' }, keys.map((k) => h('li', null, h('span', null, d.pbs[k].label), h('strong', null, d.pbs[k].disp))));
  }

  /** The full ladder: one card per tier with each division's threshold; the current tier is highlighted. */
  function ladder() {
    const ri = MB.rank.info(MB.rank.points());
    const cards = MB.rank.TIERS.map((tier) => {
      const ranks = MB.rank.RANKS.filter((r) => r.tier === tier);
      const top = ranks[ranks.length - 1];
      const reached = ri.rank.index >= ranks[0].index;
      const current = ri.rank.tier === tier;
      const shown = current ? ri.rank : reached ? top : ranks[0];
      return h('div', { class: 'tier-card' + (current ? ' current' : '') + (reached ? ' reached' : ' locked') },
        MB.rank.emblem(shown, 44),
        h('div', { class: 'tier-text' },
          h('div', { class: 'tier-name' }, tier.name, current ? h('span', { class: 'rank-tag' }, 'You') : null),
          h('div', { class: 'tier-divs tiny' }, ranks.map((r) => h('span', {
            class: 'tier-div' + (r.index === ri.rank.index ? ' here' : r.index < ri.rank.index ? ' done' : ''),
          }, (r.division ? r.division + ': ' : '') + fmtInt(r.min))))));
    });
    return h('div', null,
      h('div', { class: 'ladder-head' },
        MB.rank.emblem(ri.rank, 64),
        h('div', { class: 'rank-panel-text' },
          h('div', { class: 'rank-panel-title' }, ri.rank.name),
          h('span', { class: 'xpbar wide rank-bar', 'aria-hidden': 'true' }, h('span', { class: 'xpbar-fill rank-fill', style: { transform: 'scaleX(' + ri.fraction + ')' } })),
          h('p', { class: 'muted tiny' }, ri.isMax ? fmtInt(ri.rp) + ' RP · top rank reached' : fmtInt(ri.rp) + ' RP · ' + fmtInt(ri.toNext) + ' to ' + ri.next.name))),
      h('div', { class: 'tier-grid' }, cards),
      h('p', { class: 'tiny muted ladder-note' },
        'Rank points (RP) are the points you score in ranked runs: Adaptive difficulty in Time Attack, Blitz and Survival, your first Daily Challenge each day, and Weak Spots. ' +
        'Fixed difficulties and Zen are practice. RP never go down. Thresholds are minimum RP.'));
  }

  function achGrid(d) {
    return h('div', { class: 'ach-grid' }, MB.achievements.list().map((a) => {
      const got = d.achievements[a.id];
      return h('div', { class: 'ach' + (got ? ' unlocked' : ''), title: got ? 'Unlocked ' + got : 'Locked' },
        h('span', { class: 'ach-icon', 'aria-hidden': 'true' }, got ? a.icon : '🔒'),
        h('span', { class: 'ach-name' }, a.name),
        h('span', { class: 'ach-desc muted' }, a.desc));
    }));
  }

  MB.screens.register({
    id: 'stats',
    render(root, params) {
      const d = MB.store.data;
      const p = d.profile;
      const ri = MB.rank.info(MB.rank.points());
      const rankCard = h('section', { class: 'card', id: 'rank-ladder' }, h('h3', null, 'Ranked ladder'), ladder());
      const unlocked = Object.keys(d.achievements).length;
      const weak = MB.srs.count();
      root.append(
        h('div', { class: 'screen-head' }, MB.ui.backButton('Home', () => MB.router.go('home')), h('h2', null, 'Your stats')),
        h('section', { class: 'tiles four' },
          tile('Rank', ri.rank.name),
          tile('Rank points', fmtInt(ri.rp)),
          tile('Correct answers', fmtInt(p.correct)),
          tile('Accuracy', p.answered ? fmtPct(p.correct / p.answered) : '–'),
          tile('Sessions', fmtInt(p.sessions)),
          tile('Best combo', String(p.bestCombo)),
          tile('Fastest answer', fmtSec(p.fastestMs, 2)),
          tile('Best streak', d.streak.best + ' days')),
        rankCard,
        h('section', { class: 'card' }, h('h3', null, 'Activity'), heatmap(d)),
        h('section', { class: 'card' }, h('h3', null, 'Skills by operation'), opTable(d),
          h('div', { class: 'weak-line' },
            h('span', { class: 'muted' }, weak ? weak + ' weak fact' + (weak > 1 ? 's' : '') + ' to practise' : 'No weak facts right now. Nice!'),
            weak ? h('button', { type: 'button', class: 'btn small', onclick: () => MB.app.openMode('review') }, '🎯 Drill them') : null)),
        h('section', { class: 'card' }, h('h3', null, 'Personal bests'), pbList(d)),
        h('section', { class: 'card' }, h('h3', null, 'Achievements ', h('span', { class: 'muted' }, unlocked + '/' + MB.achievements.size)), achGrid(d)));
      if (params && params.focus === 'rank') requestAnimationFrame(() => rankCard.scrollIntoView({ block: 'start' }));
    },
    onKey(e) { if (e.key === 'Escape') { e.preventDefault(); MB.router.go('home'); } },
  });
})();
