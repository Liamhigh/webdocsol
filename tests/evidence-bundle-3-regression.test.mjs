/**
 * evidence-bundle-3 regression guard (9 December 2026).
 *
 * The 102-page bundle was sealed with a 55-page report carrying eight findings
 * and a twelve-page narrative. Five of the eight findings were artefacts:
 *
 *  - CT01 "Conduct Admission": the cue "i admit" matched INSIDE "i Admitted
 *    Attorney (RSA)" on a commissioner-of-oaths block (p. 60) — no admission
 *    exists in the text;
 *  - CT23 "Unsigned Agreement Stated": the cue "never signed" sat inside a
 *    CONDITIONAL ("If the files produce a surrender document the incumbent
 *    never signed …", p. 10) — a hypothesis, not a statement of the record;
 *  - CT57 "Factive Commitment vs Denial": the commitment side was the same
 *    oath letterhead ("Admitted Attorney (RSA) Unit 13 …", p. 16) read as an
 *    admission of a fact, paired with a memorandum clause on shareholders'
 *    meetings (p. 19); a second pair used the noun "declaration by the licensed
 *    wholesaler …" (p. 31 vs 39);
 *  - CT55 "Coordinated Drafting": pp. 22 and 67 are two copies of ONE form,
 *    "MOTIVATION FOR RETAIL LICENCE APPLICATION 10 February 2026", where OCR
 *    noise at each page's end looked like a different closing block.
 *
 * The narrative's chronology was also broken at both ends: it opened on
 * "11/06/0003", the fragment "11/06/0003" inside the licence file number
 * E/2025/11/06/0003, widened to the year 2003 and sorted first. And all three
 * narrative parts fell back to the deterministic template with "no_json"
 * after 17-21 s: the model wrote the agreed object and reached the token
 * ceiling inside the text field, so no closing brace existed.
 *
 * Each case below is the bundle's own text: the false finding must stay
 * silent, and beside it a genuine case of the same type must still fire.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const E = require('../forensic-engine-page.js');
const D = E.DETECTORS;

let pass = 0, fail = 0;
const ok = (c, n) => { if (c) pass++; else { fail++; console.error('  FAIL: ' + n); } };
const of = (fn, blocks, type) => (fn(blocks) || []).filter(f => f.type === type);
const pageSrc = () => fs.readFileSync(path.join(process.cwd(), 'seal-document.html'), 'utf8');

console.log('======================================================');
console.log('RUN  evidence-bundle-3-regression.test.mjs');
console.log('======================================================\n');

// ---- §1 The chronology's opening date -------------------------------------
// "2025Sanarth logs a further retail application at Winklespruit
// (E/2025/11/06/0003), paired with a site application by two individuals"
// (bundle p. 6) produced the date "11/06/0003", which the narrative planner
// widened to 2003 and printed as the first date of the whole record.
const licenceLine = '2025Sanarth logs a further retail application at Winklespruit (E/2025/11/06/0003), paired with a site application by two individuals over the same erf';
ok(E.voExtractDates(licenceLine).length === 0,
  'a licence file number yields no date: E/2025/11/06/0003 (' + JSON.stringify(E.voExtractDates(licenceLine)) + ')');
ok(E.voExtractDates(licenceLine).indexOf('11/06/0003') === -1,
  'the fragment "11/06/0003" is never read out of a slash-delimited reference');
ok(E.voExtractDates('application E/2026/05/25/0003 granted 9 September 2026').join('|') === '9 September 2026',
  'a real date beside a file number survives ("9 September 2026")');
ok(E.voExtractDates('the licence was issued on 12/12/2018 at Durban').join('|') === '12/12/2018',
  'a standalone slashed date still reads ("12/12/2018")');
ok(E.voExtractDates('submitted 31/02/2021 by the respondent').join('|') === '31/02/2021',
  'the impossible date "31/02/2021" is still tokenised (the calendar screen rejects it later)');
ok(E.voExtractDates('a range 2026-03-26 and a reference R/2007/0069').join('|') === '2026-03-26',
  'an ISO date survives and a licence number does not become one');

// The page's own narrative planner refuses the same fragment.
{
  const src = pageSrc();
  const from = src.indexOf('function voForensicNarrativeDate');
  const to = src.indexOf('function voHumanFirstPage');
  ok(from > 0 && to > from, 'the narrative planner is locatable in seal-document.html');
  const box = {};
  new Function('g', src.slice(from, to) + '\ng._date=voForensicNarrativeDate; g._plan=voForensicNarrativePartPlan;')(box);
  ok(box._date('11/06/0003') === null, 'the planner refuses "11/06/0003" (a four-digit year with a leading zero is not a year)');
  ok(box._date('11/06/2011') && box._date('11/06/2011').key === 20110611, 'the planner still reads "11/06/2011" as 11 June 2011');
  ok(box._date('28 May 2028') && box._date('28 May 2028').key === 20280528, 'the planner still reads "28 May 2028"');
  const plan = box._plan({ timeline: { events: [
    { date: '11/06/0003', page: 6 },
    { date: '12 April 2007', page: 46 },
    { date: '26 March 2026', page: 8 },
    { date: '28 May 2028', page: 42 }
  ] } });
  ok(plan.length >= 1 && plan[0].startDate === '12 April 2007',
    'the record no longer opens on the licence fragment (' + JSON.stringify(plan.map(p => p.startDate)) + ')');
}

// ---- §2 CT01 — a cue inside a word is not an admission --------------------
const ct01Admission = (blocks) => of(D.D01_DETECT_DIRECT_CONTRADICTION, blocks, 'CT01');
const oathBlock = 'HAROUN TIMOL | i Commissioner of Oaths i i Admitted Attorney (RSA) i Unit 13, Lakeside Office Park i 6 Derby Place, Westville, 3620 | | i i Physical Address Postal Address:';
ok(ct01Admission([oathBlock]).length === 0,
  'CT01 silent: "i admit" no longer matches inside "i Admitted Attorney" on an oath block (p. 60)');
ok(ct01Admission(['HAROUN TIMOL i Commissioner of Oaths i i Admitted Attorney (RSA) Unit 13, Lakeside Office Park 6 Derby Place, Westville, 3630 Web: www']).length === 0,
  'CT01 silent on the letterhead variant with no pipe characters (p. 16)');
ok(ct01Admission(['I admit that I signed the deed of suretyship on 3 May 2021 at Durban.']).length === 1,
  'CT01 still fires on a written first-person admission ("I admit that I signed …")');
ok(ct01Admission(['We concede that the stock was removed from the site before the inspection.']).length === 1,
  'CT01 still fires on "We concede that …"');
ok(ct01Admission(['I admit that I signed.']).length === 1,
  'the cue itself is enough: a short admission sentence still counts');

// ---- §3 CT23 — a conditional is a hypothesis ------------------------------
const ct23 = (blocks) => of(D.D32_DETECT_SIGNATURE_ANOMALY, blocks, 'CT23');
ok(ct23(['above). If the files produce a surrender document the incumbent never signed, or the original certificate he lost, the matter moves from']).length === 0,
  'CT23 silent: "never signed" inside "If the files produce …" is a hypothesis, not a statement (p. 10)');
ok(ct23(['Unless the lessee produces a counterpart the agreement was never signed by both parties.']).length === 0,
  'CT23 silent on "Unless … never signed"');
ok(ct23(['The MOU was never signed by the lessee and no counterpart exists in the record.']).length === 1,
  'CT23 still fires on a stated absence ("The MOU was never signed by the lessee")');
ok(ct23(['The agreement remains unsigned and the respondent relies on it.']).length === 1,
  'CT23 still fires on "remains unsigned"');
ok(ct23(['The lease was not countersigned by the franchisor at any stage.']).length === 1,
  'CT23 still fires on "not countersigned"');

// ---- §4 CT57 — a qualification is not a factive commitment ----------------
const ct57 = (blocks) => of(D.D10B_DETECT_FACTIVE_COMMITMENT_DENIAL, blocks, 'CT57');
ok(ct57([oathBlock,
  '3.5 Shareholders meetings (1) The Company is not required to hold any shareholders meetings of the Company, and the directors deny that any such meeting was held.']).length === 0,
  'CT57 silent: "Admitted Attorney (RSA)" names a qualification, not a commitment of fact (pp. 16/19)');
ok(ct57(['declaration by the licensed wholesaler stating thal the I censed retailing activity wi be used for training purposes']).length === 0,
  'CT57 silent: "declaration by the licensed wholesaler" is a licence condition, not the author behind a proposition (p. 31)');
ok(ct57(['The lessee confirmed that the premises were vacant and in good repair at handover.',
  'The lessee denies that the premises were vacant and in good repair at handover.']).length === 1,
  'CT57 still fires on a genuine commitment and its denial');
ok(ct57(['The auditor certified that the stock records were complete and accurate for the year under review.',
  'The auditor denies that the stock records were complete and accurate for the year under review.']).length === 1,
  'CT57 still fires on "certified …" versus "denies …"');

// ---- §5 CT55 — the same form twice is one instrument ----------------------
const ct55 = (blocks) => of(D.D09A_DETECT_COORDINATION_NEAR_DUP, blocks, 'CT55');
const motivationHead = 'MOTIVATION FOR RETAIL LICENCE APPLICATION 10 February 2026 The Controller of Petroleum Products Private bag x 54375, Durban 4000 ';
const motivationBody = 'We the undersigned hereby apply for a retail licence in respect of the site described below and confirm that all the information furnished in this application is true and correct and that no other retail licence is held by the applicant in respect of the same licensed site as defined in the regulations. The applicant further declares that the site complies with the municipal zoning scheme, that the tanks and dispensing equipment meet the prescribed technical standards, that the access and egress arrangements have been approved by the provincial roads authority, and that no application by any other person in respect of the same erf has been refused or withdrawn.';
ok(ct55([motivationHead + motivationBody + ' Applicant signature page one of the application.',
  motivationHead + motivationBody + ' Applicant signature page two of the application.']).length === 0,
  'CT55 silent: two copies of one form with the same heading and date are duplicated filing (pp. 22/67)');
const letterBody = 'We refer to the above matter and to your recent correspondence. Our client instructs that the application was duly processed by the office and that any suggestion to the contrary is denied. We are instructed to demand that you withdraw the allegations within twenty one days failing which our client will approach the court for relief including an order declaring you a vexatious litigant and seeking punitive costs on the attorney and client scale together with interest and such further relief as the court deems meet and appropriate in the circumstances of this disputed matter.';
ok(ct55(['DENYS ATTORNEYS. 7 July 2026. ' + letterBody + ' Yours faithfully, DENYS INC, per: Jan Deneys.',
  'FAKROODEEN & ASSOCIATES. 9 July 2026. ' + letterBody + ' Yours sincerely, FAKROODEEN INC, per: Ashraf Fakroodeen.']).length === 1,
  'CT55 still fires on the same words under two different hands on different dates');
ok(ct55([motivationHead + motivationBody + ' Applicant signature page one of the application.',
  'MINUTE OF THE LICENSING COMMITTEE 11 March 2026 The Committee considered the application and resolved to grant the retail licence subject to the conditions recorded below and to the payment of the prescribed fee within thirty days of the date of this minute, failing which the grant lapses and the file is closed.']).length === 0,
  'CT55 silent where only one page carries the form heading');
// The same form under two DIFFERENT named authors is two hands, and stays
// reportable: a shared heading and date must never hide a coordination pair.
ok(ct55([motivationHead + motivationBody + ' Yours faithfully, per: Jan Deneys.',
  motivationHead + motivationBody + ' Yours sincerely, per: Ashraf Fakroodeen.']).length === 1,
  'CT55 still fires on one form submitted under two different named authors');
// A conditional separated from an independent assertion by a semicolon does not
// make that assertion hypothetical.
ok(ct23(['If the files produce a surrender document so be it; the addendum was never signed by either party.']).length === 1,
  'CT23 still fires on an independent assertion after a semicolon (the conditional does not reach it)');

// ---- §5b The Brain 9 budget spends the cap it was given -------------------
{
  const src = pageSrc();
  const from = src.indexOf('function voBuildSweepWindows');
  const to = src.indexOf('async function aiBrain9Sweep');
  ok(from > 0 && to > from, 'the sweep planner and its budget are locatable in seal-document.html');
  const box = { voRulePagesOf: () => [], voContentMass: t => String(t || '').replace(/\s+/g, '').length };
  new Function('g', 'var AI_SWEEP_WINDOW_CHARS=2000, AI_SWEEP_MAX_PAGES_PER_WINDOW=8, AI_SWEEP_MIN_PAGE_CHARS=40;' +
    'var voSweepPagesOf=function(loc){return (String(loc||"").match(/\\d+/g)||[]).map(Number);};' +
    src.slice(from, to) + '\ng._build=voBuildSweepWindows; g._budget=voSweepBudget;')(box);
  const pages = Array.from({ length: 40 }, (_, i) => 'page ' + (i + 1) + ' ' + 'text '.repeat(60) + ' Page ' + (i + 1) + ' of 40');
  const swept = box._build(pages, [{ type: 'CT01', location: 'Page 38' }], {});
  const capped = box._budget(swept.windows, 6);
  ok(capped.length === 6,
    'a capped sweep reads every window its cap allows, even with one flagged page (' + capped.length + ' of 6)');
  ok(capped.some(w => w.some(x => x.flagged)) && capped.some(w => w.every(x => !x.flagged)),
    'the capped sweep still reads the flagged page and the unflagged remainder');
}

// ---- §5c The intake names the platform's own output ----------------------
// The bundle's pp. 4 and 10 were the founder's own narrative: the engine read
// it back as evidence and sealed its conditional as an unsigned agreement. The
// intake knows which source file each page came from, so it says so instead of
// asking a text classifier to guess.
{
  const pageSrcText = pageSrc();
  const from = pageSrcText.indexOf('var VO_OWN_OUTPUT_NAME_RE');
  const to = pageSrcText.indexOf('async function voMergeBundle');
  ok(from > 0 && to > from, 'the intake naming rule is locatable in seal-document.html');
  const box = {};
  new Function('g', pageSrcText.slice(from, to) + '\ng._own=voIsOwnOutputFileName;')(box);
  ok(box._own('evidence-bundle-30-docs-forensic-report-sealed.pdf'), 'a sealed forensic report is recognised as our own output');
  ok(box._own('evidence-bundle-3-docs-forensic-narrative-sealed-2.pdf'), 'a sealed narrative is recognised as our own output');
  ok(box._own('evidence-bundle-30-docs-court-ready-narrative-sealed.pdf'), 'a court-ready narrative is recognised as our own output');
  ok(box._own('evidence-bundle-3-docs-VO-B3F0E44A53C4-anchor-certificate.pdf'), 'an anchor certificate is recognised as our own output');
  ok(!box._own('evidence-bundle-3-docs-sealed-3.pdf'), 'the sealed bundle itself is NOT our analysis: it is the record');
  ok(!box._own('Combine 08 December 2026.PDF'), 'an ordinary exhibit scanned by a person is not our output');
  ok(!box._own('MOTIVATION FOR RETAIL LICENCE APPLICATION.pdf'), 'a form the applicant printed is not our output');

  // The seeded pages are blanked before detection and disclosed in the note.
  const blocks = [
    'The addendum was never signed by either party, so the narrative treats it as disputed.',
    'The MOU was never signed by the lessee and no counterpart exists.',
    'The register carried two retail licences on one site.'
  ];
  const before = of(D.D32_DETECT_SIGNATURE_ANOMALY, blocks, 'CT23');
  const scanned = E.voExcludeSecondaryReportPages(blocks, [1]);
  const after = of(D.D32_DETECT_SIGNATURE_ANOMALY, blocks, 'CT23');
  ok(before.length === 1 && (before[0].pages || []).join(',') === '1,2',
    'without the intake marker both pages feed the finding (' + JSON.stringify(before[0] && before[0].pages) + ')');
  ok(after.length === 1 && (after[0].pages || []).join(',') === '2',
    'with page 1 marked as our narrative, only the record page feeds it (' + JSON.stringify(after[0] && after[0].pages) + ')');
  ok(scanned && scanned.pages.join(',') === '1', 'the excluded page is named (' + JSON.stringify(scanned && scanned.pages) + ')');
  ok(scanned && /platform's own output/i.test(scanned.note) && /file this engine produced/i.test(scanned.note),
    'the extraction note says the page came from a file this engine produced');
  ok(scanned && /Prior analysis excluded: page 1/.test(scanned.note), 'the per-page disclosure is kept');
  const outOfRange = E.voExcludeSecondaryReportPages(['plain record page'], [0, 9]);
  ok(outOfRange === null, 'a page number outside the bundle is ignored, never a crash');
}

// ---- §6 The narrator: a truncated reply is still an answer ----------------
{
  const src = fs.readFileSync(path.join(process.cwd(), 'worker/verum-rules.js'), 'utf8');
  const grab = (name) => {
    const at = src.indexOf('function ' + name + '(');
    if (at < 0) return '';
    const end = src.indexOf('\n}\n', at);
    return end < 0 ? '' : src.slice(at, end + 2);
  };
  const injection = src.indexOf('var HUMAN_INJECTION_RE = ') >= 0
    ? src.slice(src.indexOf('var HUMAN_INJECTION_RE = '), src.indexOf('\n', src.indexOf('var HUMAN_INJECTION_RE = ')))
    : '';
  const parts = ['extractJsonObject', 'asStr', 'sanitizeHumanText', 'humanSalvageTruncatedText', 'humanDraftFromModelText'].map(grab);
  ok(parts.every(p => p.length > 0) && injection.length > 0, 'the narrator parser is locatable in worker/verum-rules.js');
  const box = {};
  new Function('g', '__name', injection + '\n' + parts.join('\n') + '\ng._draft=humanDraftFromModelText; g._salvage=humanSalvageTruncatedText;')(box, f => f);
  const complete = box._draft('{"text":"The register carried two retail licences on one site at 26 March 2026."}');
  ok(complete && complete.format === 'json' && /two retail licences/.test(complete.raw),
    'a well-formed reply still parses as json');
  const cut = box._draft('{"text":"The register carried two retail licences on one site. The department printed the incumbent certificate on 26 March 2026. A third sent');
  ok(cut && cut.format === 'salvaged_text',
    'a reply cut off inside the text field is salvaged, not lost (was "no_json" on all three parts)');
  ok(cut && /incumbent certificate on 26 March 2026\.$/.test(cut.raw),
    'the salvage keeps whole sentences and drops the cut tail (' + JSON.stringify(cut && cut.raw.slice(-40)) + ')');
  ok(cut && cut.raw.indexOf('A third sent') === -1, 'the half-written final clause is dropped');
  ok(box._draft('The record is consistent and no contradiction was found.') &&
    box._draft('The record is consistent and no contradiction was found.').format === 'plain_text',
    'a plain-prose reply is still accepted as plain text');
  ok(box._draft('{"text":"short') === null, 'a truncated reply with nothing usable still fails as no_json');
  const noStop = box._draft('{"text":"The register carried two retail licences on one site and the department printed the incumbent certificate');
  ok(noStop === null, 'a cut-off reply with no complete sentence is rejected, never printed half a sentence');
  ok(box._draft('') === null, 'an empty reply still fails as no_json');
  ok(box._salvage('no json here') === '', 'the salvage never invents text from a reply with no text field');

  // The same reply, once salvaged, still has to pass the grounding the review
  // asked about: figures are compared with the record's own figures.
  const groundBox = {};
  const groundParts = ['humanDigitProjection', 'humanObservationGrounded'].map(grab);
  ok(groundParts.every(p => p.length > 0), 'the observation-grounding functions are locatable');
  new Function('g', '__name',
    'var humanContentWords = () => [];\n' + groundParts.join('\n') +
    '\ng._grounded=humanObservationGrounded;')(groundBox, f => f);
  ok(groundBox._grounded('the payment of R4 000 000 was recorded on 26 March 2026',
    'the record shows a payment of r4 000 000 on 26 march 2026'),
    'a space-grouped amount the record states grounds the observation (was rejected as invented)');
  ok(!groundBox._grounded('see clause 4 of the agreement', 'see clause 3 of the agreement'),
    'a single-digit reference the record does not carry is not grounded ("clause 4" over "clause 3")');
  ok(groundBox._grounded('licence R/2007/0069 was never cancelled', 'the licence r 2007 0069 was never cancelled'),
    'punctuation around a reference is flattened on both sides, so OCR punctuation cannot invent a figure');
}

console.log('\n[evidence-bundle-3] PASS=' + pass + ' FAIL=' + fail);
if (fail) process.exit(1);
