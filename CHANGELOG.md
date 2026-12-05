# MathBee Changelog

All notable changes are listed here at a feature level.
Versions follow [Semantic Versioning](https://semver.org): MAJOR.MINOR.PATCH
(MAJOR = breaking changes or save resets, MINOR = new features or modes, PATCH = fixes and tweaks).

When releasing: bump `MB.VERSION`, `MB.RELEASE_DATE` and `MB.WHATS_NEW` in `js/core/version.js`, then add an entry at the top of this file.

---

## [1.6.0] - 2026-12-05

### Added
- **Enable game modes** (Settings): optional extra practice games, separate from MathBee. Each one needs a one-time unlock code. Once it's unlocked, the switch shows or hides it on the home screen without asking for the code again.
- The first extra pack is a **practice trainer with four games**, each with Easy, Medium and Hard levels, 20-question rounds and personal bests. It has a reference chart and works offline like the rest of MathBee.
- Extra game modes never change your rank points, daily goal, streak or the leaderboard. Their progress is saved with the rest of your data and goes along with Transfer / Load progress.

---

## [1.5.0] - 2026-12-01

### Changed
- **The ranks above Diamond take much longer to reach.** Each rank after Diamond 3 needs about 1.9× the RP of the one before:

  | Rank | Min RP |
  |---|---|
  | Savvy | 485,000 |
  | Whiz | 920,000 |
  | Genius | 1,740,000 |
  | Ascendant I | 3,300,000 |
  | Ascendant II | 6,250,000 |
  | Ascendant III | 11,900,000 |

  Iron through Diamond are unchanged.
- **Ascendant now has three ranks** (I, II, III).
- **Nobody is demoted.** Players who had already reached Savvy or higher keep that rank as a floor until their rank points pass it. Rank points themselves are unchanged.
- New achievement: Summit (reach Ascendant III).
- Legends say there's something beyond Ascendant III…

### Fixed
- The results screen sometimes showed a stray "null" under the rank card (for example in offline mode).

---

## [1.4.1] - 2026-12-01

### Changed
- **Realistic target times for every operation and level.** Each par is now about 0.9 s to read, plus about 0.28 s per typed digit, plus a realistic solve time. Mid and high levels were too tight before: 2-digit × 2-digit multiplication went from 14 s to 19 s, and harder quadratics now have up to 22 s. The speed bonus is easier to reach, and points follow the real effort of each operation.
- **More points.** Base value is 4.5 points per second of par (was 5), on top of the longer pars. For the same answer speed, points per answer rise by about +25–45% on most operations. The biggest gains are where pars were too tight; easy facts and division change little.
- **Honeycomb is easier to medal.**
  - **Personal pace:** MathBee now remembers your average time for each operation and level. If you're slower than par, medal times stretch to your pace, up to 1.5× par.
  - **Looser cut-offs:**

    | Medal | Finish within |
    |---|---|
    | 🌟 Author | 0.65 × P |
    | 🥇 Gold | 0.85 × P |
    | 🥈 Silver | 1.00 × P |
    | 🥉 Bronze | 1.20 × P |

    The time limit is now 2.2 × P.
  - In testing, a player 30% slower than par earned Silver; before, they'd have earned no medal.
- **Leaderboard server:** the RP growth allowance is raised to 5,000 + 10,000 per minute, up to 300,000 per submit, to match the higher points.

---

## [1.4.0] - 2026-11-30

### Added
- **Honeycomb mode:** solve every cell of a hexagon board.
  - **Boards:** 25, 49 or 100 cells, with difficulty and operations to choose, like Time Attack.
  - **Medal times** come from the board's par time P (the sum of every cell's target time):

    | Medal | Finish within | Score |
    |---|---|---|
    | 🌟 Author | 0.60 × P | ×2.5 |
    | 🥇 Gold | 0.78 × P | ×1.7 |
    | 🥈 Silver | 0.95 × P | ×1.4 |
    | 🥉 Bronze | 1.15 × P | ×1.2 |

    Slower than Bronze, or running out of time at 1.8 × P, scores the solved cells only.
  - **Wrong answers** keep the cell with no answer shown: retry it, or tap or arrow over to another cell.
  - **Medal times are shown** on setup, as markers on the timer bar, and on the results screen. Your best medal and time are saved per setup.
  - New achievements: Golden Hive, Author!, Hive Builder.
