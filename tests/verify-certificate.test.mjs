/**
 * The verify page must hand a human being something they can file.
 *
 * Until this change the page could only produce a JSON receipt ("for AI") plus
 * a .ots receipt. A person who had just been told their document matched had
 * nothing printable to keep, and no way to come back with the upgraded
 * (Bitcoin-confirmed) .ots and get a certificate naming the block.
 *
 * These tests pin the two hard rules the certificate lives under:
 *
 *   1. It states only what the check established. A byte-for-byte match, a
 *      byte-for-byte difference, or that no comparison happened -- never more.
 *      It never says a document is true, authentic or authored.
 *   2. It never claims a Bitcoin time it does not have. Pending prints as
 *      pending; a block time is printed only when the chain check returned one.
 *
 * The renderer is driven with a stub pdf-lib so the text that would be printed
 * is asserted directly, not inferred from the source.
 */
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

let pass = 0, fail = 0;
const ok = (c, n) => { if (c) pass++; else { fail++; console.error('  FAIL: ' + n); } };
const read = (p) => readFileSync(p, 'utf8');

console.log('======================================================');
console.log('RUN  verify-certificate.test.mjs');
console.log('======================================================\n');

// ---- Load the module the page loads ---------------------------------------
const ctx = { console };
ctx.window = ctx;
vm.createContext(ctx);
vm.runInContext(read('verify-certificate.js'), ctx);
const VC = ctx.VoVerifyCert;
ok(VC && typeof VC.buildModel === 'function', 'VoVerifyCert.buildModel is exported');
ok(VC && typeof VC.render === 'function', 'VoVerifyCert.render is exported');

const HASH = 'a'.repeat(64) + 'b'.repeat(64);
const base = {
  verdict: 'MATCH',
  fileName: 'sealed-letter.pdf',
  fileSize: 1200000,
  sha512: HASH,
  sealId: 'VO-075572E1ABAF',
  checkedAtUtc: '2026-12-11T12:56:24.194Z',
  ots: { digest: 'c'.repeat(64), state: 'pending' }
};
const model = (over) => VC.buildModel(Object.assign({}, base, over || {}));
const rowLabels = (m) => m.rows.map(r => r.label);
const rowText = (m, label) => {
  const r = m.rows.find(x => x.label.indexOf(label) === 0);
  return r ? r.lines.join(' ') : '';
};

// ---- §1 Only the verdict the check established -----------------------------
{
  const m = model();
  ok(m.heading === 'FINGERPRINT MATCHES', 'match: heading says the fingerprint matches');
  ok(m.subhead === 'The file supplied is the file that was sealed.', 'match: subhead is the plain claim');
  ok(m.proves[0][1].indexOf('byte-for-byte the file that was sealed') > 0, 'match: bullet states byte-for-byte');
  ok(m.title === 'VERIFICATION CERTIFICATE', 'pending: title is not the anchored one');
}
{
  const m = model({ verdict: 'TAMPERED' });
  ok(m.heading === 'FINGERPRINT DOES NOT MATCH', 'tampered: heading says it does not match');
  ok(m.proves[0][1].indexOf('NOT equal to the fingerprint') > 0, 'tampered: bullet says not equal');
  ok(m.subhead.indexOf('is not the file that was sealed') > 0, 'tampered: subhead says it is not the sealed file');
}
for (const v of ['SEAL_PRESENT', 'LEGACY', 'CERTIFICATE', 'ANCHOR_CERTIFICATE', 'NO_SEAL']) {
  const m = model({ verdict: v });
  ok(m.subhead !== 'The file supplied is the file that was sealed.',
    v + ': never claims the file is the sealed file');
  ok(m.proves[0][0] === 'No byte-for-byte comparison was made.',
    v + ': first bullet says no comparison was made');
  ok(m.heading.indexOf('NOT COMPARED') > 0 || m.heading === 'CERTIFICATE READ' ||
     m.heading === 'ANCHOR CERTIFICATE READ' || m.heading === 'NO SEAL FOUND',
     v + ': heading is truthful about what happened');
}
ok(model({ verdict: '' }).heading === 'NO VERDICT RECORDED', 'empty verdict: says no verdict recorded');

