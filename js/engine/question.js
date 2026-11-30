/* Difficulty bands and question construction shared by every mode. */
(function () {
  'use strict';

  const DIFFICULTIES = [
    { id: 'adaptive', label: 'Adaptive', band: null, hint: 'Adjusts each operation to keep you around 85% correct. That is the sweet spot for learning.' },
    { id: 'easy', label: 'Easy', band: [1, 3], hint: 'Single digits and times tables. Good for warming up.' },
    { id: 'medium', label: 'Medium', band: [3, 5], hint: 'Two-digit numbers and the full 12×12 tables.' },
    { id: 'hard', label: 'Hard', band: [5, 7], hint: 'Bigger numbers and two-digit × two-digit.' },
    { id: 'expert', label: 'Expert', band: [7, 10], hint: 'Three-digit numbers. Mental-math athlete territory.' },
  ];

  MB.questions = {
    DIFFICULTIES,
    difficulty(id) { return DIFFICULTIES.find((d) => d.id === id) || DIFFICULTIES[0]; },

    levelFor(opId, difficultyId, rng, track) {
      const d = MB.questions.difficulty(difficultyId);
      if (!d.band) return MB.adaptive.level(opId, track);
      return rng.int(d.band[0], d.band[1]);
    },

    /** Generate a question for an operation at a level. */
    make(opId, level, rng) {
      const op = MB.operations.get(opId);
      const g = op.generate(level, rng);
      return {
        text: g.text,
        answer: g.answer,
        factKey: g.factKey || (opId + ':' + g.text),
        caption: g.caption || null,
        ask: g.caption || null, // what is asked (kept even when a mode changes the caption)
        op: opId,
        level,
        T: MB.scoring.targetMs(op, level),
      };
    },

    /**
     * How to show a problem with its answer, e.g. "7 × 8 = 56", "3x + 4 = 25 → x = 7",
     * "x² − 7x + 12 = 0 → larger root 4". Returns { lead, answer }.
     */
    reveal(q) {
      const op = MB.operations.get(q.op);
      const answer = q.answer < 0 ? '−' + Math.abs(q.answer) : String(q.answer);
      if (op && op.revealLabel) return { lead: q.text + ' → ' + op.revealLabel, answer };
      if (q.ask) return { lead: q.text + ' → ' + q.ask.toLowerCase() + ' ', answer };
      return { lead: q.text + ' = ', answer };
    },
    revealText(q) { const r = MB.questions.reveal(q); return r.lead + r.answer; },

    /** Rebuild a question from a stored weak fact. */
    fromFact(f) {
      const op = MB.operations.get(f.op);
      return {
        text: f.q,
        answer: f.a,
        factKey: f.key,
        caption: f.c || null,
        ask: f.c || null,
        op: f.op,
        level: f.lv,
        T: MB.scoring.targetMs(op, f.lv),
        fromReview: true,
      };
    },
  };
})();
