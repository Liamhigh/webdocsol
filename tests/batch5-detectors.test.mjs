// Batch 5 — the deterministic shapes from the defamation record
// (case 2026-179949, Drive sweep 28 Oct 2026), each validated against the
// real sealed text:
//  - billing after claimed end: lease pleaded terminated 31 July 2026 vs
//    INV98185 "Damages October 2026" (D02D).
//  - relabelling pair: INV68876 "Rental August 2026" R199,405.63 vs
//    INV68913 "Damages August 2026" R199,405.63 (D01D).
//  - unevidenced authority: "I am duly authorised to depose" with no
//    resolution cited or annexed anywhere in the filing (D07A).
//  - blank execution blocks: tripartite agreement, all three
//    "SIGNED at ___" blocks blank, R1.5m paid under it (D07B).
//  - unreadable pages: image-only runs inside a text-bearing bundle (D08A).
//  - coordinated near-duplicates: two firms' letters of 7 and 9 July 2026,
//    word-for-word identical bar letterhead and signature (D09A).
//
// Run: node tests/batch5-detectors.test.mjs

import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const __dirname = fileURLToPath(new URL('.', import.meta.url));
const path = require('node:path');
const E = require(path.join(__dirname, '..', 'forensic-engine-page.js'));
const t = require('./_assert');

const D02D = E.DETECTORS.D02D_DETECT_BILLING_AFTER_CLAIMED_END;
const D01D = E.DETECTORS.D01D_DETECT_RELABELLING_PAIR;
const D07A = E.DETECTORS.D07A_DETECT_UNEVIDENCED_AUTHORITY;
const D07B = E.DETECTORS.D07B_DETECT_BLANK_SIGNATURE_BLOCKS;
const D08A = E.DETECTORS.D08A_DETECT_SCAN_ONLY_PAGE;
const D09A = E.DETECTORS.D09A_DETECT_COORDINATION_NEAR_DUP;
const D10A = E.DETECTORS.D10A_DETECT_S12B_LICENCE_PREDICATE_CONFLICT;
const D10B = E.DETECTORS.D10B_DETECT_FACTIVE_COMMITMENT_DENIAL;
const D10C = E.DETECTORS.D10C_DETECT_FRAME_POLARITY_CONFLICT;
t.ok([D02D, D01D, D07A, D07B, D08A, D09A, D10A, D10B, D10C].every(f => typeof f === 'function'),
  'batch-5 detectors are registered');

// ---- D02D: billing after claimed end ----
const ended = [
  'The lease agreement for the Port Edward service station terminated on 31 July 2026 by effluxion of time, as pleaded in the particulars.',
  'Filler page of record text. '.repeat(40),
  'Invoice INV98185: Damages October 2026 — Port Edward service station: R1,133,618.40. Payment due within 7 days of presentation.',
];
const outEnd = D02D(ended);
t.ok(outEnd.length === 1 && outEnd[0].type === 'CT51' && outEnd[0].severity === 4,
  'D02D fires once on a charge for a period after the claimed end');
t.ok(/Page 1 vs Page 3/.test(outEnd[0].location), 'D02D anchors the end claim vs the later charge');
// Codex review (PR #266): an end and a charge from DIFFERENT matters must
// not pair — no shared distinguishing token, so silent.
t.ok(D02D([
  'The lease agreement for the Port Edward service station terminated on 31 July 2026 by effluxion of time.',
  'Filler page of record text. '.repeat(40),
  'Invoice INV77701: Rental October 2026 — Kokstad depot: R88,000.00.',
]).length === 0, 'D02D silent when the end and the charge concern different sites');
// A charge for a period BEFORE the end is ordinary billing — silent.
t.ok(D02D([
  'The lease agreement terminated on 31 July 2026.',
  'Filler page of record text. '.repeat(40),
  'Invoice INV68800: Rental June 2026 — R199,405.63.',
]).length === 0, 'D02D silent when the charge period precedes the end');
// A full date after "interest from" is not a billing period — silent.
t.ok(D02D([
  'The lease agreement terminated on 31 July 2026.',
  'Filler page of record text. '.repeat(40),
  'Interest shall run from 7 October 2026 at the mora rate on the outstanding balance.',
]).length === 0, 'D02D silent on mora-interest dates (not a period charge)');
// No end claim at all — silent.
t.ok(D02D(['Invoice INV98185: Damages October 2026 — R1,133,618.40.']).length === 0,
  'D02D silent without an end claim');

