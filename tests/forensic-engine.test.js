// Tests for forensic-engine-page.js — the forensic contradiction engine that
// actually ships in the pages (index.html / seal-document.html load
// forensic-engine-page.js, not forensic-engine.js).
//
// Run:  node tests/forensic-engine.test.js
// No external dependencies — Node built-ins only.

const path = require('path');
const E = require(path.join(__dirname, '..', 'forensic-engine-page.js'));
const { DETECTORS, SERIAL_PATTERNS, detectSerialPatterns, runForensicEngine } = E;
const t = require('./_assert');

// ---- Name boundaries and document roster ----
{
  const names = text => E.voExtractParties(text).filter(p => p.kind === 'name').map(p => p.name);
  const roster = text => E.voBuildNameRoster([text, text], 2).map(p => p.name);
  const text = '(Marius Nortjé);Kevin Lappeman signed';
  t.ok(JSON.stringify(names('Marius Nortjé signed')) === JSON.stringify(['Marius Nortjé']),
    'party names at the start retain accented characters');
  t.ok(JSON.stringify(names(text)) === JSON.stringify(['Marius Nortjé', 'Kevin Lappeman']),
    'punctuation-separated party names exclude the consumed prefix');
  t.ok(roster('Marius Nortjé signed').includes('Marius Nortjé') &&
    roster(text).includes('Marius Nortjé') && roster(text).includes('Kevin Lappeman'),
    'roster keeps start-of-text and punctuation-separated accented names');
  for (const prefix of ['x', 'é']) {
    t.ok(names(prefix + 'Marius Nortjé signed').length === 0 &&
      roster(prefix + 'Marius Nortjé signed').length === 0,
      'letter prefix ' + prefix + ' does not create a partial name');
  }
  t.ok(names('_Marius Nortjé signed').includes('Marius Nortjé') &&
    roster('_Marius Nortjé signed').includes('Marius Nortjé'),
    'underscore remains a name separator');
  for (const suffix of ['/other', '5']) {
    t.ok(names('Marius Nortjé' + suffix).length === 0 &&
      names('(Marius Nortjé' + suffix).length === 0,
      'party name cut by ' + suffix + ' is rejected as a fragment');
  }
}

// ---- 1. Robustness sweep: no detector may throw on realistic edge inputs ----
const mockPdfDoc = {
  getProducer: () => '', getCreator: () => '',
  getCreationDate: () => null, getModificationDate: () => null,
  getPages: () => [{}],
};
const edgeInputs = [
  [],
  [''],
  ['   '],
  ['normal text with nothing special'],
  ['a'.repeat(100000)],
  ['R1,000.00 total', 'R50,000.00 subtotal'],
  ['\n\n\t\t weird   chars'],
];
for (const dn of Object.keys(DETECTORS)) {
  const fn = DETECTORS[dn];
  for (const input of edgeInputs) {
    let out;
    if (dn === 'D15_DETECT_METADATA_FRAUD' || dn === 'D20_DETECT_DIGITAL_FOOTPRINT_MISMATCH') {
      out = t.noThrow(() => fn(mockPdfDoc), dn + ' (pdfDoc)');
    } else if (dn === 'D16_DETECT_FONT_ANOMALY') {
      out = t.noThrow(() => fn(input, mockPdfDoc), dn + ' (textBlocks,pdfDoc)');
    } else if (dn === 'D37_DETECT_INTERNAL_CONFLICT_CATCHALL') {
      out = t.noThrow(() => fn(input, []), dn + ' (textBlocks,findings)');
    } else {
      out = t.noThrow(() => fn(input), dn);
    }
    t.ok(Array.isArray(out), dn + ' returns an array');
  }
}

