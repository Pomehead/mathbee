/*
 * Leaderboard: top 10 all-time (total rank points) and this week (RP gained since Monday UTC).
 * Shows the cached board when offline, with when it was last updated.
 */
(function () {
  'use strict';
  const { h, fmtInt } = MB.util;
  let tab = 'allTime';

  function ago(ms) {
    if (!ms) return 'never';
    const s = Math.round((Date.now() - ms) / 1000);
    if (s < 60) return 'just now';
    if (s < 3600) return Math.round(s / 60) + ' min ago';
    if (s < 86400) return Math.round(s / 3600) + ' h ago';
    return Math.round(s / 86400) + ' days ago';
  }

  function row(pos, entry, isMe, weekly) {
    const ri = isMe ? MB.rank.current() : MB.rank.info(entry.rp || 0);
    return h('li', { class: 'lb-row' + (isMe ? ' me' : '') + (pos <= 3 ? ' top' + pos : '') },
      h('span', { class: 'lb-pos', 'aria-label': 'Position ' + pos }, !weekly && pos <= 3 ? MB.titles.badge(pos, 34) : weekly && pos <= 3 ? ['🥇', '🥈', '🥉'][pos - 1] : '#' + pos),
      MB.rank.emblem(ri.rank, 32),
      h('span', { class: 'lb-who' },
        h('span', { class: 'lb-name' + (entry.name ? '' : ' noname') }, MB.online.displayName(entry.name), isMe ? h('span', { class: 'rank-tag' }, 'You') : null),
        h('span', { class: 'lb-rank tiny muted' }, !weekly && MB.titles.forPosition(pos) ? h('strong', { class: 'lb-title' }, MB.titles.forPosition(pos).name + ' · ') : null, ri.rank.name)),
      h('span', { class: 'lb-score' }, weekly ? '+' + fmtInt(entry.gain) : fmtInt(entry.rp), h('span', { class: 'tiny muted' }, ' RP')));
  }

  function list(o) {
    const weekly = tab === 'weekly';
    const entries = (weekly ? o.board.weekly : o.board.allTime) || [];
    const myId = MB.store.data.profile.playerId;
    const meIn = entries.some((e) => e.id === myId);
    const items = entries.map((e, i) => row(i + 1, e, e.id === myId, weekly));
    if (!entries.length) items.push(h('li', { class: 'lb-empty muted' }, weekly ? 'No ranked games this week yet. Be the first!' : 'No players yet. Be the first!'));
    const me = o.me;
    if (!meIn && o.joined && me) {
      const pos = weekly ? me.weeklyPos : me.allTimePos;
      if (pos) {
        items.push(h('li', { class: 'lb-gap', 'aria-hidden': 'true' }, '⋯'));
        items.push(row(pos, { id: myId, name: MB.store.data.profile.username || null, rp: me.rp, gain: me.weekGain }, true, weekly));
      }
    }
    return h('ol', { class: 'lb-list' }, items);
  }

  MB.screens.register({
    id: 'leaderboard',
    render(root) {
      const d = MB.store.data;
      d.online.seenBoard = true;
      MB.store.save();
      const status = h('p', { class: 'lb-status tiny' });
      const listSlot = h('div');
      const joinSlot = h('div');
      const foot = h('p', { class: 'tiny muted lb-foot' });

      function paint() {
        const o = d.online;
        listSlot.replaceChildren(list(o));
        foot.textContent = tab === 'weekly' ? 'Rank points earned since Monday 00:00 UTC.' : 'Total rank points. Top 10 players.';
        const blocker = MB.online.blocker();
        let text;
        if (!MB.online.configured()) text = '⚪ The online leaderboard isn\'t available in this version.';
        else if (!o.enabled) text = '⚪ Offline mode · showing the board from ' + ago(o.board.fetchedAt);
        else if (MB.online.status === 'syncing') text = '🔄 Updating…';
        else if (MB.online.status === 'offline' || MB.online.status === 'error') text = '🟠 Offline · last updated ' + ago(o.board.fetchedAt) + (o.pending ? ' · your latest score will sync later' : '');
        else text = '🟢 Live · updated ' + ago(o.board.fetchedAt);
        status.textContent = text;
        const card = joinCard(blocker);
        joinSlot.replaceChildren(...(card ? [card] : []));
      }

      function joinCard(blocker) {
        const o = d.online;
        if (!MB.online.configured()) return null;
        if (o.joined && o.enabled && !d.profile.flagged) return null;
        if (d.profile.flagged) return h('section', { class: 'card lb-note' }, h('p', null, '🔒 ' + blocker));
        if (o.joined && !o.enabled) {
          return h('section', { class: 'card lb-note' },
            h('p', null, 'Offline mode is on, so your scores aren\'t being sent.'),
            h('button', { type: 'button', class: 'btn primary', onclick: () => { MB.online.setEnabled(true); paint(); } }, 'Go online'));
        }
        const input = h('input', { type: 'text', class: 'text-input', maxlength: '16', placeholder: 'Username (optional)', value: d.profile.username || '', 'aria-label': 'Username' });
        const err = h('p', { class: 'warn-text tiny' });
        const btn = h('button', {
          type: 'button', class: 'btn primary',
          onclick: async () => {
            const v = MB.online.validateName(input.value);
            if (v.error) { err.textContent = v.error; input.focus(); return; }
            btn.disabled = true;
            btn.textContent = 'Joining…';
            try {
              const res = await MB.online.join(input.value);
              MB.ui.toast(res ? 'You\'re on the leaderboard!' : 'Joined. Your score will sync when you\'re back online.', { icon: '🏆' });
            } catch (e) { err.textContent = e.message; }
            btn.disabled = false;
            btn.textContent = 'Join leaderboard';
            paint();
          },
        }, 'Join leaderboard');
        input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); btn.click(); } });
        return h('section', { class: 'card lb-join' },
          h('h3', null, '🏆 Join the leaderboard'),
          h('p', { class: 'muted' }, 'Compare your rank with other MathBee players. Leave the name empty to appear as "No name".'),
          h('div', { class: 'join-row' }, input, btn), err,
          h('p', { class: 'tiny muted' }, 'Sends only your player ID, username and rank points, after each game. Switch back to offline mode any time in Settings.'));
      }

      const tabs = MB.ui.segmented({
        label: 'Leaderboard period', value: tab,
        options: [{ value: 'allTime', label: 'All-time' }, { value: 'weekly', label: 'This week' }],
        onChange: (v) => { tab = v; paint(); },
      });
      const refresh = h('button', { type: 'button', class: 'btn ghost small', onclick: () => { MB.online.refresh(); paint(); } }, '↻ Refresh');

      root.append(
        h('div', { class: 'screen-head' }, MB.ui.backButton('Home', () => MB.router.go('home')), h('h2', null, 'Leaderboard')),
        joinSlot,
        h('section', { class: 'card lb-card' },
          h('div', { class: 'lb-head' }, tabs, MB.online.enabled() ? refresh : null),
          status, listSlot, foot));
      paint();
      const offU = MB.bus.on('online:update', paint);
      const offS = MB.bus.on('online:status', paint);
      if (MB.online.enabled()) MB.online.refresh();
      return () => { offU(); offS(); };
    },
    onKey(e) { if (e.key === 'Escape' && !(e.target && e.target.tagName === 'INPUT')) { e.preventDefault(); MB.router.go('home'); } },
  });
})();
