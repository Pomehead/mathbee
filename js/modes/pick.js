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

    /**
     * A plausible wrong answer. For answers of 10 or more it always keeps the same last digit
     * (and so the same parity), so checking only the last digit can't tell the options apart:
     * you have to work out the whole number. Candidates: ±10/20/30, ±100/±1000, the tens and
     * hundreds digits swapped, and times-table slips that keep the last digit.
     */
    distractor(q, rng) {
      const a = q.answer;
      const abs = Math.abs(a);
      const last = abs % 10;
      const nums = (q.text.match(/\d+/g) || []).map(Number);
      const pool = [];
      const add = (v, w) => {
        if (!Number.isInteger(v) || v === a || (a >= 0 && v < 0)) return;
        if (abs >= 10 && Math.abs(v) % 10 !== last) return;
        pool.push([v, w]);
      };
      add(a + 10, 3); add(a - 10, 3); add(a + 20, 2); add(a - 20, 2); add(a + 30, 1); add(a - 30, 1);
      if (abs >= 100) {
        add(a + 100, 3); add(a - 100, 3);
        const s = String(abs);
        add(Math.sign(a) * Number(s.slice(0, -3) + s[s.length - 2] + s[s.length - 3] + s[s.length - 1]), 3);
      }
      if (abs >= 1000) { add(a + 1000, 2); add(a - 1000, 2); }
      if (q.op === 'mul') nums.forEach((f) => { add(a + f, 3); add(a - f, 3); }); // kept only if f ends in 0
      if (abs < 10) { add(a + 1, 2); add(a - 1, 2); add(a + 2, 1); add(a - 2, 1); }
      const total = pool.reduce((t, p) => t + p[1], 0);
      let x = rng.next() * total;
      for (const [v, w] of pool) { x -= w; if (x < 0) return v; }
      return pool.length ? pool[0][0] : a + 10;
    },

    /**
     * A different problem (same operation and level) whose answer is close and, when possible,
     * ends in the same digit, so you must work a problem out rather than check last digits.
     */
    rival(q, rng) {
      const last = Math.abs(q.answer) % 10;
      let best = null;
      let bestScore = Infinity;
      for (let i = 0; i < 200; i++) {
        const c = MB.questions.make(q.op, q.level, rng);
        if (c.answer === q.answer || c.text === q.text) continue;
        const rel = Math.abs(c.answer - q.answer) / Math.max(1, Math.abs(q.answer));
        const same = Math.abs(c.answer) % 10 === last;
        const score = rel + (same ? 0 : 0.5); // balance: no last-digit shortcut AND no easy estimate
        if (score < bestScore) { best = c; bestScore = score; if (same && rel <= 0.15) break; }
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
      q.choice = true; // multiple choice: no typed-answer bonus (see scoring.js)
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
      q.T = Math.round(q.T * 0.85); // no typing, but the near-miss options must be worked out fully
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
      const op = MB.operations.get(q.op) || {};
      const rival = op.flip === false ? null : kit.rival(q, s.rng);
      if (!rival) { // tiny question pools: fall back to picking the answer
        q.T = Math.round(q.T * 0.85);
        kit.setChoices(q, s.rng, fmtNum(q.answer), fmtNum(kit.distractor(q, s.rng)));
        return;
      }
      // Par stays at the typed par: working out one problem is enough to decide.
      q.caption = op.flipCaption || 'Which problem equals';
      q.prompt = fmtNum(q.answer);
      kit.setChoices(q, s.rng, q.text, rival.text);
    },
  });
})();
