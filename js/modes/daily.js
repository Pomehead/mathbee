/* Daily Challenge: 25 questions generated from the date, so everyone gets the same set each day. */
(function () {
  'use strict';
  const { fmtInt } = MB.util;
  const COUNT = 25;
  const OPS = ['add', 'sub', 'mul', 'div', 'pow', 'root', 'pct', 'mix'];

  const mode = MB.modes.register({
    id: 'daily',
    order: 5,
    name: 'Daily Challenge',
    icon: '📅',
    tagline: 'Same 25 questions for everyone today.',
    rules: 'A fresh set of 25 mixed questions every day, getting harder as you go. Your first run of the day is your official score.',
    options: [],
    defaults: { difficulty: 'daily', ops: OPS },
    adaptive: false,
    review: false,
    trackFacts: true,

    /** Build the deterministic question set for a date key. */
    buildSet(dateKey) {
      const rng = MB.createRng(MB.hashString('mathbee-daily:' + dateKey));
      const set = [];
      for (let i = 0; i < COUNT; i++) {
        const level = 2 + Math.floor(i / 5); // 2..6
        const op = rng.pick(OPS);
        const q = MB.questions.make(op, level, rng);
        q.golden = rng.chance(MB.scoring.GOLDEN_CHANCE);
        set.push(q);
      }
      return set;
    },

    init(s) {
      s.dateKey = MB.time.today();
      s.count = COUNT;
      s.set = mode.buildSet(s.dateKey);
      s.official = !(s.dateKey in MB.store.data.daily);
    },
    nextQuestion(s) { return Object.assign({}, s.set[s.index]); },
    isOver(s) { return s.answered >= s.count; },
    isRanked: (s) => s.official,
    timer(s, now) { return MB.modeKit.progressTimer(s, now, s.count); },
    hud(s) { return MB.modeKit.scoreHud(s); },
    badge(d) {
      const today = d.daily[MB.time.today()];
      return today !== undefined ? '✓ ' + fmtInt(today) : 'New';
    },
    results(s, r) {
      const d = MB.store.data;
      let subline;
      if (s.official) {
        d.daily[s.dateKey] = r.score;
        const keys = Object.keys(d.daily).sort();
        if (keys.length > 120) keys.slice(0, keys.length - 120).forEach((k) => delete d.daily[k]);
        subline = 'Official score for ' + s.dateKey + ' · ' + r.correct + '/' + COUNT + ' correct';
      } else {
        subline = 'Practice run · today\'s official score: ' + fmtInt(d.daily[s.dateKey]);
      }
      const out = { primary: { label: 'points', value: fmtInt(r.score) }, subline, official: s.official };
      if (s.official) Object.assign(out, { pbKey: 'daily', pbLabel: 'Daily Challenge', pbValue: r.score, pbDisplay: fmtInt(r.score) + ' pts' });
      return out;
    },
  });
})();
