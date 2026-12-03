/**
 * tester/tests/design-doc-plan.tests.js — the design doc's own Test Plan (§4.2), one tester case per row,
 * with the same ID, category, input and expected result as the doc.
 *
 * The cases are generated from the §4.2 table each time the spec loads, so a TC the team adds, removes
 * or rewrites in the doc appears here as written. Where possible the expected values are read from the
 * row's own text (scores, counts, names); UI, consistency and deployment TCs (TC-17 to TC-22) pass only
 * when every detailed tester case tagged with that TC passes (see the Traceability view).
 * A row with no automation shows as Manual, so nothing in the doc is silently left out.
 */
(function () {
  'use strict';
  const T = window.Tester, U = T.util;

  T.suite('plan', 'Design-doc test plan (§4.2)', 'tests/design-doc-plan.tests.js', (tc, S, R) => {
    S.tests.forEach(row => {
      const impl = pick(row);
      tc({
        id: row.id, title: row.category + ' · ' + row.input, ref: '§4.2', covers: [row.id],
        steps: row.input + (row.inter && row.inter !== 'n/a' ? ' · Interactions expected: ' + row.inter : ''),
        expected: row.expected,
        run: impl ? (ctx, t) => impl(ctx, t, row) : async (ctx, t) => {
          const covered = await T.runCovering(row.id, t);
          if (!covered.length) t.manual('This test case is in the design doc but has no automation in the tester yet. Run it by hand and record the result in §4.2.');
        },
      });
    });
  });

  /** Choose an implementation from the row's ID and category, so new rows of a known kind work too. */
  function pick(row) {
    const id = row.id, cat = row.category.toLowerCase();
    if (/^TC-(17|18|19|20|21|22)$/.test(id)) return rollup;
    if (cat.startsWith('engine')) return engine;
    if (cat.startsWith('interaction')) return interaction;
    if (cat.startsWith('boundary')) return boundary;
    if (cat.startsWith('purity')) return purity;
    if (cat.startsWith('invalid')) return invalid;
    if (cat.startsWith('property') || cat.startsWith('data integrity')) return property;
    if (cat.startsWith('explanation')) return explanations;
    if (cat.startsWith('lens')) return lensReadings;
    if (cat.startsWith('legal')) return legalFlags;
    if (/^d\d logic/.test(cat) || /then .* with \w+ = \w+/i.test(row.input)) return oneChange;
    return null;
  }

  // ---------- Engine: a named preset gives the scores written in the row ----------
  async function engine(ctx, t, row) {
    const { S, R } = ctx, site = await ctx.site.sandbox();
    const p = U.presetIn(S, row.input);
    if (!p) throw new Error('No preset named in the input "' + row.input + '"');
    const r = site.eng.calculateIndicators(U.copy(p.d));
    t.actual = U.scoresText(S, r.scores);
    t.eq('Scores for ' + p.key + ' (site engine)', row.expected, t.actual);
    const fired = site.M.interactions.filter(x => site.eng.fires(x, r.decisions)).map(x => x.id);
    t.eq('Interactions fired', /^none$/i.test(row.inter) ? '' : row.inter.split(',').map(s => s.trim()).join(', '), fired.join(', '));
    const ref = U.scoresText(S, R.calc(p.d).scores);
    if (T.normCmp(ref) !== T.normCmp(row.expected)) t.warn('The doc disagrees with itself: its rule tables give ' + ref + ' for ' + p.key + ' (see SPEC-08).');
  }

  // ---------- Interaction: four-case pattern for each interaction named in the input ----------
  async function interaction(ctx, t, row) {
    const { S } = ctx, site = await ctx.site.sandbox();
    const named = (row.input.match(/X\d+[a-z]?/g) || []).filter((x, i, a) => a.indexOf(x) === i);
    const ids = S.interactions.map(x => x.id).filter(id => named.some(n => id === n || (id.indexOf(n) === 0 && /[a-z]$/.test(id) && !/[a-z]$/.test(n))));
    if (!ids.length) throw new Error('No interaction ID found in the input');
    const base = U.copy((S.presets.find(p => p.key === 'T0') || {}).d || R0(S));
    ids.forEach(id => {
      const x = site.M.interactions.find(y => y.id === id);
      if (!t.ok(id + ' exists on the site', !!x)) return;
      const f = U.fourCase(S, site, x, base);
      f.cases.forEach(c => t.eq(id + ': ' + (c.a ? 'first condition' : 'not first') + ' + ' + (c.b ? 'second condition' : 'not second'), c.a && c.b ? 'fires' : 'does not fire', c.fired ? 'fires' : 'does not fire'));
      f.lists.forEach(l => t.eq(id + ': listed option ' + l.k + ' = ' + l.o + ' fires', 'fires', l.fired ? 'fires' : 'does not fire'));
    });
    t.actual = ids.join(', ') + ': ' + (t.nFail ? t.nFail + ' wrong cases' : 'each fires only when both conditions hold');
  }
  const R0 = S => Object.fromEntries(S.decisions.map(d => [d.key, d.def]));

  // ---------- Boundary: scores / raw / clamped values written in the row ----------
  async function boundary(ctx, t, row) {
    const { S } = ctx, site = await ctx.site.sandbox();
    const p = U.presetIn(S, row.input);
    const d = p ? U.copy(p.d) : U.vectorIn(S, row.input) || (S.tc09Vector.length && U.vectorIn(S, S.tc09Vector.join(', ')));
    if (!d) throw new Error('Input is neither a preset nor a decision vector: ' + row.input);
    const r = site.eng.calculateIndicators(d);
    const want = [];
    row.expected.replace(/(scores|raw)\.(\w+)\s*=\s*([−–-]?\d+)/g, (_, kind, k, v) => { want.push({ kind, k, v: U.num(v) }); return _; });
    want.forEach(w => t.eq(w.kind + '.' + w.k, w.v, r[w.kind === 'scores' ? 'scores' : 'raw'][w.k]));
    const inClamped = [];
    row.expected.replace(/"(\w+)" in clamped/g, (_, k) => { inClamped.push(k); return _; });
    if (/both in clamped/.test(row.expected)) want.filter(w => w.kind === 'scores').forEach(w => inClamped.push(w.k));
    inClamped.forEach(k => t.ok('"' + k + '" is in clamped', r.clamped.indexOf(k) >= 0, 'clamped = [' + r.clamped.join(', ') + ']'));
    t.actual = want.map(w => w.kind + '.' + w.k + ' = ' + (w.kind === 'scores' ? r.scores[w.k] : r.raw[w.k])).join('; ') + '; clamped = [' + r.clamped.join(', ') + ']';
  }

  // ---------- Purity: same output twice, input untouched, no page needed ----------
  async function purity(ctx, t) {
    const site = await ctx.site.sandbox(true);
    const p = ctx.S.presets[ctx.S.presets.length - 1], v = U.copy(p.d), before = JSON.stringify(v);
    const a = JSON.stringify(site.eng.calculateIndicators(v)), b = JSON.stringify(site.eng.calculateIndicators(v));
    t.eq('Two calls give identical output', a, b);
    t.eq('Input object unchanged', before, JSON.stringify(v));
    t.ok('Runs in a frame with no simulator markup', !site.win.document.getElementById('app'));
    t.eq('No errors while loading the engine', '', (site.errors || []).join('; '));
    t.actual = 'Identical outputs; input unchanged; ' + ((site.errors || []).length ? 'errors: ' + site.errors.join('; ') : 'no errors') + ' on a page without simulator markup';
  }

  // ---------- Invalid input: missing key and unknown option fall back to the default, with warnings ----------
  async function invalid(ctx, t, row) {
    const { S } = ctx, site = await ctx.site.sandbox();
    const d = R0(S), [k1, k2] = [S.decisions[1].key, S.decisions[S.decisions.length - 1].key];
    delete d[k1]; d[k2] = 'not-an-option';
    const cw = site.win.console.warn; let warns = 0;
    site.win.console.warn = function () { warns++; };
    let r; try { r = site.eng.calculateIndicators(d); } finally { site.win.console.warn = cw; }
    t.eq('Missing ' + k1 + ' uses the default', S.dec(k1).def, r.decisions[k1]);
    t.eq('Unknown ' + k2 + ' uses the default', S.dec(k2).def, r.decisions[k2]);
    t.eq('Console warnings logged', 2, warns);
    if (/\[TBD/.test(row.expected)) t.warn('The doc marks this behaviour "[TBD: confirm]"; the team still has to confirm it.');
    t.actual = 'Fell back to the defaults; ' + warns + ' warnings logged';
  }

  // ---------- Properties: TC-12, TC-12b, TC-13, TC-14, TC-15 and any similar row ----------
  async function property(ctx, t, row) {
    const { S, R } = ctx, site = await ctx.site.sandbox();
    const ck = site.eng.checks(), P = R.properties();
    const id = row.id, txt = row.input + ' ' + row.expected;
    const design = /design:\s*(\d+)\s*found/.exec(row.expected);
    if (/TC-12$/.test(id)) {
      t.eq('Dominated options (main effects, site)', design ? +design[1] : 0, ck.mainDom.length);
      t.eq('Dominated options (main effects, from the doc’s rules)', design ? +design[1] : 0, P.mainDom.length);
      t.actual = ck.mainDom.length + ' dominated options' + (ck.mainDom.length ? ': ' + ck.mainDom.join('; ') : '');
    } else if (/TC-12b$/.test(id)) {
      const ctxN = /([\d,]+)\s+contexts/.exec(txt);
      if (ctxN) t.eq('Number of contexts', U.num(ctxN[1]), ck.ctxN);
      t.eq('Dominance cases in context (site)', design ? +design[1] : 0, ck.ctxDom);
      t.eq('Dominance cases in context (from the doc’s rules)', design ? +design[1] : 0, P.ctxDom);
      t.actual = ck.ctxDom + ' dominance cases in ' + U.fmt(ck.ctxN) + ' contexts';
    } else if (/TC-13$/.test(id)) {
      const n = /all\s+([\d,]+)\s+combinations/i.exec(row.input), best = /best lowest score\s*=\s*(\d+)(?:,\s*the (T\d+) policy)?/.exec(row.expected);
      const prod = S.decisions.reduce((a, d) => a * d.options.length, 1);
      if (n) { t.eq('Number of combinations (site)', U.num(n[1]), ck.n); t.eq('Number of combinations (options in the doc)', U.num(n[1]), prod); }
      t.eq('Policies with every indicator ≥ ' + S.rulesNumeric.silverThreshold + ' (silver bullets)', 0, P.silver);
      t.eq('Silver bullets found by the site', 0, ck.silver);
      if (best) {
        t.eq('Best lowest score (site)', +best[1], ck.best.low);
        if (best[2]) { const pd = S.presets.find(p => p.key === best[2]).d; t.ok('Most balanced policy is ' + best[2], S.decisions.every(d => ck.best.p.d[d.key] === pd[d.key]), 'site best = ' + JSON.stringify(ck.best.p.d)); }
      }
      t.actual = ck.silver + ' of ' + U.fmt(ck.n) + ' policies reach ' + S.rulesNumeric.silverThreshold + ' everywhere; best lowest score = ' + ck.best.low;
    } else if (/TC-14$/.test(id)) {
      const lo = Math.min.apply(null, ck.coverage.map(c => c.n)), hi = Math.max.apply(null, ck.coverage.map(c => c.n));
      const min = /at least (\d+)/.exec(row.expected), rng = /design:\s*(\d+)\s*[–-]\s*(\d+)/.exec(row.expected);
      if (min) t.ok('Every indicator moved by at least ' + min[1] + ' decisions', lo >= +min[1], 'fewest = ' + lo);
      if (rng) t.eq('Range of decisions per indicator', rng[1] + '–' + rng[2], lo + '–' + hi);
      t.actual = 'Each indicator is moved by ' + lo + '–' + hi + ' decisions';
    } else {
      // data integrity (TC-15 and similar)
      const M = site.M, ids = new Set(M.evidence.map(e => e.id)), K = site.E.K;
      M.rules.forEach(r => {
        t.ok(r.id + ': decision and option exist', site.E.dec(r.d) && site.E.opt(r.d, r.o));
        t.ok(r.id + ': indicators exist', Object.keys(r.fx).every(k => K.indexOf(k) >= 0));
        t.ok(r.id + ': evidence IDs exist', r.ev.every(e => ids.has(e)), r.ev.filter(e => !ids.has(e)).join(', '));
        t.ok(r.id + ': has course concepts and a confidence rating', r.concepts && r.conf);
      });
      M.interactions.forEach(x => {
        t.ok(x.id + ': conditions name real options', Object.keys(x.when).every(k => site.E.dec(k) && x.when[k].every(o => site.E.opt(k, o))));
        t.ok(x.id + ': evidence IDs exist', x.ev.every(e => ids.has(e)));
        t.ok(x.id + ': has course concepts and a confidence rating', x.concepts && x.conf);
      });
      const pc = /(\d+)\s+interaction pairs\s*\((\d+)\s+cells\)/.exec(row.expected);
      if (pc) { t.eq('Interaction pairs', +pc[1], ck.pairs); t.eq('Interaction cells', +pc[2], ck.cells); }
      t.actual = 'IDs checked; ' + ck.pairs + ' interaction pairs, ' + ck.cells + ' cells';
    }
  }

  // ---------- Explanations: the row names the ledger interactions, the trade-off text and the sentence counts ----------
  async function explanations(ctx, t, row) {
    const { S } = ctx, site = await ctx.site.sandbox();
    const p = U.presetIn(S, row.input), d = U.copy(p.d);
    const sc = site.eng.calculateIndicators(d).scores, L = site.ex.ledger(d), tr = site.ex.tradeoff(d, sc), sen = site.ex.sentences(d);
    const ix = L.rows.filter(r => r.interaction).map(r => r.id);
    const why = /"Why" lists (.+?) marked Interaction/.exec(row.expected);
    if (why) t.eq('"Why" lists these interactions', why[1], ix.join(', '));
    const trm = /"Trade-off":\s*(.+?)\s*"Who gains/.exec(row.expected);
    if (trm) t.eq('Trade-off text', trm[1], tr.text);
    const cnt = /(\d+) option sentences \+ (\d+) interaction sentences/.exec(row.expected);
    if (cnt) { t.eq('Option sentences', +cnt[1], sen.filter(x => x.kind === 'option').length); t.eq('Interaction sentences', +cnt[2], sen.filter(x => x.kind === 'interaction').length); }
    t.actual = 'Why lists ' + ix.join(', ') + '; ' + tr.text + ' Sentences: ' + sen.filter(x => x.kind === 'option').length + ' + ' + sen.filter(x => x.kind === 'interaction').length;
  }

  // ---------- Lens readings: "T1: a · b · c · d. T3: …" ----------
  async function lensReadings(ctx, t, row) {
    const { S } = ctx, site = await ctx.site.sandbox();
    const parts = [];
    row.expected.replace(/(T\d+):\s*(.+?)(?=\.\s*T\d+:|$)/g, (_, k, v) => { parts.push({ k, v: v.replace(/\.$/, '') }); return _; });
    if (!parts.length) throw new Error('Expected text not understood');
    const out = parts.map(pp => {
      const d = U.copy(S.presets.find(x => x.key === pp.k).d), s = site.eng.calculateIndicators(d).scores, l = site.ex.lenses(d, s);
      const a = [l.consequences.text, l.duties.text, l.justice.text, l.virtue.text].join(' · ');
      t.eq(pp.k + ' lens readings', pp.v, a);
      return pp.k + ': ' + a;
    });
    t.actual = out.join('. ');
  }

  // ---------- Legal flags: "T1 shows Legal caution on "…", "…"; … T0 shows Legal note on "…" and Legal caution on "…"." ----------
  async function legalFlags(ctx, t, row) {
    const { S } = ctx, site = await ctx.site.sandbox();
    const segs = [];
    row.expected.replace(/(T\d+) shows (.+?)(?=\.\s*T\d+ shows|\.$|$)/g, (_, k, v) => { segs.push({ k, v }); return _; });
    const out = segs.map(sg => {
      const want = [];
      sg.v.replace(/(Legal (?:caution|note)) on ((?:“[^”]+”|"[^"]+")(?:,\s*(?:“[^”]+”|"[^"]+"))*)/g, (_, type, list) => { (list.match(/[“"][^”"]+[”"]/g) || []).forEach(o => want.push(type + ': ' + o.slice(1, -1))); return _; });
      const d = U.copy(S.presets.find(p => p.key === sg.k).d), f = site.ex.flags(d);
      const got = f.map(x => x.type + ': ' + x.option);
      t.eq(sg.k + ' flags', want.slice().sort().join(' | '), got.slice().sort().join(' | '));
      // flags must not move scores: the site's scores equal the doc's rule arithmetic alone
      t.eq(sg.k + ': scores unchanged by flags', U.scoresText(S, ctx.R.calc(d).scores), U.scoresText(S, site.eng.calculateIndicators(d).scores));
      return sg.k + ': ' + got.join(', ');
    });
    t.actual = out.join(' · ');
  }

  // ---------- One-change test: "T0, then T0 with consentFlow = granular" ----------
  async function oneChange(ctx, t, row) {
    const { S } = ctx, site = await ctx.site.sandbox();
    const p = U.presetIn(S, row.input), m = /with (\w+)\s*=\s*(\w+)/.exec(row.input);
    if (!p || !m) throw new Error('Input not understood: ' + row.input);
    const d0 = U.copy(p.d), d1 = Object.assign(U.copy(p.d), { [m[1]]: m[2] });
    const a = site.eng.calculateIndicators(d0), b = site.eng.calculateIndicators(d1);
    const diff = S.indicators.filter(i => a.scores[i.key] !== b.scores[i.key]).map(i => i.short + ' ' + ctx.R.sgn(b.scores[i.key] - a.scores[i.key]));
    const want = [];
    row.expected.replace(/([A-Z][a-z]+)\s+([+−–-]\d+)/g, (_, n, v) => { if (S.indKey(n)) want.push(S.indicators.find(i => i.key === S.indKey(n)).short + ' ' + ctx.R.sgn(U.num(v))); return _; });
    t.eq('Indicators that change', want.join(', '), diff.join(', '));
    const nf = /(X\d+)\s+does not fire/.exec(row.expected);
    if (nf) { const fx = b.fired.map(f => f.ruleId).filter(id => id.indexOf(nf[1]) === 0); t.eq(nf[1] + ' does not fire', '', fx.join(', ')); }
    t.actual = 'Changes: ' + diff.join(', ');
  }

  // ---------- TC-17 to TC-22: pass when every detailed case tagged with the TC passes ----------
  const REMAINS = {
    'TC-20': 'Still by hand: a real touch screen, and a keyboard-only walk through every page.',
    'TC-21': 'Still by hand: the GitHub Pages URL in a fresh private window in Chrome, Firefox and on one phone; the video plays.',
    'TC-22': 'Still by hand: read the live site against the brief’s checklist (scheduled in the doc).',
  };
  async function rollup(ctx, t, row) {
    const res = await T.runCovering(row.id, t);
    const bad = res.filter(r => r.status === 'fail').length;
    t.actual = res.length + ' detailed cases · ' + (res.length - bad) + ' pass' + (bad ? ' · ' + bad + ' fail' : '');
    if (REMAINS[row.id] && !bad) t.manual(t.actual + '. ' + REMAINS[row.id]);
  }
})();
