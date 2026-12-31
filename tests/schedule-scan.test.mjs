/**
 * The scan of a schedule of contradictions, 30 December 2026 (ENGINE.md §13.21,
 * founder ruling 28). One 8-page document, uploaded by itself, came back with
 * three pages unread, a wrong licence finding, a false sentence about signatures,
 * one block of events four times over, and every same-page contradiction set aside.
 * Every name, date and amount here is invented.
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const g = globalThis; g.window = g; g.self = g;
new Function('window', 'self', 'globalThis', fs.readFileSync(path.join(root, 'vendor/pdf-lib.min.js'), 'utf8'))(g, g, g);
const E = require('../forensic-engine-page.js');
const R = require('../forensic-report.js');
const worker = (await import('../worker/verum-rules.js')).default;

let pass = 0, fail = 0;
const ok = (c, n) => { if (c) pass++; else { fail++; console.error('  FAIL: ' + n); } };

// A schedule that says "contradictions" on two of its four pages and goes on mid-entry.
const schedule = [
  'SCHEDULE OF MAJOR CONTRADICTIONS. Contradiction analysis: this schedule sets out the contradictions in the lease file. The evidence shows two accounts. A1. The deposit. The landlord wrote on 3 March 2025: "The deposit was paid in full." The landlord wrote on 9 May 2025: "No deposit was ever received." A2. The keys were handed over on 1 April 2025 and',
  'were returned on 2 June 2025. Ms Dlamini signed the inventory (seal VO-3E0A99428C31). A3. The notice period was thirty days. A4. The tenant wrote on 7 June 2025 that the geyser was repaired.',
  'A5. The licence. The council confirmed on 8 July 2025 that the retail licence was never cancelled. A6. The rent for July 2025 was paid under protest on 9 July 2025. A7. The agent was told on 10 July 2025.',
  'A8. The meter. Executive summary: this analysis identifies two contradictions. The evidence shows two accounts of the deposit. The meter was read on 11 July 2025 (seal VO-88AA11BB22C3).'
];

// ---- every page is read, and an earlier analysis in a bundle still is not ------
{
  const one = E.voExcludeSecondaryReportPages(schedule);
  ok(one.pages.length === 0 && one.ownAnalysisPages.join() === '1,4' && /Every page was read/.test(one.note), 'one continuous document is read on every page, and the note says so');
  const report = schedule[0];
  const bundle = E.voExcludeSecondaryReportPages([report, 'Dear Ms Dlamini, the rent is due on 1 May 2025. Regards, A One', 'Tax invoice 14. Amount due R500.']);
  ok(bundle && bundle.pages.join() === '1', 'the same page bound in front of a letter and an invoice stays excluded');
}

// ---- a document put in already sealed is read behind its seal page (31 December 2026) ----
const cover = 'SEALED BUNDLE lease-guide.pdf Scan with any phone camera - the seal details are inside this code. SEAL ID VO-3E0A99428C31. PAGES 5 (this cover is page 1). SEALER A One';
const foot = (n, of) => ' VERUM OMNIS SEALED ORIGINAL | Seal: VO-3E0A99428C31 | SHA-512: 3e0a99428c31aaaa... | 25/12/2026 19:25:57 | page ' + n + '/' + of;
const title = 'HARBOUR SITE FORENSIC LEGAL ANALYSIS \u00b7 V2 ';
const guide = [
  'HARBOUR SITE FORENSIC LEGAL ANALYSIS v2. Contradiction analysis: this analysis sets out the contradictions in the lease file. The evidence shows two accounts of the deposit. It is given to the reader as one document.',
  title + 'The landlord wrote on 3 March 2025 that the deposit was paid (Verum Omnis Forensic Report, 4th Edition, p. 3). Ms Dlamini confirmed it in the Founding',
  title + 'Affidavit, paras 4.1 and 4.2. The tenant wrote on 7 June 2025 that the geyser was repaired. The agent replied on 8 June 2025.',
  title + 'Executive summary: this analysis identifies two contradictions. The evidence shows two accounts of the meter reading of 11 July 2025.'
];
{
  const stamp = (pages) => [cover].concat(pages).map((t, i, a) => t + foot(i + 1, a.length));
  const sealedSchedule = E.voExcludeSecondaryReportPages(stamp(schedule));
  ok(!!sealedSchedule && sealedSchedule.pages.length === 0 && /Every page was read/.test(sealedSchedule.note), 'the schedule is read when it is put in with its seal page in front');
  const sealedGuide = E.voExcludeSecondaryReportPages(stamp(guide));
  ok(!!sealedGuide && sealedGuide.pages.length === 0 && /Every page was read/.test(sealedGuide.note), 'a sealed document whose own title heads every page is read, though it cites an earlier report by name');
  const report = guide.map((t, i) => (i ? 'Verum Omnis Forensic Report Source: lease.pdf ' : 'VERUM OMNIS FORENSIC REPORT Verum Omnis Forensic Report Source: lease.pdf ') + t.replace(title, ''));
  ok(E.voExcludeSecondaryReportPages(stamp(report)).pages.length > 0, 'an earlier report of this platform, headed as one on every page, stays excluded');
  const withRecord = guide.concat([title + 'IN THE HIGH COURT OF SOUTH AFRICA. Case 1/2025. The applicant states that the deposit was paid.']);
  ok(E.voExcludeSecondaryReportPages(stamp(withRecord)).pages.length > 0, 'a bundle whose stamped title runs over a court paper is not one document');
}

// ---- pages set aside are not pages without text ---------------------------------
const build = async (pages) => {
  const P = g.PDFLib, d = await P.PDFDocument.create(), font = await d.embedFont(P.StandardFonts.Helvetica);
  for (const t of pages) {
    const pg = d.addPage([595, 842]); let y = 800, line = '';
    for (const w of t.split(' ')) { if ((line + w).length > 95) { pg.drawText(line, { x: 40, y, size: 9, font }); y -= 12; line = ''; } line += w + ' '; }
    pg.drawText(line, { x: 40, y, size: 9, font });
  }
  const b = await d.save(), log = console.log; console.log = () => {};
  try { return await E.runForensicEngine(b, await P.PDFDocument.load(b), null, { referenceTime: '2026-12-31T00:00:00.000Z' }); } finally { console.log = log; }
};
{
  const page = (n) => 'Verum Omnis Forensic Report Source: lease.pdf. Report Reference: VO-WEB-1. Contradiction analysis: this report sets out the contradictions. The evidence shows two accounts. ' + 'The reviewer records what every page says about the harbour lease, the missing deposit, the broken geyser, the meter reading, the retail licence and the inventory, compares each statement with its neighbours, notes where two passages disagree, and leaves the verdict to the court. ' + 'Page ' + n + ' of 4.';
  const r = await build([1, 2, 3, 4].map(page)), wf1 = (r.wellFormedness || r.wellformedness).checks.find((c) => c.id === 'WF1');
  ok(r.unreadable === true && r.pagesSetAside === 4 && r.clean === false, 'a file set aside whole is still never called clean');
  ok(/^NOT EXAMINED: 4 of 4 pages were set aside/.test(r.summary) && !/UNREADABLE|no text layer/i.test(r.summary + r.extractionNotes), 'and is not called a file without text');
  ok(wf1.pass && !/no text layer/.test(wf1.note), 'the text-layer check measures the pages as they were read');
  const empty = await build(['Scan one of the lease', 'Scan two of the lease', 'Scan three of the lease']);
  ok(empty.unreadable === true && empty.pagesSetAside === 0 && /^UNREADABLE/.test(empty.summary), 'a file with no text is still called unreadable');
}

// ---- two letters to two people are not one event, nor one amount ----------------
{
  const f = (await build([
    'The history. On 29 January 2016 the company issued a termination letter to Peter Dube; on 1 September 2017 it issued a termination letter to Mary Botha under the clause 11 template. The site then closed.',
    'The third site. On 15 November 2024 the company issued John Mokoena a termination letter under the clause 11 template sent to Peter Dube and Mary Botha. The company emailed John Mokoena stating that it was holding an amount of R250 000 for damages. The company emailed Mary Botha stating that it was holding an amount of R552 365.80 for damages.'
  ])).findings;
  ok(!f.some((x) => /CT03/.test(x.type)), 'termination letters to three people are not one event at two dates');
  ok(!f.some((x) => /CT02/.test(x.type)), 'amounts stated to two people are not one amount restated');
  const same = E.CONTRADICTION_DETECTORS ? E.CONTRADICTION_DETECTORS.D02_DETECT_NUMERICAL_DISCREPANCY(['The company emailed Mary Botha that it was holding an amount of R250 000 for damages. The company emailed Mary Botha that it was holding an amount of R552 365.80 for damages.']) : (await build(['The company emailed Mary Botha that it was holding an amount of R250 000 for damages. The company emailed Mary Botha that it was holding an amount of R552 365.80 for damages.'])).findings;
  ok(same.some((x) => /CT02/.test(x.type)), 'two amounts stated to the same person are still set against each other');
}

// ---- the seals a page cites are not its own seal -------------------------------
{
  const P = g.PDFLib, d = await P.PDFDocument.create(), font = await d.embedFont(P.StandardFonts.Helvetica);
  for (const t of schedule) {
    const pg = d.addPage([595, 842]); let y = 800, line = '';
    for (const w of t.split(' ')) { if ((line + w).length > 95) { pg.drawText(line, { x: 40, y, size: 9, font }); y -= 12; line = ''; } line += w + ' '; }
    pg.drawText(line, { x: 40, y, size: 9, font });
  }
  const b = await d.save(), log = console.log; console.log = () => {};
  const r = await E.runForensicEngine(b, await P.PDFDocument.load(b), null, { referenceTime: '2026-12-30T00:00:00.000Z' });
  console.log = log;
  const wf = (r.wellFormedness || r.wellformedness).checks.find((c) => c.id === 'WF7');
  ok(wf && !/prior(?:-| )sealed output/i.test(wf.note.replace(/not a prior Verum Omnis sealed output/i, '')), 'a document that cites seal IDs is not called an earlier sealed file (' + (wf && wf.note) + ')');
  ok(!r.findings.some((f) => /CT61/.test(f.type)), '"the licence was never cancelled" is not read as a cancelled licence');
  ok(r.timeline.events.some((e) => e.page === 1) && r.timeline.events.some((e) => e.page === 4), 'the dates on the first and the last page reach the timeline');
}

// ---- what a sentence that denies one status says of another ---------------------
{
  const run = (licence) => E.DETECTORS.D63_DETECT_HORNS_OF_DILEMMA([
    'The notice invokes section 12B of the Act and nominated three arbitrators for the site.', licence]).length;
  ok(run('The retail licence was never cancelled but later expired on 3 March 2025.') === 1 && run('The retail licence expired on 3 March 2025 and was never cancelled.') === 1, 'a denied cancellation does not hide a stated expiry');
  ok(run('The retail licence was never cancelled, lapsed or terminated.') === 0 && run('A licence-cancellation record stands beside the confirmation that the licence was never cancelled.') === 0 && run('One letter says the licence was cancelled, another that the licence was never cancelled.') === 0, 'a denial covers its whole list, and two records set side by side assert neither');
}

// ---- same-page contradictions (ruling 28) --------------------------------------
{
  const st = E.voConfirmAiStatements([
    { quote: 'The deposit was paid in full.', page: 1 }, { quote: 'No deposit was ever received.', page: 1 },
    { quote: 'The landlord wrote on 3 March 2025: The deposit was paid in full.', page: 1 },
    { quote: 'The landlord wrote on 3 April 2025: The deposit was paid in full.', page: 1 }
  ], schedule);
  ok(st.statements.length === 3 && st.rejected.length === 1, 'a quotation given without the page\'s quotation marks is located; one with another date is refused');
  ok(st.statements.some((s) => s.quote.includes('3 March 2025: "The deposit')), 'what prints is the page\'s own words, marks included');
  const id = (t) => st.statements.find((s) => s.quote.startsWith(t)).id;
  const paid = id('The deposit'), none = id('No deposit'), long = id('The landlord');
  const got = E.voConfirmAiPairs([{ a: paid, b: none, reading: 'One records payment, the other denies it.', because: 'one says the deposit was paid and the other says none was received' }, { a: paid, b: long, because: 'x' }], st.statements, schedule);
  ok(got.pairs.length === 1 && got.pairs[0].samePage === true && got.rejected.some((r) => /same passage/.test(r.reason)), 'two separate passages of one page are a pair; a passage inside the other is not');
  const wide = ['He wrote that    the    deposit    was    paid    in    full    and that no second deposit was ever asked for by the agent.'];
  const w = E.voConfirmAiStatements([{ quote: 'the deposit was paid in full and that no second', page: 1 }, { quote: 'no second deposit was ever asked for', page: 1 }], wide).statements;
  ok(w.length === 2 && E.voConfirmAiPairs([{ a: w[0].id, b: w[1].id, because: 'x' }], w, wide).pairs.length === 0, 'an overlap is measured on the page, where the spaces are wider than in the quotation');
  const run = (outcome, because) => { const p = JSON.parse(JSON.stringify(got.pairs)); p[0].because = because === undefined ? p[0].because : because; E.voApplyAntithesis(p, [{ id: 'R-01', outcome, explanation: 'No other deposit is mentioned.' }], schedule); E.voApplyAgreement(p, [{ readers: ['deepseek', 'mistral'].map((reader) => ({ reader, outcome: 'ok', items: [{ id: 'R-01', both_can_be_true: false }] })) }], schedule); return R._voAiPairTier(p[0], schedule).tier; };
  ok(run('REMAINS') === 'D', 'a same-page pair with a reason, left standing by the antithesis pass, is [D]');
  ok(run('REMAINS', '') === 'I' && run('UNCLEAR') === 'I' && run('NONSENSE') === 'I', 'without the reason, or without a completed antithesis pass, it stays [I]');
}

// ---- pages set aside are not duplicates of each other --------------------------
{
  const own = 'Prior analysis page excluded. This page was classified as an earlier analysis and its text was not used as evidence in this examination.';
  const real = 'Tax invoice 14 to Ms Dlamini for the repair of the geyser at unit 4, issued on 7 June 2025, amount due R500, payable in thirty days.';
  const dup = JSON.stringify(R._voDuplicatePages([own, real, own, real].map((t) => t)));
  ok(/2/.test(dup) && /4/.test(dup) && !/\b1\b/.test(dup.replace(/"[^"]*"/g, '')), 'the engine\'s own placeholder is no duplicate; a page that really repeats is (' + dup + ')');
}

// ---- the narrator loops, or says the opposite of the page ----------------------
const human = async (text, over) => (await worker.fetch(new Request('https://example.test/api/v1/ai/human-report', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(Object.assign({
  section: 'chronology', pageCount: 4, documentName: 'd.pdf',
  findings: [{ id: 'F1', type: 'CT02', name: 'Date inconsistency', severity: 4, page: 1, pages: [1], evidence: 'The deposit was paid in full.', quote: 'The deposit was paid in full.' }],
  timeline: [], excerpt: '[Page 1] The deposit was paid in full on 3 March 2025. [Page 3] The annexures were produced as fully signed and witnessed for all parties on 1 August 2025.'
}, over)) }), { AI: { run: async () => ({ response: JSON.stringify({ text }) }) } }, {})).json();
{
  const log = console.log; console.log = () => {};
  const say = 'The record states that the deposit was paid in full on 3 March 2025 [F1] (p. 1). ', other = 'The annexures were produced as fully signed and witnessed for all parties (p. 3). ';
  const loop = await human(say + other + say + say);
  const opposite = await human(say + other + 'The annexures of the agreement are not fully signed by the parties to the lease (p. 3). ');
  const matching = await human(say + 'The inventory is not fully signed by the parties to the lease (p. 3). ', { excerpt: '[Page 1] The deposit was paid in full on 3 March 2025. [Page 3] The inventory is not fully signed by the parties to the lease.' });
  console.log = log;
  ok(loop.generated && loop.text.split('paid in full').length === 2 && loop.gate.repeated === 2 && loop.gate.dropped === 0, 'a repeated sentence prints once and is counted apart from a removal');
  ok(opposite.generated && !/not fully signed/.test(opposite.text) && opposite.gate.denied === 1, 'a sentence that denies the words on its cited page is removed');
  ok(matching.generated && /not fully signed/.test(matching.text) && matching.gate.denied === 0, 'a sentence that repeats the page\'s own denial stays');
}

// ---- the narrative tells every dated entry, once -------------------------------
{
  const printed = {};
  const a = R._voNarrativeOnce('On 3 March 2025 the landlord wrote that the deposit was paid in full (p. 1). On 9 May 2025 the landlord wrote that none was received (p. 1).', printed);
  const b = R._voNarrativeOnce('On 3 March 2025 the landlord wrote that the deposit was paid in full (p. 1). The keys were returned on 2 June 2025 (p. 2). The record says that both cann', printed);
  ok(a.sentences.length === 2 && b.repeated === 1 && b.unfinished === 1 && b.text === 'The keys were returned on 2 June 2025 (p. 2).', 'a later part does not repeat an earlier one, and an unfinished sentence is left out');
  const seen = {}, cutShort = R._voNarrativeOnce('The keys were returned to the landlord on 2 June 2025 (p. 2)', seen), whole = R._voNarrativeOnce('The keys were returned to the landlord on 2 June 2025 (p. 2).', seen);
  ok(cutShort.unfinished === 1 && whole.sentences.length === 1 && whole.repeated === 0, 'an unfinished sentence does not stop a later part from printing it whole');
  const lead = 'The bank statement for the trust account of the managing agent at the branch in the main road shows for the unit in question that a payment was ';
  const twoEntries = R._voNarrativeEntriesLeft([{ date: '3 March 2025', page: 1, evidence: lead + 'received on 3 March 2025.' }, { date: '9 May 2025', page: 1, evidence: lead + 'refunded on 9 May 2025.' }], [], [lead + 'received on 3 March 2025. ' + lead + 'refunded on 9 May 2025.']);
  ok(twoEntries.count === 2 && /refunded on 9 May/.test(twoEntries.lines.join(' ')), 'two entries that only begin alike stay two entries');
  const left = R._voNarrativeEntriesLeft([
    { date: '2 June 2025', page: 2, evidence: 'The keys were returned on 2 June 2025.' },
    { date: '8 July 2025', page: 3, evidence: '• The council wrote on 8 July 2025 and the rent was paid on 9 July 2025. A6.' },
    { date: '9 July 2025', page: 3, evidence: '• The council wrote on 8 July 2025 and the rent was paid on 9 July 2025. A6.' }
  ], b.sentences, schedule.concat('The council wrote on 8 July 2025 and the rent was paid on 9 July 2025.'));
  ok(left.count === 1 && left.lines.length === 2 && left.lines[1].startsWith('The entry for 8 July 2025 and 9 July 2025 states: \u201cThe council wrote') && left.lines[1].endsWith('9 July 2025.\u201d (p. 3).'), 'a dated entry the AI left out is added once, in the record\'s own words (' + left.lines[1] + ')');
}

{
  const page9 = 'Record: Conduct Report, Second Edition, and Supplementary Affidavit of Thabo Nkosi (8 October 2026, paras 8 and 9). The rent was refused on 9 October 2026.';
  const said = (await human('The rent was refused on 9 October 2026 (p. 9).\nINSUFFICIENT: The dates of the Conduct Report, Second Edition, and the Supplementary Affidavit of Thabo Nkosi are not specified in the record.\nINSUFFICIENT: The date of the Conduct Report, Second Edition, is not specified in the record.', { pageCount: 9, excerpt: '[Page 9] ' + page9 })).text || '';
  ok(!/Thabo Nkosi are not specified/.test(said) && /The date of the Conduct Report, Second Edition, is not specified/.test(said), 'a gap the page itself fills is removed, and a true gap stays');
}

// ---- a date in the foot of every page is not an event on each of them ------------
{
  const foot = (n) => ' Harbour Site Analysis \u00b7 v2 \u00b7 25 December 2026 \u00b7 Page ' + n + ' of 4';
  const own = ['The tenant paid the rent on 3 March 2025.', 'The agent called on 9 May 2025.', 'As at 25 December 2026 no reply had come.', 'The meter was read on 11 July 2025.'];
  const e = E.voBuildTimeline([], own.map((t, i) => 'HARBOUR SITE FORENSIC LEGAL ANALYSIS ' + t + foot(i + 1)), []).events;
  ok(e.length === 4 && e.map((x) => x.page).sort().join() === '1,2,3,4', 'only the dates in the text of the pages are listed');
  ok(e.every((x) => !/HARBOUR SITE|Page \d of 4/.test(x.evidence)) && /As at 25 December 2026/.test(e.find((x) => x.page === 3).evidence), 'the running title and foot are not quoted, and the same date in the text still counts');
  const letters = ['Dear Ms Dlamini, the rent is due on 1 May 2025. Regards, A One', 'Dear Mr Botha, the lease ends on 2 June 2025. Regards, A One', 'Tax invoice 14, dated 7 July 2025, amount due R500.'];
  ok(E.voBuildTimeline([], letters, []).events.length === 3, 'the dates of separate letters are untouched');
}

// ---- what the page sends to the narrator ---------------------------------------
{
  const html = fs.readFileSync(path.join(root, 'seal-document.html'), 'utf8');
  const cut = (a, b) => html.slice(html.indexOf(a), html.indexOf(b, html.indexOf(a)));
  const box = {}; vm.createContext(box);
  vm.runInContext(cut('function voForensicNarrativeDate', 'function voForensicNarrativePartPlan') + cut('function voCutAtWord', 'function voHumanPayloadFinding'), box);
  ok(box.voCutAtWord('the two accounts cannot both stand', 25) === 'the two accounts cannot...' && box.voCutAtWord('short', 25) === 'short', 'a cut never falls inside a word');
  ok(box.voNarratorText('dated 3 March 2025 \u2014 verify execution against the signature pages of the original') === 'dated 3 March 2025', 'the engine\'s advice to the reader is not sent as the record\'s words');
  const events = Array.from({ length: 60 }, (_, n) => ({ date: (n % 28 + 1) + (n < 45 ? ' March 2025' : ' November 2025'), page: 1, evidence: 'entry ' + n }));
  const nov = box.voNarratorTimeline({ events }, box.voForensicNarrativeDate('1 November 2025'), box.voForensicNarrativeDate('30 November 2025'));
  ok(nov.length === 15 && nov.every((e) => /November/.test(e.date)) && box.voNarratorTimeline({ events }).length === 40, 'each part of the narrative gets the dated entries of its own period');
}

console.log('\n[schedule-scan] PASS=' + pass + ' FAIL=' + fail);
if (fail) process.exit(1);
