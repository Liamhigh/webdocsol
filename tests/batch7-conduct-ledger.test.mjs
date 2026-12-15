// Batch 7a — the conduct detectors (engine instrument v6.1 §1, §6):
//  - voExtractConductLedger: the record's dated conduct (invoices, receipts,
//    payments, statements) read out as a sealed ledger. An unsealed ledger
//    cannot found a finding: it travels inside the findings JSON, SHA-512'd
//    as findingsJsonSha512.
//  - D61 / CT59: a pleaded denial of performance against a SUSTAINED ledger
//    (>= 6 dated events, or a span of >= 24 months; CRITICAL when both).
//  - D62 / CT60: a benefit taken under an instrument while the burden of the
//    same instrument is denied (approbate and reprobate — candidate law only).
//  - D63 / CT61: horns-of-dilemma; v6.1 §1 merges CT56 into CT61, so D10A
//    stays exported but no longer runs in the pipeline.
//
// Run: node tests/batch7-conduct-ledger.test.mjs

import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const __dirname = fileURLToPath(new URL('.', import.meta.url));
const path = require('node:path');
const fs = require('node:fs');
const E = require(path.join(__dirname, '..', 'forensic-engine-page.js'));
const t = require('./_assert');

// ---- registration & taxonomy ----
const D61 = E.DETECTORS.D61_DETECT_CONDUCT_VS_PLEADING;
const D62 = E.DETECTORS.D62_DETECT_BENEFIT_BURDEN_ASYMMETRY;
const D63 = E.DETECTORS.D63_DETECT_HORNS_OF_DILEMMA;
t.ok([D61, D62, D63, E.DETECTORS.D10A_DETECT_S12B_LICENCE_PREDICATE_CONFLICT].every(f => typeof f === 'function'),
  'batch-7 detectors registered; D10A retained (exported, directly testable)');
t.ok(typeof E.voExtractConductLedger === 'function' && typeof E.voParseAmountSa === 'function',
  'the conduct-ledger extractor is exported');
t.ok(Object.values(E.CONTRADICTION_TYPES).length === 62, 'the sealed taxonomy now carries 62 types');
t.ok(E.CONTRADICTION_TYPES.CT59_CONDUCT_VS_PLEADING.id === 'CT59' &&
   E.CONTRADICTION_TYPES.CT60_BENEFIT_BURDEN_ASYMMETRY.id === 'CT60' &&
   E.CONTRADICTION_TYPES.CT61_HORNS_OF_DILEMMA.id === 'CT61' &&
   E.CONTRADICTION_TYPES.CT56_S12B_LICENCE_PREDICATE_CONFLICT.id === 'CT56',
  'CT59/60/61 registered; CT56 retained in the taxonomy (old sealed runs cite it)');
t.ok(E.VO_FINDING_CLASS.CT59 === 'CONTRADICTION' && E.VO_FINDING_CLASS.CT60 === 'TENSION' && E.VO_FINDING_CLASS.CT61 === 'TENSION',
  'classes: CT59 a contradiction; CT60/CT61 indicators (TENSION)');

// ---- dispatch: D10A out of the run list, D61/62/63 in, 61 detectors run ----
{
  const src = fs.readFileSync(path.join(__dirname, '..', 'forensic-engine-page.js'), 'utf8');
  const listStart = src.indexOf('var detectors = [');
  const listEnd = src.indexOf('];', listStart);
  const list = src.slice(listStart, listEnd);
  t.ok(!/D10A_DETECT_S12B/.test(list), 'D10A no longer runs in the pipeline (CT56 merges into CT61 — never both)');
  t.ok(/D61_DETECT_CONDUCT_VS_PLEADING/.test(list) && /D62_DETECT_BENEFIT_BURDEN_ASYMMETRY/.test(list) && /D63_DETECT_HORNS_OF_DILEMMA/.test(list),
    'D61/D62/D63 are in the dispatch run list');
  t.ok((list.match(/DETECTORS\.D/g) || []).length === 62, 'the dispatch list runs 62 detectors');
  // The ledger is extracted once, handed to D61, and carried on the result —
  // sealed via buildFindingsJson (functional pin below).
  t.ok(/var _conductLedger = voExtractConductLedger\(textBlocks\)/.test(src),
    'the conduct ledger is extracted once over the final page texts');
  t.ok(/detectors\[d\]\(textBlocks, _conductLedger\)/.test(src),
    'D61 is dispatched with the sealed ledger, never a re-read of the pages');
  t.ok(/conductLedger: _conductLedger/.test(src), 'the engine result carries the conduct ledger');
}

