/**
 * Southbridge regression guard (12 December 2026).
 *
 * A 298-page case file was sealed with a 77-page report and a 34-page
 * narrative. Nine findings were recorded, all of them ENGINE-VERIFIED with
 * triple verification ACCEPTED. Every quoted passage in the file was on the
 * page its finding named -- 14 of 14 -- so the ANCHORING was sound. The
 * reasoning was not: six of the nine did not survive being read against that
 * page.
 *
 * The worst of them was the first. A Direct Statement Contradiction cited five
 * pages, captured no quotation at all, and still shipped as ENGINE-VERIFIED
 * with the thesis leg reading "quoted text on p. 19, 188, 192, 193, 278". The
 * label was a provenance mark being read as a quality mark.
 *
 * Three further defects in the same run:
 *  - the examination-limit finding carried 274 "anchor" pages (21..294) for a
 *    three-page problem, printed as "p. 21, 22, 23 ... and 268 more", and
 *    dragged ten unrelated names in as "parties named on the cited page(s)";
 *  - its statement was cut at exactly 800 characters, ending "... not a defec";
 *  - the narrative printed "No account on record." 239 times over seven pages,
 *    and used an examination limit as evidence of misconduct.
 *
 * Each case below is the run's own text.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ENGINE = require('../forensic-engine-page.js');
const RPT = require('../forensic-report.js');

let pass = 0, fail = 0;
const ok = (c, n) => { if (c) pass++; else { fail++; console.error('  FAIL: ' + n); } };
const pageSrc = () => fs.readFileSync(path.join(process.cwd(), 'seal-document.html'), 'utf8');

console.log('======================================================');
console.log('RUN  southbridge-regression.test.mjs');
console.log('======================================================\n');

// ---- §1 No verbatim passage, no thesis ------------------------------------
{
  // F1 as it shipped: five pages, no quotation.
  const f1 = {
    type: 'CT01',
    evidence: 'The record characterises the same property event in two incompatible ways: as theft ("theft", p. 188; also p. 188, 192, 193, 278) and as a scam in which the seller was deceived ("scam", p. 19).',
    location: 'Page 19, 188, 192, 193, 278',
    anchor: { where: [19, 188, 192, 193, 278], quote: [] }
  };
  const tv = RPT._tripleVerificationOf(f1, []);
  ok(tv.thesis.result === 'FAIL', 'a finding with an empty quote array fails the thesis leg');
  ok(/no verbatim passage/.test(tv.thesis.reason) && !/quoted text on/.test(tv.thesis.reason),
    'the thesis no longer claims quoted text it does not have');
  ok(tv.status === 'UNANCHORED \u2014 cited without a verbatim passage',
    'the status says unanchored, not awaiting corroboration');
  ok(tv.status !== 'ACCEPTED', 'and it can never be ACCEPTED');

  // A real engine finding, with the passage it captured, still passes.
  const anchored = {
    type: 'CT57',
    evidence: 'Factive commitment ("acknowledged": "acknowledged Verum Omnis as a forensic system", p. 3)',
    location: 'Page 3',
    anchor: { where: [3], quote: ['acknowledged Verum Omnis as a forensic system'] }
  };
  const tv2 = RPT._tripleVerificationOf(anchored, []);
  ok(tv2.thesis.result === 'PASS' && tv2.status === 'ACCEPTED',
    'a finding that quotes its page still passes, so the rule is not a blanket refusal');
}

// ---- §2 An examination limit names the pages it is about -------------------
{
  const ev = 'Page 27 carries no machine-readable text while the surrounding record is text-bearing \u2014 an image-only scan or an extraction gap. '
    + 'Pages 49\u201350 carry no machine-readable text while the surrounding record is text-bearing. '
    + 'Page 244 carries no machine-readable text while the surrounding record is text-bearing. '
    + 'Page 57 was recovered by OCR rescue, but fewer than 40 legible characters could be read from it.';
  const pages = ENGINE.voCoveragePagesOf(ev);
  ok(JSON.stringify(pages) === JSON.stringify([27, 49, 50, 57, 244]),
    'the pages an examination limit names are read from its own words');
  ok(pages.indexOf(40) === -1, '"fewer than 40 legible characters" is not page 40');
  ok(ENGINE.voCoveragePagesOf('No page remaining for examination carries machine-readable text.').length === 0,
    'a statement that names no page yields no pages');

  // The shipped finding: a 274-page location for a three-page problem.
  const wide = [];
  for (let p = 21; p <= 294; p++) wide.push(p);
  const f3 = {
    type: 'CT54',
    evidence: ev,
    location: 'Pages ' + wide.join(', '),
    pages: wide.slice()
  };
  const before = ENGINE.voFindingPages(f3).length;
  ok(before === 274, 'the shipped location expands to 274 pages (the defect, reproduced)');
  ENGINE.voAnchorEnrich([f3], [], []);
  ok(JSON.stringify(f3.anchor.where) === JSON.stringify([27, 49, 50, 57, 244]),
    'the anchor now carries the five pages the finding is about, not a range');
  ok(f3.location === 'Pages 27, 49, 50, 57, 244',
    'and the printed location is the same five pages');
}

// ---- §3 The statement ends on a sentence, not mid-word ---------------------
{
  const html = pageSrc();
  const start = html.indexOf('// contract v1.0.0 \u2014 reports and exports speak in ordinals');
  const end = html.indexOf('function buildLocalNarrative');
  ok(start !== -1 && end > start, 'findings JSON emitter block located');
  const src = html.slice(start, end);
  if (!globalThis.PDFLib) globalThis.PDFLib = { rgb: (r, g, b) => ({ r, g, b }), StandardFonts: {}, PDFDocument: {} };
  const { buildFindingsJson } = new Function(
    'CONTRADICTION_TYPES', 'VO_ENGINE_VERSION', 'window',
    '"use strict";' + src + '\nreturn { buildFindingsJson };'
  )(ENGINE.CONTRADICTION_TYPES, ENGINE.VO_ENGINE_VERSION, { VerumReport: RPT });

  const sentence = 'This page went unchecked and must be reviewed before it is treated as examined. ';
  let long = '';
  while (long.length < 800) long += sentence;
  long += 'This is a limit of the examination, not a defect found in the record, and it continues past the limit of what a single record may carry.';
  const j = buildFindingsJson({ findings: [{
    type: 'CT54', severity: 2, evidence: long, location: 'Page 27',
    findingClass: 'EXAMINATION_LIMIT', anchor: { where: [27], quote: [] }
  }] }, 'x.pdf', 'a'.repeat(128), 300, {});
  const record = j.contradictions[0];
  ok(record.proposition_a_text.length <= 806, 'the published statement stays inside its budget');
  ok(record.proposition_a_text.endsWith(' [\u2026]'),
    'a statement that had to be cut says so with an elision mark');
  const body = record.proposition_a_text.replace(/ \[…\]$/, '');
  ok(/[.!?]$/.test(body), 'and it ends on a sentence boundary, not mid-word');
}

// ---- §4 The narrative says an empty section once --------------------------
{
  const page = pageSrc();
  ok(!/sKey\.length >= 40/.test(page), 'the duplicate guard no longer ignores short sentences');
  ok(/sKey\.length >= 12/.test(page), 'a repeated sentence is dropped whatever its length');
  ok(/No account on record/.test(page), 'the empty-section answer still exists');
}

// ---- §5 WF2 and the CT54 list use the same page set -----------------------
{
  const engine = fs.readFileSync(path.join(process.cwd(), 'forensic-engine-page.js'), 'utf8');
  ok(/_noTextHost\.length/.test(engine) && /_imageOnlyPages\.indexOf\(nnp\) === -1/.test(engine),
    'every page the OCR host rendered with no legible text enters the image-only set');
}

// ---- §6 The engine label is a provenance mark -----------------------------
{
  const page = pageSrc();
  ok(page.indexOf("'ENGINE-OBSERVED - NO VERBATIM ANCHOR'") > 0,
    'the JSON names an unanchored engine finding for what it is');
  ok(page.indexOf('engine_unanchored_count') > 0,
    'and counts it apart from the verified findings and the AI candidates');
  ok(page.indexOf('var candidates = aiRaised;') > 0,
    'a candidate means an AI-raised item, not "anything not verified"');
}

console.log('\n[southbridge] PASS=' + pass + ' FAIL=' + fail);
if (fail) process.exit(1);
console.log('[southbridge] ALL GREEN');
