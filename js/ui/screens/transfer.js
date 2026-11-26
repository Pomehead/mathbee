/*
 * Transfer / Load progress.
 *   File tab: export a protected .mathbee backup, or load one (old v1.2 .json backups too).
 *   QR tab:
 *     Transfer FROM this device:  Show QR (animated, offline)  |  Scan QR (other device shows a code; via internet)
 *     Transfer TO this device:    Scan QR (animated, offline)   |  Show QR (other device scans it; via internet)
 * Internet transfers are end-to-end encrypted: the key is only inside the QR code.
 */
(function () {
  'use strict';
  const { h, fmtInt } = MB.util;
  const FRAME_MS = 250;
  const RELAY_POLL_MS = 2000;
  const RELAY_WAIT_MS = 10 * 60 * 1000;
  const RX_RE = /#rx=([A-Za-z0-9_-]{16,40})\.([A-Za-z0-9_-]{43})/;

  let active = null; // cleanup for the running flow (camera, timers, wake lock)

  function stopActive() { if (active) { try { active(); } catch (e) { /* ignore */ } active = null; } }

  function rankText(data) {
    const ri = MB.rank.info((data.profile && data.profile.rankPoints) || 0);
    return ri.rank.name + ' · ' + fmtInt(ri.rp) + ' RP';
  }

  /** Ask before replacing this device's progress with `payload`. */
  function confirmImport(payload) {
    const d = payload.data;
    const when = payload.at ? new Date(payload.at).toLocaleString() : 'unknown time';
    MB.ui.modal({
      title: 'Load this progress?',
      body: h('div', { class: 'import-summary' },
        h('p', null, h('strong', null, rankText(d))),
        h('p', { class: 'muted tiny' }, 'From ' + (payload.device || 'another device') + ' · saved ' + when + ' · ' +
          fmtInt((d.profile && d.profile.sessions) || 0) + ' sessions · best streak ' + ((d.streak && d.streak.best) || 0) + ' days'),
        h('p', null, 'This replaces the progress on this device (currently ' + rankText(MB.store.data) + '). Tip: export a backup first if you might want it back.')),
      actions: [
        { label: 'Cancel', kind: 'ghost' },
        {
          label: 'Load progress', kind: 'primary',
          onClick: () => {
            try {
              MB.store.replaceData(d);
              MB.adaptive.resetWindows();
              MB.app.applyTheme();
              stopActive();
              MB.router.go('home');
              MB.ui.toast('Progress loaded: ' + rankText(MB.store.data), { icon: '✅', ms: 4000 });
            } catch (err) { MB.ui.toast(err.message, { icon: '⚠️', ms: 5000 }); }
          },
        },
      ],
    });
  }

  /** Internet transfers: online mode on, or an explicit one-off OK. */
  function withInternet(go) {
    if (!MB.online.configured()) { MB.ui.toast('Internet transfer isn\'t available in this version. Use the other QR option or a file.', { icon: 'ℹ️', ms: 5000 }); return; }
    if (MB.online.enabled()) { go(); return; }
    MB.ui.modal({
      title: 'Use the internet for this transfer?',
      body: h('p', null, 'Offline mode is on. This transfer goes through the MathBee server once. It is encrypted end to end, the server can\'t read it, and it is deleted after delivery or 10 minutes.'),
      actions: [{ label: 'Cancel', kind: 'ghost' }, { label: 'Continue', kind: 'primary', onClick: () => { go(); } }],
    });
  }

  // ---------------------------------------------------------------- flows
  function panel(stage, title, ...children) {
    stopActive();
    stage.replaceChildren(h('section', { class: 'card transfer-stage' },
      h('div', { class: 'stage-head' }, h('h3', null, title),
        h('button', { type: 'button', class: 'btn ghost small', onclick: () => { stopActive(); stage.replaceChildren(); } }, 'Close ✕')),
      children));
    stage.scrollIntoView({ block: 'start', behavior: MB.util.reducedMotion() ? 'auto' : 'smooth' });
  }

  async function sendShow(stage) {
    const canvas = h('canvas', { class: 'qr-canvas', 'aria-label': 'Animated QR code with your progress' });
    const counter = h('p', { class: 'muted tiny qr-counter' }, 'Preparing…');
    panel(stage, 'Show this to the other device',
      h('p', { class: 'muted' }, 'On the other device: Settings → Transfer / Load progress → QR → Transfer to this device → Scan QR. Keep both screens steady; the code changes 4 times a second.'),
      h('p', null, 'Sending: ', h('strong', null, rankText(MB.store.data))),
      h('div', { class: 'qr-wrap' }, canvas), counter,
      h('p', { class: 'tiny muted' }, 'Tip: turn screen brightness up. Works without internet.'));
    try {
      const frames = MB.secure.toFrames(await MB.secure.seal(MB.secure.buildPayload()));
      let i = 0;
      const size = Math.min(420, Math.max(240, stage.clientWidth - 48));
      const tick = async () => { await MB.qr.draw(canvas, frames[i], size); counter.textContent = 'Part ' + (i + 1) + ' of ' + frames.length + ' · looping'; i = (i + 1) % frames.length; };
      await tick();
      const timer = setInterval(tick, FRAME_MS);
      const release = await MB.qr.keepAwake();
      active = () => { clearInterval(timer); release(); };
    } catch (err) { counter.textContent = err.message; }
  }

  async function receiveScan(stage) {
    const video = h('video', { class: 'qr-video', playsinline: true, muted: true });
    const bar = h('span', { class: 'xpbar-fill' });
    const status = h('p', { class: 'scan-status' }, 'Starting camera…');
    panel(stage, 'Scan the other device\'s QR',
      h('p', { class: 'muted' }, 'On the other device: Transfer from this device → Show QR. Point this camera at it until every part is collected.'),
      h('div', { class: 'video-wrap' }, video, h('div', { class: 'viewfinder', 'aria-hidden': 'true' })),
      h('span', { class: 'xpbar wide scan-bar', 'aria-hidden': 'true' }, bar), status);
    bar.style.transform = 'scaleX(0)';
    const asm = MB.secure.assembler();
    let done = false;
    try {
      const stop = await MB.qr.scan(video, async (text) => {
        if (done) return;
        if (RX_RE.test(text)) { status.textContent = 'That code asks to RECEIVE progress. On this device use "Transfer from this device → Scan QR".'; return; }
        const res = asm.add(text);
        if (res === 'ignored') { status.textContent = 'That isn\'t a MathBee transfer code.'; return; }
        bar.style.transform = 'scaleX(' + (asm.got / asm.total) + ')';
        status.textContent = 'Collected ' + asm.got + ' of ' + asm.total + ' parts' + (res === 'restart' ? ' (new code detected, restarted)' : '');
        if (res === 'complete') {
          done = true;
          stopActive();
          status.textContent = 'All parts received. Checking…';
          try { confirmImport(await MB.secure.open(asm.result())); status.textContent = 'Received. Confirm to load it.'; }
          catch (err) { status.textContent = err.message; }
        }
      });
      active = stop;
      status.textContent = 'Looking for the code…';
    } catch (err) { status.textContent = err.message; }
  }

  function receiveShow(stage) {
    withInternet(async () => {
      const rid = MB.secure.randomKeyB64().slice(0, 22);
      const key = MB.secure.randomKeyB64();
      const url = MB.CONFIG.siteUrl.replace(/#.*$/, '') + '#rx=' + rid + '.' + key;
      const canvas = h('canvas', { class: 'qr-canvas', 'aria-label': 'QR code to receive progress' });
      const status = h('p', { class: 'scan-status' }, 'Waiting for the other device…');
      panel(stage, 'Scan this with the other device',
        h('p', { class: 'muted' }, 'On the other device: Settings → Transfer / Load progress → QR → Transfer from this device → Scan QR. A phone camera app also works: it opens MathBee and asks to send.'),
        h('div', { class: 'qr-wrap' }, canvas), status,
        h('p', { class: 'tiny muted' }, 'Uses the internet once. Encrypted end to end; the code expires in 10 minutes.'));
      await MB.qr.draw(canvas, url, Math.min(360, Math.max(240, stage.clientWidth - 48)));
      const release = await MB.qr.keepAwake();
      const started = Date.now();
      let stopped = false;
      const poll = async () => {
        if (stopped) return;
        if (Date.now() - started > RELAY_WAIT_MS) { status.textContent = 'This code expired. Close and show a new one.'; return; }
        try {
          const sealed = await MB.online.relayCheck(rid);
          if (sealed) {
            stopped = true;
            status.textContent = 'Progress received. Checking…';
            confirmImport(await MB.secure.open(sealed, key));
            status.textContent = 'Received. Confirm to load it.';
            return;
          }
          const left = Math.ceil((RELAY_WAIT_MS - (Date.now() - started)) / 60000);
          status.textContent = 'Waiting for the other device… (code valid ' + left + ' more min)';
        } catch (err) { status.textContent = err.message + ' Retrying…'; }
        timer = setTimeout(poll, RELAY_POLL_MS);
      };
      let timer = setTimeout(poll, RELAY_POLL_MS);
      active = () => { stopped = true; clearTimeout(timer); release(); };
    });
  }

  async function sendTo(stage, rid, key) {
    const status = h('p', { class: 'scan-status' }, 'Encrypting…');
    panel(stage, 'Sending your progress', h('p', null, 'Sending: ', h('strong', null, rankText(MB.store.data))), status);
    try {
      const sealed = await MB.secure.seal(MB.secure.buildPayload(), key);
      await MB.online.relaySend(rid, sealed);
      status.textContent = '✅ Sent! Confirm on the other device to finish.';
      MB.audio.milestone();
    } catch (err) { status.textContent = err.message; }
  }

  function sendScan(stage) {
    withInternet(async () => {
      const video = h('video', { class: 'qr-video', playsinline: true, muted: true });
      const status = h('p', { class: 'scan-status' }, 'Starting camera…');
      panel(stage, 'Scan the other device\'s code',
        h('p', { class: 'muted' }, 'On the other device: Transfer to this device → Show QR. Point this camera at it.'),
        h('div', { class: 'video-wrap' }, video, h('div', { class: 'viewfinder', 'aria-hidden': 'true' })), status);
      let done = false;
      try {
        active = await MB.qr.scan(video, (text) => {
          if (done) return;
          const m = RX_RE.exec(text);
          if (!m) {
            status.textContent = text.indexOf(MB.secure.FRAME_PREFIX + '|') === 0
              ? 'That is an animated code for RECEIVING here. Use "Transfer to this device → Scan QR" instead.'
              : 'That isn\'t a MathBee transfer code.';
            return;
          }
          done = true;
          sendTo(stage, m[1], m[2]);
        });
        status.textContent = 'Looking for the code…';
      } catch (err) { status.textContent = err.message; }
    });
  }

  // ---------------------------------------------------------------- file
  async function exportFile() {
    try {
      const blob = await MB.secure.exportFile();
      const url = URL.createObjectURL(blob);
      const a = h('a', { href: url, download: 'mathbee-progress-' + MB.time.today() + '.mathbee' });
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      MB.ui.toast('Protected backup downloaded.', { icon: '💾' });
    } catch (err) { MB.ui.toast(err.message, { icon: '⚠️', ms: 5000 }); }
  }

  function loadFile() {
    const input = h('input', { type: 'file', accept: '.mathbee,.json,application/json,application/octet-stream' });
    input.addEventListener('change', async () => {
      const file = input.files && input.files[0];
      if (!file) return;
      try {
        const res = await MB.secure.readFile(await file.text());
        if (res.kind === 'secure') { confirmImport(res.payload); return; }
        const obj = res.obj;
        MB.ui.modal({
          title: 'Load this old backup?',
          body: h('div', null,
            h('p', null, h('strong', null, rankText(obj.data))),
            h('p', null, 'This is an unprotected backup from an older MathBee version. It loads fine, but because a plain file could have been edited, this progress can\'t join the online leaderboard.'),
            h('p', null, 'It replaces the progress on this device (currently ' + rankText(MB.store.data) + ').')),
          actions: [{ label: 'Cancel', kind: 'ghost' }, {
            label: 'Load anyway', kind: 'primary',
            onClick: () => {
              try {
                MB.store.importBackup(obj);
                MB.adaptive.resetWindows();
                MB.app.applyTheme();
                MB.router.go('home');
                MB.ui.toast('Progress loaded.', { icon: '✅' });
              } catch (err) { MB.ui.toast(err.message, { icon: '⚠️', ms: 5000 }); }
            },
          }],
        });
      } catch (err) { MB.ui.toast(err.message, { icon: '⚠️', ms: 6000 }); }
    });
    input.click();
  }

  // ---------------------------------------------------------------- screen
  function optionButton(icon, label, desc, onClick, needsNet) {
    return h('button', { type: 'button', class: 'transfer-opt', onclick: onClick },
      h('span', { class: 'opt-icon', 'aria-hidden': 'true' }, icon),
      h('span', { class: 'opt-text' }, h('span', { class: 'opt-label' }, label), h('span', { class: 'opt-desc tiny muted' }, desc)),
      needsNet ? h('span', { class: 'net-tag tiny' }, 'internet') : h('span', { class: 'net-tag offline tiny' }, 'offline'));
  }

  MB.screens.register({
    id: 'transfer',
    render(root, params) {
      const stage = h('div', { class: 'transfer-stage-slot' });
      const body = h('div');
      const relayOk = MB.online.configured();
      function show(tab) {
        stopActive();
        stage.replaceChildren();
        if (tab === 'file') {
          body.replaceChildren(h('section', { class: 'card transfer-card' },
            h('p', { class: 'muted' }, 'Best for PC to PC, or keeping a safe copy. Files are encrypted and protected against editing.'),
            h('div', { class: 'opt-list' },
              optionButton('⬇', 'Export file', 'Download a protected .mathbee backup of your progress.', exportFile),
              optionButton('⬆', 'Load file', 'Load a .mathbee backup (old .json backups work too).', loadFile))));
        } else {
          body.replaceChildren(
            h('section', { class: 'card transfer-card' },
              h('h3', null, '📤 Transfer from this device'),
              h('p', { class: 'muted tiny' }, 'Send this device\'s progress to another device.'),
              h('div', { class: 'opt-list' },
                optionButton('🔳', 'Show QR', 'The other device scans this screen with its camera.', () => sendShow(stage)),
                relayOk ? optionButton('📷', 'Scan QR', 'Scan the code shown on the other device (use when it has no camera, e.g. a PC).', () => sendScan(stage), true) : null)),
            h('section', { class: 'card transfer-card' },
              h('h3', null, '📥 Transfer to this device'),
              h('p', { class: 'muted tiny' }, 'Bring progress from another device here. It replaces this device\'s progress.'),
              h('div', { class: 'opt-list' },
                optionButton('📷', 'Scan QR', 'Scan the moving QR shown on the other device.', () => receiveScan(stage)),
                relayOk ? optionButton('🔳', 'Show QR', 'The other device scans this code (use when this device has no camera).', () => receiveShow(stage), true) : null)),
            h('p', { class: 'tiny muted' }, 'Progress moves with your player ID, so your leaderboard spot comes with it. Play on one device at a time.'));
        }
      }
      const tabs = MB.ui.segmented({ label: 'Transfer method', value: params.tab || 'qr', options: [{ value: 'qr', label: 'QR code' }, { value: 'file', label: 'File' }], onChange: show });
      root.append(
        h('div', { class: 'screen-head' }, MB.ui.backButton('Settings', () => MB.router.go('settings')), h('h2', null, 'Transfer / Load progress')),
        tabs, body, stage);
      show(params.tab || 'qr');
      // Opened from a "receive" QR scanned by a phone camera app: offer to send.
      if (params.rx) {
        const m = RX_RE.exec('#rx=' + params.rx);
        if (m) {
          MB.ui.modal({
            title: 'Send your progress?',
            body: h('div', null, h('p', null, 'Another device asked for this device\'s MathBee progress (' + rankText(MB.store.data) + ').'),
              h('p', { class: 'tiny muted' }, 'Encrypted end to end and sent through the MathBee server once.')),
            actions: [{ label: 'Cancel', kind: 'ghost' }, { label: 'Send', kind: 'primary', onClick: () => { sendTo(stage, m[1], m[2]); } }],
          });
        }
      }
      return stopActive;
    },
    onKey(e) { if (e.key === 'Escape') { e.preventDefault(); stopActive(); MB.router.go('settings'); } },
  });
})();
