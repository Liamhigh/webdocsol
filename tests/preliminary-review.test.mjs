/**
 * The Preliminary Forensic Documentary Review (founder direction, 21 December
 * 2026; the Greensky Preliminary Forensic Report is the template, and the AI
 * Paralegal Protocol companion's step 3 is the check), as amended the same day
 * by founder ruling 23, the master implementation prompt v2: a finding does not
 * require a contradiction.
 *
 * The AI paralegal explains the sealed documents; the engine double-checks it.
 * These locks pin the hard rules for the register:
 *   - the register and the principal findings table carry [D] entries only;
 *   - a documented statement is one verbatim passage located in the sealed
 *     bundle at its page, and needs no second document;
 *   - a documented contradiction has side A's page different from side B's,
 *     quote A different from quote B, and a contradiction field that is never
 *     blank; nothing is compared with itself;
 *   - a contradiction that fails a rule is never deleted: its located passages
 *     stand as a documented statement and the rejected reading is kept with its
 *     reason; an entry with no located passage is [I] inference;
 *   - every passage that was not located is kept in Section 7, and the fact
 *     check counts only the statements actually checked;
 * and the layout: sections 0-13, Appendices A-G, independence PENDING, the
 * final submission gate CLOSED, no severity band printed.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

let pass = 0, fail = 0;
const ok = (c, n) => { if (c) pass++; else { fail++; console.log('  ✗ FAIL: ' + n); } };

console.log('======================================================');
console.log('RUN  preliminary-review.test.mjs');
console.log('======================================================\n');

const require = createRequire(import.meta.url);
const g = globalThis;
g.window = g;
g.self = g;
new Function('window', 'self', 'globalThis', read('vendor/pdf-lib.min.js'))(g, g, g);
const R = require('../forensic-report.js');
const E = require('../forensic-engine-page.js');

const pages = [
  'Invoice INV-22 dated 3 March 2025. The supplier states: "The goods were delivered in full on 3 March 2025" to the buyer.',
  'Letter from the buyer. "No goods were ever delivered under invoice INV-22" according to the buyer manager.',
  'The agreement says "the deposit is R100,000" and later "the deposit is R120,000" in the same clause.',
  'Annexure B is referred to but not attached. The parties met on 4 April 2025 and the meeting was cordial.',
  'Statement of account. The supplier states again: "The goods were delivered in full on 3 March 2025".'
];
const two = { type: 'CT01', severity: 4, findingClass: 'CONTRADICTION', location: 'Pages 1, 2',
  evidence: '"The goods were delivered in full on 3 March 2025" — yet "No goods were ever delivered under invoice INV-22"',
  anchor: { where: [1, 2], quote: ['The goods were delivered in full on 3 March 2025', 'No goods were ever delivered under invoice INV-22'] } };
const samePage = { type: 'CT02', severity: 3, findingClass: 'CONTRADICTION', location: 'Page 3',
  evidence: '"the deposit is R100,000" vs "the deposit is R120,000"', anchor: { where: [3] } };
const selfCompare = { type: 'CT01', severity: 3, findingClass: 'CONTRADICTION', location: 'Pages 1, 5',
  evidence: '"The goods were delivered in full on 3 March 2025" vs "The goods were delivered in full on 3 March 2025"', anchor: { where: [1, 5] } };
const invented = { type: 'CT15', severity: 3, findingClass: 'CONTRADICTION', location: 'Page 1',
  evidence: '"The goods were delivered in full on 3 March 2025" vs "the buyer paid R999,999 in cash on delivery"', anchor: { where: [1] } };
const oneSide = { type: 'CT01', severity: 3, findingClass: 'CONTRADICTION', location: 'Page 2',
  evidence: 'The record states "No goods were ever delivered under invoice INV-22"', anchor: { where: [2], quote: ['No goods were ever delivered under invoice INV-22'] } };
const tension = { type: 'CT07', severity: 2, findingClass: 'TENSION', location: 'Page 4',
  evidence: 'The record states "the meeting was cordial"', anchor: { where: [4], quote: ['the meeting was cordial'] } };
const unlocated = { type: 'CT07', severity: 2, findingClass: 'TENSION', location: 'Page 4',
  evidence: 'The record states "the shipment left the harbour on a Friday"', anchor: { where: [4], quote: ['the shipment left the harbour on a Friday'] } };
const described = { type: 'CT16', severity: 2, findingClass: 'TENSION', location: 'Page 3',
  evidence: 'Multiple currencies without conversion (R) on financial document(s) at page(s) 3.', anchor: { where: [3], quote: [] } };
const missing = { type: 'CT31', severity: 2, findingClass: 'COMPLETENESS', location: 'Page 4',
  evidence: 'The record refers to "Annexure B is referred to but not attached"', anchor: { where: [4] } };
const duplicate = Object.assign({}, two, { severity: 3 });
const candidate = { source: 'ai', type: 'AI', location: 'Page 2', evidence: '"No goods were delivered under the invoice" vs "goods delivered in full"' };
const findings = [two, samePage, selfCompare, invented, oneSide, tension, unlocated, described, missing, duplicate, candidate];

// ---- the register: hard rules ---------------------------------------------
{
  const reg = R._voPreliminaryRegister({ findings }, { pageTexts: pages });
  ok(reg.presenceChecked === true, 'the register locates quotations when the sealed page text is supplied');
  const byD = (f) => reg.documentary.find(e => e.f === f);
  const byI = (f) => reg.inference.find(e => e.f === f);
  ok(reg.documentary.length === 6, 'every finding with a located passage is [D] (' + reg.documentary.length + ')');
  const d = reg.documentary[0];
  ok(d.f === two && d.kind === 'contradiction' && d.tag === 'D' && d.id === 'D-01' && d.pageA === 1 && d.pageB === 2, 'the two-page, two-quote contradiction is D-01, a documented contradiction on PDF 1 and PDF 2');
  ok(d.status === 'Confirmed documentary contradiction' && d.reasons.length === 0, 'the documented contradiction has no failed rule');
  ok(reg.documentary.filter(e => e.kind === 'contradiction').length === 1, 'only the two-page, two-quote contradiction is a documented contradiction');
  for (const e of reg.documentary.filter(x => x.kind === 'contradiction')) {
    ok(e.sides && e.sides.a && e.sides.b && e.sides.a !== e.sides.b && e.pageA !== e.pageB, e.id + ': quote A differs from quote B, on two different pages');
    ok(String(R._narrativeMeaning(e.f) || '').trim().length > 0, e.id + ': the contradiction field is not blank');
  }
  for (const e of reg.documentary.filter(x => x.kind === 'statement')) {
    ok(e.status === 'Documented statement' && e.passages.some(p => p.pages.length > 0), e.id + ': a documented statement rests on a passage located in the sealed bundle');
  }
  ok(byD(tension) && byD(tension).kind === 'statement' && byD(tension).passages.length === 1 && byD(tension).passages[0].pages.join() === '4',
    'a single located statement is a [D] finding without any contradiction (master prompt v2 §4)');
  ok(byD(samePage) && /same page/.test(byD(samePage).rejected.join(' ')) && byD(samePage).passages.length === 2,
    'a contradiction with both sides on one page keeps both passages as a documented statement; the reading is rejected (same page)');
  ok(byD(selfCompare) && /self-comparison/.test(byD(selfCompare).rejected.join(' ')) && byD(selfCompare).passages.length === 1 && byD(selfCompare).passages[0].twice === true,
    'a passage compared with itself is one documented statement; the reading is rejected (self-comparison)');
  const inv = byD(invented);
  ok(inv && /side B was not relocated/.test(inv.rejected.join(' ')) && inv.passages.length === 2 && inv.passages[0].pages.includes(1) && inv.passages[1].pages.length === 0,
    'a contradiction with an invented side keeps the located side as a statement; the invented side is not located');
  ok(byD(oneSide) && /only one side/.test(byD(oneSide).rejected.join(' ')), 'a one-sided contradiction keeps its located side as a documented statement');
  ok(byI(unlocated) && byI(unlocated).tag === 'I' && /not located in the sealed bundle/.test(byI(unlocated).reasons.join(' ')), 'a statement whose passage is not located is [I], never [D]');
  ok(byI(described) && byI(described).sides === null && /no verbatim passage/.test(byI(described).reasons.join(' ')), 'an entry that quotes no verbatim passage is [I]');
  ok(reg.examination.length === 1 && reg.examination[0].f === missing && reg.examination[0].tag === 'E', 'a completeness item is [E]');
  ok(reg.duplicates === 1 && reg.duplicateLog.length === 1 && reg.duplicateLog[0].first === d && !reg.documentary.concat(reg.inference).some(e => e.f === duplicate),
    'a finding quoting the same pair of passages is counted once and logged with the entry it repeats');
  // A single passage quoted by two findings is counted once (Sourcery item l).
  const repeat1 = Object.assign({}, tension), repeat2 = Object.assign({}, tension, { severity: 1 });
  const regRep = R._voPreliminaryRegister({ findings: [repeat1, repeat2] }, { pageTexts: pages });
  ok(regRep.duplicates === 1 && regRep.documentary.length === 1 && regRep.factCheck.submitted === 1,
    'a single passage quoted by two findings is counted once in the fact check and logged as a repeat');
  // A one-word cue beside a real quotation is not a passage (Sourcery item m).
  const cueBeside = { type: 'CT07', severity: 2, findingClass: 'TENSION', location: 'Page 4',
    evidence: 'The record states "cropped" and "the meeting was cordial"', anchor: { where: [4], quote: ['cropped', 'the meeting was cordial'] } };
  const regCB = R._voPreliminaryRegister({ findings: [cueBeside] }, { pageTexts: pages });
  ok(regCB.documentary.length === 1 && regCB.documentary[0].passages.length === 1 && regCB.documentary[0].passages[0].text === 'the meeting was cordial',
    'a one-word cue beside a real quotation is not a passage: only the quotation is counted');
  ok(reg.exceptions.length === 4 && reg.exceptions.every(e => e.cls === 'CONTRADICTION' && e.rejected.length > 0), 'every rejected contradiction reading is kept with its reason');
  ok(reg.factCheck.submitted === 11 && reg.factCheck.located === 9, 'the fact check counts every submitted passage, the completeness quotation included, and every located one (' + JSON.stringify(reg.factCheck) + ')');
  ok(!reg.documentary.concat(reg.inference, reg.examination).some(e => e.f === candidate), 'an AI-raised candidate never enters any register');
  // Without the sealed text nothing can be located, so nothing is [D] and nothing counts as checked.
  const blind = R._voPreliminaryRegister({ findings }, {});
  ok(blind.presenceChecked === false && blind.documentary.length === 0 && blind.factCheck.submitted === 0 && blind.inference.some(e => /was not available/.test(e.reasons.join(' '))),
    'without the sealed page text no entry enters the register, nothing is counted as checked, and the reason is stated');
  // OCR-recovered pages: not a documented contradiction; the passages stand with context LIMITED.
  const ocr = R._voPreliminaryRegister({ findings: [two] }, { pageTexts: pages, ocrPages: [1, 2] });
  ok(ocr.documentary.length === 1 && ocr.documentary[0].kind === 'statement' && ocr.documentary[0].contextLimited === true && /OCR-recovered/.test(ocr.documentary[0].rejected.join(' ')),
    'a contradiction on OCR-recovered pages is not a documented contradiction; its passages stand as a statement with context LIMITED');
}

// ---- the not-found register: closest match, never a guess -------------------
{
  const norms = R._voPrelimPageIndex(pages);
  const hit = R._voPrelimNotFound('No goods were ever delivered under invoice INV-22', norms);
  ok(hit.found === true && hit.pages.join(',') === '2', 'a quotation present in the bundle is found on its page');
  const para = R._voPrelimNotFound('No goods were delivered under the invoice', norms);
  ok(para.found === false && para.closest && para.closest.page === 2 && para.closest.similarity >= 70 && /OCR or paraphrase/.test(para.classification),
    'a paraphrase is not found, with the closest page and its similarity (' + JSON.stringify(para.closest) + ')');
  const none = R._voPrelimNotFound('the buyer paid nine hundred thousand in cash', norms);
  ok(none.found === false && /not present in the sealed bundle/.test(none.classification), 'an invented quotation is classified as not present');
  ok(R._voPrelimLocate('too short', norms).length === 0, 'a quotation under ten characters is never relocated by accident');
}

// ---- the rendered review --------------------------------------------------
{
  const bytes = await R.buildHumanReport({
    findings: { findings, totalFindings: findings.length },
    documents: [{ name: 'bundle.pdf', pageCount: 5, sha512: 'ab'.repeat(64), sealId: 'VO-ABABABABABAB', bytes: 123456 }],
    generatedAt: '2026-12-21T10:00:00Z',
    quoteSources: pages,
    humanFindings: findings.filter(f => f.source !== 'ai').map((f, i) => ({ id: 'F' + (i + 1), f })),
    humanSections: {},
    humanProvenance: { model: '@cf/meta/llama-3.3-70b-instruct-fp8-fast', contract: 'human-v1', recordContext: { suppliedPageCount: 2, totalPages: 5 } },
    images: { logo: new Uint8Array([0]), watermark: new Uint8Array([0]) },
    ots: { submitted: true }
  });
  const pdf = await g.PDFLib.PDFDocument.load(bytes);
  let T = '';
  for (let i = 0; i < pdf.getPageCount(); i++) T += ' ' + (await E.extractPageText(bytes, i, pdf)).join(' ');
  T = T.replace(/\s+/g, ' ');
  const H6 = '6. DOCUMENTED FINDINGS', H7 = '7. NOT FOUND, REJECTED, OR NOT READ IN THE SEALED BUNDLE';
  const heads = ['0. DOCUMENT STATUS AND USE', '1. READING CONVENTION', '2. CONTENTS', '3. EXECUTIVE SUMMARY',
    '4. SCOPE, SOURCE IDENTITY AND LIMITATIONS', '5. METHODOLOGY AND CORPUS CONTROL', H6, H7,
    '8. FINANCIAL / NUMERICAL RECONCILIATION', '9. CHRONOLOGY',
    '10. MISSING DOCUMENTS REGISTER', '11. MATTERS RESOLVED, LIMITED OR NOT ESTABLISHED',
    '12. PRESERVATION AND FURTHER EXAMINATION', '13. CONCLUSION',
    'APPENDIX A. CORPUS MAP AND DUPLICATE CONTROL', 'APPENDIX B. RULE COVERAGE AND VERIFICATION LOG',
    'APPENDIX C. LEGAL REFERENCES', 'APPENDIX D. QA EXCEPTIONS AND CERTIFICATION GATE', 'APPENDIX E. GLOSSARY',
    'APPENDIX F. DETACHED SHA-512 MANIFEST', 'APPENDIX G. INFERENCE REGISTER'];
  let at = T.indexOf('CONTENTS') + 1, inOrder = true;
  for (const h of heads.filter(x => x !== '2. CONTENTS')) {
    const i = T.indexOf(h, at);
    if (i < 0) { inOrder = false; ok(false, 'heading present in order: ' + h); } else at = i;
  }
  ok(inOrder, 'sections 0-13 and Appendices A-G print in the template order');
  ok(/6\. DOCUMENTED FINDINGS . PRESENCE IN SEALED BUNDLE VERIFIED/.test(T), 'Section 6 carries the founder\'s title: documented findings, presence in sealed bundle verified');
  ok(/PRELIMINARY FORENSIC DOCUMENTARY REVIEW/.test(T) && /STATUS: PRELIMINARY/.test(T) && /not court-ready certification/.test(T), 'the cover names the review and its preliminary status');
  ok(/Source Seal ID: VO-ABABABABABAB/.test(T) && /120\.6 KB/.test(T), 'the cover carries the source seal ID and the source size');
  ok(/Independence \(second analyst\) PENDING/.test(T) && /Final submission gate CLOSED/.test(T) && /Peer and legal review NOT PERFORMED/.test(T), 'the controls table keeps independence PENDING and the gate CLOSED');
  ok(/It does not find fraud, theft, a false statement under oath, forgery, cybercrime or evidence tampering by anyone, and it names no one guilty or liable\./.test(T), 'the controlling qualification names what the review does not find');
  ok(/The AI reads and writes; the engine verifies and seals; identifiable humans review; the court decides\./.test(T), 'Section 0 states the principle in the founder\'s one line');
  ok(/Any later alteration produces a different fingerprint and fails verification against the sealed original\./.test(T) &&
    /If a false statement was sealed, that statement is sealed into the evidence exactly as it was submitted, so that it can be compared, challenged and judged\./.test(T) &&
    /That a sealed statement exists is a documentary fact; its legal significance is for the court\./.test(T), 'Section 0 states what the seal fixes (master prompt v2 §2)');
  ok(/Fact check\s+9 of 13 submitted factual statements located in the sealed bundle; the other 4 are listed in Section 7 \(4 not located\)/.test(T), 'the controls table carries the fact check, counting only statements actually checked');
  ok(/VO-9A4F3C5E825C/.test(T) && /VO-9E51D3F507E6/.test(T) && /The AI narrator was given the compacted v6\.1 directives, not the v8\.0 FINAL text\./.test(T), 'the governing Constitution versions and seals are recorded, and the narrator\'s v6.1 brief is disclosed');
  ok(/@cf\/meta\/llama-3\.3-70b-instruct-fp8-fast \(run in the cloud on Cloudflare Workers AI, called by the Verum Omnis server\)\. Sealed-bundle text sent to it: 2 of 5 pages/.test(T), 'the model and where it ran are named, with the pages sent to it (master prompt v2 §11)');
  ok(/"the account identified as"/.test(T), 'the reading convention keeps an account name from becoming an assumed identity');
  ok(!/perjur/i.test(T), 'the review never prints the word perjury outside candidate law (ruling 7)');
  const reg6 = T.slice(T.lastIndexOf(H6), T.lastIndexOf(H7));
  ok(/D-01/.test(reg6) && /D-06/.test(reg6) && !/I-0\d/.test(reg6), 'Section 6 carries [D] entries only');
  ok(reg6.indexOf('Documented contradictions') >= 0 && reg6.indexOf('Documented contradictions') < reg6.indexOf('Documented statements'), 'contradictions stand before statements');
  ok(/Claim A \(PDF 1; Source Seal VO-ABABABABABAB\)/.test(reg6) && /Counter-material B \(PDF 2; Source Seal VO-ABABABABABAB\)/.test(reg6), 'a documented contradiction names its two pages and the source seal');
  ok(/Statement \(PDF 4; Source Seal VO-ABABABABABAB\): "the meeting was cordial"/.test(reg6), 'a documented statement prints its exact passage, page and source seal');
  ok(/Engine's reading \[I\]:/.test(reg6) && /It is an interpretation, not part of the documentary record\./.test(reg6), 'the engine\'s reading of a statement is labelled [I], apart from the documentary record');
  ok(/The engine recorded this as a contradiction\. That reading was not confirmed because the two sides are the same passage \(a self-comparison\)/.test(reg6), 'a rejected contradiction reading is stated with its reason');
  ok(/it is one passage, not two/.test(reg6), 'a passage quoted twice prints once');
  ok(/Required resolution:/.test(reg6) && /no legal breach is inferred/.test(reg6) && /PASS \(PDF 1; PDF 2\) NOT CHECKED PENDING PROVISIONAL/.test(reg6) && /PASS \(PDF 4\) NOT CHECKED PENDING PROVISIONAL/.test(reg6),
    'each entry carries its required resolution, no legal breach, and the verification row');
  const top = T.slice(T.lastIndexOf('Principal provisional findings ([D] only)'), T.lastIndexOf('Financial and digital position'));
  ok(/D-01/.test(top) && /\[D\] contradiction/.test(top) && /\[D\] statement/.test(top) && !/I-0\d|E-0\d/.test(top), 'the principal findings table is [D] only, contradictions and statements');
  ok(/The sealed bundle contains 1 confirmed documentary contradiction .* and 5 documented statements/.test(T), 'the principal conclusion counts contradictions and statements');
  ok(!/\b(?:CRITICAL|HIGH|MODERATE|MEDIUM|LOW)\b/.test(T.replace(/Constitution v[\d.]+[^.]*\./g, '')), 'no severity band is printed (§15.2)');
  ok(!/\bverified\b/i.test(T.slice(0, T.lastIndexOf('APPENDIX D. QA EXCEPTIONS')).replace(/presence in sealed bundle verified/gi, '')), 'no section before the carried rules calls anything verified, beyond the founder\'s "presence in sealed bundle verified"');
  const g7 = T.slice(T.lastIndexOf('APPENDIX G. INFERENCE REGISTER'));
  ok(/Question for the court/.test(g7) && /not located in the sealed bundle/.test(g7) && /no verbatim passage is quoted/.test(g7), 'the inference register sets out each [I] entry as a question for the court, with its reason');
  ok(!/warrants investigation|misleading the court/i.test(T), 'no finding says it warrants investigation of misleading the court');
  const s7 = T.slice(T.lastIndexOf(H7), T.lastIndexOf('8. FINANCIAL / NUMERICAL RECONCILIATION'));
  ok((s7.match(/NOT FOUND at the presence check/g) || []).length === 4 && /Closest match PDF/.test(s7), 'Section 7 keeps every passage that was not located, with the closest match (' + (s7.match(/NOT FOUND at the presence check/g) || []).length + ')');
  ok(/the shipment left the harbour on a Friday/.test(s7) && /the buyer paid R999,999 in cash on delivery/.test(s7), 'Section 7 keeps the proposed text of each engine quotation not located');
  ok(/Contradiction readings rejected/.test(s7) && (s7.match(/rejected at the documentary-rule check because/g) || []).length === 4 && /Its located passages stand as a documented statement in Section 6\./.test(s7),
    'Section 7 keeps every rejected contradiction reading with its stage and reason');
  const s8 = T.slice(T.lastIndexOf('8. FINANCIAL / NUMERICAL RECONCILIATION'), T.lastIndexOf('9. CHRONOLOGY'));
  const s8d4 = s8.slice(s8.indexOf('D-04 [D]'), s8.indexOf('I-02 [I]'));
  ok(/^D-04 \[D\] Amount Discrepancy \(PDF 1\): "The goods were delivered in full on 3 March 2025"/.test(s8d4) && !/R999,999/.test(s8d4),
    'Section 8 shows a [D] entry\'s located passages only, never a figure from a passage that was not located');
  ok(/The engine quoted this passage on both sides of the entry; it is one passage, not two\./.test(T) && /What the passages show, and whether they matter, is for the court\./.test(T), 'a passage quoted on both sides prints once, and two passages are spoken of in the plural');
  ok(/The record contains D-01: PDF 1 against PDF 2; D-02: a documented statement at PDF \d/.test(T) && /What each shows, and the explanation for each, belongs to the court\./.test(T), 'the conclusion states what the record contains and leaves the explanation to the court');
  ok(/The verdict on any named person is reserved for the court\./.test(T), 'the verdict is reserved');
  ok(/the same two passages as D-01; omitted from the register as a repeat\./.test(T), 'Appendix A lists each repeat with the entry it repeats');
  ok(/Every \[D\] entry is a verbatim passage located in the sealed bundle at its page; fact check: 9 of 13 submitted factual statements located in the sealed bundle/.test(T), 'the cover carries the fact check');
  ok(/AI narrator: @cf\/meta\/llama-3\.3-70b-instruct-fp8-fast \(run in the cloud on Cloudflare Workers AI/.test(T), 'the provenance record names the model and where it ran');
}

// ---- the Greensky run of 21 December 2026 -----------------------------------
// The live 451-page bundle recorded eight findings and no contradiction, and
// the review it produced pointed at a list that did not exist, passed a gate
// with nothing to check, printed one passage as two, printed the engine's own
// words as a quotation, printed the model's section titles as [AI]
// observations and printed the "fi" ligature as "?".
{
  const gsPages = [
    'Cover letter to the complaints office.',
    'Message thread. One day you will say to yourself that I was wrong and that it was fair. Read it again.',
    'Invoice in R and USD without conversion. The total is R 4,000 and USD 220.',
    'Letter. The report covers the oversight of regional \uFB01nancial systems and their controls.',
    'Email. Because the meeting was refused, the second company went ahead with the order.'
  ];
  const contained = { type: 'CT01', severity: 3, findingClass: 'TENSION', location: 'Page 2',
    evidence: 'The record carries an explicit admission ("i was wrong"): "One day you will say to yourself that I was wrong and that it was fair"',
    anchor: { where: [2], quote: ['i was wrong', 'One day you will say to yourself that I was wrong and that it was fair'] } };
  const figure = { type: 'CT16', severity: 2, findingClass: 'TENSION', location: 'Page 3',
    evidence: 'Multiple currencies without conversion (R, USD) on financial document(s) at page(s) 3. Whether a conversion was required is for the record, not the engine.',
    anchor: { where: [3], quote: [] } };
  const ligature = { type: 'CT47', severity: 2, findingClass: 'BEHAVIORAL', location: 'Page 4',
    evidence: 'Coercive-conduct indicators: example passage: "The report covers the oversight of regional \uFB01nancial systems and their controls"',
    anchor: { where: [4], quote: ['The report covers the oversight of regional \uFB01nancial systems and their controls'] } };
  const single = { type: 'CT01', severity: 3, findingClass: 'TENSION', location: 'Page 5',
    evidence: 'A party gives their own account: "Because the meeting was refused, the second company went ahead with the order"',
    anchor: { where: [5], quote: ['Because the meeting was refused, the second company went ahead with the order'] } };
  const gsFindings = [single, contained, figure, ligature];

  const reg = R._voPreliminaryRegister({ findings: gsFindings }, { pageTexts: gsPages });
  const byD = (f) => reg.documentary.find(e => e.f === f);
  const byI = (f) => reg.inference.find(e => e.f === f);
  ok(reg.documentary.length === 3 && reg.documentary.every(e => e.kind === 'statement') && reg.exceptions.length === 0,
    'with no contradiction recorded, each located passage is still a documented statement (master prompt v2 §4), and no reading is rejected');
  ok(byD(contained) && byD(contained).samePassage === false && byD(contained).passages.length === 1 && /One day you will say/.test(byD(contained).passages[0].text), 'a short cue inside the other quote is not a passage: the longer quotation is printed whole, once');
  // A quotation inside a longer one (Sourcery items c and m): on the same pages
  // it is one passage; on other pages both stand, and neither is dropped.
  const nestPages = [
    'Message thread. One day you will say to yourself that I was wrong and that it was fair. Read it again.',
    'Ledger. The shipment was booked on 1 March 2025 and the goods were delivered in full on 3 March 2025.',
    'Note. The goods were delivered in full on 3 March 2025.'
  ];
  const nestedSame = { type: 'CT01', severity: 3, findingClass: 'TENSION', location: 'Page 1',
    evidence: 'The record repeats a sentence: "One day you will say to yourself that I was wrong and that it was fair"',
    anchor: { where: [1], quote: ['One day you will say to yourself', 'One day you will say to yourself that I was wrong and that it was fair'] } };
  const nestedApart = { type: 'CT01', severity: 3, findingClass: 'TENSION', location: 'Pages 2, 3',
    evidence: 'The record repeats a phrase: "the goods were delivered in full on 3 March 2025" and "the shipment was booked on 1 March 2025 and the goods were delivered in full on 3 March 2025"',
    anchor: { where: [2, 3], quote: ['the goods were delivered in full on 3 March 2025', 'the shipment was booked on 1 March 2025 and the goods were delivered in full on 3 March 2025'] } };
  const nestR = R._voPreliminaryRegister({ findings: [nestedSame, nestedApart] }, { pageTexts: nestPages });
  const nSame = nestR.documentary.find(e => e.f === nestedSame), nApart = nestR.documentary.find(e => e.f === nestedApart);
  ok(nSame && nSame.samePassage === true && nSame.passages.length === 1 && nSame.passages[0].twice === true && /that I was wrong/.test(nSame.passages[0].text),
    'a quotation inside a longer one, on the same pages, is one passage, printed whole once');
  ok(nApart && nApart.passages.length === 2 && nApart.passages.every(p => p.state === 'located') && nApart.passages[0].pages.join() === '2,3' && nApart.passages[1].pages.join() === '2',
    'a quotation inside a longer one, located on other pages, is kept as its own passage and neither is dropped');
  ok(byI(figure) && byI(figure).sides === null, 'a record-figure finding\'s description is never taken as a quotation');
  ok(byD(single) && byD(single).samePassage === false && byD(single).sides.b === '' && byD(single).passages.length === 1, 'a one-passage entry keeps its single passage');
  // One anchored quotation, cut by the engine with "...", whose evidence holds
  // no closed quotation: the anchor is kept, not thrown away for none.
  const cutQuote = { type: 'CT47', severity: 2, findingClass: 'BEHAVIORAL', location: 'Page 4',
    evidence: 'Coercive-conduct indicators: pressure language appears on 1 page(s) (4). Example passage: "The report covers the oversight of regional \uFB01nancial systems and...',
    anchor: { where: [4], quote: ['The report covers the oversight of regional \uFB01nancial systems and...'] } };
  const regQ = R._voPreliminaryRegister({ findings: [cutQuote] }, { pageTexts: gsPages });
  ok(regQ.documentary.length === 1 && regQ.documentary[0].kind === 'statement' && regQ.documentary[0].passages[0].pages.join() === '4',
    'a single anchored quotation cut with "..." is kept and located, not discarded for the evidence\'s unclosed quote');
  // A one-word cue the engine anchors ("cropped") is its label, not a passage.
  const cue = { type: 'CT28', severity: 2, findingClass: 'TENSION', location: 'Page 3',
    evidence: 'The record references "cropped" beside an image; examine the image against its original', anchor: { where: [3], quote: ['cropped'] } };
  const regCue = R._voPreliminaryRegister({ findings: [cue] }, { pageTexts: gsPages });
  ok(regCue.documentary.length === 0 && regCue.inference[0].sides === null && regCue.factCheck.submitted === 0,
    'a one-word cue is never a passage: no statement, nothing counted as checked');
  const shortNf = R._voPrelimNotFound('cropped', R._voPrelimPageIndex(gsPages));
  ok(shortNf.found === false && shortNf.closest === null && /too short to locate/.test(shortNf.classification), 'a quotation under ten characters is reported as too short, never as a near miss');
  const ctr = { type: 'CT01', severity: 3, findingClass: 'CONTRADICTION', location: 'Page 2', evidence: contained.evidence, anchor: contained.anchor };
  const regC = R._voPreliminaryRegister({ findings: [ctr] }, { pageTexts: gsPages });
  ok(regC.documentary.length === 1 && regC.documentary[0].kind === 'statement' && /only one side/.test(regC.exceptions[0].rejected.join(' ')), 'a contradiction whose second side is only a cue inside the first is never a documented contradiction; kept as a statement with its reason');

  ok(R._voTitleOnlySentence('[AI] CRITICAL EVIDENCE ANALYSIS.') === true && R._voTitleOnlySentence('COERCIVE CONDUCT.') === true, 'an all-capitals section title is recognised as a title');
  ok(R._voTitleOnlySentence('INSUFFICIENT.') === false && R._voTitleOnlySentence('INSUFFICIENT EVIDENCE ON PAGE 4.') === false, 'the gap answer INSUFFICIENT is a statement, not a title');
  ok(R._voTitleOnlySentence('The record states this [F1].') === false && R._voTitleOnlySentence('SUMMARY.') === false, 'prose and a one-word label are not titles');
  const sc = R._scrubNarrative('[AI] COERCIVE CONDUCT. The record states that a party gives an account [F1, p. 5].', null, null);
  ok(sc.text === 'The record states that a party gives an account [F1, p. 5].' && sc.kept === 1 && sc.dropped === 0 && sc.titles === 1,
    'a title is set aside, not printed as [AI] and not counted as prose the gate refused (' + JSON.stringify(sc) + ')');
  const wsrc = read('worker/verum-rules.js');
  const wfn = wsrc.slice(wsrc.indexOf('function humanTitleOnly('), wsrc.indexOf('__name(humanTitleOnly'));
  const humanTitleOnly = new Function(wfn + '; return humanTitleOnly;')();
  ok(humanTitleOnly('[AI] CRITICAL EVIDENCE ANALYSIS.') === true && humanTitleOnly('INSUFFICIENT.') === false && humanTitleOnly('The record states X [F1].') === false,
    'the Worker recognises the same titles');
  const fragAt = wsrc.indexOf('function humanIncompleteFragment(');
  ok(wsrc.indexOf('if (humanTitleOnly(t)) return true;', fragAt) > fragAt && wsrc.indexOf('if (humanTitleOnly(t)) return true;', fragAt) < wsrc.indexOf('__name(humanIncompleteFragment', fragAt),
    'the Worker never labels a title as an [AI] observation');

  const bytes = await R.buildHumanReport({
    findings: { findings: gsFindings, totalFindings: gsFindings.length },
    documents: [{ name: 'gs.pdf', pageCount: 5, sha512: 'cd'.repeat(64), sealId: 'VO-CDCDCDCDCDCD', bytes: 4096 }],
    generatedAt: '2026-12-21T10:00:00Z',
    quoteSources: gsPages,
    humanFindings: gsFindings.map((f, i) => ({ id: 'F' + (i + 1), f })),
    humanSections: {
      executive_summary: { provenance: 'ai', text: 'Page 5 states that the second company went ahead with the order [F1, p. 5].' },
      chronology: { provenance: 'ai', text: 'Page 2 states that a message was sent in the thread [F2, p. 2].' },
      critical_evidence: { provenance: 'ai', text: '[AI] CRITICAL EVIDENCE ANALYSIS.' }
    },
    images: { logo: new Uint8Array([0]), watermark: new Uint8Array([0]) },
    ots: { submitted: true }
  });
  const pdf = await g.PDFLib.PDFDocument.load(bytes);
  let T = '';
  for (let i = 0; i < pdf.getPageCount(); i++) T += ' ' + (await E.extractPageText(bytes, i, pdf)).join(' ');
  T = T.replace(/\s+/g, ' ');
  ok(/The sealed bundle contains 3 documented statements/.test(T) && !/Appendix D says which rule each one failed/.test(T), 'the executive summary counts the documented statements');
  const reg6 = T.slice(T.lastIndexOf('6. DOCUMENTED FINDINGS'), T.lastIndexOf('7. NOT FOUND, REJECTED, OR NOT READ IN THE SEALED BUNDLE'));
  ok(/Statement \(PDF 5; Source Seal VO-CDCDCDCDCDCD\): "Because the meeting was refused, the second company went ahead with the order"/.test(reg6), 'Section 6 prints the single statement with its page');
  ok((reg6.match(/One day you will say/g) || []).length === 1 && !/Statement 1 \(PDF 2[^)]*\): "i was wrong"/.test(reg6), 'Section 6 prints a passage once, and a short cue inside it is not printed as a statement of its own');
  ok(/Only one passage is quoted for this entry/.test(reg6) && /What the passage shows, and whether it matters/.test(reg6), 'a one-passage entry under a two-place rule says only one passage is quoted');
  ok(/held only its own title, so nothing of it is printed/.test(reg6) && /Each entry above stands on its quoted passages, located in the sealed bundle/.test(reg6), 'a title-only AI section falls back to the deterministic record');
  ok(!/\[AI\] CRITICAL|CRITICAL EVIDENCE ANALYSIS/.test(T), 'the model\'s section title never prints as an [AI] observation');
  const appD = T.slice(T.lastIndexOf('APPENDIX D. QA EXCEPTIONS'), T.lastIndexOf('APPENDIX E. GLOSSARY'));
  ok(/None: the engine recorded no contradiction in this bundle, so no reading was rejected\./.test(appD) && !/every contradiction the engine recorded met/.test(appD), 'Appendix D does not claim every contradiction met the rules when there were none');
  ok(/PASS for every submitted quotation; fact check: all 3 submitted factual statements located in the sealed bundle\./.test(appD), 'the certification gate carries the fact check');
  ok(/Fact check\s+All 3 submitted factual statements located in the sealed bundle\./.test(T), 'the controls table carries the fact check');
  ok(/Rejected readings None\./.test(T), 'the controls table rejects no reading when no contradiction was recorded');
  ok(/The server did not record which model wrote the AI sections of this run\./.test(T) && !/Not run: nothing in this review is AI-written/.test(T), 'an AI-written run with no recorded model never claims nothing was AI-written');
  const g7 = T.slice(T.lastIndexOf('APPENDIX G. INFERENCE REGISTER'));
  ok(!/Passage A \(not located\): "Multiple currencies/.test(g7) && /The record \(p\. 3\): Multiple currencies/.test(g7), 'Appendix G never prints the engine\'s description as a quotation');
  ok(/regional financial systems/.test(T) && !/regional \? ?nancial/.test(T), 'the fi ligature prints as fi, never as ?');
  ok(!/\b(?:CRITICAL|HIGH|MODERATE|MEDIUM|LOW)\b/.test(T.replace(/Constitution v[\d.]+[^.]*\./g, '')), 'no severity band word prints in the empty-register review');
}

// ---- the engine never reads its own review as evidence ----------------------
{
  const src = read('src/engine/22-page-anchor-backfill.js');
  ok(/PRELIMINARY\\s\+\(\?:FORENSIC\\s\+\)\?DOCUMENTARY\\s\+REVIEW/.test(src), 'the masthead pattern recognises a re-uploaded preliminary review');
}

console.log('\n[preliminary-review] PASS=' + pass + ' FAIL=' + fail);
if (fail) { console.log('[preliminary-review] FAILED'); process.exit(1); }
console.log('[preliminary-review] ALL GREEN');
