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

  function toBytes(b, borrow) {
    if (!b) return null;
    var v = b instanceof Uint8Array ? b : b.buffer
      ? new Uint8Array(b.buffer, b.byteOffset || 0, b.byteLength)
      : new Uint8Array(b);
    return borrow ? v : new Uint8Array(v);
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
      var b = toBytes(bytes, input.borrowBytes === true);
      if (!b || !b.length) return null;
      var n = safeName(name, fallback);
      if (PRIVATE_CERT_NAME_RE.test(n)) return null;
      if (priv && sameBytes(b, priv)) return null;
      if (used[n.toLowerCase()]) return null;
      used[n.toLowerCase()] = true;
      var entry = { name: n, bytes: b };
      entries.push(entry);
      return entry;
    }
    var sealId = input.sealId || 'VO-sealed';
    var documentEntry = add(input.sealedName || (sealId + '-sealed.pdf'), input.sealedBytes, sealId + '-sealed.pdf');
    add(input.certificateName || (baseName(input.sealedName) + '-seal-certificate.pdf'), input.certificateBytes, sealId + '-seal-certificate.pdf');
    var extras = input.extraFiles || [];
    for (var i = 0; i < extras.length; i++) {
      if (!extras[i]) continue;
      // Findings JSON and other extras keep their download names.
      add(extras[i].name, extras[i].bytes, 'extra-' + (i + 1));
    }
    var otsEntry = null;
    if (input.otsBytes) {
      var on = safeName(input.otsName, sealId + '.ots');
      if (!/\.ots$/i.test(on)) on = baseName(on) + '.ots';
      otsEntry = add(on, input.otsBytes, sealId + '.ots');
    }
    add(input.anchorCertName || (sealId + '-anchor-certificate.pdf'), input.anchorCertBytes, sealId + '-anchor-certificate.pdf');
    if (entries.length) {
      var documentFormat = input.documentFormat === 'voice' || input.documentFormat === 'pdf'
        ? input.documentFormat
        : (/\.voice$/i.test(documentEntry && documentEntry.name || '') ? 'voice' : 'pdf');
      var documentPasswordProtected = typeof input.documentPasswordProtected === 'boolean'
        ? input.documentPasswordProtected
        : /(?:protected|encrypted)\.pdf$/i.test(documentEntry && documentEntry.name || '');
      var readme = readmeText(sealId, entries.map(function (e) { return e.name; }), !!input.passwordProtected, !!otsEntry, documentEntry && documentEntry.name, otsEntry && otsEntry.name, documentFormat, documentPasswordProtected);
      entries.push({ name: 'README.txt', bytes: new TextEncoder().encode(readme) });
    }
    return entries;
  }

  function readmeText(sealId, names, passwordProtected, hasOts, deliveredName, deliveredOtsName, documentFormat, documentPasswordProtected) {
    var lines = [];
    names = names || [];
    var documentName = deliveredName || names[0] || 'sealed document';
    var otsName = hasOts ? (deliveredOtsName || '') : '';
    if (hasOts && !otsName) {
      for (var j = 0; j < names.length; j++) {
        if (/\.ots$/i.test(names[j])) { otsName = names[j]; break; }
      }
    }
    hasOts = !!hasOts;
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
    lines.push('3. Load the delivered document, ' + documentName + ', in the Verification Hub.');
    documentFormat = documentFormat === 'voice' || documentFormat === 'pdf'
      ? documentFormat
      : (/\.voice$/i.test(documentName) ? 'voice' : 'pdf');
    if (typeof documentPasswordProtected !== 'boolean') {
      documentPasswordProtected = /(?:protected|encrypted)\.pdf$/i.test(documentName);
    }
    if (documentFormat === 'voice') {
      lines.push('4. For this .voice file, enter the sender-provided password when prompted. The Hub');
      lines.push('   decrypts it on your device and checks the seal of the resulting PDF.');
    } else if (documentPasswordProtected) {
      lines.push('4. This password-protected PDF may require its PDF password. Until it is unlocked,');
      lines.push('   the Hub cannot inspect its embedded seal metadata or receipt scheme. If an .ots');
      lines.push('   receipt is included, the Hub may check it against the exact encrypted file bytes');
      lines.push('   when the receipt scheme supports that check; this does not inspect the embedded seal.');
    } else {
      lines.push('4. The Hub recomputes the file fingerprint and compares it with the embedded seal');
      lines.push('   record. Comparing the SHA-512 with a fingerprint recorded separately by the sender');
      lines.push('   can reveal later changes. A self-check cannot prove the record is true or rule out');
      lines.push('   a changed copy that was sealed again.');
    }
    if (hasOts) {
      lines.push('5. After loading the document, use “Upload the .ots receipt” and select');
      lines.push('   ' + (otsName || 'the included .ots receipt') + '. Do not drop the receipt as the document.');
      lines.push('   Only a confirmed OpenTimestamps proof shows that the fingerprint existed no later');
      lines.push('   than the confirming Bitcoin block. A pending or absent proof does not establish');
      lines.push('   a confirmed timestamp.');
    } else {
      lines.push('5. No detached .ots receipt is included for this upload step. Without a verified');
      lines.push('   OpenTimestamps proof, a confirmed timestamp is not established; the absence of');
      lines.push('   this receipt alone does not show whether another proof exists.');
    }
    lines.push('');
    lines.push('A seal is tamper-evident: comparison with a separately retained fingerprint can');
    lines.push('detect later changes. A seal does not prove the truth of the record, and its');
    lines.push('self-check cannot rule out a changed copy that was sealed again.');
    lines.push('');
    lines.push('The private certificate stays with the sender and is not included in this bundle.');
    lines.push('');
    return lines.join('\r\n');
  }

  function bundleName(sealId) {
    return safeName(sealId, 'verum-omnis') + '-sealed-bundle.zip';
  }

  // Unencrypted, stored (no compression) ZIP: synchronous, deterministic.
  function buildPlainZipParts(entries) {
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
    return parts.concat(central, [eocd]);
  }

  function buildPlainZip(entries) {
    var all = buildPlainZipParts(entries);
    var total = 0;
    for (var i = 0; i < all.length; i++) total += all[i].length;
    var out = new Uint8Array(total);
    var p = 0;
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
    buildPlainZipParts: buildPlainZipParts,
    buildBundle: buildBundle,
    inspectZip: inspectZip,
    sameBytes: sameBytes,
    VERIFY_URL: VERIFY_URL
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.VoSealShareBundle;
})(typeof window !== 'undefined' ? window : globalThis);
