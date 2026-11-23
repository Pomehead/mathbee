/* Zen: untimed, score-free practice. Finish whenever you like from the pause menu. */
(function () {
  'use strict';
  const { fmtPct, fmtSec } = MB.util;

  MB.modes.register({
    id: 'zen',
    order: 4,
    name: 'Zen',
    icon: '🍃',
    tagline: 'No clock, no score. Just practice.',
    rules: 'Practise at your own pace with no timer and no points on screen. Press Esc and choose Finish when you are done. Your answers still count toward your daily goal and streak, but Zen is unranked practice.',
    options: ['difficulty', 'ops'],
    defaults: { difficulty: 'adaptive', ops: ['add', 'sub', 'mul', 'div'] },
    endable: true,
    showScore: false,
    golden: false,

    isOver() { return false; },
    hud(s) {
      return [
        { label: 'Answered', value: s.answered },
        { label: 'Accuracy', value: s.answered ? fmtPct(s.correct / s.answered) : '–' },
      ];
    },
    results(s, r) {
      return {
        primary: { label: 'accuracy', value: fmtPct(r.accuracy) },
        subline: r.correct + ' of ' + r.answered + ' correct · average ' + fmtSec(r.avgMs, 1),
      };
    },
  });
})();
