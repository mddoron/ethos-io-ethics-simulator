/**
 * tester/tests/model.tests.js — Page 3, How the Model Works (model.html): formula, scales, starting policy,
 * live model checks, every rule row and card, every interaction, lenses, concepts and limitations,
 * all against §1.5–§1.7 and §3 of the spec. TC-19: the published rules must match the running model.
 */
(function () {
  'use strict';
  const T = window.Tester, U = T.util;

  T.suite('model', 'How the Model Works page', 'tests/model.tests.js', (tc, S, R) => {
    const open = (ctx, q) => ctx.site.page('model.html' + (q || ''));
    const txt = el => T.harness.text(el);
    const section = (pg, re) => pg.$$('section').find(s => re.test(txt(s.querySelector('h2'))));
    const t0 = () => (S.presets.find(p => p.key === 'T0') || { d: R.defaults() }).d;
    const fxText = fx => S.K.map(k => (fx[k] ? R.sgn(fx[k]) : '·')).join(' ');

    tc({ id: 'MOD-01', title: 'Formula, weight scale, confidence scale and bands', ref: '§3.3 · §3.5', covers: ['TC-19'],
      steps: 'Read the formula band and the three bands below it.', expected: () => S.formula + '; ' + S.weightScale.length + ' weight levels; ' + S.confidenceScale.length + ' confidence levels; bands ' + S.bands.map(b => b.band + ' ' + b.range).join(', '),
      run: async (ctx, t) => {
        const pg = await open(ctx);
        t.has('Formula baseline and caps', txt(pg.$('.formula')), 'clamp( ' + S.baseline + ' + ');
        t.has('Formula caps', txt(pg.$('.formula')), ', ' + S.min + ' , ' + S.max + ' )');
        U.sameText(t, 'Formula explanation', S.formulaText, txt(pg.$('.formula-band p')));
        U.has(t, 'How weights are set', txt(pg.$('.formula-band')), T.spec.siteText(S.weightsHow).replace(/^How weights are set\.\s*/, ''));
        U.has(t, 'Evidence confidence', txt(pg.$('.formula-band')), T.spec.siteText(S.confidenceHow).replace(/^Evidence confidence\.\s*/, ''));
        const rows = pg.$$('.formula-band .scale-row').map(r => Array.from(r.children).map(txt));
        const w = rows.slice(0, S.weightScale.length), c = rows.slice(S.weightScale.length);
        t.eq('Weight scale', S.weightScale.map(x => [x.w, x.level, x.use].join(' / ')).join(' | '), w.map(r => r.join(' / ')).join(' | '));
        t.eq('Confidence scale', S.confidenceScale.map(x => [x.c, x.name, x.use].join(' / ')).join(' | '), c.map(r => r.join(' / ')).join(' | '));
        t.eq('Bands', S.bands.map(b => b.band + ' ' + b.range + ' ' + b.meaning).join(' | '), pg.$$('.bands .band').map(b => txt(b.querySelector('.bn')) + ' ' + txt(b.querySelector('.br')) + ' ' + txt(b.querySelector('p'))).join(' | '));
      } });

    tc({ id: 'MOD-02', title: 'The starting policy: defaults, reasons and starting scores', ref: '§3.2', covers: ['TC-19', 'TC-01'],
      steps: 'Read “The starting policy” table and caption.', expected: () => 'One row per decision with the default and why; ' + S.startingScoresText,
      run: async (ctx, t) => {
        const pg = await open(ctx), sec = section(pg, /The starting policy/);
        if (!t.ok('Section present', sec)) return;
        U.sameText(t, 'Introduction', S.startingPolicyIntro, txt(sec.querySelector('p')));
        const rows = Array.from(sec.querySelectorAll('tbody tr'));
        t.eq('Rows', S.decisions.length, rows.length);
        S.decisions.forEach((D, i) => {
          const r = rows[i]; if (!r) return;
          t.eq(D.id + ' default', D.defaultLabel || S.opt(D.key, D.def).label, txt(r.children[1]));
          U.sameText(t, D.id + ' why', D.defaultWhy, txt(r.children[2]));
        });
        const sc = R.calc(t0()).scores;
        t.eq('Starting scores caption', 'Starting scores: ' + U.scoresText(S, sc) + '.', txt(sec.querySelector('.caption')));
        t.eq('Caption equals §3.2 starting scores', U.scoresText(S, S.startingScores), U.scoresText(S, sc));
      } });

    tc({ id: 'MOD-03', title: 'Model checks run live and agree with §4.5', ref: '§4.5', covers: ['TC-12', 'TC-12b', 'TC-13', 'TC-14', 'TC-15', 'TC-19'],
      steps: 'Read the “Model checks, run live” panel.', expected: () => { const P = R.properties(); return P.silver + ' silver bullets (best lowest ' + P.best.low + '); ' + P.mainDom.length + ' dominated options; ' + P.ctxDom + ' dominated in ' + U.fmt(P.ctxN) + ' contexts; ' + P.pairs + ' pairs; ' + U.fmt(P.capped) + ' capped policies'; },
      run: async (ctx, t) => {
        const pg = await open(ctx), P = R.properties(), checks = pg.$$('.checks .check');
        const by = title => checks.find(c => txt(c.querySelector('.tt')) === title);
        const all = checks.map(c => txt(c)).join(' || ');
        checks.forEach(c => t.eq(txt(c.querySelector('.tt')) + ' shows a pass', 'Pass', c.querySelector('.mk').getAttribute('aria-label')));
        t.has('Silver bullets', txt(by('No silver bullet')), P.silver + ' of ' + U.fmt(P.n) + ' possible policies reach ' + S.rulesNumeric.silverThreshold);
        t.has('Most balanced lowest score', txt(by('No silver bullet')), 'bottoms out at ' + P.best.low);
        t.has('Contexts', txt(by('No dominance in any context')), 'In all ' + U.fmt(P.ctxN) + ' settings');
        t.has('Coverage', txt(by('Every indicator has several causes')), 'at least ' + Math.min.apply(null, P.coverage.map(c => c.n)) + ' decisions');
        t.has('Capped policies', all, U.fmt(P.capped) + ' of ' + U.fmt(P.n) + ' policies hit 0 or 100');
        t.has('Pairs', txt(by('Interactions on distinct pairs')), P.pairs + ' interaction pairs (' + P.cells + ' cells)');
        S.properties.forEach(p => t.note('§4.5 says — ' + p.check + ': ' + p.result));
      } });

    tc({ id: 'MOD-04', title: 'Rule matrix lists every main-effect rule with its effects, confidence and evidence', ref: '§3.6', covers: ['TC-19'],
      steps: 'Read every row of the main-effect rule matrix.', expected: () => S.rules.length + ' rows, effects exactly as in the §3.6 matrix',
      run: async (ctx, t) => {
        const pg = await open(ctx), items = pg.$$('.matrix .m-item');
        t.eq('Rows', S.rules.map(r => r.id).join(' '), items.map(i => i.id).join(' '));
        S.rules.forEach(r => {
          const it = pg.doc.getElementById(r.id); if (!it) return;
          const b = it.querySelector('.m-toggle'), sp = b.children;
          t.eq(r.id + ' decision · option', r.dId + ' · ' + R.oshort(r.d, r.o), txt(sp[1]));
          t.eq(r.id + ' effects', fxText(r.fx), Array.from(b.querySelectorAll('.r.v')).map(txt).join(' '));
          t.eq(r.id + ' confidence', r.conf, txt(b.querySelector('.r:not(.v)')));
          t.eq(r.id + ' evidence', r.ev.join(', '), txt(b.querySelector('.ev')));
        });
      } });

    S.rules.forEach(r => tc({
      id: 'MOD-' + r.id, title: r.id + ' card: mechanism, concepts, assumption, confidence, weights, exhibits', ref: '§3.6.1 ' + r.id, covers: ['TC-19'],
      steps: 'Click the ' + r.id + ' row to open its card; read it; click again to close.', expected: () => { const c = S.ruleCards[r.id] || {}; return (c.w || []).map(w => w.name + ' ' + w.level + ' ' + (w.delta ? R.sgn(w.delta) : '0')).join(', ') + ' · ' + (c.ev || []).join(', '); },
      run: async (ctx, t) => {
        const pg = await open(ctx), it = pg.doc.getElementById(r.id), c = S.ruleCards[r.id];
        if (!t.ok(r.id + ' row present', it) || !t.ok(r.id + ' card in §3.6.1', c)) return;
        const b = it.querySelector('.m-toggle'), body = it.querySelector('.m-body');
        t.ok('Card starts closed', body.hidden && b.getAttribute('aria-expanded') === 'false');
        T.harness.click(b);
        t.ok('Click opens the card', !body.hidden && b.getAttribute('aria-expanded') === 'true');
        const A = Array.from(body.querySelectorAll('.colA > div')).map(txt);
        U.sameText(t, 'Mechanism', 'Mechanism · ' + c.mech, A[0]);
        U.sameText(t, 'Course concepts', 'Course concepts · ' + c.concepts, A[1]);
        U.sameText(t, 'Assumption', 'Assumption · ' + c.assume, A[2]);
        t.eq('Confidence', 'Confidence · ' + c.conf + ' · ' + c.confName, A[3]);
        const fb = body.querySelector('.flag-box');
        t.eq('Legal flag', c.flag ? c.flag.type + ': ' + c.flag.text + ' (' + c.flag.ev + ')' : '(none)', fb ? txt(fb) : '(none)');
        t.eq('Exhibit links', c.ev.map(id => id + ' →').join(' '), Array.from(body.querySelectorAll('a.ev-link')).map(txt).join(' '));
        Array.from(body.querySelectorAll('a.ev-link')).forEach(a => t.ok(txt(a) + ' links to References', /^references\.html(\?.*)?#E\d+$/.test(a.getAttribute('href'))));
        const wj = Array.from(body.querySelectorAll('.wj')).map(w => Array.from(w.children).map(txt));
        t.eq('Weight rows', c.w.length, wj.length);
        c.w.forEach((w, i) => {
          const g = wj[i] || [];
          t.eq(w.name + ' level and delta', R.short(w.ind) + ' ' + w.level + ' ' + (w.delta ? R.sgn(w.delta) : '0'), g.slice(0, 3).join(' '));
          U.sameText(t, w.name + ' why', w.why, g[3] || '');
          t.eq(w.name + ' card delta = matrix', r.fx[w.ind] || 0, w.delta);
        });
        T.harness.click(b);
        t.ok('Second click closes the card', body.hidden);
      } }));

    tc({ id: 'MOD-05', title: 'Interaction list: every cell with conditions, effects and reason', ref: '§3.7', covers: ['TC-19', 'TC-15'],
      steps: 'Read every interaction row.', expected: () => S.interactions.map(x => x.id + ': ' + x.then).join(' · '),
      run: async (ctx, t) => {
        const pg = await open(ctx), items = pg.$$('.x-item');
        t.eq('Interactions', S.interactions.map(x => x.id).join(' '), items.map(i => i.id).join(' '));
        S.interactions.forEach(x => {
          const it = pg.doc.getElementById(x.id); if (!it) return;
          const ks = Object.keys(x.when), cond = k => S.dec(k).id + ' ' + x.when[k].map(o => R.oshort(k, o)).join(' or ');
          const then = S.K.filter(k => x.fx[k]).map(k => R.short(k) + ' ' + R.sgn(x.fx[k])).join(', ');
          t.eq(x.id + ' pair', x.pair, txt(it.querySelector('.xid .muted')));
          t.eq(x.id + ' rule', 'IF ' + cond(ks[0]) + ' AND ' + cond(ks[1]) + ' THEN ' + then, txt(it.querySelector('.xc')));
          U.has(t, x.id + ' reason', txt(it.querySelector('.xm')), x.mech);
          t.has(x.id + ' evidence', txt(it.querySelector('.xm')), '(' + x.ev.join(', ') + ')');
        });
        const pairs = new Set(S.interactions.map(x => x.pair)).size;
        t.has('Header counts', txt(section(pg, /Interaction rules/).querySelector('.note')), pairs + ' pairs · ' + S.interactions.length + ' cells');
      } });

    S.interactions.forEach(x => tc({
      id: 'MOD-' + x.id, title: x.id + ' card: mechanism, concepts, assumption, weights', ref: '§3.7.1 ' + x.id, covers: ['TC-19'],
      steps: 'Click the ' + x.id + ' row; read its card.', expected: () => { const c = S.interCards[x.id] || {}; return (c.w || []).map(w => w.name + ' ' + (w.delta ? R.sgn(w.delta) : '0')).join(', '); },
      run: async (ctx, t) => {
        const pg = await open(ctx), it = pg.doc.getElementById(x.id), c = S.interCards[x.id];
        if (!t.ok(x.id + ' row present', it) || !t.ok(x.id + ' card in §3.7.1', c)) return;
        const b = it.querySelector('.x-toggle'), body = it.querySelector('.x-body');
        T.harness.click(b);
        t.ok('Click opens the card', !body.hidden);
        const A = Array.from(body.querySelectorAll('.colA > div')).map(txt);
        U.sameText(t, 'Mechanism', c.mech, A[0]);
        U.sameText(t, 'Course concepts', 'Course concepts · ' + c.concepts, A[1]);
        U.sameText(t, 'Assumption', 'Assumption · ' + c.assume, A[2]);
        t.eq('Confidence', 'Confidence · ' + c.conf + ' · ' + c.confName, A[3]);
        t.eq('Card confidence = table', x.conf, c.conf);
        const wj = Array.from(body.querySelectorAll('.wj')).map(w => Array.from(w.children).map(txt));
        t.eq('Weight rows', c.w.length, wj.length);
        c.w.forEach((w, i) => {
          t.eq(w.name + ' level and delta', R.short(w.ind) + ' ' + w.level + ' ' + (w.delta ? R.sgn(w.delta) : '0'), (wj[i] || []).slice(0, 3).join(' '));
          t.eq(w.name + ' card delta = table', x.fx[w.ind] || 0, w.delta);
        });
        t.eq('Card evidence = table', x.ev.join(', '), c.ev.join(', '));
      } }));

    tc({ id: 'MOD-06', title: 'Three areas and five lenses table', ref: '§1.6', covers: ['TC-19'],
      steps: 'Read the requirements table.', expected: () => S.dimensions.length + ' rows from §1.6',
      run: async (ctx, t) => {
        const pg = await open(ctx), sec = section(pg, /Three areas/);
        if (!t.ok('Section present', sec)) return;
        const rows = Array.from(sec.querySelectorAll('tbody tr'));
        t.eq('Rows', S.dimensions.length, rows.length);
        S.dimensions.forEach((d, i) => { const r = rows[i]; if (!r) return; ['requirement', 'how', 'indicators', 'topic', 'rules'].forEach((k, j) => U.sameText(t, d.requirement + ' · ' + k, d[k], txt(r.children[j]))); });
        U.sameText(t, 'Note', S.dimensionsNote, txt(sec.querySelector('.caption')));
      } });

    tc({ id: 'MOD-07', title: 'Four lenses and the six professional duties', ref: '§1.7.2 · §3.9', covers: ['TC-19', 'TC-23'],
      steps: 'Read the lens cards and the duties table.', expected: () => S.lensTable.map(l => l.lens).join(', ') + '; duties ' + S.duties.map(d => d.id).join(', '),
      run: async (ctx, t) => {
        const pg = await open(ctx), sec = section(pg, /Four lenses/);
        if (!t.ok('Section present', sec)) return;
        U.sameText(t, 'Introduction', S.lensNote, txt(sec.querySelector('p')));
        const cards = Array.from(sec.querySelectorAll('.lens-def'));
        t.eq('Lenses', S.lensTable.map(l => l.lens).join(' | '), cards.map(c => txt(c.querySelector('.lk'))).join(' | '));
        S.lensTable.forEach((l, i) => {
          const c = cards[i]; if (!c) return;
          U.sameText(t, l.lens + ' question', l.question, txt(c.querySelector('.lq')));
          U.sameText(t, l.lens + ' applied', l.applied, txt(c.querySelector('.la')));
          const rule = S.lensRules.find(x => x.lens === l.lens) || S.lensRules[i];
          U.sameText(t, l.lens + ' reading rule (§3.9)', 'Reading: ' + rule.rule, txt(c.querySelector('.lr')));
        });
        const rows = Array.from(sec.querySelectorAll('table tbody tr'));
        t.eq('Duties', S.duties.length, rows.length);
        S.duties.forEach((d, i) => { const r = rows[i]; if (!r) return; t.eq(d.id + ' id', d.id, txt(r.children[0])); U.sameText(t, d.id + ' text', d.text, txt(r.children[1])); U.sameText(t, d.id + ' met when', 'Met when ' + d.cond, txt(r.children[2])); });
      } });

    tc({ id: 'MOD-08', title: 'Course concepts table (Topics 1–9)', ref: '§1.7.3 · §1.7.4', covers: ['TC-19'],
      steps: 'Read the course concepts table.', expected: () => S.concepts79.length + ' Topic 7–9 rows and ' + S.conceptsDrive.length + ' Topic 1–6 rows',
      run: async (ctx, t) => {
        const pg = await open(ctx), sec = section(pg, /Course concepts/);
        if (!t.ok('Section present', sec)) return;
        const rows = Array.from(sec.querySelectorAll('tbody tr')).map(r => Array.from(r.children).map(txt));
        t.eq('Rows', S.concepts79.length + S.conceptsDrive.length, rows.length);
        S.concepts79.forEach((c, i) => { const r = rows[i] || []; U.sameText(t, c.topic + ' concept', c.concept, r[1] || ''); U.sameText(t, c.topic + ' source', c.source, r[2] || ''); U.sameText(t, c.topic + ' where', c.where, r[3] || ''); });
        S.conceptsDrive.forEach((c, i) => { const r = rows[S.concepts79.length + i] || []; t.eq('Topic ' + c.topic + ' label', 'Topic ' + c.topic, r[0] || ''); U.sameText(t, 'Topic ' + c.topic + ' concept', c.concept, r[1] || ''); U.sameText(t, 'Topic ' + c.topic + ' where', c.where, r[3] || ''); });
      } });

    tc({ id: 'MOD-09', title: 'Assumptions and limitations: disclaimer, out of scope, assumptions, missing perspectives', ref: '§1.5 · §1.5.1 · §1.5.2', covers: ['TC-19', 'TC-22'],
      steps: 'Read the Assumptions and limitations block.', expected: () => S.outScope.length + ' out-of-scope items, ' + S.assumptions.length + ' assumptions, ' + S.missingPerspectives.length + ' missing perspectives',
      run: async (ctx, t) => {
        const pg = await open(ctx), box = pg.$('.limits');
        if (!t.ok('Block present', box)) return;
        U.sameText(t, 'Disclaimer', S.disclaimer, txt(box.querySelector('.disc')));
        const lists = Array.from(box.querySelectorAll('ul, ol')).map(l => Array.from(l.children).map(txt));
        [['Out of scope', S.outScope], ['Model-wide assumptions', S.assumptions], ['Perspectives the model may miss', S.missingPerspectives]].forEach(([n, want], j) => {
          const got = lists[j] || [];
          t.eq(n + ' · items', want.length, got.length);
          want.forEach((w, i) => U.sameText(t, n + ' ' + (i + 1), w, got[i] || ''));
        });
      } });

    tc({ id: 'MOD-10', title: 'Deep links open and highlight a card; back link keeps the policy', ref: 'F-S10',
      steps: 'Open model.html#<each rule and interaction ID>; open with ?from=sim&p=<code>.', expected: 'The named card opens and flashes; exhibit links carry the policy; Back link returns to simulator.html#p=<code>',
      run: async (ctx, t) => {
        const ids = S.rules.map(r => r.id).concat(S.interactions.map(x => x.id));
        const pick = ctx.opts.full ? ids : [ids[0], ids[Math.floor(ids.length / 2)], ids[ids.length - 1]];
        for (const id of pick) {
          const pg = await open(ctx, '#' + id), it = pg.doc.getElementById(id);
          t.ok(id + ' opens', it && it.querySelector('[aria-expanded="true"]'));
          t.ok(id + ' highlighted', it && it.classList.contains('flash'));
          pg.close();
        }
        const code = R.code((S.presets.find(p => p.key === 'T3') || S.presets[S.presets.length - 1]).d), pg = await open(ctx, '?from=sim&p=' + code + '#' + ids[0]);
        const b = pg.$('a.btn-back'); t.eq('Back link', 'simulator.html#p=' + code, b ? b.getAttribute('href') : '(none)');
        const a = pg.$('a.ev-link'); t.ok('Exhibit links keep the policy', a && a.getAttribute('href').indexOf('?from=sim&p=' + code + '#') > 0);
      } });
  });
})();
