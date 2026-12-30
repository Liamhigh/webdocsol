/**
 * Later Bitcoin anchoring for a file already sealed by Verum Omnis (possibly
 * offline). Pins:
 *   1. an already-sealed file is detected, including pdf-lib's UTF-16BE-hex
 *      Subject with the trailing OTS:DELIVERED-FILE-SHA256 marker;
 *   2. anchoring later only reads the file: bytes unchanged, nothing
 *      re-watermarked or re-sealed;
 *   3. the calendar request carries exactly the SHA-256 of the delivered file;
 *   4. the certificate keeps the seal time and the anchor submission time as
 *      separate rows and never presents the later anchor as proving the seal time;
 *   5. the verify page is wired to it, and the seal page is not.
 */
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import vm from 'node:vm';

let pass = 0, fail = 0;
const ok = (c, n) => { if (c) pass++; else { fail++; console.error('  FAIL: ' + n); } };
const read = (p) => readFileSync(p, 'utf8');

console.log('======================================================');
console.log('RUN  later-anchor.test.mjs');
console.log('======================================================\n');

const ctx = { console, TextEncoder, TextDecoder, AbortController, btoa, atob, URL, setTimeout, clearTimeout, crypto: globalThis.crypto };
ctx.window = ctx;
vm.createContext(ctx);
vm.runInContext(read('ots-proof.js'), ctx);
vm.runInContext(read('later-anchor.js'), ctx);
vm.runInContext(read('verify-certificate.js'), ctx);
const LA = ctx.VoLaterAnchor;
const OTS = ctx.VoOts;
const VC = ctx.VoVerifyCert;
ok(LA && typeof LA.detectSealedDocument === 'function', 'VoLaterAnchor.detectSealedDocument is exported');

