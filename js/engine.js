/**
 * js/engine.js — the pure scoring engine (design spec §3.5). No DOM calls.
 * Score_i = clamp( 50 + Σ main effects on i + Σ fired interaction effects on i , 0 , 100 )
 * Author: Dev Team (Romilton Sumawang, Michael Doron). Built with Claude (Anthropic); see the AI-use declaration on Page 4.
 */
(function () {
  'use strict';
  const M = window.ETHOS_MODEL;
  const E = (window.Ethos = window.Ethos || {});
  const K = M.indicators.map(i => i.key);
  const BASELINE = M.meta.baseline, MIN_SCORE = M.meta.min, MAX_SCORE = M.meta.max;

  /** @returns {boolean} true if the chosen option meets an interaction condition (one key or a list of keys). */
  function matches(chosen, condition) {
    return Array.isArray(condition) ? condition.indexOf(chosen) >= 0 : chosen === condition;
  }
  /** @returns {boolean} true if every condition of interaction x holds for decision set d. */
  function fires(x, d) {
    return Object.keys(x.when).every(k => matches(d[k], x.when[k]));
  }
  /** Cap a value between MIN_SCORE and MAX_SCORE. */
  function clamp(v, lo, hi) {
    return Math.max(lo === undefined ? MIN_SCORE : lo, Math.min(hi === undefined ? MAX_SCORE : hi, v));
  }
  /**
   * TC-11: a missing decision or an unknown option falls back to that decision's default, with a console warning.
   * @returns {Object} a complete decision set
   */
  function normalize(decisions) {
    const d = {};
    M.decisions.forEach(x => {
      const v = decisions ? decisions[x.key] : undefined;
      if (x.options.some(o => o.key === v)) d[x.key] = v;
      else {
        if (typeof console !== 'undefined') console.warn('Ethos engine: ' + x.key + ' = ' + JSON.stringify(v) + ' is not a valid option; using the default "' + x.def + '".');
        d[x.key] = x.def;
      }
    });
    return d;
  }
  /**
   * Turn a decision set into scores, keeping a trace of every rule that fired.
   * @returns {{scores:Object, raw:Object, fired:Array, clamped:Array, decisions:Object}}
   */
  function calculateIndicators(decisions) {
    const d = normalize(decisions);
    const raw = {}; K.forEach(k => (raw[k] = BASELINE));
    const fired = [];
    M.rules.forEach(r => {
      if (d[r.d] === r.o) Object.keys(r.fx).forEach(k => { raw[k] += r.fx[k]; fired.push({ ruleId: r.id, indicator: k, delta: r.fx[k] }); });
    });
    M.interactions.forEach(x => {
      if (fires(x, d)) Object.keys(x.fx).forEach(k => { raw[k] += x.fx[k]; fired.push({ ruleId: x.id, indicator: k, delta: x.fx[k] }); });
    });
    const scores = {}, clamped = [];
    K.forEach(k => { scores[k] = clamp(raw[k]); if (scores[k] !== raw[k]) clamped.push(k); });
    return { scores, raw, fired, clamped, decisions: d };
  }

  /** Every possible policy (2,916 in v0.7) with its scores; computed once. */
  let ALL = null;
  function allPolicies() {
    if (ALL) return ALL;
    ALL = [];
    (function rec(i, d) {
      if (i === M.decisions.length) { const r = calculateIndicators(d); ALL.push({ d: Object.assign({}, d), s: r.scores, raw: r.raw }); return; }
      M.decisions[i].options.forEach(o => { d[M.decisions[i].key] = o.key; rec(i + 1, d); });
    })(0, {});
    return ALL;
  }

  const dominates = (a, b) => K.every(k => a[k] >= b[k]) && K.some(k => a[k] > b[k]);

  /** The model checks of Test Plan §4 (TC-08, TC-12, TC-12b, TC-13, TC-14, TC-15, traces). */
  let CHK = null;
  function checks() {
    if (CHK) return CHK;
    const A = allPolicies();
    let best = null;
    A.forEach(p => { const m = Math.min.apply(null, K.map(k => p.s[k])); if (!best || m > best.low) best = { low: m, p }; });
    const silver = A.filter(p => K.every(k => p.s[k] >= 60)).length;
    const mainDom = [];
    M.decisions.forEach(dd => dd.options.forEach(a => dd.options.forEach(b => {
      if (a === b) return;
      const fa = M.rules.find(r => r.d === dd.key && r.o === a.key).fx, fb = M.rules.find(r => r.d === dd.key && r.o === b.key).fx;
      const sa = {}, sb = {}; K.forEach(k => { sa[k] = fa[k] || 0; sb[k] = fb[k] || 0; });
      if (dominates(sa, sb)) mainDom.push(dd.id + ' ' + a.key + ' over ' + b.key);
    })));
    let ctxN = 0, ctxDom = 0;
    M.decisions.forEach(dd => {
      const others = M.decisions.filter(x => x !== dd);
      (function rec(i, base) {
        if (i === others.length) {
          ctxN++;
          const sc = dd.options.map(o => calculateIndicators(Object.assign({}, base, { [dd.key]: o.key })).scores);
          sc.forEach((a, x) => sc.forEach((b, y) => { if (x !== y && dominates(a, b)) ctxDom++; }));
          return;
        }
        others[i].options.forEach(o => { base[others[i].key] = o.key; rec(i + 1, base); });
      })(0, {});
    });
    const coverage = K.map(k => {
      const ds = {};
      M.rules.forEach(r => { if (r.fx[k]) ds[r.d] = 1; });
      M.interactions.forEach(x => { if (x.fx[k]) Object.keys(x.when).forEach(q => (ds[q] = 1)); });
      return { key: k, n: Object.keys(ds).length };
    });
    const pairs = {}; M.interactions.forEach(x => (pairs[x.pair] = 1));
    const anyClamp = A.filter(p => K.some(k => p.raw[k] !== p.s[k])).length;
    const traces = M.presets.map(p => ({ key: p.key, expected: p.inter, got: M.interactions.filter(x => fires(x, p.d)).map(x => x.id) }));
    CHK = { n: A.length, best, silver, mainDom, ctxN, ctxDom, coverage, pairs: Object.keys(pairs).length, cells: M.interactions.length, anyClamp, traces };
    return CHK;
  }

  E.engine = { BASELINE, MIN_SCORE, MAX_SCORE, K, matches, fires, clamp, normalize, calculateIndicators, allPolicies, checks };
  // The name the design spec uses (§3.4, §3.5).
  window.calculateIndicators = calculateIndicators;
})();