// ---- D01D: relabelling pair ----
const relabel = [
  'INV68876 — Rental August 2026: R199,405.63 payable to the landlord for the service station premises.',
  'Filler page of record text. '.repeat(40),
  'INV68913 — Damages August 2026: R199,405.63 for occupation of the same premises.',
];
const outRL = D01D(relabel);
t.ok(outRL.length === 1 && outRL[0].type === 'CT01' && outRL[0].severity === 4,
  'D01D fires once when one amount for one period carries two labels');
t.ok(outRL[0].evidence.includes('rent') && outRL[0].evidence.includes('damages'),
  'D01D quotes both labels');
// Same label twice is consistent billing — silent.
t.ok(D01D([
  'INV68876 — Rental August 2026: R199,405.63.',
  'Statement summary: rental for August 2026 remained R199,405.63.',
]).length === 0, 'D01D silent when the label is consistent');
// Different amounts are two charges, not one relabelled — silent.
t.ok(D01D([
  'INV68876 — Rental August 2026: R199,405.63.',
  'INV68913 — Damages August 2026: R150,000.00 for separate repairs.',
]).length === 0, 'D01D silent when the amounts differ');

// ---- D07A: unevidenced authority ----
const affid = [
  'ANSWERING AFFIDAVIT. I, the deponent, state under oath: I am duly authorised to depose to this affidavit on behalf of the respondents.',
  'Filler affidavit text without any instrument. '.repeat(60),
];
const outUA = D07A(affid);
t.ok(outUA.length === 1 && outUA[0].type === 'CT52' && outUA[0].severity === 3,
  'D07A fires once when authority is claimed with no instrument in the record');
// A resolution cited or annexed answers the gap — silent.
t.ok(D07A([
  'ANSWERING AFFIDAVIT. I am duly authorised to depose to this affidavit; a board resolution is annexed marked "A".',
  'Filler affidavit text. '.repeat(40),
]).length === 0, 'D07A silent when a resolution is annexed');
// No affidavit context (ordinary contract) — silent.
t.ok(D07A(['The parties warrant each is duly authorised to sign this supply agreement.']).length === 0,
  'D07A silent outside affidavit/litigation context');
// No claim at all — silent.
t.ok(D07A(['FOUNDING AFFIDAVIT. The deponent sets out the facts below. ' + 'Filler. '.repeat(40)]).length === 0,
  'D07A silent when no authority is claimed');

// ---- D07B: blank execution blocks ----
const blank = [
  'TRIPARTITE AGREEMENT. The parties record the terms below. SIGNED at _________ on this ___ day of __________ 2019.',
  'The plaintiff paid R1,500,000 in terms of the agreement, and the parties acted under the agreement throughout. '.repeat(2),
];
const outBL = D07B(blank);
t.ok(outBL.length === 1 && outBL[0].type === 'CT53' && outBL[0].severity === 3,
  'D07B fires on a blank execution block on an instrument the record treats as operative');
t.ok(/Page 1/.test(outBL[0].location), 'D07B anchors the blank-block page');
// A blank template the record never treats as operative — silent.
t.ok(D07B(['SPECIMEN FORM. SIGNED at _________ on this ___ day of __________. This agreement is a blank precedent.']).length === 0,
  'D07B silent on a blank block with no operative treatment');
// An executed block — silent.
t.ok(D07B([
  'AGREEMENT. SIGNED at Gqeberha on this 11th day of December 2018.',
  'The parties acted in terms of the agreement throughout. '.repeat(2),
]).length === 0, 'D07B silent on an executed block');
// Codex review (PR #266): a blank specimen far from the operative treatment
// is not the instrument the record relies on — silent.
const farSpecimen = ['SPECIMEN AGREEMENT. SIGNED at _________ on this ___ day of __________.'];
for (let i = 0; i < 13; i++) farSpecimen.push('Unrelated bundle page. '.repeat(30));
farSpecimen.push('The parties acted in terms of the lease agreement throughout the period.');
t.ok(D07B(farSpecimen).length === 0,
  'D07B silent when the operative treatment sits outside the blank block\u2019s window');

