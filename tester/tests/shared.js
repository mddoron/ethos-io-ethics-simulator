/**
 * tester/tests/_shared.js — helpers the test files share.
 */
(function () {
  'use strict';
  const T = window.Tester;
  const U = (T.util = {});

  /** "Access 25 · Fairness 25 · …" in the spec's indicator order and short names. */
  U.scoresText = (S, s) => S.indicators.map(i => i.short + ' ' + s[i.key]).join(' · ');
  /** The preset (T0…T5) named in a piece of spec text, by key or by name. */
  U.presetIn = (S, text) => {
    const m = /\b(T\d+)\b/.exec(text);
    if (m && S.presets.find(p => p.key === m[1])) return S.presets.find(p => p.key === m[1]);
    return S.presets.find(p => text.indexOf(p.name) >= 0) || null;
  };
  /** A decision vector written as "bureauOnly, scorecard, …" in decision order. */
  U.vectorIn = (S, text) => {
    const parts = text.split(',').map(x => x.trim());
    if (parts.length !== S.decisions.length) return null;
    const d = {};
    for (let i = 0; i < parts.length; i++) { if (!S.opt(S.decisions[i].key, parts[i])) return null; d[S.decisions[i].key] = parts[i]; }
    return d;
  };
  U.num = s => parseInt(String(s).replace(/[−–]/g, '-').replace(/,/g, ''), 10);
  U.fmt = n => Number(n).toLocaleString('en-US');
  U.copy = o => JSON.parse(JSON.stringify(o));
  /** Text compare that accepts the spec's internal notes being removed on the site. */
  U.sameText = (t, label, specText, siteText) => {
    const a = T.normCmp(T.spec.siteText(specText)), b = T.normCmp(siteText);
    if (a === b || T.normCmp(specText) === b) return t._add(label, true, specText, siteText);
    return t.eq(label, T.spec.siteText(specText), siteText);
  };
  U.has = (t, label, hay, specText) => {
    const h = T.normCmp(hay), a = T.normCmp(T.spec.siteText(specText)), b = T.normCmp(specText);
    const ok = h.indexOf(a) >= 0 || h.indexOf(b) >= 0;
    return t._add(label, ok, 'contains: ' + T.spec.siteText(specText), ok ? 'found' : String(hay).slice(0, 500));
  };
  U.tbd = s => /\[TBD|\[VERIFY|\[Tool name\]/i.test(String(s));

  /** Site interaction four-case check (§4.1): fires only when both conditions hold; every listed option fires. */
  U.fourCase = (S, site, x, base) => {
    const ks = Object.keys(x.when);
    const yes = k => x.when[k][0];
    const no = k => S.dec(k).options.map(o => o.key).find(o => x.when[k].indexOf(o) < 0);
    const fires = d => site.eng.calculateIndicators(d).fired.some(f => f.ruleId === x.id);
    const set = (a, b) => Object.assign({}, base, { [ks[0]]: a ? yes(ks[0]) : no(ks[0]), [ks[1]]: b ? yes(ks[1]) : no(ks[1]) });
    const cases = [[true, true], [true, false], [false, true], [false, false]].map(([a, b]) => ({ a, b, fired: fires(set(a, b)) }));
    const lists = [];
    ks.forEach(k => { const o2 = ks.find(q => q !== k); x.when[k].forEach(o => lists.push({ k, o, fired: fires(Object.assign({}, base, { [k]: o, [o2]: yes(o2) })) })); });
    return { cases, lists, ok: cases.every(c => c.fired === (c.a && c.b)) && lists.every(l => l.fired) };
  };
})();
