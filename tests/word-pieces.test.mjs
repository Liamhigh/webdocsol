/**
 * A word a PDF draws in pieces is one word (ENGINE.md §13.14). Chromium and Word break
 * a word at every kerned pair; the reader printed "W atkins", "T omlin" and "ef fect".
 * The pieces touch, by the widths the file itself gives. A real gap stays a gap.
 */
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
globalThis.PDFLib = require('../vendor/pdf-lib.min.js');
globalThis.window = globalThis.window || globalThis;
const E = require('../forensic-engine-page.js');
const { PDFDocument, PDFName, StandardFonts } = PDFLib;
let pass = 0, fail = 0;
const ok = (c, n) => { if (c) pass++; else { fail++; console.error('  FAIL: ' + n); } };

const EM = { W: 944, T: 611, V: 722, i: 278, l: 278, f: 333, t: 278, r: 333, ' ': 250, '-': 333, m: 778 };
const width = (c) => EM[c] || 500;
const len = (s) => [...s].reduce((a, c) => a + width(c), 0) / 1000;

// One page whose content stream is written by hand, with a simple font that gives widths.
async function read(ops, { widths = true, composite = false } = {}) {
  const draft = await PDFDocument.create();
  draft.addPage([595, 842]).setFont(await draft.embedFont(StandardFonts.Helvetica));
  const doc = await PDFDocument.load(await draft.save({ useObjectStreams: false }));
  const ctx = doc.context, page = doc.getPages()[0];
  const codes = Array.from({ length: 95 }, (_, i) => i + 32);
  let font;
  if (composite) {
    const map = ctx.register(ctx.stream('begincmap\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n1 beginbfrange\n<0020> <007E> <0020>\nendbfrange\nendcmap'));
    const kid = ctx.obj({ Type: 'Font', Subtype: 'CIDFontType2', BaseFont: 'ABCDEF+Test', DW: 500 });
    if (widths) kid.set(PDFName.of('W'), ctx.obj([32, codes.map((c) => width(String.fromCharCode(c)))]));
    else kid.set(PDFName.of('W'), ctx.obj([32, 126, 500]));
    font = ctx.obj({ Type: 'Font', Subtype: 'Type0', BaseFont: 'ABCDEF+Test', Encoding: 'Identity-H', DescendantFonts: [ctx.register(kid)], ToUnicode: map });
  } else {
    font = ctx.obj({ Type: 'Font', Subtype: 'TrueType', BaseFont: 'ABCDEF+Test', Encoding: 'WinAnsiEncoding' });
    if (widths) { font.set(PDFName.of('FirstChar'), ctx.obj(32)); font.set(PDFName.of('Widths'), ctx.obj(codes.map((c) => width(String.fromCharCode(c))))); }
  }
  page.node.set(PDFName.of('Resources'), ctx.obj({ Font: { F1: ctx.register(font) } }));
  page.node.set(PDFName.of('Contents'), ctx.register(ctx.stream(ops)));
  const bytes = await doc.save({ useObjectStreams: false });
  return (await E.extractPageText(bytes, 0, await PDFDocument.load(bytes))).join(' ').replace(/\s+/g, ' ').trim();
}
// Draws pieces on one line the way Chromium does: each move is measured from the last piece's start.
const hex = (s) => '<' + [...s].map((c) => c.charCodeAt(0).toString(16).padStart(4, '0')).join('') + '>';
const line = (pieces, { size = 14, y = 700, kern = -0.07, gap = {}, str = (s) => '(' + s + ')' } = {}) =>
  `BT /F1 ${size} Tf 1 0 0 1 70 ${y} Tm ` + pieces.map((p, i) => (i ? `${((len(pieces[i - 1]) + (gap[i] ?? kern)) * size).toFixed(4)} 0 Td ` : '') + `${str(p)} Tj`).join(' ') + ' ET ';

ok(await read(line(['W', 'atkins ', 'Garage'], { gap: { 2: 0 } })) === 'Watkins Garage', 'a kerned pair does not split a name');
ok(await read(line(['Mr ', 'T', 'omlin ', 'ef', 'fect'], { gap: { 1: 0, 3: 0, 4: 0 } })) === 'Mr Tomlin effect', 'nor does a ligature break; the drawn spaces stay');
ok(await read(line(['W', 'atkins ', 'Garage'], { gap: { 2: 0 }, str: hex }), { composite: true }) === 'Watkins Garage', 'the same with a composite font and two-byte codes');
ok(await read(line(['R456,', '789.10', '.'], { gap: { 1: 0, 2: 0 } })) === 'R456,789.10.', 'an amount drawn in pieces is one amount');
ok(await read(line(['two', 'words'], { gap: { 1: 0.25 } })) === 'two words', 'a gap the width of a space is a space');
ok(await read(line(['two', 'words'], { gap: { 1: 0.12 } })) === 'two words', 'and so is a tight one');
ok(await read(line(['one', 'two'], { gap: { 1: 0 } }), { widths: false }) === 'one two', 'a font that gives no widths is read as before');
ok(await read('BT /F1 14 Tf 2 Tc 1 0 0 1 70 700 Tm (one) Tj 21 0 Td (two) Tj ET') === 'one two', 'letter spacing is not measured, so nothing is joined');
ok(await read(line(['first']) + line(['second'], { y: 684 })) === 'first second', 'two lines stay two words');
// Word gives every run its own text object with an absolute position.
const run = (s, x, y = 700) => `BT /F1 14 Tf ${x.toFixed(4)} ${y} Td (${s}) Tj ET `;
ok(await read(run('Ad', 70) + run('-', 70 + len('Ad') * 14) + run('hoc', 70 + len('Ad-') * 14)) === 'Ad-hoc', 'runs placed one after another on a line join where they touch');
ok(await read(run('Total', 70) + run('R500', 300)) === 'Total R500', 'two cells of a row stay apart');
ok(await read(run('agree', 70) + run('ment', 70, 684)) === 'agree ment', 'a new line is a break, whatever the horizontal position');
ok(await read('q ' + run('left', 70) + 'Q q 1 0 0 1 ' + (len('left') * 14).toFixed(4) + ' 0 cm ' + run('right', 70) + 'Q') === 'left right', 'positions under two drawing scales are not compared');
ok(await read('BT /F1 14 Tf 0 1 -1 0 300 100 Tm (W) Tj ' + ((len('W') - 0.07) * 14).toFixed(4) + ' 0 Td (atkins) Tj ET') === 'Watkins', 'text turned on its side is measured along its own line');

console.log(`\n[word-pieces] PASS=${pass} FAIL=${fail}`);
if (fail) process.exit(1);
