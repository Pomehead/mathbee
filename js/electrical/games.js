/*
 * Resistor colour-code games. Register more electrical games with MB.elec.register({...}):
 *   { id, order, name, icon, blurb, kind: 'choice' | 'type' | 'paint', timed, parMs(q),
 *     makeQuestion(diff, rng), check(q, answer) -> bool, answerText(q) -> string }
 * A question carries what the screen needs: prompt, caption, view (resistor drawing),
 * choices [{ label, swatch }] + correctIndex (choice games), res (the resistor), learnKey.
 */
(function () {
  'use strict';
  const R = MB.resistor;
  const games = [];

  const MULT_LABEL = { '-2': '×0.01', '-1': '×0.1', 0: '×1', 1: '×10', 2: '×100', 3: '×1k', 4: '×10k', 5: '×100k', 6: '×1M', 7: '×10M' };

  function pickDistinct(rng, pool, correct, n) {
    const out = [];
    const opts = rng.shuffle(pool.filter((x) => x !== correct));
    for (const x of opts) { if (out.length >= n) break; if (out.indexOf(x) === -1) out.push(x); }
    return out;
  }
  function choiceQuestion(rng, correctLabel, wrongLabels, extra) {
    const labels = rng.shuffle([correctLabel].concat(wrongLabels));
    return Object.assign({ choices: labels.map((label) => ({ label })), correctIndex: labels.indexOf(correctLabel) }, extra);
  }

  MB.elec = {
    games,
    MULT_LABEL,
    register(g) { games.push(g); games.sort((a, b) => a.order - b.order); return g; },
    get(id) { return games.find((g) => g.id === id); },
    DIFFS: [{ id: 'easy', label: 'Easy' }, { id: 'medium', label: 'Medium' }, { id: 'hard', label: 'Hard' }],
    ROUND: 20,

    // ---- unlock (Settings → Enable game modes) ----
    // SHA-256 of 'mathbee-extras:' + code. A 4-digit code is a soft lock, not real security.
    UNLOCK_HASH: 'c973f815df8ca5e041ff50a28d91c7a7377a7ac926cdd98fdea7042c1dcbbf5d',
    checkCode(code) { return /^\d{4}$/.test(String(code)) && MB.sha256('mathbee-extras:' + code) === MB.elec.UNLOCK_HASH; },
    unlocked() { return !!MB.store.data.extras.electricalUnlocked; },
    enabled() { return MB.elec.unlocked() && !!MB.store.data.extras.electricalEnabled; },
    unlock(code) {
      if (!MB.elec.checkCode(code)) return false;
      Object.assign(MB.store.data.extras, { electricalUnlocked: true, electricalEnabled: true });
      MB.store.flush();
      return true;
    },
    setEnabled(on) { MB.store.data.extras.electricalEnabled = !!on && MB.elec.unlocked(); MB.store.flush(); },
  };

  // ---- 1. Learn the colours ----------------------------------------------------------
  MB.elec.register({
    id: 'learn', order: 1, name: 'Learn the colours', icon: '🎨', kind: 'choice', timed: false,
    blurb: 'What each colour means in each band: digit, multiplier and tolerance.',
    makeQuestion(diff, rng) {
      const five = diff === 'hard' && rng.chance(0.4);
      const bands = five ? 5 : 4;
      const roles = R.roles(bands);
      const multRange = diff === 'easy' ? [-1, 0, 1, 2, 3, 4] : [-2, -1, 0, 1, 2, 3, 4, 5, 6, 7];
      const tolRange = diff === 'easy' ? [5, 10, 1, 2] : diff === 'medium' ? [5, 10, 1, 2, 0.5] : [5, 10, 1, 2, 0.5, 0.25, 0.1, 0.05];
      const kind = rng.pick(['digit', 'digit', 'mult', 'tol', 'reverse']);
      const view = { bands, colors: new Array(bands).fill(null), ghost: true };

      if (kind === 'digit') {
        const positions = roles.map((r, i) => i).filter((i) => roles[i] === 'first' || roles[i] === 'digit');
        const pos = rng.pick(positions);
        const pool = R.palette(roles[pos]);
        const c = rng.pick(pool);
        view.colors[pos] = c.id; view.highlight = pos;
        return choiceQuestion(rng, String(c.digit), pickDistinct(rng, ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'], String(c.digit), 3), {
          prompt: 'What number does this band stand for?', caption: 'Band ' + (pos + 1) + ' · digit', view,
          learnKey: c.id + ':digit', answerText: c.name + ' = ' + c.digit,
        });
      }
      if (kind === 'mult') {
        const pos = bands - 2;
        const e = rng.pick(multRange);
        const c = R.palette('mult').find((x) => x.exp === e);
        view.colors[pos] = c.id; view.highlight = pos;
        return choiceQuestion(rng, MULT_LABEL[e], pickDistinct(rng, multRange.map((x) => MULT_LABEL[x]), MULT_LABEL[e], 3), {
          prompt: 'What does this band multiply by?', caption: 'Band ' + (pos + 1) + ' · multiplier', view,
          learnKey: c.id + ':mult', answerText: c.name + ' multiplier = ' + MULT_LABEL[e],
        });
      }
      if (kind === 'tol') {
        const pos = bands - 1;
        const t = rng.pick(tolRange);
        const c = R.palette('tol').find((x) => x.tol === t);
        view.colors[pos] = c.id; view.highlight = pos;
        return choiceQuestion(rng, R.formatTol(t), pickDistinct(rng, tolRange.map(R.formatTol), R.formatTol(t), 3), {
          prompt: 'What tolerance does this band mean?', caption: 'Band ' + (pos + 1) + ' · tolerance', view,
          learnKey: c.id + ':tol', answerText: c.name + ' tolerance = ' + R.formatTol(t),
        });
      }
      // reverse: which colour means …?
      const asMult = diff !== 'easy' && rng.chance(0.4);
      let c, prompt, key;
      if (asMult) {
        const e = rng.pick(multRange);
        c = R.palette('mult').find((x) => x.exp === e);
        prompt = 'Which colour is the ' + MULT_LABEL[e] + ' multiplier?';
        key = c.id + ':mult';
      } else {
        c = rng.pick(R.palette('digit'));
        prompt = 'Which colour means ' + c.digit + '?';
        key = c.id + ':digit';
      }
      const pool = asMult ? R.palette('mult') : R.palette('digit');
      const wrong = pickDistinct(rng, pool.map((x) => x.id), c.id, 3);
      const ids = rng.shuffle([c.id].concat(wrong));
      return {
        prompt, caption: asMult ? 'Multiplier' : 'Digit', view: null,
        choices: ids.map((id) => ({ label: R.color(id).name, swatch: R.color(id).hex })),
        correctIndex: ids.indexOf(c.id), learnKey: key, answerText: prompt.replace('Which colour', c.name).replace(/\?$/, '') ,
      };
    },
    check(q, i) { return i === q.correctIndex; },
  });

  // ---- 2. Pick the value ---------------------------------------------------------------
  function neighbours(r) {
    const list = r.bands === 5 ? R.E96 : R.E24;
    const i = list.indexOf(r.digits);
    return [list[i - 1], list[i + 1]].filter((x) => x !== undefined);
  }
  function variant(r, change) { return Object.assign({}, r, change); }

  MB.elec.register({
    id: 'pick', order: 2, name: 'Pick the value', icon: '👆', kind: 'choice', timed: true,
    blurb: 'Read the bands and choose the right value from four.',
    parMs: (q) => (q.res.bands === 5 ? 9500 : 7000),
    makeQuestion(diff, rng) {
      const r = R.random(diff, rng);
      const correct = R.label(r);
      const cands = [];
      const s = String(r.digits);
      if (s[0] !== s[s.length - 1] && s[s.length - 1] !== '0') cands.push(variant(r, { digits: +s.split('').reverse().join('') }));
      if (r.exp < 7) cands.push(variant(r, { exp: r.exp + 1 }));
      if (r.exp > -2) cands.push(variant(r, { exp: r.exp - 1 }));
      neighbours(r).forEach((d) => cands.push(variant(r, { digits: d })));
      const tols = [5, 10, 1, 2].filter((t) => t !== r.tol);
      cands.push(variant(r, { tol: rng.pick(tols) }));
      const labels = [];
      for (const c of rng.shuffle(cands)) {
        const l = R.label(c);
        if (l !== correct && labels.indexOf(l) === -1) labels.push(l);
        if (labels.length === 3) break;
      }
      while (labels.length < 3) { // rare fallback
        const l = R.label(variant(r, { exp: Math.min(7, r.exp + labels.length + 2) }));
        if (labels.indexOf(l) === -1 && l !== correct) labels.push(l);
      }
      return choiceQuestion(rng, correct, labels, {
        res: r, prompt: 'What is this resistor?', caption: r.bands + '-band', view: { bands: r.bands, colors: R.encode(r) },
        answerText: correct,
      });
    },
    check(q, i) { return i === q.correctIndex; },
  });

  // ---- 3. Type the value -----------------------------------------------------------------
  MB.elec.register({
    id: 'type', order: 3, name: 'Type the value', icon: '⌨️', kind: 'type', timed: true,
    blurb: 'Read the bands and type the resistance, like 4.7k or 4k7.',
    parMs: (q) => (q.res.bands === 5 ? 14000 : 10000),
    makeQuestion(diff, rng) {
      const r = R.random(diff, rng);
      return { res: r, prompt: 'Type the resistance', caption: r.bands + '-band · tolerance not needed', view: { bands: r.bands, colors: R.encode(r) }, answerText: R.label(r) };
    },
    check(q, text) { const v = R.parse(text); return Number.isFinite(v) && R.same(v, R.value(q.res)); },
  });

  // ---- 4. Colour the resistor --------------------------------------------------------------
  MB.elec.register({
    id: 'paint', order: 4, name: 'Colour the resistor', icon: '🖌️', kind: 'paint', timed: true,
    blurb: 'Given a value, pick the colour of every band.',
    parMs: (q) => (q.res.bands === 5 ? 20000 : 15000),
    makeQuestion(diff, rng) {
      const r = R.random(diff, rng);
      return { res: r, prompt: R.label(r), caption: 'Colour all ' + r.bands + ' bands', view: { bands: r.bands, colors: new Array(r.bands).fill(null) }, answerText: R.encode(r).map((id) => R.color(id).name).join(' · ') };
    },
    check(q, ids) {
      const d = R.decode(ids);
      return !!d && d.bands === q.res.bands && d.tol === q.res.tol && R.same(d.value, R.value(q.res));
    },
  });
})();
