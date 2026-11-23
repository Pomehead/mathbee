/*
 * Applies a finished session to the saved profile: totals, per-operation stats, daily history,
 * daily goal + streak, personal bests, rank points and achievements. Adds what changed onto the results
 * object so the results screen can celebrate it.
 */
(function () {
  'use strict';
  const HISTORY_DAYS = 400;

  function commit(r) {
    const d = MB.store.data;
    const today = MB.time.today();
    const p = d.profile;

    p.sessions++;
    p.correct += r.correct;
    p.answered += r.answered;
    p.points += r.score;
    p.goldens += r.goldenHits;
    p.mastered += r.mastered;
    if (r.bestCombo > p.bestCombo) { r.comboRecord = p.bestCombo > 0; p.bestCombo = r.bestCombo; }
    if (r.fastestMs !== null && (p.fastestMs === null || r.fastestMs < p.fastestMs)) {
      r.fastestRecord = p.fastestMs !== null;
      p.fastestMs = r.fastestMs;
    }

    for (const l of r.log) {
      const s = d.opStats[l.op] || (d.opStats[l.op] = { n: 0, c: 0, ms: 0 });
      s.n++;
      if (l.ok) { s.c++; s.ms += l.ms; }
    }

    // Daily goal + streak
    const h = d.history[today] || (d.history[today] = { c: 0, p: 0, s: 0 });
    const before = h.c;
    h.c += r.correct;
    h.p += r.score;
    h.s++;
    r.goal = d.settings.dailyGoal;
    r.goalBefore = before;
    r.goalAfter = h.c;
    if (h.c >= r.goal && d.streak.lastDate !== today) {
      r.goalMet = true;
      r.streakResult = MB.streak.credit(d.streak, today);
    }

    // Personal best
    if (r.pbKey && r.pbValue !== undefined && r.pbValue !== null && (r.lowerIsBetter || r.pbValue > 0)) {
      const prev = d.pbs[r.pbKey] || null;
      const better = !prev || (r.lowerIsBetter ? r.pbValue < prev.v : r.pbValue > prev.v);
      r.prevPB = prev;
      if (better) {
        d.pbs[r.pbKey] = { v: r.pbValue, disp: r.pbDisplay, label: r.pbLabel, date: today };
        r.isPB = true;
        r.firstPB = !prev;
      }
    }

    // Rank: only ranked runs earn rank points
    const rp = MB.rank.rpFor(r);
    r.rpMult = rp.mult;
    r.rpOpsCount = rp.count;
    r.rankInfo = rp.rp > 0 ? MB.rank.add(rp.rp) : null;
    r.newAchievements = MB.checkAchievements(r);

    const days = Object.keys(d.history);
    if (days.length > HISTORY_DAYS) days.sort().slice(0, days.length - HISTORY_DAYS).forEach((k) => delete d.history[k]);

    MB.store.flush();
  }

  MB.progress = { commit };
  MB.bus.on('session:end', commit);
})();
