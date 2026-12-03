/**
 * tester/lib/levers.js — edit the expected values on the fly, without touching the design doc.
 *
 * Every edit is an override path → value, kept in localStorage and applied on top of the parsed spec:
 *   rules#R01.fx.access = -10          a rule weight (a blank / 0 removes the effect)
 *   interactions#X1.fx.privacy = -5    an interaction effect
 *   presets#T1.d.modelType = ensemble  a preset's decision
 *   traceScores.T1.access = 80         an expected trace score (§3.10)
 *   baseline / min / max               the scoring formula (§3.5)
 *   bands#Low.hi = 39                  band cut-offs (§3.3)
 *   rulesNumeric.silverThreshold = 60  and the other numeric rules of §3.9 / §4.2
 *   ui.nouns.explanation, ui.briefs    interface settings the spec leaves to the build
 * A path segment "name#ID" picks the array item whose id / key / band equals ID.
 */
(function () {
  'use strict';
  const T = (window.Tester = window.Tester || {});
  const LS = 'ethos-tester-overrides';
  let OV = {};
  try { OV = JSON.parse(localStorage.getItem(LS) || '{}'); } catch (e) { OV = {}; }
  const save = () => localStorage.setItem(LS, JSON.stringify(OV));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function step(obj, seg, create) {
    const m = /^([^#]+)#(.+)$/.exec(seg);
    if (m) {
      const arr = obj[m[1]];
      if (!Array.isArray(arr)) return undefined;
      return arr.find(x => x && (x.id === m[2] || x.key === m[2] || x.band === m[2]));
    }
    if (obj[seg] === undefined && create) obj[seg] = {};
    return obj[seg];
  }
  function setPath(root, path, value) {
    const segs = path.split('.');
    let o = root;
    for (let i = 0; i < segs.length - 1; i++) { o = step(o, segs[i], true); if (o === undefined || o === null) return false; }
    const last = segs[segs.length - 1];
    if (value === null || value === '' || (typeof value === 'number' && value === 0 && /\.fx\./.test(path))) delete o[last];
    else o[last] = value;
    return true;
  }
  function getPath(root, path) {
    let o = root;
    for (const s of path.split('.')) { if (o == null) return undefined; o = step(o, s, false); }
    return o;
  }

  /** A deep copy of the parsed spec with every override applied. Functions on the spec are rebound. */
  function apply(base) {
    const data = {};
    Object.keys(base).forEach(k => { if (typeof base[k] !== 'function') data[k] = base[k]; });
    const S = JSON.parse(JSON.stringify(data));
    Object.keys(base).forEach(k => { if (typeof base[k] === 'function') S[k] = base[k]; });
    S.warnings = base.warnings.slice();
    S.dec = k => S.decisions.find(d => d.key === k || d.id === k);
    S.opt = (dk, ok) => { const d = S.dec(dk); return d && d.options.find(o => o.key === ok); };
    S.decKey = id => (S.decisions.find(d => d.id === id) || {}).key;
    S.evid = id => S.evidence.find(e => e.id === id);
    S.test = id => S.tests.find(t => t.id === id);
    Object.keys(OV).forEach(p => { if (!setPath(S, p, OV[p])) S.warnings.push('Lever path not found in this spec: ' + p); });
    return S;
  }

  function set(path, value) { if (value === undefined) delete OV[path]; else OV[path] = value; save(); }
  function changed() { document.getElementById('lever-status').textContent = count() + ' edit' + (count() === 1 ? '' : 's') + ' · results cleared, run again'; T.refresh(); }

  // ---------- the drawer ----------
  let tab = 'weights';
  const TABS = [['weights', 'Rule weights'], ['inters', 'Interactions'], ['presets', 'Presets & traces'], ['numbers', 'Formula & thresholds'], ['ui', 'Interface'], ['json', 'All edits (JSON)']];
  function render() {
    const box = document.getElementById('levers');
    if (!box || !T.state.base) return;
    const S = T.state.S, B = T.state.base;
    const mark = (p, v, b) => (OV[p] !== undefined ? ' class="edited" title="Spec value: ' + esc(b) + '"' : '');
    let h = '<div class="lv-tabs">' + TABS.map(([k, l]) => '<button type="button" data-lv-tab="' + k + '"' + (k === tab ? ' aria-selected="true"' : '') + '>' + l + '</button>').join('') + '</div><div class="lv-body">';
    const numIn = (p, v, b) => '<input type="number" step="5" data-lv="' + esc(p) + '" value="' + (v || '') + '"' + mark(p, v, b) + ' placeholder="·">';
    if (tab === 'weights' || tab === 'inters') {
      const list = tab === 'weights' ? S.rules : S.interactions, base = tab === 'weights' ? B.rules : B.interactions, key = tab === 'weights' ? 'rules' : 'interactions';
      h += '<p class="muted">Effect on each indicator. Blank = 0. Edited cells are highlighted; hover for the spec value.</p><table class="lv-grid"><thead><tr><th></th>' + S.indicators.map(i => '<th>' + esc(i.short.slice(0, 6)) + '</th>').join('') + '</tr></thead><tbody>' +
        list.map(r => { const b = base.find(x => x.id === r.id) || { fx: {} }; return '<tr><th title="' + esc(tab === 'weights' ? r.dId + ' = ' + r.o : r.pair) + '">' + esc(r.id) + '</th>' + S.K.map(k => '<td>' + numIn(key + '#' + r.id + '.fx.' + k, r.fx[k], b.fx[k] || 0) + '</td>').join('') + '</tr>'; }).join('') + '</tbody></table>';
    } else if (tab === 'presets') {
      h += '<p class="muted">Each preset’s decisions (§3.10) and its expected scores (trace results).</p>' + S.presets.map(p => {
        const bp = B.presets.find(x => x.key === p.key) || { d: {} }, bt = B.traceScores[p.key] || {};
        return '<fieldset class="lv-preset"><legend>' + esc(p.key + ' · ' + p.name) + '</legend><div class="lv-decs">' + S.decisions.map(d => '<label>' + d.id + ' <select data-lv="presets#' + p.key + '.d.' + d.key + '"' + mark('presets#' + p.key + '.d.' + d.key, p.d[d.key], bp.d[d.key]) + '>' +
          d.options.map(o => '<option value="' + esc(o.key) + '"' + (p.d[d.key] === o.key ? ' selected' : '') + '>' + esc(o.short) + '</option>').join('') + '</select></label>').join('') + '</div>' +
          '<div class="lv-decs">' + S.indicators.map(i => '<label>' + esc(i.short.slice(0, 6)) + ' <input type="number" data-lv="traceScores.' + p.key + '.' + i.key + '" value="' + ((S.traceScores[p.key] || {})[i.key] ?? '') + '"' + mark('traceScores.' + p.key + '.' + i.key, 0, bt[i.key]) + '></label>').join('') + '</div></fieldset>';
      }).join('');
    } else if (tab === 'numbers') {
      const N = S.rulesNumeric;
      const row = (label, p, v, b) => '<label class="lv-row">' + label + ' <input type="number" data-lv="' + p + '" value="' + v + '"' + mark(p, v, b) + '></label>';
      h += '<h4>Scoring formula (§3.5)</h4>' + row('Baseline', 'baseline', S.baseline, B.baseline) + row('Minimum', 'min', S.min, B.min) + row('Maximum', 'max', S.max, B.max) +
        '<h4>Bands (§3.3)</h4>' + S.bands.map(b => row(esc(b.band) + ' from', 'bands#' + b.band + '.lo', b.lo, (B.bands.find(x => x.band === b.band) || {}).lo) + row('to', 'bands#' + b.band + '.hi', b.hi, (B.bands.find(x => x.band === b.band) || {}).hi)).join('') +
        '<h4>Lens rules (§3.9)</h4>' + N.dutyFloors.map((f, i) => row('Duty floor: ' + esc(f.key), 'rulesNumeric.dutyFloors.' + i + '.min', f.min, (B.rulesNumeric.dutyFloors[i] || {}).min)).join('') +
        N.virtueBands.map((v, i) => row('Virtue ' + esc(v.band) + ' from', 'rulesNumeric.virtueBands.' + i + '.lo', v.lo, (B.rulesNumeric.virtueBands[i] || {}).lo)).join('') +
        '<h4>Tests (§4.2)</h4>' + row('Silver-bullet threshold', 'rulesNumeric.silverThreshold', N.silverThreshold, B.rulesNumeric.silverThreshold) +
        (N.sentenceMaxWords ? row('Max words per sentence', 'rulesNumeric.sentenceMaxWords', N.sentenceMaxWords, B.rulesNumeric.sentenceMaxWords) : '');
    } else if (tab === 'ui') {
      h += '<p class="muted">Settings the spec leaves to the build. The nouns fill “changing [the decision]” in the trade-off and hint (§3.9). The briefs are Proposal D’s challenges; their goals live in 0.7/js/ui-controller.js.</p><h4>Decision nouns</h4>' +
        S.decisions.map(d => '<label class="lv-row">' + d.id + ' <input type="text" data-lv="ui.nouns.' + d.key + '" data-text="1" value="' + esc(S.ui.nouns[d.key] || '') + '"' + mark('ui.nouns.' + d.key, 0, B.ui.nouns[d.key]) + '></label>').join('') +
        '<h4>Briefs (JSON)</h4><textarea id="lv-briefs" rows="12">' + esc(JSON.stringify(S.ui.briefs, null, 1)) + '</textarea><button type="button" class="btn-sm" id="lv-briefs-apply">Apply briefs</button>';
    } else {
      h += '<p class="muted">Every edit, as override paths (see the comment at the top of lib/levers.js). Paste a saved set here to share it.</p><textarea id="lv-json" rows="16">' + esc(JSON.stringify(OV, null, 1)) + '</textarea>' +
        '<button type="button" class="btn-sm" id="lv-json-apply">Apply</button> <button type="button" class="btn-sm" id="lv-clear">Clear all edits</button>';
    }
    h += '</div>';
    box.innerHTML = h;
    box.querySelectorAll('[data-lv-tab]').forEach(b => (b.onclick = () => { tab = b.dataset.lvTab; render(); }));
    box.querySelectorAll('[data-lv]').forEach(inp => (inp.onchange = () => {
      const p = inp.dataset.lv, raw = inp.value;
      const base = getPath(B, p.replace(/^presets#([^.]+)\.d\./, 'presets#$1.d.'));
      let v = inp.tagName === 'SELECT' || inp.dataset.text ? raw : raw === '' ? 0 : +raw;
      const same = /\.fx\./.test(p) ? (v || 0) === (base || 0) : v === base;
      set(p, same ? undefined : v);
      changed();
    }));
    const bj = document.getElementById('lv-briefs-apply');
    if (bj) bj.onclick = () => { try { const v = JSON.parse(document.getElementById('lv-briefs').value); set('ui.briefs', JSON.stringify(v) === JSON.stringify(B.ui.briefs) ? undefined : v); changed(); } catch (e) { alert('Not valid JSON: ' + e.message); } };
    const ja = document.getElementById('lv-json-apply');
    if (ja) ja.onclick = () => { try { OV = JSON.parse(document.getElementById('lv-json').value || '{}'); save(); changed(); } catch (e) { alert('Not valid JSON: ' + e.message); } };
    const jc = document.getElementById('lv-clear');
    if (jc) jc.onclick = () => { OV = {}; save(); changed(); };
  }

  const count = () => Object.keys(OV).length;
  T.levers = { apply, render, count, get: () => Object.assign({}, OV), set, getPath };
})();
