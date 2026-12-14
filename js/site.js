/**
 * js/site.js — helpers shared by all four pages: lookups, formatting, DOM building, URL state,
 * exhibit chips and info pop-ups (open on click or keyboard focus, not hover only).
 * Author: Dev Team (Romilton Sumawang, Michael Doron). Built with Claude (Anthropic); see the AI-use declaration on Page 4.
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

  /**
   * Section navigation ("On this page"): one link per section of the current page, in a bar that stays
   * under the sticky header. Each entry is [label, finder]; a finder returns the element to scroll to,
   * and entries whose element is missing are left out.
   *
   * The bar has no separate label, so it looks the same on every page. On wider screens it is one row that never
   * cuts a link off: links that don't fit move from the end into a "More" menu, and while the section being read
   * is in that menu the button shows its name. On phones (and on any screen where fewer than two links would fit)
   * every link goes into the menu and the button becomes a section picker, "On this page · <section> ⌄".
   */
  const head = el => ((el.querySelector('.kicker, .label, h1, h2, h3') || el).textContent || '').trim();
  const sec = (sel, re) => () => Array.from(document.querySelectorAll(sel)).find(e => !re || re.test(head(e))) || null;
  const h2 = re => () => Array.from(document.querySelectorAll('#app h2')).find(e => re.test(e.textContent.trim())) || null;
  const SECTIONS = {
    'index.html': [['Overview', sec('#app > .hero')], ['Video', sec('#app > .exhibit')], ['Scenario', sec('#app > section', /^1\.1\b/)],
      ['Significance', sec('#app > section', /^1\.2\b/)], ['Stakeholders', sec('#app > section', /^1\.3\b/)], ['Tensions', sec('#app > section', /^1\.4\b/)]],
    'simulator.html': [['Decisions', sec('#app .decisions')], ['Consequences', sec('#app .conseq'), 'phone'], ['Lens readings', h2(/^Four lenses/)],
      ['Why the scores changed', h2(/^Why the scores changed/)], ['Who gains, who loses', h2(/^Who gains/)], ['Trade-off', h2(/^The trade-off/)],
      ['Policy space', h2(/^The policy space/)]],
    'model.html': [['Formula', sec('#app > .formula-band')], ['Starting policy', h2(/^The starting policy/)], ['Model checks', h2(/^Model checks/)],
      ['Rule matrix', h2(/^Main-effect rule matrix/)], ['Interactions', h2(/^Interaction rules/)], ['Areas and lenses', h2(/^Three areas/)],
      ['Four lenses', h2(/^Four lenses/)], ['Course concepts', h2(/^Course concepts/)], ['Limitations', h2(/^Assumptions and limitations/)]],
    'references.html': [['Evidence register', h2(/^Evidence register/)], ['AI use', h2(/^Declaration of AI use/)], ['Who did what', h2(/^Who did what/)]],
  };
  const pageName = () => (location.pathname.split('/').pop() || 'index.html');

  function sectionNav() {
    const app = document.getElementById('app');
    const items = (SECTIONS[pageName()] || []).map(([label, find, only]) => ({ label, el: find(), only })).filter(x => x.el);
    if (!app || items.length < 2) return null;
    let n = 0;
    items.forEach(x => { if (!x.el.id) x.el.id = 'sec-' + (++n) + '-' + x.label.toLowerCase().replace(/[^a-z]+/g, '-').replace(/-$/, ''); });
    // 'phone' links show only on narrow screens (on desktop the Consequences panel already sits beside the decisions).
    const phone = matchMedia('(max-width: 760px)');
    const shown = x => !x.only || phone.matches;
    let clicked = null, cur = -1, queued = false, inRow = items.length, picker = false, tight = false;
    // The longest section name on any page. The picker drops its "On this page" prefix when that name wouldn't fit
    // beside it (very narrow phones), so at a given width every page shows the prefix or none does.
    const longest = Object.keys(SECTIONS).reduce((a, p) => SECTIONS[p].reduce((b, [t]) => (t.length > b.length ? t : b), a), '');
    // Scroll without changing the URL: the Simulator keeps the policy in the hash (#p=…).
    const go = x => ev => {
      ev.preventDefault();
      clicked = x;
      closeMenu();
      x.el.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      if (!x.el.hasAttribute('tabindex')) x.el.setAttribute('tabindex', '-1');
      x.el.focus({ preventScroll: true });
      queue(); // a section beside the current one needs no scroll, so no scroll event: update now
    };
    const link = x => E.h('a', { href: '#' + x.el.id, class: x.only ? 'only-' + x.only : null, on: { click: go(x) } }, x.label);
    const links = items.map(link), menuLinks = items.map(link); // the row, and the same links in the "More" menu
    const row = E.h('div', { class: 'secnav-row' }, links);
    const moreText = E.h('span', { class: 'txt' }, 'More');
    const more = E.h('button', { type: 'button', class: 'secnav-more', 'aria-expanded': 'false', 'aria-controls': 'secnav-menu' },
      E.h('span', { class: 'pre' }, 'On this page'), moreText, E.h('span', { class: 'chev', 'aria-hidden': 'true' }));
    const menu = E.h('ul', { class: 'secnav-menu', id: 'secnav-menu', hidden: true }, menuLinks.map(a => E.h('li', null, a)));
    const moreWrap = E.h('div', { class: 'secnav-more-wrap', hidden: true }, more, menu);
    const nav = E.h('nav', { class: 'secnav', 'aria-label': 'On this page' }, row, moreWrap);
    app.insertBefore(nav, app.firstChild);

    // The menu opens under its button and closes on a choice, Escape, a click elsewhere, or focus leaving it.
    function openMenu() {
      menu.hidden = false;
      more.setAttribute('aria-expanded', 'true');
      menu.style.left = menu.style.right = '';
      const r = menu.getBoundingClientRect(), vw = document.documentElement.clientWidth;
      if (r.left < 8) { menu.style.left = '0'; menu.style.right = 'auto'; }
      else if (r.right > vw - 8) { menu.style.right = '0'; menu.style.left = 'auto'; }
    }
    function closeMenu() {
      if (menu.hidden) return;
      menu.hidden = true;
      more.setAttribute('aria-expanded', 'false');
    }
    more.addEventListener('click', () => (menu.hidden ? openMenu() : closeMenu()));
    document.addEventListener('click', ev => { if (!moreWrap.contains(ev.target)) closeMenu(); });
    document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && !menu.hidden) { closeMenu(); more.focus(); } });
    moreWrap.addEventListener('focusout', ev => { if (ev.relatedTarget && !moreWrap.contains(ev.relatedTarget)) closeMenu(); });

    // The button names the section being read while that section is in the menu (always, in the picker).
    function setMore() {
      const named = picker || cur >= inRow;
      const label = named ? items[cur >= 0 ? cur : Math.max(0, items.findIndex(shown))].label : 'More';
      moreText.textContent = label;
      more.classList.toggle('current', named);
      more.setAttribute('aria-label', !named ? 'More sections' : picker && !tight ? 'On this page: ' + label + ' (section you are reading)'
        : label + ' (section you are reading): ' + (picker ? 'all sections' : 'more sections'));
    }
    // Fit the bar (see the note above). "More" is as wide as its longest possible label, so naming the section
    // being read never pushes another link out of the row.
    const fits = () => row.scrollWidth <= row.clientWidth + 1;
    function layout() {
      closeMenu();
      picker = tight = false;
      nav.classList.remove('picker', 'tight');
      more.style.minWidth = '';
      moreWrap.hidden = true;
      inRow = items.length;
      links.forEach(a => a.classList.remove('off'));
      if (!phone.matches && !fits()) {
        moreWrap.hidden = false;
        let w = 0;
        ['More'].concat(items.map(x => x.label)).forEach(t => { moreText.textContent = t; w = Math.max(w, more.offsetWidth); });
        more.style.minWidth = Math.ceil(w) + 'px';
        while (inRow > 0 && !fits()) links[--inRow].classList.add('off');
      }
      if (phone.matches || items.filter((x, k) => k < inRow && shown(x)).length < 2) {
        picker = true;
        nav.classList.add('picker');
        moreWrap.hidden = false;
        more.style.minWidth = '';
        while (inRow > 0) links[--inRow].classList.add('off');
        moreText.textContent = longest;
        tight = moreText.scrollWidth > moreText.clientWidth + 1;
        nav.classList.toggle('tight', tight);
      }
      menuLinks.forEach((a, k) => { a.parentNode.hidden = k < inRow || !shown(items[k]); });
      setMore();
    }

    // Highlight the section being read: the last one whose top has passed under the sticky bars.
    const spy = () => {
      queued = false;
      const line = (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--stick')) || 0) + 40;
      // The last section whose top has passed the line. Sections side by side (the trade-off and the policy
      // space) share a top: prefer the one just clicked, else the first. Links hidden at this width are skipped.
      const live = items.map((x, k) => ({ k, top: x.el.getBoundingClientRect().top, on: shown(x) })).filter(x => x.on);
      if (!live.length) return;
      const past = live.filter(x => x.top <= line);
      let i = live[0].k;
      if (past.length) {
        const best = Math.max(...past.map(x => x.top));
        const tied = past.filter(x => best - x.top < 30).map(x => x.k);
        i = clicked && tied.indexOf(items.indexOf(clicked)) >= 0 ? items.indexOf(clicked) : tied[0];
      }
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) { // page end: the last row of sections
        const lastTop = live[live.length - 1].top, row = live.filter(x => Math.abs(x.top - lastTop) < 30).map(x => x.k);
        i = clicked && row.indexOf(items.indexOf(clicked)) >= 0 ? items.indexOf(clicked) : row[0];
      }
      if (i === cur) return;
      if (cur >= 0) [links[cur], menuLinks[cur]].forEach(a => a.removeAttribute('aria-current'));
      [links[i], menuLinks[i]].forEach(a => a.setAttribute('aria-current', 'location'));
      cur = i;
      setMore();
    };
    const queue = () => { if (!queued) { queued = true; requestAnimationFrame(spy); } };
    window.addEventListener('scroll', queue, { passive: true });
    // Re-fit on resize (this runs before stickyMetrics measures the bar) and once the web fonts have loaded.
    window.addEventListener('resize', () => { layout(); queue(); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
    layout();
    spy();
    return nav;
  }

  /** Measure the sticky header and section bar and publish the offsets the CSS uses. */
  function stickyMetrics() {
    const top = document.querySelector('.site-top'), logo = top && top.querySelector('.logo');
    if (!top || !logo) return;
    const root = document.documentElement.style;
    const measure = () => {
      // Keep the logo and tabs on screen; on phones, where the tabs wrap under the logo, keep only the tabs.
      const tabs = top.querySelector('.tabs'), keep = window.innerWidth <= 760 && tabs ? tabs : logo;
      const hide = Math.max(0, Math.round(keep.getBoundingClientRect().top - top.getBoundingClientRect().top) - 10);
      const vis = top.offsetHeight - hide;
      const bar = document.querySelector('.secnav');
      root.setProperty('--hdr-top', -hide + 'px');
      root.setProperty('--hdr-vis', vis + 'px');
      root.setProperty('--stick', vis + (bar ? bar.offsetHeight : 0) + 'px');
    };
    measure();
    window.addEventListener('resize', measure);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
  }

  /** Footer disclaimer comes from the design spec. */
  if (typeof document !== 'undefined') document.addEventListener('DOMContentLoaded', () => {
    const d = document.getElementById('disclaimer');
    if (d && C.disclaimer) d.textContent = C.disclaimer;
    const v = document.getElementById('spec-version');
    if (v) v.textContent = 'Design spec ' + C.version;
    sectionNav();
    stickyMetrics();
  });
})();
