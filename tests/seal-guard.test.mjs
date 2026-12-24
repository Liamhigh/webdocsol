/**
 * Seal Guard enforces the founder invariant:
 *   "The only genuine Verum output is a sealed output.
 *    No seal = Verum Omnis never issued it."
 *
 * These tests prove the exit gate cannot be tricked into releasing an unsealed
 * PDF, while still letting genuinely-sealed documents and non-PDF artefacts
 * (e.g. .ots receipts) through. Detection must match the shipped verify.html
 * scanner: both plain-ASCII and pdf-lib's UTF-16BE-hex Info encodings, across
 * all three seal schemes.
 */
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const require = createRequire(import.meta.url);
const G = require('../seal-guard.js');

let pass = 0, fail = 0;
const ok = (c, n) => { if (c) pass++; else { fail++; console.error('  FAIL: ' + n); } };
const throws = (fn, code, n) => {
  try { fn(); fail++; console.error('  FAIL: ' + n + ' (did not throw)'); }
  catch (e) { if (!code || e.code === code) pass++; else { fail++; console.error('  FAIL: ' + n + ' (wrong code: ' + e.code + ')'); } }
};

console.log('======================================================');
console.log('RUN  seal-guard.test.mjs');
console.log('======================================================\n');

const HASH = 'a'.repeat(128);
const SEAL_ID = 'VO-ABC12345';

// Helper: bytes from a string (latin1), so we exercise the Uint8Array path.
const bytes = (s) => Uint8Array.from(s, (c) => c.charCodeAt(0) & 0xff);
const pdf = (body) => '%PDF-1.7\n' + body + '\n%%EOF';

// ---- isSealed: positive cases (every scheme, both encodings) ----
ok(G.isSealed(pdf(`/Subject (VO-SEAL2|${HASH}|${SEAL_ID})`)), 'VO-SEAL2 plain-ASCII detected');
ok(G.isSealed(pdf(`/Subject (VO-SEAL|${HASH}|${SEAL_ID})`)), 'VO-SEAL legacy plain-ASCII detected');
ok(G.isSealed(pdf(`/Subject (SEAL-CERT|${'b'.repeat(128)}|${SEAL_ID})`)), 'SEAL-CERT plain-ASCII detected');
ok(G.isSealed(pdf('xx ' + G._utf16Hex('VO-SEAL2|' + HASH + '|' + SEAL_ID) + ' yy')),
  'VO-SEAL2 UTF-16BE-hex (pdf-lib form) detected');
ok(G.isSealed(pdf('xx ' + G._utf16Hex('VO-SEAL2|').toLowerCase() + ' yy')),
  'UTF-16BE-hex detected case-insensitively (lower-case hex)');
ok(G.isSealed(bytes(pdf(`/Subject (VO-SEAL2|${HASH}|${SEAL_ID})`))), 'detects seal in a Uint8Array (not just string)');

// ---- isSealed: negative cases ----
ok(!G.isSealed(pdf('a perfectly ordinary unsealed document body')), 'unsealed PDF body -> not sealed');
ok(!G.isSealed(''), 'empty input -> not sealed');
ok(!G.isSealed(null), 'null input -> not sealed');
ok(!G.isSealed(pdf('VO-SEALED-BRANDING but no real marker')), 'lookalike text without a real marker -> not sealed');

// ---- isPdf ----
ok(G.isPdf(pdf('x')), 'recognises %PDF- magic (string)');
ok(G.isPdf(bytes(pdf('x'))), 'recognises %PDF- magic (bytes)');
ok(!G.isPdf('just some text'), 'non-PDF text -> not a PDF');

// ---- assertSealed ----
ok(G.assertSealed(pdf(`/Subject (VO-SEAL2|${HASH}|${SEAL_ID})`)) === true, 'assertSealed passes a sealed doc');
throws(() => G.assertSealed(pdf('unsealed body'), 'sealed.pdf'), 'VO_UNSEALED',
  'assertSealed throws VO_UNSEALED on an unsealed PDF');

// ---- the core threat: an unsealed file must never be released as a PDF ----
throws(() => G.sealedObjectURL(bytes(pdf('unsealed body')), { filename: 'x-sealed.pdf' }), 'VO_UNSEALED',
  'sealedObjectURL refuses an unsealed PDF (the forgery-protection gate)');

