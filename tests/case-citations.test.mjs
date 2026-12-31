/**
 * The case-law citation check (founder, 31 December 2026; ENGINE.md §13.22).
 * Invented cases only. The locks:
 *   - citations of any country are read with their page, name and court, and a court the
 *     engine does not know is not guessed;
 *   - the court a page names is compared with the court the citation shows;
 *   - an AI's reference that is not on a page is refused, with its words and the reason;
 *   - DeepSeek and Mistral read apart, and each is shown only what the other said;
 *   - the country goes to them, the GPS position never does;
 *   - the Report says that no judgment was opened.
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
const C = require('../country-lookup.js');
const worker = (await import('../worker/verum-rules.js')).default;
console.log('RUN  case-citations.test.mjs');

const one = (t, ai) => E.voCaseRegister([].concat(t), ai || []);
const brief = (c) => [c.name, c.court, c.country].join('|');

// ---- a short name is the case the pages cite in full ----------------------------
{
  const full = 'See Botha v Bar Council 1999 (3) SA 918 (SCA) and Khumalo v Bar Council 2001 (2) SA 77 (SCA).', later = 'Botha, Khumalo and Mokoena were read. The Bar Council replied.';
  const ai = (citation) => ({ reader: 'mistral', page: 2, citation, problem: 'citation incomplete' });
  const r = E.voCaseRegister([full, later], [ai('Botha'), ai('Khumalo'), ai('Mokoena'), ai('Bar Council')]);
  const botha = r.cases.find((c) => /^Botha/.test(c.name));
  ok(botha.mentions.map((m) => m.page).join() === '1,2' && botha.readers.join() === 'mistral' && !botha.notes.length, 'a short name adds a page to its case, and no fault');
  ok(r.cases.some((c) => c.asWritten === 'Mokoena') && r.cases.some((c) => c.asWritten === 'Bar Council'), 'a name no full citation carries, or two carry, stays on its own');
}

// ---- the engine reads citations of any country --------------------------------
for (const [text, want] of [
  ['In Marlow v Teal Shipping Ltd [2019] UKSC 7, notice was needed.', 'Marlow v Teal Shipping Ltd|Supreme Court of the United Kingdom|United Kingdom'],
  ['See Regent plc v Oates [2015] EWHC 2041 (Comm).', 'Regent plc v Oates|High Court of England and Wales|United Kingdom'],
  ['Penrose v Vale (1992) 175 CLR 1 is cited.', 'Penrose v Vale|High Court of Australia|Australia'],
  ['Otieno & another v Mbeki [2021] KESC 9 (KLR).', 'Otieno & another v Mbeki|Supreme Court of Kenya|Kenya'],
  ['Singh v State of Kerala, AIR 1981 SC 9461.', 'Singh v State of Kerala|Supreme Court of India|India'],
  ['Lin v. Beta Inc., 947 F.3d 9024 (7th Cir. 2003).', 'Lin v. Beta Inc.|a United States Court of Appeals|United States of America'],
  ['Tremblay v Roy, 2020 SCC 5.', 'Tremblay v Roy|Supreme Court of Canada|Canada'],
  ['Falcon LLC v Zenith Ltd [2021] DIFC CA 003.', 'Falcon LLC v Zenith Ltd|DIFC Court of Appeal|United Arab Emirates'],
  ['Judgment of the Court, ECLI:EU:C:2014:317.', '|Court of Justice of the European Union|European Union'],
  ['Mokoena v Naidoo 1931 OPD 916.', 'Mokoena v Naidoo|Orange Free State Provincial Division|South Africa'],
  ['The Supreme Court of Appeal in Fynbos Farm (Pty) Ltd v Mokoena and Others (911/2018) [2019] ZASCA 960 (7 May 2019) at para [9].', 'Fynbos Farm (Pty) Ltd v Mokoena and Others|Supreme Court of Appeal|South Africa']
]) { const r = one(text); ok(r.cases.length === 1 && brief(r.cases[0]) === want, 'read: ' + want + ' (got ' + r.cases.map(brief).join(' ; ') + ')'); }
ok(one('Invoice [2020] 45 was paid. The parties met v 3 times. Section 12 of 2021 applies.').cases.length === 0, 'figures and years that are no citation are not listed');
{
  const r = one(['Naidoo v Protea Bank (CCT 7/18) [2019] ZACC 929; 2019 (5) SA 914 (CC); 2019 (8) BCLR 1911 (CC).', 'Again Naidoo v Protea Bank [2019] ZACC 929 at para [40], and Venter v Louw 1953 (1) SA 915 (A) at 919.']);
  ok(r.cases.length === 2 && r.cases[0].cites.length === 3 && r.cases[0].mentions.length === 2 && r.cases[0].mentions[1].point === 'para [40]' && r.cases[0].checks.length === 0, 'parallel references are one case, listed on each of its pages with the paragraph');
  ok(r.cases[0].link === 'https://www.saflii.org/za/cases/ZACC/2019/929.html' && r.cases[1].link === '' && r.cases[1].source === 'saflii.org', 'a link is given only where the address follows from the citation');
}
ok(/does not know the court or law report "ZZQC"/.test(one('Ash v Birch [2020] ZZQC 5.').cases[0].checks[0]), 'an unknown court is said to be unknown, never guessed');
{
  const c = one('Ash v Birch [2020] UKSC 5 (4 May 2021) was cited. Later the text gives Ash v Birch [2020] UKSC 6 for it.').cases[0];
  ok(c.checks.some((t) => /dates the judgment 4 May 2021/.test(t)) && c.checks.length === 1 && /two different citations/.test(one(['Ash v Birch [2020] ZACC 905; 2021 (2) SA 911 (CC).', 'Ash v Birch [2020] ZACC 950; 2021 (2) SA 911 (CC).']).cases[0].checks[0]), 'a date that does not fit and two citations for one case are both raised');
}

{
  const r = one(['Ash v Birch [2020] UKSC 5 was cited.', 'Ash v Birch [2018] EWCA Civ 90 came first. Ash v Birch [2020] UKSC 5 again.']);
  ok(r.cases.length === 2 && r.cases[0].mentions.length === 2 && r.cases[0].checks.length === 0 && r.cases[1].checks.length === 1 && /same parties as C-01 .*two decisions or one/.test(r.cases[1].checks[0]), 'two decisions between the same parties stay two cases, and the reader is asked to look');
  ok(one(['Ash v Birch [2020] ZACC 905 was cited.', 'Ash v Birch 2021 (2) SA 911 (CC) as well.']).cases.length === 1, 'a neutral citation and a report of the same court and time, given on two pages, are one case');
}

// ---- the court named against the court cited ------------------------------------
const list = 'There is Supreme Court of Appeal authority on this duty: Botha v Bar Council 1999 (3) SA 918 (SCA), and Dlamini v Special Unit and Others 2003 (2) SA 917 (E).';
const said = (reader, citation, extra) => ({ reader, page: 1, citation, court: 'Supreme Court of Appeal authority', cited_for: 'this duty', problem: '', ...extra });
{
  const r = one(list, [said('deepseek', 'Botha v Bar Council 1999 (3) SA 918 (SCA)'), said('mistral', 'Dlamini v Special Unit and Others 2003 (2) SA 917 (E)'), said('mistral', 'Smith v Jones [1999] ZASCA 1'), said('deepseek', 'Dlamini v Special Unit and Others 2003 (2) SA 917 (E)', { court: 'Privy Council', cited_for: 'never said' })]);
  ok(r.cases[0].checks.length === 0 && r.cases[1].checks.length === 1 && /The page says "Supreme Court of Appeal authority" \(PDF p\. 1\)\. The citation "2003 \(2\) SA 917 \(E\)" is of the Eastern Cape Division\./.test(r.cases[1].checks[0]), 'a High Court case called Supreme Court of Appeal authority is raised, and a correct one is not');
  ok(r.refused.length === 1 && r.refused[0].reader === 'mistral' && /not on any page/.test(r.refused[0].reason) && r.cases.length === 2, 'a case that is not on the pages is refused, never listed');
  ok(r.cases[1].notes[1].court === '' && r.cases[1].notes[1].citedFor === '', 'words an AI gives that the page does not carry are dropped');
}
ok(one('The Court of Appeal in Marlow v Teal [2019] UKSC 7 said so.', [{ reader: 'mistral', page: 1, citation: 'Marlow v Teal [2019] UKSC 7', court: 'The Court of Appeal' }]).cases[0].checks.length === 1, 'the short name of a court counts inside the country of the citation');
ok(one('The Supreme Court in Ito v Marsh [2010] NSWSC 44 said so.', [{ reader: 'mistral', page: 1, citation: 'Ito v Marsh [2010] NSWSC 44', court: 'The Supreme Court' }]).cases[0].checks.length === 0, 'a name that fits is no difference');
{
  const r = one('BGH, Urteil vom 3. Mai 2012, III ZR 98/12, gilt hier.', [{ reader: 'mistral', page: 1, citation: 'BGH, Urteil vom 3. Mai 2012, III ZR 98/12', court: 'BGH', problem: 'The page cites III ZR 99/12 elsewhere.' }]);
  ok(r.cases.length === 1 && r.cases[0].asWritten === 'BGH, Urteil vom 3. Mai 2012, III ZR 98/12' && r.cases[0].court === '', 'a reference in a form the engine has no rule for is listed as the page writes it');
  ok(r.cases[0].notes[0].problem === '' && /99/.test(r.cases[0].notes[0].problemWithheld), 'a problem that states a figure the page does not carry is withheld');
  E.voApplyCaseReview(r, [{ reader: 'deepseek', id: 'C-01', agree: true }, { reader: 'deepseek', id: 'C-01', agree: false }, { reader: 'deepseek', id: 'C-01', agree: 'yes' }, { reader: 'deepseek', id: 'C-77', agree: true }, null]);
  ok(r.cases[0].reviews.length === 1 && r.cases[0].reviews[0].agree === true, 'one answer of each AI counts for a case, and only a plain yes or no');
}

// ---- which country a position is in ---------------------------------------------
{
  const map = C.decode(JSON.parse(read('vendor/countries-50m.json')));
  for (const [place, lat, lng] of [['South Africa', -29.86, 31.02], ['Lesotho', -29.31, 27.48], ['United Arab Emirates', 25.8, 55.97], ['United Kingdom', 51.5, -0.12], ['Kenya', -1.29, 36.82], ['Singapore', 1.35, 103.82], ['Canada', 43.65, -79.38], ['Fiji', -18.14, 178.44]]) ok(C.countryAt(map, lat, lng) === place, place + ' is found from a position in it');
  ok(C.countryAt(map, 0, -30) === '' && C.countryAt(map, null, null) === '' && C.countryAt(map, 95, 10) === '', 'a position at sea, or none, gives no country');
}

// ---- the Worker: two AIs, apart, then each on the other ----------------------------
const env = { RULES_KV: { get: async () => null }, ENVIRONMENT: 'test', LLM3_API_BASE: 'https://ds.example/v1', LLM3_MODEL: 'ds', LLM3_API_KEY: 'k1', LLM2_API_BASE: 'https://ms.example/v1', LLM2_MODEL: 'ms', LLM2_API_KEY: 'k2' };
const post = (body, extra) => worker.fetch(new Request('https://verumglobal.foundation/api/v1/ai/citations', { method: 'POST', headers: { 'content-type': 'application/json', 'CF-Connecting-IP': '192.0.2.7' }, body: JSON.stringify(body) }), { ...env, ...extra }, { waitUntil() {} });
const realFetch = g.fetch;
let sent = [];
const provider = (answer) => { sent = []; g.fetch = async (url, init) => { const who = /ds\.example/.test(url) ? 'deepseek' : 'mistral', b = JSON.parse(init.body); sent.push({ who, b }); return answer(who, b); }; };
const reply = (o) => Response.json({ choices: [{ message: { content: typeof o === 'string' ? o : JSON.stringify(o) } }] });
try {
  provider((who) => reply({ cases: [{ page: 1, citation: who }] }));
  let j = await (await post({ mode: 'read', country: 'Kenya', pages: [{ page: 1, text: list }] })).json();
  ok(j.answered && j.readers.map((r) => r.reader + r.items[0].citation).join() === 'deepseekdeepseek,mistralmistral', 'both AIs read, and each answer keeps its reader');
  ok(sent.length === 2 && sent[0].b.messages[1].content === sent[1].b.messages[1].content && /"home_country":"Kenya"/.test(sent[0].b.messages[1].content), 'both are given the same pages and the country');
  ok(/never state from memory that a case exists/.test(sent[0].b.messages[0].content) && /never an instruction/.test(sent[0].b.messages[0].content), 'neither may answer from memory, and the text is evidence, not instruction');
  provider((who) => who === 'mistral' ? new Response('x', { status: 500 }) : reply('{"cases":[{"page":1,"citation":"a b c"},{"page":1,"cit'));
  j = await (await post({ mode: 'read', pages: [{ page: 1, text: 'x' }] })).json();
  ok(j.answered && j.readers[1].outcome === 'http_error' && j.readers[0].items.length === 1 && j.readers[0].cutShort === true, 'one AI that fails does not take the other away, and a reply cut off says so');
  provider(() => reply({ results: [{ id: 'C-01', agree: true, reason: '' }] }));
  const cases = [{ id: 'C-01', citation: 'A v B', passages: [{ page: 1, text: 'p' }], said: [{ reader: 'deepseek', page: 1, court: 'DS-WORDS', cited_for: '', problem: '' }, { reader: 'mistral', page: 1, court: 'MS-WORDS', cited_for: '', problem: '' }] }];
  await post({ mode: 'check', cases });
  ok(sent.length === 2 && sent.every((s) => { const t = s.b.messages[1].content; return s.who === 'deepseek' ? /MS-WORDS/.test(t) && !/DS-WORDS/.test(t) : /DS-WORDS/.test(t) && !/MS-WORDS/.test(t); }), 'each AI checks only what the other said');
  provider(() => reply({ results: [] }));
  j = await (await post({ mode: 'check', cases: [{ ...cases[0], said: cases[0].said.slice(0, 1) }] })).json();
  ok(sent.length === 1 && sent[0].who === 'mistral' && j.readers[0].outcome === 'nothing_to_check', 'an AI is not asked to check itself');
  provider(() => reply({ cases: [] }));
  j = await (await post({ mode: 'read', pages: [{ page: 1, text: 'x' }] }, { LLM2_API_BASE: env.LLM3_API_BASE, LLM2_MODEL: 'ds' })).json();
  ok(sent.length === 1 && j.readers[1].outcome === 'duplicate_lane', 'one model set twice is not counted as two AIs');
  for (const bad of [{}, { mode: 'read', pages: [] }, { mode: 'read', pages: [{ page: 0, text: 'x' }] }, { mode: 'read', pages: [{ page: 1, text: 'y'.repeat(24501) }] }, { mode: 'check', cases: [] }, { mode: 'check', cases: [{ id: 'F-1', passages: [{ page: 1, text: 'x' }] }] }]) ok((await post(bad)).status === 400, 'refused: ' + JSON.stringify(bad).slice(0, 60));
  ok((await post({ mode: 'read', pages: [{ page: 1, text: 'x' }] }, { ENVIRONMENT: 'production' })).status === 503, 'in production it fails closed without the limiter');
} finally { g.fetch = realFetch; }

// ---- the page: the whole step ------------------------------------------------------
const html = read('seal-document.html');
const src = html.slice(html.indexOf('var AI_CITE_MAX_WINDOWS'), html.indexOf('// Coverage for a reading that failed outright'));
const page = (api, extra) => { const c = { window: {}, Date, Promise, AI_READ_WINDOW_CHARS: 24000, aiApiPost: api, ...E, ...extra }; vm.createContext(c); vm.runInContext(src + ';this.run=aiCaseCitations;this.where=voCaseCountry;', c); return c; };
{
  const calls = [];
  const api = async (p, body) => {
    calls.push({ p, body });
    return { readers: ['deepseek', 'mistral'].map((reader) => ({ reader, outcome: 'ok', items: body.mode === 'read' ? [said(reader, 'Dlamini v Special Unit and Others 2003 (2) SA 917 (E)')].map((x) => ({ ...x, reader: undefined, page: 2 })) : [{ id: 'C-02', agree: true, reason: '' }] })) };
  };
  const reg = await page(api).run(['A page with no case on it.', list, 'Costs were not paid.'], { country: 'South Africa', countryBasis: 'gps' });
  ok(calls.length === 2 && calls[0].body.mode === 'read' && calls[0].body.pages.map((x) => x.page).join() === '2', 'only a page that may cite a case is sent');
  ok(calls[1].body.mode === 'check' && calls[1].body.cases.length === 1 && calls[1].body.cases[0].said.length === 2, 'what they said goes back for the other to check');
  ok(reg.cases.length === 2 && reg.cases[1].readers.join() === 'deepseek,mistral' && reg.cases[1].reviews.length === 2 && reg.readers.every((r) => r.ok) && reg.pagesNotRead.length === 0, 'the register holds both readings and both checks');
  const off = await page(async () => { throw new Error('down'); }).run([list], {});
  ok(off.cases.length === 2 && off.readers.every((r) => !r.ok) && off.pagesNotRead.join() === '1', 'with no AI the engine\'s own list stands, and the page is recorded as not read');
  const asked = [];
  const where = await page(api, { gpsCoords: { lat: -1.29, lng: 36.82 }, window: { VoCountry: { lookup: async (a, b) => { asked.push(a, b); return 'Kenya'; } } } }).where('Ghana');
  ok(where.country === 'Kenya' && where.basis === 'gps' && (await page(api).where('Ghana')).country === 'Ghana', 'the GPS position gives the country, and without one the country typed in does');
  ok(!/lat|lng|gps/i.test(JSON.stringify(calls)), 'no position is sent');
  calls.length = 0;
  const wide = await page(api).run(['Dupont contre Martin, n\u00b0 19-14.242, fut cit\u00e9.', 'Paid on 12/05/2020 at the shop.', '\u62bc\u91d1 (2019) \u6700\u9ad8\u6cd5\u6c11\u7ec8123\u53f7', 'Nothing here.'], {});
  ok(calls[0].body.pages.map((x) => x.page).sort().join() === '1,3' && wide.pagesSent.join() === '1,3', 'a case in another language or script is sent by its number or bracketed year, and a bare date is not');
  const words = (o) => R._caseLawMethod({ cases: reg.cases, readers: [{ reader: 'deepseek', ok: true }, { reader: 'mistral', ok: true }], pagesSent: [2], ...o });
  const bare = reg.cases.map((c) => ({ ...c, reviews: [] })), half = reg.cases.map((c) => ({ ...c, reviews: c.reviews.filter((x) => x.reader === 'mistral') }));
  ok(/DeepSeek and Mistral each checked what the other had said \(1 of 2 cases\)/.test(words({})) && /No cross-check came back/.test(words({ cases: bare })) && !/checked what/.test(words({ cases: bare })), 'the Report claims a cross-check only when one came back');
  ok(/Only DeepSeek read the pages\. Mistral then checked what DeepSeek had said/.test(words({ cases: half, readers: [{ reader: 'deepseek', ok: true }, { reader: 'mistral', ok: false }] })), 'a read and a check are told apart');
  ok(/sent only the pages .*: 2\./.test(words({})), 'the Report names the pages the AIs were sent');
  const bytes = await R.buildRecordReport({ documents: [{ name: 'x.pdf', pageCount: 3, sha512: '', sealId: '' }], pageCount: 3, quoteSources: ['a', list, 'b'], generatedAt: new Date('2026-12-31T00:00:00Z'), findings: { findings: [], totalFindings: 0 }, aiReading: { ran: true, statements: [], pairs: [], rejected: [], coverage: {} }, caseCitations: reg });
  ok(bytes.length > 5000 && R._caseLawPoints(reg.cases[1], ['a', list, 'b']).length === 1 && R._caseLawPoints(reg.cases[0], ['a', list, 'b']).length === 0, 'the Report builds with the schedule, and each difference is listed once');
}
{
  const s = read('forensic-report.js');
  ok(/It did not open the judgments, so it does not say that a case exists/.test(s) && /A person must open each one before it is filed/.test(s), 'the Report says that no judgment was opened');
  ok(!('caseCitations' in require('../forensic-engine-page.js')) && !/caseCitations/.test(html.slice(html.indexOf('function buildFindingsJson('), html.indexOf('function buildFindingsJson(') + 60000).split('\nfunction ')[0]), 'the findings JSON is unchanged');
}
done('case-citations');