// ---- the ledger: dated conduct events, deduped, sealed ----
const LEDGER_PAGES = [
  'TAX INVOICE date: 1 March 2026 — rental for the premises R173,396.20 payable by the occupant.',
  'Invoice no: INV98185 dated 05/08/2024 monthly rental R199,405.63 for the service station premises.',
  '1 March 2023 — monthly rental received for the premises, R150,000.00.',
  'Invoice date: 31 July 2024 for monthly rental of the premises R199,405.63.',
  'Receipt no 4412 dated 30 April 2025: rental payment received R199,405.63.',
  '15/06/2025 payment received for rental of premises R199,405.63 thank you.',
  'Bank statement entry 31 January 2026: rental payment R199,405.63.',
  'Remittance 28 February 2026 rental for the premises R199,405.63.',
  'A page with no conduct: the parties discussed clause 1.1.10 of the agreement.',
  'Meeting held on 3 October 2026 to discuss the dispute generally.'
];
const L = E.voExtractConductLedger(LEDGER_PAGES);
t.ok(L.summary.event_count === 8, 'ledger reads the eight dated conduct events (got ' + L.summary.event_count + ')');
t.ok(L.summary.span_months === 37 && L.summary.first_date === '2023-03-01' && L.summary.last_date === '2026-03-01',
  'span March 2023 to March 2026 = 37 months, first/last dates exposed');
t.ok(L.summary.total_value === 1519829.98, 'total_value sums the ZA amounts (173,396.20 + 6 x 199,405.63 + 150,000.00)');
t.ok(L.events.every(e => e.source_page >= 1 && e.date && e.date_text && e.snippet),
  'every event carries its page, date and the page text it was read from');
t.ok(L.events.some(e => e.reference === 'INV98185' && e.source_page === 2), 'the invoice number is read when the record labels it');
t.ok(L.events.every(e => e.payer === null && e.payee === null),
  'payer/payee are never guessed from a snippet — null until the document states them');
{
  // The same event on two pages (invoice + covering letter) is one event.
  const d = E.voExtractConductLedger([
    'TAX INVOICE date: 1 March 2026 — rental for the premises R173,396.20.',
    'Covering letter: we enclose the invoice dated 1 March 2026 for rental of the premises, R173,396.20.'
  ]);
  t.ok(d.summary.event_count === 1 && d.events[0].also_on_pages.length === 1 && d.events[0].also_on_pages[0] === 2,
    'one real-world event cited on two pages merges, keeping both pages');
}
{
  // A bare "R120" is an Act number, not money; a clause triple is not a date;
  // a bare date with no conduct word is not an event.
  const n = E.voExtractConductLedger([
    'Section 120 of the Act applies. Clause 1.1.10 provides otherwise. The parties met on 3 October 2026.'
  ]);
  t.ok(n.summary.event_count === 0, 'no ledger events from an Act number, a clause number, or a bare date');
}
{
  const jurat = E.voExtractConductLedger([
    'Jurat: in accordance with the Regulations contained in Government Notice No R9999 dated 1 February 1970, as amended by Government Notice No R8888 dated 2 March 1971.',
    'Government Gazette No R7777 dated 3 April 1972; Provincial Gazette No R6666 dated 4 May 1973; Proclamation No R5555 dated 5 June 1974.'
  ]);
  t.ok(jurat.summary.event_count === 0 && jurat.events.every(e => e.amount === null) && jurat.summary.total_value === null,
    'statutory citation dates and their R-numbers are excluded from the conduct ledger');
}
{
  const controls = [
    ['Payment received R1 258,00 on 1 January 2020.', 1258],
    ['Payment received R1,258.00 on 2 February 2020.', 1258],
    ['Payment received R 125 000 on 3 March 2020.', 125000],
    ['Payment received R125000 on 4 April 2020.', 125000],
    ['The rental under the lease dated 12 March 2020.', null],
    ['Payment of R125 000 dated 12 March 2020.', 125000]
  ];
  const admitted = controls.map(([text]) => E.voExtractConductLedger([text]));
  t.ok(admitted.every((ledger, i) => ledger.summary.event_count === 1 &&
      (controls[i][1] === null || ledger.events[0].amount === controls[i][1])),
    'all corrected amount, lease-date and payment-date controls remain admitted');
}
{
  const ledger = E.voExtractConductLedger([
    'Government Notice No R9999 dated 1 February 1970. Payment received R125000 on 2 March 2020.'
  ]);
  t.ok(ledger.summary.event_count === 1 && ledger.events[0].date === '2020-03-02' &&
    ledger.events[0].amount === 125000,
    'a citation cue does not suppress conduct in a later sentence');
}
{
  // ZA amount forms are one number.
  const ok = E.voParseAmountSa('R173,396.20') === 173396.20 &&
    E.voParseAmountSa('R 173 396,20') === 173396.20 &&
    E.voParseAmountSa('R1,234,567') === 1234567 &&
    E.voParseAmountSa('R12 500.00') === 12500 &&
    E.voParseAmountSa('R396,20') === 396.20;
  t.ok(ok, 'voParseAmountSa reads both separator conventions');
}