// ---- resealDecision: an already-sealed document is never re-sealed by default ----
// Owner report, 7 December 2026: the pipeline detected a prior seal, printed
// "Found: VO-…" as a status note and sealed over it anyway. Detection without
// a stop is a chain the user never asked for. Synthetic seal ids only.
const PRIOR1 = [{ sealId: 'VO-AAAABBBBCCCC' }];
const PRIOR2 = [{ sealId: 'VO-AAAABBBBCCCC' }, { sealId: 'VO-DDDDEEEEFFFF' }];
const FILEHASH = 'f'.repeat(64);
ok(G.resealDecision([], null, FILEHASH).action === 'proceed', 'resealDecision: no prior seals -> proceed');
ok(G.resealDecision(null, null, FILEHASH).action === 'proceed', 'resealDecision: a null chain -> proceed');
let rd = G.resealDecision(PRIOR1, null, FILEHASH);
ok(rd.action === 'block' && rd.priorSeals.join(',') === 'VO-AAAABBBBCCCC', 'resealDecision: a prior seal blocks by default and names it');
rd = G.resealDecision(PRIOR2, null, FILEHASH);
ok(rd.action === 'block' && rd.priorSeals.length === 2, 'resealDecision: a two-deep chain blocks and names both seals');
rd = G.resealDecision(PRIOR1, FILEHASH, FILEHASH);
ok(rd.action === 'chain' && rd.priorSeals[0] === 'VO-AAAABBBBCCCC', 'resealDecision: a confirmation keyed to this exact file allows the chained re-seal');
ok(G.resealDecision(PRIOR1, 'e'.repeat(64), FILEHASH).action === 'block', 'resealDecision: a confirmation for a DIFFERENT file never blesses this one');
ok(G.resealDecision(PRIOR1, FILEHASH, '').action === 'block', 'resealDecision: a confirmation with no file hash to match still blocks');
ok(G.resealDecision([{}], null, FILEHASH).priorSeals[0] === 'unknown', 'resealDecision: a chain entry without a seal id is named "unknown"');

// ---- checkSeal: a sealed document put back in is recognised by its SHA-512 ----
// Founder ruling 27, 24 December 2026. The seal is made the way the page makes it:
// the Subject holds the hash of the file as it is with zeros in the hash's place.
const PDFLib = require('../vendor/pdf-lib.min.js');
const sha512 = (b) => createHash('sha512').update(b).digest('hex');
const ZERO = '0'.repeat(128), ORIG = 'c'.repeat(128);
async function sealedPdf(text, sealId, when) {
  const d = await PDFLib.PDFDocument.create();
  const f = await d.embedFont('Helvetica');
  for (const t of [].concat(text)) d.addPage([300, 300]).drawText(t, { x: 20, y: 200, size: 10, font: f });
  d.setCreationDate(new Date(when)); d.setModificationDate(new Date(when));
  d.setSubject('VO-SEAL2|' + ZERO + '|' + sealId + '|ORIG:' + ORIG);
  const b = Buffer.from(await d.save({ useObjectStreams: false }));
  const at = b.indexOf(G._utf16Hex('VO-SEAL2|' + ZERO));
  const hash = sha512(b).toUpperCase();
  b.write(G._utf16Hex('VO-SEAL2|' + hash), at, 'latin1');
  return { bytes: new Uint8Array(b), subject: 'VO-SEAL2|' + hash + '|' + sealId + '|ORIG:' + ORIG };
}
const S1 = await sealedPdf(['Synthetic page one.', 'Synthetic page two.'], 'VO-AAAA11112222', '2026-12-01T08:00:00Z');
let cs = await G.checkSeal(S1.bytes, S1.subject);
ok(cs && cs.state === 'MATCHES' && cs.sealId === 'VO-AAAA11112222' && cs.fileSha512 === sha512(S1.bytes) && cs.origSha512 === ORIG,
  'checkSeal: an untouched sealed file MATCHES, with its own SHA-512 and the hash it was sealed from');
const cut = S1.bytes.slice(); cut[60] ^= 1;
ok((await G.checkSeal(cut, S1.subject)).state === 'DIFFERS', 'checkSeal: one changed byte is DIFFERS');
const again = await PDFLib.PDFDocument.load(S1.bytes);
const resaved = new Uint8Array(await again.save({ useObjectStreams: false }));
ok((await G.checkSeal(resaved, again.getSubject())).state === 'DIFFERS', 'checkSeal: a file opened and saved again is DIFFERS');
ok((await G.checkSeal(S1.bytes, S1.subject.replace(/^VO-SEAL2/, 'VO-SEAL'))).state === 'NO_FILE_HASH',
  'checkSeal: an older seal without the file hash is never called a match');
