/* Shared UI widgets: toasts, modal dialogs, segmented controls, progress ring. */
(function () {
  'use strict';
  const { h, animate } = MB.util;
  const stack = [];
  let uid = 0;

  const ui = MB.ui = {
    toast(msg, opts) {
      opts = opts || {};
      const host = document.getElementById('toasts');
      const el = h('div', { class: 'toast ' + (opts.kind || '') },
        opts.icon ? h('span', { class: 'toast-icon', 'aria-hidden': 'true' }, opts.icon) : null,
        h('span', null, msg));
      host.appendChild(el);
      animate(el, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 180, easing: 'ease-out' });
      setTimeout(() => {
        const a = animate(el, [{ opacity: 1 }, { opacity: 0 }], { duration: 220 });
        if (a) a.onfinish = () => el.remove(); else el.remove();
      }, opts.ms || 3200);
    },

    get modalOpen() { return stack.length > 0; },

    /** Open a dialog. actions: [{ label, kind, onClick, value }]. onClick returning true keeps it open. */
    modal(opts) {
      const id = 'mdl-' + (++uid);
      const prevFocus = document.activeElement;
      let closed = false;
      const close = (val) => {
        if (closed) return;
        closed = true;
        const i = stack.indexOf(entry);
        if (i >= 0) stack.splice(i, 1);
        backdrop.remove();
        if (prevFocus && prevFocus.focus && document.body.contains(prevFocus)) prevFocus.focus();
        if (opts.onClose) opts.onClose(val);
      };
      const buttons = (opts.actions || [{ label: 'OK', kind: 'primary' }]).map((a) =>
        h('button', {
          type: 'button', class: 'btn ' + (a.kind || ''),
          onclick: () => { const keep = a.onClick ? a.onClick() : false; if (keep !== true) close(a.value); },
        }, a.label));
      const dlg = h('div', { class: 'modal' + (opts.wide ? ' wide' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': id },
        h('h2', { class: 'modal-title', id }, opts.title),
        h('div', { class: 'modal-body' }, opts.body),
        h('div', { class: 'modal-actions' }, buttons));
      const backdrop = h('div', { class: 'modal-backdrop', onclick: (e) => { if (e.target === backdrop) close(); } }, dlg);
      const entry = { close, el: dlg };
      stack.push(entry);
      document.body.appendChild(backdrop);
      animate(dlg, [{ opacity: 0, transform: 'scale(.96)' }, { opacity: 1, transform: 'none' }], { duration: 160, easing: 'ease-out' });
      const primary = buttons.find((b) => b.classList.contains('primary')) || buttons[0];
      if (primary) primary.focus();
      return close;
    },

    /** Returns true if a modal consumed the key event. */
    handleModalKey(e) {
      const top = stack[stack.length - 1];
      if (!top) return false;
      if (e.key === 'Escape') { e.preventDefault(); top.close(); }
      else if (e.key === 'Tab') {
        const f = top.el.querySelectorAll('button, [href], input, select, [tabindex]:not([tabindex="-1"])');
        if (!f.length) return true;
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
      return true;
    },

    /** Accessible single-choice segmented control. options: [{ value, label }]. */
    segmented(opts) {
      let value = opts.value;
      const btns = opts.options.map((o) => h('button', {
        type: 'button', role: 'radio', class: 'seg-btn', 'data-value': String(o.value),
        onclick: () => set(o.value, true),
      }, o.label));
      const el = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': opts.label }, btns);
      function set(v, fire) {
        value = v;
        btns.forEach((b, i) => {
          const on = opts.options[i].value === v;
          b.setAttribute('aria-checked', String(on));
          b.tabIndex = on ? 0 : -1;
        });
        if (fire && opts.onChange) opts.onChange(v);
      }
      el.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        e.preventDefault();
        e.stopPropagation();
        const i = opts.options.findIndex((o) => o.value === value);
        const n = (i + (e.key === 'ArrowRight' ? 1 : -1) + opts.options.length) % opts.options.length;
        set(opts.options[n].value, true);
        btns[n].focus();
      });
      set(value, false);
      return el;
    },

    /** SVG progress ring. */
    ring(fraction, size, stroke, label) {
      const NS = 'http://www.w3.org/2000/svg';
      const r = (size - stroke) / 2;
      const c = 2 * Math.PI * r;
      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('viewBox', '0 0 ' + size + ' ' + size);
      svg.setAttribute('width', size);
      svg.setAttribute('height', size);
      svg.setAttribute('class', 'ring');
      svg.setAttribute('role', 'img');
      if (label) svg.setAttribute('aria-label', label);
      const mk = (cls, dash) => {
        const ci = document.createElementNS(NS, 'circle');
        ci.setAttribute('cx', size / 2); ci.setAttribute('cy', size / 2); ci.setAttribute('r', r);
        ci.setAttribute('fill', 'none'); ci.setAttribute('stroke-width', stroke); ci.setAttribute('class', cls);
        if (dash !== undefined) {
          ci.setAttribute('stroke-dasharray', c);
          ci.setAttribute('stroke-dashoffset', c * (1 - Math.max(0, Math.min(1, dash))));
          ci.setAttribute('stroke-linecap', 'round');
          ci.setAttribute('transform', 'rotate(-90 ' + size / 2 + ' ' + size / 2 + ')');
        }
        svg.appendChild(ci);
      };
      mk('ring-track');
      mk('ring-fill', fraction);
      return svg;
    },

    kbd(k) { return h('kbd', { class: 'kbd' }, k); },

    backButton(label, onClick) {
      return h('button', { type: 'button', class: 'btn ghost back', onclick: onClick, 'aria-label': label || 'Back' }, '← ', label || 'Back');
    },
  };
})();
