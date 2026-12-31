// Reading faults found on a 451-page bundle (25 December 2026): 139 pages of typed text
// lost words, and pictures on typed pages were never read. Every document here is invented.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
globalThis.PDFLib = require(path.join(ROOT, 'vendor/pdf-lib.min.js'));
const engine = require(path.join(ROOT, 'forensic-engine-page.js'));
const { PDFDocument, PDFName, PDFRawStream } = globalThis.PDFLib;

let PASS = 0, FAIL = 0;
const ok = (c, m) => { if (c) PASS++; else { FAIL++; console.log('  FAIL: ' + m); } };
const bytes = (s) => Uint8Array.from(s, (c) => c.charCodeAt(0));

// A page whose content stream is exactly `content` (Latin-1).
function addPage(doc, content, resources, box) {
  const page = doc.addPage(box || [600, 800]);
  const font = doc.context.register(doc.context.obj({ Type: 'Font', Subtype: 'Type1', BaseFont: 'Helvetica', Encoding: 'WinAnsiEncoding' }));
  page.node.set(PDFName.of('Resources'), doc.context.obj(Object.assign({ Font: { F1: font } }, resources || {})));
  page.node.set(PDFName.of('Contents'), doc.context.register(PDFRawStream.of(doc.context.obj({}), bytes(content))));
  return page;
}
async function read(content, make) {
  const doc = await PDFDocument.create();
  addPage(doc, content, make ? make(doc) : null);
  const out = await doc.save({ useObjectStreams: false });
  const texts = await engine.extractPageText(out, 0, await PDFDocument.load(out));
  return { text: texts.join(' ').replace(/\s+/g, ' ').trim(), texts };
}
const T = (body) => 'BT /F1 12 Tf 1 0 0 1 50 700 Tm ' + body + ' ET';

