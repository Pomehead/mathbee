/*
 * Personal pace: your running average time for correct typed answers, per operation and level.
 * Honeycomb uses it so medal times fit you: if you're usually slower than par, a cell's medal
 * par stretches to your pace (never more than STRETCH_MAX × par). Bronze is then within reach
 * at your normal pace, while Gold and Author still need you to beat it.
 */
(function () {
  'use strict';
  const ALPHA = 0.15;      // weight of each new answer in the running average
  const MIN_SAMPLES = 6;   // answers needed before pace is trusted
  const OUTLIER = 3;       // answers slower than 3× par (distracted, AFK) are ignored
  const STRETCH_MAX = 1.5;

  const key = (op, level) => op + ':' + level;

  MB.pace = {
    STRETCH_MAX, MIN_SAMPLES,

    /** Record a correct typed answer. */
    record(q, ms) {
      if (!q || q.choice || !q.T || ms > q.T * OUTLIER) return;
      const d = MB.store.data.pace;
      const k = key(q.op, q.level);
      const p = d[k];
      if (!p) d[k] = { ms: Math.round(ms), n: 1 };
      else { p.ms = Math.round(p.ms + ALPHA * (ms - p.ms)); p.n++; }
    },

    get(op, level) { return MB.store.data.pace[key(op, level)] || null; },

    /** Medal par for a question: par time, stretched toward your own pace if you're slower. */
    parFor(q) {
      const p = MB.pace.get(q.op, q.level);
      if (!p || p.n < MIN_SAMPLES) return q.T;
      return Math.max(q.T, Math.min(p.ms, q.T * STRETCH_MAX));
    },
  };
})();
