/*
 * Ranked ladder: Iron → Bronze → Silver → Gold → Platinum → Diamond (divisions 1-3), then
 * Savvy → Whiz → Genius → Ascendant I-III → Mythical Bee (a secret rank, see below).
 *
 * Rank points (RP) = the points you score in ranked runs (× the operations bonus). RP never go down.
 *
 * Pacing:
 *   Iron → Diamond was calibrated for a daily-habit routine of 3-4 ranked minutes a day.
 *   Above Diamond 3 each rank needs about 1.9× the previous one (v1.5.0), so an elite
 *   player playing 1 hour a day reaches Mythical Bee in about 6 months (average player: ~15).
 *
 * Players who were above Diamond before v1.5.0 keep the rank they had earned as a floor
 * (profile.rankFloor, set by save migration v4); see current().
 *
 * Mythical Bee is secret: it stays hidden (ladder page, "RP to ???") until the player reaches
 * it or finds the easter egg on the ladder page (tap the Ascendant emblem 5 times).
 */
(function () {
  'use strict';

  const TIERS = [
    { id: 'iron', name: 'Iron', c1: '#9aa0a6', c2: '#4f545a', ink: '#fff', divisions: 3 },
    { id: 'bronze', name: 'Bronze', c1: '#e09b5f', c2: '#8a4b1c', ink: '#fff', divisions: 3 },
    { id: 'silver', name: 'Silver', c1: '#eef2f6', c2: '#8d99a6', ink: '#2b3440', divisions: 3 },
    { id: 'gold', name: 'Gold', c1: '#ffe27a', c2: '#c48a00', ink: '#3d2a00', divisions: 3 },
    { id: 'platinum', name: 'Platinum', c1: '#8ff0e2', c2: '#1d8f80', ink: '#063b35', divisions: 3 },
    { id: 'diamond', name: 'Diamond', c1: '#b9d0ff', c2: '#3a5fd9', ink: '#fff', divisions: 3 },
    { id: 'savvy', name: 'Savvy', c1: '#d6b8ff', c2: '#6b2fd6', ink: '#fff', divisions: 1, glyph: '✦' },
    { id: 'whiz', name: 'Whiz', c1: '#ffb3d9', c2: '#c2186b', ink: '#fff', divisions: 1, glyph: '⚡' },
    { id: 'genius', name: 'Genius', c1: '#ffc58a', c2: '#d4450c', ink: '#fff', divisions: 1, glyph: '✺' },
    { id: 'ascendant', name: 'Ascendant', c1: '#fff6b0', c2: '#e2289f', ink: '#4a0a36', divisions: 3, roman: true },
    { id: 'mythical', name: 'Mythical Bee', c1: '#a8fff1', c2: '#7b3cff', c3: '#ff5fd2', ink: '#fff', divisions: 1, glyph: '🐝', secret: true },
  ];

  // Minimum RP for each rank, in ladder order (25 ranks).
  const THRESHOLDS = [
    0, 600, 2300,                // Iron 1-3
    4800, 8800, 13800,           // Bronze 1-3
    20000, 27500, 36500,         // Silver 1-3
    47500, 60000, 75000,         // Gold 1-3
    94000, 116000, 142000,       // Platinum 1-3
    173000, 210000, 255000,      // Diamond 1-3
    485000,                      // Savvy         (each rank from here ≈ 1.9× the previous)
    920000,                      // Whiz
    1740000,                     // Genius
    3300000, 6250000, 11900000,  // Ascendant I-III
    22500000,                    // Mythical Bee (secret)
  ];

  // The top of the ladder before v1.5.0, used only to give existing players their rank floor.
  const LEGACY_TOP = [['Savvy', 340000], ['Whiz', 500000], ['Genius', 750000], ['Ascendant I', 1100000]];

  const ROMAN = ['', 'I', 'II', 'III'];
  const RANKS = [];
  TIERS.forEach((tier) => {
    for (let d = 1; d <= tier.divisions; d++) {
      const index = RANKS.length;
      RANKS.push({
        index,
        tier,
        division: tier.divisions > 1 ? d : null,
        name: tier.divisions > 1 ? tier.name + ' ' + (tier.roman ? ROMAN[d] : d) : tier.name,
        min: THRESHOLDS[index],
      });
    }
  });
  if (RANKS.length !== THRESHOLDS.length) throw new Error('[MathBee] rank thresholds and ranks are out of sync');
  const byName = (name) => RANKS.find((r) => r.name === name) || null;

  // Operations-variety bonus on RP (interleaving different operations builds more durable skill;
  // Rohrer & Taylor 2007). Index = number of selected operations; it tops out at 4.
  const COUNT_MULT = [1, 1, 1.05, 1.10, 1.15];
  const DEFAULT_OP_BONUS = 0.05;
  const MAX_EXTRA = 0.30; // the 5+ bonus tops out here, so the operations bonus is at most ×1.15 × 1.30 ≈ ×1.50

  let gradientId = 0;
  const NS = 'http://www.w3.org/2000/svg';

  const rank = MB.rank = {
    TIERS,
    RANKS,
    byName,

    points() { return MB.store.data.profile.rankPoints || 0; },

    /** Everything about the rank for an RP total (thresholds only, no floor). */
    info(rp) {
      let i = 0;
      while (i + 1 < RANKS.length && rp >= RANKS[i + 1].min) i++;
      const cur = RANKS[i];
      const next = RANKS[i + 1] || null;
      return {
        rank: cur,
        next,
        rp,
        into: rp - cur.min,
        span: next ? next.min - cur.min : 0,
        toNext: next ? next.min - rp : 0,
        fraction: next ? (rp - cur.min) / (next.min - cur.min) : 1,
        isMax: !next,
      };
    },

    /** Rank for a profile, including an earned floor from before the v1.5.0 ladder. */
    infoFor(profile) {
      const rp = (profile && profile.rankPoints) || 0;
      const base = rank.info(rp);
      const floor = profile && profile.rankFloor ? byName(profile.rankFloor) : null;
      if (!floor || floor.index <= base.rank.index) return base;
      const next = RANKS[floor.index + 1] || null;
      return {
        rank: floor,
        next,
        rp,
        floored: true,
        into: rp,
        span: next ? next.min : 0,
        toNext: next ? Math.max(0, next.min - rp) : 0,
        fraction: next ? Math.min(1, rp / next.min) : 1,
        isMax: !next,
      };
    },

    /** This player's rank as shown everywhere (floor included). */
    current() { return rank.infoFor(MB.store.data.profile); },

    /** Rank a pre-1.5 save had earned, if it was above Diamond 3; used by save migration v4. */
    legacyFloor(rp) {
      let name = null;
      for (const [n, min] of LEGACY_TOP) if (rp >= min) name = n;
      return name;
    },

    // ---- secret rank ------------------------------------------------------------------
    isSecret(r) { return !!(r && r.tier.secret); },
    /** True once the player reached Mythical Bee or found the easter egg. */
    revealed() {
      const d = MB.store.data;
      return !!(d.secrets && d.secrets.mythical) || rank.current().rank.tier.secret === true;
    },
    reveal() {
      const d = MB.store.data;
      d.secrets = d.secrets || {};
      d.secrets.mythical = true;
      MB.store.save();
    },
    /** Name of the next rank as the player may see it ("???" while it's still a secret). */
    nextName(ri) {
      if (!ri.next) return null;
      return rank.isSecret(ri.next) && !rank.revealed() ? '???' : ri.next.name;
    },

    /**
     * RP multiplier for a set of selected operations:
     *   1 op ×1.00 · 2 ops ×1.05 · 3 ops ×1.10 · 4 ops ×1.15 (max base)
     *   5+ ops: ×1.15 × (1 + the rpBonus of every operation beyond the four easiest).
     *   The extra is capped at +30%, so the most is ×1.15 × 1.30 ≈ ×1.50 (e.g. 8 operations: ≈ ×1.40).
     */
    opsMultiplier(ops) {
      const list = (ops || []).filter((id) => MB.operations.has(id));
      const count = list.length;
      const base = COUNT_MULT[Math.min(Math.max(count, 1), 4)];
      let extra = 0;
      if (count > 4) {
        const bonuses = list.map((id) => {
          const b = MB.operations.get(id).rpBonus;
          return b === undefined ? DEFAULT_OP_BONUS : b;
        }).sort((a, b) => a - b);
        extra = Math.min(MAX_EXTRA, bonuses.slice(4).reduce((t, b) => t + b, 0));
      }
      return { mult: base * (1 + extra), base, extra, count };
    },

    /** Rank points a finished run earns. Unranked runs earn 0. */
    rpFor(r) {
      if (!r.ranked || !r.score) return { rp: 0, mult: 1, count: 0 };
      const mode = MB.modes.get(r.modeId);
      const choosesOps = mode && mode.options && mode.options.indexOf('ops') >= 0;
      const m = choosesOps ? rank.opsMultiplier(r.setup && r.setup.ops) : { mult: 1, count: 0 };
      return { rp: Math.round(r.score * m.mult), mult: m.mult, count: m.count };
    },

    /** Add RP to the profile. Returns before/after info (floor included) and whether a promotion happened. */
    add(amount) {
      const p = MB.store.data.profile;
      const gained = Math.max(0, Math.round(amount || 0));
      const before = rank.current();
      p.rankPoints = (p.rankPoints || 0) + gained;
      const after = rank.current();
      return {
        gained,
        before,
        after,
        promoted: after.rank.index > before.rank.index,
        tierUp: after.rank.tier !== before.rank.tier,
      };
    },

    /** Hexagonal SVG emblem in the tier's colours, with the division numeral or apex glyph. */
    emblem(r, size) {
      size = size || 40;
      const id = 'rk' + (++gradientId);
      const t = r.tier;
      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('viewBox', '0 0 64 64');
      svg.setAttribute('width', size);
      svg.setAttribute('height', size);
      svg.setAttribute('class', 'rank-emblem tier-' + t.id);
      svg.setAttribute('role', 'img');
      svg.setAttribute('aria-label', r.name);
      const label = r.division ? ROMAN[r.division] : t.glyph;
      const stops = t.c3
        ? '<stop offset="0" stop-color="' + t.c1 + '"/><stop offset=".5" stop-color="' + t.c2 + '"/><stop offset="1" stop-color="' + t.c3 + '"/>'
        : '<stop offset="0" stop-color="' + t.c1 + '"/><stop offset="1" stop-color="' + t.c2 + '"/>';
      svg.innerHTML =
        '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="' + (t.c3 ? 1 : 0) + '" y2="1">' + stops + '</linearGradient></defs>' +
        '<polygon points="32,2 58,17 58,47 32,62 6,47 6,17" fill="url(#' + id + ')" stroke="' + t.c2 + '" stroke-width="2.5" stroke-linejoin="round"/>' +
        '<polygon points="32,10 51,21 51,43 32,54 13,43 13,21" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1.5" stroke-linejoin="round"/>' +
        '<text x="32" y="33" text-anchor="middle" dominant-baseline="central" font-family="Segoe UI, system-ui, sans-serif" ' +
        'font-weight="800" font-size="' + (r.division ? (r.division === 3 ? 17 : 20) : t.secret ? 26 : 24) + '" fill="' + t.ink + '">' + label + '</text>';
      return svg;
    },
  };
})();