// ---- 2. Positive-trigger tests: known contradictions must be detected ----
const fires = (fn, input, type, name) => {
  const out = fn(input);
  t.ok(out.length > 0 && out.some(f => f.type === type), name + ' fires (' + out.length + ' findings)');
};
fires(DETECTORS.D01_DETECT_DIRECT_CONTRADICTION, ['payment was paid.', 'it was not paid.'], 'CT01', 'D01 paid/not-paid');
// D02 compares a labelled quantity against itself across the document. The
// same "Total" stated at two different values is the contradiction; two
// different line items that merely differ in size are not.
fires(DETECTORS.D02_DETECT_NUMERICAL_DISCREPANCY, ['Total R50,000.00', 'Total R10,000.00'], 'CT02', 'D02 amount variance');
fires(DETECTORS.D03_DETECT_DATE_INCONSISTENCY, ['Signed 31/02/2024 by hand'], 'CT03', 'D03 impossible Feb date');
fires(DETECTORS.D04_DETECT_TEMPORAL_IMPOSSIBILITY, ['before the incident and also after the incident'], 'CT04', 'D04 temporal conflict');

// D12 bank-detail: fires only for numbers next to banking context, and NEVER
// for dates/years/reference numbers (the annexure-EB false positive:
// "11 different account numbers found: 11122018, 16689375, 20162017").
fires(DETECTORS.D12_DETECT_BANK_DETAIL_MISMATCH,
  ['Bank account 62834571902 for payment', 'Please use account no 40190283746 instead'],
  'CT18', 'D12 fires for two real account numbers near banking context');
t.ok(DETECTORS.D12_DETECT_BANK_DETAIL_MISMATCH(
  ['Signed 11122018 and dated 20162017', 'Case reference 16689375 filed', 'meeting on 15032024']
).length === 0, 'D12 no false-positive on dates / years / case numbers (annexure-EB regression)');
t.ok(DETECTORS.D12_DETECT_BANK_DETAIL_MISMATCH(
  ['the account number 62834571902 appears once only']
).length === 0, 'D12 no finding when only one account number is present');
// OCR-shed-digit regression (ritzadvocat OCR run): the 8-digit fragment
// "40821030" sat near banking context and was counted as a FOURTH account
// beside three real 10-digit accounts. SA accounts run 9-11 digits; an 8-digit
// run is a truncated OCR read, not a distinct account, and must not count.
{
  const d12ocr = DETECTORS.D12_DETECT_BANK_DETAIL_MISMATCH([
    'Pay into bank account 4071828724.',
    'Trust account 4082883975 is nominated; account 40821030 appears in a smudged OCR line.',
    'The corporate account 9027934431 is on record.'
  ]);
  t.ok(d12ocr.length === 1 && /^3 different bank account numbers/.test(d12ocr[0].evidence) && !/40821030/.test(d12ocr[0].evidence),
    'D12 counts the three real accounts and rejects the 8-digit OCR fragment');
}
t.ok(DETECTORS.D12_DETECT_BANK_DETAIL_MISMATCH(
  ['bank account 40821030 and account 50932141 on file']
).length === 0, 'D12 stays silent when only 8-digit OCR fragments sit near banking context');

t.ok(DETECTORS.D15_DETECT_METADATA_FRAUD({
  getProducer: () => 'Adobe Photoshop 2024', getCreator: () => '',
  getCreationDate: () => null, getModificationDate: () => null,
}).length > 0, 'D15 detects image-editor producer');

t.ok(DETECTORS.D15_DETECT_METADATA_FRAUD({
  getProducer: () => '', getCreator: () => '',
  getCreationDate: () => new Date('2024-06-01'),
  getModificationDate: () => new Date('2024-01-01'),
}).length > 0, 'D15 detects modification-before-creation');

t.ok(DETECTORS.D20_DETECT_DIGITAL_FOOTPRINT_MISMATCH({
  getProducer: () => 'Scan to PDF', getCreator: () => 'Microsoft Word',
}).length > 0, 'D20 detects "scanned" claim with word-processor metadata');

