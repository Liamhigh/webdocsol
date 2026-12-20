// Synthetic test suite for Engine 5.7.5-web / 5.7.6-web:
//   - 5 false-positive fixes (CT02, CT51, CT20, CT37, CT23) + positive controls
//   - Preserved checks (CT53 blank execution block, CT54 near-empty page)
//   - Firewall 15.0.6 parity modules:
//       * voDetectSelectiveQuotations (+ v15.0.6 clause-boundary & bare-number fixes)
//       * voAnalyseBundleSealIntegrity (multi-seal, unsealed pages, counter sequence, metadata hash mismatch)
//       * voAnalyseTemporalNormalisation (SAST normalisation, ZONE_UNKNOWN, PDF metadata distinct IDs,
//         v15.0.6 generic-noun repeated-date guard)
//
// SYNTHETIC DATA ONLY — no real case text, party names, or PDFs.
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { ok, done } = require('./_assert.js');
const Engine = require('../forensic-engine-page.js');
const D = Engine.DETECTORS;

console.log('======================================================');
console.log('RUN  firewall-parity-5.7.5.test.mjs');
console.log('======================================================\n');

// ---- Engine version ----
ok(Engine.VO_ENGINE_VERSION === '5.7.6-web', 'VO_ENGINE_VERSION is 5.7.6-web');

// ---- Fix 1: CT02 (VO-WEB-F001) — bare generic "amount" & modified labels ----
{
  const fpPages = [
    'Schedule A: Guarantee Amount 206,000 for the Northwind depot facility.',
    'Service Terms: The contractor charges an amount of R250,00 (two hundred and fifty) per "call-out" for after-hours maintenance.'
  ];
  const fpRes = D.D02_DETECT_NUMERICAL_DISCREPANCY(fpPages);
  ok(fpRes.length === 0, 'CT02 does not pair Guarantee Amount 206,000 with bare call-out amount R250');

  const tpPages = [
    'Invoice Total: R50,000.00 payable within 30 days.',
    'Summary confirms Invoice Total: R10,000.00 for the same schedule.'
  ];
  const tpRes = D.D02_DETECT_NUMERICAL_DISCREPANCY(tpPages);
  ok(tpRes.some(f => f.type === 'CT02'), 'CT02 still fires on genuine Invoice Total discrepancy');
}

// ---- Fix 2: CT51 (VO-WEB-F003) — investigative checklist is not a bill ----
{
  const fpPages = [
    'The High Court declares occupation of Northwind Depot ended 31 July 2021 and grants ejectment.',
    'Investigation Action Plan: 5. Compile the invoice series. Assemble Northwind Depot fuel invoices spanning the March 2022 margin cut and the December 2023 surcharge increase to substantiate pricing.'
  ];
  const fpRes = D.D02D_DETECT_BILLING_AFTER_CLAIMED_END(fpPages);
  ok(fpRes.length === 0, 'CT51 does not treat an investigative checklist instruction to assemble invoices as a post-termination bill');

  const tpPages = [
    'The lease for Northwind Depot terminated on 31 July 2026 by effluxion of time.',
    'Tax Invoice INV-9001 for Northwind Depot: Rental October 2026 — R180,000.00 payable on presentation.'
  ];
  const tpRes = D.D02D_DETECT_BILLING_AFTER_CLAIMED_END(tpPages);
  ok(tpRes.some(f => f.type === 'CT51'), 'CT51 still fires on genuine post-termination rental billing');
}

// ---- Fix 3: CT20 (VO-WEB-F005) — OCR whitespace inside valid SA registration ----
{
  const fpPages = [
    'FRANCHISE AGREEMENT between ALPHA ENERGY (PTY) LTD (Registration No. 19 11/001154/07) and BETA MOTORS CC (Registration No. CK 91 / 25755 / 23).'
  ];
  const fpRes = D.D11_DETECT_REGISTRATION_FAKE(fpPages).filter(f => !f.contextOnly);
  ok(fpRes.length === 0, 'CT20 normalises OCR whitespace inside valid SA registration numbers (19 11/001154/07)');

  const tpPages = [
    'Agreement signed by GAMMA TRADING (PTY) LTD (Registration No. 2016/12345/99).'
  ];
  const tpRes = D.D11_DETECT_REGISTRATION_FAKE(tpPages).filter(f => !f.contextOnly);
  ok(tpRes.some(f => f.type === 'CT20'), 'CT20 still flags genuinely malformed SA registration numbers');
}

