/*
 * Session = one run of a game mode. The engine owns timing, question flow, scoring, combo,
 * adaptive difficulty and fact tracking. A mode only supplies its rules through hooks:
 *
 *   init(s)                 set up mode state on the session
 *   nextQuestion(s)         optional: return a question, or null to use the default generator
 *   onQuestion(s, q)        optional: called when a question is shown
 *   onAnswer(s, result)     optional: react to an answer (lives, penalties…)
 *   onTick(s, now)          optional: called every animation frame while playing
 *   isOver(s, now)          required: return true when the run is finished
 *   results(s, base)        optional: extra result fields (primary, pbKey, pbValue…)
 *   isRanked(s, r)          optional: true if this run's points count toward rank (default: unranked)
 *
 * Optional mode fields: input: 'choice' (multiple choice; onQuestion must set q.choices
 * [{label}], q.correctIndex and optionally q.prompt), adaptiveTrack (separate adaptive levels).
 *
 * Events on MB.bus: 'session:start', 'question', 'answer', 'session:end', 'session:abandon'.
 */
(function () {
  'use strict';
  const DEFAULT_OPS = ['add', 'sub', 'mul', 'div'];
  const REVIEW_CHANCE = 0.2;

  class Session {
    constructor(mode, setup) {
      this.mode = mode;
      this.setup = Object.assign({}, mode.defaults || {}, setup || {});
      let ops = (this.setup.ops || DEFAULT_OPS).filter((id) => MB.operations.has(id));
      if (!ops.length) ops = DEFAULT_OPS.slice();
      this.ops = ops;
      this.rng = MB.createRng(this.setup.seed);
      this.state = 'ready'; // ready -> playing <-> paused -> over
      this.score = 0;
      this.correct = 0;
      this.wrong = 0;
      this.combo = 0;
      this.bestCombo = 0;
      this.index = 0;
      this.log = [];
      this.fastestMs = null;
      this.goldenHits = 0;
      this.mastered = 0;
      this.levelUps = 0;
      this.penaltyMs = 0;
      this.current = null;
      this.locked = true;
      this.startTime = 0;
      this.endTime = 0;
      this._pausedAt = 0;
      this._pausedTotal = 0;
      this.results = null;
      if (mode.init) mode.init(this);
    }

    get answered() { return this.correct + this.wrong; }
    get usesAdaptive() { return this.setup.difficulty === 'adaptive' && this.mode.adaptive !== false; }
    now() { return performance.now(); }

    /** Active play time in ms (pauses excluded). */
    elapsed(now) {
      if (!this.startTime) return 0;
      if (this.state === 'over') now = this.endTime;
      else if (now === undefined) now = this.now();
      const paused = this.state === 'paused' ? now - this._pausedAt : 0;
      return Math.max(0, now - this.startTime - this._pausedTotal - paused);
    }

    start() {
      this.state = 'playing';
      this.startTime = this.now();
      MB.bus.emit('session:start', this);
      this.advance();
    }

    advance() {
      if (this.state !== 'playing') return null;
      let q = this.mode.nextQuestion ? this.mode.nextQuestion(this) : null;
      if (!q) q = this.defaultQuestion();
      if (q.golden === undefined) q.golden = this.mode.golden !== false && this.rng.chance(MB.scoring.GOLDEN_CHANCE);
      q.shownAt = this.now();
      this.current = q;
      this.index++;
      this.locked = false;
      if (this.mode.onQuestion) this.mode.onQuestion(this, q);
      MB.bus.emit('question', q);
      return q;
    }

    defaultQuestion() {
      const prev = this.current;
      if (this.mode.review !== false && this.rng.chance(REVIEW_CHANCE)) {
        const f = MB.srs.pickWeak(this.rng, this.ops, prev && prev.factKey);
        if (f) return MB.questions.fromFact(f);
      }
      let q = null;
      for (let tries = 0; tries < 6; tries++) {
        const opId = this.rng.pick(this.ops);
        const level = MB.questions.levelFor(opId, this.setup.difficulty, this.rng, this.mode.adaptiveTrack);
        q = MB.questions.make(opId, level, this.rng);
        if (!prev || q.text !== prev.text) break;
      }
      return q;
    }

    /** Submit typed text. Returns the result object, or null if the input was ignored. */
    submit(str) {
      if (this.state !== 'playing' || this.locked || !this.current) return null;
      const s = String(str).trim();
      if (s === '' || s === '-') return null;
      return this._resolve(Number(s) === this.current.answer, s, false);
    }

    /** Multiple-choice answer: pick option `index` of q.choices. */
    choose(index) {
      const q = this.current;
      if (this.state !== 'playing' || this.locked || !q || !q.choices || !q.choices[index]) return null;
      return this._resolve(index === q.correctIndex, q.choices[index].label, false);
    }

    timeout() {
      if (this.state !== 'playing' || this.locked || !this.current) return null;
      return this._resolve(false, '', true);
    }

    _resolve(ok, given, timedOut) {
      const q = this.current;
      const now = this.now();
      const ms = Math.max(0, now - q.shownAt);
      this.locked = true;

      let pts = null;
      if (ok) {
        this.correct++;
        this.combo++;
        if (this.combo > this.bestCombo) this.bestCombo = this.combo;
        pts = MB.scoring.points(q, ms, this.combo);
        this.score += pts.points;
        if (q.golden) this.goldenHits++;
        if (this.fastestMs === null || ms < this.fastestMs) this.fastestMs = ms;
        if (MB.pace) MB.pace.record(q, ms);
      } else {
        this.wrong++;
        this.combo = 0;
      }

      let levelChange = 0;
      if (this.usesAdaptive && !q.fromReview) {
        levelChange = MB.adaptive.record(q.op, ok, ms / q.T, this.mode.adaptiveTrack);
        if (levelChange > 0) this.levelUps++;
      }

      let mastered = false;
      if (this.mode.trackFacts !== false) {
        const r = MB.srs.record(q, ok, ms);
        if (r && r.mastered) { mastered = true; this.mastered++; }
      }

      const result = { q, ok, ms, given, timedOut, points: pts, combo: this.combo, levelChange, mastered };
      this.log.push({
        text: q.text, answer: q.answer, ask: q.ask || null, given, ok, ms, op: q.op, level: q.level,
        points: pts ? pts.points : 0, golden: q.golden, timedOut,
      });
      if (this.mode.onAnswer) this.mode.onAnswer(this, result);
      MB.bus.emit('answer', result);
      if (this.mode.isOver(this, now)) this.end('complete');
      return result;
    }

    tick(now) {
      if (this.state !== 'playing') return;
      if (this.mode.onTick) this.mode.onTick(this, now);
      if (this.state === 'playing' && this.mode.isOver(this, now)) this.end('time');
    }

    pause() {
      if (this.state !== 'playing') return false;
      this._pausedAt = this.now();
      this.state = 'paused';
      return true;
    }

    resume() {
      if (this.state !== 'paused') return;
      const d = this.now() - this._pausedAt;
      this._pausedTotal += d;
      if (this.current) this.current.shownAt += d;
      this._pausedAt = 0;
      this.state = 'playing';
    }

    end(reason) {
      if (this.state === 'over') return this.results;
      if (this.state === 'paused') this.resume();
      this.endTime = this.now();
      this.state = 'over';
      this.locked = true;
      this.results = this.buildResults(reason);
      MB.bus.emit('session:end', this.results);
      return this.results;
    }

    abandon() {
      if (this.state === 'over') return;
      this.state = 'over';
      this.abandoned = true;
      MB.bus.emit('session:abandon', this);
    }

    buildResults(reason) {
      const correctLogs = this.log.filter((l) => l.ok);
      const base = {
        modeId: this.mode.id,
        modeName: this.mode.name,
        setup: this.setup,
        reason,
        score: this.score,
        correct: this.correct,
        wrong: this.wrong,
        answered: this.answered,
        accuracy: this.answered ? this.correct / this.answered : 0,
        avgMs: correctLogs.length ? correctLogs.reduce((a, l) => a + l.ms, 0) / correctLogs.length : null,
        fastestMs: this.fastestMs,
        bestCombo: this.bestCombo,
        goldenHits: this.goldenHits,
        mastered: this.mastered,
        levelUps: this.levelUps,
        durationMs: this.elapsed(),
        log: this.log,
        showScore: this.mode.showScore !== false,
      };
      const r = Object.assign(base, this.mode.results ? this.mode.results(this, base) : {});
      // Only ranked runs earn rank points (see progress/rank.js).
      r.ranked = !!(this.mode.isRanked && this.mode.isRanked(this, r));
      return r;
    }
  }

  MB.Session = Session;
})();
