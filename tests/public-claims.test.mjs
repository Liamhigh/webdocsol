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
 * path. That path is RC4-128 revision 3 (pdf-encrypt.js). AES-256 is real, but it
 * is the ZIP of voice notes and the .voice container, not the PDF. The label is now the code.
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
  ok(/A tick proves this exact file matches the sealed record; a re-sealed copy carries its own seal and tick/i.test(home) &&
     /What fixes the date is the Bitcoin receipt/i.test(home),
    'homepage says the tick proves the file matches the sealed record, notes a re-sealed copy, and names the receipt as the date proof');
  ok(home.includes('A seal proves the truth of the record: the sealed original is an exact, byte-for-byte copy of the evidence as it existed at the anchored timestamp, and it can never be changed afterwards.'),
    'the Bitcoin anchor section states that a seal proves the truth of the record');
  for (const f of ['index.html', 'preview-index.html', 'verify.html', 'verify-certificate.js', 'seal-document.html', 'forensic-report.js']) {
    ok(!/does not (?:prove|verify|show) (?:the truth|truth|the document is true|that what it says is true|that the contents are true)|not the truth of/i.test(read(f)),
      f + ': no seal, hash or anchor line denies the truth of the record');
  }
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
  ok(/Voice notes are handed over in a ZIP locked with your password \(AES-256\)/.test(seal),
    'and says where AES-256 actually applies');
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
  ok(w.includes('binding.idFromName("ai:" + scope)'),
    'general AI reservations use a separate Durable Object per endpoint');
  ok(w.includes('ai_usage_limiter_fail_open') && w.includes('usage_limiter_unavailable'),
    'limiter failures are logged outside production and fail closed in production');
  // The finding verifier keeps its own, provider-count-scaled reservation.
  const fv = w.indexOf('async function handleAiFindingVerification');
  ok(w.slice(fv, fv + 2500).includes('reserveFindingVerifierUsage'),
    'the finding verifier still reserves units per provider before calling');
}

// --- 7. Claims about the engine itself, checked against the engine ----------
// The founder's ruling (AGENTS.md) is that the 63 detectors ARE the Nine-Brain
// architecture, and the report prints "every detector belongs to exactly one
// brain". The page described nine AI models in consensus that eliminate
// hallucination -- a machine that does not exist.
for (const file of HOME) {
  const src = read(file);
  ok(!/Nine-Brain Consensus Engine/i.test(src),
    file + ': no "Nine-Brain Consensus Engine" -- the brains are detectors, not models');
  ok(!/nine specialized AI modules/i.test(src),
    file + ': does not claim nine specialised AI modules analysing simultaneously');
  ok(!/eliminates hallucination/i.test(src),
    file + ': makes no absolute "eliminates hallucination" claim');
  ok(/63 detectors/i.test(src) && /belongs to exactly one brain/i.test(src),
    file + ': describes the registry it actually has, with the one-brain-per-detector rule');
  // The nine brains are real and must stay named: the page once said there were
  // nine AI models, then (over-corrected) read as if there were no nine brains.
  for (const b of ['B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'B7', 'B8', 'B9']) {
    ok(new RegExp('<strong>' + b + '</strong>').test(src),
      file + ': names brain ' + b);
  }
  ok(/nine brains/i.test(src), file + ': says plainly that there are nine brains');
  ok(/B1\u2014B7 run deterministically on this website/i.test(src),
    file + ': states which brains run on the website');
  ok(/B8 \(audio analysis\) runs on-device/i.test(src),
    file + ': states that B8 is on-device');
  ok(/B9 is the advisory sweep/i.test(src), file + ': states that B9 is advisory');
  ok(/never create, promote or alter a finding/i.test(src),
    file + ': states that AI can raise a candidate but cannot change a finding');

  // B8: audio tampering is measured on-device; nothing is authenticated.
  ok(!/Authenticates recordings/i.test(src),
    file + ': no claim that audio recordings are authenticated');
  ok(/No recording is authenticated/i.test(src),
    file + ': says plainly that no recording is authenticated');
  ok(/never established identity or state of mind/i.test(src),
    file + ': voiceprint and voice-stress are signals, not identity');

  // ISO/IEC 27037: no certification exists and no tribunal has found it met.
  ok(!/complies at every stage/i.test(src),
    file + ': does not claim ISO/IEC 27037 compliance "at every stage"');
  ok(/No certification has been issued and no tribunal has found it met/i.test(src),
    file + ': says no certification exists and no tribunal found the standard met');

  // The firewall cannot be in "every Verum-enabled device" while the apps on
  // the same page read "Coming Soon".
  ok(!/Embedded in every Verum-enabled device/i.test(src),
    file + ': does not place the firewall in every Verum-enabled device');
  ok(!/part of the Windows enterprise application/i.test(src),
    file + ': does not describe an unreleased app as already shipping');
  ok(/which are not released yet; the website does not run it/i.test(src),
    file + ': says the firewall ships with the apps and the website does not run it');

  // Heading alignment: "One Truth" was fixed in one place and left in another.
  ok(!/One Truth\./.test(src),
    file + ': no ornamental "One Truth" heading left behind');
}

console.log('\n[public-claims] PASS=' + pass + ' FAIL=' + fail);
if (fail) process.exit(1);
console.log('[public-claims] ALL GREEN');
