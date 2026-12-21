/**
 * The Preliminary Forensic Documentary Review (founder direction, 21 December
 * 2026; the Greensky Preliminary Forensic Report is the template, and the AI
 * Paralegal Protocol companion's step 3 is the check).
 *
 * The AI paralegal explains the sealed documents; the engine double-checks it.
 * These locks pin the hard rules for the contradiction register:
 *   - the register and the principal findings table carry [D] entries only;
 *   - side A's page differs from side B's page, and quote A differs from quote B;
 *   - the contradiction field is never blank, and nothing is compared with itself;
 *   - both quoted sides are relocated in the sealed page text before an entry stands;
 *   - an entry that fails a rule is never deleted: it moves to the inference
 *     register with the rule it failed;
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
const missing = { type: 'CT31', severity: 2, findingClass: 'COMPLETENESS', location: 'Page 4',
  evidence: 'The record refers to "Annexure B is referred to but not attached"', anchor: { where: [4] } };
const duplicate = Object.assign({}, two, { severity: 3 });
const candidate = { source: 'ai', type: 'AI', location: 'Page 2', evidence: '"No goods were delivered under the invoice" vs "goods delivered in full"' };
const findings = [two, samePage, selfCompare, invented, oneSide, tension, missing, duplicate, candidate];

// ---- the register: hard rules ---------------------------------------------
{
  const reg = R._voPreliminaryRegister({ findings }, { pageTexts: pages });
  ok(reg.presenceChecked === true, 'the register relocates quotations when the sealed page text is supplied');
  ok(reg.documentary.length === 1 && reg.documentary[0].f === two, 'only the two-page, two-quote contradiction is [D] (' + reg.documentary.length + ')');
  const d = reg.documentary[0];
  ok(d.tag === 'D' && d.id === 'D-01' && d.pageA === 1 && d.pageB === 2 && d.pageA !== d.pageB, 'the [D] entry carries side A on PDF 1 and side B on PDF 2');
  ok(d.status === 'Confirmed documentary contradiction' && d.reasons.length === 0, 'the [D] entry is a confirmed documentary contradiction with no failed rule');
  for (const e of reg.documentary) {
    ok(e.sides && e.sides.a && e.sides.b && e.sides.a !== e.sides.b, e.id + ': quote A differs from quote B');
    ok(String(R._narrativeMeaning(e.f) || '').trim().length > 0, e.id + ': the contradiction field is not blank');
  }
  const byF = (f) => reg.inference.find(e => e.f === f);
  ok(/same page/.test((byF(samePage) || {}).reasons.join(' ')), 'two sides on one page move to the inference register (same page)');
  ok(/self-comparison/.test((byF(selfCompare) || {}).reasons.join(' ')), 'a passage compared with itself moves to the inference register (self-comparison)');
  ok(/side B was not relocated/.test((byF(invented) || {}).reasons.join(' ')), 'a quotation not in the sealed bundle moves to the inference register (not relocated)');
  ok(/only one side/.test((byF(oneSide) || {}).reasons.join(' ')), 'a one-sided contradiction moves to the inference register');
  ok(byF(tension) && byF(tension).tag === 'I' && byF(tension).status === 'Inference', 'a tension is [I] inference, never in the register');
  ok(reg.examination.length === 1 && reg.examination[0].f === missing && reg.examination[0].tag === 'E', 'a completeness item is [E] examination');
  ok(reg.duplicates === 1 && !reg.inference.some(e => e.f === duplicate), 'a finding quoting the same pair of passages is counted once (duplicate control)');
  ok(reg.exceptions.length === 4 && reg.exceptions.every(e => e.cls === 'CONTRADICTION' && e.reasons.length > 0), 'every contradiction moved out of the register is an exception with its reason (Appendix D)');
  ok(!reg.documentary.concat(reg.inference, reg.examination).some(e => e.f === candidate), 'an AI-raised candidate never enters any register');
  // Without the sealed text nothing can be relocated, so nothing is [D].
  const blind = R._voPreliminaryRegister({ findings }, {});
  ok(blind.presenceChecked === false && blind.documentary.length === 0 && blind.inference.some(e => /was not available/.test(e.reasons.join(' '))),
    'without the sealed page text no entry enters the register, and the reason is stated');
  // OCR-recovered pages hold an entry back from the register.
  const ocr = R._voPreliminaryRegister({ findings: [two] }, { pageTexts: pages, ocrPages: [1, 2] });
  ok(ocr.documentary.length === 0 && /OCR-recovered/.test(ocr.inference[0].reasons.join(' ')), 'a contradiction resting on OCR-recovered pages stays out of the register');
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
    images: { logo: new Uint8Array([0]), watermark: new Uint8Array([0]) },
    ots: { submitted: true }
  });
  const pdf = await g.PDFLib.PDFDocument.load(bytes);
  let T = '';
  for (let i = 0; i < pdf.getPageCount(); i++) T += ' ' + (await E.extractPageText(bytes, i, pdf)).join(' ');
  T = T.replace(/\s+/g, ' ');
  const heads = ['0. DOCUMENT STATUS AND USE', '1. READING CONVENTION', '2. CONTENTS', '3. EXECUTIVE SUMMARY',
    '4. SCOPE, SOURCE IDENTITY AND LIMITATIONS', '5. METHODOLOGY AND CORPUS CONTROL', '6. PROVISIONAL CONTRADICTION REGISTER',
    '7. NOT-FOUND AND EXTRACTION REGISTER', '8. FINANCIAL / NUMERICAL RECONCILIATION', '9. CHRONOLOGY',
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
  ok(/PRELIMINARY FORENSIC DOCUMENTARY REVIEW/.test(T) && /STATUS: PRELIMINARY/.test(T) && /not court-ready certification/.test(T), 'the cover names the review and its preliminary status');
  ok(/Source Seal ID: VO-ABABABABABAB/.test(T) && /120\.6 KB/.test(T), 'the cover carries the source seal ID and the source size');
  ok(/Independence \(second analyst\) PENDING/.test(T) && /Final submission gate CLOSED/.test(T) && /Peer and legal review NOT PERFORMED/.test(T), 'the controls table keeps independence PENDING and the gate CLOSED');
  ok(/It does not find fraud, theft, a false statement under oath, forgery, cybercrime or evidence tampering by anyone\./.test(T), 'the controlling qualification names what the review does not find');
  ok(!/perjur/i.test(T), 'the review never prints the word perjury outside candidate law (ruling 7)');
  const reg6 = T.slice(T.lastIndexOf('6. PROVISIONAL CONTRADICTION REGISTER'), T.lastIndexOf('7. NOT-FOUND AND EXTRACTION REGISTER'));
  ok(/D-01/.test(reg6) && !/I-0\d/.test(reg6), 'Section 6 carries [D] entries only');
  ok(/Claim A \(PDF 1; Source Seal VO-ABABABABABAB\)/.test(reg6) && /Counter-material B \(PDF 2; Source Seal VO-ABABABABABAB\)/.test(reg6), 'each register entry names its two pages and the source seal');
  ok(/Required resolution:/.test(reg6) && /no legal breach is inferred/.test(reg6) && /PASS \(PDF 1; PDF 2\) PASS PENDING PROVISIONAL/.test(reg6), 'each entry carries its required resolution, no legal breach, and the verification row');
  const top = T.slice(T.lastIndexOf('Principal provisional findings ([D] only)'), T.lastIndexOf('Financial and digital position'));
  ok(/D-01/.test(top) && !/I-0\d|E-0\d/.test(top), 'the principal findings table is [D] only');
  ok(!/\b(?:CRITICAL|HIGH|MODERATE|MEDIUM|LOW)\b/.test(T.replace(/Constitution v[\d.]+[^.]*\./g, '')), 'no severity band is printed (§15.2)');
  ok(!/\bverified\b/i.test(T.slice(0, T.lastIndexOf('APPENDIX D. QA EXCEPTIONS'))), 'no section before the carried rules calls anything verified');
  const g7 = T.slice(T.lastIndexOf('APPENDIX G. INFERENCE REGISTER'));
  ok(/Question for the court/.test(g7) && /same page/.test(g7) && /self-comparison/.test(g7), 'the inference register sets out each [I] entry as a question for the court, with its reason');
  ok(!/warrants investigation|misleading the court/i.test(T), 'no finding says it warrants investigation of misleading the court');
  const s7 = T.slice(T.lastIndexOf('7. NOT-FOUND AND EXTRACTION REGISTER'), T.lastIndexOf('8. FINANCIAL / NUMERICAL RECONCILIATION'));
  ok(/NOT FOUND/.test(s7) && /Closest match PDF/.test(s7), 'the not-found register gives the closest match for an unrelocated quotation');
  ok(/The record contains D-01: PDF 1 against PDF 2\. The explanation for each belongs to the court\./.test(T), 'the conclusion states X against Y and leaves the explanation to the court');
  ok(/The verdict on any named person is reserved for the court\./.test(T), 'the verdict is reserved');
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
  const byF = (f) => reg.inference.find(e => e.f === f);
  ok(reg.documentary.length === 0 && reg.exceptions.length === 0, 'with no contradiction recorded, the register and the exceptions list are both empty');
  ok(byF(contained) && byF(contained).samePassage === true, 'a quote inside the other side\'s quote is one passage (samePassage)');
  ok(byF(figure) && byF(figure).sides === null, 'a record-figure finding\'s description is never taken as a quotation');
  ok(byF(single) && byF(single).samePassage === false && byF(single).sides.b === '', 'a one-passage entry keeps its single passage');
  const ctr = { type: 'CT01', severity: 3, findingClass: 'CONTRADICTION', location: 'Page 2', evidence: contained.evidence, anchor: contained.anchor };
  const regC = R._voPreliminaryRegister({ findings: [ctr] }, { pageTexts: gsPages });
  ok(regC.documentary.length === 0 && /self-comparison/.test(regC.exceptions[0].reasons.join(' ')), 'a contradiction whose one side holds the other is a self-comparison, never [D]');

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
  ok(!/Appendix D says which rule each one failed/.test(T) && /The engine recorded no contradiction that sets two quoted passages against each other in this bundle/.test(T),
    'the executive summary says no contradiction was recorded, not that Appendix D lists failures');
  const reg6 = T.slice(T.lastIndexOf('6. PROVISIONAL CONTRADICTION REGISTER'), T.lastIndexOf('7. NOT-FOUND AND EXTRACTION REGISTER'));
  ok(/No entry stands here: the engine recorded no contradiction/.test(reg6) && !/Appendix D lists each contradiction/.test(reg6), 'Section 6 says why it is empty');
  ok(/held only its own title, so nothing of it is printed/.test(reg6) && /No entry stands in this register\./.test(reg6), 'a title-only AI section falls back to the deterministic record, which does not describe entries above');
  ok(!/\[AI\] CRITICAL|CRITICAL EVIDENCE ANALYSIS/.test(T), 'the model\'s section title never prints as an [AI] observation');
  const appD = T.slice(T.lastIndexOf('APPENDIX D. QA EXCEPTIONS'), T.lastIndexOf('APPENDIX E. GLOSSARY'));
  ok(/None: the engine recorded no contradiction in this bundle, so none was moved\./.test(appD) && !/every contradiction the engine recorded met/.test(appD), 'Appendix D does not claim every contradiction met the rules when there were none');
  ok(/NOT APPLICABLE \(no register entry\)/.test(appD) && !/PASS for every register entry/.test(appD), 'the certification gate passes nothing when there is nothing to check');
  ok(/No entry stands in the register: the engine recorded no contradiction, so no quotation needed relocating\./.test(T) && !/Every quotation in the register was relocated/.test(T),
    'the controls table does not report relocating quotations from an empty register');
  ok(/The register is empty: no entry met every documentary rule\./.test(T) && !/Every register entry is two verbatim passages/.test(T), 'the cover says the register is empty');
  const g7 = T.slice(T.lastIndexOf('APPENDIX G. INFERENCE REGISTER'));
  ok(/it is one passage, not two/.test(g7) && !/Passage A \(PDF 2\): "i was wrong"/.test(g7), 'Appendix G prints a passage quoted twice once');
  ok(!/Passage A \(not relocated\): "Multiple currencies/.test(g7) && /The record \(p\. 3\): Multiple currencies/.test(g7), 'Appendix G never prints the engine\'s description as a quotation');
  ok(/Only one passage is quoted for this entry/.test(g7) && /What explains the passage, and whether it matters/.test(g7), 'a one-passage entry under a two-place rule says only one passage is quoted');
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
