/*
 * Deployment settings.
 *
 * apiBase: URL of the MathBee Cloudflare Worker (see server/README.md), with no trailing slash.
 *   Set it to '' to switch every online feature off for everyone (the "kill switch"):
 *   the leaderboard, score upload and internet QR transfer are hidden, and MathBee runs
 *   100% offline as before. Offline QR and file transfer keep working either way.
 * siteUrl: public address of the website; used in "receive progress" QR codes.
 */
(function () {
  'use strict';
  MB.CONFIG = {
    apiBase: 'https://mathbee-api.pomeart-pome.workers.dev',
    siteUrl: 'https://pomehead.github.io/mathbee/',
  };
  // Developer override for testing against a local server: localStorage['mathbee.apiBase'].
  try {
    const dev = localStorage.getItem('mathbee.apiBase');
    if (dev !== null) MB.CONFIG.apiBase = dev.replace(/\/+$/, '');
  } catch (e) { /* storage blocked */ }
})();
