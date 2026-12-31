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
  ok(rowText(m, 'BITCOIN ANCHOR').indexOf('NO BLOCK FOUND YET') === 0 && !/anchored/i.test(rowText(m, 'BITCOIN ANCHOR')), 'pending: the anchor row says that no block was found, and claims no anchor');
  ok(rowLabels(m).indexOf('BITCOIN BLOCK TIME (UTC)') < 0, 'pending: no block time row');
  ok(rowLabels(m).indexOf('PROOF OF EXISTENCE') < 0, 'pending: no proof-of-existence row');
  ok(/^No Bitcoin block was found/.test(m.proves[2][1]), 'pending: prose says that no block was found');
}
{
  const m = model({ ots: { digest: 'c'.repeat(64), state: 'confirmed', blockHeight: 979684, blockTime: '2026-12-11T13:04:00.000Z' } });
  ok(m.title === 'ANCHORED VERIFICATION CERTIFICATE', 'confirmed: title becomes the anchored certificate');
  ok(rowText(m, 'BITCOIN ANCHOR').indexOf('CONFIRMED') === 0, 'confirmed: anchor row says confirmed');
  ok(rowText(m, 'BITCOIN ANCHOR').indexOf('#979684') > 0, 'confirmed: anchor row names the block');
  ok(rowText(m, 'BITCOIN BLOCK TIME (UTC)') === '2026-12-11T13:04:00.000Z', 'confirmed: block time printed');
  ok(rowText(m, 'PROOF OF EXISTENCE').indexOf('no later than') > 0, 'confirmed: proof of existence is "no later than"');
  ok(m.proves[2][1].indexOf('does not prove the truth') < 0, 'confirmed: anchor prose no longer denies the truth of the record');
}
{
  const m = model({ ots: { digest: 'c'.repeat(64), state: 'confirmed', blockHeight: 979684, blockTime: null } });
  ok(rowText(m, 'BITCOIN ANCHOR').indexOf('CONFIRMED') === 0, 'confirmed without time: still confirmed');
  ok(rowLabels(m).indexOf('BITCOIN BLOCK TIME (UTC)') < 0, 'confirmed without time: no time row invented');
  ok(rowLabels(m).indexOf('PROOF OF EXISTENCE') >= 0, 'confirmed without time: existence still stated');
}
{
  // The block hash and the moment the anchor evidence was attached are two
  // distinct facts. The hash comes from the chain check; the acceptance time
  // comes from this session's upload. Neither may appear as a placeholder.
  const HASH160 = '00000000000000000002f1c0d3a1b6f9e2a1c4d5b6e7f8091a2b3c4d5e6f7012';
  const m = model({ ots: {
    digest: 'c'.repeat(64), state: 'confirmed', blockHeight: 979684,
    blockTime: '2026-12-11T13:04:00.000Z',
    blockHash: HASH160,
    acceptedAtUtc: '2026-12-11T14:02:11.000Z'
  } });
  ok(rowText(m, 'BITCOIN BLOCK HASH') === HASH160,
    'confirmed: the block hash is printed exactly as the chain returned it');
  ok(rowText(m, 'ANCHOR RECEIPT ACCEPTED (UTC)') === '2026-12-11T14:02:11.000Z',
    'confirmed: the moment the receipt was accepted is printed');
  const labels = rowLabels(m);
  ok(labels.indexOf('BITCOIN BLOCK TIME (UTC)') < labels.indexOf('BITCOIN BLOCK HASH'),
    'the hash sits directly under the block time');
  ok(labels.indexOf('ANCHOR RECEIPT ACCEPTED (UTC)') < labels.indexOf('PROOF OF EXISTENCE'),
    'the acceptance time sits above the proof-of-existence statement');
}
{
  // No block, no hash, no acceptance time. A blank certificate must not invent
  // any of the three.
  const m = model();
  ok(rowLabels(m).indexOf('BITCOIN BLOCK HASH') < 0, 'pending: no block hash is invented');
  ok(rowLabels(m).indexOf('ANCHOR RECEIPT ACCEPTED (UTC)') < 0, 'pending: no acceptance time is invented');
}
{
  // A hash can arrive with the receipt while the chain is unreachable. It is
  // still true that the receipt named it, so it prints -- but no time joins it.
  const m = model({ ots: { digest: 'c'.repeat(64), state: 'calendar', blockHeight: 979684,
    blockHash: '00000000000000000000abcdef', acceptedAtUtc: '2026-12-11T14:02:11.000Z' } });
  ok(rowText(m, 'BITCOIN BLOCK HASH') === '00000000000000000000abcdef',
    'receipt-attested: the hash the receipt named is still printed');
  ok(rowLabels(m).indexOf('BITCOIN BLOCK TIME (UTC)') < 0,
    'receipt-attested: no block time appears beside the hash');
}
{
  // The offline row used to stop at the failure. It now says what failed, on
  // which device, and what the reader can do about it.
  const m = model({ ots: { digest: 'c'.repeat(64), state: 'offline' } });
  const line = rowText(m, 'BITCOIN ANCHOR');
  ok(line.indexOf('could not be reached from this device') > 0,
    'offline: says the calendars were unreachable from this device');
  ok(line.indexOf('upload the .ots receipt if you have it') > 0,
    'offline: points at the upload rather than stopping');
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
  ok(m.proves[2][1].indexOf('does not prove the truth') < 0, 'receipt-attested: anchor prose no longer denies the truth of the record');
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
  // A match with no block is not the end of the road: the fingerprint proves
  // the file is the sealed file, but nothing on the certificate fixes *when*.
  // The .ots receipt is sitting in the reader's own folder.
  const m = model();
  ok(m.nextSteps.length === 1, 'match without a block: exactly one next step');
  ok(m.nextSteps[0].indexOf('no Bitcoin block is recorded on this certificate') > 0,
    'match without a block: names the missing block, not a defect');
  ok(m.nextSteps[0].indexOf('upload it on the verify page') > 0,
    'match without a block: tells the reader where to upload the receipt');
  ok(model({ ots: { digest: 'c'.repeat(64), state: 'confirmed', blockHeight: 979684,
    blockTime: '2026-12-11T13:04:00.000Z' } }).nextSteps.length === 0,
    'match with a confirmed block: nothing left to do');
  ok(model({ ots: { digest: 'c'.repeat(64), state: 'calendar', blockHeight: 979684 } }).nextSteps.length === 0,
    'match with a receipt-attested block: no next steps -- the block is already named');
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
  ok(m.notProves === 'A seal proves the truth of the record. The sealed original is an exact, byte-for-byte copy of the evidence as it existed at the anchored timestamp, and it can never be changed afterwards. Verum Omnis never accuses or issues verdicts.',
    'the closing statement is the Seal Certificate box wording: the honesty line and the short limit');
  // Same wording as the Seal Certificate box the seal page issues.
  const sealPage = read('seal-document.html');
  const canonical = 'A seal proves the truth of the record. The sealed original is an exact, byte-for-byte copy of the evidence as it existed at the anchored timestamp, and it can never be changed afterwards. Verum Omnis never accuses or issues verdicts.';
  ok(sealPage.indexOf("var canonical = '" + canonical + "';") > 0, 'the seal page Seal Certificate box carries the same canonical sentence');
  ok(m.notProves === canonical, 'the certificate carries that same sentence');
  ok(m.governance.indexOf('CONSTITUTION V8.0 FINAL') > 0 && m.governance.indexOf('V6.1') > 0,
    'the certificate states which constitution governs it');
}

