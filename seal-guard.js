/*!
 * Verum Omnis Seal Guard (VO-SG) — the enforced exit.
 *
 * Invariant:
 *   "The only genuine Verum output is a sealed output.
 *    No seal = Verum Omnis never issued it."
 *
 * Every PDF that LEAVES the system — a download link, a Web Share payload, an
 * email attachment — must carry a Verum seal marker. This module refuses to
 * release an unsealed PDF, closing the gap where build() and seal() are
 * separate calls, or a seal fallback silently produced an unmarked file. It is
 * the single sanctioned exit; route deliveries through it.
 *
 * Detection is byte-identical to the verify.html scanner: it recognises the
 * seal Subject in both plain-ASCII Info dicts and pdf-lib's UTF-16BE-hex form,
 * across the VO-SEAL2 (self-verifying original), VO-SEAL (legacy) and SEAL-CERT
 * (detached certificate) schemes.
 *
 * Note on encryption: an RC4-encrypted sealed PDF is still a sealed document —
 * its plaintext was sealed before encryption, but the marker is (correctly) no
 * longer readable in the ciphertext. Guard the PLAINTEXT sealed bytes at the
 * point of sealing; never run isSealed() against ciphertext.
 *
 * Browser + Node (CommonJS). Zero dependencies.
 */
