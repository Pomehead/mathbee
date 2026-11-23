/*
 * Adaptive difficulty, one level (1-10) per operation, saved between sessions.
 * Aims for roughly 85% accuracy at a good pace (Wilson et al. 2019, "The Eighty Five Percent
 * Rule for optimal learning"), which keeps the player in the flow zone: not bored, not anxious.
 */
(function () {
  'use strict';
  const WINDOW = 8;
  const MIN = 1;
  const MAX = 10;
  const windows = {}; // opId -> recent [{ok, ratio}] since the last level change (in-memory only)

  function median(arr) {
    const s = arr.slice().sort((a, b) => a - b);
    const m = s.length >> 1;
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  }

  MB.adaptive = {
    MIN, MAX,
    /**
     * Current level for an operation. `track` (optional) keeps a separate level for modes
     * that play differently, e.g. multiple choice; a new track starts from your typed level.
     */
    level(opId, track) {
      const op = MB.operations.get(opId);
      const saved = MB.store.data.adaptive;
      return (track && saved[track + ':' + opId]) || saved[opId] || (op && op.startLevel) || 2;
    },
    setLevel(opId, level, track) {
      const key = track ? track + ':' + opId : opId;
      MB.store.data.adaptive[key] = Math.max(MIN, Math.min(MAX, level));
      windows[key] = [];
    },
    /** Record an answer. ratio = time / target time. Returns +1, -1 or 0 (level change). */
    record(opId, ok, ratio, track) {
      const key = track ? track + ':' + opId : opId;
      const w = windows[key] || (windows[key] = []);
      w.push({ ok, ratio: ok ? ratio : 2 });
      if (w.length > WINDOW) w.shift();
      const n = w.length;
      const acc = w.filter((x) => x.ok).length / n;
      const med = median(w.map((x) => x.ratio));
      const level = MB.adaptive.level(opId, track);

      let change = 0;
      if ((n >= 4 && acc === 1 && med <= 0.6) || (n >= 6 && acc >= 5 / 6 && med <= 0.75)) change = 1;
      else if (n >= 5 && acc < 0.7) change = -1;

      if (change && level + change >= MIN && level + change <= MAX) {
        MB.adaptive.setLevel(opId, level + change, track);
        return change;
      }
      return 0;
    },
    resetWindows() { for (const k in windows) delete windows[k]; },
  };
})();