// ---- Fix 4: CT37 (VO-WEB-F008) — distinct short domains under shared public suffix ----
{
  const fpPages = [
    'Correspondence from counsel@law.co.za regarding the timetable.',
    'Reply copied to clerk@lawfr.co.za for filing confirmation.'
  ];
  const fpRes = D.D25_DETECT_CONTACT_MISMATCH(fpPages);
  ok(fpRes.length === 0, 'CT37 does not flag law.co.za vs lawfr.co.za as lookalike domains');

  const tpPages = [
    'Payment instructions sent from accounts@northwind-energy.co.za on Monday.',
    'Updated bank details sent from accounts@northwind-enerqy.co.za on Tuesday.'
  ];
  const tpRes = D.D25_DETECT_CONTACT_MISMATCH(tpPages);
  ok(tpRes.some(f => f.type === 'CT37'), 'CT37 still flags genuine 1-char lookalike email domains');
}

// ---- Fix 5: CT23 (VO-WEB-F009) — narrative summary table mentioning "unsigned MOUs" ----
{
  const fpPages = [
    '30 Jan 2027 | Mirrors the request item by item — The unsigned MOUs / tenure instruments | Discovery record | Annexures to earlier filings'
  ];
  const fpRes = D.D32_DETECT_SIGNATURE_ANOMALY(fpPages);
  ok(fpRes.length === 0, 'CT23 does not fire on a narrative summary table listing "The unsigned MOUs / tenure instruments"');

  const tpPages = [
    'The claimant relied upon the unsigned lease dated 1 May 2020 as an enforceable contract.'
  ];
  const tpRes = D.D32_DETECT_SIGNATURE_ANOMALY(tpPages);
  ok(tpRes.some(f => f.type === 'CT23'), 'CT23 still fires when a specific unsigned operative agreement is relied upon');
}

// ---- Preserved detections: CT53 blank execution block & CT54 near-empty page ----
{
  const ct53Pages = [
    'In terms of the agreement entered into on 1 May 2020, the suretyship is binding and operative between the Creditor and the Surety.',
    'This suretyship agreement is recorded in writing and signed on behalf of both the Creditor and the Surety. Signed at _______________________ this the ______ day of _______________________, in the presence of the undersigned witnesses.'
  ];
  const ct53Res = D.D07B_DETECT_BLANK_SIGNATURE_BLOCKS(ct53Pages);
  ok(ct53Res.some(f => f.type === 'CT53'), 'CT53 blank execution block detection is preserved');

  const rich = 'This synthetic page contains substantial narrative text detailing the commercial supply terms, monthly volume rebates, and delivery schedules for the depot agreement. '.repeat(6);
  const ct54Pages = [rich, rich, '0', rich];
  const ct54Res = D.D08A_DETECT_SCAN_ONLY_PAGE(ct54Pages);
  ok(ct54Res.some(f => f.type === 'CT54'), 'CT54 near-empty page detection is preserved');
}

