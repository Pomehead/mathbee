/* Number sequences, averages and remainders. See basic.js / equations.js for the contract. */
(function () {
  'use strict';
  const ops = MB.operations;
  const num = (n) => (n < 0 ? '−' + Math.abs(n) : String(n));

  // ---- Number sequences: show the terms, ask for the next one --------------------------
  // Par times (ms) per level, from one model: ~0.9 s to read + ~0.28 s per typed digit
  // + a realistic mental solve time for that operation and level (v1.4.1 rebalance).
  const SEQ_T = [0, 3000, 3800, 3800, 5000, 6000, 6000, 7000, 7500, 9000, 11000];

  function build(first, count, step) {
    const out = [first];
    while (out.length < count + 1) out.push(step(out[out.length - 1], out.length, out));
    return out;
  }

  ops.register({
    id: 'seq', order: 11, name: 'Sequences', symbol: '…', startLevel: 1, rpBonus: 0.06, pointMult: 1.25,
    flipCaption: 'Which sequence continues with',
    targetMs: (lv) => SEQ_T[lv],
    generate(lv, rng) {
      const i = (a, b) => rng.int(a, b);
      let t;
      let shown = 4;
      switch (lv) {
        case 1: { const d = i(2, 9); t = build(i(1, 20), shown, (p) => p + d); break; }
        case 2: { const d = rng.chance(0.5) ? -i(2, 9) : i(10, 25); t = build(i(40, 99), shown, (p) => p + d); break; }
        case 3: { const r = i(2, 3); t = build(i(1, 9), shown, (p) => p * r); break; }
        case 4: { const n = i(1, 9); const k = i(0, 5); t = build(n * n + k, shown, (p, j) => (n + j) * (n + j) + k); break; }
        case 5: { let d = i(1, 5); t = build(i(1, 20), shown, (p) => { const v = p + d; d++; return v; }); break; }
        case 6: { const c = rng.pick([1, -1, 2]); t = build(i(2, 6), shown, (p) => 2 * p + c); break; }
        case 7: { const add = i(1, 5); shown = 5; t = build(i(1, 9), shown, (p, j) => (j % 2 ? p + add : p * 2)); break; }
        case 8: { shown = 6; const b = i(1, 9); t = build(i(1, 9), shown, (p, j, arr) => (j === 1 ? b : arr[j - 1] + arr[j - 2])); break; }
        case 9: {
          if (rng.chance(0.5)) { const r = i(3, 4); t = build(i(2, 7), shown, (p) => p * r); }
          else { let d = i(2, 6); const k = i(2, 4); t = build(i(1, 30), shown, (p) => { const v = p + d; d += k; return v; }); }
          break;
        }
        default: {
          const kind = i(0, 2);
          if (kind === 0) { const n = i(1, 8); t = build(n * n + n, shown, (p, j) => (n + j) * (n + j) + (n + j)); }
          else if (kind === 1) { const n = i(1, 5); t = build(n * n * n, shown, (p, j) => (n + j) * (n + j) * (n + j)); }
          else { shown = 5; const sub = i(1, 9); t = build(i(sub + 1, 12), shown, (p, j) => (j % 2 ? p * 3 : p - sub)); }
        }
      }
      const answer = t[shown];
      const text = t.slice(0, shown).map(num).join(', ') + ', ?';
      return { text, answer, factKey: 'seq:' + text, caption: 'Next number' };
    },
  });

  // ---- Averages: always a whole number ------------------------------------------------
  // [how many numbers, min, max]
  const AVG = [null, [3, 1, 20], [3, 1, 50], [4, 1, 50], [4, 10, 100], [5, 10, 100],
    [3, 100, 999], [4, 100, 999], [5, 100, 999], [5, 1000, 9999], [6, 100, 999]];
  const AVG_T = [0, 4500, 5500, 7000, 8500, 10500, 9500, 12500, 15000, 19000, 17000];

  ops.register({
    id: 'avg', order: 12, name: 'Averages', symbol: 'x̄', startLevel: 1, rpBonus: 0.05, pointMult: 1.15,
    flipCaption: 'Which average equals',
    targetMs: (lv) => AVG_T[lv],
    generate(lv, rng) {
      const [n, lo, hi] = AVG[lv];
      for (let tries = 0; tries < 200; tries++) {
        const vals = [];
        for (let k = 0; k < n - 1; k++) vals.push(rng.int(lo, hi));
        const sum = vals.reduce((s, v) => s + v, 0);
        // choose the last number so the total divides evenly and it stays in range
        const want = rng.int(lo, hi);
        const fix = (n - ((sum + want) % n)) % n;
        const last = want + fix;
        if (last > hi) continue;
        vals.push(last);
        const answer = (sum + last) / n;
        const shuffled = rng.shuffle(vals);
        const text = 'Average of ' + shuffled.join(', ');
        return { text, answer, factKey: 'avg:' + shuffled.slice().sort((a, b) => a - b).join(','), caption: 'Average' };
      }
      return { text: 'Average of 2, 4, 6', answer: 4, factKey: 'avg:2,4,6', caption: 'Average' };
    },
  });

  // ---- Remainders -----------------------------------------------------------------------
  // [dividend min, max, divisor min, max]
  const MOD = [null, [10, 50, 2, 5], [20, 100, 3, 9], [100, 200, 3, 9], [100, 999, 3, 9], [100, 999, 6, 12],
    [1000, 9999, 3, 9], [100, 999, 11, 25], [1000, 9999, 11, 19], [1000, 9999, 20, 49], [1000, 9999, 50, 99]];
  const MOD_T = [0, 3000, 3500, 4200, 5200, 6200, 7500, 8500, 11000, 13000, 14500];

  ops.register({
    id: 'mod', order: 13, name: 'Remainders', symbol: 'mod', startLevel: 1, rpBonus: 0.05, pointMult: 1.15,
    flipCaption: 'Which remainder equals',
    targetMs: (lv) => MOD_T[lv],
    generate(lv, rng) {
      const [a0, a1, d0, d1] = MOD[lv];
      const d = rng.int(d0, d1);
      let n = rng.int(a0, a1);
      if (n % d === 0 && rng.chance(0.8)) n += rng.int(1, d - 1); // mostly non-zero remainders
      return { text: n + ' mod ' + d, answer: n % d, factKey: 'mod:' + n + '%' + d, caption: 'Remainder' };
    },
  });
})();
