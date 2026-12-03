/**
 * tester/tests/simulator-engine.tests.js — the Simulator's model, without the page: the site's data files
 * against the spec, then every possible policy (every lever in every combination) through the site's engine
 * and explanation code, compared with the reference model built from the spec.
 * Runs from file:// too (the site's scripts are loaded into a blank frame).
 */
(function () {
  'use strict';
  const T = window.Tester, U = T.util;

  T.suite('engine', 'Simulator · model and outputs', 'tests/simulator-engine.tests.js', (tc, S, R) => {
    const site = ctx => ctx.site.sandbox();
    const nPol = S.decisions.reduce((a, d) => a * d.options.length, 1);

    // ---------- data the site ships vs the spec ----------
    tc({ id: 'SIM-E01', title: 'Decisions and options in the site data match the spec', ref: '§3.2 · §3.2.1 · F-S1', covers: ['TC-15'],
      steps: 'Compare js/model-data.js decisions with §3.2 and the option check.', expected: 'Same IDs, keys, labels, defaults, options, short labels, hints and rule IDs, in the same order',
      run: async (ctx, t) => {
        const M = (await site(ctx)).M;
        t.eq('Decision order', S.decisions.map(d => d.key).join(', '), M.decisions.map(d => d.key).join(', '));
        S.decisions.forEach(d => {
          const m = M.decisions.find(x => x.key === d.key);
          if (!t.ok(d.id + ' exists', m)) return;
          t.eq(d.id + ' ID', d.id, m.id); t.eq(d.id + ' label', d.label, m.label); t.eq(d.id + ' default', d.def, m.def); t.eq(d.id + ' lens', d.lens, m.lens);
          t.eq(d.id + ' options', d.options.map(o => o.key).join(', '), m.options.map(o => o.key).join(', '));
          d.options.forEach(o => { const mo = m.options.find(x => x.key === o.key) || {}; t.eq(d.id + ' ' + o.key + ' label', o.label, mo.label); t.eq(d.id + ' ' + o.key + ' short', o.short, mo.short); t.eq(d.id + ' ' + o.key + ' hint', o.hint, mo.hint); t.eq(d.id + ' ' + o.key + ' rule', o.rule, mo.rule); });
          U.sameText(t, d.id + ' why it is the default', d.defaultWhy, m.defaultWhy);
        });
      } });

    tc({ id: 'SIM-E02', title: 'Indicators and bands in the site data match the spec', ref: '§3.3 · F-S2',
      steps: 'Compare indicators (ID, key, name, tooltip, dimension, 0 and 100 meanings) and bands.', expected: 'All fields equal, same order',
      run: async (ctx, t) => {
        const M = (await site(ctx)).M;
        t.eq('Indicator order', S.K.join(', '), M.indicators.map(i => i.key).join(', '));
        S.indicators.forEach(i => { const m = M.indicators.find(x => x.key === i.key) || {}; ['id', 'label', 'short', 'tip', 'dim', 'zero', 'hundred'].forEach(f => t.eq(i.id + ' ' + f, i[f], m[f])); });
        S.bands.forEach(b => { const m = M.bands.find(x => x.band === b.band) || {}; t.eq(b.band + ' range', b.range, m.range); U.sameText(t, b.band + ' meaning', b.meaning, m.meaning); });
        t.eq('Baseline', S.baseline, M.meta.baseline); t.eq('Minimum', S.min, M.meta.min); t.eq('Maximum', S.max, M.meta.max);
      } });

    tc({ id: 'SIM-E03', title: 'Main-effect rules in the site data match the rule matrix', ref: '§3.6 · §3.6.1', covers: ['TC-19'],
      steps: 'Compare each rule’s decision, option, weights, confidence, evidence and card text.', expected: () => S.rules.length + ' rules, identical',
      run: async (ctx, t) => {
        const M = (await site(ctx)).M;
        t.eq('Rule order', S.rules.map(r => r.id).join(', '), M.rules.map(r => r.id).join(', '));
        S.rules.forEach(r => {
          const m = M.rules.find(x => x.id === r.id); if (!t.ok(r.id + ' exists', m)) return;
          const c = S.ruleCards[r.id] || {};
          t.eq(r.id + ' trigger', r.d + ' = ' + r.o, m.d + ' = ' + m.o);
          t.eq(r.id + ' weights', r.fx, sortLike(m.fx, r.fx));
          t.eq(r.id + ' confidence', r.conf, m.conf); t.eq(r.id + ' evidence', r.ev.join(', '), m.ev.join(', '));
          t.eq(r.id + ' title', c.title, m.title);
          U.sameText(t, r.id + ' mechanism', c.mech, m.mech); U.sameText(t, r.id + ' concepts', c.concepts, m.concepts); U.sameText(t, r.id + ' assumption', c.assume, m.assume);
          t.eq(r.id + ' legal flag', c.flag ? c.flag.type + ': ' + c.flag.text : '(none)', m.flag ? m.flag.type + ': ' + m.flag.text : '(none)');
        });
      } });

    tc({ id: 'SIM-E04', title: 'Interaction rules in the site data match the interaction table', ref: '§3.7 · §3.7.1', covers: ['TC-15', 'TC-19'],
      steps: 'Compare each interaction’s conditions, effects, pair, confidence, evidence and card.', expected: () => S.interactions.length + ' interaction cells, identical',
      run: async (ctx, t) => {
        const M = (await site(ctx)).M;
        t.eq('Interaction order', S.interactions.map(x => x.id).join(', '), M.interactions.map(x => x.id).join(', '));
        S.interactions.forEach(x => {
          const m = M.interactions.find(y => y.id === x.id); if (!t.ok(x.id + ' exists', m)) return;
          const c = S.interCards[x.id] || {};
          t.eq(x.id + ' conditions', x.when, m.when); t.eq(x.id + ' effects', x.fx, sortLike(m.fx, x.fx)); t.eq(x.id + ' pair', x.pair, m.pair);
          t.eq(x.id + ' confidence', x.conf, m.conf); t.eq(x.id + ' evidence', x.ev.join(', '), m.ev.join(', ')); t.eq(x.id + ' title', c.title, m.title);
          U.sameText(t, x.id + ' short mechanism', x.mech, m.mech); U.sameText(t, x.id + ' card mechanism', c.mech, m.mechLong);
        });
      } });

    tc({ id: 'SIM-E05', title: 'Presets T0–T5 in the site data match the traces', ref: '§3.10 · F-S8 · F-S9',
      steps: 'Compare each preset’s name, tag, eight decisions and expected interactions.', expected: () => S.presets.map(p => p.key + ' ' + p.name).join(' · '),
      run: async (ctx, t) => {
        const M = (await site(ctx)).M;
        S.presets.forEach(p => { const m = M.presets.find(x => x.key === p.key); if (!t.ok(p.key + ' exists', m)) return; t.eq(p.key + ' name', p.name, m.name); t.eq(p.key + ' tag', p.tag, m.tag); t.eq(p.key + ' decisions', p.d, sortLike(m.d, p.d)); t.eq(p.key + ' interactions', p.inter.join(', '), m.inter.join(', ')); });
      } });

    tc({ id: 'SIM-E06', title: 'Explanation text in the site data matches §3.9', ref: '§3.9 · F-S5 · F-S13 · F-S14',
      steps: 'Compare the sentences, lens rules, duties and legal flags.', expected: 'Every sentence, lens rule, duty and flag equal',
      run: async (ctx, t) => {
        const M = (await site(ctx)).M;
        Object.keys(S.sentences).forEach(k => t.eq('Sentence ' + k, S.sentences[k], M.sentences[k]));
        t.eq('Number of sentences', Object.keys(S.sentences).length, Object.keys(M.sentences).length);
        S.lensRules.forEach(l => { const m = M.lensRules.find(x => x.lens === l.lens) || {}; t.eq(l.lens + ' question', l.q, m.q); U.sameText(t, l.lens + ' rule', l.rule, m.rule); });
        S.duties.forEach(d => { const m = M.duties.find(x => x.id === d.id) || {}; t.eq(d.id + ' duty', d.text, m.text); t.eq(d.id + ' met when', d.cond, m.cond); });
        S.flagTable.forEach(f => { const r = M.rules.find(x => x.id === f.rule) || {}; t.eq(f.rule + ' flag', f.type + ': ' + f.text + ' (' + f.ev + ')', r.flag ? r.flag.type + ': ' + r.flag.text + ' (' + r.flag.ev + ')' : '(none)'); });
      } });

    // ---------- every lever on its own ----------
    S.decisions.forEach(D => tc({
      id: 'SIM-L-' + D.id, title: 'Lever ' + D.id + ' · ' + D.label + ': each option from the starting policy', ref: '§3.2 · §3.6 · ' + D.id, covers: ['TC-17'],
      steps: 'Start from T0 and choose each option of ' + D.id + ' in turn (' + D.options.map(o => o.short).join(' / ') + '); compare scores, fired rules and interactions.',
      expected: () => D.options.map(o => { const d = Object.assign(R.defaults(), { [D.key]: o.key }), r = R.calc(d); return o.short + ': ' + U.scoresText(S, r.scores) + (r.inters.length ? ' [' + r.inters.join(', ') + ']' : ''); }).join(' | '),
      run: async (ctx, t) => {
        const s = await site(ctx), out = [];
        D.options.forEach(o => {
          const d = Object.assign(R.defaults(), { [D.key]: o.key }), want = R.calc(d), got = s.eng.calculateIndicators(U.copy(d));
          t.eq(o.short + ' scores', U.scoresText(S, want.scores), U.scoresText(S, got.scores));
          t.eq(o.short + ' fired rules', want.rules.concat(want.inters).join(', '), got.fired.map(f => f.ruleId).filter((x, i, a) => a.indexOf(x) === i).join(', '));
          out.push(o.short + ': ' + U.scoresText(S, got.scores));
        });
        t.actual = out.join(' | ');
      } }));

    // ---------- every interaction cell: the four-case pattern ----------
    S.interactions.forEach(x => tc({
      id: 'SIM-X-' + x.id, title: 'Interaction ' + x.id + ' (' + x.pair + ') fires only when both conditions hold', ref: '§3.7 · §4.1', covers: [x.id === 'X1' ? 'TC-06' : 'TC-07'],
      steps: 'From T0: both conditions / first only / second only / neither; then every listed option.', expected: 'Fires in the both-true case only, and for every listed option',
      run: async (ctx, t) => {
        const s = await site(ctx), m = s.M.interactions.find(y => y.id === x.id);
        if (!t.ok(x.id + ' exists on the site', m)) return;
        const f = U.fourCase(S, s, m, R.defaults());
        f.cases.forEach(c => t.eq((c.a ? 'first' : 'not first') + ' + ' + (c.b ? 'second' : 'not second'), c.a && c.b ? 'fires' : 'does not fire', c.fired ? 'fires' : 'does not fire'));
        f.lists.forEach(l => t.eq('listed option ' + l.k + ' = ' + l.o, 'fires', l.fired ? 'fires' : 'does not fire'));
      } }));

    // ---------- exhaustive: every policy ----------
    const sweep = (id, title, ref, covers, what, check) => tc({
      id, title: title + ' · all ' + U.fmt(nPol) + ' policies', ref, covers, steps: 'For every combination of the ' + S.decisions.length + ' levers: ' + what, expected: 'Site output equals the spec’s rules for every policy',
      run: async (ctx, t) => {
        const s = await site(ctx), A = R.policies();
        if (!t.eq('Number of policies (site vs spec)', A.length, s.eng.allPolicies().length)) return;
        let bad = 0;
        for (let i = 0; i < A.length; i++) {
          const before = t.nFail;
          check(t, s, A[i], R.code(A[i].d));
          if (t.nFail > before) bad++;
          if (i % 300 === 0) { T.subProgress(i, A.length, U.fmt(i) + ' / ' + U.fmt(A.length)); await new Promise(r => setTimeout(r, 0)); }
        }
        t.actual = (A.length - bad) + ' of ' + A.length + ' policies match' + (bad ? '; ' + bad + ' differ' : '');
      } });

    sweep('SIM-E10', 'Scores, raw totals, capping and fired rules', '§3.5', ['TC-01', 'TC-08', 'TC-09'], 'compare scores, raw totals, the clamped list and the fired-rule trace.', (t, s, p, c) => {
      const g = s.eng.calculateIndicators(U.copy(p.d));
      t.eq(c + ' scores', U.scoresText(S, p.s), U.scoresText(S, g.scores));
      t.eq(c + ' raw', U.scoresText(S, p.raw), U.scoresText(S, g.raw));
      t.eq(c + ' clamped', p.r.clamped.join(','), g.clamped.join(','));
      t.eq(c + ' fired', p.r.fired.map(f => f.id + ':' + f.ind + f.delta).join(' '), g.fired.map(f => f.ruleId + ':' + f.indicator + f.delta).join(' '));
    });
    sweep('SIM-E11', 'Why the scores changed (the ledger)', '§3.9 · F-S4', ['TC-16'], 'compare ledger rows, deltas, running totals, raw and final scores.', (t, s, p, c) => {
      const want = R.ledger(p.d), got = s.ex.ledger(U.copy(p.d));
      t.eq(c + ' rows', want.rows.map(r => r.id + (r.interaction ? '*' : '')).join(' '), got.rows.map(r => r.id + (r.interaction ? '*' : '')).join(' '));
      t.eq(c + ' running totals', want.rows.map(r => r.cells.map(x => x.run === null ? '.' : x.run).join(',')).join('|'), got.rows.map(r => r.cells.map(x => x.run === null ? '.' : x.run).join(',')).join('|'));
    });
    sweep('SIM-E12', 'Who gains, who loses (sentences)', '§3.9 · F-S5', ['TC-16'], 'compare the sentence list (one per chosen option and fired interaction).', (t, s, p, c) => {
      const want = R.sentences(p.d), got = s.ex.sentences(U.copy(p.d));
      t.eq(c + ' sentence keys', want.map(x => x.key).join(' '), got.map(x => x.key).join(' '));
      t.eq(c + ' sentence text', want.map(x => x.text).join(' | '), got.map(x => x.text).join(' | '));
    });
    sweep('SIM-E13', 'The trade-off sentence', '§3.9 · F-S6', ['TC-16'], 'compare the trade-off text with the §3.9 template.', (t, s, p, c) => {
      const want = R.tradeoff(p.d, p.s), got = s.ex.tradeoff(U.copy(p.d), p.s);
      if (want.gap && !t._gap) { t.warn(want.gap); t._gap = 1; }
      t.eq(c + ' trade-off', want.text, got.text);
    });
    sweep('SIM-E14', 'Four lens readings', '§3.9 · F-S14', ['TC-23'], 'compare Consequences, Duties and rights, Justice and fairness, Virtue and character.', (t, s, p, c) => {
      const want = R.lenses(p.d, p.s), g = s.ex.lenses(U.copy(p.d), p.s);
      t.eq(c + ' lenses', want.texts.join(' · '), [g.consequences.text, g.duties.text, g.justice.text, g.virtue.text].join(' · '));
    });
    sweep('SIM-E15', 'Legal flags', '§3.9 · F-S13', ['TC-24'], 'compare the flags on the chosen options.', (t, s, p, c) => {
      t.eq(c + ' flags', R.flags(p.d).map(f => f.rule + ' ' + f.type).join(', '), s.ex.flags(U.copy(p.d)).map(f => f.rule + ' ' + f.type).join(', '));
    });
    sweep('SIM-E16', 'The hint when only main effects fired', '§3.9 Hint', ['TC-16'], 'compare the hint text (empty when an interaction fired).', (t, s, p, c) => {
      const want = R.hint(p.d), got = s.ex.hint(U.copy(p.d));
      if (want.text === null) { if (!t._hg) { t.warn(want.gap + ' The site shows: “' + got + '”'); t._hg = 1; } return; }
      t.eq(c + ' hint', want.text, got);
    });

    tc({ id: 'SIM-E17', title: 'Policy codes round-trip for every policy (links such as simulator.html#p=…)', ref: 'F-S10 · F-S11', covers: ['TC-17'],
      steps: 'Encode every policy to its code and decode it again; try invalid codes.', expected: 'Every code decodes to the same policy; invalid codes are rejected',
      run: async (ctx, t) => {
        const s = await site(ctx);
        R.policies().forEach(p => { const c = s.E.encode(p.d); t.eq(c, R.code(p.d), c); t.eq(c + ' decodes', p.d, sortLike(s.E.decode(c) || {}, p.d)); });
        ['', '9'.repeat(S.decisions.length), '0'.repeat(S.decisions.length + 1), 'abc'].forEach(c => t.eq('Invalid code "' + c + '" rejected', 'null', String(s.E.decode(c))));
      } });

    tc({ id: 'SIM-E18', title: 'Bands for every score from ' + S.min + ' to ' + S.max, ref: '§3.3 · F-S2', steps: 'Ask the site for the band of every possible score.',
      expected: () => S.bands.map(b => b.band + ' ' + b.lo + '–' + b.hi).join(' · '),
      run: async (ctx, t) => { const s = await site(ctx); for (let v = S.min; v <= S.max; v++) t.eq('Band of ' + v, R.band(v), s.E.band(v)); } });

    tc({ id: 'SIM-E19', title: 'Briefs: tension text and how many policies meet each', ref: '§1.4 · interface levers', covers: [],
      steps: 'For each brief, compare its tension with §1.4 and count the policies that meet its goals.', expected: () => R.briefs().map(b => b.n + ' ' + b.title + ': ' + b.rare).join(' · '),
      run: async (ctx, t) => {
        const s = await site(ctx);
        t.eq('Tensions in the site data', S.tensions.map(T.spec.siteText).join(' | '), s.C.tensions.join(' | '));
        R.briefs().forEach(b => { if (b.tension) U.sameText(t, 'Brief ' + b.n + ' tension', b.tension, s.C.tensions[b.t]); });
        t.eq('Every tension has a brief', S.tensions.length, R.briefs().filter(b => !b.impossible).length);
        const imp = R.briefs().find(b => b.impossible); if (imp) t.eq('"' + imp.title + '" has no solution', 0, imp.rare);
      } });
  });

  /** Reorder object keys like `ref`, so key order doesn't fail a comparison. */
  function sortLike(o, ref) { const out = {}; Object.keys(ref).forEach(k => { if (k in o) out[k] = o[k]; }); Object.keys(o).forEach(k => { if (!(k in out)) out[k] = o[k]; }); return out; }
})();