// ---- D61 / CT59: conduct vs pleading ----
{
  const blocks = ['The respondent pleads that no rental was ever paid for the premises.'].concat(LEDGER_PAGES.slice(0, 8));
  const out = D61(blocks);
  t.ok(out.length === 1 && out[0].type === 'CT59', 'D61 fires once on the denial against the sustained completed-payment ledger');
  t.ok(out[0].severity === 4 && out[0].conduct_vs_pleading.confidence === 'MODERATE',
    'the long-span threshold is met by three actual payments; unpaid invoices and payment labels without receipt do not count as performance');
  const cvp = out[0].conduct_vs_pleading;
  t.ok(cvp.proposition_page === 1 && cvp.conduct_type === 'rental' && cvp.event_count === 3 && cvp.span_months === 28 &&
    Array.isArray(cvp.conduct_pages) && cvp.conduct_pages.length === 3 && cvp.asserting_party === 'respondent',
    'conduct_vs_pleading carries asserting_party, proposition(+page), conduct_type, completed-payment pages, span_months, event_count, confidence');
  t.ok(/^Page 1 vs Pages /.test(out[0].location) && out[0].evidence.indexOf('cannot both stand') !== -1,
    'the finding anchors the pleading page against the ledger pages');
  // ascending page order for the bundle reader
  const sorted = cvp.conduct_pages.slice().sort((a, b) => a - b);
  t.ok(JSON.stringify(cvp.conduct_pages) === JSON.stringify(sorted), 'conduct_pages print in page order');
}
{
  // One threshold only: a long span with few events fires HIGH (severity 4).
  const blocks = [
    'No payment was ever made under the agreement.',
    '1 March 2023 — payment received under the agreement, R50,000.00.',
    '28 February 2026 payment received under the agreement R50,000.00.'
  ];
  const out = D61(blocks);
  t.ok(out.length === 1 && out[0].severity === 4 && out[0].conduct_vs_pleading.confidence === 'MODERATE' && out[0].conduct_vs_pleading.span_months >= 24,
    'the 24-month span alone fires (severity 4 / MODERATE)');
}
{
  // Silence: no denial; denial with a thin ledger; denial on the same page as
  // the only conduct (a page is not cross-reference against itself).
  t.ok(D61(LEDGER_PAGES).length === 0, 'silent when the record pleads no denial');
  const thin = ['No rental was ever paid.', 'Invoice 1 March 2026 rental R173,396.20.', 'Receipt 30 April 2025 rental R199,405.63.'];
  t.ok(D61(thin).length === 0, 'silent on a thin ledger (2 events, 11 months)');
}

