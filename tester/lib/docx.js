/**
 * tester/lib/docx.js — reads a .docx in the browser, with no libraries.
 *   unzip(bytes)        -> { 'word/document.xml': Uint8Array, ... }   (stored and deflate entries)
 *   readBlocks(bytes)   -> [{ t:'h', level, text } | { t:'p', text } | { t:'li', text } | { t:'code', text } | { t:'table', rows }]
 * A table is rows of cells; a cell is the list of its non-empty paragraph texts.
 * Deflate uses DecompressionStream('deflate-raw') (Chrome/Edge 113+, Firefox 113+, Safari 16.4+).
 */
(function () {
  'use strict';
  const T = (window.Tester = window.Tester || {});

  async function inflateRaw(data) {
    if (typeof DecompressionStream === 'undefined') throw new Error('This browser cannot unzip .docx files (no DecompressionStream). Use a current Chrome, Edge, Firefox or Safari.');
    const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }

  /** Minimal ZIP reader: walks the central directory, then each local header. */
  async function unzip(bytes) {
    const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    let eocd = -1;
    for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('Not a .docx (zip) file: no end-of-directory record.');
    const count = dv.getUint16(eocd + 10, true);
    let p = dv.getUint32(eocd + 16, true);
    const out = {};
    const dec = new TextDecoder();
    for (let n = 0; n < count; n++) {
      if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('Corrupt zip central directory.');
      const method = dv.getUint16(p + 10, true);
      const csize = dv.getUint32(p + 20, true);
      const nlen = dv.getUint16(p + 28, true), xlen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true);
      const lho = dv.getUint32(p + 42, true);
      const name = dec.decode(u8.subarray(p + 46, p + 46 + nlen));
      p += 46 + nlen + xlen + clen;
      const lnlen = dv.getUint16(lho + 26, true), lxlen = dv.getUint16(lho + 28, true);
      const start = lho + 30 + lnlen + lxlen;
      const raw = u8.subarray(start, start + csize);
      if (method === 0) out[name] = raw;
      else if (method === 8) out[name] = await inflateRaw(raw);
      // other methods are not used by Word; skip them
    }
    return out;
  }

  const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const kids = (el, name) => Array.from(el.childNodes).filter(n => n.nodeType === 1 && n.localName === name && n.namespaceURI === W);
  const kid = (el, name) => kids(el, name)[0] || null;

  function paraText(p) {
    let s = '';
    (function walk(n) {
      for (const c of Array.from(n.childNodes)) {
        if (c.nodeType !== 1) continue;
        if (c.namespaceURI === W && c.localName === 't') s += c.textContent;
        else if (c.namespaceURI === W && c.localName === 'tab') s += '\t';
        else if (c.namespaceURI === W && (c.localName === 'br' || c.localName === 'cr')) s += '\n';
        else walk(c);
      }
    })(p);
    return s;
  }

  function cellParas(tc) {
    const out = [];
    for (const p of Array.from(tc.getElementsByTagNameNS(W, 'p'))) {
      const t = paraText(p).trim();
      if (t) out.push(t);
    }
    return out;
  }

  /** The document body as a flat list of blocks, in order. */
  async function readBlocks(bytes) {
    const files = await unzip(bytes);
    const xml = files['word/document.xml'];
    if (!xml) throw new Error('word/document.xml is missing: this is not a Word document.');
    const doc = new DOMParser().parseFromString(new TextDecoder().decode(xml), 'application/xml');
    const body = doc.getElementsByTagNameNS(W, 'body')[0];
    const blocks = [];
    (function walk(node) {
      for (const el of Array.from(node.childNodes)) {
        if (el.nodeType !== 1 || el.namespaceURI !== W) continue;
        if (el.localName === 'p') {
          const text = paraText(el).trim();
          if (!text) continue;
          const ppr = kid(el, 'pPr');
          const st = ppr && kid(ppr, 'pStyle');
          const style = st ? st.getAttributeNS(W, 'val') || '' : '';
          const isList = !!(ppr && kid(ppr, 'numPr'));
          const shaded = !!(ppr && kid(ppr, 'shd'));
          const m = /^Heading(\d)$/i.exec(style);
          if (m) blocks.push({ t: 'h', level: +m[1], text });
          else if (isList) blocks.push({ t: 'li', text });
          else if (shaded) blocks.push({ t: 'code', text });
          else blocks.push({ t: 'p', text });
        } else if (el.localName === 'tbl') {
          blocks.push({ t: 'table', rows: kids(el, 'tr').map(tr => kids(tr, 'tc').map(cellParas)) });
        } else if (el.localName === 'sdt') {
          const c = kid(el, 'sdtContent');
          if (c) walk(c);
        }
      }
    })(body);
    return blocks;
  }

  function base64ToBytes(b64) {
    const bin = atob(b64);
    const u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    return u8;
  }
  function bytesToBase64(u8) {
    let bin = '';
    for (let i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    return btoa(bin);
  }

  T.docx = { unzip, readBlocks, base64ToBytes, bytesToBase64 };
})();
