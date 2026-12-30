/**
 * Verum Omnis — asking the sender for the password of a locked document.
 *
 * A phone shows only its own password box for a locked PDF, so nothing can be
 * written there. The sender therefore sends a small page with it that is not
 * locked (renderNotice), and the same link as a message. It opens the verify page. There the recipient
 * chooses the locked file, types a name and a company, and gets a request
 * (renderRequest) to send back.
 *
 *   1. The record of the request (recordText) is what is timestamped, because a
 *      PDF cannot hold a timestamp of itself. The record and its .ots receipt are
 *      both inside the PDF, and the receipt is printed on it as well.
 *   2. The name and the company are what the person typed. Nobody checked them,
 *      and the page says so. Whether a request counts as service is for a court.
 *   3. A Bitcoin block is printed only when the caller confirmed one.
 *
 * Nothing here uses the network. pdf-lib and the QR generator are passed in.
 */
(function (global) {
  'use strict';

  var PAGE = 'https://verumglobal.foundation/verify.html';
  var HEAD = 'VERUM OMNIS PASSWORD REQUEST 1';
  var RECORD_NAME = 'password-request.txt', RECEIPT_NAME = 'password-request.ots';
  var NOT_STATED = 'not stated';

  // One line of plain words: no line breaks, control characters or marks that reverse the text.
  function clean(t, max) {
    return Array.from(String(t === undefined || t === null ? '' : t)
      .replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, ' ')
      .replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, '')
      .replace(/\s+/g, ' ').trim()).slice(0, max || 100).join('');
  }
  var isHash = function (h) { return /^[0-9a-f]{128}$/.test(String(h || '')); };

  // ----- the link on the page that travels with the locked file -----
  // ?ask=<seal number>.<sealing time, UTC>.<first 32 hex of the locked file's SHA-512>
  function askLink(o) {
    var id = String(o.sealId || ''), sha = String(o.sha512 || '').toLowerCase(), t = new Date(o.sealedAt);
    if (!/^VO-[0-9A-F]{12}$/.test(id) || !isHash(sha) || isNaN(t.getTime())) return null;
    return PAGE + '?ask=' + id + '.' + t.toISOString().replace(/\.\d+Z$/, 'Z').replace(/[-:]/g, '') + '.' + sha.slice(0, 32);
  }
  function parseAsk(value) {
    var m = /^(VO-[0-9A-F]{12})\.(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z\.([0-9a-f]{32})$/.exec(String(value || ''));
    if (!m) return null;
    var iso = m[2] + '-' + m[3] + '-' + m[4] + 'T' + m[5] + ':' + m[6] + ':' + m[7] + 'Z', t = new Date(iso);
    return isNaN(t.getTime()) || t.toISOString().slice(0, 19) !== iso.slice(0, 19) ? null : { sealId: m[1], sealedAt: iso, prefix: m[8] };
  }

  // ----- the seal number and time in the locked file itself -----
  // One comment line before the last "startxref", which moves nothing that the file points to.
  // No password is needed to read it, and it is part of the bytes that are fingerprinted.
  function markPattern() { return /%VO-LOCKED\|(VO-[0-9A-F]{12})\|(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ)\nstartxref\s+\d+\s+%%EOF\s*$/; }
  function tail(bytes) { return String.fromCharCode.apply(null, bytes.subarray(Math.max(0, bytes.length - 256))); }
  function markLocked(bytes, o) {
    var t = new Date(o.sealedAt), end = tail(bytes), at = end.lastIndexOf('startxref');
    if (at < 0 || !/^VO-[0-9A-F]{12}$/.test(String(o.sealId || '')) || isNaN(t.getTime())) return bytes;
    var line = new TextEncoder().encode('%VO-LOCKED|' + o.sealId + '|' + t.toISOString().replace(/\.\d+Z$/, 'Z') + '\n');
    at += bytes.length - end.length;
    var out = new Uint8Array(bytes.length + line.length);
    out.set(bytes.subarray(0, at)); out.set(line, at); out.set(bytes.subarray(at), at + line.length);
    return readLocked(out) ? out : bytes;
  }
  function readLocked(bytes) {
    var m = markPattern().exec(tail(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)));
    return m ? { sealId: m[1], sealedAt: m[2] } : null;
  }

  // ----- the record that is timestamped -----
  var FIELDS = [
    ['name', 'Name typed'], ['company', 'Company typed'], ['sealId', 'Seal number'], ['sealedAt', 'Sealed (UTC)'],
    ['sameFile', "Same file as the sender's page names"], ['fileName', 'Locked file'], ['sha512', 'Locked file SHA-512'],
    ['requestedAt', "Requested (UTC, this device's clock)"], ['location', 'Location reported by the device'], ['checkDigest', 'Verification record SHA-256']
  ];
  /**
   * facts = { name, company, ask: parseAsk() | null, inside: readLocked() | null, fileName, sha512, requestedAt, location?, checkDigest? }
   * The seal number and time come from the locked file, or else from the sender's page.
   */
  function buildRecord(f) {
    var sha = String(f.sha512 || '').toLowerCase();
    if (!clean(f.name)) throw new Error('type your name first');
    if (!isHash(sha)) throw new Error('choose the locked file first');
    var seal = f.inside || f.ask, same = f.ask ? f.ask.prefix === sha.slice(0, 32) : null;
    return {
      name: clean(f.name, 80), company: clean(f.company, 100) || NOT_STATED,
      sealId: seal ? seal.sealId : NOT_STATED, sealedAt: seal ? seal.sealedAt : NOT_STATED,
      sameFile: same === null ? 'not compared' : same ? 'yes' : 'NO',
      fileName: clean(f.fileName, 160) || NOT_STATED, sha512: sha,
      requestedAt: f.requestedAt, location: clean(f.location, 80) || NOT_STATED, checkDigest: clean(f.checkDigest, 64) || NOT_STATED
    };
  }
  function recordText(r) {
    return HEAD + '\n' + FIELDS.map(function (f) { return f[1] + ': ' + r[f[0]]; }).join('\n') + '\n';
  }
  // Only a text that recordText would write again letter for letter is a record.
  function parseRecord(text) {
    var L = String(text || '').split('\n'), r = {};
    if (L[0] !== HEAD || L.length !== FIELDS.length + 2) return null;
    for (var i = 0; i < FIELDS.length; i++) {
      var lead = FIELDS[i][1] + ': ';
      if (L[i + 1].indexOf(lead) !== 0) return null;
      r[FIELDS[i][0]] = L[i + 1].slice(lead.length);
    }
    return recordText(r) === text && isHash(r.sha512) ? r : null;
  }
  async function digestHex(bytes) {
    var d = new Uint8Array(await global.crypto.subtle.digest('SHA-256', bytes));
    return Array.from(d, function (b) { return b.toString(16).padStart(2, '0'); }).join('');
  }

  // 2026-12-25T03:40:54Z -> 2026-12-25 03:40:54
  function utc(t) { return String(t).replace(/^(\d{4}-\d\d-\d\d)T(\d\d:\d\d:\d\d)(?:\.\d+)?Z$/, '$1 $2'); }

  function qrText(r, digest) {
    return ['PASSWORD REQUEST', 'Name: ' + r.name, 'Company: ' + r.company, 'Seal: ' + r.sealId, 'Sealed UTC: ' + utc(r.sealedAt),
      'Requested UTC: ' + utc(r.requestedAt), 'File SHA-512: ' + r.sha512, 'Request SHA-256: ' + digest, 'Check: verumglobal.foundation/verify.html'].join('\n');
  }

  // state: 'confirmed' (with block) | 'pending' | 'offline'
  function timestampLine(ots) {
    if (ots && ots.state === 'confirmed' && ots.block) {
      return 'Confirmed in Bitcoin block ' + ots.block + (ots.blockTime ? ', mined ' + utc(ots.blockTime) + ' UTC' : '') + '. This record existed no later than that.';
    }
    if (ots && ots.state === 'pending') {
      return 'Anchored to the Bitcoin blockchain by the .ots receipt below (OpenTimestamps), made with this request. Confirmation normally follows within a couple of hours. To see its block then, open this PDF at verumglobal.foundation/verify.html.';
    }
    return 'NOT timestamped: the OpenTimestamps servers could not be reached when this was made.';
  }

  // ----- drawing -----
  // Standard fonts hold Western letters only.
  var UNPRINTABLE = /[^\x20-\x7e\xa0-\xff\u2013\u2014\u2018\u2019\u201c\u201d\u2022\u2026]/;
  function safe(t) { return Array.from(String(t)).map(function (c) { return UNPRINTABLE.test(c) ? '?' : c; }).join(''); }

  async function sheet(PDFLib, qrcode, textImage) {
    var rgb = PDFLib.rgb, doc = await PDFLib.PDFDocument.create(), W = 595.28, H = 841.89, L = 56;
    var page = doc.addPage([W, H]), F = PDFLib.StandardFonts;
    var s = { doc: doc, page: page, W: W, H: H, L: L, y: H - 52,
      helv: await doc.embedFont(F.Helvetica), bold: await doc.embedFont(F.HelveticaBold), mono: await doc.embedFont(F.Courier), serif: await doc.embedFont(F.TimesRomanBold),
      // The binding navy and gold (VERUM_UI_TOKENS.md).
      NAVY: rgb(0x04 / 255, 0x0d / 255, 0x1b / 255), GOLD: rgb(0xd4 / 255, 0xa8 / 255, 0x43 / 255), LIGHT: rgb(0.85, 0.88, 0.92), MUTE: rgb(0.62, 0.69, 0.77), WHITE: rgb(1, 1, 1) };
    page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: s.NAVY });
    page.drawRectangle({ x: 0, y: H - 6, width: W, height: 6, color: s.GOLD });
    page.drawRectangle({ x: 0, y: 0, width: W, height: 6, color: s.GOLD });

    s.wrap = function (text, font, sz, max) {
      var out = [], line = '';
      safe(text).split(/\s+/).forEach(function (w) {
        while (font.widthOfTextAtSize(w, sz) > max) { // one word wider than the line: a fingerprint or a long file name
          if (line) { out.push(line); line = ''; }
          var n = w.length;
          while (n > 1 && font.widthOfTextAtSize(w.slice(0, n), sz) > max) n--;
          out.push(w.slice(0, n));
          w = w.slice(n);
        }
        var next = line ? line + ' ' + w : w;
        if (font.widthOfTextAtSize(next, sz) > max) { out.push(line); line = w; } else line = next;
      });
      if (line) out.push(line);
      return out;
    };
    s.centre = function (text, font, sz, color) {
      var t = safe(text);
      page.drawText(t, { x: (W - font.widthOfTextAtSize(t, sz)) / 2, y: s.y, size: sz, font: font, color: color });
    };
    s.para = function (text, font, sz, color, x, max) {
      s.wrap(text, font, sz, max || W - 2 * L).forEach(function (l) { page.drawText(l, { x: x || L, y: s.y, size: sz, font: font, color: color }); s.y -= sz * 1.35; });
    };
    s.code = function (data, x, y, box, level) {
      var qr = qrcode(0, level || 'M');
      qr.addData(unescape(encodeURIComponent(data))); // the generator writes one byte for each character
      qr.make();
      var n = qr.getModuleCount(), cell = box / (n + 8);
      page.drawRectangle({ x: x, y: y, width: box, height: box, color: s.WHITE });
      for (var r = 0; r < n; r++) {
        for (var c = 0; c < n; c++) {
          if (!qr.isDark(r, c)) continue;
          var run = 1;
          while (c + run < n && qr.isDark(r, c + run)) run++;
          // Each row overlaps the next a little, so no viewer shows a hairline between them.
          page.drawRectangle({ x: x + (c + 4) * cell, y: y + box - (r + 5) * cell - 0.15, width: run * cell, height: cell + 0.15, color: s.NAVY });
          c += run - 1;
        }
      }
    };
    s.link = function (url, x, y, w, h) {
      var N = PDFLib.PDFName, ctx = doc.context;
      var ref = ctx.register(ctx.obj({ Type: 'Annot', Subtype: 'Link', Rect: [x, y, x + w, y + h], Border: [0, 0, 0], F: 4,
        A: { Type: 'Action', S: 'URI', URI: PDFLib.PDFString.of(url) } }));
      var annots = page.node.lookup(N.of('Annots'));
      if (annots) annots.push(ref); else page.node.set(N.of('Annots'), ctx.obj([ref]));
    };
    // A row of the table. A name in other letters (Arabic, Chinese ...) is drawn by the browser as a picture.
    s.row = async function (label, value, font, sz) {
      page.drawText(label, { x: L, y: s.y, size: 8, font: s.bold, color: s.GOLD });
      var x = L + 118, max = W - L - x;
      if (textImage && UNPRINTABLE.test(value)) {
        var im = await textImage(value);
        if (im) {
          var pic = await doc.embedPng(im.png), h = Math.min(15, 15 * max / (15 * im.width / im.height));
          page.drawImage(pic, { x: x, y: s.y - 4, width: h * im.width / im.height, height: h });
          s.y -= 18;
          return;
        }
      }
      s.wrap(value, font || s.helv, sz || 10, max).forEach(function (l) { page.drawText(l, { x: x, y: s.y, size: sz || 10, font: font || s.helv, color: s.WHITE }); s.y -= (sz || 10) * 1.3; });
      s.y -= 4;
    };
    s.save = function (title, subject) {
      doc.setTitle(title); doc.setSubject(subject); doc.setAuthor('Verum Omnis'); doc.setProducer('Verum Omnis password request');
      return doc.save({ useObjectStreams: false }); // plain objects: simple phone readers find the link
    };
    s.centre('VERUM OMNIS', s.bold, 12, s.GOLD);
    return s;
  }

  /** The page that travels with the locked file. opts = { link, fileName, sealId, sealedAtText, textImage? } */
  async function renderNotice(PDFLib, opts) {
    var s = await sheet(PDFLib, null, opts.textImage), page = s.page;
    s.y -= 36; s.centre('The document sent with this page is locked', s.serif, 23, s.WHITE);
    s.y -= 22; s.centre('You need a password to open it. Ask the sender for it here.', s.helv, 12, s.LIGHT);
    var bw = 330, bh = 50, bx = (s.W - bw) / 2;
    s.y -= 76;
    page.drawRectangle({ x: bx, y: s.y, width: bw, height: bh, color: s.GOLD });
    s.link(opts.link, bx, s.y, bw, bh);
    var top = s.y; s.y += 19; s.centre('ASK FOR THE PASSWORD', s.bold, 16, s.NAVY); s.y = top - 34;
    // Printing this page, or saving it again, takes its links away. An address in plain words
    // stays, and some readers open one that is pressed.
    s.centre('If nothing opens when you press it, open this address in your browser:', s.helv, 11, s.LIGHT);
    var aw = s.bold.widthOfTextAtSize(PAGE, 15);
    s.y -= 26; s.centre(PAGE, s.bold, 15, s.GOLD); s.link(opts.link, (s.W - aw) / 2, s.y - 8, aw, 28);
    s.y -= 50;
    ['The Verum Omnis website opens. You need no account.',
      'Choose the locked PDF that you were sent. It stays on your device.',
      'Type your name and company, and press \u201cAsk the sender for the password\u201d.',
      'You get a PDF. Send it to the person who sent you the document. The sender then sends you the password.'
    ].forEach(function (t, i) {
      page.drawText((i + 1) + '.', { x: s.L, y: s.y, size: 11.5, font: s.bold, color: s.GOLD });
      s.para(t, s.helv, 11.5, s.WHITE, s.L + 18, s.W - 2 * s.L - 18); s.y -= 4;
    });
    s.y -= 10;
    if (opts.fileName) await s.row('LOCKED FILE', opts.fileName);
    await s.row('SEAL NUMBER', opts.sealId);
    await s.row('SEALED', opts.sealedAtText);
    // The full fingerprint is left out on purpose: a request that states it comes from the file, not from this page.
    s.y = 44;
    s.para('This page is not the document and is not sealed. It only says how to ask for the password.', s.helv, 8.5, s.MUTE);
    return s.save('How to open the locked document', 'Verum Omnis: how to ask for the password');
  }

  /**
   * The request. opts = { record, ots: { state, bytes?, block?, blockTime? }, textImage? }
   * -> { bytes, digest }
   */
  async function renderRequest(PDFLib, qrcode, opts) {
    var r = opts.record, text = recordText(r), raw = new TextEncoder().encode(text), digest = await digestHex(raw), ots = opts.ots || {};
    var s = await sheet(PDFLib, qrcode, opts.textImage);
    s.y -= 36; s.centre('Please send me the password', s.serif, 25, s.WHITE);
    s.y -= 20; s.centre('I received your locked document and ask for the password to open it.', s.helv, 11.5, s.LIGHT);
    var box = 260; s.y -= box + 16;
    s.code(qrText(r, digest), (s.W - box) / 2, s.y, box, 'L'); // much text: larger squares are read more easily than a denser code
    s.y -= 14; s.centre('The code holds the details below.', s.helv, 8.5, s.MUTE);
    s.y -= 26;
    await s.row('NAME', r.name, s.bold, 12);
    await s.row('COMPANY', r.company, s.helv, 11);
    await s.row('SEAL NUMBER', r.sealId);
    await s.row('SEALED (UTC)', utc(r.sealedAt));
    await s.row('LOCKED FILE', r.fileName);
    await s.row('LOCKED FILE SHA-512', r.sha512, s.mono, 8);
    if (r.sameFile === 'NO') await s.row('NOTE', 'This is NOT the file that the sender\u2019s page names. Its fingerprint is different.', s.bold);
    await s.row('REQUESTED (UTC)', utc(r.requestedAt) + ' (the clock of this device)');
    if (r.location !== NOT_STATED) await s.row('LOCATION', r.location + ' (reported by the device)');
    await s.row('REQUEST SHA-256', digest, s.mono, 8);
    await s.row('BITCOIN', timestampLine(ots));
    if (ots.bytes && ots.bytes.length <= 900) {
      await s.row('RECEIPT (.OTS)', btoa(String.fromCharCode.apply(null, ots.bytes)), s.mono, 5.5);
    }
    s.y = Math.min(s.y - 2, 62);
    s.para('The website calculated this fingerprint from the file on the device that made this request. The name and company are what the person typed; nobody checked them. ' +
      'The timestamp is of the request record, which is inside this PDF with its receipt. A court decides whether this is proof of service.', s.helv, 8, s.MUTE);
    var when = new Date(r.requestedAt), stamp = isNaN(when.getTime()) ? {} : { creationDate: when, modificationDate: when };
    await s.doc.attach(raw, RECORD_NAME, Object.assign({ mimeType: 'text/plain', description: 'The password request that was timestamped' }, stamp));
    if (ots.bytes) await s.doc.attach(ots.bytes, RECEIPT_NAME, Object.assign({ mimeType: 'application/octet-stream', description: 'OpenTimestamps receipt of password-request.txt' }, stamp));
    return { bytes: await s.save('Password request', 'VO-PWREQ1|' + digest), digest: digest };
  }

  /**
   * What a request PDF holds. attachments = pdf.js getAttachments().
   * -> { record, digest, receipt | null } or null when it is no request.
   */
  async function readRequest(attachments) {
    var list = Object.keys(attachments || {}).map(function (k) { return attachments[k]; });
    function get(name) { var a = list.filter(function (x) { return x && x.filename === name; }); return a.length === 1 ? new Uint8Array(a[0].content) : null; }
    var raw = get(RECORD_NAME);
    if (!raw || raw.length > 4096) return null;
    var record = parseRecord(new TextDecoder().decode(raw));
    return record ? { record: record, digest: await digestHex(raw), receipt: get(RECEIPT_NAME) } : null;
  }

  function fileName(record) {
    return 'Password-request-' + (record.sealId === NOT_STATED ? record.sha512.slice(0, 12) : record.sealId) + '.pdf';
  }

  global.VoPasswordRequest = {
    NOT_STATED: NOT_STATED, utc: utc, askLink: askLink, parseAsk: parseAsk, markLocked: markLocked, readLocked: readLocked, buildRecord: buildRecord, recordText: recordText, parseRecord: parseRecord, digestHex: digestHex,
    qrText: qrText, timestampLine: timestampLine, renderNotice: renderNotice, renderRequest: renderRequest, readRequest: readRequest, fileName: fileName
  };
})(typeof window !== 'undefined' ? window : globalThis);
