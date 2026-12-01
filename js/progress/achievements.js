/*
 * Achievements. Register more with MB.achievements.register({ id, name, desc, icon, check(r, d) }).
 * check() gets the session results `r` (after progress has been applied) and the save data `d`.
 */
(function () {
  'use strict';
  const A = MB.achievements;
  let order = 0;
  const add = (id, icon, name, desc, check) => A.register({ id, icon, name, desc, check, order: order++ });

  add('first', '🐣', 'First Flight', 'Finish your first session.', () => true);
  add('combo10', '🔥', 'On Fire', 'Reach a 10-answer combo.', (r) => r.bestCombo >= 10);
  add('combo25', '🌋', 'Unstoppable', 'Reach a 25-answer combo.', (r) => r.bestCombo >= 25);
  add('combo50', '☄️', 'Combo Comet', 'Reach a 50-answer combo.', (r) => r.bestCombo >= 50);
  add('combo100', '🌟', 'Centurion', 'Reach a 100-answer combo.', (r) => r.bestCombo >= 100);
  add('lightning', '⚡', 'Lightning Brain', 'Answer correctly in under 1 second.', (r) => r.fastestMs !== null && r.fastestMs < 1000);
  add('flawless', '💎', 'Flawless', 'Answer 20 or more in one session with no mistakes.', (r) => r.answered >= 20 && r.wrong === 0);
  add('ta30', '⏱️', 'Quick Thirty', 'Get 30 correct in a 60-second Time Attack.', (r) => r.modeId === 'timeAttack' && r.setup.duration === 60 && r.correct >= 30);
  add('ta50', '🚀', 'Half Century', 'Get 50 correct in a 60-second Time Attack.', (r) => r.modeId === 'timeAttack' && r.setup.duration === 60 && r.correct >= 50);
  add('blitz60', '🏁', 'Speed Racer', 'Finish Blitz 20 in under 60 seconds.', (r) => r.modeId === 'blitz' && r.totalMs < 60000);
  add('blitz30', '🏎️', 'Formula Math', 'Finish Blitz 20 in under 30 seconds.', (r) => r.modeId === 'blitz' && r.totalMs < 30000);
  add('surv25', '❤️', 'Survivor', 'Survive 25 questions in Survival.', (r) => r.modeId === 'survival' && r.correct >= 25);
  add('surv50', '🛡️', 'Iron Will', 'Survive 50 questions in Survival.', (r) => r.modeId === 'survival' && r.correct >= 50);
  add('daily', '📅', 'Daily Bee', 'Complete a Daily Challenge.', (r) => r.modeId === 'daily');
  add('zen50', '🍃', 'Zen Master', 'Answer 50 questions in one Zen session.', (r) => r.modeId === 'zen' && r.answered >= 50);
  add('golden3', '★', 'Gold Digger', 'Hit 3 golden questions in one session.', (r) => r.goldenHits >= 3);
  add('streak3', '📆', 'Habit Forming', 'Reach a 3-day streak.', (r, d) => d.streak.current >= 3);
  add('streak7', '🗓️', 'Week Warrior', 'Reach a 7-day streak.', (r, d) => d.streak.current >= 7);
  add('streak30', '🏆', 'Monthly Master', 'Reach a 30-day streak.', (r, d) => d.streak.current >= 30);
  add('mastery10', '🎯', 'Weakness Crusher', 'Master 10 weak facts.', (r, d) => d.profile.mastered >= 10);
  add('total1k', '🐝', 'Busy Bee', 'Answer 1,000 questions correctly in total.', (r, d) => d.profile.correct >= 1000);
  add('total10k', '🍯', 'Honey Pot', 'Answer 10,000 questions correctly in total.', (r, d) => d.profile.correct >= 10000);
  add('polymath', '🧠', 'Polymath', 'Answer correctly in every operation.', (r, d) => MB.operations.ids().every((id) => d.opStats[id] && d.opStats[id].c > 0));
  add('hiveGold', '🥇', 'Golden Hive', 'Win a Gold medal in Honeycomb.', (r) => r.hiveMedal === 'gold' || r.hiveMedal === 'author');
  add('hiveAuthor', '🌟', 'Author!', 'Beat the Author time in Honeycomb.', (r) => r.hiveMedal === 'author');
  add('hive100', '🍯', 'Hive Builder', 'Complete a 100-cell Honeycomb.', (r) => r.modeId === 'honeycomb' && r.hiveFinished && r.setup.size === 100);
  const reached = (d, name) => MB.rank.infoFor(d.profile).rank.index >= MB.rank.byName(name).index;
  add('rankSilver', '🥈', 'Moving Up', 'Reach Silver 1.', (r, d) => reached(d, 'Silver 1'));
  add('rankGold', '🥇', 'Golden Brain', 'Reach Gold 1.', (r, d) => reached(d, 'Gold 1'));
  add('rankDiamond', '💠', 'Diamond Mind', 'Reach Diamond 1.', (r, d) => reached(d, 'Diamond 1'));
  add('rankGenius', '✺', 'Certified Genius', 'Reach Genius.', (r, d) => reached(d, 'Genius'));
  add('rankAscendant', '♛', 'Ascended', 'Reach Ascendant I.', (r, d) => reached(d, 'Ascendant I'));
  add('rankAscendant3', '👑', 'Summit', 'Reach Ascendant III.', (r, d) => reached(d, 'Ascendant III'));
  A.register({ id: 'rankMythical', icon: '🐝', name: 'Mythical Bee', desc: 'Become the Mythical Bee.', secret: true, order: order++, check: (r, d) => reached(d, 'Mythical Bee') });

  /** Unlock any newly earned achievements; returns the list of new ones. */
  MB.checkAchievements = function (r) {
    const d = MB.store.data;
    const fresh = [];
    for (const a of A.list()) {
      if (d.achievements[a.id]) continue;
      let ok = false;
      try { ok = !!a.check(r, d); } catch (e) { console.warn('[MathBee] achievement check failed', a.id, e); }
      if (ok) { d.achievements[a.id] = MB.time.today(); fresh.push(a); }
    }
    return fresh;
  };
})();
