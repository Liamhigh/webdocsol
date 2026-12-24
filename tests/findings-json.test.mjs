/**
 * Findings JSON contract v1.1.0 — canonical taxonomy carried in-band.
 * An external "contradiction database" was built with its own conflicting
 * CT01-CT43 numbering because this file shipped bare codes ("type": "CT03")
 * with no names or definitions. Every record now carries ct_name /
 * ct_category / ct_definition resolved from the engine's sealed
 * CONTRADICTION_TYPES map, and the file carries the full ct_taxonomy
 * glossary, so downstream databases inherit the one sealed taxonomy.
 *
 * buildFindingsJson is page-native in seal-document.html; the block is
 * extracted by marker and evaluated with the real engine map injected.
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const ENGINE = require('../forensic-engine-page.js');

let pass = 0, fail = 0;
const ok = (c, n) => { if (c) pass++; else { fail++; console.error('  FAIL: ' + n); } };

console.log('======================================================');
console.log('RUN  findings-json.test.mjs');
console.log('======================================================\n');

const html = readFileSync('seal-document.html', 'utf8');
const start = html.indexOf("// contract v1.0.0 — reports and exports speak in ordinals");
const end = html.indexOf('function buildLocalNarrative');
ok(start !== -1 && end > start, 'findings JSON emitter block located');
const src = html.slice(start, end);
if (!globalThis.PDFLib) globalThis.PDFLib = { rgb: (r, g, b) => ({ r, g, b }), StandardFonts: {}, PDFDocument: {} };
const RPT = require('../forensic-report.js');
const { buildFindingsJson, voBuildBrain9Payload, voBuildB9Disclosure } = new Function(
  'CONTRADICTION_TYPES', 'VO_ENGINE_VERSION', 'window',
  '"use strict";' + src + '\nreturn { buildFindingsJson, voBuildBrain9Payload, voBuildB9Disclosure };'
)(ENGINE.CONTRADICTION_TYPES, ENGINE.VO_ENGINE_VERSION, { VerumReport: RPT });

const result = {
  findings: [
    { type: 'CT03', severity: 4, evidence: '"termination date" is stated as 7 Mar 2025 and as 13 Mar 2025', location: 'Page 95',
      anchor: { who: [{ name: 'Gary Highcock', kind: 'name' }, { name: 'Lessee', kind: 'role' }], where: [95], quote: ['termination date'], when: ['7 Mar 2025', '13 Mar 2025'], law: ['clause 4.5.2'] },
      statement: 'Date Inconsistency (p.95): "termination date" is stated as 7 Mar 2025 and as 13 Mar 2025 Parties: Gary Highcock, Lessee.' },
    { type: 'SERIAL', serialPattern: 'SP01_ADVANCE_FEE_FRAUD', serialName: 'Advance Fee Fraud (419 Scam)', severity: 5, evidence: 'stages matched', location: 'Pages 3-9' },
    { type: 'CT28', severity: 3, evidence: 'cropped next to an image', location: 'Page 12', source: 'ai' },
  ],
  extractionNotes: 'note',
};
const json = buildFindingsJson(result, 'bundle.pdf', 'a'.repeat(128), 100, { caseName: 'Greensky' });

ok(buildFindingsJson(Object.assign({}, result, { referenceTime: '2026-10-02T20:11:36.233Z' }), 'bundle.pdf', 'a'.repeat(128), 100, {}).analysis_reference_utc === '2026-10-02T20:11:36.233Z' && json.analysis_reference_utc === null,
  'analysis_reference_utc records the instant the engine was given (null when none), so the dated-after note is reproducible');
ok(json.findings_json_version === '1.15.0', 'production Findings JSON is 1.15.0 with sealed B9 disclosure and evaluation outcomes');
ok(json.advisory_layer_disclosure === null && Array.isArray(json.b9_candidates_evaluated) && json.b9_candidates_evaluated.length === 0,
  'a run without B9 handoff data exports null disclosure and an empty evaluation array');
// v1.12.0: the governing instrument travels in the machine-readable record, from
// the report module's single source, so a model handed only this file holds the rules.
ok(json.constitution && json.constitution.version === '6.1 FINAL' && json.constitution.seal_id === 'VO-9E51D3F507E6' && /^[0-9a-f]{128}$/.test(json.constitution.sha512) && json.constitution.anchor === 'Bitcoin via OpenTimestamps',
  'the operating instrument is identified in-band (version, seal, full SHA-512, anchor)');
ok(json.constitution.governance && json.constitution.governance.version === '8.0 FINAL' && json.constitution.governance.seal_id === 'VO-9A4F3C5E825C' && /^[0-9a-f]{128}$/.test(json.constitution.governance.sha512),
  'the v8.0 governance charter is identified beside the v6.1 operating instrument');
ok(Array.isArray(json.constitution.binding_rules) && json.constitution.binding_rules.length === 17 && json.constitution.binding_rules[0].startsWith('1. Truth over probability') && /^ARTICLE X/.test(json.constitution.binding_rules[16]),
  'the sixteen Prime Directives and Article X travel with the record');
ok(json.constitution.binding_rules.every((line) => RPT._constitutionBinding().includes(line)),
  'every rule is the report module text, not a second copy');
ok(!json.constitution.binding_rules.some((line) => /Constitutional severity|sworn statement \+40/.test(line)) && /Section 8/.test(json.constitution.adoption),
  'the internal severity weights stay unprinted and the adoption pointer is stated');
{
  const withSweep = buildFindingsJson(Object.assign({}, result, { sweepExcludedPages: [1], sweepPageTexts: ['synthetic sweep text'] }), 'bundle.pdf', 'a'.repeat(128), 100, { caseName: 'Greensky' });
  const withoutSweep = { ...json };
  delete withSweep.generated_utc;
  delete withoutSweep.generated_utc;
  ok(JSON.stringify(withSweep) === JSON.stringify(withoutSweep), 'sweep quarantine and original page text never change or enter the sealed Findings JSON');
}
{
  const payload = voBuildBrain9Payload('bundle.pdf', '2026-12-15T00:37:40.543Z',
    { pagesReadText: '1-21, 48', pagesTotal: 332 },
    [{ type: 'CT59', anchored: true, evidentiaryGatePassed: true, fromQuarantinedPage: false, rationale: 'advisory rationale' }]);
  const evaluation = { outcomes: [{ candidate_id: 'B9-001', type: 'CT59', outcome: 'DECLINED', reason_code: 'CONTEXT_SUBJECT_MISMATCH' }], promotedFindings: [] };
  const disclosure = voBuildB9Disclosure('bundle-brain9-recommendations.json', 'c'.repeat(128), payload, evaluation,
    { version: '1.1.0', sha512: 'd'.repeat(128) });
  const withB9 = buildFindingsJson(Object.assign({}, result, {
    advisoryLayerDisclosure: disclosure, b9CandidatesEvaluated: evaluation.outcomes
  }), 'bundle.pdf', 'a'.repeat(128), 100, {});
  ok(disclosure.gate_passing_candidate_count === 1 && disclosure.evaluated_candidate_count === 1 &&
    disclosure.sha512 === 'c'.repeat(128) && disclosure.raw_output_sealed === false &&
    disclosure.rule_package.version === '1.1.0' && /no version increment/.test(disclosure.rule_package.candidate_route),
    'disclosure carries the exact file hash, gate count, advisory status and current signed-package identity');
  ok(withB9.advisory_layer_disclosure === disclosure && withB9.b9_candidates_evaluated === evaluation.outcomes &&
    !Object.hasOwn(withB9.b9_candidates_evaluated[0], 'rationale') && withB9.contradictions.length === json.contradictions.length,
    'the sealed JSON carries outcomes without merging raw B9 recommendations into engine findings');
}
{
  const refs = buildFindingsJson({ findings: [], pageTexts: [
    'The file cites CCT 42/23 and CAS 987/6/2024.',
    'The same cct 42 / 23 is repeated. H333/24 and CMS-12345/2023 are referenced. Case No: 2025-123456.',
    'This has CCT 42/20230 and XH333/24, not complete identifiers.'
  ] }, 'bundle.pdf', '', 3, {});
  ok(refs.case_id === 'CCT 42/23' && JSON.stringify(refs.case_ids) ===
    JSON.stringify(['CCT 42/23', 'CAS 987/6/2024', 'H333/24', 'CMS-12345/2023', '2025-123456']),
    'case identifiers are normalized, deduplicated and ordered by first occurrence');
  ok(refs.integrity_findings.length === 5 && /page 1.*"CCT 42\/23"/.test(refs.integrity_findings[0]) &&
    /page 2.*"CMS-12345\/2023"/.test(refs.integrity_findings[3]) &&
    /page 2.*"Case No: 2025-123456"/.test(refs.integrity_findings[4]),
    'each exported identifier has a page and unchanged source quotation in the existing extraction notes');
  const absent = buildFindingsJson({ findings: [], pageTexts: ['No case identifier here.'] },
    'bundle.pdf', '', 1, { caseName: 'Unanchored matter', caseRefs: 'CAS 1/2/2025' });
  ok(absent.case_id === '' && absent.case_ids.length === 0,
    'unanchored user-supplied names and references do not create case identifiers');
}
{
  const legacy = JSON.parse(JSON.stringify(json));
  ok(legacy.findings_json_version === '1.15.0' && !Object.hasOwn(legacy, 'verification') &&
    legacy.contradictions.every((finding) => !Object.hasOwn(finding, 'verification')),
    'v1.15.0 retains the legacy per-finding shape without verifier fields');
}

// v1.9.0 (Sourcery #5, 10 October 2026): cross-document observations are exported
// to the JSON, each carrying BOTH the display quote and the byte-faithful passage
// (quote_verbatim) — so the unedited text lives in the record, not only the PDF.
{
  const xResult = { findings: [], crossDocConflicts: [
    { kind: 'ownership', type: 'A', subject: 'DTD782C', transferor: 'T.F. Hardouin',
      statement: 'Page 1 states T.F. Hardouin transferred DTD782C to R. Louw on 21 June 2024. Page 2 states T.F. Hardouin transferred the same vessel to Niven Naidoo on the same date, 21 June 2024. The record states two transfers of the same vessel by the same previous owner on the same day to two different people; both cannot be the sole transfer.',
      a: { page: 1, owner: 'R. Louw', date: '21 June 2024', quote: 'previous owner T.F. Hardouin new owner R. Louw.', quoteFull: '  previous owner T.F. Hardouin new owner R. Louw.' },
      b: { page: 2, owner: 'Niven Naidoo', date: '21 June 2024', quote: 'previous owner T.F. Hardouin new owner Niven Naidoo.', quoteFull: 'previous owner T.F. Hardouin new owner Niven Naidoo.' } }
  ] };
  const jx = buildFindingsJson(xResult, 'bundle.pdf', 'a'.repeat(128), 100, {});
  ok(Array.isArray(jx.cross_document_observations) && jx.cross_document_observations.length === 1,
    'cross_document_observations is exported to the findings JSON (Sourcery #5 — it was omitted)');
  const o = jx.cross_document_observations[0];
  ok(o && o.observation_id === 'VO-WEB-X001' && o.conflict_type === 'A' && o.subject === 'DTD782C' && !/severity/i.test(JSON.stringify(o)),
    'the observation carries its type, subject and neutral statement — no severity, no verdict');
  ok(o && o.a && o.a.quote_verbatim === '  previous owner T.F. Hardouin new owner R. Louw.' && o.b && o.b.quote_verbatim === 'previous owner T.F. Hardouin new owner Niven Naidoo.',
    'each side carries the BYTE-FAITHFUL quote_verbatim (the exact stored passage), not only the display quote');
  ok(json.cross_document_observations && json.cross_document_observations.length === 0,
    'a bundle with no cross-document observations exports an empty array (not missing)');
}

// v1.7.0 (evidence-bundle-7-docs review, 5 October 2026), with the report
// builder loaded as the page has it: the brain (§2), the measured label, the
// Thesis / Antithesis / Synthesis legs (§3), the AI's advisory note (founder
// ruling: a note, never a removal), and no confidence band on a candidate (PD1).
{
  if (!globalThis.PDFLib) globalThis.PDFLib = { rgb: (r, g, b) => ({ r, g, b }), StandardFonts: {}, PDFDocument: {} };
  const R = require('../forensic-report.js');
  const withWin = new Function(
    'CONTRADICTION_TYPES', 'VO_ENGINE_VERSION', 'window',
    '"use strict";' + src + '\nreturn { buildFindingsJson };'
  )(ENGINE.CONTRADICTION_TYPES, ENGINE.VO_ENGINE_VERSION, { VerumReport: R }).buildFindingsJson;
  const j7 = withWin({ findings: [
    { type: 'CT20', severity: 3, evidence: 'A number labelled as a registration is not a valid SA registration format: "Reg 12AB"', location: 'Page 54', aiReviewNote: 'reference to a portal number', anchor: { quote: ['Reg 12AB'] } },
    { type: 'CT39', severity: 3, evidence: 'Chain-of-custody documentation is claimed but only 2 of 5 steps appear', location: 'Page 17', anchor: { quote: ['only 2 of 5 steps appear'] } },
    { type: 'CT28', severity: 3, evidence: 'cropped', location: 'Page 12', source: 'ai' }
  ] }, 'b.pdf', 'a'.repeat(128), 65, {});
  const [a, c, d] = j7.contradictions;
  ok(a.brain === 'B6' && c.brain === 'B2' && d.brain === null, 'every engine record names its brain (B6 for a registration number, B2 for a custody record); a candidate names none');
  ok(a.display_name === 'Registration Number Format Invalid' && a.ct_name === 'Registration Number Fake' && c.display_name === 'Chain-of-Custody Steps Not Documented', 'the measured label travels beside the sealed taxonomy name');
  ok(a.triple_verification && a.triple_verification.thesis.result === 'PASS' && a.triple_verification.status === 'ACCEPTED' && a.triple_verification.independent_verifiers === 1 && d.triple_verification === null, 'the legacy independent_verifiers value is retained and never repurposed for model confirmations');
  ok(a.ai_review_note === 'reference to a portal number' && c.ai_review_note === null && a.verification_status === 'ENGINE-VERIFIED', 'the AI\'s note rides beside the unchanged finding (the schema\'s enum value is unchanged)');
  ok(d.severity === 'INSUFFICIENT' && d.confidence === 'INSUFFICIENT' && d.detected_fact.confidence === 'INSUFFICIENT' && !/MODERATE|HIGH/.test(JSON.stringify(d)), 'an AI candidate carries no severity and no confidence band (PD1): the schema\'s INSUFFICIENT');
  ok(j7.engine_verified_count === 2 && j7.g3_candidate_count === 1, 'the candidate is never counted with the engine findings');
  ok(j7.engine_unanchored_count === 0, 'no unanchored engine record when every engine finding quotes its page');

  // Southbridge, 12 December 2026: a CT01 cited five pages and quoted nothing,
  // yet shipped as ENGINE-VERIFIED. A finding anchored to nothing is neither
  // verified nor a candidate, and says which it is.
  const j8 = withWin({ findings: [
    { type: 'CT01', severity: 4, evidence: 'The record characterises the same property event in two incompatible ways', location: 'Page 19, 188, 192, 193, 278', anchor: { quote: [] } }
  ] }, 'c.pdf', 'b'.repeat(128), 300, {});
  const u = j8.contradictions[0];
  ok(u.verification_status === 'ENGINE-OBSERVED - NO VERBATIM ANCHOR',
    'an engine finding with no captured passage is an observation, not ENGINE-VERIFIED');
  ok(j8.engine_verified_count === 0 && j8.engine_unanchored_count === 1 && j8.g3_candidate_count === 0,
    'it is counted as neither a verified finding nor an AI candidate');
  ok(u.triple_verification && u.triple_verification.thesis.result === 'FAIL',
    'and its thesis leg fails: a page number is a location, not evidence');
  // v1.8.0 (Combine 06 April 2026): the candidate law the report prints travels with each engine record.
  ok(Array.isArray(a.candidate_law) && a.candidate_law.length >= 1 && a.candidate_law[0].jurisdiction === 'ZA' && a.candidate_law[0].provisions.length >= 1 && a.legal_hypothesis === null && Array.isArray(d.candidate_law) && d.candidate_law.length === 0,
    'each engine record carries the report\'s candidate law by jurisdiction (legal_hypothesis stays null: no legal conclusion); a candidate carries none (' + JSON.stringify(a.candidate_law) + ')');
  ok(!/perj/i.test(JSON.stringify(c.candidate_law)), 'the custody-steps record carries no perjury candidate law, as in the report');

  const verification = {
    status: 'PARTIAL-CONFIRMATION-DEEPSEEK',
    verifiers: [{
      provider: 'deepseek', model: 'mock-model-returned-by-api', called_at: '2026-10-10T12:00:00.000Z',
      verdict: 'CONFIRM', rationale: 'Synthetic bounded comparison.', raw_response_sha256: 'a'.repeat(64),
      outcome: 'ok', error_detail: null, targets: ['pairing']
    }]
  };
  const sourceFinding = { type: 'CT20', severity: 3, evidence: 'synthetic evidence', location: 'Page 54',
    anchor: { who: [], where: [54], quote: ['synthetic evidence'] }, verification };
  const verifiedJson = withWin({
    findings: [sourceFinding],
    verification: {
      status: null, engine_findings: 1,
      providers: [{ provider: 'deepseek', model: 'mock-model-returned-by-api', outcome: 'ok' }],
      disputed_candidates: []
    }
  }, 'b.pdf', 'a'.repeat(128), 65, {});
  const legacyEquivalent = withWin({ findings: [{ ...sourceFinding, verification: undefined }] }, 'b.pdf', 'a'.repeat(128), 65, {});
  const verifiedRecord = verifiedJson.contradictions[0];
  const legacyRecord = legacyEquivalent.contradictions[0];
  const verifiedBase = JSON.parse(JSON.stringify(verifiedJson));
  const legacyBase = JSON.parse(JSON.stringify(legacyEquivalent));
  delete verifiedBase.generated_utc;
  delete legacyBase.generated_utc;
  ok(verifiedJson.findings_json_version === '1.15.0' && !Object.hasOwn(verifiedRecord, 'verification') &&
    !Object.hasOwn(verifiedJson, 'verification') && !Object.hasOwn(verifiedJson, 'analysis_extensions') &&
    verifiedRecord.triple_verification.independent_verifiers === 1,
    'production v1.15.0 exports no verifier fields or analysis_extensions, even when verifier metadata is supplied');
  ok(JSON.stringify(verifiedRecord) === JSON.stringify(legacyRecord),
    'model adjudication leaves every existing finding field byte-identical');
  ok(JSON.stringify(verifiedBase) === JSON.stringify(legacyBase),
    'the complete export shape is byte-identical with and without verifier metadata');
}

// The page block must not redeclare the engine's voCtById(id): two same-named
// declarations share one global, the later (no-arg) one won, voStatement got a
// map instead of a type, and every finding label rendered "undefined".
ok((html.match(/function voCtById\b/g) || []).length === 1,
  'exactly one voCtById declaration in seal-document.html (the inlined engine copy)');
ok(/function voCtMapById\(\)/.test(html), 'page-native map helper renamed to voCtMapById');

// Anchors bound into the record: who -> actors, when -> temporal_analysis,
// document-cited law -> document_cited_provisions (cite-or-stay-silent).
const r0 = json.contradictions[0];
ok(r0.proposition_a_actor === 'unattributed', 'unlocated first party is unattributed');
ok(r0.proposition_b_actor === 'unattributed', 'unlocated second party is unattributed');
{
  const pages = [
    'Primary Artifact: example.pdf. Acme Intellectual Pr states a claim. Acme Intellectual Property states that the agreement was signed.',
    'Elsewhere Example Holdings appears. ' + 'ordinary text '.repeat(30) + 'The agreement was not signed.',
    'Example Holdings states that the agreement was signed.',
    'Annexure Alpha states that the agreement was signed.'
  ];
  const f = (name, quote, page) => ({
    type: 'CT01', severity: 3, evidence: quote, location: 'Page ' + page,
    anchor: { who: [{ name, kind: 'name' }], where: [page], quote: [quote] }
  });
  const actors = buildFindingsJson({ pageTexts: pages, findings: [
    f('Primary Artifact', 'Primary Artifact: example.pdf.', 1),
    f('Acme Intellectual Pr', 'Acme Intellectual Pr states a claim.', 1),
    f('Acme Intellectual', 'Acme Intellectual Property states that the agreement was signed.', 1),
    f('Example Holdings', 'The agreement was not signed.', 2),
    f('Example Holdings', 'Example Holdings states that the agreement was signed.', 3),
    f('Annexure Alpha', 'Annexure Alpha states that the agreement was signed.', 4)
  ] }, 'synthetic.pdf', 'a'.repeat(128), 4, {}).contradictions;
  ok(actors[0].proposition_a_actor === 'unattributed', 'furniture label is rejected as an actor');
  ok(actors[1].proposition_a_actor === 'unattributed', 'mid-word actor truncation is rejected');
  ok(actors[2].proposition_a_actor === 'unattributed', 'truncation of a longer name on the page is rejected');
  ok(actors[3].proposition_a_actor === 'unattributed', 'distant page-level name is rejected');
  ok(actors[4].proposition_a_actor === 'Example Holdings', 'adjacent named party is retained');
  ok(actors[5].proposition_a_actor === 'unattributed', 'numbered or named exhibit labels are not actors');
  const pair = buildFindingsJson({ pageTexts: [
    'Example Holdings states that the agreement was signed.',
    'Other Holdings states that the agreement was not signed.'
  ], findings: [{
    type: 'CT01', severity: 3, evidence: 'Two statements', location: 'Page 1 vs Page 2',
    anchor: { who: [{ name: 'Other Holdings' }, { name: 'Example Holdings' }], where: [1, 2],
      quote: ['Example Holdings states that the agreement was signed.', 'Other Holdings states that the agreement was not signed.'] }
  }] }, 'synthetic.pdf', 'a'.repeat(128), 2, {}).contradictions[0];
  ok(pair.proposition_a_actor === 'unattributed' && pair.proposition_b_actor === 'Other Holdings',
    'a finding summary does not inherit the first quote actor; the quoted second proposition retains its speaker');
  const indirect = buildFindingsJson({ pageTexts: [
    'Example Holdings was copied. The agreement was not signed.',
    'The respondent stated that the agreement was signed.',
    'Example Holdings states it maintains a website. The agreement was not signed.',
    'Director states that the agreement was signed.'
  ], findings: [
    f('Example Holdings', 'The agreement was not signed.', 1),
    f('respondent', 'The respondent stated that the agreement was signed.', 2),
    f('Example Holdings', 'The agreement was not signed.', 3),
    { type: 'CT01', severity: 3, evidence: 'Director states that the agreement was signed.', location: 'Page 4',
      anchor: { who: [{ name: 'Director', kind: 'role' }], where: [4], quote: ['Director states that the agreement was signed.'] } }
  ] }, 'synthetic.pdf', 'a'.repeat(128), 4, {}).contradictions;
  ok(indirect[0].proposition_a_actor === 'unattributed', 'a nearby party who is not the speaker is not attributed');
  ok(indirect[1].proposition_a_actor === 'unattributed', 'an unnamed legal role is not a named actor');
  ok(indirect[2].proposition_a_actor === 'unattributed', 'a speaker in another sentence is not attributed to the quote');
  ok(indirect[3].proposition_a_actor === 'unattributed', 'structured role entries are not named actors');
  const repeated = buildFindingsJson({ pageTexts: [
    'The agreement was signed.',
    'Example Holdings states the agreement was signed.'
  ], findings: [{
    type: 'CT01', severity: 3, evidence: 'The agreement was signed.', location: 'Page 1 vs Page 2',
    anchor: { who: [{ name: 'Example Holdings', kind: 'name' }], where: [1, 2], quote: ['the agreement was signed'] }
  }] }, 'synthetic.pdf', 'a'.repeat(128), 2, {}).contradictions[0];
  ok(repeated.proposition_a_actor === 'unattributed', 'a repeated quote with uncertain page provenance has no attributed actor');
  const company = buildFindingsJson({ pageTexts: ['Example Holdings (Pty) Ltd states that the agreement was signed.'],
    findings: [f('Example Holdings', 'Example Holdings (Pty) Ltd states that the agreement was signed.', 1)]
  }, 'synthetic.pdf', 'a'.repeat(128), 1, {}).contradictions[0];
  ok(company.proposition_a_actor === 'Example Holdings', 'a company suffix does not make its named speaker unattributed');
  const separateSpeaker = buildFindingsJson({ pageTexts: [
    'Example Holdings says paid, but the ledger states payment was not made.'
  ], findings: [f('Example Holdings', 'payment was not made', 1)] }, 'synthetic.pdf', 'a'.repeat(128), 1, {}).contradictions[0];
  ok(separateSpeaker.proposition_a_actor === 'unattributed', 'a speaker in another clause is not attributed to an anchored quote');
  const coordinatedSpeaker = buildFindingsJson({ pageTexts: [
    'Example Holdings stated "payment made" and the agreement provides "payment not made".'
  ], findings: [f('Example Holdings', 'payment not made', 1)] }, 'synthetic.pdf', 'a'.repeat(128), 1, {}).contradictions[0];
  ok(coordinatedSpeaker.proposition_a_actor === 'unattributed',
    'the agreement quote in a coordinated and-clause is not attributed to the speaker in the prior clause');
  for (const connector of ['but', 'or', 'nor', 'yet']) {
    const coordinated = buildFindingsJson({ pageTexts: [
      'Example Holdings stated "payment made" ' + connector + ' the agreement provides "payment not made".'
    ], findings: [f('Example Holdings', 'payment not made', 1)] }, 'synthetic.pdf', 'a'.repeat(128), 1, {}).contradictions[0];
    ok(coordinated.proposition_a_actor === 'unattributed',
      'a quote after an uncommaed ' + connector + '-clause does not inherit the earlier speaker');
  }
  const sameClauseSpeaker = buildFindingsJson({ pageTexts: [
    'Example Holdings said "payment not made".'
  ], findings: [f('Example Holdings', 'payment not made', 1)] }, 'synthetic.pdf', 'a'.repeat(128), 1, {}).contradictions[0];
  ok(sameClauseSpeaker.proposition_a_actor === 'Example Holdings',
    'a named speaker cue in the quote\'s own clause remains attributable');
  const unicodeBoundary = buildFindingsJson({ pageTexts: [
    'İstanbul is relevant. Example Holdings stated under the agreement terms in force "payment made".'
  ], findings: [f('Example Holdings', 'payment made', 1)] }, 'synthetic.pdf', 'a'.repeat(128), 1, {}).contradictions[0];
  ok(unicodeBoundary.proposition_a_actor === 'Example Holdings',
    'Unicode lowercasing before a quote does not shift speaker-window offsets');
}
ok(r0.temporal_analysis === '7 Mar 2025, 13 Mar 2025', 'anchor dates flow into temporal_analysis');
ok(Array.isArray(r0.document_cited_provisions) && r0.document_cited_provisions[0] === 'clause 4.5.2',
  'document-cited provision carried (cite-or-stay-silent)');
ok(r0.anchors && r0.anchors.where[0] === 95 && r0.anchors.law[0] === 'clause 4.5.2',
  'full anchor block (where/law) carried on the record');
ok(typeof r0.anchored_statement === 'string' && r0.anchored_statement.length > 0,
  'flat anchored_statement carried on the record');
// A finding with no anchor (serial/AI) must not crash and must state no law.
ok(Array.isArray(json.contradictions[1].document_cited_provisions) && json.contradictions[1].document_cited_provisions.length === 0,
  'anchorless finding yields empty provisions, not a crash');

// Per-record canonical fields.
const [f1, f2, f3] = json.contradictions;
ok(f1.ct_name === 'Date Inconsistency' && f1.ct_category === 'STATEMENTAL' && typeof f1.ct_definition === 'string' && f1.ct_definition.length > 0,
  'CT03 record carries canonical name/category/definition');
ok(f2.ct_name === 'Advance Fee Fraud (419 Scam)' && f2.ct_category === 'SERIAL_PATTERN',
  'serial record carries its pattern name and SERIAL_PATTERN category');
ok(f3.ct_name === 'Image Integrity Failure',
  'AI-raised record still resolves its canonical CT name');

// The in-band glossary must be the engine map, exactly — no drift, no subset.
const tax = json.ct_taxonomy;
const engineIds = Object.values(ENGINE.CONTRADICTION_TYPES).map(t => t.id);
ok(Object.keys(tax).length === engineIds.length,
  `ct_taxonomy carries every sealed type (${Object.keys(tax).length}/${engineIds.length})`);
let mismatches = 0;
for (const t of Object.values(ENGINE.CONTRADICTION_TYPES)) {
  const g = tax[t.id];
  if (!g || g.name !== t.name || g.category !== t.category || g.definition !== t.desc) mismatches++;
}
ok(mismatches === 0, 'every glossary entry byte-matches the engine map (' + mismatches + ' mismatches)');

{
  const PDFLib = require('pdf-lib');
  const previousPdfLib = globalThis.PDFLib;
  globalThis.PDFLib = PDFLib;
  const doc = await PDFLib.PDFDocument.create();
  const font = await doc.embedFont(PDFLib.StandardFonts.Helvetica);
  const pages = [
    'FRANCHISE AGREEMENT. Terms between the parties.',
    'Case No: 2025-123456. Terms continued.',
    'Signature: signed by the parties.',
    'MEMORANDUM OF UNDERSTANDING. H333/24.',
    'The terms continue.',
    'Signed by the parties.'
  ];
  for (const text of pages) doc.addPage([612, 792]).drawText(text, { x: 40, y: 740, size: 12, font });
  const bytes = await doc.save({ useObjectStreams: false });
  const loaded = await PDFLib.PDFDocument.load(bytes);
  const savedLog = console.log;
  console.log = () => {};
  let scanned;
  try { scanned = await ENGINE.runForensicEngine(bytes, loaded, null, { referenceTime: '2026-11-25T00:00:00.000Z' }); }
  finally { console.log = savedLog; globalThis.PDFLib = previousPdfLib; }
  const exported = buildFindingsJson(scanned, 'synthetic.pdf', 'a'.repeat(128), pages.length, {});
  ok(exported.case_id === '2025-123456' && exported.case_ids.includes('H333/24') &&
    exported.integrity_findings.some(note => /page 2.*Case No: 2025-123456/.test(note)),
    'the real PDF extraction and export pipeline preserves anchored case references');
  ok(scanned.wellFormedness.checks.find(check => check.id === 'WF6').pass &&
    scanned.documentMap.length === 2, 'the real PDF extraction pipeline detects the synthetic instrument boundaries');
}

// --- v1.12.1: the record names the document, and its OCR flags agree ---
// The 30-document run (9 December 2026) gave all 36 records the bundle as
// source_document, so no finding could be re-found in the bundle; and it wrote
// ocr_anchored: false on all 36 while ocr_provenance said true on 35.
{
  const segs = [{ start: 1, end: 10, title: 'Franchise Agreement' }, { start: 11, end: 20, title: '' }];
  const segmentJson = buildFindingsJson({
    findings: [
      { type: 'CT44', severity: 5, evidence: 'the FRANCHISOR is not the owner', location: 'Page 4' },
      { type: 'CT01', severity: 4, evidence: 'signed and not signed', location: 'Page 12' }
    ],
    docSegs: segs
  }, 'bundle.pdf', 'a'.repeat(128), 20, {});
  ok(segmentJson.contradictions[0].source_segment === 'Franchise Agreement (p. 1-10)' &&
     segmentJson.contradictions[1].source_segment === 'Document (p. 11-20)' &&
     segmentJson.contradictions.every(c => c.source_document === 'bundle.pdf') &&
     segmentJson.source_bundle === 'bundle.pdf',
    'source_segment names the document the finding sits in, and source_document keeps its documented meaning (' +
    JSON.stringify(segmentJson.contradictions.map(c => [c.source_document, c.source_segment])) + ')');
  ok(segmentJson.contradictions[0].detected_fact.source_segment === 'Franchise Agreement (p. 1-10)' &&
     segmentJson.contradictions[0].detected_fact.source_document === 'bundle.pdf',
    'the machine-readable detected_fact carries both the file and the segment');

  globalThis._voOcrRescuedPages = [4];
  const ocrJson = buildFindingsJson({
    findings: [
      { type: 'CT44', severity: 5, evidence: 'the FRANCHISOR is not the owner', location: 'Page 4' },
      { type: 'CT01', severity: 4, evidence: 'signed and not signed', location: 'Page 12' }
    ],
    docSegs: segs
  }, 'bundle.pdf', 'a'.repeat(128), 20, {});
  delete globalThis._voOcrRescuedPages;
  const ocrRec = ocrJson.contradictions[0], textRec = ocrJson.contradictions[1];
  ok(ocrRec.ocr_provenance === true && ocrRec.ocr_anchored === true &&
     textRec.ocr_provenance === false && textRec.ocr_anchored === false,
    'ocr_anchored cannot disagree with ocr_provenance on the same record (' +
    JSON.stringify([ocrRec.ocr_provenance, ocrRec.ocr_anchored, textRec.ocr_provenance, textRec.ocr_anchored]) + ')');

  const aiJson = buildFindingsJson({
    findings: [{ type: 'AI_CANDIDATE', severity: 3, evidence: 'identity numbers differ', location: 'Page 5', source: 'ai' }]
  }, 'bundle.pdf', 'a'.repeat(128), 20, {});
  const aiRec = aiJson.contradictions[0];
  ok(aiRec.type === 'AI_CANDIDATE' && aiRec.ct_name === 'AI-identified candidate' && aiRec.ct_category === 'AI_CANDIDATE' && aiRec.ct_definition === null,
    'an AI candidate carries no invented taxonomy name, and says so (' + JSON.stringify([aiRec.type, aiRec.ct_name, aiRec.ct_category]) + ')');
}

// ---------------------------------------------------------------------------
// Phase 1 (Directive 6, ENGINE.md §12.45): extraction gaps. Every extraction
// limit is a structured diagnostic for human review; none is a finding.
{
  const G = ENGINE.voBuildExtractionGaps;
  const gaps = G({
    unreadPages: { capped: [9, 8], timedOut: [4], renderFailed: [], noText: [4, 6] },
    footerOnlyPages: [6, 11],
    ocrConfidence: { 2: 41, 4: 10, 5: 88, 12: 59.9 },
    withheldOcrCandidates: [{ type: 'CT15', location: 'Page 12', pages: [12] }],
    unanchored: [{ type: 'CT35', evidence: 'no  procedure   stated' }],
    textBlocks: ['Signed on 06/04/2026 and again 06/04/2026.', 'Due 03.05.2027.', 'Seal 05/05/2026 and code 15.20.9094.']
  });
  ok(gaps.map(g => g.kind + ':' + (g.reason_code || '') + ':' + g.pages.join(',')).join(' | ') ===
    'UNREAD_PAGE:ocr_timeout:4 | UNREAD_PAGE:no_legible_text:6 | UNREAD_PAGE:ocr_cap:8,9 | UNREAD_PAGE:footer_only:11 | LOW_CONFIDENCE_OCR:below_engine_threshold:2,12 | OCR_CANDIDATE_WITHHELD:low_confidence_figures:12 | UNRESOLVED_ANCHOR:no_page_anchor: | AMBIGUOUS_DATE:no_locale_cue:1 | AMBIGUOUS_DATE:no_locale_cue:2',
    'gaps follow the fixed kind order, then page order; each unread page is listed once under its first reason; an unread page is not also low-confidence (' + gaps.map(g => g.kind + ':' + g.pages).join(' | ') + ')');
  ok(gaps.every((g, i) => g.gap_id === 'EG' + (i + 1) && g.finding === false && g.human_review_required === true && typeof g.description === 'string' && g.description.length > 20),
    'every gap is numbered EG1..n, marked finding:false and human_review_required:true, and described');
  ok(gaps[7].tokens.join(',') === '06/04/2026' && gaps[8].tokens.join(',') === '03.05.2027' && !gaps.some(g => /05\/05\/2026|15\.20\.9094/.test(g.description)),
    'an ambiguous date is named once per page; a same-day date and a commodity code are not ambiguous dates');
  ok(!gaps.some(g => /\b(41|59\.9|10)\b/.test(g.description)), 'no OCR confidence number is printed in a gap description (PD1)');
  ok(JSON.stringify(G({ textBlocks: ['06/04/2026'], unreadPages: { capped: [3] } })) === JSON.stringify(G({ textBlocks: ['06/04/2026'], unreadPages: { capped: [3] } })),
    'the same inputs give byte-identical gaps (deterministic)');

  const A = ENGINE.voAmbiguousDateGaps;
  ok(A(['On 06/04/2026.', 'Invoice 25/12/2025.']).length === 0, 'one unambiguous day-first date in the bundle fixes the convention: no gap');
  ok(A(['On 06/04/2026.', 'Invoice 12/25/2025.']).length === 0, 'one unambiguous month-first date fixes the convention: no gap');
  const mixed = A(['On 06/04/2026.', 'Invoice 25/12/2025.', 'Order 12/25/2025.']);
  ok(mixed.length === 1 && mixed[0].reason_code === 'mixed_conventions' && mixed[0].pages[0] === 1, 'a bundle using both conventions keeps the ambiguous date as a gap');
  ok(A(['On 06/04/2026.'], [1]).length === 0, 'a skipped (secondary or template) page raises no date gap');
  ok(A(['On 06/04/2026.', 'Analysis dated 25/12/2025.'], [2]).length === 1, 'a skipped page does not fix the record\'s date convention either');
  const many = A(['01/02/2020 01/03/2020 01/04/2020 01/05/2020 01/06/2020 01/07/2020 01/08/2020']);
  ok(many.length === 1 && many[0].tokens.length === 5 && many[0].token_count === 7 && /and 2 more/.test(many[0].description), 'at most five tokens are named per page, with the remainder counted');
  const fb = G({ wholeDocumentFallback: true, textBlocks: ['06/04/2026'] });
  ok(fb.length === 1 && fb[0].kind === 'RAW_TEXT_FALLBACK', 'the raw-text fallback is a gap, and date gaps are not computed on an unpaged stream');
  const failed = G({ ocrFailed: true, ocrFailedReason: 'worker died', ocrFailedPages: [3, 1] });
  ok(failed.length === 1 && failed[0].kind === 'OCR_FAILED' && failed[0].pages.join(',') === '1,3' && /worker died/.test(failed[0].description), 'a failed OCR pass is a gap naming the pages it would have read');
  ok(G({}).length === 0 && G(null).length === 0, 'a run with no extraction limits has no gaps');

  // The Findings JSON carries the list and its count, and nothing else changes.
  const gj = buildFindingsJson(Object.assign({}, result, { extractionGaps: gaps }), 'bundle.pdf', 'a'.repeat(128), 100, {});
  ok(gj.findings_json_version === '1.15.0' && gj.extraction_gap_count === gaps.length && gj.extraction_gaps === gaps &&
     gj.contradictions.length === json.contradictions.length && gj.engine_verified_count === json.engine_verified_count,
    'Findings JSON 1.15.0 exports extraction_gaps and extraction_gap_count without touching the findings or their counts');
  ok(Array.isArray(json.extraction_gaps) && json.extraction_gaps.length === 0 && json.extraction_gap_count === 0, 'a run without gaps exports an empty list and a zero count');

  // End to end: the engine receives the host's unread groups and OCR confidence,
  // and the gaps never become findings.
  const realPdfLib = require('pdf-lib');
  const { PDFDocument, StandardFonts } = realPdfLib;
  const stubPdfLib = globalThis.PDFLib;
  globalThis.PDFLib = realPdfLib;
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const pages = ['The lease was signed on 06/04/2026 by the lessee.', 'Payment terms are thirty days from invoice.', 'Schedule of premises and equipment.'];
  for (const line of pages) doc.addPage([612, 792]).drawText(line, { x: 30, y: 750, size: 10, font });
  const bytes = await doc.save({ useObjectStreams: false });
  globalThis.voOcrRescuePages = async (_b, tb) => ({ textBlocks: tb.slice(), note: '', ocrPages: [2], ocrConfidence: { 2: 35 }, noTextPages: [], unreadPages: { capped: [3], noText: [], renderFailed: [], timedOut: [] } });
  let run;
  try { run = await ENGINE.runForensicEngine(bytes, await PDFDocument.load(bytes), null, { referenceTime: '2026-12-16T00:00:00.000Z' }); }
  finally { delete globalThis.voOcrRescuePages; }
  const kinds = (run.extractionGaps || []).map(g => g.kind + ':' + g.pages.join(','));
  ok(kinds.includes('UNREAD_PAGE:3') && kinds.includes('LOW_CONFIDENCE_OCR:2') && kinds.includes('AMBIGUOUS_DATE:1'),
    'the engine records the host\'s unread page, the low-confidence OCR page and the ambiguous date (' + kinds.join(' | ') + ')');
  ok(!run.findings.some(f => /extraction gap|EG\d/.test(String(f.evidence || ''))) && run.extractionGaps.every(g => g.finding === false),
    'no extraction gap enters the findings');

  // The technical report prints the gaps for human review, and nothing when there are none.
  // The report module captured the stub PDFLib above; load a fresh copy bound to the real one.
  delete require.cache[require.resolve('../forensic-report.js')];
  const RPTpdf = require('../forensic-report.js');
  const read = async (b) => { const d = await PDFDocument.load(b); const out = []; for (let p = 0; p < d.getPageCount(); p++) out.push((await ENGINE.extractPageText(b, p, d)).join(' ')); return out.join(' '); };
  const base = { documents: [{ name: 'synthetic.pdf', pageCount: 3, sha512: 'ab'.repeat(64), sealId: 'VO-1234567890' }], generatedAt: '2026-12-16T00:00:00.000Z' };
  const withGaps = await read(await RPTpdf.build(Object.assign({}, base, { findings: { clean: true, findings: [], totalFindings: 0, extractionGaps: run.extractionGaps } })));
  ok(/EXTRACTION GAPS/.test(withGaps) && /HUMAN REVIEW REQUIRED/.test(withGaps) && /Pages not read/.test(withGaps) && /06\/04\/2026/.test(withGaps) && /None is a finding/.test(withGaps),
    'the technical report prints the extraction gaps as a human-review disclosure');
  ok(!/\b35\b/.test(withGaps.slice(withGaps.indexOf('EXTRACTION GAPS'))), 'the printed disclosure carries no OCR confidence number');
  const noGaps = await read(await RPTpdf.build(Object.assign({}, base, { findings: { clean: true, findings: [], totalFindings: 0, extractionGaps: [] } })));
  ok(!/EXTRACTION GAPS/.test(noGaps), 'a run with no gaps prints no gap section');
  globalThis.PDFLib = stubPdfLib;
}

{
  // Founder ruling 27: page numbers count through every sealed file of the run, so
  // the file names them. Nothing else in the JSON changes, and [] when none came in sealed.
  const src = [{ name: 'bundle-sealed.pdf', sealId: 'VO-AAAA11112222', sha512: 'a'.repeat(128), sealedAt: '2026-12-01T08:00:00.000Z', before: true, state: 'MATCHES', own: false, from: 1, to: 3 },
    { name: 'new-sealed.pdf', sealId: 'VO-BBBB33334444', sha512: 'b'.repeat(128), sealedAt: '2026-12-24T08:00:00.000Z', before: false, own: false, front: 1, from: 4, to: 4, files: [{ name: 'new.pdf', sha512: 'c'.repeat(128), from: null, to: null, names: null }] }];
  const j = buildFindingsJson(result, 'new.pdf', 'a'.repeat(128), 4, {}, src), base = buildFindingsJson(result, 'new.pdf', 'a'.repeat(128), 4, {});
  ok(base.source_files.length === 0 && j.source_files.map((x) => [x.seal_id, x.sealed_before_this_run, x.seal_check, x.first_page, x.last_page, x.pages_before_in_file].join(' ')).join() ===
    'VO-AAAA11112222 true MATCHES 1 3 0,VO-BBBB33334444 false SEALED_IN_THIS_RUN 4 4 1', 'source_files names every sealed file of the run and its pages; [] when nothing came in sealed');
  ok(JSON.stringify(Object.assign({}, j, { source_files: [], generated_utc: base.generated_utc })) === JSON.stringify(base), 'source_files is additive: every other field is the same with or without it');
  const forAi = new Function(html.slice(html.indexOf('function voFindingsJsonForAi('), html.indexOf('async function aiHumanReport(')) + 'return voFindingsJsonForAi;')();
  const sent = forAi(j);
  ok(forAi(null) === '' && !/source_files|bundle-sealed\.pdf|VO-AAAA11112222/.test(sent) && JSON.parse(sent).source_bundle === j.source_bundle && Object.keys(JSON.parse(sent)).length === Object.keys(j).length - 1 && j.source_files.length === 2 &&
    html.split('findingsJsonText: voFindingsJsonForAi(runPacks.findingsJson),').length === 3, 'the AI writers get the findings without the names, hashes and seals of the files sealed before');
}

console.log(`\n[findings-json] PASS=${pass} FAIL=${fail}`);
if (fail > 0) { console.log('[findings-json] FAILURES'); process.exit(1); }
console.log('[findings-json] ALL GREEN');
