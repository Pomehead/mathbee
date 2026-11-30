/*
 * Honeycomb medals. PLACEHOLDER ICONS: emoji medals, plus a custom bee badge for the Author
 * medal. To use your own artwork later, set `img: 'assets/medals/gold.svg'` (any path) on a medal.
 */
(function () {
  'use strict';
  const { h } = MB.util;

  const MEDALS = {
    author: { name: 'Author', emoji: '🌟', cls: 'author', img: null },
    gold: { name: 'Gold', emoji: '🥇', cls: 'gold', img: null },
    silver: { name: 'Silver', emoji: '🥈', cls: 'silver', img: null },
    bronze: { name: 'Bronze', emoji: '🥉', cls: 'bronze', img: null },
  };

  MB.medals = {
    MEDALS,
    get(id) { return MEDALS[id]; },
    /** Round medal badge. */
    badge(id, size) {
      const m = MEDALS[id];
      if (!m) return null;
      const style = '--s:' + (size || 40) + 'px';
      if (m.img) return h('span', { class: 'medal-badge img ' + m.cls, style, role: 'img', 'aria-label': m.name + ' medal' }, h('img', { src: m.img, alt: '' }));
      if (id === 'author') {
        return h('span', { class: 'medal-badge author', style, role: 'img', 'aria-label': 'Author medal' },
          h('span', { class: 'medal-bee', 'aria-hidden': 'true' }, '🐝'), h('span', { class: 'medal-spark', 'aria-hidden': 'true' }, '✦'));
      }
      return h('span', { class: 'medal-badge ' + m.cls, style, role: 'img', 'aria-label': m.name + ' medal' }, h('span', { 'aria-hidden': 'true' }, m.emoji));
    },
  };
})();