// ---- Firewall 15.0.6 Parity 1: Selective / Truncated Quotation ----
{
  const fullClausePage = [
    '11.1 Consequences of Termination',
    '11.1.1 Upon termination of this Agreement for any reason whatsoever, the Operator shall immediately cease using all trade marks and signage.',
    '11.1.2 The Operator shall deliver to the Supplier all manuals, price lists, equipment, and confidential records within seven days of termination.',
    '11.1.3 All goodwill attaching to the premises and business shall be valued by an independent auditor appointed jointly by the parties.',
    '11.1.4 Neither party shall be relieved of any accrued monetary obligation arising prior to the effective date of termination.'
  ].join('\n');

  const truncatedQuotePage = [
    'In its answering papers the Supplier quoted clause 11.1 as follows:',
    '"11.1.2 The Operator shall deliver to the Supplier all manuals, price lists..." (emphasis added)'
  ].join('\n');

  const sqSignals = Engine.voDetectSelectiveQuotations([fullClausePage, truncatedQuotePage]);
  ok(sqSignals.length === 1, 'Selective quotation detects truncated/omitted sub-clauses of clause 11.1');
  ok(sqSignals[0].clause_number === '11.1', 'Selective quotation reports clause 11.1');
  ok(sqSignals[0].omitted_sub_clauses.length === 3, 'Selective quotation identifies 3 omitted sub-clauses (11.1.1, 11.1.3, 11.1.4)');
  ok(sqSignals[0].truncated_sub_clauses.length === 1 && sqSignals[0].truncated_sub_clauses[0].sub_clause === '11.1.2', 'Selective quotation identifies truncated 11.1.2');
  ok(sqSignals[0].status === 'REVIEW_SIGNAL_NOT_CONTRADICTION', 'Selective quotation is a neutral review signal, not a contradiction');

  // v15.0.6 boundary fix: clause 4.1 must NOT match inside 5.4.1
  const clause41Full = [
    '4.1 Monthly Supply Obligation',
    '4.1.1 The Supplier shall deliver minimum monthly fuel allocations to the depot on the first business day of each calendar month.',
    '4.1.2 The Operator shall maintain minimum storage capacity and submit weekly meter readings to the regional office.'
  ].join('\n');
  const subClause541Mention = 'As stated in paragraph 5.4.1, the Supplier shall deliver minimum monthly fuel allocations... (emphasis added)';
  const boundarySignals = Engine.voDetectSelectiveQuotations([clause41Full, subClause541Mention]);
  ok(boundarySignals.length === 0, 'v15.0.6 boundary fix: clause 4.1 does not match inside 5.4.1');

  // v15.0.6 bare clause reference fix: bare "see clause 11.1" without quote/ellipsis/lead-verb does not fire
  const bareRefPage = 'The parties discussed clause 11.1 during the settlement conference regarding manuals, signage, and goodwill.';
  const bareSignals = Engine.voDetectSelectiveQuotations([fullClausePage, bareRefPage]);
  ok(bareSignals.length === 0, 'v15.0.6 bare-reference fix: bare clause number without quotation cues does not fire');
}

// ---- Firewall 15.0.6 Parity 2: Bundle & Seal Integrity ----
{
  const claimedHash = 'a'.repeat(128);
  const actualHash = 'b'.repeat(128);
  const sealedPages = [
    'Cover page\nVERUM OMNIS SEALED ORIGINAL | Seal: VO-1111AAAA2222 | SHA-512: 1111aaaa2222bbbb | 18/12/2026 09:00:00 Africa/Johannesburg | 1/2',
    'Exhibit A\nVERUM OMNIS SEALED ORIGINAL | Seal: VO-1111AAAA2222 | SHA-512: 1111aaaa2222bbbb | 18/12/2026 09:00:00 Africa/Johannesburg | 2/2',
    'Exhibit B\nVERUM OMNIS SEALED ORIGINAL | Seal: VO-3333CCCC4444 | SHA-512: 3333cccc4444dddd | 18/12/2026 09:05:00 Africa/Johannesburg | 1/3',
    'Unsealed inserted page with no seal footer at all'
  ];
  const bsi = Engine.voAnalyseBundleSealIntegrity(sealedPages, {
    metadataSubject: 'VO-SEAL2|' + claimedHash + '|VO-1111AAAA2222',
    actualFileSha512: actualHash
  });
  ok(bsi.sealed_segments.length === 2, 'Bundle seal integrity finds 2 distinct seal segments');
  ok(bsi.observations.some(o => o.kind === 'MERGED_MULTI_SEAL_BUNDLE'), 'Detects MERGED_MULTI_SEAL_BUNDLE');
  ok(bsi.observations.some(o => o.kind === 'UNSEALED_PAGES_IN_SEALED_BUNDLE'), 'Detects UNSEALED_PAGES_IN_SEALED_BUNDLE');
  ok(bsi.observations.some(o => o.kind === 'SEAL_COUNTER_SEQUENCE_ANOMALY'), 'Detects SEAL_COUNTER_SEQUENCE_ANOMALY (1/3 segment ending at 1 page)');
  ok(bsi.observations.some(o => o.kind === 'METADATA_SEAL_HASH_MISMATCH'), 'Detects METADATA_SEAL_HASH_MISMATCH');
  ok(!/does not (?:prove|verify) truth/i.test(bsi.note), 'Seal integrity note never says seal does not prove/verify truth');
  ok(bsi.note.includes('Verum Omnis never accuses or issues verdicts.'), 'Seal integrity note states the only permitted limit');

  // Matching hash should NOT emit METADATA_SEAL_HASH_MISMATCH
  const bsiOk = Engine.voAnalyseBundleSealIntegrity([sealedPages[0]], {
    metadataSubject: 'VO-SEAL2|' + claimedHash + '|VO-1111AAAA2222',
    actualFileSha512: claimedHash
  });
  ok(!bsiOk.observations.some(o => o.kind === 'METADATA_SEAL_HASH_MISMATCH'), 'No hash mismatch when file SHA-512 matches claimed Subject hash');
}

