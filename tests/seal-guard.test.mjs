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

// ---- the live seal page wires the guard into the pipeline ----
const sealPage = readFileSync('seal-document.html', 'utf8');
ok(/var _reseal = window\.VoSealGuard\.resealDecision\(chain, window\._voResealConfirmedFor, sha256\);/.test(sealPage),
  'the pipeline asks VoSealGuard.resealDecision right after existing-seal detection');
ok(/if \(_reseal\.action === 'block'\) \{[\s\S]{0,260}?showResealGuard\(chain, sha256\);[\s\S]{0,120}?return;/.test(sealPage),
  'a block shows the guard and stops the pipeline');
ok(sealPage.indexOf('resealDecision(chain') > -1 && sealPage.indexOf('resealDecision(chain') < sealPage.indexOf('_pipelineFileBytes = fileBytes'),
  'the guard stops BEFORE any pipeline state is stored for the file');
ok(/<div class="results" id="resealGuard"><\/div>/.test(sealPage), 'the dedicated #resealGuard container exists (NEVER #results)');
ok(sealPage.includes('This document is already sealed') && /href="\/verify\.html"/.test(sealPage) && sealPage.includes('the original seal remains the one that verifies the document'),
  'the guard names the existing seal, explains a second seal never replaces the first, and routes to verify.html');
ok(/id="resealConfirmBox"[\s\S]{0,900}?id="resealConfirmBtn" onclick="confirmChainedReseal\(\\'/.test(sealPage) && /id="resealConfirmBtn"[^>]*disabled/.test(sealPage),
  'a chained re-seal needs the explicit checkbox before its button enables');
ok(/confirmChainedReseal\(fileSha256\) \{[\s\S]{0,700}?window\._voResealConfirmedFor = fileSha256;[\s\S]{0,300}?await startSealing\(\);/.test(sealPage),
  'confirmation is keyed to the file hash and re-enters through the button\'s own path (payment gates still apply)');

console.log(`\n[seal-guard] PASS=${pass} FAIL=${fail}`);
if (fail > 0) { console.log('[seal-guard] FAILURES'); process.exit(1); }
console.log('[seal-guard] ALL GREEN');
