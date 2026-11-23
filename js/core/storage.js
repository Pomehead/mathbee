/*
 * Persistence: one JSON document in localStorage. Writes are debounced and flushed when
 * the page is hidden. `schemaVersion` + MIGRATIONS let future versions upgrade old saves.
 */
(function () {
  'use strict';
  const KEY = 'mathbee.save';
  const SCHEMA = 2;
  const DEBOUNCE_MS = 500;

  /** Each entry upgrades a save from version N-1 to N. */
  const MIGRATIONS = {
    // v1.1.0: XP levels replaced by the ranked ladder; points already earned carry over as rank points.
    2: (s) => {
      s.profile = s.profile || {};
      s.profile.rankPoints = s.profile.points || 0;
      delete s.profile.xp;
      return s;
    },
  };

  function defaults() {
    return {
      schemaVersion: SCHEMA,
      createdAt: Date.now(),
      lastSeenVersion: null,
      settings: { sound: true, autoSubmit: true, keypad: 'auto', theme: 'auto', motion: 'auto', dailyGoal: 30 },
      lastMode: 'timeAttack',
      setups: {},
      profile: { rankPoints: 0, sessions: 0, correct: 0, answered: 0, points: 0, bestCombo: 0, fastestMs: null, mastered: 0, goldens: 0 },
      streak: { current: 0, best: 0, lastDate: null, freezes: 0, frozen: [] },
      history: {},   // 'YYYY-MM-DD' -> { c: correct, p: points, s: sessions }
      adaptive: {},  // opId -> level
      opStats: {},   // opId -> { n, c, ms }
      facts: {},     // weak facts only (see srs.js)
      pbs: {},       // pbKey -> { v, disp, label, date }
      achievements: {}, // id -> date unlocked
      daily: {},     // 'YYYY-MM-DD' -> official Daily Challenge score
    };
  }

  function isPlain(o) { return o !== null && typeof o === 'object' && !Array.isArray(o); }

  /** Fill in anything missing from `loaded` using `def`, keeping unknown keys. */
  function fill(def, loaded) {
    if (!isPlain(loaded)) return def;
    for (const k in def) {
      if (!(k in loaded)) loaded[k] = def[k];
      else if (isPlain(def[k]) && isPlain(loaded[k])) fill(def[k], loaded[k]);
    }
    return loaded;
  }

  function migrate(data) {
    let v = data.schemaVersion || 1;
    while (v < SCHEMA) {
      v++;
      if (MIGRATIONS[v]) data = MIGRATIONS[v](data);
      data.schemaVersion = v;
    }
    return data;
  }

  let timer = 0;

  const store = MB.store = {
    KEY,
    data: defaults(),
    available: true,

    load() {
      let raw = null;
      try { raw = localStorage.getItem(KEY); } catch (e) { store.available = false; }
      if (raw) {
        try { store.data = fill(defaults(), migrate(JSON.parse(raw))); }
        catch (e) { console.warn('[MathBee] save was unreadable, starting fresh', e); store.data = defaults(); }
      } else {
        store.data = defaults();
      }
      return store.data;
    },

    /** Schedule a debounced write. */
    save() {
      if (timer) return;
      timer = setTimeout(store.flush, DEBOUNCE_MS);
    },

    flush() {
      if (timer) { clearTimeout(timer); timer = 0; }
      if (!store.available) return;
      try { localStorage.setItem(KEY, JSON.stringify(store.data)); }
      catch (e) { store.available = false; console.warn('[MathBee] could not save progress', e); }
    },

    reset() {
      store.data = defaults();
      store.flush();
    },

    /** Backup file contents for the current progress. */
    exportBlob() {
      const payload = { app: 'MathBee', version: MB.VERSION, exportedAt: new Date().toISOString(), data: store.data };
      return new Blob([JSON.stringify(payload, null, 1)], { type: 'application/json' });
    },

    /** Replace progress with a backup (parsed JSON). Throws if it is not a MathBee backup. */
    importBackup(obj) {
      if (!isPlain(obj) || obj.app !== 'MathBee' || !isPlain(obj.data) || !isPlain(obj.data.profile)) {
        throw new Error('This file is not a MathBee progress backup.');
      }
      if ((obj.data.schemaVersion || 1) > SCHEMA) {
        throw new Error('This backup comes from a newer version of MathBee. Update MathBee first.');
      }
      store.data = fill(defaults(), migrate(JSON.parse(JSON.stringify(obj.data))));
      store.flush();
    },

    defaults,
  };

  document.addEventListener('visibilitychange', () => { if (document.hidden) store.flush(); });
  window.addEventListener('pagehide', () => store.flush());
})();
