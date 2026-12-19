/**
 * tester/tests/simulator-ui.tests.js — the live Simulator page (simulator.html), driven by clicks like a user.
 * Every lever, preset, Reset, carbon copy, brief, deep link and panel is checked against the reference model
 * built from the spec. Needs the tester served over http(s).
 *
 * Page selectors live in SEL below; if the page's markup changes, update them there.
 */
(function () {
  'use strict';
  const T = window.Tester, U = T.util;
  const SEL = {
    fieldset: 'fieldset.decision', legend: 'legend', option: 'label.option', optLabel: '.ol', hint: '.hint', flagTag: '.flag-tag', flagText: '.flag-text',
    adds: '.fxline.adds [data-k]', costs: '.fxline.costs [data-k]',
    indRow: '.inds .ind', indName: '.nm', score: '.sc', band: '.bd', fill: '.track .fill', mid: '.track .mid', copyMark: '.track .cp', delta: '.cd', info: 'button.info',
    presetBar: '.sim-top .right', resetText: 'Reset', copyBtn: 'button.btn-copy', briefBtn: 'button.btn-ink',
    ledgerRow: '.ledger .lg-row', ledgerHead: '.ledger .lg-head', ledgerStart: '.ledger .lg-start', ledgerRaw: '.ledger .lg-raw', ledgerFinal: '.ledger .lg-final', ruleLink: 'a.rid', cell: '.cell', chip: 'button.ev-chip',
    ledgerNote: '#ledger-h', hintLine: '.hint-line', sentence: '.sentences .sentence', sentenceText: 'p', trade: '.trade-text', stamps: '.two-up .stamps .stamp',
    lensCard: '.lenses4 .lens-card', lensValue: '.lv', lensFails: 'ul li.miss',
    brief: '.brief', briefTitle: '.bt', briefTension: '.tq', briefGoal: '.goal', briefNote: '.bnote', briefNext: 'button.next', briefExit: 'button.exit', briefDots: 'button.dot', briefReveal: 'button.reveal',
    axSel: 'select[aria-label="Indicator across"]', aySel: 'select[aria-label="Indicator up"]', spaceText: '.space-text', spaceSvg: '.two-up .b svg', radar: '.radar-wrap svg',
  };

  T.suite('simui', 'Simulator · live page', 'tests/simulator-ui.tests.js', (tc, S, R) => {
    const open = (ctx, hash) => ctx.site.page('simulator.html' + (hash || ''));
    const txt = el => T.harness.text(el);
    const click = el => T.harness.click(el);
    /** Keyboard focus. A background frame may not get real focus events, so send one if needed. */
    const focus = (pg, el) => { el.focus(); if (el.getAttribute('aria-expanded') !== 'true') el.dispatchEvent(new pg.win.FocusEvent('focus')); };

    /** Read everything the page shows for the current policy. */
    function read(pg) {
      const $ = s => pg.doc.querySelector(s), $$ = (s, r) => Array.from((r || pg.doc).querySelectorAll(s));
      const d = {}; S.decisions.forEach(D => { const r = pg.doc.querySelector('input[type=radio][name="' + D.key + '"]:checked'); d[D.key] = r ? r.value : null; });
      const rows = $$(SEL.indRow);
      const scores = {}, bands = {}; S.K.forEach((k, i) => { scores[k] = rows[i] ? +txt(rows[i].querySelector(SEL.score)) : NaN; bands[k] = rows[i] ? txt(rows[i].querySelector(SEL.band)) : ''; });
      const hintEl = $(SEL.hintLine);
      return {
        d, scores, bands,
        ledger: $$(SEL.ledgerRow).map(r => txt(r.querySelector(SEL.ruleLink))),
        sentences: $$(SEL.sentence).map(s => txt(s.querySelector(SEL.sentenceText))),
        trade: txt($(SEL.trade)),
        lenses: $$(SEL.lensCard).map(c => txt(c.querySelector(SEL.lensValue))),
        fails: $$(SEL.lensCard)[1] ? $$(SEL.lensFails, $$(SEL.lensCard)[1]).map(txt) : [],
        hint: hintEl && !hintEl.hidden ? txt(hintEl) : '',
        code: (/[#&]p=(\d+)/.exec(pg.win.location.hash) || [])[1] || '',
      };
    }
    /** Compare the whole page with the reference for policy d. */
    function verify(t, pg, d, label, light, noUrl) {
      const g = read(pg), r = R.calc(d), L = R.lenses(d, r.scores), h = R.hint(d).text;
      t.eq(label + ' · controls', R.code(d), S.decisions.map(D => Math.max(0, D.options.findIndex(o => o.key === g.d[D.key]))).join(''));
      t.eq(label + ' · scores', U.scoresText(S, r.scores), U.scoresText(S, g.scores));
      t.eq(label + ' · bands', S.K.map(k => R.band(r.scores[k])).join(' '), S.K.map(k => g.bands[k]).join(' '));
      t.eq(label + ' · ledger rows', r.rules.concat(r.inters).join(' '), g.ledger.join(' '));
      if (light) return;
      t.eq(label + ' · sentences', R.sentences(d).map(x => x.text).join(' | '), g.sentences.join(' | '));
      t.eq(label + ' · trade-off', R.tradeoff(d, r.scores).text, g.trade);
      t.eq(label + ' · lens values', [L.avg, L.fails.length ? 'Duty at risk' : 'Duties met', r.scores[L.jmin], L.met.length + ' of ' + S.duties.length].join(' | '), g.lenses.join(' | '));
      t.eq(label + ' · duties at risk', L.fails.join(' | '), g.fails.join(' | '));
      if (h !== null) t.eq(label + ' · hint', h, g.hint);
      if (!noUrl) t.eq(label + ' · URL code', R.code(d), g.code);
    }
    const radio = (pg, dk, ok) => pg.doc.querySelector('input[type=radio][name="' + dk + '"][value="' + ok + '"]');
    const btnByText = (pg, re) => Array.from(pg.doc.querySelectorAll('button')).find(b => re.test(txt(b)));
    const t0 = () => (S.presets.find(p => p.key === 'T0') || { d: R.defaults() }).d;

    tc({ id: 'SIM-U01', title: 'The Simulator opens on the starting policy (T0)', ref: '§2.4 step 2 · F-S8', covers: ['TC-17'],
      steps: 'Open simulator.html with no link code.', expected: () => 'Every control at its default; scores ' + U.scoresText(S, R.calc(t0()).scores),
      run: async (ctx, t) => { const pg = await open(ctx); verify(t, pg, t0(), 'T0'); t.actual = U.scoresText(S, read(pg).scores); } });

    tc({ id: 'SIM-U02', title: 'Decision panel: 8 labelled decisions, native radio options, one-line hint', ref: '§3.2 · F-S1 · F-G3', covers: ['TC-17', 'TC-20'],
      steps: 'Read every fieldset, legend, option label and hint.', expected: 'One fieldset per decision with its ID and label; one radio per option labelled with the option name; the chosen option shows its hint',
      run: async (ctx, t) => {
        const pg = await open(ctx), fs = pg.$$(SEL.fieldset);
        t.eq('Number of decisions', S.decisions.length, fs.length);
        S.decisions.forEach((D, i) => {
          const f = fs[i]; if (!f) return;
          const lg = txt(f.querySelector(SEL.legend));
          t.has(D.id + ' legend has its label', lg, D.label); t.has(D.id + ' legend has its ID', lg, D.id);
          const opts = Array.from(f.querySelectorAll(SEL.option));
          t.eq(D.id + ' options', D.options.map(o => o.label).join(' | '), opts.map(o => txt(o.querySelector(SEL.optLabel))).join(' | '));
          D.options.forEach((o, j) => {
            const el = opts[j]; if (!el) return;
            const inp = el.querySelector('input[type=radio]');
            t.ok(D.id + ' ' + o.key + ' is a native radio named ' + D.key, inp && inp.name === D.key && inp.value === o.key);
            t.eq(D.id + ' ' + o.key + ' hint text', o.hint, txt(el.querySelector(SEL.hint)));
            t.eq(D.id + ' ' + o.key + ' hint shown only when chosen', o.key === D.def ? 'shown' : 'hidden', T.harness.visible(el.querySelector(SEL.hint)) ? 'shown' : 'hidden');
          });
        });
      } });

    tc({ id: 'SIM-U03', title: 'Indicator dashboard: 7 indicators, 0–100, band, plain-meaning tooltip', ref: '§3.3 · F-S2', covers: ['TC-17', 'TC-20'],
      steps: 'Read each indicator row; open its "i" tooltip by click and by keyboard focus.', expected: 'Names, scores, bands and bar widths match; each tooltip shows the indicator’s name, meaning and its 0 / 100 descriptions',
      run: async (ctx, t) => {
        const pg = await open(ctx), rows = pg.$$(SEL.indRow), sc = R.calc(t0()).scores;
        t.eq('Number of indicators', S.indicators.length, rows.length);
        S.indicators.forEach((I, i) => {
          const r = rows[i]; if (!r) return;
          t.has(I.id + ' name', txt(r.querySelector(SEL.indName)), I.short);
          t.eq(I.id + ' bar width', sc[I.key] + '%', r.querySelector(SEL.fill).style.width);
          t.ok(I.id + ' has the line at 50', r.querySelector(SEL.mid));
          const b = r.querySelector(SEL.info);
          if (!t.ok(I.id + ' has an info button', b)) return;
          const pop = pg.doc.getElementById(b.getAttribute('aria-controls'));
          focus(pg, b);
          t.ok(I.id + ' tooltip opens on keyboard focus', pop && !pop.hidden);
          const pt = txt(pop);
          [I.label, I.tip, I.zero, I.hundred].forEach((s, j) => t.has(I.id + ' tooltip ' + ['name', 'meaning', '0 means', '100 means'][j], pt, s));
          b.blur(); T.harness.key(pg.doc.body, 'Escape');
        });
      } });

    tc({ id: 'SIM-U04', title: 'No Submit button: every panel updates as soon as a lever changes', ref: '§2.4 step 3 · F-S3', covers: ['TC-17'],
      steps: 'Look for a submit button; change one option and read every panel straight away (no waiting).', expected: 'No submit control; scores, chart, lens readings, ledger, sentences and trade-off all reflect the new choice at once',
      run: async (ctx, t) => {
        const pg = await open(ctx);
        t.eq('Submit buttons', 0, pg.$$('button[type=submit], input[type=submit], form').length + Array.from(pg.doc.querySelectorAll('button')).filter(b => /^submit$/i.test(txt(b))).length);
        const D = S.decisions[0], o = D.options.find(x => x.key !== D.def), d = Object.assign({}, t0(), { [D.key]: o.key });
        const radarBefore = pg.$(SEL.radar).getAttribute('aria-label');
        // The radar tweens with animation frames, which the browser pauses while this window is in the background.
        // Ask the page for reduced motion (the site then draws the radar at once) so the check doesn't depend on that.
        const mm = pg.win.matchMedia && pg.win.matchMedia.bind(pg.win);
        pg.win.matchMedia = q => (/prefers-reduced-motion:\s*reduce/.test(q) ? { matches: true, media: q, addEventListener() {}, removeEventListener() {} } : mm(q));
        click(radio(pg, D.key, o.key));
        verify(t, pg, d, 'Immediately after choosing ' + o.short);
        const want = S.indicators.map(i => i.short + ' ' + R.calc(d).scores[i.key]).join(', ');
        const got = await T.harness.until(() => { const l = pg.$(SEL.radar).getAttribute('aria-label') || ''; return l.indexOf(want) >= 0 && l; }, 2000, 'the radar').catch(() => pg.$(SEL.radar).getAttribute('aria-label'));
        t.has('Radar chart redrawn with the new scores', got, want);
        t.ok('Radar label changed', got !== radarBefore || U.scoresText(S, R.calc(d).scores) === U.scoresText(S, R.calc(t0()).scores));
      } });

    tc({ id: 'SIM-U05', title: 'Effect preview on every option matches its rule', ref: '§3.6 · F-S12',
      steps: 'Read the ▲ / ▼ chips under each option.', expected: 'Each option lists exactly its rule’s gains (▲) and costs (▼) with the right sizes, before it is chosen',
      run: async (ctx, t) => {
        const pg = await open(ctx), fs = pg.$$(SEL.fieldset);
        S.decisions.forEach((D, i) => Array.from(fs[i] ? fs[i].querySelectorAll(SEL.option) : []).forEach((el, j) => {
          const o = D.options[j], r = S.rules.find(x => x.d === D.key && x.o === o.key) || { fx: {} };
          const want = (sign) => S.K.filter(k => sign * (r.fx[k] || 0) > 0).sort((a, b) => sign * (r.fx[b] - r.fx[a])).map(k => R.short(k) + ' ' + R.sgn(r.fx[k])).join(', ');
          t.eq(D.id + ' ' + o.short + ' ▲', want(1), Array.from(el.querySelectorAll(SEL.adds)).map(txt).join(', '));
          t.eq(D.id + ' ' + o.short + ' ▼', want(-1), Array.from(el.querySelectorAll(SEL.costs)).map(txt).join(', '));
        }));
      } });

    tc({ id: 'SIM-U06', title: 'Legal flags next to flagged options, separate from scores', ref: '§3.9 Legal flags · F-S13', covers: ['TC-24'],
      steps: 'Find the flag tag on each option; choose each flagged option and read its flag text.', expected: () => S.flagTable.map(f => f.rule + ' ' + f.type).join(' · ') + '; text visible only on the chosen option',
      run: async (ctx, t) => {
        const pg = await open(ctx);
        S.decisions.forEach(D => D.options.forEach(o => {
          const r = S.rules.find(x => x.d === D.key && x.o === o.key) || {}, f = S.flagTable.find(x => x.rule === r.id);
          const el = radio(pg, D.key, o.key).closest(SEL.option);
          t.eq(D.id + ' ' + o.short + ' flag tag', f ? f.type : '(none)', txt(el.querySelector(SEL.flagTag)) || '(none)');
          if (!f) return;
          click(radio(pg, D.key, o.key));
          const ft = el.querySelector(SEL.flagText);
          t.ok(D.id + ' ' + o.short + ' flag text shown when chosen', T.harness.visible(ft));
          t.eq(D.id + ' ' + o.short + ' flag text', f.text + ' (' + f.ev + ')', txt(ft));
          const other = D.options.find(x => x.key !== o.key); click(radio(pg, D.key, other.key));
          t.ok(D.id + ' ' + o.short + ' flag text hidden when not chosen', !T.harness.visible(ft));
          click(radio(pg, D.key, t0()[D.key]));
        }));
      } });

    // ---------- each lever, clicked ----------
    S.decisions.forEach(D => tc({
      id: 'SIM-U-' + D.id, title: 'Lever ' + D.id + ' · click each option and check every panel', ref: D.id + ' · F-S1 · F-S3', covers: ['TC-17'],
      steps: 'From T0, click ' + D.options.map(o => '“' + o.short + '”').join(', ') + ', then back to the default; read the whole page after each click.',
      expected: 'Controls, scores, bands, ledger, sentences, trade-off, lens readings, hint and URL match the spec after every click',
      run: async (ctx, t) => {
        const pg = await open(ctx);
        D.options.concat([S.opt(D.key, D.def)]).forEach(o => { const d = Object.assign({}, t0(), { [D.key]: o.key }); click(radio(pg, D.key, o.key)); verify(t, pg, d, D.id + ' = ' + o.short); });
        t.actual = t.nFail ? t.nFail + ' differences' : 'Every panel matched after ' + (D.options.length + 1) + ' clicks';
      } }));

    // ---------- every policy, by clicking ----------
    tc({ id: 'SIM-U07', title: 'Full sweep: click through every policy and check the whole page', ref: '§2.4 · F-S1–F-S6 · F-S14', covers: ['TC-17'],
      steps: () => 'Walk all ' + U.fmt(R.policies().length) + ' policies so each step changes one lever (a mixed-radix Gray code), clicking that radio. Untick “Full sweep” for a 150-policy sample.',
      expected: 'After every click, the page matches the spec for that policy',
      run: async (ctx, t) => {
        const pg = await open(ctx), order = gray(S.decisions.map(d => d.options.length));
        // The sweep skips the URL check, so switch off this frame's URL updates. Its hundreds of
        // history.replaceState calls trip the browser's history rate limit. Chrome counts per frame, but other
        // browsers (Safari, Firefox) can count across the tab, so the next tests' URL updates fail too and the
        // page swallows the error: the preset and Reset "URL code" checks then read an empty code.
        try { pg.win.history.replaceState = function () {}; } catch (e) { /* keep going: only the URL check would suffer */ }
        const steps = ctx.opts.full ? order : sample(order, 150);
        let prev = null, bad = 0;
        for (let i = 0; i < steps.length; i++) {
          const idx = steps[i], d = {};
          S.decisions.forEach((D, j) => (d[D.key] = D.options[idx[j]].key));
          S.decisions.forEach(D => { if (!prev || prev[D.key] !== d[D.key]) click(radio(pg, D.key, d[D.key])); });
          const before = t.nFail;
          verify(t, pg, d, R.code(d), i % 10 !== 0, true); // full panel check on every 10th step, scores and ledger on all; URL skipped (Chrome throttles rapid history updates; SIM-U17 checks it)
          if (t.nFail > before) bad++;
          prev = d;
          if (i % 40 === 0) { T.subProgress(i, steps.length, U.fmt(i) + ' / ' + U.fmt(steps.length) + ' policies'); await T.harness.wait(0); }
          if (T.state.stop) break;
        }
        t.actual = (steps.length - bad) + ' of ' + steps.length + ' policies shown correctly' + (ctx.opts.full ? '' : ' (sample; tick “Full sweep” for all)');
      } });

    // ---------- presets, Reset, carbon copy ----------
    S.presets.filter(p => p.key !== 'T0').forEach(p => tc({
      id: 'SIM-U-' + p.key, title: 'Preset ' + p.key + ' “' + p.name + '” sets all eight decisions', ref: '§3.10 · F-S9', covers: ['TC-17'],
      steps: 'From T0, click the “' + p.name + '” button.', expected: () => U.scoresText(S, R.calc(p.d).scores) + (p.inter.length ? ' · fires ' + p.inter.join(', ') : ''),
      run: async (ctx, t) => {
        const pg = await open(ctx), b = btnByText(pg, new RegExp('^' + p.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$'));
        if (!t.ok('Button “' + p.name + '” exists', b)) return;
        t.eq('Button tooltip is the tag', p.tag, b.title);
        click(b);
        verify(t, pg, p.d, p.key);
        t.eq('Button shows as pressed', 'true', b.getAttribute('aria-pressed'));
        const others = Array.from(pg.doc.querySelectorAll('.sim-top button[aria-pressed="true"]')).filter(x => x !== b && !x.classList.contains('btn-copy'));
        t.eq('No other preset pressed', '', others.map(txt).join(', '));
        t.actual = U.scoresText(S, read(pg).scores);
      } }));

    tc({ id: 'SIM-U08', title: 'Reset returns every control and score to T0', ref: 'F-S8', covers: ['TC-18'],
      steps: 'Change several levers and load a preset, then press ↺ Reset.', expected: () => 'Controls and scores back to ' + U.scoresText(S, R.calc(t0()).scores),
      run: async (ctx, t) => {
        const pg = await open(ctx);
        S.decisions.slice(0, 4).forEach(D => click(radio(pg, D.key, D.options[D.options.length - 1].key)));
        const p = S.presets[S.presets.length - 1], pb = btnByText(pg, new RegExp('^' + p.name + '$')); if (pb) click(pb);
        const b = btnByText(pg, /Reset/);
        if (!t.ok('Reset button exists', b)) return;
        click(b);
        verify(t, pg, t0(), 'After Reset');
        t.actual = U.scoresText(S, read(pg).scores);
      } });

    tc({ id: 'SIM-U09', title: 'Carbon copy: keep the scores, change the policy, compare', ref: 'F-S11',
      steps: 'Press “Keep a carbon copy”, load a preset, read the ▲ / ▼ changes, then clear the copy.', expected: 'Each indicator shows the change since the copy; the copy marker sits at the old score; clearing removes both',
      run: async (ctx, t) => {
        const pg = await open(ctx), b = pg.$(SEL.copyBtn);
        if (!t.ok('Carbon-copy button exists', b)) return;
        const a = R.calc(t0()).scores; click(b);
        t.eq('Button pressed', 'true', b.getAttribute('aria-pressed'));
        const p = S.presets.find(x => x.key === 'T1') || S.presets[1]; click(btnByText(pg, new RegExp('^' + p.name + '$')));
        const z = R.calc(p.d).scores, rows = pg.$$(SEL.indRow);
        S.K.forEach((k, i) => {
          const dv = z[k] - a[k];
          t.eq(R.short(k) + ' change', dv ? (dv > 0 ? '▲' : '▼') + Math.abs(dv) : '', txt(rows[i].querySelector(SEL.delta)));
          t.eq(R.short(k) + ' copy marker', 'calc(' + a[k] + '% - 1px)', rows[i].querySelector(SEL.copyMark).style.left);
        });
        click(b);
        t.ok('Clearing hides every marker and change', rows.every(r => r.querySelector(SEL.copyMark).hidden && !txt(r.querySelector(SEL.delta))));
      } });

    // ---------- panels ----------
    tc({ id: 'SIM-U10', title: 'The ledger shows deltas, running totals, raw totals and capped scores', ref: '§3.9 Why · F-S4', covers: ['TC-16'],
      steps: () => 'Load ' + S.traceStepsFor + ' and read the ledger line by line.', expected: () => 'Matches the §3.10 step table: each fired rule with delta and running total, interactions marked, raw total and final (capped) score',
      run: async (ctx, t) => {
        const p = S.presets.find(x => x.key === S.traceStepsFor), pg = await open(ctx, '#p=' + R.code(p.d)), L = R.ledger(p.d);
        t.eq('Header columns', S.indicators.map(i => i.short.slice(0, 4)).join(' ').toLowerCase().slice(0, 0) + pg.$$(SEL.ledgerHead + ' span').length, String(S.K.length + 3));
        t.eq('Starting row', S.K.map(() => S.baseline).join(' '), pg.$$(SEL.ledgerStart + ' .lg-num').map(txt).join(' '));
        const rows = pg.$$(SEL.ledgerRow);
        t.eq('Rows', L.rows.length, rows.length);
        L.rows.forEach((r, i) => {
          const el = rows[i]; if (!el) return;
          t.eq(r.id + ' id', r.id, txt(el.querySelector(SEL.ruleLink)));
          t.eq(r.id + ' marked as interaction', r.interaction, el.classList.contains('ix') && /INTERACTION/.test(txt(el)));
          t.eq(r.id + ' cells', r.cells.map(c => c.delta ? R.sgn(c.delta) + (c.run < 0 ? '−' + -c.run : c.run) : '').join(' '), Array.from(el.querySelectorAll(SEL.cell)).map(txt).join(' '));
          if (!r.interaction) { const rr = S.rules.find(x => x.id === r.id); t.has(r.id + ' says which option', txt(el), 'Because you chose “' + R.oshort(rr.d, rr.o) + '”'); }
        });
        t.eq('Raw total', S.K.map(k => (L.raw[k] < 0 ? '−' + -L.raw[k] : L.raw[k])).join(' '), pg.$$(SEL.ledgerRaw + ' .lg-num').map(txt).join(' '));
        t.eq('Final row', S.K.map(k => L.scores[k] + (L.clamped.indexOf(k) >= 0 ? ' capped' : '')).join(' | '), pg.$$(SEL.ledgerFinal + ' .v').map(el => txt(el).replace(/(\d)capped/, '$1 capped')).join(' | '));
        const nR = L.rows.filter(r => !r.interaction).length, nX = L.rows.length - nR;
        t.has('Note counts rules and interactions', txt(pg.doc.getElementById('ledger-h').parentElement), nR + ' rules fired · ' + nX + ' interaction' + (nX === 1 ? '' : 's'));
      } });

    tc({ id: 'SIM-U11', title: 'Each ledger rule links to its card on How the Model Works', ref: 'F-S10 · §2.4 step 4',
      steps: 'Load T1; check every rule link; follow one and confirm the card opens with the policy kept.', expected: 'Links go to model.html?from=sim&p=<policy>#<rule>; the target card opens and offers “Back to the simulator”',
      run: async (ctx, t) => {
        const p = S.presets.find(x => x.key === 'T1') || S.presets[1], c = R.code(p.d), pg = await open(ctx, '#p=' + c);
        const links = pg.$$(SEL.ledgerRow + ' ' + SEL.ruleLink);
        links.forEach(a => t.eq(txt(a) + ' link', 'model.html?from=sim&p=' + c + '#' + txt(a), a.getAttribute('href')));
        const last = links[links.length - 1]; if (!last) return;
        const m = await ctx.site.page(last.getAttribute('href'));
        const item = m.doc.getElementById(txt(last));
        t.ok(txt(last) + ' card is open', item && item.querySelector('[aria-expanded="true"]'));
        t.ok(txt(last) + ' card is highlighted', item && item.classList.contains('flash'));
        const back = m.$('a.btn-back'); t.eq('Back link keeps the policy', 'simulator.html#p=' + c, back ? back.getAttribute('href') : '(none)');
      } });

    tc({ id: 'SIM-U12', title: 'Exhibit chips open their source on click and keyboard focus, close on Escape', ref: '§3.8 · F-G3', covers: ['TC-20'],
      steps: 'Load T1; for every exhibit chip in the ledger: focus it, click it, press Escape.', expected: 'The pop-up shows the source’s citation from §3.8 and links to references.html#<ID>; it opens without hovering',
      run: async (ctx, t) => {
        const p = S.presets.find(x => x.key === 'T1') || S.presets[1], pg = await open(ctx, '#p=' + R.code(p.d));
        const chips = pg.$$(SEL.ledgerRow + ' ' + SEL.chip);
        t.ok('Chips present', chips.length > 0);
        chips.forEach((b, i) => {
          const id = txt(b), e = S.evid(id), pop = pg.doc.getElementById(b.getAttribute('aria-controls'));
          if (!t.ok(id + ' is in the evidence register', e)) return;
          focus(pg, b); t.ok(id + ' opens on focus', pop && !pop.hidden);
          if (i < 6 || !ctx.opts.full) { t.has(id + ' pop-up citation', txt(pop), e.cite); t.ok(id + ' links to References', (pop.querySelector('a') || {}).getAttribute && pop.querySelector('a').getAttribute('href').endsWith('#' + id)); }
          T.harness.key(pg.doc.body, 'Escape'); t.ok(id + ' closes on Escape', pop.hidden);
          click(b); t.ok(id + ' opens on click', !pop.hidden); click(b); b.blur();
        });
      } });

    tc({ id: 'SIM-U13', title: 'Hint appears only when no interaction fired', ref: '§3.9 Hint', covers: ['TC-16'],
      steps: 'Load each preset; read the hint line.', expected: () => S.presets.map(p => p.key + ': ' + (R.hint(p.d).text || (R.hint(p.d).text === '' ? '(no hint)' : '(spec has no wording)'))).join(' · '),
      run: async (ctx, t) => {
        for (const p of S.presets) {
          const pg = await open(ctx, '#p=' + R.code(p.d)), h = R.hint(p.d);
          if (h.text === null) t.warn(p.key + ': ' + h.gap + ' The site shows: “' + read(pg).hint + '”'); else t.eq(p.key + ' hint', h.text, read(pg).hint);
          pg.close();
        }
      } });

    tc({ id: 'SIM-U14', title: 'Lens readings panel: four verdicts and the six duties', ref: '§3.9 Lens readings · F-S14', covers: ['TC-23'],
      steps: 'Load each preset; read the four lens cards and the duty list.', expected: () => Object.keys(S.traceLenses).map(k => k + ': ' + S.traceLenses[k].join(' · ')).join(' || '),
      run: async (ctx, t) => {
        for (const p of S.presets) {
          const pg = await open(ctx, '#p=' + R.code(p.d)), L = R.lenses(p.d), cards = pg.$$(SEL.lensCard);
          t.eq(p.key + ' lens names', S.lensRules.map(l => l.lens).join(' | '), cards.map(c => txt(c.querySelector('.lk'))).join(' | '));
          t.eq(p.key + ' lens questions', S.lensRules.map(l => l.q).join(' | '), cards.map(c => txt(c.querySelector('.lq'))).join(' | '));
          const v = read(pg);
          t.eq(p.key + ' verdicts', [L.avg, L.fails.length ? 'Duty at risk' : 'Duties met', R.calc(p.d).scores[L.jmin], L.met.length + ' of ' + S.duties.length].join(' | '), v.lenses.join(' | '));
          const duties = cards[3] ? Array.from(cards[3].querySelectorAll('li')).map(li => (li.classList.contains('met') ? '✓' : '○') + ' ' + txt(li).replace(/^[✓○]\s*/, '')) : [];
          t.eq(p.key + ' duty list', S.duties.map(x => (L.met.indexOf(x.id) >= 0 ? '✓' : '○') + ' ' + x.text).join(' | '), duties.join(' | '));
          pg.close();
        }
      } });

    tc({ id: 'SIM-U15', title: 'The trade-off text and its two stamps', ref: '§3.9 The trade-off · F-S6', covers: ['TC-16'],
      steps: 'Load each preset; read the trade-off and the Strongest / Weakest stamps.', expected: () => S.presets.map(p => p.key + ': ' + R.tradeoff(p.d).text).join(' || '),
      run: async (ctx, t) => {
        for (const p of S.presets) {
          const pg = await open(ctx, '#p=' + R.code(p.d)), tr = R.tradeoff(p.d), s = R.calc(p.d).scores;
          t.eq(p.key + ' text', tr.text, read(pg).trade);
          t.eq(p.key + ' stamps', 'Strongest · ' + R.short(tr.max) + ' ' + s[tr.max] + ' | Weakest · ' + R.short(tr.min) + ' ' + s[tr.min], pg.$$(SEL.stamps).map(txt).join(' | '));
          pg.close();
        }
      } });

    tc({ id: 'SIM-U16', title: 'Policy space: every policy on two chosen indicators, frontier, click to load', ref: 'F-S15',
      steps: 'Read the note and the default axes; switch axes; compare the “N policies do at least as well” sentence; click a dot.', expected: () => 'All ' + U.fmt(R.policies().length) + ' policies; frontier sentence counts match the spec’s policies; clicking a dot loads a policy at that point',
      run: async (ctx, t) => {
        const pg = await open(ctx), A = R.policies();
        t.has('Note', txt(pg.$('.two-up .b .note')), 'All ' + U.fmt(A.length) + ' possible policies');
        const ax = pg.$(SEL.axSel), ay = pg.$(SEL.aySel);
        t.eq('Axis options', S.indicators.map(i => i.short).join(', '), Array.from(ax.options).map(o => o.text).join(', '));
        const beat = (d, x, y) => { const s = R.calc(d).scores; return A.filter(p => p.s[x] >= s[x] && p.s[y] >= s[y] && (p.s[x] > s[x] || p.s[y] > s[y])).length; };
        const pairs = [[ax.value, ay.value], [S.K[0], S.K[1]], [S.K[2], S.K[5]], [S.K[4], S.K[6]]];
        pairs.forEach(([x, y]) => {
          ax.value = x; ax.dispatchEvent(new pg.win.Event('change')); ay.value = y; ay.dispatchEvent(new pg.win.Event('change'));
          const n = beat(t0(), x, y), st = txt(pg.$(SEL.spaceText));
          if (n) t.has(R.short(x) + ' × ' + R.short(y) + ' sentence', st, U.fmt(n) + ' of ' + U.fmt(A.length) + ' policies do at least as well');
          else t.has(R.short(x) + ' × ' + R.short(y) + ' sentence', st, 'You are on the frontier');
          const pts = new Set(A.map(p => p.s[x] + ',' + p.s[y]));
          t.eq(R.short(x) + ' × ' + R.short(y) + ' distinct points', pts.size, pg.$$(SEL.spaceSvg + ' circle[style*="cursor"]').length);
        });
        ay.value = ax.value; ay.dispatchEvent(new pg.win.Event('change'));
        t.has('Same indicator twice', txt(pg.$(SEL.spaceText)), 'Pick two different indicators');
        ay.value = S.K[1]; ay.dispatchEvent(new pg.win.Event('change'));
        const dot = pg.$$(SEL.spaceSvg + ' circle[style*="cursor"]').pop(), m = /(\d+) · \D+ (\d+)/.exec(txt(dot.querySelector('title')));
        dot.dispatchEvent(new pg.win.MouseEvent('click', { bubbles: true }));
        const s = read(pg).scores;
        t.eq('Clicked dot loads a policy at that point', m[1] + ',' + m[2], s[ax.value] + ',' + s[S.K[1]]);
        t.ok('The loaded policy is shown consistently', U.scoresText(S, R.calc(read(pg).d).scores) === U.scoresText(S, s));
        // F-G3 (v0.8) makes the policy-space graph an exception to "nothing needs a pointer"; earlier specs did not.
        const g3 = (S.features.find(f => f.id === 'F-G3') || {}).feature || '';
        if (/exception[^.]*policy space/i.test(g3)) t.ok('Dots need a pointer: allowed by the F-G3 exception for the policy space graph', true);
        else t.warn('The dots can only be chosen with a mouse or touch; F-G3 asks that nothing needs a pointer. Keyboard users can still set any policy with the decision controls.');
      } });

    tc({ id: 'SIM-U17', title: 'Links into the Simulator: #p=<policy> and #brief=<n>', ref: 'F-S10 · F-S11',
      steps: 'Open simulator.html#p=<code> for every preset and some random policies; try an invalid code; open #brief=2.', expected: 'Each link opens that policy; an invalid code opens T0; the URL follows every change',
      run: async (ctx, t) => {
        const A = R.policies(), picks = S.presets.map(p => p.d).concat(sample(A, ctx.opts.full ? 20 : 5).map(p => p.d));
        for (const d of picks) { const pg = await open(ctx, '#p=' + R.code(d)); verify(t, pg, d, '#p=' + R.code(d), true); pg.close(); }
        const bad = await open(ctx, '#p=9999'); verify(t, bad, t0(), 'Invalid code', true);
        const D = S.decisions[2]; click(radio(bad, D.key, D.options[0].key));
        t.eq('URL follows a change', R.code(Object.assign({}, t0(), { [D.key]: D.options[0].key })), read(bad).code);
        bad.close();
        const b = await open(ctx, '#brief=2'); t.ok('#brief=2 opens brief 2', b.$(SEL.brief) && /Brief 02/.test(txt(b.$(SEL.brief))));
      } });

    // ---------- briefs ----------
    R.briefs().forEach(b => tc({
      id: 'SIM-U-B' + b.n, title: 'Brief ' + b.n + ' “' + b.title + '”' + (b.impossible ? ' (no solution)' : ''), ref: b.impossible ? '§3.10 (a) · §4.5' : '§1.4 tension ' + (b.t + 1),
      steps: b.impossible ? 'Open the brief, press “Check all policies”.' : 'Open the brief; read the tension and goals; load a policy that meets the goals.',
      expected: () => b.impossible ? 'No policy meets it; the check loads the most balanced policy (lowest score ' + R.properties().best.low + ')' : 'Tension text from §1.4; ' + b.goals.map(g => R.short(g[0]) + ' ≥ ' + g[1]).join(', ') + '; ' + b.rare + ' of ' + U.fmt(R.policies().length) + ' policies meet it; marked Solved when met',
      run: async (ctx, t) => {
        const pg = await open(ctx, '#brief=' + b.n), box = pg.$(SEL.brief);
        if (!t.ok('Brief panel opens', box)) return;
        t.eq('Title', b.title, txt(box.querySelector(SEL.briefTitle)));
        t.eq('Goals', b.goals.map(g => R.short(g[0]) + ' ≥ ' + g[1]).join(' | '), Array.from(box.querySelectorAll(SEL.briefGoal)).map(g => txt(g).replace(/^[✓○]\s*/, '').replace(/\s*now \d+$/, '')).join(' | '));
        const n = U.fmt(R.policies().length);
        if (b.impossible) {
          t.eq('Policies that meet it', 0, b.rare);
          click(pg.$(SEL.briefReveal));
          const best = R.properties().best;
          // Compare the options selected on the page, not the URL: Safari caps history.replaceState at about 100 calls
          // per 10 seconds, and after the earlier briefs' clicks the site's URL update can be refused (the site catches
          // that), leaving the old code in the address while the right policy is loaded.
          t.eq('Loads the most balanced policy', R.code(best.p.d), R.code(read(pg).d));
          t.has('Explains there is no silver bullet', txt(pg.$(SEL.briefNote)), 'None of the ' + n + ' policies');
          t.has('Names the weakest score', txt(pg.$(SEL.briefNote)), 'its weakest score is ' + best.low);
          return;
        }
        U.sameText(t, 'Tension text', '“' + b.tension + '”', txt(box.querySelector(SEL.briefTension)));
        t.has('Rarity', txt(pg.$(SEL.briefNote)), b.rare + ' of ' + n);
        const sol = R.policies().find(p => b.goals.every(([k, v]) => p.s[k] >= v));
        if (!t.ok('At least one policy meets the brief', sol)) return;
        S.decisions.forEach(D => click(radio(pg, D.key, sol.d[D.key])));
        t.has('Marked solved', txt(pg.$(SEL.briefNote)), 'Solved');
        t.ok('Every goal ticked', Array.from(pg.$(SEL.brief).querySelectorAll(SEL.briefGoal)).every(g => g.classList.contains('met')));
        const next = pg.$(SEL.briefNext); if (next) { click(next); t.has('Next brief opens', txt(pg.$(SEL.brief)), 'Brief ' + String(b.n + 1).padStart(2, '0')); }
        click(pg.$(SEL.briefExit)); t.ok('Free play closes the brief', !pg.$(SEL.brief));
      } }));

    // ---------- layout and chart ----------
    tc({ id: 'SIM-U18', title: 'Chart of the seven indicators with a line at 50', ref: 'F-S7', covers: ['TC-21'],
      steps: 'Look for the indicator chart and the 50 line; note the charting library.', expected: () => 'F-S7: ' + ((S.features.find(f => f.id === 'F-S7') || {}).feature || 'a bar chart of the 7 indicators with a line at 50'),
      run: async (ctx, t) => {
        const pg = await open(ctx);
        t.ok('Radar chart present and labelled with all seven scores', pg.$(SEL.radar) && S.indicators.every(i => (pg.$(SEL.radar).getAttribute('aria-label') || '').indexOf(i.short) >= 0));
        t.eq('Bars with a line at 50', S.K.length, pg.$$(SEL.indRow + ' ' + SEL.mid).length);
        // Up to v0.8-2, F-S7 named Chart.js; v0.8 removed it (the site draws its own SVG chart).
        const s7 = (S.features.find(f => f.id === 'F-S7') || {}).feature || '';
        if (/Chart\.?js/i.test(s7)) { if (!pg.win.Chart) t.warn('F-S7 (and TC-21 “Chart.js loads”) asks for Chart.js; this build draws its own SVG radar and bars instead. Update F-S7 / §3.1 or switch to Chart.js.'); }
        else t.ok('F-S7 names no charting library; the chart is drawn without one (no chart library from a CDN)', !pg.$$('script[src]').some(x => /^(https?:)?\/\//.test(x.getAttribute('src')) && /chart/i.test(x.getAttribute('src'))) && !pg.win.Chart);
      } });

    tc({ id: 'SIM-U19', title: 'Page layout follows the proposed order', ref: '§2.3',
      steps: 'Read the order of the Simulator sections.', expected: () => S.layoutOrder.join(' → '),
      run: async (ctx, t) => {
        const pg = await open(ctx), pos = el => (el ? Array.from(pg.doc.querySelectorAll('*')).indexOf(el) : -1);
        const parts = [['Presets and Reset', pg.$('.sim-top')], ['Decision panel', pg.$('.decisions')], ['Dashboard and chart', pg.$('.conseq')], ['Lens readings', pg.$('#lens-h')], ['Why the scores changed', pg.$('#ledger-h')], ['Who gains, who loses', pg.$('#who-h')], ['The trade-off', pg.$('.trade-head')], ['Policy space', pg.$('.two-up .b')]];
        parts.forEach(([n, el]) => t.ok(n + ' present', el));
        const got = parts.slice().sort((a, b) => pos(a[1]) - pos(b[1])).map(p => p[0]);
        t.eq('Order', parts.map(p => p[0]).join(' → '), got.join(' → '));
      } });
  });

  /** Mixed-radix reflected Gray code: consecutive entries differ in exactly one position. */
  function gray(radix) {
    let out = [[]];
    radix.forEach(r => {
      const next = [];
      out.forEach((p, i) => { for (let k = 0; k < r; k++) next.push(p.concat([(i % 2 === 0) ? k : r - 1 - k])); });
      out = next;
    });
    return out;
  }
  function sample(arr, n) { if (arr.length <= n) return arr; const out = [], step = arr.length / n; for (let i = 0; i < n; i++) out.push(arr[Math.floor(i * step)]); return out; }
})();