// ---- §2 Bitcoin honesty ----------------------------------------------------
{
  const m = model();
  ok(rowText(m, 'BITCOIN ANCHOR').indexOf('PENDING') === 0, 'pending: anchor row starts with PENDING');
  ok(rowLabels(m).indexOf('BITCOIN BLOCK TIME (UTC)') < 0, 'pending: no block time row');
  ok(rowLabels(m).indexOf('PROOF OF EXISTENCE') < 0, 'pending: no proof-of-existence row');
  ok(m.proves[2][1].indexOf('was pending') > 0, 'pending: prose says the confirmation was pending');
}
{
  const m = model({ ots: { digest: 'c'.repeat(64), state: 'confirmed', blockHeight: 979684, blockTime: '2026-12-11T13:04:00.000Z' } });
  ok(m.title === 'ANCHORED VERIFICATION CERTIFICATE', 'confirmed: title becomes the anchored certificate');
  ok(rowText(m, 'BITCOIN ANCHOR').indexOf('CONFIRMED') === 0, 'confirmed: anchor row says confirmed');
  ok(rowText(m, 'BITCOIN ANCHOR').indexOf('#979684') > 0, 'confirmed: anchor row names the block');
  ok(rowText(m, 'BITCOIN BLOCK TIME (UTC)') === '2026-12-11T13:04:00.000Z', 'confirmed: block time printed');
  ok(rowText(m, 'PROOF OF EXISTENCE').indexOf('no later than') > 0, 'confirmed: proof of existence is "no later than"');
  ok(m.proves[2][1].indexOf('It does not prove the truth') > 0, 'confirmed: prose still disclaims truth');
}
{
  const m = model({ ots: { digest: 'c'.repeat(64), state: 'confirmed', blockHeight: 979684, blockTime: null } });
  ok(rowText(m, 'BITCOIN ANCHOR').indexOf('CONFIRMED') === 0, 'confirmed without time: still confirmed');
  ok(rowLabels(m).indexOf('BITCOIN BLOCK TIME (UTC)') < 0, 'confirmed without time: no time row invented');
  ok(rowLabels(m).indexOf('PROOF OF EXISTENCE') >= 0, 'confirmed without time: existence still stated');
}
{
  // The receipt names a block but this device could not reach the chain. The
  // block is still worth printing -- the receipt is what attests it -- but it
  // must never be dressed up as independently confirmed.
  const m = model({ ots: { digest: 'c'.repeat(64), state: 'calendar', blockHeight: 979684 } });
  ok(m.title === 'ANCHORED VERIFICATION CERTIFICATE', 'receipt-attested: still an anchored certificate');
  ok(rowText(m, 'BITCOIN ANCHOR').indexOf('ATTESTED BY THE RECEIPT') === 0,
    'receipt-attested: the row says the receipt attests it');
  ok(rowText(m, 'BITCOIN ANCHOR').indexOf('not independently re-checked') > 0,
    'receipt-attested: the row says the chain was not re-checked');
  ok(rowLabels(m).indexOf('BITCOIN BLOCK TIME (UTC)') < 0, 'receipt-attested: no block time is claimed');
  ok(rowText(m, 'PROOF OF EXISTENCE').indexOf('not re-checked from this device') > 0,
    'receipt-attested: the proof row carries the caveat');
  ok(m.proves[2][1].indexOf('no block time is claimed') > 0, 'receipt-attested: prose says no time is claimed');
  ok(m.proves[2][1].indexOf('does not prove the truth') > 0, 'receipt-attested: prose still disclaims truth');
}

