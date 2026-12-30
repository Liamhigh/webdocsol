/**
 * Verum Omnis — human verification certificate.
 *
 * The verify page has always been able to hand a machine a JSON receipt. This
 * module gives the person holding the document the same finding as a one-page
 * certificate they can print, sign and file: "this file is the file that was
 * sealed", with the fingerprint, the seal, the time, and — once Bitcoin has
 * confirmed — the block that fixes the latest time the file existed.
 *
 * Two hard rules, inherited from the Constitution and enforced in the tests:
 *
 *   1. A seal proves the truth of the record: the sealed original is an exact,
 *      byte-for-byte copy of the evidence as it existed at the anchored
 *      timestamp. Verum Omnis never accuses or gives a verdict. The
 *      canonical sentence is printed on every certificate.
 *   2. It never claims a Bitcoin time it does not have. A pending anchor is
 *      printed as pending, and the block time is printed only when the explorer
 *      check returned one (two independent explorers agreeing).
 *
 * The model is pure so it can be asserted without a browser; the renderer
 * takes pdf-lib as an argument so it can be driven with a stub.
 */
(function (global) {
  'use strict';

  // Standard fonts are WinAnsi: fold anything outside their repertoire rather
  // than letting pdf-lib throw mid-render. Same whitelist as the seal side.
  function safeText(t) {
    var s = String(t === undefined || t === null ? '' : t), out = '', i, c;
    for (i = 0; i < s.length; i++) {
      c = s.charCodeAt(i);
      out += ((c >= 0x20 && c <= 0x7e) || (c >= 0xa0 && c <= 0xff) ||
        c === 0x2013 || c === 0x2014 || c === 0x2018 || c === 0x2019 ||
        c === 0x201c || c === 0x201d || c === 0x2022 || c === 0x2026) ? s.charAt(i) : '?';
    }
    return out;
  }

  function splitHash(h) {
    var s = String(h || '').toLowerCase().replace(/[^0-9a-f]/g, '');
    if (!s) return [];
    if (s.length <= 64) return [s];
    return [s.substring(0, 64), s.substring(64)];
  }

  function humanBytes(n) {
    var b = Number(n);
    if (!isFinite(b) || b <= 0) return 'not recorded';
    if (b < 1024) return b + ' bytes';
    if (b < 1024 * 1024) return (b / 1024).toFixed(1) + ' KB';
    return (b / (1024 * 1024)).toFixed(2) + ' MB';
  }

  var NOT_PROVES =
    'A seal proves the truth of the record. The sealed original is an exact, byte-for-byte copy of the evidence as it existed at the anchored timestamp, and it can never be changed afterwards. ' +
    'Verum Omnis never accuses or issues verdicts.';

  /**
   * Build the certificate model from what the page actually knows.
   *
   * opts = {
   *   verdict:      'MATCH' | 'MISMATCH' | string,
   *   fileName, fileSize,
   *   sha512,                       // the file the person supplied
   *   sealId, sealedAt,             // from the seal metadata, when present
   *   checkedAtUtc,                 // when this page ran the check
   *   location: { lat, lon, accuracyM } | null,
   *   ots: { digest, state, blockHeight, blockTime, source, receiptName }
   * }
   */
  function buildModel(opts) {
    opts = opts || {};
    var verdict = String(opts.verdict || '').toUpperCase();
    var matched = verdict === 'MATCH';
    var ots = opts.ots || {};
    var anchorState = String(ots.state || 'unknown');
    var hasBlock = typeof ots.blockHeight === 'number' && isFinite(ots.blockHeight);
    // Confirmed means this page re-checked the block path against two explorers.
    // Attested means the receipt itself names a block but the chain could not be
    // reached from this device -- still worth printing, never called confirmed.
    var confirmed = anchorState === 'confirmed' && hasBlock;
    var attested = hasBlock && !confirmed;

    var rows = [];
    function row(label, value) {
      var lines = Array.isArray(value) ? value : [value];
      lines = lines.filter(function (l) { return l !== null && l !== undefined && String(l) !== ''; });
      if (!lines.length) return;
      rows.push({ label: label, lines: lines.map(String) });
    }

    // The recorded submission is always one the verify page made when it checked a
    // file and found no block yet. The block can come from an earlier submission of
    // the same fingerprint (the one made at sealing), and an .ots receipt holds no
    // submission time. So beside a block it is labelled as what it is, and when the
    // block is clearly older the certificate says what follows IF the device's clock
    // was right: that clock is not checked, so which submission the block confirms
    // is never stated as a fact. Ten minutes: small differences say nothing.
    function checkSubmissionRow() {
      var sub = Date.parse(String(ots.submittedAtUtc));
      var mined = confirmed && ots.blockTime ? Date.parse(String(ots.blockTime)) : NaN;
      var blockIsOlder = isFinite(sub) && isFinite(mined) && sub - mined > 10 * 60 * 1000;
      row('FINGERPRINT SENT WHEN CHECKED (UTC)', [
        String(ots.submittedAtUtc),
        'The verify page sent this fingerprint to an OpenTimestamps calendar' +
          (ots.submittedCalendar ? ' (' + String(ots.submittedCalendar) + ')' : '') +
          ' at this time, by this device\'s clock, because it had found no Bitcoin block for it yet. ' +
          'This is not the seal time. ' +
          (blockIsOlder
            ? 'It is later than the time of the Bitcoin block above. If this device\'s clock was right, that block ' +
              'confirms an earlier submission of the same fingerprint, normally the one made at sealing.'
            : 'The same fingerprint may also have been submitted earlier, at sealing; that time is not recorded here.')
      ]);
    }

    row('SEAL ID', opts.sealId && opts.sealId !== 'NONE' ? opts.sealId : 'no seal found in this file');
    row('DOCUMENT', opts.fileName || 'unnamed file');
    row('DOCUMENT SIZE', humanBytes(opts.fileSize));
    row('FILE SHA-512 (THE BYTES YOU SUPPLIED)', splitHash(opts.sha512));
    // The seal time and the anchor submission time are two different facts from
    // two different clocks, so they are printed as two separate rows. A file
    // sealed offline and anchored later has a submission time after its seal
    // time; neither row is ever merged into the other.
    var submittedLater = !!ots.submittedAtUtc;
    row('SEALED', opts.sealedAt || (submittedLater ? 'not recorded in the seal metadata read by this check' : null));
    // With a block to show, this submission is not known to be the one the block
    // confirms (see checkSubmissionRow below), so it is not printed as the anchor's.
    if (submittedLater && !hasBlock) {
      row('ANCHOR SUBMITTED (UTC)', [
        String(ots.submittedAtUtc),
        'When this digest was accepted by an OpenTimestamps calendar' +
          (ots.submittedCalendar ? ' (' + String(ots.submittedCalendar) + ')' : '') +
          '. This is the submitting device\'s clock at submission, which can be later than the seal time ' +
          'when a file sealed offline is anchored afterwards. A file sealed online was normally submitted at ' +
          'sealing too; that earlier time is not recorded here. A Bitcoin block, once confirmed, proves the ' +
          'fingerprint existed no later than that block.'
      ]);
    }
    row('CHECKED (UTC)', opts.checkedAtUtc || null);
    // Older seal without the delivered-file marker: a later anchor of this
    // file's bytes, in its own rows, separate from the seal time and from the
    // seal's own anchor digest above.
    var lfa = opts.laterFileAnchor || null;
    if (lfa && lfa.digestHex) {
      row('LATER ANCHOR OF THIS FILE\'S BYTES (SHA-256)', splitHash(lfa.digestHex));
      if (lfa.ok) {
        row('LATER ANCHOR STATUS', 'ANCHORED TO THE BITCOIN BLOCKCHAIN BY ITS .ots RECEIPT; confirmation normally follows within a couple of hours');
        if (lfa.submittedAtUtc) row('LATER ANCHOR SUBMITTED (UTC)', String(lfa.submittedAtUtc) +
          (lfa.calendar ? ' (' + String(lfa.calendar) + ')' : ''));
      } else {
        row('LATER ANCHOR STATUS', 'NO RECEIPT: no OpenTimestamps receipt could be obtained when this file was checked');
      }
      row('LATER ANCHOR NOTE', 'This seal was made without the delivered-file anchor marker. This row records a later anchor of this file\'s bytes, made at the submission time above, by the submitting device\'s clock. Only the Bitcoin block, once confirmed, shows independently that these bytes existed no later than that block. It is separate from the seal time and from the seal anchor digest, and it does not change the seal time.');
    }
    if (opts.location && isFinite(opts.location.lat) && isFinite(opts.location.lon)) {
      row('CHECKED AT (DEVICE-REPORTED LOCATION)',
        opts.location.lat.toFixed(6) + ', ' + opts.location.lon.toFixed(6) +
        (isFinite(opts.location.accuracyM) ? '  (+/- ' + Math.round(opts.location.accuracyM) + ' m)' : ''));
    }
    row('OTS DIGEST (SHA-256)', ots.digest ? [String(ots.digest)] : null);
    row('BITCOIN ANCHOR', confirmed
      ? 'CONFIRMED — Bitcoin block #' + ots.blockHeight + ', path re-checked against two independent explorers'
      : attested
        ? 'ATTESTED BY THE RECEIPT — Bitcoin block #' + ots.blockHeight +
          ', not independently re-checked from this device'
        : anchorState === 'submitted'
          ? 'ANCHORED TO THE BITCOIN BLOCKCHAIN BY ITS .ots RECEIPT — issued' +
            (ots.submittedAtUtc ? ' at ' + String(ots.submittedAtUtc) + ' (submitting device\'s clock)' : ' through OpenTimestamps') +
            '; confirmation normally follows within a couple of hours'
        : anchorState === 'pending'
          ? 'NO BLOCK FOUND YET — a new seal is normally confirmed within a couple of hours of sealing; or this digest was not submitted'
          : anchorState === 'offline'
            ? 'unknown — the calendars could not be reached from this device; upload the .ots receipt if you have it'
            : 'not established by this check');
    // The block time comes from the chain, so it is printed only after a
    // re-check. The block height is printed whenever the receipt states it.
    if (confirmed && ots.blockTime) row('BITCOIN BLOCK TIME (UTC)', ots.blockTime);
    if (ots.blockHash) row('BITCOIN BLOCK HASH', [String(ots.blockHash)]);
    // When the anchor evidence was attached, which is not the moment the file
    // was checked. Only printed when it actually happened in this session.
    if (ots.acceptedAtUtc) row('ANCHOR RECEIPT ACCEPTED (UTC)', ots.acceptedAtUtc);
    if (submittedLater && hasBlock) checkSubmissionRow();
    // The verification EVENT has its own OpenTimestamps anchor, separate from
    // the document's seal anchor above. Its rows are labelled VERIFICATION so
    // the two anchors are never read as one.
    var va = opts.verificationAnchor || null;
    if (va && va.digest) {
      var vaState = String(va.state || '');
      var vaBlock = typeof va.blockHeight === 'number' && isFinite(va.blockHeight);
      row('VERIFICATION TIME (UTC)', va.verifiedAtUtc || null);
      row('VERIFICATION CUSTODY DIGEST (SHA-256)', [String(va.digest)]);
      row('VERIFICATION ANCHOR', vaState === 'confirmed' && vaBlock
        ? 'CONFIRMED — Bitcoin block #' + va.blockHeight + ', path re-checked against two independent explorers'
        : vaState === 'attested' && vaBlock
          ? 'ATTESTED BY THE RECEIPT — Bitcoin block #' + va.blockHeight + ', not independently re-checked from this device'
          : vaState === 'submitted'
            ? 'ANCHORED TO THE BITCOIN BLOCKCHAIN BY ITS .ots RECEIPT — an OpenTimestamps calendar accepted the verification custody digest' +
              (va.submittedAtUtc ? ' at ' + String(va.submittedAtUtc) + ' (this device\'s clock)' : '') + '; confirmation normally follows within a couple of hours'
            : vaState === 'offline'
              ? 'not submitted — the calendars could not be reached when this verification ran'
              : 'not established by this check');
      if (vaState === 'submitted' && va.submittedAtUtc) row('VERIFICATION ANCHOR SUBMITTED (UTC)', String(va.submittedAtUtc));
      if (vaBlock && (vaState === 'confirmed' || vaState === 'attested')) {
        if (va.blockTime && vaState === 'confirmed') row('VERIFICATION ANCHOR BLOCK TIME (UTC)', va.blockTime);
      }
      var loc = va.location;
      if (loc && loc.captured && loc.gps) {
        row('VERIFICATION LOCATION (DEVICE-REPORTED)', String(loc.gps).replace(',', ', ') +
          (loc.accuracyM != null && isFinite(loc.accuracyM) ? '  (+/- ' + Math.round(loc.accuracyM) + ' m)' : '') +
          ' — reported by the verifying device; not independent proof of presence');
      }
      row('VERIFICATION ANCHOR NOTE',
        'This anchors the verification event record (custody digest), not the document. ' +
        'It is separate from the document seal anchor above. A confirmed Bitcoin block proves the verification record existed no later than that block.');
    }
    if (hasBlock) {
      row('PROOF OF EXISTENCE',
        'This fingerprint is fixed to Bitcoin block #' + ots.blockHeight +
        '; it existed no later than that block.' +
        (confirmed ? '' : ' The block was named by the receipt and was not re-checked from this device.'));
    }

    var proves = [];
    var firstBullet = verdict === 'MATCH'
      ? ['The fingerprint matches.',
         'The SHA-512 above was computed from the exact bytes of the file you supplied, on your own device. It is ' +
         'equal to the fingerprint recorded in the seal, so the file you hold is byte-for-byte the file that was sealed.']
      : verdict === 'CERT_MATCH'
      ? ['The fingerprint matches the seal certificate.',
         'The SHA-512 above was computed from the exact bytes of the file you supplied, on your own device. The seal of ' +
         'this file is on its certificate, and the certificate supplied with it names the same fingerprint, so the file ' +
         'you hold is byte-for-byte the file that certificate names.']
      : verdict === 'CERT_DIFFERS'
      ? ['The fingerprint does not match the seal certificate.',
         'The SHA-512 above was computed from the exact bytes of the file you supplied, on your own device. It is NOT the ' +
         'fingerprint on the certificate supplied with it: the file changed after sealing, or the certificate belongs to ' +
         'another file. Do not rely on this pair.']
      : verdict === 'TAMPERED'
        ? ['The fingerprint does not match.',
           'The SHA-512 above was computed from the exact bytes of the file you supplied, on your own device. It is ' +
           'NOT equal to the fingerprint recorded in the seal: this copy is not the sealed file, or it has been changed ' +
           'since sealing. Do not rely on it as the sealed record.']
        : ['No byte-for-byte comparison was made.',
           'This check read the file but did not compare it with a sealed fingerprint, so this certificate does not ' +
           'say whether the file you hold is the sealed copy. The SHA-512 above is still a usable fingerprint: anyone ' +
           'holding the sealed file can compute theirs and compare.'];
    proves.push(firstBullet);
    proves.push(['What SHA-512 is.',
      'A one-way hash: it turns the whole document into a fixed 128-character fingerprint that cannot be reversed. ' +
      'The same bytes always give the same fingerprint, and no practical way is known to make a different document ' +
      'with the same one.']);
    proves.push(['A public timestamp, once Bitcoin confirms it.',
      attested
        ? 'The receipt you supplied names Bitcoin block #' + ots.blockHeight + ' as the attestation for this ' +
          'fingerprint. That fixes the fingerprint to the block; the block itself was not re-checked from this ' +
          'device, so no block time is claimed here.'
        : confirmed
        ? 'The fingerprint was submitted to OpenTimestamps and is anchored in Bitcoin block #' + ots.blockHeight +
          '. That block proves the fingerprint existed no later than its block time.'
        : anchorState === 'submitted'
          ? 'An OpenTimestamps calendar accepted this fingerprint' +
            (ots.submittedAtUtc ? ' at ' + String(ots.submittedAtUtc) + ' (UTC, submitting device\'s clock)' : '') +
            ' and issued the .ots receipt that anchors it to the Bitcoin blockchain. Confirmation normally follows within a couple of hours. Once confirmed, ' +
            'the Bitcoin block proves the fingerprint existed no later than that block\'s time. The seal ' +
            'time and the anchor submission time are separate facts, printed in separate rows above.'
        : anchorState === 'pending'
          ? 'No Bitcoin block was found for this fingerprint when this certificate was made. A new seal is ' +
            'normally confirmed within a couple of hours of sealing. Once confirmed, the Bitcoin block proves the fingerprint existed no later than ' +
            "that block's time. The submission time is the sealing device's clock; the anchor does not prove it."
          : 'No Bitcoin attestation was established when this certificate was made, so no block is claimed here. ' +
            'The integrity verdict above is unaffected.']);
    proves.push(['How to check it yourself.',
      'Recompute the SHA-512 with any sha512sum tool and compare it with the value above. Upload the file to ' +
      'verumglobal.foundation/verify.html to repeat this check. To verify the timestamp independently, upload the ' +
      'exact file and its .ots receipt together at opentimestamps.org, or run an OpenTimestamps client against a ' +
      'Bitcoin node.']);

    // A certificate that only says "no comparison was made" leaves the reader
    // stuck. Say what this copy is, and what would actually settle it.
    var nextSteps = [];
    if (verdict === 'CERT_DIFFERS') {
      nextSteps.push('Ask the sender for the original file and the certificate that was issued with it, and check them again.');
    } else if (verdict === 'CERT_MATCH') {
      if (!hasBlock) {
        nextSteps.push('No Bitcoin block is recorded on this certificate. Upload the .ots receipt that came with this file on ' +
          'the verify page: a confirmed block fixes the latest time by which the file existed.');
      }
    } else if (verdict === 'TAMPERED') {
      nextSteps.push('Verify the original sealed file. A copy whose fingerprint differs cannot be shown to be the sealed record, ' +
        'and this one differs.');
    } else if (verdict !== 'MATCH') {
      nextSteps.push('This copy does not carry the seal record, so nothing could be compared. If you have the original sealed ' +
        'file, verify that instead: the original is the evidence, this copy is not.');
      nextSteps.push('A copy like this is usually a re-saved or printed version. To fix the time it existed, upload its .ots ' +
        'receipt on the verify page \u2014 a confirmed Bitcoin block proves the file existed by that block without needing the seal.');
    }
    if (verdict === 'MATCH' && !hasBlock) {
      nextSteps.push('The fingerprint matches, but no Bitcoin block is recorded on this certificate. If you have the .ots ' +
        'receipt that came with this file, upload it on the verify page and download the certificate again: the block ' +
        'fixes the latest time the file is known to have existed.');
    }

    var title = hasBlock ? 'ANCHORED VERIFICATION CERTIFICATE' : 'VERIFICATION CERTIFICATE';
    // The page can conclude more than match/mismatch. Say exactly the one thing
    // the check established: a byte-for-byte match, a byte-for-byte difference,
    // or that no fingerprint comparison happened at all.
    var VERDICTS = {
      MATCH: ['FINGERPRINT MATCHES', 'The file supplied is the file that was sealed.'],
      TAMPERED: ['FINGERPRINT DOES NOT MATCH', 'The file supplied is not the file that was sealed, or it changed after sealing.'],
      CERT_MATCH: ['FINGERPRINT MATCHES ITS CERTIFICATE', 'The file supplied is the file named on the seal certificate supplied with it.'],
      CERT_DIFFERS: ['FINGERPRINT DOES NOT MATCH THE CERTIFICATE', 'The file supplied is not the file named on the certificate supplied with it.'],
      SEAL_PRESENT: ['SEALED FILE - FINGERPRINT NOT COMPARED', 'A seal was read, but this check could not compare the file byte-for-byte.'],
      LEGACY: ['LEGACY SEAL - FINGERPRINT NOT COMPARED', 'This file carries a pre-v1.3 seal, which is not a byte-for-byte comparison.'],
      CERTIFICATE: ['CERTIFICATE READ', 'This file is a Verum Omnis certificate, not a document fingerprint check.'],
      ANCHOR_CERTIFICATE: ['ANCHOR CERTIFICATE READ', 'This file is a Verum Omnis anchor certificate, not a document fingerprint check.'],
      NO_SEAL: ['NO SEAL FOUND', 'No Verum Omnis seal was found in this file, so nothing was compared.']
    };
    var v = VERDICTS[verdict] || ['NO VERDICT RECORDED', 'This certificate records no integrity verdict.'];
    var heading = v[0];
    var sub = v[1];

    return {
      title: title,
      heading: heading,
      subhead: sub,
      matched: matched,
      verdict: verdict,
      rows: rows,
      proves: proves,
      nextSteps: nextSteps,
      notProves: NOT_PROVES,
      governance: 'GOVERNED BY CONSTITUTION V8.0 FINAL  |  ENGINE INSTRUMENT V6.1',
      footerA: 'VERUM OMNIS FOUNDATION  |  PATENT PENDING',
      footerB: 'Check this certificate and the seal at verumglobal.foundation/verify.html',
      signature: [
        'Checked by (name): ______________________________',
        'Date: ______________________'
      ],
      signatureNote: 'The machine check above is reproducible by anyone. The name and date are for the person who relied on it.'
    };
  }

  /**
   * Draw the certificate. `PDFLib` is window.PDFLib (passed in so tests can
   * supply a stub and assert the exact text that is printed).
   * Resolves to a Uint8Array.
   */
  async function render(PDFLib, opts) {
    if (!PDFLib || !PDFLib.PDFDocument) throw new Error('pdf-lib is not loaded');
    var model = buildModel(opts);
    var doc = await PDFLib.PDFDocument.create();
    var F = PDFLib.StandardFonts;
    var helv = await doc.embedFont(F.Helvetica);
    var helvBold = await doc.embedFont(F.HelveticaBold);
    var timesBold = await doc.embedFont(F.TimesRomanBold);
    var times = await doc.embedFont(F.TimesRoman);
    var timesItalic = await doc.embedFont(F.TimesRomanItalic);
    var courier = await doc.embedFont(F.Courier);
    var rgb = PDFLib.rgb;
    var NAVY = rgb(0x0e / 255, 0x1a / 255, 0x2b / 255);
    var GOLD = rgb(0xc9 / 255, 0xa2 / 255, 0x27 / 255);
    var LIGHT = rgb(0.85, 0.88, 0.92);
    var MUTE = rgb(0.55, 0.63, 0.72);
    var WHITE = rgb(1, 1, 1);
    var PW = 595.28, PH = 841.89;

    var page = null, y = 0;
    function newPage() {
      page = doc.addPage([PW, PH]);
      page.drawRectangle({ x: 0, y: 0, width: PW, height: PH, color: NAVY });
      page.drawRectangle({ x: 0, y: PH - 6, width: PW, height: 6, color: GOLD });
      page.drawRectangle({ x: 0, y: 0, width: PW, height: 6, color: GOLD });
      y = PH - 54;
    }
    function ensure(h) { if (!page || y - h < 84) newPage(); }
    function cx(t, font, size) { return (PW - font.widthOfTextAtSize(safeText(t), size)) / 2; }
    function wrap(t, font, size, maxW) {
      var words = safeText(t).split(/\s+/), lines = [], cur = '';
      for (var i = 0; i < words.length; i++) {
        var trial = cur ? cur + ' ' + words[i] : words[i];
        if (font.widthOfTextAtSize(trial, size) > maxW && cur) { lines.push(cur); cur = words[i]; }
        else cur = trial;
      }
      if (cur) lines.push(cur);
      return lines;
    }

    newPage();

    // Wordmark + title
    page.drawText('VERUM OMNIS', { x: cx('VERUM OMNIS', timesBold, 24), y: y, size: 24, font: timesBold, color: WHITE });
    y -= 16;
    var tag = 'A I   F O R E N S I C S   F O R   T R U T H';
    page.drawText(tag, { x: cx(tag, times, 8), y: y, size: 8, font: times, color: GOLD });
    y -= 14;
    page.drawLine({ start: { x: PW / 2 - 120, y: y }, end: { x: PW / 2 + 120, y: y }, thickness: 0.8, color: GOLD });
    y -= 34;
    page.drawText(model.title, { x: cx(model.title, timesBold, 20), y: y, size: 20, font: timesBold, color: GOLD });
    y -= 18;
    page.drawText(model.subhead, { x: cx(model.subhead, timesItalic, 10.5), y: y, size: 10.5, font: timesItalic, color: LIGHT });
    y -= 20;
    page.drawText(model.heading, { x: cx(model.heading, helvBold, 11), y: y, size: 11, font: helvBold, color: model.matched ? GOLD : WHITE });
    y -= 26;

    // Detail rows
    var lx = 64;
    var valueW = PW - 128;
    for (var r = 0; r < model.rows.length; r++) {
      var row = model.rows[r];
      ensure(46);
      page.drawText(safeText(row.label), { x: lx, y: y, size: 7.5, font: helvBold, color: GOLD });
      y -= 10.5;
      var mono = /SHA-512|SHA-256|SEAL ID|BITCOIN BLOCK (?:TIME|HASH)/i.test(row.label);
      var font = mono ? courier : helv;
      var size = mono ? 7.5 : 9;
      for (var i = 0; i < row.lines.length; i++) {
        var lines = wrap(row.lines[i], font, size, valueW);
        for (var j = 0; j < lines.length; j++) {
          ensure(12);
          page.drawText(safeText(lines[j]), { x: lx, y: y, size: size, font: font, color: LIGHT });
          y -= (size + 3.4);
        }
      }
      // Tight, but a fully anchored check has to stay on one page: the gold
      // label already separates each row, so the gap carries no information.
      y -= 3;
    }

    // What this proves
    ensure(40);
    y -= 4;
    page.drawText('WHAT THIS CERTIFICATE PROVES', { x: lx, y: y, size: 8.5, font: helvBold, color: GOLD });
    y -= 14;
    for (var p = 0; p < model.proves.length; p++) {
      ensure(30);
      page.drawText(safeText('- ' + model.proves[p][0]), { x: lx, y: y, size: 8, font: helvBold, color: LIGHT });
      y -= 11;
      var plines = wrap(model.proves[p][1], helv, 7.6, valueW - 12);
      for (var k = 0; k < plines.length; k++) {
        ensure(11);
        page.drawText(safeText(plines[k]), { x: lx + 10, y: y, size: 7.6, font: helv, color: MUTE });
        y -= 9.8;
      }
      y -= 2;
    }

    // What to do next — only when the check left the reader with a problem.
    if (model.nextSteps && model.nextSteps.length) {
      ensure(46);
      y -= 6;
      page.drawText('WHAT TO DO NEXT', { x: lx, y: y, size: 8.5, font: helvBold, color: GOLD });
      y -= 14;
      for (var ns = 0; ns < model.nextSteps.length; ns++) {
        var nsLines = wrap(model.nextSteps[ns], helv, 7.8, valueW);
        for (var nl = 0; nl < nsLines.length; nl++) {
          ensure(11);
          page.drawText(safeText(nsLines[nl]), { x: lx, y: y, size: 7.8, font: helv, color: LIGHT });
          y -= 9.6;
        }
        y -= 3;
      }
      y -= 4;
    }

    // What the seal proves — canonical sentence, verbatim.
    ensure(56);
    y -= 6;
    var nLines = wrap(model.notProves, timesItalic, 8.6, valueW);
    for (var n = 0; n < nLines.length; n++) {
      ensure(13);
      page.drawText(safeText(nLines[n]), { x: cx(nLines[n], timesItalic, 8.6), y: y, size: 8.6, font: timesItalic, color: WHITE });
      y -= 12.4;
    }

    // Signature block for the human who relies on it.
    ensure(56);
    y -= 14;
    page.drawLine({ start: { x: lx, y: y + 12 }, end: { x: lx + valueW, y: y + 12 }, thickness: 0.5, color: MUTE });
    y -= 2;
    for (var s = 0; s < model.signature.length; s++) {
      ensure(14);
      page.drawText(safeText(model.signature[s]), { x: lx, y: y, size: 8.4, font: helv, color: LIGHT });
      y -= 12;
    }
    var snLines = wrap(model.signatureNote, helv, 7, valueW);
    for (var q = 0; q < snLines.length; q++) {
      ensure(10);
      page.drawText(safeText(snLines[q]), { x: lx, y: y, size: 7, font: helv, color: MUTE });
      y -= 8.6;
    }

    // Footer on every page.
    var pages = doc.getPages ? doc.getPages() : null;
    var total = pages && pages.length ? pages.length : 1;
    var all = pages || [];
    for (var pi = 0; pi < all.length; pi++) {
      var pg = all[pi];
      var mini = 'VERIFICATION CERTIFICATE  ' + (opts.sealId && opts.sealId !== 'NONE' ? '|  ' + safeText(opts.sealId) : '') +
        '  |  ' + (pi + 1) + '/' + total;
      pg.drawText(mini, { x: cx(mini, helvBold, 6.6), y: 66, size: 6.6, font: helvBold, color: GOLD });
      pg.drawText(model.governance, { x: cx(model.governance, helv, 6.4), y: 56, size: 6.4, font: helv, color: MUTE });
      pg.drawText(model.footerA, { x: cx(model.footerA, helvBold, 7), y: 44, size: 7, font: helvBold, color: LIGHT });
      pg.drawText(model.footerB, { x: cx(model.footerB, helv, 7.6), y: 32, size: 7.6, font: helv, color: GOLD });
      try { // a printed web address is only text: put a real link over it
        var P = window.PDFLib, N = P.PDFName, ctx = doc.context, fw = helv.widthOfTextAtSize(model.footerB, 7.6), fx = cx(model.footerB, helv, 7.6);
        var linkRef = ctx.register(ctx.obj({ Type: 'Annot', Subtype: 'Link', Rect: [fx, 29, fx + fw, 41], Border: [0, 0, 0], F: 4,
          A: { Type: 'Action', S: 'URI', URI: P.PDFString.of('https://verumglobal.foundation/verify.html') } }));
        var annots = pg.node.lookup(N.of('Annots'));
        if (annots && annots.push) annots.push(linkRef); else pg.node.set(N.of('Annots'), ctx.obj([linkRef]));
      } catch (eLink) { /* the certificate stands without the link */ }
    }

    try { doc.setTitle('Verum Omnis Verification Certificate - ' + (opts.sealId || '')); } catch (e) {}
    try { doc.setAuthor('Verum Omnis'); } catch (e) {}
    // The subject carries the machine-readable facts so an AI reader can parse
    // the certificate exactly as it parses a seal. Same discipline as the seal.
    try {
      doc.setSubject('VO-VERIFY-CERT|' + String(opts.sha512 || '').toLowerCase() + '|' +
        (opts.sealId || '') + '|VERDICT:' + (model.verdict || 'NONE') +
        '|OTS:' + (opts.ots && opts.ots.digest ? String(opts.ots.digest).toLowerCase() : '') +
        (opts.ots && typeof opts.ots.blockHeight === 'number' && isFinite(opts.ots.blockHeight)
          ? '|BLOCK:' + opts.ots.blockHeight : ''));
    } catch (e) {}
    try { doc.setProducer('Verum Omnis Verification Service v1.3.0'); } catch (e) {}
    try { doc.setCreationDate(new Date(opts.checkedAtUtc || Date.now())); } catch (e) {}
    return await doc.save({ useObjectStreams: false });
  }

  global.VoVerifyCert = {
    buildModel: buildModel,
    render: render,
    safeText: safeText,
    NOT_PROVES: NOT_PROVES
  };
})(typeof window !== 'undefined' ? window : globalThis);
