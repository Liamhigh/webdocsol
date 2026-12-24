/** Batch 7d N2–N4: bounded payloads, deterministic lanes and honest failures. */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const worker = (await import(path.join(__dirname, '..', 'worker', 'verum-rules.js'))).default;
const html = fs.readFileSync(path.join(__dirname, '..', 'seal-document.html'), 'utf8');
let workerSource = fs.readFileSync(path.join(__dirname, '..', 'worker', 'verum-rules.js'), 'utf8');
let pass = 0, fail = 0;
const ok = (condition, name) => { if (condition) pass++; else { fail++; console.log('  ✗ FAIL: ' + name); } };
const slice = (start, end) => html.slice(html.indexOf(start), html.indexOf(end, html.indexOf(start)));
console.log('======================================================');
console.log('RUN  batch7d-pipeline-reliability.test.mjs');
console.log('======================================================\n');

// N2: only these sections lose the heavy context. The writer stays sequential.
ok(/VO_HUMAN_LIGHT_SECTIONS = \{\s*executive_summary: 1,\s*recommendations: 1,\s*legal_framework: 1\s*\}/.test(html),
  'exactly executive summary, recommendations and legal framework are light');
ok(/var recordChars = VO_HUMAN_LIGHT_SECTIONS\[section\] \? 0 : VO_HUMAN_RECORD_CHARS/.test(html) &&
   /sealedRecord: recordChars \? recordContext : null/.test(html) &&
   /technicalReport: recordChars \? technicalReport : null/.test(html),
  'light calls keep focused excerpts/findings JSON but omit both heavy payloads');
ok(!/VO_HUMAN_LIGHT_SECTIONS[\s\S]*critical_evidence: 1/.test(html), 'critical evidence retains the full record');

// N3: sweep lanes overlap, but recommendations merge in original window order.
{
  const context = {
    console, Promise, Date, setTimeout, clearTimeout,
    AI_SWEEP_MAX_WINDOWS: 16, AI_SWEEP_BUDGET_MS: 180000, AI_SWEEP_CALL_TIMEOUT_MS: 35000,
    VO_SWEEP_LANES: 3, window: {},
    VO_B9_TWO_STATEMENT_TYPES: {},
    voBuildSweepWindows: () => ({ eligiblePages: 5, windows: [0, 1, 2, 3, 4].map(i => [{ page: i + 1, text: 'page ' + (i + 1) }]) }),
    voSweepBudget: (all, max) => all.slice(0, max),
    voSweepPagesOf: () => [], voB9PageRanges: pages => pages.join(','),
    voAnchorSweepQuote: (quote, page) => ({ found: true, quote, page, location: 'Page ' + page }),
    voB9StandardSignoff: () => false, voB9FirstPartyQuestion: () => false,
    voB9GarbleQuote: () => false
  };
  let active = 0, maxActive = 0;
  context.aiApiPost = async (endpoint, payload) => {
    const index = payload.pages[0].page - 1;
    const delays = [45, 5, 25, 1, 10];
    active++; maxActive = Math.max(maxActive, active);
    await new Promise(resolve => setTimeout(resolve, delays[index]));
    active--;
    return { reviewed: true, evidentiaryGate: '1', unverified: 0, recommendations: [{ type: 'CT17', quote: 'candidate quote ' + index, page: index + 1, severity: 3, rationale: 'Candidate Account Number Invalidity for human review: a bank account number is not in a valid form.' }] };
  };
  vm.createContext(context);
  vm.runInContext(slice('async function aiBrain9Sweep(', '// The results panel states what Brain 9 read') + '\nthis.sweep = aiBrain9Sweep;', context);
  const result = await context.sweep(['1', '2', '3', '4', '5'], []);
  ok(maxActive === 3, 'sweep uses three concurrent lanes (observed ' + maxActive + ')');
  ok(result.recommendations.map(r => r.quote).join('|') === 'candidate quote 0|candidate quote 1|candidate quote 2|candidate quote 3|candidate quote 4',
    'sweep output order is independent of network completion order');
  ok(result.info.windows === 5 && result.info.pagesRead.join(',') === '1,2,3,4,5', 'all sweep windows merge exactly once');
}