// ---- B9 deterministic handoff: disclosure never becomes automatic promotion ----
{
  t.ok(typeof E.voEvaluateB9Candidates === 'function', 'the deterministic B9 candidate evaluator is exported');
  const greenskyLead = {
    type: 'CT59', severity: 4, quote: 'I reject your claim', page: 48,
    sourceA: { quote: 'I reject your claim', page: 48 },
    sourceB: { quote: 'Thank you for', page: 48 },
    anchored: true, evidentiaryGatePassed: true, fromQuarantinedPage: false
  };
  const greenskyText = [];
  greenskyText[47] = 'On Fri, 11 Apr 2025, 13:16 Kevin Lappeman, <kklappeman@gmail.com> wrote: Take note: I reject your claim entirely and will not be paying anything. The client replied “Thank you for the invoice.” This is a final reminder regarding the civil compensation claim of R100,000.';
  const declined = E.voEvaluateB9Candidates([greenskyLead], {
    findings: [], textBlocks: greenskyText, conductLedger: { events: [] }, pageCount: 332,
    rulePackage: { version: '1.1.0', sha512: 'a'.repeat(128) }
  });
  t.ok(declined.outcomes.length === 1 && declined.outcomes[0].outcome === 'DECLINED' &&
    declined.outcomes[0].reason_code === 'CONTEXT_SUBJECT_MISMATCH' &&
    /civil compensation claim/.test(declined.outcomes[0].reason) &&
    declined.outcomes[0].verification.antithesis.startsWith('FAIL') && declined.promotedFindings.length === 0,
    'the concrete Greensky CT59 lead is resolved on the record: rejecting a civil claim is not denying invoice or shipment performance');
  t.ok(declined.outcomes[0].rule_package_candidate.current_package_version === '1.1.0' &&
    declined.outcomes[0].rule_package_candidate.current_package_sha512 === 'a'.repeat(128) &&
    declined.outcomes[0].rule_package_candidate.publication_status === 'EXISTING_FEEDBACK_LOOP',
    'the decline retains the rule-candidate route and current package hash without inventing a version increment');

  const blocks = ['The respondent pleads that no rental was ever paid for the premises.'].concat(LEDGER_PAGES.slice(0, 8));
  const validLead = {
    type: 'CT59', quote: 'no rental was ever paid', page: 1,
    sourceA: { quote: 'no rental was ever paid', page: 1 },
    sourceB: { quote: 'rental payment received', page: 6 },
    anchored: true, evidentiaryGatePassed: true, fromQuarantinedPage: false
  };
  const promoted = E.voEvaluateB9Candidates([validLead], {
    findings: [], textBlocks: blocks, conductLedger: E.voExtractConductLedger(blocks), pageCount: blocks.length
  });
  t.ok(promoted.outcomes.length === 1 && promoted.outcomes[0].outcome === 'PROMOTED' &&
    promoted.outcomes[0].reason_code === 'DETERMINISTIC_DETECTOR_CONFIRMED' &&
    promoted.promotedFindings.length === 1 && promoted.promotedFindings[0].type === 'CT59' &&
    promoted.promotedFindings[0].source === 'engine' && promoted.promotedFindings[0].b9Promotion.candidate_id === 'B9-001',
    'a valid sustained-payment CT59 candidate is promoted only by the deterministic detector, as engine output');
  const alreadyThere = E.voEvaluateB9Candidates([validLead], {
    findings: promoted.promotedFindings, textBlocks: blocks, conductLedger: E.voExtractConductLedger(blocks), pageCount: blocks.length
  });
  t.ok(alreadyThere.outcomes[0].outcome === 'PROMOTED' && alreadyThere.promotedFindings.length === 0,
    'an already-present deterministic finding is not duplicated during handoff');
  const excluded = E.voEvaluateB9Candidates([
    { ...validLead, evidentiaryGatePassed: false },
    { ...validLead, sourceB: null }
  ], { findings: [], textBlocks: blocks, pageCount: blocks.length });
  t.ok(excluded.outcomes.length === 1 && excluded.outcomes[0].outcome === 'SINGLE_INSTANCE' &&
    excluded.outcomes[0].reason_code === 'COUNTER_STATEMENT_MISSING',
    'non-gated leads stay outside the schedule and a one-source candidate is recorded as a single instance, never a contradiction');
}

// ---- D62 / CT60: benefit taken, burden denied ----
{
  const blocks = [
    'The respondent has occupied the premises since March 2023 and trades from the premises under the lease to this day.',
    'Correspondence about neutral matters fills this page.',
    'The respondent denies any obligation to pay rental under the lease and avers it is not bound by the agreement.'
  ];
  const out = D62(blocks);
  t.ok(out.length === 1 && out[0].type === 'CT60' && out[0].severity === 3, 'D62 fires once on the lease asymmetry');
  const bb = out[0].benefit_burden;
  t.ok(bb && bb.indicator === true && bb.instrument_reference === 'lease' &&
    bb.benefit_pages[0] === 1 && bb.burden_denial_pages[0] === 3 && bb.party === 'respondent',
    'benefit_burden carries party, benefit_pages, burden_denial_pages, instrument_reference, indicator:true');
  t.ok(/approbate/i.test(out[0].evidence) && /candidate law only/i.test(out[0].evidence),
    'the doctrine is named as candidate law only');
  t.ok(D62(blocks.slice(0, 2)).length === 0 && D62([blocks[2]]).length === 0,
    'silent with only a benefit or only a denial');
  t.ok(D62(['The respondent retained the deposit paid under the lease.',
            'The respondent denies any liability under the liquor licence conditions.']).length === 0,
    'silent across different instruments (lease benefit vs licence denial)');
  t.ok(D62(['The respondent occupied the premises but denies the rental obligation under the lease.']).length === 0,
    'silent when benefit and denial are one sentence — one position, not an asymmetry');
}

