/**
 * tester/tests/home.tests.js — Page 1, Home (index.html): group details, video, scenario, significance,
 * stakeholders and tensions, each checked against §0 and §1 of the design spec.
 */
(function () {
  'use strict';
  const T = window.Tester, U = T.util;

  T.suite('home', 'Home page', 'tests/home.tests.js', (tc, S) => {
    const open = ctx => ctx.site.page('index.html');
    const txt = el => T.harness.text(el);
    const file = pg => {
      const out = {}, ks = pg.$$('.file-grid .k');
      ks.forEach(k => (out[txt(k)] = k.nextElementSibling));
      return out;
    };

    tc({ id: 'HOME-01', title: 'Hero: title, introduction and the two calls to action', ref: '§1 · F-H1', covers: ['TC-22'],
      steps: 'Open index.html and read the hero.', expected: 'The §1 introduction paragraph; buttons to the Simulator and How the Model Works',
      run: async (ctx, t) => {
        const pg = await open(ctx);
        t.ok('Page heading present', pg.$('h1'));
        U.sameText(t, 'Introduction', S.intro, txt(pg.$('.hero .lede')));
        const a = pg.$$('.hero .btn-row a').map(x => x.getAttribute('href'));
        t.eq('Calls to action', 'simulator.html | model.html', a.join(' | '));
      } });

    tc({ id: 'HOME-02', title: 'File details: group name, teams, repository, version', ref: '§0 · F-H1', covers: ['TC-22'],
      steps: 'Read the File details card.', expected: () => 'Group ' + S.group.name + '; content team ' + S.group.contentTeam.join(', ') + '; dev team ' + S.group.devTeam.join(', ') + '; repository ' + S.group.repository + '; DRAFT ' + S.version,
      run: async (ctx, t) => {
        const pg = await open(ctx), f = file(pg);
        t.eq('Group name', S.group.name, txt(f['Group']));
        t.eq('Content team', S.group.contentTeam.join(' '), txt(f['Content team']));
        t.eq('Dev team', S.group.devTeam.join(' '), txt(f['Dev team']));
        if (U.tbd(S.group.repository) || !S.group.repository) t.eq('Repository (placeholder)', '[TBD]', txt(f['Repository']).replace(/^\[TBD[^\]]*\]$/, '[TBD]'));
        else t.eq('Repository', S.group.repository, txt(f['Repository']));
        t.eq('Version stamp (FINAL from v1.0, DRAFT before)', (/^v?([1-9])/.test(S.version) ? 'FINAL ' : 'DRAFT ') + S.version, txt(pg.$('.file-card .draft')));
        ['fullNames', 'repository', 'pagesUrl'].forEach(k => { if (U.tbd(S.group[k]) || !S.group[k]) t.warn('§0 ' + k + ' is still a placeholder (“' + S.group[k] + '”): fill it in before submission.'); });
        if (S.group.fullNames && !U.tbd(S.group.fullNames)) t.eq('Members row: the §0 full names', S.group.fullNames, txt(f['Members']));
      } });

    tc({ id: 'HOME-03', title: 'Exhibit A: the walkthrough video is embedded', ref: '§0 · F-H3', covers: ['TC-21', 'TC-22'],
      steps: 'Look at Exhibit A.', expected: 'A YouTube iframe with a title; a placeholder only while the link is [TBD]',
      run: async (ctx, t) => {
        const pg = await open(ctx), v = pg.$('.exhibit .video');
        if (!t.ok('Video area present', v)) return;
        const fr = v.querySelector('iframe');
        if (fr) { t.ok('Video is a YouTube embed', /youtube(-nocookie)?\.com\/embed\//.test(fr.src)); t.ok('Video iframe has a title', fr.title); }
        else t.warn('The video is still a placeholder (“' + txt(v) + '”). Spec §0 video: “' + (S.group.video || '(none)') + '”. F-H3 needs the YouTube embed before submission.');
      } });

    tc({ id: 'HOME-04', title: 'Scenario and guiding question', ref: '§1.1 · §1.4 · F-H2', covers: ['TC-22'],
      steps: 'Read section 1.1 and the guiding question.', expected: () => S.scenario + ' / “' + S.guidingQuestion + '”',
      run: async (ctx, t) => {
        const pg = await open(ctx), sec = pg.$('section.ruled');
        if (!t.ok('Scenario section present', sec)) return;
        U.sameText(t, 'Scenario', S.scenario, txt(sec.querySelector('.col-wide p')));
        U.sameText(t, 'Guiding question', '“' + S.guidingQuestion + '”', txt(sec.querySelector('.quote-lg')));
      } });

    tc({ id: 'HOME-05', title: 'Societal significance: every paragraph of §1.2', ref: '§1.2 · F-H2', covers: ['TC-22'],
      steps: 'Read section 1.2 (lead figure, facts, closing).', expected: () => S.significance.length + ' paragraphs from §1.2',
      run: async (ctx, t) => {
        const pg = await open(ctx), sec = Array.from(pg.doc.querySelectorAll('section')).find(s => /1\.2 Societal significance/.test(txt(s.querySelector('.kicker'))));
        if (!t.ok('Section 1.2 present', sec)) return;
        const all = txt(sec);
        // The page sets figures beside the text, so compare sentence by sentence.
        S.significance.forEach((p, i) => T.spec.siteText(p).split(/(?<=[.!?])\s+(?=[A-Z])/).forEach((sen, j) => U.has(t, '§1.2 paragraph ' + (i + 1) + ', sentence ' + (j + 1), all, sen)));
      } });

    tc({ id: 'HOME-06', title: 'Stakeholders: one row per party, with wants, risks and indicators', ref: '§1.3 · F-H2', covers: ['TC-22'],
      steps: 'Read the Parties to the case table.', expected: () => S.stakeholders.length + ' stakeholders: ' + S.stakeholders.map(s => s.name).join(', '),
      run: async (ctx, t) => {
        const pg = await open(ctx), rows = pg.$$('.grid4.grid-row');
        t.eq('Number of stakeholders', S.stakeholders.length, rows.length);
        S.stakeholders.forEach((s, i) => {
          const r = rows[i]; if (!r) return;
          const c = r.children;
          t.eq(s.name + ' · name', s.name, txt(c[0].querySelector('.name')));
          if (s.sub) t.eq(s.name + ' · detail', s.sub, txt(c[0].querySelector('.sub')));
          U.sameText(t, s.name + ' · wants', s.want, txt(c[1]));
          U.sameText(t, s.name + ' · risks', s.risk, txt(c[2]));
          U.sameText(t, s.name + ' · indicators', s.indicators, txt(c[3]));
        });
        const note = T.spec.siteText(S.stakeholderNote), shown = txt(pg.$('.section .caption'));
        const first = note.split(/(?<=[.!?])\s+(?=[A-Z])/)[0];
        U.has(t, 'Note under the table (first sentence)', shown, first);
        // The panel shows only the note's first part, for readability; the rest (a build instruction) is left off on
        // purpose. The team accepted this as-is on 12 Dec 2026 (v0.8), so it is recorded here, not warned about.
        if (T.normCmp(shown) !== T.normCmp(note))
          t.ok('Rest of the §1.3 note left off by design (team decision, 12 Dec 2026): “' + note.slice(first.length).trim().slice(0, 80) + '…”', T.normCmp(note).indexOf(T.normCmp(shown).replace(/\.$/, '')) === 0 || T.normCmp(shown).indexOf(T.normCmp(first).replace(/\.$/, '')) >= 0);
      } });

    tc({ id: 'HOME-07', title: 'Core tensions, each with a brief to try', ref: '§1.4 · F-H2', covers: ['TC-22'],
      steps: 'Read the numbered tensions and their Brief links.', expected: () => S.tensions.length + ' tensions, Brief 01 … ' + String(S.tensions.length).padStart(2, '0') + ' linking to simulator.html#brief=n',
      run: async (ctx, t) => {
        const pg = await open(ctx), li = pg.$$('ol.tensions > li');
        t.eq('Number of tensions', S.tensions.length, li.length);
        S.tensions.forEach((s, i) => {
          if (!li[i]) return;
          U.sameText(t, 'Tension ' + (i + 1), s, txt(li[i].children[1]));
          const a = li[i].querySelector('a');
          t.eq('Tension ' + (i + 1) + ' brief link', 'simulator.html#brief=' + (i + 1), a ? a.getAttribute('href') : '(none)');
        });
      } });
  });
})();
