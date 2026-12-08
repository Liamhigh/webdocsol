/**
 * Brief R guards (issue #379) — OCR-artifact false-positive guards and
 * analysis-page exclusion, pinned with synthetic fixtures.
 *
 *  R1/R2  a page whose embedded text layer is capture-quality OCR (written by
 *         a phone/scanner pass, not this engine's rescue) is classified,
 *         marked "[OCR] " and entered in the ocrPages registry, so the
 *         existing OCR guards engage: CT20 repairs digit twins instead of
 *         finding, CT37 requires both domains on trustworthy text, and the
 *         OCR severity cap applies. The mark is disclosed in the extraction
 *         notes. B3: a registration printed without SA punctuation whose
 *         digits exactly match a valid registration elsewhere is a printing
 *         variant (a context note), never a finding.
 *  R3     a findings-table page (the engine's own CT codes / F### ids beside
 *         report vocabulary) is recognised as analysis and excluded as a
 *         secondary source.
 *  R4     CT06 (ownership attribution conflict) requires normalized
 *         entity/token overlap: a modifier misread as an asset ("my only")
 *         or as an entity ("Only contract") suppresses the pair; a genuine
 *         same-asset contradiction is kept.
 *
 * All fixtures are synthetic; no party names from any matter appear.
 *
 * Run: node tests/brief-r-guards.test.mjs
 */

import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const __dirname = fileURLToPath(new URL('.', import.meta.url));
const path = require('node:path');
const E = require(path.join(__dirname, '..', 'forensic-engine-page.js'));
const t = require('./_assert');

const D11 = E.DETECTORS.D11_DETECT_REGISTRATION_FAKE;
const D25 = E.DETECTORS.D25_DETECT_CONTACT_MISMATCH;
const D06B = E.DETECTORS.D06B_DETECT_OWNERSHIP_ATTRIBUTION_CONFLICT;
t.ok([D11, D25, D06B].every(f => typeof f === 'function'), 'Brief R detectors are registered');
t.ok(typeof E.voDetectCaptureOcrPages === 'function' && typeof E.voCaptureOcrTokenIsDebris === 'function',
  'capture-OCR classifier is exported');
t.ok(typeof E.voCt06Overlap === 'function' && typeof E.voHasAnalysisFindingTable === 'function',
  'CT06 overlap guard and finding-table recognizer are exported');

// ---------------------------------------------------------------- R2 -------
// A capture-OCR page carries a steady scatter of misread tokens; a typed
// legal page carries essentially none.
const cleanPage = Array(14).fill(
  'The applicant states that the lease agreement was signed at Cape Town on 12 March 2026 and that the rental of R12,500 per month was paid by electronic transfer into the trust account.'
).join(' ');
const capturePage = Array(6).fill(
  'The app1icant st8tes that the l3ase agre3ment was s1gned at C4pe T0wn on 12 M4rch 2O26 and th5t the r3ntal of R12,5OO per m0nth was pa1d by electranic transfer Dux8Au o# dhel xqzwv.'
).join(' ');

const flagged = E.voDetectCaptureOcrPages([cleanPage, capturePage, 'short page', '[OCR] already engine recovered ' + capturePage]);
t.ok(flagged.length === 1 && flagged[0] === 2, 'capture-OCR page flagged, clean/short/engine-recovered pages left alone (' + JSON.stringify(flagged) + ')');
t.ok(E.voDetectCaptureOcrPages([cleanPage]).length === 0, 'a clean typed page is never flagged');

// Token-level: references and amounts are not debris; misreads are.
t.ok(!E.voCaptureOcrTokenIsDebris('s12B') && !E.voCaptureOcrTokenIsDebris('R1258') && !E.voCaptureOcrTokenIsDebris('1st'),
  'clause references, amounts and ordinals are not debris');
t.ok(E.voCaptureOcrTokenIsDebris('w0rld') && E.voCaptureOcrTokenIsDebris('Dux8Au') && E.voCaptureOcrTokenIsDebris('st8tes'),
  'digits seated inside words of five or more characters are debris');
t.ok(E.voCaptureOcrTokenIsDebris('loooong') && !E.voCaptureOcrTokenIsDebris('parallel') && !E.voCaptureOcrTokenIsDebris('bookkeeping'),
  'a letter repeated four or more times is debris; ordinary doubled letters are not');