ok(await G.checkSeal(S1.bytes, '') === null && await G.checkSeal(S1.bytes, 'Invoice 12') === null && await G.checkSeal(S1.bytes, 'VO-SEAL2|short|VO-AAAA11112222') === null,
  'checkSeal: a file that names no seal has none');

// ---- the live seal page: what it does with a sealed file ----
const sealPage = readFileSync('seal-document.html', 'utf8');
const cutPage = (from, to) => sealPage.slice(sealPage.indexOf(from), sealPage.indexOf(to, sealPage.indexOf(from)));
const I = new Function('window', 'PDFDocument', 'voReadFileBytes', 'computeSHA512', 'computeSHA256', 'File',
  '"use strict";' + cutPage('var VO_OWN_OUTPUT_NAME_RE', "document.getElementById('uploadZone').addEventListener('click'") +
  '\nreturn { read: voReadIntake, prepare: voPrepareIntake, sources: voRunSources, documents: voRunDocuments, ownPages: function () { return voBundleOwnOutputPages; }, lines: voKeptSealLines };')(
  { VoSealGuard: G, PDFLib }, PDFLib.PDFDocument, async (f) => f.bytes, async (b) => sha512(b),
  async (b) => createHash('sha256').update(b).digest('hex'),
  class { constructor(parts, name) { this.name = name; this.bytes = new Uint8Array(Buffer.concat(parts.map((x) => Buffer.from(x)))); } });
const plain = async (text) => { const d = await PDFLib.PDFDocument.create(); d.addPage([300, 300]).drawText(text, { x: 20, y: 200, size: 10 }); return new Uint8Array(await d.save()); };
const F = (name, b) => ({ name, bytes: b });
const pagesOf = async (b) => (await PDFLib.PDFDocument.load(b)).getPageCount();
const S2 = await sealedPdf('Synthetic later page.', 'VO-BBBB33334444', '2026-12-10T08:00:00Z');
const n1 = F('new-1.pdf', await plain('New one.')), n2 = F('new-2.pdf', await plain('New two.'));
const orig = F('bundle-sealed.pdf', S1.bytes);
{
  // The original bundle with new documents, dropped in any order.
  const k = await I.read([n1, F('later-sealed.pdf', S2.bytes), orig, n2]);
  ok(k.kept.map((x) => x.name).join() === 'bundle-sealed.pdf,later-sealed.pdf' && k.fresh.length === 2 && k.changed.length === 0,
    'intake: sealed files are kept, the oldest seal first; only the unsealed documents are new');
  await I.prepare(k, true);
  ok(await pagesOf(k.sealNow.bytes) === 2 && k.file === k.sealNow, 'intake: what gets sealed holds the new documents and nothing else');
  ok(await pagesOf(k.corpus) === 5 && k.order.map((x) => x.name + ':' + x.from + '-' + x.to).join() === 'bundle-sealed.pdf:1-2,later-sealed.pdf:3-3,new-1.pdf:4-4,new-2.pdf:5-5',
    'intake: everything is read together, and the original bundle keeps its page numbers');
  ok(Buffer.compare(Buffer.from(k.kept[0].bytes), Buffer.from(S1.bytes)) === 0, 'intake: the sealed file is untouched, byte for byte');
  const src = I.sources(k, { name: 'evidence-bundle-2-docs-sealed.pdf', front: 1, sealId: 'VO-CCCC55556666', sha512: 'd'.repeat(128), sealedAt: '2026-12-24T10:00:00Z' }, 5);
  ok(src.map((x) => [x.sealId, x.before, x.from, x.to].join(' ')).join() === 'VO-AAAA11112222 true 1 2,VO-BBBB33334444 true 3 3,VO-CCCC55556666 false 4 5',
    'sources: every seal of the run, in page order, with which were there before');
  ok(src[0].sha512 === sha512(S1.bytes) && src[0].sealedAt === '2026-12-01T08:00:00.000Z' && src[2].files.length === 2, 'sources: the original keeps its own SHA-512 and date; the new seal lists its documents');
  const docs = I.documents(src, { name: 'evidence-bundle-2-docs.pdf', sealId: 'VO-CCCC55556666', pageCount: 5 });
  ok(docs.length === 3 && docs[0].pageCount === 2 && docs[0].sealId === 'VO-CCCC55556666', 'documents: this run\'s own file first, with its own page count');
}
{
  const k = await I.prepare(await I.read([orig]), true);
  ok(k.sealNow === null && k.file === orig && k.corpus === null, 'intake: a sealed document on its own is read as it is and nothing is sealed');
  ok(I.sources(k, null, 2).length === 1 && I.sources(k, null, 2)[0].to === 2, 'sources: a sealed document on its own is its own source');
  ok(/its SHA-512 matches that seal/i.test(I.lines(k.kept)[0]) && /not sealed again/.test(I.lines(k.kept)[0]), 'the page says that it matched and was not sealed again');
  const seal = await I.prepare(await I.read([orig, n1]), false);
  ok(seal.corpus === null && seal.sealNow === n1, 'intake: with no report asked for, only the new document is touched');
}
{
  const k = await I.read([F('bundle-sealed.pdf', cut), n1]);
  ok(k.kept.length === 0 && k.changed.length === 1 && k.changed[0].seal.sealId === 'VO-AAAA11112222' && k.fresh.length === 2, 'intake: a sealed file that has changed is never read as the sealed original');
  const none = await I.prepare(await I.read([n1, n2]), true);
  ok(I.sources(none, null, 2) === null && none.corpus === null, 'intake: with nothing sealed before, a run is what it always was');
  const own = await I.prepare(await I.read([F('bundle-forensic-report-sealed.pdf', S2.bytes), orig, n1]), true);
  ok(own.order.map((x) => x.name).join() === 'bundle-sealed.pdf,new-1.pdf,bundle-forensic-report-sealed.pdf' && I.ownPages().join() === '4', 'intake: an earlier report put back in comes last and its pages are not evidence');
}

