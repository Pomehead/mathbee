/*
 * Helpers shared by game modes.
 *
 * Game mode plug-in contract (MB.modes.register). Only id, name and isOver are required.
 *   id, order, name, icon, tagline, rules     identity + copy for the home and setup screens
 *   options: ['duration','difficulty','ops']  which setup controls to show ([] = start straight away)
 *   defaults: { duration, difficulty, ops }   default setup
 *   init(s), nextQuestion(s), onQuestion(s,q), onAnswer(s,r), onTick(s,now)   see session.js
 *   isOver(s, now)                            when the run ends
 *   timer(s, now) -> { fraction 0-1, text, warn }   bar at the top of the play screen (optional)
 *   hud(s) -> [{ label, value }]              small stats beside the combo meter
 *   results(s, base) -> { primary:{label,value}, subline, pbKey, pbValue, pbDisplay, pbLabel, lowerIsBetter }
 *   isRanked(s, r) -> bool                    does this run earn rank points? Use MB.modeKit.rankedIfAdaptive
 *                                             for normal modes (fixed difficulties are practice); omit = unranked
 *   badge(saveData) -> string | null          small tag on the home card
 *   pbParts(setup) -> ['60s']                 extra setup values that separate personal bests
 *   Flags: endable (Finish from pause menu), showScore, adaptive, review, trackFacts, golden
 */
(function () {
  'use strict';
  const { fmtInt, fmtClock, fmtSec } = MB.util;

  MB.modeKit = {
    opsKey(ops) { return ops.slice().sort().join(','); },
    opsLabel(ops) {
      return ops.map((id) => (MB.operations.get(id) || { symbol: id }).symbol).join(' ');
    },
    /** Personal-best key and label for a setup, e.g. "timeAttack:60s:adaptive:add,mul".
     *  `s` only needs { mode, setup, ops }, so screens can look up a PB before playing. */
    pb(s) {
      const parts = s.mode.pbParts ? s.mode.pbParts(s.setup) : [];
      const diff = MB.questions.difficulty(s.setup.difficulty).label;
      const key = [s.mode.id].concat(parts || []).concat([s.setup.difficulty, MB.modeKit.opsKey(s.ops)]).join(':');
      const label = [s.mode.name].concat(parts && parts.length ? parts.map(String) : []).concat([diff, MB.modeKit.opsLabel(s.ops)]).join(' · ');
      return { key, label };
    },
    /** Ranked only on Adaptive: fixed difficulties could be farmed for easy points. */
    rankedIfAdaptive(s) { return s.setup.difficulty === 'adaptive'; },
    scoreHud(s) {
      return [{ label: 'Score', value: fmtInt(s.score) }, { label: 'Correct', value: s.correct }];
    },
    progressTimer(s, now, count) {
      return { fraction: s.answered / count, text: s.answered + '/' + count + ' · ' + fmtSec(s.elapsed(now) + (s.penaltyMs || 0), 1), warn: false, kind: 'progress' };
    },
    fmtClock,
  };
})();