// ------------------------------------------------------ R1/R2: CT20 --------
// The misread of a registration number on a capture-OCR-marked page is
// repaired against the clean twin printed elsewhere: a context note, never a
// finding (the live run's HIGH "registration number" false positive).
{
  const findings = D11([
    'Company registration number: 2002/059909/23. The company is duly incorporated in terms of the Companies Act.',
    '[OCR] Registration number: 2002/0599092/23 as appears from the company records filed with the commissioner of oaths.'
  ]);
  t.ok(!findings.some(f => f.severity >= 1), 'CT20: digit-slip on an OCR-marked page produces no finding');
  t.ok(findings.some(f => f.contextOnly === true && /reads as 2002\/059909\/23/.test(f.evidence)),
    'CT20: the OCR misread is disclosed as repaired against the clean twin');
}
// Control: the same slip on TRUSTWORTHY text is a real discrepancy and must
// still be found (the guard is OCR-conditional, not a blanket suppression).
{
  const findings = D11([
    'Company registration number: 2002/059909/23. The company is duly incorporated in terms of the Companies Act.',
    'Registration number: 2002/05990/23 as appears from the company records filed with the commissioner of oaths.'
  ]);
  t.ok(findings.some(f => f.severity >= 1), 'CT20 control: a malformed registration on a clean text page is still reported');
}
// B3: punctuation dropped from a number that is printed in valid format
// elsewhere is the same number — a note, not a "not a valid format" finding.
{
  const findings = D11([
    'Company registration number: 2002/059909/23. The company is duly incorporated in terms of the Companies Act.',
    'Registration number 200205990923 appears on the second page of the founding statement lodged with the registrar.'
  ]);
  t.ok(!findings.some(f => f.severity >= 1), 'B3: punctuation-only variant of a valid registration is no finding');
  t.ok(findings.some(f => f.contextOnly === true && /without the SA punctuation/.test(f.evidence)),
    'B3: the punctuation-only variant is disclosed as a context note');
}

// ------------------------------------------------------ R1/R2: CT37 --------
// A lookalike domain read from a capture-OCR page beside the genuine domain
// on a clean page is an OCR variant, not a spoofing pair.
{
  const findings = D25([
    'Direct all correspondence to info@cedarfalltrading.co.za at your earliest convenience in this matter.',
    '[OCR] Please contact us at info@cedarfal1trading.co.za regarding the outstanding statement for the month.'
  ]);
  t.ok(findings.length === 0, 'CT37: domain read only from an OCR-marked page cannot found a lookalike finding');
}
// Control: both domains on clean text still fire.
{
  const findings = D25([
    'Direct all correspondence to info@cedarfalltrading.co.za at your earliest convenience in this matter.',
    'Please contact us at info@cedarfalitrading.co.za regarding the outstanding statement for the month.'
  ]);
  t.ok(findings.some(f => f.type === 'CT37'), 'CT37 control: two clean-text lookalike domains still fire');
}

// ------------------------------------------------------------ R4: CT06 -----
// The bare-modifier pair from the live run scores 0 and suppresses; the
// genuine same-asset conflict survives.
{
  t.ok(!E.voCt06Overlap('my only', 'Acme Trading only').keep, 'CT06 guard: the bare-adverb pair scores to a suppression');
  t.ok(E.voCt06Overlap('my camera', 'Sunbird Packaging camera').keep, 'CT06 guard: a genuine same-asset pair is kept');
  // Non-vacuous fixture: "The Only contract terms …" produced a CT06 finding
  // before the guard (verified against the pre-guard engine); the guard
  // suppresses it. ("Only contract disputes …" matched no candidate pattern
  // at all and pinned nothing.)
  const fp = D06B([
    'The witness stated that my contract file was kept in the office cabinet at all relevant times.',
    'The Only contract terms were referred to arbitration under the standard terms of engagement between the parties.'
  ]);
  t.ok(fp.length === 0, 'CT06: an adverb misread as an entity ("Only contract") is suppressed');
  const fp2 = D06B([
    'She confirmed that my only copy of the letter was posted on 5 June 2026.',
    'Acme Trading only accepts deliveries at the warehouse gate on weekday mornings before noon.'
  ]);
  t.ok(fp2.length === 0, 'CT06: a modifier misread as the asset ("my only") is suppressed');
  const real = D06B([
    'He stated in his message that it was my camera, valued at approximately R7,000.',
    'The Sunbird Packaging camera was recorded as company property in the asset register kept at the office.'
  ]);
  t.ok(real.some(f => f.type === 'CT06' && f.severity >= 3), 'CT06 control: the genuine same-asset conflict is kept');
}

// ------------------------------------------------------------ R3 -----------
// A findings-table page carries the engine's own taxonomy footprint; a
// primary record never does.
{
  const tablePage = 'Findings Severity Assessment. F001 CT03 HIGH p. 12. F002 CT20 MEDIUM p. 18. F003 CT37 LOW p. 21. The table continues with the contradiction ledger.';
  const recordPage = 'IN THE HIGH COURT OF SOUTH AFRICA. The deponent states that the agreement was concluded on 12 March 2026 at Cape Town and the purchase price was paid in full.';
  t.ok(E.voHasAnalysisFindingTable(tablePage), 'R3: a findings-table page is recognised as analysis');
  t.ok(!E.voHasAnalysisFindingTable(recordPage), 'R3: a primary record page is not recognised as analysis');
  const blocks = [recordPage, tablePage, 'Further affidavit evidence follows. The deponent confirms the events set out above and the annexures referred to therein.'];
  const res = E.voExcludeSecondaryReportPages(blocks);
  t.ok(res && res.pages.length === 1 && res.pages[0] === 2, 'R3: the findings-table page is excluded as prior analysis');
  t.ok(/prior analysis page excluded/i.test(blocks[1]), 'R3: the excluded page is placeholdered out of the scan');
  t.ok(!/prior analysis page excluded/i.test(blocks[0]) && !/prior analysis page excluded/i.test(blocks[2]),
    'R3: the primary record pages remain in the scan');
}

