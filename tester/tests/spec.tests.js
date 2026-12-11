/**
 * tester/tests/spec.tests.js — the design doc checked against itself. The doc is subject to change; these
 * cases catch an edit that breaks its own numbers before the site is tested against it.
 * Every expected value here is recomputed from the doc's rule tables by lib/reference.js.
 */
(function () {
  'use strict';
  const T = window.Tester, U = T.util;

  T.suite('spec', 'Design doc consistency', 'tests/spec.tests.js', (tc, S, R) => {
    tc({ id: 'SPEC-01', title: 'The doc parses: every section the tests need is present', ref: 'whole doc',
      steps: 'Read the .docx and look for each section, table and rule the tester uses.', expected: 'No parsing warnings',
      run: (ctx, t) => { t.eq('Parsing warnings', '', ctx.S.warnings.join(' | ')); if (ctx.S.versionNote) t.warn(ctx.S.versionNote); t.actual = ctx.S.warnings.length ? ctx.S.warnings.length + ' warnings' : 'All sections found · spec ' + ctx.S.version; } });

    tc({ id: 'SPEC-02', title: 'At least 5 decisions with 2+ options each; at least 5 indicators', ref: '§3.2 · §3.3 · REQ-02, REQ-03',
      steps: 'Count decisions, options and indicators.', expected: '≥ 5 decisions, each with ≥ 2 options; ≥ 5 indicators; option counts match §1.5 scope',
      run: (ctx, t) => {
        const S = ctx.S, nOpt = S.decisions.reduce((a, d) => a + d.options.length, 0);
        t.ok(S.decisions.length + ' decisions (≥ 5)', S.decisions.length >= 5);
        S.decisions.forEach(d => t.ok(d.id + ' has ' + d.options.length + ' options (≥ 2)', d.options.length >= 2));
        t.ok(S.indicators.length + ' indicators (≥ 5)', S.indicators.length >= 5);
        S.decisions.forEach(d => t.ok(d.id + ' default "' + d.def + '" is one of its options', S.opt(d.key, d.def)));
        const scope = S.inScope.join(' ');
        const m = /\((D1–D\d+),\s*(\d+) options\)/.exec(scope);
        if (m) t.eq('§1.5 says ' + m[2] + ' options', +m[2], nOpt);
        const rm = /(\d+) main-effect rules/.exec(scope), xm = /(\d+) two-way interactions with (\d+) triggering cells/.exec(scope);
        if (rm) t.eq('§1.5 rule count', +rm[1], S.rules.length);
        if (xm) { t.eq('§1.5 interaction pairs', +xm[1], R.properties().pairs); t.eq('§1.5 interaction cells', +xm[2], S.interactions.length); }
        t.actual = S.decisions.length + ' decisions, ' + nOpt + ' options, ' + S.indicators.length + ' indicators';
      } });

    tc({ id: 'SPEC-03', title: 'One main-effect rule per option, and the option check (§3.2.1) names it', ref: '§3.2.1 · §3.6',
      steps: 'For every option, find its rule in the matrix and in the option check.', expected: 'Every option has exactly one rule; every rule maps to a real option',
      run: (ctx, t) => {
        const S = ctx.S;
        S.decisions.forEach(d => d.options.forEach(o => {
          const rs = S.rules.filter(r => r.d === d.key && r.o === o.key);
          t.eq(d.id + ' ' + o.key + ': rules in the matrix', 1, rs.length);
          t.eq(d.id + ' ' + o.key + ': rule named in §3.2.1', rs[0] ? rs[0].id : '?', o.rule || '(none)');
        }));
        S.rules.forEach(r => t.ok(r.id + ' (' + r.dId + ' = ' + r.o + ') is a real option', S.opt(r.d, r.o)));
      } });

    tc({ id: 'SPEC-04', title: 'Weights use only the five levels of the scale', ref: '§3.5', steps: 'Check every rule and interaction weight against ±5…±25.',
      expected: () => 'Every weight is one of ' + S.weightScale.map(w => w.w).join(', '),
      run: (ctx, t) => {
        const ok = new Set(ctx.S.weightScale.map(w => w.n));
        ctx.S.rules.concat(ctx.S.interactions).forEach(r => Object.keys(r.fx).forEach(k => t.ok(r.id + ' ' + k + ' ' + r.fx[k], ok.has(Math.abs(r.fx[k])), 'not on the scale')));
      } });

    tc({ id: 'SPEC-05', title: 'Rule cards match the rule matrix (weights, evidence, confidence)', ref: '§3.6 · §3.6.1',
      steps: 'For each rule, compare its card’s weight table, evidence line and confidence with its matrix row.', expected: 'Every card agrees with the matrix',
      run: (ctx, t) => cardCheck(t, ctx.S.rules, ctx.S.ruleCards, ctx.S) });
    tc({ id: 'SPEC-06', title: 'Interaction cards match the interaction table', ref: '§3.7 · §3.7.1',
      steps: 'For each interaction, compare its card with its table row.', expected: 'Every card agrees with the table',
      run: (ctx, t) => cardCheck(t, ctx.S.interactions, ctx.S.interCards, ctx.S) });

    tc({ id: 'SPEC-07', title: 'Every cited source is in the evidence register; retired IDs are gone', ref: '§3.8 · §8.3',
      steps: 'Resolve each evidence ID cited by a rule, interaction or legal flag.', expected: 'No dangling evidence IDs; retired IDs not used',
      run: (ctx, t) => {
        const S = ctx.S, ids = new Set(S.evidence.map(e => e.id)), retired = S.retired.map(r => r.id);
        S.rules.concat(S.interactions).forEach(r => r.ev.forEach(e => t.ok(r.id + ' cites ' + e, ids.has(e))));
        S.flagTable.forEach(f => f.ev.split(/,\s*/).forEach(ev => t.ok(f.rule + ' flag cites ' + ev, ids.has(ev))));  // a flag may cite several sources (R20: E01, E37)
        retired.forEach(id => { t.ok(id + ' (retired) is not in the register', !ids.has(id)); t.ok(id + ' (retired) is not a rule or interaction', !S.rules.concat(S.interactions).some(r => r.id === id)); });
      } });

    tc({ id: 'SPEC-08', title: 'Trace results (§3.10) follow from the rule tables', ref: '§3.10', steps: 'Recompute every trace with the §3.5 formula.',
      expected: 'Scores, fired interactions, capped indicators and strongest / weakest match the trace tables',
      run: (ctx, t) => {
        const { S, R } = ctx;
        S.presets.forEach(p => {
          const r = R.calc(p.d);
          t.eq(p.key + ' scores', U.scoresText(S, S.traceScores[p.key] || {}), U.scoresText(S, r.scores));
          t.eq(p.key + ' interactions', p.inter.join(', '), r.inters.join(', '));
          const cap = S.traceCapped[p.key] || '';
          t.eq(p.key + ' capped', /^[—-]?$/.test(cap) ? '' : cap, r.clamped.map(k => R.short(k) + ' (raw ' + (r.raw[k] < 0 ? '−' + -r.raw[k] : r.raw[k]) + ')').join(', '));
          const tr = R.tradeoff(p.d, r.scores);
          if (S.traceStrongWeak[p.key]) t.eq(p.key + ' strongest / weakest', S.traceStrongWeak[p.key], R.short(tr.max) + ' / ' + R.short(tr.min));
        });
      } });

    tc({ id: 'SPEC-09', title: 'The full step-by-step trace adds up', ref: '§3.10', steps: 'Replay the doc’s step table and compare each running total with the formula.',
      expected: () => 'Every cell of the ' + S.traceStepsFor + ' trace equals delta → running total from the rules',
      run: (ctx, t) => {
        const { S, R } = ctx, p = S.presets.find(x => x.key === S.traceStepsFor), L = R.ledger(p.d);
        if (!S.traceSteps.length) throw new Error('No step table in §3.10');
        const steps = S.traceSteps.filter(s => /^\d+$/.test(s.step) && +s.step > 0);
        t.eq('Number of steps', L.rows.length, steps.length);
        steps.forEach((s, i) => {
          const row = L.rows[i]; if (!row) return;
          t.ok('Step ' + s.step + ' is ' + row.id, s.rule.indexOf(row.id) === 0, s.rule);
          row.cells.forEach((c, j) => t.eq('Step ' + s.step + ' ' + R.short(c.k), c.delta ? R.sgn(c.delta) + ' → ' + (c.run < 0 ? '−' + -c.run : c.run) : '', s.cells[j]));
        });
      } });

    tc({ id: 'SPEC-10', title: 'Lens readings in §3.10 follow the §3.9 lens rules', ref: '§3.9 · §3.10', steps: 'Recompute the four lens readings for every trace.',
      expected: 'Each reading matches the trace’s lens row',
      run: (ctx, t) => { const { S, R } = ctx; Object.keys(S.traceLenses).forEach(k => { const p = S.presets.find(x => x.key === k); if (!p) return; const l = R.lenses(p.d); ['Consequences', 'Duties and rights', 'Justice and fairness', 'Virtue and character'].forEach((n, i) => t.eq(k + ' · ' + n, S.traceLenses[k][i], l.texts[i])); }); } });

    tc({ id: 'SPEC-11', title: 'Expected results in the test plan (§4.2) agree with the traces', ref: '§4.2 · §3.10',
      steps: 'For each engine test, compare its expected scores and interactions with the trace tables.', expected: 'No disagreement inside the doc',
      run: (ctx, t) => {
        const { S, R } = ctx;
        S.tests.filter(r => /^engine/i.test(r.category)).forEach(r => { const p = U.presetIn(S, r.input); if (!t.ok(r.id + ' names a preset', p, r.input)) return; t.eq(r.id + ' scores', U.scoresText(S, S.traceScores[p.key]), r.expected); t.eq(r.id + ' interactions', p.inter.length ? p.inter.join(', ') : 'none', r.inter); });
        if (S.startingScoresText) t.eq('§3.2 starting scores = T0 trace', U.scoresText(S, S.traceScores.T0 || {}), U.scoresText(S, S.startingScores));
        const tc09 = S.test('TC-09'); if (tc09 && S.tc09Vector.length) t.eq('TC-09 input = the TC-09 vector paragraph', S.tc09Vector.join(', '), tc09.input);
      } });

    tc({ id: 'SPEC-12', title: 'Model property results (§4.5) recomputed', ref: '§4.5', steps: 'Enumerate every policy from the doc’s rules and recompute each property.',
      expected: 'Each number in §4.5 matches',
      run: (ctx, t) => {
        const { S, R } = ctx, P = R.properties(), row = re => (S.properties.find(p => re.test(p.check)) || { result: '' }).result;
        const n = m => (m ? U.num(m[1]) : null);
        const dom = row(/^Main-effect dominance/); if (dom) t.eq('Main-effect dominance', /^None/.test(dom) ? 0 : '?', P.mainDom.length);
        const ctxr = row(/^Dominance in context/); if (ctxr) { t.eq('Contexts', n(/in ([\d,]+) contexts/.exec(ctxr)), P.ctxN); t.eq('Dominance in context', /^None/.test(ctxr) ? 0 : '?', P.ctxDom); }
        const sil = row(/^Silver/); if (sil) { t.eq('Silver bullets', n(/^(\d+) of/.exec(sil)), P.silver); t.eq('Policies', n(/of ([\d,]+) policies/.exec(sil)), P.n); t.eq('Most balanced bottoms out at', n(/bottoms out at (\d+)/.exec(sil)), P.best.low); }
        const cov = row(/^Coverage/); if (cov) { const m = /(\d+)\s*[–-]\s*(\d+) decisions/.exec(cov); const c = P.coverage.map(x => x.n); t.eq('Coverage range', m ? m[1] + '–' + m[2] : '?', Math.min.apply(null, c) + '–' + Math.max.apply(null, c)); }
        const ix = row(/^Interactions/); if (ix) { t.eq('Distinct pairs', n(/(\d+) distinct pairs/.exec(ix)), P.pairs); t.eq('Cells', n(/(\d+) triggering cells/.exec(ix)), P.cells); }
        const cap = row(/^Capping/); if (cap) {
          t.eq('Policies that hit a cap', n(/^([\d,]+) policies/.exec(cap)), P.capped);
          const pct = /\(([\d.]+)%\)/.exec(cap); if (pct) t.eq('Share capped', pct[1] + '%', (100 * P.capped / P.n).toFixed(1) + '%');
          const nv = /;\s*(.+?) never do/.exec(cap); if (nv) t.eq('Never capped', nv[1].split(/,\s*|\s+and\s+/).map(S.indKey).join(', '), P.neverCap.join(', '));
        }
        const bands = row(/^Bands reachable/); if (bands) S.indicators.forEach(i => { const m = new RegExp(i.short + '\\s+(\\d+)\\s*[–-]\\s*(\\d+)').exec(bands); if (m) t.eq(i.short + ' range', m[1] + '–' + m[2], P.range[i.key][0] + '–' + P.range[i.key][1]); });
        const corr = row(/^Privacy vs Security/); if (corr) { const m = /Correlation ([\d.]+)/.exec(corr); if (m) t.eq('Privacy–Security correlation', m[1], P.corr('privacy', 'security').toFixed(2)); }
      } });

    tc({ id: 'SPEC-13', title: 'One sentence per option and per interaction cell, each short enough', ref: '§3.9 · C-03', steps: 'Match the sentence table to the options and interactions; count words.',
      expected: () => 'Every option and interaction has a sentence' + (S.rulesNumeric.sentenceMaxWords ? ' of ' + S.rulesNumeric.sentenceMaxWords + ' words or fewer' : ''),
      run: (ctx, t) => {
        const S = ctx.S, max = S.rulesNumeric.sentenceMaxWords;
        S.decisions.forEach(d => d.options.forEach(o => t.ok(d.id + ' ' + o.short + ' has a sentence', S.sentences[d.key + '.' + o.key])));
        S.interactions.forEach(x => t.ok(x.id + ' has a sentence', S.sentences[x.id]));
        if (max) Object.keys(S.sentences).forEach(k => { const n = S.sentences[k].split(/\s+/).filter(Boolean).length; t.ok(k + ': ' + n + ' words (≤ ' + max + ')', n <= max); });
      } });

    tc({ id: 'SPEC-14', title: 'Legal flag table matches the flags on the rule cards', ref: '§3.9 · §3.6.1', steps: 'Compare the §3.9 flag table with each card’s Confidence line.',
      expected: 'Same rules, types, wording and evidence',
      run: (ctx, t) => {
        const S = ctx.S;
        S.rules.forEach(r => {
          const c = S.ruleCards[r.id] || {}, f = S.flagTable.find(x => x.rule === r.id);
          t.eq(r.id + ' flag', f ? f.type + ': ' + f.text + ' (' + f.ev + ')' : '(none)', c.flag ? c.flag.type + ': ' + c.flag.text + ' (' + c.flag.ev + ')' : '(none)');
          if (f) t.eq(r.id + ' flag option', S.opt(r.d, r.o).label, f.option);
        });
      } });

    tc({ id: 'SPEC-15', title: 'Duty conditions name real options', ref: '§3.9 Virtue and character', steps: 'Turn each "Met when" text into a check on the decisions.',
      expected: 'Every duty condition is understood', run: (ctx, t) => ctx.S.duties.forEach(d => t.ok(d.id + ': ' + d.cond, d.test, 'not understood: edit the wording or the lever')) });

    tc({ id: 'SPEC-16', title: 'Interactions sit on distinct pairs, at least four', ref: '§3.7 · REQ-05', steps: 'Group interaction cells by their pair of decisions.',
      expected: '≥ 4 pairs; each pair label matches its conditions',
      run: (ctx, t) => {
        const { S, R } = ctx;
        t.ok(R.properties().pairs + ' pairs (≥ 4)', R.properties().pairs >= 4);
        S.interactions.forEach(x => { const ids = Object.keys(x.when).map(k => S.dec(k).id).sort(); t.eq(x.id + ' pair label', ids.join(' × '), x.pair.split(/\s*×\s*/).sort().join(' × ')); });
      } });

    tc({ id: 'SPEC-17', title: 'Placeholders still open in text the site shows', ref: '§0 · §3.8 · §7', steps: 'Count [TBD] and [VERIFY] in the parts that reach the site.',
      expected: 'Reported as warnings, so the team can track them', run: (ctx, t) => {
        const S = ctx.S, list = [];
        const scan = (where, s) => { if (U.tbd(s)) list.push(where); };
        Object.keys(S.group).forEach(k => scan('§0 ' + k, S.group[k]));
        S.evidence.forEach(e => { scan(e.id + ' verified by', e.by); scan(e.id + ' section/page', e.where); });
        S.aiUse.forEach((a, i) => { scan('§7 row ' + (i + 1) + ' tool', a.tool); scan('§7 row ' + (i + 1) + ' verified', a.verified); });
        list.forEach(w => t.warn('Open placeholder: ' + w));
        t.actual = list.length + ' open placeholders';
      } });
  });

  function cardCheck(t, list, cards, S) {
    list.forEach(r => {
      const c = cards[r.id];
      if (!t.ok(r.id + ' has a card', c)) return;
      const nz = {}; c.w.forEach(w => { if (w.delta) nz[w.ind] = w.delta; });
      t.eq(r.id + ' card weights', JSON.stringify(sortObj(r.fx)), JSON.stringify(sortObj(nz)));
      t.eq(r.id + ' card evidence', r.ev.slice().sort().join(', '), c.ev.slice().sort().join(', '));
      t.eq(r.id + ' card confidence', r.conf, c.conf);
      c.w.forEach(w => { if (w.delta) { const lv = S.weightScale.find(x => x.n === Math.abs(w.delta)); t.eq(r.id + ' ' + w.name + ' level name', lv ? lv.level : '?', w.level); } });
      t.ok(r.id + ' card has mechanism, concepts and assumption', c.mech && c.concepts && c.assume);
    });
  }
  const sortObj = o => Object.fromEntries(Object.keys(o).sort().map(k => [k, o[k]]));
})();
