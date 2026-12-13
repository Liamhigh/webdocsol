/**
 * Public-claims regression guard (13 December 2026).
 *
 * The seal maths and the verify page were already careful. The homepage was
 * not. It promised a "constitutional HMAC" that appears nowhere in the code,
 * PDF/A-3B export that was never implemented, a "Silence Ledger" with no
 * subsystem behind it, and that the platform "satisfies all four Daubert
 * criteria" -- on a page whose neighbouring card had already been softened to
 * say it does NOT claim Daubert compliance. Two cards contradicting each other
 * is the shape of claim an opposing expert quotes.
 *
 * The green tick was described as proof a document is "genuine". It is not. The
 * seal travels inside the file, so a re-sealed copy gets its own tick; what
 * fixes the date is the Bitcoin receipt. A tick proves the file matches the
 * seal it carries, nothing more.
 *
 * The seal page advertised "AES-256 password protection" for the PDF delivery
 * path. That path is RC4-128 revision 3 (pdf-encrypt.js). AES-256-GCM is real,
 * but it is the .voice container, not the PDF. The label is now the code.
 *
 * This suite holds those corrections in place, and guards the two structural
 * fixes that came with them: a Content-Security-Policy on the verify page
 * (there was none at all), a metadata-sharing box that is opt-in rather than
 * pre-ticked, and an hourly usage reservation on every AI endpoint (only
 * /api/v1/ai/verify-findings had one, so nine could be looped from a script).
 */
import fs from 'node:fs';
import path from 'node:path';

const read = (f) => fs.readFileSync(path.join(process.cwd(), f), 'utf8');

let pass = 0, fail = 0;
const ok = (c, n) => { if (c) pass++; else { fail++; console.error('  FAIL: ' + n); } };

console.log('======================================================');
console.log('RUN  public-claims.test.mjs');
console.log('======================================================\n');

const HOME = ['index.html', 'preview-index.html'];

// --- 1. The homepage must not promise what the code does not do -------------
for (const file of HOME) {
  const src = read(file);
  ok(!/constitutional HMAC|content hash \+ metadata hash \+ constitutional/i.test(src),
    file + ': no "constitutional HMAC" -- no HMAC exists in the codebase');
  ok(!/satisfies all four Daubert criteria|complies at all four Daubert criteria/i.test(src),
    file + ': does not claim to satisfy the four Daubert criteria');
  ok(!/exported as PDF\/A-3B|as PDF\/A-3B with embedded metadata/i.test(src),
    file + ': does not claim PDF/A-3B export');
  ok(!/Silence Ledger/i.test(src),
    file + ': no "Silence Ledger" -- no such subsystem exists');
  ok(!/green tick if genuine/i.test(src),
    file + ': the green tick is not described as proof a document is genuine');
  ok(!/proves its own authenticity/i.test(src),
    file + ': no claim that a document "proves its own authenticity"');
}

// --- 2. ...and must say the honest thing instead ----------------------------
{
  const home = read('index.html');
  ok(/does not claim to satisfy the Daubert criteria/i.test(home),
    'homepage states plainly that it does not claim Daubert compliance');
  ok(/does not export PDF\/A-3B/i.test(home),
    'homepage states plainly that it does not export PDF/A-3B');
  ok(/is not proof that the document is genuine/i.test(home) &&
     /What fixes the date is the Bitcoin receipt/i.test(home),
    'homepage says the tick is not proof of genuineness and names the receipt as the date proof');
  ok(/It does not prove the document is true, who wrote it/i.test(home),
    'the Bitcoin anchor is described as a time proof, not a truth proof');
}

// --- 3. What the Port Shepstone court did and did not do --------------------
{
  const home = read('index.html');
  ok(!/presented for admission under ECT Act/i.test(home),
    'homepage does not imply the sealed evidence was admitted');
  ok(/No court has verified, accepted or endorsed the sealed evidence/i.test(home),
    'homepage disclaims judicial validation of the evidence, matching the Constitution');
}

