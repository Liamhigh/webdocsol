// Batch 5f — two report-facing features, borrowed from formal-verification
// practice (component contracts and well-formedness gates; counter-example
// traces):
//  - voWellFormedness: seven integrity checks on the CONTAINER (text layer,
//    page coverage, analysis contamination, parties, dates, structure,
//    prior-seal recognition), disclosed ahead of the findings on the
//    contents. The gate changes no finding and no score.
//  - serial trace: every SERIAL finding carries a stage-by-stage trace in
//    scheme order, each stage anchored to the page where its keyword was
//    found (rendered in Serial Pattern Analysis; exported as serial_trace).
//
// Run: node tests/batch5f-gate-trace.test.mjs

import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const __dirname = fileURLToPath(new URL('.', import.meta.url));
const path = require('node:path');
const E = require(path.join(__dirname, '..', 'forensic-engine-page.js'));
const PDFLib = require('pdf-lib');
globalThis.PDFLib = PDFLib;
const t = require('./_assert');

t.ok(typeof E.voWellFormedness === 'function', 'voWellFormedness is exported');
t.ok(typeof E.detectSerialPatterns === 'function', 'detectSerialPatterns is exported');
t.ok(E.VO_ENGINE_VERSION === '5.7.4-web', 'engine version is 5.7.4-web');

const DATED = 'The applicant John Smith confirmed on 12 March 2026 that payment of R50,000 was made.';

// ---- gate: a healthy record passes all seven checks ----
const good = E.voWellFormedness({
  textBlocks: [DATED + ' ' + DATED],
  contentChars: 800,
  imageOnlyPages: [], ocrRan: false, ocrPages: [],
  markdownPages: [], docSegs: [{ start: 1 }], footerOnlyPages: [],
  selfSealed: false,
  parties: E.voExtractParties(DATED),
  dates: E.voExtractDates(DATED)
});
t.ok(good.total === 7, 'gate runs exactly 7 checks');
t.ok(good.passed === 7, 'healthy record passes all 7 gate checks');
t.ok(good.checks.every(c => c.id && c.name && typeof c.pass === 'boolean' && c.note),
  'every check carries id, name, pass and a note');

// ---- gate: an unreadable image bundle fails WF1 and WF2 ----
const img = E.voWellFormedness({
  textBlocks: ['', '', ''],
  contentChars: 0,
  imageOnlyPages: [1, 2, 3], ocrRan: false, ocrPages: [],
  markdownPages: [], docSegs: [], footerOnlyPages: [],
  selfSealed: false, parties: [], dates: []
});
const byId = {};
for (const c of img.checks) byId[c.id] = c;
t.ok(!byId.WF1.pass, 'no text layer fails WF1');
t.ok(!byId.WF2.pass && /p\. 1, 2, 3/.test(byId.WF2.note), 'image-only pages fail WF2 and are listed');

// ---- WF2 after OCR rescue: only the UNEXAMINED remainder fails the gate ----
// The image-only list holds both OCR-recovered and unrecovered pages (the
// rescue loop marks both); the gate may only fail on the pages nobody read.
// Greensky, 5 Nov 2026: 30 image-only pages were reported "not examined"
// while 22 of them had been OCR-recovered and examined — only 8 were truly
// unreadable. The report cover's own count was the correct 8.
const mkWf2 = (io, ocr) => {
  const g = E.voWellFormedness({
    textBlocks: ['x'.repeat(300)],
    contentChars: 300,
    imageOnlyPages: io, ocrRan: ocr.length > 0, ocrPages: ocr,
    markdownPages: [], docSegs: [{ start: 1 }], footerOnlyPages: [],
    selfSealed: false,
    parties: E.voExtractParties(DATED), dates: E.voExtractDates(DATED)
  });
  return g.checks.find(c => c.id === 'WF2');
};
const greenskyIo = []; for (let gi = 1; gi <= 30; gi++) greenskyIo.push(gi);
const greenskyRescued = greenskyIo.slice(0, 22); // pages 1-22 rescued, 23-30 unreadable
const wf2g = mkWf2(greenskyIo, greenskyRescued);
t.ok(!wf2g.pass, 'WF2 still fails when pages remain unreadable after OCR');
t.ok(/8 page\(s\) carry no machine-readable text/.test(wf2g.note) && /p\. 23, 24, 25, 26, 27, 28, 29, 30/.test(wf2g.note),
  'WF2 names only the 8 unexamined pages, not the 30 image-only pages');