// ---- 3. Clean document: no false positives on benign content ----
const clean = ['This is a normal letter. Everything is consistent. Thank you for your business.'];
t.ok(DETECTORS.D01_DETECT_DIRECT_CONTRADICTION(clean).length === 0, 'D01 no false-positive on clean text');
t.ok(DETECTORS.D03_DETECT_DATE_INCONSISTENCY(['Dated 15 March 2024']).length === 0, 'D03 no false-positive on valid date');
t.ok(DETECTORS.D04_DETECT_TEMPORAL_IMPOSSIBILITY(clean).length === 0, 'D04 no false-positive on clean text');
// D04 regression (ritzadvocat 148-page bundle): "preceding" and "following"
// are ordinary relational words that co-occur in any long legal document. The
// old detector flagged the pair whenever both appeared ANYWHERE, so it fired on
// essentially every multi-page file. They are no longer a tracked pair, and the
// kept phrase pairs must be close together to count.
t.ok(DETECTORS.D04_DETECT_TEMPORAL_IMPOSSIBILITY(
  ['The preceding clause governs.', 'x'.repeat(400), 'See the following schedule.']).length === 0,
  'D04 no longer fires on preceding/following scattered through a bundle');
t.ok(DETECTORS.D04_DETECT_TEMPORAL_IMPOSSIBILITY(
  ['Payment prior to delivery is required.', 'y'.repeat(400), 'A report subsequent to the audit follows.']).length === 0,
  'D04 does not fire on prior-to / subsequent-to that are pages apart');
t.ok(DETECTORS.D04_DETECT_TEMPORAL_IMPOSSIBILITY(
  ['It was due prior to signing yet also subsequent to signing.']).some(f => f.type === 'CT04'),
  'D04 still fires when opposing phrases describe the same event nearby');

// D21 regression (ritzadvocat): OCR splits the word "annexure" into "annex ure"
// (and "annexures"->"annex ure", "schedules"->"schedule s"). The lowercase tail
// was captured as a label and reported as a phantom missing annexure -- 9 such
// false positives on the scanned bundle. A real label is an uppercase letter /
// short code or a number; lowercase word-tails are rejected.
t.ok(DETECTORS.D21_DETECT_MISSING_APPENDIX(
  ['Please refer to annex ure for the schedule s and see annex ee below.']).length === 0,
  'D21 no false-positive on OCR-split annexure/schedule fragments (ure/ee/s)');
t.ok(DETECTORS.D21_DETECT_MISSING_APPENDIX(
  ['As per Annexure D the parties agree.']).some(f => f.type === 'CT31'),
  'D21 still flags a genuine uppercase label reference that has no matching heading');
for (const words of ['The signed lease is attached as Annexure C.', 'A copy is annexed hereto marked "Annexure C".', 'I enclose the lease, marked Annexure C.', 'It is attached hereto as Annexure C.']) {
  t.ok(DETECTORS.D21_DETECT_MISSING_APPENDIX([words]).some(f => f.type === 'CT31' && /annexure C/i.test(f.evidence)), 'D21 reads "' + words + '" as a citation of a document');
}
t.ok(DETECTORS.D21_DETECT_MISSING_APPENDIX(['The signed lease is attached as Annexure C.', 'ANNEXURE C', 'Lease.']).length === 0, 'D21 is quiet when the attached annexure is there');
t.ok(DETECTORS.D21_DETECT_MISSING_APPENDIX(
  ['Refer to Annexure D for particulars.', 'ANNEXURE D', 'Signed at Cape Town.']).length === 0,
  'D21 quiet when the referenced annexure heading is present in the document');

// D01 must not fire on opposing words that merely both appear somewhere. It
// used to flag any document containing both "true" and "false" (or paid/not
// paid pages apart) -- garbage on ordinary legal prose.
t.ok(DETECTORS.D01_DETECT_DIRECT_CONTRADICTION(
  ['We value the truth. Falsehood is condemned.']).length === 0,
  'D01 no false-positive on unrelated true/false wording');
t.ok(DETECTORS.D01_DETECT_DIRECT_CONTRADICTION(
  ['The deposit was paid on time.', 'x'.repeat(300), 'The final invoice was not paid.']).length === 0,
  'D01 does not flag paid / not paid that are far apart');
t.ok(DETECTORS.D01_DETECT_DIRECT_CONTRADICTION(
  ['The invoice was paid. The ledger says it was not paid.']).some(f => f.type === 'CT01'),
  'D01 still fires when paid and not paid are in the same passage');

