/**
 * Covered text ("x-ray" redaction check, ENGINE.md §12.47). Text drawn on a
 * page and then painted over by an opaque dark rectangle is invisible on the
 * rendered page but still extractable. voCoveredTextScan finds it from the
 * page's content stream; runForensicEngine discloses each such page as a
 * context note (never a finding) and never repeats the covered text.
 */
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const ENGINE = require('../forensic-engine-page.js');
const SCAN = ENGINE.voCoveredTextScan;
const NOTES = ENGINE.voCoveredTextNotes;

let pass = 0, fail = 0;
const ok = (c, n) => { if (c) pass++; else { fail++; console.error('  FAIL: ' + n); } };

console.log('======================================================');
console.log('RUN  covered-text.test.mjs');
console.log('======================================================\n');

const TEXT = 'BT /F1 12 Tf 72 700 Td (Account number 12345) Tj ET ';
const cov = (src, o) => SCAN(src, o).coveredRuns;

// 1. The scanner: what covers text and what does not.
ok(typeof SCAN === 'function' && typeof NOTES === 'function', 'voCoveredTextScan and voCoveredTextNotes are exported');
ok(cov(TEXT + '0 g 70 696 200 16 re f') === 1, 'a black box painted over text is covered text');
ok(SCAN(TEXT + '0 g 70 696 200 16 re f').coveredChars === 18, 'covered characters exclude spaces');
ok(cov('0 g 70 696 200 16 re f ' + TEXT) === 0, 'a dark box painted BEFORE the text is a background, not a cover');
ok(cov(TEXT + '1 g 70 696 200 16 re f') === 0, 'a white box is not checked');
ok(cov(TEXT + '0.5 g 70 696 200 16 re f') === 0, 'a mid-grey box is not dark');
ok(cov(TEXT + '0.1 g 70 696 200 16 re f') === 1, 'a near-black grey box is dark');
ok(cov(TEXT + '0 0 0 rg 70 696 200 16 re f') === 1, 'RGB black covers');
ok(cov(TEXT + '0 0 0 1 k 70 696 200 16 re f') === 1, 'CMYK black covers');
ok(cov(TEXT + '/DeviceRGB cs 70 696 200 16 re f') === 1, 'a device colour space starts black');
ok(cov(TEXT + '/Pattern cs /P1 scn 70 696 200 16 re f') === 0, 'a pattern fill is not known to be dark');
ok(cov(TEXT + '/CS0 cs 1 scn 70 696 200 16 re f') === 0, 'a one-component named space (Separation tint) is not read as grey');
ok(cov(TEXT + '70 696 200 16 re f') === 1, 'the initial fill colour is black');
ok(cov(TEXT + '0 g 72 698 130 0.5 re f') === 0, 'an underline rule does not cover');
ok(cov(TEXT + '0 g 72 703 130 1 re f') === 0, 'a strike-through rule does not cover');
ok(cov(TEXT + '0 G 70 696 200 16 re S') === 0, 'a stroked (outlined) box does not cover');
ok(cov(TEXT + '0 g 70 696 200 16 re n') === 0, 'a path ended without painting does not cover');
ok(cov(TEXT + '0 g 70 696 200 16 re W n') === 0, 'a clipping path does not cover');
ok(cov(TEXT + '0 g 70 696 60 16 re f') === 0, 'a box over a small part of a line does not cover the line');
ok(cov(TEXT + '0 g 300 300 200 16 re f') === 0, 'a box elsewhere on the page does not cover');
ok(cov('BT 3 Tr /F1 12 Tf 72 700 Td (Account) Tj ET 0 g 70 696 200 16 re f') === 0, 'invisible text (an OCR layer, Tr 3) is not checked');
ok(cov(TEXT + '/GS1 gs 0 g 70 696 200 16 re f', { gsAlpha: () => 0.3 }) === 0, 'a translucent box (fill alpha 0.3) does not cover');
ok(cov(TEXT + '/GS1 gs 0 g 70 696 200 16 re f', { gsAlpha: () => 1 }) === 1, 'an opaque graphics state still covers');
ok(cov(TEXT + 'q 1 g Q 70 696 200 16 re f') === 1, 'Q restores the fill colour');
ok(cov('q 1 0 0 1 100 100 cm BT /F1 10 Tf 0 0 Td (Secret) Tj ET Q 0 0 0 rg 95 95 50 20 re f') === 1, 'the CTM places the text (cm inside q/Q)');
ok(cov('q 1 0 0 1 100 100 cm BT /F1 10 Tf 0 0 Td (Secret) Tj ET Q 0 0 0 rg 0 0 50 20 re f') === 0, 'a box where the text is not drawn does not cover');
ok(cov('q 2 0 0 2 0 0 cm 0 g 30 345 100 10 re f Q ' + TEXT) === 0, 'scaled box drawn first stays a background');
ok(cov(TEXT + 'q 2 0 0 2 0 0 cm 0 g 35 348 100 8 re f Q') === 1, 'a scaled box painted after the text covers it');
ok(cov('BT /F1 12 Tf 1 0 0 1 72 700 Tm [(Acc) -200 (ount)] TJ ET 0 g 70 696 200 16 re f') === 1, 'a TJ array placed by Tm is covered');
ok(cov('BT /F1 12 Tf 14 TL 72 714 Td (Line one) Tj T* (Account) Tj ET 0 g 70 696 200 16 re f') === 1, 'T* moves to the covered line');
ok(cov('BT /F1 12 Tf 14 TL 72 714 Td (Line one) Tj ET 0 g 70 696 200 16 re f') === 0, 'the line above the box is not covered');
ok(cov("BT /F1 12 Tf 14 TL 72 714 Td (Account) ' ET 0 g 70 696 200 16 re f") === 1, "the ' operator starts a new line");
ok(cov('BT /F1 12 Tf 72 700 Td <004100630063> Tj ET 0 g 70 696 200 16 re f', { simple: () => false }) === 1, 'a hex string in a two-byte font is a text run');
ok(cov(TEXT + 'BI /W 1 /H 1 /BPC 8 /CS /G ID \x00\xff(re f) EI 0 g 70 696 200 16 re f') === 1, 'inline image data is skipped');
ok(cov('/Span <</ActualText (re f) /MCID 0>> BDC ' + TEXT + 'EMC 0 g 70 696 200 16 re f') === 1, 'a marked-content property dictionary is skipped');
ok(cov('% 0 g 70 696 200 16 re f\n' + TEXT) === 0, 'a comment is not content');
ok(cov(TEXT + '0 g 70 696 200 16 re f 0 g 70 696 200 16 re f') === 1, 'a line is counted once however many boxes cover it');
ok(cov(TEXT + 'q 0 0 0 rg 1 0 0 1 55 694 cm 0 0 m 0 18 l 220 18 l 220 0 l h f Q') === 1, 'a closed four-corner path (pdf-lib drawRectangle) is a box');
ok(cov(TEXT + '0 g 70 696 m 70 712 l 270 712 l 270 696 l 70 696 l f') === 1, 'a four-corner path closed by repeating its start is a box');
ok(cov(TEXT + '0 g 70 696 m 70 712 l 270 712 l f') === 0, 'a triangle is not a box');
ok(cov(TEXT + '0 g 70 696 m 70 712 l 270 712 c 270 696 l h f') === 0, 'a path with a curve is not a box');
ok(cov(TEXT + '0 g 170 690 m 70 704 l 170 718 l 270 704 l h f') === 0, 'a diamond (rotated square) is not a box');
ok(cov(TEXT + '0 g 70 696 m 70 712 l 270 712 l 270 696 l h 300 300 200 16 re f') === 1, 're after an open path keeps the earlier box');
{
  let big = 'BT /F1 2 Tf ';
  for (let k = 0; k < 3000; k++) big += '1 0 0 1 ' + (k % 50) * 10 + ' ' + Math.floor(k / 50) * 10 + ' Tm (ab) Tj ';
  big += 'ET 0 g ';
  for (let k = 0; k < 9000; k++) big += (k % 90) * 6 + ' ' + Math.floor(k / 90) * 6 + ' 0.5 0.5 re f ';
  const r = SCAN(big);
  ok(r.truncated === true, 'a page of heavy vector artwork stops at the work cap and says so');
}
ok(cov('BT /F1 12 Tf 72 700 Td (   ) Tj ET 0 g 70 696 200 16 re f') === 0, 'a run of spaces is not text');
ok(SCAN('').coveredRuns === 0 && SCAN(null).coveredRuns === 0, 'empty content is quiet');
ok(SCAN('garbage ((( [[[ <<< ').coveredRuns === 0, 'malformed content does not throw');
{
  const a = JSON.stringify(SCAN(TEXT + '0 g 70 696 200 16 re f'));
  const b = JSON.stringify(SCAN(TEXT + '0 g 70 696 200 16 re f'));
  ok(a === b, 'the scan is deterministic');
}