t.ok(/22 image page\(s\) were recovered by OCR rescue and examined/.test(wf2g.note),
  'WF2 discloses the 22 rescued pages as examined');
const wf2full = mkWf2([5, 9], [5, 9]);
t.ok(wf2full.pass, 'full OCR rescue passes WF2');
t.ok(/2 image page\(s\).*recovered by OCR rescue and examined/.test(wf2full.note),
  'full-rescue note says the pages were examined');
const wf2noOcr = mkWf2([4, 7], []);
t.ok(!wf2noOcr.pass && /p\. 4, 7/.test(wf2noOcr.note) && !/OCR rescue/.test(wf2noOcr.note),
  'no OCR rescue: all image-only pages fail, no rescue claim');
const wf2clean = mkWf2([], []);
t.ok(wf2clean.pass && /no image-only pages/.test(wf2clean.note), 'clean record keeps the original pass note');
t.ok(!byId.WF4.pass, 'no parties fails WF4');
t.ok(!byId.WF5.pass, 'no dates fails WF5');
t.ok(!byId.WF6.pass, 'no segments fails WF6');
const wf6Segments = E.voDetectDocuments([
  'FRANCHISE AGREEMENT. Terms.', 'Clause one.', 'Signed by the parties.',
  'MEMORANDUM OF UNDERSTANDING. Terms.', 'Clause two.', 'Signed.'
]);
const wf6 = E.voWellFormedness({ docSegs: wf6Segments }).checks.find(c => c.id === 'WF6');
t.ok(wf6.pass && /FRANCHISE AGREEMENT \(heading-estimated, p\. 1-3\)/.test(wf6.note) &&
  /MEMORANDUM OF UNDERSTANDING \(heading-estimated, p\. 4-6\)/.test(wf6.note), 'WF6 discloses both estimated ranges');
t.ok(byId.WF7.pass, 'prior-seal check never fails (disclosure only)');
const wf7Excluded = E.voWellFormedness({ selfSealed: true, reportPagesExcluded: 53 }).checks.find(c => c.id === 'WF7');
t.ok(/prior Verum Omnis sealed output/.test(wf7Excluded.note) && /53 analytical report page\(s\) were excluded/.test(wf7Excluded.note),
  'WF7 reports the actual number of analytical pages excluded');
const wf7Evidence = E.voWellFormedness({ selfSealed: true, reportPagesExcluded: 0 }).checks.find(c => c.id === 'WF7');
t.ok(/no analytical report page was recognised or excluded/.test(wf7Evidence.note) && /sealed evidence pages remain eligible for scanning/.test(wf7Evidence.note),
  'WF7 cannot claim an exclusion when no analytical report page was recognised');

// ---- Embedded platform outputs are quarantined independently of report prose ----
const generatedCertificate = 'This document was generated under the Verum Omnis forensic protocol. Seal certificate and source digest.';
const priorManifest = 'VERUM OMNIS SEAL MANIFEST. Primary artifact SHA-512: abcdef0123456789. Page 1 of 1.';
const triggerMemo = 'Fraud Liability Trigger Memo. VERUM OMNIS | VO-ABCDEF012345 | this document records the seal output.';
t.ok(E.voIsPlatformOutputPage(generatedCertificate) &&
  E.voIsSecondaryReportPage(generatedCertificate), 'a generated-protocol certification page is prior platform output');
