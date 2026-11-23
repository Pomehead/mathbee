/*
 * Two-choice modes, timed like Time Attack:
 *   Quick Pick: a problem with two answers; pick the right answer.
 *   Flip Pick:  an answer with two problems; pick the problem that makes it.
 *
 * Anti-guessing: the wrong option is always a near miss (off by 10, a times-table slip,
 * swapped digits, a close-valued problem), and a wrong pick costs 2 seconds. Random
 * tapping scores far less than honest play. On top of that, the final score gets a correction
 * for guessing (accuracyFactor): full at 90%+ accuracy, zero at 50%.
 * Both modes keep their own adaptive levels (adaptiveTrack), because recognising an answer
 * is easier than typing it and should not push up your typed-mode difficulty.
 */
(function () {
  'use strict';
  const { fmtInt, fmtClock } = MB.util;
  const MISS_PENALTY_MS = 2000;

  function fmtNum(n) { return n < 0 ? '−' + Math.abs(n) : String(n); }

  const kit = MB.pickKit = {
    MISS_PENALTY_MS,

    /** A plausible wrong answer: the kind of near miss a hurried brain produces. */
    distractor(q, rng) {
      const a = q.answer;
      const nums = (q.text.match(/\d+/g) || []).map(Number);
      const pool = [];
      const add = (v, w) => { if (Number.isInteger(v) && v !== a && (a < 0 || v >= 0)) pool.push([v, w]); };
      add(a + 10, 3); add(a - 10, 3);                         // same last digit
      add(a + 2, 2); add(a - 2, 2);                           // same parity
      add(a + 1, 1); add(a - 1, 1);
      if (q.op === 'mul' && nums.length >= 2) {               // times-table slip: one row/column off
        add(a + nums[0], 3); add(a - nums[0], 3); add(a + nums[1], 3); add(a - nums[1], 3);
      }
      if (Math.abs(a) >= 10) {                                // swapped last two digits
        const s = String(Math.abs(a));
        add(Math.sign(a) * Number(s.slice(0, -2) + s[s.length - 1] + s[s.length - 2]), 2);
      }
      if (Math.abs(a) >= 100) { add(a + 100, 2); add(a - 100, 2); }
      const total = pool.reduce((t, p) => t + p[1], 0);
      let x = rng.next() * total;
      for (const [v, w] of pool) { x -= w; if (x < 0) return v; }
      return pool.length ? pool[0][0] : a + 1;
    },

    /** A different problem (same operation and level) whose answer is as close as possible. */
    rival(q, rng) {
      let best = null;
      let bestScore = Infinity;
      for (let i = 0; i < 40; i++) {
        const c = MB.questions.make(q.op, q.level, rng);
        if (c.answer === q.answer || c.text === q.text) continue;
        const score = Math.abs(c.answer - q.answer) / Math.max(1, Math.abs(q.answer));
        if (score < bestScore) { best = c; bestScore = score; if (score <= 0.1) break; }
      }
      return best;
    },

    /**
     * Correction for guessing on a two-choice test: full score at ≥90% accuracy, scaling
     * linearly to zero at 50% (pure chance). Honest play is untouched; random tapping earns nothing.
     */
    accuracyFactor(acc) { return Math.max(0, Math.min(1, (acc - 0.5) / 0.4)); },

    setChoices(q, rng, correctLabel, wrongLabel) {
      q.correctIndex = rng.int(0, 1);
      const labels = [];
      labels[q.correctIndex] = correctLabel;
      labels[1 - q.correctIndex] = wrongLabel;
      q.choices = labels.map((label) => ({ label }));
    },

    /** Register a two-choice mode with Time-Attack-style rules and settings. */
    register(cfg) {
      return MB.modes.register(Object.assign({
        input: 'choice',
        options: ['duration', 'difficulty', 'ops'],
        durations: [30, 60, 120],
        defaults: { duration: 60, difficulty: 'adaptive', ops: ['add', 'sub', 'mul', 'div'] },
        missPenaltyMs: MISS_PENALTY_MS,

        init(s) { s.limitMs = (s.setup.duration || 60) * 1000; },
        onAnswer(s, r) { if (!r.ok) s.penaltyMs += MISS_PENALTY_MS; },
        isRanked: (s) => MB.modeKit.rankedIfAdaptive(s),
        isOver(s, now) { return s.elapsed(now) + s.penaltyMs >= s.limitMs; },
        timer(s, now) {
          const left = Math.max(0, s.limitMs - s.elapsed(now) - s.penaltyMs);
          return { fraction: left / s.limitMs, text: fmtClock(left), warn: left <= 10000 };
        },
        hud(s) { return MB.modeKit.scoreHud(s); },
        pbParts(setup) { return [setup.duration + 's']; },
        results(s, r) {
          const pb = MB.modeKit.pb(s);
          const f = kit.accuracyFactor(r.accuracy);
          const score = Math.round(r.score * f);
          return {
            score,
            rawScore: r.score,
            accuracyFactor: f,
            primary: { label: 'points', value: fmtInt(score) },
            subline: r.correct + ' correct · ' + r.wrong + ' wrong pick' + (r.wrong === 1 ? '' : 's') +
              (r.wrong ? ' (−' + (r.wrong * MISS_PENALTY_MS) / 1000 + 's)' : '') +
              (f < 1 ? ' · guess correction ×' + f.toFixed(2) + ' (accuracy ' + Math.round(r.accuracy * 100) + '%)' : ''),
            pbKey: pb.key, pbLabel: pb.label, pbValue: score, pbDisplay: fmtInt(score) + ' pts',
          };
        },
      }, cfg));
    },
  };

  kit.register({
    id: 'quickPick',
    order: 3.1,
    name: 'Quick Pick',
    icon: '👆',
    tagline: 'Two answers. Pick the right one, fast.',
    rules: 'A problem appears with two possible answers. Pick the correct one as fast as you can. The wrong option is always a near miss, and a wrong pick costs 2 seconds. Stay at 90% accuracy or above to keep your full score; below that it is scaled down, down to zero at 50% (pure guessing).',
    adaptiveTrack: 'quickPick',
    onQuestion(s, q) {
      q.T = Math.round(q.T * 0.6); // recognising an answer is quicker than typing it
      kit.setChoices(q, s.rng, fmtNum(q.answer), fmtNum(kit.distractor(q, s.rng)));
    },
  });

  kit.register({
    id: 'flipPick',
    order: 3.2,
    name: 'Flip Pick',
    icon: '🔄',
    tagline: 'See the answer. Pick the problem that makes it.',
    rules: 'An answer appears with two problems. Pick the one that equals it. Both problems give close results, so you have to actually work them out. A wrong pick costs 2 seconds, and below 90% accuracy your score is scaled down (zero at 50%, pure guessing).',
    adaptiveTrack: 'flipPick',
    onQuestion(s, q) {
      const rival = kit.rival(q, s.rng);
      if (!rival) { // tiny question pools: fall back to picking the answer
        q.T = Math.round(q.T * 0.6);
        kit.setChoices(q, s.rng, fmtNum(q.answer), fmtNum(kit.distractor(q, s.rng)));
        return;
      }
      q.T = Math.round(q.T * 1.1); // you may need to check both problems
      q.caption = 'Which problem equals';
      q.prompt = fmtNum(q.answer);
      kit.setChoices(q, s.rng, q.text, rival.text);
    },
  });
})();