// ---- D08A: unreadable pages ----
const bundle = [];
for (let i = 0; i < 3; i++) bundle.push('Substantial page of pleading text with real content. '.repeat(40));
bundle.push('', '   ', '');
for (let i = 0; i < 3; i++) bundle.push('More substantial text of the record continues here. '.repeat(40));
const outScan = D08A(bundle);
t.ok(outScan.length === 1 && outScan[0].type === 'CT54' && outScan[0].severity === 2,
  'D08A fires once per contiguous unreadable run');
t.ok(outScan[0].location === 'Pages 4–6', 'D08A reports the run as a page range');
// Fully text-bearing bundle — silent.
const fullText = [];
for (let i = 0; i < 8; i++) fullText.push('Text-bearing page of the record. '.repeat(40));
t.ok(D08A(fullText).length === 0, 'D08A silent when every page is text-bearing');
// Whole-document image scan — one finding, entire document.
const allScan = ['', '', '', ''];
t.ok(D08A(allScan).length === 1 && D08A(allScan)[0].location === 'Entire document',
  'D08A reports a wholly unreadable document once');
// Sourcery review (PR #266): a wholly unreadable one- or two-page filing is
// exactly the defamation-record case — reported, not gated away.
t.ok(D08A(['', '']).length === 1 && D08A(['', ''])[0].location === 'Entire document',
  'D08A reports a wholly unreadable two-page document');
t.ok(D08A(['']).length === 1 && D08A([''])[0].location === 'Entire document',
  'D08A reports a wholly unreadable one-page document');
// Short documents: thin pages are not anomalous — silent.
t.ok(D08A(['short', '', 'brief note']).length === 0,
  'D08A silent on short documents');

// ---- D09A: coordinated near-duplicates ----
const letterBody = 'We refer to the above matter and to your recent correspondence. Our client instructs that the application was duly processed by the office and that any suggestion to the contrary is denied. We are instructed to demand that you withdraw the allegations within twenty one days failing which our client will approach the court for relief including an order declaring you a vexatious litigant and seeking punitive costs on the attorney and client scale together with interest and such further relief as the court deems meet and appropriate in the circumstances of this disputed matter.';
const letterA = 'DENYS ATTORNEYS. 7 July 2026. ' + letterBody + ' Yours faithfully, DENYS INC, per: Jan Deneys.';
const letterB = 'FAKROODEEN & ASSOCIATES. 9 July 2026. ' + letterBody + ' Yours sincerely, FAKROODEEN INC, per: Ashraf Fakroodeen.';
const outDup = D09A([letterA, 'Filler page of unrelated record text. '.repeat(30), letterB]);
t.ok(outDup.length === 1 && outDup[0].type === 'CT55' && outDup[0].severity === 3,
  'D09A fires once on near-identical texts under different closing blocks');
t.ok(/Page 1 vs Page 3/.test(outDup[0].location), 'D09A anchors both pages');
t.ok(outDup[0].anchor.quote.length === 2 &&
  outDup[0].anchor.quote.every(q => letterA.includes(q) && letterB.includes(q)),
  'D09A carries distinct verbatim quotations from both source pages');
const enrichedDup = E.voAnchorEnrich([outDup[0]], [letterA, 'Filler page. '.repeat(30), letterB], []);
t.ok(enrichedDup[0].anchor.quote.length === 2 &&
  enrichedDup[0].anchor.where.join(',') === '1,3',
  'anchor enrichment preserves both CT55 quotes and their page anchors');
t.ok(/does not by itself establish coordinated drafting or collusion/i.test(outDup[0].evidence),
  'D09A is worded as a similarity indicator, never a determination of coordination or collusion');
const letterC = 'FAKROODEEN & ASSOCIATES. 11 July 2026. ' + letterBody + ' Yours sincerely, FAKROODEEN INC, per: Other Attorney.';
const clusterDup = D09A([letterA, 'Filler page. '.repeat(30), letterB, 'Filler page. '.repeat(30), letterC]);
t.ok(clusterDup.length === 1 && clusterDup[0].pages.join(',') === '1,3,5' &&
  /Pages 1, 3, 5/.test(clusterDup[0].location),
  'D09A collapses a connected duplicate-page cluster into one finding with all shared pages');
const sameAuthorA = 'From: Liam Highcock\n' + letterBody + ' Yours faithfully, First Office.';
const sameAuthorB = 'From: Liam Highcock\n' + letterBody + ' Yours sincerely, Second Office.';
t.ok(D09A([sameAuthorA, 'Filler page. '.repeat(30), sameAuthorB]).length === 0,
  'D09A suppresses cross-document comparisons carrying the same explicit first-party sender');
