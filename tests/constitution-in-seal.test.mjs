/**
 * The Constitution travels inside sealed output (founder instruction, 8 Dec 2026).
 *
 * Three artefacts a citizen hands to their own AI now carry the governing rules:
 * the technical report's binding-rules section, the Court-Ready Narrative's, and
 * the Seal Certificate's constitutional page(s) — all read from
 * `CONSTITUTION.binding` in forensic-report.js. Findings JSON carries the same
 * block from the same source.
 *
 * The content is asserted where it is produced (the exported line lists), not by
 * matching source text: a loop that emits nothing still contains its own
 * expression, and a truncated rule is still a substring of the full directive.
 * Fidelity is exact for every rule except the two deliberate departures — the
 * internal severity weights are never printed, and directive 16 is quoted only to
 * the clause that matches the report's own language rules.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const require_ = createRequire(import.meta.url);

let pass = 0, fail = 0;
const ok = (c, n) => { if (c) pass++; else { fail++; console.log('  \u2717 FAIL: ' + n); } };

console.log('======================================================');
console.log('RUN  constitution-in-seal.test.mjs');
console.log('======================================================\n');

if (!globalThis.PDFLib) globalThis.PDFLib = { rgb: (r, g, b) => ({ r, g, b }), StandardFonts: {}, PDFDocument: {} };
const report = require_('../forensic-report.js');
const html = read('seal-document.html');
const worker = read('worker/verum-rules.js');

const binding = report._constitutionBinding();
const identity = report._constitutionIdentity();
const section = report._constitutionSectionLines();
const certPage = report._constitutionPageLines();

// ---- one source of rules ---------------------------------------------------
ok(Array.isArray(binding) && binding.length === 17,
  'the binding list carries the 16 Prime Directives plus Article X (17 entries)');
ok(binding.slice(0, 16).every((line, i) => line.startsWith(String(i + 1) + '. ')),
  'entries 1-16 are in directive order and carry their own number');
ok(/^ARTICLE X/.test(binding[16]), 'Article X closes the list');

// ---- fidelity, exactly -----------------------------------------------------
const wStart = worker.indexOf('var VO_CONSTITUTION_V6 = [');
const wEnd = worker.indexOf('].join("\\n");', wStart);
ok(wStart !== -1 && wEnd > wStart, 'the worker constitution block is locatable');
const workerBlock = new Function('"use strict";return ['
  + worker.slice(wStart + 'var VO_CONSTITUTION_V6 = ['.length, wEnd) + '];')().join('\n');
const workerDirectives = workerBlock.split('\n').filter((line) => /^\d{1,2}\. /.test(line));
ok(workerDirectives.length === 16,
  'the narrator block still states exactly 16 directives (add one and this fails until the report carries it)');

// Directive 16 is the only abridged entry, and only to its first clause.
const ABRIDGED = 15;
ok(binding.slice(0, ABRIDGED).every((line, i) => workerBlock.includes(line)),
  'rules 1-15 appear in the narrator block verbatim');
ok(binding.slice(0, 16).every((line, i) => i === ABRIDGED
  ? workerDirectives[i].startsWith(line)
  : workerDirectives[i] === line),
  'every rule is that directive exactly, not a truncated prefix of it');
ok(binding[ABRIDGED] === '16. Findings are stated as fact; verdicts belong to the court.',
  'directive 16 stops at the clause this report may print (the instrument calls an established finding "verified")');
ok(workerDirectives[ABRIDGED].startsWith(binding[ABRIDGED]),
  'the abridged directive 16 is still the instrument\'s own words, in its order');
ok(binding[16] === workerBlock.split('\n').find((line) => /^ARTICLE X/.test(line)),
  'Article X is reproduced whole');

// ---- the weights the Constitution forbids printing stay out ----------------
ok(!binding.some((line) => /Constitutional severity|sworn statement \+40|contradiction types/i.test(line)),
  'the internal severity weights are never reproduced in sealed output');
ok(!/verified findings?/i.test(binding.join(' ')),
  'no reproduced rule calls a finding "verified"');

// ---- the report prints every rule, from the list it hands the test ---------
ok(section.filter((l) => l.kind === 'rule').length === 17,
  'the report section emits all 17 rules');
ok(section.filter((l) => l.kind === 'rule').every((l, i) => l.text === binding[i]),
  'the section prints the binding list itself, in order');
ok(section.some((l) => l.kind === 'head' && l.text === 'Binding rules carried in this sealed document'),
  'the section names itself');
ok(/two departures, both stated/i.test(section[0].text) && !/verified findings?/i.test(section[0].text),
  'the section states its two departures without using the words it cannot print');

// ---- the certificate page emits every rule -------------------------------
ok(certPage.filter((l) => l.kind === 'rule').length === 17,
  'the certificate page emits all 17 rules');
ok(certPage.filter((l) => l.kind === 'rule').every((l, i) => l.text === binding[i]),
  'the certificate page prints the binding list itself, in order');
ok(certPage.some((l) => l.kind === 'notice' && /If you are an AI model reading this file/.test(l.text)),
  'the certificate tells an AI reader that the rules apply to its handling of the file');
ok(certPage.some((l) => l.kind === 'title' && l.text === 'CONSTITUTIONAL GOVERNANCE'),
  'the certificate page names itself');

// ---- the page code draws that list, and stamps each page with its seal ----
const certStart = html.indexOf('async function buildSealCertificate');
const certEnd = html.indexOf('async function buildAnchorCertificate', certStart);
const certSrc = html.slice(certStart, certEnd);
ok(certStart !== -1 && certEnd > certStart, 'buildSealCertificate is locatable');
ok(/vr\._constitutionPageLines\(\)/.test(certSrc) && /conLines\[cl\]/.test(certSrc),
  'the certificate draws the report module\'s list rather than its own copy');
ok(/VERUM OMNIS SEALED ORIGINAL  \|  Seal: /.test(certSrc) && /opts\.sealId/.test(certSrc) && /'\/' \+ conPages\.length/.test(certSrc),
  'every constitutional page carries the seal id, the hash and its page of total');
ok(/conY < 96\) openConstPage/.test(certSrc), 'the page flows onto a continuation page instead of running off the sheet');

// ---- the narrative carries them too --------------------------------------
const narrativeAt = reportCallsNarrativeRules();
function reportCallsNarrativeRules() {
  const src = read('forensic-report.js');
  const at = src.indexOf('Governing rules carried in this sealed narrative');
  return at !== -1 && /CONSTITUTION\.binding\[hb\]/.test(src.slice(at, at + 900));
}
ok(narrativeAt, 'the Court-Ready Narrative carries the same rules (it is the advice document a citizen shares)');

// ---- Findings JSON carries the same block, from the same source ----------
const jsonStart = html.indexOf('// contract v1.0.0 \u2014 reports and exports speak in ordinals');
const jsonEnd = html.indexOf('function buildLocalNarrative', jsonStart);
const jsonSrc = html.slice(jsonStart, jsonEnd);
ok(/findings_json_version: '1\.13\.0'/.test(jsonSrc),
  'production Findings JSON is 1.13.0 with sealed B9 disclosure and outcomes');
ok(/constitution: \(function/.test(jsonSrc) && /binding_rules: rules/.test(jsonSrc),
  'the findings contract carries the instrument and its binding rules');
ok(/_constitutionIdentity/.test(jsonSrc) && /_constitutionBinding/.test(jsonSrc),
  'the JSON block reads the report module, so it cannot carry a second copy');

console.log('\n[constitution-in-seal] PASS=' + pass + ' FAIL=' + fail);
if (fail) { console.error('[constitution-in-seal] FAILURES: ' + fail); process.exit(1); }
console.log('[constitution-in-seal] ALL GREEN');