// ---- §3 Fingerprint, seal and document -------------------------------------
{
  const m = model();
  const lines = m.rows.find(r => r.label.indexOf('FILE SHA-512') === 0).lines;
  ok(lines.length === 2 && lines[0].length === 64 && lines[1].length === 64,
    'the 128-character SHA-512 is printed as two 64-character lines');
  ok(lines[0] === 'a'.repeat(64) && lines[1] === 'b'.repeat(64), 'both halves are the real fingerprint');
  ok(rowText(m, 'SEAL ID') === 'VO-075572E1ABAF', 'seal id printed');
  ok(rowText(m, 'DOCUMENT') === 'sealed-letter.pdf', 'document name printed');
  ok(rowText(m, 'DOCUMENT SIZE') === '1.14 MB', 'document size printed in human units');
  ok(rowText(m, 'CHECKED (UTC)') === '2026-12-11T12:56:24.194Z', 'check time printed');
  ok(rowLabels(m).indexOf('CHECKED AT (DEVICE-REPORTED LOCATION)') < 0, 'no location row when none was captured');
  ok(rowText(model({ sealId: '' }), 'SEAL ID').indexOf('no seal found') >= 0, 'absent seal id is stated, not blank');
  ok(rowLabels(model({ sealedAt: null })).indexOf('SEALED') < 0,
    'no SEALED row when the file states no seal time -- the clock is never passed off as a seal');
  ok(rowText(model({ sealedAt: '2026-12-11T14:52:22+02:00' }), 'SEALED') === '2026-12-11T14:52:22+02:00',
    'the seal time is printed when the file actually states one');
}
{
  const m = model({ location: { lat: -30.839981, lon: 30.360091, accuracyM: 28 } });
  ok(rowText(m, 'CHECKED AT (DEVICE-REPORTED LOCATION)').indexOf('-30.839981, 30.360091') === 0,
    'captured location is printed with its coordinates');
  ok(rowText(m, 'CHECKED AT (DEVICE-REPORTED LOCATION)').indexOf('+/- 28 m') > 0,
    'the reported accuracy is printed beside the fix');
}

// ---- §3b What to do next, only when the reader is left with a problem ------
{
  ok(model().nextSteps.length === 0, 'match: no next steps needed');
  const t = model({ verdict: 'TAMPERED' });
  ok(t.nextSteps.length === 1 && t.nextSteps[0].indexOf('Verify the original sealed file') === 0,
    'tampered: tells the reader to verify the original');
  const sp = model({ verdict: 'SEAL_PRESENT' });
  ok(sp.nextSteps.length === 2, 'no comparison: two concrete next steps');
  ok(sp.nextSteps[0].indexOf('does not carry the seal record') > 0,
    'no comparison: says why nothing could be compared');
  ok(sp.nextSteps[1].indexOf('.ots') > 0 && sp.nextSteps[1].indexOf('Bitcoin block') > 0,
    'no comparison: points at the .ots receipt as the way to prove the time');
}

// ---- §4 The canonical sentence, verbatim and shared ------------------------
{
  const m = model();
  ok(m.notProves.indexOf('does not verify truth, authorship, or legal effect') > 0,
    'the canonical non-claim is on every certificate');
  ok(m.notProves.indexOf('the Court remains the arbiter') > 0, 'the court remains the arbiter');
  // Same wording as the anchor certificate the seal page issues: one platform,
  // one sentence about what a seal cannot say.
  const sealPage = read('seal-document.html');
  const canonical = 'it does not verify truth, authorship, or legal effect';
  ok(sealPage.indexOf(canonical) > 0, 'the seal page carries the same canonical sentence');
  ok(m.notProves.indexOf(canonical) > 0, 'the certificate carries that same sentence');
  ok(m.governance.indexOf('CONSTITUTION V8.0 FINAL') > 0 && m.governance.indexOf('V6.1') > 0,
    'the certificate states which constitution governs it');
}