t.ok(D09A([letterA, 'Filler page. '.repeat(30), letterB], {
  docSegs: [{ start: 1, end: 1 }, { start: 3, end: 3 }]
}).length === 1, 'D09A retains a quoted cross-document pair when the boundaries show separate instruments');
t.ok(D09A([letterA, 'Filler page. '.repeat(30), letterB], {
  docSegs: [{ start: 1, end: 3 }]
}).length === 0, 'D09A suppresses comparisons within one known document segment');
// The same letter scanned twice (identical closing) — silent.
t.ok(D09A([letterA, 'Filler page. '.repeat(30), letterA]).length === 0,
  'D09A silent on identical duplicates');
// Two genuinely different letters — silent.
t.ok(D09A([letterA, 'An entirely different passage about invoices, banking, transfers and amounts paid in March. '.repeat(8)]).length === 0,
  'D09A silent on distinct texts');
// Email transport artifacts (live-run F004-F008): MIME headers, antispam
// reports, base64 blobs, quoted-reply chains, auto-replies and notice
// footers are not drafted substance and must not pair as coordination.
{
  const emailA = [
    'From: marius@example.co.za',
    'To: counsel@example.com',
    'Subject: Re: Notice of demand',
    'X-Antispam-Report: Forefront Antispam test;BLES:0',
    'Content-Type: multipart/mixed; boundary="----=_NextPart_000_0001"',
    '------=_NextPart_000_0001',
    'VGhpcyBpcyBhIGJhc2U2NCBibG9iIHRoYXQgbXVzdCBub3QgYmUgcmVhZCBhcyBzdWJzdGFuY2U=',
    'Including Marius\'s Counsel: This notice is also being sent to all cited parties on the distribution list.',
    'The recipients mailbox is full and the delivery of this message failed automatically.',
    'Kind regards, The Notice Desk.'
  ].join('\n');
  const emailB = [
    'From: other@example.co.za',
    'To: attorneys@example.com',
    'Subject: Fwd: Re: Notice of demand',
    'X-Antispam-Report: Forefront Antispam test;BLES:1',
    'Content-Type: multipart/mixed; boundary="----=_NextPart_777_0042"',
    '------=_NextPart_777_0042',
    'QW5vdGhlciBiYXNlNjQgYmxvYiB3aXRoIGRpZmZlcmVudCBjaGFyYWN0ZXJzIGhlcmU=',
    'Including Marius\'s Counsel: This notice is also being sent to all cited parties on the distribution list.',
    'The recipients mailbox is full and the delivery of this message failed automatically.',
    'Regards, The Other Desk.'
  ].join('\n');
  t.ok(D09A([emailA, 'Filler page of unrelated record text. '.repeat(30), emailB]).length === 0,
    'D09A silent on email pages whose shared text is only headers, auto-replies and notice footers');
}

// ---- D10A: s 12B statutory track staffed while the licence is declared dead ----
// The live-run record (F&R letter to G.L. Seethal Attorneys, 29 Sep 2026,
// seal VO-3464E3F30514): nomination of three arbitrators "strictly in
// compliance with the process contemplated in section 12B of the Act" at
// paras 3.1-3.2; licence "terminated and / or expired and / or is otherwise
// no longer valid or operative" at para 3.9.
const s12bStaffing = [
  'We refer to the Notice issued by the Controller of Petroleum Products pursuant to section 12B of the Petroleum Products Act 120 of 1977. ' +
    'We are instructed to nominate the following Advocates of the KwaZulu-Natal Bar, in no particular order, for consideration by the parties: ' +
    'Advocate Zuanite Ploos van Amstel; Advocate Keshini Govender; and Advocate Mark Tucker. The nomination is made strictly in compliance ' +
    'with the process contemplated in section 12B of the Act and without prejudice to all of our client\'s rights.',
  'Our client has been informed by the Department of Mineral and Petroleum Resources that your client\'s retail licence in respect of ' +
    'trading at the subject premises has terminated and / or expired and / or is otherwise no longer valid or operative. Your client is ' +
    'hereby called upon to immediately cease all retailing of prescribed petroleum products.',
];
const outS12b = D10A(s12bStaffing);
t.ok(outS12b.length === 1 && outS12b[0].type === 'CT56' && outS12b[0].severity === 3,
  'D10A fires once on s 12B staffing plus licence-death assertion');
