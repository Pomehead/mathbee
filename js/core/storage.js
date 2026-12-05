/*
 * Persistence: one JSON document in localStorage. Writes are debounced and flushed when
 * the page is hidden. `schemaVersion` + MIGRATIONS let newer versions upgrade old saves.
 *
 * Since v1.3.0 the save lives under 'mathbee.v3' together with a seal
 * (HMAC-SHA256 of the exact stored text, key 'mathbee.v3.seal'):
 *   - Saves from v1.0-v1.2 ('mathbee.save') are migrated on first load. The old key is left
 *     untouched as a backup and is only removed by "Reset all progress".
 *   - If the stored text no longer matches its seal (edited by hand or with dev tools), the
 *     game still plays normally but the profile is flagged and kept off the leaderboard.
 *   - An unreadable save is copied to 'mathbee.corrupt.<time>' instead of being lost.
 * The seal key ships in the code: this stops casual edits, not a determined programmer.
 */
(function () {
  'use strict';
  const KEY = 'mathbee.v3';
  const SEAL_KEY = 'mathbee.v3.seal';
  const LEGACY_KEY = 'mathbee.save';
  const SEAL_SECRET = 'MathBee save seal v1 · 5d0c4a7e91f3b26c';
  const SCHEMA = 4;
  const DEBOUNCE_MS = 500;

  function newIdentity() {
    return { playerId: MB.randomHex(8), playerKey: MB.randomHex(32) };
  }

  /** Each entry upgrades a save from version N-1 to N. Migrations only add or convert, never drop progress. */
  const MIGRATIONS = {
    // v1.1.0: XP levels replaced by the ranked ladder; points already earned carry over as rank points.
    2: (s) => {
      s.profile = s.profile || {};
      s.profile.rankPoints = s.profile.points || 0;
      delete s.profile.xp;
      return s;
    },
    // v1.3.0: player identity for the leaderboard and transfers. Nothing existing is changed.
    3: (s) => {
      s.profile = s.profile || {};
      if (!s.profile.playerId || !s.profile.playerKey) Object.assign(s.profile, newIdentity());
      if (typeof s.profile.username !== 'string') s.profile.username = '';
      return s;
    },
    // v1.5.0: the ladder above Diamond became steeper. Players who had already earned Savvy or
    // higher keep that rank as a floor (shown until their RP passes it). RP are not changed.
    4: (s) => {
      s.profile = s.profile || {};
      const rp = s.profile.rankPoints || 0;
      const legacy = [['Savvy', 340000], ['Whiz', 500000], ['Genius', 750000], ['Ascendant I', 1100000]];
      let floor = null;
      for (const [name, min] of legacy) if (rp >= min) floor = name;
      if (floor && !s.profile.rankFloor) s.profile.rankFloor = floor;
      return s;
    },
  };

  function defaults() {
    const id = newIdentity();
    return {
      schemaVersion: SCHEMA,
      createdAt: Date.now(),
      lastSeenVersion: null,
      settings: { sound: true, autoSubmit: true, keypad: 'auto', theme: 'auto', motion: 'auto', dailyGoal: 30 },
      lastMode: 'timeAttack',
      setups: {},
      profile: {
        playerId: id.playerId, playerKey: id.playerKey, username: '', flagged: null, rankFloor: null,
        rankPoints: 0, sessions: 0, correct: 0, answered: 0, points: 0, bestCombo: 0, fastestMs: null, mastered: 0, goldens: 0,
      },
      online: {
        enabled: false, joined: false, joinedAt: null, lastSync: null, pending: false, lastError: null,
        board: { allTime: [], weekly: [], week: null, fetchedAt: null }, me: null, seenBoard: false,
      },
      streak: { current: 0, best: 0, lastDate: null, freezes: 0, frozen: [] },
      history: {},   // 'YYYY-MM-DD' -> { c: correct, p: points, s: sessions }
      adaptive: {},  // opId (or track:opId) -> level
      opStats: {},   // opId -> { n, c, ms }
      facts: {},     // weak facts only (see srs.js)
      pbs: {},       // pbKey -> { v, disp, label, date }
      achievements: {}, // id -> date unlocked
      daily: {},     // 'YYYY-MM-DD' -> official Daily Challenge score
      hive: {},      // Honeycomb: setup key -> { bestMs, medal }
      pace: {},      // 'op:level' -> { ms, n } running average of correct typed answers
      secrets: {},   // easter eggs found, e.g. { mythical: true }
      extras: {},    // optional game modes: { electricalUnlocked, electricalEnabled }
      electrical: { diff: 'easy', plays: 0, bests: {}, learn: {} }, // resistor trainer (practice only)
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

  /** Bring any save object (from storage, a backup or a transfer) up to the current format. */
  function upgrade(obj) {
    return fill(defaults(), migrate(JSON.parse(JSON.stringify(obj))));
  }

  function seal(text) { return MB.hmacSha256(SEAL_SECRET, text); }

  let timer = 0;

  const store = MB.store = {
    KEY, SEAL_KEY, LEGACY_KEY, SCHEMA,
    data: defaults(),
    available: true,
    /** 'new' | 'ok' | 'unsealed' (older version, trusted) | 'modified' | 'unreadable' */
    integrity: 'new',

    load() {
      let raw = null;
      let sealed = null;
      let legacy = false;
      try {
        raw = localStorage.getItem(KEY);
        sealed = localStorage.getItem(SEAL_KEY);
        if (raw === null) {
          raw = localStorage.getItem(LEGACY_KEY);
          legacy = raw !== null;
        }
      } catch (e) { store.available = false; }

      store.integrity = 'new';
      store.data = defaults();
      if (raw) {
        let parsed = null;
        try { parsed = JSON.parse(raw); } catch (e) { parsed = null; }
        if (!isPlain(parsed)) {
          console.warn('[MathBee] save was unreadable; a copy was kept and a fresh save started');
          try { localStorage.setItem('mathbee.corrupt.' + Date.now(), raw); } catch (e) { /* full */ }
          store.integrity = 'unreadable';
          return store.data;
        }
        if (legacy || sealed === null) store.integrity = 'unsealed';
        else store.integrity = seal(raw) === sealed ? 'ok' : 'modified';
        store.data = upgrade(parsed);
        if (store.integrity === 'modified' && !store.data.profile.flagged) store.data.profile.flagged = 'edited';
        if (legacy) store.flush(); // write the v3 copy now; the old key stays as a backup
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
      try {
        const text = JSON.stringify(store.data);
        localStorage.setItem(KEY, text);
        localStorage.setItem(SEAL_KEY, seal(text));
      } catch (e) { store.available = false; console.warn('[MathBee] could not save progress', e); }
    },

    /** Delete all progress on this device, including the pre-1.3 backup copy. New identity. */
    reset() {
      store.data = defaults();
      try {
        localStorage.removeItem(LEGACY_KEY);
        for (let i = localStorage.length - 1; i >= 0; i--) {
          const k = localStorage.key(i);
          if (k && k.indexOf('mathbee.corrupt.') === 0) localStorage.removeItem(k);
        }
      } catch (e) { /* ignore */ }
      store.flush();
    },

    /** Replace progress with a verified (decrypted) save object from a backup or transfer. */
    replaceData(obj) {
      if (!isPlain(obj) || !isPlain(obj.profile)) throw new Error('This is not MathBee progress.');
      if ((obj.schemaVersion || 1) > SCHEMA) throw new Error('This progress comes from a newer version of MathBee. Update MathBee first.');
      store.data = upgrade(obj);
      store.flush();
    },

    /**
     * Import an old unprotected v1.2 JSON backup. It loads normally, but because a plain
     * file could have been edited, the profile is kept off the leaderboard.
     */
    importBackup(obj) {
      if (!isPlain(obj) || obj.app !== 'MathBee' || !isPlain(obj.data) || !isPlain(obj.data.profile)) {
        throw new Error('This file is not a MathBee progress backup.');
      }
      store.replaceData(obj.data);
      store.data.profile.flagged = store.data.profile.flagged || 'unprotected-backup';
      store.flush();
    },

    defaults,
    upgrade,
    seal,
  };

  document.addEventListener('visibilitychange', () => { if (document.hidden) store.flush(); });
  window.addEventListener('pagehide', () => store.flush());
})();
