/*
 * MathBee core: global namespace, plug-in registries and small DOM/format helpers.
 *
 * Everything in MathBee hangs off the single global `MB`. Classic <script> tags are used
 * (not ES modules) so the app works when MathBee.html is opened straight from disk (file://).
 */
(function (global) {
  'use strict';

  /** A keyed collection that plug-ins (operations, modes, achievements, screens) register into. */
  class Registry {
    constructor(kind, required) {
      this.kind = kind;
      this.required = required || [];
      this._items = new Map();
    }
    register(def) {
      if (!def || typeof def.id !== 'string') throw new Error('[MathBee] ' + this.kind + ' needs a string id');
      for (const key of this.required) {
        if (def[key] === undefined) throw new Error('[MathBee] ' + this.kind + ' "' + def.id + '" is missing "' + key + '"');
      }
      if (this._items.has(def.id)) console.warn('[MathBee] ' + this.kind + ' "' + def.id + '" registered twice; the last one wins');
      if (def.order === undefined) def.order = 100 + this._items.size;
      this._items.set(def.id, def);
      return def;
    }
    get(id) { return this._items.get(id); }
    has(id) { return this._items.has(id); }
    list() { return Array.from(this._items.values()).sort((a, b) => a.order - b.order); }
    ids() { return this.list().map((d) => d.id); }
    get size() { return this._items.size; }
  }

  const reducedMotionQuery = global.matchMedia ? global.matchMedia('(prefers-reduced-motion: reduce)') : null;

  const util = {
    clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); },

    /** Hyperscript-style element builder: h('div', {class: 'x', onclick: fn}, 'text', child). */
    h(tag, attrs) {
      const el = document.createElement(tag);
      if (attrs) {
        for (const key in attrs) {
          const val = attrs[key];
          if (val === null || val === undefined || val === false) continue;
          if (key === 'class') el.className = val;
          else if (key === 'text') el.textContent = val;
          else if (key === 'style' && typeof val === 'object') Object.assign(el.style, val);
          else if (key.startsWith('on') && typeof val === 'function') el.addEventListener(key.slice(2), val);
          else if (val === true) el.setAttribute(key, '');
          else el.setAttribute(key, val);
        }
      }
      for (let i = 2; i < arguments.length; i++) appendChild(el, arguments[i]);
      return el;
    },

    fmtInt(n) { return Math.round(n || 0).toLocaleString(); },
    fmtSec(ms, decimals) {
      if (ms === null || ms === undefined) return '–';
      return (ms / 1000).toFixed(decimals === undefined ? 1 : decimals) + 's';
    },
    fmtClock(ms) {
      const total = Math.ceil(Math.max(0, ms) / 1000);
      const m = Math.floor(total / 60);
      const s = total % 60;
      return m + ':' + (s < 10 ? '0' : '') + s;
    },
    fmtPct(x) { return Math.round((x || 0) * 100) + '%'; },

    /** Superscript digits for exponents, e.g. sup(12) -> '¹²'. */
    sup(n) {
      const map = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
      return String(n).split('').map((c) => map[c] || c).join('');
    },

    reducedMotion() {
      const pref = global.MB && MB.store && MB.store.data ? MB.store.data.settings.motion : 'auto';
      if (pref === 'reduced') return true;
      if (pref === 'full') return false;
      return !!(reducedMotionQuery && reducedMotionQuery.matches);
    },

    /** Web Animations API wrapper (compositor-friendly; skipped under reduced motion). */
    animate(el, keyframes, opts) {
      if (!el || !el.animate || util.reducedMotion()) return null;
      return el.animate(keyframes, opts);
    },
  };

  function appendChild(el, child) {
    if (child === null || child === undefined || child === false) return;
    if (Array.isArray(child)) { child.forEach((c) => appendChild(el, c)); return; }
    el.appendChild(child instanceof Node ? child : document.createTextNode(String(child)));
  }

  const MB = global.MB = {
    Registry,
    util,
    operations: new Registry('operation', ['name', 'symbol', 'generate']),
    modes: new Registry('mode', ['name', 'isOver']),
    achievements: new Registry('achievement', ['name', 'check']),
    screens: new Registry('screen', ['render']),
  };

  MB.app = {}; // filled in by app.js
})(window);
