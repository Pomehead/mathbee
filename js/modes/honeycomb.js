/*
 * Honeycomb: fill a board of hexagon cells (25 / 49 / 100) as fast as you can.
 *
 *   Par time P = sum over cells of (your personal pace for that operation/level, at least the par
 *   time and at most 1.5× it; see engine/pace.js) + 0.3 s per cell. Known before you start.
 *   Medals:  Author ≤ 0.65 P (×2.5) · Gold ≤ 0.85 P (×1.7) · Silver ≤ 1.00 P (×1.4) · Bronze ≤ 1.20 P (×1.2)
 *   The run ends at 2.2 P. Finishing slower than Bronze, or not finishing, scores the base only.
 *   Base = value of every solved cell = question base value × CELL_FACTOR (no speed or combo
 *   multipliers: the medal is the speed reward). Wrong answers keep the cell (no reveal);
 *   the clock is the penalty.
 * CELL_FACTOR and the medal cut-offs are tuned by simulation to pay about the same per minute
 * as Time Attack at a typical medal pace (see README, "Balance").
 */
(function () {
  'use strict';
  const { fmtInt } = MB.util;

  const SIZES = { 25: { cols: 5, rows: 5 }, 49: { cols: 7, rows: 7 }, 100: { cols: 10, rows: 10 } };
  const MEDALS = [
    { id: 'author', f: 0.65, mult: 2.5 },
    { id: 'gold', f: 0.85, mult: 1.7 },
    { id: 'silver', f: 1.00, mult: 1.4 },
    { id: 'bronze', f: 1.20, mult: 1.2 },
  ];
  const LIMIT_F = 2.2;
  const CELL_OVERHEAD_MS = 300;
  const CELL_FACTOR = 1.4;
  const BASICS = ['add', 'sub', 'mul', 'div'];

  function fmtTime(ms) {
    const s = Math.max(0, ms) / 1000;
    const m = Math.floor(s / 60);
    const rest = s - m * 60;
    return m + ':' + (rest < 10 ? '0' : '') + rest.toFixed(1);
  }

  const kit = MB.hiveKit = {
    SIZES, MEDALS, LIMIT_F, CELL_FACTOR, CELL_OVERHEAD_MS, fmtTime,

    /** Generate the board: one question per cell, no repeats when avoidable. */
    buildBoard(setup, ops, rng, track) {
      const size = SIZES[setup.size] ? setup.size : 25;
      const seen = new Set();
      const cells = [];
      for (let i = 0; i < size; i++) {
        let q = null;
        for (let tries = 0; tries < 8; tries++) {
          const opId = rng.pick(ops);
          const level = MB.questions.levelFor(opId, setup.difficulty, rng, track);
          q = MB.questions.make(opId, level, rng);
          if (!seen.has(q.text)) break;
        }
        seen.add(q.text);
        cells.push({ q, solved: false, missed: false });
      }
      return cells;
    },
    par(cells) { return cells.reduce((t, c) => t + MB.pace.parFor(c.q) + CELL_OVERHEAD_MS, 0); },
    medalTimes(par) { return MEDALS.map((m) => Object.assign({ ms: Math.round(m.f * par) }, m, MB.medals.get(m.id))); },
    /** Best medal for a finish time, or null. */
    medalFor(ms, par) { return kit.medalTimes(par).find((m) => ms <= m.ms) || null; },
    cellValue(q) { return MB.scoring.baseValue(q) * CELL_FACTOR; },

    /** Rough medal times for the setup screen, before a board exists. */
    estimate(setup, ops) {
      const rng = MB.createRng(12345);
      return kit.par(kit.buildBoard(setup, ops, rng, null));
    },

    /** Jump to another cell (tap or arrow keys). */
    select(s, i) {
      if (s.state !== 'playing' || s.locked || !s.cells[i] || s.cells[i].solved || i === s.cursor) return false;
      s.cursor = i;
      s.advance();
      return true;
    },
    nextUnsolved(s, from) {
      const n = s.cells.length;
      for (let k = 1; k <= n; k++) { const i = (from + k) % n; if (!s.cells[i].solved) return i; }
      return -1;
    },
  };

  MB.modes.register({
    id: 'honeycomb',
    order: 3.3,
    name: 'Honeycomb',
    icon: '🍯',
    tagline: 'Fill the hive. Beat the medal times.',
    rules: 'Solve every cell of the honeycomb as fast as you can. Finish within the medal times for Bronze, Silver, Gold or the Author medal, which multiply your score (Author ×2.5). A wrong answer keeps the cell, so retry it or pick another (tap a cell, or use arrow keys / Tab). Slower than Bronze, or out of time, scores the solved cells only.',
    options: ['size', 'difficulty', 'ops'],
    sizes: [25, 49, 100],
    defaults: { size: 25, difficulty: 'adaptive', ops: BASICS },
    board: true,
    golden: false,
    review: false,
    revealOnWrong: false,

    init(s) {
      s.cells = kit.buildBoard(s.setup, s.ops, s.rng, null);
      s.par = kit.par(s.cells);
      s.limitMs = Math.round(s.par * LIMIT_F);
      s.medals = kit.medalTimes(s.par);
      s.cursor = 0;
      s.solved = 0;
      s.baseScore = 0;
    },
    nextQuestion(s) { return s.cells[s.cursor] ? s.cells[s.cursor].q : null; },
    onAnswer(s, r) {
      const cell = s.cells[s.cursor];
      if (r.ok) {
        cell.solved = true;
        s.solved++;
        s.baseScore += kit.cellValue(cell.q);
        const next = kit.nextUnsolved(s, s.cursor);
        if (next >= 0) s.cursor = next;
      } else {
        cell.missed = true;
      }
    },
    /** Points shown when a cell is solved (no speed/combo in this mode). */
    pointsFor(s, r) { return Math.round(kit.cellValue(r.q)); },
    isOver(s, now) { return s.solved === s.cells.length || s.elapsed(now) >= s.limitMs; },
    isRanked: (s) => MB.modeKit.rankedIfAdaptive(s),
    timer(s, now) {
      const t = s.elapsed(now);
      const next = s.medals.find((m) => t <= m.ms);
      return {
        fraction: 1 - t / s.limitMs,
        text: fmtTime(t) + (next ? ' · ' + next.name + ' by ' + fmtTime(next.ms) : ' · no medal'),
        warn: !next,
        marks: s.medals.map((m) => ({ at: 1 - m.ms / s.limitMs, icon: m.emoji, label: m.name })),
      };
    },
    hud(s) { return [{ label: 'Cells', value: s.solved + '/' + s.cells.length }, { label: 'Base pts', value: fmtInt(s.baseScore) }]; },
    pbParts(setup) { return [setup.size + ' cells']; },
    results(s, r) {
      const finished = s.solved === s.cells.length;
      const medal = finished ? kit.medalFor(r.durationMs, s.par) : null;
      const mult = medal ? medal.mult : 1;
      const base = Math.round(s.baseScore);
      const score = Math.round(s.baseScore * mult);

      // best time / medal per setup
      const pb = MB.modeKit.pb(s);
      const d = MB.store.data;
      const rec = d.hive[pb.key] || {};
      const order = MEDALS.map((m) => m.id);
      const newBestMedal = medal && (!rec.medal || order.indexOf(medal.id) < order.indexOf(rec.medal));
      if (finished && (!rec.bestMs || r.durationMs < rec.bestMs)) rec.bestMs = Math.round(r.durationMs);
      if (newBestMedal) rec.medal = medal.id;
      d.hive[pb.key] = rec;

      return {
        score,
        hiveMedal: medal ? medal.id : null,
        hiveNewMedal: !!newBestMedal,
        hiveFinished: finished,
        medalTable: s.medals.map((m) => ({ id: m.id, ms: m.ms, got: !!medal && order.indexOf(m.id) >= order.indexOf(medal.id) })),
        yourMs: finished ? r.durationMs : null,
        primary: medal
          ? { label: medal.name + ' medal · ' + fmtInt(score) + ' points', value: fmtTime(r.durationMs) }
          : { label: finished ? 'finished · ' + fmtInt(score) + ' points' : 'cells solved · ' + fmtInt(score) + ' points', value: finished ? fmtTime(r.durationMs) : s.solved + '/' + s.cells.length },
        subline: fmtInt(base) + ' base' + (medal ? ' × ' + mult + ' ' + medal.name : finished ? ' (slower than Bronze)' : ' (time ran out)') + ' = ' + fmtInt(score) + ' pts',
        pbKey: pb.key, pbLabel: pb.label, pbValue: score, pbDisplay: fmtInt(score) + ' pts' + (medal ? ' ' + medal.emoji : ''),
      };
    },
  });
})();
