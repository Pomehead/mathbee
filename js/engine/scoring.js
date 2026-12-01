/*
 * Scoring: points = base × speed × combo × golden
 *   base   = 4.5 × (target time T in seconds) × level factor
 *            Worth scales with how long a question should take, so points per minute stay fair
 *            across operations, and the level factor makes harder levels earn more per minute.
 *   speed  = 1 … 3, continuous; faster than the target time T earns more (ramps as you speed up)
 *   combo  = 1 … 3, +0.1 per consecutive correct answer
 *   golden = ×2 on rare random "golden" questions (variable reward)
 * Wrong answers reset the combo but never subtract points (reduces math anxiety).
 */
(function () {
  'use strict';
  const { clamp } = MB.util;

  const TIERS = [
    { id: 'lightning', label: '⚡ Lightning', max: 0.35 },
    { id: 'fast', label: 'Fast!', max: 0.65 },
    { id: 'good', label: 'Good', max: 1.0 },
    { id: 'ok', label: 'Correct', max: Infinity },
  ];

  const scoring = MB.scoring = {
    SPEED_MAX: 3,
    COMBO_MAX: 3,
    COMBO_STEP: 0.1,
    GOLDEN_MULT: 2,
    GOLDEN_CHANCE: 1 / 15,
    BASE_PER_SECOND: 4.5, // points per second of par time (v1.4.1: pars were rebalanced upward, 5 → 4.5)
    COMBO_MILESTONES: [5, 10, 25, 50, 100],
    TIERS,

    /** Target answer time in ms for an operation at a level. */
    targetMs(op, level) {
      if (op && typeof op.targetMs === 'function') return op.targetMs(level);
      return 2000 + 400 * (level - 1);
    },
    levelFactor(level) { return 1 + 0.15 * (level - 1); },
    /**
     * Typed-answer bonus: producing the exact answer is harder than recognising it among
     * choices, and that gap grows with difficulty. ×1.00 at level 1 → ×1.225 at level 10.
     * Multiple-choice questions (q.choice) don't get it.
     */
    recallBonus(level) { return 1 + 0.025 * (level - 1); },
    /** Base value of a question before speed, combo and golden multipliers. */
    baseValue(q) {
      const op = MB.operations.get(q.op);
      return scoring.BASE_PER_SECOND * (q.T / 1000) * scoring.levelFactor(q.level) * (op && op.pointMult ? op.pointMult : 1) *
        (q.choice ? 1 : scoring.recallBonus(q.level));
    },
    speedMult(ms, T) { return 1 + (scoring.SPEED_MAX - 1) * clamp(1 - ms / T, 0, 1); },
    comboMult(combo) { return Math.min(scoring.COMBO_MAX, 1 + scoring.COMBO_STEP * Math.max(0, combo - 1)); },
    tier(ms, T) {
      const r = ms / T;
      for (const t of TIERS) if (r < t.max) return t;
      return TIERS[TIERS.length - 1];
    },

    /** Full breakdown for a correct answer to question q after `ms`, with the current combo count. */
    points(q, ms, combo) {
      const base = scoring.baseValue(q);
      const speed = scoring.speedMult(ms, q.T);
      const comboM = scoring.comboMult(combo);
      const golden = q.golden ? scoring.GOLDEN_MULT : 1;
      return {
        points: Math.round(base * speed * comboM * golden),
        base: Math.round(base),
        speed,
        combo: comboM,
        golden,
        tier: scoring.tier(ms, q.T),
      };
    },
  };
})();
