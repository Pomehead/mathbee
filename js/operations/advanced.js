/* Powers, roots, percentages and two-step problems. See basic.js for the operation contract. */
(function () {
  'use strict';
  const ops = MB.operations;
  const { sup } = MB.util;

  // Each level lists generators: [exponent, [baseMin, baseMax]] or ['b', base, [expMin, expMax]]
  const POW = [null,
    [[2, [1, 10]]],
    [[2, [1, 15]], [3, [1, 4]]],
    [[2, [1, 20]], [3, [1, 5]]],
    [[2, [1, 25]], [3, [1, 6]], ['b', 2, [1, 10]]],
    [[2, [11, 30]], [3, [1, 10]], ['b', 2, [1, 12]]],
    [[2, [20, 40]], [3, [5, 10]], ['b', 2, [6, 16]], ['b', 3, [2, 6]]],
    [[2, [25, 60]], [3, [8, 12]], ['b', 3, [3, 7]], ['b', 5, [2, 5]]],
    [[2, [40, 99]], [3, [10, 15]], ['b', 2, [10, 20]]],
    [[2, [60, 99]], [3, [12, 20]], [4, [2, 9]]],
    [[2, [90, 199]], [3, [15, 25]], [4, [5, 12]]]];
  // Par times (ms) per level, from one model: ~0.9 s to read + ~0.28 s per typed digit
  // + a realistic mental solve time for that operation and level (v1.4.1 rebalance).
  const POW_T = [0, 2200, 2800, 3200, 3800, 5000, 6500, 8500, 10500, 13000, 16000];

  ops.register({
    id: 'pow', order: 5, name: 'Powers', symbol: 'x²', startLevel: 1, rpBonus: 0.05,
    targetMs: (lv) => POW_T[lv],
    generate(lv, rng) {
      const g = rng.pick(POW[lv]);
      let base, exp;
      if (g[0] === 'b') { base = g[1]; exp = rng.int(g[2][0], g[2][1]); }
      else { exp = g[0]; base = rng.int(g[1][0], g[1][1]); }
      return { text: base + sup(exp), answer: Math.pow(base, exp), factKey: 'pow:' + base + '^' + exp };
    },
  });

  // ['sq'|'cb', [rootMin, rootMax]]
  const ROOT = [null,
    [['sq', [1, 10]]], [['sq', [1, 12]]], [['sq', [1, 15]]], [['sq', [1, 20]]],
    [['sq', [10, 25]], ['cb', [1, 5]]], [['sq', [15, 30]], ['cb', [1, 10]]], [['sq', [20, 50]], ['cb', [3, 10]]],
    [['sq', [30, 70]], ['cb', [5, 15]]], [['sq', [50, 99]], ['cb', [8, 20]]], [['sq', [70, 150]], ['cb', [10, 30]]]];
  const ROOT_T = [0, 2000, 2300, 2700, 3200, 4200, 5200, 6500, 8000, 9500, 11500];

  ops.register({
    id: 'root', order: 6, name: 'Roots', symbol: '√', startLevel: 1, rpBonus: 0.05,
    targetMs: (lv) => ROOT_T[lv],
    generate(lv, rng) {
      const g = rng.pick(ROOT[lv]);
      const r = rng.int(g[1][0], g[1][1]);
      if (g[0] === 'cb') return { text: '∛' + r * r * r, answer: r, factKey: 'root:cb' + r };
      return { text: '√' + r * r, answer: r, factKey: 'root:sq' + r };
    },
  });

  // Percent lists and multiplier range; base is chosen so the answer is always a whole number.
  const PCT = [null,
    { p: [10, 50], k: [1, 10] },
    { p: [10, 20, 25, 50], k: [1, 15] },
    { p: [5, 10, 20, 25, 50, 75], k: [1, 20] },
    { p: [5, 15, 30, 40, 60, 75, 80], k: [1, 20] },
    { p: [1, 2, 5, 15, 35, 45, 90], k: [1, 30] },
    { p: [12, 24, 35, 65, 120, 150], k: [1, 30] },
    { p: [7, 13, 17, 33, 66, 110, 125, 175], k: [2, 40] },
    { p: [3, 8, 14, 27, 45, 62, 135, 250], k: [3, 50] },
    { p: [3, 8, 14, 27, 45, 62, 135, 250], k: [10, 99] },
    { p: null, k: [10, 99] }];

  function gcd(a, b) { return b ? gcd(b, a % b) : a; }

  ops.register({
    id: 'pct', order: 7, name: 'Percentages', symbol: '%', startLevel: 1, rpBonus: 0.06,
    targetMs: (lv) => [0, 2600, 3200, 4000, 5000, 6000, 7200, 8800, 10500, 12000, 13500][lv],
    generate(lv, rng) {
      const cfg = PCT[lv];
      const p = cfg.p ? rng.pick(cfg.p) : rng.int(3, 99);
      const unit = 100 / gcd(p, 100);
      const base = unit * rng.int(cfg.k[0], cfg.k[1]);
      return { text: p + '% of ' + base, answer: (p * base) / 100, factKey: 'pct:' + p + '%' + base };
    },
  });

  ops.register({
    id: 'mix', order: 8, name: 'Two-step', symbol: '( )', startLevel: 1, rpBonus: 0.06,
    targetMs: (lv) => [0, 3200, 4000, 4500, 5500, 6500, 5500, 8000, 7500, 9500, 11000][lv],
    generate(lv, rng) {
      const i = (a, b) => rng.int(a, b);
      let a, b, c, d, text, answer;
      switch (lv) {
        case 1: a = i(2, 9); b = i(1, 9); c = i(1, a + b); text = a + ' + ' + b + ' − ' + c; answer = a + b - c; break;
        case 2: a = i(2, 9); b = i(2, 9); c = i(1, 20); text = a + ' × ' + b + ' + ' + c; answer = a * b + c; break;
        case 3: a = i(2, 9); b = i(2, 9); c = i(1, a * b); text = a + ' × ' + b + ' − ' + c; answer = a * b - c; break;
        case 4: a = i(2, 12); b = i(2, 12); c = i(2, 9); text = '(' + a + ' + ' + b + ') × ' + c; answer = (a + b) * c; break;
        case 5: a = i(2, 9); b = i(2, 9); c = i(2, 9); d = i(2, 9); text = a + ' × ' + b + ' + ' + c + ' × ' + d; answer = a * b + c * d; break;
        case 6: a = i(2, 12); b = i(1, 50); text = a + sup(2) + ' + ' + b; answer = a * a + b; break;
        case 7: {
          a = i(2, 12); b = i(2, 12); c = i(2, 12); d = i(2, 12);
          if (a * b < c * d) { const t1 = a, t2 = b; a = c; b = d; c = t1; d = t2; }
          text = a + ' × ' + b + ' − ' + c + ' × ' + d; answer = a * b - c * d; break;
        }
        case 8: a = i(20, 99); b = i(10, a - 1); c = i(2, 9); text = '(' + a + ' − ' + b + ') × ' + c; answer = (a - b) * c; break;
        case 9: a = i(2, 15); b = i(2, 15); c = i(2, 15); d = i(2, 15); text = a + ' × ' + b + ' + ' + c + ' × ' + d; answer = a * b + c * d; break;
        default: {
          a = i(10, 30); b = i(2, 29);
          if (b >= a) b = a - 1;
          text = a + sup(2) + ' − ' + b + sup(2); answer = a * a - b * b; break;
        }
      }
      return { text, answer, factKey: 'mix:' + text };
    },
  });
})();