// ---- D63 / CT61: horns of dilemma (subsumes CT56) ----
{
  // The live-run record (F&R letter to G.L. Seethal Attorneys, 29 Sep 2026):
  // three arbitrators nominated "strictly in compliance with the process
  // contemplated in section 12B of the Act"; the licence "terminated and / or
  // expired and / or is otherwise no longer valid or operative".
  const s12bStaffing = [
    'We refer to the Notice issued by the Controller of Petroleum Products pursuant to section 12B of the Petroleum Products Act 120 of 1977. ' +
      'We are instructed to nominate the following Advocates of the KwaZulu-Natal Bar, in no particular order, for consideration by the parties: ' +
      'Advocate Zuanite Ploos van Amstel; Advocate Keshini Govender; and Advocate Mark Tucker. The nomination is made strictly in compliance ' +
      'with the process contemplated in section 12B of the Act and without prejudice to all of our client\'s rights.',
    'Our client has been informed by the Department of Mineral and Petroleum Resources that your client\'s retail licence in respect of ' +
      'trading at the subject premises has terminated and / or expired and / or is otherwise no longer valid or operative. Your client is ' +
      'hereby called upon to immediately cease all retailing of prescribed petroleum products.'
  ];
  const out = D63(s12bStaffing);
  t.ok(out.length === 1 && out[0].type === 'CT61' && out[0].severity === 3,
    'D63 fires once as CT61 on the s 12B staffing plus licence-death assertion');
  const h = out[0].horns;
  t.ok(h && /12B/.test(h.statute) && h.branch_a_pages[0] === 1 && h.branch_b_pages[0] === 2 && h.branch_a && h.branch_b,
    'horns carries the statute and both branches with their pages');
  t.ok(/either horn is adverse/i.test(out[0].evidence) && /never a determination/i.test(out[0].evidence),
    'worded as horns with an indicator caveat, never a determination');
  t.ok(/Page 1 vs Page 2/.test(out[0].location), 'D63 anchors both pages');
  // D10A still answers CT56 on a direct call (old sealed runs cite it) — but
  // it no longer runs in the pipeline (dispatch assertion above).
  t.ok(E.DETECTORS.D10A_DETECT_S12B_LICENCE_PREDICATE_CONFLICT(s12bStaffing)[0].type === 'CT56',
    'D10A direct call still fires CT56 (compatibility for old sealed runs)');
  t.ok(D63(['Any dispute shall be referred to arbitration in terms of clause 14, and the parties shall nominate an arbitrator by agreement.',
            'The lease agreement expired on 31 July 2026 by effluxion of time.']).length === 0,
    'silent on contractual arbitration without the s 12B track');
}

