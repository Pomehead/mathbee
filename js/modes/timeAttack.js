/* Time Attack: as many correct answers as possible before the clock runs out. */
(function () {
  'use strict';
  const { fmtInt, fmtClock } = MB.util;

  MB.modes.register({
    id: 'timeAttack',
    order: 1,
    name: 'Time Attack',
    icon: '⏱️',
    tagline: 'Beat the clock. Faster answers score more.',
    rules: 'Answer as many as you can before time runs out. Every correct answer scores points, and faster answers plus longer combos multiply them. Wrong answers only reset your combo.',
    options: ['duration', 'difficulty', 'ops'],
    durations: [30, 60, 120],
    defaults: { duration: 60, difficulty: 'adaptive', ops: ['add', 'sub', 'mul', 'div'] },

    init(s) { s.limitMs = (s.setup.duration || 60) * 1000; },
    isRanked: (s) => MB.modeKit.rankedIfAdaptive(s),
    isOver(s, now) { return s.elapsed(now) >= s.limitMs; },
    timer(s, now) {
      const left = Math.max(0, s.limitMs - s.elapsed(now));
      return { fraction: left / s.limitMs, text: fmtClock(left), warn: left <= 10000 };
    },
    hud(s) { return MB.modeKit.scoreHud(s); },
    pbParts(setup) { return [setup.duration + 's']; },
    results(s, r) {
      const pb = MB.modeKit.pb(s);
      return {
        primary: { label: 'points', value: fmtInt(r.score) },
        subline: r.correct + ' correct in ' + s.setup.duration + ' seconds',
        pbKey: pb.key, pbLabel: pb.label, pbValue: r.score, pbDisplay: fmtInt(r.score) + ' pts',
      };
    },
  });
})();