// D17 must not flag normal page-length variation (title page vs dense page).
// A near-blank page is disclosed only as an examination-coverage limit (CT54).
t.ok(DETECTORS.D17_DETECT_FORMAT_ANOMALY(
  ['A sparse cover page with a title and a few lines of text.'.repeat(5), 'x'.repeat(2000), 'y'.repeat(1500), 'z'.repeat(2500)]).length === 0,
  'D17 no false-positive on ordinary page-length variation');
t.ok(DETECTORS.D17_DETECT_FORMAT_ANOMALY(
  ['x'.repeat(2000), 'y'.repeat(1800), '', 'z'.repeat(2200)]).some(f => f.type === 'CT54'),
  'D17 discloses a near-blank page among full ones as an examination limit');

// An itemised invoice is not a contradiction. D02 used to compare every amount
// against every other, so ordinary line items produced a finding per pair --
// 739 of 742 findings on the repo's test document came from this one detector.
t.ok(DETECTORS.D02_DETECT_NUMERICAL_DISCREPANCY(
  ['Consulting R120,000.00', 'Travel R8,500.00', 'Licence fee R64,000.00']
).length === 0, 'D02 no false-positive across unrelated line items');
// One statement of a quantity cannot contradict anything.
t.ok(DETECTORS.D02_DETECT_NUMERICAL_DISCREPANCY(['Total R50,000.00']).length === 0,
  'D02 quiet when a label appears once');
// A label that states no amount must not reach past the next label and adopt
// its figure. Scanning a fixed distance forward read the Deposit below as a
// second Total and manufactured a 179% discrepancy that is not in the text --
// a fabricated allegation, the worst failure available to a forensic detector.
t.ok(DETECTORS.D02_DETECT_NUMERICAL_DISCREPANCY(
  ['Total R50,000.00 for the works. Total: refer to annexure. Deposit R900,000.00 held in trust.']
).length === 0, 'D02 does not borrow a neighbouring label\'s amount');
// Amounts still bind to their own label when labels sit close together.
t.ok(DETECTORS.D02_DETECT_NUMERICAL_DISCREPANCY(
  ['Total R50,000.00 Subtotal R44,000.00 Total R70,000.00']
).some(f => /R50,000\.00.*R70,000\.00/.test(f.evidence)),
  'D02 binds each amount to its own adjacent label');

// D03: a labelled date restated at a different value is a contradiction; a
// consistent date, a different label's date, or an ambiguous numeric date is
// not. Numeric forms are skipped deliberately -- day/month order is ambiguous
// and a false "restated date" would be a fabricated allegation.
const d03restate = (input) => DETECTORS.D03_DETECT_DATE_INCONSISTENCY(input).filter(f => f.evidence.includes('is stated as'));
t.ok(d03restate(['Effective Date: January 15, 2023', 'Effective Date: March 1, 2023']).length === 1,
  'D03 fires when a labelled date is restated differently');
t.ok(d03restate(['Effective Date: January 15, 2023', 'Effective Date: January 15, 2023']).length === 0,
  'D03 quiet when the labelled date is consistent');
t.ok(d03restate(['Effective Date: January 15, 2023 Execution Date: January 10, 2023']).length === 0,
  'D03 does not compare different labels');
t.ok(d03restate(['Due date: 01/02/2023 and due date: 02/01/2023']).length === 0,
  'D03 skips ambiguous numeric dates');

// ---- 4. Serial-pattern engine ----
t.ok(Array.isArray(detectSerialPatterns([''])), 'detectSerialPatterns returns array on empty');
t.noThrow(() => detectSerialPatterns(['random benign words']), 'detectSerialPatterns on benign text');
const firstSP = SERIAL_PATTERNS[Object.keys(SERIAL_PATTERNS)[0]];
const spInput = firstSP.stages.map(s => s.keywords[0]).join(' ');
t.ok(Array.isArray(detectSerialPatterns([spInput])), 'detectSerialPatterns on crafted multi-stage input');

// Co-location: all of a pattern's stage keywords packed into ONE page must
// still be detected (a real scam document has its stages together).
const coLocated = detectSerialPatterns([spInput]);
t.ok(coLocated.some(f => f.serialPattern === Object.keys(SERIAL_PATTERNS)[0]),
  'serial pattern detected when its stages are co-located on one page');