// N3: assess batches also overlap and merge notes/candidates in batch order.
{
  const context = {
    console, Promise, Date, setTimeout, clearTimeout,
    AI_ASSESS_BODY_LIMIT: 14000, AI_ASSESS_MAX_PER_BATCH: 1, AI_ASSESS_EVIDENCE_CHARS: 300,
    VO_SWEEP_LANES: 3,
    voAnchorAiQuote: quote => ({ found: true, quote, location: 'Page 9' }),
    voRulePagesOf: () => [9]
  };
  let active = 0, maxActive = 0;
  context.aiApiPost = async (endpoint, payload) => {
    const id = payload.findings[0].id;
    const delays = [35, 2, 18, 1];
    active++; maxActive = Math.max(maxActive, active);
    await new Promise(resolve => setTimeout(resolve, delays[id]));
    active--;
    return { reviewed: true, verdicts: [{ id, verdict: 'supported' }], additionalFindings: [{ type: 'AI_TEST_' + id, quote: 'candidate quote ' + id, severity: 3, rationale: 'candidate ' + id }] };
  };
  vm.createContext(context);
  vm.runInContext(slice('function aiAssessBatches(', 'function voCaseDetails(') + '\nthis.assess = aiAssessFindings;', context);
  const input = [0, 1, 2, 3].map(id => ({ id, type: 'CT99', evidence: 'engine evidence ' + id, location: 'Page 2', severity: 2 }));
  const result = await context.assess(input);
  ok(maxActive === 3, 'assessment uses three concurrent lanes (observed ' + maxActive + ')');
  ok(result.added.map(f => f.rationale).join('|') === 'candidate 0|candidate 1|candidate 2|candidate 3',
    'assessment candidates preserve original batch order');
  ok(result.findings.every(f => f.aiAssessed === true), 'every successful original batch is marked assessed at merge time');
}

