/*
 * Honeycomb board: hexagon cells in offset rows. Works as a map (solved cells fill with honey,
 * the current cell glows, missed cells turn orange) while the current problem is shown big in
 * the question card. Tap a cell, or use arrow keys / Tab, to switch.
 */
(function () {
  'use strict';
  const { h } = MB.util;

  MB.hive = {
    create(session, onSelect) {
      const n = session.cells.length;
      const cols = Math.round(Math.sqrt(n));
      const rows = Math.ceil(n / cols);
      const cellEls = session.cells.map((c, i) => h('button', {
        type: 'button', class: 'hex', tabindex: '-1', 'aria-label': 'Cell ' + (i + 1),
        onpointerdown: (e) => { e.preventDefault(); onSelect(i); },
      }));
      const rowEls = [];
      for (let r = 0; r < rows; r++) rowEls.push(h('div', { class: 'hive-row' + (r % 2 ? ' odd' : '') }, cellEls.slice(r * cols, (r + 1) * cols)));
      const el = h('div', { class: 'hive', role: 'group', 'aria-label': 'Honeycomb board, ' + n + ' cells' }, rowEls);

      function size() {
        const host = el.parentElement;
        if (!host) return;
        const avail = Math.min(host.clientWidth, window.innerWidth - 32);
        const wide = window.innerWidth >= 760;
        const budget = wide ? avail * 0.55 : avail;
        const hex = Math.max(22, Math.min(64, Math.floor(budget / (cols + 0.5)) - 4));
        el.style.setProperty('--hex', hex + 'px');
      }

      function update() {
        cellEls.forEach((b, i) => {
          const c = session.cells[i];
          let cls = 'hex';
          if (c.solved) cls += ' solved';
          else if (c.missed) cls += ' missed';
          if (i === session.cursor && !c.solved) cls += ' current';
          if (b.className !== cls) b.className = cls;
          b.setAttribute('aria-label', 'Cell ' + (i + 1) + (c.solved ? ', solved' : c.missed ? ', missed, try again' : '') + (i === session.cursor ? ', current' : ''));
        });
      }

      /** Move the selection with arrow keys, skipping solved cells. */
      function move(dir) {
        const step = { left: -1, right: 1, up: -cols, down: cols }[dir];
        let i = session.cursor;
        for (let k = 0; k < n; k++) {
          const r = Math.floor(i / cols);
          i += step;
          if (i < 0 || i >= n) return;
          if ((dir === 'left' || dir === 'right') && Math.floor(i / cols) !== r) return;
          if (!session.cells[i].solved) { onSelect(i); return; }
        }
      }

      window.addEventListener('resize', size);
      return { el, update, size, move, destroy() { window.removeEventListener('resize', size); } };
    },
  };
})();
