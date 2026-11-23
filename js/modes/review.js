/* Weak Spots: drill the facts you missed or answered slowly until they are mastered. */
(function () {
  'use strict';
  const COUNT = 20;
  const WORKING_SET = 6;

  MB.modes.register({
    id: 'review',
    order: 6,
    name: 'Weak Spots',
    icon: '🎯',
    tagline: 'Drill the facts you missed or answered slowly.',
    rules: 'Questions come from facts you got wrong or answered slowly. Answer one fast three times in a row and it is mastered and leaves the list.',
    options: [],
    defaults: { difficulty: 'adaptive', ops: ['add', 'sub', 'mul', 'div', 'pow', 'root', 'pct', 'mix'] },
    review: false,

    init(s) {
      s.count = COUNT;
      s.pool = []; // keys of the small working set being drilled
      s.cursor = 0;
      s.emptyAtStart = MB.srs.count() === 0;
    },
    nextQuestion(s) {
      // Drill a small rotating set so each fact repeats often enough to be mastered;
      // mastered facts drop out and the next weakest one takes their place.
      const live = MB.store.data.facts;
      s.pool = s.pool.filter((k) => live[k]);
      if (s.pool.length < WORKING_SET) {
        for (const f of MB.srs.weakList()) {
          if (s.pool.length >= WORKING_SET) break;
          if (s.pool.indexOf(f.key) === -1) s.pool.push(f.key);
        }
      }
      if (!s.pool.length) return null; // nothing weak left: fall back to the normal adaptive generator
      let key = s.pool[s.cursor % s.pool.length];
      s.cursor++;
      if (s.current && s.current.factKey === key && s.pool.length > 1) { key = s.pool[s.cursor % s.pool.length]; s.cursor++; }
      return MB.questions.fromFact(Object.assign({ key }, live[key]));
    },
    isOver(s) { return s.answered >= s.count; },
    isRanked: () => true,
    timer(s, now) { return MB.modeKit.progressTimer(s, now, s.count); },
    hud(s) { return [{ label: 'Mastered', value: s.mastered }, { label: 'Weak left', value: MB.srs.count() }]; },
    badge() {
      const n = MB.srs.count();
      return n ? n + ' weak' : null;
    },
    results(s, r) {
      const left = MB.srs.count();
      return {
        primary: { label: 'facts mastered', value: String(r.mastered) },
        subline: s.emptyAtStart
          ? 'No weak spots yet, so this was a mixed warm-up. Play other modes and misses will show up here.'
          : left + ' weak fact' + (left === 1 ? '' : 's') + ' left · ' + MB.util.fmtInt(r.score) + ' pts',
      };
    },
  });
})();
