/**
 * tests/engine-tests.js — runs the Test Plan (design spec §4.2) against the engine and explanations.
 * Expected values are the ones written in the design spec (copied into js/content-data.js by the
 * extractor), so a pass means this build reproduces the spec exactly. UI and deployment tests are manual.
 * Author: [Member Name]
 */
(function () {
  'use strict';
  const E = window.Ethos, M = E.M, C = E.C, eng = E.engine, ex = E.explain, K = E.K;
  const P = key => Object.assign({}, M.presets.find(p => p.key === key).d);
  const scoresText = s => K.map(k => E.ind(k).short + ' ' + s[k]).join(' · ');
  const TC = {}; C.tests.forEach(t => (TC[t.id] = t));
  const results = [];
  const add = (id, actual, pass, manual) => results.push({ id, category: TC[id] ? TC[id].category : '', expected: TC[id] ? TC[id].expected : '', actual, result: manual ? 'Manual' : pass ? 'Pass' : 'Fail' });
  const fires = (d, id) => eng.calculateIndicators(d).fired.some(f => f.ruleId === id);

  // TC-01 to TC-05b: the traced presets
  [['TC-01', 'T0'], ['TC-02', 'T1'], ['TC-03', 'T2'], ['TC-04', 'T3'], ['TC-05', 'T4'], ['TC-05b', 'T5']].forEach(([id, key]) => {
    const a = scoresText(eng.calculateIndicators(P(key)).scores);
    add(id, a, a === TC[id].expected);
  });

  // TC-06, TC-07: each interaction cell fires only when both conditions hold (every listed option tested)
  function fourCase(x) {
    const ks = Object.keys(x.when), base = P('T0');
    const yes = k => x.when[k][0];
    const no = k => E.dec(k).options.map(o => o.key).find(o => x.when[k].indexOf(o) < 0);
    const set = (a, b) => Object.assign({}, base, { [ks[0]]: a ? yes(ks[0]) : no(ks[0]), [ks[1]]: b ? yes(ks[1]) : no(ks[1]) });
    const ok = fires(set(true, true), x.id) && !fires(set(true, false), x.id) && !fires(set(false, true), x.id) && !fires(set(false, false), x.id);
    const lists = ks.every(k => { const o2 = ks.find(q => q !== k); return x.when[k].every(o => fires(Object.assign({}, base, { [k]: o, [o2]: yes(o2) }), x.id)); });
    return ok && lists;
  }
  const x1 = M.interactions.find(x => x.id === 'X1');
  add('TC-06', fourCase(x1) ? 'X1 fires in the both-true case only' : 'X1 fired in a wrong case', fourCase(x1));
  const others = M.interactions.filter(x => x.id !== 'X1'), wrong = others.filter(x => !fourCase(x)).map(x => x.id);
  add('TC-07', wrong.length ? 'Wrong: ' + wrong.join(', ') : others.length + ' cells (' + others.map(x => x.id).join(', ') + '): each fires only when both conditions hold', !wrong.length);

  // TC-08, TC-09: capping
  const r1 = eng.calculateIndicators(P('T1'));
  const a8 = r1.clamped.map(k => 'scores.' + k + ' = ' + r1.scores[k] + ', raw.' + k + ' = ' + E.num(r1.raw[k])).join('; ') + (r1.clamped.length === 2 ? '; both in clamped' : '');
  add('TC-08', a8, a8 === TC['TC-08'].expected);
  const parts9 = TC['TC-09'].input.split(',').map(x => x.trim());
  const v9 = {}; M.decisions.forEach((d, i) => (v9[d.key] = parts9[i]));
  const r9 = eng.calculateIndicators(v9);
  const a9 = 'scores.accountability = ' + r9.scores.accountability + ', raw.accountability = ' + E.num(r9.raw.accountability) + '; ' + (r9.clamped.indexOf('accountability') >= 0 ? '"accountability" in clamped' : 'not clamped');
  add('TC-09', a9, a9 === TC['TC-09'].expected);

  // TC-10: purity
  const v10 = P('T4'), before = JSON.stringify(v10);
  const o1 = JSON.stringify(eng.calculateIndicators(v10)), o2 = JSON.stringify(eng.calculateIndicators(v10));
  const pure = o1 === o2 && JSON.stringify(v10) === before;
  add('TC-10', pure ? 'Same output twice; input unchanged; the engine never touches the page' : 'Output or input changed', pure);

  // TC-11: invalid input falls back to defaults with a warning
  const warn = console.warn; let warns = 0;
  console.warn = function () { warns++; };
  const d11 = P('T0'); delete d11.modelType; d11.consentFlow = 'maybe';
  const r11 = eng.calculateIndicators(d11);
  console.warn = warn;
  const ok11 = r11.decisions.modelType === E.dec('modelType').def && r11.decisions.consentFlow === E.dec('consentFlow').def && warns === 2;
  add('TC-11', ok11 ? 'Missing key and unknown option fell back to the defaults; 2 warnings logged' : 'No fallback', ok11);

  // TC-12 to TC-15: model properties
  const ck = eng.checks();
  add('TC-12', ck.mainDom.length + ' dominated options', ck.mainDom.length === 0);
  add('TC-12b', ck.ctxDom + ' dominance cases in ' + E.fmt(ck.ctxN) + ' contexts', ck.ctxDom === 0 && TC['TC-12b'].input.indexOf(E.fmt(ck.ctxN)) >= 0);
  const t5 = P('T5'), isT5 = M.decisions.every(d => ck.best.p.d[d.key] === t5[d.key]);
  const m13 = /best lowest score = (\d+)/.exec(TC['TC-13'].expected);
  add('TC-13', ck.silver + ' of ' + E.fmt(ck.n) + ' policies reach 60 everywhere; best lowest score = ' + ck.best.low + (isT5 ? ', the T5 policy' : ''),
    ck.silver === 0 && m13 && +m13[1] === ck.best.low && isT5 && TC['TC-13'].input.indexOf(E.fmt(ck.n)) >= 0);
  const covs = ck.coverage.map(c => c.n), lo = Math.min.apply(null, covs), hi = Math.max.apply(null, covs);
  add('TC-14', 'Each indicator is moved by ' + lo + '–' + hi + ' decisions', lo >= 2 && TC['TC-14'].expected.indexOf(lo + '–' + hi) >= 0);
  const ids = new Set(M.evidence.map(e => e.id));
  const integ = M.rules.every(r => E.dec(r.d) && E.opt(r.d, r.o) && r.ev.every(e => ids.has(e)) && r.concepts && r.conf && Object.keys(r.fx).every(k => K.indexOf(k) >= 0)) &&
    M.interactions.every(x => Object.keys(x.when).every(k => E.dec(k) && x.when[k].every(o => E.opt(k, o))) && x.ev.every(e => ids.has(e)) && x.concepts && x.conf);
  add('TC-15', (integ ? 'All IDs resolve; ' : 'Broken IDs; ') + ck.pairs + ' interaction pairs, ' + ck.cells + ' cells', integ && ck.pairs >= 4 && TC['TC-15'].expected.indexOf(ck.pairs + ' interaction pairs (' + ck.cells + ' cells)') >= 0);

  // TC-16: explanations for T1
  const t1 = P('T1'), s1 = r1.scores, tr = ex.tradeoff(t1, s1), L = ex.ledger(t1), sen = ex.sentences(t1);
  const ix = L.rows.filter(r => r.interaction).map(r => r.id);
  const nO = sen.filter(x => x.kind === 'option').length, nX = sen.filter(x => x.kind === 'interaction').length;
  const e16 = TC['TC-16'].expected;
  add('TC-16', 'Why lists ' + ix.join(', ') + '; trade-off: ' + tr.text + ' Sentences: ' + nO + ' + ' + nX,
    e16.indexOf('"Why" lists ' + ix.join(', ')) >= 0 && e16.indexOf(tr.text) >= 0 && e16.indexOf(nO + ' option sentences + ' + nX + ' interaction sentences') >= 0);

  // TC-17 to TC-22: interface, consistency and deployment checks done by hand on the live site
  ['TC-17', 'TC-18', 'TC-19', 'TC-20', 'TC-21', 'TC-22'].forEach(id => add(id, 'Check by hand on the live GitHub Pages link', false, true));

  // TC-23: lens readings
  const lens = key => { const d = P(key), s = eng.calculateIndicators(d).scores, l = ex.lenses(d, s); return [l.consequences.text, l.duties.text, l.justice.text, l.virtue.text].join(' · '); };
  const a23 = 'T1: ' + lens('T1') + '. T3: ' + lens('T3');
  add('TC-23', a23, a23 === TC['TC-23'].expected);

  // TC-24: legal flags
  const f1 = ex.flags(P('T1')), f0 = ex.flags(P('T0'));
  const a24 = 'T1 shows Legal caution on ' + f1.map(f => '"' + f.option + '"').join(', ') + '; scores are unchanged by flags. T0 shows ' + f0.map(f => f.type + ' on "' + f.option + '"').join(' and ') + '.';
  add('TC-24', a24, a24 === TC['TC-24'].expected && f1.every(f => f.type === 'Legal caution'));

  // TC-25: consent with bureau-only data
  const g = P('T0'); g.consentFlow = 'granular';
  const s0 = eng.calculateIndicators(P('T0')).scores, sg = eng.calculateIndicators(g).scores;
  const diff = K.filter(k => sg[k] !== s0[k]).map(k => E.ind(k).short + ' ' + E.sgn(sg[k] - s0[k]));
  const noX8 = !fires(g, 'X8a') && !fires(g, 'X8b');
  add('TC-25', 'Changes: ' + diff.join(', ') + (noX8 ? '; X8 does not fire' : '; X8 fired'), diff.join(', ') === 'Accountability +10, Privacy +10, Viability −10' && noX8);

  const order = C.tests.map(t => t.id);
  results.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  const summary = { pass: results.filter(r => r.result === 'Pass').length, fail: results.filter(r => r.result === 'Fail').length, manual: results.filter(r => r.result === 'Manual').length };
  E.tests = { results, summary };

  if (typeof document === 'undefined' || !document.getElementById('tests')) return;
  const h = E.h;
  document.getElementById('summary').textContent = summary.pass + ' pass · ' + summary.fail + ' fail · ' + summary.manual + ' manual · expected values from ' + M.meta.source;
  document.getElementById('tests').appendChild(h('table', { class: 'tests' },
    h('thead', null, h('tr', null, ['Test', 'Category', 'Expected (design spec §4.2)', 'Actual (this build)', 'Result'].map(t => h('th', null, t)))),
    h('tbody', null, results.map(r => h('tr', null, h('td', null, r.id), h('td', null, r.category), h('td', null, r.expected), h('td', null, r.actual), h('td', { class: r.result.toLowerCase() }, r.result))))));
})();
