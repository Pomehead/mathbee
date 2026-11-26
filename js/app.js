/* Boot: load the save, apply settings, update the streak, show the home screen. */
(function () {
  'use strict';

  MB.app.applyTheme = function () {
    const t = MB.store.data.settings.theme;
    if (t === 'light' || t === 'dark') document.documentElement.setAttribute('data-theme', t);
    else document.documentElement.removeAttribute('data-theme');
  };

  /** Start a mode with a setup and remember it for Quick Play. */
  MB.app.play = function (modeId, setup) {
    const d = MB.store.data;
    d.lastMode = modeId;
    d.setups[modeId] = Object.assign({}, setup, { ops: (setup.ops || []).slice() });
    MB.store.save();
    MB.audio.unlock(); // browsers only allow audio after a user gesture
    MB.router.go('play', { modeId, setup: d.setups[modeId] });
  };

  /** Open a mode's setup screen, or start it straight away if it has no options. */
  MB.app.openMode = function (modeId) {
    const mode = MB.modes.get(modeId);
    if (mode.options && mode.options.length) MB.router.go('setup', { modeId });
    else MB.app.play(modeId, Object.assign({}, mode.defaults));
  };

  function boot() {
    const d = MB.store.load();
    MB.app.applyTheme();
    MB.router.init(document.getElementById('app'));

    const today = MB.time.today();
    const sr = MB.streak.refresh(d.streak, today);
    MB.store.save();

    // Opened from a "receive progress" QR code scanned with a phone camera app.
    const rx = /[#&]rx=([^&]+)/.exec(location.hash);
    if (rx) {
      try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* file:// */ }
      MB.router.go('transfer', { tab: 'qr', rx: rx[1] });
    } else {
      MB.router.go('home');
    }

    if (rx) { /* transfer screen shows its own prompt */ }
    else if (!d.lastSeenVersion) MB.app.welcome();
    else if (d.lastSeenVersion !== MB.VERSION) MB.app.whatsNew();
    d.lastSeenVersion = MB.VERSION;
    MB.store.save();

    if (sr.usedFreezes) MB.ui.toast('A streak freeze covered ' + sr.usedFreezes + ' missed day' + (sr.usedFreezes > 1 ? 's' : '') + '. Your streak is safe!', { icon: '❄️', ms: 5000 });
    else if (sr.broke) MB.ui.toast('Your ' + sr.lost + '-day streak ended. Start a new one today!', { icon: '🌱', ms: 5000 });
    if (MB.store.integrity === 'unreadable') MB.ui.toast('Your saved progress could not be read. A copy was kept; please contact the developer.', { icon: '⚠️', ms: 8000 });
    MB.online.init();
    if (!MB.store.available) MB.ui.toast('Storage is blocked, so progress will not be saved.', { icon: '⚠️', ms: 6000 });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
