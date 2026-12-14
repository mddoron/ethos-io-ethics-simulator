/**
 * js/ui-controller.js — Page 2 (Simulator). Builds the controls from the model data, listens for changes
 * and paints every panel. It never does scoring arithmetic itself: scores come from js/engine.js and the
 * explanations from js/explain.js.
 * Author: Dev Team (Romilton Sumawang, Michael Doron). Built with Claude (Anthropic); see the AI-use declaration on Page 4.
 */
(function () {
  'use strict';
  const E = window.Ethos, M = E.M, C = E.C, h = E.h, eng = E.engine, ex = E.explain, K = E.K;
  const app = document.getElementById('app');
  const short = k => E.ind(k).short;

  // Briefs (Proposal D's challenge layer): one per tension in design spec §1.4, plus "Have it all".
  // The goal thresholds are interface settings, not part of the model.
  const BRIEFS = [
    { title: 'Include without surveilling', t: 0, goals: [['access', 70], ['privacy', 50]] },
    { title: 'Predict well, stay explainable', t: 1, goals: [['viability', 65], ['accountability', 60]] },
    { title: 'Answer to every applicant', t: 2, goals: [['accountability', 80], ['viability', 45], ['security', 55]] },
    { title: 'Fair and still solvent', t: 3, goals: [['fairness', 70], ['viability', 50]] },
    { title: 'Current but clean', t: 4, goals: [['sustainability', 65], ['access', 65]] },
    { title: 'Consent without exclusion', t: 5, goals: [['privacy', 65], ['access', 50]] },
    { title: 'Beyond the legal minimum', t: 6, goals: [['access', 50], ['fairness', 50], ['privacy', 55], ['sustainability', 60]] },
    { title: 'Have it all', impossible: true, goals: K.map(k => [k, 60]) },
  ].map((b, i) => Object.assign(b, { n: i + 1, tension: b.impossible ? (C.lensNote || '').split('. ')[0] + '.' : C.tensions[b.t] }));
  const RARE = {};
  const rarity = b => (RARE[b.n] !== undefined ? RARE[b.n] : (RARE[b.n] = eng.allPolicies().filter(p => b.goals.every(([k, v]) => p.s[k] >= v)).length));
  const two = n => String(n).padStart(2, '0');

  const S = { d: E.defaults(), copy: null, brief: null, solved: {}, reveal: false, focus: null, ax: null, ay: null, stampKeys: {} };
  const P = E.params();
  const fromUrl = E.decode(P.p);
  if (fromUrl) S.d = fromUrl;
  const bn = parseInt(P.brief, 10);
  if (bn >= 1 && bn <= BRIEFS.length) S.brief = bn;
  const code = () => E.encode(S.d);
  const ctx = () => ({ p: code() });
  const same = d => M.decisions.every(x => d[x.key] === S.d[x.key]);

  // ---------- static layout ----------
  const presetBtns = M.presets.filter(p => p.key !== 'T0').map(p => {
    const b = h('button', { type: 'button', class: 'btn-sm', title: p.tag, 'aria-pressed': 'false', on: { click: () => { S.d = Object.assign({}, p.d); update(); } } }, p.name);
    b._p = p;
    return b;
  });
  const t0 = M.presets.find(p => p.key === 'T0');
  const resetBtn = h('button', { type: 'button', class: 'btn-sm btn-dashed', title: 'Back to the ' + t0.name.toLowerCase() + ' (T0)', on: { click: () => { S.d = Object.assign({}, t0.d); S.reveal = false; update(); } } }, '↺ Reset');
  const copyBtn = h('button', { type: 'button', class: 'btn-sm btn-copy', 'aria-pressed': 'false', on: { click: () => { S.copy = S.copy ? null : { scores: Object.assign({}, eng.calculateIndicators(S.d).scores) }; update(); } } });
  const briefBtn = h('button', { type: 'button', class: 'btn-sm btn-ink', on: { click: () => { S.brief = 1; S.ax = S.ay = null; S.reveal = false; update(); } } });
  app.appendChild(h('div', { class: 'sim-top' },
    h('div', { class: 'left' },
      h('span', { class: 'kicker' }, 'Policy memo · Ethos.io digital bank'),
      h('h1', { class: 'h-sim' }, 'Set the bank’s policy'),
      h('span', { class: 'instr' }, 'Choose one option for each of the eight decisions. Every score, the chart, the lens readings and all three explanations update as you click; there is no submit button.')),
    h('div', { class: 'right' },
      h('div', { class: 'row-end' }, h('span', { class: 'label' }, 'Presets'), presetBtns, resetBtn),
      h('div', { class: 'row-end' }, copyBtn, briefBtn))));

  // decisions (native radio groups, styled as cards)
  const decCol = h('div', { class: 'decisions' });
  const optEls = [];
  M.decisions.forEach(D => {
    const list = D.options.map(o => {
      const fx = ex.optionEffects(D.key, o.key);
      const rule = M.rules.find(r => r.d === D.key && r.o === o.key);
      const input = h('input', { type: 'radio', name: D.key, value: o.key, on: { change: () => { S.d[D.key] = o.key; update(); } } });
      const hint = h('span', { class: 'hint' }, o.hint);
      const fl = rule && rule.flag;
      const flTag = fl ? h('span', { class: 'flag-tag ' + (fl.type === 'Legal caution' ? 'caution' : 'note') }, fl.type) : null;
      const flText = fl ? h('span', { class: 'flag-text ' + (fl.type === 'Legal caution' ? 'caution' : 'note') }, fl.text + ' (' + fl.ev + ')') : null;
      const chips = (arr, cls, mark, lab) => arr.length ? h('span', { class: 'fxline ' + cls }, h('span', { 'aria-label': lab }, mark), arr.map(f => h('span', { 'data-k': f.key }, f.short + ' ' + E.sgn(f.v)))) : null;
      const label = h('label', { class: 'option' }, input, h('span', { class: 'box', 'aria-hidden': 'true' }),
        h('span', { class: 'body' }, h('span', { class: 'ol' }, o.label), hint, flTag, flText, chips(fx.adds, 'adds', '▲', 'adds'), chips(fx.costs, 'costs', '▼', 'costs')));
      const el = { D, o, label, input, hint, flText };
      optEls.push(el);
      return label;
    });
    decCol.appendChild(h('fieldset', { class: 'decision' },
      h('legend', null, h('span', { class: 'dh' }, h('span', { class: 'dl' }, h('span', { class: 'did' }, '§' + D.id), D.label), h('span', { class: 'lens' }, D.lens.replace(/;\s*/g, ', ')))),
      h('div', { class: 'options' }, list)));
  });

  // right column: brief + consequences
  const briefSlot = h('div');
  const radarBox = h('div', { class: 'radar-wrap' });
  const indRows = {};
  const indList = h('div', { class: 'inds' }, K.map(k => {
    const I = E.ind(k);
    const cd = h('span', { class: 'cd', title: 'Change since the carbon copy' });
    const sc = h('span', { class: 'sc' }), bd = h('span', { class: 'bd' });
    const fill = h('div', { class: 'fill' }), cp = h('div', { class: 'cp', hidden: true }), gm = h('div', { class: 'goal-mark', hidden: true });
    const info = E.info(I.label, [h('span', { class: 'ph' }, I.id + ' · ' + I.dim), h('span', { class: 'pc' }, I.label), h('span', { class: 'pu' }, I.tip),
      h('span', { class: 'pv' }, '0 = ' + I.zero), h('span', { class: 'pv', style: { marginTop: '2px' } }, '100 = ' + I.hundred)]);
    const row = h('div', { class: 'ind', on: { mouseenter: () => setFocus([k]), mouseleave: () => setFocus(null), focusin: () => setFocus([k]), focusout: () => setFocus(null) } },
      h('span', { class: 'nm' }, I.short, info, cd), sc, bd,
      h('div', { class: 'track', 'aria-hidden': 'true' }, fill, h('div', { class: 'mid' }), cp, gm));
    indRows[k] = { row, cd, sc, bd, fill, cp, gm };
    return row;
  }));
  const legendCopy = h('span', { hidden: true }, h('i', { class: 'lc' }), 'Carbon copy · ▲▼ change');
  const side = h('div', { class: 'side' }, briefSlot,
    h('div', { class: 'conseq' },
      h('div', { class: 'ch' }, h('h2', { class: 'ct', style: { margin: 0 } }, 'Consequences'),
        h('span', { class: 'legend' }, h('span', null, h('i', { class: 'lp' }), 'Your policy'), legendCopy, h('span', null, h('i', { class: 'ls' }), 'Start, 50'))),
      h('div', { class: 'cb' }, radarBox, indList)));
  app.appendChild(h('div', { class: 'sim-body' }, decCol, side));

  // lens readings, ledger, sentences, trade-off, policy space
  const lensNote = h('span', { class: 'note' });
  const lensBox = h('div', { class: 'lenses4' });
  app.appendChild(h('section', { class: 'section-sm', 'aria-labelledby': 'lens-h' },
    h('div', { class: 'bar-head' }, h('h2', { class: 'title', id: 'lens-h' }, 'Four lenses, four verdicts'), lensNote), lensBox));
  const ledgerNote = h('span', { class: 'note' });
  const ledgerBox = h('div', { class: 'ledger' });
  const hintLine = h('p', { class: 'hint-line' });
  app.appendChild(h('section', { class: 'section-sm', 'aria-labelledby': 'ledger-h' },
    h('div', { class: 'bar-head' }, h('h2', { class: 'title', id: 'ledger-h' }, 'Why the scores changed'), ledgerNote),
    h('div', { class: 'scroll-x' }, ledgerBox), hintLine));
  const whoNote = h('span', { class: 'note' });
  const whoBox = h('div', { class: 'sentences' });
  app.appendChild(h('section', { class: 'section-sm', 'aria-labelledby': 'who-h' },
    h('div', { class: 'bar-head' }, h('h2', { class: 'title', id: 'who-h' }, 'Who gains, who loses'), whoNote), whoBox,
    h('p', { class: 'caption' }, 'One sentence for each choice and each interaction that fired, written in the design spec. They describe who carries the benefit and who carries the cost.')));
  const tradeText = h('p', { class: 'trade-text', 'aria-live': 'polite' });
  const tradeStamps = h('div', { class: 'stamps' });
  const axSel = h('select', { 'aria-label': 'Indicator across', on: { change: e => { S.ax = e.target.value; update(); } } }, K.map(k => h('option', { value: k }, short(k))));
  const aySel = h('select', { 'aria-label': 'Indicator up', on: { change: e => { S.ay = e.target.value; update(); } } }, K.map(k => h('option', { value: k }, short(k))));
  const spaceBox = h('div', { style: { marginTop: '12px' } });
  const spaceText = h('p', { class: 'space-text' });
  app.appendChild(h('section', { class: 'two-up' },
    h('div', { class: 'a' }, h('h2', { class: 'trade-head', style: { margin: '0 0 22px' } }, 'The trade-off'), tradeText, tradeStamps),
    h('div', { class: 'b' },
      h('div', { class: 'bar-head' }, h('h2', { class: 'title' }, 'The policy space'), h('span', { class: 'note' }, 'All ' + E.fmt(eng.allPolicies().length) + ' possible policies')),
      h('p', { class: 'space-intro' }, 'Every combination of the eight decisions, plotted on two indicators. Dark dots sit on the frontier, where one indicator can only rise if the other falls. Click any dot to load the closest policy that lands there.'),
      h('div', { class: 'axes' }, h('label', null, 'ACROSS', axSel), h('label', null, 'UP', aySel)),
      spaceBox, spaceText)));

  // ---------- behaviour ----------
  function setFocus(f) { const was = S.focus ? S.focus.join() : ''; S.focus = f; if ((f ? f.join() : '') !== was) update(); }
  const inF = k => !!S.focus && S.focus.indexOf(k) >= 0;
  function stampOnce(slot, key, make) { if (S.stampKeys[slot] === key) return null; S.stampKeys[slot] = key; return make(); }

  const spaceCache = {};
  function space(ax, ay) {
    const key = ax + '|' + ay;
    if (spaceCache[key]) return spaceCache[key];
    const map = new Map();
    eng.allPolicies().forEach((p, i) => {
      const x = p.s[ax], y = p.s[ay], k = x * 1000 + y;
      let e = map.get(k); if (!e) { e = { x, y, n: 0, idx: [] }; map.set(k, e); }
      e.n++; e.idx.push(i);
    });
    const pts = Array.from(map.values());
    pts.forEach(p => (p.f = !pts.some(q => q.x >= p.x && q.y >= p.y && (q.x > p.x || q.y > p.y))));
    return (spaceCache[key] = pts);
  }
  function pick(pt) {
    const A = eng.allPolicies();
    let best = null, bd = 99;
    pt.idx.forEach(i => { const d = A[i].d; const dist = M.decisions.reduce((t, q) => t + (d[q.key] !== S.d[q.key] ? 1 : 0), 0); if (dist < bd) { bd = dist; best = d; } });
    if (best) { S.d = Object.assign({}, best); update(); }
  }

  function renderBrief(s) {
    E.clear(briefSlot);
    briefBtn.hidden = !!S.brief;
    briefBtn.textContent = 'Take a brief · ' + Object.keys(S.solved).length + ' of ' + (BRIEFS.length - 1) + ' solved';
    if (!S.brief) return;
    const b = BRIEFS[S.brief - 1], n = eng.allPolicies().length, rare = rarity(b);
    const met = b.goals.map(([k, v]) => s[k] >= v);
    const solvedNow = !b.impossible && met.every(Boolean);
    if (solvedNow) S.solved[b.n] = true;
    let note, stamp = null;
    if (b.impossible) {
      if (S.reveal) {
        const best = eng.checks().best;
        note = 'None of the ' + E.fmt(n) + ' policies reaches 60 on all seven. The most balanced one is now loaded, and its weakest score is ' + best.low + '.';
        stamp = stampOnce('brief', 'ns', () => E.stamp('No silver bullet', 'red'));
      } else note = 'Can a lender protect every value at once? Try it, then check every policy.';
    } else if (solvedNow) {
      note = 'Solved. Yours is one of ' + rare + ' policies out of ' + E.fmt(n) + ' that meet this brief.';
      stamp = stampOnce('brief', 'ok' + b.n, () => E.stamp('Solved', 'blue'));
    } else { note = 'Only ' + rare + ' of ' + E.fmt(n) + ' possible policies meet this brief.'; S.stampKeys.brief = ''; }
    const jump = nb => () => { S.brief = nb; S.ax = S.ay = null; S.reveal = false; S.stampKeys.brief = ''; update(); };
    const slot = h('div', { class: 'stamp-slot' });
    if (stamp) slot.appendChild(stamp); else if (S.stampKeys.brief) slot.appendChild(E.stamp(b.impossible ? 'No silver bullet' : 'Solved', b.impossible ? 'red' : 'blue')).style.animation = 'none';
    briefSlot.appendChild(h('div', { class: 'brief', role: 'region', 'aria-label': 'Brief ' + b.n + ': ' + b.title },
      h('div', { class: 'top' },
        h('span', { class: 'kicker', style: { letterSpacing: '.14em' } }, 'Brief ' + two(b.n) + ' of ' + two(BRIEFS.length) + ' · ' + (b.impossible ? 'The last brief' : 'Tension ' + two(b.t + 1))),
        h('span', { class: 'dots' }, BRIEFS.map(x => h('button', { type: 'button', class: 'dot' + (S.solved[x.n] ? ' done' : x.n === b.n ? ' cur' : ''), 'aria-label': 'Brief ' + x.n + ': ' + x.title, title: 'Brief ' + x.n + ': ' + x.title, on: { click: jump(x.n) } })),
          h('button', { type: 'button', class: 'exit', on: { click: () => { S.brief = null; S.ax = S.ay = null; S.reveal = false; update(); } } }, '✕ Free play'))),
      h('div', { class: 'bt' }, b.title),
      h('div', { class: 'tq' }, '“' + b.tension + '”'),
      h('div', { class: 'goals' }, b.goals.map(([k, v], i) => h('span', { class: 'goal' + (met[i] ? ' met' : '') }, h('span', null, met[i] ? '✓' : '○'), short(k) + ' ≥ ' + v, h('span', { class: 'now' }, 'now ' + s[k])))),
      h('div', { class: 'foot' }, h('span', { class: 'bnote', 'aria-live': 'polite' }, note),
        h('span', { class: 'acts' },
          b.impossible && !S.reveal ? h('button', { type: 'button', class: 'reveal', on: { click: () => { S.reveal = true; S.d = Object.assign({}, eng.checks().best.p.d); update(); } } }, 'Check all ' + E.fmt(n) + ' policies') : null,
          b.n < BRIEFS.length ? h('button', { type: 'button', class: 'next', on: { click: jump(b.n + 1) } }, 'Next brief →') : null)),
      slot));
  }

  function renderLenses(L) {
    const neg = [L.consequences.band === 'Low', !L.duties.ok, L.justice.band === 'Low', L.virtue.band === 'Weak'];
    const pos = [L.consequences.band === 'High', L.duties.ok, L.justice.band === 'High', L.virtue.band === 'Strong'];
    lensNote.textContent = (neg.some(Boolean) && pos.some(Boolean) ? 'The lenses disagree · ' : '') + 'The same scores read four ways · Topic 2';
    const rules = M.lensRules, col = E.col;
    const card = (i, value, color, lt, extra) => h('div', { class: 'lens-card' },
      h('span', { class: 'lk' }, rules[i].lens), h('span', { class: 'lq' }, rules[i].q),
      h('span', { class: 'lv', style: { color } }, value), lt ? h('span', { class: 'lt', style: { color } }, lt) : null, extra || null);
    const vRed = L.virtue.band === 'Weak' ? E.COLORS.RED : L.virtue.band === 'Strong' ? E.COLORS.BLUE : E.COLORS.INK;
    E.clear(lensBox).append(
      card(0, String(L.consequences.value), col(L.consequences.value), L.consequences.band + ' · average of all seven'),
      card(1, L.duties.ok ? 'Duties met' : 'Duty at risk', L.duties.ok ? E.COLORS.BLUE : E.COLORS.RED, null,
        L.duties.ok ? h('span', { class: 'lr' }, 'Privacy and Accountability are at least 40, and no chosen option carries a legal caution.')
          : h('ul', null, L.duties.fails.map(f => h('li', { class: 'miss', style: { color: E.COLORS.RED } }, f)))),
      card(2, String(L.justice.value), col(L.justice.value), L.justice.band + ' · worst-off: ' + short(L.justice.key)),
      card(3, L.virtue.value + ' of 6', vRed, L.virtue.band, h('ul', null, M.duties.map(x => h('li', { class: L.virtue.met.indexOf(x.id) >= 0 ? 'met' : 'miss' }, (L.virtue.met.indexOf(x.id) >= 0 ? '✓ ' : '○ ') + x.text)))));
  }

  function renderLedger() {
    const L = ex.ledger(S.d);
    const nR = L.rows.filter(r => !r.interaction).length, nX = L.rows.length - nR;
    ledgerNote.textContent = 'The ledger · ' + nR + ' rules fired · ' + nX + ' interaction' + (nX === 1 ? '' : 's') + ' · hover or tap an exhibit for its source';
    const hl = k => (inF(k) ? ' hl' : '');
    const head = h('div', { class: 'lg lg-head' }, h('span', { style: { textAlign: 'left' } }, 'Rule'), h('span', { style: { textAlign: 'left' } }, 'Choice'), K.map(k => h('span', { class: hl(k).trim() }, E.ind(k).abbr)), h('span', null, 'Exhibits'));
    const start = h('div', { class: 'lg lg-start' }, h('span'), h('span', { class: 't' }, 'Starting point for every indicator'), K.map(k => h('span', { class: 'lg-num' + hl(k) }, String(M.meta.baseline))), h('span'));
    const rows = L.rows.map(r => h('div', { class: 'lg lg-row' + (r.interaction ? ' ix' : '') },
      h('a', { class: 'rid', href: 'model.html?from=sim&p=' + code() + '#' + r.id, title: 'Open this rule on How the Model Works' }, r.id),
      h('span', { class: 'choice' }, h('span', { class: 'ct' }, r.interaction ? h('span', { class: 'ix-tag' }, 'INTERACTION') : null, r.text), h('span', { class: 'cs' }, r.sub)),
      r.cells.map(c => h('span', { class: 'cell' + hl(c.key), style: { color: E.dcol(c.delta) } }, c.delta ? E.sgn(c.delta) : '', c.delta ? h('small', null, E.num(c.run)) : null)),
      h('span', { class: 'lg-exh' }, r.ev.map(id => E.exhibit(id, ctx())))));
    const raw = h('div', { class: 'lg lg-raw' }, h('span'), h('span', null, 'Raw total'), K.map(k => h('span', { class: 'lg-num' + hl(k) }, E.num(L.raw[k]))), h('span'));
    const fin = h('div', { class: 'lg lg-final' }, h('span'), h('span', { class: 't' }, 'Final score, capped between 0 and 100'),
      K.map(k => h('span', { class: 'v' + hl(k), style: { color: E.col(L.scores[k]) } }, String(L.scores[k]), L.clamped.indexOf(k) >= 0 ? h('small', null, 'capped') : null)), h('span'));
    E.clear(ledgerBox).append(head, start, ...rows, raw, fin);
    const hint = ex.hint(S.d);
    hintLine.textContent = hint;
    hintLine.hidden = !hint;
  }

  function renderSentences() {
    const list = ex.sentences(S.d);
    const nX = list.filter(x => x.kind === 'interaction').length;
    whoNote.textContent = list.length - nX + ' choices · ' + nX + ' interaction' + (nX === 1 ? '' : 's') + ' · sentences from the design spec';
    E.clear(whoBox).append(...list.map(x => h('div', { class: 'sentence' },
      h('div', { class: 'sh' }, h('span', { class: 'sk' }, x.head), x.kind === 'interaction' ? h('span', { class: 'stamp-tag' }, 'INTERACTION') : null),
      h('span', { class: 'st' }, x.title), h('p', null, x.text))));
  }

  function renderTrade(s) {
    const t = ex.tradeoff(S.d, s);
    tradeText.textContent = t.text;
    const key = t.max + s[t.max] + '|' + t.min + s[t.min];
    if (S.stampKeys.trade !== key) {
      S.stampKeys.trade = key;
      E.clear(tradeStamps).append(E.stamp('Strongest · ' + short(t.max) + ' ' + s[t.max], 'blue'), E.stamp('Weakest · ' + short(t.min) + ' ' + s[t.min], 'red'));
    }
  }

  function renderSpace(s) {
    const b = S.brief ? BRIEFS[S.brief - 1] : null;
    const ax = S.ax || (b && !b.impossible ? b.goals[0][0] : 'access');
    const ay = S.ay || (b && !b.impossible ? b.goals[1][0] : 'privacy');
    axSel.value = ax; aySel.value = ay;
    const goal = k => (b && !b.impossible ? (b.goals.find(g => g[0] === k) || null) : null);
    const gx = goal(ax), gy = goal(ay);
    E.charts.scatter(spaceBox, { pts: space(ax, ay), cur: { x: s[ax], y: s[ay] }, copy: S.copy ? { x: S.copy.scores[ax], y: S.copy.scores[ay] } : null,
      target: gx || gy ? { x: gx ? gx[1] : 0, y: gy ? gy[1] : 0 } : null, xl: short(ax), yl: short(ay), onPick: pick });
    if (ax === ay) { spaceText.textContent = 'Pick two different indicators.'; return; }
    let beat = 0;
    eng.allPolicies().forEach(p => { if (p.s[ax] >= s[ax] && p.s[ay] >= s[ay] && (p.s[ax] > s[ax] || p.s[ay] > s[ay])) beat++; });
    spaceText.textContent = beat
      ? E.fmt(beat) + ' of ' + E.fmt(eng.allPolicies().length) + ' policies do at least as well on both ' + short(ax) + ' and ' + short(ay) + ', and better on one. Try a dot up and to the right.'
      : 'No policy beats yours on both ' + short(ax) + ' and ' + short(ay) + '. You are on the frontier: from here, raising one means lowering the other.';
  }

  function update() {
    const r = eng.calculateIndicators(S.d);
    S.d = r.decisions;
    const s = r.scores;
    try { history.replaceState(null, '', '#p=' + code() + (S.brief ? '&brief=' + S.brief : '')); } catch (e) { /* file:// in some browsers */ }
    presetBtns.forEach(b => b.setAttribute('aria-pressed', same(b._p.d) ? 'true' : 'false'));
    copyBtn.setAttribute('aria-pressed', S.copy ? 'true' : 'false');
    copyBtn.textContent = S.copy ? 'Clear carbon copy' : 'Keep a carbon copy';
    legendCopy.hidden = !S.copy;
    optEls.forEach(x => {
      const on = S.d[x.D.key] === x.o.key;
      x.label.classList.toggle('on', on);
      x.input.checked = on;
      x.hint.hidden = !on;
      if (x.flText) x.flText.hidden = !on;
      x.label.querySelectorAll('[data-k]').forEach(sp => { sp.classList.toggle('dim', !!S.focus && !inF(sp.getAttribute('data-k'))); sp.classList.toggle('on', inF(sp.getAttribute('data-k'))); });
    });
    renderBrief(s);
    const b = S.brief ? BRIEFS[S.brief - 1] : null;
    E.charts.radar(radarBox, { scores: K.map(k => s[k]), copy: S.copy ? K.map(k => S.copy.scores[k]) : null, labels: K.map(short),
      goals: b ? b.goals.map(([k, v]) => ({ i: K.indexOf(k), min: v, met: s[k] >= v })) : [], focus: S.focus ? S.focus.map(k => K.indexOf(k)) : null });
    K.forEach(k => {
      const x = indRows[k], v = s[k], c = E.col(v);
      x.sc.textContent = v; x.sc.style.color = c;
      x.bd.textContent = E.band(v); x.bd.style.color = c;
      x.fill.style.width = v + '%'; x.fill.style.background = c;
      x.row.classList.toggle('hl', inF(k));
      if (S.copy) { const dv = v - S.copy.scores[k]; x.cp.hidden = false; x.cp.style.left = 'calc(' + S.copy.scores[k] + '% - 1px)'; x.cd.textContent = dv ? (dv > 0 ? '▲' : '▼') + Math.abs(dv) : ''; x.cd.style.color = dv > 0 ? E.COLORS.BLUE : E.COLORS.RED; }
      else { x.cp.hidden = true; x.cd.textContent = ''; }
      const g = b ? b.goals.find(q => q[0] === k) : null;
      x.gm.hidden = !g; if (g) x.gm.style.left = g[1] + '%';
    });
    renderLenses(ex.lenses(S.d, s));
    renderLedger();
    renderSentences();
    renderTrade(s);
    renderSpace(s);
  }

  update();
})();