// B9: replay a synthetic quarantined lead and two conflicting dated records.
{
  const pages = [
    'Analysis artifact archive-example.json. This secondary analysis discusses the evidence in detail.',
    'The agreement was signed on 12 March 2020 according to the first dated record.',
    'The agreement was signed on 15 March 2020 according to the second dated record.'
  ];
  const sent = [];
  const context = {
    console, Promise, Date, setTimeout, clearTimeout, AbortController, window: {},
    _pipelineTextBlocks: pages, voRulePagesOf: () => [],
    aiApiPost: async (endpoint, payload) => {
      sent.push(...payload.pages.map(p => p.page));
      const request = new Request('https://example.test/api/v1/ai/sweep', { method: 'POST', body: JSON.stringify(payload) });
      const response = await worker.fetch(request, { AI: { run: async () => ({ response: JSON.stringify({
        recommendations: [
          { type: 'CT03', severity: 3,
            rationale: 'Candidate Date Inconsistency for human review: a date does not add up or the same event is dated differently. The agreement is stated as signed on two dates.',
            sourceA: { quote: pages[1], page: 2 }, sourceB: { quote: pages[2], page: 3 } },
          ...(payload.pages.some(p => p.page === 1) ? [{
            type: 'CT03', severity: 3,
            rationale: 'Candidate Date Inconsistency for human review: a date does not add up or the same event is dated differently. The agreement is stated as signed on two dates.',
            sourceA: { quote: pages[0], page: 1 }, sourceB: { quote: pages[1], page: 2 }
          }] : [])
        ]
      }) }) } }, {});
      return response.json();
    }
  };
  vm.createContext(context);
  vm.runInContext(slice('var AI_SWEEP_WINDOW_CHARS', '// The results panel states what Brain 9 read') +
    '\nthis.sweep = aiBrain9Sweep;', context);
  const options = { quarantinedPages: [1] };
  const normal = await context.sweep(pages, [], null, options);
  ok(sent.join(',') === '2,3' && normal.recommendations.length === 1 &&
    normal.recommendations[0].sourceA.page === 2 && normal.recommendations[0].sourceB.page === 3 &&
    !normal.recommendations[0].fromQuarantinedPage && normal.recommendations[0].evidentiaryGatePassed,
    'default sweep sends only evidence pages and preserves both dated statements');
  sent.length = 0;
  const included = await context.sweep(pages, [], null, { ...options, includeQuarantined: true });
  const quarantinedRecommendation = included.recommendations.find(r => r.sourceA.page === 1);
  ok(sent.join(',') === '1,2,3' && quarantinedRecommendation && quarantinedRecommendation.fromQuarantinedPage &&
    !quarantinedRecommendation.evidentiaryGatePassed,
    'explicit inclusion labels and ungates recommendations using quarantined source A or B');
  const sameText = ['The agreement states “delivery is due on Monday”.', 'The agreement states "delivery is due on Monday".'];
  const exactPage = context.voAnchorSweepQuote('The agreement states "delivery is due on Monday".', 1, sameText);
  ok(exactPage.found && exactPage.location === 'Page 1' &&
    !context.voAnchorSweepQuote('The agreement states "delivery is due on Monday".', 3, sameText).found,
    'local anchoring uses worker normalization and never moves a quote to a different page');
  const root = { children: [], appendChild(child) { this.children.push(child); } };
  const makeElement = () => ({ style: {}, children: [], appendChild(child) { this.children.push(child); } });
  Object.assign(context, {
    _pipelineB9Info: included.info, _pipelineB9Recs: included.recommendations,
    document: { getElementById: id => id === 'results' ? root : null, createElement: makeElement },
    URL: { createObjectURL: () => 'blob:test' }, Blob, TextEncoder
  });
  vm.runInContext(slice('function voBuildBrain9Payload(', 'function buildFindingsJson(') +
    slice('function voRenderBrain9Recommendations(', 'function aiAssessBatches(') + '\nthis.render = voRenderBrain9Recommendations;', context);
  context.render();
  ok(root.children[0].children[2].children.some(li => /from quarantined pages/.test(li.textContent)),
    'the results panel labels quarantined recommendations');
  const missingGate = { ...normal.recommendations[0], type: 'OLD_WORKER', evidentiaryGatePassed: false };
  const quarantined = included.recommendations.find(r => r.fromQuarantinedPage);
  let feedback;
  Object.assign(context, {
    sealMode: 'forensic', _pipelinePageCount: 3, _pipelineAiAddedFindings: [], _pipelineAiNotes: [],
    _pipelineB9Recs: [normal.recommendations[0], missingGate, quarantined],
    fetch: async (url, opts) => { feedback = JSON.parse(opts.body); return { ok: false }; }
  });
  vm.runInContext(slice('function shareAnonymousPatterns(', '// Static #results skeleton') + '\nthis.share = shareAnonymousPatterns;', context);
  context.share({ findings: [] });
  const signals = feedback.patterns.filter(p => p.detectorId === 'B9_EVIDENTIARY_RECOMMENDATION');
  ok(signals.length === 1 && signals[0].type === 'CT03' &&
    Object.keys(signals[0]).sort().join(',') === 'detectorId,pageCount,severity,type',
    'only gated non-quarantined recommendations enter anonymous curation feedback');
}

// N4: structured transport timeout, with no invented HTTP status.
{
  const context = { console, Date, setTimeout, clearTimeout, AbortController, window: {}, fetch: (url, options) => new Promise((resolve, reject) => {
    options.signal.addEventListener('abort', () => { const error = new Error('aborted'); error.name = 'AbortError'; reject(error); });
  }) };
  vm.createContext(context);
  vm.runInContext('var gpsCoords = null;\n' + slice('function voAiBody(', '// Gatekeep advisory:') + '\nthis.post = aiApiPost; this.reason = voAiFailureReason;', context);
  let caught = null;
  try { await context.post('/api/v1/ai/narrate', {}, 5); } catch (e) { caught = e; }
  const error = context.window._voLastAiError;
  ok(caught && error && error.endpoint === '/api/v1/ai/narrate' && error.status === null && error.message === 'timeout after 5 ms' && error.elapsedMs >= 0,
    'timeout records endpoint, null status, elapsed time and exact message');
  ok(context.reason(caught) === 'timeout', 'the caught timeout retains its failure class');
}

