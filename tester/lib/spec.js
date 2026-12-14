/**
 * tester/lib/spec.js — turns the design specification (.docx blocks from docx.js) into the SPEC object every
 * test case reads its expected values from. It is written independently of the site's own extractor
 * (the site generator, extract_from_docx.py, kept with the design spec), so a bug in the site's pipeline can't hide itself.
 *
 * It never throws on a changed document: anything it can't find is recorded in spec.warnings and the tests
 * that need it report "Spec missing" instead of passing.
 */
(function () {
  'use strict';
  const T = (window.Tester = window.Tester || {});

  // ---------- text helpers ----------
  const norm = s => String(s == null ? '' : s).replace(/[   ]/g, ' ').replace(/\s+/g, ' ').trim();
  const cell = c => norm((c || []).join(' '));
  /** Signed integer from "+5", "−10", "-5", "", "0". */
  const num = s => { s = norm(s).replace(/[−–]/g, '-').replace('+', ''); const n = parseInt(s, 10); return isNaN(n) ? 0 : n; };
  /** Text as the site is meant to show it: internal notes removed (tracker IDs, [VERIFY …], § pointers). README §"Change the content". */
  function siteText(t) {
    t = String(t || '');
    t = t.replace(/\s*\[VERIFY[^\]]*\]/g, '');
    t = t.replace(/\[TBD:[^\]]*\]/g, '[TBD]');
    t = t.replace(/\s*\((?:[A-Z]{1,2}-\d{2}(?:\s*[–-]\s*[A-Z]{1,2}-\d{2})?(?:,\s*)?)+\)/g, '');
    t = t.replace(/\s*\((?:see )?§[^)]*\)/g, '');
    t = t.replace(/,\s*§\d+(?:\.\d+)*/g, '');
    t = t.replace(/;[^;.]*§\d+(?:\.\d+)*/g, '');
    return norm(t);
  }

  function parse(blocks, sourceName) {
    const warnings = [];
    const warn = m => { if (warnings.indexOf(m) < 0) warnings.push(m); };
    const S = { source: sourceName || 'design spec', warnings, siteText, norm };

    /** Blocks under the first heading whose text starts with `prefix`, up to the next heading of the same or higher level. */
    function section(prefix, quiet) {
      const i = blocks.findIndex(b => b.t === 'h' && norm(b.text).startsWith(prefix));
      if (i < 0) { if (!quiet) warn('Section not found: "' + prefix + '"'); return []; }
      const lvl = blocks[i].level, out = [];
      for (let j = i + 1; j < blocks.length; j++) { if (blocks[j].t === 'h' && blocks[j].level <= lvl) break; out.push(blocks[j]); }
      return out;
    }
    const tables = sec => sec.filter(b => b.t === 'table').map(b => b.rows);
    const paras = (sec, t) => sec.filter(b => b.t === (t || 'p')).map(b => b.text);
    /** The first table in `sec` whose header row starts with `first` (case-insensitive). */
    function table(sec, first, what) {
      const t = tables(sec).find(r => r.length && cell(r[0][0]).toLowerCase().startsWith(first.toLowerCase()));
      if (!t) warn('Table not found: ' + (what || first));
      return t || [[]];
    }
    const body = t => t.slice(1);
    const startsP = (sec, prefix) => paras(sec).find(p => p.startsWith(prefix)) || '';

    // ---------- document control ----------
    const head = blocks.slice(0, 6).map(b => b.text || '').join(' ');
    const vm = /Design Specification\s+(v[\d.]+)/i.exec(head) || /\b(v\d+\.\d+)\b/.exec(head);
    S.version = vm ? vm[1] : '';
    if (!S.version) warn('Spec version not found in the title block');
    S.title = norm((blocks.find(b => b.t === 'h' || b.t === 'p') || {}).text || '');
    const s0 = section('0. ');
    const li0 = paras(s0, 'li');
    const after = label => { const x = li0.find(t => t.startsWith(label)); if (x === undefined) { warn('§0 group detail missing: ' + label); return ''; } return norm(x.slice(label.length)); };
    S.group = {
      name: after('Group name:'),
      contentTeam: after('Content Team:').split(',').map(norm).filter(Boolean),
      devTeam: after('Dev Team:').split(',').map(norm).filter(Boolean),
      fullNames: after('Full names:'),
      repository: after('GitHub repository (public):'),
      pagesUrl: after('GitHub Pages URL:'),
      video: (li0.find(t => /YouTube|Video (URL|link)/i.test(t)) || '').replace(/^[^:]*:\s*/, ''),
    };

    // ---------- §1 problem description ----------
    S.intro = paras(section('1. Problem Description'))[0] || '';
    S.scenario = paras(section('1.1 '))[0] || '';
    S.significance = paras(section('1.2 '));
    const s13 = section('1.3 ');
    S.stakeholders = body(table(s13, 'Stakeholder', '§1.3 stakeholders')).map(r => {
      const full = cell(r[0]), m = /^(.+?) \((.+)\)$/.exec(full);
      return { full, name: m ? m[1] : full, sub: m ? m[2] : '', want: cell(r[1]), risk: cell(r[2]), indicators: cell(r[3]) };
    });
    S.stakeholderNote = paras(s13)[0] || '';
    const s14 = section('1.4 ');
    S.guidingQuestion = (paras(s14).find(p => /^Guiding question/i.test(p)) || '').replace(/^[^:]*:\s*/, '');
    S.tensions = paras(s14, 'li');
    const s15 = section('1.5 Scope');
    S.inScope = []; S.outScope = []; S.disclaimer = '';
    let cur = null;
    s15.forEach(b => {
      if (b.t === 'h') cur = null;
      else if (b.t === 'p' && /^In scope/i.test(b.text)) cur = S.inScope;
      else if (b.t === 'p' && /^Out of scope/i.test(b.text)) cur = S.outScope;
      else if (b.t === 'p' && /^Disclaimer/i.test(b.text)) { S.disclaimer = norm(b.text.replace(/^[^:]*:\s*/, '')); cur = null; }
      else if (b.t === 'li' && cur) cur.push(b.text);
    });
    if (!S.disclaimer) warn('§1.5 site disclaimer not found');
    S.assumptions = paras(section('1.5.1 '), 'li');
    S.missingPerspectives = paras(section('1.5.2 '), 'li');
    const s16 = section('1.6 ');
    S.dimensions = body(table(s16, '', '§1.6 dimensions')).map(r => ({ requirement: cell(r[0]), how: cell(r[1]), indicators: cell(r[2]), topic: cell(r[3]), rules: cell(r[4]) }));
    S.dimensionsNote = paras(s16)[0] || '';
    S.topic1 = paras(section('1.7.1 '), 'li');
    const s172 = section('1.7.2 ');
    S.lensTable = body(tables(s172)[0] || [[]]).map(r => ({ lens: cell(r[0]), question: cell(r[1]), applied: cell(r[2]), reading: cell(r[3]) }));
    S.lensNote = paras(s172)[0] || '';
    const cm = tables(section('1.7.3 '));
    S.conceptsDrive = body(cm[0] || [[]]).map(r => ({ topic: cell(r[0]), concept: cell(r[1]), where: cell(r[2]) }));
    S.conceptsFraming = body(cm[1] || [[]]).map(r => ({ topic: cell(r[0]), concept: cell(r[1]), how: cell(r[2]) }));
    S.concepts79 = body(tables(section('1.7.4 '))[0] || [[]]).map(r => ({ topic: cell(r[0]), concept: cell(r[1]), source: cell(r[2]), where: cell(r[3]) }));

    // ---------- §2 features and menu ----------
    S.menu = body(table(section('2.1 '), 'Menu label', '§2.1 menu table')).map(r => ({ label: cell(r[0]), file: cell(r[1]), purpose: cell(r[2]) }));
    S.features = body(table(section('2.2 '), 'ID', '§2.2 feature list')).map(r => ({ id: cell(r[0]), page: cell(r[1]), feature: cell(r[2]), req: cell(r[3]), priority: cell(r[4]) }));
    S.layoutOrder = paras(section('2.3 '), 'li');

    // ---------- §3.3 indicators (first: decisions refer to them) ----------
    const s33 = section('3.3 ');
    const s310 = section('3.10 ');
    // the results table is the one with the indicator columns; pick the table whose header has "Capped"
    const results = tables(s310).find(t => t[0] && t[0].some(c => /Capped/i.test(cell(c)))) || [[]];
    const shortNames = results[0].slice(1, 1 + 7).map(cell);
    S.indicators = body(table(s33, 'ID', '§3.3 indicators')).map((r, i) => ({
      id: cell(r[0]), key: cell(r[1]), label: cell(r[2]), tip: cell(r[3]), dim: cell(r[4]), zero: cell(r[5]), hundred: cell(r[6]), short: shortNames[i] || cell(r[2]),
    }));
    S.K = S.indicators.map(i => i.key);
    S.bands = body(table(s33, 'Band', '§3.3 bands')).map(r => {
      const range = cell(r[1]), m = /(\d+)\D+(\d+)/.exec(range);
      return { band: cell(r[0]), range, lo: m ? +m[1] : null, hi: m ? +m[2] : null, meaning: cell(r[2]) };
    });
    S.privacySecurityNote = paras(s33).find(p => /^Privacy and Security/.test(p)) || '';
    // short names / abbreviations used across the doc, mapped to indicator keys
    const ALIAS = {};
    S.indicators.forEach(i => { [i.short, i.label, i.key].forEach(a => (ALIAS[norm(a).toLowerCase()] = i.key)); ALIAS[i.short.slice(0, 4).toLowerCase() + '.'] = i.key; ALIAS[i.short.slice(0, 4).toLowerCase()] = i.key; });
    // abbreviations such as "Acct." or "Sust.": the letters appear in order in exactly one indicator's short name
    const subseq = (a, b) => { let i = 0; for (const ch of b) if (ch === a[i]) i++; return i === a.length; };
    const indKey = name => {
      const n = norm(name).toLowerCase(), m = n.replace(/\.$/, '');
      if (ALIAS[n] || ALIAS[m]) return ALIAS[n] || ALIAS[m];
      if (!/\.$/.test(n) || m.length < 3) return null;
      const hits = S.indicators.filter(i => i.short.toLowerCase()[0] === m[0] && subseq(m, i.short.toLowerCase()));
      return hits.length === 1 ? hits[0].key : null;
    };
    S.indKey = indKey;

    // ---------- §3.2 decisions ----------
    const s32 = section('3.2 Decision');
    const decT = table(s32, 'ID', '§3.2 decision table');
    S.decisions = body(decT).map(r => ({
      id: cell(r[0]), key: cell(r[1]), label: cell(r[2]), def: cell(r[4]), lens: cell(r[5]),
      options: (r[3] || []).map(p => { const i = p.indexOf(':'); return { key: norm(p.slice(0, i)), label: norm(p.slice(i + 1)) }; }),
    }));
    const DK = {}; S.decisions.forEach(d => (DK[d.id] = d.key));
    S.decKey = id => DK[id];
    S.dec = k => S.decisions.find(d => d.key === k || d.id === k);
    S.opt = (dk, ok) => { const d = S.dec(dk); return d && d.options.find(o => o.key === ok); };
    const startT = table(s32, 'Decision', '§3.2 starting-policy table');
    body(startT).forEach(r => {
      const d = S.decisions.find(x => cell(r[0]).startsWith(x.id + ' '));
      if (d) { d.defaultLabel = cell(r[1]); d.defaultWhy = cell(r[2]); }
    });
    S.startingPolicyIntro = startsP(s32, 'The default option of every decision');
    S.startingScoresText = startsP(s32, 'Starting scores');
    S.startingScores = {};
    S.indicators.forEach(i => { const m = new RegExp(i.short + '\\s+(\\d+)').exec(S.startingScoresText); if (m) S.startingScores[i.key] = +m[1]; });
    const ocT = table(section('3.2.1 '), 'Decision', '§3.2.1 option check');
    body(ocT).forEach(r => {
      const d = S.dec(cell(r[0])), m = /^(.+) \((R\d+)\)$/.exec(cell(r[1]));
      if (!d || !m) { warn('§3.2.1 row not understood: ' + cell(r[1])); return; }
      const o = d.options.find(x => !x.short);
      if (!o) { warn('§3.2.1 has more rows than options for ' + d.id); return; }
      o.short = m[1]; o.rule = m[2]; o.hint = cell(r[2]); o.betterThan = cell(r[3]);
    });
    S.decisions.forEach(d => d.options.forEach(o => { if (!o.short) { o.short = o.label; warn('No short label / hint for ' + d.id + ' ' + o.key + ' in §3.2.1'); } }));

    // ---------- §3.5 formula and scales ----------
    const s35 = section('3.5 ');
    const p35 = paras(s35);
    S.formulaText = p35[0] || '';
    S.formula = p35.find(p => /^Score/.test(p)) || '';
    const fm = /clamp\(\s*(\d+)\s*\+.*,\s*(\d+)\s*,\s*(\d+)\s*\)/.exec(S.formula.replace(/[−–]/g, '-'));
    S.baseline = fm ? +fm[1] : 50; S.min = fm ? +fm[2] : 0; S.max = fm ? +fm[3] : 100;
    if (!fm) warn('§3.5 formula not understood; using baseline 50, range 0–100');
    S.weightsHow = (p35.find(p => /^How weights are set/.test(p)) || '');
    S.confidenceHow = (p35.find(p => /^Evidence confidence/.test(p)) || '');
    S.invalidInput = (p35.find(p => /^Invalid input/.test(p)) || '');
    const weightT = table(s35, 'Weight', '§3.5 weight scale');
    S.weightScale = body(weightT).map(r => ({ w: cell(r[0]), level: cell(r[1]), use: cell(r[2]), n: Math.abs(num(cell(r[0]).replace('±', ''))) }));
    const confT = tables(s35).find(t => t !== weightT);
    if (!confT) warn('§3.5 confidence scale table not found');
    S.confidenceScale = body(confT || [[]]).map(r => ({ c: cell(r[0]), name: cell(r[1]), use: cell(r[2]) }));

    // ---------- §3.6 rules + cards ----------
    const matT = table(section('3.6 Main-effect rule matrix'), 'Rule', '§3.6 rule matrix');
    const mh = (matT[0] || []).map(cell);
    const col = name => mh.findIndex(h => h.toLowerCase().startsWith(name));
    const indCols = mh.map((h, j) => ({ j, k: indKey(h) })).filter(x => x.k);
    if (indCols.length !== S.K.length) warn('§3.6 rule matrix: ' + indCols.length + ' of ' + S.K.length + ' indicator columns recognised (headers: ' + mh.join(', ') + ')');
    S.rules = body(matT).map(r => {
      const dv = cell(r[1]).split('=').map(norm);
      const fx = {}; indCols.forEach(c => { const v = num(cell(r[c.j])); if (v) fx[c.k] = v; });
      return { id: cell(r[0]), dId: dv[0], d: DK[dv[0]], o: dv[1], fx, conf: cell(r[col('conf')]), ev: cell(r[col('evidence')]).split(',').map(norm).filter(Boolean) };
    });
    function cards(prefix) {
      const out = {}; let c = null;
      section(prefix).forEach(b => {
        if (b.t === 'h' && b.level === 4) {
          const m = /^((?:R|X)\d+[a-z]?) – (.+) \(([^)]*)\)$/.exec(norm(b.text));
          if (!m) { warn('Card heading not understood: ' + b.text); c = null; return; }
          c = out[m[1]] = { id: m[1], title: m[2], cond: m[3], w: [], ev: [], flag: null };
        } else if (!c) return;
        else if (b.t === 'table' && /^indicator/i.test(cell(b.rows[0][0]))) {
          body(b.rows).forEach(r => c.w.push({ ind: indKey(cell(r[0])), name: cell(r[0]), level: cell(r[1]), delta: num(cell(r[2])), why: cell(r[3]) }));
        } else if (b.t === 'p') {
          const t = b.text;
          [['Mechanism (why):', 'mech'], ['Course concepts:', 'concepts'], ['Rule-specific assumption:', 'assume'], ['Triggering conditions:', 'trigger']].forEach(([lab, k]) => { if (t.startsWith(lab)) c[k] = norm(t.slice(lab.length)); });
          if (t.startsWith('Evidence:')) c.ev = (t.match(/E\d{2}/g) || []).filter((x, i, a) => a.indexOf(x) === i);
          if (t.startsWith('Confidence:')) {
            const cm2 = /Confidence:\s*([ABC])\s*\(([^)]*)\)/.exec(t); c.conf = cm2 ? cm2[1] : ''; c.confName = cm2 ? cm2[2] : '';
            const f = /·\s*(Legal (?:caution|note)):\s*(.+)\s*\((E\d{2}(?:,\s*E\d{2})*)\)\s*$/.exec(t);
            c.flag = f ? { type: f[1], text: norm(f[2]), ev: f[3] } : null;
          }
        }
      });
      return out;
    }
    S.ruleCards = cards('3.6.1 ');
    // ---------- §3.7 interactions + cards ----------
    const itT = table(section('3.7 Interaction rules'), 'ID', '§3.7 interaction table');
    S.interactions = body(itT).map(r => {
      const when = {};
      [cell(r[2]), cell(r[3])].forEach(cond => {
        const m = /^(D\d+)\s*=\s*(.+)$/.exec(cond);
        if (!m) { warn('Interaction condition not understood: ' + cond); return; }
        when[DK[m[1]]] = m[2].split(/\s+or\s+/).map(norm);
      });
      const fx = {};
      cell(r[4]).split(',').forEach(part => { const m = /^(.+?)\s+([+−–-]?\d+)$/.exec(norm(part)); if (m && indKey(m[1])) fx[indKey(m[1])] = num(m[2]); else if (norm(part)) warn('Interaction effect not understood: ' + part); });
      return { id: cell(r[0]), pair: cell(r[1]), when, fx, then: cell(r[4]), mech: cell(r[5]), conf: cell(r[6]), ev: cell(r[7]).split(',').map(norm).filter(Boolean) };
    });
    S.interCards = cards('3.7.1 ');

    // ---------- §3.8 evidence ----------
    const evT = table(section('3.8 '), 'ID', '§3.8 evidence register');
    S.evidence = body(evT).map(r => {
      const idc = cell(r[0]), use = cell(r[2]);
      const m = /^(.*?)\s*Rules?:\s*(.*?)(?:;\s*also\s+(.*?))?\.?$/.exec(use);
      return { id: idc.split(' ')[0], isNew: /\(new\)/i.test(idc), cite: cell(r[1]), useFull: use, use: m ? m[1] : use, rules: m ? norm(m[2]).replace(/\.$/, '') : '', also: m ? norm(m[3] || '') : '', by: cell(r[3]), where: cell(r[4]), second: r[5] ? cell(r[5]) : '' };  // "Second check": in v0.7 and v0.8, not in the v0.7.1 rebuild
    });
    S.evid = id => S.evidence.find(e => e.id === id);

    // ---------- §3.9 explanation rules ----------
    const s39 = section('3.9 ');
    const p39 = paras(s39);
    const t39 = tables(s39);
    S.explainText = {};
    [['why', 'Why the scores changed'], ['who', 'Who gains, who loses'], ['tradeoff', 'The trade-off'], ['lenses', 'Lens readings'], ['flags', 'Legal flags'], ['hint', 'Hint']].forEach(([k, lab]) => { S.explainText[k] = p39.find(p => p.startsWith(lab)) || ''; if (!S.explainText[k]) warn('§3.9 paragraph not found: ' + lab); });
    S.sentences = {};
    body(t39.find(t => /chosen option/i.test(cell(t[0][0]))) || [[]]).forEach(r => {
      const k = cell(r[0]), s = cell(r[1]);
      const xm = /^(X\d+[a-z]?)\s*\(interaction\)$/.exec(k);
      if (xm) { S.sentences[xm[1]] = s; return; }
      const m = /^(D\d+)\s*=\s*(.+)$/.exec(k);
      const d = m && S.dec(m[1]);
      const o = d && d.options.find(x => norm(x.short) === norm(m[2]));
      if (!o) { warn('§3.9 sentence key not understood: ' + k); return; }
      S.sentences[d.key + '.' + o.key] = s;
    });
    S.lensRules = body(t39.find(t => /^lens$/i.test(cell(t[0][0]))) || [[]]).map(r => ({ lens: cell(r[0]), q: cell(r[1]), rule: cell(r[2]) }));
    // duties: "Met when" conditions turned into tests by matching the quoted option names to options
    function optByWords(d, phrase) {
      const words = norm(phrase).toLowerCase().replace(/[“”"]/g, '').split(/\W+/).filter(w => w.length > 2);
      let best = null, bestN = 0;
      d.options.forEach(o => { const hay = (o.label + ' ' + o.short + ' ' + o.key).toLowerCase(); const n = words.filter(w => hay.indexOf(w) >= 0).length; if (n > bestN) { best = o; bestN = n; } });
      return best;
    }
    function condTest(text) {
      const parts = text.split(/\s+and\s+(?=D\d)/i).map(part => {
        const m = /^(D\d+)\s+is\s+(not\s+)?(.+)$/i.exec(norm(part));
        const d = m && S.dec(m[1]);
        const o = d && optByWords(d, m[3]);
        if (!o) { warn('Duty condition not understood: ' + part); return null; }
        return { dec: d.key, op: m[2] ? 'not' : 'is', opt: o.key };
      });
      return parts.every(Boolean) ? parts : null;
    }
    S.duties = body(t39.find(t => /^duty$/i.test(cell(t[0][0]))) || [[]]).map(r => ({ id: cell(r[0]), text: cell(r[1]), cond: cell(r[2]), test: condTest(cell(r[2])) }));
    S.flagTable = body(t39.find(t => /^rule$/i.test(cell(t[0][0])) && t[0].some(c => /flag/i.test(cell(c)))) || [[]]).map(r => ({ rule: cell(r[0]), option: cell(r[1]), type: cell(r[2]), text: cell(r[3]), ev: cell(r[4]) }));
    // numeric rules written in the prose, used by the reference engine (all editable as levers)
    const lensDuty = (S.lensRules.find(l => /duties/i.test(l.lens)) || {}).rule || '';
    const floors = []; // in the order the rule names them
    lensDuty.replace(/([A-Z][a-z]+)\s*≥\s*(\d+)/g, (_, name, v) => { if (indKey(name)) floors.push({ key: indKey(name), min: +v }); return _; });
    const virt = (S.lensRules.find(l => /virtue/i.test(l.lens)) || {}).rule || '';
    const vb = []; virt.replace(/(\d+)\s*[–-]\s*(\d+)\s+(\w+)/g, (_, a, b, n) => { vb.push({ lo: +a, hi: +b, band: n }); return _; });
    const justice = (S.lensRules.find(l => /justice/i.test(l.lens)) || {}).rule || '';
    const jm = /lowest of (.+?), the three/i.exec(justice) || /lowest of ([^,]+(?:, [^,]+)* and \w+)/i.exec(justice);
    S.rulesNumeric = {
      dutyFloors: floors,
      virtueBands: vb,
      justiceSet: jm ? jm[1].split(/,\s*|\s+and\s+/).map(indKey).filter(Boolean) : ['access', 'fairness', 'privacy'],
      silverThreshold: (() => { const c = paras(section('4.2 '), 'code').join(' '); const m = /SILVER_BULLET_THRESHOLD\s*←\s*(\d+)/.exec(c); return m ? +m[1] : 60; })(),
      sentenceMaxWords: (() => { const m = /(\d+)\s+words or fewer/.exec(S.explainText.who); return m ? +m[1] : null; })(),
    };
    if (!Object.keys(floors).length) warn('§3.9 duty floors (e.g. "Privacy ≥ 40") not found');
    if (!vb.length) warn('§3.9 virtue bands (e.g. "5–6 Strong") not found');

    // ---------- §3.10 presets and traces ----------
    const cfg = table(s310, 'Trace', '§3.10 trace configuration');
    S.presets = body(cfg).map(r => {
      const nm = cell(r[1]), i = nm.indexOf(' · ');
      const d = {}; S.decisions.forEach((x, j) => (d[x.key] = cell(r[2 + j])));
      const ix = cell(r[2 + S.decisions.length]);
      return { key: cell(r[0]), name: i >= 0 ? nm.slice(0, i) : nm, tag: i >= 0 ? nm.slice(i + 3) : '', d, inter: /^none$/i.test(ix) ? [] : ix.split(',').map(norm).filter(Boolean) };
    });
    S.traceScores = {}; S.traceCapped = {}; S.traceStrongWeak = {};
    body(results).forEach(r => {
      const k = cell(r[0]); S.traceScores[k] = {};
      S.K.forEach((ik, j) => (S.traceScores[k][ik] = num(cell(r[1 + j]))));
      S.traceCapped[k] = cell(r[1 + S.K.length]);
      S.traceStrongWeak[k] = cell(r[2 + S.K.length]);
    });
    const lensT = tables(s310).find(t => t[0] && t[0].some(c => /Consequences/i.test(cell(c))));
    S.traceLenses = {};
    body(lensT || [[]]).forEach(r => (S.traceLenses[cell(r[0])] = r.slice(1, 5).map(cell)));
    const stepT = tables(s310).find(t => t[0] && /^step$/i.test(cell(t[0][0])));
    S.traceSteps = stepT ? body(stepT).map(r => ({ step: cell(r[0]), rule: cell(r[1]), cells: r.slice(2, 2 + S.K.length).map(cell) })) : [];
    S.traceStepsFor = (/Full trace,\s*(T\d)/.exec(paras(s310).join(' ')) || [])[1] || 'T1';
    S.confirmed = paras(s310, 'li');

    // ---------- §4 tests and properties ----------
    S.tests = body(table(section('4.2 '), 'Test ID', '§4.2 test cases')).map(r => ({ id: cell(r[0]), category: cell(r[1]), input: cell(r[2]), expected: cell(r[3]), inter: cell(r[4]) }));
    S.test = id => S.tests.find(t => t.id === id);
    S.testLevels = paras(section('4.1 '), 'li');
    S.traceability = body(table(section('4.3 '), 'Brief requirement', '§4.3 requirements traceability')).map(r => ({ req: cell(r[0]), designed: cell(r[1]), verifiedBy: cell(r[2]), tcs: cell(r[2]).match(/TC-\d+b?/g) || [] }));
    S.tc09Vector = (paras(section('4.2 ')).find(p => /^TC-09 vector/.test(p)) || '').replace(/^[^:]*:\s*/, '').replace(/\.$/, '').split(',').map(norm).filter(Boolean);
    S.properties = body(table(section('4.5 '), 'Check', '§4.5 property results')).map(r => ({ check: cell(r[0]), result: cell(r[1]), test: cell(r[2]) }));

    // ---------- §7, §8 ----------
    S.aiUse = body(table(section('7. '), 'Tool', '§7 AI-use log')).map(r => ({ tool: cell(r[0]), task: cell(r[1]), verified: cell(r[2]) }));
    S.retired = body(table(section('8.3 ', true), 'ID', '§8.3 retired IDs')).map(r => ({ id: cell(r[0]), what: cell(r[1]), why: cell(r[2]) }));
    const vlogH = (blocks.find(b => b.t === 'h' && /^8\.\d+ Version log/.test(norm(b.text))) || { text: '8.4 ' }).text; // §8.4 until v0.7.1, then §8.5
    S.versionLog = body(table(section(norm(vlogH), true), 'Version', '§8.5 version log')).map(r => ({ version: cell(r[0]), date: cell(r[1]), author: cell(r[2]), change: cell(r[3]),
      // Paragraphs kept: authors on separate lines of the author cell each wrote the matching paragraph of the change (v0.8).
      authors: (r[2] || []).map(norm).filter(Boolean), paras: (r[3] || []).map(norm).filter(Boolean) }));
    // The title block names the version. If the version log has a newer number, that is the released version: the
    // v0.8 document logs the "1.0" release (built at the repository root) while its title still says v0.8. Use the
    // log's number and note the mismatch for the design-doc checks (SPEC-01).
    const vkey = v => { const m = /^v?(\d+(?:\.\d+)*)$/.exec(String(v).trim()); return m ? m[1].split('.').map(Number) : null; };
    const vcmp = (a, b) => { for (let i = 0; i < Math.max(a.length, b.length); i++) { const d = (a[i] || 0) - (b[i] || 0); if (d) return d; } return 0; };
    const newest = S.versionLog.map(x => x.version).filter(vkey).sort((a, b) => vcmp(vkey(a), vkey(b))).pop();
    if (newest && vkey(S.version) && vcmp(vkey(newest), vkey(S.version)) > 0) {
      S.versionNote = 'The title says ' + S.version + ' but the §8.5 version log goes up to ' + newest + '; the site and this page show v' + newest + '. Rename the title to v' + newest + '.';
      S.version = 'v' + newest;
    } else S.versionNote = '';

    // ---------- interface settings the spec leaves to the build (levers; see README) ----------
    S.ui = {
      // Noun used for each decision in the trade-off and hint sentences (§3.9 "changing [the decision]").
      nouns: { dataSources: 'the data used', modelType: 'the model type', explanation: 'the explanations', humanReview: 'human oversight', fairnessPolicy: 'the fairness safeguards', retraining: 'retraining and hosting', dataRetention: 'data retention', consentFlow: 'the consent flow' },
      // "Take a brief" challenges (Proposal D). Not in the spec; thresholds as built in js/ui-controller.js (v1.0).
      briefs: [
        { title: 'Include without surveilling', t: 0, goals: [['access', 70], ['privacy', 50]] },
        { title: 'Predict well, stay explainable', t: 1, goals: [['viability', 65], ['accountability', 60]] },
        { title: 'Answer to every applicant', t: 2, goals: [['accountability', 80], ['viability', 45], ['security', 55]] },
        { title: 'Fair and still solvent', t: 3, goals: [['fairness', 70], ['viability', 50]] },
        { title: 'Current but clean', t: 4, goals: [['sustainability', 65], ['access', 65]] },
        { title: 'Consent without exclusion', t: 5, goals: [['privacy', 65], ['access', 50]] },
        { title: 'Beyond the legal minimum', t: 6, goals: [['access', 50], ['fairness', 50], ['privacy', 55], ['sustainability', 60]] },
        { title: 'Have it all', impossible: true, goals: '*60' },
      ],
    };
    return S;
  }

  T.spec = { parse, siteText, norm, num };
})();
