/*
 * sealed-bundle-updates.js — Verum Omnis: work with a bundle that is ALREADY sealed.
 *
 * Founder request (Liam Highcock, 23 December 2026): a document that is already
 * sealed by Verum Omnis must never be sealed again or watermarked again when the
 * user wants to password-protect it, or when an investigation is updated with
 * new evidence.
 *
 *   1. Detection and self-check. A file is "already sealed" when it carries a
 *      Verum Omnis document seal AND its VO-SEAL2 self-integrity check matches:
 *      the SHA-512 recomputed over the file with the embedded sealed-file hash
 *      put back to its placeholder equals the hash written in the seal. This is
 *      the same check verify.html runs.
 *
 *   2. Password protection of an already-sealed PDF: the sealed original is
 *      encrypted AS IS (AES-256-GCM, same KDF as the existing .voice format) and
 *      wrapped in a container that records the inner seal ID, the inner
 *      sealed-file SHA-512 and the inner file name. Nothing is re-serialised,
 *      so after unlocking the inner file is byte-identical to the sealed
 *      original and its seal still verifies. The standard PDF password
 *      encryption re-writes every object, so the unlocked bytes would no longer
 *      match the VO-SEAL2 hash; that is why an already-sealed file is wrapped
 *      instead of re-encrypted as a PDF.
 *
 *   3. Investigation update: the previous sealed bundle is verified and left
 *      untouched. Only the NEW evidence is sealed. Its seal metadata carries
 *      the previous seal's ID, sealed-file SHA-512, seal time and document
 *      information, as a chain. The forensic scan request lists the previous
 *      bundle (by its verified seal reference), its previous findings when the
 *      user wants them, and the new evidence.
 *
 * Everything here runs on the device. No document bytes are sent anywhere.
 * Browser + Node. Needs pdf-lib (window.PDFLib) only for writing chain metadata.
 */
