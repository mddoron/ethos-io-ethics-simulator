/**
 * js/model-page.js — Page 3 (How the Model Works). Renders the formula, scales, starting policy, live model
 * checks, the rule matrix and cards, interactions, lenses, course concepts and limitations, all from the same
 * data file the engine uses, so the published rules always match the running code (TC-19).
 * Author: Dev Team (Romilton Sumawang, Michael Doron). Built with Claude (Anthropic); see the AI-use declaration on Page 4.
 */
(function () {
  'use strict';
  const E = window.Ethos, M = E.M, C = E.C, h = E.h, eng = E.engine, K = E.K;
  const app = document.getElementById('app');
  const P = E.params(), anchor = E.anchor();
  const ctx = E.decode(P.p) ? { p: P.p } : null;
  const short = k => E.ind(k).short;
  const kicker = t => h('div', { class: 'kicker' }, t);
  const barHead = (title, note, id) => h('div', { class: 'bar-head' }, h('h2', { class: 'title', id }, title), note ? h('span', { class: 'note' }, note) : null);
  const label = t => h('span', { class: 'label' }, t + ' · ');
  const CONF = Object.fromEntries(M.confidence.map(c => [c.c, c.c + ' · ' + c.name]));
  const evLinks = ids => ids.map(id => h('a', { class: 'ev-link', href: 'references.html' + (ctx ? '?from=sim&p=' + ctx.p : '') + '#' + id }, id + ' →'));
  const wRows = w => w.map(x => h('div', { class: 'wj' }, h('span', { class: 'a' }, short(x.ind)), h('span', { class: 'b' }, x.level),
    h('span', { class: 'c', style: { color: E.dcol(x.delta) } }, x.delta ? E.sgn(x.delta) : '0'), h('span', null, x.why)));

  const back = E.backLink();
  if (back) app.appendChild(back);

  // Intro and formula
  const intro = h('p', { class: 'prose' });
  C.dataDesignIntro.split(/(js\/model-data\.js|calculateIndicators\(decisions\))/).forEach(part => {
    intro.appendChild(/^(js\/model-data\.js|calculateIndicators\(decisions\))$/.test(part) ? h('span', { class: 'code', style: { fontSize: '16px' } }, part) : document.createTextNode(part));
  });
  app.append(kicker('The rulebook · every rule, weight and source'), h('h1', { class: 'h-page' }, 'How the model works'), intro);
  app.appendChild(h('div', { class: 'formula-band' },
    h('div', { style: { flex: '1 1 480px' } },
      h('div', { class: 'formula' }, 'Score', h('sub', null, 'i'), ' = clamp( 50 + Σ main effects on ', h('i', null, 'i'), ' + Σ fired interaction effects on ', h('i', null, 'i'), ' , 0 , 100 )'),
      h('p', null, C.formulaText),
      h('p', { class: 'small' }, C.weightsHow)),
    h('div', { style: { flex: '1 1 380px' } },
      h('div', { class: 'kicker', style: { marginBottom: '8px' } }, 'Weight scale'),
      M.weights.map(w => h('div', { class: 'scale-row' }, h('span', { class: 'w' }, w.w), h('span', { class: 'lv' }, w.level), h('span', null, w.use))),
      h('div', { class: 'kicker', style: { margin: '22px 0 8px' } }, 'Evidence confidence'),
      h('p', { style: { margin: '0 0 6px', fontSize: '14px', lineHeight: 1.45, color: 'var(--muted)', fontStyle: 'italic' } }, C.confidenceHow),
      M.confidence.map(c => h('div', { class: 'scale-row' }, h('span', { class: 'w' }, c.c), h('span', { class: 'lv' }, c.name), h('span', null, c.use))))));
  const bandCol = { Low: 'var(--red)', Moderate: 'var(--ink)', High: 'var(--blue)' };
  app.appendChild(h('div', { class: 'bands' }, M.bands.map(b => h('div', { class: 'band', style: { borderTopColor: bandCol[b.band] } },
    h('div', { class: 'bh' }, h('span', { class: 'bn', style: { color: bandCol[b.band] } }, b.band), h('span', { class: 'br' }, b.range)), h('p', null, b.meaning)))));

  // The starting policy (T0)
  const t0 = M.presets.find(p => p.key === 'T0');
  const s0 = eng.calculateIndicators(t0.d).scores;
  app.appendChild(h('section', { class: 'section-md' }, barHead('The starting policy', 'T0 · ' + t0.name),
    h('p', { style: { margin: '16px 0 8px', fontSize: '17px', maxWidth: '44em' } }, C.startingPolicyIntro),
    h('table', { class: 'tbl' }, h('thead', null, h('tr', null, h('th', null, 'Decision'), h('th', null, 'Default'), h('th', null, 'Why it belongs in the plan'))),
      h('tbody', null, M.decisions.map(D => h('tr', null, h('td', null, h('span', { class: 'blue mono', style: { fontSize: '12px', marginRight: '8px' } }, D.id), D.label), h('td', null, E.opt(D.key, D.def).label), h('td', null, D.defaultWhy))))),
    h('p', { class: 'caption' }, 'Starting scores: ' + K.map(k => short(k) + ' ' + s0[k]).join(' · ') + '.')));

  // Model checks, run live (Test Plan §4)
  const ck = eng.checks();
  const t1 = M.presets.find(p => p.key === 'T1'), r1 = eng.calculateIndicators(t1.d);
  const weakest = K.filter(k => ck.best.p.s[k] === ck.best.low).map(short);
  const minCov = Math.min.apply(null, ck.coverage.map(c => c.n)), lowCov = ck.coverage.filter(c => c.n === minCov).map(c => short(c.key));
  const list = (a) => a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a[0];
  const checks = [
    { tc: 'TC-13', ok: ck.silver === 0, title: 'No silver bullet', text: ck.silver + ' of ' + E.fmt(ck.n) + ' possible policies reach 60 on every indicator. The most balanced policy still bottoms out at ' + ck.best.low + ' (' + list(weakest) + ').' },
    { tc: 'TC-12', ok: ck.mainDom.length === 0, title: 'No dominated options', text: ck.mainDom.length ? 'Dominated: ' + ck.mainDom.join('; ') + '.' : 'None of the ' + M.rules.length + ' options beats another option in the same decision on every indicator.' },
    { tc: 'TC-12b', ok: ck.ctxDom === 0, title: 'No dominance in any context', text: 'In all ' + E.fmt(ck.ctxN) + ' settings of the other decisions, ' + (ck.ctxDom ? ck.ctxDom + ' option pairs are dominated.' : 'no option is beaten on every indicator by another option of the same decision.') },
    { tc: 'TC-14', ok: minCov >= 2, title: 'Every indicator has several causes', text: 'Every indicator is moved by at least ' + minCov + ' decisions. The fewest: ' + list(lowCov) + ', moved by ' + minCov + '.' },
    { tc: 'TC-08', ok: r1.clamped.length > 0, title: 'Capping is exercised', text: 'Trace T1, ' + t1.name + ', caps ' + list(r1.clamped.map(k => short(k) + ' (raw ' + E.num(r1.raw[k]) + ' → ' + r1.scores[k] + ')')) + '. ' + E.fmt(ck.anyClamp) + ' of ' + E.fmt(ck.n) + ' policies hit 0 or 100 somewhere.' },
    { tc: 'TC-15', ok: ck.pairs >= 4, title: 'Interactions on distinct pairs', text: ck.pairs + ' interaction pairs (' + ck.cells + ' cells), each on a different pair of decisions.' },
    { tc: 'TC-02 to 05b', ok: ck.traces.every(t => t.got.join() === t.expected.join()), title: 'Traces fire the expected interactions', text: ck.traces.filter(t => t.key !== 'T0').map(t => t.key + ': ' + (t.got.join(', ') || 'none')).join(' · ') + '.' },
  ];
  app.appendChild(h('section', { class: 'section-md' }, barHead('Model checks, run live', 'Computed in the browser from the same data · Test plan 4.2'),
    h('div', { class: 'checks' }, checks.map(c => h('div', { class: 'check' },
      h('span', { class: 'mk', style: { color: c.ok ? 'var(--blue)' : 'var(--red)' }, 'aria-label': c.ok ? 'Pass' : 'Fail' }, c.ok ? '✓' : '!'),
      h('span', { class: 'th' }, h('span', { class: 'tt' }, c.title), h('span', { class: 'tc' }, c.tc)),
      h('span'), h('span', { class: 'tx' }, c.text))))));

  // Main-effect rule matrix with cards
  const items = {};
  const toggleFor = (id, btn, body) => () => { const open = body.hidden; body.hidden = !open; btn.setAttribute('aria-expanded', open ? 'true' : 'false'); btn.querySelector('.chev').textContent = open ? '−' : '+'; };
  const matrix = h('div', { class: 'matrix' },
    h('div', { class: 'mg mg-head' }, h('span', null, 'Rule'), h('span', null, 'Decision · option'), K.map(k => h('span', { class: 'r' }, E.ind(k).abbr)), h('span', { class: 'r' }, 'Conf'), h('span', { style: { paddingLeft: '12px' } }, 'Evidence'), h('span')),
    M.rules.map(r => {
      const D = E.dec(r.d), O = E.opt(r.d, r.o);
      const body = h('div', { class: 'm-body', hidden: true, id: 'card-' + r.id },
        h('div', { class: 'colA' },
          h('div', null, label('Mechanism'), r.mech),
          h('div', null, label('Course concepts'), r.concepts),
          h('div', null, label('Assumption'), r.assume),
          h('div', null, label('Confidence'), h('span', { class: 'conf' }, CONF[r.conf])),
          r.flag ? h('div', { class: 'flag-box ' + (r.flag.type === 'Legal caution' ? 'caution' : 'note') }, h('strong', null, r.flag.type + ': '), r.flag.text + ' (' + r.flag.ev + ')') : null,
          h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' } }, h('span', { class: 'label', style: { marginRight: '4px' } }, 'Exhibits'), evLinks(r.ev))),
        h('div', { class: 'colB' }, h('div', { class: 'label', style: { marginBottom: '6px' } }, 'Weight justification'), wRows(r.w)));
      const btn = h('button', { type: 'button', class: 'm-toggle mg', 'aria-expanded': 'false', 'aria-controls': 'card-' + r.id },
        h('span', { class: 'id' }, r.id), h('span', null, D.id + ' · ' + O.short),
        K.map(k => h('span', { class: 'r v', style: { color: r.fx[k] ? E.dcol(r.fx[k]) : '#C9C1B1' } }, r.fx[k] ? E.sgn(r.fx[k]) : '·')),
        h('span', { class: 'r' }, r.conf), h('span', { class: 'ev' }, r.ev.join(', ')), h('span', { class: 'chev' }, '+'));
      btn.addEventListener('click', toggleFor(r.id, btn, body));
      const item = h('div', { class: 'm-item', id: r.id }, btn, body);
      items[r.id] = { item, btn, body };
      return item;
    }));
  app.appendChild(h('section', { class: 'section-md' }, barHead('Main-effect rule matrix', M.rules.length + ' rules · click a row for its reasoning · a dot means 0'), h('div', { class: 'scroll-x' }, matrix)));

  // Interaction rules with cards
  const pairs = new Set(M.interactions.map(x => x.pair)).size;
  app.appendChild(h('section', { class: 'section-md' }, barHead('Interaction rules', pairs + ' pairs · ' + M.interactions.length + ' cells · click for weights, concepts and assumptions'),
    M.interactions.map(x => {
      const ks = Object.keys(x.when);
      const cond = k => E.dec(k).id + ' ' + x.when[k].map(o => E.opt(k, o).short).join(' or ');
      const then = K.filter(k => x.fx[k]).map(k => short(k) + ' ' + E.sgn(x.fx[k])).join(', ');
      const pos = K.some(k => (x.fx[k] || 0) > 0);
      const body = h('div', { class: 'x-body', hidden: true, id: 'card-' + x.id },
        h('div', { class: 'colA', style: { flex: '1 1 380px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: '12px' } },
          h('div', null, x.mechLong),
          h('div', null, label('Course concepts'), x.concepts),
          h('div', null, label('Assumption'), x.assume),
          h('div', null, label('Confidence'), h('span', { class: 'conf' }, CONF[x.conf])),
          h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' } }, h('span', { class: 'label', style: { marginRight: '4px' } }, 'Exhibits'), evLinks(x.ev))),
        h('div', { style: { flex: '1 1 340px', minWidth: 0 } }, h('div', { class: 'label', style: { marginBottom: '6px' } }, 'Weight justification'), wRows(x.w)));
      const btn = h('button', { type: 'button', class: 'x-toggle', 'aria-expanded': 'false', 'aria-controls': 'card-' + x.id },
        h('span', { class: 'xid' }, h('span', { class: 'blue' }, x.id), h('br'), h('span', { class: 'muted', style: { fontWeight: 400 } }, x.pair)),
        h('span', { class: 'xc' }, h('span', { class: 'muted' }, 'IF '), cond(ks[0]), h('br'), h('span', { class: 'muted' }, 'AND '), cond(ks[1]), h('br'), h('span', { class: 'muted' }, 'THEN '), h('span', { style: { color: pos ? 'var(--blue)' : 'var(--red)' } }, then)),
        h('span', { class: 'xm' }, h('span', { class: 'label' }, 'Because · '), x.mech, ' ', h('span', { class: 'mono muted', style: { fontSize: '12px' } }, '(' + x.ev.join(', ') + ')')),
        h('span', { class: 'chev' }, '+'));
      btn.addEventListener('click', toggleFor(x.id, btn, body));
      const item = h('div', { class: 'x-item', id: x.id }, btn, body);
      items[x.id] = { item, btn, body };
      return item;
    })));

  // How the brief's three areas and five lenses shape the rules (design spec §1.6)
  app.appendChild(h('section', { class: 'section-md' }, barHead('Three areas and five lenses, built into the rules', 'Each changes at least one score'),
    h('div', { class: 'scroll-x' }, h('table', { class: 'tbl', style: { minWidth: '760px' } },
      h('thead', null, h('tr', null, h('th', null, 'Requirement'), h('th', null, 'How it shapes our rules'), h('th', null, 'Indicators'), h('th', null, 'IS 201 topic'), h('th', null, 'Rules'))),
      h('tbody', null, C.dimensions.map(d => h('tr', null, h('td', null, h('strong', { style: { fontWeight: 500 } }, d.requirement)), h('td', null, d.how), h('td', { class: 'm' }, d.indicators), h('td', null, d.topic), h('td', { class: 'm b' }, d.rules)))))),
    h('p', { class: 'caption' }, C.dimensionsNote)));

  // Four lenses
  app.appendChild(h('section', { class: 'section-md' }, barHead('Four lenses, often pointing different ways'),
    h('p', { style: { margin: '16px 0 8px', fontSize: '17px', maxWidth: '40em' } }, C.lensNote),
    h('div', { class: 'lens-grid' }, C.lensTable.map((l, i) => {
      const rule = M.lensRules.find(r => r.lens === l.lens) || M.lensRules[i];
      return h('div', { class: 'lens-def' }, h('span', { class: 'lk' }, l.lens), h('span', { class: 'lq' }, l.question), h('span', { class: 'la' }, l.applied), h('span', { class: 'lr' }, 'Reading: ' + rule.rule));
    })),
    h('div', { class: 'kicker', style: { margin: '26px 0 8px' } }, 'Virtue and character: the six professional duties'),
    h('table', { class: 'tbl' }, h('tbody', null, M.duties.map(d => h('tr', null, h('td', { class: 'm b', style: { width: '48px' } }, d.id), h('td', null, d.text), h('td', { class: 'm' }, 'Met when ' + d.cond)))))));

  // Course concepts
  app.appendChild(h('section', { class: 'section-md' }, barHead('Course concepts the model applies', 'Topics 1–6 from the lectures · Topics 7–9 sourced by the team'),
    h('div', { class: 'scroll-x' }, h('table', { class: 'tbl', style: { minWidth: '700px', marginTop: '8px' } },
      h('thead', null, h('tr', null, h('th', null, 'Topic'), h('th', null, 'Concept'), h('th', null, 'Source'), h('th', null, 'Where it enters our model'))),
      h('tbody', null, C.concepts79.map(c => h('tr', null, h('td', { class: 'm' }, c.topic), h('td', null, c.concept), h('td', { class: 'm' }, c.source), h('td', null, c.where))),
        C.conceptsDrive.map(c => h('tr', null, h('td', { class: 'm' }, 'Topic ' + c.topic), h('td', null, c.concept), h('td', { class: 'm' }, 'IS 201 lectures'), h('td', null, c.where))))))));

  // Assumptions and limitations
  app.appendChild(h('section', { class: 'limits' },
    h('div', null, h('h2', null, 'Assumptions and limitations')),
    h('div', null,
      h('p', { class: 'disc' }, C.disclaimer),
      h('span', { class: 'kicker' }, 'Out of scope'), h('ul', null, C.outScope.map(t => h('li', null, t))),
      h('span', { class: 'kicker' }, 'Model-wide assumptions'), h('ol', null, C.assumptions.map(t => h('li', null, t))),
      h('span', { class: 'kicker' }, 'Perspectives the model may miss'), h('ul', null, C.missingPerspectives.map(t => h('li', null, t))))));

  // Deep link: model.html#R03 opens and highlights that card
  if (anchor && items[anchor]) {
    const it = items[anchor];
    it.body.hidden = false; it.btn.setAttribute('aria-expanded', 'true'); it.btn.querySelector('.chev').textContent = '−';
    it.item.classList.add('flash');
    setTimeout(() => it.item.scrollIntoView({ block: 'center' }), 60);
  }
})();
