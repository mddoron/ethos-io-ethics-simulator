/**
 * tester/lib/runner.js — the test registry, runner and results page.
 *
 * A test file registers a suite:
 *   Tester.suite('home', 'Home', 'tests/home.tests.js', (tc, S, R) => {
 *     tc({ id: 'HOME-01', title, ref: '§0 · F-H1', steps, expected, needs: 'page', run: async (ctx, t) => { ... } });
 *   });
 * The define function runs again whenever the spec or a lever changes, so cases generated from the spec
 * (one per rule, decision, source…) always follow the current document.
 *
 * Inside run(): t.eq(label, expected, actual), t.ok(label, cond, detail), t.has(label, text, part),
 * t.warn(msg), t.note(msg), t.manual(msg), t.actual = 'one-line summary'. Throw Tester.Skip to skip.
 * Status: Fail if any check fails or the case throws · Skip · Manual · Warn (passed, with warnings) · Pass.
 */
(function () {
  'use strict';
  const T = (window.Tester = window.Tester || {});
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const normCmp = s => String(s == null ? '' : s).replace(/[   ]/g, ' ').replace(/[“”„]/g, '"').replace(/[‘’]/g, "'").replace(/\s+/g, ' ').trim();
  T.normCmp = normCmp;

  T.suites = [];
  T.suite = (id, title, file, define) => T.suites.push({ id, title, file, define });

  // ---------- one test run ----------
  const KEEP = 400; // checks kept for display per case (failures are always kept first)
  class Run {
    constructor(c) { this.c = c; this.checks = []; this.nPass = 0; this.nFail = 0; this.warns = []; this.notes = []; this.manualMsg = null; this.actual = ''; }
    _add(label, ok, expected, actual) {
      if (ok) this.nPass++; else this.nFail++;
      if (!ok || this.checks.length < KEEP) this.checks.push({ label, ok, expected, actual });
      if (this.checks.length > KEEP * 2) this.checks = this.checks.filter(x => !x.ok).slice(0, KEEP).concat(this.checks.filter(x => x.ok).slice(0, KEEP / 4));
      return ok;
    }
    eq(label, expected, actual) {
      const a = typeof expected === 'object' ? JSON.stringify(expected) : normCmp(expected);
      const b = typeof actual === 'object' ? JSON.stringify(actual) : normCmp(actual);
      return this._add(label, a === b, typeof expected === 'object' ? JSON.stringify(expected) : String(expected), typeof actual === 'object' ? JSON.stringify(actual) : String(actual));
    }
    ok(label, cond, detail) { return this._add(label, !!cond, 'true', cond ? 'true' : (detail || 'false')); }
    has(label, hay, part) { const ok = normCmp(hay).indexOf(normCmp(part)) >= 0; return this._add(label, ok, 'contains: ' + part, ok ? 'found' : String(hay).slice(0, 600)); }
    warn(m) { this.warns.push(m); }
    note(m) { this.notes.push(m); }
    manual(m) { this.manualMsg = m; }
  }

  // ---------- state ----------
  const ST = { cases: [], results: {}, running: false, stop: false, filter: 'all', q: '', open: {}, S: null, R: null };
  T.state = ST;

  function buildCases() {
    ST.cases = [];
    T.suites.forEach(su => {
      const add = def => ST.cases.push(Object.assign({ suite: su.id, ref: '', steps: '', expected: '', needs: 'spec' }, def));
      try { su.define(add, ST.S, ST.R); }
      catch (e) { add({ id: su.id.toUpperCase() + '-SETUP', title: 'Build the ' + su.title + ' test cases from the spec', needs: 'spec', run: () => { throw e; } }); }
    });
    const seen = {};
    ST.cases.forEach(c => { if (seen[c.id]) console.warn('Duplicate test id', c.id); seen[c.id] = 1; });
  }

  const ORDER = { fail: 0, skip: 1, manual: 2, warn: 3, pass: 4 };
  async function runCase(c) {
    const t = new Run(c), t0 = performance.now();
    ST.results[c.id] = { status: 'running' };
    renderRow(c);
    let err = null, skip = null;
    try { await c.run(T.ctx, t); }
    catch (e) { if (e instanceof T.Skip) skip = e.message; else { err = e; console.error(c.id, e); } }
    if (!T.harness.H.show) T.harness.closePages();
    const status = skip ? 'skip' : err || t.nFail ? 'fail' : t.manualMsg ? 'manual' : t.warns.length ? 'warn' : 'pass';
    ST.results[c.id] = { status, t, err: err ? (err.message || String(err)) : null, skip, ms: Math.round(performance.now() - t0) };
    renderRow(c);
    renderSummary();
  }

  /** Run (if not yet run) every detailed case tagged with `covers: [tcId]`, and record each as a check on t. */
  T.runCovering = async function (tcId, t, filter) {
    const cs = ST.cases.filter(c => c.suite !== 'plan' && (c.covers || []).indexOf(tcId) >= 0 && (!filter || filter(c)));
    if (!cs.length) { t.warn('No detailed test case is tagged with ' + tcId + '.'); return []; }
    for (const c of cs) {
      if (ST.stop) break;
      const r0 = ST.results[c.id];
      if (!r0 || !r0.status || r0.status === 'running') await runCase(c);
      const r = ST.results[c.id], st = r.status;
      if (st === 'skip') t.warn(c.id + ' skipped: ' + r.skip);
      else if (st === 'manual') t.note(c.id + ': ' + r.t.manualMsg);
      else if (st === 'warn') r.t.warns.forEach(w => t.warn(c.id + ': ' + w));
      t._add(c.id + ' · ' + c.title, st !== 'fail', 'Pass', st === 'fail' ? 'Fail: ' + (r.err || (r.t.checks.filter(k => !k.ok).slice(0, 3).map(k => k.label + ' (expected ' + k.expected + ', got ' + String(k.actual).slice(0, 120) + ')').join('; '))) : st);
    }
    return cs.map(c => ST.results[c.id]);
  };

  async function run(cases) {
    if (ST.running) return;
    // The design-doc plan rolls up the detailed cases, so it runs after them.
    cases = cases.filter(c => c.suite !== 'plan').concat(cases.filter(c => c.suite === 'plan'));
    ST.running = true; ST.stop = false;
    document.body.classList.add('running');
    T.harness.clear();
    cases.forEach(c => { delete ST.results[c.id]; });
    renderList();
    for (let i = 0; i < cases.length; i++) {
      if (ST.stop) break;
      progress(i, cases.length, cases[i].id + ' · ' + cases[i].title);
      await runCase(cases[i]);
      await new Promise(r => setTimeout(r, 0));
    }
    progress(null);
    T.harness.clear();
    ST.running = false;
    document.body.classList.remove('running');
    renderSummary();
  }
  T.run = run;
  /** Long tests report progress inside their own case. */
  T.subProgress = (done, total, label) => progress(null, null, label, done / total);

  function progress(i, n, label, frac) {
    const bar = $('#progress');
    if (i === null && frac === undefined) { bar.hidden = true; return; }
    bar.hidden = false;
    if (i !== null) { ST._pi = i; ST._pn = n; ST._pl = label; }
    const f = (ST._pi + (frac || 0)) / ST._pn;
    $('#progress .fill').style.width = (100 * f).toFixed(1) + '%';
    $('#progress .lab').textContent = (ST._pi + 1) + ' / ' + ST._pn + ' · ' + ST._pl + (frac !== undefined ? ' · ' + label : '');
  }

  // ---------- rendering ----------
  const statusOf = c => (ST.results[c.id] || {}).status || 'idle';
  function visibleCases() {
    const q = ST.q.toLowerCase();
    return ST.cases.filter(c => (ST.filter === 'all' || statusOf(c) === ST.filter) && (!q || (c.id + ' ' + c.title + ' ' + c.ref).toLowerCase().indexOf(q) >= 0));
  }
  function renderSummary() {
    const n = { pass: 0, fail: 0, warn: 0, skip: 0, manual: 0, idle: 0 };
    ST.cases.forEach(c => { const s = statusOf(c); n[s === 'running' ? 'idle' : s]++; });
    $('#summary').innerHTML = ['all', 'pass', 'fail', 'warn', 'manual', 'skip', 'idle'].map(k =>
      '<button type="button" class="pill ' + k + (ST.filter === k ? ' on' : '') + '" data-filter="' + k + '">' + (k === 'all' ? 'All ' + ST.cases.length : (k === 'idle' ? 'Not run' : k[0].toUpperCase() + k.slice(1)) + ' ' + n[k]) + '</button>').join('');
    T.suites.forEach(su => {
      const el = document.querySelector('[data-suite-count="' + su.id + '"]');
      if (!el) return;
      const cs = ST.cases.filter(c => c.suite === su.id), f = cs.filter(c => statusOf(c) === 'fail').length, p = cs.filter(c => /pass|warn/.test(statusOf(c))).length;
      el.innerHTML = cs.length + ' TCs' + (p || f ? ' · <b class="ok">' + p + '</b>' + (f ? ' · <b class="bad">' + f + ' fail</b>' : '') : '');
    });
  }
  function renderSuites() {
    $('#suites').innerHTML = '<button type="button" class="suite-btn" data-run="all"><b>Run all</b><span>' + ST.cases.length + ' test cases</span></button>' +
      T.suites.map(su => '<button type="button" class="suite-btn" data-run="' + su.id + '"><b>' + esc(su.title) + '</b><span data-suite-count="' + su.id + '"></span><span class="file">' + esc(su.file) + '</span></button>').join('');
  }
  function renderList() {
    const vis = visibleCases();
    $('#cases').innerHTML = T.suites.map(su => {
      const cs = vis.filter(c => c.suite === su.id);
      if (!cs.length) return '';
      return '<section class="suite"><h2>' + esc(su.title) + ' <span>' + esc(su.file) + '</span></h2>' + cs.map(c => '<div class="case" id="case-' + esc(c.id) + '"></div>').join('') + '</section>';
    }).join('') || '<p class="empty">No test cases match.</p>';
    vis.forEach(renderRow);
    renderSummary();
  }
  function diffHtml(a, b) {
    a = String(a); b = String(b);
    if (a.length * b.length > 4e6) return '<del>' + esc(a) + '</del><ins>' + esc(b) + '</ins>';
    const A = a.match(/\s+|[^\s]+/g) || [], B = b.match(/\s+|[^\s]+/g) || [];
    const n = A.length, m = B.length, L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    let i = 0, j = 0, out = '';
    while (i < n && j < m) { if (A[i] === B[j]) { out += esc(A[i]); i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) out += '<del>' + esc(A[i++]) + '</del>'; else out += '<ins>' + esc(B[j++]) + '</ins>'; }
    while (i < n) out += '<del>' + esc(A[i++]) + '</del>';
    while (j < m) out += '<ins>' + esc(B[j++]) + '</ins>';
    return out;
  }
  function renderRow(c) {
    const el = document.getElementById('case-' + c.id);
    if (!el) return;
    const r = ST.results[c.id] || {}, st = r.status || 'idle', t = r.t;
    const open = !!ST.open[c.id];
    const exp = typeof c.expected === 'function' ? safe(() => c.expected(ST.S, ST.R)) : c.expected;
    let summary = r.err ? 'Error: ' + r.err : r.skip ? r.skip : t ? (t.actual || (t.nFail ? t.nFail + ' of ' + (t.nPass + t.nFail) + ' checks failed' : t.nPass + ' checks passed')) : '';
    if (t && t.manualMsg && !t.nFail) summary = t.manualMsg;
    let html = '<button type="button" class="row ' + st + '" data-open="' + esc(c.id) + '" aria-expanded="' + open + '">' +
      '<span class="st ' + st + '">' + (st === 'idle' ? '·' : st === 'running' ? '…' : st.toUpperCase()) + '</span>' +
      '<span class="id">' + esc(c.id) + '</span><span class="ti">' + esc(c.title) + '<small>' + esc(summary) + '</small></span>' +
      '<span class="ref">' + esc(c.ref) + (c.covers && c.covers.length ? '<em>' + esc(c.covers.join(' ')) + '</em>' : '') + '</span><span class="ms">' + (r.ms !== undefined ? r.ms + ' ms' : '') + '</span></button>';
    if (open) {
      html += '<div class="detail">' +
        '<dl><dt>Steps</dt><dd>' + esc(c.steps) + '</dd><dt>Expected</dt><dd>' + esc(exp) + '</dd>' +
        (t ? '<dt>Actual</dt><dd>' + esc(t.actual || summary) + '</dd>' : '') + '</dl>' +
        '<button type="button" class="btn-sm" data-run-case="' + esc(c.id) + '">Run this case</button>' +
        (r.err ? '<p class="err">' + esc(r.err) + '</p>' : '') +
        (t && t.warns.length ? '<ul class="warns">' + t.warns.map(w => '<li>' + esc(w) + '</li>').join('') + '</ul>' : '') +
        (t && t.notes.length ? '<ul class="notes">' + t.notes.map(w => '<li>' + esc(w) + '</li>').join('') + '</ul>' : '') +
        (t && t.checks.length ? '<p class="cmeta">' + t.nPass + ' passed · ' + t.nFail + ' failed' + (t.nPass + t.nFail > t.checks.length ? ' · showing ' + t.checks.length : '') + '</p><table class="checks"><thead><tr><th></th><th>Check</th><th>Expected (spec)</th><th>Actual (site)</th></tr></thead><tbody>' +
          t.checks.slice().sort((a, b) => a.ok - b.ok).map(k => '<tr class="' + (k.ok ? 'ok' : 'bad') + '"><td>' + (k.ok ? '✓' : '✗') + '</td><td>' + esc(k.label) + '</td>' +
            (k.ok ? '<td colspan="2" class="muted">' + esc(String(k.actual).slice(0, 300)) + '</td>' : '<td>' + esc(k.expected) + '</td><td class="diff">' + diffHtml(k.expected, k.actual) + '</td>') + '</tr>').join('') + '</tbody></table>' : '') +
        '</div>';
    }
    el.innerHTML = html;
    el.className = 'case ' + st;
  }
  function safe(f) { try { return f(); } catch (e) { return '(spec missing: ' + e.message + ')'; } }

  // ---------- traceability (design doc §4.2 and §4.3 → tester cases) ----------
  function renderTrace() {
    const S = ST.S, box = $('#trace');
    const pill = id => { const c = ST.cases.find(x => x.id === id), s = c ? statusOf(c) : 'missing'; return '<button type="button" class="tpill ' + s + '" data-jump="' + esc(id) + '">' + esc(id) + '</button>'; };
    const by = tc => ST.cases.filter(c => c.suite !== 'plan' && (c.covers || []).indexOf(tc) >= 0).map(c => c.id);
    box.innerHTML = '<h2>Design-doc test plan (§4.2) → tester cases</h2><p class="muted">Each spec test case has a tester case with the same ID (suite “Design-doc test plan”). The right column lists the detailed cases that cover it; the spec TC passes only when they all pass.</p>' +
      '<table class="tr"><thead><tr><th>Spec TC</th><th>Category</th><th>Input</th><th>Detailed cases</th></tr></thead><tbody>' +
      S.tests.map(t => '<tr><td>' + pill(t.id) + '</td><td>' + esc(t.category) + '</td><td>' + esc(t.input) + '</td><td>' + (by(t.id).map(pill).join(' ') || '<span class="muted">checked directly</span>') + '</td></tr>').join('') + '</tbody></table>' +
      '<h2>Brief requirements (§4.3) → spec TCs</h2><table class="tr"><thead><tr><th>Requirement</th><th>Designed in</th><th>Verified by</th></tr></thead><tbody>' +
      S.traceability.map(r => '<tr><td>' + esc(r.req) + '</td><td>' + esc(r.designed) + '</td><td>' + (r.tcs.length ? r.tcs.map(pill).join(' ') : '<span class="muted">' + esc(r.verifiedBy) + '</span>') + '</td></tr>').join('') + '</tbody></table>' +
      '<h2>Tester cases not tied to a spec TC</h2><p>' + (ST.cases.filter(c => c.suite !== 'plan' && !(c.covers || []).length).map(c => pill(c.id)).join(' ') || '<span class="muted">none</span>') + '</p>';
  }
  T.renderTrace = renderTrace;

  // ---------- reports ----------
  function report() {
    return ST.cases.map(c => {
      const r = ST.results[c.id] || {}, t = r.t;
      return { id: c.id, suite: c.suite, title: c.title, ref: c.ref, covers: (c.covers || []).join(' '), steps: c.steps, expected: typeof c.expected === 'function' ? safe(() => c.expected(ST.S, ST.R)) : c.expected,
        status: r.status || 'not run', actual: r.err ? 'Error: ' + r.err : r.skip || (t ? t.actual || (t.nPass + ' passed, ' + t.nFail + ' failed') : ''),
        failures: t ? t.checks.filter(k => !k.ok).map(k => k.label + ' | expected: ' + k.expected + ' | actual: ' + k.actual) : [], warnings: t ? t.warns : [] };
    });
  }
  function download(name, text, type) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  const csvCell = v => '"' + String(Array.isArray(v) ? v.join('\n') : v == null ? '' : v).replace(/"/g, '""') + '"';
  function exportCsv() {
    const rows = report(), cols = ['id', 'suite', 'title', 'ref', 'covers', 'steps', 'expected', 'status', 'actual', 'failures', 'warnings'];
    download('ethos-test-report-' + stamp() + '.csv', '﻿' + [cols.join(',')].concat(rows.map(r => cols.map(k => csvCell(r[k])).join(','))).join('\r\n'), 'text/csv');
  }
  function exportJson() {
    download('ethos-test-report-' + stamp() + '.json', JSON.stringify({ spec: ST.S && { source: ST.S.source, version: ST.S.version }, site: T.harness.H.site, overrides: T.levers ? T.levers.get() : {}, when: new Date().toISOString(), results: report() }, null, 1), 'application/json');
  }
  const stamp = () => new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');

  // ---------- spec loading ----------
  const LS_DOCX = 'ethos-tester-docx', LS_NAME = 'ethos-tester-docx-name';
  async function loadSpec() {
    let bytes = null, name = '';
    const dropped = localStorage.getItem(LS_DOCX);
    if (dropped) { bytes = T.docx.base64ToBytes(dropped); name = localStorage.getItem(LS_NAME) || 'dropped .docx'; }
    if (!bytes && location.protocol !== 'file:') {
      try { const r = await fetch('spec/design-spec.docx', { cache: 'no-store' }); if (r.ok) { bytes = new Uint8Array(await r.arrayBuffer()); name = 'spec/design-spec.docx'; } } catch (e) { /* fall through */ }
    }
    if (!bytes && window.TESTER_SPEC_DOCX_B64) { bytes = T.docx.base64ToBytes(window.TESTER_SPEC_DOCX_B64); name = 'spec/design-spec.docx.js (embedded copy)'; }
    if (!bytes) throw new Error('No design spec found. Drop the .docx on this page.');
    const blocks = await T.docx.readBlocks(bytes);
    ST.base = T.spec.parse(blocks, name);
    ST.baseSource = { name, dropped: !!dropped };
  }
  async function useDocx(file) {
    const buf = new Uint8Array(await file.arrayBuffer());
    await T.docx.readBlocks(buf); // validate before keeping it
    try { localStorage.setItem(LS_DOCX, T.docx.bytesToBase64(buf)); localStorage.setItem(LS_NAME, file.name); }
    catch (e) { alert('The file is too large to keep between visits; it is used for this session only.'); }
    ST.base = T.spec.parse(await T.docx.readBlocks(buf), file.name);
    ST.baseSource = { name: file.name, dropped: true };
    refresh();
  }
  T.useDocx = useDocx;
  T.resetDocx = async () => { localStorage.removeItem(LS_DOCX); localStorage.removeItem(LS_NAME); await loadSpec(); refresh(); };

  /** Apply levers to a copy of the parsed spec, rebuild the reference model and every test case. */
  function refresh() {
    ST.S = T.levers.apply(ST.base);
    ST.R = T.reference.build(ST.S);
    T.ctx = { S: ST.S, R: ST.R, site: T.harness, opts: T.opts };
    ST.results = {};
    buildCases();
    renderSuites();
    renderList();
    renderSpecInfo();
    T.levers.render();
  }
  T.refresh = refresh;

  function renderSpecInfo() {
    const S = ST.S, src = ST.baseSource;
    $('#spec-info').innerHTML = '<b>' + esc(S.title || 'Design spec') + '</b> <span class="ver">' + esc(S.version) + '</span><br><span class="muted">from ' + esc(src.name) + '</span>' +
      (src.dropped ? ' · <button type="button" class="link" id="reset-docx">use the bundled spec</button>' : '') +
      (T.levers.count() ? '<br><span class="lev">' + T.levers.count() + ' lever edit' + (T.levers.count() > 1 ? 's' : '') + ' applied</span>' : '') +
      (S.warnings.length ? '<details class="sw"><summary>' + S.warnings.length + ' spec parsing warning' + (S.warnings.length > 1 ? 's' : '') + '</summary><ul>' + S.warnings.map(w => '<li>' + esc(w) + '</li>').join('') + '</ul></details>' : '');
    const r = $('#reset-docx'); if (r) r.onclick = () => T.resetDocx();
  }

  // ---------- wiring ----------
  T.opts = { full: true };
  async function init() {
    $('#site').value = T.harness.H.site = localStorage.getItem('ethos-tester-site') || '../0.7.1/';
    $('#full').checked = T.opts.full = localStorage.getItem('ethos-tester-full') !== '0';
    if (location.protocol === 'file:') $('#file-note').hidden = false;
    try { await loadSpec(); } catch (e) { $('#cases').innerHTML = '<p class="err">' + esc(e.message) + '</p>'; return; }
    refresh();

    document.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.filter) { ST.filter = b.dataset.filter; renderList(); }
      else if (b.dataset.open) { ST.open[b.dataset.open] = !ST.open[b.dataset.open]; renderRow(ST.cases.find(c => c.id === b.dataset.open)); }
      else if (b.dataset.run) run(b.dataset.run === 'all' ? ST.cases : ST.cases.filter(c => c.suite === b.dataset.run));
      else if (b.dataset.runCase) run(ST.cases.filter(c => c.id === b.dataset.runCase));
      else if (b.dataset.view) setView(b.dataset.view);
      else if (b.dataset.jump) { setView('cases'); ST.filter = 'all'; ST.q = ''; $('#q').value = ''; ST.open[b.dataset.jump] = true; renderList(); const el = document.getElementById('case-' + b.dataset.jump); if (el) el.scrollIntoView({ block: 'center' }); }
    });
    function setView(v) {
      document.querySelectorAll('[data-view]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.view === v)));
      $('#cases').hidden = v !== 'cases'; $('#trace').hidden = v !== 'trace';
      if (v === 'trace') renderTrace();
    }
    $('#stop').onclick = () => { ST.stop = true; };
    $('#rerun-failed').onclick = () => run(ST.cases.filter(c => statusOf(c) === 'fail'));
    $('#q').oninput = e => { ST.q = e.target.value; renderList(); };
    $('#csv').onclick = exportCsv;
    $('#json').onclick = exportJson;
    $('#expand').onclick = () => { const vis = visibleCases(), all = vis.every(c => ST.open[c.id]); vis.forEach(c => (ST.open[c.id] = !all)); renderList(); };
    $('#site').onchange = e => { T.harness.H.site = e.target.value || '../0.7.1/'; localStorage.setItem('ethos-tester-site', T.harness.H.site); ST.results = {}; renderList(); };
    $('#full').onchange = e => { T.opts.full = e.target.checked; localStorage.setItem('ethos-tester-full', e.target.checked ? '1' : '0'); };
    $('#show-frames').onchange = e => { T.harness.H.show = e.target.checked; document.body.classList.toggle('show-frames', e.target.checked); };
    $('#docx-input').onchange = e => { if (e.target.files[0]) useDocx(e.target.files[0]).catch(err => alert(err.message)); };
    ['dragover', 'dragenter'].forEach(ev => document.addEventListener(ev, e => { e.preventDefault(); document.body.classList.add('dragging'); }));
    ['dragleave', 'drop'].forEach(ev => document.addEventListener(ev, e => { e.preventDefault(); if (ev === 'drop' || !e.relatedTarget) document.body.classList.remove('dragging'); }));
    document.addEventListener('drop', e => { const f = e.dataTransfer.files[0]; if (f && /\.docx$/i.test(f.name)) useDocx(f).catch(err => alert(err.message)); });
    if (/[?&]run=all/.test(location.search)) run(ST.cases);
  }
  document.addEventListener('DOMContentLoaded', init);
})();