// 2. The notes: one per page, never the covered text, never a finding.
{
  const n = NOTES([{ page: 5, runs: 2, chars: 30 }, { page: 2, runs: 1, chars: 1 }]);
  ok(n.length === 2 && n[0].location === 'Page 2' && n[1].location === 'Page 5', 'one note per page, in page order');
  ok(n.every(x => x.type === 'COVERED_TEXT'), 'notes are typed COVERED_TEXT');
  ok(/1 line of text \(about 1 character\)/.test(n[0].text) && /2 lines of text \(about 30 characters\)/.test(n[1].text), 'note counts agree in number');
  ok(n.every(x => /Not a finding\.$/.test(x.text)), 'every note says it is not a finding');
  ok(n.every(x => !/\d+(?:\.\d+)?\s*%|confidence|score/i.test(x.text)), 'no confidence figure or score (PD1)');
  ok(n.every(x => !/tamper|fraud|forg|conceal|deliberate/i.test(x.text)), 'no verdict about why the text is covered');
  ok(n.every(x => !/\b(?:may|might|could|would|possibl\w*|potential\w*|likely|probabl\w*|suggest\w*|indicat\w*|appears?|seems?|anomal\w*|red flags?|consistent with)\b/i.test(x.text)), 'no hedging or characterisation word the \u00a715.2 gate drops');
  const many = NOTES(Array.from({ length: 60 }, (_, i) => ({ page: i + 1, runs: 1, chars: 3 })));
  ok(many.length === 51 && /10 further pages/.test(many[50].text), 'notes are capped at 50 pages plus one summary');
  ok(NOTES([]).length === 0 && NOTES(null).length === 0, 'no pages, no notes');
}