// --------------------------------------- R2 end-to-end through the engine --
// A synthetic PDF with one capture-OCR page: the page is marked, disclosed
// and treated as OCR-recovered; the same bytes always produce the same
// findings.
{
  const PDFLib = require('pdf-lib');
  const previousPdfLib = globalThis.PDFLib;
  globalThis.PDFLib = PDFLib;
  const doc = await PDFLib.PDFDocument.create();
  const font = await doc.embedFont(PDFLib.StandardFonts.Helvetica);
  const lines = [];
  // Wrap a page's prose into drawable lines.
  function addPage(text) {
    const page = doc.addPage([612, 792]);
    const words = text.split(' ');
    let line = '', y = 740;
    for (const w of words) {
      if ((line + ' ' + w).length > 88) { page.drawText(line, { x: 40, y, size: 9, font }); y -= 12; line = w; }
      else line = line ? line + ' ' + w : w;
    }
    if (line) page.drawText(line, { x: 40, y, size: 9, font });
    lines.push(text);
  }
  addPage(Array(8).fill('The applicant states that the lease agreement was signed at Cape Town on 12 March 2026 and that the rental of R12,500 per month was paid by electronic transfer.').join(' '));
  addPage(Array(6).fill('The app1icant st8tes that the l3ase agre3ment was s1gned at C4pe T0wn on 12 M4rch 2O26 and th5t the r3ntal of R12,5OO per m0nth was pa1d by electranic transfer Dux8Au o# dhel xqzwv.').join(' '));
  addPage(Array(8).fill('Signed by the parties at Cape Town. The respondent confirms receipt of the amount and the terms recorded above are agreed between the parties.').join(' '));
  const bytes = await doc.save({ useObjectStreams: false });
  const loaded = await PDFLib.PDFDocument.load(bytes);
  const savedLog = console.log;
  console.log = () => {};
  let scanned, scannedAgain;
  try {
    scanned = await E.runForensicEngine(bytes, loaded, null, { referenceTime: '2026-11-25T00:00:00.000Z' });
    const loaded2 = await PDFLib.PDFDocument.load(bytes);
    scannedAgain = await E.runForensicEngine(bytes, loaded2, null, { referenceTime: '2026-11-25T00:00:00.000Z' });
  } finally { console.log = savedLog; globalThis.PDFLib = previousPdfLib; }
  t.ok(Array.isArray(scanned.ocrPages) && scanned.ocrPages.indexOf(2) !== -1,
    'R2 e2e: the capture-OCR page is registered as an OCR page (' + JSON.stringify(scanned.ocrPages) + ')');
  t.ok(Array.isArray(scanned.captureOcrPages) && scanned.captureOcrPages.indexOf(2) !== -1,
    'R2 e2e: the capture-OCR page is disclosed as its own provenance kind (' + JSON.stringify(scanned.captureOcrPages) + ')');
  t.ok(/Capture-OCR text layer: 1 page\(s\) \(p\. 2\)/.test(scanned.extractionNotes),
    'R2 e2e: the capture-OCR detection is disclosed in the extraction notes');
  t.ok(JSON.stringify(scanned.findings) === JSON.stringify(scannedAgain.findings),
    'determinism: identical bytes produce identical findings JSON');
  // No-verdict doctrine over engine-written evidence for this fixture run.
  const forbidden = /\b(forgery|forged|fraudulent|fabricated|guilty)\b|\b(?:proves?|confirms?)\b/i;
  const offenders = scanned.findings.filter(f => forbidden.test(String(f.evidence || '')));
  t.ok(offenders.length === 0, 'no engine-written evidence uses verdict language');
}

// ------------------------------------------- R5: CT06 co-reference guard -----
// F001 class: the same token names different referents ("my forensic file"
// vs "Verum Omnis forensic format") — different head nouns, suppressed.
{
  t.ok(typeof E.voCt06HeadNoun === 'function', 'CT06 head-noun recognizer is exported');
  t.ok(E.voCt06HeadNoun('my forensic file was kept at home', 'forensic') === 'file',
    'CT06 head noun reads the word after the asset');
  t.ok(E.voCt06HeadNoun('my camera, valued at R7,000', 'camera') === null,
    'CT06 head noun is absent after punctuation');
  const fp = D06B([
    'I confirm that my forensic file was compiled by me from the public record and kept on my own drive at home.',
    'All exhibits were produced in the Verum Omnis forensic format prescribed by the platform for sealed bundles.'
  ]);
  t.ok(fp.filter(f => f.type === 'CT06').length === 0,
    'CT06: same token, different referents ("forensic file" vs "forensic format") is suppressed');
  const real = D06B([
    'He stated in his message that it was my camera, valued at approximately R7,000.',
    'The Sunbird Packaging camera was recorded as company property in the asset register kept at the office.'
  ]);
  t.ok(real.some(f => f.type === 'CT06' && f.severity >= 3),
    'CT06 control: the genuine same-asset conflict (no head-noun clash) is still kept');
}

t.done('brief-r-guards');