const utf16hex = (s) => 'FEFF' + [...s].map(c => c.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0')).join('');
const H512 = 'a1'.repeat(64);
const ORIG = 'b2'.repeat(64);
const subject = (marker) => 'VO-SEAL2|' + H512 + '|VO-0123456789AB|ORIG:' + ORIG + (marker ? '|OTS:DELIVERED-FILE-SHA256' : '');
// A small PDF-shaped file with the seal record as pdf-lib writes it (hex string).
const sealedPdf = (marker = true, extra = '') => Buffer.from(
  '%PDF-1.7\n1 0 obj\n<< /Type /Catalog >>\nendobj\n' +
  '% VERUM OMNIS SEALED ORIGINAL watermark text on each page\n' + extra +
  'trailer\n<< /Info << /Subject <' + utf16hex(subject(marker)) + '> /Author <' + utf16hex('Verum Omnis') + '> >> >>\n%%EOF\n', 'latin1');

// ---- 1. detection -----------------------------------------------------------
{
  const d = LA.detectSealedDocument(new Uint8Array(sealedPdf(true)));
  ok(d.sealed === true && d.scheme === 'v2', 'UTF-16BE-hex VO-SEAL2 subject detected');
  ok(d.sealId === 'VO-0123456789AB', 'seal id read from the UTF-16BE-hex record');
  ok(d.deliveredFileScheme === true, 'trailing OTS:DELIVERED-FILE-SHA256 marker read (the record is longer than 300 units)');
  const spaced = Buffer.from('%PDF-1.7\n/Subject <FEFF ' + utf16hex(subject(true)).slice(4).replace(/(.{40})/g, '$1\n') + ' >\n%%EOF', 'latin1');
  ok(LA.detectSealedDocument(new Uint8Array(spaced)).deliveredFileScheme === true, 'white space inside the hex string tolerated');
  const legacyScheme = LA.detectSealedDocument(new Uint8Array(sealedPdf(false)));
  ok(legacyScheme.sealed === true && legacyScheme.deliveredFileScheme === false, 'record without the marker: sealed, not delivered-file scheme');
  const ascii = Buffer.from('%PDF-1.4\n/Subject (' + subject(true) + ')\n%%EOF', 'latin1');
  const da = LA.detectSealedDocument(new Uint8Array(ascii));
  ok(da.sealed && da.deliveredFileScheme && da.sealId === 'VO-0123456789AB', 'plain-ASCII literal subject detected');
  const none = LA.detectSealedDocument(new Uint8Array(Buffer.from('%PDF-1.7\nan ordinary unsealed document\n%%EOF')));
  ok(none.sealed === false, 'unsealed file not detected as sealed');
  const straddle = Buffer.from('%PDF-1.7\n/Subject <FEFF' + '41' + utf16hex('VO-SEAL2|').slice(4) + '>\n%%EOF', 'latin1');
  ok(LA.detectSealedDocument(new Uint8Array(straddle)).sealed === false, 'a marker that straddles two code units is not a seal');
}

// ---- eligibility --------------------------------------------------------------
{
  const e = (o) => LA.eligibility(Object.assign({ sealed: true, verdict: 'MATCH', deliveredFileScheme: true, encrypted: false, anchorState: 'pending' }, o));
  ok(e({}).eligible === true, 'matched sealed delivered-file document with no attestation is eligible');
  ok(e({ verdict: 'TAMPERED' }).eligible === false, 'fingerprint mismatch is not anchored');
  ok(e({ anchorState: 'confirmed' }).eligible === false, 'already confirmed anchor is not resubmitted');
  ok(e({ deliveredFileScheme: false }).eligible === false, 'legacy digest scheme is not anchored as delivered file');
  ok(e({ encrypted: true }).eligible === false, 'password-protected delivery is left alone');
}

// ---- 2 & 3. anchor later: bytes unchanged, right digest ------------------------
{
  const file = sealedPdf(true);
  const before = Buffer.from(file);
  const expectDigest = createHash('sha256').update(before).digest('hex');
  const calls = [];
  // A real calendar reply is a serialized timestamp fragment; reuse the shape
  // ots-proof builds for a pending attestation.
  // Use a real calendar reply: the timestamp fragment of the receipt saved for
  // the v8 findings report (header magic + version + sha256 op + 32-byte digest).
  const fragment = new Uint8Array(Buffer.from('8AheLs21/VN/3wjwEHb/O1ML1IFw5SSRfKMfUdoI8SDCecpmUb2pm/hFkgCY0RVEJWTCcV7p49/xu69E9HWazwjxBGsrzAjwCDonMQBDPoOMAIPf4w0u+QyOLi1odHRwczovL2FsaWNlLmJ0Yy5jYWxlbmRhci5vcGVudGltZXN0YW1wcy5vcmc=', 'base64'));
  const fakeFetch = async (url, init) => {
    calls.push({ url, method: init.method, body: Buffer.from(init.body) });
    return { ok: true, status: 200, arrayBuffer: async () => fragment.buffer.slice(fragment.byteOffset, fragment.byteOffset + fragment.byteLength) };
  };
  const store = {};
  ctx.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } };
  const res = await LA.anchorLater({ bytes: new Uint8Array(file), sealId: 'VO-0123456789AB', fetch: fakeFetch, now: () => new Date('2026-12-23T13:30:00.000Z') });
  ok(res.ok === true && res.state === 'submitted', 'calendar acceptance reported as SUBMITTED');
  ok(calls.length === 1 && calls[0].method === 'POST', 'one POST to a calendar');
  ok(calls.length === 1 && /^https:\/\/(a|b)\.pool\.opentimestamps\.org\/digest$|^https:\/\/a\.pool\.eternitywall\.com\/digest$/.test(calls[0].url), 'request goes to a public OpenTimestamps calendar');
  ok(calls.length === 1 && calls[0].body.length === 32, 'only the 32-byte digest is sent, no document bytes');
  ok(calls.length === 1 && calls[0].body.toString('hex') === expectDigest, 'request digest is SHA-256 of the exact delivered file');
  ok(res.digestHex === expectDigest, 'result digest is SHA-256 of the exact delivered file');
  ok(Buffer.compare(Buffer.from(file), before) === 0, 'file bytes unchanged after later anchoring (not re-sealed, not re-watermarked)');
  const count = (buf, s) => buf.toString('latin1').split(s).length - 1;
  ok(count(Buffer.from(file), 'VERUM OMNIS SEALED ORIGINAL') === count(before, 'VERUM OMNIS SEALED ORIGINAL'), 'watermark count unchanged');
  ok(count(Buffer.from(file), utf16hex('VO-SEAL2|')) === 1, 'still exactly one seal record');
  const sum = OTS.parseSummary(res.receiptBytes);
  ok(sum && sum.valid && String(sum.digestHex).toLowerCase() === expectDigest, '.ots receipt is valid and carries the delivered-file digest');
  ok(/VO-0123456789AB-later-anchor\.ots$/.test(res.filename), 'receipt named after the seal');
  ok(res.submittedAtUtc === '2026-12-23T13:30:00.000Z', 'submission time recorded');
  const again = await LA.anchorLater({ bytes: new Uint8Array(file), sealId: 'VO-0123456789AB', fetch: fakeFetch });
  ok(again.ok && again.reused === true && calls.length === 1, 'a remembered submission is reused, not submitted twice from this device');

  const offline = await LA.anchorLater({ bytes: new Uint8Array(sealedPdf(true, '% other\n')), fetch: async () => { throw new Error('offline'); } });
  ok(offline.ok === false && offline.state === 'offline', 'no calendar reachable: reported as not submitted');

  // Review of PR #456.
  const other = { bytes: new Uint8Array(sealedPdf(true, '% third\n')), sealId: 'VO-0123456789AB' };
  const before2 = calls.length;
  const wrong = await LA.anchorLater(Object.assign({ digestHex: 'e'.repeat(64), fetch: fakeFetch }, other));
  ok(wrong.ok === false && calls.length === before2, 'a digest that is not the SHA-256 of the file is refused and nothing is sent');
  const reply = (bytes) => async () => ({ ok: true, status: 200, arrayBuffer: async () => Uint8Array.from(bytes).buffer });
  const junk = await LA.anchorLater(Object.assign({ fetch: reply([1, 2, 3]) }, other));
  ok(junk.ok === false && junk.state === 'unreadable' && !Object.keys(store).some((k) => k.endsWith(junk.digestHex)), 'a calendar reply that is no receipt is neither SUBMITTED nor called offline, and is not remembered');
  // 0x00, the 8-byte tag of an unknown attestation, an empty payload: well formed, but nobody's promise.
  const unknown = await LA.anchorLater(Object.assign({ fetch: reply([0, 1, 2, 3, 4, 5, 6, 7, 8, 0]) }, other));
  ok(unknown.ok === false && unknown.state === 'unreadable', 'a receipt with no calendar and no Bitcoin attestation is not a submission');
  const stalled = async (url, init) => ({ ok: true, status: 200, arrayBuffer: () => new Promise((_, no) => init.signal.addEventListener('abort', () => no(new Error('aborted')))) });
  const slow = await LA.anchorLater(Object.assign({ fetch: stalled, timeoutMs: 20 }, other));
  ok(slow.ok === false && slow.state === 'offline', 'a calendar that stalls while sending its reply times out');
}

