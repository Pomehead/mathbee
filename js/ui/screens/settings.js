/* Settings. Every change is saved immediately. */
(function () {
  'use strict';
  const { h } = MB.util;

  function row(label, desc, control) {
    return h('div', { class: 'set-row' },
      h('div', { class: 'set-text' }, h('div', { class: 'set-label' }, label), desc ? h('div', { class: 'tiny muted' }, desc) : null),
      control);
  }
  function seg(key, label, options, after) {
    const s = MB.store.data.settings;
    return MB.ui.segmented({
      label, value: s[key], options,
      onChange: (v) => { s[key] = v; MB.store.save(); if (after) after(v); },
    });
  }
  const onOff = [{ value: true, label: 'On' }, { value: false, label: 'Off' }];

  /** Username, Online/Offline toggle, player ID and leaving the leaderboard. Hidden when no server is configured. */
  function profileSection() {
    if (!MB.online.configured()) return null;
    const d = MB.store.data;
    const input = h('input', { type: 'text', class: 'text-input', maxlength: '16', placeholder: 'No name', value: d.profile.username || '', 'aria-label': 'Username' });
    const save = h('button', {
      type: 'button', class: 'btn small',
      onclick: async () => {
        try {
          const res = await MB.online.rename(input.value);
          MB.ui.toast(res && res.local && res.error ? 'Saved here; the leaderboard will update when you\'re back online.' : 'Username saved.', { icon: '✏️' });
        } catch (err) { MB.ui.toast(err.message, { icon: '⚠️', ms: 4000 }); }
      },
    }, 'Save');
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); save.click(); } });
    const mode = MB.ui.segmented({
      label: 'Online mode', value: !!d.online.enabled,
      options: [{ value: true, label: 'Online' }, { value: false, label: 'Offline' }],
      onChange: (on) => {
        if (on && !d.online.joined) { MB.router.go('leaderboard'); return; }
        MB.online.setEnabled(on);
        MB.ui.toast(on ? 'Online: scores sync with the leaderboard.' : 'Offline: nothing is sent. The leaderboard shows the last saved copy.', { icon: on ? '🟢' : '⚪', ms: 3500 });
      },
    });
    return h('section', { class: 'card settings' },
      h('h3', null, 'Profile & online'),
      row('Username', 'Shown on the leaderboard. Empty = "No name".', h('div', { class: 'join-row' }, input, save)),
      row('Online mode', 'Offline: nothing is sent; MathBee works fully without internet.', mode),
      row('Leaderboard', d.online.joined ? 'You are on the online leaderboard.' : 'Not joined yet.', h('button', { type: 'button', class: 'btn small', onclick: () => MB.router.go('leaderboard') }, '🏆 Open')),
      d.online.joined ? row('Leave leaderboard', 'Removes your name and score from the server and switches to offline mode.', h('button', {
        type: 'button', class: 'btn small',
        onclick: () => MB.ui.modal({
          title: 'Leave the leaderboard?',
          body: h('p', null, 'Your name and score are removed from the online leaderboard. Your progress on this device stays. You can join again later.'),
          actions: [{ label: 'Cancel', kind: 'ghost' }, {
            label: 'Leave', kind: 'danger',
            onClick: () => {
              MB.online.leave().then(() => { MB.ui.toast('You left the leaderboard.', { icon: '👋' }); MB.router.go('settings'); })
                .catch((err) => MB.ui.toast('Could not reach the server: ' + err.message, { icon: '⚠️', ms: 5000 }));
            },
          }],
        }),
      }, 'Leave')) : null,
      h('p', { class: 'tiny muted' }, 'Player ID: ' + d.profile.playerId.slice(0, 8) + '…'));
  }

  /** Ask for the 4-digit code once; afterwards the switch just shows or hides the games. */
  function askCode(onDone) {
    const input = h('input', { type: 'password', inputmode: 'numeric', pattern: '[0-9]*', maxlength: '4', autocomplete: 'off', class: 'text-input code-input', 'aria-label': '4-digit code' });
    const msg = h('p', { class: 'warn-text tiny', role: 'alert' });
    const tryIt = () => {
      if (MB.elec.unlock(input.value.trim())) { close(); MB.ui.toast('⚡ Electrical quick math unlocked! Find it at the end of the game modes.', { icon: '🔓', ms: 4500 }); MB.audio.fanfare(); return true; }
      msg.textContent = 'Wrong code.';
      input.value = '';
      MB.util.animate(input, [{ transform: 'translateX(0)' }, { transform: 'translateX(-8px)' }, { transform: 'translateX(8px)' }, { transform: 'translateX(-4px)' }, { transform: 'translateX(0)' }], { duration: 280 });
      input.focus();
      return true; // keep the dialog open
    };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); tryIt(); } });
    input.addEventListener('input', () => { input.value = input.value.replace(/\D/g, '').slice(0, 4); msg.textContent = ''; if (input.value.length === 4) tryIt(); });
    const close = MB.ui.modal({
      title: 'Enter unlock code',
      body: h('div', { class: 'code-body' }, h('p', null, 'Electrical quick math needs a 4-digit code to unlock.'), input, msg),
      actions: [{ label: 'Cancel', kind: 'ghost' }, { label: 'Unlock', kind: 'primary', onClick: tryIt }],
      onClose: () => onDone(MB.elec.unlocked()), // however it closes (Esc too), refresh the switch
    });
    setTimeout(() => input.focus(), 50);
  }

  function extrasSection() {
    const unlocked = MB.elec.unlocked();
    let sw;
    sw = MB.ui.segmented({
      label: 'Electrical quick math', value: MB.elec.enabled(),
      options: [{ value: true, label: 'On' }, { value: false, label: 'Off' }],
      onChange: (on) => {
        if (on && !MB.elec.unlocked()) { askCode(() => MB.router.go('settings')); return; }
        MB.elec.setEnabled(on);
        MB.ui.toast(on ? '⚡ Electrical games are on the home screen.' : 'Electrical games hidden.', { icon: on ? '⚡' : '🙈', ms: 2500 });
      },
    });
    return h('section', { class: 'card settings' },
      h('h3', null, 'Enable game modes'),
      row('Electrical quick math', unlocked ? 'Resistor colour-code trainer. Practice only, separate from MathBee ranks.' : 'Extra practice games. Needs a 4-digit unlock code.', sw));
  }

  function persistButton() {
    const btn = h('button', { type: 'button', class: 'btn small' }, 'Protect');
    navigator.storage.persisted().then((p) => { if (p) { btn.textContent = '✓ Protected'; btn.disabled = true; } }).catch(() => {});
    btn.addEventListener('click', () => {
      navigator.storage.persist().then((granted) => {
        if (granted) { btn.textContent = '✓ Protected'; btn.disabled = true; MB.ui.toast('Storage is protected.', { icon: '🛡️' }); }
        else MB.ui.toast('The browser declined. Use Transfer / Load progress to keep a backup file.', { icon: 'ℹ️', ms: 5000 });
      }).catch(() => MB.ui.toast('Not supported here. Keep a backup file instead.', { icon: 'ℹ️' }));
    });
    return btn;
  }

  MB.screens.register({
    id: 'settings',
    render(root) {
      root.append(
        h('div', { class: 'screen-head' }, MB.ui.backButton('Home', () => MB.router.go('home')), h('h2', null, 'Settings')),
        profileSection(),
        h('section', { class: 'card settings' },
          h('h3', null, 'Gameplay'),
          row('Auto-submit', 'Check your answer as soon as you have typed enough digits.', seg('autoSubmit', 'Auto-submit', onOff)),
          row('Daily goal', 'Correct answers per day to keep your streak.', seg('dailyGoal', 'Daily goal', [20, 30, 50, 100].map((n) => ({ value: n, label: String(n) })))),
          row('On-screen keypad', 'Auto shows it on touch screens.', seg('keypad', 'On-screen keypad', [
            { value: 'auto', label: 'Auto' }, { value: 'always', label: 'Always' }, { value: 'never', label: 'Never' }])),
          row('Adaptive levels', 'Start every operation over from level 2.', h('button', {
            type: 'button', class: 'btn small',
            onclick: () => { MB.store.data.adaptive = {}; MB.adaptive.resetWindows(); MB.store.save(); MB.ui.toast('Adaptive levels reset.', { icon: '↺' }); },
          }, 'Reset levels'))),
        extrasSection(),
        h('section', { class: 'card settings' },
          h('h3', null, 'Look & sound'),
          row('Sound effects', null, seg('sound', 'Sound effects', onOff, (v) => { if (v) MB.audio.correct(3); })),
          row('Theme', null, seg('theme', 'Theme', [
            { value: 'auto', label: 'Auto' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }], () => MB.app.applyTheme())),
          row('Motion', 'Reduced turns off animations.', seg('motion', 'Motion', [
            { value: 'auto', label: 'Auto' }, { value: 'reduced', label: 'Reduced' }, { value: 'full', label: 'Full' }]))),
        h('section', { class: 'card settings' },
          h('h3', null, 'Data'),
          h('p', { class: 'tiny muted' }, 'Your progress is saved in this browser on this device. Back it up or move it to another device with Transfer / Load progress.'),
          row('Transfer / Load progress', 'QR code (phone ↔ PC) or a protected backup file.', h('button', {
            type: 'button', class: 'btn small', onclick: () => MB.router.go('transfer'),
          }, '⇄ Open')),
          navigator.storage && navigator.storage.persist ? row('Protect saved data', 'Ask the browser not to clear MathBee\'s storage when space runs low.', persistButton()) : null,
          row('Reset all progress', 'Deletes your rank, streak, stats, personal bests and achievements on this computer.', h('button', {
            type: 'button', class: 'btn danger small',
            onclick: () => MB.ui.modal({
              title: 'Reset all progress?',
              body: h('p', null, 'This permanently deletes your rank, streak, stats, personal bests and achievements. It cannot be undone.'),
              actions: [
                { label: 'Cancel', kind: 'ghost' },
                { label: 'Delete everything', kind: 'danger', onClick: () => { if (MB.store.data.online.joined) MB.online.leave().catch(() => {}); MB.store.reset(); MB.adaptive.resetWindows(); MB.app.applyTheme(); MB.router.go('home'); MB.ui.toast('Progress reset.', { icon: '🧹' }); } },
              ],
            }),
          }, 'Reset…')),
          !MB.store.available ? h('p', { class: 'warn-text' }, 'Your browser is blocking storage, so progress will not be saved after you close MathBee.') : null),
        h('p', { class: 'tiny muted about' }, 'MathBee v' + MB.VERSION + ' · released ' + MB.RELEASE_DATE + ' · full history in CHANGELOG.md'));
    },
    onKey(e) { if (e.key === 'Escape') { e.preventDefault(); MB.router.go('home'); } },
  });
})();