t.ok(E.voIsPlatformOutputPage(priorManifest) && E.voIsPlatformOutputPage(triggerMemo),
  'prior seal manifests and explicitly branded trigger memos are prior platform output');
t.ok(!E.voIsPlatformOutputPage('The letter discusses the Verum Omnis seal and the page attached to it.'),
  'a primary record discussing a platform seal is not excluded by mention alone');
t.ok(!E.voIsPlatformOutputPage('Letter to the Registrar. This document was generated under the Verum Omnis forensic protocol. The sender quotes the certificate text as evidence.'),
  'an ordinary primary-record page is not quarantined merely because it quotes the certification wording');
const embeddedOutputBlocks = [
  DATED + ' ' + 'ordinary primary record text '.repeat(15),
  generatedCertificate,
  triggerMemo,
  priorManifest,
  DATED + ' ' + 'more ordinary primary record text '.repeat(15)
];
const embeddedOutputResult = E.voExcludeSecondaryReportPages(embeddedOutputBlocks);
t.ok(embeddedOutputResult && embeddedOutputResult.pages.join(',') === '2,3,4' &&
  embeddedOutputBlocks.slice(1, 4).every(text => /prior verum omnis report page excluded/i.test(text)),
  'all three embedded platform-output forms are replaced before detection and listed for disclosure');

// When every page is excluded, no evidence page remains to assess seal status.
{
  const prior = await PDFLib.PDFDocument.create();
  const font = await prior.embedFont(PDFLib.StandardFonts.Helvetica);
  const reportPages = [
    ['VERUM OMNIS FORENSIC REPORT', 'Report Reference: VO-PRIOR-REPORT', 'Executive Summary: The reviewer analyses the source record and records conclusions. Page 1 of 2.'],
    ['VERUM OMNIS FORENSIC REPORT', 'Report Reference: VO-PRIOR-REPORT', 'The reviewer continues the analysis and certification of the source record. Page 2 of 2.']
  ];
  for (const lines of reportPages) {
    const page = prior.addPage([612, 792]);
    lines.concat(['VERUM OMNIS SEALED ORIGINAL | VO-ABCDEF123456']).forEach((line, i) => page.drawText(line, { x: 36, y: 740 - i * 18, size: 10, font }));
  }
  const priorBytes = await prior.save({ useObjectStreams: false });
  const priorDoc = await PDFLib.PDFDocument.load(priorBytes, { ignoreEncryption: true });
  const quiet = console.log; console.log = () => {};
  let priorResult;
  try { priorResult = await E.runForensicEngine(priorBytes, priorDoc, null, { referenceTime: '2026-11-25T00:00:00.000Z' }); }
  finally { console.log = quiet; }
  const priorWf7 = priorResult.wellFormedness.checks.find(c => c.id === 'WF7');
  t.ok(/no evidence pages remain to assess prior-seal status/.test(priorWf7.note) &&
    /nothing in this file was examined as evidence/.test(priorResult.extractionNotes),
    'WF7 does not infer a self-seal when all analytical pages are excluded');
}

// ---- gate: a bundle that is ALL rendered analysis fails WF3 ----
const allMd = E.voWellFormedness({
  textBlocks: ['**analysis** of the record', '**more analysis** of the record'],
  contentChars: 400,
  imageOnlyPages: [], ocrRan: false, ocrPages: [],
  markdownPages: [1, 2], docSegs: [{ start: 1 }], footerOnlyPages: [],
  selfSealed: false,
  parties: E.voExtractParties(DATED), dates: E.voExtractDates(DATED)
});
t.ok(!allMd.checks.find(c => c.id === 'WF3').pass, 'all-analysis bundle fails WF3');

