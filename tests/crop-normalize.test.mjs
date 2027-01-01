/**
 * Pre-seal CropBox normalisation.
 *
 * A source PDF (the Wallers Garage franchise agreement) arrived with 58 pages
 * whose CropBox cropped a 612x792 MediaBox down to a 612x432 landscape slice —
 * hiding ~45% of every one of those pages. The seal was faithfully preserving
 * the crop, so the sealed copy showed half a document, and manually un-cropping
 * the source before sealing did not survive (pdf-lib carried the CropBox
 * through). voCropHidesContent is the per-page decision; buildSealedPDF must
 * reset the CropBox to the MediaBox BEFORE it stamps and saves.
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const E = require('../forensic-engine-page.js');

let pass = 0, fail = 0;
const ok = (c, n) => { if (c) pass++; else { fail++; console.error('  FAIL: ' + n); } };

console.log('======================================================');
console.log('RUN  crop-normalize.test.mjs');
console.log('======================================================\n');

// The exact Wallers geometry: 612x792 media, 612x432 crop (top ~45% hidden).
ok(E.voCropHidesContent([0, 0, 612, 792], [0, 0, 612, 432]) === true,
  'REGRESSION: a CropBox that hides the top of the page is detected (Wallers)');
ok(E.voCropHidesContent([0, 0, 612, 792], [0, 0, 612, 792]) === false,
  'CropBox equal to MediaBox is not a crop');
ok(E.voCropHidesContent([0, 0, 561, 792], [0, 0, 561, 792]) === false,
  'a normal full portrait page is left alone');
ok(E.voCropHidesContent([0, 0, 612, 792], [10, 10, 600, 780]) === true,
  'an inset on all four sides is a crop');
ok(E.voCropHidesContent([0, 0, 612, 792], [-5, -5, 620, 800]) === false,
  'a CropBox LARGER than the MediaBox is not a hide (left alone)');
ok(E.voCropHidesContent([0, 0, 612, 792], [0.4, 0, 612, 792.3]) === false,
  'sub-1pt differences are rounding, not a crop');
ok(E.voCropHidesContent(null, [0, 0, 1, 1]) === false, 'missing MediaBox is safe (returns false)');
ok(E.voCropHidesContent([0, 0, 612, 792], ['x', 0, 612, 432]) === false, 'non-numeric box is safe (returns false)');

// The seal pipeline must actually wire the normaliser in, before the overlay.
const html = readFileSync('seal-document.html', 'utf8');
ok(/function voNormalizeSealPageBoxes\(pdf\)/.test(html), 'seal page defines voNormalizeSealPageBoxes');
ok(/voNormalizeSealPageBoxes\(pdf\)/.test(html.replace('function voNormalizeSealPageBoxes(pdf)', '')),
  'buildSealedPDF calls voNormalizeSealPageBoxes');
{
  // The call must precede the overlay loop, so furniture sits on the full page.
  const call = html.indexOf('window._voCropNormalizedPages = voNormalizeSealPageBoxes(pdf)');
  const loop = html.indexOf('for (let i = 0; i < pages.length; i++) {', html.indexOf('async function buildSealedPDF'));
  ok(call !== -1 && loop !== -1 && call < loop, 'normalisation runs BEFORE the stamping loop');
}
ok(/voNormalizeSealPageBoxes/.test(html) && /voCropHidesContent/.test(html),
  'the normaliser uses the engine decision function voCropHidesContent');

// ---- seal bands live on ADDED space, never over content ----
// The footer strip and QR panel used to be drawn over the page's own bottom
// edge and top-right corner; on a scanned original with no margins that
// covered the signature at the foot of a lease page. The stamping loop must
// extend the media/crop boxes and draw all seal furniture in the added bands.
{
  const stamp = html.slice(html.indexOf('async function buildSealedPDF'), html.indexOf('function addBlockchainPage') !== -1 ? html.indexOf('function addBlockchainPage') : html.indexOf('async function buildSealedPDF') + 20000);
  // bandH is headH on a document page and 0 on the front cover, which carries no
  // header band: adding headH there left a white strip above the navy.
  ok(/const bandH = isCoverPage \? 0 : headH;/.test(stamp),
    'the header band is added to document pages only');
  ok(/pg\.setMediaBox\(mbox\.x, mbox\.y - footH, mbox\.width, mbox\.height \+ footH \+ bandH\)/.test(stamp),
    'each page is EXTENDED (media box grows down for the footer, up for the seal band)');
  ok(/pg\.setCropBox\(mbox\.x, mbox\.y - footH/.test(stamp),
    'the crop box is extended with the media box so viewers show the bands');
  ok(!/pg\.drawRectangle\(\{ x: 0, y: 0, width: pageW/.test(stamp),
    'the footer strip is no longer painted over the page content at y=0');
  ok(/y: footY/.test(stamp) && /y: headY/.test(stamp),
    'footer and header furniture draw inside the new bands');
  ok(/const panelY = headY \+/.test(stamp),
    'the QR panel sits in the added header band, not over the page corner');
}

// ---- sharing hands over ONE ZIP bundle, prepared before the tap ----
// Founder request (Liam Highcock, 23 December 2026): the Share button sends one
// ZIP with everything except the PRIVATE certificate. The earlier behaviour
// (share several loose files and ALSO auto-save them) is replaced: the ZIP is
// built when the results appear, and a download happens only as the fallback
// when the device cannot share a ZIP, or from "Download bundle (ZIP)".
{
  const shareSrc = html.slice(html.indexOf('function addShareButton'), html.indexOf('grid.parentNode.insertBefore(hint, grid.nextSibling)'));
  ok(/shared = navigator\.share\(\{\s*files: \[zipFile\]/.test(shareSrc),
    'share is called with exactly ONE file, the ZIP bundle');
  const clickAt = shareSrc.indexOf("btn.addEventListener('click'");
  const shareAt = shareSrc.indexOf('shared = navigator.share(');
  const clickBody = shareSrc.slice(clickAt, shareAt);
  ok(clickAt !== -1 && shareAt > clickAt && !/await /.test(clickBody),
    'share is still called synchronously in the click handler (no await before it)');
  ok(/zipRefused\(''\)/.test(shareSrc) && /fallbackDownload\(\(prefix \|\| ''\) \+ attachNote, alreadySaved \? null : b\)/.test(shareSrc) && /Saved to Downloads\. Attach it in WhatsApp or email\./.test(shareSrc),
    'when the device cannot share the ZIP, it is downloaded with a note to attach it');
  ok(/dl\.id = 'downloadShareBundle'/.test(shareSrc) && /Download bundle \(ZIP/.test(shareSrc),
    'a separate Download bundle (ZIP) option exists');
  ok(/grid\.insertBefore\(dl, grid\.firstChild\);\s*grid\.insertBefore\(btn, grid\.firstChild\);/.test(shareSrc),
    'Share stays the first button, Download bundle (ZIP) directly below it');
}

{
  const prep = html.slice(html.indexOf('async function voPrepareShareBundle'), html.indexOf('// Loose files for'));
  const results = html.slice(html.indexOf('function showResults('), html.indexOf('function resetSealing()'));
  const reset = html.slice(html.indexOf('function resetSealing()'));
  ok(/VoSealGuard\.isSealed\(sealedBytes\)/.test(prep), 'ZIP preparation refuses unsealed source bytes');
  ok(!/else if \(password && window\._voSealedAsIs/.test(results), 'as-is encrypted input cannot bypass the seal guard for sharing');
  ok(/\+\+window\._voShareBundleSeq;\s*window\._voShareBundle = null;/.test(reset), 'reset invalidates in-flight ZIP preparation');
  ok(/\+\+window\._voShareBundleSeq;\s*window\._voShareBundle = null;/.test(results), 'new results invalidate an older ZIP build');
  const download = html.slice(html.indexOf('function voShareBundleDownload'), html.indexOf('function voShareBundleNoteText'));
  ok(/if \(!b\.url\) b\.url = voMakeObjectURL\(b\.file\)/.test(download), 'ZIP downloads reuse the registered file URL');
  const note = html.slice(html.indexOf('function voShareBundleNoteText'), html.indexOf('async function voPrepareShareBundle'));
  ok(/hasCertificate/.test(note) && /hasOts/.test(note), 'bundle description only lists included certificate and receipt');
  ok(/Filenames remain visible without the password/.test(note), 'password-locked bundle warning discloses visible filenames');
}

{
  const start = html.indexOf('function addShareButton()');
  const end = html.indexOf('// Page-level byte formatter', start);
  const elements = {};
  function makeElement(tag) {
    return {
      tag, style: {}, children: [], events: {},
      addEventListener(type, fn) { this.events[type] = fn; },
      appendChild(el) { this.children.push(el); if (el.id) elements[el.id] = el; },
      insertBefore(el) { this.appendChild(el); },
      replaceChildren() { this.children = []; },
      remove() {},
      click() { if (this.events.click) this.events.click(); }
    };
  }
  const grid = makeElement('div');
  grid.parentNode = makeElement('div');
  elements.downloadGrid = grid;
  const doc = { createElement: makeElement, getElementById: (id) => elements[id] || null };
  const bundle = { state: 'ready', encrypted: false, loose: {}, file: { name: 'bundle.zip' }, name: 'bundle.zip' };
  const win = { _voShareBytes: new Uint8Array([1]), _voShareBundle: bundle };
  let downloads = 0, calls = [];
  const nav = { canShare: ({ files }) => files.length === 1, share: (arg) => { calls.push(arg.files); throw new Error('share failed'); } };
  const files = [{ name: 'a.pdf' }, { name: 'b.pdf' }];
  const add = new Function('document', 'window', 'navigator', 'voShareBundleDownload', 'voSeparateShareFiles', html.slice(start, end) + '\nreturn addShareButton;')
    (doc, win, nav, () => { downloads++; }, () => ({ files, otsRenamed: false }));
  add();
  elements.shareSealedBtn.click();
  ok(downloads === 1, 'synchronous share failure does not download the ZIP twice');
  nav.share = () => Promise.reject(new Error('share failed'));
  elements.shareSealedBtn.click();
  await new Promise((resolve) => setTimeout(resolve, 0));
  ok(downloads === 2, 'asynchronous share rejection does not download the ZIP twice');
  nav.share = (arg) => { calls.push(arg.files); throw new Error('share failed'); };
  elements.shareFilesSeparately.click();
  ok(calls.length === 1 && elements.shareIndividualFiles.children.length === 2, 'rejected group exposes individual share actions without retrying the group');
  elements.shareIndividualFiles.children[0].click();
  ok(calls.length === 2 && calls[1].length === 1 && calls[1][0].name === 'a.pdf', 'an individual action shares exactly its file on a fresh tap');
  nav.canShare = ({ files }) => { if (files.length > 1) throw new Error('group unsupported'); return true; };
  elements.shareFilesSeparately.click();
  ok(calls.length === 2 && elements.shareIndividualFiles.children.length === 2, 'a thrown group check also exposes individual actions');
  win._voShareBundle = null;
  elements.shareIndividualFiles.children[1].click();
  ok(calls.length === 2, 'individual actions cannot share a stale run after reset');
}

{
  const src = html.slice(html.indexOf('async function voPrepareShareBundle'), html.indexOf('// Loose files for'));
  let finish, collected = 0, collectedInput;
  const B = {
    collectEntries(input) { collected++; collectedInput = input; return [{ name: 'test-sealed.pdf', bytes: new Uint8Array([1]) }]; },
    sameBytes(a, b) { return String(a) === String(b); },
    buildBundle() { return new Promise((resolve) => { finish = resolve; }); }
  };
  const win = { VoSealShareBundle: B, VoSealGuard: { isSealed: () => true }, _voShareBundleSeq: 0 };
  const doc = { getElementById: () => null };
  const prepare = new Function('window', 'document', 'console', src + '\nreturn voPrepareShareBundle;')(win, doc, { warn() {} });
  const pending = prepare(1, 'VO-X', 'test', new Uint8Array([1]), 'secret', null, {});
  ok(collectedInput.documentFormat === 'pdf' && collectedInput.documentPasswordProtected === false,
    'README receives actual document format and protection state, independently of ZIP password');
  ++win._voShareBundleSeq;
  win._voShareBundle = null;
  finish(new Uint8Array([1]));
  await pending;
  ok(win._voShareBundle === null, 'a completed old ZIP build cannot restore state after reset');
  win.VoSealGuard.isSealed = () => false;
  await prepare(2, 'VO-X', 'test', new Uint8Array([1]), 'secret', null, {});
  ok(collected === 1 && win._voShareBundle.state === 'failed', 'unsealed bytes cannot enter ZIP collection');
  win.VoSealGuard.isSealed = () => true;
  B.collectEntries = () => [{ name: 'other.pdf', bytes: new Uint8Array([1]) }];
  await prepare(3, 'VO-X', 'test', new Uint8Array([1]), 'secret', null, {});
  ok(win._voShareBundle.state === 'failed', 'a bundle missing the sealed document is refused');
  B.collectEntries = () => [{ name: 'test-sealed.pdf', bytes: new Uint8Array([1]) }];
  B.buildBundle = async () => new Uint8Array([1]);
  B.buildPlainZipParts = () => [new Uint8Array([1])];
  B.bundleName = () => 'bundle.zip';
  B.inspectZip = () => [];
  await prepare(4, 'VO-X', 'test', new Uint8Array([1]), '', null, {});
  ok(win._voShareBundle.state === 'ready' && !win._voShareBundle.hasCertificate && !win._voShareBundle.hasOts,
    'a bundle without optional certificate and receipt is ready without claiming either');
}

// ---- the bundle archive is a valid, deterministic ZIP ----
{
  const zStart = html.indexOf('var VO_CRC_TABLE');
  const zEnd = html.indexOf('// SEAL PAGE SHARE = ONE ZIP');
  ok(zStart !== -1 && zEnd > zStart, 'ZIP writer block located');
  const zSrc = html.slice(zStart, zEnd);
  ok(!/Date\.now|new Date\(\)/.test(zSrc),
    'the archive uses a FIXED timestamp — same bundle, same bytes, every time');

  const parts = [];
  class FakeBlob { constructor(p) { this.parts = p; } }
  const fn = new Function('Blob', 'TextEncoder', '"use strict";' + zSrc + '\nreturn { voCrc32, voZipBundle };');
  const api = fn(FakeBlob, TextEncoder);
  ok(api.voCrc32(new TextEncoder().encode('123456789')) === 0xcbf43926,
    'CRC32 matches the standard check vector');
  const zip = api.voZipBundle([
    { name: 'doc-sealed.pdf', bytes: new TextEncoder().encode('hello') },
    { name: 'report-sealed.pdf', bytes: new TextEncoder().encode('world') }
  ]);
  const buf = Buffer.concat(zip.parts.map((p) => Buffer.from(p)));
  ok(buf.readUInt32LE(0) === 0x04034b50, 'archive starts with a local file header');
  ok(buf.readUInt32LE(buf.length - 22) === 0x06054b50, 'archive ends with the end-of-central-directory record');
  ok(buf.readUInt16LE(buf.length - 22 + 8) === 2, 'the central directory records both entries');
  ok(buf.includes(Buffer.from('doc-sealed.pdf')) && buf.includes(Buffer.from('report-sealed.pdf')),
    'both sealed filenames survive into the archive');
  const again = api.voZipBundle([
    { name: 'doc-sealed.pdf', bytes: new TextEncoder().encode('hello') },
    { name: 'report-sealed.pdf', bytes: new TextEncoder().encode('world') }
  ]);
  ok(Buffer.concat(again.parts.map((p) => Buffer.from(p))).equals(buf),
    'the same bundle produces byte-identical archives (deterministic)');
}

// ---- Seal Certificate privacy boundary ----
// The certificate travels: users file it in shared evidence folders alongside
// the sealed document. In Aug 2026 the only certificate variant carried the
// sealer's ID number, residential address and a GPS fix to metres — read by
// every recipient of a folder distributed to opposing parties, while the
// sealer was in hiding. The shareable certificate must never carry the
// private identity block; a separate PRIVATE variant, clearly named, may.
{
  const certStart = html.indexOf('async function buildSealCertificate');
  const certEnd = html.indexOf('async function buildAnchorCertificate');
  ok(certStart !== -1 && certEnd > certStart, 'buildSealCertificate exists ahead of buildAnchorCertificate');
  const certSrc = html.slice(certStart, certEnd);
  ok(/opts\.includePrivate\s*\?\s*\(opts\.identity/.test(certSrc),
    'identity renders only when includePrivate is set (gate inside the builder)');
  ok(/if\s*\(opts\.includePrivate\s*&&\s*\(hasIdy\s*\|\|\s*opts\.gps\s*\|\|\s*opts\.dev\)\)/.test(certSrc),
    'GPS and device lines are behind the includePrivate gate too');
  ok(/Recorded privately by the sealer/.test(certSrc),
    'the shareable certificate says identity was recorded, without showing it');

  // The pipeline builds the shareable certificate WITHOUT includePrivate and
  // a separate private variant WITH it — two latches, not one.
  ok(/_voSealCertPrivate/.test(html), 'a private certificate variant exists');
  ok(/includePrivate:\s*true/.test(html), 'the private variant is built with includePrivate: true');
  ok(/-seal-certificate-PRIVATE-do-not-share\.pdf/.test(html),
    'the private certificate filename warns against sharing');
  ok(/never place it in a shared folder/.test(html),
    'the download note tells the user which certificate is which');

  // The share bundle (_voShareFiles) must never include either certificate —
  // shares go to third parties by definition.
  const shareBlock = html.slice(html.indexOf('window._voShareFiles = [];'), html.indexOf('addShareButton();'));
  ok(shareBlock.length > 0 && !/SealCert/.test(shareBlock),
    'neither certificate variant is pushed into the share bundle');

  // A failed private build is retried once and then made VISIBLE (Sourcery,
  // PR #173): the private certificate is the sealer's only custody record of
  // the identity block, so silence here loses it without warning.
  ok(/privTry < 2 && !window\._voSealCertPrivate/.test(html),
    'the private certificate build retries once before giving up');
  ok(/_voSealCertPrivateFailed = true/.test(html),
    'a failed private build sets a failure flag');
  ok(/private record failed, see downloads/.test(html),
    'the pipeline step reports the private-record failure');
  ok(/could not be generated this run/.test(html) && /sealCertPrivateWarn/.test(html),
    'the download area shows a visible warning when the private certificate is missing');
}

// ---- Exact-state certificate wording, GPS limits, and layout ----
// The certificate must distinguish tamper detection from truth, authorship
// and legal effect. Its longer canonical statement is wrapped and measured:
// neither live nor portable builders may silently clip it. Location remains
// device-reported sealing metadata behind the existing private/QR opt-ins.
{
  // Seal-truth wording (Alibi Lock white paper, 15 Dec 2026): the live pages and
  // report carry the honesty line; the live Seal Certificate box carries it with the
  // short limit. The unserved seal-module snapshots keep the earlier statement.
  const canonical = 'A seal proves the truth of the record: the sealed original is an exact, byte-for-byte copy of the evidence as it existed at the anchored timestamp, and it can never be changed afterwards.';
  const boxCanonical = 'A seal proves the truth of the record. The sealed original is an exact, byte-for-byte copy of the evidence as it existed at the anchored timestamp, and it can never be changed afterwards. Verum Omnis never accuses or issues verdicts.';
  const snapshotCanonical = 'The seal verifies the exact state of the document as it existed at the sealed time. Any later alteration to the sealed document produces a different fingerprint and is detectable. It does not verify the truth of what the document says, its authorship, or its legal effect.';
  const targeted = [
    'seal-document.html', 'seal-module/web/seal-document.html',
    'verify.html', 'seal-module/web/verify.html',
    'index.html', 'preview-index.html', 'constitution.html',
    'constitution.json', 'forensic-report.js', 'README.md'
  ];
  for (const name of targeted) {
    const src = readFileSync(name, 'utf8');
    ok(!/This seal proves two things only|The seal proves two things only|A Verum Omnis seal proves two things only/.test(src),
      name + ': retired two-things-only seal doctrine is absent');
    ok(!/not a verification of the document(?:’|\\?')s contents/.test(src),
      name + ': retired contents-verification shorthand is absent');
  }
  for (const name of ['seal-document.html', 'seal-module/web/seal-document.html']) {
    const src = readFileSync(name, 'utf8');
    ok(!/Proves where and from what device|Cryptographically impossible to forge|tamper-evident and court-admissible/.test(src),
      name + ': GPS, forgery and automatic-admissibility overstatements are absent');
    ok(src.includes('GPS (device-reported):'), name + ': PRIVATE certificate labels GPS as device-reported');
    ok(src.includes('do not independently prove where a photograph was taken'),
      name + ': photograph/location limitation is visible on the sealing page');
    const qr = src.slice(src.indexOf('function buildQrPayload'), src.indexOf('\n  return p;\n}', src.indexOf('function buildQrPayload')));
    ok(/var optIn = document\.getElementById\('includeIdentityInQr'\)/.test(qr)
      && /if \(optIn && optIn\.checked\)/.test(qr) && /p\.gps = meta\.gps/.test(qr),
      name + ': exact GPS enters the public QR payload only through the explicit opt-in latch');
    const qrFactory = (checked) => new Function('document', qr + '\n  return p;\n}\nreturn buildQrPayload;')({
      getElementById: (id) => id === 'includeIdentityInQr' ? { checked } : null
    });
    const privateMeta = { v: 1, t: '2026-11-23T12:00:00Z', type: 'seal', sha512: 'ab'.repeat(64),
      id: { n: 'Synthetic' }, gps: '-29.123456,30.654321', acc: 8.5, dev: 'SyntheticOS|8|UTC' };
    const defaultQr = qrFactory(false)(privateMeta, []);
    ok(!('id' in defaultQr) && !('gps' in defaultQr) && !('acc' in defaultQr) && !('dev' in defaultQr)
      && defaultQr.sha512 === privateMeta.sha512,
      name + ': executable QR builder omits identity/GPS/device by default while preserving the fingerprint');
    const optedQr = qrFactory(true)(privateMeta, []);
    ok(optedQr.gps === privateMeta.gps && optedQr.acc === privateMeta.acc
      && optedQr.dev === privateMeta.dev && optedQr.id === privateMeta.id,
      name + ': executable QR builder includes the existing fields only after explicit opt-in');
  }
  ok(html.includes('The PRIVATE certificate carries your identity, address and device-reported GPS location'),
    'live download note keeps exact GPS in the PRIVATE certificate explanation');
  for (const name of ['verify.html', 'seal-module/web/verify.html']) {
    const src = readFileSync(name, 'utf8');
    ok(src.includes('Include my device-reported location in the verification record (not independent proof of presence)'),
      name + ': verification location is reported metadata, not proof of presence');
    ok(src.includes('GPS Location (device-reported)'), name + ': displayed QR GPS is labelled device-reported');
    ok(!/proves where verification happened|can see exactly where the verification happened/.test(src),
      name + ': verification GPS no longer claims to prove physical presence');
  }
  for (const name of ['index.html', 'preview-index.html']) {
    const src = readFileSync(name, 'utf8');
    ok(src.includes(canonical), name + ': homepage carries the full exact-state statement');
    ok(src.includes('Exact GPS is kept in the PRIVATE certificate by default.'),
      name + ': homepage discloses private-by-default GPS handling');
    ok(!/complies at all four Daubert criteria|satisfies all four Daubert criteria|satisfies the Daubert criteria|voting quorums, ensuring replicable/.test(src),
      name + ': no automatic Daubert or court-admissibility claim');
  }
  ok(readFileSync('forensic-report.js', 'utf8').includes(canonical),
    'forensic-report governance paragraph uses the same exact-state statement');

  const { PDFDocument, StandardFonts } = require('pdf-lib');
  const measureDoc = await PDFDocument.create();
  const timesItalic = await measureDoc.embedFont(StandardFonts.TimesRomanItalic);
  const PW = 595.28, maxW = PW - 140 - 32;
  const wrapMeasured = (text) => {
    const lines = [];
    let cur = '';
    for (const word of text.split(/\s+/)) {
      const trial = cur ? cur + ' ' + word : word;
      if (timesItalic.widthOfTextAtSize(trial, 10.5) > maxW && cur) {
        lines.push(cur); cur = word;
      } else cur = trial;
    }
    if (cur) lines.push(cur);
    return lines;
  };
  const checkStatement = (name, src, startMarker, endMarker, boxH, hasIso) => {
    const start = src.indexOf(startMarker), end = src.indexOf(endMarker, start);
    ok(start !== -1 && end > start, name + ': certificate builder located');
    const body = src.slice(start, end);
    const match = body.match(/var canonical = '([^']+)';/);
    ok(!!match, name + ': canonical statement is a measurable single string');
    if (!match) return;
    ok(match[1].includes(name === 'live Seal Certificate' ? boxCanonical : snapshotCanonical), name + ': full canonical statement is present without truncation');
    ok(new RegExp('var boxTop = 240, boxH = ' + boxH + ';').test(body), name + ': statement box has the reviewed depth');
    const lines = wrapMeasured(match[1]);
    ok(lines.length >= 3 && lines.length <= 6, name + ': wrapped statement fits the six-line rendering bound (' + lines.length + ' lines)');
    ok(lines.every((line) => timesItalic.widthOfTextAtSize(line, 10.5) <= maxW),
      name + ': every measured line fits the statement box width');
    const lastBaseline = 220 - (lines.length - 1) * 13;
    ok(lastBaseline - 10.5 > 240 - boxH, name + ': final baseline and descenders stay above the box bottom');
    if (hasIso) {
      ok(body.includes("var c3 = 'Aligned with the evidence-handling principles of ISO/IEC 27037:'")
        && body.includes("var c4 = 'auditability, repeatability, reproducibility, justifiability.'"),
        name + ': ISO/IEC alignment note is preserved');
      ok(lastBaseline - 13 > 168 + 8, name + ': canonical statement does not collide with the ISO/IEC note');
      ok(240 - boxH > 52 + 8, name + ': statement box stays above the footer');
    }
  };
  const portable = readFileSync('seal-module/web/seal-document.html', 'utf8');
  const portableCertStart = portable.indexOf('async function buildSealCertificate');
  const portableCert = portable.slice(portableCertStart, portable.indexOf('async function buildAnchorCertificate', portableCertStart));
  ok(/if \(hasIdy \|\| opts\.gps \|\| opts\.dev\)/.test(portableCert)
    && portableCert.includes("page.drawText('SENDER IDENTITY (PRIVATE)'"),
    'portable PRIVATE-only builder labels its identity/GPS block PRIVATE');
  checkStatement('live Seal Certificate', html, 'async function buildSealCertificate', 'async function buildAnchorCertificate', 110, true);
  checkStatement('portable Seal Certificate', portable, 'async function buildSealCertificate', 'async function buildAnchorCertificate', 74, false);
  const anchorStart = portable.indexOf('async function buildAnchorCertificate');
  const anchorEnd = portable.indexOf('// ==================== SEALING FLOW', anchorStart);
  const portableAnchor = portable.slice(anchorStart, anchorEnd);
  ok(!/ci < 3/.test(portableAnchor), 'portable Anchor Certificate no longer truncates after three lines');
  // Measure the anchor separately: its submission sentence precedes the same
  // canonical statement, and it has no ISO note or live-page flowing footer.
  const anchorMatch = portableAnchor.match(/var canonical = '([^']+)';/);
  ok(!!anchorMatch && anchorMatch[1].includes(snapshotCanonical), 'portable Anchor Certificate retains submission and full exact-state statements');
  if (anchorMatch) {
    const lines = wrapMeasured(anchorMatch[1]);
    ok(lines.length <= 6 && lines.every((line) => timesItalic.widthOfTextAtSize(line, 10.5) <= maxW),
      'portable Anchor Certificate fits its measured six-line box');
    ok(220 - (lines.length - 1) * 13 - 10.5 > 122, 'portable Anchor Certificate statement stays above its box bottom');
  }
  const liveAnchorStart = html.indexOf('async function buildAnchorCertificate');
  const liveAnchorEnd = html.indexOf('// ==================== SEALING FLOW', liveAnchorStart);
  ok(liveAnchorEnd > liveAnchorStart, 'live Anchor Certificate builder boundary located');
  const liveAnchor = html.slice(liveAnchorStart, liveAnchorEnd);
  ok(liveAnchor.includes('makes later alteration detectable') && liveAnchor.includes('the Court remains the arbiter'),
    'live Anchor Certificate keeps alteration detection and court-arbiter governance');
}

// ---- Voice-note / audio as-is sealing ----
// WhatsApp voice notes (.opus and friends) are sealed AS-IS, individually:
// the audio bytes are never modified — the certificate and .ots receipt
// carry the seal record. The privacy latch carries over: shareable artifacts
// never hold identity; PRIVATE certificates land in their own ZIP.
{
  ok(/accept="\.pdf,application\/pdf,\.opus/.test(html),
    'the uploader accepts audio files alongside PDFs');
  const reM = html.match(/var VO_AUDIO_RE = (\/[^\n]+\/i);/);
  ok(!!reM, 'VO_AUDIO_RE is defined');
  const audioRe = eval(reM[1]);
  for (const n of ['PTT-20250406-WA0012.opus', 'note.m4a', 'clip.mp3', 'voice.amr', 'x.ogg'])
    ok(audioRe.test(n), 'audio extension recognised: ' + n);
  for (const n of ['doc.pdf', 'evidence.txt', 'photo.jpg', 'opus.pdf'])
    ok(!audioRe.test(n), 'non-audio not misrouted: ' + n);

  ok(/Seal documents and voice notes separately/.test(html),
    'mixing audio and PDFs in one seal is refused with an explanation');
  // Raised from 10 to 25 on 2026-09-06 when whole WhatsApp chat exports became
  // an input: a chat easily holds more than ten notes, and every note still
  // gets its own certificate and anchor.
  ok(/VO_AUDIO_MAX_FILES = 25/.test(html), 'audio batch is capped at 25 files');
  ok(/voSealAudioBatch/.test(html) && /if \(selectedAudioFiles\.length\) return await voWithSealRunLock\(voSealAudioBatch\);/.test(html),
    'the seal button routes audio selections to the batch sealer');

  const batch = html.slice(html.indexOf('async function voSealAudioBatch'), html.indexOf('async function startSealing'));
  ok(batch.length > 0 && !/PDFDocument\.load\(bytes\)/.test(batch),
    'audio bytes are never passed through the PDF pipeline (sealed as-is)');
  ok(/shareEntries\.push\(\{ name: f\.name, bytes: bytes \}\)/.test(batch),
    'the ORIGINAL audio bytes go into the shareable ZIP unmodified');
  ok(/includePrivate: true/.test(batch) && /voice-notes-PRIVATE-certificates-do-not-share\.zip/.test(html),
    'identity lands only in the PRIVATE certificate ZIP, never the shareable one');
  ok(!/privEntries\.push\(\{ name: f\.name/.test(batch),
    'audio itself is never duplicated into the private ZIP');
  ok(/A transcript is not evidence — the sealed audio is/.test(html),
    'the UI states the evidentiary rule: the audio, not any transcript, is the evidence');
}

// ---- Voice-Note Evidence Report: manifest parsing + hard rules ----
// The report quotes the WhatsApp export line VERBATIM; parsed sender/time are
// a labelled convenience. The report never transcribes, never says who is
// speaking, and states that an audio file carries no sender identity.
{
  const fnSrc = html.match(/function voParseWaLine[\s\S]*?\n\}\nfunction voManifestLineFor[\s\S]*?\n\}/);
  ok(!!fnSrc, 'manifest parser functions located');
  const api2 = new Function(fnSrc[0] + '\nreturn { voParseWaLine, voManifestLineFor };')();

  const android = api2.voParseWaLine('06/04/2025, 08:15 - Marius Nortje: PTT-20250406-WA0012.opus (file attached)');
  ok(android && android.sender === 'Marius Nortje' && android.ts === '06/04/2025, 08:15',
    'Android export line parses (sender + timestamp)');
  const ios = api2.voParseWaLine('[2025/04/07, 09:02:11] Gary Highcock: <attached: PTT-20250407-WA0003.opus>');
  ok(ios && ios.sender === 'Gary Highcock' && ios.ts === '2025/04/07, 09:02:11',
    'iOS export line parses (sender + timestamp)');
  ok(api2.voParseWaLine('random text with no structure') === null, 'unstructured lines return null');
  ok(api2.voParseWaLine('06/04/2025, 08:15 - <attached: x.opus>') === null,
    'a line whose "sender" slot holds the attachment token is rejected');

  const man = '06/04/2025, 08:15 - Marius Nortje: PTT-20250406-WA0012.opus (file attached)\nnoise line\n';
  const hit = api2.voManifestLineFor(man, 'PTT-20250406-WA0012.opus');
  ok(hit && /Marius Nortje/.test(hit.line) && hit.sender === 'Marius Nortje',
    'the manifest line for a filename is found and returned verbatim');
  ok(api2.voManifestLineFor(man, 'PTT-20250409-WA0099.opus') === null,
    'a file the export never mentions gets no attribution');

  ok(/This report contains no transcription of any recording, and nothing in it identifies who is speaking/.test(html),
    'the report states the no-transcription / no-speaker-attribution rule');
  ok(/an audio file[\s\\n]*carries no sender identity/.test(html.replace(/\s+/g, ' ')),
    'the report states that sender labels come from the export, not the audio');
  ok(/pairing any image with any particular recording is for the reader/.test(html),
    'screenshots are exhibits — pairing is left to the reader');
  ok(/window\.VerumReport\.seal\(vrBytes/.test(html),
    'the voice-note report is sealed through the standard report path');
  ok(/not referenced by name in the supplied chat export/.test(html),
    'an unreferenced recording is disclosed as such, never attributed');
}

// ---- Opt-in transcription (piece 3): consent, ordering, honesty ----
// Sealing is entirely local; transcription is the ONE step where audio leaves
// the device, so it is opt-in (default off), runs only AFTER every recording
// is sealed, and its output is rendered as a machine reading aid — never
// evidence. A transcription failure must never block a seal.
{
  const batch = html.slice(html.indexOf('async function voSealAudioBatch'), html.indexOf('async function startSealing'));

  // Consent: checkbox exists, default off, and the copy is honest about the
  // one thing that matters — the audio leaves the device for this step.
  ok(!/id="voTranscribeOptIn"/.test(html) && /id="voTranscribeNote"/.test(html), 'no transcription tick box; the panel states whether transcription is on for the mode');
  ok(/Transcription: ' \+ \(tcOn \? 'on \(Seal document with forensic report\)' : 'off \(Seal document\)'\)/.test(html),
    'the voice-note panel says transcription follows the sealing mode');
  ok(/the audio leaves this device for that step/.test(html),
    'the consent copy states the audio leaves the device');
  ok(/reading aids, not evidence — the sealed audio is/.test(html),
    'the consent copy states the evidentiary rule');
  ok(/Choose this for privileged or sensitive matters/.test(html) && /Seal document<\/strong> instead: the document never leaves the device, and only its fingerprint is sent for the timestamp/.test(html),
    'privileged matters are pointed to Seal document (the document never leaves the device; the fingerprint is named)');

  // Ordering: the opt-in pass sits AFTER the seal loop and BEFORE the report
  // build, so the evidence is anchored whether or not transcription works.
  const iSeal = batch.indexOf('reportItems.push(');
  const iGate = batch.indexOf("var tcOn = (typeof sealMode !== 'undefined' && sealMode === 'forensic');\n  if (tcOn) {");
  const iReport = batch.indexOf('buildVoiceNoteReport(');
  ok(iSeal > 0 && iGate > iSeal && iReport > iGate,
    'transcription runs after sealing and before the report is built');
  ok(/reportItems\[ti\]\.file/.test(batch) && !/files\[ti\]/.test(batch),
    'the pass indexes the SEALED items, never the raw selection (a failed seal must not shift transcripts onto the wrong recording)');
  ok(/tJson\.machineGenerated === true/.test(batch),
    'a transcript is accepted only when the server marks it machine-generated');
  ok(/if \(!pcm && file\.size > 6 \* 1024 \* 1024\) return \{ parts: null/.test(batch), 'a recording over the service limit is sent in pieces or not at all, never whole');
  ok(/transcription unavailable/.test(batch) && /transcription failed/.test(batch)
    && (batch.match(/the sealed audio is unaffected/g) || []).length >= 2,
    'every failure path records a note saying the sealed audio is unaffected');

  // Mobile intake: the file picker filters to the accept list, so the chat
  // export and screenshots MUST be listed or a phone user cannot select them
  // at all (a real user could not add their screen grabs until this was
  // fixed). Audio, PDFs, .txt and images all pass the filter.
  const acceptM = html.match(/id="fileInput" accept="([^"]+)"/);
  ok(!!acceptM, 'the uploader has an accept list');
  for (const ext of ['.pdf', '.opus', '.txt', '.png', '.jpg', '.jpeg', '.mp4', 'video/*'])
    ok(acceptM && acceptM[1].includes(ext), 'file picker admits ' + ext);

  // Video evidence joins the as-is batch: hashed, sealed and certified like
  // audio, never modified — and NEVER sent for transcription.
  const vreM = html.match(/var VO_VIDEO_RE = (\/[^\n]+\/i);/);
  ok(!!vreM, 'VO_VIDEO_RE is defined');
  const videoRe = eval(vreM[1]);
  for (const n of ['VID-20260822-WA0001.mp4', 'clip.mov', 'x.webm'])
    ok(videoRe.test(n), 'video extension recognised: ' + n);
  ok(!videoRe.test('doc.pdf') && !videoRe.test('note.opus'), 'non-video not misrouted');
  ok(/voIsAudioFile\(fi\) \|\| voIsVideoFile\(fi\)/.test(html),
    'videos route into the as-is media batch');
  ok(!/transcription covers voice notes only/.test(html),
    'videos are no longer excluded from transcription');
  ok(/if \(plan\.video\) return voTranscribeVideo\(file, plan, say\);/.test(html)
    && /voTcSend\(voTcWav\(pcm/.test(html.slice(html.indexOf('async function voTranscribeVideo'))),
    'a video is transcribed from its decoded sound, sent as WAV pieces, never as the video file');
  ok(/not transcribed: no audio track could be decoded on this device/.test(html)
    && /not transcribed: the video has no audio track/.test(html),
    'a video whose sound cannot be decoded says so, and the seal stands');
  ok(/AUDIO AND VIDEO EVIDENCE REPORT/.test(html) && /'VOICE-NOTE EVIDENCE REPORT'/.test(html),
    'a batch with video gets the Audio and Video Evidence Report title; audio-only keeps Voice-Note');
  ok(/shareEntries\.push\(\{ name: f\.name, bytes: bytes \}\)/.test(batch),
    'the sealed video bytes are the original bytes');

  // Watermark + court time: every report page carries the globe layer, and
  // times print device-local WITH the IANA zone name alongside UTC. The zone
  // is country-level; coordinates are never printed in a shareable artifact.
  const vb = html.slice(html.indexOf('async function buildVoiceNoteReport'), html.indexOf('async function voSealAudioBatch'));
  ok(/voEnsureWatermark\(\)/.test(vb) && /opacity: 0\.15/.test(vb),
    'the voice-note report draws the globe watermark on every page');
  ok(/Intl\.DateTimeFormat\(\)\.resolvedOptions\(\)\.timeZone/.test(vb)
    && /device time\) = /.test(vb),
    'report times are device-local with the zone name plus UTC');
  ok(!/gpsCoords/.test(vb), 'the report builder never touches GPS coordinates');

  // Per-recording layout: the transcript comes first and the SENDING METADATA
  // closes the block — the founder's spec is "the metadata at the end" of each
  // transcript (sent-by/sent-at from the chat export).
  const builder = html.slice(html.indexOf('async function buildVoiceNoteReport'), html.indexOf('async function voSealAudioBatch'));
  ok(builder.indexOf('MACHINE TRANSCRIPT') > 0
    && builder.indexOf('MACHINE TRANSCRIPT') < builder.indexOf('Chat-export line referencing this file'),
    'sending metadata renders AFTER the transcript, closing each recording block');

  // Filename-date fallback: WhatsApp names voice notes PTT-YYYYMMDD-WAnnnn;
  // with no chat export that date is disclosed as a device-assigned file name,
  // never as proof of sending time.
  const ndSrc = html.match(/function voNameDate[\s\S]*?\n\}/);
  ok(!!ndSrc, 'voNameDate exists');
  const nd = new Function(ndSrc[0] + '\nreturn voNameDate;')();
  ok(nd('PTT-20260822-WA0004.opus') === '2026-08-22', 'WhatsApp voice-note name yields its date');
  ok(nd('AUD-20250406-WA0012.m4a') === '2025-04-06', 'AUD-prefixed name yields its date');
  ok(nd('PTT-20261490-WA0001.opus') === null, 'an impossible month is rejected');
  ok(nd('recording.opus') === null && nd('') === null, 'non-WhatsApp names yield nothing');
  ok(/A file name is assigned by the device, not proof of sending time/.test(html),
    'the filename date is disclosed as device-assigned, never as sending time');

  // Report honesty: with transcripts the intro DISCLOSES them; without, the
  // no-transcription sentence stands. Both branches must exist.
  // NB: raw page source, so the apostrophe is backslash-escaped there.
  ok(/At the sealer\\?'s explicit request, machine transcripts are included below/.test(html),
    'when transcripts are present the intro discloses them');
  ok(/This report contains no transcription of any recording/.test(html),
    'without transcripts the no-transcription statement stands');
  ok(/MACHINE TRANSCRIPT — reading aid, not evidence/.test(html),
    'each transcript renders under the machine-transcript banner');
  ok(/verify every quoted word against the sealed ' \+ sealedWord \+ ', which is the evidence/.test(html)
    && /Nothing in this transcript identifies who is speaking/.test(html),
    'the per-transcript disclaimer names the sealed audio as the evidence and refuses speaker attribution');
}

console.log(`\n[crop-normalize] PASS=${pass} FAIL=${fail}`);
if (fail > 0) { console.log('[crop-normalize] FAILURES'); process.exit(1); }
console.log('[crop-normalize] ALL GREEN');
