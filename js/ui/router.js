/*
 * Minimal screen router. A screen is { id, render(root, params) -> cleanup?, onKey?(e) }.
 * Register screens with MB.screens.register(...).
 */
(function () {
  'use strict';
  let root = null;
  let cleanup = null;

  const router = MB.router = {
    current: null,
    params: null,
    init(el) {
      root = el;
      // Screens build their pages from optional sections; skip empty ones instead of printing "null".
      const append = Element.prototype.append;
      root.append = function () { append.apply(this, Array.prototype.filter.call(arguments, (n) => n !== null && n !== undefined && n !== false)); };
      document.addEventListener('keydown', (e) => {
        if (MB.ui.handleModalKey(e)) return;
        if (router.current && router.current.onKey) router.current.onKey(e);
      });
    },
    go(id, params) {
      const screen = MB.screens.get(id);
      if (!screen) throw new Error('[MathBee] unknown screen ' + id);
      if (cleanup) { try { cleanup(); } catch (e) { console.error(e); } }
      cleanup = null;
      root.replaceChildren();
      root.setAttribute('data-screen', id);
      router.current = screen;
      router.params = params || {};
      cleanup = screen.render(root, router.params) || null;
      window.scrollTo(0, 0);
    },
  };
})();
