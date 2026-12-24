/**
 * The front cover a judge scans (founder instruction, 8 Dec 2026).
 *
 * A sealed bundle is printed and handed up. The cover code is read by an
 * ordinary phone camera held over the paper, so it must show the seal record
 * ON SCREEN - the fingerprint, the sealing time and, when the sealer opted in,
 * the GPS coordinates and identity - not merely a link the camera would have to
 * open. `voCoverQrText` is that payload: a pure function, executed here, so the
 * assertions are about the text a phone will display rather than about source
 * prose that may never run.
 *
 * The per-page header code stays the short verify link (a dense record code at
 * 31 pt is unscannable); only the cover carries the record.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'seal-document.html'), 'utf8');

let pass = 0, fail = 0;
const ok = (c, n) => { if (c) pass++; else { fail++; console.log('  \u2717 FAIL: ' + n); } };

console.log('======================================================');
console.log('RUN  seal-cover.test.mjs');
console.log('======================================================\n');

// ---- the payload itself ---------------------------------------------------
const start = html.indexOf('function voCoverQrText(seal) {');
const end = start === -1 ? -1 : html.indexOf('\n}\n', start);
ok(start !== -1 && end > start, 'the cover payload builder voCoverQrText exists');
const body = start === -1 ? '' : html.slice(start, end + 2);
ok(!/document\.|window\.|getElementById|localStorage/.test(body),
  'the payload builder is pure: no DOM latch inside it, so it can be executed and tested');

const buildCoverText = new Function(body + '\nreturn voCoverQrText;')();
const HASH = '9f3c'.repeat(32);
const base = {
  sealId: 'VO-91BEFAE5D9C6',
  sealedAt: '08/12/2026 14:12:08 Africa/Johannesburg',
  pages: 342,
  sha512: HASH,
  type: 'private (free tier)',
  verifyUrl: 'https://verumglobal.foundation/verify.html?h=' + HASH.substring(0, 32)
};
const plain = buildCoverText(base);
const opted = buildCoverText(Object.assign({}, base, {
  optIn: true,
  gps: '-30.864321,30.362157',
  acc: 12,
  device: 'Win32|8|Africa/Johannesburg',
  identity: { n: 'Synthetic Sealer', id: '8501015800085', e: 'sealer@example.test' }
}));

ok(plain.split('\n').length >= 6, 'the payload is a multi-line record, not a bare URL');
ok(!/^https?:/i.test(plain), 'the code does not start with a URL: a camera shows the record, it does not have to open a page');
ok(plain.includes('VO-91BEFAE5D9C6'), 'the scanned record names the seal');
ok(plain.includes('08/12/2026 14:12:08 Africa/Johannesburg'), 'the scanned record states when it was sealed, with the zone');
ok(plain.includes('342'), 'the scanned record states the bundle page count');
ok(plain.replace(/\n/g, '').includes(HASH),
  'the FULL 128-hex SHA-512 is inside the code, split only by a line break (no truncation, no ellipsis)');
ok(!/\.\.\.|\u2026/.test(plain), 'nothing in the record is elided');
ok(plain.includes('https://verumglobal.foundation/verify.html?h=' + HASH.substring(0, 32)),
  'the record still points at the Verification Hub for the online check');
ok(plain.includes('Seals prove integrity and time of sealing only.'),
  'the scanned code repeats the integrity-not-truth limit, because it travels without the certificate');
ok(plain.includes('file as uploaded'),
  'the fingerprint is labelled as the file as uploaded: the delivered bytes cannot contain their own final hash');
ok(buildCoverText(Object.assign({}, base, { bundle: true })).includes('assembled bundle'),
  'a merged multi-document bundle labels the digest as the assembled bundle, not as one uploaded file');

// ---- the opt-in privacy boundary -----------------------------------------
ok(!/GPS|Device|Sealer|ID number|Email/.test(plain),
  'identity, GPS and device stay out of the cover record unless the sealer opted in');
ok(opted.includes('-30.864321,30.362157') && opted.includes('accuracy 12m'),
  'the opted-in record carries the GPS coordinates the sealer entered, with their accuracy');
ok(opted.includes('Win32|8|Africa/Johannesburg'), 'the opted-in record carries the sealer-reported device');
ok(opted.includes('Synthetic Sealer') && opted.includes('8501015800085') && opted.includes('sealer@example.test'),
  'the opted-in record carries the name, ID number and email the sealer entered');
ok(opted.includes('as entered by the sealer') && opted.includes('sealer-reported'),
  'the coordinates and device are labelled as reported, not as measured');

// ---- capacity ------------------------------------------------------------
// A record code must stay inside the largest symbol at error correction H
// (1273 bytes), with room for a long commercial name and a long email.
const worst = buildCoverText(Object.assign({}, base, {
  optIn: true,
  gps: '-30.864321,30.362157',
  acc: 12,
  device: 'Win32|8|Africa/Johannesburg',
  type: 'commercial - Ronnie Moir Travel CC t/a Port Edward Garage (Pty) Ltd',
  identity: {
    n: 'A Reasonably Long Full Name For A Commercial Sealer',
    id: '8501015800085',
    e: 'a.reasonably.long.address@some-commercial-domain.example.test'
  }
}));
ok(Buffer.byteLength(worst, 'utf8') <= 1000,
  'the worst-case record stays well inside level-H capacity (' + Buffer.byteLength(worst, 'utf8') + ' bytes)');
ok(Buffer.byteLength(plain, 'utf8') <= 700,
  'the default record stays compact (' + Buffer.byteLength(plain, 'utf8') + ' bytes)');

// ---- the QR level falls back, and never truncates ------------------------
ok(/async function generateQRDataURL\(text, size, correctLevel\)/.test(html),
  'the QR helper accepts an error-correction level');
ok(/correctLevel === undefined \|\| correctLevel === null \? QRCode\.CorrectLevel\.H : correctLevel/.test(html),
  'H remains the default level for every other QR on the page');
{
  const at = html.indexOf('async function generateRecordQRDataURL');
  const src = html.slice(at, html.indexOf('\n}\n', at) + 2);
  ok(/generateQRDataURL\(text, size, lv \? lv\.H : undefined\)/.test(src) && /generateQRDataURL\(text, size, lv\.M\)/.test(src),
    'the record code is attempted at H and retried at M on the SAME text');
  ok(!/substring|slice|truncate/.test(src), 'the fallback never shortens the record to make it fit');
  // Execute it: a version that returns early on the H failure, or retries with
  // different text, must fail here.
  const run = new Function('generateQRDataURL', 'QRCode', src + '\nreturn generateRecordQRDataURL;');
  const calls = [];
  const record = 'RECORD TEXT \u00b7 ' + HASH;
  // The stub fails at H exactly as an over-capacity record would.
  const m = await run(async (text, size, level) => {
    calls.push([text, level]);
    return level === 'H' ? null : 'data:image/png;base64,AA==';
  }, { CorrectLevel: { H: 'H', M: 'M' } })(record, 800);
  ok(calls.length === 2 && calls[0][1] === 'H' && calls[1][1] === 'M',
    'H is tried first and M is retried when H returns nothing');
  ok(calls.every(([text]) => text === record), 'both attempts encode the identical text (no shortened retry)');
  ok(typeof m === 'string' && m.startsWith('data:image/png'), 'the M result is what the cover receives');
  const calls2 = [];
  const fast = await run(async (text, size, level) => { calls2.push(level && level.M ? 'M' : 'H'); return 'data:image/png;base64,BB=='; },
    { CorrectLevel: { H: 'H', M: 'M' } })(record, 800);
  ok(calls2.length === 1 && calls2[0] === 'H' && fast.indexOf('BB==') !== -1,
    'a record that fits at H is never re-encoded at M');
}

// ---- cover wiring --------------------------------------------------------
const coverAt = html.indexOf('var coverText = voCoverQrText({');
const coverBlock = coverAt === -1 ? '' : html.slice(coverAt, coverAt + 2600);
ok(coverAt !== -1, 'buildSealedPDF builds the cover payload');
ok(/sealId: sealId/.test(coverBlock) && /sha512: sha512/.test(coverBlock) && /pages: pageTotal/.test(coverBlock),
  'the cover payload is bound to this seal id, this fingerprint and this page total');
ok(/generateRecordQRDataURL\(coverText, 800\)/.test(coverBlock),
  'the cover code is generated from that record at print resolution');
ok(/if \(coverQrDataURL\) coverQrImg = await embedQrPng\(coverQrDataURL\)/.test(coverBlock),
  'the record code is embedded into the sealed PDF');
ok(/if \(!coverQrImg\) coverQrImg = qrImg;/.test(coverBlock) && /coverQrIsRecord/.test(coverBlock),
  'if the record code cannot be drawn the cover falls back to the link code and says so');
ok(/cover\.drawImage\(coverQrImg, /.test(html) && !/cover\.drawImage\(qrImg, /.test(html),
  'the cover draws the RECORD code it just built, not the short link image');
ok(/sealMeta && sealMeta\.optIn/.test(html) && /meta\.optIn = !!\(document\.getElementById\('includeIdentityInQr'\)/.test(html),
  'the opt-in is one snapshot taken with the QR payload, not a second live read after the awaits');

// The per-page band must still carry the short link: a 1000-byte record printed
// at 31 pt would be an unreadable smear.
const bandAt = html.indexOf('VERUM OMNIS SEALED ORIGINAL \u2014 scan the code or verify at');
ok(bandAt !== -1 && /pg\.drawImage\(bandQrImg, \{ x: panelX \+ 4/.test(html.slice(bandAt - 1200, bandAt)) && /bandQr = await voPageCode\(sha512, sealId\)/.test(html),
  'the per-page header band still draws the short verify code');

// ---- the printed cover ---------------------------------------------------
ok(/var qrAvail = cy - padQ - 50 - rowsH - noteH - 36;/.test(html),
  'the QR is sized to the space the printed record leaves, so no row can fall off the page');
ok(html.indexOf('rowsH += 13 + rowLines[r].length * 10;') < html.indexOf('var qrAvail = cy'),
  'the record is measured BEFORE the QR is sized');
ok(/var qrSide = Math\.min\(cW \* 0\.66, cH \* 0\.40, qrAvail\);/.test(html) && /if \(qrSide < 40 && !sideQr\) \{ qrSide = 0; coverQrImg = null; \}/.test(html),
  'the code is capped at the measured space and is dropped (not forced) when that space is unreadable');
ok(!/Math\.max\(Math\.min\(cW/.test(html), 'no floor can push the code into the measured record space');
ok(/rowLines\[r\] = wrapC\(rows\[r\]\[1\], rows\[r\]\[2\], 8\.5, rowMax\);/.test(html),
  'every wrapped line of a record value is printed (no silent two-line truncation)');
ok(/cover\.drawRectangle\(\{ x: \(cW - qrSide\) \/ 2 - padQ[^;]*color: WHITE_C \}\);/.test(html),
  'a white quiet margin is drawn around the code');
ok(!/cover\.drawRectangle\(\{[^}]*borderColor/.test(html) && !/cover\.drawRectangle\(\{[^}]*borderWidth/.test(html),
  'no frame is drawn around the cover code (a drawn box makes a phone camera hunt for the finder pattern)');
ok(/the seal details are inside this code/.test(html),
  'the caption tells the reader the record is inside the code');
ok(/if \(optInMeta && sealMeta && sealMeta\.gps\) rows\.push/.test(html) &&
   !/if \(sealMeta && sealMeta\.gps\) rows\.push/.test(html),
  'the printed GPS row is behind the opt-in latch (never printed when the sealer did not tick it)');
ok(/var coverTitle = clientName \|\| \(sealMeta && sealMeta\.docName\) \|\| 'Document bundle';/.test(html) &&
   /meta\.docName = \(typeof selectedFile !== 'undefined' && selectedFile && selectedFile\.name\) \|\| ''/.test(html),
  'the cover names the bundle from the name captured with the bytes (client, else the sealed file, else a generic title)');

// ---- one sealing time, one page count ------------------------------------
ok(/const now = \(sealMeta && sealMeta\.t\) \? new Date\(sealMeta\.t\) : new Date\(\);/.test(html),
  'the cover and the per-page footers use the timestamp the pipeline captured, not a later compositing clock');
ok(/var pageTotal = pdf\.getPageCount\(\) \+ noticePages;/.test(html) && /var noticePages = password \? 1 : 0;/.test(html),
  'a password-protected run counts its notice page in the total it prints');
ok(/const noticeAt = password \? \(voCoverMade \? 1 : 0\) : -1;/.test(html) &&
   /pdf\.insertPage\(noticeAt >= 0 \? noticeAt : 0\)/.test(html),
  'the DOCUMENT PROTECTED notice is inserted behind the seal cover, so the cover stays page 1');
ok(/var physNo = i \+ 1 \+ \(noticeAt >= 0 && i >= noticeAt \? 1 : 0\);/.test(html) &&
   /'  \|  page ' \+ physNo \+ '\/' \+ pageCount/.test(html),
  'footer numbering counts the notice page, so a judge gets page 1/3, 2/3, 3/3');
ok(/\(noticeAt \+ 1\) \+ '\/' \+ pageCount/.test(html),
  'the password notice prints its own page number rather than leaving a gap');

// ---- nothing in the cover path may abort or mis-stamp a seal -------------
ok(/if \(voCoverInserted\) \{ try \{ pdf\.removePage\(0\); \} catch \(eRm\) \{\} \}/.test(html),
  'a cover that throws is removed, not shipped as a blank page in front of the evidence');
ok(/new AbortController\(\)/.test(html) && /setTimeout\(function \(\) \{ try \{ logoAbort\.abort\(\); \}/.test(html),
  'the logo request is bounded, so a stalled image cannot hold a seal open');
ok(!/AbortSignal\.timeout\(/.test(html),
  'no AbortSignal.timeout call (Safari before 16.4 lacks it and the whole seal would die at parse time)');

console.log('\n[seal-cover] PASS=' + pass + ' FAIL=' + fail);
if (fail) { console.error('[seal-cover] FAILURES: ' + fail); process.exit(1); }
console.log('[seal-cover] ALL GREEN');
