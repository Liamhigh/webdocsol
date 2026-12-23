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
import { readFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

let pass = 0, fail = 0;
const ok = (c, n) => { if (c) pass++; else { fail++; console.error('  FAIL: ' + n); } };
const read = (p) => readFileSync(p, 'utf8');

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
ok(!CDN.test(bundleSrc) && !/importScripts|https?:\/\//.test(bundleSrc.replace(/https:\/\/verumglobal\.foundation\/verify/g, '')), 'seal-share-bundle.js references no CDN or remote script');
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
  ok(/https:\/\/verumglobal\.foundation\/verify/.test(readme), 'README points to the verify page');
  ok(/A seal proves the truth of the record/.test(readme), 'README keeps the Alibi Lock seal wording');
  ok(!/does not prove|does not verify/i.test(readme), 'README never says a seal does not prove truth or authenticity');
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

const plainZip = await B.buildBundle(B.collectEntries(base), '');
{
  const info = B.inspectZip(plainZip);
  ok(info.length === 5, 'plain ZIP has 5 entries: ' + JSON.stringify(info.map((i) => i.name)));
  ok(info.every((i) => !i.encrypted && !i.aes), 'without a password no entry is encrypted');
  const dir = mkdtempSync(join(tmpdir(), 'vo-zip-'));
  const zp = join(dir, 'b.zip');
  writeFileSync(zp, Buffer.from(plainZip));
  execFileSync('unzip', ['-o', '-q', zp, '-d', join(dir, 'x')]);
  const files = readdirSync(join(dir, 'x'));
  ok(files.includes('record-VO-TESTTESTTEST.ots') && files.includes('record-sealed.pdf'), 'unzip extracts the plain ZIP: ' + JSON.stringify(files));
  ok(readFileSync(join(dir, 'x', 'record-sealed.pdf')).equals(Buffer.from(sealed)), 'extracted sealed PDF bytes are exact');
}

const encZip = await B.buildBundle(B.collectEntries(Object.assign({}, base, { passwordProtected: true })), PW);
{
  const info = B.inspectZip(encZip);
  ok(info.length === 5 && info.every((i) => i.encrypted), 'with a password every entry is encrypted');
  ok(info.every((i) => i.aes && i.strength === 3), 'encryption is AES-256 (WinZip AES, strength 3)');
  ok(info.every((i) => i.aeVersion === 2), 'WinZip AE-2 format');
  ok(!Buffer.from(encZip).includes(Buffer.from(PW)), 'the password is not written into the ZIP');
  ok(!info.some((i) => /private|do-not-share/i.test(i.name)), 'encrypted ZIP names no private certificate');
  const dir = mkdtempSync(join(tmpdir(), 'vo-zip-enc-'));
  const zp = join(dir, 'e.zip');
  writeFileSync(zp, Buffer.from(encZip));
  let wrong = false;
  try { execFileSync('7z', ['x', '-y', '-pWrong', '-o' + join(dir, 'w'), zp], { stdio: 'pipe' }); } catch (e) { wrong = true; }
  ok(wrong, '7-Zip refuses a wrong password');
  let none = false;
  try { execFileSync('7z', ['x', '-y', '-p', '-o' + join(dir, 'n'), zp], { stdio: 'pipe' }); } catch (e) { none = true; }
  const noneFiles = existsSync(join(dir, 'n')) ? readdirSync(join(dir, 'n')).filter((f) => { try { return readFileSync(join(dir, 'n', f)).length > 0; } catch { return false; } }) : [];
  ok(none || noneFiles.length === 0, 'the encrypted ZIP cannot be opened without the password');
  execFileSync('7z', ['x', '-y', '-p' + PW, '-o' + join(dir, 'r'), zp], { stdio: 'pipe' });
  const right = readdirSync(join(dir, 'r'));
  ok(right.includes('record-sealed.pdf') && right.includes('record-VO-TESTTESTTEST.ots'), '7-Zip opens it with the right password: ' + JSON.stringify(right));
  ok(readFileSync(join(dir, 'r', 'record-sealed.pdf')).equals(Buffer.from(sealed)), 'decrypted sealed PDF bytes are exact');
  const readme = readFileSync(join(dir, 'r', 'README.txt'), 'utf8');
  ok(!readme.includes(PW), 'the password is not written into the README');
  ok(/AES-256/.test(readme), 'README of a protected bundle says it is AES-256 encrypted');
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
{
  const shareAt = addSrc.indexOf('shared = navigator.share(');
  const saveAt = addSrc.indexOf('voShareBundleDownload(b);');
  ok(saveAt !== -1 && shareAt > saveAt && !/await /.test(addSrc.slice(saveAt, shareAt)), 'share order: the ZIP is saved to the device BEFORE navigator.share, in the same tap');
}
{
  const readme = B.readmeText('VO-X', ['a-sealed.pdf'], false, true);
  ok(/https:\/\/verumglobal\.foundation\/verify\b/.test(readme) && !/verify\.html/.test(readme), 'README verify link is /verify, matching the sealed footer');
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
ok(/\} else if \(password && window\._voSealedAsIs && sealedBytes && sealedBytes\.length\) \{/.test(seal), 'an already-encrypted input sealed as-is with a chosen password is still offered for sharing, so the ZIP lock applies');
ok(/if \(window\._voShareBytes\) voPrepareShareBundle\(/.test(seal), 'the ZIP is prepared when the results appear');

console.log('\n[seal-share-zip] PASS=' + pass + ' FAIL=' + fail);
if (fail > 0) { console.log('[seal-share-zip] FAILURES'); process.exit(1); }
console.log('[seal-share-zip] ALL GREEN');
