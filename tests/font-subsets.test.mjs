/**
 * Font-subset tracking (ENGINE.md §12.48). A page that draws text in two
 * subsets of the same font (ABCDEF+Calibri and GHIJKL+Calibri) carries the
 * trace a PDF editor leaves when it adds or changes text. Disclosed per page
 * as a FONT_SUBSET engine note; never a finding, never CT25/D16.
 */
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const ENGINE = require('../forensic-engine-page.js');
const GROUPS = ENGINE.voFontSubsetGroups;
const NOTES = ENGINE.voFontSubsetNotes;

let pass = 0, fail = 0;
const ok = (c, n) => { if (c) pass++; else { fail++; console.error('  FAIL: ' + n); } };

console.log('======================================================');
console.log('RUN  font-subsets.test.mjs');
console.log('======================================================\n');

// 1. Grouping.
ok(typeof GROUPS === 'function' && typeof NOTES === 'function', 'voFontSubsetGroups and voFontSubsetNotes are exported');
{
  const g = GROUPS([{ base: '/ABCDEF+Calibri', subtype: 'TrueType' }, { base: '/GHIJKL+Calibri', subtype: 'Type0/CIDFontType2' }]);
  ok(g.length === 1 && g[0].font === 'Calibri', 'two tags of one font form one group');
  ok(g[0].tags.join() === 'ABCDEF,GHIJKL', 'tags are listed, sorted');
  ok(g[0].subtypes.join() === 'TrueType,Type0/CIDFontType2', 'font types are listed');
}
ok(GROUPS([{ base: '/ABCDEF+Calibri' }, { base: '/ABCDEF+Calibri' }]).length === 0, 'the same subset twice is one subset');
ok(GROUPS([{ base: '/ABCDEF+Calibri' }, { base: '/GHIJKL+Calibri-Bold' }]).length === 0, 'a bold face is a different font');
ok(GROUPS([{ base: '/ABCDEF+Calibri' }, { base: '/Calibri' }]).length === 0, 'an untagged font never counts');
ok(GROUPS([{ base: '/ABCDEF+Helvetica' }, { base: '/Helvetica' }]).length === 0, "the seal footer's standard Helvetica never pairs with an embedded one");
ok(GROUPS([{ base: '/AAAAAA+ArialMT' }, { base: '/BAAAAA+ArialMT' }, { base: '/CAAAAA+ArialMT' }]).length === 0, 'sequential tags of one split font are not reported');
ok(GROUPS([{ base: '/AAAAAA+ArialMT' }, { base: '/QWERTY+ArialMT' }]).length === 1, 'a sequential tag beside a different tag is reported');
ok(GROUPS([{ base: '/abcdef+Calibri' }, { base: '/ghijkl+Calibri' }]).length === 0, 'a lower-case prefix is not a subset tag');
ok(GROUPS([{ base: '/ABCDE+Calibri' }, { base: '/GHIJK+Calibri' }]).length === 0, 'a five-letter prefix is not a subset tag');
{
  const g = GROUPS([{ base: '/ABCDEF+Times#20New#20Roman' }, { base: '/GHIJKL+Times#20New#20Roman' }]);
  ok(g.length === 1 && g[0].font === 'Times New Roman', 'a #-escaped name is decoded');
}
{
  const g = GROUPS([{ base: '/ABCDEF+Zeta' }, { base: '/GHIJKL+Zeta' }, { base: '/MNOPQR+Alpha' }, { base: '/STUVWX+Alpha' }]);
  ok(g.length === 2 && g[0].font === 'Alpha' && g[1].font === 'Zeta', 'groups come in font order');
}
ok(GROUPS([]).length === 0 && GROUPS(null).length === 0 && GROUPS([null, {}]).length === 0, 'nothing in, nothing out');