// ---- the guard is only for a file that no longer matches its seal ----
const run = cutPage('async function voStartSealingRun', '\n// ==================== ');
const at = (x) => run.indexOf(x);
ok(at('await voReadIntake(chosen)') > 0 && at('resealDecision(intake.changed.map') > at('await voReadIntake(chosen)') && !/resealDecision\(chain/.test(sealPage),
  'the pipeline asks resealDecision about the changed files only');
ok(/\.action === 'block'\) \{\s*showResealGuard\(intake\.changed, _changedKey\);\s*return;/.test(run), 'a block shows the guard and stops the pipeline');
ok(at('showResealGuard(') < at('runForensicEngine(') && at('showResealGuard(') < at('_pipelineFileBytes = fileBytes'), 'the guard stops BEFORE the scan and before any pipeline state is stored');
ok((run.match(/runForensicEngine\(/g) || []).length === 1 && at('runForensicEngine(scanBytes') > 0, 'a run scans once, over the sealed and the new pages together');
ok(/<div class="results" id="resealGuard"><\/div>/.test(sealPage), 'the dedicated #resealGuard container exists (NEVER #results)');
const guardFn = cutPage('function showResealGuard', '\nasync function confirmChainedReseal');
ok(/changed since/.test(guardFn) && /does not match that seal/.test(guardFn) && /href="\/verify\.html"/.test(guardFn) && /original seal is untouched/.test(guardFn),
  'the guard names the seal, says the file has changed since, and routes to verify.html');
ok(/id="resealConfirmBox"[\s\S]{0,900}?id="resealConfirmBtn" onclick="confirmChainedReseal\(\\'/.test(sealPage) && /id="resealConfirmBtn"[^>]*disabled/.test(sealPage),
  'sealing a changed file as a new document needs the explicit checkbox before its button enables');
ok(/confirmChainedReseal\(fileSha256\) \{[\s\S]{0,700}?window\._voResealConfirmedFor = fileSha256;[\s\S]{0,300}?await startSealing\(\);/.test(sealPage),
  'confirmation is keyed to the file hash and re-enters through the button\'s own path (payment gates still apply)');
ok(!/seal again for chain|This document is already sealed/i.test(sealPage), 'the page no longer asks anyone to seal a sealed document again');

console.log(`\n[seal-guard] PASS=${pass} FAIL=${fail}`);
if (fail > 0) { console.log('[seal-guard] FAILURES'); process.exit(1); }
console.log('[seal-guard] ALL GREEN');
