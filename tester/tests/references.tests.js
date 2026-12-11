/**
 * tester/tests/references.tests.js — Page 4, References, AI Use, and Contributions (references.html):
 * every source in the §3.8 evidence register, the §7 AI-use log and who did what (§8.5).
 */
(function () {
  'use strict';
  const T = window.Tester, U = T.util;

  T.suite('refs', 'References page', 'tests/references.tests.js', (tc, S) => {
    const open = (ctx, q) => ctx.site.page('references.html' + (q || ''));
    const txt = el => T.harness.text(el);

    tc({ id: 'REF-01', title: 'Title and register summary', ref: '§2.1 · §3.8 · F-R1', covers: ['TC-22'],
      steps: 'Open references.html; read the title and the register note.', expected: () => 'Title from §2.1 menu; “' + S.evidence.length + ' sources · APA style · ' + S.evidence.filter(e => e.by && !U.tbd(e.by)).length + ' verified by a member”',
      run: async (ctx, t) => {
        const pg = await open(ctx), m = S.menu.find(x => /references/i.test(x.file)) || {};
        t.eq('Page title', m.label || 'References, AI Use, and Contributions', txt(pg.$('h1')));
        t.eq('Register note', S.evidence.length + ' sources · APA style · ' + S.evidence.filter(e => e.by && !U.tbd(e.by)).length + ' verified by a member', txt(pg.$('.bar-head .note')));
      } });

    tc({ id: 'REF-02', title: 'Register lists exactly the §3.8 sources, in order', ref: '§3.8', covers: ['TC-22'],
      steps: 'List the evidence IDs on the page.', expected: () => S.evidence.map(e => e.id).join(' '),
      run: async (ctx, t) => {
        const pg = await open(ctx);
        t.eq('Evidence IDs', S.evidence.map(e => e.id).join(' '), pg.$$('.ev-row .eid').map(txt).join(' '));
        const ret = S.retired.map(r => r.id).filter(id => /^E\d+/.test(id));
        t.eq('Retired IDs (§8.3) not shown', '', ret.filter(id => pg.doc.getElementById(id)).join(' '));
      } });

    S.evidence.forEach(e => tc({
      id: 'REF-' + e.id, title: e.id + ' · ' + e.cite.slice(0, 70) + (e.cite.length > 70 ? '…' : ''), ref: '§3.8 ' + e.id, covers: ['TC-22'],
      steps: 'Read the ' + e.id + ' row.', expected: () => 'Citation, use, rules (' + (e.rules || 'none') + '), verified by ' + e.by + ', where and second check as in §3.8',
      run: async (ctx, t) => {
        const pg = await open(ctx), row = pg.doc.getElementById(e.id);
        if (!t.ok(e.id + ' row present', row)) return;
        const cite = row.querySelector('.cite'), citeText = txt(cite).replace(/\s*TO VERIFY$/, '');
        U.sameText(t, 'Citation', e.cite, citeText);
        if (e.use) U.sameText(t, 'How it is used', e.use, txt(row.querySelector('.use')));
        // Rule and interaction IDs must match exactly; other uses (lenses, sections) the page may summarise.
        const ids = str => (str.match(/\b[RX]\d+[a-z]?(?:[–-]R?\d+)?\b/g) || []).join(', ');
        const shown = txt(row.querySelector('.rules'));
        t.eq('Rules and interactions it supports', ids(e.rules + ' ' + e.also), ids(shown));
        const other = (e.rules + '; ' + e.also).split(/[;,]/).map(x => T.spec.siteText(x).trim()).filter(x => x && x !== 'none' && !/^[RX]\d/.test(x) && !/^§/.test(x));
        const lost = other.filter(x => T.normCmp(shown).indexOf(T.normCmp(x)) < 0);
        if (lost.length) t.warn('§3.8 says ' + e.id + ' is also used in: ' + lost.join('; ') + '. The page shows “' + shown + '”.');
        // every rule / interaction that cites this source in §3.6 / §3.7 should be listed here
        const cites = S.rules.filter(r => (S.ruleCards[r.id] || {}).ev && S.ruleCards[r.id].ev.indexOf(e.id) >= 0).map(r => r.id)
          .concat(S.interactions.filter(x => x.ev.indexOf(e.id) >= 0).map(x => x.id));
        const listed = (e.rules + ' ' + e.also).match(/\b[RX]\d+[a-z]?\b/g) || [];
        const ranges = (e.rules + ' ' + e.also).match(/R(\d+)[–-]R?(\d+)/g) || [];
        ranges.forEach(rg => { const m = /R(\d+)[–-]R?(\d+)/.exec(rg); for (let i = +m[1]; i <= +m[2]; i++) listed.push('R' + String(i).padStart(2, '0')); });
        const missing = cites.filter(id => listed.indexOf(id) < 0);
        if (missing.length) t.warn('§3.8 “Rules” for ' + e.id + ' omits ' + missing.join(', ') + ', which cite it in §3.6 / §3.7.');
        const ver = txt(row.querySelector('.ver'));
        t.has('Verified by', ver, 'Verified by ' + e.by);
        U.has(t, 'Where verified', ver, e.where);
        // §3.8 "Second check": a named member is shown; "—" (one member checked it) or an empty cell shows nothing.
        const second = e.second && e.second !== '—' && !/^\[TBD/.test(e.second) ? e.second : '';
        if (second) t.has('Second check', ver, 'Second check: ' + second);
        else t.eq('Second check line', 'not shown', /Second check/.test(ver) ? 'shown' : 'not shown');
        const w = e.where.replace(/\[VERIFY[^\]]*\]/g, '').trim();  // a cell that is only a [VERIFY …] note has no pinpoint yet (E36)
        const toVerify = U.tbd(e.by) || /\[TBD/.test(w) || !w;
        t.eq('TO VERIFY tag', toVerify ? 'shown' : 'not shown', cite.querySelector('.new') ? 'shown' : 'not shown');
        if (toVerify) t.warn(e.id + ' is not yet verified by a member (§3.8: “' + e.by + '”, “' + e.where + '”).');
        if (!/\(\d{4}[a-z]?\)|\(n\.d\.\)/.test(e.cite)) t.warn(e.id + ': citation has no APA-style (Year) — “' + e.cite.slice(0, 80) + '”.');
      } }));

    tc({ id: 'REF-03', title: 'Deep link references.html#E07 highlights the row; from the Simulator a back link keeps the policy', ref: 'F-R1 · F-S10',
      steps: 'Open references.html?from=sim&p=00000000#<first ID>.', expected: 'That row is highlighted; “← Back to the simulator” links to simulator.html#p=00000000',
      run: async (ctx, t) => {
        const id = S.evidence[Math.min(6, S.evidence.length - 1)].id, pg = await open(ctx, '?from=sim&p=00000000#' + id);
        t.ok(id + ' highlighted', pg.doc.getElementById(id).classList.contains('flash'));
        const b = pg.$('a.btn-back'); t.eq('Back link', 'simulator.html#p=00000000', b ? b.getAttribute('href') : '(none)');
        const p2 = await open(ctx); t.ok('No back link when opened directly', !p2.$('a.btn-back'));
      } });

    tc({ id: 'REF-04', title: 'Declaration of AI use matches the §7 log', ref: '§7 · F-R2', covers: ['TC-22'],
      steps: 'Read the Declaration of AI use table.', expected: () => S.aiUse.length + ' rows: ' + S.aiUse.map(a => a.tool).join(', '),
      run: async (ctx, t) => {
        const pg = await open(ctx), rows = pg.$$('.ai .g3.row');
        t.eq('Rows', S.aiUse.length, rows.length);
        S.aiUse.forEach((a, i) => {
          const r = rows[i]; if (!r) return;
          [['Tool', a.tool], ['How and why', a.task], ['How we verified', a.verified]].forEach(([lab, v], j) => U.sameText(t, 'Row ' + (i + 1) + ' · ' + lab, v, txt(r.children[j])));
          if (U.tbd(a.tool + a.task + a.verified)) t.warn('§7 row ' + (i + 1) + ' still has placeholders: “' + [a.tool, a.task, a.verified].join(' / ') + '”.');
        });
      } });

    tc({ id: 'REF-05', title: 'Who did what: every member, with contributions from the version log', ref: '§0 · §8.5 · F-R3', covers: ['TC-22'],
      steps: 'Read the Who did what list.', expected: () => S.group.contentTeam.concat(S.group.devTeam).join(', '),
      run: async (ctx, t) => {
        const pg = await open(ctx), grid = pg.$('.who-grid');
        if (!t.ok('Who did what present', grid)) return;
        const spans = Array.from(grid.children), names = [];
        for (let i = 0; i < spans.length; i += 2) {
          const cell = spans[i + 1], entries = Array.from(cell.children).filter(c => !/\bown/.test(c.className)).map(txt);
          names.push({ n: txt(spans[i].firstChild), did: txt(cell), entries, own: cell.querySelectorAll('.own').length });
        }
        t.eq('Members', S.group.contentTeam.concat(S.group.devTeam).join(' | '), names.map(n => n.n).join(' | '));
        names.forEach(n => {
          if (n.did === '[TBD]') t.warn(n.n + ' has no entry in the §8.5 version log, so the page shows [TBD].');
          else (n.did.match(/v\d+(\.\d+)*/g) || []).forEach(v => t.ok(n.n + ' · ' + v + ' is in the version log', S.versionLog.some(x => 'v' + x.version === v)));
          // Each entry is the first sentence of a version-log change: it must not stop at an abbreviation
          // (0.7.1 cut Samuel's entry at "NPC Circular No.").
          n.entries.filter(e => /^v\d/.test(e)).forEach(e => t.ok(n.n + ' · entry ends at a full stop, not an abbreviation: “' + e.slice(-40) + '”',
            !/\b(No|Nos|Sec|Secs|Art|Arts|Para|p|pp|e\.g|i\.e|vs|al|Rev|Ch|Vol)\.$/.test(e)));
          // A member's own summary (v0.8: Romilton and Michael) must come from the spec: each line is in the change
          // text of a §8.5 row that names that member as an author ("JD", "Sam", "Michael" … match the full name).
          if (n.own) {
            const words = n.n.split(/\s+/), keys = words.concat(words[0][0] + (words[1] || '')[0]);
            const isMe = a => keys.indexOf(a) >= 0 || (a.length >= 3 && words[0].indexOf(a) === 0);
            const mine = S.versionLog.filter(x => x.authors.concat(x.author).join(',').replace(/\([^)]*\)/g, '').split(/[,/&]/).map(a => a.trim()).some(isMe));
            const logText = T.normCmp(mine.map(x => x.change).join(' '));
            Array.from(grid.children[names.indexOf(n) * 2 + 1].querySelectorAll('.own')).map(txt).filter(l => !/^AI-assisted|^The testing suite was AI/.test(l))
              .forEach(l => t.ok(n.n + ' · own summary line is in a §8.5 row they wrote: “' + l.slice(0, 50) + '…”', logText.indexOf(T.normCmp(l).replace(/\.$/, '')) >= 0));
          }
        });
        // A row with several authors not joined by "," (v0.8: "Sam" and "Michael" on separate lines of the author cell, or
        // "Sam / Michael") holds each author's own paragraph, in order: the first author's is the first paragraph, the
        // last author's the last. Each part is credited to exactly one member (the part's first sentence is shown).
        const sentences = c => { const out = []; let d = 0, from = 0; for (let i = 0; i < c.length - 2; i++) { const ch = c[i];
          if (ch === '(' || ch === '[') d++; else if ((ch === ')' || ch === ']') && d > 0) d--;
          else if (ch === '.' && !d && /\s/.test(c[i + 1]) && /[A-Z]/.test(c[i + 2])) { out.push(c.slice(from, i + 1).trim()); from = i + 2; } }
          return out.concat(c.slice(from).trim()).filter(Boolean); };
        S.versionLog.forEach(x => {
          if (/,/.test(x.author.replace(/\([^)]*\)/g, ''))) return;
          const au = (x.authors.length > 1 ? x.authors : [x.author]).join('/').replace(/\([^)]*\)/g, '').split('/').map(a => a.trim()).filter(Boolean);
          if (au.length < 2) return;
          let ps = x.paras.length ? x.paras : [x.change];
          if (ps.length < au.length) ps = sentences(ps.join(' '));
          au.forEach((a, i) => {
            const part = sentences(T.normCmp(i === au.length - 1 ? ps[ps.length - 1] : ps[i]))[0], key = part.slice(0, 60);
            const holders = names.filter(n => n.entries.some(e => T.normCmp(e).indexOf(key) >= 0)).map(n => n.n);
            t.eq('v' + x.version + ' (' + au.join(' / ') + ') · ' + a + '’s part “' + key.slice(0, 40) + '…” credited to one member', 1, holders.length);
          });
        });
      } });
  });
})();
