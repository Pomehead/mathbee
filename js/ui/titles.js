/*
 * Leaderboard titles for the all-time top 3: Queen Bee (#1), Royal Bee (#2), Aristo Bee (#3).
 *
 * PLACEHOLDER ICONS: each badge is a bee emoji wearing an accessory emoji. To use your own
 * artwork later, add `img: 'assets/titles/queen.svg'` (any image path) to a title below. The
 * image then replaces the emoji everywhere (home, leaderboard, results).
 */
(function () {
  'use strict';
  const { h } = MB.util;

  const TITLES = {
    1: { name: 'Queen Bee', hat: '👑', cls: 'queen', img: null },
    2: { name: 'Royal Bee', hat: '💎', cls: 'royal', img: null },
    3: { name: 'Aristo Bee', hat: '🎩', cls: 'aristo', img: null },
  };

  MB.titles = {
    TITLES,
    /** Title for an all-time leaderboard position, or null outside the top 3. */
    forPosition(pos) { return TITLES[pos] || null; },

    /** This player's current title from the last leaderboard sync, or null. */
    mine() {
      const o = MB.store.data.online;
      if (!o.joined || !o.me || MB.store.data.profile.flagged) return null;
      const t = TITLES[o.me.allTimePos];
      return t ? Object.assign({ pos: o.me.allTimePos }, t) : null;
    },

    /** Cute round badge for a title (emoji placeholder or custom image). */
    badge(pos, size) {
      const t = TITLES[pos];
      if (!t) return null;
      const style = '--s:' + (size || 40) + 'px'; // custom property: must be a style string
      if (t.img) return h('span', { class: 'bee-badge img ' + t.cls, style, role: 'img', 'aria-label': t.name }, h('img', { src: t.img, alt: '' }));
      return h('span', { class: 'bee-badge ' + t.cls, style, role: 'img', 'aria-label': t.name },
        h('span', { class: 'bee-body', 'aria-hidden': 'true' }, '🐝'),
        h('span', { class: 'bee-hat', 'aria-hidden': 'true' }, t.hat));
    },
  };
})();