// ---- gate: a few quarantined analysis pages do NOT fail WF3 ----
const someMd = E.voWellFormedness({
  textBlocks: ['record text ' + 'x'.repeat(300), '**analysis** page', 'record text ' + 'y'.repeat(300)],
  contentChars: 700,
  imageOnlyPages: [], ocrRan: false, ocrPages: [],
  markdownPages: [2], docSegs: [{ start: 1 }], footerOnlyPages: [],
  selfSealed: false,
  parties: E.voExtractParties(DATED), dates: E.voExtractDates(DATED)
});
const wf3 = someMd.checks.find(c => c.id === 'WF3');
t.ok(wf3.pass, 'quarantined analysis pages pass WF3');
t.ok(/quarantined as a secondary source/.test(wf3.note), 'WF3 note discloses the quarantine');
const someReports = E.voWellFormedness({
  textBlocks: ['record text '.repeat(30), 'excluded platform output', 'record text '.repeat(30)],
  reportPages: [2], markdownPages: [], selfSealed: false
}).checks.find(c => c.id === 'WF3');
t.ok(someReports.pass && /prior analysis found and excluded on 1 page/.test(someReports.note),
  'a partially quarantined prior platform output does not fail WF3');
const allReports = E.voWellFormedness({
  textBlocks: ['excluded output', 'excluded output'],
  reportPages: [1, 2], markdownPages: [], selfSealed: false
}).checks.find(c => c.id === 'WF3');
t.ok(!allReports.pass && /no unquarantined record page remains/.test(allReports.note),
  'all pages quarantined as prior output fail WF3');
const mixedAllExcluded = E.voWellFormedness({
  textBlocks: ['rendered analysis', 'prior output'],
  reportPages: [2], markdownPages: [1], selfSealed: false
}).checks.find(c => c.id === 'WF3');
t.ok(!mixedAllExcluded.pass, 'the union of report and rendered-analysis exclusions fails WF3 when it covers the corpus');

// ---- gate: robust on edge input ----
t.ok((() => { const g = E.voWellFormedness(null); return g.total === 7 && g.passed >= 0; })(),
  'gate never throws on null input');
t.ok((() => { const g = E.voWellFormedness({}); return g.total === 7; })(),
  'gate never throws on empty input');

// ---- trace: stages recorded in scheme order, anchored to their page ----
const scam = [
  'Dear beneficiary, I write with a confidential proposal regarding unclaimed funds of ten million dollars.',
  'To proceed, a processing fee is required. This is time sensitive.',
  'Please keep secret our arrangement; do not disclose this private matter to anyone.'
];
const sp01 = E.detectSerialPatterns(scam).filter(f => f.serialPattern === 'SP01_ADVANCE_FEE_FRAUD');
t.ok(sp01.length === 1, 'SP01 detected on the canonical 419 text');
t.ok(Array.isArray(sp01[0].trace) && sp01[0].trace.length >= 3, 'SP01 carries a stage trace');
t.ok(sp01[0].trace[0].stage === 'Unsolicited contact' && sp01[0].trace[0].page === 1,
  'trace stage 1 is the opening stage, anchored to page 1');
t.ok(sp01[0].trace.every(e => e.page >= 1 && e.page <= 3),
  'every trace anchor lies inside the matched window');
t.ok(sp01[0].trace.map(e => e.stage).join('|').indexOf('Unsolicited contact') === 0 &&
   sp01[0].trace.map(e => e.stage).join('|').indexOf('Secrecy demanded') > 0,
  'trace preserves the scheme order');
// the finding still carries its human-readable evidence and page range
t.ok(/stages matched/.test(sp01[0].evidence) && /Pages 1-3/.test(sp01[0].location),
  'evidence and location unchanged by the trace');

// ---- trace: determinism ----
const sp01b = E.detectSerialPatterns(scam).filter(f => f.serialPattern === 'SP01_ADVANCE_FEE_FRAUD');
t.ok(JSON.stringify(sp01b[0].trace) === JSON.stringify(sp01[0].trace),
  'the trace is deterministic — same input, same chain');

// ---- trace: silent corpus stays silent ----
t.ok(E.detectSerialPatterns(['Nothing relevant here.', 'Nor here.', 'Nor there.']).length === 0,
  'no stages, no finding, no trace');

t.done('batch5f-gate-trace');