// ---- Firewall 15.0.6 Parity 3: SAST Temporal Normalisation & Repeated-Date Check ----
{
  const tnPages = [
    'Email sent 2026-12-18T09:03:39Z and acknowledged 18 December 2026 at 11:05 SAST. Local note at 2026-12-18 14:30.',
    'The Third Supplementary Affidavit was commissioned on 19 November 2026 before a Commissioner of Oaths.',
    'The index records that the Third Supplementary Affidavit was commissioned on 30 November 2026.',
    'A letter was signed on 10 October 2026. Another letter was signed on 24 October 2026. A notice was filed on 1 November 2026 and a notice was filed on 15 November 2026.'
  ];
  const tn = Engine.voAnalyseTemporalNormalisation(tnPages, {
    creationDate: '2026-12-20T12:00:00Z',
    modifiedDate: '2026-12-20T12:00:00Z'
  });
  ok(tn.target_timezone === 'Africa/Johannesburg' && tn.target_utc_offset === '+02:00', 'Target timezone is Africa/Johannesburg (+02:00)');
  const utcObs = tn.timestamps.find(t => t.original_text === '2026-12-18T09:03:39Z');
  ok(utcObs && utcObs.zone_status === 'NORMALISED_TO_SAST' && utcObs.normalised_sast === '2026-12-18T11:03:39+02:00', 'UTC timestamp normalised to +02:00 SAST');
  const unkObs = tn.timestamps.find(t => t.original_text === '2026-12-18 14:30');
  ok(unkObs && unkObs.zone_status === 'ZONE_UNKNOWN' && unkObs.normalised_sast === null, 'Zoneless timestamp marked ZONE_UNKNOWN without guessing');

  // v15.0.6 fix: identical PDF creation_date and modified_date get distinct observation_ids
  const metaObs = tn.timestamps.filter(t => t.source_location === 'PDF_METADATA');
  ok(metaObs.length === 2 && metaObs[0].observation_id !== metaObs[1].observation_id, 'v15.0.6 fix: identical PDF creation and modified timestamps receive distinct IDs');

  // v15.0.6 fix: generic nouns ("letter", "notice") do NOT fire; qualified "Third Supplementary Affidavit" DOES fire
  ok(tn.repeated_date_signals.length === 1, 'Repeated-date check fires only on qualified document title, not generic "letter" or "notice"');
  ok(/third supplementary affidavit/i.test(tn.repeated_date_signals[0].document_subject), 'Repeated-date signal identifies Third Supplementary Affidavit');
  ok(tn.repeated_date_signals[0].relationship_type === 'UNDETERMINED', 'Repeated-date signal is classified UNDETERMINED');
}

// ---- 5.7.6-web: selective-quotation parity with Fraud Firewall 15.0.8 (synthetic only) ----
const FOOTER = [
  '',
  'PRIVATE SEAL — FREE TIER                                                         verumglobal.foundation | OpenTimestamps | Patent Pending',
  'VERUM OMNIS SEALED ORIGINAL | Seal: VO-0123456789AB | SHA-512: 0123456789ab... | 20/12/2026 18:10:18 Africa/Johannesburg | 3/9 | Chain: 1 prev'
].join('\n');