{
  const r = await read(T('(The boat left the \\\nharbour on Friday) Tj'));
  ok(r.text === 'The boat left the harbour on Friday', 'a string broken over two lines keeps every word: ' + r.text);
  const c = await read(T('(The invoice \\(paid\\) and (the (second) copy) agree) Tj'));
  ok(c.text === 'The invoice (paid) and (the (second) copy) agree', 'brackets inside a string do not end it: ' + c.text);
  const a = await read(T('[(Goods (three crates) were )-20(returned)] TJ'));
  ok(a.text === 'Goods (three crates) were returned', 'the same inside a TJ array: ' + a.text);
  const q = await read(T('(It wasn\x92t \x93agreed\x94 \x96 ever) Tj'));
  ok(q.text === 'It wasn\u2019t \u201Cagreed\u201D \u2013 ever', 'curly quotes and dashes of a WinAnsi font are kept: ' + q.text);
}
{ // A font whose map turns the codes 0x0C and 0x08 into an apostrophe and a ligature.
  const map = 'begincmap 1 begincodespacerange <00> <FF> endcodespacerange 2 beginbfchar <0C> <0027> <08> <FB01> endbfchar 1 beginbfrange <41> <7A> <0041> endbfrange endcmap';
  const r = await read(T('/F2 12 Tf (don\\ft) Tj 1 0 0 1 50 650 Tm (\\bnal) Tj'), (doc) => {
    const cm = doc.context.register(PDFRawStream.of(doc.context.obj({}), bytes(map)));
    const f2 = doc.context.register(doc.context.obj({ Type: 'Font', Subtype: 'TrueType', BaseFont: 'Invented', ToUnicode: cm }));
    return { Font: { F2: f2, F1: f2 } };
  });
  ok(/don't/.test(r.text), 'the escape \\f is a code the font names, here an apostrophe: ' + r.text);
  ok(/\bfinal\b/.test(r.text), 'the ligature fi is read as two letters: ' + r.text);
}
{ // Codes of two bytes, drawn as a literal string.
  const map = 'begincmap 1 begincodespacerange <0000> <FFFF> endcodespacerange 2 beginbfchar <0190> <004E> <0128> <006F> endbfchar endcmap';
  const r = await read(T('/F2 12 Tf (\\001\x90\\001\\050) Tj'), (doc) => {
    const cm = doc.context.register(PDFRawStream.of(doc.context.obj({}), bytes(map)));
    const kid = doc.context.register(doc.context.obj({ Type: 'Font', Subtype: 'CIDFontType2', BaseFont: 'Invented' }));
    const f2 = doc.context.register(doc.context.obj({ Type: 'Font', Subtype: 'Type0', BaseFont: 'Invented', Encoding: 'Identity-H', DescendantFonts: [kid], ToUnicode: cm }));
    return { Font: { F2: f2, F1: f2 } };
  });
  ok(r.text === 'No', 'a literal string of two-byte codes is read through the font map: ' + r.text);
  const l = await read(T('(Caf\xE9 Mu\xF1oz) Tj'));
  ok(l.text === 'Caf\u00E9 Mu\u00F1oz', 'accented letters stored as single bytes are kept: ' + l.text);
}
{ // Text inside a form drawn on the page: read where it is drawn, and only when drawn.
  const form = (doc, s) => doc.context.register(PDFRawStream.of(doc.context.obj({ Type: 'XObject', Subtype: 'Form', BBox: [0, 0, 400, 100] }), bytes(s)));
  const r = await read(T('(Before the stamp.) Tj') + ' /Fm1 Do ' + 'BT /F1 12 Tf 1 0 0 1 50 300 Tm (After the stamp.) Tj ET', (doc) => ({
    XObject: { Fm1: form(doc, 'BT /F1 10 Tf 1 0 0 1 50 500 Tm (Signed electronically by A Sample) Tj ET'), Fm2: form(doc, 'BT /F1 10 Tf (never drawn) Tj ET') } }));
  ok(/Before the stamp\..*Signed electronically by A Sample.*After the stamp\./.test(r.text), 'a stamp drawn as a form is read in its place: ' + r.text);
  ok(!/never drawn/.test(r.text), 'a form that the page never draws adds nothing');
  const loop = await read('/Fm1 Do ' + T('(Still read.) Tj'), (doc) => {
    const ref = doc.context.nextRef();
    doc.context.assign(ref, PDFRawStream.of(doc.context.obj({ Type: 'XObject', Subtype: 'Form', BBox: [0, 0, 9, 9], Resources: { XObject: { Fm1: ref } } }), bytes('/Fm1 Do')));
    return { XObject: { Fm1: ref } };
  });
  ok(/Still read\./.test(loop.text), 'a form that draws itself cannot hang the reader');
}

// ---- which pictures are worth reading ----
{
  const pic = (id, w, h) => ({ id, w, h });
  const drawn = { 1: [pic('a', 500, 1100), pic('logo', 300, 300)], 2: [pic('b', 80, 900), pic('logo', 300, 300)], 3: [pic('c', 120, 130), pic('logo', 300, 300)], 4: [pic('d', 220, 300), pic('d', 220, 300), pic('logo', 300, 300)] };
  const kept = engine.voEvidencePictures(drawn, 4);
  ok(JSON.stringify(Object.keys(kept)) === '["1","4"]' && kept[1].length === 1 && kept[4].length === 1, 'a logo on every page, a sliver and an icon are left out; a picture drawn twice counts once: ' + JSON.stringify(kept));
  const r = await read('q 200 0 0 400 50 50 cm /Im1 Do Q ' + T('(Beside a picture.) Tj'), (doc) => ({ XObject: { Im1: doc.context.register(PDFRawStream.of(doc.context.obj({ Type: 'XObject', Subtype: 'Image', Width: 508, Height: 3628 }), bytes('x'))) } }));
  ok(r.texts.voPictures && r.texts.voPictures.length === 1 && r.texts.voPictures[0].h === 3628, 'the reader names the pictures a page draws');
}

// ---- words from a picture are used, and known as OCR ----
{
  const pages = ['Typed: the order was for 40 crates.' + ' [OCR of a picture on this page] ' + 'Please deliver 65 crates on Monday', 'Typed: the order was for 65 crates.'];
  const pictureText = { 1: 'Please deliver 65 crates on Monday' };
  const make = (quote, loc) => ({ type: 'CT01', severity: 5, location: loc, evidence: '"' + quote + '"' });
  const fromPicture = make('Please deliver 65 crates on Monday', 'p. 1'), typed = make('the order was for 40 crates', 'p. 1'), both = { type: 'CT01', severity: 5, location: 'p. 1 and p. 2', evidence: '"Please deliver 65 crates" against "the order was for 65 crates"' };
  engine.voCapOcrFormatFindings([fromPicture, typed, both], [], pictureText, pages);
  ok(fromPicture.ocrAnchored && fromPicture.severity === 3 && fromPicture.picturePages[0] === 1, 'a finding that quotes only the picture is held until a person has looked');
  ok(!typed.ocrAnchored && typed.severity === 5 && !typed.picturePages, 'a finding on the typed words of the same page keeps its weight');
  ok(both.severity === 5 && !both.ocrAnchored && both.picturePages.join() === '1', 'one side from a picture is disclosed and the typed side keeps the weight');
  const gaps = engine.voBuildExtractionGaps({ unreadPages: { noText: [3], pictures: [3, 7, 5] }, textBlocks: pages });
  const g = gaps.filter((x) => x.kind === 'UNREAD_PICTURE');
  ok(g.length === 1 && g[0].pages.join() === '5,7' && g[0].finding === false, 'a picture that could not be read is named for a person, once: ' + JSON.stringify(g));
}

// ---- the engine hands the pictures to the host and uses what comes back ----
{
  const doc = await PDFDocument.create();
  const image = (d) => ({ XObject: { Im1: d.context.register(PDFRawStream.of(d.context.obj({ Type: 'XObject', Subtype: 'Image', Width: 500, Height: 900 }), bytes('x'))) } });
  addPage(doc, 'q 200 0 0 400 50 50 cm /Im1 Do Q ' + T('(The parties met on 3 March 2024 and discussed the delivery of forty crates to the warehouse.) Tj'), image(doc));
  addPage(doc, T('(The second page records the same meeting and carries no picture at all, only typed words.) Tj'));
  const out = await doc.save({ useObjectStreams: false });
  let asked = null;
  globalThis.voOcrRescuePages = async (_b, blocks, _p, info) => { asked = info; return { textBlocks: blocks, note: '', ocrPages: [], ocrConfidence: {}, noTextPages: [], unreadPages: { capped: [], noText: [], renderFailed: [], timedOut: [], pictures: [2] }, pictureText: { 1: 'Harbour gate closes at noon' }, picturesOnly: true }; };
  try {
    const r = await engine.runForensicEngine(out, await PDFDocument.load(out), null, {});
    ok(asked && asked.pictures && asked.pictures[1] && !asked.pictures[2], 'the host is told which page holds a picture');
    ok((r.extractionGaps || []).some((g) => g.kind === 'UNREAD_PICTURE' && g.pages.join() === '2'), 'the result carries the unread picture');
    ok(!(r.ocrPages || []).length, 'a page of typed text is not called an OCR page');
  } finally { delete globalThis.voOcrRescuePages; }
}

// ---- the host's reader ----
{
  const html = fs.readFileSync(path.join(ROOT, 'seal-document.html'), 'utf8');
  const start = html.indexOf('var VO_OCR_MAX_PAGES'), at = html.indexOf('async function voOcrRescuePages');
  const src = html.slice(start, html.indexOf('\n}\n', at) + 3);
  const OPS = { save: 1, restore: 2, transform: 3, paintFormXObjectBegin: 4, paintFormXObjectEnd: 5, paintImageXObject: 6, paintImageMaskXObject: 7 };
  const word = (t, c) => ({ text: t, confidence: c });
  const clear = { text: 'Please deliver the crates on Monday morning', words: 'Please deliver the crates on Monday morning'.split(' ').map((w) => word(w, 90)) };
  const noise = { text: 'Rees Lone wsl pu CHL ein sr Vv', words: 'Reesx Lonex wslx pux CHLx einx srx Vvx'.split(' ').map((w) => word(w, 30)) };
  const wholePicture = { text: Array(60).fill('whole').join(' '), words: Array(60).fill(word('whole', 95)) };
  // pages: { n: { w, h, m, says } } — the picture each page draws.
  const seenSizes = [];
  const run = async (blocks, pages, info, wrap) => {
    const drawn = []; seenSizes.length = 0;
    const pdfjsLib = { OPS, GlobalWorkerOptions: {}, getDocument: () => ({ promise: Promise.resolve({ destroy: async () => {}, getPage: async (n) => ({
      cleanup() {},
      getViewport: ({ scale }) => ({ width: 600 * scale, height: 800 * scale, transform: [scale, 0, 0, -scale, 0, 800 * scale] }),
      render: (o) => { o.canvasContext.canvas.says = pages[n].page || { text: '' }; return { promise: Promise.resolve() }; },
      getOperatorList: async () => ({ fnArray: [1, 3, pages[n].mask ? 7 : 6, 2], argsArray: [null, pages[n].m, pages[n].mask ? [{ data: 'mask_img' + n, width: pages[n].w, height: pages[n].h, count: 1 }] : ['img' + n, pages[n].w, pages[n].h], null] }),
      objs: { get: (id, cb) => cb({ width: pages[n].w, height: pages[n].h, bitmap: pages[n].says }) } }) }) }) };
    // says.lines: [{ t, y }] in the picture's own pixels; the reader sees the ones this drawing holds.
    const Tesseract = { createWorker: async () => ({ recognize: async (c) => {
      if (!c.says || !c.says.lines) return { data: c.says };
      seenSizes.push([c.width, c.height]);
      const k = c.t[3], words = [];
      c.says.lines.forEach((l) => { const y = l.y * k + c.t[5]; if (y >= 0 && y + 20 * k <= c.height) l.t.split(' ').forEach((w) => words.push({ text: w, confidence: l.c || 92, bbox: { y0: y, y1: y + 20 * k } })); });
      return { data: { words, text: words.map((w) => w.text).join(' '), confidence: 90 } };
    }, terminate: async () => {} }) };
    const document = { createElement: () => { const c = {}; c.getContext = () => ({ canvas: c, fillRect() {}, setTransform(...t) { c.t = t; }, drawImage(img) { c.says = img.says || img; drawn.push(c); c.size = [c.width, c.height]; } }); return c; } };
    const fn = new Function('document', 'updateStep', 'pdfjsLib', 'Tesseract', 'window', 'navigator', '_voRunEvidenceSnapshot', '"use strict";' + src + '\nreturn voOcrRescuePages;');
    const res = await fn(document, () => {}, pdfjsLib, Tesseract, wrap || {}, { hardwareConcurrency: 4 }, null)(new Uint8Array([1]), blocks, () => {}, { pictures: info });
    return { res, drawn };
  };
  const typed = 'Typed words '.repeat(1) + Array.from({ length: 60 }, (_, i) => 'word' + i).join(' ');
  const onPage = [200, 0, 0, 400, 50, 100], tall = [200, 0, 0, 1400, 50, -900];
  {
    const { res, drawn } = await run([typed, typed + ' two', typed + ' three'], { 1: { w: 200, h: 400, m: onPage, says: clear }, 2: { w: 220, h: 300, m: onPage, says: noise }, 3: { w: 1, h: 1, m: onPage } }, { 1: [{ w: 200, h: 400 }], 2: [{ w: 220, h: 300 }] });
    ok(res.pictureText[1] === clear.text && !res.pictureText[2], 'a clear picture is read; noise is never passed on as words');
    ok(res.unreadPages.pictures.join() === '2' && res.unreadPages.picturesRead.join() === '1', 'the picture that could not be read is named');
    ok(res.picturesOnly && res.textBlocks[0] === typed && !res.ocrPages.length, 'the typed text is untouched and the page is not an OCR page');
    ok(/picture on 1 page\(s\) of typed text could not be read reliably/.test(res.note), 'the note says so: ' + res.note);
    ok(drawn.some((c) => c.size.join() === '600,1200'), 'a small picture is enlarged three times: ' + JSON.stringify(drawn.map((c) => c.size)));
    ok(drawn.every((c) => c.t[0] > 0 && c.t[3] > 0), 'an upright picture is drawn upright');
  }
  {
    const { res } = await run([typed, typed + ' two'], { 1: { w: 200, h: 400, m: onPage, says: clear, mask: true }, 2: { w: 1, h: 1, m: onPage } }, { 1: [{ w: 200, h: 400 }] });
    ok(res.pictureText[1] === clear.text && !res.unreadPages.pictures, 'a picture stored as a one-bit mask is read like any other');
  }
  {
    const lineList = Array.from({ length: 80 }, (_, i) => ({ t: 'message' + String.fromCharCode(97 + i % 26) + String.fromCharCode(97 + Math.floor(i / 26)) + ' was delivered', y: 20 + i * 45 }));
    const long = { lines: lineList }, all = lineList.map((l) => l.t).join(' ');
    const { res } = await run([typed, '', typed + ' three'], { 2: { w: 508, h: 3628, m: tall, says: long, page: { text: 'messageaa was delivered messageba was delivered messageca was delivered', confidence: 90 } } }, { 2: [{ w: 508, h: 3628 }] });
    ok(res.textBlocks[1] === '[OCR] messageaa was delivered messageba was delivered messageca was delivered ' + all && res.ocrPages.join() === '2', 'a screenshot taller than its page is read to its end, in parts, with no line lost or read twice');
    ok(seenSizes.length > 1 && seenSizes.every(([w, h]) => w === 1016 && h <= w * 1.7), 'each part keeps the picture\'s own size: ' + JSON.stringify(seenSizes));
    // Drawn whole on its page, but 73 points wide: the page is read far below the picture's own size.
    const thin = [73, 0, 0, 521, 50, 100], says = { lines: lineList.concat([]).map((l, i) => i > 30 && i < 40 ? { ...l, c: 20 } : l) };
    const small = await run([typed, '', typed + ' three'], { 2: { w: 508, h: 3628, m: thin, says, page: { text: 'Exhibit twelve follows underneath this heading rn1 lII wsl', confidence: 40 } } }, { 2: [{ w: 508, h: 3628 }] });
    const got = small.res.textBlocks[1];
    ok(/^\[OCR\] Exhibit twelve follows/.test(got) && got.includes(lineList[0].t) && got.includes(lineList[79].t), 'a screenshot drawn small is read at its own size, and the words beside it are kept');
    const typedPage = await run([typed, typed + ' two'], { 1: { w: 508, h: 3628, m: thin, says }, 2: { w: 1, h: 1, m: onPage } }, { 1: [{ w: 508, h: 3628 }] });
    ok(typedPage.res.pictureText[1].includes(lineList[0].t) && typedPage.res.pictureText[1].includes(lineList[79].t), 'one part that cannot be read does not cost the reader the others');
    const inside = await run([typed, '', typed + ' three'], { 2: { w: 508, h: 900, m: onPage, says: wholePicture, page: { text: 'the page as it was read before this change, whole', confidence: 90 } } }, { 2: [{ w: 508, h: 900 }] });
    ok(inside.res.textBlocks[1].indexOf('[OCR] the page as it was read') === 0, 'a picture that fits its page is read once, as before');
  }
  {
    const n = 205, blocks = [], pages = {}, info = {};
    for (let i = 1; i <= n; i++) { blocks.push(typed + ' page' + i); pages[i] = { w: 200, h: 400, m: onPage, says: clear }; info[i] = [{ w: 200, h: 400 }]; }
    const { res } = await run(blocks, pages, info, { voOcrContinueAll: false });
    ok(Object.keys(res.pictureText).length === 200 && res.unreadPages.pictures.join() === '201,202,203,204,205', 'the page limit still holds and names the pictures beyond it');
  }
  {
    const rot = await run([typed, typed + ' two'], { 1: { w: 200, h: 400, m: [0, 400, -200, 0, 300, 100], says: clear }, 2: { w: 1, h: 1, m: onPage } }, { 1: [{ w: 200, h: 400 }] });
    ok(rot.drawn[0] && rot.drawn[0].size[0] > rot.drawn[0].size[1], 'a picture turned on its side by the page is turned the same way: ' + JSON.stringify(rot.drawn[0] && rot.drawn[0].size));
  }
}
console.log('[reading-faults] PASS=' + PASS + ' FAIL=' + FAIL);
if (FAIL) process.exit(1);
console.log('[reading-faults] ALL GREEN');