// ---- 4. certificate rows -------------------------------------------------------
{
  const base = {
    verdict: 'MATCH', fileName: 'offline-sealed.pdf', fileSize: 1000,
    sha512: 'c'.repeat(128), sealId: 'VO-0123456789AB', checkedAtUtc: '2026-12-23T13:31:00Z',
    sealedAt: '23/12/2026 14:09:43 Africa/Johannesburg',
    ots: { digest: 'd'.repeat(64), state: 'submitted', submittedAtUtc: '2026-12-23T13:30:00.000Z', submittedCalendar: 'https://a.pool.opentimestamps.org' }
  };
  const m = VC.buildModel(base);
  const labels = m.rows.map(r => r.label);
  const iSeal = labels.indexOf('SEALED');
  const iSub = labels.indexOf('ANCHOR SUBMITTED (UTC)');
  ok(iSeal >= 0 && iSub >= 0 && iSeal !== iSub, 'seal time and anchor submission time are separate rows');
  const txt = (l) => { const r = m.rows.find(x => x.label === l); return r ? r.lines.join(' ') : ''; };
  ok(txt('SEALED') === '23/12/2026 14:09:43 Africa/Johannesburg', 'SEALED row keeps the seal time');
  ok(txt('ANCHOR SUBMITTED (UTC)').indexOf('2026-12-23T13:30:00.000Z') === 0, 'ANCHOR SUBMITTED row carries the submission time');
  ok(/Bitcoin block, once confirmed, proves the fingerprint existed no later than that block/.test(txt('ANCHOR SUBMITTED (UTC)')), 'submission row states only the upper bound a Bitcoin block gives');
  ok(/^ANCHORED TO THE BITCOIN BLOCKCHAIN BY ITS \.ots RECEIPT — issued at .*confirmation normally follows within a couple of hours$/.test(txt('BITCOIN ANCHOR')), 'with a receipt the anchor row says anchored, and when Bitcoin confirms');
  const all = JSON.stringify(m);
  ok(!/does not (prove|verify) (the )?(truth|authenticity)/i.test(all), 'no wording that a seal or hash does not prove truth or authenticity');
  const m2 = VC.buildModel(Object.assign({}, base, { sealedAt: null }));
  const t2 = m2.rows.find(x => x.label === 'SEALED');
  ok(t2 && /not recorded/.test(t2.lines.join(' ')) && !/13:30/.test(t2.lines.join(' ')), 'unknown seal time is shown as not recorded, never filled with the submission time');
  // The founder's certificate of 25 December 2026: checked and sent again 82 minutes
  // after the block that confirms the submission made at sealing.
  const SENT = 'FINGERPRINT SENT WHEN CHECKED (UTC)';
  const withBlock = (sub, block, state) => {
    const c = VC.buildModel(Object.assign({}, base, { ots: { digest: 'd'.repeat(64), state: state || 'confirmed', blockHeight: 900000,
      blockTime: block, submittedAtUtc: sub, submittedCalendar: 'https://a.pool.opentimestamps.org' } }));
    const at = (l) => c.rows.findIndex(x => x.label === l);
    return { at, text: at(SENT) >= 0 ? c.rows[at(SENT)].lines.join(' ') : '' };
  };
  const old = withBlock('2026-12-23T17:08:35.326Z', '2026-12-23T15:46:26.000Z');
  ok(old.at('ANCHOR SUBMITTED (UTC)') < 0, 'a submission made at a later check is not printed as the submission of an older block');
  ok(old.text.indexOf('2026-12-23T17:08:35.326Z') === 0 && /not the seal time/.test(old.text), 'the later submission keeps its time under its own label');
  ok(old.at(SENT) > old.at('BITCOIN BLOCK TIME (UTC)'), 'the later submission stands after the block it is compared with');
  ok(/later than the time of the Bitcoin block above\. If this device's clock was right, that block confirms an earlier submission/.test(old.text),
    'an older block is explained, on the condition that the device clock was right');
  for (const [sub, block, state, what] of [
    ['2026-12-23T13:30:00.000Z', '2026-12-23T15:46:26.000Z', 'confirmed', 'a block mined after the submission'],
    ['2026-12-23T15:50:00.000Z', '2026-12-23T15:46:26.000Z', 'confirmed', 'clocks a few minutes apart'],
    ['2026-12-23T17:08:35.326Z', null, 'calendar', 'a block whose time was not checked']
  ]) {
    const t = withBlock(sub, block, state);
    ok(t.at('ANCHOR SUBMITTED (UTC)') < 0 && /may also have been submitted earlier/.test(t.text) && !/later than the time of the Bitcoin block/.test(t.text), what + ': no claim about which submission it confirms');
  }
  const m3 = VC.buildModel(Object.assign({}, base, { ots: { digest: 'd'.repeat(64), state: 'pending' } }));
  ok(!m3.rows.some(x => x.label === 'ANCHOR SUBMITTED (UTC)'), 'no submission row without a recorded submission');
  const pend = m3.rows.find(x => x.label === 'BITCOIN ANCHOR');
  ok(pend && /^NO BLOCK FOUND YET/.test(pend.lines.join(' ')) && !/anchored/i.test(pend.lines.join(' ')), 'with no receipt and no block the row claims no anchor');
}

