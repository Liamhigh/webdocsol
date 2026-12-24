/*
 * later-anchor.js — Verum Omnis: anchor a file that was already sealed.
 *
 * A Verum Omnis seal can be applied with no internet connection (website,
 * Android app, Fraud Firewall). Such a seal is complete, but its digest was
 * never submitted to the OpenTimestamps calendars, so verification later shows
 * the Bitcoin anchor as unknown.
 *
 * When that already-sealed file is later put through verify, this module:
 *   1. recognises the existing Verum Omnis seal from the file's own bytes;
 *   2. never seals, re-seals or watermarks anything — it only reads the bytes;
 *   3. submits ONLY the SHA-256 of the exact delivered file bytes to the public
 *      OpenTimestamps calendars (the same digest the sealer submits online:
 *      the "OTS DIGEST (SHA-256)" printed on the verification certificate);
 *   4. builds the detached .ots receipt from the calendar's reply, so the
 *      receipt verifies independently at opentimestamps.org with the exact file;
 *   5. remembers, on this device only, that the digest was submitted and when.
 *
 * Anchor states are kept distinct:
 *   submitted  a calendar accepted the digest in this session (this device
 *              holds the calendar receipt); Bitcoin confirmation outstanding.
 *   pending    the calendars returned no Bitcoin attestation yet. They answer
 *              the same way for a digest that was never submitted, so this
 *              state is never called "submitted" unless a receipt shows it.
 *   confirmed  a proof carrying a Bitcoin block attestation was obtained and
 *              re-checked against the chain.
 *
 * Time wording: the seal time is the sealing device's clock. OpenTimestamps
 * proves that the fingerprint existed no later than its Bitcoin block, which is
 * at or after the moment the digest was submitted. A later anchor never proves
 * the earlier seal time, and nothing here says that it does.
 *
 * No document bytes leave the device: only the 32-byte digest is sent, and only
 * to the calendars. Browser + Node. Depends on window.VoOts (ots-proof.js).
 */
