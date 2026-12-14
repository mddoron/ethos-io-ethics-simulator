/**
 * tester/lib/harness.js — loads the site under test into frames the tests can read and click.
 *
 *   sandbox()        the site's data and engine scripts in a blank frame (works from file:// too)
 *   page(path, opt)  a real page (index.html, simulator.html#p=…) in a frame; needs http(s):// because
 *                    browsers block reading file:// frames. Throws Skip when it can't be read.
 *   pageErrors(path) loads a page with error hooks installed before its scripts run (http only)
 *
 * The site folder is a lever (Target site), default ../ (the v1.0 release at the repository root).
 */
(function () {
  'use strict';
  const T = (window.Tester = window.Tester || {});

  class Skip extends Error {}
  T.Skip = Skip;

  const H = { site: '../', show: false };
  const host = () => document.getElementById('frames');
  const siteUrl = p => new URL(H.site.replace(/\/?$/, '/') + p, location.href).href;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  async function until(fn, ms, what) {
    const end = Date.now() + (ms || 8000);
    for (;;) {
      let v; try { v = fn(); } catch (e) { v = null; }
      if (v) return v;
      if (Date.now() > end) throw new Error('Timed out waiting for ' + (what || 'the page'));
      await wait(30);
    }
  }
  function frame(width, height) {
    const f = document.createElement('iframe');
    f.className = 'test-frame';
    f.style.width = (width || 1366) + 'px';
    f.style.height = (height || 900) + 'px';
    host().appendChild(f);
    return f;
  }
  const canRead = f => { try { return !!f.contentWindow.document && f.contentWindow.location.href !== 'about:blank'; } catch (e) { return false; } };
  function loaded(f) { return new Promise((res, rej) => { f.addEventListener('load', () => res(), { once: true }); f.addEventListener('error', rej, { once: true }); }); }

  const SCRIPTS = ['js/model-data.js', 'js/content-data.js', 'js/site.js', 'js/engine.js', 'js/explain.js'];
  let SANDBOX = null;
  /** A frame with the site's data, helpers, engine and explanations loaded, and no page markup (TC-10). */
  async function sandbox(fresh) {
    if (SANDBOX && !fresh) return SANDBOX;
    const f = frame(800, 200);
    const base = new URL(H.site.replace(/\/?$/, '/'), location.href).href;
    const errs = [];
    f.srcdoc = '<!doctype html><html><head><meta charset="utf-8"><base href="' + base + '"><script>window.__errs=[];window.addEventListener("error",function(e){window.__errs.push((e.message||"resource failed: "+((e.target&&(e.target.src||e.target.href))||""))+"")},true);<\/script></head><body>' +
      SCRIPTS.map(s => '<script src="' + s + '"><\/script>').join('') + '</body></html>';
    await loaded(f);
    const w = f.contentWindow;
    if (!w.ETHOS_MODEL || !w.Ethos || !w.Ethos.engine) throw new Error('The site scripts did not load from ' + base + ' (' + (w.__errs || errs).join('; ') + ')');
    SANDBOX = { win: w, frame: f, M: w.ETHOS_MODEL, C: w.ETHOS_CONTENT, E: w.Ethos, eng: w.Ethos.engine, ex: w.Ethos.explain, errors: w.__errs };
    return SANDBOX;
  }

  /** Load a real page. opt: { width, height, keep } */
  async function page(path, opt) {
    opt = opt || {};
    const f = frame(opt.width, opt.height);
    if (H.show) f.classList.add('shown');
    f.src = siteUrl(path);
    await loaded(f);
    if (!canRead(f)) { f.remove(); throw new Skip('The browser blocks reading pages opened from file://. Serve the folder over http (see README) to run the page tests.'); }
    const win = f.contentWindow, doc = win.document;
    await until(() => doc.readyState === 'complete' && doc.getElementById('app') && doc.getElementById('app').children.length > 0, 8000, path + ' to build its content');
    await wait(20);
    return { win, doc, frame: f, $: s => doc.querySelector(s), $$: s => Array.from(doc.querySelectorAll(s)), close: () => f.remove() };
  }

  /** Load a page with error hooks that run before any of its scripts (fetches the HTML; http only). */
  async function pageErrors(path) {
    if (location.protocol === 'file:') throw new Skip('Needs http(s):// to read the page source.');
    const url = siteUrl(path);
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) return { status: res.status, errors: ['HTTP ' + res.status + ' for ' + url] };
    let html = await res.text();
    const hook = '<base href="' + url + '"><script>window.__errs=[];(function(){var ce=console.error;console.error=function(){window.__errs.push("console.error: "+Array.prototype.join.call(arguments," "));return ce.apply(console,arguments)};' +
      'window.addEventListener("error",function(e){if(e.message)window.__errs.push("uncaught: "+e.message);else if(e.target&&e.target!==window)window.__errs.push("failed to load: "+(e.target.src||e.target.href||e.target.tagName))},true);' +
      'window.addEventListener("unhandledrejection",function(e){window.__errs.push("unhandled rejection: "+(e.reason&&e.reason.message||e.reason))})})();<\/script>';
    html = html.replace(/<head[^>]*>/i, m => m + hook);
    const f = frame();
    f.srcdoc = html;
    await loaded(f);
    const w = f.contentWindow;
    await until(() => w.document.getElementById('app') && w.document.getElementById('app').children.length > 0, 8000, path).catch(() => {});
    await wait(300);
    const out = { status: res.status, errors: (w.__errs || []).slice(), built: !!(w.document.getElementById('app') && w.document.getElementById('app').children.length), win: w, doc: w.document };
    f.remove();
    return out;
  }

  function clear() { host().innerHTML = ''; SANDBOX = null; }
  /** Close every page frame a case opened, keeping the shared sandbox. */
  function closePages() { Array.from(host().children).forEach(f => { if (!SANDBOX || f !== SANDBOX.frame) f.remove(); }); }

  // ---------- DOM helpers for tests ----------
  /** Visible-ish text: a <br> counts as a space, as a reader sees it. */
  const brText = el => { if (!el.querySelector || !el.querySelector('br')) return el.textContent; const c = el.cloneNode(true); c.querySelectorAll('br').forEach(b => b.replaceWith(' ')); return c.textContent; };
  const text = el => (el ? String(brText(el)).replace(/[   ]/g, ' ').replace(/\s+/g, ' ').trim() : '');
  /** Click like a user: mouse events plus the element's default action (radios change, links navigate). */
  function click(el) {
    if (!el) throw new Error('Nothing to click');
    const w = el.ownerDocument.defaultView;
    ['pointerdown', 'mousedown', 'pointerup', 'mouseup'].forEach(t => el.dispatchEvent(new w.MouseEvent(t, { bubbles: true, cancelable: true, view: w })));
    el.click();
  }
  function key(el, k) {
    const w = el.ownerDocument.defaultView;
    el.dispatchEvent(new w.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
  }
  /** Is the element rendered (not hidden by itself or an ancestor)? */
  function visible(el) {
    if (!el) return false;
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) if (n.hidden) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 || r.height > 0;
  }
  /** Accessible name, roughly as a screen reader computes it. */
  function accName(el) {
    const d = el.ownerDocument;
    if (el.getAttribute('aria-label')) return el.getAttribute('aria-label');
    if (el.getAttribute('aria-labelledby')) return el.getAttribute('aria-labelledby').split(/\s+/).map(id => text(d.getElementById(id))).join(' ');
    if (el.id) { const l = d.querySelector('label[for="' + el.id + '"]'); if (l) return text(l); }
    const wrap = el.closest('label'); if (wrap) return text(wrap);
    if (el.title) return el.title;
    return text(el);
  }

  T.harness = { H, Skip, sandbox, page, pageErrors, clear, closePages, wait, until, text, click, key, visible, accName, siteUrl };
})();
