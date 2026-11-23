# MathBee Changelog

All notable changes are listed here at a feature level.
Versions follow [Semantic Versioning](https://semver.org): MAJOR.MINOR.PATCH
(MAJOR = breaking changes or save resets, MINOR = new features or modes, PATCH = fixes and tweaks).

When releasing: bump `MB.VERSION`, `MB.RELEASE_DATE` and `MB.WHATS_NEW` in `js/core/version.js`, then add an entry at the top of this file.

---

## [1.2.0] - 2026-11-23

### Added
- **Quick Pick:** a problem appears with two answers; pick the correct one. Settings: duration (30s, 1 min, 2 min), difficulty and operations.
- **Flip Pick:** an answer appears with two problems; pick the one that equals it. Same settings as Quick Pick.
- Both pick modes play with ←/→, F/J or 1/2, or by tapping one of two large buttons. They are ranked on Adaptive difficulty and keep their own adaptive levels, so easier multiple-choice play doesn't raise your typed-mode difficulty.
- **Anti-guessing:** the wrong option is always a near miss (off by 10, a times-table slip, swapped digits, or a close-valued problem), and a wrong pick costs 2 seconds. Scores get a correction for guessing: full score at 90% accuracy or better, falling to zero at 50%. In simulation, random tapping earned about 1% of an honest player's score.
- **Operations variety bonus on rank points:**
  - 1 operation ×1.00, 2 operations ×1.05, 3 operations ×1.10, 4 operations ×1.15 (the maximum base).
  - With 5 or more, each operation beyond the four easiest adds its own bonus on top: +3% to +6% depending on how hard it is. All 8 operations give about ×1.40.
  - The setup screen and results show the multiplier.
- **Progress backup:** export and import a backup file from Settings. There is also an option to ask the browser to protect MathBee's storage.
- **Website version:** `node tools/build-site.js` builds a GitHub Pages site into `site/`. It is installable as an app, works offline through a service worker, and keeps all progress in the visitor's browser.
- App icons rendered from the new MathBee logo.

### Changed
- Adaptive levels can be tracked separately per mode (`adaptiveTrack`). A new track starts from your typed level.

---

## [1.1.0] - 2026-11-17

### Added
- **Ranked ladder** with 22 ranks: Iron, Bronze, Silver, Gold, Platinum and Diamond (each with divisions 1–3), then Savvy, Whiz, Genius and Ascendant. Each rank has a hexagonal emblem in its tier colours.
- **Rank points (RP)** are the points scored in ranked runs. RP never go down.
- **Ranked runs:** Time Attack, Blitz and Survival on Adaptive difficulty, your first Daily Challenge run each day, and Weak Spots. Fixed difficulties and Zen are unranked practice, so the ladder can't be farmed on easy questions. The setup screen shows whether a run is Ranked or Practice.
- The results screen has a rank card with RP gained, an animated progress bar and a promotion celebration.
- The home screen shows your rank badge and the RP needed for the next rank. The Stats page shows the full ladder with every threshold.
- Five rank achievements: Silver, Gold, Diamond, Genius and Ascendant.

### Changed
- **Points rebalanced:** a question's base value now scales with its par time (5 points per second of par, times the level factor). Harder questions are worth proportionally more, so improving and moving up adaptive levels makes you earn faster. Before, points per minute stayed flat, and farming Easy paid about 4× more than playing on Adaptive.
- Rank thresholds were calibrated by simulating players of different skill through the real scoring engine. With about 3–4 ranked minutes a day, an average player reaches Gold in about 10 days, Diamond in about 6 weeks and Ascendant in about 10 months. An elite player gets there in about 3 days, 2.5 weeks and 5 months.
- **XP levels are replaced by rank.** Existing points carry over as rank points (save format v2).
- Results tiles now show Points instead of XP.

### Fixed
- Survival froze after a question timed out. This was found during testing before release.

---

## [1.0.0] - 2026-11-17

First release.

### Game modes
- **Time Attack** (30s / 60s / 2 min): score as many points as you can before the clock runs out.
- **Blitz 20**: 20 questions against the clock. Each miss adds 3s and the lowest time wins.
- **Survival**: 3 lives, and the time per question shrinks after every correct answer.
- **Zen**: untimed, score-free practice that still counts toward your daily goal.
- **Daily Challenge**: the same 25 seeded questions for everyone each day, with one official run.
- **Weak Spots**: drills the facts you missed or answered slowly until they are mastered.

### Math
- Eight operations, each with 10 difficulty levels: addition, subtraction, multiplication, division (always exact), powers, square and cube roots, percentages, and two-step problems.
- Difficulty settings: Adaptive (default, aims for about 85% accuracy), Easy, Medium, Hard and Expert.

### Scoring and motivation
- Speed-based points that rise continuously up to ×3 the faster you answer, with Lightning, Fast and Good tiers.
- Combo multiplier: +0.1 per answer in a row, up to ×3, with milestone celebrations.
- Golden questions worth double, appearing at random.
- Wrong answers never cost points. They reset the combo, show the correct answer, and are saved for review.
- XP levels with bee-themed titles (replaced by rank in 1.1.0), 24 achievements, and personal bests for each mode and setup.
- Daily goal ring and a daily streak, plus streak freezes earned every 7 days (max 2) that cover a missed day automatically.
- Results screen leads with your best moment and lists your misses with the correct answers.

### App
- Opens with a double-click on `MathBee.html`. Runs fully offline with no install and no dependencies.
- Keyboard-first play with auto-submit, plus an on-screen keypad for touch screens.
- Stats page with a 12-week activity heatmap, skill by operation, personal bests and achievements.
- Settings for sound, auto-submit, keypad, theme (auto/light/dark), motion, daily goal and progress reset.
- Plug-in architecture: new game modes and operations are self-contained files that register themselves.
- Progress saved locally, with save-format versioning for future upgrades.