(function (global) {
  'use strict';

  // UTF-16BE hex, 4-digit uppercase — matches how pdf-lib stores Info-dict
  // strings and how the verify page scans for them (see voUtf16Hex there).
  function utf16Hex(str) {
    var out = '';
    for (var i = 0; i < str.length; i++) {
      var h = str.charCodeAt(i).toString(16).toUpperCase();
      while (h.length < 4) h = '0' + h;
      out += h;
    }
    return out;
  }

  // Build a scannable latin1 string from raw bytes without a call-stack blowout
  // on large files (String.fromCharCode.apply has an argument-count ceiling).
  function bytesToStr(bytes) {
    if (typeof bytes === 'string') return bytes;
    var CHUNK = 0x8000, parts = [];
    for (var i = 0; i < bytes.length; i += CHUNK) {
      var slice = bytes.subarray ? bytes.subarray(i, i + CHUNK) : bytes.slice(i, i + CHUNK);
      parts.push(String.fromCharCode.apply(null, slice));
    }
    return parts.join('');
  }

  // Seal Subject prefixes that constitute a genuine Verum seal.
  var SEAL_SCHEMES = ['VO-SEAL2|', 'VO-SEAL|', 'SEAL-CERT|'];

  /**
   * True iff the bytes/string carry a recognised Verum seal marker.
   * @param {Uint8Array|string} bytesOrStr
   * @returns {boolean}
   */
  function isSealed(bytesOrStr) {
    if (!bytesOrStr || !bytesOrStr.length) return false;
    var text = bytesToStr(bytesOrStr);
    var upper = text.toUpperCase();
    for (var i = 0; i < SEAL_SCHEMES.length; i++) {
      var prefix = SEAL_SCHEMES[i];
      // plain-ASCII Info dict, e.g. "/Subject (VO-SEAL2|<hash>|VO-XXXX)"
      if (text.indexOf(prefix) !== -1) return true;
      // pdf-lib UTF-16BE-hex Info dict (hex may be written upper- or lower-case)
      if (upper.indexOf(utf16Hex(prefix)) !== -1) return true;
    }
    return false;
  }

  /**
   * True iff the bytes look like a PDF ("%PDF-" magic).
   * @param {Uint8Array|string} bytes
   * @returns {boolean}
   */
  function isPdf(bytes) {
    if (!bytes) return false;
    if (typeof bytes === 'string') return bytes.indexOf('%PDF-') === 0;
    return bytes.length >= 5 &&
      bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 &&
      bytes[3] === 0x46 && bytes[4] === 0x2D;
  }

  /**
   * Throw unless the bytes are a sealed Verum PDF. Returns true on success.
   * @param {Uint8Array|string} bytes
   * @param {string} [context] label included in the error for diagnostics
   */
  function assertSealed(bytes, context) {
    if (!isSealed(bytes)) {
      var err = new Error(
        'VerumSealGuard: refusing to release an UNSEALED document' +
        (context ? ' [' + context + ']' : '') +
        '. No seal = Verum Omnis never issued it.');
      err.code = 'VO_UNSEALED';
      throw err;
    }
    return true;
  }

  /**
   * The single sanctioned exit for browser delivery. Creates an object URL for
   * the bytes only after confirming a PDF is sealed. Non-PDF artefacts (e.g.
   * .ots receipts) pass through unchecked. Ciphertext should be delivered by
   * passing opts.preSealed=true (the plaintext was already asserted at sealing).
   *
   * @param {Uint8Array} bytes
   * @param {{filename?:string, mime?:string, preSealed?:boolean}} [opts]
   * @returns {{url:string, revoke:function}}
   */
  function sealedObjectURL(bytes, opts) {
    opts = opts || {};
    var looksPdf = isPdf(bytes) || /\.pdf$/i.test(opts.filename || '');
    if (looksPdf && !opts.preSealed) assertSealed(bytes, opts.filename || 'download');
    if (typeof Blob === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
      throw new Error('VerumSealGuard.sealedObjectURL requires a browser environment.');
    }
    var blob = new Blob([bytes], {
      type: opts.mime || (looksPdf ? 'application/pdf' : 'application/octet-stream')
    });
    var url = URL.createObjectURL(blob);
    return { url: url, revoke: function () { try { URL.revokeObjectURL(url); } catch (e) {} } };
  }

  // SHA-512 of the bytes with one stretch written over; `at` is null for none.
  async function sha512Hex(bytes, at, fill) {
    var b = new Uint8Array(bytes.length);
    b.set(bytes);
    if (at !== null && at !== undefined) for (var i = 0; i < fill.length; i++) b[at + i] = fill.charCodeAt(i);
    var c = global.crypto && global.crypto.subtle;
    if (!c) throw new Error('SHA-512 is not available in this browser');
    return Array.prototype.map.call(new Uint8Array(await c.digest('SHA-512', b)), function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
  }

  // Where `needle` stands in the bytes: its position when it is there exactly
  // once, else -1. Hex digits are compared without regard to case.
  function findOnce(bytes, needle) {
    var lo = needle.toLowerCase(), hit = -1;
    for (var p = bytes.indexOf(needle.charCodeAt(0)); p >= 0 && p <= bytes.length - needle.length; p = bytes.indexOf(needle.charCodeAt(0), p + 1)) {
      var k = 1;
      while (k < needle.length && (bytes[p + k] === needle.charCodeAt(k) || bytes[p + k] === lo.charCodeAt(k))) k++;
      if (k < needle.length) continue;
      if (hit >= 0) return -1;
      hit = p;
    }
    return hit;
  }

  /**
   * Which seal a PDF carries, and whether the file still matches it (founder
   * ruling 27, 24 December 2026: a sealed document put back in is recognised by
   * its SHA-512 and read as it is, never sealed again). The check is the one
   * verify.html runs. It compares the file with the seal inside it: it cannot
   * show that a copy was not altered and sealed again with its own hash.
   *
   * state: MATCHES, the file is byte for byte what was sealed; DIFFERS, it was
   * changed or saved again since; NO_FILE_HASH, an older VO-SEAL seal, which
   * does not carry the hash of the sealed file.
   *
   * @param {Uint8Array} bytes the whole file
   * @param {string} subject the PDF's Subject field
   * @returns {Promise<null|{sealId:string, state:string, fileSha512:string, origSha512:string|null, sealedHash:string|null}>}
   */
  async function checkSeal(bytes, subject) {
    var part = String(subject || '').split('|'), v2 = part[0] === 'VO-SEAL2', hash = String(part[1] || '').toLowerCase();
    if ((!v2 && part[0] !== 'VO-SEAL') || !/^[0-9a-f]{128}$/.test(hash) || !/^VO-[0-9A-F]{6,}$/i.test(part[2] || '')) return null;
    var orig = (part.filter(function (x) { return x.indexOf('ORIG:') === 0; })[0] || '').slice(5).toLowerCase();
    if (!v2) orig = hash;
    var out = {
      sealId: part[2].toUpperCase(), state: v2 ? 'DIFFERS' : 'NO_FILE_HASH', fileSha512: await sha512Hex(bytes),
      origSha512: /^[0-9a-f]{128}$/.test(orig) ? orig : null, sealedHash: v2 ? hash : null
    };
    if (!v2) return out;
    // The seal is written as a hash of zeros, the file is hashed, and the hash
    // is written in. The same step backwards gives the same hash, or it does not.
    var at = findOnce(bytes, utf16Hex('VO-SEAL2|' + part[1]));
    if (at >= 0 && await sha512Hex(bytes, at + utf16Hex('VO-SEAL2|').length, utf16Hex(new Array(129).join('0'))) === hash) out.state = 'MATCHES';
    return out;
  }

  /**
   * The re-seal decision. A sealed document that still matches its seal never
   * reaches this: it is left as it is. This is for a file that names a seal and
   * no longer matches it. A second seal does not replace the first, so the run
   * stops on 'block'; only a deliberate confirmation (keyed to the SHA-256 of
   * the file, so confirming one file never blesses another) seals it as a new
   * document, and the CHAIN mechanism records the seal it names. The
   * confirmation is per page session.
   *
   * @param {Array<{sealId?:string}>} existingChain the seals the file names
   * @param {string|null} confirmedForSha256 the file hash the user confirmed, if any
   * @param {string} fileSha256 SHA-256 of the file being sealed now
   * @returns {{action:'proceed'}|{action:'block'|'chain', priorSeals:string[]}}
   */
  function resealDecision(existingChain, confirmedForSha256, fileSha256) {
    var chain = Array.isArray(existingChain) ? existingChain : [];
    if (!chain.length) return { action: 'proceed' };
    var priorSeals = chain.map(function (c) { return (c && c.sealId) || 'unknown'; });
    if (confirmedForSha256 && fileSha256 && confirmedForSha256 === fileSha256) {
      return { action: 'chain', priorSeals: priorSeals };
    }
    return { action: 'block', priorSeals: priorSeals };
  }

  var api = {
    isSealed: isSealed,
    isPdf: isPdf,
    assertSealed: assertSealed,
    sealedObjectURL: sealedObjectURL,
    checkSeal: checkSeal,
    resealDecision: resealDecision,
    SEAL_SCHEMES: SEAL_SCHEMES,
    _utf16Hex: utf16Hex
  };

  global.VoSealGuard = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;

})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
