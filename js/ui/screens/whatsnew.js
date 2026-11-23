/* First-run welcome (explains scoring) and the "What's new" dialog shown after updates. */
(function () {
  'use strict';
  const { h } = MB.util;

  MB.app.welcome = function () {
    MB.ui.modal({
      title: 'Welcome to MathBee 🐝',
      wide: true,
      body: h('div', { class: 'welcome' },
        h('p', null, 'A quick daily warm-up for your brain. Here is how scoring works:'),
        h('ul', { class: 'welcome-list' },
          h('li', null, h('strong', null, '⚡ Speed bonus: '), 'answer faster for up to ×3 points.'),
          h('li', null, h('strong', null, '🔥 Combo: '), 'every correct answer in a row adds ×0.1, up to ×3.'),
          h('li', null, h('strong', null, '★ Golden questions: '), 'now and then a question is worth double.'),
          h('li', null, h('strong', null, '🎖️ Ranked: '), 'points from Adaptive runs, your daily Challenge and Weak Spots climb you from Iron to Ascendant. Mixing more operations earns bonus rank points.'),
          h('li', null, h('strong', null, '🎯 Daily goal: '), 'hit it to grow your streak. Every 7 days you earn a ❄️ freeze that covers a missed day.'),
          h('li', null, h('strong', null, '🧠 Adaptive: '), 'difficulty adjusts to keep you around 85% correct, where learning is fastest.')),
        h('p', { class: 'muted' }, 'Mistakes never cost points. They only reset your combo and go to Weak Spots for practice.'),
        h('p', { class: 'tiny muted' }, 'Tip: just type numbers. The answer submits itself when you have typed enough digits.')),
      actions: [{ label: 'Let\'s go!', kind: 'primary' }],
    });
  };

  MB.app.whatsNew = function () {
    MB.ui.modal({
      title: 'What\'s new in v' + MB.VERSION,
      body: h('div', null,
        h('ul', { class: 'welcome-list' }, MB.WHATS_NEW.map((t) => h('li', null, t))),
        h('p', { class: 'tiny muted' }, 'Released ' + MB.RELEASE_DATE + '. See CHANGELOG.md for the full history.')),
      actions: [{ label: 'Nice', kind: 'primary' }],
    });
  };
})();
