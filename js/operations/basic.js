/*
 * Addition, subtraction, multiplication and division.
 *
 * Operation plug-in contract (MB.operations.register):
 *   id, name, symbol, order       identity + display
 *   startLevel                    adaptive starting level (default 2)
 *   targetMs(level)               "par" time; beating it earns the speed bonus. Also sets the
 *                                 question's base value (5 points per second of par time)
 *   pointMult                     optional extra multiplier on base value (default 1)
 *   rpBonus                       rank-point bonus when it is one of 5+ selected operations
 *                                 (default 0.05; harder operations give more, see rank.js)
 *   generate(level 1-10, rng)  -> { text, answer (integer), factKey }
 */
(function () {
  'use strict';
  const ops = MB.operations;

  // [aMin, aMax, bMin, bMax] per level
  const ADD = [null,
    [1, 9, 1, 9], [2, 19, 1, 9], [10, 49, 2, 19], [10, 99, 10, 49], [10, 99, 10, 99],
    [100, 499, 10, 99], [100, 999, 10, 99], [100, 999, 100, 499], [100, 999, 100, 999], [1000, 4999, 100, 999]];

  ops.register({
    id: 'add', order: 1, name: 'Addition', symbol: '+', startLevel: 2, rpBonus: 0.03,
    targetMs: (lv) => 1600 + 450 * (lv - 1),
    generate(lv, rng) {
      const r = ADD[lv];
      let a = rng.int(r[0], r[1]);
      let b = rng.int(r[2], r[3]);
      if (rng.chance(0.5)) { const t = a; a = b; b = t; }
      return { text: a + ' + ' + b, answer: a + b, factKey: 'add:' + Math.min(a, b) + '+' + Math.max(a, b) };
    },
  });

  ops.register({
    id: 'sub', order: 2, name: 'Subtraction', symbol: '−', startLevel: 2, rpBonus: 0.03,
    targetMs: (lv) => 1800 + 500 * (lv - 1),
    generate(lv, rng) {
      const r = ADD[lv];
      const x = rng.int(r[0], r[1]);
      const y = rng.int(r[2], r[3]);
      let a = Math.max(x, y);
      let b = Math.min(x, y);
      if (lv >= 9 && rng.chance(0.3)) { const t = a; a = b; b = t; } // negatives only at the top levels
      return { text: a + ' − ' + b, answer: a - b, factKey: 'sub:' + a + '-' + b };
    },
  });

  // [[aMin, aMax], [bMin, bMax]] per level
  const MUL = [null,
    [[2, 5], [1, 10]], [[2, 10], [2, 10]], [[2, 12], [2, 12]], [[11, 19], [2, 9]], [[12, 25], [3, 12]],
    [[20, 99], [3, 9]], [[11, 30], [11, 19]], [[100, 999], [2, 9]], [[20, 60], [11, 30]], [[20, 99], [20, 99]]];
  const MUL_T = [0, 1800, 2200, 2600, 3500, 4500, 5000, 8000, 7000, 11000, 14000];

  ops.register({
    id: 'mul', order: 3, name: 'Multiplication', symbol: '×', startLevel: 2, rpBonus: 0.04,
    targetMs: (lv) => MUL_T[lv],
    generate(lv, rng) {
      const r = MUL[lv];
      let a = rng.int(r[0][0], r[0][1]);
      let b = rng.int(r[1][0], r[1][1]);
      if (rng.chance(0.5)) { const t = a; a = b; b = t; }
      return { text: a + ' × ' + b, answer: a * b, factKey: 'mul:' + Math.min(a, b) + 'x' + Math.max(a, b) };
    },
  });

  // [[divisorMin, divisorMax], [quotientMin, quotientMax]]: always divides exactly
  const DIV = [null,
    [[2, 5], [1, 10]], [[2, 10], [2, 10]], [[2, 12], [2, 12]], [[2, 9], [11, 19]], [[3, 12], [12, 25]],
    [[3, 9], [20, 99]], [[11, 19], [11, 30]], [[2, 9], [100, 999]], [[11, 30], [20, 60]], [[20, 99], [20, 99]]];

  ops.register({
    id: 'div', order: 4, name: 'Division', symbol: '÷', startLevel: 2, rpBonus: 0.04,
    targetMs: (lv) => Math.round(MUL_T[lv] * 1.15),
    generate(lv, rng) {
      const r = DIV[lv];
      const d = rng.int(r[0][0], r[0][1]);
      const q = rng.int(r[1][0], r[1][1]);
      const n = d * q;
      return { text: n + ' ÷ ' + d, answer: q, factKey: 'div:' + n + '/' + d };
    },
  });
})();
