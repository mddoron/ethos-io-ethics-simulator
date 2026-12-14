/**
 * js/explain.js — builds the explanation panels from the engine trace (design spec §3.9). No DOM calls.
 * Ledger ("Why the scores changed"), "Who gains, who loses" sentences, the trade-off, the four lens
 * readings, legal flags and the hint.
 * Author: Dev Team (Romilton Sumawang, Michael Doron). Built with Claude (Anthropic); see the AI-use declaration on Page 4.
 */
(function () {
  'use strict';
  const E = window.Ethos;
  const M = E.M, K = E.K, eng = E.engine;
  const short = k => E.ind(k).short;
  const q = s => '“' + s + '”';

  /** Ledger rows: each fired rule (rule order), then each fired interaction (table order), with running totals. */
  function ledger(d) {
    const r = eng.calculateIndicators(d);
    d = r.decisions;
    const run = {}; K.forEach(k => (run[k] = M.meta.baseline));
    const rows = [];
    const add = (src, isX) => {
      const cells = K.map(k => { const dl = src.fx[k] || 0; run[k] += dl; return { key: k, delta: dl, run: dl ? run[k] : null }; });
      let text, sub;
      if (!isX) {
        const D = E.dec(src.d);
        text = 'Because you chose ' + q(E.opt(src.d, src.o).short);
        sub = D.id + ' · ' + D.label;
      } else {
        const ks = Object.keys(src.when);
        text = q(E.opt(ks[0], d[ks[0]]).short) + ' with ' + q(E.opt(ks[1], d[ks[1]]).short);
        sub = src.pair + ' · ' + src.mech;
      }
      rows.push({ id: src.id, interaction: isX, text, sub, cells, ev: src.ev });
    };
    M.rules.forEach(x => { if (d[x.d] === x.o) add(x, false); });
    M.interactions.forEach(x => { if (eng.fires(x, d)) add(x, true); });
    return { rows, raw: r.raw, scores: r.scores, clamped: r.clamped };
  }

  /** One written sentence per chosen option and per fired interaction cell (§3.9). */
  function sentences(d) {
    d = eng.normalize(d);
    const out = M.decisions.map(D => {
      const o = E.opt(D.key, d[D.key]);
      return { kind: 'option', key: D.key + '.' + o.key, head: D.id + ' · ' + D.label, title: o.short, text: M.sentences[D.key + '.' + o.key] };
    });
    M.interactions.forEach(x => {
      if (!eng.fires(x, d)) return;
      const ks = Object.keys(x.when);
      out.push({ kind: 'interaction', key: x.id, head: x.id + ' · ' + x.pair, title: q(E.opt(ks[0], d[ks[0]]).short) + ' with ' + q(E.opt(ks[1], d[ks[1]]).short), text: M.sentences[x.id] });
    });
    return out;
  }

  /** The trade-off sentence. Ties: indicator order (I1–I7), then decision order (D1–D8). */
  function tradeoff(d, s) {
    d = eng.normalize(d);
    let max = K[0], min = K[0];
    K.forEach(k => { if (s[k] > s[max]) max = k; if (s[k] < s[min]) min = k; });
    let worst = null;
    M.rules.forEach(r => { if (d[r.d] === r.o && (r.fx[min] || 0) < 0 && (!worst || r.fx[min] < worst.fx[min])) worst = r; });
    let text = 'This setup is strongest on ' + short(max) + ' (' + s[max] + ') and weakest on ' + short(min) + ' (' + s[min] + ').';
    if (worst) {
      const ups = K.filter(k => (worst.fx[k] || 0) > 0).sort((a, b) => worst.fx[b] - worst.fx[a]);
      text += ' Raising ' + short(min) + ' would mean changing ' + E.dec(worst.d).noun + ' (now ' + q(E.opt(worst.d, worst.o).short) + ')' +
        (ups.length ? ', which currently supports ' + short(ups[0]) + ' (' + E.sgn(worst.fx[ups[0]]) + ').' : '.');
    } else if (s[min] >= 50) text += ' Every indicator is at or above the midpoint of 50.';
    else text += ' No single choice pulls ' + short(min) + ' down; the cost comes from interactions.';
    return { max, min, text };
  }

  /** Legal flags on the chosen options, in rule order. */
  function flags(d) {
    d = eng.normalize(d);
    return M.rules.filter(r => d[r.d] === r.o && r.flag).map(r => ({ rule: r.id, option: E.opt(r.d, r.o).short, type: r.flag.type, text: r.flag.text, ev: r.flag.ev }));
  }

  /** Does decision set d meet a duty test from the doc's "Met when" column? */
  function meets(test, d) {
    if (test.all) return test.all.every(t => meets(t, d));
    if (test.not) return test.not.indexOf(d[test.dec]) < 0;
    return test.is.indexOf(d[test.dec]) >= 0;
  }

  /** The four lens readings of §3.9. */
  function lenses(d, s) {
    d = eng.normalize(d);
    const avg = Math.round(K.reduce((t, k) => t + s[k], 0) / K.length);
    const fails = [];
    if (s.privacy < 40) fails.push('Privacy ' + s.privacy + ' < 40');
    if (s.accountability < 40) fails.push('Accountability ' + s.accountability + ' < 40');
    flags(d).filter(f => f.type === 'Legal caution').forEach(f => fails.push('legal caution: ' + f.option));
    const js = ['access', 'fairness', 'privacy'];
    let jmin = js[0]; js.forEach(k => { if (s[k] < s[jmin]) jmin = k; });
    const met = M.duties.filter(x => meets(x.test, d)).map(x => x.id);
    const vband = met.length >= 5 ? 'Strong' : met.length >= 3 ? 'Partial' : 'Weak';
    return {
      consequences: { value: avg, band: E.band(avg), text: 'Average ' + avg + ' (' + E.band(avg) + ')' },
      duties: { ok: fails.length === 0, fails, text: fails.length ? 'Duty at risk: ' + fails.join('; ') : 'Duties met' },
      justice: { value: s[jmin], key: jmin, band: E.band(s[jmin]), text: 'Worst-off score ' + s[jmin] + ' (' + short(jmin) + ', ' + E.band(s[jmin]) + ')' },
      virtue: { value: met.length, band: vband, met, text: met.length + ' of 6 duties met (' + vband + ')' },
    };
  }

  /** The hint shown when only main effects fired (§3.9). */
  function hint(d) {
    d = eng.normalize(d);
    if (M.interactions.some(x => eng.fires(x, d))) return '';
    for (const x of M.interactions) {
      const ks = Object.keys(x.when);
      const met = ks.filter(k => eng.matches(d[k], x.when[k]));
      if (met.length === 1) {
        const miss = ks.find(k => k !== met[0]);
        const want = Array.isArray(x.when[miss]) ? x.when[miss][0] : x.when[miss];
        return 'Only main effects fired. Try ' + q(E.opt(miss, want).short) + ' for ' + E.dec(miss).noun + ': with your ' + q(E.opt(met[0], d[met[0]]).short) + ' it triggers ' + x.id + '.';
      }
    }
    return 'Only main effects fired. Try “Deep learning” with “Weekly · on-premise” to see an interaction (X5a).';
  }

  /** Main effects of one option, split into gains and costs (for the effect preview on each option). */
  function optionEffects(dk, ok) {
    const r = M.rules.find(x => x.d === dk && x.o === ok);
    const xs = r ? K.filter(k => r.fx[k]).map(k => ({ key: k, short: short(k), v: r.fx[k] })) : [];
    return { rule: r ? r.id : '', adds: xs.filter(x => x.v > 0).sort((a, b) => b.v - a.v), costs: xs.filter(x => x.v < 0).sort((a, b) => a.v - b.v) };
  }

  E.explain = { ledger, sentences, tradeoff, flags, lenses, hint, optionEffects };
})();