// ---- findings JSON: the ledger is sealed with the bundle ----
{
  const html = fs.readFileSync(path.join(__dirname, '..', 'seal-document.html'), 'utf8');
  const start = html.indexOf("// contract v1.0.0 — reports and exports speak in ordinals");
  const end = html.indexOf('function buildLocalNarrative');
  t.ok(start !== -1 && end > start, 'findings JSON emitter block located');
  const src = html.slice(start, end);
  const { buildFindingsJson } = new Function(
    'CONTRADICTION_TYPES', 'VO_ENGINE_VERSION',
    '"use strict";' + src + '\nreturn { buildFindingsJson };'
  )(E.CONTRADICTION_TYPES, E.VO_ENGINE_VERSION);
  const finding = { type: 'CT59', severity: 5,
    evidence: 'The record pleads that there was no such performance ("no rental was ever paid", p. 1), yet the record’s own conduct ledger contains 8 dated rental events spanning 37 months.',
    location: 'Page 1 vs Pages 2, 3, 4, 5, 6, 7, 8, 9',
    conduct_vs_pleading: { asserting_party: 'respondent', proposition: 'no rental was ever paid', proposition_page: 1,
      conduct_type: 'rental', conduct_pages: [2, 3, 4, 5, 6, 7, 8, 9], span_months: 37, event_count: 8, confidence: 'HIGH' } };
  const json = buildFindingsJson({ findings: [finding], conductLedger: L, extractionNotes: '' }, 'bundle.pdf', 'a'.repeat(128), 100, {});
  t.ok(json.conduct_ledger && json.conduct_ledger.summary.event_count === 8 && json.conduct_ledger.summary.span_months === 37,
    'the conduct ledger is exported inside the findings JSON — sealed by findingsJsonSha512 (an unsealed ledger cannot found a finding)');
  t.ok(json.contradictions[0].conduct_vs_pleading && json.contradictions[0].conduct_vs_pleading.event_count === 8 &&
    json.contradictions[0].benefit_burden === null && json.contradictions[0].horns === null,
    'the finding carries its conduct_vs_pleading payload; the other payloads stay null');
}

{
  // OCR-misread month ("13 Apnl 2025") still parses via the alias table, and
  // the amount beside an invoice + reference is evidenced, not asserted.
  const ocr = E.voExtractConductLedger([
    'Invoice no INV77 dated 13 Apnl 2025 for monthly rental R45,000.00.'
  ]);
  t.ok(ocr.summary.event_count === 1 && ocr.events[0].date === '2025-04-13',
    'OCR-misread month "Apnl" parses as April in the conduct ledger (got ' + (ocr.events[0] || {}).date + ')');
  t.ok(ocr.events[0].amount_basis === 'evidenced',
    'an amount beside an invoice and a reference is tagged evidenced');
}
{
  // A pleaded amount with no money instrument and no reference is asserted.
  const asserted = E.voExtractConductLedger([
    'The pleading asserts damages of R45,900,000 accruing daily from 30 April 2025.'
  ]);
  t.ok(asserted.summary.event_count === 1 && asserted.events[0].amount_basis === 'asserted',
    'a bare asserted amount is tagged asserted, never evidenced');
}
{
  // A non-month word in the month position is still rejected.
  const nope = E.voExtractConductLedger([
    'The parties met on 13 Xxxq 2025 to discuss the invoice for rental R10,000.00.'
  ]);
  t.ok(nope.summary.event_count === 0,
    'an unrecognised month token ("Xxxq") is not guessed into a date');
}