t.ok(/Page 1 vs Page 2/.test(outS12b[0].location), 'D10A anchors both pages');
t.ok(/indicator for legal review, not a determination/i.test(outS12b[0].evidence),
  'D10A is worded as an indicator, never a determination');
// Contractual arbitration clause (no s 12B) plus an expired lease — silent:
// arbitrating a termination dispute is legitimate.
t.ok(D10A([
  'Any dispute shall be referred to arbitration in terms of clause 14, and the parties shall nominate an arbitrator by agreement.',
  'The lease agreement expired on 31 July 2026 by effluxion of time.',
]).length === 0, 'D10A silent on contractual arbitration without the s 12B track');
// Mere mention of a pending s 12B process without staffing it — silent.
t.ok(D10A([
  'A notice under section 12B of the Act was issued by the Controller of Petroleum Products and remains pending.',
  'Our records show the retail licence was cancelled by the Controller last year.',
]).length === 0, 'D10A silent on a pending s 12B mention without arbitrator staffing');
// Staffing without any licence-death assertion — silent.
t.ok(D10A([
  'We nominate the following advocates as prospective arbitrators strictly in compliance with section 12B of the Act.',
  'The parties remain in discussion about supply terms and branding.',
]).length === 0, 'D10A silent on staffing alone');
// Licence-death assertion alone — silent.
t.ok(D10A([
  'Your client\'s retail licence has expired and is no longer valid or operative.',
  'Kindly govern yourself accordingly.',
]).length === 0, 'D10A silent on licence-death alone');
// Adjacent-page staffing and death with a second staffing page — one pair, no duplicate.
t.ok(D10A([
  s12bStaffing[0],
  s12bStaffing[0],
  s12bStaffing[1],
]).every((f, i, arr) => arr.findIndex(g => g.location === f.location) === i),
  'D10A never emits the same page pair twice');

// ---- D10B: factive commitment vs denial (CT57) ----
// A factive verb presupposes the truth of its complement; a later denial of
// the same proposition cannot stand with the commitment.
const factivePair = [
  'The bank confirmed that the account held sufficient cleared funds for the transfer.',
  'Filler page of record text. '.repeat(40),
  'The account never held sufficient funds; the transfer could not proceed.',
];
const outFactive = D10B(factivePair);
t.ok(outFactive.length === 1 && outFactive[0].type === 'CT57' && outFactive[0].severity === 3,
  'D10B fires once on factive commitment vs denial');
t.ok(/Page 1 vs Page 3/.test(outFactive[0].location), 'D10B anchors both pages');
t.ok(/indicator for legal review, not a determination/i.test(outFactive[0].evidence),
  'D10B is worded as an indicator, never a determination');
// Commitment alone — silent.
t.ok(D10B([
  'The bank confirmed that the account held sufficient cleared funds for the transfer.',
  'Nothing further is recorded on this point.',
]).length === 0, 'D10B silent on commitment without denial');
// Denial alone — silent.
t.ok(D10B([
  'The account never held sufficient funds for the transfer.',
  'Nothing further is recorded on this point.',
]).length === 0, 'D10B silent on denial without commitment');
// Denial with low lemma overlap — silent (different proposition).
t.ok(D10B([
  'The attorney confirmed that the mandate was terminated in writing.',
  'The weather was not pleasant during that week at the coast.',
]).length === 0, 'D10B silent on denial of a different proposition');
// A negative commitment ("confirmed that no payment...") is not treated as a
// positive proposition to be denied — silent.
t.ok(D10B([
  'The officer confirmed that no payment was received from the applicant.',
  'The applicant states that payment was not made because the invoice was disputed.',
]).length === 0, 'D10B silent on negative commitments');