// N4: Worker template fallback carries the actual class over HTTP 200.
{
  workerSource = workerSource
    .replace(/^import .*$/gm, '')
    .replace(/^export \{ VerifierUsageLimiter \};\s*$/m, '')
    .replace(/export default verum_rules_default;\s*$/, 'this.workerDefault = verum_rules_default;');
  const context = {
    console, URL, URLSearchParams, Response, Request, Headers, TextEncoder, TextDecoder,
    Uint8Array, ArrayBuffer, Blob, FormData, setTimeout, clearTimeout,
    serveSite: async () => null, serveFromAssets: async () => null, serveFromRepo: async () => null,
    REPO_RAW_ORIGIN: '', ORIGIN: '', LOGO_FULL_PNG_B64: '', WATERMARK_PNG_B64: '', b64ToBytes: () => new Uint8Array()
  };
  vm.createContext(context);
  vm.runInContext(workerSource + '\nthis.narrate = handleAiNarrate;', context);
  context.callAi = async () => { throw new Error('Workers AI call timed out after 30000 ms'); };
  const narrateRequest = () => new Request('https://example.test/api/v1/ai/narrate', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ documentName: 'record.pdf', pageCount: 1, findingsKept: [{ id: 'F1', type: 'CT02', evidence: 'dated one way here and another way there', location: 'Page 1' }], findingsPruned: 0 })
  });
  const response = await context.narrate(narrateRequest(), {});
  const body = await response.json();
  ok(response.status === 200 && body.error === 'timeout' && body.model === 'template-fallback' && /timed out after 30000 ms/.test(body.detail),
    'HTTP-200 template fallback reports timeout and its actual detail');
  context.callAi = async () => { throw new Error('model reply is missing narrative sections'); };
  const emptyBody = await (await context.narrate(narrateRequest(), {})).json();
  ok(emptyBody.error === 'empty' && /missing narrative sections/.test(emptyBody.detail),
    'a missing-sections model reply is classified as empty, not model_error');
}

// N4: banner counts exclude not_applicable and hard failures invent no N/M.
{
  const context = { console };
  vm.createContext(context);
  vm.runInContext(slice('function voNarrativeDiagnosticReason(', 'async function voWriterSectionPost(') +
    slice('function voNarrativePartReason(', '// B7 triple legal verification') + '\nthis.banner = voNarrativeIncompleteBanner; this.lines = voNarrativeDiagnosticLines;', context);
  const banner = context.banner([
    { provenance: 'ai', text: 'compliant' },
    { provenance: 'none', reason: 'timeout' },
    { provenance: 'none', reason: 'not_applicable' },
    { provenance: 'none', reason: 'gate_failed', gate: { language: 1, anchor: 0, quote: 0 } }
  ], 3, 2, null);
  ok(banner.headline === 'AI narrative incomplete — 2 of 3 sections written by fixed template. Reasons:' && !/part 3/.test(banner.reasons.join(';')) && /timeout/.test(banner.reasons.join(';')) && /language gate/.test(banner.reasons.join(';')),
    'amber banner has exact N/M wording, residual reasons and no not_applicable failure');
  const backfilled = context.banner([
    { provenance: 'ai', text: 'worker accepted but render rejected' },
    { provenance: 'none', reason: 'timeout' }
  ], 2, 2, null);
  ok(backfilled.reasons.length === 2 && /1 part replaced by the render-time gate after worker acceptance/.test(backfilled.reasons.join(';'))
      && !/part 1: language gate/.test(backfilled.reasons.join(';')),
    'render backfill reports an honest unnumbered reason without inventing a gate class');
  const renderOnly = context.banner([{ provenance: 'ai', reason: 'render_gate', text: 'suppressed' }], 1, 1, null);
  ok(/part 1: render-time gate/.test(renderOnly.reasons.join(';')),
    'narrator suppression is surfaced as a render-time fallback');
  const hard = context.banner(null, 0, 0, { name: 'TypeError', message: 'render failed', stage: 'rendering' });
  ok(hard.headline === 'AI narrative incomplete. Reasons:' && /TypeError during rendering: render failed/.test(hard.reasons.join(';')),
    'hard failure retains its class without inventing a section count');
  for (const reason of ['ai_unavailable', 'no_json', 'invalid_response', 'empty', 'model_error', 'seal_required']) {
    const specific = context.banner([{ provenance: 'none', reason, diagnostic: { reason, status: 200, elapsedMs: 42 } }], 1, 1, null,
      { error: 'model_error', status: 503, elapsedMs: 31, detail: 'private detail' });
    const text = specific.reasons.join('; ');
    ok(text.includes(reason + ' — ') && text.includes('HTTP 200') && text.includes('42 ms') &&
       text.includes('earlier narrate call: model_error, HTTP 503, 31 ms') && !text.includes('private detail'),
      reason + ' remains distinct with safe status and timing');
  }
  ok(context.lines([{ reason: 'model_error', diagnostic: { status: 200, elapsedMs: 42 } }],
    { error: 'timeout', status: null, elapsedMs: 31 }).join('; ') ===
    'part 1: model_error, HTTP 200, 42 ms; earlier narrate call: timeout, 31 ms',
    'provenance receives bounded section and earlier-call diagnostics');
}

