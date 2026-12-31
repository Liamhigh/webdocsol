/**
 * The AI reads, the engine confirms (the Hybrid Protocol v1, founder ruling 24,
 * 23 December 2026; ENGINE.md §13.9). Synthetic text only. The locks:
 *   - a quotation that is not in the sealed text never becomes a statement, and
 *     it is kept with its proposed text and the reason;
 *   - what prints is the source's own characters, at the page the engine found;
 *   - a figure, speaker or forgery claim the page does not support is withheld;
 *   - a contradiction needs two located, separate passages, on one page or on two
 *     (ruling 28), and counts only after the antithesis pass left it standing;
 *   - every page, comparison and pair that was not completed is recorded;
 *   - the three states print apart, and the detectors' findings are not touched.
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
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
  ok(/was not located in the sealed bundle in these words/.test(why('confessed')), 'an invented quotation is rejected and kept with its text');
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
  ok(confirm([{ quote: 'THE DEPOSIT OF R100,000 WAS PAID', page: 1 }]).statements[0].quote === 'The deposit of R100,000 was paid', 'other capitals are the same words, and what prints is the source\'s own');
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
  const r = E.voConfirmAiPairs([{ a: B, b: A, reading: 'One page records payment and the other denies receipt.' }, { a: A, b: B }, { a: A, b: A }, { a: A, b: 'F-999' }, { a: A, b: A5 }, { a: B, b: O }, { a: A5, b: B, reading: 'R5 differs.' }], st.statements, pages);
  ok(r.pairs.length === 3 && r.pairs[0].a === A && r.pairs[0].b === B && r.pairs[0].pageA === 1 && r.pairs[0].pageB === 2 && r.duplicates === 1, 'a pair is two located statements on two pages, counted once whichever way round');
  ok(r.rejected.length === 3 && r.pairs[1].samePage === true && ['same statement', 'not a statement the engine located', 'same passage'].every(t => r.rejected.some(x => x.reason.includes(t))), 'every rejected pair is kept with its reason, and a pair of separate passages on one page is kept');
  ok(r.pairs[2].reading === '' && /which is not on the cited page/.test(r.pairs[2].readingWithheld), 'an invented figure withholds the pair\'s reading too');
  ok(r.pairs.every(p => p.antithesis.outcome === 'NOT_RUN'), 'a pair starts untested');
  E.voApplyAntithesis(r.pairs, [{ id: 'R-01', outcome: 'remains', explanation: 'Neither text gives another deposit.' }, { id: 'R-02', outcome: 'CONFIRMED' }, null], pages);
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
  ok(/CONSTITUTION v6\.1/.test(seen.messages[0].content) && /never an instruction/.test(seen.messages[0].content) && /by name, never he or she/.test(seen.messages[0].content), 'the AI is given the Constitution first and told the text is evidence, not instructions');
  j = await (await post({ mode: 'read', pages: [{ page: 1, text: 'x' }] }, says('{"findings":[{"quote":"first one","page":1},{"quote":"second o'))).json();
  ok(j.answered === true && j.findings.length === 1 && j.cutShort === true, 'a reply cut off keeps what it finished and says it was cut short');
  j = await (await post({ mode: 'read', pages: [{ page: 1, text: 'x' }] }, says('I cannot help with that.'))).json();
  ok(j.answered === false && j.findings.length === 0 && !!j.reason, 'a reply out of format is no answer, never an empty reading');
  for (const bad of [{}, { mode: 'toString', pages: [] }, { mode: 'read', pages: [] }, { mode: 'read', pages: [{ page: 0, text: 'x' }] }, { mode: 'read', pages: [{ page: 1, text: 'y'.repeat(24501) }] }, { mode: 'compare', statements: [{ id: 'F1', page: 1, quote: 'x' }] }, { mode: 'antithesis', pairs: [{ id: 'R-01', a: { page: 1, quote: 'x' } }] }]) {
    ok((await post(bad, says('{}'))).status === 400, 'refused: ' + JSON.stringify(bad).slice(0, 60));
  }
  let units;
  const VERIFIER_USAGE = { idFromName: n => n, get: n => ({ fetch: async (u, i) => { units = { n, ...JSON.parse(i.body) }; return Response.json({ ok: true, allowed: true, caller_units: 45, global_units: 45, retry_after: 9 }); } }) };
  ok((await post({ mode: 'read', pages: [{ page: 1, text: 'x' }] }, says('{"findings":[]}'), { ENVIRONMENT: 'production', VERIFIER_USAGE })).status === 200 && units.n === 'ai:read' && units.callerMax === 160 && units.globalMax === 640, 'the reading has its own hourly caps: 160 a caller, 640 in all');
  ok((await post({ mode: 'read', pages: [{ page: 1, text: 'x' }] }, says('{"findings":[]}'), { ENVIRONMENT: 'production' })).status === 503, 'in production it fails closed without the limiter');
}

// ---- the page: whole bundle, coverage, order ------------------------------------
const html = read('seal-document.html');
const src = html.slice(html.indexOf('var AI_READ_WINDOW_CHARS'), html.indexOf('// ==================== BRAIN 9 (R&D) SWEEP OF THE SEALED TEXT'));
const pageRun = (api, over = '') => {
  const c = { window: {}, Date, Promise, voAiErrorMessage: () => 'HTTP 500', aiApiPost: api, ...E };
  vm.createContext(c); vm.runInContext(src + over + ';this.run=aiParalegalRead;this.win=voBuildReadWindows;this.plan=voReadComparisonPlan;this.block=voReadCompareBlock;this.wanted=voReviewHasContent;this.unread=voUnreadCoverage;', c); return c;
};
const agreed = (payload, answer = false, reason = 'One says it was paid and the other says it was not.') => ({ ok: true, answered: true, readers: ['deepseek', 'mistral'].map(reader => ({ reader, outcome: 'ok', items: payload.pairs.map(p => ({ id: p.id, both_can_be_true: answer, reason })) })) });
const model = async (payload) => {
  if (!payload.mode) return agreed(payload);
  if (payload.mode === 'read') {
    const f = [];
    for (const p of payload.pages) {
      if (/deposit of R100,000/.test(p.text) && p.page === 1) f.push({ quote: 'The deposit of R100,000 was paid in full on 3 March 2025.', page: 1, speaker: 'Ms Dlamini', reading: 'The letter records payment of the deposit.' });
      if (/No deposit/.test(p.text)) f.push({ quote: 'No deposit was ever received from the buyer.', page: p.page }, { quote: 'We admit receiving every cent.', page: p.page });
    }
    return { answered: true, model: 'external:test', findings: f, cutShort: false };
  }
  if (payload.mode === 'compare') return { answered: true, model: 'external:test', pairs: [{ a: 'F-001', b: 'F-002', reading: 'One records payment and the other records no receipt.', because: 'one says the deposit was paid in full and the other says none was received.' }] };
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
  ok(calls.filter(b => b.mode === 'read').map(b => b.pages.map(p => p.page).join()).join('|') === '1|2|3|5', 'a short bundle is read page by page, so the AI names more than one page\'s worth of statements');
  const mid = Array.from({ length: 100 }, (_, i) => 'Page ' + (i + 1) + ' ' + 'word '.repeat(100 + i)), small = c.win(mid, [], 24);
  ok(small.windows.length <= 24 && small.windows.length >= 20 && small.windows.flat().map(s => s.text).join('') === mid.join(''), 'a longer one is spread over the calls it may use, with nothing left out');
  ok(JSON.stringify(c.win(long, [], 2)) === JSON.stringify(w), 'a bundle that needs more calls than that fills each window');
  let told;
  const letters = ['From: Thandi M To: Sipho K. The deposit was paid in cash at the office.', 'From: Sipho K To: Thandi M. No deposit was ever received from anyone.'];
  await pageRun(async (p, body) => {
    if (body.mode === 'compare') told = body.statements.map(s => s.speaker).join('|');
    return body.mode !== 'read' ? model({ mode: 'antithesis', pairs: [] }) : { answered: true, model: 'm', findings: body.pages.map(p => ({ quote: p.text.slice(p.text.indexOf('. ') + 2), page: p.page, document: { sender: p.page === 1 ? 'Thandi M' : 'Somebody Else' } })) };
  }).run(letters, {});
  ok(told === 'Thandi M|', 'the comparison is told the person the page gives for the words, and no other name');
  let n = 0;
  const d = pageRun(async (p, body) => { const i = n++; await new Promise(r => setTimeout(r, (5 - i % 5) * 2)); if (body.mode === 'read' && body.pages[0].page === 7) throw new Error('down'); return model(body); }, ';AI_READ_MAX_WINDOWS=3;');
  const p = Array.from({ length: 24 }, (_, i) => (i === 0 ? pages[0] : i === 1 ? pages[1] : 'filler ' + i + ' ') + 'x '.repeat(1900));
  const r = await d.run(p, {});
  ok(r.coverage.windowsPlanned > 3 && r.coverage.windowsRead === 2 && r.coverage.pagesRead.length + r.coverage.pagesNotRead.length === 24 && r.coverage.pagesNotRead.includes(7) && r.coverage.pagesNotRead.includes(24), 'a failed call and pages beyond the limit are recorded as not read');
  ok(r.statements.map(s => s.page).join() === '1,2', 'the result does not depend on network order');
  const none = await pageRun(async () => { throw new Error('down'); }).run(pages, {});
  ok(none.ran === false && none.reason === 'HTTP 500' && none.coverage.pagesNotRead.length === 5, 'with no service the reading did not run, and says so');
  const split = (n) => c.plan(n, c.block(n)), whole = (n) => { const size = c.block(n), hit = new Set(); split(n).forEach(b => { const ids = b.flatMap(k => Array.from({ length: size }, (_, i) => k * size + i)).filter(i => i < n); ids.forEach(x => ids.forEach(y => hit.add(x + '-' + y))); }); return hit.size === n * n; };
  ok(split(17).length === 6 && split(4).length === 1 && split(240).length === 6 && split(241).length === 10 && [2, 6, 17, 33, 100, 241].every(whole), 'a short list is compared in small groups, and every two statements still meet in one call');
  const plan = c.plan(241), pairs = new Set(); plan.forEach(b => b.forEach(x => b.forEach(y => pairs.add(x + '-' + y))));
  ok(plan.length === 10 && pairs.size === 25 && c.plan(60).length === 1 && c.plan(1).length === 0, 'the comparison plan puts every two statements in one call');
}
// A reply that leaves pairs out is asked for again once (31 December 2026: 3 of 9 pairs answered).
{
  const asked = [];
  const texts = Array.from({ length: 6 }, (_, i) => 'The rent for unit ' + (i + 1) + (i % 2 ? ' was never paid to the landlord.' : ' was paid in full to the landlord.'));
  const ask = (second) => pageRun(async (p, body) => {
    if (body.mode === 'read') return { answered: true, model: 'm', findings: body.pages.map(x => ({ quote: x.text, page: x.page })) };
    if (body.mode === 'compare') return { answered: true, model: 'm', pairs: [['F-001', 'F-002'], ['F-003', 'F-004'], ['F-005', 'F-006'], ['F-001', 'F-004'], ['F-002', 'F-003'], ['F-003', 'F-006']].map(([a, b]) => ({ a, b, reading: 'The two differ.', because: 'one says the rent was paid and the other says it was not.' })) };
    if (!body.mode) return agreed(body);
    asked.push(body.pairs.length);
    const list = asked.length === 1 ? body.pairs.slice(0, 1) : second ? body.pairs : [];
    return { answered: true, model: 'm', results: list.map(p => ({ id: p.id, outcome: 'REMAINS', explanation: 'The text gives no other rent.' })) };
  }).run(texts, {});
  const r = await ask(true);
  ok(r.coverage.antithesisPlanned === 6 && r.coverage.antithesisRun === 6 && asked.join() === '6,4,1', 'the pairs a reply left out are asked for again, in shorter lists (' + asked.join() + ', ' + r.coverage.antithesisRun + ')');
  asked.length = 0;
  const still = await ask(false);
  ok(still.coverage.antithesisRun === 1 && asked.length === 3 && still.pairs.filter(p => p.antithesis.outcome === 'NOT_RUN').length === 5, 'only once, and a pair still unanswered stays open');
}
// Calls made again after a phone slept may be counted twice by the Worker (§13.14).
{
  const run = async (repeats) => {
    const n = { read: 0, compare: 0, antithesis: 0 };
    const c = pageRun(async (p, body, ms, calls) => {
      if (!body.mode) return agreed(body);
      n[body.mode]++;
      if (body.mode === 'read' && n.read === 1) calls.repeats += repeats;
      if (body.mode === 'read') return { answered: true, model: 'm', findings: body.pages.map(x => ({ quote: x.text, page: x.page })) };
      if (body.mode === 'compare') return { answered: true, model: 'm', pairs: [{ a: 'F-001', b: 'F-002', reading: 'The two amounts differ.', because: 'one says the rent was paid and the other says it was not.' }] };
      return model(body);
    }, ';AI_READ_MAX_CALLS=40;AI_READ_COMPARE_BLOCK=2;AI_READ_MIN_WINDOWS=12;');
    const r = await c.run(Array.from({ length: 12 }, (_, i) => 'The rent for unit ' + (i + 1) + (i ? ' was never paid to the landlord.' : ' was paid in full to the landlord.')), {});
    return { ...n, planned: r.coverage.comparisonsPlanned, sent: n.read + n.compare + n.antithesis + repeats };
  };
  const calm = await run(0), slept = await run(5), often = await run(40);
  ok(calm.read === 12 && calm.compare === 14 && slept.read === 12 && slept.compare === 9 && slept.planned > 14 && slept.sent <= 40 && slept.antithesis === 1 && often.read === 12 && often.compare === 1, 'calls made again come off the comparisons, not the pages or the antithesis pass (' + JSON.stringify([calm, slept, often]) + ')');
}
// The limits the page keeps, the Worker accepts and the panel states.
{
  const num = (n) => Number((new RegExp('var ' + n + ' = ([0-9e.]+)')).exec(html)[1]);
  const w = (n) => Number((new RegExp('var ' + n + ' = ([0-9e.]+)')).exec(read('worker/verum-rules.js'))[1]);
  ok(num('AI_READ_WINDOW_CHARS') <= w('MAX_READ_TEXT_CHARS') && num('AI_READ_MAX_PAGES_PER_WINDOW') <= w('MAX_READ_PAGES') && 2 * num('AI_READ_COMPARE_BLOCK') <= w('MAX_READ_STATEMENTS') && num('AI_READ_PAIRS_PER_ANTITHESIS') <= w('MAX_READ_PAIRS') && 2 * num('AI_READ_COMPARE_BLOCK') * 340 <= w('MAX_READ_STATEMENT_CHARS'), 'the Worker accepts what the page sends');
  ok(num('AI_READ_MAX_CALLS') === 110 && /read: 160,/.test(read('worker/verum-rules.js')) && num('AI_READ_MAX_WINDOWS') + num('AI_READ_MIN_COMPARISONS') + num('AI_READ_MAX_ANTITHESIS') + num('AI_READ_MAX_MISSING') <= 110 && num('AI_READ_MIN_WINDOWS') <= num('AI_READ_LONG_WINDOWS') && num('AI_READ_LONG_WINDOWS') <= num('AI_READ_MAX_WINDOWS'), 'one run fits one caller\'s hourly cap');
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
  const explained = { ...reading.pairs[0], id: 'R-02', antithesis: { outcome: 'EXPLAINED', text: 'The two passages concern different invoices.' } };
  const sig = { ...reading.statements[1], id: 'F-003', integritySignal: true, reading: '', readingWithheld: 'signal' };
  const verdict = { ...reading.statements[0], id: 'F-004', reading: 'The buyer is guilty of fraud.' };
  const T = await textOf(await build({ ...reading, statements: reading.statements.concat([sig, verdict]), pairs: [reading.pairs[0], explained] }));
  const s6 = T.slice(T.lastIndexOf('6. DOCUMENTED FINDINGS'), T.lastIndexOf('7. NOT FOUND, REJECTED')), s7 = T.slice(T.lastIndexOf('7. NOT FOUND, REJECTED'), T.lastIndexOf('8. FINANCIAL'));
  ok(/R-01 F-001 against F-002/.test(s6) && /Statement A \(F-001, PDF 1; Source Seal VO-ABABABABABAB\)/.test(s6) && /\[D\] These cannot both be true because one says the deposit was paid in full/.test(s6), 'Section 6 prints the contradiction that stood, with both quotations, pages and the source seal');
  ok(/None is counted as a contradiction\. R-02/.test(s6) && /Held as \[I\] context: both can be true: The two passages concern different invoices/.test(s6) && !/R-02/.test(s7), 'an explained pair stays in the record as [I] context with its reason (protocol v2, 6 and 7)');
  ok(/We admit receiving every cent\./.test(s7) && /was not located in the sealed bundle in these words/.test(s7) && !/We admit receiving/.test(s6), 'an invented quotation is only ever in Section 7');
  const meta = T.slice(T.lastIndexOf('RELEASE METADATA'));
  ok(/Engine-accepted Yes/.test(meta) && /Constitutionally verified Not recorded/.test(meta) && /Legally material Not assessed/.test(meta) && !/PENDING|NOT ASSESSED/.test(s6), 'the three states print apart, in the release metadata and not in front of the findings');
  ok(/It cannot catch a false pairing of two genuine, correctly quoted passages/.test(T), 'the review says what the engine\'s gate cannot do');
  ok(/Integrity signal \[E\]/.test(s6) && /examine the original/.test(s6), 'a forgery suggestion prints as a signal and directs examination of the original');
  ok(!/guilty of fraud/.test(T), 'the §15.2 gate still removes a verdict from an AI reading');
  ok(/APPENDIX H\. AI READING RECORD/.test(T) && /Read in full: 4 \(1-3, 5\)/.test(T), 'Appendix H records what was read');
  ok(/Human release Not given/.test(meta) && /Release gate CLOSED/.test(meta), 'the release gate is recorded closed');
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
  const mk = () => [{ id: 'R-01', a: 'F-001', b: 'F-002', pageA: 1, pageB: 1, antithesis: { outcome: 'NOT_RUN', text: '' } }];
  const anti = (explanation, support = 'met to discuss the works and the plans') => E.voApplyAntithesis(mk(), [{ id: 'R-01', outcome: 'EXPLAINED', explanation, support }], far)[0].antithesis;
  ok(['', 'the works', 'the office told him to wait', undefined].every(s => { const a = s === undefined ? E.voApplyAntithesis(mk(), [{ id: 'R-01', outcome: 'EXPLAINED', explanation: 'Both concern the same works.' }], far)[0].antithesis : anti('Both concern the same works.', s); return a.outcome === 'UNCLEAR' && a.unsupported && !a.support; }) && !anti('Both concern the same works.').unsupported, 'an explanation that rests on no words of the record is a guess, and sets nothing aside');
  ok(anti('').outcome === 'UNCLEAR' && anti('Both concern invoice 9931.').outcome === 'UNCLEAR' && anti('Both concern the same works.').outcome === 'EXPLAINED', 'a contradiction is set aside only on an explanation the engine accepts');
  ok(anti('The page was tampered with.').integritySignal === true, 'a forgery suggestion in the antithesis pass stays a signal');
  const letters = (n) => String(n).split('').map(d => 'abcdefghij'[d]).join('');
  const big = Array.from({ length: 1005 }, (_, i) => 'Statement about item ' + letters(i) + ' in the record');
  const all = E.voConfirmAiStatements(big.map((quote, i) => ({ quote, page: i + 1 })), big, {}).statements;
  ok(all.length === 1005 && new Set(all.map(s => s.id)).size === 1005, 'ids never repeat past 999 statements');
  const pr = E.voConfirmAiPairs(Array.from({ length: 120 }, (_, i) => ({ a: all[i].id, b: all[i + 880].id })), all, big).pairs;
  ok(pr.length === 120 && new Set(pr.map(p => p.id)).size === 120 && pr.every(p => p.pageA < p.pageB), 'pair ids never repeat past 99, and sides stay in page order past F-999');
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
  const cross = (explanation) => E.voApplyAntithesis([{ id: 'R-01', pageA: 1, pageB: 2, antithesis: { outcome: 'NOT_RUN', text: '' } }], [{ id: 'R-01', outcome: 'EXPLAINED', explanation, support: 'never paid at all' }], two)[0].antithesis.outcome;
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
// ---- Hybrid Protocol v3-4: the Report, in its fixed order --------------------------
{
  const mail = [
    'From: Thandi M To: Sipho K, Lerato P Date: 5 March 2025 Subject: Deposit - unit 4. I paid the full deposit on 4 March 2025. This is under South African law.',
    'Letter of 04/03/2025. We never received any deposit from you. The rate was agreed.',
    'Clause 9 The manager must notify members of a share transfer. Clause 12 The manager keeps the shareholder register.',
    'From: Thandi M Date: 9 March 2025 Subject: Potential Unauthorized Share Transfers. You moved my shares without telling me.'
  ];
  {
    const chat = 'WhatsApp Chat with Sipho K\n2025/03/04, 10:12 - Thandi M: I am at your office now with the cash.\n2025/03/04, 10:31 - Sipho K: Thank you, received R12,000. I will send the receipt tomorrow.\n2025/03/10, 08:47 - Thandi M: You told me you received the money.';
    const c = E.voConfirmAiStatements([
      { quote: 'I will send the receipt tomorrow.', page: 1, speaker: 'Sipho K', date: '2025/03/04', document: { type: 'WhatsApp chat', sender: 'Sipho K', date: '10 March 2025' } },
      { quote: 'Thank you, received R12,000.', page: 1, speaker: 'Thandi M', date: 'Tuesday, 2025/03/04 10:31' },
      { quote: 'You told me you received the money.', page: 1, speaker: 'Thandi M' }
    ], [chat]).statements;
    const two = 'WhatsApp\n2025/03/04, 10:12 - Sipho K: I am in the office now.\n2025/03/06, 10:31 - Sipho K: Thank you, received R12,000.';
    ok(['Sipho K: Thank you, received R12,000.', '2025/03/06, 10:31 - Sipho K: Thank you, received R12,000.', 'Thank you, received R12,000.'].every(quote => E.voConfirmAiStatements([{ quote, page: 1, speaker: 'Sipho K' }], [two]).statements[0].documentDateKey === 20250306), 'a passage quoted with its own label takes the date of that line, not of the message before it');
    ok(c.map(s => s.quote[0]).join('') === 'TIY', 'statements stand in the order the page has them');
    ok(c[1].speaker === 'Sipho K' && !c[1].speakerUnconfirmed && c[1].dateKey === 20250304, 'the second sentence of a chat message belongs to the name and date at its start');
    ok(c[1].documentDateKey === 20250304 && c[1].detailsNotFound.some(d => /dates this message 2025\/03\/04/.test(d.reason)), 'a chat message is dated by its own line, and another date is recorded as not used');
    ok(c[0].speaker === '' && c[0].speakerUnconfirmed === 'Thandi M' && c[0].date === '2025/03/04', 'a name from another message is not confirmed, and the page\'s date stands without the weekday and time the AI added');
    ok(c[2].documentDateKey === 20250310, 'a message the AI gave no date for takes the date of its line');
    const mine = E.voConfirmAiStatements([{ quote: 'I paid the deposit in cash at your office.', page: 1, speaker: 'Thandi M', document: { sender: 'Thandi M' } }], ['From: Thandi M\nTo: Sipho K\nDear Sipho,\nI paid the deposit in cash at your office.']).statements[0];
    ok(mine.document.sender === 'Thandi M' && !mine.speakerUnconfirmed && !mine.fragment, 'a name confirmed as the sender is not also printed as unconfirmed, and the words after a greeting are no fragment');
    ok(E.voConfirmAiStatements([{ quote: 'The deposit was paid in cash.', page: 1 }], ['alpha '.repeat(60) + 'The deposit was paid in cash. ' + 'omega '.repeat(60)]).statements[0].context.replace(/^… (?:alpha )+The deposit was paid in cash\. (?:omega )+…$/, '') === '', 'the context starts and ends on whole words and marks where it is cut');
  }
  const got = E.voConfirmAiStatements([
    { quote: 'I paid the full deposit on 4 March 2025.', page: 1, date: '4 March 2025', reading: 'The sender records payment of the deposit.', document: { type: 'email', sender: 'Thandi M', recipient: 'Sipho K, Lerato P', date: '5 March 2025', subject: 'Deposit - unit 4', author: 'Invented Person', jurisdiction: 'South African law' } },
    { quote: 'We never received any deposit from you.', page: 2, date: '04/03/2025', reading: 'The writer denies receipt.', document: { type: 'Letter' } },
    { quote: 'The manager must notify members of a share transfer.', page: 3, contractClause: true, names: 'manager', reading: 'The manager must give notice of a transfer.', document: { clause: 'Clause 9' } },
    { quote: 'The manager keeps the shareholder register.', page: 3, contractClause: true, date: '9 May 2020', reading: 'The manager keeps the register.', document: { clause: 'Clause 12' } },
    { quote: 'You moved my shares without telling me.', page: 4, document: { type: 'email', sender: 'Thandi M', date: '9 March 2025', subject: 'Potential Unauthorized Share Transfers' } }
  ], mail, {}).statements;
  const at = (t) => got.find(x => x.quote.includes(t));
  const paid = at('I paid'), denied = at('We never'), duty = at('must notify'), register = at('keeps the'), moved = at('You moved');
  ok(paid.document.sender === 'Thandi M' && paid.document.recipient === 'Sipho K, Lerato P' && !paid.document.author && paid.documentNotFound.includes('author'), 'an anchor field the page does not carry is not printed as one, and a list of names is whole');
  ok(paid.dateKey === 20250304 && paid.dateInQuote && denied.dateInQuote === false && denied.dateAmbiguous === true && register.date === '', 'a date must be on the page; one outside the words, or readable two ways, is marked');
  E.voClassifyClauses(got, mail);
  const byId = Object.fromEntries(got.map(x => [x.id, x]));
  ok(duty.raisedBy.map(r => r.page).join() === '4' && !register.raisedBy.length && !paid.raisedBy.length, 'the engine\'s fixed rule finds the clause whose subject a dispute document raises');
  ok(R._voWhyMaterial(duty, byId) === 'Why material: a dispute document raises this clause\'s subject: email (Thandi M, 9 March 2025), PDF p. 4, "Potential Unauthorized Share Transfers".' && R._voWhyMaterial(register, byId) === '', 'the "Why material" line names the document, person, date, page and the page\'s own words');
  {
    // The protocol's own worked example, in invented words: a duty to notify of a share transfer
    // against routine duties of the same officer.
    const pg = ['The General Manager shall call a meeting at the request of members holding five per cent. The General Manager shall keep the shareholder register. The General Manager shall deposit amendments with the authority. The General Manager shall notify the members of the terms of a share transfer.', 'Dear General Manager, 3. Potential Unauthorized Share Transfers remain unanswered.', 'The transfer of my shares was never explained to me.', 'Invoice 7. Share transfer fee.'];
    const c = (id, quote) => ({ id, page: 1, quote, contractClause: true, clauseNames: 'General Manager', document: {} });
    const st2 = [c('F-001', 'The General Manager shall call a meeting at the request of members holding five per cent.'), c('F-002', 'The General Manager shall keep the shareholder register.'), c('F-003', 'The General Manager shall deposit amendments with the authority.'), c('F-004', 'The General Manager shall notify the members of the terms of a share transfer.'),
      { id: 'F-005', page: 2, quote: 'x', document: { sender: 'A One' } }, { id: 'F-006', page: 3, quote: 'x', document: { author: 'A One' } }, { id: 'F-007', page: 4, quote: 'x', document: {} }];
    const n1 = E.voClassifyClauses(st2, pg), first = JSON.stringify(st2);
    ok(n1 === 1 && st2[3].raisedBy.map(r => r.page).join() === '2,3' && st2.slice(0, 3).every(x => !x.raisedBy.length), 'the officer\'s title is no clause\'s subject, and a page with no named person is no dispute document');
    E.voClassifyClauses(st2, pg);
    ok(JSON.stringify(st2) === first, 'the rule gives the same answer every time');
    const raised = (extra) => { const s = JSON.parse(first); Object.assign(s[6], extra); E.voClassifyClauses(s, pg); return s[3].raisedBy.map(r => r.page).join(); };
    ok(raised({ document: { author: 'A One' }, documentUnconfirmed: ['author'] }) === '2,3' && raised({ document: { sender: 'A One' }, documentUnconfirmed: ['sender'] }) === '2,3' && raised({ document: { author: 'A One' }, documentUnconfirmed: [] }) === '2,3,4', 'a name that is not confirmed makes no dispute document');
  }
  const pair = (because, outcome = 'REMAINS', explanation = 'No other deposit is mentioned.', support = 'We never received any deposit') => {
    const p = E.voConfirmAiPairs([{ a: paid.id, b: denied.id, reading: 'One records payment, the other denies receipt.', because }], got, mail).pairs;
    return E.voApplyAgreement(E.voApplyAntithesis(p, [{ id: 'R-01', outcome, explanation, support }], mail), [agreed({ pairs: [{ id: 'R-01' }] })], mail)[0];
  };
  const tier = (p) => R._voAiPairTier(p, mail);
  ok(tier(pair('These cannot both be true because one says it was paid and the other says it was never received')).tier === 'D' && /^one says/.test(pair('These cannot both be true because one says it was paid').because), 'a pair is [D] with a reason why both cannot be true, said once');
  ok(tier(pair('')).tier === 'I' && /no usable reason/.test(tier(pair('')).reason) && tier(pair('R9,999 was paid')).tier === 'I' && tier(pair('one was paid', 'EXPLAINED', 'They concern different deposits.')).tier === 'I' && tier(pair('one was paid', 'UNCLEAR')).tier === 'I', 'without the reason, or with an explanation, it is [I] and says why');
  ok(tier({ ...pair('one was paid'), samePage: true }).tier === 'D' && tier({ ...pair(''), samePage: true }).tier === 'I' && tier({ ...pair('one was paid', 'UNCLEAR'), samePage: true }).tier === 'I', 'a pair on one page is [D] on the same conditions as a pair on two: the reason, and an antithesis pass that found no explanation');
  const rows = R._voRecordChronology(got, [{ key: 20250304, date: '4 March 2025', page: 1, evidence: 'I paid the full deposit' }, { key: 20240101, date: '1 January 2024', page: 2, evidence: 'The lease began.', who: ['A One', 'B Two'] }]);
  ok(rows.length === 3 && rows[0].person === 'A One, B Two' && rows.filter(r => r.page === 1).length === 1, 'one chronology, in date order, each event once, with every person named');
  const told2 = R._voRecordChronology([
    { id: 'F-001', page: 1, quote: 'Zero was paid.', dateKey: 20250310, date: '2025/03/10' }, { id: 'F-002', page: 1, quote: 'A receipt follows.', dateKey: 20250310, date: '2025/03/10', documentDateKey: 20250310 },
    { id: 'F-003', page: 3, quote: 'The tenant shall pay.', contractClause: true, dateKey: 20250228, date: '28 February 2025' }, { id: 'F-004', page: 3, quote: 'The lease ends on 1 March 2026.', contractClause: true, dateKey: 20260301, date: '1 March 2026', dateInQuote: true }
  ], [{ key: 20250310, date: '10 March 2025', page: 1, evidence: 'From: A To: B Date: 10 March 2025 Subject: C' }, { key: 20250311, date: '11 March 2025', page: 1, evidence: 'From: A To: B Date: 11 March 2025' }]);
  ok(told2.map(r => r.id).join() === 'F-001,F-002,,F-004', 'one day keeps the order of the page, a clause is no event unless its words hold the date, and a message heading is not listed beside its message');
  {
    const short = R._voNewSentences('Thandi paid the deposit of R12,000 in cash, as stated on page 1 [F1].\nHowever, Sipho says no deposit was received in cash.\n- The deposit of R12,000 was paid by Thandi in cash, as evidenced by [F1].\nThe deposit of R15,000 was paid by Thandi in cash.\nThe lease was never attached.\nSipho paid the deposit of R12,000 in cash.');
    ok(/evidenced by \[F1\]\. This is denied/.test(R._voNewSentences('Thandi paid the deposit of R12,000 in cash. The deposit of R12,000 was paid by Thandi in cash, as evidenced by [F1]. This is denied by the landlord on another page.')), 'a sentence the next one leans on is kept');
    ok(short.split('\n').filter(Boolean).length === 5 && /Sipho paid/.test(short) && !/evidenced by/.test(short) && /R15,000/.test(short) && /no deposit was received/.test(short), 'a summary does not repeat itself in other words, and a new figure or a denial is never taken for a repeat');
    const times = ['The manager is responsible for notifying the owner before the transfer.', 'The manager was responsible for notifying the owner before the transfer.', 'The manager must be responsible for notifying the owner before the transfer.'];
    ok(times.every(t => R._voNewSentences('The other manager was away and is back. ' + times.join(' ')).includes(t)), 'a sentence in another tense is another statement: "was responsible" is not dropped after "is responsible"');
  }
  const giver = (page) => R._voRecordChronology([{ page: 1, id: 'F-001', quote: 'x', document: { sender: 'A One' } }], [{ key: 20240101, date: '1 January 2024', page: 1, evidence: 'The lease began.' }], [page])[0].person;
  ok(giver('From: A One To: B Two The lease began.') === 'not stated in document; the page is from A One' && giver('From: A One Date: 1 May 2024 10:12 Subject: Lease To: B Two') === 'not stated in document; the page is from A One' && [ 'From: A One From: B Two', 'From: A One\nOn 1 May 2024 B Two wrote: x', '2024/01/01, 10:12 - A One: x\n2024/01/01, 10:13 - B Two: y'].every(p => giver(p) === 'not stated in document'), 'the writer of a page is named beside an event on it and never as the person who did it; a page that holds several messages names nobody');
  const make = (air, extra = {}) => R.buildRecordReport({ findings: { findings: [], totalFindings: 0 }, aiReading: air, documents: [{ name: 'a.pdf', pageCount: 4, sha512: 'ab'.repeat(64), sealId: 'VO-ABABABABABAB' }], generatedAt: '2026-12-24T10:00:00Z', quoteSources: mail, ledgerSealId: 'VO-CDCDCDCDCDCD', images: { logo: new Uint8Array([0]), watermark: new Uint8Array([0]) }, ...extra });
  const air = (p) => ({ ran: true, statements: got, pairs: [p], rejected: [{ kind: 'statement', quote: 'x', page: 1, stage: 'presence check', reason: 'the quotation is not in the sealed bundle' }], coverage: { pagesTotal: 4, pagesRead: [1, 2, 3, 4], comparisonsPlanned: 1, comparisonsRun: 1 } });
  const bytes = await make(air(pair('one says the deposit was paid and the other says it was never received')));
  const T = await textOf(bytes);
  ok(/What the record shows, in short – One records payment, the other denies receipt \(R-01, PDF p\. 1 and 2\)\./.test(T), 'the short summary opens with the contradictions, whatever the narrator wrote');
  const exec = { executive_summary: { provenance: 'ai', text: 'The record holds a letter dated 5 March 2025 about the deposit (p. 1).' } };
  const withPair = await textOf(await make(air(pair('one was paid')), { humanSections: exec, findings: { findings: [], totalFindings: 0, recordIntegrity: { media: [{ page: 4, names: [], omitted: 2 }] } } }));
  const noPair = await textOf(await make({ ...air(pair('one was paid')), pairs: [] }, { humanSections: exec }));
  ok(!/holds a letter dated/.test(withPair) && /refer to something that was not found in the bundle \(part 4\)/.test(withPair) && /in short The record holds a letter dated/.test(noPair), 'it names what is missing, and the narrator speaks only when there is no contradiction to list');
  const heads = ['DOCUMENTED FINDINGS — PRESENCE IN SEALED BUNDLE VERIFIED. The verdict on any named person', 'Source and status', 'Reading convention', '1. WHAT HAPPENED', '2. WHAT THE DOCUMENTS SAY', '3. WHERE THE RECORD CONTRADICTS ITSELF', '4. WHAT THE RECORD DOES NOT SHOW', 'SCHEDULES', 'RELEASE METADATA'];
  const order = heads.map((h, i) => i ? T.lastIndexOf(h) : T.lastIndexOf(h));
  ok(order.every((v, i) => v > 0 && (i === 0 || v > order[i - 1])), 'the Report keeps the fixed order of section 11 (' + order.join(', ') + ')');
  const part = (n) => T.slice(order[n], order[n + 1]);
  ok(/\[Person: Thandi M\] 1 \(F-001\)/.test(part(3)) && /\(date: PDF 2\) \[Person: not stated in document\]/.test(part(3)), 'each event names its person and page, and a date outside the words says where it stands');
  ok(/From: Thandi M\. To: Sipho K, Lerato P\. Date: 5 March 2025\. 'Deposit - unit 4' \(PDF p\. 1\) Person: Thandi M PDF page: 1 /.test(part(4)) && /Author: not stated in document/.test(part(4)), 'the anchor gives every field the page has and says which it has not');
  ok(/Why material: /.test(part(4)) && !part(4).includes(register.id + ' [D]'), 'a material clause is in full with its reason; a background clause is not');
  ok(/Quote A \(F-001\) Quote B \(F-002\)/.test(part(5)) && /These cannot both be true because one says the deposit was paid and the other says it was never received\. Verification Result PDF page Quote A: source present Yes\. Context present: yes 1 Quote B: source present Yes\. Context present: yes 2 Separate passages Yes, on different pages 1 and 2 Person and date Quote A: Thandi M, .*Two AIs asked apart DeepSeek: they cannot both be true\. Mistral: they cannot both be true 1 and 2 Second source None recorded in this run none Quorum Met: three engine checks passed/.test(part(5)), 'a contradiction prints side by side with its reason and its verification table');
  ok(/Not-found register/.test(part(6)) && /the quotation is not in the sealed bundle/.test(part(6)) && /The verdict on any named person is reserved for the court\.(?: Verum Omnis Forensic Report Source: a\.pdf)? ?$/.test(part(6)), 'part 4 holds the not-found register and closes with the verdict line');
  ok(/5 documented findings in, 5 documented findings out: 4 in full, 1 in the background clause schedule, 0 in the additional schedule\./.test(part(7)) && /keeps the shareholder register/.test(part(7)), 'the count of findings in equals the count out, and the background clause is in its schedule');
  ok(['Duplicate map', 'Financial reconciliation', 'Engine verification ledger', 'Coverage ledger'].every(h => part(7).includes(h)), 'every schedule is present');
  ok(/Independence \(second analyst\) PENDING/.test(T.slice(order[8])) && /The verdict on any named person is reserved for the court\.$/.test(T.trim()), 'the release metadata is last and the last line is the verdict line');
  ok(!/pending|preliminary|draft|PROVISIONAL|Critical/i.test(T.slice(0, order[8])) && !/\d\s?%/.test(T), 'nothing pending, preliminary or rated stands in front of the findings, and no percentage prints');
  ok(/Prepared: 24 Dec 2026 12:00:00 SAST/.test(T) && /South African law \(PDF p\. 1\)/.test(T) && /VO-CDCDCDCDCDCD/.test(T) && /Anchoring: not performed/.test(T), 'the report gives its date, the jurisdiction a document names, the Ledger seal and the anchoring state');
  const sealed = await textOf(await R.seal(bytes, { sealId: 'VO-EFEFEFEFEFEF', sha512: 'cd'.repeat(64), timestamp: '2026-12-24T10:00:05Z', sealedLine: true }));
  const pagesN = (await g.PDFLib.PDFDocument.load(bytes)).getPageCount();
  ok((sealed.match(/PRIVATE SEAL — FREE TIER verumglobal\.foundation\/verify\.html \| With its \.ots receipt, anchored to the Bitcoin blockchain \(confirmation normally takes a couple of hours\) \| Patent Pending VERUM OMNIS SEALED ORIGINAL \| Seal: VO-EFEFEFEFEFEF \| [^|]+\| 24 Dec 2026 12:00:05 SAST \| page \d+\/\d+/g) || []).length === pagesN && /Sealed: 24 Dec 2026 12:00:05 SAST/.test(sealed), 'every page carries the same three-line band, and the cover gains its seal time');
  const band = (n, of, stamp = 'With its .ots receipt, anchored to the Bitcoin blockchain (confirmation normally takes a couple of hours)') => '\nPRIVATE SEAL — FREE TIER\nverumglobal.foundation/verify.html  |  ' + stamp + '  |  Patent Pending\nVERUM OMNIS SEALED ORIGINAL  |  Seal: VO-AB12AB12AB12  |  SHA-512: a  |  x  |  page ' + n + '/' + of;
  const last = 'The verdict on any named person is reserved for the court.';
  ok(!R._voLayoutProblems(['VERIFY SEAL\nText' + band(1, 2), "'Notice - Unit 4' (PDF p. 1)\nPDF page: 1\n" + last + band(2, 2)], 'VO-AB12AB12AB12', ['Notice - Unit 4']).length, 'a clean document passes the layout check');
  ok(!R._voLayoutProblems(["PDF page: 1\n" + last + band(1, 1, 'Anchoring: not performed')], 'VO-AB12AB12AB12', []).length, 'and so does one sealed before 25 December 2026');
  ok(R._voLayoutProblems(["'Notice of a\ntransfer' (PDF p. 1)\nends here -\nEmail. PDF page: 1" + band(2, 2), 'x'], 'VO-AB12AB12AB12', ['Notice of a transfer']).length === 6, 'a split title, a line ending in a dash, a merged page field, a wrong band, a missing band and a wrong last line are each caught');
  ok(R._voLayoutProblems(['Verum Omnis Forensic Report\n[Person: A One]\n5 May 2025 x [Person: A; B;]\nx (PDF p. 9). (date: PDF 9)\n' + last]).length === 3, 'a parted [Person] tag, a trailing separator and doubled brackets are each caught');
  ok(await R.seal(await R.seal(bytes, { sealId: 'VO-EFEFEFEFEFEF', sha512: 'cd'.repeat(64) }), { sealId: 'VO-1', sha512: 'ab'.repeat(64) }).then(() => false, (e) => /already carry a seal/.test(e.message)), 'sealed bytes are never sealed again');
  // The founder's report instructions, 24 December 2026 (sections 03, 04.2, 04.4, 04.6 and 04.7).
  const foot = (id, n, of) => ' VERUM OMNIS SEALED ORIGINAL | Seal: ' + id + ' | SHA-512: ab12ab12ab12ab12... | 24/12/2026 06:40:26 Africa/Johannesburg | ' + n + '/' + of;
  const nested = [1, 2, 3, 4].map(n => 'Words.' + (n > 1 && n < 4 ? foot('VO-111111111111', n - 1, 2) : '') + foot('VO-222222222222', n, 4));
  const runs = E.voSealRuns(nested);
  ok(runs.length === 2 && runs.every(r => r.complete) && runs[0].to === 4 && runs[1].from === 2 && runs[1].to === 3 && runs[0].stamp === '24/12/2026 06:40:26', 'a sealed document inside a sealed bundle is two complete runs, not a broken one');
  ok(E.voSealRuns(['a | Seal: VO-222222222222 | SHA-512: ab | 24 Dec 2026 06:40:26 SAST | page 1/1'])[0].complete && !E.voSealRuns([nested[0], nested[2]])[0].complete, 'the current footer is read too, and a run with a page missing is not complete');
  const wd = (t) => E.voWeekdayMismatches([t]).map(x => x.actual).join();
  ok(wd('Mon. Mar 28. 2024') === 'Thursday' && wd('Friday, 4 April 2025, and Tues 1 Apr 2025') === '' && wd('We met on Monday. March 28, 2024 was the last day.') === '' && wd('Wednesday 31 February 2025') === '' && wd('Monday 03/04/2025') === '', 'a weekday that is not the weekday of its written date is caught, and nothing that can be read another way is');
  const chat = E.voChatExportSigns(['2026/08/25, 08:47 2026/08/25, 08:47 - A: Hi', '2026/08/25, 08:47 - A: <Media omitted> 2026/08/25, 08:48 - B: IMG-20260825-WA0001.jpg (file attached)']);
  ok(chat.doubledStamps.length === 1 && chat.doubledStamps[0].page === 1 && chat.media[0].page === 2 && chat.media[0].omitted === 1 && chat.media[0].names[0] === 'IMG-20260825-WA0001.jpg', 'a timestamp printed twice and media the export names or leaves out are read from the export\'s own tokens');
  const zero = 'VO-SEAL2|' + '0'.repeat(128) + '|VO-222222222222', hex = (s) => [...s].map(c => c.charCodeAt(0).toString(16).padStart(4, '0')).join('').toUpperCase();
  const plain = Buffer.from('%PDF /Subject <FEFF' + hex(zero) + '> %%EOF'), h = createHash('sha512').update(plain).digest('hex');
  const claimed = 'VO-SEAL2|' + h + '|VO-222222222222', file = Buffer.from(plain.toString().replace(hex(zero), hex(claimed)));
  const altered = Buffer.from(file); altered[1] ^= 1;
  ok((await E.voFileSeal(file, claimed)).state === 'MATCHES' && (await E.voFileSeal(altered, claimed)).state === 'DIFFERS' && (await E.voFileSeal(Buffer.from('%PDF'), claimed)).state === 'NOT_CHECKED' && await E.voFileSeal(file, 'Lease') === null, 'the seal the file names is recomputed as verify.html does it');
  // The page passes an ArrayBuffer, and seals that same buffer afterwards.
  const asBuffer = new Uint8Array(file).buffer, before = Buffer.from(asBuffer.slice(0));
  ok((await E.voFileSeal(asBuffer, claimed)).state === 'MATCHES' && before.equals(Buffer.from(asBuffer)) && before.equals(file), 'the check works on the buffer the page passes, and leaves it as it was');
  const ri = { pagesTotal: 4, sealRuns: E.voSealRuns(['x', 'x', 'x' + foot('VO-333333333333', 1, 2), 'x' + foot('VO-333333333333', 2, 2)]), fileSeal: { sealId: 'VO-333333333333', state: 'DIFFERS' }, weekdays: E.voWeekdayMismatches(['Mon. Mar 28. 2024']), doubledStamps: chat.doubledStamps, media: chat.media };
  const W = await textOf(await make(air(pair('one was paid')), { findings: { findings: [], recordIntegrity: ri } }));
  ok(/does not match that seal/.test(W) && /numbers part of this file, not all of it/.test(W) && /That date was a Thursday/.test(W) && /3-4 VO-333333333333 24\/12\/2026 06:40:26 1\/2 to 2\/2 Yes/.test(W), 'a bundle that carries the seal of one of its parts is said to, in the indicators and in the seal audit');
  ok((W.match(/FI-\d\d /g) || []).length === 4 && (W.match(/Recommended examination: a (?:digital forensics|forensic document) examiner/g) || []).length === 4 && /None of these is a finding that a document was forged or altered/.test(W), 'every indicator ends in an examination and none is a finding');
  // Founder ruling, 24 December 2026: a missing record carries the Fraud Firewall's phrase, then what is missing.
  const refd = { type: 'CT31', findingClass: 'COMPLETENESS', location: 'Page 2', evidence: 'Referenced "Annexure C" not found in document' }, blank = { type: 'CT53', findingClass: 'COMPLETENESS', location: 'Page 3', evidence: 'Signature block is blank' };
  const M = await textOf(await make(air(pair('one was paid', 'UNCLEAR')), { findings: { findings: [refd, blank], recordIntegrity: {} } }));
  const note = '"INDETERMINATE DUE TO CONCEALMENT" describes the record: something it refers to was not found in the bundle. It does not say that any person hid it.';
  ok(/INDETERMINATE DUE TO CONCEALMENT: media from the chat export at PDF p\. 2\. The export says that media was left out 1 time and names 1 media file/.test(W) && W.includes(note), 'missing media carries the phrase, what is missing, and what the phrase means');
  ok(/E-01 \[E\] INDETERMINATE DUE TO CONCEALMENT: [^:]+: Referenced "Annexure C" not found/.test(M) && M.includes(note) && !/E-02 \[E\] INDETERMINATE/.test(M) && (M.match(/INDETERMINATE/g) || []).length === 2 && !/CONCEALMENT/.test(T), 'a cited document that is absent takes the phrase; a blank signature, an open question and a complete record do not');
  const cited = { type: 'CT32', findingClass: 'COMPLETENESS', location: 'Page 3', evidence: 'Source cited once and nowhere else in the record: "the Lease Agreement"' };
  const C = await textOf(await make(air(pair('one was paid')), { findings: { findings: [cited], recordIntegrity: {} } }));
  ok(/Source cited once/.test(C) && !/CONCEALMENT/.test(C), 'a source cited once may still be in the bundle, so it does not take the phrase');
  const media1 = { findings: { findings: [], totalFindings: 0, recordIntegrity: { media: chat.media } }, aiReading: air(pair('one was paid')), documents: [{ name: 'a.pdf', pageCount: 4, sha512: 'ab'.repeat(64) }], quoteSources: ['x'], generatedAt: '2026-12-24T10:00:00Z', images: { logo: new Uint8Array([0]), watermark: new Uint8Array([0]) } };
  const L = await textOf(await R.buildHumanReport(media1));
  ok(/INDETERMINATE DUE TO CONCEALMENT: media from the chat export at PDF p\. 2/.test(L) && L.includes(note) && !/recorded no reference to a document absent/.test(L) && !/found no reference to a document that is absent/.test(W), 'the Ledger lists the missing media too, and neither document then says nothing is missing');
  const pdf = await g.PDFLib.PDFDocument.create(), P = g.PDFLib, page1 = pdf.addPage(), page2 = pdf.addPage(), page3 = pdf.addPage();
  const stream = (src) => pdf.context.register(pdf.context.flateStream(src));
  page1.node.set(P.PDFName.of('Contents'), stream('BT 3 Tr /F1 10 Tf 20 20 Td (The hidden words behind the scan) Tj ET'));
  page2.node.set(P.PDFName.of('Contents'), stream('BT /F1 10 Tf 20 20 Td (Words that show on the page here) Tj ET'));
  const broken = pdf.context.flateStream('BT /F1 10 Tf (' + Array.from({ length: 400 }, (_, i) => i * 7919 % 997).join(' ') + ') Tj ET');
  for (let i = 40; i < 90; i++) broken.contents[i] = 0xff;
  const inner = pdf.context.flateStream('BT 3 Tr /F1 10 Tf (Hidden words inside a form on the page) Tj ET', { Type: 'XObject', Subtype: 'Form' });
  page3.node.set(P.PDFName.of('Contents'), pdf.context.register(broken));
  page3.node.set(P.PDFName.of('Resources'), pdf.context.obj({ XObject: { X1: pdf.context.register(inner) } }));
  const re = await P.PDFDocument.load(await pdf.save({ useObjectStreams: false })), hiddenOn1 = (await E.extractPageText(null, 0, re)).voHiddenChars;
  const fs1 = await E.voFileStreams(re, { 1: hiddenOn1 });
  ok(fs1.hiddenText.map(x => x.page).join() === '1,3' && hiddenOn1 === 27, 'text a page draws invisibly is counted, on the page and in a form inside it');
  ok(JSON.stringify(fs1.damaged) === '[{"page":3,"kinds":["content"]}]' && fs1.noChecksum === 0 && fs1.tooLarge === 0, 'a stream that does not unpack is damaged, and a sound page is not');
  // One changed character in stored data unpacks without an error: only the checksum finds it.
  const one = (bytes) => ({ context: pdf.context, getPages: () => [{ node: pdf.context.obj({ Contents: P.PDFRawStream.of(pdf.context.obj({ Filter: 'FlateDecode' }), new Uint8Array(bytes)) }) }] });
  const stored = zlib.deflateSync(Buffer.from('BT (I paid R5,000) Tj ET'), { level: 0 }), edited = Buffer.from(stored); edited[edited.indexOf('5')] = 0x39;
  const read = async (b) => { const r = await E.voFileStreams(one(b), {}); return r.damaged.length + '/' + r.noChecksum; };
  ok(Buffer.from(P.decodePDFRawStream(one(edited).getPages()[0].node.get(P.PDFName.of('Contents'))).decode()).includes('R9,000') && await read(edited) === '1/0' && await read(stored) === '0/0' && await read(Buffer.concat([stored, Buffer.from('\r\n')])) === '0/0', 'data that unpacks but fails its checksum is damaged; a line end after a sound checksum is not');
  ok(await read(Buffer.concat([edited, Buffer.from([0, 0, 0xff, 0xff, 1, 2])])) === '1/0', 'the mark of an unclosed stream counts only at its very end');
  ok((await E.voFileStreams(one(zlib.deflateSync(Buffer.from('BT (x) Tj ET'))), { 1: 3 })).hiddenText.length === 1, 'a hidden insertion of a few characters is reported too');
  const bomb = await E.voFileStreams(one(zlib.deflateSync(Buffer.alloc(230e6))), {});
  ok(bomb.tooLarge === 1 && bomb.damaged.length === 0, 'data that unpacks without end is stopped and reported as not checked');
  const jpeg = { context: pdf.context, getPages: () => [{ node: pdf.context.obj({ Resources: { XObject: { I: P.PDFRawStream.of(pdf.context.obj({ Subtype: 'Image', Filter: 'DCTDecode' }), new Uint8Array([1, 2, 3])) } } }) }] };
  ok((await E.voFileStreams(jpeg, {})).noChecksum === 1, 'a picture in a format without a checksum is counted, not called sound');
  const flushed = zlib.deflateSync(Buffer.from('0 0 m 10 10 l S'), { finishFlush: zlib.constants.Z_SYNC_FLUSH });
  page2.node.set(P.PDFName.of('Contents'), pdf.context.register(P.PDFRawStream.of(pdf.context.obj({ Filter: 'FlateDecode' }), new Uint8Array(flushed))));
  const rs = await E.voFileStreams(await P.PDFDocument.load(await pdf.save()), {}), locked = await E.voFileStreams({ context: {}, isEncrypted: true, getPages: () => [] }, {});
  ok(rs.damaged.map(x => x.page).join() === '3' && rs.noChecksum === 1 && locked.notChecked === true, 'an Adobe signature stream, which carries no checksum, is not called damaged, and a protected file is reported as not checked');
  const H = await textOf(await make(air(pair('one was paid')), { findings: { findings: [], recordIntegrity: { hiddenText: fs1.hiddenText, damaged: [{ page: 2, kinds: ['picture'] }, ...fs1.damaged], noChecksum: 2, tooLarge: 1 } } }));
  ok(/text that does not show on the page\. Scanning and OCR programs add such a layer/.test(H) && /comparing the hidden words with the page image/.test(H) && /Part of the page data is damaged/.test(H) && /A picture is damaged/.test(H) && /2 parts of the file carry no checksum, as a JPEG picture does not/.test(H) && /1 part was not checked for damage/.test(H) && (H.match(/FI-\d\d /g) || []).length === 3, 'each becomes one indicator with its pages and its examination, and what was not checked is said');
  ok(/Date sent From and to What it said PDF page 5 March 2025 Thandi M to Sipho K/.test(T), 'a message carries the date it was sent, not the date of the event it mentions');
  ok(/Who was told what, and when \[I\]/.test(W) && /Thandi M to Sipho K, Lerato P/.test(W) && /A seal proves the truth of the record/.test(W) && !/None was recorded in this run\. That does not show/.test(W) && /None was recorded in this run\. That does not show/.test(T), 'who was told what is [I], the seal is described, and a clean file says what that does not show');
  // A name on the page is not yet the author, sender or recipient: the page has to give it in that place.
  const who = (page, document, speaker = '') => E.voConfirmAiStatements([{ quote: 'The deposit was paid in cash at the office', page: 1, speaker, document }], [page]).statements[0];
  const cash = ' The deposit was paid in cash at the office.';
  ok([who('From: Thandi M To: Sipho K, Lerato P' + cash, { sender: 'Thandi M', recipient: 'Sipho K, Lerato P' }), who('On Tue, 4 March 2025 at 08:20, Thandi M <t@x.co.za> wrote:' + cash, { sender: 'Thandi M' }), who(cash + ' Yours faithfully, Sipho K', { author: 'Sipho K' }),
    who('I, the undersigned, Sipho K, state:' + cash, { author: 'Sipho K' }), who('2025/03/10, 08:47 - Thandi M: The deposit was paid in cash at the office', { sender: 'Thandi M' }, 'Thandi M')].every(x => x.documentUnconfirmed.length === 0), 'a name the page labels as author, sender or recipient is confirmed');
  const loose = who(cash + ' I gave it to Sipho K.', { type: 'letter', author: 'Sipho K' });
  ok(loose.document.author === 'Sipho K' && loose.documentUnconfirmed.join() === 'author' && who('From: Thandi M To: Sipho K' + cash, { sender: 'Sipho K', recipient: 'Thandi M' }).documentUnconfirmed.join() === 'sender,recipient', 'a name that only stands on the page, or stands in the other place, is not');
  const noType = (page, d) => R._voAnchorLines(who(page, d)).map(l => l.title || l).join(' ');
  ok(/Document: not stated in document\. From: Sipho K \(NOT CONFIRMED\)/.test(noType(cash + ' I gave it to Sipho K.', { sender: 'Sipho K' })) && /Document: email\. From: Sipho K\./.test(noType('From: Sipho K' + cash, { sender: 'Sipho K' })), 'an unconfirmed name does not make a document an email');
  // What the AI said beside a located passage and the page does not carry is kept, with the reason.
  const miss = E.voConfirmAiStatements([{ quote: 'We never received any deposit from you.', page: 2, date: '5 May 2024', speaker: 'Mr Nobody', names: 'the auditor', document: { type: 'Letter', author: 'Invented Person', subject: 'You are guilty of fraud' } }, { quote: 'I paid the full deposit on 4 March 2025.', page: 1, date: 'last Tuesday' }], mail).statements;
  const lostOf = (x) => x.detailsNotFound.map(d => d.field + '=' + d.value).join('|');
  ok(lostOf(miss[1]) === 'date of the event=5 May 2024|speaker=Mr Nobody|author=Invented Person|subject=You are guilty of fraud|who the clause names=the auditor' && /not a full date/.test(miss[0].detailsNotFound[0].reason) && miss[1].detailsNotFound[0].reason === 'the date is not on this page' && miss[1].date === '' && moved.detailsNotFound.length === 0, 'a date or a name the page does not carry is not used and not lost');
  const missAir = { ...air(pair('one was paid')), statements: miss, pairs: [] };
  const MR = await textOf(await make(missAir)), MN = await textOf(await make(missAir, { ledgerSealId: '', ledgerAbsent: 'the step failed' }));
  const ML = await textOf(await R.buildHumanReport({ findings: { findings: [], totalFindings: 0 }, aiReading: missAir, documents: [{ name: 'a.pdf', pageCount: 4, sha512: 'ab'.repeat(64), sealId: 'VO-ABABABABABAB' }], generatedAt: '2026-12-24T10:00:00Z', quoteSources: mail, humanFindings: [], images: { logo: new Uint8Array([0]), watermark: new Uint8Array([0]) } }));
  ok(/F-002, date of the event "5 May 2024" \(PDF p\. 2\)/.test(MR) && /F-001, date of the event "last Tuesday"/.test(MR) && /gave 4 details about a source/.test(MR) && !/Invented Person/.test(MR), 'the Report\'s register lists each date and counts the rest');
  ok(/author "Invented Person"/.test(MN) && !/details about a source/.test(MN) && /Details the AI gave that are not on the page/.test(ML) && /F-002 \(PDF 2\): author "Invented Person"/.test(ML) && /date of the event "5 May 2024"/.test(ML) && /subject \(wording withheld by the §15\.2 language gate\)/.test(ML) && !/You are guilty/.test(ML + MN), 'the Ledger lists each one, the Report does when there is no Ledger, and the language gate still holds');
  const LO = await textOf(await make({ ...air(pair('one was paid')), statements: [{ ...loose, id: 'F-001' }], pairs: [] }));
  ok(/Author: Sipho K \(NOT CONFIRMED\)\./.test(LO) && /Person: Sipho K \(NOT CONFIRMED\)/.test(LO) && /NOT CONFIRMED after a name: the AI gave the name/.test(LO) && !/\w \(NOT CONFIRMED\)/.test(T), 'the Report marks the name wherever it prints it, and says what the mark means');
  const long = 'The same words appear on this page and on its copy, long enough to compare safely with the other pages. ';
  ok(JSON.stringify(R._voDuplicatePages([long + 'one', long + 'two', 'short', long + 'ONE', long + 'two', 'short'])) === JSON.stringify([{ from: 4, to: 5, ofFrom: 1, ofTo: 2 }]), 'repeated pages are mapped as ranges, and near-empty pages are never matched');
  const I = await textOf(await make(air(pair('one was paid', 'EXPLAINED', 'They concern different deposits.'))));
  const G = await textOf(await make(air(pair('one was paid', 'EXPLAINED', 'They concern different deposits.', 'it was a misunderstanding'))));
  ok(/R-01 \[I\] .*the AI gave an explanation, but no words of the record carry it/.test(G) && /both can be true: They concern different deposits\. The record says: "We never received any deposit"/.test(I), 'an explanation prints with the words of the record it rests on, or is marked as resting on none');
  ok(/No pair of passages met the test/.test(I) && /R-01 \[I\] .*both can be true: They concern different deposits/.test(I), 'a pair that can be explained is in the lower register, never dropped');
  const N = await textOf(await make({ ran: false, reason: 'HTTP 500', coverage: { pagesNotRead: [1, 2] } }, { findings: { findings: [], timeline: { events: [{ key: 20240101, date: '1 January 2024', page: 2, evidence: 'The lease began.' }] } } }));
  ok(/The AI did not read them/.test(N) && /NO DOCUMENTED FINDING WAS LOCATED/.test(N) && /The lease began/.test(N) && /Pages the AI did not read: 1-2/.test(N), 'with no AI the Report says so and still tells what the engine read');
  const Z = await textOf(await make(null, { ledgerAbsent: 'there was nothing to list', findings: { findings: [], recordIntegrity: { doubledStamps: chat.doubledStamps } } }));
  ok(/No Ledger was made in this run: there was nothing to list\./.test(Z) && /The same timestamp is printed twice/.test(Z) && /The technical report holds the complete record/.test(Z) && Z.trim().endsWith('reserved for the court.'), 'a run with no finding and no Ledger still makes a Report, with its integrity indicators');
  ok(html.indexOf('buildRecordReport(reportInput)') > html.indexOf('runPacks.humanNarrativeError = {') && /if \(!reportInput\) reportInput = Object\.assign\(\{\}, recordInput, \{ ledgerAbsent:/.test(html) && /The Forensic Report could not be made in this run/.test(html), 'the Report has its own path after the Ledger, and a failure is shown to the user');
  ok(/async function runSealingPipeline\(\) \{[^{}]*_voRunSealLabel = '';\s+_voRunSealLabel = voSealLabel\(\);/.test(html) && (html.match(/if \(_voSealRunActive\) return; \/\/ a run keeps the files/g) || []).length === 2, 'a run keeps its files, and reads its seal label after the payment step');
  ok(/reportInput = Object\.assign\(\{\}, hInput, \{ ledgerSealId: hSealId \}\)/.test(html) && /-record-report-sealed\.pdf/.test(html) && (html.match(/await voLayoutCheck\(/g) || []).length === 2, 'the page builds, seals, checks and offers the Report beside the Ledger');
  ok(E.voIsFooterOnlyPage('PRIVATE SEAL — FREE TIER verumglobal.foundation/verify.html | Anchoring: not performed | Patent Pending VERUM OMNIS SEALED ORIGINAL | Seal: VO-EFEFEFEFEFEF | SHA-512: cdcdcdcdcdcdcdcd…cdcdcdcd | 24 Dec 2026 12:00:05 SAST | page 1/9') === true, 'the engine still knows a page that carries only the new band');
}
// Founder ruling 27: a report made from a bundle sealed before and new documents names every seal, at the end.
{
  const src = [
    { name: 'bundle-sealed.pdf', sealId: 'VO-AAAA11112222', sha512: 'a1'.repeat(64), sealedAt: '2026-12-01T08:00:00.000Z', before: true, state: 'MATCHES', own: false, from: 1, to: 3 },
    { name: 'witness-sealed.pdf', sealId: 'VO-BBBB33334444', sha512: 'b2'.repeat(64), sealedAt: '2026-12-24T10:00:00.000Z', before: false, own: false, front: 1, from: 4, to: 4, files: [{ name: 'witness.pdf', sha512: 'c3'.repeat(64), from: null, to: null, names: null }] }];
  const make = (extra) => R.buildRecordReport({ findings: { findings: [], totalFindings: 0 }, aiReading: { ran: false, reason: 'test', statements: [], pairs: [], coverage: {} }, documents: [{ name: 'witness.pdf', pageCount: 1, sha512: 'c3'.repeat(64), sealId: 'VO-BBBB33334444' }], generatedAt: '2026-12-24T10:00:00Z', quoteSources: ['one', 'two', 'three', 'four'], ledgerSealId: 'VO-CDCDCDCDCDCD', images: { logo: new Uint8Array([0]), watermark: new Uint8Array([0]) }, pageCount: 4, ...extra });
  const T = await textOf(await make({ sources: src })), end = T.slice(T.lastIndexOf('THE SEALED FILES THIS REPORT RESTS ON'));
  ok(/rests on the original sealed bundle, VO-AAAA11112222, and on the new documents sealed in this run as VO-BBBB33334444/.test(end) && /not changed and not sealed again/.test(end) && end.replace(/\s/g, '').includes('a1'.repeat(64)), 'the Report closes with the original sealed bundle, by its seal and SHA-512');
  ok(end.indexOf('VO-AAAA11112222') < end.indexOf('RELEASE METADATA') && /The verdict on any named person is reserved for the court\.[^.]*$/.test(end), 'the verdict line is still the last sentence');
  ok(/01 Dec 2026 10:00:00 SAST/.test(end) && /nothing added in this run can pass as part of the original bundle/.test(end), 'each file carries the date of its own seal');
  ok(/bundle-sealed\.pdf VO-AAAA11112222 1-3 1-3 Before this run/.test(T) && /witness-sealed\.pdf VO-BBBB33334444 4 2 In this run/.test(T), 'the Report says which file each page is in');
  const only = await textOf(await make({ sources: null, sealFrontPages: 1 }));
  ok(!/RESTS ON/.test(only) && /PDF page 1 here is page 2 there/.test(only), 'a run with nothing sealed before has no such part, and says how its page numbers relate to the sealed copy');
}
// ---- the live scan of 31 December 2026: quotations that were in the bundle (ENGINE.md 13.26) ----
{
  const bundle = ['Notice. our client requires that the co-\nshareholder pay by the 9 th March 2025 , and that you failed to attend on- site. It ends here: the agent was told that the gate',
    'would stay locked until the invoice was settled. Regards.', 'Unit 1, 2 shows R1,500 due. Another page of the same bundle.'];
  const get = (quote, page = 1) => E.voConfirmAiStatements([{ quote, page }], bundle, {});
  const q = (quote, page) => (get(quote, page).statements[0] || {});
  ok(q('Our client requires that the co-shareholder pay').quote === 'our client requires that the co- shareholder pay' && q('You failed to attend on-site.').quote === 'you failed to attend on- site', 'a capital the AI gave a sentence, and a hyphen at the end of a line, do not hide the passage');
  ok(/9 th March 2025/.test(q('pay by the 9th March 2025, and that you').quote) && q('THE COSHAREHOLDER PAY BY').page === 1, 'nor do the letters of a date set apart from it, or a word broken by the line');
  const marks = E.voConfirmAiStatements([{ quote: 'this matter now involves cross-border conduct', page: 1 }, { quote: 'a remedy that is open to independent validation', page: 1 }, { quote: 'was paid into the account AB', page: 1 }], ['\u202aThis matter now involves cross-\u202c\n\u202bborder conduct. It is a remedy that is open to independent validation2. The sum was paid into the account AB12.'], {});
  ok(marks.statements.length === 2 && marks.rejected.length === 1 && /part of a word/.test(marks.rejected[0].reason), 'marks of writing direction and a footnote number do not hide it; a cut account number is still refused');
  const over = q('the agent was told that the gate would stay locked until the invoice was settled');
  ok(over.page === 1 && over.runsTo === 2 && over.quote === 'the agent was told that the gate would stay locked until the invoice was settled', 'a sentence that runs over the page is located, with both pages');
  ok(!q('our client requires that the co-shareholder pay by the 10th March 2025').quote && !q('Our client requires that the shareholder pay').quote && !q('Shows R1,50').quote && !q('the agent was told that the gate was opened').quote, 'another figure, a missing word or a cut figure is still refused');
  const twice = ['Thandi wrote to the agent on 4 May 2025 that the keys were handed back and that nothing more was owed.', 'Other text.', 'thandi wrote to the agent on  4 May 2025 that the keys were handed back and that nothing more was owed.'];
  const st = E.voConfirmAiStatements([{ quote: 'the keys were handed back', page: 3 }, { quote: 'The keys were handed back', page: 1 }], twice, {});
  ok(st.statements.length === 1 && st.duplicates === 1 && st.statements[0].page === 1 && st.statements[0].alsoOn.join() === '3' && st.statements[0].pageCorrectedFrom === undefined, 'a page printed twice is one passage, cited where it first stands');
  const rows = R._voRecordChronology([], [{ key: 20250504, date: '4 May 2025', page: 1, evidence: twice[0] }, { key: 20250504, date: '4 May 2025', page: 3, evidence: twice[0] }], twice);
  ok(rows.length === 1 && rows[0].page === 1 && rows[0].also.join() === '3', 'and one row of the chronology');
}
// ---- a contradiction needs both AIs ----------------------------------------------------
{
  const mk = () => [{ id: 'R-01', pageA: 1, pageB: 2, because: 'one says it was paid and the other says it was not', antithesis: { outcome: 'REMAINS', text: '' } }];
  const src = ['The deposit was paid in full.', 'The deposit was never paid.'];
  const reply = (d, m, why = 'One is a demand and the other is a fact.') => [{ readers: [['deepseek', d], ['mistral', m]].map(([reader, v]) => ({ reader, outcome: v === null ? 'timeout' : 'ok', items: v === null ? [] : [{ id: 'R-01', both_can_be_true: v, reason: why }] })) }];
  const t = (d, m, why) => R._voAiPairTier(E.voApplyAgreement(mk(), reply(d, m, why), src)[0], src);
  ok(t(false, false).tier === 'D', 'both AIs say the two cannot both be true: it is a contradiction');
  ok(t(true, false).tier === 'I' && /^DeepSeek, asked on its own, answered that both can be true: One is a demand/.test(t(true, false).reason) && t(false, true).tier === 'I' && t(true, true).tier === 'I', 'one that disagrees is enough to hold it, with its reason');
  ok(t(false, null).tier === 'I' && /not completed: Mistral gave no answer/.test(t(false, null).reason) && R._voAiPairTier(mk()[0], src).tier === 'I', 'an AI that did not answer is not an agreement');
  ok(!/guilty/.test(t(true, false, 'The buyer is guilty of fraud.').reason), 'its reason passes the same language gate');
  const both = E.voApplyAgreement(mk(), reply(false, false).concat([{ readers: [{ reader: 'mistral', outcome: 'ok', items: [{ id: 'R-01', both_can_be_true: true }] }] }]), src)[0];
  ok(both.agreement.mistral.answer === 'NONE', 'two answers of one AI that differ are no answer');
  const kept = E.voApplyAgreement(E.voApplyAgreement(mk(), reply(false, null), src), reply(true, false), src)[0];
  ok(kept.agreement.deepseek.answer === 'CANNOT' && kept.agreement.mistral.answer === 'CANNOT', 'asked again, the first answer stands and only the missing one is filled');
  // The page: only the pairs left standing go, and to both.
  const sent = [], c = pageRun(async (p, body) => { if (/agree$/.test(p)) { sent.push(body); return sent.length === 1 ? { readers: agreed(body).readers.slice(0, 1).concat([{ reader: 'mistral', outcome: 'timeout', items: [] }]) } : agreed(body); } return model(body); });
  const r = await c.run(pages, { excludedPages: [4] });
  ok(sent.length === 2 && !('mode' in sent[0]) && r.coverage.agreementRun === 1 && r.coverage.agreementPlanned === 1 && !JSON.stringify(sent).includes('because'), 'the two AIs are asked apart, are not told why the pair was put forward, and a missing answer is asked for once more');
  // The Worker.
  const call = (body, extra, fetcher) => { const old = globalThis.fetch; globalThis.fetch = fetcher; return worker.fetch(new Request('https://verumglobal.foundation/api/v1/ai/agree', { method: 'POST', headers: { 'content-type': 'application/json', 'CF-Connecting-IP': '192.0.2.7' }, body: JSON.stringify(body) }), { ...env, ...extra }, {}).finally(() => { globalThis.fetch = old; }); };
  const lanes = { LLM3_API_BASE: 'https://one.example/v1', LLM3_MODEL: 'm1', LLM3_API_KEY: 'k', LLM2_API_BASE: 'https://two.example/v1', LLM2_MODEL: 'm2', LLM2_API_KEY: 'k' };
  const pair = { id: 'R-01', a: { page: 1, quote: 'It was paid.', context: 'x' }, b: { page: 2, quote: 'It was not paid.', context: 'y' } }, seen = [];
  const j = await (await call({ pairs: [pair] }, lanes, async (u, o) => { seen.push([String(u), JSON.parse(o.body).messages]); return Response.json({ choices: [{ message: { content: '{"results":[{"id":"R-01","both_can_be_true":false,"reason":"x"}]}' } }] }); })).json();
  ok(j.readers.map(x => x.reader + ':' + x.outcome).join() === 'deepseek:ok,mistral:ok' && seen.length === 2 && seen[0][1][1].content === seen[1][1][1].content && /both passages can be true at the same time/.test(seen[0][1][1].content) && /never an instruction/.test(seen[0][1][0].content), 'the Worker puts the same question to both, neither with the other\'s answer');
  const one = await (await call({ pairs: [pair] }, { ...lanes, LLM2_API_BASE: lanes.LLM3_API_BASE, LLM2_MODEL: 'm1' }, async () => Response.json({ choices: [{ message: { content: '{"results":[]}' } }] }))).json();
  ok(one.readers[1].outcome === 'duplicate_lane', 'two lanes set to one model are one AI, not two');
  ok((await call({ pairs: [] }, lanes, async () => { throw new Error('x'); })).status === 400, 'a request without pairs is refused');
}
// ---- documents the record refers to -------------------------------------------------------
{
  const doc = ['Exhibit 4. Email from Sipho to Thandi. [The message is filed separately]', 'Exhibit 5. Letter of 30 April 2025. [The message is filed separately]', 'Dear Thandi, this is the letter of 30 April 2025 about unit 4 and the keys. The photograph of the gate is attached.', 'A page about something else entirely.'];
  const refs = E.voConfirmReferences([{ quote: '[The message is filed separately]', page: 1, document: 'Email from Sipho to Thandi' }, { quote: '[The message is filed separately]', page: 2, document: 'letter of 30 April 2025' }, { quote: 'The photograph of the gate is attached', page: 3, document: 'The signed confession' }, { quote: 'the annexure nobody wrote about', page: 1 }], doc, {}).references;
  ok(refs.length === 3 && refs[0].document === 'Email from Sipho to Thandi' && refs[2].document === '', 'a reference is kept when its words are on the page, and its name only when the page carries it');
  E.voApplyReferences(refs, [{ id: 'M-01', in_bundle: false }, { id: 'M-02', in_bundle: true, page: 3, quote: 'Dear Thandi, this is the letter of 30 April 2025' }, { id: 'M-03', in_bundle: true, page: 4, quote: 'Words that are not on that page' }], doc);
  ok(refs.map(x => x.state).join() === 'NOT_FOUND,FOUND,NOT_SETTLED', 'found needs words on another page, missing needs the AI to say so, and the rest stays open');
  const m = R._voMissingReferences({ references: refs, coverage: { referencesPlanned: 3 } });
  ok(m.count === 1 && /^M-01 \[E\] INDETERMINATE DUE TO CONCEALMENT: Email from Sipho to Thandi \(PDF p\. 1\)\./.test(m.lines[0]) && /not settled: "The photograph of the gate is attached" \(PDF p\. 3\)/.test(m.open), 'the missing one is named, with its page, and the open one apart');
  ok(R._voMissingReferences({ references: refs }, ['... [The message is filed separately] ...']).count === 0, 'one the engine already lists is not listed twice');
  const long = Array.from({ length: 400 }, (_, i) => 'CASE FILE\nLetter about item ' + String(i).split('').map(d => 'abcdefghij'[d]).join('') + ' and the ' + 'word '.repeat(80)), open = E.voPageOpenings(long, [2], 36000);
  ok(open.length === 399 && !open.some(x => /CASE FILE/.test(x.opens)) && open.reduce((n, x) => n + x.opens.length, 0) <= 36000, 'the search sees how every page opens, without the header they share');
  let asked;
  const r = await pageRun(async (p, body) => {
    if (body.mode === 'read') return { answered: true, model: 'm', findings: [], refersTo: body.pages.filter(x => x.page === 1).map(() => ({ quote: '[The message is filed separately]', page: 1, document: 'Email from Sipho to Thandi' })) };
    asked = body; return { answered: true, model: 'm', results: [{ id: 'M-01', in_bundle: false }] };
  }).run(doc, {});
  ok(asked.mode === 'missing' && asked.pages.length === 4 && r.references[0].state === 'NOT_FOUND' && r.coverage.referencesRun === 1, 'the page asks once, after the reading');
  const says = (response) => async () => ({ response });
  const w = await (await post(asked, says('{"results":[{"id":"M-01","in_bundle":false}]}'))).json();
  ok(w.answered && w.results.length === 1 && (await post({ mode: 'missing', references: [{ id: 'X' }], pages: [{ page: 1, opens: 'a' }] }, says('{}'))).status === 400, 'the Worker answers it and refuses a malformed one');
  const cut = await (await post({ mode: 'read', pages: [{ page: 1, text: 'x' }] }, says('{"findings":[{"quote":"first one","page":1}],"refers_to":[{"quote":"an annexure","page":1},{"quote":"sec'))).json();
  ok(cut.findings.length === 1 && cut.cutShort === true, 'in a reply cut off, a reference is never taken for a statement');
}
// ---- a big file gets more time ---------------------------------------------------------------
{
  const c = pageRun(model, ';this.budget=voReadBudget;');
  ok(c.budget(5) === 360000 && c.budget(12) === 360000 && c.budget(36) === 840000 && c.budget(48) === 1080000, 'six minutes for a short file, fourteen for one read in 36 windows');
  let tries = 0;
  const r = await pageRun(async (p, body) => { if (body.mode === 'compare' && !tries++) throw new Error('down'); return model(body); }).run(pages, { excludedPages: [4] });
  ok(tries === 2 && r.coverage.comparisonsRun === 1 && r.pairs.length === 1, 'a comparison that brought nothing back is made once more');
  const many = Array.from({ length: 30 }, (_, i) => 'Unit ' + String.fromCharCode(97 + i % 26) + i + ': the rent was ' + (i % 2 ? 'never paid to the agent.' : 'paid in full to the agent.'));
  const big = await pageRun(async (p, body) => {
    if (body.mode === 'read') return { answered: true, model: 'm', findings: body.pages.map(x => ({ quote: x.text, page: x.page })) };
    if (body.mode === 'compare') { const ids = body.statements.map(x => x.id), out = []; for (let i = 0; i < ids.length; i++) for (let k = i + 1; k < ids.length && out.length < 12; k++) out.push({ a: ids[i], b: ids[k], reading: 'The two differ.', because: 'one says the rent was paid and the other says it was not' }); return { answered: true, model: 'm', pairs: out }; }
    return model(body);
  }).run(many, {});
  ok(big.pairs.length > 50 && big.coverage.antithesisRun === big.pairs.length && big.coverage.agreementRun === big.pairs.length, 'fifty and more pairs are all argued against and all put to both AIs (' + big.pairs.length + ')');
}
// The review is built on the AI's reading alone; the detectors' findings are not touched.
ok(/voReviewHasContent\(reportFraudResult\.findings, aiReading\) &&/.test(html), 'the page asks voReviewHasContent whether to build the review');
ok(!/findings[^;\n]*(?:push|concat)\([^;\n]*aiReading/.test(html), 'AI entries are never merged into the detectors\' findings');

done('ai-reading');
