/* Local-calendar date helpers. Dates are stored as 'YYYY-MM-DD' keys in the player's local time. */
(function () {
  'use strict';
  const DAY = 86400000;

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function toUtc(key) {
    const p = key.split('-');
    return Date.UTC(+p[0], +p[1] - 1, +p[2]);
  }
  function fromUtc(ms) {
    const d = new Date(ms);
    return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
  }

  MB.time = {
    dateKey(d) {
      d = d || new Date();
      return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
    },
    today() { return MB.time.dateKey(new Date()); },
    /** Whole days from key a to key b (b - a). DST-safe because both are mapped to UTC midnight. */
    daysBetween(a, b) { return Math.round((toUtc(b) - toUtc(a)) / DAY); },
    addDays(key, n) { return fromUtc(toUtc(key) + n * DAY); },
    weekday(key) { return new Date(toUtc(key)).getUTCDay(); },
  };
})();