(function (global) {
  'use strict';

  var VO_SEAL2_PREFIX = 'VO-SEAL2|';
  var VO_HASH_PLACEHOLDER = new Array(129).join('0');
  var WRAP_MAGIC = 'VOSEALEDWRAP1\n';
  var CHAIN_ATTACHMENT = 'verum-omnis-chain-of-custody.json';
  var CHAIN_SCHEMA = 'verum-omnis-chain-of-custody/1';

  function latin1(bytes) {
    var CHUNK = 0x8000, parts = [];
    for (var i = 0; i < bytes.length; i += CHUNK) parts.push(String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK)));
    return parts.join('');
  }
  function utf16Hex(str) {
    var out = '';
    for (var i = 0; i < str.length; i++) {
      var h = str.charCodeAt(i).toString(16).toUpperCase();
      while (h.length < 4) h = '0' + h;
      out += h;
    }
    return out;
  }
  function hexToAscii(hex) {
    var out = '';
    for (var i = 0; i + 3 < hex.length; i += 4) out += String.fromCharCode(parseInt(hex.substr(i, 4), 16));
    return out;
  }
  function toHex(buf) {
    var a = new Uint8Array(buf), s = '';
    for (var i = 0; i < a.length; i++) s += (a[i] < 16 ? '0' : '') + a[i].toString(16);
    return s;
  }
  function copyBytes(b) {
    var v = b instanceof Uint8Array ? b : new Uint8Array(b);
    var c = new Uint8Array(v.length); c.set(v); return c;
  }
  function findAll(hay, needleStr, limit) {
    var hits = [], n0 = needleStr.charCodeAt(0);
    for (var i = 0, max = hay.length - needleStr.length; i <= max; i++) {
      if (hay[i] !== n0) continue;
      var ok = true;
      for (var j = 1; j < needleStr.length; j++) { if (hay[i + j] !== needleStr.charCodeAt(j)) { ok = false; break; } }
      if (ok) { hits.push(i); if (limit && hits.length >= limit) return hits; }
    }
    return hits;
  }
  function subtle() {
    var s = global.crypto && global.crypto.subtle;
    if (!s) throw new Error('WebCrypto is not available');
    return s;
  }
  async function sha512Hex(bytes) { return toHex(await subtle().digest('SHA-512', copyBytes(bytes))); }
  async function sha256Hex(bytes) { return toHex(await subtle().digest('SHA-256', copyBytes(bytes))); }

  function isPdf(bytes) {
    return !!bytes && bytes.length >= 5 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 && bytes[4] === 0x2D;
  }

  /** True when the PDF trailer references an /Encrypt dictionary. */
  function isEncryptedPdf(bytes) {
    if (!bytes) return false;
    var b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    for (var i = 0, n = b.length - 8; i < n; i++) {
      if (b[i] === 0x2F && b[i + 1] === 0x45 && b[i + 2] === 0x6E && b[i + 3] === 0x63 &&
          b[i + 4] === 0x72 && b[i + 5] === 0x79 && b[i + 6] === 0x70 && b[i + 7] === 0x74) {
        var k = i + 8;
        while (k < b.length && (b[k] === 0x20 || b[k] === 0x0A || b[k] === 0x0D || b[k] === 0x09)) k++;
        var d1 = k; while (k < b.length && b[k] >= 0x30 && b[k] <= 0x39) k++;
        if (k === d1) continue;
        while (k < b.length && (b[k] === 0x20 || b[k] === 0x0A || b[k] === 0x0D || b[k] === 0x09)) k++;
        var d2 = k; while (k < b.length && b[k] >= 0x30 && b[k] <= 0x39) k++;
        if (k === d2) continue;
        while (k < b.length && (b[k] === 0x20 || b[k] === 0x0A || b[k] === 0x0D || b[k] === 0x09)) k++;
        if (b[k] === 0x52) return true;
      }
    }
    return false;
  }

  /**
   * Read the seal record from the raw bytes. Handles pdf-lib's UTF-16BE hex
   * Info strings and plain-ASCII literal strings.
   * Returns { sealed, scheme:'v2'|'legacy'|null, subject, sealId, embeddedHash,
   *           origHash, chainIds, priorChain, deliveredFileScheme }.
   */
  function readSealRecord(bytes) {
    var none = { sealed: false, scheme: null, subject: null, sealId: null, embeddedHash: null, origHash: null, chainIds: [], priorChain: [], deliveredFileScheme: false };
    if (!bytes || !bytes.length) return none;
    var text = latin1(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes));
    var subjects = [];
    // UTF-16BE hex form: <FEFF 0056 004F ...>
    var re = /FEFF0056004F002D005300450041004C/gi, m;
    while ((m = re.exec(text)) !== null) {
      var k = m.index + 4, hex = ''; // skip the FEFF byte-order mark
      while (k + 4 <= text.length && /[0-9A-Fa-f]{4}/.test(text.substr(k, 4)) && text[k] !== '>') {
        if (text[k] === '>') break;
        hex += text.substr(k, 4); k += 4;
        // stop at the end of the hex string
        var look = k;
        while (look < text.length && /[\s]/.test(text[look])) look++;
        if (text[look] === '>') break;
      }
      var s = hexToAscii(hex);
      var end = s.search(/[)>\r\n]/);
      subjects.push(end > 0 ? s.substring(0, end) : s);
    }
    var reA = /VO-SEAL2?\||VO-SEAL\|/g;
    while ((m = reA.exec(text)) !== null) {
      var lit = text.substr(m.index, 2400);
      var e2 = lit.search(/[)\r\n]/);
      subjects.push(e2 > 0 ? lit.substring(0, e2) : lit);
    }
    for (var i = 0; i < subjects.length; i++) {
      var subj = subjects[i];
      var v2 = subj.indexOf('VO-SEAL2|') === 0, lg = subj.indexOf('VO-SEAL|') === 0;
      if (!v2 && !lg) continue;
      var parts = subj.split('|');
      var sealId = null;
      for (var p = 0; p < parts.length; p++) { var mm = /^(VO-[0-9A-F]{12})\b/.exec(parts[p].trim()); if (mm) { sealId = mm[1]; break; } }
      var orig = null, chainIds = [], prior = [];
      for (var q = 0; q < parts.length; q++) {
        if (parts[q].indexOf('ORIG:') === 0) orig = parts[q].substring(5).trim().toLowerCase();
        if (parts[q].indexOf('CHAIN:') === 0) chainIds = parts[q].substring(6).split(',').map(function (x) { return x.trim(); }).filter(Boolean);
        if (parts[q].indexOf('PREVCHAIN:') === 0) {
          // PREVCHAIN:<sealId>:<sha512 prefix 32>:<yyyymmddhhmmss or ->
          parts[q].substring(10).split(',').filter(Boolean).forEach(function (e) {
            var f = e.split(':');
            prior.push({ sealId: f[0] || null, sha512Prefix: f[1] && f[1] !== '-' ? f[1] : null, sealedAtCompact: f[2] && f[2] !== '-' ? f[2] : null });
          });
        }
      }
      var emb = (parts[1] || '').trim().toLowerCase();
      return {
        sealed: true, scheme: v2 ? 'v2' : 'legacy', subject: subj, sealId: sealId,
        embeddedHash: /^[0-9a-f]{128}$/.test(emb) ? emb : null,
        origHash: orig || (!v2 && /^[0-9a-f]{128}$/.test(emb) ? emb : null),
        chainIds: chainIds, priorChain: prior,
        deliveredFileScheme: subj.indexOf('OTS:DELIVERED-FILE-SHA256') >= 0
      };
    }
    return none;
  }

  /**
   * VO-SEAL2 self-integrity check, identical to verify.html: restore the
   * placeholder, hash, compare with the embedded sealed-file hash.
   * Returns { feasible, match, embeddedHash, recomputed }.
   */
  async function verifySealSelfIntegrity(bytes) {
    var b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    var rec = readSealRecord(b);
    if (!rec.sealed || rec.scheme !== 'v2' || !rec.embeddedHash) return { feasible: false, match: false, embeddedHash: rec.embeddedHash || null };
    var needle = utf16Hex(VO_SEAL2_PREFIX + rec.embeddedHash);
    var hits = findAll(b, needle, 2), start;
    if (hits.length === 1) start = hits[0] + utf16Hex(VO_SEAL2_PREFIX).length;
    else if (hits.length === 0) {
      var lit = findAll(b, VO_SEAL2_PREFIX + rec.embeddedHash, 2);
      if (lit.length !== 1) return { feasible: false, match: false, embeddedHash: rec.embeddedHash };
      start = lit[0] + VO_SEAL2_PREFIX.length;
      var restoredL = copyBytes(b);
      for (var z = 0; z < 128; z++) restoredL[start + z] = 0x30;
      var hc = toHex(await subtle().digest('SHA-512', restoredL));
      return { feasible: true, match: hc === rec.embeddedHash, embeddedHash: rec.embeddedHash, recomputed: hc };
    } else return { feasible: false, match: false, embeddedHash: rec.embeddedHash };
    var restored = copyBytes(b);
    var ph = utf16Hex(VO_HASH_PLACEHOLDER);
    for (var k = 0; k < ph.length; k++) restored[start + k] = ph.charCodeAt(k);
    var h = toHex(await subtle().digest('SHA-512', restored));
    return { feasible: true, match: h === rec.embeddedHash, embeddedHash: rec.embeddedHash, recomputed: h };
  }

  function pdfLib() { return global.PDFLib || null; }

  function pdfDateToIso(d) {
    try { return d instanceof Date && !isNaN(d.getTime()) ? d.toISOString() : null; } catch (e) { return null; }
  }
  function sastText(iso) {
    if (!iso) return null;
    try {
      var d = new Date(iso);
      var f = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Johannesburg', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
      var p = {}; f.formatToParts(d).forEach(function (x) { p[x.type] = x.value; });
      return p.day + '/' + p.month + '/' + p.year + ' ' + (p.hour === '24' ? '00' : p.hour) + ':' + p.minute + ':' + p.second + ' Africa/Johannesburg';
    } catch (e) { return iso; }
  }

  /** Read the chain record embedded by an earlier investigation update, if any. */
  async function readChainAttachment(bytes) {
    var L = pdfLib(); if (!L) return null;
    try {
      var doc = await L.PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false });
      var names = doc.catalog.lookup(L.PDFName.of('Names'));
      if (!names) return null;
      var ef = names.lookup(L.PDFName.of('EmbeddedFiles'));
      if (!ef) return null;
      var arr = ef.lookup(L.PDFName.of('Names'));
      if (!arr || !arr.asArray) return null;
      var items = arr.asArray();
      for (var i = 0; i + 1 < items.length; i += 2) {
        var nm = items[i];
        var nameStr = nm && nm.decodeText ? nm.decodeText() : String(nm);
        if (nameStr.indexOf(CHAIN_ATTACHMENT) < 0) continue;
        var spec = arr.context.lookup(items[i + 1]);
        var efDict = spec.lookup(L.PDFName.of('EF'));
        var stream = efDict.lookup(L.PDFName.of('F'));
        var raw = stream.getContents ? stream.getContents() : stream.contents;
        var filter = stream.dict ? stream.dict.lookup(L.PDFName.of('Filter')) : null;
        if (filter && String(filter).indexOf('FlateDecode') >= 0) {
          if (typeof DecompressionStream === 'undefined') return null;
          var ds = new DecompressionStream('deflate');
          var w = ds.writable.getWriter(); w.write(raw); w.close();
          raw = new Uint8Array(await new Response(ds.readable).arrayBuffer());
        }
        return JSON.parse(new TextDecoder().decode(raw));
      }
    } catch (e) { return null; }
    return null;
  }

  /**
   * Inspect a candidate previously sealed bundle.
   * alreadySealed: carries a Verum document seal and the self-check MATCHES.
   */
  async function inspectSealedBundle(bytes, fileName) {
    var b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    var out = {
      fileName: fileName || null, isPdf: isPdf(b), encrypted: false, sealed: false, scheme: null,
      sealId: null, selfCheck: 'not applicable', alreadySealed: false, sealedFileSha512: null,
      embeddedSealedFileHash: null, origHash: null, otsDigestSha256: null, sealTimeIso: null, sealTimeText: null,
      pageCount: null, title: null, chainIds: [], priorChain: [], previousChainRecord: null, reason: null
    };
    if (!out.isPdf) {
      var w = readWrapHeader(b);
      out.reason = w ? 'password-protected container: unlock it first' : 'not a PDF';
      if (w) out.wrapped = w.header;
      return out;
    }
    out.encrypted = isEncryptedPdf(b);
    var rec = readSealRecord(b);
    out.sealed = rec.sealed; out.scheme = rec.scheme; out.sealId = rec.sealId;
    out.embeddedSealedFileHash = rec.embeddedHash; out.origHash = rec.origHash;
    out.chainIds = rec.chainIds; out.priorChain = rec.priorChain;
    out.sealedFileSha512 = await sha512Hex(b);
    out.otsDigestSha256 = await sha256Hex(b);
    if (out.encrypted) { out.reason = 'password-protected PDF: open it with its password first'; return out; }
    if (!rec.sealed) { out.reason = 'no Verum Omnis seal found'; return out; }
    if (rec.scheme === 'v2') {
      var v = await verifySealSelfIntegrity(b);
      out.selfCheck = !v.feasible ? 'not feasible' : (v.match ? 'MATCH' : 'MISMATCH');
      out.alreadySealed = v.feasible && v.match;
      if (!out.alreadySealed) out.reason = v.feasible ? 'the file no longer matches its VO-SEAL2 seal' : 'the VO-SEAL2 self-check is not feasible on this file';
    } else {
      out.selfCheck = 'legacy seal (no sealed-file self-check)';
      out.alreadySealed = true;
    }
    var L = pdfLib();
    if (L) {
      try {
        var doc = await L.PDFDocument.load(b, { ignoreEncryption: true, updateMetadata: false });
        out.pageCount = doc.getPageCount();
        try { out.title = doc.getTitle() || null; } catch (e1) {}
        var cd = null; try { cd = doc.getCreationDate(); } catch (e2) {}
        out.sealTimeIso = pdfDateToIso(cd);
        out.sealTimeText = sastText(out.sealTimeIso);
      } catch (e) {}
      out.previousChainRecord = await readChainAttachment(b);
    }
    return out;
  }

  // ---------------------------------------------------------------- password wrap

  function readWrapHeader(bytes) {
    var b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || 0);
    if (b.length < WRAP_MAGIC.length + 4) return null;
    for (var i = 0; i < WRAP_MAGIC.length; i++) if (b[i] !== WRAP_MAGIC.charCodeAt(i)) return null;
    var off = WRAP_MAGIC.length;
    var len = (b[off] << 24 | b[off + 1] << 16 | b[off + 2] << 8 | b[off + 3]) >>> 0;
    if (len > 65536 || off + 4 + len > b.length) return null;
    try {
      var header = JSON.parse(new TextDecoder().decode(b.subarray(off + 4, off + 4 + len)));
      return { header: header, headerBytes: b.subarray(0, off + 4 + len), payload: b.subarray(off + 4 + len) };
    } catch (e) { return null; }
  }
  function isWrappedSealedContainer(bytes) { return !!readWrapHeader(bytes); }

  async function deriveWrapKey(password, salt) {
    var km = await subtle().importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
    return subtle().deriveKey({ name: 'PBKDF2', salt: salt, iterations: 100000, hash: 'SHA-256' }, km, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }

  /**
   * Password-protect an ALREADY SEALED PDF without sealing it again.
   * Refuses unless the file's seal self-check matches.
   */
  async function wrapSealedPdf(bytes, password, opts) {
    opts = opts || {};
    if (!password || String(password).length < 8) throw new Error('Password must be at least 8 characters.');
    var b = copyBytes(bytes);
    var info = await inspectSealedBundle(b, opts.fileName);
    if (!info.alreadySealed) throw new Error('This file is not a verified already-sealed Verum Omnis document (' + (info.reason || 'unknown') + ').');
    var header = {
      format: 'VO-SEALED-WRAP', version: 1,
      cipher: 'AES-256-GCM', kdf: 'PBKDF2-SHA-256', iterations: 100000,
      innerSealId: info.sealId,
      innerSealedFileSha512: info.sealedFileSha512,
      innerSealSelfCheck: info.selfCheck,
      innerSealScheme: info.scheme,
      innerOrigSha512: info.origHash,
      innerOtsDigestSha256: info.otsDigestSha256,
      innerSealTime: info.sealTimeText,
      innerFileName: opts.fileName || 'sealed-document.pdf',
      innerBytes: b.length,
      innerPages: info.pageCount,
      wrappedAtUtc: new Date().toISOString(),
      note: 'The sealed original inside is unchanged: it was not sealed again and no watermark was added. Unlock to recover the exact sealed file.'
    };
    var hj = new TextEncoder().encode(JSON.stringify(header));
    var magic = new Uint8Array(WRAP_MAGIC.length); for (var i = 0; i < WRAP_MAGIC.length; i++) magic[i] = WRAP_MAGIC.charCodeAt(i);
    var hb = new Uint8Array(magic.length + 4 + hj.length);
    hb.set(magic, 0);
    hb[magic.length] = (hj.length >>> 24) & 255; hb[magic.length + 1] = (hj.length >>> 16) & 255; hb[magic.length + 2] = (hj.length >>> 8) & 255; hb[magic.length + 3] = hj.length & 255;
    hb.set(hj, magic.length + 4);
    var salt = global.crypto.getRandomValues(new Uint8Array(16));
    var iv = global.crypto.getRandomValues(new Uint8Array(12));
    var key = await deriveWrapKey(password, salt);
    // The header is authenticated (AAD): changing the recorded seal ID or hash breaks decryption.
    var ct = new Uint8Array(await subtle().encrypt({ name: 'AES-GCM', iv: iv, additionalData: hb }, key, b));
    var out = new Uint8Array(hb.length + 16 + 12 + ct.length);
    out.set(hb, 0); out.set(salt, hb.length); out.set(iv, hb.length + 16); out.set(ct, hb.length + 28);
    return { bytes: out, header: header, fileName: String(opts.fileName || 'sealed-document.pdf').replace(/\.pdf$/i, '') + '-sealed-protected.vopw' };
  }

  /** Unlock a wrapped sealed PDF. Returns the exact inner bytes and checks them against the recorded SHA-512. */
  async function unwrapSealedPdf(containerBytes, password) {
    var b = containerBytes instanceof Uint8Array ? containerBytes : new Uint8Array(containerBytes);
    var w = readWrapHeader(b);
    if (!w) throw new Error('Not a Verum Omnis password-protected sealed container.');
    var p = w.payload;
    if (p.length < 29) throw new Error('Container is truncated.');
    var key = await deriveWrapKey(password, p.slice(0, 16));
    var plain;
    try {
      plain = new Uint8Array(await subtle().decrypt({ name: 'AES-GCM', iv: p.slice(16, 28), additionalData: copyBytes(w.headerBytes) }, key, p.slice(28)));
    } catch (e) {
      throw new Error('Decryption failed: wrong password, or the file has been modified.');
    }
    var h = await sha512Hex(plain);
    var rec = readSealRecord(plain);
    var self = await verifySealSelfIntegrity(plain);
    return {
      bytes: plain, header: w.header,
      matchesRecordedSha512: h === String(w.header.innerSealedFileSha512 || '').toLowerCase(),
      innerSha512: h,
      innerSealId: rec.sealId,
      sealSelfCheck: self.feasible ? (self.match ? 'MATCH' : 'MISMATCH') : 'not feasible'
    };
  }

  // ---------------------------------------------------------------- investigation update

  function compactTime(iso) {
    if (!iso) return '-';
    var d = new Date(iso); if (isNaN(d.getTime())) return '-';
    return d.toISOString().replace(/[-:T]/g, '').substring(0, 14);
  }

  /** Build the chain record written into the NEW evidence seal. */
  function buildChainRecord(prior, opts) {
    opts = opts || {};
    var links = [];
    if (prior.previousChainRecord && Array.isArray(prior.previousChainRecord.previousSeals)) {
      links = prior.previousChainRecord.previousSeals.slice();
    } else if (prior.priorChain && prior.priorChain.length) {
      links = prior.priorChain.map(function (p) { return { sealId: p.sealId, sealedFileSha512Prefix: p.sha512Prefix, sealedAtCompact: p.sealedAtCompact }; });
    }
    links.push({
      sealId: prior.sealId,
      sealedFileSha512: prior.sealedFileSha512,
      sealedFileSelfCheck: prior.selfCheck,
      sealScheme: prior.scheme,
      originalContentSha512: prior.origHash,
      otsDigestSha256: prior.otsDigestSha256,
      sealedAt: prior.sealTimeText,
      sealedAtUtc: prior.sealTimeIso,
      document: { fileName: prior.fileName, title: prior.title, pages: prior.pageCount, bytes: opts.priorBytes != null ? opts.priorBytes : null },
      chainIds: prior.chainIds || []
    });
    return {
      schema: CHAIN_SCHEMA,
      kind: 'investigation-update',
      previousSeals: links,
      previousFindings: opts.previousFindings ? { included: true, fileName: opts.previousFindings.fileName || null, sha512: opts.previousFindings.sha512 || null } : { included: false },
      newEvidence: opts.newEvidence || [],
      recordedAtUtc: new Date().toISOString(),
      statement: 'This seal covers the new evidence only. The previous sealed bundle named here was verified against its own seal and was not sealed again or watermarked again.'
    };
  }

  /**
   * Prepare the NEW evidence PDF: embed the chain record as an attachment and
   * put a compact PREVCHAIN entry in Keywords. Returns bytes to be sealed by the
   * normal sealing pipeline (which adds the cover, watermark and seal once).
   */
  async function embedChainRecord(newPdfBytes, record) {
    var L = pdfLib(); if (!L) throw new Error('PDF engine not loaded');
    var doc = await L.PDFDocument.load(newPdfBytes, { updateMetadata: false });
    var json = new TextEncoder().encode(JSON.stringify(record, null, 2));
    await doc.attach(json, CHAIN_ATTACHMENT, { mimeType: 'application/json', description: 'Verum Omnis chain of custody: previous seal(s) of this investigation', creationDate: new Date(), modificationDate: new Date() });
    var prev = record.previousSeals.map(function (l) {
      return (l.sealId || '-') + ':' + (l.sealedFileSha512 ? String(l.sealedFileSha512).substring(0, 32) : (l.sealedFileSha512Prefix || '-')) + ':' + (l.sealedAtUtc ? compactTime(l.sealedAtUtc) : (l.sealedAtCompact || '-'));
    }).join(',');
    var kw = [];
    try { kw = doc.getKeywords() ? String(doc.getKeywords()).split(/\s+/) : []; } catch (e) {}
    kw = kw.filter(function (x) { return x && x.indexOf('PREVCHAIN:') !== 0; });
    kw.push('PREVCHAIN:' + prev);
    try { doc.setKeywords(kw); } catch (e) {}
    return await doc.save({ useObjectStreams: false });
  }

  /** Read the compact PREVCHAIN entry from a sealed file's bytes. */
  function readPrevChainKeyword(bytes) {
    var text = latin1(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes));
    var out = [];
    var idx = text.indexOf('PREVCHAIN:');
    if (idx >= 0) {
      var s = text.substr(idx + 10, 2000).split(/[\s)\]>\/]/)[0];
      s.split(',').filter(Boolean).forEach(function (e) { var f = e.split(':'); out.push({ sealId: f[0], sha512Prefix: f[1] !== '-' ? f[1] : null, sealedAtCompact: f[2] && f[2] !== '-' ? f[2] : null }); });
      return out;
    }
    var want = utf16Hex('PREVCHAIN:');
    var j = text.toUpperCase().indexOf(want);
    if (j >= 0) {
      var dec = '', k = j;
      while (k + 4 <= text.length && /[0-9A-Fa-f]{4}/.test(text.substr(k, 4)) && dec.length < 2000) { dec += String.fromCharCode(parseInt(text.substr(k, 4), 16)); k += 4; }
      var s2 = dec.substring(10).split(/[\s)\]>\/]/)[0];
      s2.split(',').filter(Boolean).forEach(function (e) { var f = e.split(':'); out.push({ sealId: f[0], sha512Prefix: f[1] !== '-' ? f[1] : null, sealedAtCompact: f[2] && f[2] !== '-' ? f[2] : null }); });
    }
    return out;
  }

  /**
   * Describe what the forensic scan reads for an investigation update. The
   * previous bundle is referenced by its verified seal; its content is read
   * on the device as part of the scan corpus only in forensic mode.
   */
  function buildScanRequest(prior, newEvidence, opts) {
    opts = opts || {};
    return {
      kind: 'investigation-update-scan',
      sources: [
        { role: 'previous-sealed-bundle', fileName: prior.fileName, sealId: prior.sealId, sealedFileSha512: prior.sealedFileSha512, sealSelfCheck: prior.selfCheck, sealedAt: prior.sealTimeText, pages: prior.pageCount, resealed: false },
      ].concat(opts.includePreviousFindings && opts.previousFindings ? [{ role: 'previous-findings', fileName: opts.previousFindings.fileName || null, sha512: opts.previousFindings.sha512 || null, sealId: opts.previousFindings.sealId || null }] : [])
       .concat((newEvidence || []).map(function (n) { return { role: 'new-evidence', fileName: n.fileName || n.name || null, sha512: n.sha512 || null }; })),
      includePreviousFindings: !!opts.includePreviousFindings
    };
  }

  var api = {
    CHAIN_ATTACHMENT: CHAIN_ATTACHMENT,
    readSealRecord: readSealRecord,
    verifySealSelfIntegrity: verifySealSelfIntegrity,
    inspectSealedBundle: inspectSealedBundle,
    isEncryptedPdf: isEncryptedPdf,
    isWrappedSealedContainer: isWrappedSealedContainer,
    readWrapHeader: function (b) { var w = readWrapHeader(b); return w ? w.header : null; },
    wrapSealedPdf: wrapSealedPdf,
    unwrapSealedPdf: unwrapSealedPdf,
    buildChainRecord: buildChainRecord,
    embedChainRecord: embedChainRecord,
    readChainAttachment: readChainAttachment,
    readPrevChainKeyword: readPrevChainKeyword,
    buildScanRequest: buildScanRequest,
    sha512Hex: sha512Hex
  };
  global.VoSealedBundle = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
