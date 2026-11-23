/* Blitz 20: twenty questions as fast as possible. Each miss adds a time penalty. */
(function () {
  'use strict';
  const { fmtSec } = MB.util;
  const COUNT = 20;
  const PENALTY_MS = 3000;

  MB.modes.register({
    id: 'blitz',
    order: 2,
    name: 'Blitz 20',
    icon: '🏁',
    tagline: '20 questions. Race your best time.',
    rules: 'Answer 20 questions as quickly as you can. Each wrong answer adds 3 seconds. Lowest time wins.',
    options: ['difficulty', 'ops'],
    defaults: { difficulty: 'adaptive', ops: ['add', 'sub', 'mul', 'div'] },

    init(s) { s.count = COUNT; },
    onAnswer(s, r) { if (!r.ok) s.penaltyMs += PENALTY_MS; },
    isRanked: (s) => MB.modeKit.rankedIfAdaptive(s),
    isOver(s) { return s.answered >= s.count; },
    timer(s, now) { return MB.modeKit.progressTimer(s, now, s.count); },
    hud(s) { return [{ label: 'Done', value: s.answered + '/' + s.count }, { label: 'Misses', value: s.wrong }]; },
    results(s, r) {
      const total = r.durationMs + s.penaltyMs;
      const pb = MB.modeKit.pb(s);
      return {
        primary: { label: 'total time', value: fmtSec(total, 2) },
        subline: r.wrong ? r.wrong + ' miss' + (r.wrong > 1 ? 'es' : '') + ' (+' + (r.wrong * PENALTY_MS) / 1000 + 's) · ' + MB.util.fmtInt(r.score) + ' pts' : 'Flawless! · ' + MB.util.fmtInt(r.score) + ' pts',
        totalMs: total,
        pbKey: pb.key, pbLabel: pb.label, pbValue: Math.round(total), pbDisplay: fmtSec(total, 2), lowerIsBetter: true,
      };
    },
  });
})();
