/*
 * Equations: linear (solve for x) and quadratic (integer roots). Multi-step, so they carry a
 * bigger point multiplier and long par times. See basic.js for the operation contract.
 * Generators may return `caption` (shown above the problem) and `flipCaption` handling is
 * per operation: `flipCaption` is the prompt used by Flip Pick; `flip: false` opts out of
 * Flip Pick (it then shows Quick Pick-style choices for this operation).
 */
(function () {
  'use strict';
  const ops = MB.operations;
  const { sup } = MB.util;

  const num = (n) => (n < 0 ? '−' + Math.abs(n) : String(n));
  /** Linear expression a·x + b, e.g. (3, -4) -> "3x − 4", (1, 0) -> "x". */
  function lin(a, b) {
    let s = a === 1 ? 'x' : a === -1 ? '−x' : num(a) + 'x';
    if (b > 0) s += ' + ' + b; else if (b < 0) s += ' − ' + -b;
    return s;
  }
  /** Quadratic a·x² + b·x + c = 0. */
  function quad(a, b, c) {
    let s = (a === 1 ? '' : a === -1 ? '−' : num(a)) + 'x' + sup(2);
    if (b) s += (b > 0 ? ' + ' : ' − ') + (Math.abs(b) === 1 ? '' : Math.abs(b)) + 'x';
    if (c) s += (c > 0 ? ' + ' : ' − ') + Math.abs(c);
    return s + ' = 0';
  }
  const nonZero = (rng, lo, hi) => { let v = 0; while (v === 0) v = rng.int(lo, hi); return v; };

  // Par times (ms) per level, from one model: ~0.9 s to read + ~0.28 s per typed digit
  // + a realistic mental solve time for that operation and level (v1.4.1 rebalance).
  const LIN_T = [0, 3000, 4000, 5500, 6000, 7000, 9000, 6500, 8500, 11000, 15000];

  ops.register({
    id: 'lin', order: 9, name: 'Linear equations', symbol: 'x=', startLevel: 1, rpBonus: 0.07, pointMult: 1.3,
    flipCaption: 'Which equation has x =',
    revealLabel: 'x = ',
    targetMs: (lv) => LIN_T[lv],
    generate(lv, rng) {
      const i = (a, b) => rng.int(a, b);
      let x, a, b, c, d, text;
      switch (lv) {
        case 1: x = i(1, 20); a = i(1, 20); text = rng.chance(0.5) ? 'x + ' + a + ' = ' + (x + a) : a + ' + x = ' + (x + a); break;
        case 2:
          if (rng.chance(0.5)) { a = i(1, 20); x = i(a + 1, a + 30); text = 'x − ' + a + ' = ' + (x - a); }
          else { a = i(2, 9); x = i(2, 12); text = a + 'x = ' + a * x; }
          break;
        case 3: a = i(2, 9); x = i(1, 12); b = i(1, 20); text = lin(a, b) + ' = ' + (a * x + b); break;
        case 4: a = i(2, 9); x = i(2, 12); b = i(1, a * x - 1); text = lin(a, -b) + ' = ' + (a * x - b); break;
        case 5: {
          a = i(2, 9); b = i(1, 9); const plus = rng.chance(0.5);
          x = plus ? i(1, 15) : i(b + 1, b + 15);
          text = a + '(x ' + (plus ? '+ ' : '− ') + b + ') = ' + a * (plus ? x + b : x - b);
          break;
        }
        case 6: a = i(3, 9); c = i(1, a - 1); x = i(1, 12); b = i(1, 20); d = (a - c) * x + b; text = lin(a, b) + ' = ' + lin(c, d); break;
        case 7: a = i(2, 9); x = a * i(1, 12); b = i(1, 15); text = 'x/' + a + ' + ' + b + ' = ' + (x / a + b); break;
        case 8: a = i(2, 9); x = nonZero(rng, -12, 12); b = nonZero(rng, -30, 30); text = lin(a, b) + ' = ' + num(a * x + b); break;
        case 9: a = i(4, 12); c = i(1, a - 1); x = nonZero(rng, -15, 15); b = nonZero(rng, -30, 30); d = (a - c) * x + b; text = lin(a, b) + ' = ' + lin(c, d); break;
        default: a = i(11, 25); c = i(2, a - 1); x = nonZero(rng, -20, 20); b = nonZero(rng, -60, 60); d = (a - c) * x + b; text = lin(a, b) + ' = ' + lin(c, d); break;
      }
      return { text, answer: x, factKey: 'lin:' + text, caption: 'Solve for x' };
    },
  });

  const QUAD_T = [0, 3000, 8000, 9500, 11000, 12500, 13500, 16000, 18000, 18500, 22000];

  ops.register({
    id: 'quad', order: 10, name: 'Quadratic equations', symbol: 'ax²', startLevel: 1, rpBonus: 0.08, pointMult: 1.6,
    flip: false, // the asked-for root varies per question, so Flip Pick uses answer choices instead
    targetMs: (lv) => QUAD_T[lv],
    generate(lv, rng) {
      const i = (a, b) => rng.int(a, b);
      if (lv === 1) {
        const r = i(2, 12);
        return { text: 'x' + sup(2) + ' = ' + r * r, answer: r, factKey: 'quad:sq' + r, caption: 'Positive x' };
      }
      const cfg = {
        2: [1, 1, 6, 'larger'], 3: [1, 1, 10, 'larger'], 4: [1, -9, 10, 'positive'], 5: [1, -10, 10, 'smaller'],
        6: [1, -12, 12, 'larger'], 7: [3, 1, 9, 'larger'], 8: [4, -9, 9, 'smaller'], 9: [1, -15, 15, 'either'], 10: [5, -20, 20, 'either'],
      }[lv];
      const a = cfg[0] === 1 ? 1 : i(2, cfg[0]);
      let r1, r2;
      do {
        r1 = i(cfg[1], cfg[2]);
        r2 = i(cfg[1], cfg[2]);
        if (cfg[3] === 'positive') { r1 = i(1, cfg[2]); r2 = -i(1, -cfg[1]); }
      } while (r1 === r2);
      let ask = cfg[3];
      if (ask === 'either') ask = rng.chance(0.5) ? 'larger' : 'smaller';
      const answer = ask === 'smaller' ? Math.min(r1, r2) : Math.max(r1, r2);
      const text = quad(a, -a * (r1 + r2), a * r1 * r2);
      const caption = { larger: 'Larger root', smaller: 'Smaller root', positive: 'Positive root' }[ask];
      return { text, answer, factKey: 'quad:' + text + ':' + ask, caption };
    },
  });
})();
