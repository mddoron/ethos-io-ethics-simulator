/**
 * tester/tests/global.tests.js — things every page must do: load without errors, the §2.1 menu,
 * header / footer, no frameworks, layout at phone and laptop width, accessible names, working links.
 */
(function () {
  'use strict';
  const T = window.Tester, U = T.util;

  T.suite('global', 'All pages', 'tests/global.tests.js', (tc, S) => {
    const pages = () => S.menu.map(m => m.file.replace(/^.*\//, '')).filter(f => /\.html$/.test(f));
    const PAGES = ['index.html', 'simulator.html', 'model.html', 'references.html'];
    const txt = el => T.harness.text(el);

    PAGES.forEach((p, i) => tc({
      id: 'GLB-L' + (i + 1), title: p + ' loads and builds its content with no errors', ref: 'F-G1 · F-G4', covers: ['TC-21'],
      steps: 'Load ' + p + ' with error hooks installed before its scripts run.', expected: 'HTTP 200, content built, no uncaught errors, failed loads or console errors',
      run: async (ctx, t) => {
        const r = await ctx.site.pageErrors(p);
        t.eq('HTTP status', 200, r.status);
        t.ok('Content built', r.built);
        const errs = r.errors.filter(e => !/fonts\.(googleapis|gstatic)/.test(e));
        t.eq('Errors', '', errs.join(' | '));
        if (r.errors.length > errs.length) t.warn('Web fonts did not load (offline?): ' + r.errors.filter(e => errs.indexOf(e) < 0).join(' | '));
      } }));

    tc({ id: 'GLB-01', title: 'Menu matches §2.1 on every page, with the current page marked', ref: '§2.1 · F-G2', covers: ['TC-21'],
      steps: 'Open each page; read the main navigation.', expected: () => S.menu.map(m => m.label + ' → ' + m.file).join(' · '),
      run: async (ctx, t) => {
        t.eq('Pages in §2.1', PAGES.join(' '), pages().join(' '));
        for (const p of PAGES) {
          const pg = await ctx.site.page(p), links = pg.$$('nav.tabs a');
          t.eq(p + ' · labels', S.menu.map(m => m.label).join(' | '), links.map(txt).join(' | '));
          t.eq(p + ' · links', S.menu.map(m => m.file.replace(/^.*\//, '')).join(' '), links.map(a => a.getAttribute('href')).join(' '));
          t.eq(p + ' · current page', p, (links.find(a => a.getAttribute('aria-current') === 'page') || { getAttribute: () => '(none)' }).getAttribute('href'));
          t.ok(p + ' · nav is labelled', pg.$('nav.tabs').getAttribute('aria-label'));
          pg.close();
        }
      } });

    tc({ id: 'GLB-02', title: 'Footer: the §1.5 disclaimer and the spec version on every page', ref: '§1.5 · F-G5', covers: ['TC-22'],
      steps: 'Read the footer of each page.', expected: () => '“' + S.disclaimer + '” · Design spec ' + S.version,
      run: async (ctx, t) => {
        for (const p of PAGES) {
          const pg = await ctx.site.page(p);
          U.sameText(t, p + ' · disclaimer', S.disclaimer, txt(pg.doc.getElementById('disclaimer')));
          t.eq(p + ' · version', 'Design spec ' + S.version, txt(pg.doc.getElementById('spec-version')));
          t.eq(p + ' · language', 'en', pg.doc.documentElement.lang);
          t.ok(p + ' · has a title', pg.doc.title);
          pg.close();
        }
      } });

    tc({ id: 'GLB-03', title: 'Plain HTML, CSS and JavaScript: no frameworks or build step', ref: 'F-G4 · §3.1', covers: ['TC-21'],
      steps: 'List every script and stylesheet each page loads.', expected: 'Only local js/*.js and css/*.css (web fonts allowed); no React, Vue, jQuery, Angular, Svelte',
      run: async (ctx, t) => {
        for (const p of PAGES) {
          const pg = await ctx.site.page(p);
          const src = pg.$$('script[src]').map(s => s.getAttribute('src'));
          t.eq(p + ' · external scripts', '', src.filter(s => /^(https?:)?\/\//.test(s) && !/chart\.js|chart\.umd/i.test(s)).join(' '));
          t.eq(p + ' · frameworks', '', ['React', 'Vue', 'jQuery', 'angular', 'Svelte', '$'].filter(g => pg.win[g] && g !== '$').join(' '));
          t.ok(p + ' · scripts are local js/', src.every(s => /^js\/[\w-]+\.js$/.test(s) || /chart/i.test(s)), src.join(' '));
          pg.close();
        }
      } });

    [[375, 812, 'phone'], [1366, 900, 'laptop']].forEach(([w, hgt, name]) => tc({
      id: 'GLB-W' + w, title: 'Readable at ' + w + ' px (' + name + '): no sideways scrolling', ref: 'F-G3', covers: ['TC-20'],
      steps: 'Load every page in a ' + w + '×' + hgt + ' frame; compare the page width with the frame width.', expected: 'No page is wider than the screen (wide tables may scroll inside their own box)',
      run: async (ctx, t) => {
        for (const p of PAGES) {
          const pg = await ctx.site.page(p, { width: w, height: hgt });
          await T.harness.wait(80);
          const sw = pg.doc.documentElement.scrollWidth, cw = pg.doc.documentElement.clientWidth;
          const wide = sw > cw + 1 ? pg.$$('body *').filter(el => { const r = el.getBoundingClientRect(); return r.right > cw + 1 && !el.closest('.scroll-x, .ledger, .pop'); }).slice(0, 4).map(el => el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.split(' ')[0] : '')) : [];
          t.ok(p + ' fits ' + w + ' px', sw <= cw + 1, 'page is ' + sw + ' px wide; overflowing: ' + wide.join(', '));
          pg.close();
        }
      } }));

    // Team review (v0.7.1): the top menu stays visible while scrolling, and each page has a section bar. Since 0.8 the
    // bar never cuts a link off: links that don't fit move into a "More" menu (on phones, a section picker).
    [[375, 812, 'phone'], [1366, 900, 'laptop']].forEach(([w, hgt, name]) => tc({
      id: 'GLB-S' + w, title: 'Sticky menu and section bar at ' + w + ' px (' + name + '): every section one click away', ref: 'Team review (v0.7.1) · F-G2 · F-G3', covers: ['TC-20'],
      steps: 'On every page in a ' + w + '×' + hgt + ' frame: scroll halfway and check the menu and the section bar are on screen; check every section is in the bar or its menu and no link is cut off; open and close the menu; click the first and last section.',
      expected: 'Menu tabs and section bar stay visible; every section reachable; no clipped links; the menu opens, and Escape closes it; a section link lands just below the bars',
      run: async (ctx, t) => {
        for (const p of PAGES) {
          const pg = await ctx.site.page(p, { width: w, height: hgt }), win = pg.win, doc = pg.doc;
          // No smooth scrolling, so a click lands at once (the site asks matchMedia for reduced motion).
          const mm = win.matchMedia.bind(win);
          win.matchMedia = q => (/prefers-reduced-motion:\s*reduce/.test(q) ? { matches: true, media: q, addEventListener() {}, removeEventListener() {} } : mm(q));
          doc.documentElement.style.scrollBehavior = 'auto';  // the page scrolls smoothly (html { scroll-behavior: smooth })
          await T.harness.wait(120);
          const nav = pg.$('nav.secnav');
          if (!t.ok(p + ' · section bar present', nav)) { pg.close(); continue; }
          const shown = el => !!el && el.offsetParent !== null && win.getComputedStyle(el).visibility !== 'hidden';
          // Phone-only links (Consequences: on desktop that panel sits beside the decisions) count only at phone width.
          const all = Array.from(new Set(Array.from(nav.querySelectorAll('a[href^="#"]')).filter(a => w <= 760 || !a.classList.contains('only-phone')).map(a => a.getAttribute('href'))));
          // Every section has a target, and is reachable: in the row, or in the menu behind a visible button.
          t.eq(p + ' · every section has a target', '', all.filter(h => !doc.getElementById(h.slice(1))).join(' '));
          const nr = nav.getBoundingClientRect();
          const rowLinks = Array.from(nav.querySelectorAll('.secnav-row a')).filter(shown);
          const cut = rowLinks.filter(a => { const r = a.getBoundingClientRect(); return r.left < nr.left - 1 || r.right > nr.right + 1 || a.scrollWidth > a.clientWidth + 1; });
          t.eq(p + ' · links cut off', '', cut.map(a => txt(a)).join(', '));
          const more = nav.querySelector('.secnav-more'), menu = nav.querySelector('.secnav-menu');
          const viaMenu = shown(more) && menu ? Array.from(menu.querySelectorAll('a')).map(a => a.getAttribute('href')) : [];
          const reach = new Set(rowLinks.map(a => a.getAttribute('href')).concat(viaMenu));
          t.eq(p + ' · sections out of reach', '', all.filter(h => !reach.has(h)).join(' '));
          if (shown(more)) {
            T.harness.click(more); await T.harness.wait(30);
            t.ok(p + ' · menu opens', !menu.hidden && more.getAttribute('aria-expanded') === 'true');
            doc.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await T.harness.wait(30);
            t.ok(p + ' · Escape closes the menu', menu.hidden && more.getAttribute('aria-expanded') === 'false');
            if (w <= 760) t.ok(p + ' · phone shows the section picker', nav.classList.contains('picker'));
          }
          // A section link lands just below the sticky bars (16 px gap), unless the page can't scroll that far.
          const stick = parseFloat(win.getComputedStyle(doc.documentElement).getPropertyValue('--stick')) || 0;
          const byHref = h => Array.from(nav.querySelectorAll('a')).find(a => a.getAttribute('href') === h && (shown(a) || viaMenu.indexOf(h) >= 0));
          for (const h of [all[0], all[all.length - 1]]) {
            const a = byHref(h); if (!a) continue;
            win.scrollTo({ top: 0, behavior: 'instant' }); await T.harness.wait(30);
            a.click(); await T.harness.wait(150);
            const top = doc.getElementById(h.slice(1)).getBoundingClientRect().top;
            const atEnd = win.scrollY + win.innerHeight >= doc.documentElement.scrollHeight - 2;
            t.ok(p + ' · ' + txt(a) + ' lands below the bars', Math.abs(top - (stick + 16)) <= 4 || (atEnd && top >= stick), 'top ' + Math.round(top) + ' px, bars ' + Math.round(stick) + ' px');
          }
          // Halfway down, the menu tabs and the section bar are still on screen.
          win.scrollTo({ top: (doc.documentElement.scrollHeight - win.innerHeight) / 2, behavior: 'instant' }); await T.harness.wait(80);
          const tr = pg.$('nav.tabs').getBoundingClientRect(), sr = nav.getBoundingClientRect();
          t.ok(p + ' · menu tabs visible after scrolling', tr.top >= -1 && tr.bottom <= win.innerHeight && tr.height > 0, 'tabs at ' + Math.round(tr.top) + '–' + Math.round(tr.bottom) + ' px');
          t.ok(p + ' · section bar visible after scrolling', sr.top >= tr.bottom - 1 && sr.top <= tr.bottom + 4, 'bar at ' + Math.round(sr.top) + ' px, tabs end ' + Math.round(tr.bottom) + ' px');
          pg.close();
        }
      } }));

    tc({ id: 'GLB-04', title: 'Every control has an accessible name; images and charts are labelled', ref: 'F-G3', covers: ['TC-20'],
      steps: 'On each page list buttons, links, inputs, selects and svg images; compute each name.', expected: 'None without a name',
      run: async (ctx, t) => {
        for (const p of PAGES) {
          const pg = await ctx.site.page(p);
          const ctl = pg.$$('button, a[href], input, select, textarea, [role=img], iframe');
          const unnamed = ctl.filter(el => !(el.tagName === 'IFRAME' ? el.title : T.harness.accName(el)).trim());
          t.eq(p + ' · controls without a name (of ' + ctl.length + ')', '', unnamed.slice(0, 8).map(el => el.outerHTML.slice(0, 80)).join(' | '));
          const imgs = pg.$$('img').filter(i => !i.hasAttribute('alt'));
          t.eq(p + ' · images without alt', 0, imgs.length);
          t.eq(p + ' · one h1', 1, pg.$$('h1').length);
          pg.close();
        }
      } });

    tc({ id: 'GLB-05', title: 'Every internal link resolves to a page and an anchor', ref: 'F-G2', covers: ['TC-21'],
      steps: 'Collect every same-site link on the four pages; fetch each page; check each #anchor exists (simulator #p= / #brief= are app links).', expected: 'No broken links',
      run: async (ctx, t) => {
        const links = new Set();
        // A hash-only link (#section, as in the "On this page" bar) points into the page it sits on.
        for (const p of PAGES) { const pg = await ctx.site.page(p); pg.$$('a[href]').map(a => a.getAttribute('href')).filter(h => !/^(https?:|mailto:)/.test(h)).map(h => (h.charAt(0) === '#' ? p + h : h)).forEach(h => links.add(h)); pg.close(); }
        const files = {};
        for (const h of links) {
          const f = h.split(/[?#]/)[0] || 'index.html';
          if (!files[f]) files[f] = await fetch(T.harness.siteUrl(f), { cache: 'no-store' }).then(r => r.status).catch(() => 0);
          t.eq(h + ' · page', 200, files[f]);
        }
        const anchors = Array.from(links).filter(h => /#[^=]+$/.test(h) && !/#(p|brief)=/.test(h));
        const byPage = {}; anchors.forEach(h => { const [f, a] = h.split('#'); (byPage[f.split('?')[0] || 'index.html'] = byPage[f.split('?')[0] || 'index.html'] || []).push(a); });
        for (const f of Object.keys(byPage)) {
          const pg = await ctx.site.page(f);
          byPage[f].forEach(a => t.ok(f + '#' + a + ' · anchor exists', pg.doc.getElementById(a)));
          pg.close();
        }
        t.actual = links.size + ' links checked';
      } });

    tc({ id: 'GLB-06', title: 'Works on a touch screen and on GitHub Pages', ref: 'F-G1 · F-G3', covers: ['TC-20', 'TC-21'],
      steps: 'Open the published GitHub Pages URL on a phone; tap through every page, a few levers, a preset, a pop-up and a brief.', expected: 'Everything works by touch; the published site matches this build',
      run: async (ctx, t) => {
        t.manual('Do by hand on a real phone' + (S.group.pagesUrl && !U.tbd(S.group.pagesUrl) ? ' at ' + S.group.pagesUrl : '; §0 GitHub Pages URL is still ' + (S.group.pagesUrl || 'empty')) + '. Tap: each nav tab, three levers, a preset, an “i” tooltip and an exhibit chip (tap again to close), and Brief 01.');
      } });
  });
})();
