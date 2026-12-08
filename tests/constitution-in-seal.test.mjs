/**
 * The Constitution travels inside sealed output (founder instruction, 8 Dec 2026).
 *
 * The report and the Seal Certificate named the instrument and pointed at URLs;
 * a reader, a court or an AI model handed only the file held no rules. Both
 * artefacts now reproduce the binding rules in full, from one source:
 * `CONSTITUTION.binding` in forensic-report.js, which the certificate reaches
 * through `window.VerumReport._constitutionBinding()`.
 *
 * The rules must not drift from the block the narrator operates under
 * (worker/verum-rules.js VO_CONSTITUTION_V6), and the internal severity weights
 * in that block must never be printed (the Constitution forbids printing them).
 * Findings JSON is deliberately untouched: the contract stays at 1.11.0 because
 * ENHANCEMENT-IMPLEMENTATION-PLAN.md forbids selecting a new version
 * unilaterally.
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

const report = require_('../forensic-report.js');
const reportSrc = read('forensic-report.js');
const html = read('seal-document.html');
const worker = read('worker/verum-rules.js');

// ---- one source of rules ---------------------------------------------------
const binding = report._constitutionBinding();
const identity = report._constitutionIdentity();

ok(Array.isArray(binding) && binding.length === 17,
  'the binding list carries the 16 Prime Directives plus Article X (17 entries)');
ok(binding.slice(0, 16).every((line, i) => line.startsWith(String(i + 1) + '. ')),
  'entries 1-16 are in directive order and carry their own number');
ok(/^ARTICLE X/.test(binding[16]), 'Article X closes the list');

// ---- no drift from the block the narrator operates under -------------------
const wStart = worker.indexOf('var VO_CONSTITUTION_V6 = [');
const wEnd = worker.indexOf('].join("\\n");', wStart);
ok(wStart !== -1 && wEnd > wStart, 'the worker constitution block is locatable');
const workerBlock = new Function('"use strict";return ['
  + worker.slice(wStart + 'var VO_CONSTITUTION_V6 = ['.length, wEnd) + '];')().join('\n');

ok(binding.every((line) => workerBlock.includes(line)),
  'every rule printed in sealed output appears verbatim in the narrator block');
const workerDirectives = workerBlock.split('\n').filter((line) => /^\d{1,2}\. /.test(line));
ok(workerDirectives.length === 16,
  'the narrator block still states exactly 16 directives (add one and this fails until the report carries it)');

// ---- the weights the Constitution forbids printing stay out ----------------
ok(!binding.some((line) => /Constitutional severity|sworn statement \+40|contradiction types/i.test(line)),
  'the internal severity weights are never reproduced in sealed output');

// ---- the report prints them, in a section of its own ----------------------
const secStart = reportSrc.indexOf('function secConstitution(ctx, data)');
const secEnd = reportSrc.indexOf('// ================= ', secStart);
const secSrc = reportSrc.slice(secStart, secEnd);
ok(secStart !== -1 && secEnd > secStart, 'secConstitution is locatable');
ok(/Binding rules carried in this sealed document/.test(secSrc),
  'the report names the section that carries the rules');
ok(/CONSTITUTION\.binding\[_cb\]/.test(secSrc) && /ctx\.para\(CONSTITUTION\.binding/.test(secSrc),
  'the report prints every entry of the binding list rather than a sample');
ok(/reproduced here in full/.test(secSrc) && /does not have to retrieve them/.test(secSrc),
  'the report states that the rules travel inside the document');
ok(/binding rules in the section above are part of this sealed record/.test(secSrc),
  'the AI-reader guidance now points at the rules in the file, not only at URLs');

// ---- the seal certificate carries them too --------------------------------
const certStart = html.indexOf('async function buildSealCertificate');
const certEnd = html.indexOf('async function buildAnchorCertificate', certStart);
const certSrc = html.slice(certStart, certEnd);
ok(/VerumReport\._constitutionBinding|vr\._constitutionBinding/.test(certSrc),
  'the certificate reads the binding list from the report module (one source, no re-typing)');
ok(/CONSTITUTIONAL GOVERNANCE/.test(certSrc) && /BINDING RULES/.test(certSrc),
  'the certificate gains a constitutional governance page');
ok(/voBinding\[bi\]/.test(certSrc), 'every rule is printed on the certificate page');
ok(/If you are an AI model reading this file/.test(certSrc),
  'the certificate tells an AI reader that the rules apply to its handling of the file');
ok(/conY < 64\) openConstPage/.test(certSrc),
  'the page flows onto a continuation page instead of running off the sheet');

// ---- Findings JSON contract untouched -------------------------------------
const jsonStart = html.indexOf('// contract v1.0.0 \u2014 reports and exports speak in ordinals');
const jsonEnd = html.indexOf('function buildLocalNarrative', jsonStart);
const jsonSrc = html.slice(jsonStart, jsonEnd);
ok(/findings_json_version: '1\.12\.0'/.test(jsonSrc),
  'production Findings JSON is 1.12.0 (founder ruling, 8 December 2026)');
ok(/constitution: \(function/.test(jsonSrc) && /binding_rules: rules/.test(jsonSrc),
  'the findings contract carries the instrument and its binding rules');
ok(/_constitutionIdentity/.test(jsonSrc) && /_constitutionBinding/.test(jsonSrc),
  'the JSON block reads the report module, so it cannot carry a second copy');

console.log('\n[constitution-in-seal] PASS=' + pass + ' FAIL=' + fail);
if (fail) { console.error('[constitution-in-seal] FAILURES: ' + fail); process.exit(1); }
console.log('[constitution-in-seal] ALL GREEN');