// ---- D64 / CT62: common control across entities presented as separate parties
// A measurement, never an allegation: one natural person signing for two
// entities the record presents as separate parties. Both halves are quoted and
// each is anchored to its own page. The detector stops at "shared control
// measured" because a group director signing for two subsidiaries looks
// identical from the text alone.
{
  const D64 = E.DETECTORS.D64_DETECT_COMMON_CONTROL;
  t.ok(typeof D64 === 'function', 'D64 (common control) registered');
  t.ok(E.CONTRADICTION_TYPES.CT62_COMMON_CONTROL.id === 'CT62' && E.VO_FINDING_CLASS.CT62 === 'TENSION',
    'CT62 registered as an indicator (TENSION), never a contradiction');

  const norm = (s) => String(s).replace(/\s+/g, ' ').trim();
  const pages = [
    'MEMORANDUM OF AGREEMENT\nName: Thabo Mthembu\nSigned on behalf of Kestrel Trading (Pty) Ltd\nThe purchaser accepts the terms recorded above.',
    'SERVICE AGREEMENT\nName: Thabo Mthembu\nIn my capacity as director of Harbourline Logistics CC the parties record the terms.'
  ];
  const out = D64(pages);
  t.ok(out.length === 1 && out[0].type === 'CT62' && out[0].severity === 3,
    'D64 fires once as CT62 on one person signing for two entities');
  t.ok(out[0].anchor && out[0].anchor.quote.length === 2 && out[0].anchor.page[0] === 1 && out[0].anchor.page[1] === 2,
    'both halves are anchored, each to its own page');
  t.ok(norm(pages[out[0].anchor.page[0] - 1]).includes(norm(out[0].anchor.quote[0])) &&
       norm(pages[out[0].anchor.page[1] - 1]).includes(norm(out[0].anchor.quote[1])),
    'each quotation is verbatim from the page it is anchored to');
  t.ok(/Kestrel Trading/.test(out[0].evidence) && /Harbourline Logistics/.test(out[0].evidence),
    'both entity names appear in the finding');
  t.ok(/measurement of shared control/i.test(out[0].evidence) && /for the court/i.test(out[0].evidence),
    'worded as a measurement of shared control, never a conclusion about the separation');
  t.ok(!/\b(?:criminal|fraud(?:ulent)?|theft|guilty|dishonest|lied)\b/i.test(out[0].evidence),
    'no conduct or offence word in the finding');
  t.ok(/Page 1 vs Page 2/.test(out[0].location), 'D64 anchors both pages in the location line');

  // Same person, same entity, two pages: nothing new is measured.
  t.ok(D64([
    'Kestrel Trading (Pty) Ltd\nName: Thabo Mthembu\nThe purchaser accepts the terms recorded above.',
    'Kestrel Trading (Pty) Ltd - annexure\nName: Thabo Mthembu\nSigned on behalf of the purchaser.'
  ]).length === 0, 'silent when the same person acts for the same entity on two pages');

  // One entity: a single capacity proves nothing about separation.
  t.ok(D64([
    'SALE OF BUSINESS\nName: Thabo Mthembu\nSigned on behalf of Kestrel Trading (Pty) Ltd\nThe purchaser accepts the terms recorded above.'
  ]).length === 0, 'silent with only one entity in the record');

  // A role caption in the "Name:" slot is not a natural person.
  t.ok(D64([
    'Name: Managing Director\nSigned on behalf of Kestrel Trading (Pty) Ltd\nThe purchaser accepts the terms recorded above.',
    'Name: Managing Director\nIn my capacity as director of Harbourline Logistics CC the parties record the terms.'
  ]).length === 0, 'a role caption ("Managing Director") is never read as a natural person');

  // No entity suffix, no entity: trading names alone are not legal persons here.
  t.ok(D64([
    'Name: Thabo Mthembu\nSigned on behalf of Kestrel Trading\nThe purchaser accepts the terms recorded above.',
    'Name: Thabo Mthembu\nIn my capacity as director of Harbourline Logistics the parties record the terms.'
  ]).length === 0, 'silent without a legal-entity suffix - a trading name is not a person');
}

  // Regression: `\s` also matches a newline, so a "Name:" label captured with
  // `\s+` swallows the first capitalised word of the next line
  // ("Name: Thabo Mthembu\nSigned"), which then fails the role check and
  // silently kills the finding. The capture must stay on its own line.
  {
    const engineSrc = fs.readFileSync(path.join(__dirname, '..', 'forensic-engine-page.js'), 'utf8');
    t.ok(engineSrc.includes('var NAME_LABEL = /\\bName[ \\t]*:[ \\t]*('),
      'the "Name:" label is captured with horizontal space only, never across a line break');
    t.ok(engineSrc.includes('(?:[ \\t]+[A-Z]\\.?)?[ \\t]+[A-Z][a-z]{1,20})') ,
      'the capacity-cue fallback also keeps a name on one line');
  }

// ---- CT62 through the report builder: a review indicator, not a finding block
{
  const reportSrc = fs.readFileSync(path.join(__dirname, '..', 'forensic-report.js'), 'utf8');
  t.ok(/put\('B4', \['CT62'\]\)/.test(reportSrc),
    'CT62 prints under B4 (behavioral pattern), never the contradiction brain');
  t.ok(/CT61: 1, CT62: 1 \}/.test(reportSrc),
    'CT62 is in the neutral block list: FINDING RECORDED, never "CONTRADICTION FOUND"');
  t.ok(/CT_NAMES|CT62: 'Common Control Indicator'/.test(reportSrc) && /CT62: 'IDENTITY'/.test(reportSrc),
    'report side carries the CT62 name and category (IDENTITY is a declared category)');
  const workerSrc = fs.readFileSync(path.join(__dirname, '..', 'worker', 'verum-rules.js'), 'utf8');
  t.ok(/CT62: "Common Control Indicator"/.test(workerSrc) && /CT62: "one natural person signs for two entities/.test(workerSrc),
    'Brain 9 knows CT62 by name and definition, so its prompt never invents a label');
}

t.done('batch7-conduct-ledger');
