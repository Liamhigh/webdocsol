/*
 * verify-share.js — Chain of Custody Transfer: share the sealed PDF itself.
 *
 * Builds the list of files the verify page hands to the device share sheet
 * (Web Share API with files) and decides how to share them:
 *   sender:    the sealed PDF exactly as uploaded + the verification
 *              certificate (PDF) + the verification .ots
 *   recipient: the recipient's own verification certificate (PDF) + their
 *              verification .ots, sent back to the sender.
 *
 * Chromium (Chrome on Android) only lets a page share files whose extension
 * and MIME type are on its permitted list (pdf, txt, png, ...). ".ots" is not
 * on that list, so when the browser refuses the .ots the same bytes are
 * offered as "<name>.ots.txt" (text/plain), and the page says so.
 *
 * navigator.share must be called while the tap is still "fresh", so the page
 * prepares the certificate ahead of time and the click handler calls share
 * without waiting for anything first.
 *
 * A seal proves the truth of the record. Nothing here changes the sealed file.
 */
(function (global) {
  'use strict';

  var SITE = 'https://verumglobal.foundation';

  function safeName(n, fallback) {
    n = String(n || '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').trim();
    return n || fallback;
  }

  // The name the sealed file is shared under: the uploaded file's own name; a
  // decrypted .voice file is shared as its .pdf name.
  function sealedPdfName(uploadedName, sealId) {
    var n = safeName(uploadedName, '');
    if (/\.pdf$/i.test(n)) return n;
    if (/\.voice$/i.test(n)) return n.replace(/\.voice$/i, '') + '.pdf';
    if (/[^.]\.[a-z0-9]{1,8}$/i.test(n)) return n;
    return safeName(sealId, 'sealed-document') + '.pdf';
  }

  function certificateName(sealId, role) {
    var base = (sealId && sealId !== 'NONE') ? safeName(sealId, 'unsealed') : 'unsealed';
    return base + (role === 'recipient' ? '-recipient-verification-certificate.pdf' : '-verification-certificate.pdf');
  }

  function makeFile(bytes, name, type) {
    return new File([bytes], name, { type: type });
  }

  // Same .ots bytes, named so Chromium's share sheet accepts it.
  function otsAsText(otsFile) {
    return makeFile(otsFile, otsFile.name + '.txt', 'text/plain');
  }

  function sealLabel(sealId) {
    return (sealId && sealId !== 'NONE') ? String(sealId) : 'no seal ID read';
  }

  // How the share text names the document, from the verdict this page reached.
  // A PDF with no seal, or one whose seal check did not match, is never
  // described to the recipient as a sealed document.
  function documentPhrase(sealId, verdict) {
    var id = (sealId && sealId !== 'NONE') ? ' ' + String(sealId) : '';
    switch (verdict) {
      case 'MATCH': return 'Sealed document' + id;
      case 'TAMPERED': return 'PDF' + id + ' whose seal check did not match (the file differs from its seal)';
      case 'CERT_MATCH': return 'File sealed as' + id + ' (it matches its seal certificate)';
      case 'CERT_DIFFERS': return 'File that does not match the certificate of seal' + id;
      case 'NO_SEAL': return 'File with no Verum Omnis seal found' + (id ? ' (' + String(sealId) + ')' : '');
      case 'LEGACY':
      case 'SEAL_PRESENT': return 'PDF carrying a Verum Omnis seal' + id + ' (seal present; this page did not compute a match)';
      case 'CERTIFICATE':
      case 'ANCHOR_CERTIFICATE': return 'Verum Omnis certificate file' + id;
      default: return verdict ? 'PDF' + id + ' (verification result: ' + String(verdict) + ')' : 'Sealed document' + id;
    }
  }

  function attachmentPhrase(verdict) {
    if (!verdict || verdict === 'MATCH') return 'the sealed PDF exactly as verified';
    if (verdict === 'CERTIFICATE' || verdict === 'ANCHOR_CERTIFICATE') return 'the certificate PDF exactly as verified';
    return 'the file exactly as checked';
  }

  function senderText(sealId, url, info) {
    info = info || {};
    var sealed = !info.verdict || info.verdict === 'MATCH';
    var t = (sealed ? documentPhrase(sealId, info.verdict) + ' from Verum Omnis. ' : documentPhrase(sealId, info.verdict) + '. ') +
      'Attached: ' + attachmentPhrase(info.verdict);
    if (info.certificate !== false) t += ', with its verification certificate';
    if (info.ots === 'native') t += ' and its verification .ots';
    else if (info.ots === 'txt') t += ' and its verification .ots (saved as ' + info.otsName + '; rename it to end in .ots to upload it)';
    t += '. Please verify it on your own device at ' + url +
      ' and send your verification certificate and .ots back to me.';
    return t;
  }

  function recipientText(sealId, url, info) {
    info = info || {};
    var t = 'My verification of ' + (info.verdict && info.verdict !== 'MATCH' ? documentPhrase(sealId, info.verdict).replace(/^Sealed/, 'sealed') : 'sealed document ' + sealLabel(sealId)) +
      (info.verifiedAtUtc ? ', checked ' + info.verifiedAtUtc + ' (UTC)' : '') +
      (info.location ? ', at ' + info.location : '') + '. Attached: my verification certificate';
    if (info.ots === 'native') t += ' and my verification .ots';
    else if (info.ots === 'txt') t += ' and my verification .ots (saved as ' + info.otsName + '; rename it to end in .ots to upload it)';
    t += '. Verify the document yourself at ' + url;
    return t;
  }

  function canShareFiles(nav, files) {
    try {
      return !!(nav && typeof nav.share === 'function' && typeof nav.canShare === 'function' && nav.canShare({ files: files }));
    } catch (e) { return false; }
  }

  /*
   * Choose the file set the browser will accept.
   * parts = { pdf: File|null, certificate: File|null, ots: File|null }
   * Returns { mode: 'files'|'download', files: File[], ots: 'native'|'txt'|'missing'|'none', omitted: [] }
   */
  function planShare(nav, parts, role) {
    var omitted = [];
    var base = [];
    if (role !== 'recipient') {
      if (parts.pdf) base.push(parts.pdf); else omitted.push('sealed PDF');
    }
    if (parts.certificate) base.push(parts.certificate); else omitted.push('certificate');
    var otsState = parts.ots ? null : (parts.otsPending ? 'missing' : (parts.otsUnavailable ? 'unavailable' : 'none'));
    if (parts.ots && canShareFiles(nav, base.concat([parts.ots]))) {
      return { mode: 'files', files: base.concat([parts.ots]), ots: 'native', otsName: parts.ots.name, omitted: omitted };
    }
    if (parts.ots) {
      var alt = otsAsText(parts.ots);
      if (canShareFiles(nav, base.concat([alt]))) {
        return { mode: 'files', files: base.concat([alt]), ots: 'txt', otsName: alt.name, omitted: omitted };
      }
      otsState = 'unshared';
    }
    if (base.length && canShareFiles(nav, base)) {
      return { mode: 'files', files: base, ots: otsState || 'unshared', otsName: parts.ots ? parts.ots.name : null, omitted: omitted };
    }
    // A share sheet that takes one file only gets the document (or, for a recipient, the certificate).
    if (base.length > 1 && canShareFiles(nav, [base[0]])) {
      return { mode: 'files', files: [base[0]], ots: otsState || 'unshared', otsName: parts.ots ? parts.ots.name : null, omitted: omitted.concat(['certificate']) };
    }
    return { mode: 'download', files: base.concat(parts.ots ? [parts.ots] : []), ots: parts.ots ? 'native' : (otsState || 'none'), otsName: parts.ots ? parts.ots.name : null, omitted: omitted };
  }

  function describePlan(plan, role) {
    var notes = [];
    var what = role === 'recipient' ? 'your verification certificate' : 'the sealed PDF and verification certificate';
    if (plan.mode === 'files') {
      if (plan.ots === 'txt') notes.push('This browser does not allow .ots files in its share sheet, so the verification .ots is attached as ' + plan.otsName + ' (same bytes; rename it to end in .ots).');
      else if (plan.ots === 'missing') notes.push('The verification .ots is not ready yet (the OpenTimestamps calendars have not answered), so it was not attached. Download it below once it appears and send it separately.');
      else if (plan.ots === 'unavailable') notes.push('No verification .ots was produced for this verification (the OpenTimestamps calendars did not return a receipt), so none was attached.');
      else if (plan.ots === 'unshared') notes.push('The verification .ots could not be attached to the share. Download it below and send it separately.');
      if (plan.omitted.length) notes.push('Not attached: ' + plan.omitted.join(', ') + '.');
    } else {
      notes.push('This browser cannot share files, so ' + what + (plan.ots === 'native' ? ' and the verification .ots' : '') + ' were downloaded and the verify link was copied. Attach the downloaded files to your email, WhatsApp or other message.');
      if (plan.ots === 'missing') notes.push('The verification .ots is not ready yet (the OpenTimestamps calendars have not answered).');
      if (plan.ots === 'unavailable') notes.push('No verification .ots was produced for this verification (the OpenTimestamps calendars did not return a receipt).');
      if (plan.omitted.length) notes.push('Not available: ' + plan.omitted.join(', ') + '.');
    }
    return notes.join(' ');
  }


  // Store-only ZIP (no compression), the same format the seal page uses for
  // its bundle download: several files are saved as ONE download, because
  // separate downloads trip the browser's multiple-download prompt.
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

  // entries: [{ name, bytes: Uint8Array }] -> Blob (application/zip)
  function zipBundle(entries) {
    var enc = new TextEncoder();
    var parts = [], central = [], offset = 0;
    var DOS_TIME = 0, DOS_DATE = 33; // fixed 1 Jan 1980 - deterministic
    for (var i = 0; i < entries.length; i++) {
      var nameBytes = enc.encode(entries[i].name);
      var data = entries[i].bytes instanceof Uint8Array ? entries[i].bytes : new Uint8Array(entries[i].bytes);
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
    ev.setUint32(0, 0x06054b50, true); ev.setUint16(4, 0, true); ev.setUint16(6, 0, true);
    ev.setUint16(8, entries.length, true); ev.setUint16(10, entries.length, true);
    ev.setUint32(12, cdSize, true); ev.setUint32(16, offset, true); ev.setUint16(20, 0, true);
    return new Blob(parts.concat(central, [eocd]), { type: 'application/zip' });
  }

  function bundleZipName(sealId, role) {
    var base = (sealId && sealId !== 'NONE') ? safeName(sealId, 'verum-omnis') : 'verum-omnis';
    return base + (role === 'recipient' ? '-recipient-verification-bundle.zip' : '-sealed-bundle.zip');
  }

  // Large bundles: email and WhatsApp reject big attachments (about 20-25 MB).
  // Above this total the page suggests putting the files on the sender's own
  // cloud storage (Drive or any cloud app in the share sheet). No server.
  var LARGE_BUNDLE_BYTES = 20 * 1024 * 1024;

  function bundleBytes(files) {
    var total = 0;
    (files || []).forEach(function (f) { if (f && typeof f.size === 'number') total += f.size; });
    return total;
  }

  function isLargeBundle(files) {
    return bundleBytes(files) > LARGE_BUNDLE_BYTES;
  }

  function humanSize(n) {
    if (n >= 1024 * 1024) return (n / (1024 * 1024)).toFixed(1) + ' MB';
    if (n >= 1024) return (n / 1024).toFixed(0) + ' KB';
    return n + ' bytes';
  }

  var LARGE_BUNDLE_NOTE = 'Too big for email? Choose Drive (or any cloud app) in the share sheet, then send the recipient the Drive link. ' +
    'The recipient should download the original file from Drive (not a preview or a printed copy) and verify it on this site. ' +
    'You can also tap Download all and upload the files to your cloud storage yourself.';

  function largeBundleNote(files) {
    if (!isLargeBundle(files)) return '';
    return 'These files total ' + humanSize(bundleBytes(files)) + '. ' + LARGE_BUNDLE_NOTE;
  }


  // ===== "Upload to my Google Drive" (no backend) =====
  // The public OAuth client ID of the web app (not a secret). While it is empty the
  // button stays hidden and the share-sheet Drive path is used.
  var VO_GOOGLE_CLIENT_ID = '715952346786-v3ip0s8jlomvdpemi70ntu6mu78035mm.apps.googleusercontent.com';
  var DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
  var DRIVE_LINK_TEXT = 'Download the original file from Drive and check it at verumglobal.foundation/verify.html';

  function driveEnabled(clientId) {
    return typeof clientId === 'string' && clientId.trim().length > 0;
  }

  // Named from the verdict on the page: a PDF with no seal is not called sealed.
  function driveLinkText(link, sealId, verdict) {
    return documentPhrase(sealId, verdict) + '. ' + DRIVE_LINK_TEXT + '\n' + link;
  }

  // Every Drive request is bounded: a request that hangs is aborted and
  // reported as an upload error, so the button is re-enabled.
  var DRIVE_TIMEOUT_MS = 60000;
  var DRIVE_UPLOAD_TIMEOUT_MS = 300000;

  function driveTimeoutError(what, ms) {
    var e = new Error(what + ' timed out after ' + Math.round(ms / 1000) + ' seconds');
    e.driveTimeout = true;
    return e;
  }

  // With `json`, the reply is read inside the time limit too.
  async function driveFetch(fetchImpl, url, opts, what, timeoutMs, json) {
    var ms = timeoutMs || DRIVE_TIMEOUT_MS;
    opts = opts || {};
    var ctrl = (typeof AbortController === 'function') ? new AbortController() : null;
    var timer = null;
    var timeout = new Promise(function (_, reject) {
      timer = setTimeout(function () {
        if (ctrl) { try { ctrl.abort(); } catch (e) {} }
        reject(driveTimeoutError(what, ms));
      }, ms);
    });
    var reqOpts = {};
    for (var k in opts) { if (Object.prototype.hasOwnProperty.call(opts, k)) reqOpts[k] = opts[k]; }
    if (ctrl) reqOpts.signal = ctrl.signal;
    try {
      var res = await Promise.race([Promise.resolve().then(function () { return fetchImpl(url, reqOpts); }), timeout]);
      if (!res.ok) {
        var detail = '';
        try { detail = String(await Promise.race([res.text(), timeout])).slice(0, 200); } catch (e) { if (e && e.driveTimeout) throw e; }
        throw new Error(what + ' failed (HTTP ' + res.status + ')' + (detail ? ': ' + detail : ''));
      }
      return json ? await Promise.race([res.json(), timeout]) : res;
    } catch (e) {
      if (ctrl && e && e.name === 'AbortError') throw driveTimeoutError(what, ms);
      throw e;
    } finally {
      clearTimeout(timer);
    }
  }

  // Resumable upload of one file's exact bytes into a folder.
  async function driveUploadFile(fetchImpl, token, folderId, file) {
    var start = await driveFetch(fetchImpl,
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,name,webViewLink,webContentLink',
      {
        method: 'POST',
        headers: {
          'Authorization': 'Bearer ' + token,
          'Content-Type': 'application/json; charset=UTF-8',
          'X-Upload-Content-Type': file.type || 'application/octet-stream'
        },
        body: JSON.stringify({ name: file.name, mimeType: file.type || 'application/octet-stream', parents: folderId ? [folderId] : [] })
      }, 'Starting the Drive upload of ' + file.name);
    var location = start.headers && typeof start.headers.get === 'function' ? start.headers.get('Location') : null;
    if (!location) throw new Error('Drive did not return an upload address for ' + file.name);
    return driveFetch(fetchImpl, location, {
      method: 'PUT',
      headers: { 'Content-Type': file.type || 'application/octet-stream' },
      body: file
    }, 'Uploading ' + file.name + ' to Drive', DRIVE_UPLOAD_TIMEOUT_MS, true);
  }

  // Best effort: delete a folder this app created (drive.file lets the app
  // delete only files it created), so a failed upload leaves no partial copy.
  async function driveDeleteFile(fetchImpl, token, id) {
    try {
      var res = await driveFetch(fetchImpl, 'https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(id), {
        method: 'DELETE',
        headers: { 'Authorization': 'Bearer ' + token }
      }, 'Removing the incomplete Drive folder');
      return !!res;
    } catch (e) {
      // 404: already gone.
      return /HTTP 404/.test(e && e.message || '');
    }
  }

  /*
   * Create a folder in the user's own Drive and upload the files into it.
   * The folder is made viewable by anyone with the link ONLY when
   * opts.shareWithLink === true, which the page sets only after the user has
   * agreed that anyone with the link can view and download the files.
   * Otherwise the files stay private in the user's Drive.
   * If anything fails, the folder created by this attempt (and the files in
   * it) is removed, so a retry does not leave duplicate partial bundles.
   * files: File[] (sealed PDF first, then certificate, then .ots)
   */
  async function uploadBundleToDrive(opts) {
    var fetchImpl = opts.fetch || (typeof fetch === 'function' ? fetch.bind(global) : null);
    if (!fetchImpl) throw new Error('fetch is not available');
    if (!opts.token) throw new Error('no Google access token');
    var files = (opts.files || []).filter(Boolean);
    if (!files.length) throw new Error('nothing to upload');
    var shareWithLink = opts.shareWithLink === true;
    var folder = null;
    var uploaded = [];
    try {
      folder = await driveFetch(fetchImpl, 'https://www.googleapis.com/drive/v3/files?fields=id,webViewLink', {
        method: 'POST',
        headers: { 'Authorization': 'Bearer ' + opts.token, 'Content-Type': 'application/json; charset=UTF-8' },
        body: JSON.stringify({ name: opts.folderName || 'Verum Omnis sealed document', mimeType: 'application/vnd.google-apps.folder' })
      }, 'Creating the Drive folder', DRIVE_TIMEOUT_MS, true);
      for (var i = 0; i < files.length; i++) {
        if (opts.onProgress) { try { opts.onProgress(i, files.length, files[i].name); } catch (e) {} }
        uploaded.push(await driveUploadFile(fetchImpl, opts.token, folder.id, files[i]));
      }
      if (shareWithLink) {
        await driveFetch(fetchImpl, 'https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(folder.id) + '/permissions', {
          method: 'POST',
          headers: { 'Authorization': 'Bearer ' + opts.token, 'Content-Type': 'application/json; charset=UTF-8' },
          body: JSON.stringify({ role: 'reader', type: 'anyone' })
        }, 'Creating the Drive link');
      }
    } catch (err) {
      if (folder && folder.id) {
        var removed = await driveDeleteFile(fetchImpl, opts.token, folder.id);
        try {
          err.message = err.message + (removed
            ? '. The incomplete folder from this attempt was removed from your Drive'
            : '. An incomplete folder from this attempt may remain in your Drive');
        } catch (e2) {}
      }
      throw err;
    }
    var pdf = uploaded[0] || {};
    var folderLink = folder.webViewLink || ('https://drive.google.com/drive/folders/' + folder.id);
    return {
      folderId: folder.id,
      folderLink: folderLink,
      sharedWithLink: shareWithLink,
      pdfWebViewLink: pdf.webViewLink || null,
      pdfWebContentLink: shareWithLink ? (pdf.webContentLink || (pdf.id ? 'https://drive.google.com/uc?id=' + pdf.id + '&export=download' : null)) : null,
      files: uploaded
    };
  }

  global.VoVerifyShare = {
    VO_GOOGLE_CLIENT_ID: VO_GOOGLE_CLIENT_ID,
    DRIVE_SCOPE: DRIVE_SCOPE,
    DRIVE_LINK_TEXT: DRIVE_LINK_TEXT,
    driveEnabled: driveEnabled,
    driveLinkText: driveLinkText,
    uploadBundleToDrive: uploadBundleToDrive,
    DRIVE_TIMEOUT_MS: DRIVE_TIMEOUT_MS,
    zipBundle: zipBundle,
    bundleZipName: bundleZipName,
    documentPhrase: documentPhrase,

    LARGE_BUNDLE_BYTES: LARGE_BUNDLE_BYTES,
    bundleBytes: bundleBytes,
    isLargeBundle: isLargeBundle,
    largeBundleNote: largeBundleNote,
    SITE: SITE,
    sealedPdfName: sealedPdfName,
    certificateName: certificateName,
    makeFile: makeFile,
    otsAsText: otsAsText,
    senderText: senderText,
    recipientText: recipientText,
    canShareFiles: canShareFiles,
    planShare: planShare,
    describePlan: describePlan
  };
})(typeof window !== 'undefined' ? window : globalThis);
