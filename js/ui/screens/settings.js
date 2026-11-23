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

  function exportProgress() {
    MB.store.flush();
    const url = URL.createObjectURL(MB.store.exportBlob());
    const a = h('a', { href: url, download: 'mathbee-progress-' + MB.time.today() + '.json' });
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    MB.ui.toast('Backup downloaded.', { icon: '💾' });
  }

  function importProgress() {
    const input = h('input', { type: 'file', accept: '.json,application/json' });
    input.addEventListener('change', () => {
      const file = input.files && input.files[0];
      if (!file) return;
      file.text().then((text) => {
        let obj;
        try { obj = JSON.parse(text); } catch (e) { throw new Error('That file is not valid JSON.'); }
        if (!obj || obj.app !== 'MathBee') throw new Error('This file is not a MathBee progress backup.');
        const rp = obj.data && obj.data.profile ? MB.util.fmtInt(obj.data.profile.rankPoints || obj.data.profile.points || 0) : '?';
        MB.ui.modal({
          title: 'Restore this backup?',
          body: h('p', null, 'Backup from ' + (obj.exportedAt ? obj.exportedAt.slice(0, 10) : 'an unknown date') + ' (' + rp + ' rank points). It replaces everything currently saved in this browser.'),
          actions: [
            { label: 'Cancel', kind: 'ghost' },
            {
              label: 'Restore', kind: 'primary',
              onClick: () => {
                try {
                  MB.store.importBackup(obj);
                  MB.adaptive.resetWindows();
                  MB.app.applyTheme();
                  MB.router.go('home');
                  MB.ui.toast('Progress restored.', { icon: '✅' });
                } catch (err) { MB.ui.toast(err.message, { icon: '⚠️', ms: 5000 }); }
              },
            },
          ],
        });
      }).catch((err) => MB.ui.toast(err.message, { icon: '⚠️', ms: 5000 }));
    });
    input.click();
  }

  function persistButton() {
    const btn = h('button', { type: 'button', class: 'btn small' }, 'Protect');
    navigator.storage.persisted().then((p) => { if (p) { btn.textContent = '✓ Protected'; btn.disabled = true; } }).catch(() => {});
    btn.addEventListener('click', () => {
      navigator.storage.persist().then((granted) => {
        if (granted) { btn.textContent = '✓ Protected'; btn.disabled = true; MB.ui.toast('Storage is protected.', { icon: '🛡️' }); }
        else MB.ui.toast('The browser declined. Use Export for a safe backup.', { icon: 'ℹ️', ms: 5000 });
      }).catch(() => MB.ui.toast('Not supported here. Use Export for a safe backup.', { icon: 'ℹ️' }));
    });
    return btn;
  }

  MB.screens.register({
    id: 'settings',
    render(root) {
      root.append(
        h('div', { class: 'screen-head' }, MB.ui.backButton('Home', () => MB.router.go('home')), h('h2', null, 'Settings')),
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
        h('section', { class: 'card settings' },
          h('h3', null, 'Look & sound'),
          row('Sound effects', null, seg('sound', 'Sound effects', onOff, (v) => { if (v) MB.audio.correct(3); })),
          row('Theme', null, seg('theme', 'Theme', [
            { value: 'auto', label: 'Auto' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }], () => MB.app.applyTheme())),
          row('Motion', 'Reduced turns off animations.', seg('motion', 'Motion', [
            { value: 'auto', label: 'Auto' }, { value: 'reduced', label: 'Reduced' }, { value: 'full', label: 'Full' }]))),
        h('section', { class: 'card settings' },
          h('h3', null, 'Data'),
          h('p', { class: 'tiny muted' }, 'Your progress is saved only in this browser on this device. Nothing is uploaded. Export a backup to keep it safe or to move it to another device.'),
          row('Back up progress', 'Download a backup file of your rank, stats and settings.', h('button', {
            type: 'button', class: 'btn small', onclick: exportProgress,
          }, '⬇ Export')),
          row('Restore progress', 'Load a backup file. This replaces your current progress.', h('button', {
            type: 'button', class: 'btn small', onclick: importProgress,
          }, '⬆ Import…')),
          navigator.storage && navigator.storage.persist ? row('Protect saved data', 'Ask the browser not to clear MathBee\'s storage when space runs low.', persistButton()) : null,
          row('Reset all progress', 'Deletes your rank, streak, stats, personal bests and achievements on this computer.', h('button', {
            type: 'button', class: 'btn danger small',
            onclick: () => MB.ui.modal({
              title: 'Reset all progress?',
              body: h('p', null, 'This permanently deletes your rank, streak, stats, personal bests and achievements. It cannot be undone.'),
              actions: [
                { label: 'Cancel', kind: 'ghost' },
                { label: 'Delete everything', kind: 'danger', onClick: () => { MB.store.reset(); MB.adaptive.resetWindows(); MB.app.applyTheme(); MB.router.go('home'); MB.ui.toast('Progress reset.', { icon: '🧹' }); } },
              ],
            }),
          }, 'Reset…')),
          !MB.store.available ? h('p', { class: 'warn-text' }, 'Your browser is blocking storage, so progress will not be saved after you close MathBee.') : null),
        h('p', { class: 'tiny muted about' }, 'MathBee v' + MB.VERSION + ' · released ' + MB.RELEASE_DATE + ' · full history in CHANGELOG.md'));
    },
    onKey(e) { if (e.key === 'Escape') { e.preventDefault(); MB.router.go('home'); } },
  });
})();