// 3. End to end: a pdf-lib PDF with a black box drawn over live text.
{
  const PDFLib = require('pdf-lib');
  const previousPdfLib = globalThis.PDFLib;
  globalThis.PDFLib = PDFLib;
  const build = async (cover) => {
    const doc = await PDFLib.PDFDocument.create();
    const font = await doc.embedFont(PDFLib.StandardFonts.Helvetica);
    for (let p = 0; p < 3; p++) {
      const page = doc.addPage([595, 842]);
      page.drawText('Statement of account for the period ending 30 June 2026, page ' + (p + 1) + '.', { x: 60, y: 760, size: 11, font });
      page.drawText('The disputed transfer was made to account 4471 0099 8812 on 2 March 2026.', { x: 60, y: 700, size: 11, font });
      page.drawText('All other entries on this statement are agreed between the parties.', { x: 60, y: 640, size: 11, font });
      if (cover && p === 1) page.drawRectangle({ x: 55, y: 694, width: 480, height: 18, color: PDFLib.rgb(0, 0, 0) });
    }
    return doc.save({ useObjectStreams: false });
  };
  const savedLog = console.log;
  let covered, clean;
  try {
    console.log = () => {};
    const b1 = await build(true);
    covered = await ENGINE.runForensicEngine(b1, await PDFLib.PDFDocument.load(b1), null, { referenceTime: '2026-12-16T00:00:00.000Z' });
    const b2 = await build(false);
    clean = await ENGINE.runForensicEngine(b2, await PDFLib.PDFDocument.load(b2), null, { referenceTime: '2026-12-16T00:00:00.000Z' });
  } finally { console.log = savedLog; globalThis.PDFLib = previousPdfLib; }
  const cn = (covered && covered.contextNotes || []).filter(x => x.type === 'COVERED_TEXT');
  ok(cn.length === 1 && cn[0].location === 'Page 2', 'the covered page is disclosed once, on page 2: ' + JSON.stringify(cn.map(x => x.location)));
  ok(cn.length === 1 && !/4471|disputed|transfer/i.test(cn[0].text), 'the note does not repeat the covered text');
  const cleanNotes = (clean && clean.contextNotes || []).filter(x => x.type === 'COVERED_TEXT');
  ok(cleanNotes.length === 0, 'the same document with no box carries no covered-text note');
  const asFindings = [].concat(covered && covered.findings || []).filter(f => f && (f.type === 'COVERED_TEXT' || /covered text/i.test(String(f.evidence || ''))));
  ok(asFindings.length === 0, 'covered text is never a finding');
  // The engine still reads the covered line (that is the point of the disclosure).
  const tb = covered && covered.textBlocks ? covered.textBlocks : null;
  ok(!tb || /4471/.test(String(tb[1] || '')), 'the covered line is still in the extracted text of page 2');
}

console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