// ---- §5 The renderer prints exactly that ----------------------------------
function stubPdfLib() {
  const drawn = [];
  const fonts = [];
  const pages = [];
  function makePage() {
    return {
      drawText: (t, o) => { drawn.push(String(t)); fonts.push(o && o.font ? o.font.__name : null); },
      drawRectangle: () => {},
      drawLine: () => {},
      getSize: () => ({ width: 595.28, height: 841.89 })
    };
  }
  const meta = {};
  const doc = {
    addPage: () => { const p = makePage(); pages.push(p); return p; },
    embedFont: (name) => ({ __name: name, widthOfTextAtSize: (t, s) => String(t).length * s * 0.5 }),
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
    __fonts: fonts,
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
  ok(all.replace(/\s+/g, ' ').indexOf('A seal proves the truth of the record') >= 0, 'renderer prints the honesty line');
  ok(all.indexOf('CONSTITUTION V8.0 FINAL') >= 0, 'renderer prints the governing constitution');
  ok(all.indexOf('Checked by (name)') >= 0, 'renderer prints the signature block');
  ok(all.indexOf('WHAT TO DO NEXT') >= 0,
    'a match with no block still prints a way forward -- the reader is not left holding a dead end');
  ok(all.indexOf('no Bitcoin block is recorded on this certificate') >= 0,
    'that way forward names the missing block in plain words');
  ok(lib.__meta.saveOpts && lib.__meta.saveOpts.useObjectStreams === false,
    'saved with object streams off so the Info dictionary stays readable');
  ok(String(lib.__meta.subject).indexOf('VO-VERIFY-CERT|' + HASH) === 0, 'Subject carries the machine-readable facts');
  ok(String(lib.__meta.subject).indexOf('VERDICT:MATCH') > 0, 'Subject carries the verdict');
  ok(String(lib.__meta.subject).indexOf('OTS:' + 'c'.repeat(64)) > 0, 'Subject carries the OTS digest');
  ok(String(lib.__meta.subject).indexOf('BLOCK:') < 0, 'Subject invents no block when there is none');
  ok(lib.__pages.length >= 1, 'at least one page is drawn');
}
{
  const BLOCKHASH = '00000000000000000002f1c0d3a1b6f9e2a1c4d5b6e7f8091a2b3c4d5e6f7012';
  const lib = stubPdfLib();
  await VC.render(lib, Object.assign({}, base, {
    ots: { digest: 'c'.repeat(64), state: 'confirmed', blockHeight: 979684,
      blockTime: '2026-12-11T13:04:00.000Z', blockHash: BLOCKHASH,
      acceptedAtUtc: '2026-12-11T14:02:11.000Z' }
  }));
  const all = lib.__drawn.join('\n');
  ok(all.indexOf('ANCHORED VERIFICATION CERTIFICATE') >= 0, 'renderer titles a confirmed certificate as anchored');
  ok(all.indexOf('#979684') >= 0, 'renderer prints the Bitcoin block');
  ok(String(lib.__meta.subject).indexOf('BLOCK:979684') > 0, 'Subject carries the block when it exists');
  ok(all.indexOf(BLOCKHASH) >= 0, 'renderer prints the block hash the chain returned');
  const hashAt = lib.__drawn.findIndex(t => t === BLOCKHASH);
  ok(hashAt >= 0 && lib.__fonts[hashAt] === 'C',
    'the block hash is printed in monospace, like the other fingerprints');
  ok(all.indexOf('ANCHOR RECEIPT ACCEPTED (UTC)') >= 0, 'renderer prints when the receipt was accepted');
  ok(all.indexOf('WHAT TO DO NEXT') < 0, 'a confirmed match leaves nothing to do');
  // A fully anchored check now carries more rows than the first certificate
  // did. They must still fit one sheet: a certificate that spills two lines
  // onto a second page looks like a mistake and prints as one.
  ok(lib.__pages.length === 1, 'a fully anchored match still prints on one page');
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
  ok(page.indexOf('This receipt belongs to this file and anchors it to the Bitcoin blockchain. Confirmation normally follows') > 0, 'an unconfirmed receipt is answered in plain words');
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

// ---- §6b The three polish facts survive the trip to the certificate -----
{
  const page = read('verify.html');
  ok(page.indexOf('height: Number.isSafeInteger(checked.height) ? checked.height : height,') > 0,
    'the confirmed height is the height that was asked about, even if the explorer omits it');
  ok(page.indexOf('time: checked.time || null,') > 0 && page.indexOf('hash: checked.hash || null') > 0,
    'the time and the hash are passed through only when the explorers supplied them');
  ok(page.indexOf('var confirmedInfo = null;') > 0 && page.indexOf('confirmedHeight') < 0,
    'the local variable is named for what it holds');
  ok(page.indexOf('if (confirmedInfo.time) view.blockTime = confirmedInfo.time;') > 0 &&
     page.indexOf('if (confirmedInfo.hash) view.blockHash = confirmedInfo.hash;') > 0,
    'the automatic check copies only the time and hash the explorers actually returned');
  ok(page.indexOf("blockHash: (chainChecked && chain && chain.hash) ? String(chain.hash).toLowerCase() : null,") > 0,
    'the uploaded receipt records the block hash the chain returned');
  ok(/acceptedAtUtc: new Date\(\)\.toISOString\(\),/.test(page),
    'the uploaded receipt records the moment it was accepted');
  ok(page.indexOf('var blockHash = up ? up.blockHash : (view.blockHash || null);') > 0,
    'the certificate facts take the hash from an upload or from the automatic check');
  ok(page.indexOf('var acceptedAtUtc = up ? up.acceptedAtUtc : null;') > 0,
    'the acceptance time is claimed only when this session uploaded a receipt');
}

// ---- §6c A pending receipt is upgraded here, not at another website ------
{
  const page = read('verify.html');
  ok(page.indexOf('Upgrade it at opentimestamps.org') < 0,
    'a pending receipt no longer sends the person to another website');
  ok(page.indexOf('window.VoOts.upgradeReceipt(buf, OTS_ANCHOR_CALENDARS)') > 0,
    'the page polls the calendars itself to upgrade the receipt');
  ok(page.indexOf('window.VoOts.fetchUpgraded(receiptDigest') < 0,
    'it asks the calendars the receipt itself names for the receipt\'s commitment, never for the bare file digest');
  ok(/connect-src[^;]*https:\/\/alice\.btc\.calendar\.opentimestamps\.org/.test(page),
    'and the browser is allowed to reach the calendars real receipts name');
  ok(page.indexOf('buf = upgraded.otsBytes;') > 0 && page.indexOf('sum = upgraded.summary;') > 0,
    'the upgraded proof replaces the pending one, so the download button carries the bigger file');
  ok(page.indexOf("'Receipt upgraded here and accepted: Bitcoin block #'") > 0,
    'the confirmation says the upgrade happened here');
  ok(page.indexOf('keep it with the file, and upload it here again then') > 0,
    'a genuinely unconfirmed receipt is a next step, not a refusal');
  ok(page.indexOf('A receipt never expires') > 0,
    'the person is told the receipt they hold is still good');
  ok(page.indexOf('The receipt stays valid') > 0,
    'an unreachable calendar is said to be temporary, and the receipt still good');
  ok(page.indexOf('the calendars answered but returned no Bitcoin attestation') > 0,
    'a 200 with no attestation is reported honestly rather than as anchored');
}

// ---- §6d The certificate and the .ots upload cannot be hidden by a failure -
{
  const page = read('verify.html');
  const custodyAt = page.indexOf('id="custodyBox"');
  const actionsAt = page.indexOf('id="humanActionsBox"');
  const certAt = page.indexOf('id="verifyCertificateBtn"');
  const otsAt = page.indexOf('id="otsReceiptInput"');
  ok(custodyAt > 0 && actionsAt > custodyAt,
    'the human actions have their own container, after the custody block');
  ok(certAt > actionsAt, 'the certificate button lives in that container, not in the custody block');
  ok(otsAt > actionsAt, 'the .ots upload lives in that container too');
  ok(page.indexOf("var actionsBox = document.getElementById('humanActionsBox');") > 0,
    'the anchor render shows the human actions');
  ok(/if \(actionsBox\) actionsBox\.style\.display = 'block';/.test(page),
    'it shows them on every check, not only when the custody anchor succeeds');
  ok(page.indexOf("var actionsReset = document.getElementById('humanActionsBox');") > 0,
    'a new file resets them');
  // The receipt a recipient actually holds is the small pending one. Framing
  // the upload as "already confirmed on Bitcoin?" told them their file was not
  // wanted, which is the opposite of what the page can now do.
  ok(page.indexOf('Already confirmed on Bitcoin?') < 0,
    'the upload is not framed as an already-confirmed-only path');
  ok(page.indexOf('>Upload the .ots receipt</button>') > 0,
    'the button asks for the receipt, not for a specific version of it');
  ok(page.indexOf('<strong>either</strong> the small one you were given at sealing') > 0,
    'the caption says the small pending receipt is welcome');
  ok(page.indexOf('it is upgraded here, not at another website') > 0,
    'the caption says the upgrade happens on this page');
}

// ---- §6e One place to upload a receipt (31 December 2026) -----------------
{
  const page = read('verify.html');
  ok((page.match(/type="file"[^>]*accept="\.ots/g) || []).length === 1 && page.indexOf('custodyOtsInput') < 0,
    'the page has one .ots upload button, not one for the document and one for the check');
  ok(/receiptDigest === voCustodyAnchor\.digest\) \{\s*await handleCustodyOtsUpload\(input, say\);\s*return;/.test(page),
    'that button knows this check\'s own receipt by its fingerprint and hands it on');
  ok(page.indexOf('this receipt is for an earlier check, not for the document') > 0,
    'the receipt of an earlier check is named for what it is');
  const technical = page.slice(page.indexOf('<details class="qr-seal-details" id="technicalFiles"'), page.indexOf('id="previewBox"'));
  ok(technical.indexOf('id="custodyReceiptBtn"') > 0 && technical.indexOf('id="custodyOtsActions"') > 0,
    'the files for machines are folded away together');
  ok(page.indexOf('The blockchain cannot be searched by a document\'s fingerprint, so the receipt is what finds the block') > 0 &&
     page.indexOf('If you have the .ots from the day of sealing, keep it: it shows the earlier time') > 0,
    'the page says why the receipt is needed and that a new one never replaces the first');
}

// ---- §7 The chain check reports a time only when two explorers agree ------
{
  const ots = read('ots-proof.js');
  ok(ots.indexOf('blocks[0].time === blocks[1].time') > 0,
    'the block time is used only when both explorers agree on it');
  ok(/return \{ status: 'confirmed', height: height, time: agreedTime, hash: blocks\[0\]\.hash \}/.test(ots),
    'the confirmation returns the agreed time and the block hash');
  ok(ots.indexOf('time: agreedTime') > 0 && ots.indexOf('hash: blocks[0].hash') > 0,
    'neither the time nor the hash is invented when the explorers disagree');
}

console.log('\n[verify-certificate] PASS=' + pass + ' FAIL=' + fail);
if (fail) process.exit(1);
console.log('[verify-certificate] ALL GREEN');