// ---- §5 The renderer prints exactly that ----------------------------------
function stubPdfLib() {
  const drawn = [];
  const pages = [];
  function makePage() {
    return {
      drawText: (t) => { drawn.push(String(t)); },
      drawRectangle: () => {},
      drawLine: () => {},
      getSize: () => ({ width: 595.28, height: 841.89 })
    };
  }
  const meta = {};
  const doc = {
    addPage: () => { const p = makePage(); pages.push(p); return p; },
    embedFont: () => ({ widthOfTextAtSize: (t, s) => String(t).length * s * 0.5 }),
    getPages: () => pages,
    save: async (o) => { meta.saveOpts = o; return new Uint8Array([37, 80, 68, 70]); },
    setTitle: (v) => { meta.title = v; },
    setAuthor: (v) => { meta.author = v; },
    setSubject: (v) => { meta.subject = v; },
    setProducer: (v) => { meta.producer = v; },
    setCreationDate: (v) => { meta.created = v; }
  };
  return {
    PDFDocument: { create: async () => doc },
    StandardFonts: { Helvetica: 'H', HelveticaBold: 'HB', TimesRoman: 'T', TimesRomanBold: 'TB', TimesRomanItalic: 'TI', Courier: 'C' },
    rgb: (r, g, b) => ({ r, g, b }),
    __drawn: drawn,
    __meta: meta,
    __pages: pages
  };
}

{
  const lib = stubPdfLib();
  const bytes = await VC.render(lib, base);
  const all = lib.__drawn.join('\n');
  ok(bytes && bytes.length === 4, 'render returns the bytes pdf-lib produced');
  ok(all.indexOf('VERIFICATION CERTIFICATE') >= 0, 'renderer prints the title');
  ok(all.indexOf('FINGERPRINT MATCHES') >= 0, 'renderer prints the verdict heading');
  ok(all.indexOf('The file supplied is the file that was sealed.') >= 0, 'renderer prints the plain claim');
  ok(all.indexOf('VO-075572E1ABAF') >= 0, 'renderer prints the seal id');
  ok(all.indexOf('a'.repeat(64)) >= 0 && all.indexOf('b'.repeat(64)) >= 0, 'renderer prints the full fingerprint');
  ok(all.indexOf('sealed-letter.pdf') >= 0, 'renderer prints the document name');
  ok(all.indexOf('does not verify truth') >= 0, 'renderer prints the non-claim');
  ok(all.indexOf('CONSTITUTION V8.0 FINAL') >= 0, 'renderer prints the governing constitution');
  ok(all.indexOf('Checked by (name)') >= 0, 'renderer prints the signature block');
  ok(all.indexOf('WHAT TO DO NEXT') < 0, 'a clean match prints no next-steps block');
  ok(lib.__meta.saveOpts && lib.__meta.saveOpts.useObjectStreams === false,
    'saved with object streams off so the Info dictionary stays readable');
  ok(String(lib.__meta.subject).indexOf('VO-VERIFY-CERT|' + HASH) === 0, 'Subject carries the machine-readable facts');
  ok(String(lib.__meta.subject).indexOf('VERDICT:MATCH') > 0, 'Subject carries the verdict');
  ok(String(lib.__meta.subject).indexOf('OTS:' + 'c'.repeat(64)) > 0, 'Subject carries the OTS digest');
  ok(String(lib.__meta.subject).indexOf('BLOCK:') < 0, 'Subject invents no block when there is none');
  ok(lib.__pages.length >= 1, 'at least one page is drawn');
}
{
  const lib = stubPdfLib();
  await VC.render(lib, Object.assign({}, base, {
    ots: { digest: 'c'.repeat(64), state: 'confirmed', blockHeight: 979684, blockTime: '2026-12-11T13:04:00.000Z' }
  }));
  const all = lib.__drawn.join('\n');
  ok(all.indexOf('ANCHORED VERIFICATION CERTIFICATE') >= 0, 'renderer titles a confirmed certificate as anchored');
  ok(all.indexOf('#979684') >= 0, 'renderer prints the Bitcoin block');
  ok(String(lib.__meta.subject).indexOf('BLOCK:979684') > 0, 'Subject carries the block when it exists');
}

