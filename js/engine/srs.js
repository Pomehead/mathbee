/*
 * Weak-fact tracker (spaced retrieval with Leitner boxes).
 * Only facts you missed or answered slowly are stored, so the save stays small:
 *   wrong          -> box 0
 *   correct, slow  -> box at least 1
 *   correct, fast  -> box + 1
 *   box reaches 3  -> mastered, removed from the weak list
 * Weak facts resurface in normal play (~20%) and fill the Weak Spots mode.
 */
(function () {
  'use strict';
  const MASTERED_BOX = 3;
  const MAX_FACTS = 600;

  function facts() { return MB.store.data.facts; }

  MB.srs = {
    MASTERED_BOX,

    /** Update a fact after an answer. Returns { mastered } or null if nothing tracked. */
    record(q, ok, ms) {
      if (!q.factKey) return null;
      const all = facts();
      let f = all[q.factKey];
      const fast = ok && ms <= q.T;
      if (!f) {
        if (fast) return null; // nothing to learn here
        f = all[q.factKey] = { q: q.text, a: q.answer, op: q.op, lv: q.level, c: q.caption || undefined, box: ok ? 1 : 0, seen: 0, wrong: 0, t: 0 };
        prune();
      } else if (!ok) {
        f.box = 0;
      } else if (fast) {
        f.box += 1;
      } else {
        f.box = Math.max(f.box, 1);
      }
      f.seen++;
      if (!ok) f.wrong++;
      f.t = Date.now();
      if (f.box >= MASTERED_BOX) {
        delete all[q.factKey];
        return { mastered: true };
      }
      return { mastered: false };
    },

    /** Weak facts, weakest first; optionally limited to some operations. */
    weakList(ops) {
      const all = facts();
      const out = [];
      for (const key in all) {
        const f = all[key];
        if (ops && ops.indexOf(f.op) === -1) continue;
        if (!MB.operations.has(f.op)) continue;
        out.push(Object.assign({ key }, f));
      }
      out.sort((a, b) => a.box - b.box || b.wrong - a.wrong || a.t - b.t);
      return out;
    },

    count() { return Object.keys(facts()).length; },

    pickWeak(rng, ops, excludeKey) {
      const list = MB.srs.weakList(ops).filter((f) => f.key !== excludeKey);
      if (!list.length) return null;
      // favour the weakest few
      return list[Math.floor(Math.pow(rng.next(), 2) * Math.min(list.length, 12))];
    },
  };

  function prune() {
    const all = facts();
    const keys = Object.keys(all);
    if (keys.length <= MAX_FACTS) return;
    keys.sort((a, b) => (all[b].box - all[a].box) || (all[a].t - all[b].t));
    for (let i = 0; i < keys.length - MAX_FACTS; i++) delete all[keys[i]];
  }
})();
