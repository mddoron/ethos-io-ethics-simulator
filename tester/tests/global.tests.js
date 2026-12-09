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