{
  // Deadline case: the copy carries no seal record, exactly what a re-saved or
  // printed copy looks like. The certificate must say what to do, not just stop.
  const lib = stubPdfLib();
  await VC.render(lib, Object.assign({}, base, { verdict: 'SEAL_PRESENT' }));
  const all = lib.__drawn.join('\n');
  ok(all.indexOf('WHAT TO DO NEXT') >= 0, 'no comparison: the certificate prints a next-steps block');
  ok(all.indexOf('does not carry the seal record') >= 0, 'no comparison: it names the problem');
  ok(all.indexOf('.ots') >= 0, 'no comparison: it names the way out');
}

// ---- §6 The page actually offers it ---------------------------------------
{
  const page = read('verify.html');
  ok(page.indexOf('/verify-certificate.js') > 0, 'the page loads the certificate module');
  ok(page.indexOf('id="verifyCertificateBtn" onclick="downloadVerifyCertificate()"') > 0,
    'the page shows a certificate button wired to the download');
  ok(page.indexOf('Download your certificate (PDF)') > 0, 'the button says it is a PDF');
  ok(page.indexOf('id="custodyReceiptBtn"') > 0, 'the JSON receipt button is kept for machines');
  ok(page.indexOf('id="otsReceiptInput"') > 0 && page.indexOf('accept=".ots') > 0,
    'the page accepts an upgraded .ots receipt');
  ok(page.indexOf('onchange="handleOtsReceiptUpload(this)"') > 0, 'the .ots upload is wired up');
  ok(page.indexOf('function voLoadPdfLib()') > 0, 'pdf-lib is loaded on demand');
  ok(!/<script[^>]+src="\/vendor\/pdf-lib\.min\.js"/.test(page),
    'pdf-lib is NOT loaded for every visitor who only wants a verdict');
  ok(page.indexOf('window.downloadVerifyCertificate = downloadVerifyCertificate;') > 0,
    'the certificate function is exposed to the inline handler');
  ok(page.indexOf('window.handleOtsReceiptUpload = handleOtsReceiptUpload;') > 0,
    'the .ots handler is exposed to the inline handler');
  ok(page.indexOf('this receipt is still pending') > 0, 'a still-pending receipt is refused with plain words');
  ok(page.indexOf('this receipt belongs to a different file') > 0, 'a receipt for another file is refused');
  ok(page.indexOf("voLastFile.sha256 = bufToHex(await crypto.subtle.digest('SHA-256', buf));") > 0,
    'the page fingerprints the exact bytes so a receipt can be bound without the seal');
  ok(page.indexOf('addDigest(voLastFile && voLastFile.sha256);') > 0,
    'the receipt is accepted when it matches the file\'s own SHA-256');
  ok(!/if \(upBox\) upBox\.style\.display = view && view\.digestHex/.test(page),
    'the .ots upload is no longer hidden when the digest is unknown');
  ok(page.indexOf('voLastAnchorView = view;') > 0, 'the anchor view is captured for the certificate');
  ok(page.indexOf('voLastFile = { name: file.name, size: file.size };') > 0, 'the checked file is captured');
  ok(page.indexOf('lastSealTimestamp') > 0, 'the certificate is fed the seal\'s recorded time');
  ok(page.indexOf('lastSeal.timestampISO') < 0, 'no field is referenced that the page never sets');
}

// ---- §7 The chain check reports a time only when two explorers agree ------
{
  const ots = read('ots-proof.js');
  ok(ots.indexOf('blocks[0].time === blocks[1].time') > 0,
    'the block time is used only when both explorers agree on it');
  ok(/return \{ status: 'confirmed', height: height, time: agreedTime \}/.test(ots),
    'the confirmation returns the agreed time');
}

console.log('\n[verify-certificate] PASS=' + pass + ' FAIL=' + fail);
if (fail) process.exit(1);
console.log('[verify-certificate] ALL GREEN');
