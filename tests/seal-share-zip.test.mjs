/**
 * Seal page Share = ONE ZIP bundle (founder request, Liam Highcock, 23 December 2026).
 *
 * The Share button hands over <SealID>-sealed-bundle.zip holding the sealed PDF,
 * the shareable seal certificate, the .ots receipt, the anchor certificate when
 * one was made, any sealed forensic outputs and README.txt. The PRIVATE
 * certificate is never included. With password protection the ZIP is AES-256
 * (WinZip AE-2) encrypted with the sealing password. On devices that cannot
 * share a ZIP (Android Chrome), the ZIP is downloaded and, only when no
 * password was set, "Share files separately" offers the loose sealed PDF,
 * shareable certificate and .ots (as .ots.txt).
 */
import { readFileSync, existsSync, mkdtempSync, writeFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import vm from 'node:vm';

let pass = 0, fail = 0;
const ok = (c, n) => { if (c) pass++; else { fail++; console.error('  FAIL: ' + n); } };
const read = (p) => readFileSync(p, 'utf8');
async function readZipEntry(zipBytes, name, password) {
  const reader = new ctx.zip.ZipReader(new ctx.zip.Uint8ArrayReader(zipBytes), { useWebWorkers: false });
  try {
    const entries = await reader.getEntries();
    const entry = entries.find((x) => x.filename === name);
    if (!entry) throw new Error('ZIP entry not found: ' + name);
    return await entry.getData(new ctx.zip.Uint8ArrayWriter(), password ? { password } : {});
  } finally {
    await reader.close();
  }
}

console.log('======================================================');
console.log('RUN  seal-share-zip.test.mjs');
console.log('======================================================\n');

const seal = read('seal-document.html');
const bundleSrc = read('seal-share-bundle.js');

// ---- vendored library, loaded locally ---------------------------------------
ok(existsSync('vendor/zipjs/zip.min.js'), 'vendor/zipjs/zip.min.js is vendored');
ok(existsSync('vendor/zipjs/LICENSE') && /BSD 3-Clause/.test(read('vendor/zipjs/LICENSE')), 'zip.js BSD-3-Clause licence is included');
ok(/<script src="\/vendor\/zipjs\/zip\.min\.js"><\/script>/.test(seal), 'seal page loads zip.js from the site itself');
ok(/<script src="\/seal-share-bundle\.js\?v=[^"]+"><\/script>/.test(seal), 'seal page loads seal-share-bundle.js from the site itself');
const CDN = /https?:\/\/(cdn\.|cdnjs|unpkg|jsdelivr|esm\.sh|ajax\.googleapis)/i;
ok(!CDN.test(bundleSrc) && !/importScripts|https?:\/\//.test(bundleSrc.replace(/https:\/\/verumglobal\.foundation\/verify\.html/g, '')), 'seal-share-bundle.js references no CDN or remote script');
const zipScripts = [...seal.matchAll(/<script[^>]+src="([^"]+)"/g)].map((m) => m[1]).filter((s) => /zip/i.test(s));
ok(zipScripts.length === 1 && zipScripts[0] === '/vendor/zipjs/zip.min.js', 'the only ZIP library script on the seal page is the vendored one: ' + JSON.stringify(zipScripts));
ok(!/\bimport\s*\(|fetch\s*\(/.test(bundleSrc), 'seal-share-bundle.js loads nothing at runtime');

// ---- module behaviour ---------------------------------------------------------
const ctx = { console, File, Blob, Uint8Array, Uint32Array, TextEncoder, TextDecoder, DataView, setTimeout, clearTimeout, crypto: globalThis.crypto, ReadableStream, WritableStream, TransformStream, CompressionStream, DecompressionStream };
ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(read('vendor/zipjs/zip.min.js'), ctx);
vm.runInContext(bundleSrc, ctx);
const B = ctx.VoSealShareBundle;
ok(B && typeof B.collectEntries === 'function' && typeof B.buildBundle === 'function', 'VoSealShareBundle is exported');

const u8 = (s, tail = []) => new Uint8Array([...new TextEncoder().encode(s), ...tail]);
const sealed = u8('%PDF-1.7 sealed document bytes', [1, 2, 3]);
const cert = u8('%PDF-1.7 shareable certificate');
const priv = u8('%PDF-1.7 PRIVATE certificate identity block');
const ots = u8('\x00OpenTimestamps\x00\x00Proof', [9, 9]);
const anchor = u8('%PDF-1.7 anchor certificate');
const PW = 'Correct-Horse-2026';

const base = {
  sealId: 'VO-TESTTESTTEST',
  sealedBytes: sealed, sealedName: 'record-sealed.pdf',
  certificateBytes: cert, certificateName: 'record-seal-certificate.pdf',
  privateCertBytes: priv,
  otsBytes: ots, otsName: 'record-VO-TESTTESTTEST.ots',
  anchorCertBytes: anchor, anchorCertName: 'record-VO-TESTTESTTEST-anchor-certificate.pdf'
};
const names = (e) => e.map((x) => x.name);

{
  const e = B.collectEntries(base);
  const n = names(e);
  ok(n[0] === 'record-sealed.pdf', 'sealed PDF is the first entry');
  ok(n.includes('record-seal-certificate.pdf'), 'shareable certificate included');
  ok(n.includes('record-VO-TESTTESTTEST.ots'), '.ots receipt included, named .ots');
  ok(n.includes('record-VO-TESTTESTTEST-anchor-certificate.pdf'), 'anchor certificate included');
  ok(n.includes('README.txt'), 'README.txt included');
  ok(!n.some((x) => /private|do-not-share/i.test(x)), 'no entry is named as a private certificate');
  ok(B.bundleName('VO-TESTTESTTEST') === 'VO-TESTTESTTEST-sealed-bundle.zip', 'bundle name is <SealID>-sealed-bundle.zip');
  const readme = new TextDecoder().decode(e.find((x) => x.name === 'README.txt').bytes);
  ok(/https:\/\/verumglobal\.foundation\/verify\.html /.test(readme), 'README points to the verify page');
  ok(/record-sealed\.pdf/.test(readme), 'README names the actual delivered document');
  ok(/Upload the \.ots receipt/.test(readme) && /record-VO-TESTTESTTEST\.ots/.test(readme), 'README tells recipients to attach the named .ots receipt with the Hub upload button');
  ok(/A seal proves the truth of the record: the sealed file is an exact,\r\nbyte-for-byte copy of the evidence as it stood when it was sealed\. Any later\r\nchange gives the file a different SHA-512, so it no longer matches its seal\./.test(readme), 'README uses the Report\'s own sentence about the seal');
  ok(!/can never be changed/.test(readme), 'README does not call a seal unchangeable');
  ok(!/does not prove|does not verify/i.test(readme), 'README never says a seal does not prove truth or authenticity');
  ok(/names the\r\n   block, which proves that the file existed no later than that block/.test(readme) &&
    /anchored to the Bitcoin blockchain/.test(readme) && /send the document and its \.ots receipt together/i.test(readme) && !/pending/i.test(readme), 'README says that the receipt anchors the document, that the block follows, and to send both');
}
{
  // Private certificate smuggled in under other slots: excluded by bytes and by name.
  const e = B.collectEntries(Object.assign({}, base, {
    certificateBytes: priv, certificateName: 'record-seal-certificate.pdf',
    extraFiles: [
      { name: 'record-seal-certificate-PRIVATE-do-not-share.pdf', bytes: priv },
      { name: 'innocent-name.pdf', bytes: priv },
      { name: 'record-findings.json', bytes: u8('{}') }
    ],
    anchorCertBytes: priv
  }));
  const n = names(e);
  ok(!n.includes('record-seal-certificate-PRIVATE-do-not-share.pdf'), 'private certificate excluded by its own download name');
  ok(!e.some((x) => Buffer.from(x.bytes).equals(Buffer.from(priv))), 'private certificate excluded by bytes whatever its name or slot');
  ok(n.includes('record-findings.json'), 'other extras still included');
}
{
  // A legitimate document whose name merely contains "private" is kept.
  const legit = u8('%PDF-1.7 private contract, sealed');
  const e = B.collectEntries(Object.assign({}, base, {
    sealedBytes: legit, sealedName: 'private-contract-sealed.pdf',
    extraFiles: [{ name: 'do-not-share-notes-sealed.pdf', bytes: u8('%PDF-1.7 notes') }]
  }));
  const n = names(e);
  ok(n.includes('private-contract-sealed.pdf'), 'a sealed PDF named with "private" is still bundled');
  ok(n.includes('do-not-share-notes-sealed.pdf'), 'an extra named with "do-not-share" is still bundled');
  ok(e.find((x) => x.name === 'private-contract-sealed.pdf') && Buffer.from(e.find((x) => x.name === 'private-contract-sealed.pdf').bytes).equals(Buffer.from(legit)), 'its bytes are kept');
  // ...but the private certificate is still dropped by its bytes even under such a name.
  const e2 = B.collectEntries(Object.assign({}, base, { sealedBytes: priv, sealedName: 'private-contract-sealed.pdf' }));
  ok(!e2.some((x) => Buffer.from(x.bytes).equals(Buffer.from(priv))), 'private certificate bytes dropped even under a "private" document name');
  ok(typeof B.sameBytes === 'function' && B.sameBytes(priv, priv) && !B.sameBytes(priv, cert), 'sameBytes exported for the page-level private-certificate check');
}
{
  const twin = [1, 2, 3].map((n) => ({ name: 'witness-sealed.pdf', bytes: u8('%PDF-1.7 earlier file ' + n) }));
  const e = B.collectEntries(Object.assign({}, base, { extraFiles: twin }));
  ok(names(e).filter((n) => /^witness/.test(n)).join() === 'witness-sealed.pdf,witness-sealed (2).pdf,witness-sealed (3).pdf', 'files of the same name are numbered, never left out');
}
{
  const voiceName = 'voice-note-sealed.voice';
  const voice = B.collectEntries(Object.assign({}, base, {
    sealedName: voiceName,
    documentFormat: 'voice',
    documentPasswordProtected: true,
    extraFiles: [{ name: 'report.pdf', bytes: u8('%PDF-1.7 report') }]
  }));
  const voiceReadme = new TextDecoder().decode(voice.find((x) => x.name === 'README.txt').bytes);
  ok(/voice-note-sealed\.voice/.test(voiceReadme) && /enter the sender-provided password/.test(voiceReadme) &&
    /checks the seal of the resulting PDF/.test(voiceReadme) && !/recorded in the container/.test(voiceReadme),
    'README gives .voice-specific decryption and verification steps using its actual filename');

  const protectedName = 'case-delivery.pdf';
  const protectedPdf = B.collectEntries(Object.assign({}, base, {
    sealedName: protectedName,
    documentFormat: 'pdf',
    documentPasswordProtected: true
  }));
  const protectedReadme = new TextDecoder().decode(protectedPdf.find((x) => x.name === 'README.txt').bytes);
  ok(/case-delivery\.pdf/.test(protectedReadme) && /cannot inspect its embedded seal metadata/.test(protectedReadme) &&
    /exact encrypted file bytes/.test(protectedReadme), 'README explains password-protected PDF receipt checks without claiming embedded seal inspection');

  const noReceipt = B.collectEntries(Object.assign({}, base, { otsBytes: null, otsName: null }));
  const noReceiptReadme = new TextDecoder().decode(noReceipt.find((x) => x.name === 'README.txt').bytes);
  ok(!/Upload the \.ots receipt/.test(noReceiptReadme) && /No detached \.ots receipt is included/.test(noReceiptReadme),
    'README only gives receipt-upload steps when the receipt survived entry filtering');
  ok(/Without a verified\s+OpenTimestamps proof, a confirmed timestamp is not established/.test(noReceiptReadme),
    'README does not imply timestamp confirmation when the detached proof is absent');

  const extraOtsOnly = B.collectEntries(Object.assign({}, base, {
    otsBytes: ots,
    otsName: 'unrelated.ots',
    extraFiles: [{ name: 'unrelated.ots', bytes: u8('not the receipt') }]
  }));
  const extraOtsReadme = new TextDecoder().decode(extraOtsOnly.find((x) => x.name === 'README.txt').bytes);
  ok(!/Upload the \.ots receipt/.test(extraOtsReadme), 'a receipt discarded by duplicate-name filtering is not reported as included');
  const collidingCert = B.collectEntries(Object.assign({}, base, {
    certificateName: 'record-sealed.pdf'
  }));
  ok(collidingCert.length === 4 && !collidingCert.some((x) => x.name === 'record-seal-certificate.pdf'),
    'a certificate discarded by duplicate-name filtering is not reported as included');

  const explicitUnprotected = B.collectEntries(Object.assign({}, base, {
    sealedName: 'document-protected.pdf',
    documentFormat: 'pdf',
    documentPasswordProtected: false
  }));
  const explicitReadme = new TextDecoder().decode(explicitUnprotected.find((x) => x.name === 'README.txt').bytes);
  ok(/The Hub recomputes the file fingerprint/.test(explicitReadme) &&
    !/This password-protected PDF may require/.test(explicitReadme),
  'explicit send-protection metadata takes precedence over a suggestive filename suffix');
}

const FIXED_STAMP = new Date(2026, 11, 23, 22, 0, 18);
const plainZip = await B.buildBundle(B.collectEntries(base), '', FIXED_STAMP);
{
  const info = B.inspectZip(plainZip);
  ok(info.length === 5, 'plain ZIP has 5 entries: ' + JSON.stringify(info.map((i) => i.name)));
  ok(info.every((i) => !i.encrypted && !i.aes), 'without a password no entry is encrypted');
  const extractedDocument = await readZipEntry(plainZip, 'record-sealed.pdf');
  const extractedReadme = await readZipEntry(plainZip, 'README.txt');
  ok(Buffer.from(extractedDocument).equals(Buffer.from(sealed)), 'vendored Node ZIP reader extracts exact plain document bytes');
  ok(/Upload the \.ots receipt/.test(new TextDecoder().decode(extractedReadme)), 'vendored Node ZIP reader extracts the README');
  const source = new Uint8Array(sealed);
  const borrowed = B.collectEntries(Object.assign({}, base, { sealedBytes: source, borrowBytes: true }));
  ok(borrowed[0].bytes === source, 'plain preparation borrows the input bytes instead of cloning them');
  const parts = B.buildPlainZipParts(borrowed, FIXED_STAMP);
  ok(parts.includes(source), 'plain ZIP parts contain the original input without a flattened archive');
  const file = new File(parts, 'bundle.zip', { type: 'application/zip' });
  source[0] ^= 0xff;
  const fileBytes = new Uint8Array(await file.arrayBuffer());
  ok(Buffer.from(await readZipEntry(fileBytes, 'record-sealed.pdf')).equals(Buffer.from(sealed)),
    'prepared File snapshots the exact input bytes');
  ok(Buffer.from(fileBytes).equals(Buffer.from(plainZip)), 'parts-based File is byte-identical to the deterministic plain ZIP');
}

const encZip = await B.buildBundle(B.collectEntries(Object.assign({}, base, { passwordProtected: true })), PW);
{
  const info = B.inspectZip(encZip);
  ok(info.length === 5 && info.every((i) => i.encrypted), 'with a password every entry is encrypted');
  ok(info.every((i) => i.aes && i.strength === 3), 'encryption is AES-256 (WinZip AES, strength 3)');
  ok(info.every((i) => i.aeVersion === 2), 'WinZip AE-2 format');
  ok(!Buffer.from(encZip).includes(Buffer.from(PW)), 'the password is not written into the ZIP');
  ok(!info.some((i) => /private|do-not-share/i.test(i.name)), 'encrypted ZIP names no private certificate');
  let wrongPasswordRejected = false;
  try {
    await readZipEntry(encZip, 'record-sealed.pdf', 'Wrong-password');
  } catch (e) {
    wrongPasswordRejected = true;
  }
  ok(wrongPasswordRejected, 'vendored Node ZIP reader rejects a wrong password');
  const decryptedDocument = await readZipEntry(encZip, 'record-sealed.pdf', PW);
  const decryptedReadme = new TextDecoder().decode(await readZipEntry(encZip, 'README.txt', PW));
  ok(Buffer.from(decryptedDocument).equals(Buffer.from(sealed)), 'vendored Node ZIP reader decrypts exact document bytes with the right password');
  ok(!decryptedReadme.includes(PW) && /AES-256/.test(decryptedReadme), 'encrypted README omits the password and discloses AES-256');
}


// ---- entry dates (founder report, 23 December 2026: every entry showed 1980-01-01 00:00) ----
{
  const pad = (n) => String(n).padStart(2, '0');
  const localStamp = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  const sealTime = new Date(2026, 11, 23, 22, 0, 18, 537).getTime(); // seal VO-6AB34363A676, 23/12/2026 22:00:18 SAST
  const dir = mkdtempSync(join(tmpdir(), 'vo-zip-dates-'));
  const save = (name, bytes) => { const f = join(dir, name); writeFileSync(f, Buffer.from(bytes)); return f; };
  // unzip and 7-Zip are independent readers, used when the machine has them. The
  // same facts are always checked from the ZIP bytes and with the bundled zip.js.
  const has = (cmd, args) => { try { execFileSync(cmd, args, { stdio: 'pipe' }); return true; } catch (e) { return e.code !== 'ENOENT'; } };
  const hasUnzip = has('unzip', ['-v']), has7z = has('7z', ['i']);
  console.log('  independent readers here: unzip ' + (hasUnzip ? 'yes' : 'no') + ', 7-Zip ' + (has7z ? 'yes' : 'no'));
  const unzipDates = (f, pw) => execFileSync('unzip', pw ? ['-l', '-P', pw, f] : ['-l', f], { encoding: 'utf8' })
    .split('\n').map((l) => l.match(/^\s*\d+\s+(\d{4}-\d\d-\d\d \d\d:\d\d)\s+/)).filter(Boolean).map((m) => m[1]);
  // Walk local and central headers: [{ where, name, date, time, extras: {id: Buffer} }]
  const headers = (bytes) => {
    const b = Buffer.from(bytes), out = [];
    const extras = (buf) => { const m = {}; let e = 0; while (e + 4 <= buf.length) { const id = buf.readUInt16LE(e), size = buf.readUInt16LE(e + 2); m[id] = buf.subarray(e + 4, e + 4 + size); e += 4 + size; } return m; };
    let eocd0 = b.length - 22;
    while (eocd0 >= 0 && b.readUInt32LE(eocd0) !== 0x06054b50) eocd0--;
    const count0 = b.readUInt16LE(eocd0 + 10);
    let cp = b.readUInt32LE(eocd0 + 16);
    // Local headers are read through the central directory offsets, because an
    // AES entry with a data descriptor leaves its local compressed size at 0.
    for (let n = 0; n < count0; n++) {
      const nl0 = b.readUInt16LE(cp + 28), xl0 = b.readUInt16LE(cp + 30), cl0 = b.readUInt16LE(cp + 32);
      const p = b.readUInt32LE(cp + 42);
      const nl = b.readUInt16LE(p + 26), xl = b.readUInt16LE(p + 28);
      out.push({ where: 'local', name: b.subarray(p + 30, p + 30 + nl).toString(), time: b.readUInt16LE(p + 10), date: b.readUInt16LE(p + 12), extras: extras(b.subarray(p + 30 + nl, p + 30 + nl + xl)), signatureOk: b.readUInt32LE(p) === 0x04034b50 });
      cp += 46 + nl0 + xl0 + cl0;
    }
    let eocd = b.length - 22;
    while (eocd >= 0 && b.readUInt32LE(eocd) !== 0x06054b50) eocd--;
    const count = b.readUInt16LE(eocd + 10);
    let p = b.readUInt32LE(eocd + 16);
    for (let n = 0; n < count; n++) {
      const nl = b.readUInt16LE(p + 28), xl = b.readUInt16LE(p + 30), cl = b.readUInt16LE(p + 32);
      const off = b.readUInt32LE(p + 42);
      out.push({ where: 'central', name: b.subarray(p + 46, p + 46 + nl).toString(), time: b.readUInt16LE(p + 12), date: b.readUInt16LE(p + 14), extras: extras(b.subarray(p + 46 + nl, p + 46 + nl + xl)), offsetOk: b.readUInt32LE(off) === 0x04034b50 });
      p += 46 + nl + xl + cl;
    }
    return out;
  };
  const utMtime = (h) => { const x = h.extras[0x5455]; return x && x.length >= 5 && (x[0] & 1) ? x.readUInt32LE(1) : null; };
  const dosOf = (d) => ({ date: ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(), time: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1) });
  const sealDos = dosOf(new Date(sealTime)), sealUnix = Math.floor(sealTime / 1000);

  const plainSeal = await B.buildBundle(B.collectEntries(Object.assign({}, base, { sealTime })), '');
  const encSeal = await B.buildBundle(B.collectEntries(Object.assign({}, base, { sealTime, passwordProtected: true })), PW);
  for (const [label, bytes, pw] of [['plain', plainSeal, null], ['password-locked', encSeal, PW]]) {
    const path = save(label + '.zip', bytes);
    if (hasUnzip) {
    const dates = unzipDates(path, pw);
    ok(dates.length === 5 && dates.every((d) => d === localStamp(new Date(sealTime))),
      label + ' ZIP: unzip -l shows the seal date and time ' + localStamp(new Date(sealTime)) + ' for every entry: ' + JSON.stringify(dates));
    ok(dates.every((d) => !d.startsWith('1980')), label + ' ZIP: no entry shows 1980');
    }
    const hs = headers(bytes);
    ok(hs.length === 10, label + ' ZIP: 5 local and 5 central headers read: ' + hs.length);
    ok(hs.every((h) => h.date === sealDos.date && h.time === sealDos.time), label + ' ZIP: DOS date/time in every local and central header is the seal time in local time');
    ok(hs.every((h) => utMtime(h) === sealUnix), label + ' ZIP: extended timestamp extra field 0x5455 (UTC mtime = seal time) present in every local and central header');
    ok(hs.filter((h) => h.where === 'central').every((h) => h.offsetOk), label + ' ZIP: central directory offsets point at the local headers');
    if (pw) {
      ok(hs.every((h) => h.extras[0x9901] && h.extras[0x9901].length === 7 && h.extras[0x9901].subarray(2, 4).toString() === 'AE' && h.extras[0x9901][4] === 3),
        'password-locked ZIP: AES extra field 0x9901 stays valid (AE-2, AES-256) beside 0x5455');
    }
  }
  const plainReadme = new TextDecoder().decode(await readZipEntry(plainSeal, 'README.txt'));
  ok(/A seal proves the truth of the record/.test(plainReadme) && !/does not prove|does not verify/i.test(plainReadme), 'README keeps the seal wording');

  // No seal time supplied: the time the bundle is built.
  const before = Math.floor(Date.now() / 1000) - 2;
  const plainNow = await B.buildBundle(B.collectEntries(base), '');
  const encNow = await B.buildBundle(B.collectEntries(Object.assign({}, base, { passwordProtected: true })), PW);
  const after = Math.floor(Date.now() / 1000) + 2;
  for (const [label, bytes] of [['plain', plainNow], ['password-locked', encNow]]) {
    const hs = headers(bytes);
    ok(hs.every((h) => utMtime(h) !== null && utMtime(h) >= before && utMtime(h) <= after), label + ' ZIP without a seal time: entry dates are the build time');
    ok(hs.every((h) => h.date !== 33 || h.time !== 0), label + ' ZIP without a seal time: no entry is dated 1980-01-01');
  }

  // 7-Zip still opens the locked ZIP with the password and restores the seal time.
  if (has7z) {
  const encPath = save('locked-7z.zip', encSeal);
  let wrong = false;
  try { execFileSync('7z', ['x', '-y', '-pWrong-password', '-o' + join(dir, 'w'), encPath], { stdio: 'pipe' }); } catch (e) { wrong = true; }
  ok(wrong, '7-Zip refuses a wrong password on the locked ZIP');
  execFileSync('7z', ['x', '-y', '-p' + PW, '-o' + join(dir, 'r'), encPath], { stdio: 'pipe' });
  const right = readdirSync(join(dir, 'r'));
  ok(right.includes('record-sealed.pdf') && right.includes('record-VO-TESTTESTTEST.ots') && right.includes('README.txt'), '7-Zip extracts the locked ZIP with the password: ' + JSON.stringify(right));
  ok(readFileSync(join(dir, 'r', 'record-sealed.pdf')).equals(Buffer.from(sealed)), '7-Zip decrypted sealed PDF bytes are exact');
  }
}

// ---- seal page wiring ----------------------------------------------------------
const addSrc = seal.slice(seal.indexOf('function addShareButton() {'), seal.indexOf('grid.parentNode.insertBefore(hint, grid.nextSibling)'));
const prepSrc = seal.slice(seal.indexOf('async function voPrepareShareBundle'), seal.indexOf('function voSeparateShareFiles'));
const sepSrc = seal.slice(seal.indexOf('function voSeparateShareFiles'), seal.indexOf('function addShareButton() {'));
ok(addSrc.length > 0 && prepSrc.length > 0 && sepSrc.length > 0, 'share button, bundle preparation and separate-share code located');

ok(/privateCertBytes: window\._voSealCertPrivate/.test(prepSrc), 'bundle preparation passes the private certificate so it can be excluded');
ok(/private certificate in bundle/.test(prepSrc), 'a bundle holding the private certificate is refused');
ok(/B\.sameBytes\(entries\[i\]\.bytes, privBytes\)/.test(prepSrc) && /=== privName\) throw/.test(prepSrc), 'page refuses the private certificate by its bytes or its own download name');
ok(!/private\|do-not-share/i.test(prepSrc + sepSrc + bundleSrc), 'no loose "private|do-not-share" filename filter remains');
ok(/if \(!bytes \|\| isPrivate\(name, bytes\)\) return;/.test(sepSrc), 'separate share never adds the private certificate (by bytes)');
ok(!/_voSealCertPrivate/.test(sepSrc.replace(/privateCertBytes: L\.privateCertBytes/g, '')) || /isPrivate\(name, bytes\)/.test(sepSrc), 'separate share checks for the private certificate');
ok(/var L = b && !b\.encrypted \? b\.loose : null;/.test(sepSrc), 'separate share returns no files for an encrypted bundle');
ok(!/SealCertPrivate[^\n]*add\(/.test(sepSrc), 'separate share does not add the private certificate');
ok(/loose: zipLocked \? null : \{/.test(prepSrc), 'no loose files are kept when a password was chosen');
ok(/encrypted: zipLocked,/.test(prepSrc), 'bundle records whether a password was chosen');
ok(/var pw = password \? String\(password\) : '';/.test(prepSrc) && /var zipLocked = !!pw;/.test(prepSrc), 'the ZIP is locked whenever a password was chosen, even if the input PDF was already encrypted');
ok(/bundle not password-locked/.test(prepSrc), 'a chosen password with an unlocked ZIP is refused');
ok(/var docBytes = docProtected \? window\._voShareBytes : sealedBytes;/.test(prepSrc) && /sealedBytes: docBytes,/.test(prepSrc), 'with password protection the bundle carries the protected file offered for sending, not the unprotected copy');
ok(/var docProtected = !!\(encryptedBytes && window\._voShareBytes\);/.test(prepSrc), 'protected bytes come from the send copy set by the results page');
ok(/documentFormat:/.test(prepSrc) && /documentPasswordProtected:/.test(prepSrc),
  'page supplies actual document format and password-protection state to README generation');
ok(/borrowBytes: !zipLocked/.test(prepSrc) && /B\.buildPlainZipParts\(entries\)/.test(prepSrc) &&
  /new File\(zipParts, name/.test(prepSrc), 'plain preparation makes the File directly from borrowed ZIP parts');
{
  const shareAt = addSrc.indexOf('shared = navigator.share(');
  const saveAt = addSrc.indexOf('voShareBundleDownload(b);');
  ok(saveAt !== -1 && shareAt > saveAt && !/await /.test(addSrc.slice(saveAt, shareAt)), 'share order: the ZIP is saved to the device BEFORE navigator.share, in the same tap');
}
{
  const readme = B.readmeText('VO-X', ['a-sealed.pdf', 'receipt.ots'], false, true);
  ok(/https:\/\/verumglobal\.foundation\/verify\.html in any browser/.test(readme), 'README verify link is the Verification Hub, as printed in the sealed footer');
  ok(/Upload the \.ots receipt/.test(readme) && /receipt\.ots/.test(readme), 'direct README generation gives the receipt upload instruction and actual filename');
}
ok(/if \(!b\.encrypted && b\.loose && canWebShare/.test(addSrc), '"Share files separately" is offered only when no password is set');
ok(/if \(!b \|\| b\.encrypted \|\| !b\.loose\) \{ sep\.style\.display = 'none'; return; \}/.test(addSrc), 'tapping separate share with a password set does nothing and hides the button');
ok(/sep\.textContent = 'Share files separately'/.test(addSrc) && /sep\.style\.display = 'none';/.test(addSrc), 'separate-share button exists and starts hidden');
ok(/on \+ '\.txt', \{ type: 'text\/plain' \}/.test(sepSrc), '.ots offered as .ots.txt (text/plain) when the device refuses .ots');
ok(/rename it to end in \.ots/.test(addSrc), 'rename note shown for .ots.txt');
ok(/'Saved to Downloads\. Attach it in WhatsApp or email\.'/.test(addSrc), 'short plain attach note');
ok(/navigator\.canShare\(\{ files: \[zipFile\] \}\)/.test(addSrc) && /if \(!ok\) \{ zipRefused\(''\); return; \}/.test(addSrc), 'when canShare refuses the ZIP it is downloaded');
ok(/shared = navigator\.share\(\{\s*files: \[zipFile\]/.test(addSrc), 'Share sends exactly one file, the ZIP');
ok(/id = 'downloadShareBundle'|dl\.id = 'downloadShareBundle'/.test(addSrc), 'Download bundle (ZIP) button present');
ok(/pw = '';/.test(prepSrc), 'the password reference is cleared after building the bundle');
ok(!/console\.(log|warn|error)\([^)]*password/i.test(prepSrc + addSrc + sepSrc + bundleSrc), 'the password is never logged');
ok(!/localStorage|sessionStorage|indexedDB/.test(bundleSrc + prepSrc), 'the password is never stored');
ok(!/does not prove (the )?truth|does not verify (the )?(truth|authenticity)/i.test(bundleSrc + prepSrc + addSrc + sepSrc), 'no wording says a seal does not prove truth or authenticity');
ok(/if \(!window\.VoSealGuard \|\| !window\.VoSealGuard\.isSealed\(sealedBytes\)\) throw new Error\('unsealed document'\);/.test(prepSrc),
  'bundle preparation refuses documents that fail the seal guard');
ok(!/\} else if \(password && window\._voSealedAsIs && sealedBytes && sealedBytes\.length\) \{/.test(seal),
  'an already-encrypted as-is input is no longer offered by an unguarded share branch');
ok(/function archiveContains\(name, value\)/.test(prepSrc) && /if \(!archiveContains\(docName, docBytes\)\)/.test(prepSrc),
  'page confirms the exact delivered document entry survived archive filtering');
ok(/hasCertificate: certificateOk/.test(prepSrc) && /otsOk = otsOk && archiveContains\(oBtn\.getAttribute\('download'\), window\._voOtsReceiptBytes\)/.test(prepSrc) &&
  /anchorOk = anchorOk && archiveContains\(aBtn\.getAttribute\('download'\), window\._voAnchorCert\.bytes\)/.test(prepSrc),
  'page reports certificate, OTS and anchor only when the exact named bytes are in the archive');
ok(/var extras = \(window\._voShareFiles \|\| \[\]\)\.slice\(1\)/.test(prepSrc) && /recordReportPack\.bytes, name: base \+ '-record-report-sealed\.pdf'/.test(seal), 'the bundle carries every checked file of the run: reports, record report, and files that came in sealed');
ok(/extras: entries\.filter/.test(prepSrc) && /\(L\.extras \|\| \[\]\)\.forEach/.test(sepSrc), 'the same files can be shared separately where a ZIP cannot');
ok((addSrc.match(/verumglobal\.foundation\/verify\.html'/g) || []).length === 2, 'both share texts name the Verification Hub');
ok(/if \(window\._voShareBytes\) voPrepareShareBundle\(/.test(seal), 'the ZIP is prepared when the results appear');
ok(/sealTime: typeof sealTime === 'number' \? sealTime : null/.test(prepSrc) && /meta && meta\.t\);/.test(seal), 'page passes the seal time from the seal record (meta.t) to the ZIP bundle');

console.log('\n[seal-share-zip] PASS=' + pass + ' FAIL=' + fail);
if (fail > 0) { console.log('[seal-share-zip] FAILURES'); process.exit(1); }
console.log('[seal-share-zip] ALL GREEN');