// Scatter guard (the annexure-EB regression): the SAME keywords spread one per
// page across a large bundle, each surrounded by filler, must NOT trigger the
// pattern — that was the false "419 Scam / Money Laundering detected" bug.
const filler = 'lorem ipsum dolor sit amet consectetur '.repeat(20);
const scattered = [];
for (let i = 0; i < firstSP.stages.length; i++) {
  scattered.push(filler + ' ' + firstSP.stages[i].keywords[0] + ' ' + filler);
  scattered.push(filler); scattered.push(filler); scattered.push(filler); // spacer pages > window
}
const scatterFindings = detectSerialPatterns(scattered).filter(f => f.serialPattern === Object.keys(SERIAL_PATTERNS)[0]);
t.ok(scatterFindings.length === 0,
  'serial pattern NOT detected when stage keywords are scattered across a large bundle');

// ---- 5. Full pipeline (runForensicEngine) via the raw-text fallback path ----
// In the browser, extractPdfText is a global defined in the page HTML; stub it
// here so the fallback branch of runForensicEngine can be exercised in Node.
global.extractPdfText = async () => ([
  'payment was paid', 'it was not paid',
  'Total R50,000.00', 'Actual R10,000.00', 'Signed 31/02/2024',
]);
(async () => {
  const mockDoc = {
    getPages: () => { throw new Error('force fallback'); },
    getProducer: () => 'Adobe Photoshop', getCreator: () => '',
    getCreationDate: () => null, getModificationDate: () => null,
  };
  const res = await runForensicEngine(new Uint8Array([1, 2, 3]), mockDoc);
  t.ok(res && typeof res === 'object', 'runForensicEngine returns a result object');
  t.ok(Array.isArray(res.findings), 'result has findings array');
  t.ok(typeof res.overallScore === 'number', 'result has numeric overallScore');
  t.ok(res.findings.length > 0, 'crafted contradictions produce findings (' + res.findings.length + ')');
  t.ok(/^5\.\d+\.\d+-web$/.test(res.engineVersion || ''),
    'result stamps the lineage engine version (got "' + res.engineVersion + '")');
  t.ok(res.findings.every(f => typeof f.confidence === 'number' && f.confidence > 0 && f.confidence <= 1),
    'every finding carries a per-detector confidence weight');

  // contextOnly routing: a multi-jurisdiction reference must land in the
  // extraction notes as context, never in the findings (it is cross-border
  // reality, not a contradiction — external-review fix, 1 Aug 2026).
  global.extractPdfText = async () => ([
    'the parties operate in south africa and the uae under the same agreement',
  ]);
  const res2 = await runForensicEngine(new Uint8Array([1, 2, 3]), mockDoc);
  t.ok(!res2.findings.some(f => f.type === 'CT38'),
    'CT38 multi-jurisdiction note is NOT a scored finding');
  t.ok(/multiple jurisdictions/i.test(res2.extractionNotes || '') && /cross-border/i.test(res2.extractionNotes || ''),
    'CT38 context is disclosed in the extraction notes instead');

  // Low-count summary: two strong findings must read as "FOCUSED: check these
  // pages", not "HIGH ... suggests fraud or tampering" — the density score
  // rose ABOVE the old 12-finding report's precisely because noise was removed.
  global.extractPdfText = async () => ([
    'Effective Date: January 15, 2023.', 'Effective Date: March 1, 2023.',
  ]);
  const res3 = await runForensicEngine(new Uint8Array([1, 2, 3]), mockDoc);
  t.ok(res3.findings.length >= 1 && res3.findings.length <= 3,
    'low-count fixture yields 1-3 findings (' + res3.findings.length + ')');
  // Since the evidence-bundle-7-docs review (5 October 2026) the summary is
  // the count and nothing graded, whatever the internal score.
  t.ok(new RegExp('^' + res3.findings.length + ' findings? established').test(res3.summary || '') && !/systematic fraud|minor|largely consistent|serious/i.test(res3.summary || ''),
    'summary for a tiny finding set states the count and nothing graded, not a sweeping fraud verdict (got "' + String(res3.summary).slice(0, 60) + '...")');

  t.done('forensic-engine');
})();