// 2. Notes.
{
  const g = GROUPS([{ base: '/ABCDEF+Calibri', subtype: 'TrueType' }, { base: '/GHIJKL+Calibri', subtype: 'TrueType' }]);
  const n = NOTES([{ page: 7, groups: g }, { page: 3, groups: g }, { page: 4, groups: [] }]);
  ok(n.length === 2 && n[0].location === 'Page 3' && n[1].location === 'Page 7', 'one note per reported page, in page order');
  ok(n.every(x => x.type === 'FONT_SUBSET'), 'notes are typed FONT_SUBSET');
  ok(/2 separately embedded subsets of the font Calibri \(subset tags ABCDEF, GHIJKL\)/.test(n[0].text), 'the note names the font and its tags');
  ok(!/font types/.test(n[0].text), 'one font type is not repeated');
  ok(n.every(x => /Not a finding\.$/.test(x.text)), 'every note says it is not a finding');
  ok(n.every(x => /separately produced files/.test(x.text) && /splits a large font/.test(x.text)), 'the ordinary causes are stated');
  ok(n.every(x => !/tamper|fraud|forg|manipulat|conceal|deliberate/i.test(x.text)), 'no verdict');
  ok(n.every(x => !/\b(?:may|might|could|would|possibl\w*|potential\w*|likely|probabl\w*|suggest\w*|indicat\w*|appears?|seems?|anomal\w*|red flags?|consistent with)\b/i.test(x.text)), 'no hedging or characterisation word the \u00a715.2 gate drops');
  ok(n.every(x => !/\d+(?:\.\d+)?\s*%|confidence|score/i.test(x.text)), 'no confidence figure or score (PD1)');
  const many = NOTES(Array.from({ length: 55 }, (_, i) => ({ page: i + 1, groups: g })));
  ok(many.length === 51 && /5 further pages/.test(many[50].text), 'notes are capped at 50 pages plus one summary');
  ok(NOTES([]).length === 0 && NOTES(null).length === 0, 'no pages, no notes');
  const two = NOTES([{ page: 1, groups: GROUPS([{ base: '/ABCDEF+A', subtype: 'TrueType' }, { base: '/GHIJKL+A', subtype: 'Type0/CIDFontType2' }, { base: '/MNOPQR+B' }, { base: '/STUVWX+B' }]) }]);
  ok(two.length === 1 && / and in 2 separately embedded subsets of the font B/.test(two[0].text) && /font types TrueType, Type0\/CIDFontType2/.test(two[0].text), 'two fonts on one page share one note');
}

// 3. End to end through runForensicEngine.
{
  const PDFLib = require('pdf-lib');
  const { PDFDocument, PDFName, StandardFonts } = PDFLib;
  const previousPdfLib = globalThis.PDFLib;
  globalThis.PDFLib = PDFLib;
  const LINE = 'The parties agreed the purchase price of the property on 12 March 2026 at the offices of the agent.';
  const build = async (mode) => {
    const doc = await PDFDocument.create();
    const helv = await doc.embedFont(StandardFonts.Helvetica);
    const fontDict = (base) => doc.context.register(doc.context.obj({ Type: 'Font', Subtype: 'TrueType', BaseFont: base, Encoding: 'WinAnsiEncoding' }));
    const fA = fontDict('ABCDEF+Calibri'), fB = fontDict('GHIJKL+Calibri'), fC = fontDict('MNOPQR+Calibri');
    for (let p = 0; p < 3; p++) {
      const page = doc.addPage([595, 842]);
      page.drawText('Page ' + (p + 1) + ' header', { x: 60, y: 800, size: 9, font: helv });
      const res = page.node.Resources();
      const fonts = res.lookup(PDFName.of('Font'));
      fonts.set(PDFName.of('C1'), fA);
      fonts.set(PDFName.of('C2'), fB);
      fonts.set(PDFName.of('C3'), fC);
      const second = (mode === 'edited' && p === 1) ? 'C2' : 'C1';
      // mode 'listed': C3 is in the resources of every page but never selected.
      const ops = 'BT /C1 11 Tf 60 700 Td (' + LINE + ') Tj ET BT /' + second + ' 11 Tf 60 680 Td (The deposit was paid on 14 March 2026.) Tj ET';
      const stream = doc.context.flateStream(ops);
      const ref = doc.context.register(stream);
      page.node.addContentStream(ref);
    }
    return doc.save({ useObjectStreams: false });
  };
  const run = async (mode) => {
    const b = await build(mode);
    return ENGINE.runForensicEngine(b, await PDFDocument.load(b), null, { referenceTime: '2026-12-16T00:00:00.000Z' });
  };
  const savedLog = console.log;
  let edited, clean, listed;
  try {
    console.log = () => {};
    edited = await run('edited');
    clean = await run('clean');
    listed = await run('listed');
  } finally { console.log = savedLog; globalThis.PDFLib = previousPdfLib; }
  const fs = (r) => (r && r.contextNotes || []).filter(x => x.type === 'FONT_SUBSET');
  ok(fs(edited).length === 1 && fs(edited)[0].location === 'Page 2', 'the page drawn in two Calibri subsets is disclosed once, on page 2: ' + JSON.stringify(fs(edited).map(x => x.location)));
  ok(fs(edited).length === 1 && /ABCDEF, GHIJKL/.test(fs(edited)[0].text) && !/MNOPQR/.test(fs(edited)[0].text), 'only the selected subsets are named, not one merely listed');
  ok(fs(clean).length === 0, 'one subset per page carries no note');
  ok(fs(listed).length === 0, 'a subset listed in the resources but never selected does not count');
  const asFindings = [].concat(edited && edited.findings || []).filter(f => f && (f.type === 'FONT_SUBSET' || /subset/i.test(String(f.evidence || ''))));
  ok(asFindings.length === 0, 'font subsets are never a finding');
  ok(!(edited && edited.findings || []).some(f => f && f.type === 'CT25'), 'CT25 is not raised (D16 stays as the founder left it)');
}

console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
