import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

for (const path of ['verify.html', 'seal-module/web/verify.html']) {
  const html = readFileSync(path, 'utf8');
  const drop = html.slice(html.indexOf('id="dropZone"'), html.indexOf('id="gpsOptInBox"'));
  assert.ok(drop.includes((path === 'verify.html' ? '1. Get the sealed file' : '1. Get the sealed PDF (or .voice file)') + ' from the sender &middot; 2. Drop it here (or paste the QR payload) &middot; 3. Read the verdict and download your verification receipt.'));
  assert.ok(drop.includes('The file is required for an integrity verdict and verification receipt.'));
  assert.ok(html.includes('Scan a QR code with your device, then paste its payload here'));
}
const root = readFileSync('verify.html', 'utf8');
assert.ok(root.includes('Lost the original? Find a sealed document'));
assert.ok(root.includes('Choose PDFs to search on this device'));

// --- The cover code is a record, not a link --------------------------------
// A phone camera scanning the cover shows the whole seal record as text, and
// the `verify.html?h=…` line inside it used to carry the 32-hex prefix and
// nothing else. Tapping it produced a page that asked for a "payload" the
// recipient did not have and could not name. These tests run the page's own
// parsers (the __QR_PURE blocks are DOM-free and unit-testable by design).
function voPureFns(html) {
  const grab = (a, b) => {
    const i = html.indexOf(a), j = html.indexOf(b);
    assert.ok(i !== -1 && j !== -1 && j > i, 'pure block ' + a + ' is present');
    return html.slice(i + a.length, j);
  };
  const src = grab('__QR_PURE_START__', '__QR_PURE_END__') +
              grab('__QR_PURE2_START__', '__QR_PURE2_END__');
  return new Function(src + '\nreturn { parseQrPayloadText, normalizeLinkPayload, buildQrSealCardHtml };')();
}

const HASH = '6c210df36fce3346778e6e5fe61d969a174e64b93484e0551ad362a2486e8454' +
             '6cf812dce89c4b047d74d3ceec9acffb9b4cecd856cc800823d9753cbc2353bf';
const coverRecord = [
  'VERUM OMNIS - SEALED BUNDLE',
  'Seal: VO-6C210DF36FCE',
  'Sealed: 13/12/2026 21:54:39 Africa/Johannesburg',
  'Pages: 6 (this cover is page 1)',
  'SHA-512 (file as uploaded, before the seal):',
  HASH.substring(0, 64),
  HASH.substring(64),
  'Seal type: private (free tier)',
  'Verify online: https://verumglobal.foundation/verify.html?h=' + HASH.substring(0, 32) + '&s=VO-6C210DF36FCE',
  'Seals prove integrity and time of sealing only.'
].join('\n');

const pure = voPureFns(root);

assert.ok(HASH.length === 128, 'the fixture fingerprint is a full SHA-512');

// 1. The record a camera shows is accepted as pasted input.
const rec = pure.parseQrPayloadText(coverRecord);
assert.ok(rec.ok === true, 'the cover record parses as a payload');
assert.ok(rec.payload.meta.sealId === 'VO-6C210DF36FCE', 'the cover record yields the seal id');
assert.ok(rec.payload.meta.sha512 === HASH, 'the cover record yields the full SHA-512 across its two printed lines');
assert.ok(/Africa\/Johannesburg/.test(rec.payload.meta.sealedAsPrinted), 'the sealing time is kept as printed, not relabelled UTC');

// 2. A tapped cover link names the seal even without an m= payload.
const link = pure.normalizeLinkPayload(HASH.substring(0, 32), null, 'link', 'VO-6C210DF36FCE');
assert.ok(link.ok === true, 'the cover link parses');
assert.ok(link.payload.meta.sealId === 'VO-6C210DF36FCE', 's= carries the seal id into the payload');

// 3. A prefix-only link still parses, so the page shows something rather than nothing.
const prefixOnly = pure.normalizeLinkPayload(HASH.substring(0, 32), null, 'link', null);
assert.ok(prefixOnly.ok === true, 'a prefix-only link is not rejected');
assert.ok(prefixOnly.payload.h === HASH.substring(0, 32), 'the prefix is carried through');

// 4. The card names the seal and the full fingerprint for a cover record.
const card = pure.buildQrSealCardHtml(rec.payload);
assert.ok(card.includes('VO-6C210DF36FCE'), 'the card shows the seal id');
assert.ok(card.includes(HASH), 'the card shows the full SHA-512 from the cover');
assert.ok(card.includes('Sealed (as printed on the cover)'), 'the card labels the cover time honestly');

// 5. A prefix-only card says what it can and cannot prove.
const prefixCard = pure.buildQrSealCardHtml(prefixOnly.payload);
assert.ok(/first 32 characters of the fingerprint/.test(prefixCard), 'a prefix-only card says it holds a prefix');
assert.ok(/compares the file against this prefix/.test(prefixCard), 'and says what dropping the file will do');

// 6. The cover prints a link that carries the seal id, and the page explains itself.
assert.ok(/verify\.html\?h=' \+ sha512\.substring\(0, 32\) \+\s*'&s=' \+ encodeURIComponent/.test(
  readFileSync('seal-document.html', 'utf8')), 'the cover link carries &s=<seal id>');
assert.ok(root.includes('id="qrCoverNote"'), 'the verify page explains that the cover code is a record, not a link');
assert.ok(root.includes('record, not a link'), 'and says so in those words');
assert.ok(root.includes('the file on its own is enough to verify it'), 'and tells the recipient they need not retype anything');
