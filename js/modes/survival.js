/* Survival: three lives, and the time allowed for each question keeps shrinking. */
(function () {
  'use strict';
  const LIVES = 3;
  const START_MS = 10000;
  const MIN_MS = 2500;
  const SHRINK = 0.95;

  MB.modes.register({
    id: 'survival',
    order: 3,
    name: 'Survival',
    icon: '❤️',
    tagline: '3 lives. The clock gets tighter.',
    rules: 'You have 3 lives. Each question has its own timer, which gets 5% shorter after every correct answer. A wrong answer or running out of time costs a life.',
    options: ['difficulty', 'ops'],
    defaults: { difficulty: 'adaptive', ops: ['add', 'sub', 'mul', 'div'] },

    init(s) { s.lives = LIVES; },
    onQuestion(s, q) {
      // Harder questions get proportionally more time.
      const scale = Math.max(1, q.T / 2500);
      q.limitMs = Math.max(MIN_MS, START_MS * Math.pow(SHRINK, s.correct)) * scale;
    },
    onTick(s, now) {
      const q = s.current;
      if (q && !s.locked && now - q.shownAt >= q.limitMs) s.timeout();
    },
    onAnswer(s, r) { if (!r.ok) s.lives--; },
    isRanked: (s) => MB.modeKit.rankedIfAdaptive(s),
    isOver(s) { return s.lives <= 0; },
    timer(s, now) {
      const q = s.current;
      if (!q || !q.limitMs) return { fraction: 1, text: '', warn: false };
      const left = s.locked ? 0 : Math.max(0, q.limitMs - (now - q.shownAt));
      return { fraction: left / q.limitMs, text: (left / 1000).toFixed(1) + 's', warn: left < q.limitMs * 0.3 };
    },
    hud(s) {
      return [
        { label: 'Lives', value: '♥'.repeat(Math.max(0, s.lives)) + '♡'.repeat(LIVES - Math.max(0, s.lives)) },
        { label: 'Survived', value: s.correct },
      ];
    },
    results(s, r) {
      const pb = MB.modeKit.pb(s);
      return {
        primary: { label: 'questions survived', value: String(r.correct) },
        subline: MB.util.fmtInt(r.score) + ' pts · lasted ' + MB.util.fmtSec(r.durationMs, 0),
        pbKey: pb.key, pbLabel: pb.label, pbValue: r.correct, pbDisplay: r.correct + ' survived',
      };
    },
  });
})();
