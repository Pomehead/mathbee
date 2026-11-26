/*
 * Online features: leaderboard sync and the internet transfer relay.
 *
 * Rules:
 *   - Nothing is ever sent unless MB.CONFIG.apiBase is set (kill switch), the player has turned
 *     online mode on, and (for scores) has joined the leaderboard.
 *   - Requests time out after 6 s and never block play. A failed sync sets `pending`; because
 *     rank points are a running total, the next successful sync catches up automatically.
 *   - The last leaderboard received is cached in the save and shown when offline.
 *   - Saves flagged as edited (see storage.js) are never submitted.
 * Only the player id, secret key (to prove it's you), username and rank points are sent.
 */
(function () {
  'use strict';
  const TIMEOUT_MS = 6000;
  const NAME_RE = /^[A-Za-z0-9 _-]{3,16}$/;
  const BLOCKED = ['fuck', 'shit', 'bitch', 'cunt', 'nigg', 'fagg', 'whore', 'slut', 'nazi', 'hitler', 'porn', 'retard', 'pussy', 'penis', 'vagina', 'rapist'];

  const D = () => MB.store.data;
  let retryTimer = 0;
  let inflight = null;

  async function api(method, path, body) {
    const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), TIMEOUT_MS) : 0;
    try {
      const res = await fetch(MB.CONFIG.apiBase + path, {
        method,
        headers: body ? { 'Content-Type': 'application/json' } : undefined,
        body: body ? JSON.stringify(body) : undefined,
        signal: ctrl ? ctrl.signal : undefined,
        cache: 'no-store',
      });
      let data = null;
      try { data = await res.json(); } catch (e) { data = null; }
      if (!res.ok) {
        const err = new Error((data && data.error) || ('Server error ' + res.status));
        err.status = res.status;
        err.data = data;
        throw err;
      }
      return data;
    } catch (e) {
      if (e.name === 'AbortError' || e instanceof TypeError) {
        const err = new Error('No connection to the leaderboard server.');
        err.offline = true;
        throw err;
      }
      throw e;
    } finally { if (timer) clearTimeout(timer); }
  }

  const online = MB.online = {
    status: 'idle', // idle | syncing | ok | offline | error

    configured() { return !!MB.CONFIG.apiBase; },
    enabled() { return online.configured() && !!D().online.enabled; },
    joined() { return !!D().online.joined; },
    /** May this save send scores? Returns null if yes, or the reason why not. */
    blocker() {
      if (!online.configured()) return 'Online features are not available in this version.';
      if (!D().online.enabled) return 'Offline mode is on.';
      if (!D().online.joined) return 'You have not joined the leaderboard.';
      if (D().profile.flagged) return D().profile.flagged === 'unprotected-backup'
        ? 'This progress was restored from an old unprotected backup, so it can\'t join the leaderboard.'
        : 'This save was changed outside MathBee, so it can\'t join the leaderboard.';
      return null;
    },
    displayName(name) { return name ? name : 'No name'; },

    /** Same rules as the server. Returns { name } (null = "No name") or { error }. */
    validateName(raw) {
      const name = String(raw || '').replace(/\s+/g, ' ').trim();
      if (!name) return { name: null };
      if (!NAME_RE.test(name)) return { error: 'Use 3-16 letters, digits, spaces, _ or -.' };
      const flat = name.toLowerCase().replace(/[0@]/g, 'o').replace(/1/g, 'i').replace(/3/g, 'e').replace(/4/g, 'a')
        .replace(/5/g, 's').replace(/7/g, 't').replace(/[^a-z]/g, '');
      if (BLOCKED.some((w) => flat.includes(w))) return { error: 'Please choose a different username.' };
      return { name };
    },

    setStatus(s, message) {
      online.status = s;
      MB.bus.emit('online:status', { status: s, message });
    },

    storeBoard(res) {
      const o = D().online;
      o.board = { allTime: res.allTime || [], weekly: res.weekly || [], week: res.week || null, fetchedAt: Date.now() };
      if (res.me !== undefined) o.me = res.me;
      MB.store.save();
    },

    /** Send the current rank points; resolves with the server response or null. Never throws. */
    submit() {
      if (online.blocker()) return Promise.resolve(null);
      if (inflight) return inflight;
      const d = D();
      online.setStatus('syncing');
      inflight = api('POST', '/api/submit', {
        id: d.profile.playerId, key: d.profile.playerKey, name: d.profile.username || null,
        rp: Math.floor(d.profile.rankPoints || 0), v: MB.VERSION,
      }).then((res) => {
        res.prevMe = d.online.me;
        d.online.pending = false;
        d.online.lastSync = Date.now();
        d.online.lastError = null;
        online.storeBoard(res);
        online.setStatus('ok');
        MB.bus.emit('online:update', res);
        return res;
      }).catch((err) => {
        d.online.pending = true;
        d.online.lastError = err.message;
        MB.store.save();
        online.setStatus(err.offline ? 'offline' : 'error', err.message);
        if (err.status === 429 && err.data && err.data.retryAfter) online.retryIn(err.data.retryAfter * 1000 + 500);
        if (err.status === 403) d.online.lastError = 'The server did not recognise this player. Rejoin from the leaderboard.';
        return null;
      }).finally(() => { inflight = null; });
      return inflight;
    },

    retryIn(ms) {
      clearTimeout(retryTimer);
      retryTimer = setTimeout(() => { if (D().online.pending) online.submit(); }, ms);
    },

    /** Refresh the cached boards without submitting. Never throws. */
    refresh() {
      if (!online.enabled()) return Promise.resolve(null);
      const d = D();
      online.setStatus('syncing');
      const q = d.online.joined ? '?id=' + encodeURIComponent(d.profile.playerId) : '';
      return api('GET', '/api/leaderboard' + q).then((res) => {
        online.storeBoard(res);
        online.setStatus('ok');
        MB.bus.emit('online:update', res);
        return res;
      }).catch((err) => { online.setStatus(err.offline ? 'offline' : 'error', err.message); return null; });
    },

    /** Turn online mode on, set the username and send the first score. */
    async join(rawName) {
      const v = online.validateName(rawName);
      if (v.error) throw new Error(v.error);
      const d = D();
      d.profile.username = v.name || '';
      d.online.enabled = true;
      d.online.joined = true;
      d.online.joinedAt = d.online.joinedAt || Date.now();
      d.online.pending = true;
      MB.store.flush();
      return online.submit();
    },

    setEnabled(on) {
      D().online.enabled = !!on;
      MB.store.flush();
      if (on) { if (D().online.pending || online.joined()) online.submit(); else online.refresh(); }
      MB.bus.emit('online:status', { status: on ? 'idle' : 'off' });
    },

    /** Change the username locally and, when possible, on the leaderboard. */
    async rename(rawName) {
      const v = online.validateName(rawName);
      if (v.error) throw new Error(v.error);
      D().profile.username = v.name || '';
      MB.store.flush();
      if (online.blocker()) return { local: true };
      const d = D();
      try {
        await api('POST', '/api/name', { id: d.profile.playerId, key: d.profile.playerKey, name: v.name });
        online.refresh();
        return { ok: true };
      } catch (err) {
        if (err.status === 404) { online.submit(); return { ok: true }; }
        d.online.pending = true;
        MB.store.save();
        return { local: true, error: err.message };
      }
    },

    /** Remove this player from the leaderboard and switch online mode off. */
    async leave() {
      const d = D();
      if (online.configured() && d.online.joined) {
        await api('POST', '/api/leave', { id: d.profile.playerId, key: d.profile.playerKey });
      }
      d.online.joined = false;
      d.online.enabled = false;
      d.online.pending = false;
      d.online.me = null;
      MB.store.flush();
      MB.bus.emit('online:status', { status: 'off' });
    },

    // ---- internet transfer relay (end-to-end encrypted; the key is never sent) ----
    relayAvailable() { return online.enabled(); },
    relaySend(id, sealed) { return api('PUT', '/api/relay/' + encodeURIComponent(id), { blob: sealed }); },
    /** One poll: resolves the sealed string, or null if nothing has arrived yet. */
    relayCheck(id) {
      return api('GET', '/api/relay/' + encodeURIComponent(id)).then((r) => r.blob).catch((err) => {
        if (err.status === 404) return null;
        throw err;
      });
    },

    /** Boot: catch up a pending sync or refresh the cached board quietly. */
    init() {
      if (!online.enabled()) return;
      if (D().online.joined && (D().online.pending || !D().online.lastSync)) online.submit();
      else online.refresh();
    },
  };

  // After every finished game (stats.js has already updated rank points).
  MB.bus.on('session:end', (r) => {
    if (online.blocker()) { r.onlineNote = null; return; }
    r.onlineSync = online.submit();
  });
  window.addEventListener('online', () => { if (online.enabled() && D().online.pending) online.submit(); });
})();
