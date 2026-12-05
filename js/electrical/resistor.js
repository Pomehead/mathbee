/*
 * Resistor colour code model for the Electrical trainer (separate from ranked MathBee).
 *
 *   4-band: digit, digit, multiplier, tolerance       e.g. yellow violet red gold = 4.7 kΩ ±5%
 *   5-band: digit, digit, digit, multiplier, tolerance e.g. brown black black brown brown = 1 kΩ ±1%
 *
 * Values are kept exact as { digits (integer), exp (power of ten) } to avoid float drift.
 */
(function () {
  'use strict';

  const COLORS = [
    { id: 'black', name: 'Black', hex: '#1d1d1f', ink: '#fff', digit: 0, exp: 0 },
    { id: 'brown', name: 'Brown', hex: '#7a4a25', ink: '#fff', digit: 1, exp: 1, tol: 1 },
    { id: 'red', name: 'Red', hex: '#d32f2f', ink: '#fff', digit: 2, exp: 2, tol: 2 },
    { id: 'orange', name: 'Orange', hex: '#f57c00', ink: '#fff', digit: 3, exp: 3 },
    { id: 'yellow', name: 'Yellow', hex: '#fdd835', ink: '#3a3000', digit: 4, exp: 4 },
    { id: 'green', name: 'Green', hex: '#2e7d32', ink: '#fff', digit: 5, exp: 5, tol: 0.5 },
    { id: 'blue', name: 'Blue', hex: '#1565c0', ink: '#fff', digit: 6, exp: 6, tol: 0.25 },
    { id: 'violet', name: 'Violet', hex: '#7b1fa2', ink: '#fff', digit: 7, exp: 7, tol: 0.1 },
    { id: 'grey', name: 'Grey', hex: '#8e8e8e', ink: '#fff', digit: 8, tol: 0.05 },
    { id: 'white', name: 'White', hex: '#f4f4f4', ink: '#222', digit: 9 },
    { id: 'gold', name: 'Gold', hex: '#c9a227', ink: '#2b2000', exp: -1, tol: 5 },
    { id: 'silver', name: 'Silver', hex: '#b9bec6', ink: '#222', exp: -2, tol: 10 },
  ];
  const BY_ID = {};
  COLORS.forEach((c) => { BY_ID[c.id] = c; });
  const byDigit = (d) => COLORS.find((c) => c.digit === d);
  const byExp = (e) => COLORS.find((c) => c.exp === e);
  const byTol = (t) => COLORS.find((c) => c.tol === t);

  const E6 = [10, 15, 22, 33, 47, 68];
  const E12 = [10, 12, 15, 18, 22, 27, 33, 39, 47, 56, 68, 82];
  const E24 = [10, 11, 12, 13, 15, 16, 18, 20, 22, 24, 27, 30, 33, 36, 39, 43, 47, 51, 56, 62, 68, 75, 82, 91];
  const E96 = [100, 102, 105, 107, 110, 113, 115, 118, 121, 124, 127, 130, 133, 137, 140, 143, 147, 150, 154, 158, 162, 165, 169, 174, 178,
    182, 187, 191, 196, 200, 205, 210, 215, 221, 226, 232, 237, 243, 249, 255, 261, 267, 274, 280, 287, 294, 301, 309, 316, 324, 332, 340,
    348, 357, 365, 374, 383, 392, 402, 412, 422, 432, 442, 453, 464, 475, 487, 499, 511, 523, 536, 549, 562, 576, 590, 604, 619, 634, 649,
    665, 681, 698, 715, 732, 750, 768, 787, 806, 825, 845, 866, 887, 909, 931, 953, 976];

  /** Exact value from digits × 10^exp, as a float rounded to remove binary noise. */
  function valueOf(digits, exp) { return Number((digits * Math.pow(10, exp)).toPrecision(12)); }

  const R = MB.resistor = {
    COLORS, BY_ID, E6, E12, E24, E96,
    color(id) { return BY_ID[id]; },
    /** Colours allowed at a band position (role: 'digit' | 'first' | 'mult' | 'tol'). */
    palette(role) {
      if (role === 'first') return COLORS.filter((c) => c.digit !== undefined && c.digit > 0);
      if (role === 'digit') return COLORS.filter((c) => c.digit !== undefined);
      if (role === 'mult') return COLORS.filter((c) => c.exp !== undefined);
      return COLORS.filter((c) => c.tol !== undefined);
    },
    /** Role of each band for a 4- or 5-band resistor. */
    roles(bands) { return bands === 5 ? ['first', 'digit', 'digit', 'mult', 'tol'] : ['first', 'digit', 'mult', 'tol']; },

    /** Colours for a resistor { digits, exp, tol, bands }. */
    encode(r) {
      const s = String(r.digits);
      const sig = r.bands === 5 ? 3 : 2;
      if (s.length !== sig) throw new Error('Need ' + sig + ' significant digits');
      const out = s.split('').map((d) => byDigit(+d).id);
      const m = byExp(r.exp);
      const t = byTol(r.tol);
      if (!m || !t) throw new Error('No colour for that multiplier or tolerance');
      return out.concat([m.id, t.id]);
    },

    /** { value, tol, digits, exp, bands } from colour ids, or null if the code is invalid. */
    decode(ids) {
      const bands = ids.length;
      if (bands !== 4 && bands !== 5) return null;
      const roles = R.roles(bands);
      let digits = 0;
      for (let i = 0; i < roles.length - 2; i++) {
        const c = BY_ID[ids[i]];
        if (!c || c.digit === undefined || (roles[i] === 'first' && c.digit === 0)) return null;
        digits = digits * 10 + c.digit;
      }
      const m = BY_ID[ids[bands - 2]];
      const t = BY_ID[ids[bands - 1]];
      if (!m || m.exp === undefined || !t || t.tol === undefined) return null;
      return { value: valueOf(digits, m.exp), tol: t.tol, digits, exp: m.exp, bands };
    },

    value(r) { return valueOf(r.digits, r.exp); },

    /** "4.7 kΩ", "470 Ω", "0.22 Ω", "1.5 MΩ". */
    format(value) {
      const unit = value >= 1e6 ? ['M', 1e6] : value >= 1e3 ? ['k', 1e3] : ['', 1];
      const n = Number((value / unit[1]).toPrecision(6));
      return String(n) + ' ' + unit[0] + 'Ω';
    },
    formatTol(t) { return '±' + t + '%'; },
    label(r) { return R.format(R.value(r)) + ' ' + R.formatTol(r.tol); },

    /** Parse typed values: 4700, 4.7k, 4k7, 4K7, 1M5, 4R7, 4.7 kΩ, 470ohm. Returns NaN if not a value. */
    parse(str) {
      let s = String(str || '').trim().toLowerCase().replace(/\s+/g, '').replace(/Ω|ω|ohms?$/g, '');
      if (!s) return NaN;
      const mult = { '': 1, r: 1, k: 1e3, m: 1e6 };
      let m = /^(\d+)([rkm])(\d+)$/.exec(s);
      if (m) return Number((Number(m[1] + '.' + m[3]) * mult[m[2]]).toPrecision(12));
      m = /^(\d*\.?\d+)([rkm]?)$/.exec(s);
      if (m) return Number((Number(m[1]) * mult[m[2]]).toPrecision(12));
      return NaN;
    },
    same(a, b) { return Math.abs(a - b) <= Math.abs(b) * 1e-9; },

    /** Random resistor for a difficulty ('easy' | 'medium' | 'hard'). */
    random(diff, rng) {
      if (diff === 'hard' && rng.chance(0.5)) {
        return { bands: 5, digits: rng.pick(E96), exp: rng.int(-1, 4), tol: rng.pick([1, 1, 0.5, 0.25, 0.1, 2]) };
      }
      if (diff === 'easy') return { bands: 4, digits: rng.pick(E6), exp: rng.int(0, 3), tol: 5 };
      const exp = rng.chance(0.12) ? rng.pick([-2, -1]) : rng.int(0, 6);
      return { bands: 4, digits: rng.pick(rng.chance(0.5) ? E12 : E24), exp, tol: rng.pick([5, 5, 5, 10, 1, 2]) };
    },

    /**
     * SVG drawing. opts: { colors: ids (null = empty band), highlight: band index, labels: bool,
     *   selected: band index, ghost: true to grey out all bands except `highlight`, id: aria label }
     */
    svg(bands, opts) {
      opts = opts || {};
      const colors = opts.colors || [];
      const five = bands === 5;
      const xs = five ? [126, 148, 170, 192, 218] : [130, 156, 182, 216]; // tolerance band set apart
      const body = five ? '#7fb2e5' : '#e7d3a8';
      const bodyDark = five ? '#4e86bf' : '#c9b083';
      let s = '<svg viewBox="0 0 340 120" class="resistor-svg" role="img" aria-label="' + (opts.aria || 'Resistor') + '">' +
        '<defs><linearGradient id="rb' + bands + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/>' +
        '<stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".18"/></linearGradient></defs>' +
        '<line x1="4" y1="56" x2="60" y2="56" stroke="#9aa0a6" stroke-width="5" stroke-linecap="round"/>' +
        '<line x1="280" y1="56" x2="336" y2="56" stroke="#9aa0a6" stroke-width="5" stroke-linecap="round"/>' +
        '<path d="M60 30 Q60 18 78 18 L96 18 Q104 26 112 26 L228 26 Q236 26 244 18 L262 18 Q280 18 280 30 L280 82 Q280 94 262 94 L244 94 Q236 86 228 86 L112 86 Q104 86 96 94 L78 94 Q60 94 60 82 Z" fill="' + body + '" stroke="' + bodyDark + '" stroke-width="2"/>';
      xs.forEach((x, i) => {
        const id = colors[i];
        const c = id ? BY_ID[id] : null;
        const ghost = opts.ghost && i !== opts.highlight;
        const fill = c ? c.hex : 'transparent';
        const top = 26;
        const h = 60;
        s += '<g class="band' + (opts.selected === i ? ' sel' : '') + '" data-band="' + i + '">' +
          '<rect x="' + (x - 8) + '" y="' + top + '" width="16" height="' + h + '" rx="2" fill="' + fill + '" ' +
          (c ? '' : 'stroke="' + bodyDark + '" stroke-dasharray="4 3" stroke-width="2" ') +
          (ghost ? 'opacity=".18" ' : '') + '/>';
        if (opts.selected === i) s += '<rect x="' + (x - 11) + '" y="' + (top - 6) + '" width="22" height="' + (h + 12) + '" rx="5" fill="none" stroke="#f2a900" stroke-width="3"/>';
        if (opts.highlight === i && opts.ghost) s += '<path d="M' + x + ' 112 l-7 -9 h14 z" fill="#f2a900"/>';
        if (opts.labels && c) s += '<text x="' + x + '" y="' + (i % 2 ? 11 : 114) + '" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">' + c.name + '</text>';
        // generous invisible hit area for tapping a band
        s += '<rect x="' + (x - 11) + '" y="10" width="22" height="96" fill="transparent"/></g>';
      });
      s += '<path d="M60 30 Q60 18 78 18 L96 18 Q104 26 112 26 L228 26 Q236 26 244 18 L262 18 Q280 18 280 30 L280 82 Q280 94 262 94 L244 94 Q236 86 228 86 L112 86 Q104 86 96 94 L78 94 Q60 94 60 82 Z" fill="url(#rb' + bands + ')" pointer-events="none"/>';
      return s + '</svg>';
    },
  };
})();
