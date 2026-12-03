/**
 * tester/lib/reference.js — a reference implementation of the model, written only from the design spec
 * (§3.5 scoring formula, §3.9 explanation rules). The site's own engine is compared against this, policy by
 * policy, so the expected values always follow the spec that is loaded, including any lever edits.
 */
(function () {
  'use strict';
  const T = (window.Tester = window.Tester || {});

  function build(S) {
    const K = S.K;
    const short = k => (S.indicators.find(i => i.key === k) || {}).short || k;
    const oshort = (dk, ok) => { const o = S.opt(dk, ok); return o ? o.short : ok; };
    const q = s => '“' + s + '”';
    const sgn = n => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n);
    const clamp = v => Math.max(S.min, Math.min(S.max, v));
    const fires = (x, d) => Object.keys(x.when).every(k => x.when[k].indexOf(d[k]) >= 0);

    function band(v) {
      const b = S.bands.find(x => x.lo !== null && v >= x.lo && v <= x.hi);
      return b ? b.band : '?';
    }

    /** §3.5: Score_i = clamp(baseline + Σ main effects + Σ fired interactions, min, max). */
    function calc(d) {
      const raw = {}; K.forEach(k => (raw[k] = S.baseline));
      const fired = [];
      S.rules.forEach(r => { if (d[r.d] === r.o) K.forEach(k => { if (r.fx[k]) { raw[k] += r.fx[k]; fired.push({ id: r.id, ind: k, delta: r.fx[k] }); } }); });
      S.interactions.forEach(x => { if (fires(x, d)) K.forEach(k => { if (x.fx[k]) { raw[k] += x.fx[k]; fired.push({ id: x.id, ind: k, delta: x.fx[k] }); } }); });
      const scores = {}, clamped = [];
      K.forEach(k => { scores[k] = clamp(raw[k]); if (scores[k] !== raw[k]) clamped.push(k); });
      return { scores, raw, fired, clamped, rules: S.rules.filter(r => d[r.d] === r.o).map(r => r.id), inters: S.interactions.filter(x => fires(x, d)).map(x => x.id) };
    }

    /** Every combination of options, D1 outermost (the same order the spec's counts use). */
    let ALL = null;
    function policies() {
      if (ALL) return ALL;
      ALL = [];
      (function rec(i, d) {
        if (i === S.decisions.length) { const r = calc(d); ALL.push({ d: Object.assign({}, d), s: r.scores, raw: r.raw, r }); return; }
        S.decisions[i].options.forEach(o => { d[S.decisions[i].key] = o.key; rec(i + 1, d); });
      })(0, {});
      return ALL;
    }
    const code = d => S.decisions.map(x => Math.max(0, x.options.findIndex(o => o.key === d[x.key]))).join('');
    const decode = c => { const d = {}; S.decisions.forEach((x, i) => (d[x.key] = (x.options[+c[i]] || x.options[0]).key)); return d; };
    const defaults = () => Object.fromEntries(S.decisions.map(d => [d.key, d.def]));

    /** §3.9 ledger: each fired rule, then each fired interaction, with running totals; then raw and capped. */
    function ledger(d) {
      const r = calc(d), run = {}; K.forEach(k => (run[k] = S.baseline));
      const row = (src, ix) => ({ id: src.id, interaction: ix, cells: K.map(k => { const dl = src.fx[k] || 0; run[k] += dl; return { k, delta: dl, run: dl ? run[k] : null }; }) });
      const rows = S.rules.filter(x => d[x.d] === x.o).map(x => row(x, false)).concat(S.interactions.filter(x => fires(x, d)).map(x => row(x, true)));
      return { rows, raw: r.raw, scores: r.scores, clamped: r.clamped };
    }

    /** §3.9 who gains / who loses: one sentence per chosen option, then per fired interaction cell. */
    function sentences(d) {
      return S.decisions.map(D => ({ key: D.key + '.' + d[D.key], kind: 'option', text: S.sentences[D.key + '.' + d[D.key]] }))
        .concat(S.interactions.filter(x => fires(x, d)).map(x => ({ key: x.id, kind: 'interaction', text: S.sentences[x.id] })));
    }

    /** §3.9 trade-off sentence. Ties by indicator order, then decision order. */
    function tradeoff(d, s) {
      s = s || calc(d).scores;
      let max = K[0], min = K[0];
      K.forEach(k => { if (s[k] > s[max]) max = k; if (s[k] < s[min]) min = k; });
      let worst = null;
      S.decisions.forEach(D => {
        const r = S.rules.find(x => x.d === D.key && x.o === d[D.key]);
        if (r && (r.fx[min] || 0) < 0 && (!worst || r.fx[min] < worst.fx[min])) worst = r;
      });
      let text = 'This setup is strongest on ' + short(max) + ' (' + s[max] + ') and weakest on ' + short(min) + ' (' + s[min] + ').';
      let gap = false;
      if (worst) {
        const ups = K.filter(k => (worst.fx[k] || 0) > 0);
        let best = null; ups.forEach(k => { if (!best || worst.fx[k] > worst.fx[best]) best = k; });
        text += ' Raising ' + short(min) + ' would mean changing ' + S.ui.nouns[worst.d] + ' (now ' + q(oshort(worst.d, worst.o)) + ')';
        if (best) text += ', which currently supports ' + short(best) + ' (' + sgn(worst.fx[best]) + ').';
        else { text += '.'; gap = 'The chosen option supports no indicator; §3.9 has no wording for this case.'; }
      } else text += ' No single choice pulls ' + short(min) + ' down; the cost comes from interactions.';
      return { max, min, text, gap };
    }

    /** §3.9 legal flags, from the flag table, in rule-matrix order. */
    function flags(d) {
      const chosen = S.rules.filter(r => d[r.d] === r.o).map(r => r.id);
      return chosen.map(id => S.flagTable.find(f => f.rule === id)).filter(Boolean).map(f => {
        const r = S.rules.find(x => x.id === f.rule);
        return { rule: f.rule, option: oshort(r.d, r.o), type: f.type, text: f.text, ev: f.ev };
      });
    }

    function meets(test, d) { return (test || []).every(t => (t.op === 'not' ? d[t.dec] !== t.opt : d[t.dec] === t.opt)); }

    /** §3.9 four lens readings, as the strings the spec's trace table (§3.10) uses. */
    function lenses(d, s) {
      s = s || calc(d).scores;
      const N = S.rulesNumeric;
      const avg = Math.round(K.reduce((t, k) => t + s[k], 0) / K.length);
      const fails = [];
      N.dutyFloors.forEach(f => { if (s[f.key] < f.min) fails.push(short(f.key) + ' ' + s[f.key] + ' < ' + f.min); });
      flags(d).filter(f => /caution/i.test(f.type)).forEach(f => fails.push('legal caution: ' + f.option));
      let jmin = N.justiceSet[0]; N.justiceSet.forEach(k => { if (s[k] < s[jmin]) jmin = k; });
      const met = S.duties.filter(x => meets(x.test, d)).map(x => x.id);
      const vb = (N.virtueBands.find(b => met.length >= b.lo && met.length <= b.hi) || {}).band || '?';
      return {
        avg, fails, jmin, met, vband: vb,
        texts: ['Average ' + avg + ' (' + band(avg) + ')', fails.length ? 'Duty at risk: ' + fails.join('; ') : 'Duties met',
          'Worst-off score ' + s[jmin] + ' (' + short(jmin) + ', ' + band(s[jmin]) + ')', met.length + ' of ' + S.duties.length + ' duties met (' + vb + ')'],
      };
    }

    /** §3.9 hint: only when no interaction fired; the first interaction (ID order) with exactly one condition met. */
    function hint(d) {
      if (S.interactions.some(x => fires(x, d))) return { text: '' };
      for (const x of S.interactions) {
        const ks = Object.keys(x.when), met = ks.filter(k => x.when[k].indexOf(d[k]) >= 0);
        if (met.length === 1) {
          const miss = ks.find(k => k !== met[0]);
          return { text: 'Only main effects fired. Try ' + q(oshort(miss, x.when[miss][0])) + ' for ' + S.ui.nouns[miss] + ': with your ' + q(oshort(met[0], d[met[0]])) + ' it triggers ' + x.id + '.' };
        }
      }
      return { text: null, gap: 'No interaction has exactly one condition met; §3.9 has no wording for this case.' };
    }

    function briefs() {
      return S.ui.briefs.map((b, i) => {
        const goals = b.goals === '*60' || typeof b.goals === 'string' ? K.map(k => [k, +String(b.goals).replace('*', '') || 60]) : b.goals;
        const rare = policies().filter(p => goals.every(([k, v]) => p.s[k] >= v)).length;
        return Object.assign({}, b, { n: i + 1, goals, rare, tension: b.impossible ? null : S.tensions[b.t] });
      });
    }

    /** Model properties of §4.5 (TC-12 to TC-15). */
    let PROPS = null;
    function properties() {
      if (PROPS) return PROPS;
      const A = policies();
      const dom = (a, b) => K.every(k => a[k] >= b[k]) && K.some(k => a[k] > b[k]);
      let best = null;
      A.forEach(p => { const m = Math.min.apply(null, K.map(k => p.s[k])); if (!best || m > best.low) best = { low: m, p }; });
      const silver = A.filter(p => K.every(k => p.s[k] >= S.rulesNumeric.silverThreshold)).length;
      const mainDom = [];
      S.decisions.forEach(D => D.options.forEach(a => D.options.forEach(b => {
        if (a === b) return;
        const fa = (S.rules.find(r => r.d === D.key && r.o === a.key) || { fx: {} }).fx, fb = (S.rules.find(r => r.d === D.key && r.o === b.key) || { fx: {} }).fx;
        const sa = {}, sb = {}; K.forEach(k => { sa[k] = fa[k] || 0; sb[k] = fb[k] || 0; });
        if (dom(sa, sb)) mainDom.push(D.id + ' ' + a.key + ' over ' + b.key);
      })));
      let ctxN = 0, ctxDom = 0;
      const idx = new Map(A.map((p, i) => [code(p.d), i]));
      S.decisions.forEach(D => {
        const others = S.decisions.filter(x => x !== D);
        (function rec(i, base) {
          if (i === others.length) {
            ctxN++;
            const sc = D.options.map(o => A[idx.get(code(Object.assign({}, base, { [D.key]: o.key })))].s);
            sc.forEach((a, x) => sc.forEach((b, y) => { if (x !== y && dom(a, b)) ctxDom++; }));
            return;
          }
          others[i].options.forEach(o => { base[others[i].key] = o.key; rec(i + 1, base); });
        })(0, {});
      });
      const coverage = K.map(k => {
        const ds = {};
        S.rules.forEach(r => { if (r.fx[k]) ds[r.d] = 1; });
        S.interactions.forEach(x => { if (x.fx[k]) Object.keys(x.when).forEach(q2 => (ds[q2] = 1)); });
        return { key: k, n: Object.keys(ds).length };
      });
      const pairs = new Set(S.interactions.map(x => Object.keys(x.when).sort().join('×'))).size;
      const capped = A.filter(p => K.some(k => p.raw[k] !== p.s[k])).length;
      const range = {}; K.forEach(k => { const v = A.map(p => p.s[k]); range[k] = [Math.min.apply(null, v), Math.max.apply(null, v)]; });
      const neverCap = K.filter(k => A.every(p => p.raw[k] === p.s[k]));
      const corr = (a, b) => { const n = A.length, xs = A.map(p => p.s[a]), ys = A.map(p => p.s[b]); const mx = xs.reduce((t, v) => t + v, 0) / n, my = ys.reduce((t, v) => t + v, 0) / n; let sxy = 0, sxx = 0, syy = 0; for (let i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; syy += (ys[i] - my) ** 2; } return sxy / Math.sqrt(sxx * syy); };
      PROPS = { n: A.length, best, silver, mainDom, ctxN, ctxDom, coverage, pairs, cells: S.interactions.length, capped, range, neverCap, corr };
      return PROPS;
    }

    return { S, K, short, oshort, sgn, q, band, clamp, fires, calc, policies, code, decode, defaults, ledger, sentences, tradeoff, flags, lenses, hint, meets, briefs, properties };
  }

  T.reference = { build };
})();
