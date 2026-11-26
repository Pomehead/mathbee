/*
 * Protected progress packages for backup files and QR / internet transfers.
 *
 *   payload  = { app, v, at, device, data: trimmed save }
 *   sealed   = 'MBX1.<z|u>.<iv>.<ciphertext>'   (base64url, AES-GCM-256, deflate-raw if available)
 *
 * AES-GCM is authenticated: changing even one character makes decryption fail, so edited files
 * or QR codes are rejected. Backup files and offline QR use the app key, which ships in the code
 * (it stops casual editing, not a determined programmer). Internet transfers use a fresh random
 * key that only travels inside the QR code, so the relay server never sees the progress.
 *
 * Animated QR: the sealed string is cut into frames 'MB1|<transfer id>|<i>/<n>|<chunk>' that the
 * scanner collects in any order.
 */
(function () {
  'use strict';
  const APP_KEY_MATERIAL = 'MathBee transfer key v1 · 9b2f61d07ce4a835';
  const PREFIX = 'MBX1';
  const FRAME_PREFIX = 'MB1';
  const FRAME_CHUNK = 400;
  const HISTORY_DAYS = 120;
  const MAX_FACTS = 150;

  const te = new TextEncoder();
  const td = new TextDecoder();
  let appKeyPromise = null;

  function subtle() {
    const c = window.crypto;
    if (!c || !c.subtle) throw new Error('This browser cannot encrypt here. Open MathBee over https (the website) or update your browser.');
    return c.subtle;
  }

  function b64url(bytes) {
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function unb64url(str) {
    const s = str.replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(s + '==='.slice((s.length + 3) % 4));
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  async function streamBytes(bytes, transform) {
    const stream = new Blob([bytes]).stream().pipeThrough(transform);
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }
  const canCompress = () => typeof CompressionStream === 'function' && typeof DecompressionStream === 'function';

  function appKey() {
    if (!appKeyPromise) {
      appKeyPromise = subtle().digest('SHA-256', te.encode(APP_KEY_MATERIAL))
        .then((raw) => subtle().importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']));
    }
    return appKeyPromise;
  }
  function importKeyB64(b64) {
    return subtle().importKey('raw', unb64url(b64), 'AES-GCM', false, ['encrypt', 'decrypt']);
  }

  function deviceLabel() {
    const ua = navigator.userAgent || '';
    if (/iPhone/.test(ua)) return 'iPhone';
    if (/iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'iPad';
    if (/Android/.test(ua)) return /Mobile/.test(ua) ? 'Android phone' : 'Android tablet';
    if (/Windows/.test(ua)) return 'Windows PC';
    if (/Macintosh/.test(ua)) return 'Mac';
    if (/CrOS/.test(ua)) return 'Chromebook';
    if (/Linux/.test(ua)) return 'Linux PC';
    return 'another device';
  }

  /** Copy of the save, slimmed for transfer: recent history and the weakest facts only. */
  function trimmedSave(data) {
    const copy = JSON.parse(JSON.stringify(data));
    const days = Object.keys(copy.history || {}).sort();
    days.slice(0, Math.max(0, days.length - HISTORY_DAYS)).forEach((k) => delete copy.history[k]);
    const facts = copy.facts || {};
    const keys = Object.keys(facts).sort((a, b) => facts[a].box - facts[b].box || facts[b].wrong - facts[a].wrong);
    keys.slice(MAX_FACTS).forEach((k) => delete facts[k]);
    return copy;
  }

  const secure = MB.secure = {
    FRAME_PREFIX,

    available() { return !!(window.crypto && window.crypto.subtle); },
    randomKeyB64() { const a = new Uint8Array(32); crypto.getRandomValues(a); return b64url(a); },
    b64url, unb64url, deviceLabel, trimmedSave,

    buildPayload() {
      MB.store.flush();
      return { app: 'MathBee', v: MB.VERSION, at: new Date().toISOString(), device: deviceLabel(), data: trimmedSave(MB.store.data) };
    },

    /** Encrypt a payload object into a sealed string. keyB64 omitted = app key. */
    async seal(payload, keyB64) {
      let bytes = te.encode(JSON.stringify(payload));
      let flag = 'u';
      if (canCompress()) { bytes = await streamBytes(bytes, new CompressionStream('deflate-raw')); flag = 'z'; }
      const key = keyB64 ? await importKeyB64(keyB64) : await appKey();
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const ct = new Uint8Array(await subtle().encrypt({ name: 'AES-GCM', iv, additionalData: te.encode(PREFIX + flag) }, key, bytes));
      return [PREFIX, flag, b64url(iv), b64url(ct)].join('.');
    },

    /** Decrypt and validate a sealed string. Throws a friendly error if edited or damaged. */
    async open(sealed, keyB64) {
      const parts = String(sealed).trim().split('.');
      if (parts.length !== 4 || parts[0] !== PREFIX) throw new Error('This is not a MathBee progress package.');
      const flag = parts[1];
      let bytes;
      try {
        const key = keyB64 ? await importKeyB64(keyB64) : await appKey();
        bytes = new Uint8Array(await subtle().decrypt(
          { name: 'AES-GCM', iv: unb64url(parts[2]), additionalData: te.encode(PREFIX + flag) }, key, unb64url(parts[3])));
      } catch (e) {
        throw new Error('This progress data was changed or damaged, so it can\'t be loaded.');
      }
      if (flag === 'z') {
        if (!canCompress()) throw new Error('This browser is too old to open this package. Please update it.');
        bytes = await streamBytes(bytes, new DecompressionStream('deflate-raw'));
      }
      const payload = JSON.parse(td.decode(bytes));
      if (!payload || payload.app !== 'MathBee' || !payload.data || !payload.data.profile) throw new Error('This is not MathBee progress.');
      return payload;
    },

    /** Backup file (.mathbee). */
    async exportFile() {
      const sealed = await secure.seal(secure.buildPayload());
      return new Blob([JSON.stringify({ app: 'MathBee', format: 2, v: MB.VERSION, blob: sealed })], { type: 'application/octet-stream' });
    },

    /** Read a backup file's text. Returns { kind: 'secure', payload } or { kind: 'legacy', obj } (v1.2 JSON). */
    async readFile(text) {
      let obj;
      try { obj = JSON.parse(text); } catch (e) { throw new Error('This file is not a MathBee backup.'); }
      if (obj && obj.app === 'MathBee' && obj.format === 2 && typeof obj.blob === 'string') {
        return { kind: 'secure', payload: await secure.open(obj.blob) };
      }
      if (obj && obj.app === 'MathBee' && obj.data && obj.data.profile) return { kind: 'legacy', obj };
      throw new Error('This file is not a MathBee backup.');
    },

    /** Cut a sealed string into animated-QR frames. */
    toFrames(sealed, chunk) {
      chunk = chunk || FRAME_CHUNK;
      const id = secure.randomKeyB64().slice(0, 6);
      const n = Math.ceil(sealed.length / chunk);
      const frames = [];
      for (let i = 0; i < n; i++) frames.push([FRAME_PREFIX, id, (i + 1) + '/' + n, sealed.slice(i * chunk, (i + 1) * chunk)].join('|'));
      return frames;
    },

    /** Collects frames (any order, duplicates ignored) until the sealed string is complete. */
    assembler() {
      let id = null;
      let total = 0;
      let parts = [];
      let got = 0;
      return {
        get got() { return got; },
        get total() { return total; },
        /** Returns 'new' | 'dup' | 'ignored' | 'restart' | 'complete'. */
        add(text) {
          const m = /^MB1\|([A-Za-z0-9_-]{6})\|(\d+)\/(\d+)\|([A-Za-z0-9._-]*)$/.exec(String(text).trim());
          if (!m) return 'ignored';
          const fid = m[1], i = +m[2], n = +m[3];
          if (!n || i < 1 || i > n || n > 500) return 'ignored';
          let status = 'new';
          if (fid !== id) { status = id === null ? 'new' : 'restart'; id = fid; total = n; parts = new Array(n); got = 0; }
          if (parts[i - 1] !== undefined) return 'dup';
          parts[i - 1] = m[4];
          got++;
          return got === total ? 'complete' : status;
        },
        result() { return got === total && total ? parts.join('') : null; },
      };
    },
  };
})();