(function (global) {
  'use strict';

  var CALENDARS = [
    'https://a.pool.opentimestamps.org/digest',
    'https://b.pool.opentimestamps.org/digest',
    'https://a.pool.eternitywall.com/digest'
  ];
  var STORE_PREFIX = 'vo.laterAnchor.';

  function voOts() {
    return global.VoOts || null;
  }

  function bytesToLatin1(bytes) {
    if (typeof bytes === 'string') return bytes;
    var CHUNK = 0x8000, parts = [];
    for (var i = 0; i < bytes.length; i += CHUNK) {
      parts.push(String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK)));
    }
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

  // A PDF hex string may carry white space between its digits (PDF spec 7.3.4).
  function isHexChar(c) { return (c >= '0' && c <= '9') || (c >= 'A' && c <= 'F') || (c >= 'a' && c <= 'f'); }
  function isPdfSpace(c) { return c === ' ' || c === '\n' || c === '\r' || c === '\t' || c === '\f' || c === '\0'; }

  /**
   * Find a seal marker. Plain ASCII first; otherwise the marker as pdf-lib
   * writes it into the Info dictionary: UTF-16BE text stored as a PDF HEX
   * string (<FEFF0056...>). The hex form is matched on whole code units, so a
   * marker can never be found straddling two units, and white space inside
   * the hex string is skipped.
   * Returns { at, utf16, hexEnd } - hexEnd is where the enclosing hex string ends.
   */
  function findMarker(text, upper, marker) {
    var i = text.indexOf(marker);
    if (i >= 0) return { at: i, utf16: false };
    var want = utf16Hex(marker);
    var from = 0;
    while (from < upper.length) {
      var open = upper.indexOf('<', from);
      if (open < 0) break;
      var digits = [], pos = [], k = open + 1;
      while (k < upper.length && upper[k] !== '>' && upper[k] !== '<') {
        var c = upper[k];
        if (isHexChar(c)) { digits.push(c); pos.push(k); }
        else if (!isPdfSpace(c)) break;
        k++;
      }
      var hex = digits.join('');
      if (hex.indexOf('FEFF') === 0) {
        var j = hex.indexOf(want);
        while (j >= 0) {
          if (j % 4 === 0) return { at: pos[j], utf16: true, hexEnd: k };
          j = hex.indexOf(want, j + 1);
        }
      }
      from = open + 1;
    }
    return null;
  }

  /** Decode UTF-16BE hex code units from file offset from up to hexEnd. */
  function decodeUtf16HexRun(upper, from, hexEnd, maxUnits) {
    var out = '', unit = '';
    for (var k = from; k < hexEnd && out.length < maxUnits; k++) {
      var c = upper[k];
      if (!isHexChar(c)) continue;
      unit += c;
      if (unit.length === 4) { out += String.fromCharCode(parseInt(unit, 16)); unit = ''; }
    }
    return out;
  }

  /**
   * Recognise an existing Verum Omnis DOCUMENT seal from the raw bytes.
   * Returns { sealed, scheme, sealId, deliveredFileScheme }.
   * Detached certificates (SEAL-CERT, anchor certificates) are not documents
   * and are reported as not sealed for anchoring purposes.
   */
  function detectSealedDocument(bytes) {
    var none = { sealed: false, scheme: null, sealId: null, deliveredFileScheme: false };
    if (!bytes || !bytes.length) return none;
    var text = bytesToLatin1(bytes);
    var upper = text.toUpperCase();
    var schemes = [['VO-SEAL2|', 'v2'], ['VO-SEAL|', 'legacy']];
    for (var s = 0; s < schemes.length; s++) {
      var hit = findMarker(text, upper, schemes[s][0]);
      if (!hit) continue;
      // The whole VO-SEAL2 record (two SHA-512 values, seal id, ORIG and the
      // OTS:DELIVERED-FILE-SHA256 marker) is about 315 code units, so decode up
      // to 600 units. The previous 300-unit window cut the trailing marker off.
      var window_ = hit.utf16
        ? decodeUtf16HexRun(upper, hit.at, hit.hexEnd, 600)
        : text.substr(hit.at, 1200);
      var end = window_.search(/[)>\r\n]/);
      var subject = end > 0 ? window_.substring(0, end) : window_;
      var parts = subject.split('|');
      var sealId = null;
      for (var p = 0; p < parts.length; p++) {
        var m = /^(VO-[0-9A-F]{12})\b/.exec(parts[p].trim());
        if (m) { sealId = m[1]; break; }
      }
      return {
        sealed: true,
        scheme: schemes[s][1],
        sealId: sealId,
        deliveredFileScheme: subject.indexOf('OTS:DELIVERED-FILE-SHA256') >= 0
      };
    }
    return none;
  }

  function hex(buf) {
    var a = new Uint8Array(buf), s = '';
    for (var i = 0; i < a.length; i++) s += (a[i] < 16 ? '0' : '') + a[i].toString(16);
    return s;
  }

  /** SHA-256 hex of the exact bytes (the delivered-file OTS digest). */
  async function deliveredFileDigestHex(bytes) {
    var subtle = (global.crypto && global.crypto.subtle) || null;
    if (!subtle) throw new Error('WebCrypto is not available');
    var view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    // Copy so a sliced view hashes only its own bytes.
    var copy = new Uint8Array(view.length);
    copy.set(view);
    return hex(await subtle.digest('SHA-256', copy));
  }

  function hexToBytes(h) {
    var out = new Uint8Array(h.length / 2);
    for (var i = 0; i < h.length; i += 2) out[i / 2] = parseInt(h.substr(i, 2), 16);
    return out;
  }

  /**
   * Submit a digest to the public calendars, exactly as the seal page does:
   * each calendar in turn, 15 s each, the first acceptance wins.
   * Resolves { success, calendar, proof, submittedAt } or { success:false, error }.
   */
  async function submitDigest(digestHex, opts) {
    opts = opts || {};
    var fetchImpl = opts.fetch || (typeof fetch === 'function' ? fetch : null);
    if (!fetchImpl) return { success: false, error: 'no network client' };
    if (!/^[0-9a-f]{64}$/.test(String(digestHex || ''))) return { success: false, error: 'invalid digest' };
    var body = hexToBytes(digestHex);
    var calendars = opts.calendars || CALENDARS;
    var lastError = null;
    for (var i = 0; i < calendars.length; i++) {
      var url = calendars[i];
      try {
        var ctrl = typeof AbortController === 'function' ? new AbortController() : null;
        var to = ctrl ? setTimeout(function () { ctrl.abort(); }, opts.timeoutMs || 15000) : null;
        var res, d = null;
        // The timer runs until the body is read: a calendar that sends headers and
        // then stalls must not hold the check.
        try {
          res = await fetchImpl(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Accept': 'application/vnd.opentimestamps.v1' },
            body: body,
            signal: ctrl ? ctrl.signal : undefined
          });
          if (res.ok) d = await res.arrayBuffer();
        } finally {
          if (to) clearTimeout(to);
        }
        if (res.ok) {
          var submittedAt = (opts.now ? opts.now() : new Date()).toISOString();
          if (d.byteLength > 0) return { success: true, calendar: url, proof: new Uint8Array(d), submittedAt: submittedAt };
          lastError = 'empty calendar reply';
        } else {
          lastError = 'calendar answered ' + res.status;
        }
      } catch (e) {
        lastError = (e && e.message) ? e.message : String(e);
      }
    }
    return { success: false, error: lastError || 'All calendar servers failed' };
  }

  function storage() {
    try { return global.localStorage || null; } catch (e) { return null; }
  }

  /** The submission this device recorded for a digest, or null. */
  function rememberedSubmission(digestHex) {
    var st = storage();
    if (!st) return null;
    try {
      var raw = st.getItem(STORE_PREFIX + digestHex);
      if (!raw) return null;
      var rec = JSON.parse(raw);
      if (!rec || rec.digest !== digestHex) return null;
      if (rec.receiptB64) {
        var bin = (global.atob || function (s) { return Buffer.from(s, 'base64').toString('binary'); })(rec.receiptB64);
        var b = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
        rec.receiptBytes = b;
      }
      return rec;
    } catch (e) { return null; }
  }

  function rememberSubmission(rec) {
    var st = storage();
    if (!st) return false;
    try {
      var b64 = null;
      if (rec.receiptBytes) {
        var s = '';
        for (var i = 0; i < rec.receiptBytes.length; i++) s += String.fromCharCode(rec.receiptBytes[i]);
        b64 = (global.btoa || function (x) { return Buffer.from(x, 'binary').toString('base64'); })(s);
      }
      st.setItem(STORE_PREFIX + rec.digest, JSON.stringify({
        digest: rec.digest, sealId: rec.sealId || null, submittedAtUtc: rec.submittedAtUtc,
        calendar: rec.calendar || null, receiptB64: b64
      }));
      return true;
    } catch (e) { return false; }
  }

  /**
   * Decide whether a later anchor may be offered or performed.
   * facts: { sealed, verdict, deliveredFileScheme, encrypted, anchorState }
   * Only a file whose fingerprint MATCHES its seal, in the delivered-file
   * scheme, and whose anchor is not already confirmed, qualifies.
   */
  function eligibility(facts) {
    facts = facts || {};
    if (!facts.sealed) return { eligible: false, reason: 'no Verum Omnis seal in this file' };
    if (facts.encrypted) return { eligible: false, reason: 'password-protected delivery' };
    if (facts.verdict !== 'MATCH') return { eligible: false, reason: 'the fingerprint does not match the seal' };
    // Older seals without the marker anchored a legacy digest (or nothing).
    // They may still get a later anchor of the SHA-256 of the exact delivered
    // file, reported separately from the seal's own anchor digest.
    if (!facts.deliveredFileScheme && !facts.allowOlderScheme) return { eligible: false, reason: 'legacy seal scheme' };
    if (facts.anchorState === 'confirmed' || facts.anchorState === 'calendar' || facts.anchorState === 'chain-unavailable') {
      return { eligible: false, reason: 'already anchored in Bitcoin' };
    }
    // 'offline': the calendars' 404 replies carry no CORS header, so a browser
    // reports "no attestation" as a failed request. Allow the attempt only for
    // the same matched, already-sealed file; if the submission also fails the
    // page keeps the honest OFFLINE state and never says SUBMITTED.
    if (facts.anchorState !== 'pending' && facts.anchorState !== 'offline') return { eligible: false, reason: 'anchor status not established' };
    return { eligible: true, reason: 'sealed file with no Bitcoin attestation yet' };
  }

  // A receipt counts only when it is for this digest and carries a calendar's promise
  // (a pending attestation) or a Bitcoin attestation.
  function receiptFor(O, bytes, digestHex) {
    try {
      var sum = O.parseSummary(bytes);
      return !!(sum && sum.valid && String(sum.digestHex).toLowerCase() === digestHex && (sum.calendars.length || sum.bitcoin.length));
    } catch (e) { return false; }
  }

  /**
   * Anchor an already-sealed file later. Reads the bytes only; returns the
   * receipt. Never modifies the file.
   *
   * input: { bytes, sealId, digestHex?, fetch?, now?, calendars? }. A digestHex
   * that is not the SHA-256 of the bytes is refused.
   * result: { ok, state:'submitted'|'unreadable'|'offline', digestHex, receiptBytes,
   *           filename, submittedAtUtc, calendar, reused, error }
   * 'unreadable': a calendar answered, but no valid receipt could be made of it.
   */
  async function anchorLater(input) {
    input = input || {};
    var O = voOts();
    var digestHex = await deliveredFileDigestHex(input.bytes);
    if (input.digestHex && String(input.digestHex).toLowerCase() !== digestHex) {
      return { ok: false, state: 'offline', digestHex: digestHex, error: 'the digest is not the SHA-256 of this file' };
    }
    var sealId = input.sealId || null;
    var prior = rememberedSubmission(digestHex);
    if (prior && prior.receiptBytes && prior.receiptBytes.length && O && typeof O.parseSummary === 'function') {
      if (receiptFor(O, prior.receiptBytes, digestHex)) {
        return {
          ok: true, state: 'submitted', digestHex: digestHex, receiptBytes: prior.receiptBytes,
          filename: receiptName(sealId || prior.sealId), submittedAtUtc: prior.submittedAtUtc,
          calendar: prior.calendar, reused: true
        };
      }
    }
    var sub = await submitDigest(digestHex, input);
    if (!sub.success) {
      return { ok: false, state: 'offline', digestHex: digestHex, error: sub.error };
    }
    var receipt = null;
    try {
      receipt = O && typeof O.buildFileFromFragment === 'function'
        ? O.buildFileFromFragment(digestHex, sub.proof) : null;
    } catch (e) { receipt = null; }
    if (!receipt || !receiptFor(O, receipt, digestHex)) {
      return { ok: false, state: 'unreadable', digestHex: digestHex, error: 'a calendar answered, but not with a receipt for this file' };
    }
    var calendar = O && typeof O.normalizeCalendarUrl === 'function' ? O.normalizeCalendarUrl(sub.calendar) : sub.calendar;
    rememberSubmission({ digest: digestHex, sealId: sealId, submittedAtUtc: sub.submittedAt, calendar: calendar, receiptBytes: receipt });
    return {
      ok: true, state: 'submitted', digestHex: digestHex, receiptBytes: receipt,
      filename: receiptName(sealId), submittedAtUtc: sub.submittedAt, calendar: calendar, reused: false
    };
  }

  function receiptName(sealId) {
    return (sealId && /^VO-[0-9A-F]{12}$/.test(sealId) ? sealId : 'verum-omnis-seal') + '-later-anchor.ots';
  }

  var api = {
    CALENDARS: CALENDARS,
    detectSealedDocument: detectSealedDocument,
    deliveredFileDigestHex: deliveredFileDigestHex,
    submitDigest: submitDigest,
    eligibility: eligibility,
    anchorLater: anchorLater,
    rememberedSubmission: rememberedSubmission,
    receiptName: receiptName
  };
  global.VoLaterAnchor = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
