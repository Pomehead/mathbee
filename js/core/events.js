/* Tiny synchronous pub/sub bus so modules can react to game events without knowing each other. */
(function () {
  'use strict';
  const handlers = new Map();
  MB.bus = {
    on(name, fn) {
      if (!handlers.has(name)) handlers.set(name, new Set());
      handlers.get(name).add(fn);
      return () => MB.bus.off(name, fn);
    },
    off(name, fn) {
      const set = handlers.get(name);
      if (set) set.delete(fn);
    },
    emit(name, payload) {
      const set = handlers.get(name);
      if (!set) return;
      for (const fn of Array.from(set)) {
        try { fn(payload); } catch (err) { console.error('[MathBee] handler for "' + name + '" failed', err); }
      }
    },
  };
})();