// ---- D10B false-positive regressions (b3/b4 sealed corpora) ----
// "Declaratory order" is an adjective, not a factive verb — silent.
t.ok(D10B([
  'The court granted a declaratory order as to whether a contract was concluded between the parties.',
  'Filler page of record text. '.repeat(40),
  'Nowhere in the Act does it afford a power in an arbitration to make an award which constitutes a declaratory order as to whether a contract was concluded.',
]).length === 0, 'D10B silent on "declaratory order" (not a factive verb)');
// A recital of authority is not a party commitment — silent.
t.ok(D10B([
  'The judgment was confirmed by the Supreme Court of Appeal on the merits of the referral.',
  'Filler page of record text. '.repeat(40),
  'The referral was never determined on its merits by any court of appeal.',
]).length === 0, 'D10B silent on court-authority recitals');
// Negation BEFORE the verb makes the sentence the denial, not a commitment — silent.
t.ok(D10B([
  'There is no legal obligation on the respondent to acknowledge any rights of occupation pursuant to any agreement allegedly concluded prior to the written lease.',
  'Filler page of record text. '.repeat(40),
  'The respondent never acknowledged any rights of occupation pursuant to any agreement allegedly concluded prior to the written lease.',
]).length === 0, 'D10B silent on pre-verb negated factives');
// A parenthetical aside denies the clause it glosses, not the sentence — silent.
t.ok(D10B([
  'The applicant admits that it signed the Cession and Assignment Agreement on 28 February 2016.',
  'Filler page of record text. '.repeat(40),
  'To the extent that the negotiations that preceded the agreement of 28 February 2016 may have culminated in an oral agreement (a proposition that is vehemently denied), such was clearly superseded by the written cession and assignment agreement concluded on 28 February 2016.',
]).length === 0, 'D10B silent on parenthetical aside denials');
// A negated denial verb affirms rather than denies — silent.
t.ok(D10B([
  'The franchisor admits that Bright Idea is the owner of the premises at all relevant times.',
  'Filler page of record text. '.repeat(40),
  'In regard to the remaining contentions of ownership rights, such contentions bear no merit in that nowhere in the request for referral does it dispute Bright Idea as owner of the premises or raise any such challenge.',
]).length === 0, 'D10B silent on negated denial verbs (double negation affirms)');
// Narrative withdrawal is not a denial of a proposition — silent.
t.ok(D10B([
  'The applicant admits that it signed the Cession and Assignment Agreement on 28 February 2016.',
  'Filler page of record text. '.repeat(40),
  'The respondent is withdrawing from the signed cession and assignment agreement negotiations of February 2016.',
]).length === 0, 'D10B silent on "withdrawing from" narrative use');

// ---- D10C: same-frame polarity conflict (CT58) ----
// Identical frame of 6+ content words, opposite polarity — the frame-identity
// requirement is the false-positive guard.
const polarityPair = [
  'The defendant is liable for the loss suffered by the plaintiff in full.',
  'Filler page of record text. '.repeat(40),
  'The defendant is not liable for the loss suffered by the plaintiff in full.',
];
const outPolarity = D10C(polarityPair);
t.ok(outPolarity.length === 1 && outPolarity[0].type === 'CT58' && outPolarity[0].severity === 4,
  'D10C fires once on a negation polarity flip');
t.ok(/Page 1 vs Page 3/.test(outPolarity[0].location), 'D10C anchors both pages');
t.ok(/indicator for legal review, not a determination/i.test(outPolarity[0].evidence),
  'D10C is worded as an indicator, never a determination');
// Antonym pole flip — fires.
t.ok(D10C([
  'The licence remains valid for the period of the agreement between the parties.',
  'Filler page of record text. '.repeat(40),
  'The licence remains invalid for the period of the agreement between the parties.',
]).length === 1, 'D10C fires on an antonym pole flip');
// Identical repeats share polarity — silent (boilerplate is not a conflict).
t.ok(D10C([
  'The parties shall attempt settlement before any trial date is allocated.',
  'The parties shall attempt settlement before any trial date is allocated.',
]).length === 0, 'D10C silent on same-polarity repeats');
// Short frames below the six-word floor — silent.
t.ok(D10C(['He was not there.', 'She was there.']).length === 0,
  'D10C silent below the frame-length floor');
// Different frames with a negation present — silent.
t.ok(D10C([
  'The purchase price was paid in full on registration of transfer.',
  'The vehicle was never delivered to the buyer at the agreed time.',
]).length === 0, 'D10C silent on different frames');


// Robustness: no throw on edge inputs.
for (const bad of [[], [''], ['   '], ['x'.repeat(100000)], null]) {
  t.ok([D02D, D01D, D07A, D07B, D08A, D09A, D10A].every(f => Array.isArray(f(bad))),
    'batch-5 detectors robust on edge input');
}

t.done('batch5-detectors');