// ---- 5. wiring ------------------------------------------------------------------
{
  const v = read('verify.html');
  ok(/<script src="\/later-anchor\.js/.test(v), 'verify.html loads later-anchor.js');
  ok(/maybeLaterAnchor\(view, sealId, deliveredBytes, generation\)/.test(v), 'verify.html calls the later anchor after the calendar poll');
  ok(/view\.state === 'submitted'/.test(v), 'verify.html renders SUBMITTED');
  ok(/submittedAtUtc: later \? later\.submittedAtUtc/.test(v), 'verify.html passes the submission time to the certificate');
  ok(!/later-anchor|VoLaterAnchor/.test(read('seal-document.html')), 'the seal page asks for no later anchor: it leaves a file sealed before alone (founder ruling 27)');
  ok(/state === 'pending' \|\| state === 'submitted' \? 'OTS_ANCHOR_PENDING'/.test(v), 'a successful later submission is not reported as an outage');
  ok(/VoLaterAnchor\.rememberedSubmission\(digest\)/.test(v), 'the submission time stays on the certificate after Bitcoin has confirmed it');
  ok(/only its fingerprint \(SHA-256\) is sent to public OpenTimestamps servers/.test(v), 'the page says what is sent before a file is chosen');
  const la = read('later-anchor.js');
  ok(!/PDFDocument|drawText|save\(/.test(la), 'later-anchor.js contains no PDF writing or watermarking code');
}


// ---------------------------------------------------------------------------
// Verify-page behaviour added after the owner's phone test (23 Dec 2026).
// ---------------------------------------------------------------------------
{
  const v = read('verify.html');
  const grab = (a, b) => { const i = v.indexOf(a), j = v.indexOf(b); return v.slice(i + a.length, j); };
  const pure = new Function(grab('__QR_PURE_START__', '__QR_PURE_END__') + grab('__QR_PURE2_START__', '__QR_PURE2_END__') +
    '\nreturn { parseQrPayloadText, buildQrSealCardHtml, buildQrCrossChecks, buildVerifyLink };')();

  // 1. Sealed time from the printed footer, never guessed
  ok(/if \(!lastSealTimestamp && seal && \(seal\.scheme === 'v2' \|\| seal\.scheme === 'legacy'\)\) \{\s*fillPrintedSealTime\(/.test(v),
    'sealed time: footer read only when the seal metadata has no time');
  ok(/var printed = await readPrintedSealTime\(bytes\);\s*if \(!printed \|\| bytesRef !== voLastDeliveredBytes \|\| lastSealTimestamp\) return;/.test(v),
    'sealed time: nothing is written when the footer prints no time, and a stale read is ignored');
  ok(/el\.textContent = 'Sealed: ' \+ printed \+ ' \(as printed on the seal\)';/.test(v) && /\/\^Sealed: Unknown\\s\*\$\/\.test/.test(v),
    'sealed time: only an "Unknown" display is replaced, and it is labelled as printed on the seal');
  ok(/sealedAt: lastSealTimestamp \|\| voPrintedSealTime \|\|/.test(v), 'certificate SEALED uses the metadata time, else the printed footer time');
  const footerRe = /VERUM OMNIS SEALED ORIGINAL\\s\*\\\|\\s\*Seal:\\s\*VO-\[0-9A-F\]\+\\s\*\\\|\\s\*SHA-512:\\s\*\[0-9a-fA-F\.\]\+\\s\*\\\|\\s\*\(\\d\{2\}/;
  ok(footerRe.test(v), 'sealed time: read from the seal footer line only');

  // 2. OTS digest card matches the anchor box
  ok(/var metaOts = document\.getElementById\('metaOtsDigest'\);\s*if \(metaOts && view && typeof view\.digestHex === 'string'/.test(v),
    'OTS digest card is updated from the anchor view digest');
  ok(/id="metaOtsDigest"/.test(v) && !/OTS Digest \(Bitcoin\)<\/h4><p>' \+ \(voSafeMeta\(meta\.otsDigest\) \|\| 'N\/A'\)/.test(v),
    'OTS digest card no longer prints N/A for a delivered-file seal');

  // 3. QR payloads
  const delivered = 'fc50b04d7c294e1f661b66afe4e18b42c01a7d182ea203e723e57907b8a16143225a00ccdd5a8618a85cdda8873f9a6f35b388589d94515c0c01141465c4e78d';
  const orig = '7f2c6814f2ae5d085763fe0c9536423f04675a5a309709341b77b0b1601df0f4d94c0f54f1567e629264b6ec74c0c3dcc1e1aa08b5aa5e05201c1ade92d82f65';
  // The page's own link and QR code (founder's phone test, 24 December 2026: the shared
  // link opened an empty check, and the "scan to verify" code held text, not a link).
  {
    const link = pure.buildVerifyLink({ sealId: 'VO-7F2C6814F2AE', sender: 'A Name', gps: '-30.8,30.3', device: 'phone' }, delivered, '18/12/2026 09:52:59 Africa/Johannesburg');
    ok(/^https:\/\/verumglobal\.foundation\/verify\.html\?h=fc50b04d7c294e1f661b66afe4e18b42&m=[A-Za-z0-9%]+$/.test(link), 'the shared link is the site\'s verify link, h= and m=: ' + link);
    ok(!/A Name|30\.8|phone/.test(Buffer.from(decodeURIComponent(link.split('&m=')[1]), 'base64').toString()), 'no name, place or device goes into a link');
    const seal2 = { scheme: 'v2', sealId: 'VO-7F2C6814F2AE', origHash: orig };
    const old = 'https://www.verumglobal.foundation/verify?seal=VO-7F2C6814F2AE&hash=fc50b04d7c294e1f661b66afe4e18b42';
    for (const [name, l] of [['new', link], ['old seal=/hash=', old]]) {
      const got = pure.parseQrPayloadText(l);
      ok(got.ok && got.payload.meta.sealId === 'VO-7F2C6814F2AE' && /sealed file as delivered, first 32 hex/.test(pure.buildQrSealCardHtml(got.payload)), name + ' link: the page names the seal and the file it is for');
      const good = pure.buildQrCrossChecks(got.payload, {}, seal2, delivered), bad = pure.buildQrCrossChecks(got.payload, {}, seal2, orig);
      ok(/Match — Sealed file SHA-512/.test(good.html) && !/Mismatch/.test(good.html), name + ' link: the file that was sent matches');
      ok(/Mismatch — Sealed file SHA-512/.test(bad.html), name + ' link: another file does not match');
    }
    ok(/Sealed \(as printed on the seal\)/.test(pure.buildQrSealCardHtml(pure.parseQrPayloadText(link).payload)), 'a printed local seal time is not labelled UTC');
    ok((v.match(/buildVerifyLink\(meta, hashHex, /g) || []).length === 3 && !/buildQrData|params\.set\('hash'/.test(v), 'the share link and the QR code are the same link');
  }
  const oldP = pure.parseQrPayloadText(JSON.stringify({ v: 'VO-DSS-1.2', url: 'https://www.verumglobal.foundation/verify.html', sealId: 'VO-7F2C6814F2AE', sha512: delivered, version: 'VO-SEAL2' }));
  ok(oldP && oldP.ok && oldP.payload.meta.sealId === 'VO-7F2C6814F2AE', 'old verify-page QR JSON (no time, no sha512Of) still parses');
  const oldCard = pure.buildQrSealCardHtml(oldP.payload);
  ok(/SHA-512 \(sealed file as delivered\)/.test(oldCard) && !/Original Content SHA-512/.test(oldCard), 'old verify-page QR hash is labelled as the delivered sealed file');
  const newP = pure.parseQrPayloadText(JSON.stringify({ v: 'VO-DSS-1.2', url: 'https://www.verumglobal.foundation/verify.html', sealId: 'VO-7F2C6814F2AE', sha512: delivered, timestamp: '18/12/2026 09:52:59 Africa/Johannesburg', sha512Of: 'delivered-sealed-file', version: 'VO-SEAL2' }));
  ok(newP && newP.ok && newP.payload.meta.timestamp === '18/12/2026 09:52:59 Africa/Johannesburg', 'new verify-page QR JSON keeps its sealing time');
  ok(/18\/12\/2026 09:52:59 Africa\/Johannesburg/.test(pure.buildQrSealCardHtml(newP.payload)), 'new verify-page QR sealing time is shown');
  const sealV2 = { scheme: 'v2', sealId: 'VO-7F2C6814F2AE', origHash: orig };
  const crossOld = pure.buildQrCrossChecks(oldP.payload, {}, sealV2, delivered);
  ok(/Match — Sealed file SHA-512/.test(crossOld.html) && !/Mismatch/.test(crossOld.html), 'old verify-page QR cross-check compares against the delivered file, no false mismatch');
  const crossWrong = pure.buildQrCrossChecks(oldP.payload, {}, sealV2, orig);
  ok(/Mismatch/.test(crossWrong.html) && !/Match — Sealed file SHA-512/.test(crossWrong.html), 'a verify-page QR for another file is still reported as a mismatch');
  const legacy = pure.parseQrPayloadText(JSON.stringify({ scheme: 'verum-omnis-seal', sealId: 'VO-7F2C6814F2AE', sha512: orig }));
  const legacyCross = pure.buildQrCrossChecks(legacy.payload, {}, sealV2, delivered);
  ok(/Match — Original content hash/.test(legacyCross.html), 'legacy JSON is still compared with the original content hash');
  ok(!/original SHA-512 fingerprint &amp; verification link/.test(v), 'verify-page QR caption no longer calls the delivered-file hash the original');

  // 5. verification .ots digest equals the custody digest
  ok(/ots\.proof && window\.VoOts && typeof window\.VoOts\.buildFileFromFragment === 'function'/.test(v) &&
     /window\.VoOts\.buildFileFromFragment\(custodyDigest, ots\.proof\)/.test(v), 'verification .ots is built from the custody digest and the calendar reply');
  ok(/proof: new Uint8Array\(d\)/.test(v), 'the custody submission keeps the calendar reply');
  ok(/String\(sum\.digestHex \|\| ''\)\.toLowerCase\(\) !== voCustodyAnchor\.digest/.test(v), 'an uploaded verification .ots must match this verification custody digest');
  const digest = '96d48e6cfe17854d5e9a605c347f512fbb93b48c1f49c8681bcd80e6d125f640';
  const frag = new Uint8Array(Buffer.from('8AheLs21/VN/3wjwEHb/O1ML1IFw5SSRfKMfUdoI8SDCecpmUb2pm/hFkgCY0RVEJWTCcV7p49/xu69E9HWazwjxBGsrzAjwCDonMQBDPoOMAIPf4w0u+QyOLi1odHRwczovL2FsaWNlLmJ0Yy5jYWxlbmRhci5vcGVudGltZXN0YW1wcy5vcmc=', 'base64'));
  const rec = OTS.buildFileFromFragment(digest, frag);
  const rs = OTS.parseSummary(rec);
  ok(rs.valid && String(rs.digestHex).toLowerCase() === digest, 'a verification receipt assembled this way carries exactly the custody digest');

  // 6. OFFLINE fallback
  const base = { sealed: true, verdict: 'MATCH', deliveredFileScheme: true, encrypted: false };
  ok(LA.eligibility(Object.assign({ anchorState: 'offline' }, base)).eligible === true, 'OFFLINE: matched sealed delivered-file document is eligible');
  ok(LA.eligibility(Object.assign({ anchorState: 'offline' }, base, { verdict: 'TAMPERED' })).eligible === false, 'OFFLINE: unmatched file is not anchored');
  ok(LA.eligibility(Object.assign({ anchorState: 'offline' }, base, { sealed: false })).eligible === false, 'OFFLINE: unsealed file is not anchored');
  ok(LA.eligibility({ sealed: true, verdict: 'MATCH', deliveredFileScheme: true, anchorState: 'confirmed' }).eligible === false, 'confirmed anchor is not resubmitted');
  ok(/if \(view\.state === 'pending' \|\| view\.state === 'offline'\) \{\s*await maybeLaterAnchor/.test(v), 'verify page tries the later anchor on pending or offline');
  ok(/if \(!res\.ok\) \{\s*view\.laterAnchorError = res\.error \|\| 'not submitted';\s*renderOtsAnchorBlock\(view, sealId\);\s*return;/.test(v),
    'a failed later submission leaves the state as it was (OFFLINE stays OFFLINE, never SUBMITTED)');
  ok(/no receipt could be made for it now/.test(v), 'a failed later anchor says that no receipt could be made');
  const failed = await LA.anchorLater({ bytes: new Uint8Array(Buffer.from('%PDF-1.7 offline-test')), fetch: async () => { throw new Error('offline'); } });
  ok(failed.ok === false && failed.state !== 'submitted', 'anchorLater reports failure, not SUBMITTED, when no calendar is reached');
}

// 4. certificate rows
{
  const m = VC.buildModel({
    verdict: 'MATCH', fileName: 'x.pdf', fileSize: 10, sha512: 'c'.repeat(128), sealId: 'VO-DB329B5ECF89',
    sealedAt: '23/12/2026 14:09:43 Africa/Johannesburg', checkedAtUtc: '2026-12-23T13:54:37.673Z',
    ots: { digest: '4aa63656f86ee3ef055c3f6b8f0a776eb6db42c0879fd7bcb5d7b66c00e048ad', state: 'submitted', submittedAtUtc: '2026-12-23T13:54:39.903Z' },
    verificationAnchor: { digest: '96d48e6cfe17854d5e9a605c347f512fbb93b48c1f49c8681bcd80e6d125f640', state: 'submitted',
      submittedAtUtc: '2026-12-23T13:54:38.896Z', verifiedAtUtc: '2026-12-23T13:54:37.673Z',
      location: { captured: true, gps: '-30.123456,30.654321', accuracyM: 12 } }
  });
  const labels = m.rows.map(r => r.label);
  const txt = (l) => { const r = m.rows.find(x => x.label === l); return r ? r.lines.join(' ') : ''; };
  ok(txt('SEALED') === '23/12/2026 14:09:43 Africa/Johannesburg', 'certificate has the SEALED row');
  ok(labels.includes('BITCOIN ANCHOR') && labels.includes('VERIFICATION ANCHOR'), 'document anchor and verification anchor are separate rows');
  ok(labels.indexOf('VERIFICATION ANCHOR') > labels.indexOf('BITCOIN ANCHOR'), 'verification anchor rows follow the document anchor');
  ok(/^ANCHORED TO THE BITCOIN BLOCKCHAIN BY ITS \.ots RECEIPT/.test(txt('VERIFICATION ANCHOR')), 'the verification anchor names its receipt');
  ok(/separate from the document seal anchor/.test(txt('VERIFICATION ANCHOR NOTE')), 'certificate says the verification anchor is separate from the seal anchor');
  ok(/not independent proof of presence/.test(txt('VERIFICATION LOCATION (DEVICE-REPORTED)')), 'device-reported location is shown as reported, not as proof');
  const c = VC.buildModel({ verdict: 'MATCH', sha512: 'c'.repeat(128), ots: { state: 'pending' },
    verificationAnchor: { digest: 'a'.repeat(64), state: 'confirmed', blockHeight: 980700 } });
  ok(/CONFIRMED — Bitcoin block #980700/.test(c.rows.find(r => r.label === 'VERIFICATION ANCHOR').lines.join(' ')), 'confirmed verification anchor names its block');
  const n = VC.buildModel({ verdict: 'MATCH', sha512: 'c'.repeat(128), ots: { state: 'pending' } });
  ok(!n.rows.some(r => /^VERIFICATION/.test(r.label)), 'no verification rows when there is no verification anchor');
}


// 6. Android footer time, older seals without the marker, download argument order
{
  const v = read('verify.html');
  const m = v.match(/var a = t\.match\((\/Seal:[^\n]*?\/)\);/);
  ok(!!m, 'verify.html has an Android footer pattern');
  if (m) {
    const re = vm.runInNewContext(m[1]);
    const android = 'PRIVATE SEAL -- FREE TIER Seal: VO-934A235D9745 | SHA-512: 934a235d97456c6d... | SHA-256: 1f9540d69a7a56bc... | 2026-12-23 09:52:59 UTC | 1/2';
    const hit = android.match(re);
    ok(hit && hit[1] === '2026-12-23 09:52:59 UTC', 'Android footer seal time is read exactly as printed');
    ok(!'Seal: VO-934A235D9745 | SHA-512: 934a... | SHA-256: 1f95... | time unknown | 1/2'.match(re), 'no seal time is guessed when the Android footer prints none');
    ok(!'some other document 2026-12-23 09:52:59 UTC'.match(re), 'a bare date outside the seal footer is not taken as the seal time');
  }
  const base = { sealed: true, verdict: 'MATCH', deliveredFileScheme: false, encrypted: false, anchorState: 'pending' };
  ok(LA.eligibility(base).eligible === false, 'older seal without marker is not eligible on the delivered-file path');
  ok(LA.eligibility(Object.assign({}, base, { allowOlderScheme: true })).eligible === true, 'older matched seal without marker is eligible for a later anchor of its bytes');
  ok(LA.eligibility(Object.assign({}, base, { allowOlderScheme: true, verdict: 'MISMATCH' })).eligible === false, 'older seal that does not match is not anchored');
  ok(LA.eligibility(Object.assign({}, base, { allowOlderScheme: true, encrypted: true })).eligible === false, 'encrypted older seal is not anchored');
  ok(/maybeOlderSealLaterAnchor\(view, sealId, deliveredBytes, generation\)/.test(v), 'verify.html tries the later anchor for older seals');
  ok(/digestHex = await LA\.deliveredFileDigestHex\(bytes\)/.test(v), 'older-seal later anchor uses the SHA-256 of the exact delivered file');
  ok(/later anchor of this file\\'s bytes, made at the submission time/.test(v), 'older-seal later anchor is labelled as a later anchor of this file\'s bytes');
  ok(/submission time shown above, by this device\\'s own clock\. That clock proves nothing on its own: only the Bitcoin block/.test(v) && !/existed no later than that submission/.test(v), 'the submission time is a device clock, never the independent bound');
  ok(/by the submitting device\\'s clock\. Only the Bitcoin block, once confirmed, shows independently/.test(readFileSync(new URL('../verify-certificate.js', import.meta.url), 'utf8')), 'the certificate says the same');
  ok(/separate from the seal time and does not change it/.test(v), 'older-seal later anchor is kept separate from the seal time');
  ok(/NO RECEIPT — not anchored now/.test(v), 'a failed older-seal later anchor is shown as having no receipt');
  ok(/window\.downloadOlderLaterReceipt = downloadOlderLaterReceipt/.test(v), 'later anchor receipt download is reachable from the button');
  ok(/VoOts\.download\(voOlderLaterReceipt\.filename, voOlderLaterReceipt\.bytes\)/.test(v), 'later anchor receipt download passes filename then bytes');
  const c = VC.buildModel({ verdict: 'MATCH', sha512: 'c'.repeat(128), sealedAt: '2026-12-23 09:52:59 UTC', ots: { state: 'offline' },
    laterFileAnchor: { ok: true, digestHex: '5b25cca66289521a36c09173ef227b93681f5860a45ea45bb13031e127b97d0f', submittedAtUtc: '2026-12-23T14:24:39.071Z' } });
  const labels = c.rows.map(r => r.label);
  const txt = (l) => { const r = c.rows.find(x => x.label === l); return r ? r.lines.join(' ') : ''; };
  ok(txt('SEALED') === '2026-12-23 09:52:59 UTC', 'certificate keeps the Android seal time as printed');
  ok(labels.includes('LATER ANCHOR OF THIS FILE\'S BYTES (SHA-256)') && labels.includes('LATER ANCHOR SUBMITTED (UTC)'), 'certificate has separate later-anchor rows for older seals');
  ok(labels.indexOf('LATER ANCHOR SUBMITTED (UTC)') > labels.indexOf('SEALED'), 'later anchor rows are separate from the SEALED row');
  ok(/separate from the seal time/.test(txt('LATER ANCHOR NOTE')), 'certificate says the later anchor is separate from the seal time');
  const f = VC.buildModel({ verdict: 'MATCH', sha512: 'c'.repeat(128), ots: { state: 'offline' },
    laterFileAnchor: { ok: false, digestHex: 'a'.repeat(64) } });
  ok(/^NO RECEIPT/.test(f.rows.find(r => r.label === 'LATER ANCHOR STATUS').lines.join(' ')), 'the certificate shows a failed later anchor as having no receipt');
}

console.log('\n[later-anchor] PASS=' + pass + ' FAIL=' + fail);
process.exit(fail ? 1 : 0);
