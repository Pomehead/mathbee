/*
 * Synthesised sound effects (Web Audio, no audio files). The "correct" chime climbs a
 * pentatonic scale as the combo grows, which makes streaks feel like they are building.
 */
(function () {
  'use strict';
  let ctx = null;
  let master = null;
  const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
  const C5 = 523.25;

  function ensure() {
    if (!MB.store.data.settings.sound) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.12;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, start, dur, type, vol) {
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime + (start || 0);
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.8, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g);
    g.connect(master);
    o.start(t0);
    o.stop(t0 + dur + 0.03);
  }
  const note = (semi) => C5 * Math.pow(2, semi / 12);

  MB.audio = {
    unlock() { ensure(); },
    correct(combo, golden) {
      const f = note(SCALE[Math.min(Math.max(combo - 1, 0), SCALE.length - 1)]);
      tone(f, 0, 0.13, 'triangle', 0.8);
      if (golden) { tone(f * 1.5, 0.05, 0.2, 'sine', 0.6); tone(f * 2, 0.1, 0.25, 'sine', 0.4); }
    },
    wrong() { tone(220, 0, 0.16, 'sine', 0.6); tone(174.6, 0.08, 0.22, 'sine', 0.5); },
    milestone() { [0, 4, 7, 12].forEach((s, i) => tone(note(s), i * 0.06, 0.18, 'triangle', 0.6)); },
    count() { tone(660, 0, 0.08, 'sine', 0.5); },
    go() { tone(880, 0, 0.18, 'triangle', 0.7); },
    finish() { [0, 4, 7].forEach((s, i) => tone(note(s - 12), i * 0.09, 0.25, 'triangle', 0.5)); },
    fanfare() { [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => tone(note(s), i * 0.07, 0.22, 'triangle', 0.55)); },
  };
})();
