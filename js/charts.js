/**
 * js/charts.js — the two SVG charts, drawn without a library: the radar of the seven indicators
 * (with a 50 ring, the carbon copy and brief targets) and the policy-space scatter with its frontier.
 * The indicator bars beside the radar (with the line at 50) are drawn by ui-controller.js.
 * Author: Dev Team (Romilton Sumawang, Michael Doron). Built with Claude (Anthropic); see the AI-use declaration on Page 4.
 */
(function () {
  'use strict';
  const E = window.Ethos;
  const h = E.h;
  const SVG = 'http://www.w3.org/2000/svg';
  const s = (tag, attrs, ...kids) => {
    const el = document.createElementNS(SVG, tag);
    Object.entries(attrs || {}).forEach(([k, v]) => { if (v !== undefined && v !== null) el.setAttribute(k, v); });
    kids.flat().forEach(c => c && el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c));
    return el;
  };

  /** Radar: animates from the last drawn scores to the new ones in 450 ms (ease-out cubic). */
  function radar(container, opts) {
    const st = container._radar || (container._radar = { cur: opts.scores.slice(), raf: 0 });
    const target = opts.scores.slice();
    const draw = vals => {
      const n = vals.length, R = 118, LR = 134;
      const ang = i => (-90 + i * 360 / n) * Math.PI / 180;
      const pt = (i, v, r) => [Math.cos(ang(i)) * (r || R) * v / 100, Math.sin(ang(i)) * (r || R) * v / 100];
      const poly = a => a.map((v, i) => pt(i, v).map(x => x.toFixed(1)).join(',')).join(' ');
      const foc = opts.focus, isF = i => !foc || foc.indexOf(i) >= 0;
      const g = [];
      g.push(s('defs', {}, s('pattern', { id: 'radar-hatch', width: 5, height: 5, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' },
        s('line', { x1: 0, y1: 0, x2: 0, y2: 5, stroke: '#2F55A4', 'stroke-width': 1.4, 'stroke-opacity': .5 }))));
      [100, 75, 50, 25].forEach(r => g.push(s('polygon', { points: poly(new Array(n).fill(r)), fill: 'none', stroke: r === 50 ? '#8A8274' : '#E2DACA', 'stroke-width': 1, 'stroke-dasharray': r === 50 ? '3 3' : null })));
      for (let i = 0; i < n; i++) { const [x, y] = pt(i, 100); g.push(s('line', { x1: 0, y1: 0, x2: x, y2: y, stroke: foc && isF(i) ? '#1D1F24' : '#E2DACA', 'stroke-width': foc && isF(i) ? 1.5 : 1 })); }
      if (opts.copy) g.push(s('polygon', { points: poly(opts.copy), fill: 'none', stroke: '#B3402B', 'stroke-width': 1.6, 'stroke-dasharray': '5 3', 'stroke-linejoin': 'round' }));
      g.push(s('polygon', { points: poly(vals), fill: 'url(#radar-hatch)', stroke: '#2F55A4', 'stroke-width': 2, 'stroke-linejoin': 'round' }));
      vals.forEach((v, i) => { const [x, y] = pt(i, v); g.push(s('circle', { cx: x, cy: y, r: 3.2, fill: '#2F55A4' })); });
      (opts.goals || []).forEach(gl => {
        const a = ang(gl.i), [x, y] = pt(gl.i, gl.min), dx = -Math.sin(a) * 7, dy = Math.cos(a) * 7;
        g.push(s('line', { x1: x - dx, y1: y - dy, x2: x + dx, y2: y + dy, stroke: gl.met ? '#2F55A4' : '#B3402B', 'stroke-width': 3 }));
      });
      opts.labels.forEach((l, i) => {
        const [x, y] = pt(i, 100, LR), c = Math.cos(ang(i)), sn = Math.sin(ang(i));
        const anchor = Math.abs(c) < .2 ? 'middle' : c > 0 ? 'start' : 'end';
        const y0 = sn < -.5 ? y - 14 : sn > .5 ? y + 4 : y - 4;
        const v = opts.scores[i];
        g.push(s('text', { x, y: y0, 'text-anchor': anchor, style: "font:500 13px 'Spectral', Georgia, serif;fill:" + (isF(i) ? '#1D1F24' : '#B4AC9C') }, l,
          s('tspan', { x, dy: 14, style: "font:500 11.5px 'DM Mono', monospace;fill:" + (v < 40 ? '#B3402B' : v < 70 ? '#1D1F24' : '#2F55A4') }, String(v))));
      });
      const svg = s('svg', { viewBox: '-200 -162 432 324', role: 'img', 'aria-label': 'Radar chart of the seven indicators: ' + opts.labels.map((l, i) => l + ' ' + opts.scores[i]).join(', '), style: 'width:100%;display:block;overflow:visible' }, g);
      E.clear(container).appendChild(svg);
    };
    cancelAnimationFrame(st.raf);
    const from = st.cur.slice();
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || from.join() === target.join()) { st.cur = target; draw(target); return; }
    // Time the animation from its first frame. A frame's timestamp can be earlier than a performance.now() read before
    // it; a negative k would push the shape away from its target, and quick changes would compound that.
    let t0 = -1;
    const step = now => {
      if (t0 < 0) t0 = now;
      const k = Math.min(1, Math.max(0, (now - t0) / 450)), e = 1 - Math.pow(1 - k, 3);
      st.cur = from.map((f, i) => f + (target[i] - f) * e);
      draw(st.cur);
      if (k < 1) st.raf = requestAnimationFrame(step); else st.cur = target;
    };
    st.raf = requestAnimationFrame(step);
  }

  /** Policy space: one dot per distinct (x, y) score pair; dark dots sit on the trade-off frontier. */
  function scatter(container, p) {
    const W = 480, H = 372, L = 44, Rm = 14, T = 12, B = 46, iw = W - L - Rm, ih = H - T - B;
    const X = v => L + v / 100 * iw, Y = v => T + (1 - v / 100) * ih;
    const g = [];
    if (p.target) g.push(s('rect', { x: X(p.target.x), y: Y(100), width: X(100) - X(p.target.x), height: Y(p.target.y) - Y(100), fill: '#F7EAE5', stroke: '#B3402B', 'stroke-dasharray': '4 3' }));
    [0, 25, 50, 75, 100].forEach(v => {
      const mid = v === 50, st = mid ? '#B4AC9C' : '#EDE7DA', da = mid ? '3 3' : null;
      g.push(s('line', { x1: X(v), y1: Y(0), x2: X(v), y2: Y(100), stroke: st, 'stroke-dasharray': da }));
      g.push(s('line', { x1: X(0), y1: Y(v), x2: X(100), y2: Y(v), stroke: st, 'stroke-dasharray': da }));
      g.push(s('text', { x: X(v), y: Y(0) + 17, 'text-anchor': 'middle', style: "font:400 10.5px 'DM Mono', monospace;fill:#6B6458" }, String(v)));
      g.push(s('text', { x: X(0) - 8, y: Y(v) + 3.5, 'text-anchor': 'end', style: "font:400 10.5px 'DM Mono', monospace;fill:#6B6458" }, String(v)));
    });
    if (p.target) g.push(s('text', { x: X(100) - 6, y: Y(100) + 14, 'text-anchor': 'end', style: "font:500 10px 'DM Mono', monospace;letter-spacing:.1em;fill:#B3402B" }, 'BRIEF TARGET'));
    const fr = p.pts.filter(q => q.f).sort((a, b) => a.x - b.x);
    if (fr.length) {
      let d = 'M' + X(0) + ' ' + Y(fr[0].y);
      fr.forEach((q, i) => { d += ' H' + X(q.x); if (fr[i + 1]) d += ' V' + Y(fr[i + 1].y); });
      d += ' V' + Y(0);
      g.push(s('path', { d, fill: 'none', stroke: '#1D1F24', 'stroke-width': 1, 'stroke-opacity': .5 }));
    }
    p.pts.forEach(q => g.push(s('circle', { cx: X(q.x), cy: Y(q.y), r: (2.4 + Math.min(5, Math.sqrt(q.n) * .5)).toFixed(2), fill: q.f ? '#1D1F24' : '#8A8274', 'fill-opacity': q.f ? .85 : .32 })));
    if (p.copy) g.push(s('circle', { cx: X(p.copy.x), cy: Y(p.copy.y), r: 10, fill: 'none', stroke: '#B3402B', 'stroke-width': 2, 'stroke-dasharray': '3 2' }));
    const cx = X(p.cur.x), cy = Y(p.cur.y);
    g.push(s('line', { x1: X(0), y1: cy, x2: cx, y2: cy, stroke: '#2F55A4', 'stroke-dasharray': '2 3' }));
    g.push(s('line', { x1: cx, y1: Y(0), x2: cx, y2: cy, stroke: '#2F55A4', 'stroke-dasharray': '2 3' }));
    g.push(s('circle', { cx, cy, r: 9, fill: 'rgba(47,85,164,.14)', stroke: '#2F55A4', 'stroke-width': 2.5 }));
    p.pts.forEach(q => {
      const hit = s('circle', { cx: X(q.x), cy: Y(q.y), r: 8, fill: 'transparent', style: 'cursor:pointer' },
        s('title', {}, p.xl + ' ' + q.x + ' · ' + p.yl + ' ' + q.y + ' · ' + q.n + (q.n === 1 ? ' policy' : ' policies')));
      hit.addEventListener('click', () => p.onPick(q));
      g.push(hit);
    });
    g.push(s('text', { x: L + iw / 2, y: H - 6, 'text-anchor': 'middle', style: "font:500 11px 'DM Mono', monospace;letter-spacing:.12em;fill:#1D1F24" }, p.xl.toUpperCase() + ' →'));
    g.push(s('text', { x: 12, y: T + ih / 2, 'text-anchor': 'middle', transform: 'rotate(-90 12 ' + (T + ih / 2) + ')', style: "font:500 11px 'DM Mono', monospace;letter-spacing:.12em;fill:#1D1F24" }, p.yl.toUpperCase() + ' →'));
    E.clear(container).appendChild(s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'Policy space: ' + p.xl + ' against ' + p.yl, style: 'width:100%;display:block' }, g));
  }

  E.charts = { radar, scatter, h };
})();