// --- 4. The seal page names the encryption it actually uses -----------------
{
  const seal = read('seal-document.html');
  ok(!/Optional AES-256 password protection/i.test(seal),
    'the seal page no longer labels the PDF path AES-256');
  ok(/RC4-128, revision 3/i.test(seal),
    'the seal page names RC4-128 revision 3 for the PDF password path');
  ok(/Voice-note files use AES-256-GCM/i.test(seal),
    'and says where AES-256-GCM actually applies');
  ok(!/an AES-encrypted sealed PDF/i.test(seal),
    'the seal-page comment about encrypted PDFs says RC4, matching pdf-encrypt.js');
  const enc = read('pdf-encrypt.js');
  ok(/RC4-128, revision 3/i.test(enc) && /function rc4\(/.test(enc),
    'pdf-encrypt.js is RC4-128 revision 3, so the label matches the implementation');
}

// --- 5. The verify page: CSP, consent, and escaped output -------------------
{
  const v = read('verify.html');
  const csp = (v.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)"/) || [])[1] || '';
  ok(csp.length > 0, 'verify.html ships a Content-Security-Policy (there was none)');
  ok(/object-src 'none'/.test(csp), 'the CSP closes <object>/<embed>');
  ok(/base-uri 'self'/.test(csp), 'the CSP blocks <base> injection');
  ok(/connect-src[^;]*mempool\.space/.test(csp) && /connect-src[^;]*blockstream\.info/.test(csp),
    'the CSP still allows the two Bitcoin explorers the page queries');
  ok(/connect-src[^;]*opentimestamps\.org/.test(csp),
    'the CSP still allows the OpenTimestamps calendar pools');

  ok(/<input type="checkbox" id="shareMetaOptIn">/.test(v),
    'the verification-metadata share box is opt-in, not pre-ticked');
  ok(!/<input type="checkbox" id="shareMetaOptIn" checked>/.test(v),
    'nothing is shared before the user ticks the box');

  ok(v.includes('esc(pdfSeal.error)'),
    'a pdf.js error string is escaped before it reaches innerHTML');
  ok(v.includes('esc(hashHex)'),
    'the displayed file fingerprint is escaped before it reaches innerHTML');
}

// --- 6. Every AI endpoint reserves usage before calling a provider ----------
{
  const w = read('worker/verum-rules.js');
  const handlers = [
    ['handleAiTranscribe', 'transcribe'],
    ['handleAiGatekeep', 'gatekeep'],
    ['handleAiClassify', 'classify'],
    ['handleAiAssess', 'assess'],
    ['handleAiSweep', 'sweep'],
    ['handleAiNarrate', 'narrate'],
    ['handleAiHumanReport', 'human-report'],
    ['handleAiVerifyLaw', 'verify-law']
  ];
  for (const [fn, scope] of handlers) {
    const at = w.indexOf('async function ' + fn + '(request, env2) {');
    ok(at > 0, fn + ': handler exists');
    const head = w.slice(at, at + 400);
    ok(head.includes('reserveAiUsage(request, env2, "' + scope + '")'),
      fn + ': reserves hourly usage before calling a provider');
  }
  ok(w.includes('async function reserveAiUsage('),
    'a shared usage reservation helper exists for the AI endpoints');
  ok(w.includes("verifierSha256(\"ai:\" + scope"),
    'the reservation is namespaced per endpoint, so one endpoint cannot starve another');
  ok(w.includes('binding.idFromName'),
    'the reservation uses the same Durable Object counter as the finding verifier');
  ok(/async function reserveAiUsage[\s\S]{0,600}Fails? OPEN|FAIL OPEN/.test(w) ||
     /FAIL OPEN/.test(w.slice(w.indexOf('async function reserveAiUsage') - 900, w.indexOf('async function reserveAiUsage'))),
    'the helper documents that an unbound limiter fails open, so dev and tests still run');
  // The finding verifier keeps its own, provider-count-scaled reservation.
  const fv = w.indexOf('async function handleAiFindingVerification');
  ok(w.slice(fv, fv + 2500).includes('reserveFindingVerifierUsage'),
    'the finding verifier still reserves units per provider before calling');
}

console.log('\n[public-claims] PASS=' + pass + ' FAIL=' + fail);
if (fail) process.exit(1);
console.log('[public-claims] ALL GREEN');