// Each actual writer request logs only fixed metadata, including HTTP 200 model errors.
{
  const logs = [];
  const context = { console: { log: (...args) => logs.push(args) }, Date, setTimeout, clearTimeout, AbortController,
    window: {}, VO_HUMAN_CALL_TIMEOUT_MS: 100,
    fetch: async () => ({ ok: true, status: 200, json: async () =>
      ({ contract: 'human-v1', generated: false, reason: 'model_error', detail: 'private response text' }) }) };
  vm.createContext(context);
  vm.runInContext('var gpsCoords = null;\n' + slice('function voAiBody(', '// Gatekeep advisory:') + '\nthis.write = voWriterSectionPost;', context);
  const diagnostic = {};
  const result = await context.write('executive_summary', { excerpt: 'private input text' }, diagnostic);
  ok(result.reason === 'model_error' && diagnostic.status === 200 && diagnostic.elapsedMs >= 0 &&
    logs.length === 1 && logs[0][1].section === 'executive_summary' &&
    logs[0][1].endpoint === '/api/v1/ai/human-report' && logs[0][1].reason === 'model_error' &&
    !JSON.stringify(logs).includes('private'),
    'a failed model response logs one metadata-only line with HTTP status and elapsed time');
  context.fetch = async () => ({ ok: false, status: 503 });
  const failed = {};
  try { await context.write('chronology', { excerpt: 'private input text' }, failed); } catch (_) {}
  ok(failed.reason === 'network' && failed.status === 503 && failed.elapsedMs >= 0 &&
    logs.length === 2 && logs[1][1].status === 503 && !JSON.stringify(logs).includes('private'),
    'a transport failure logs one metadata-only line with its actual status');
}

{
  const report = require('../forensic-report.js');
  const passing = { provenance: 'ai', text: 'The record states the first entry (p. 7). The record states the second entry (p. 8).' };
  const failing = { provenance: 'ai', text: 'This probably happened.' };
  const suppression = report._voHumanNarratorSuppression({ executive_summary: passing, chronology: failing, legal_framework: failing });
  ok(suppression.drafted === 3 && suppression.passing === 1 && suppression.suppressed
      && /_voHumanNarratorSuppression\(hr\.sections,\s*Array\.isArray\(_pipelineTextBlocks\)/.test(html) && /part\.reason === 'render_gate'/.test(html),
    'the UI uses the report’s own suppression decision and counts every suppressed AI section as a fallback');
}

ok(/aiNarrativeError: opts\.aiNarrativeError \|\| null/.test(fs.readFileSync(path.join(__dirname, '..', 'forensic-report.js'), 'utf8')) &&
   /data\.aiNarrativeError\.detail/.test(fs.readFileSync(path.join(__dirname, '..', 'forensic-report.js'), 'utf8')),
  'the current-run narrate failure reaches the technical methodology page');

console.log(`\n[batch7d-pipeline-reliability] PASS=${pass} FAIL=${fail}`);
if (fail) process.exit(1);
console.log('[batch7d-pipeline-reliability] ALL GREEN');
