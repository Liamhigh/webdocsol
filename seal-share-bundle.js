/*
 * Seal page: ONE shareable ZIP bundle (founder request, Liam Highcock, 23 December 2026).
 *
 * After sealing, "Share to WhatsApp, email, ..." hands over ONE ZIP that holds
 * everything a recipient needs except the PRIVATE certificate:
 *   - the sealed PDF (exact bytes of "Download Sealed PDF")
 *   - the shareable seal certificate
 *   - the OpenTimestamps receipt (.ots, pending is fine)
 *   - the anchor certificate (PDF), when one was made
 *   - any sealed forensic report / review PDFs and findings JSON the run produced
 *   - README.txt explaining how to verify at https://verumglobal.foundation/verify
 *
 * If the user chose password protection when sealing, the ZIP is encrypted with
 * that same password using AES-256 in the WinZip AE-2 format (@zip.js/zip.js,
 * vendored at vendor/zipjs/zip.min.js, BSD-3-Clause). The password is used only
 * to build the archive: it is never stored, never written into the ZIP or the
 * README, and never logged.
 *
 * The ZIP is built ahead of time, when sealing completes, so the Share tap can
 * call navigator.share() synchronously with the user activation intact.
 */
(function (root) {
  'use strict';

  var VERIFY_URL = 'https://verumglobal.foundation/verify';
  // The PRIVATE certificate is recognised by its own download name only
  // ("<base>-seal-certificate-PRIVATE-do-not-share.pdf"), never by a loose
  // "private" match, so a document legitimately named e.g.
  // "private-contract-sealed.pdf" is still bundled. Its bytes are excluded too.
  var PRIVATE_CERT_NAME_RE = /-seal-certificate-private-do-not-share\.pdf$/i;

  function toBytes(b) {
    if (!b) return null;
    var v = b instanceof Uint8Array ? b : new Uint8Array(b.buffer ? b.buffer.slice(b.byteOffset || 0, (b.byteOffset || 0) + b.byteLength) : b);
    var c = new Uint8Array(v.length);
    c.set(v);
    return c;
  }
  function sameBytes(a, b) {
    if (!a || !b) return false;
    var x = a instanceof Uint8Array ? a : new Uint8Array(a);
    var y = b instanceof Uint8Array ? b : new Uint8Array(b);
    if (x.length !== y.length) return false;
    for (var i = 0; i < x.length; i++) if (x[i] !== y[i]) return false;
    return true;
  }
  function safeName(n, fallback) {
    var s = String(n || '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').trim();
    return s || fallback;
  }
  function baseName(n) {
    return String(n || '').replace(/\.[^.\/]+$/, '');
  }

  // Build the list of files that go into the bundle. Every candidate is checked
  // against the PRIVATE certificate (by bytes and by name) so it can never be
  // included, whatever the caller passes.
  function collectEntries(input) {
    input = input || {};
    var entries = [];
    var used = {};
    var priv = input.privateCertBytes || null;
    function add(name, bytes, fallback) {
      var b = toBytes(bytes);
      if (!b || !b.length) return;
      var n = safeName(name, fallback);
      if (PRIVATE_CERT_NAME_RE.test(n)) return;
      if (priv && sameBytes(b, priv)) return;
      if (used[n.toLowerCase()]) return;
      used[n.toLowerCase()] = true;
      entries.push({ name: n, bytes: b });
    }
    var sealId = input.sealId || 'VO-sealed';
    add(input.sealedName || (sealId + '-sealed.pdf'), input.sealedBytes, sealId + '-sealed.pdf');
    add(input.certificateName || (baseName(input.sealedName) + '-seal-certificate.pdf'), input.certificateBytes, sealId + '-seal-certificate.pdf');
    var extras = input.extraFiles || [];
    for (var i = 0; i < extras.length; i++) {
      if (!extras[i]) continue;
      // Findings JSON and other extras keep their download names.
      add(extras[i].name, extras[i].bytes, 'extra-' + (i + 1));
    }
    if (input.otsBytes) {
      var on = safeName(input.otsName, sealId + '.ots');
      if (!/\.ots$/i.test(on)) on = baseName(on) + '.ots';
      add(on, input.otsBytes, sealId + '.ots');
    }
    add(input.anchorCertName || (sealId + '-anchor-certificate.pdf'), input.anchorCertBytes, sealId + '-anchor-certificate.pdf');
    if (entries.length) {
      var readme = readmeText(sealId, entries.map(function (e) { return e.name; }), !!input.passwordProtected, !!input.otsBytes);
      entries.push({ name: 'README.txt', bytes: new TextEncoder().encode(readme) });
    }
    return entries;
  }

  function readmeText(sealId, names, passwordProtected, hasOts) {
    var lines = [];
    lines.push('VERUM OMNIS - SEALED BUNDLE');
    lines.push('Seal ID: ' + sealId);
    lines.push('');
    lines.push('This ZIP holds the sealed document and the files that go with it:');
    for (var i = 0; i < names.length; i++) lines.push('  - ' + names[i]);
    lines.push('  - README.txt (this file)');
    lines.push('');
    if (passwordProtected) {
      lines.push('PASSWORD');
      lines.push('This ZIP is encrypted with AES-256. The sender chose the password when sealing');
      lines.push('and sends it to you separately, never in the same message as this ZIP.');
      lines.push('If your phone\'s file app cannot open an AES-encrypted ZIP, use 7-Zip, ZArchiver');
      lines.push('or WinZip.');
      lines.push('');
    }
    lines.push('HOW TO VERIFY');
    lines.push('1. Unzip this bundle' + (passwordProtected ? ' with the password' : '') + '.');
    lines.push('2. Open ' + VERIFY_URL + ' in any browser. No account is needed.');
    lines.push('3. Drop the sealed PDF (the file ending in -sealed.pdf) onto the verify page.');
    lines.push('4. The verify page checks the seal in the PDF: it recomputes the SHA-512');
    lines.push('   fingerprint and compares it with the seal, so any later change is detected.');
    if (hasOts) {
      lines.push('5. To check the Bitcoin anchor, also drop the .ots receipt onto the verify page.');
      lines.push('   A newly sealed document shows the anchor as pending until Bitcoin confirms it;');
      lines.push('   the verify page can upgrade a pending receipt to the confirmed one.');
    }
    lines.push('');
    lines.push('A seal proves the truth of the record: the sealed original is an exact,');
    lines.push('byte-for-byte copy of the evidence as it existed at the anchored timestamp,');
    lines.push('and it can never be changed.');
    lines.push('');
    lines.push('The private certificate stays with the sender and is not included in this bundle.');
    lines.push('');
    return lines.join('\r\n');
  }

  function bundleName(sealId) {
    return safeName(sealId, 'verum-omnis') + '-sealed-bundle.zip';
  }

  // Unencrypted, stored (no compression) ZIP: synchronous, deterministic.
  function buildPlainZip(entries) {
    var enc = new TextEncoder();
    var parts = [], central = [], offset = 0;
    var DOS_TIME = 0, DOS_DATE = 33;
    for (var i = 0; i < entries.length; i++) {
      var nameBytes = enc.encode(entries[i].name);
      var data = entries[i].bytes;
      var crc = crc32(data);
      var lh = new Uint8Array(30 + nameBytes.length);
      var lv = new DataView(lh.buffer);
      lv.setUint32(0, 0x04034b50, true); lv.setUint16(4, 20, true); lv.setUint16(6, 0x0800, true);
      lv.setUint16(8, 0, true); lv.setUint16(10, DOS_TIME, true); lv.setUint16(12, DOS_DATE, true);
      lv.setUint32(14, crc, true); lv.setUint32(18, data.length, true); lv.setUint32(22, data.length, true);
      lv.setUint16(26, nameBytes.length, true); lv.setUint16(28, 0, true);
      lh.set(nameBytes, 30);
      parts.push(lh, data);
      var ch = new Uint8Array(46 + nameBytes.length);
      var cv = new DataView(ch.buffer);
      cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true); cv.setUint16(10, 0, true); cv.setUint16(12, DOS_TIME, true);
      cv.setUint16(14, DOS_DATE, true); cv.setUint32(16, crc, true);
      cv.setUint32(20, data.length, true); cv.setUint32(24, data.length, true);
      cv.setUint16(28, nameBytes.length, true); cv.setUint16(30, 0, true); cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true); cv.setUint16(36, 0, true); cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      ch.set(nameBytes, 46);
      central.push(ch);
      offset += lh.length + data.length;
    }
    var cdSize = 0;
    for (var c2 = 0; c2 < central.length; c2++) cdSize += central[c2].length;
    var eocd = new Uint8Array(22);
    var ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(8, entries.length, true); ev.setUint16(10, entries.length, true);
    ev.setUint32(12, cdSize, true); ev.setUint32(16, offset, true);
    var total = offset + cdSize + 22;
    var out = new Uint8Array(total);
    var p = 0;
    var all = parts.concat(central, [eocd]);
    for (var k = 0; k < all.length; k++) { out.set(all[k], p); p += all[k].length; }
    return out;
  }

  var CRC_TABLE = (function () {
    var t = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      t[n] = c >>> 0;
    }
    return t;
  })();
  function crc32(bytes) {
    var c = 0xFFFFFFFF;
    for (var i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  // AES-256 encrypted ZIP (WinZip AE-2) through the vendored zip.js.
  async function buildEncryptedZip(entries, password) {
    var zip = root.zip;
    if (!zip || !zip.ZipWriter) throw new Error('ZIP encryption library not loaded');
    zip.configure({ useWebWorkers: false });
    var writer = new zip.ZipWriter(new zip.Uint8ArrayWriter(), { useWebWorkers: false, zip64: false });
    for (var i = 0; i < entries.length; i++) {
      await writer.add(entries[i].name, new zip.Uint8ArrayReader(entries[i].bytes), {
        password: password,
        encryptionStrength: 3,      // AES-256
        useWebWorkers: false
      });
    }
    return await writer.close();
  }

  // entries: output of collectEntries. password: string or empty.
  // Resolves to Uint8Array of the ZIP.
  async function buildBundle(entries, password) {
    if (password) return await buildEncryptedZip(entries, password);
    return buildPlainZip(entries);
  }

  // Inspect a ZIP's central directory: [{ name, encrypted, aes, aeVersion, strength }]
  function inspectZip(bytes) {
    var b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    var dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
    var eocd = -1;
    for (var i = b.length - 22; i >= 0; i--) { if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; } }
    if (eocd < 0) throw new Error('not a zip');
    var count = dv.getUint16(eocd + 10, true);
    var p = dv.getUint32(eocd + 16, true);
    var out = [];
    var dec = new TextDecoder();
    for (var n = 0; n < count; n++) {
      if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('bad central directory');
      var flags = dv.getUint16(p + 8, true);
      var method = dv.getUint16(p + 10, true);
      var nameLen = dv.getUint16(p + 28, true);
      var extraLen = dv.getUint16(p + 30, true);
      var commentLen = dv.getUint16(p + 32, true);
      var name = dec.decode(b.subarray(p + 46, p + 46 + nameLen));
      var info = { name: name, encrypted: !!(flags & 1), method: method, aes: false, aeVersion: null, strength: null };
      var e = p + 46 + nameLen, end = e + extraLen;
      while (e + 4 <= end) {
        var id = dv.getUint16(e, true), size = dv.getUint16(e + 2, true);
        if (id === 0x9901 && size >= 7) {
          info.aes = true;
          info.aeVersion = dv.getUint16(e + 4, true);
          info.strength = b[e + 8];
        }
        e += 4 + size;
      }
      out.push(info);
      p = end + commentLen;
    }
    return out;
  }

  root.VoSealShareBundle = {
    collectEntries: collectEntries,
    readmeText: readmeText,
    bundleName: bundleName,
    buildPlainZip: buildPlainZip,
    buildBundle: buildBundle,
    inspectZip: inspectZip,
    sameBytes: sameBytes,
    VERIFY_URL: VERIFY_URL
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.VoSealShareBundle;
})(typeof window !== 'undefined' ? window : globalThis);
