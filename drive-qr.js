/**
 * Verum Omnis — a page with a QR code for a file on the sender's own Google Drive.
 *
 * The person pastes the link of a file they put on their Drive. This module makes
 * a one-page PDF to print or send: whoever scans the code opens that file on
 * Google Drive and downloads it from there. When the same file was checked on the
 * verify page, the PDF also names its seal and fingerprint and carries a second,
 * smaller code that opens the check.
 *
 *   1. Only a Google Drive link is accepted, and it is written again from its
 *      parts, so the code never opens anything else.
 *   2. Verum Omnis has not opened the link and does not hold the file. The page
 *      says so, and never calls a file sealed that did not pass the check.
 *
 * Nothing here uses the network. pdf-lib and the QR generator are passed in.
 */
(function (global) {
  'use strict';

  var ID = '[A-Za-z0-9_-]{10,}';

  // -> { ok: true, url, kind: 'file' | 'folder' } or { ok: false, error }
  function parseDriveLink(input) {
    var text = String(input === undefined || input === null ? '' : input).trim();
    function no(error) { return { ok: false, error: error }; }
    if (!text) return no('Paste the Google Drive link first.');
    // People paste the whole message that came with the link.
    var found = text.match(/(?:https?:\/\/)?(?:drive|docs)\.google\.com\/[^\s<>"']+/i);
    // The name must stand on its own: not "evil-drive.google.com" or "x.com/drive.google.com/".
    var before = found && found.index > 0 ? text.charAt(found.index - 1) : '';
    if (!found || (before && !/[\s<("'\[:]/.test(before))) {
      return no('This is not a Google Drive link. In Google Drive, open the file\u2019s menu, tap Share, then Copy link.');
    }
    // The full stop or bracket of the sentence around the link is not part of it.
    var u, address = found[0].replace(/[^A-Za-z0-9_\/=-]+$/, '');
    try { u = new URL(address.replace(/^http:/i, 'https:').replace(/^(?!https:)/i, 'https://')); } catch (e) {
      return no('This link could not be read. Copy it again from Google Drive.');
    }
    var path = u.pathname, m, id = null, kind = 'file', url = null;
    if (u.hostname === 'drive.google.com') {
      if ((m = path.match(new RegExp('/folders/(' + ID + ')(?:/|$)')))) { id = m[1]; kind = 'folder'; }
      else if ((m = path.match(new RegExp('^/file/(?:u/\\d+/)?d/(' + ID + ')(?:/|$)')))) id = m[1];
      else if (/^\/(?:open|uc|folderview)$/.test(path) && new RegExp('^' + ID + '$').test(u.searchParams.get('id') || '')) {
        id = u.searchParams.get('id');
        if (path === '/folderview') kind = 'folder';
      }
      // An open?id= link does not say whether it is a file or a folder: it stays as it is.
      if (id) url = kind === 'folder' ? 'https://drive.google.com/drive/folders/' + id
        : (path === '/open' ? 'https://drive.google.com/open?id=' + id : 'https://drive.google.com/file/d/' + id + '/view');
    } else if (u.hostname === 'docs.google.com') {
      m = path.match(new RegExp('^/(document|spreadsheets|presentation)/(?:u/\\d+/)?d/(' + ID + ')(?:/|$)'));
      if (m) { id = m[2]; url = 'https://docs.google.com/' + m[1] + '/d/' + id + '/view'; }
    }
    if (!url) {
      return no('This link opens Google Drive itself, not one file or folder. Open the file\u2019s menu, tap Share, then Copy link.');
    }
    // Older shared files open only with this key.
    var key = u.searchParams.get('resourcekey');
    if (key && /^[A-Za-z0-9_-]{1,80}$/.test(key)) url += (url.indexOf('?') < 0 ? '?' : '&') + 'resourcekey=' + key;
    return { ok: true, url: url, kind: kind };
  }

  // Said of the file only what the verify page established.
  function documentLine(facts) {
    if (!facts) return null;
    var matched = facts.verdict === 'MATCH' || facts.verdict === 'CERT_MATCH';
    if (matched) return 'Checked by the sender on the Verum Omnis verify page: the file matches its seal.';
    if (facts.verdict === 'TAMPERED' || facts.verdict === 'CERT_DIFFERS') return 'Checked by the sender on the Verum Omnis verify page: the file does NOT match its seal.';
    return 'The Verum Omnis verify page did not confirm a seal on this file.';
  }

  /**
   * opts = { link, kind, fileName?, facts?: { verdict, sealId, sha512, fileName, fileSize, verifyUrl } }
   */
  function buildModel(opts) {
    var f = opts.facts || null;
    var folder = opts.kind === 'folder';
    var matched = !!f && (f.verdict === 'MATCH' || f.verdict === 'CERT_MATCH');
    var name = String(opts.fileName || (f && f.fileName) || '').trim();
    var rows = [];
    if (name) rows.push(['FILE', name + (f && f.fileSize ? '  (' + size(f.fileSize) + ')' : '')]);
    if (f) {
      if (f.sealId && f.sealId !== 'NONE') rows.push(['SEAL ID', f.sealId]);
      rows.push(['CHECK', documentLine(f)]);
      if (f.sha512) rows.push(['SHA-512', String(f.sha512).toLowerCase()]);
    }
    return {
      title: matched ? 'Scan to download the sealed file' : (folder ? 'Scan to open the files' : 'Scan to download the file'),
      rows: rows,
      steps: [
        'Point your phone\u2019s camera at the large code and tap the link it shows.',
        folder ? 'Google Drive opens the folder. Tap a file, then tap its download button.' : 'Google Drive opens the file. Tap the download button.',
        f && f.verifyUrl
          ? 'Check what you downloaded: scan the small code, then choose the file. The page tells you if it is the same file.'
          : 'If the file is sealed, check it: open verumglobal.foundation/verify.html and choose the file you downloaded.'
      ],
      notes: [
        'If Google Drive asks you to request access, ask the sender to set the file to \u201cAnyone with the link\u201d.',
        'The person who sent this page made it and chose the link. Verum Omnis has not opened the link and does not hold the file. This page is not a sealed document.'
      ]
    };
  }

  function size(n) {
    if (n < 1024) return n + ' bytes';
    return n < 1048576 ? (n / 1024).toFixed(1) + ' KB' : (n / 1048576).toFixed(2) + ' MB';
  }

  // Standard fonts hold Western letters only; anything else becomes "?".
  function safe(t) {
    return String(t).replace(/[^\x20-\x7e\xa0-\xff\u2013\u2014\u2018\u2019\u201c\u201d\u2022\u2026]/g, '?');
  }

  async function render(PDFLib, qrcode, opts) {
    var model = buildModel(opts), rgb = PDFLib.rgb;
    var doc = await PDFLib.PDFDocument.create();
    var W = 595.28, H = 841.89, L = 56;
    var page = doc.addPage([W, H]);
    var helv = await doc.embedFont(PDFLib.StandardFonts.Helvetica);
    var bold = await doc.embedFont(PDFLib.StandardFonts.HelveticaBold);
    var mono = await doc.embedFont(PDFLib.StandardFonts.Courier);
    var serif = await doc.embedFont(PDFLib.StandardFonts.TimesRomanBold);
    // The binding navy and gold (VERUM_UI_TOKENS.md).
    var NAVY = rgb(0x04 / 255, 0x0d / 255, 0x1b / 255), GOLD = rgb(0xd4 / 255, 0xa8 / 255, 0x43 / 255);
    var LIGHT = rgb(0.85, 0.88, 0.92), MUTE = rgb(0.62, 0.69, 0.77), WHITE = rgb(1, 1, 1);
    page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: NAVY });
    page.drawRectangle({ x: 0, y: H - 6, width: W, height: 6, color: GOLD });
    page.drawRectangle({ x: 0, y: 0, width: W, height: 6, color: GOLD });

    function wrap(text, font, sz, max) {
      var out = [], line = '';
      safe(text).split(/\s+/).forEach(function (w) {
        while (font.widthOfTextAtSize(w, sz) > max) { // one word wider than the line: a link or a long file name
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
    }
    function centre(text, font, sz, y, color) {
      page.drawText(text, { x: (W - font.widthOfTextAtSize(text, sz)) / 2, y: y, size: sz, font: font, color: color });
    }
    function code(data, x, y, box) {
      var qr = qrcode(0, 'M');
      qr.addData(data);
      qr.make();
      var n = qr.getModuleCount(), cell = box / (n + 8);
      page.drawRectangle({ x: x, y: y, width: box, height: box, color: WHITE });
      for (var r = 0; r < n; r++) {
        for (var c = 0; c < n; c++) {
          if (!qr.isDark(r, c)) continue;
          var run = 1;
          while (c + run < n && qr.isDark(r, c + run)) run++;
          // Each row overlaps the next a little, so no viewer shows a hairline between them.
          page.drawRectangle({ x: x + (c + 4) * cell, y: y + box - (r + 5) * cell - 0.15, width: run * cell, height: cell + 0.15, color: NAVY });
          c += run - 1;
        }
      }
    }
    function link(url, x, y, w, h) {
      var N = PDFLib.PDFName, ctx = doc.context;
      var ref = ctx.register(ctx.obj({ Type: 'Annot', Subtype: 'Link', Rect: [x, y, x + w, y + h], Border: [0, 0, 0],
        A: { Type: 'Action', S: 'URI', URI: PDFLib.PDFString.of(url) } }));
      var annots = page.node.lookup(N.of('Annots'));
      if (annots) annots.push(ref); else page.node.set(N.of('Annots'), ctx.obj([ref]));
    }

    var y = H - 52;
    centre('VERUM OMNIS', bold, 12, y, GOLD);
    y -= 34;
    centre(model.title, serif, 25, y, WHITE);
    var box = 250;
    y -= 24 + box;
    code(opts.link, (W - box) / 2, y, box);
    link(opts.link, (W - box) / 2, y, box, box);
    y -= 20;
    centre('Or open this link:', helv, 9, y, MUTE);
    var urlLines = wrap(opts.link, helv, 9, W - 2 * L), top = y;
    urlLines.forEach(function (l) { y -= 12; centre(l, helv, 9, y, LIGHT); });
    link(opts.link, L, y - 3, W - 2 * L, top - y);

    y -= 26;
    var check = opts.facts && opts.facts.verifyUrl ? 104 : 0;
    var textW = W - 2 * L - (check ? check + 18 : 0), stepTop = y;
    if (check) {
      code(opts.facts.verifyUrl, W - L - check, y - check + 10, check);
      link(opts.facts.verifyUrl, W - L - check, y - check + 10, check, check);
      page.drawText('3. Check the file', { x: W - L - check + (check - bold.widthOfTextAtSize('3. Check the file', 8.5)) / 2, y: y - check - 2, size: 8.5, font: bold, color: GOLD });
    }
    model.steps.forEach(function (s, i) {
      page.drawText((i + 1) + '.', { x: L, y: y, size: 11.5, font: bold, color: GOLD });
      wrap(s, helv, 11.5, textW - 18).forEach(function (l) { page.drawText(l, { x: L + 18, y: y, size: 11.5, font: helv, color: WHITE }); y -= 15; });
      y -= 5;
    });
    if (check) y = Math.min(y, stepTop - check - 16);

    if (model.rows.length) {
      y -= 2;
      page.drawLine({ start: { x: L, y: y + 8 }, end: { x: W - L, y: y + 8 }, thickness: 0.5, color: MUTE });
      y -= 9;
      model.rows.forEach(function (row) {
        var isHash = row[0] === 'SHA-512', font = isHash ? mono : helv, sz = isHash ? 8 : 10;
        page.drawText(row[0], { x: L, y: y, size: 8, font: bold, color: GOLD });
        var lines = wrap(row[1], font, sz, W - 2 * L - 62);
        if (row[0] === 'FILE' && lines.length > 3) { lines = lines.slice(0, 3); lines[2] = lines[2].slice(0, -3) + '...'; }
        lines.forEach(function (l) { page.drawText(l, { x: L + 62, y: y, size: sz, font: font, color: LIGHT }); y -= sz + 3; });
        y -= 4;
      });
    }
    y = Math.min(y, 100);
    model.notes.forEach(function (t) {
      wrap(t, helv, 8.5, W - 2 * L).forEach(function (l) { page.drawText(l, { x: L, y: y, size: 8.5, font: helv, color: MUTE }); y -= 11; });
      y -= 4;
    });

    doc.setTitle('Verum Omnis - ' + model.title);
    doc.setAuthor('Made by the sender on verumglobal.foundation');
    return await doc.save({ useObjectStreams: false });
  }

  function pdfName(facts) {
    var id = facts && facts.sealId && facts.sealId !== 'NONE' ? String(facts.sealId).replace(/[^A-Za-z0-9._-]/g, '_') : 'google-drive';
    return id + '-download-page.pdf';
  }

  global.VoDriveQr = { parseDriveLink: parseDriveLink, buildModel: buildModel, render: render, pdfName: pdfName };
})(typeof window !== 'undefined' ? window : globalThis);
