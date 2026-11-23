/* On-screen number pad with large tap targets. Uses pointerdown for instant response. */
(function () {
  'use strict';
  const { h } = MB.util;
  const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '-', '0', 'back'];
  const LABEL = { '-': '−', back: '⌫' };
  const ARIA = { '-': 'Minus', back: 'Delete' };

  MB.keypad = {
    shouldShow() {
      const pref = MB.store.data.settings.keypad;
      if (pref === 'always') return true;
      if (pref === 'never') return false;
      return window.matchMedia ? window.matchMedia('(pointer: coarse)').matches : false;
    },
    create(onKey) {
      const btn = (k, cls) => h('button', {
        type: 'button', class: 'key ' + (cls || ''), tabindex: '-1', 'data-k': k, 'aria-label': ARIA[k] || (k === 'enter' ? 'Submit' : k),
      }, k === 'enter' ? 'Enter ⏎' : (LABEL[k] || k));
      const pad = h('div', { class: 'keypad' }, KEYS.map((k) => btn(k, k === 'back' || k === '-' ? 'alt' : '')), btn('enter', 'enter'));
      pad.addEventListener('pointerdown', (e) => {
        const b = e.target.closest('.key');
        if (!b) return;
        e.preventDefault();
        onKey(b.getAttribute('data-k'));
      });
      return pad;
    },
  };
})();