- **Five new operations,** each with 10 levels, captions ("Solve for x", "Larger root", "Next number"…) and bigger point multipliers:

  | Operation | Point multiplier |
  |---|---|
  | Linear equations | ×1.3 |
  | Quadratic equations (integer roots) | ×1.6 |
  | Number sequences | ×1.25 |
  | Averages | ×1.15 |
  | Remainders | ×1.15 |

- Wrong-answer feedback and the misses list read naturally for every operation, e.g. "3x + 4 = 25 → x = 7".

### Changed (balance)
- **Quick Pick and Flip Pick fixed.** At high levels you could choose between the two options just by checking the last digit, which paid up to 6–21× Time Attack in simulation.
  - Wrong options now keep the right answer's last digit and are close in value, so you have to work the problem out.
  - Quick Pick's time target is ×0.85 of typing (was ×0.6). Flip Pick's is equal to typing (was ×1.1).
- **Typed-answer bonus:** typed answers earn up to +22.5% at level 10, growing with difficulty. Multiple choice doesn't get it.
- **Simulated points per 60 s versus Time Attack:**

  | Mode | Range |
  |---|---|
  | Quick Pick | about 0.75–0.85× |
  | Flip Pick | about 0.75–1.0× |
  | Honeycomb (at your usual medal) | about 0.85–1.2× |

  Rank thresholds are unchanged.
- **Operations variety bonus** is capped at ×1.50 now that there are 13 operations.

---

## [1.3.0] - 2026-11-26

### Added
- **Online leaderboard:**
  - Top 10 **All-time** (total rank points) and **This week** (rank points gained since Monday 00:00 UTC), with rank badges and positions.
  - Your own row is highlighted, or pinned below the top 10 if you're outside it.
  - Players without a username appear as "No name".
- **Top-3 titles:** the all-time #1 is the **Queen Bee** 👑, #2 the **Royal Bee** 💎 and #3 the **Aristo Bee** 🎩.
  - Each title has a cute bee badge, shown on the home screen next to your rank (with your username), on the leaderboard, and on the results screen with a celebration when you earn one.
  - The badges are emoji placeholders, swappable for custom art in `js/ui/titles.js`.
- **Player identity:** each player gets a random player ID and a secret key, which proves submissions are theirs. The username is optional and editable in Settings.
- **Score sync after every game,** with fail-safes:
  - 6-second timeout, and it never blocks play.
  - The last board is cached and shown offline with "last updated".
  - Automatic retry on the next game, on app start, and when the connection comes back.
  - The results screen shows your new position.
- **Online / Offline switch** (Settings → Profile & online).
  - Online features stay **off until a player joins**. In offline mode nothing is sent.
  - `MB.CONFIG.apiBase = ''` switches online features off for everyone.
- **Transfer / Load progress** (Settings):
  - **File:** export a protected `.mathbee` backup, or load one. Old `.json` backups still load.
  - **QR, Transfer from this device:** Show QR (animated, works offline), or Scan QR (other device shows a code; via internet).
  - **QR, Transfer to this device:** Scan QR (animated, works offline), or Show QR (for a device without a camera, such as a PC; via internet). A phone's camera app can open that code directly.
- **Server** (`server/`): Cloudflare Worker + D1. It provides registration with a hashed secret key, RP plausibility caps, rate limits, both top-10 boards, and a single-use encrypted relay that expires after 10 minutes. A daily cron job cleans up.
- Open-source QR libraries vendored in `js/vendor/`: qrcode-generator (MIT) and jsQR (Apache-2.0). They load only when the Transfer screen opens.

### Changed
- **Save format v3.** Existing progress is migrated automatically and nothing is removed.
  - The pre-1.3 save is kept as a backup copy.
  - An unreadable save is preserved instead of being overwritten.
- **Integrity seal:** saves carry an HMAC seal. A save edited outside MathBee still plays, but can't join the leaderboard.
- **Encryption:** backups and transfers use AES-GCM-256, so an edited file or code is rejected. Internet transfers are end-to-end encrypted: the key exists only inside the QR code.
- Progress restored from an old unprotected `.json` backup can't join the leaderboard, because plain files can be edited.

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
