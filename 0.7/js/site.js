/**
 * js/site.js — helpers shared by all four pages: lookups, formatting, DOM building, URL state,
 * exhibit chips and info pop-ups (open on click or keyboard focus, not hover only).
 * Author: [Member Name]
 */
(function () {
  'use strict';
  const M = window.ETHOS_MODEL;
  const C = window.ETHOS_CONTENT;
  const E = (window.Ethos = window.Ethos || {});
  const INK = '#1D1F24', BLUE = '#2F55A4', RED = '#B3402B', MUTED = '#6B6458', HL = '#F4EACB';

  E.M = M;
  E.C = C;
  E.COLORS = { INK, BLUE, RED, MUTED, HL };
  E.K = M.indicators.map(i => i.key);

  /** Lookups. */
  E.ind = k => M.indicators.find(i => i.key === k);
  E.dec = k => M.decisions.find(d => d.key === k);
  E.decById = id => M.decisions.find(d => d.id === id);
  E.opt = (dk, ok) => { const d = E.dec(dk); return d ? d.options.find(o => o.key === ok) : undefined; };
  E.rule = id => M.rules.find(r => r.id === id) || M.interactions.find(x => x.id === id);
  E.evid = id => M.evidence.find(e => e.id === id);
  E.defaults = () => Object.fromEntries(M.decisions.map(d => [d.key, d.def]));

  /** Formatting: signed deltas use the true minus sign, as in the design spec. */
  E.sgn = n => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n);
  E.num = n => (n < 0 ? '−' + Math.abs(n) : String(n));
  E.band = s => (s < 40 ? 'Low' : s < 70 ? 'Moderate' : 'High');
  E.col = s => (s < 40 ? RED : s < 70 ? INK : BLUE);
  E.dcol = n => (n > 0 ? BLUE : n < 0 ? RED : INK);
  E.fmt = n => n.toLocaleString('en-US');

  /**
   * Build DOM without innerHTML. h('div', { class, style: {...}, on: { click }, text, ...attrs }, ...children)
   * Use 'svg:rect' for SVG elements.
   */
  E.h = function h(tag, props, ...kids) {
    const el = tag.startsWith('svg:') ? document.createElementNS('http://www.w3.org/2000/svg', tag.slice(4)) : document.createElement(tag);
    if (props) {
      for (const [k, v] of Object.entries(props)) {
        if (v === null || v === undefined || v === false) continue;
        if (k === 'class') el.setAttribute('class', v);
        else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
        else if (k === 'on') for (const [ev, fn] of Object.entries(v)) el.addEventListener(ev, fn);
        else if (k === 'text') el.textContent = v;
        else el.setAttribute(k, v === true ? '' : v);
      }
    }
    kids.flat(Infinity).forEach(c => {
      if (c === null || c === undefined || c === false) return;
      el.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
    });
    return el;
  };
  E.clear = el => { while (el.firstChild) el.removeChild(el.firstChild); return el; };

  /** Policy <-> 8-digit code (one option index per decision, D1–D8), used in links such as simulator.html#p=00100000. */
  E.encode = d => M.decisions.map(x => Math.max(0, x.options.findIndex(o => o.key === d[x.key]))).join('');
  E.decode = code => {
    if (!/^\d+$/.test(code || '') || code.length !== M.decisions.length) return null;
    const d = {};
    for (let i = 0; i < M.decisions.length; i++) {
      const o = M.decisions[i].options[+code[i]];
      if (!o) return null;
      d[M.decisions[i].key] = o.key;
    }
    return d;
  };
  E.params = () => {
    const out = {};
    const add = s => s.replace(/^[?#]/, '').split('&').forEach(kv => {
      if (!kv || kv.indexOf('=') < 0) return;
      const i = kv.indexOf('=');
      out[decodeURIComponent(kv.slice(0, i))] = decodeURIComponent(kv.slice(i + 1));
    });
    add(location.search);
    add(location.hash);
    return out;
  };
  E.anchor = () => { const a = location.hash.slice(1); return a && a.indexOf('=') < 0 ? decodeURIComponent(a) : null; };
  E.backLink = () => {
    const p = E.params();
    if (p.from !== 'sim') return null;
    const href = 'simulator.html' + (E.decode(p.p) ? '#p=' + p.p : '');
    return E.h('a', { class: 'btn-back', href }, '← Back to the simulator · your policy is kept');
  };

  /** Pop-ups: hover shows them for mouse users; click pins them; focus opens them for keyboard users; Escape closes.
   *  They are placed against the viewport (position: fixed), so a scrolling table such as the ledger cannot clip
   *  them and they always stay on screen, even at phone width. */
  let uid = 0;
  const open = new Set();
  function place(trigger, pop) {
    const gap = 8, edge = 8;
    const r = trigger.getBoundingClientRect();
    const vw = document.documentElement.clientWidth, vh = window.innerHeight;
    Object.assign(pop.style, { position: 'fixed', left: '0px', top: '0px', right: 'auto', bottom: 'auto' });
    const pw = pop.offsetWidth, ph = pop.offsetHeight;
    const below = pop.classList.contains('below');
    let top = below ? r.bottom + gap : r.top - ph - gap;
    if (!below && top < edge) top = r.bottom + gap;                                            // no room above: open below
    else if (below && top + ph > vh - edge && r.top - ph - gap >= edge) top = r.top - ph - gap; // no room below: open above
    const left = Math.max(edge, Math.min(below ? r.left : r.right - pw, vw - pw - edge));
    pop.style.left = Math.round(left) + 'px';
    pop.style.top = Math.round(top) + 'px';
  }
  function wire(trigger, pop, wrap) {
    let pinned = false;
    const show = () => { pop.hidden = false; place(trigger, pop); trigger.setAttribute('aria-expanded', 'true'); open.add(close); };
    const hide = () => { if (pinned) return; pop.hidden = true; trigger.setAttribute('aria-expanded', 'false'); open.delete(close); };
    function close() { pinned = false; pop.hidden = true; trigger.setAttribute('aria-expanded', 'false'); open.delete(close); }
    trigger.addEventListener('mouseenter', show);
    wrap.addEventListener('mouseleave', hide);
    trigger.addEventListener('focus', show);
    wrap.addEventListener('focusout', ev => { if (!wrap.contains(ev.relatedTarget)) { pinned = false; hide(); } });
    trigger.addEventListener('click', ev => { ev.preventDefault(); if (pinned) close(); else { pinned = true; show(); } });
    close.place = () => place(trigger, pop);
    wrap._close = close;
  }
  if (typeof document !== 'undefined') {
    const follow = () => open.forEach(f => f.place());
    window.addEventListener('scroll', follow, { capture: true, passive: true });
    window.addEventListener('resize', follow);
    document.addEventListener('keydown', ev => { if (ev.key === 'Escape') Array.from(open).forEach(f => f()); });
    document.addEventListener('click', ev => {
      Array.from(document.querySelectorAll('.pop-wrap')).forEach(w => { if (!w.contains(ev.target) && w._close && !w.querySelector('.pop').hidden) w._close(); });
    });
  }

  /** An exhibit chip (evidence ID) with its source in a pop-up. ctx.p keeps the current policy when linking away. */
  E.exhibit = function (id, ctx) {
    const h = E.h, e = E.evid(id) || { id, cite: '', use: '', by: '', where: '' };
    const pid = 'pop' + (++uid);
    const href = 'references.html' + (ctx && ctx.p ? '?from=sim&p=' + ctx.p : '') + '#' + id;
    const pop = h('span', { class: 'pop', role: 'tooltip', id: pid, hidden: true },
      h('span', { class: 'ph' }, id + ' · EXHIBIT'),
      h('span', { class: 'pc' }, e.cite),
      e.use ? h('span', { class: 'pu' }, e.use) : null,
      h('span', { class: 'pv' }, 'Verified by ' + e.by + ' · ' + e.where),
      h('a', { href }, 'Open in References →'));
    const btn = h('button', { type: 'button', class: 'ev-chip', 'aria-expanded': 'false', 'aria-controls': pid, 'aria-label': id + ': ' + e.cite }, id);
    const wrap = h('span', { class: 'pop-wrap' }, btn, pop);
    wire(btn, pop, wrap);
    return wrap;
  };

  /** A small "i" button that opens a pop-up below it. */
  E.info = function (label, body) {
    const h = E.h, pid = 'pop' + (++uid);
    const pop = h('span', { class: 'pop below', role: 'tooltip', id: pid, hidden: true }, body);
    const btn = h('button', { type: 'button', class: 'info', 'aria-expanded': 'false', 'aria-controls': pid, 'aria-label': 'About ' + label }, 'i');
    const wrap = h('span', { class: 'pop-wrap' }, btn, pop);
    wire(btn, pop, wrap);
    return wrap;
  };

  /** A rubber stamp (blue or red) that drops in with the ethosStamp animation. */
  E.stamp = (text, color) => E.h('span', { class: 'stamp ' + (color === 'red' ? 'red' : 'blue') }, text);

  /** Footer disclaimer comes from the design spec. */
  if (typeof document !== 'undefined') document.addEventListener('DOMContentLoaded', () => {
    const d = document.getElementById('disclaimer');
    if (d && C.disclaimer) d.textContent = C.disclaimer;
    const v = document.getElementById('spec-version');
    if (v) v.textContent = 'Design spec ' + C.version;
  });
})();
