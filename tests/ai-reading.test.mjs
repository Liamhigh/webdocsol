/**
 * The AI reads, the engine confirms (the Hybrid Protocol v1, founder ruling 24,
 * 23 December 2026; ENGINE.md §13.9). Synthetic text only. The locks:
 *   - a quotation that is not in the sealed text never becomes a statement, and
 *     it is kept with its proposed text and the reason;
 *   - what prints is the source's own characters, at the page the engine found;
 *   - a figure, speaker or forgery claim the page does not support is withheld;
 *   - a contradiction needs two located, different passages on different pages,
 *     and counts only after the antithesis pass left it standing;
 *   - every page, comparison and pair that was not completed is recorded;
 *   - the three states print apart, and the detectors' findings are not touched.
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const require = createRequire(import.meta.url);
const { ok, done } = require('./_assert.js');
const g = globalThis;
g.window = g; g.self = g;
new Function('window', 'self', 'globalThis', read('vendor/pdf-lib.min.js'))(g, g, g);
const E = require('../forensic-engine-page.js');
const R = require('../forensic-report.js');
const worker = (await import('../worker/verum-rules.js')).default;

console.log('RUN  ai-reading.test.mjs');

const pages = [
  'Letter of 3 March 2025. Ms Dlamini wrote: \u201cThe deposit of R100,000 was paid in full on 3 March 2025.\u201d Kind regards.',
  'Reply from Coastal Traders. No deposit was ever\n received from the buyer. The o\uFB03ce remains open.',
  'Minutes. It is not true that the goods were delivered in May. The chair closed the meeting.',
  'VERUM OMNIS report page. An earlier analysis said the director signed twice.',
  'Statement. The deposit of R100,000 was paid in full on 3 March 2025. Clause 4 sets the rent at R8,500 a month.'
];
const confirm = (list, o) => E.voConfirmAiStatements(list, pages, o || { excludedPages: [4], ocrPages: [] });

// ---- gate (a): presence ------------------------------------------------------
{
  const r = confirm([
    { quote: 'The deposit of R100,000 was paid in full on 3 March 2025.', page: 1, speaker: 'Ms Dlamini', reading: 'Ms Dlamini records a deposit of R100 000 paid on 3 March 2025.' },
    { quote: 'No deposit was ever received from the buyer.', page: 1, speaker: 'Mr Nobody', reading: 'The reply records that no deposit was received.' },
    { quote: 'The office remains open.', page: 2 },
    { quote: 'The buyer confessed to the whole arrangement.', page: 2 },
    { quote: 'The deposit of R100', page: 1 },
    { quote: 'an earlier analysis', page: 4 },
    { quote: 'An earlier analysis said the director signed twice.', page: 4 },
    { quote: 'No deposit was ever received from the buyer.', page: 2 },
    { quote: 'paid', page: 1 }, null, { page: 2 }, { quote: { x: 1 }, page: 'two' }
  ]);
  const by = (t) => r.statements.find(s => s.quote.includes(t));
  ok(r.statements.length === 3, 'only quotations in the sealed text become statements (' + r.statements.length + ')');
  ok(by('R100,000').page === 1 && by('R100,000').speaker === '' && by('R100,000').speakerUnconfirmed === 'Ms Dlamini' && /R100 000/.test(by('R100,000').reading), 'a located quotation keeps its page, the AI\'s unconfirmed speaker and a reading whose figures are on the page');
  ok(by('No deposit').page === 2 && by('No deposit').pageCorrectedFrom === 1, 'a wrong page reference is corrected by the engine, and the correction is recorded');
  ok(by('No deposit').speaker === '' && by('No deposit').speakerRejected === 'Mr Nobody', 'a speaker the page does not name is not given');
  ok(by('No deposit').quote === 'No deposit was ever received from the buyer.', 'a line break in the source is only spacing');
  ok(by('remains open') && by('remains open').quote === 'The o\uFB03ce remains open.', 'the printed quotation is the source\'s own characters, ligature included');
  const why = (t) => (r.rejected.find(x => x.quote.includes(t)) || {}).reason || '';
  ok(/is not in the sealed bundle/.test(why('confessed')), 'an invented quotation is rejected and kept with its text');
  ok(/part of a word or a figure/.test(why('The deposit of R100')), '"R100" cut out of "R100,000" is rejected');
  ok(/excluded from the evidence/.test(why('An earlier analysis said')), 'a quotation found only on an excluded page is rejected');
  ok(/too short/.test(why('paid')), 'a quotation under twelve characters is rejected');
  ok(r.duplicates === 1, 'a repeat is counted once');
  ok(r.statements.length + r.rejected.length + r.duplicates === 12, 'every proposal has an outcome; none disappears');
  ok(r.statements.every(s => s.state === 'ENGINE-ACCEPTED — CONSTITUTIONAL REVIEW PENDING'), 'the state never says verified');
  ok(JSON.stringify(r) === JSON.stringify(confirm([
    { quote: 'The deposit of R100,000 was paid in full on 3 March 2025.', page: 1, speaker: 'Ms Dlamini', reading: 'Ms Dlamini records a deposit of R100 000 paid on 3 March 2025.' },
    { quote: 'No deposit was ever received from the buyer.', page: 1, speaker: 'Mr Nobody', reading: 'The reply records that no deposit was received.' },
    { quote: 'The office remains open.', page: 2 }, { quote: 'The buyer confessed to the whole arrangement.', page: 2 }, { quote: 'The deposit of R100', page: 1 },
    { quote: 'an earlier analysis', page: 4 }, { quote: 'An earlier analysis said the director signed twice.', page: 4 }, { quote: 'No deposit was ever received from the buyer.', page: 2 },
    { quote: 'paid', page: 1 }, null, { page: 2 }, { quote: { x: 1 }, page: 'two' }])), 'the gate is deterministic');
  const f = confirm([{ quote: 'the goods were delivered in May', page: 3 }]).statements[0];
  ok(f.fragment === true && /It is not true that/.test(f.context), 'a quotation that starts inside a sentence is marked and carries its context, so a dropped "not true" shows');
  ok(confirm([{ quote: 'THE DEPOSIT OF R100,000 WAS PAID', page: 1 }]).statements.length === 0, 'changed capitals are not the source\'s words');
  ok(confirm([{ quote: 'Minutes. It is not true', page: 3 }], { excludedPages: [], ocrPages: [3] }).statements[0].contextLimited === true, 'an OCR page limits the context');
}

// ---- figures, dates and gate (b): forgery claims ------------------------------
{
  const one = (reading, quote = 'Clause 4 sets the rent at R8,500 a month.', page = 5) => confirm([{ quote, page, reading }]).statements[0];
  ok(one('The clause sets a rent of R9,500.').reading === '' && /9500/.test(one('The clause sets a rent of R9,500.').readingWithheld), 'a figure that is not on the page withholds the reading');
  ok(one('The clause was agreed in April 2025.').reading === '', 'a month that is not on the page withholds the reading');
  ok(one('Clause 4 on page 5 sets a rent of R8 500.').reading !== '', 'a correct page reference and a respaced figure pass');
  ok(one('Clause 4 on page 7 sets the rent.').reading === '', 'a wrong page reference in the reading withholds it');
  const s = one('The clause appears to have been altered after signing.');
  ok(s.integritySignal === true && s.reading === '' && s.quote.startsWith('Clause 4'), 'a forgery suggestion stays a signal, is not printed as a reading, and the quotation stands');
  const iso = E.voConfirmAiStatements([{ quote: 'Paid on 2025-03-03 by transfer.', page: 1, reading: 'A payment in March 2025 is recorded.' }], ['Paid on 2025-03-03 by transfer.'], {}).statements[0];
  ok(iso.reading !== '', 'a numeric date on the page supports its month written as a word');
}

// ---- contradictions ------------------------------------------------------------
const st = confirm([
  { quote: 'The deposit of R100,000 was paid in full on 3 March 2025.', page: 1, speaker: 'Ms Dlamini' },
  { quote: 'No deposit was ever received from the buyer.', page: 2, reading: 'The reply records that no deposit was received.' },
  { quote: 'Clause 4 sets the rent at R8,500 a month.', page: 5 },
  { quote: 'The deposit of R100,000 was paid in full on 3 March 2025.', page: 5 },
  { quote: 'The office remains open.', page: 2 }
]);
{
  // The repeated sentence is found at page 5 when page 5 is claimed.
  const id = (t, p) => st.statements.find(s => s.quote.includes(t) && s.page === p).id;
  const A = id('R100,000', 1), B = id('No deposit', 2), A5 = id('R100,000', 5), O = id('remains open', 2);
  const r = E.voConfirmAiPairs([{ a: B, b: A, reading: 'One page records payment and the other denies receipt.' }, { a: A, b: B }, { a: A, b: A }, { a: A, b: 'R-999' }, { a: A, b: A5 }, { a: B, b: O }, { a: A5, b: B, reading: 'R5 differs.' }], st.statements, pages);
  ok(r.pairs.length === 2 && r.pairs[0].a === A && r.pairs[0].b === B && r.pairs[0].pageA === 1 && r.pairs[0].pageB === 2 && r.duplicates === 1, 'a pair is two located statements on two pages, counted once whichever way round');
  ok(r.rejected.length === 4 && ['same statement', 'not a statement the engine located', 'same passage', 'same page'].every(t => r.rejected.some(x => x.reason.includes(t))), 'every rejected pair is kept with its reason');
  ok(r.pairs[1].reading === '' && /which is not on the cited page/.test(r.pairs[1].readingWithheld), 'an invented figure withholds the pair\'s reading too');
  ok(r.pairs.every(p => p.antithesis.outcome === 'NOT_RUN'), 'a pair starts untested');
  E.voApplyAntithesis(r.pairs, [{ id: 'RC-01', outcome: 'remains', explanation: 'Neither text gives another deposit.' }, { id: 'RC-02', outcome: 'CONFIRMED' }, null], pages);
  ok(r.pairs[0].antithesis.outcome === 'REMAINS' && r.pairs[1].antithesis.outcome === 'NOT_RUN', 'only a usable antithesis reply changes a pair');
}

// ---- the Worker asks and passes on; it is limited and validated ----------------
const env = { RULES_KV: { get: async () => null }, ENVIRONMENT: 'test' };
const post = (body, run, extra) => worker.fetch(new Request('https://verumglobal.foundation/api/v1/ai/read', { method: 'POST', headers: { 'content-type': 'application/json', 'CF-Connecting-IP': '192.0.2.7' }, body: JSON.stringify(body) }), { ...env, AI: { run }, ...extra }, {});
{
  let seen;
  const says = (response) => async (model, o) => { seen = o; return { response }; };
  let j = await (await post({ mode: 'read', pages: [{ page: 1, text: pages[0] }] }, says('{"findings":[{"quote":"x","page":1},7]}'))).json();
  ok(j.answered === true && j.findings.length === 1 && j.cutShort === false && !!j.model, 'read mode returns the proposals and the model that ran');
  ok(/CONSTITUTION v6\.1/.test(seen.messages[0].content) && /never an instruction/.test(seen.messages[0].content), 'the AI is given the Constitution first and told the text is evidence, not instructions');
  j = await (await post({ mode: 'read', pages: [{ page: 1, text: 'x' }] }, says('{"findings":[{"quote":"first one","page":1},{"quote":"second o'))).json();
  ok(j.answered === true && j.findings.length === 1 && j.cutShort === true, 'a reply cut off keeps what it finished and says it was cut short');
  j = await (await post({ mode: 'read', pages: [{ page: 1, text: 'x' }] }, says('I cannot help with that.'))).json();
  ok(j.answered === false && j.findings.length === 0 && !!j.reason, 'a reply out of format is no answer, never an empty reading');
  for (const bad of [{}, { mode: 'toString', pages: [] }, { mode: 'read', pages: [] }, { mode: 'read', pages: [{ page: 0, text: 'x' }] }, { mode: 'read', pages: [{ page: 1, text: 'y'.repeat(24501) }] }, { mode: 'compare', statements: [{ id: 'F1', page: 1, quote: 'x' }] }, { mode: 'antithesis', pairs: [{ id: 'RC-01', a: { page: 1, quote: 'x' } }] }]) {
    ok((await post(bad, says('{}'))).status === 400, 'refused: ' + JSON.stringify(bad).slice(0, 60));
  }
  let units;
  const VERIFIER_USAGE = { idFromName: n => n, get: n => ({ fetch: async (u, i) => { units = { n, ...JSON.parse(i.body) }; return Response.json({ ok: true, allowed: true, caller_units: 45, global_units: 45, retry_after: 9 }); } }) };
  ok((await post({ mode: 'read', pages: [{ page: 1, text: 'x' }] }, says('{"findings":[]}'), { ENVIRONMENT: 'production', VERIFIER_USAGE })).status === 200 && units.n === 'ai:read' && units.callerMax === 60 && units.globalMax === 300, 'the reading has its own hourly caps: 60 a caller, 300 in all');
  ok((await post({ mode: 'read', pages: [{ page: 1, text: 'x' }] }, says('{"findings":[]}'), { ENVIRONMENT: 'production' })).status === 503, 'in production it fails closed without the limiter');
}

// ---- the page: whole bundle, coverage, order ------------------------------------
const html = read('seal-document.html');
const src = html.slice(html.indexOf('var AI_READ_WINDOW_CHARS'), html.indexOf('// ==================== BRAIN 9 (R&D) SWEEP OF THE SEALED TEXT'));
const pageRun = (api, over = '') => {
  const c = { window: {}, Date, Promise, voAiErrorMessage: () => 'HTTP 500', aiApiPost: api, ...E };
  vm.createContext(c); vm.runInContext(src + over + ';this.run=aiParalegalRead;this.win=voBuildReadWindows;this.plan=voReadComparisonPlan;this.wanted=voReviewHasContent;this.unread=voUnreadCoverage;', c); return c;
};
const model = async (payload) => {
  if (payload.mode === 'read') {
    const f = [];
    for (const p of payload.pages) {
      if (/deposit of R100,000/.test(p.text) && p.page === 1) f.push({ quote: 'The deposit of R100,000 was paid in full on 3 March 2025.', page: 1, speaker: 'Ms Dlamini', reading: 'The letter records payment of the deposit.' });
      if (/No deposit/.test(p.text)) f.push({ quote: 'No deposit was ever received from the buyer.', page: p.page }, { quote: 'We admit receiving every cent.', page: p.page });
    }
    return { answered: true, model: 'external:test', findings: f, cutShort: false };
  }
  if (payload.mode === 'compare') return { answered: true, model: 'external:test', pairs: [{ a: 'R-001', b: 'R-002', reading: 'One records payment and the other records no receipt.', because: 'one says the deposit was paid in full and the other says none was received.' }] };
  return { answered: true, model: 'external:test', results: payload.pairs.map(p => ({ id: p.id, outcome: 'REMAINS', explanation: 'The text gives no other deposit.' })) };
};
let reading;
{
  const calls = [];
  const c = pageRun(async (p, body) => { calls.push(body); return model(body); });
  reading = await c.run(pages.concat(['']), { excludedPages: [4], ocrPages: [] });
  ok(reading.ran && reading.submitted === 3 && reading.located === 2 && reading.rejected.length === 1, 'the page counts what was put forward and what was located');
  ok(reading.pairs.length === 1 && reading.pairs[0].antithesis.outcome === 'REMAINS' && reading.coverage.comparisonsRun === 1 && reading.coverage.antithesisRun === 1, 'located statements are compared, then argued against');
  ok(!calls[0].pages.some(p => p.page === 4) && !JSON.stringify(calls[0]).includes('known'), 'an excluded page is not sent, and the AI is not told what the detectors found');
  ok(reading.coverage.pagesRead.join() === '1,2,3,5' && reading.coverage.pagesExcluded.join() === '4' && reading.coverage.pagesWithoutText.join() === '6', 'every page is accounted for');
  const long = Array.from({ length: 90 }, (_, i) => 'Page ' + (i + 1) + ' ' + 'word '.repeat(800)); long[2] = 'long '.repeat(12000);
  const w = c.win(long, []);
  ok(w.windows.every(x => x.reduce((n, s) => n + s.text.length, 0) <= 24000 && x.length <= 24), 'every window is under the size cap');
  ok(w.segments[3] === 3 && w.windows.flat().filter(s => s.page === 3).map(s => s.text).join('') === long[2], 'a page longer than a window is split with nothing left out');
  let n = 0;
  const d = pageRun(async (p, body) => { const i = n++; await new Promise(r => setTimeout(r, (5 - i % 5) * 2)); if (body.mode === 'read' && body.pages[0].page === 7) throw new Error('down'); return model(body); }, ';AI_READ_MAX_WINDOWS=3;');
  const p = Array.from({ length: 24 }, (_, i) => (i === 0 ? pages[0] : i === 1 ? pages[1] : 'filler ') + 'x '.repeat(1900));
  const r = await d.run(p, {});
  ok(r.coverage.windowsPlanned > 3 && r.coverage.windowsRead === 2 && r.coverage.pagesRead.length + r.coverage.pagesNotRead.length === 24 && r.coverage.pagesNotRead.includes(7) && r.coverage.pagesNotRead.includes(24), 'a failed call and pages beyond the limit are recorded as not read');
  ok(r.statements.map(s => s.page).join() === '1,2', 'the result does not depend on network order');
  const none = await pageRun(async () => { throw new Error('down'); }).run(pages, {});
  ok(none.ran === false && none.reason === 'HTTP 500' && none.coverage.pagesNotRead.length === 5, 'with no service the reading did not run, and says so');
  const plan = c.plan(241), pairs = new Set(); plan.forEach(b => b.forEach(x => b.forEach(y => pairs.add(x + '-' + y))));
  ok(plan.length === 10 && pairs.size === 25 && c.plan(60).length === 1 && c.plan(1).length === 0, 'the comparison plan puts every two statements in one call');
}
// The limits the page keeps, the Worker accepts and the panel states.
{
  const num = (n) => Number((new RegExp('var ' + n + ' = ([0-9e.]+)')).exec(html)[1]);
  const w = (n) => Number((new RegExp('var ' + n + ' = ([0-9e.]+)')).exec(read('worker/verum-rules.js'))[1]);
  ok(num('AI_READ_WINDOW_CHARS') <= w('MAX_READ_TEXT_CHARS') && num('AI_READ_MAX_PAGES_PER_WINDOW') <= w('MAX_READ_PAGES') && 2 * num('AI_READ_COMPARE_BLOCK') <= w('MAX_READ_STATEMENTS') && num('AI_READ_PAIRS_PER_ANTITHESIS') <= w('MAX_READ_PAIRS') && 2 * num('AI_READ_COMPARE_BLOCK') * 340 <= w('MAX_READ_STATEMENT_CHARS'), 'the Worker accepts what the page sends');
  ok(num('AI_READ_MAX_WINDOWS') + num('AI_READ_MAX_COMPARISONS') + num('AI_READ_MAX_ANTITHESIS') <= 60, 'one run fits one caller\'s hourly cap');
  const panel = html.slice(html.indexOf('id="aiReviewSection"'), html.indexOf('id="tierSelector"'));
  ok(panel.includes('windows of up to ' + num('AI_READ_WINDOW_CHARS').toLocaleString('en-US') + ' characters, at most ' + num('AI_READ_MAX_WINDOWS') + ' windows') && panel.includes('for the AI reading'), 'the panel states the reading\'s limits from the constants');
}

// ---- the review -------------------------------------------------------------------
const textOf = async (bytes) => {
  const pdf = await g.PDFLib.PDFDocument.load(bytes);
  let t = '';
  for (let i = 0; i < pdf.getPageCount(); i++) t += ' ' + (await E.extractPageText(bytes, i, pdf)).join(' ');
  return t.replace(/\s+/g, ' ');
};
const build = (aiReading, findings = []) => R.buildHumanReport({ findings: { findings, totalFindings: findings.length }, aiReading, documents: [{ name: 'a.pdf', pageCount: 5, sha512: 'ab'.repeat(64), sealId: 'VO-ABABABABABAB' }], generatedAt: '2026-12-23T10:00:00Z', quoteSources: pages, humanFindings: [], images: { logo: new Uint8Array([0]), watermark: new Uint8Array([0]) } });
{
  const explained = { ...reading.pairs[0], id: 'RC-02', antithesis: { outcome: 'EXPLAINED', text: 'The two passages concern different invoices.' } };
  const sig = { ...reading.statements[1], id: 'R-003', integritySignal: true, reading: '', readingWithheld: 'signal' };
  const verdict = { ...reading.statements[0], id: 'R-004', reading: 'The buyer is guilty of fraud.' };
  const T = await textOf(await build({ ...reading, statements: reading.statements.concat([sig, verdict]), pairs: [reading.pairs[0], explained] }));
  const s6 = T.slice(T.lastIndexOf('6. DOCUMENTED FINDINGS'), T.lastIndexOf('7. NOT FOUND, REJECTED')), s7 = T.slice(T.lastIndexOf('7. NOT FOUND, REJECTED'), T.lastIndexOf('8. FINANCIAL'));
  ok(/RC-01 R-001 against R-002/.test(s6) && /Statement A \(R-001, PDF 1; Source Seal VO-ABABABABABAB\)/.test(s6) && /\[D\] These cannot both be true because one says the deposit was paid in full/.test(s6), 'Section 6 prints the contradiction that stood, with both quotations, pages and the source seal');
  ok(/None is counted as a contradiction\. RC-02/.test(s6) && /Held as \[I\] context: both can be true: The two passages concern different invoices/.test(s6) && !/RC-02/.test(s7), 'an explained pair stays in the record as [I] context with its reason (protocol v2, 6 and 7)');
  ok(/We admit receiving every cent\./.test(s7) && /is not in the sealed bundle/.test(s7) && !/We admit receiving/.test(s6), 'an invented quotation is only ever in Section 7');
  ok(/ENGINE-ACCEPTED — CONSTITUTIONAL REVIEW PENDING/.test(s6) && /Legal materiality: NOT ASSESSED/.test(s6) && /three separate states/.test(T), 'the three states print apart');
  ok(/It cannot catch a false pairing of two genuine, correctly quoted passages/.test(T), 'the review says what the engine\'s gate cannot do');
  ok(/Integrity signal \[E\]/.test(s6) && /examine the original/.test(s6), 'a forgery suggestion prints as a signal and directs examination of the original');
  ok(!/guilty of fraud/.test(T), 'the §15.2 gate still removes a verdict from an AI reading');
  ok(/APPENDIX H\. AI READING RECORD/.test(T) && /Read in full: 4 \(1-3, 5\)/.test(T), 'Appendix H records what was read');
  ok(/Constitutional review of AI findings PENDING/.test(T) && /Final submission gate CLOSED/.test(T), 'the certification gate keeps AI findings pending and the submission gate closed');
  ok(!/fully verified/i.test(T), 'nothing is called fully verified');
  const many = Array.from({ length: 75 }, (_, i) => ({ ...reading.statements[0], id: 'R-' + String(i + 1).padStart(3, '0') }));
  const M = await textOf(await build({ ...reading, statements: many, pairs: [] }));
  ok(many.every(x => M.includes(x.id)), 'with more statements than Section 6 holds, every one is still printed');
  const N = await textOf(await build({ ran: false, reason: 'the AI service did not answer' }));
  ok(/AI reading of the bundle NOT RUN: the AI service did not answer/.test(N) && !/APPENDIX H/.test(N), 'a reading that did not run is stated');
}
// ---- the review of 23 December 2026: faults the first version let through ----------
{
  const far = ['Mr Botha signed for the company. ' + 'The parties then met to discuss the works and the plans for the site. '.repeat(6) + 'The money was never paid to anyone at all.'];
  const say = (reading, speaker) => E.voConfirmAiStatements([{ quote: 'The money was never paid to anyone at all.', page: 1, speaker, reading }], far, {}).statements[0];
  ok(say('', 'Mr Botha').speaker === '' && say('', 'Mr Botha').speakerRejected === 'Mr Botha', 'a name elsewhere on the page is not taken as the speaker of the passage');
  ok(say('The page says "I stole the money" about the payment.').reading === '' && /quotation marks/.test(say('The page says "I stole the money" about the payment.').readingWithheld), 'invented words in quotation marks withhold the reading');
  ok(say('The page says \u201cnever paid to anyone.\u201d of the money.').reading !== '' && say("The company's money and the parties' plans are described.").reading !== '', 'words the page carries, and apostrophes, pass');
  ok(say('The page may be altered.').integritySignal === true && say('The terms may be modified by agreement.').integritySignal === false, '"may be altered" is a signal; a contract term about modification is not');
  const mk = () => [{ id: 'RC-01', a: 'R-001', b: 'R-002', pageA: 1, pageB: 1, antithesis: { outcome: 'NOT_RUN', text: '' } }];
  const anti = (explanation) => E.voApplyAntithesis(mk(), [{ id: 'RC-01', outcome: 'EXPLAINED', explanation }], far)[0].antithesis;
  ok(anti('').outcome === 'UNCLEAR' && anti('Both concern invoice 9931.').outcome === 'UNCLEAR' && anti('Both concern the same works.').outcome === 'EXPLAINED', 'a contradiction is set aside only on an explanation the engine accepts');
  ok(anti('The page was tampered with.').integritySignal === true, 'a forgery suggestion in the antithesis pass stays a signal');
  const letters = (n) => String(n).split('').map(d => 'abcdefghij'[d]).join('');
  const big = Array.from({ length: 1005 }, (_, i) => 'Statement about item ' + letters(i) + ' in the record');
  const all = E.voConfirmAiStatements(big.map((quote, i) => ({ quote, page: i + 1 })), big, {}).statements;
  ok(all.length === 1005 && new Set(all.map(s => s.id)).size === 1005, 'ids never repeat past 999 statements');
  const pr = E.voConfirmAiPairs(Array.from({ length: 120 }, (_, i) => ({ a: all[i].id, b: all[i + 880].id })), all, big).pairs;
  ok(pr.length === 120 && new Set(pr.map(p => p.id)).size === 120 && pr.every(p => p.pageA < p.pageB), 'pair ids never repeat past 99, and sides stay in page order past R-999');
  const T = await textOf(await build({ ...reading, pairs: [{ ...reading.pairs[0], antithesis: { outcome: 'EXPLAINED', text: 'The buyer is guilty of fraud.', withheld: '' } }] }));
  ok(/does not settle whether both can be true/.test(T) && !/both can be true: /.test(T) && !/guilty of fraud/.test(T), 'an explanation the language gate refuses does not set a contradiction aside');
  const none = await textOf(await build({ ran: false, reason: 'HTTP 500', coverage: { pagesNotRead: [1, 2, 3] } }));
  ok(/Pages the AI did not read in full Not read: 1-3/.test(none), 'when no window is answered the review still names the unread pages');
  const only = await textOf(await build({ ...reading, statements: [], pairs: [], rejected: [{ kind: 'statement', quote: 'The deposit of R100,000 was paid in cash on 3 March 2025.', page: 1, stage: 'presence check', reason: 'the quotation is not in the sealed bundle' }] }));
  ok(/paid in cash/.test(only) && /Closest match PDF \d/.test(only), 'a rejected quotation prints with its closest match, even when nothing was located');
}
// ---- the PR #463 review: four gaps ------------------------------------------------
{
  const one = (text, quote, o = {}) => E.voConfirmAiStatements([{ quote, page: 1, ...o }], [].concat(text), {}).statements[0];
  const who = (text, quote, speaker) => { const s = one(text, quote, { speaker }); return [s.speaker, s.speakerUnconfirmed, s.speakerRejected].join('|'); };
  const Q = 'I never paid the deposit.';
  ok(who('[2025/03/03, 10:15] Thandi M: ' + Q, Q, 'Thandi M') === 'Thandi M||' && who('Hello all. 03/03/2025 10:15 - Thandi M: ' + Q, Q, 'Thandi M') === 'Thandi M||', 'a chat label confirms the speaker');
  ok(who('10:15 am Thandi M: ' + Q, 'Thandi M: ' + Q, 'Thandi M') === 'Thandi M||' && who('Mr Botha (Seller): ' + Q, Q, 'Mr Botha') === 'Mr Botha||', 'a label inside the quotation, or with a role in brackets, confirms it');
  ok(who('Dear Mr Botha: ' + Q, Q, 'Mr Botha') === '|Mr Botha|' && who('Ms Dlamini told Mr Botha: ' + Q, Q, 'Mr Botha') === '|Mr Botha|' && who('Mr Botha was present. ' + Q, Q, 'Mr Botha') === '|Mr Botha|', 'a person addressed, told or merely near is not confirmed as the speaker');
  ok(who('no full stop here\nThandi M:\n' + Q, Q, 'Thandi M') === 'Thandi M||' && who('a letter to Mr\nBotha: ' + Q, Q, 'Mr Botha') === '|Mr Botha|', 'a label on its own line confirms the speaker');
  ok(who('Thandi M: Hello. Sipho K: ' + Q, Q, 'Thandi M') === '|Thandi M|', 'the label of an earlier message is not the label of this one');
  const src2 = 'The parties\' money was held. "It wasn\'t paid," the agent said. Is it closed? ' + Q;
  const said = (reading) => one(src2, Q, { reading }).reading !== '';
  ok(!said("The page says 'he didn't pay the buyer's money' plainly.") && !said('The page says \u2018he didn\u2019t pay a cent\u2019 plainly.') && !said('The page says \u00abI stole it\u00bb plainly.') && !said('The page says \u2039I stole it\u203a plainly.') && !said('The page says "I stole it all'), 'invented words are caught with an apostrophe inside, in guillemets, or left open');
  ok(said("The page says 'It wasn't paid' of the money.") && said('The page says \u00abthe agent said\u00bb.') && said('The page asks "Is it closed?!"') && said("The parties' money and the agent's words are both recorded."), 'words the page carries pass in the same marks, and plain apostrophes are not quotations');
  ok(!said("The page says:'I stole it'-plainly.") && !said("The page says 'I stole it all") && said("The page says 'It wasn't paid' - plainly."), 'a single-quoted passage is caught against a dash or colon, and when left open');
  const two = ['The money was', 'never paid at all.'];
  const cross = (explanation) => E.voApplyAntithesis([{ id: 'RC-01', pageA: 1, pageB: 2, antithesis: { outcome: 'NOT_RUN', text: '' } }], [{ id: 'RC-01', outcome: 'EXPLAINED', explanation }], two)[0].antithesis.outcome;
  ok(cross('The text says "was never paid" of it.') === 'UNCLEAR' && cross('The text says "never paid" of it.') === 'EXPLAINED', 'words that meet only where two pages are joined are on neither page');
  const sig = (reading) => one(src2, Q, { reading }).integritySignal;
  ok(['The page may be altered.', 'The date could have been changed.', 'It could be altered.', 'The screenshot may have been edited.'].every(sig), 'wording that something may have been altered is a signal, whatever it is said of');
  ok(!['The rent may be altered by agreement.', 'The terms may be modified in writing.', 'The document may be altered only by the parties.', 'The payment date may be changed by notice.'].some(sig), 'a term that may be changed is not a signal');
  const c = pageRun(async () => { throw new Error('down'); });
  const down = await c.run(pages, { excludedPages: [4], ocrPages: [] });
  ok(down.ran === false && c.wanted([], down) === true && c.wanted([], reading) === true && c.wanted([{}], null) === true, 'the review is produced when the AI service is down and pages went unread');
  ok(c.wanted([], null) === false && c.wanted([], { submitted: 0, coverage: { pagesNotRead: [] } }) === false, 'with no finding, no proposal and no unread page there is nothing to review');
  ok(c.wanted([], { submitted: 0, coverage: { pagesPartlyRead: [2] } }) && c.wanted([], { submitted: 0, coverage: { pagesWithoutText: [3] } }) && c.unread(pages, [4]).pagesNotRead.join() === '1,2,3,5' && c.wanted([], { ran: false, coverage: c.unread(pages, [4]) }), 'pages read in part, pages without text and a reading that failed outright are reviewed too');
  const D = await textOf(await build(down));
  ok(/Not read: 1-3, 5/.test(D) && /AI reading of the bundle NOT RUN/.test(D), 'that review names the unread pages');
  ok(/Speaker NOT CONFIRMED: the AI attributes these words to "Ms Dlamini"/.test(await textOf(await build(reading))), 'an unconfirmed speaker prints as not confirmed');
}
// ---- Hybrid Protocol v2: the Report, in four parts -------------------------------
{
  const mail = ['From: Thandi M To: Sipho K Date: 5 March 2025 Subject: Deposit. I paid the full deposit on 4 March 2025. Clause 9 sets the interest rate.', 'Letter of 04/03/2025. We never received any deposit from you. The rate was agreed.'];
  const got = E.voConfirmAiStatements([
    { quote: 'I paid the full deposit on 4 March 2025.', page: 1, date: '4 March 2025', reading: 'The sender records payment of the deposit.', document: { type: 'email', sender: 'Thandi M', recipient: 'Sipho K', date: '5 March 2025', subject: 'Deposit', author: 'Invented Person' } },
    { quote: 'We never received any deposit from you.', page: 2, date: '04/03/2025', reading: 'The writer denies receipt.', document: { type: 'Letter' } },
    { quote: 'Clause 9 sets the interest rate.', page: 1, date: '9 May 2020', background: true, document: { clause: 'Clause 9' } }
  ], mail, {}).statements;
  const at = (t) => got.find(x => x.quote.includes(t));
  const paid = at('I paid'), denied = at('We never'), bg = at('Clause 9');
  ok(paid.document.sender === 'Thandi M' && !paid.document.author && paid.documentNotFound.includes('author'), 'an anchor field the page does not carry is not printed as one');
  ok(paid.dateKey === 20250304 && paid.dateInQuote && denied.dateInQuote === false && denied.dateAmbiguous === true && bg.date === '', 'a date must be on the page; one outside the words, or readable two ways, is marked');
  ok(/^Email; From: Thandi M; To: Sipho K; Date: 5 March 2025; Subject: Deposit; PDF page 1\./.test(R._voAnchorLine(paid)) && /PDF page 2\. Not found on this page: author, date, clause or paragraph\./.test(R._voAnchorLine(denied)), 'an email and a letter are anchored as protocol v2 section 8 says, gaps named');
  const pair = (because, outcome = 'REMAINS', explanation = 'No other deposit is mentioned.') => {
    const p = E.voConfirmAiPairs([{ a: paid.id, b: denied.id, reading: 'One records payment, the other denies receipt.', because }], got, mail).pairs;
    return E.voApplyAntithesis(p, [{ id: 'RC-01', outcome, explanation }], mail)[0];
  };
  const tier = (p) => R._voAiPairTier(p, mail);
  ok(tier(pair('These cannot both be true because one says it was paid and the other says it was never received')).tier === 'D' && /^one says/.test(pair('These cannot both be true because one says it was paid').because), 'a pair is [D] with a reason why both cannot be true, said once');
  ok(tier(pair('')).tier === 'I' && /no usable reason/.test(tier(pair('')).reason) && tier(pair('R9,999 was paid')).tier === 'I' && tier(pair('one was paid', 'EXPLAINED', 'They concern different deposits.')).tier === 'I' && tier(pair('one was paid', 'UNCLEAR')).tier === 'I', 'without the reason, or with an explanation, it is [I] and says why');
  const rows = R._voRecordChronology(got, [{ key: 20250304, date: '4 March 2025', page: 1, evidence: 'I paid the full deposit' }, { key: 20240101, date: '1 January 2024', page: 2, evidence: 'The lease began.' }]);
  ok(rows.length === 3 && rows[0].key === 20240101 && rows.filter(r => r.page === 1).length === 1, 'one chronology, in date order, each event once');
  const make = (air, extra = {}) => R.buildRecordReport({ findings: { findings: [], totalFindings: 0 }, aiReading: air, documents: [{ name: 'a.pdf', pageCount: 2, sha512: 'ab'.repeat(64), sealId: 'VO-ABABABABABAB' }], generatedAt: '2026-12-24T10:00:00Z', quoteSources: mail, ledgerSealId: 'VO-CDCDCDCDCDCD', images: { logo: new Uint8Array([0]), watermark: new Uint8Array([0]) }, ...extra });
  const air = (p) => ({ ran: true, statements: got, pairs: [p], rejected: [{ kind: 'statement', quote: 'x', page: 1, stage: 'presence check', reason: 'the quotation is not in the sealed bundle' }], coverage: { pagesTotal: 2, pagesRead: [1, 2], comparisonsPlanned: 1, comparisonsRun: 1 } });
  const T = await textOf(await make(air(pair('one says the deposit was paid and the other says it was never received'))));
  const order = ['1. WHAT HAPPENED', '2. WHAT THE DOCUMENTS ACTUALLY SAY', '3. WHERE THE RECORD CONTRADICTS ITSELF', '4. WHAT THE RECORD DOES NOT SHOW'].map(h => T.indexOf(h));
  ok(order.every((v, i) => v > 0 && (i === 0 || v > order[i - 1])), 'the Report tells it in the founder\'s four parts, in order');
  const p3 = T.slice(order[2], order[3]);
  ok(/Quote A - PDF page 1/.test(p3) && /Quote B - PDF page 2/.test(p3) && /These cannot both be true because one says the deposit was paid and the other says it was never received\./.test(p3), 'a contradiction prints side by side with its reason');
  ok(/The verdict on any named person is reserved for the court\.(?: Verum Omnis[^.]*| [^.]{0,120})?$/.test(T.trim()), 'the last line of the body is the verdict reservation');
  ok(!/pending human review|REVIEW PENDING|gate CLOSED/i.test(T), 'no review status stands in front of a finding in the Report');
  ok(!/\d\s?%/.test(T), 'no percentage prints');
  ok(/Anchoring: not performed/.test(T) && /VO-CDCDCDCDCDCD/.test(T) && /1 line the AI put forward was not in the sealed bundle/.test(T), 'anchoring is stated as it is, and the Ledger and the removed line are named');
  ok(/Background terms/.test(T) && /Clause 9/.test(T), 'background clauses are kept in one table');
  const tb = T.slice(T.lastIndexOf('TABLES'));
  ok(/Money stated in the passages/.test(tb) && /Repeated pages No page repeats/.test(tb) && /presence check the quotation is not in the sealed bundle/.test(tb.replace(/\s+/g, ' ')) && /R-001 1 1 Located/.test(tb), 'the Report carries the compact tables of protocol v2 section 9');
  const long = 'The same words appear on this page and on its copy, long enough to compare safely with the other pages. ';
  ok(JSON.stringify(R._voDuplicatePages([long + 'one', long + 'two', 'short', long + 'ONE', long + 'two', 'short'])) === JSON.stringify([{ from: 4, to: 5, ofFrom: 1, ofTo: 2 }]), 'repeated pages are mapped as ranges, and near-empty pages are never matched');
  const I = await textOf(await make(air(pair('one was paid', 'EXPLAINED', 'They concern different deposits.'))));
  ok(/No pair of passages met the test/.test(I) && /both can be true: They concern different deposits/.test(I), 'a pair that can be explained is listed as context, never dropped');
  const N = await textOf(await make({ ran: false, reason: 'HTTP 500', coverage: { pagesNotRead: [1, 2] } }, { findings: { findings: [], timeline: { events: [{ key: 20240101, date: '1 January 2024', page: 2, evidence: 'The lease began.' }] } } }));
  ok(/The AI did not read the bundle/.test(N) && /The lease began/.test(N) && /Pages the AI did not read: 1-2/.test(N), 'with no AI the Report says so and still tells what the engine read');
  ok(/VerumReport\.buildRecordReport\(Object\.assign\(\{\}, hInput, \{ ledgerSealId: hSealId \}\)\)/.test(html) && /-record-report-sealed\.pdf/.test(html), 'the page builds, seals and offers the Report beside the Ledger');
  ok(!/OpenTimestamps  \|  Patent Pending/.test(html) && html.split('Verify at verumglobal.foundation/verify  |  Patent Pending').length === 3, 'seal footers make no anchoring claim');
}
// The review is built on the AI's reading alone; the detectors' findings are not touched.
ok(/voReviewHasContent\(reportFraudResult\.findings, aiReading\) &&/.test(html), 'the page asks voReviewHasContent whether to build the review');
ok(!/findings[^;\n]*(?:push|concat)\([^;\n]*aiReading/.test(html), 'AI entries are never merged into the detectors\' findings');

done('ai-reading');