const full = [
  '6. CONSEQUENCES OF EXPIRY',
  '6.1',
  'Upon the expiry of this licence, for whatever reason:',
  '6.1.1 the licence granted under this agreement and the right to occupy the depot shall immediately cease;',
  '6.1.2 the licensee and its permitted assigns, heirs and executors will forthwith surrender possession of the depot to the licensor;',
  '6.1.3 the licensee shall not be entitled to claim any compensation for improvements to the depot;',
  '6.1.4 the licensee may remove movable fittings owned by the licensee provided no damage is caused to the depot;',
  '6.1.5 all amounts owing by the licensee to the licensor shall immediately become due and payable.',
  '6.2',
  'The licensor may inspect the depot upon seven days written notice.'
].join('\n');

{
  const pages = [
    ['[14]    Clause 6.1 of the Licence Agreement provides that:', '', '             6. Consequences of expiry', '                  6. 1 upon the expiry of this licence, for whatever reason:', '                         6.1.1 ..', FOOTER].join('\n'),
    ['                         6.1.2.    The licensee and its permitted assigns, heirs', '                                   and executors will forthwith surrender', '                                   possession of the depot to the licensor', '', '             ....... " (emphasis added)', '', '[15]    There is no unfair practice where the event occurs by prior agreement.'].join('\n'),
    full
  ];
  const s = Engine.voDetectSelectiveQuotations(pages);
  ok(s.length === 1 && s[0].clause_number === '6.1' && s[0].quoted_passage.page === 1 && s[0].full_clause_passage.page === 3,
    'page-break shortened quotation flagged on its first page');
  ok(s.length === 1 && /continues onto page 2/.test(s[0].omitted_text_summary), 'signal notes the continuation page');
}

{
  const pages = [
    full,
    ['3. EXTENSION', '3.3 The right of the LICENSEE to extend the operation of the licence as provided for above, shall further be subject to the right of the LICENSOR to refuse such extension and to terminate', 'the Agreement should:-', '3.3.1 The LICENSOR decides in its sole discretion to dispose of the site.', '3.3.2 The LICENSEE fail to meet the performance standards required in terms of the Agreement.'].join('\n'),
    ['3.3 Extension', '3.3.1 The LICENSOR decides in its sole discretion and for any reason whatsoever to dispose of the site.', '3.3.2 The LICENSEE fail to meet the performance standards required in terms of the Agreement and the Operations Manual, including volume targets and credit conduct.', '3.3.3 The LICENSEE fail to comply with promotional requirements.'].join('\n')
  ];
  const s = Engine.voDetectSelectiveQuotations(pages).filter(x => x.clause_number === '3.3');
  ok(s.length === 0, 'scanned instrument body heading is not a quotation');
}

{
  const pages = [
    full,
    ['The affidavit introduces clause 6.1 and displays the opening words, stopping after 6.1.2 ... The omission of 6.1.3, 6.1.4 and 6.1.5 is documented in this analysis.', 'The presentation is incomplete; sub-clauses 6.1.3 the licensee shall not be entitled to claim any compensation for improvements were omitted.'].join('\n')
  ];
  ok(Engine.voDetectSelectiveQuotations(pages).length === 0, 'commentary describing a quotation is not a quotation');
}

{
  const pages = [
    ['Clause 6.1 reads as follows:', '"6.1 Upon the expiry of this licence, for whatever reason:', '6.1.1 ...', '6.1.2 the licensee and its permitted assigns, heirs and executors will forthwith surrender possession of the depot to the licensor ..." (emphasis added)'].join('\n'),
    full
  ];
  const s = Engine.voDetectSelectiveQuotations(pages);
  ok(s.length === 1 && s[0].quoted_passage.page === 1, 'framed single-page shortened quotation remains a review signal');
}

{
  const pages = [full, 'Clause 5.6.1 reads as follows: "5.6.1 The licensee shall complete the training ..."'];
  ok(Engine.voDetectSelectiveQuotations(pages).length === 0, 'clause 5.6.1 is not read as clause 6.1');
}

done('firewall-parity-5.7.5');
