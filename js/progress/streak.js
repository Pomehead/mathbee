/*
 * Daily streak: a day counts when you hit your daily goal (correct answers).
 * Streak freezes soften loss aversion: you earn one every 7-day milestone (max 2), and they
 * are used automatically to cover missed days instead of resetting the streak.
 * refresh() and credit() are pure functions of the streak object so they can be unit tested.
 */
(function () {
  'use strict';
  const MAX_FREEZES = 2;
  const FREEZE_EVERY = 7;
  const T = MB.time;

  MB.streak = {
    MAX_FREEZES, FREEZE_EVERY,

    /** Bring the streak up to date for `today`. Uses freezes for missed days, or breaks the streak. */
    refresh(st, today) {
      if (!st.lastDate || st.current === 0) return { usedFreezes: 0, broke: false };
      const gap = T.daysBetween(st.lastDate, today);
      if (gap <= 1) return { usedFreezes: 0, broke: false };
      const missed = gap - 1;
      if (st.freezes >= missed) {
        st.freezes -= missed;
        for (let i = 1; i <= missed; i++) st.frozen.push(T.addDays(st.lastDate, i));
        if (st.frozen.length > 60) st.frozen.splice(0, st.frozen.length - 60);
        st.lastDate = T.addDays(today, -1);
        return { usedFreezes: missed, broke: false };
      }
      const lost = st.current;
      st.current = 0;
      return { usedFreezes: 0, broke: true, lost };
    },

    /** Count today as a streak day. Returns { current, freezeEarned } or null if already counted. */
    credit(st, today) {
      MB.streak.refresh(st, today);
      if (st.lastDate === today) return null;
      const gap = st.lastDate ? T.daysBetween(st.lastDate, today) : null;
      st.current = gap === 1 && st.current > 0 ? st.current + 1 : 1;
      st.lastDate = today;
      if (st.current > st.best) st.best = st.current;
      let freezeEarned = false;
      if (st.current % FREEZE_EVERY === 0 && st.freezes < MAX_FREEZES) { st.freezes++; freezeEarned = true; }
      return { current: st.current, freezeEarned };
    },

    /** Streak to display today (0 if it has lapsed). */
    display(st, today) {
      if (!st.lastDate) return 0;
      const gap = T.daysBetween(st.lastDate, today);
      return gap <= 1 ? st.current : 0;
    },
  };
})();
