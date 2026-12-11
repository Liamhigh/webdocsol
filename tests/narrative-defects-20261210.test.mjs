/**
 * Regression suite for the forensic run of 10 December 2026 (source seal
 * VO-84F6E77D372C, report VO-A212BC856327, narrative VO-A4B2350BF67D).
 *
 * Six defects were found in that sealed output. Each assertion below is pinned
 * to the exact string the run produced, so the defect cannot come back quietly.
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const require = createRequire(import.meta.url);

let pass = 0, fail = 0;
const ok = (c, n) => { if (c) pass++; else { fail++; console.error('  FAIL: ' + n); } };

console.log('======================================================');
console.log('RUN  narrative-defects-20261210.test.mjs');
console.log('======================================================\n');

const workerSrc = fs.readFileSync(path.join(root, 'worker', 'verum-rules.js'), 'utf8');
const engineSrc = fs.readFileSync(path.join(root, 'forensic-engine-page.js'), 'utf8');
const pageSrc = fs.readFileSync(path.join(root, 'seal-document.html'), 'utf8');
const reportSrc = fs.readFileSync(path.join(root, 'forensic-report.js'), 'utf8');

const workerCtx = { __name: (f) => f, console, Date, Math };
vm.createContext(workerCtx);
vm.runInContext(workerSrc.slice(workerSrc.indexOf('var HUMAN_DOT'), workerSrc.indexOf('var HUMAN_BANNED_RES')), workerCtx);

// ---- 1. A domain is one token, never a sentence boundary -------------------
{
  const one = (s) => workerCtx.humanSplitSentences(s).map((x) => x.trim()).filter(Boolean);

  const url = 'On 10 June 2025, the website www.jozini.gov.za and e-tender were available for download as from 10 June 2025.';
  const urlParts = one(url);
  ok(urlParts.length === 1, 'a dotted host does not split a sentence (got ' + urlParts.length + ')');
  ok(!urlParts.some((p) => /^[a-z]{2,4}\.$/.test(p)), 'no bare domain label is left as its own sentence');
  ok(!urlParts.some((p) => /^za\.?$/.test(p)), 'the country label "za" is not a sentence');

  const pair = one('Lookalikes alifuels.co.za beside allfuels.co.za were recorded on the same page.');
  ok(pair.length === 1, 'two dot-separated domains on one line stay one sentence');

  const mail = one('The letter was sent to registrar@dmre.gov.za on 2 June 2026.');
  ok(mail.length === 1, 'an email host does not split a sentence');

  const real = one('That is the record.The next sentence starts here.');
  ok(real.length === 2, 'a true sentence boundary with no space is still split');

  const decimals = one('Costs were 6,579,851.76 and 9,138,683.00 for the year.');
  ok(decimals.length === 1, 'decimal separators are still not sentence boundaries');

  const scheme = one('See https://verumglobal.foundation/verify.html for the check.');
  ok(scheme.length === 1, 'a URL with a scheme and path does not split a sentence');
}

// ---- 2. An observation is a sentence ---------------------------------------
{
  const frag = workerCtx.humanIncompleteFragment;
  ok(frag('plainTerms') === true, 'a leaked JSON key is not publishable prose');
  ok(frag('On 19 June 2026, the status') === true, 'a truncated tail is not a sentence');
  ok(frag('SUMMARY{"summary":') === true, 'a JSON envelope is not a sentence');
  ok(frag('The status "PRINTED" is recorded as at 9 October 2026.') === false, 'a complete sentence still prints');
  ok(frag('INSUFFICIENT.') === false, 'the sanctioned gap answer still prints');
  ok(/stats\.fragment\+\+/.test(workerSrc), 'a dropped fragment is counted, not silently lost');
  const guardAt = workerSrc.indexOf('humanIncompleteFragment(s)');
  const labelAt = workerSrc.indexOf('stats.labelled++', guardAt);
  ok(guardAt > 0 && labelAt > guardAt, 'the fragment guard runs before an [AI] label is applied');
}

// ---- 3. CT55 is not fooled by a printed statutory form ---------------------
{
  ok(/var FORM_INSTRUCTION_RE = /.test(engineSrc), 'the form-instruction filter exists');
  ok(/!FORM_INSTRUCTION_RE\.test\(shKey\)/.test(engineSrc),
    'a form instruction cannot serve as the shared sequence that proves coordination');
  ok(/!VO_TRANSPORT_FURNITURE_RE\.test\(shKey\)/.test(engineSrc),
    'transport or seal furniture cannot serve as the shared sequence either');
  const lit = engineSrc.match(/var FORM_INSTRUCTION_RE = \/(.*)\/([a-z]*);/);
  const re = new RegExp(lit[1], lit[2]);
  ok(re.test('DOCUMENTS TO BE ATTACHED IF THIS IS AN APPLICATION FOR CONVERSION RETAIL LICENCE'),
    'the DMRE checklist line (pp. 27 vs 70) is recognised as form furniture');
  ok(re.test('DOCUMENTS TO BE ATTACHED FOR A NEW SITE LICENCE APPLICATION 1. A motivation'),
    'the DMRE new-site checklist (pp. 24 vs 67) is recognised as form furniture');
  ok(re.test('Postal Address & DIRECTOR DETAILS AUDITOR & ANNUAL RETURN DETAILS'),
    'the CIPC COR39 field block (pp. 37 vs 88) is recognised as form furniture');
  ok(!re.test('The applicant submitted the licence application to the Department on 2 June 2026'),
    'ordinary drafted prose is not mistaken for a form');
}

// ---- 4. The chronology cannot open on a threshold or close in the future ---
{
  const start = pageSrc.indexOf('var VO_NARRATIVE_THRESHOLD_RE');
  const end = pageSrc.indexOf('function voForensicNarrativePartPlan');
  const ctx = { console, Date };
  vm.createContext(ctx);
  vm.runInContext(pageSrc.slice(start, end), ctx);
  const isThreshold = ctx.voNarrativeDateIsThreshold;

  ok(isThreshold('LAST CALENDAR YEAR. (For retailing operatlons that existed before the 31 March 2006)',
    '31 March 2006') === true, 'the phrase that dated the whole chronology is a threshold, not an event');
  ok(isThreshold('This application is made prior to 2 June 2026', '2 June 2026') === true,
    '"prior to" is a threshold');
  ok(isThreshold('The Controller wrote to Sanarth Fuels on 2 June 2026', '2 June 2026') === false,
    'a plain dated event is still an event');
  ok(isThreshold('The notice to vacate was given on 2 February 2026', '2 February 2026') === false,
    'a notice given on a date is an event');

  const planAt = pageSrc.indexOf('function voForensicNarrativePartPlan');
  const addAt = pageSrc.indexOf('function add(date, page, evidence)', planAt);
  const guard = pageSrc.slice(addAt, addAt + 900);
  ok(/referenceDay !== null && parsed\.day > referenceDay/.test(guard),
    'an event after the analysis instant is not placed in the chronology');
  ok(/voNarrativeDateIsThreshold\(evidence, parsed\.label\)/.test(guard),
    'a threshold date is not placed in the chronology');
  ok(!/Date\.now\(\)/.test(guard), 'the bound reads the run reference, never the clock');
}

// ---- 5. A JSON envelope never reaches the page -----------------------------
{
  const start = pageSrc.indexOf('function voPlainNarrativeText');
  const end = pageSrc.indexOf('async function aiNarrateReport');
  const ctx = { console };
  vm.createContext(ctx);
  vm.runInContext(pageSrc.slice(start, end), ctx);
  const unwrap = ctx.voPlainNarrativeText;

  const leaked = '{"summary":"This investigation report concerns a retail licence application for SANARTH FUELS (PTY) LTD."}';
  ok(unwrap(leaked) === 'This investigation report concerns a retail licence application for SANARTH FUELS (PTY) LTD.',
    'the leaked envelope is unwrapped to the prose it carries');
  ok(unwrap('The document states \u201cSANARTH FUELS (PTY) LTD\u201d is the applicant.') ===
    'The document states \u201cSANARTH FUELS (PTY) LTD\u201d is the applicant.',
    'ordinary prose that happens to contain a quote is untouched');
  ok(unwrap('') === '' && unwrap(null) === '', 'an empty section stays empty');

  const sectionGuard = pageSrc.slice(pageSrc.indexOf('var repairedSections = 0;'), pageSrc.indexOf('var sections = [];'));
  ok(/res\[key\] = voPlainNarrativeText\(asSent\)/.test(sectionGuard),
    'every narrative section is unwrapped before it is printed');
  ok(/repairedSections && !window\._voNarrateError/.test(sectionGuard),
    'a repair is recorded as a failure mode (Constitution rule 6)');
}

// ---- 6. A repeated sentence is printed once --------------------------------
{
  const report = require(path.join(root, 'forensic-report.js'));
  const loop = 'The report is a narrative synthesis of the evidence, and the findings are stated as fact. ' +
    'The investigation is ongoing, and further analysis and verification of the company\u2019s claims and documentation are required. ' +
    'The report is a critical component of the investigation and provides a foundation for further action and decision-making. ';
  const blocks = report._narrativeBlocks('SUMMARY\n\nThis investigation report concerns a licence application.\n\n' + loop.repeat(7));
  const text = blocks.map((b) => b.text).join('\n');
  const hits = (text.match(/The report is a narrative synthesis of the evidence/g) || []).length;
  ok(hits === 1, 'a sentence repeated seven times prints once (printed ' + hits + ')');
  ok(/This investigation report concerns a licence application/.test(text), 'the rest of the section survives de-duplication');

  ok(/narrClass === 'format' \? '' :/.test(reportSrc),
    'a repaired section does not claim the deterministic fallback was used');
  ok(/narrClass === 'format' \? '' :/.test(pageSrc),
    'the inlined copy of the report carries the same disclosure rule');
}

console.log('\n[narrative-defects-20261210] PASS=' + pass + ' FAIL=' + fail);
if (fail) process.exit(1);
console.log('[narrative-defects-20261210] ALL GREEN');
