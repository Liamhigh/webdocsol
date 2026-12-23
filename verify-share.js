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

  var SITE = 'https://www.verumglobal.foundation';

  function safeName(n, fallback) {
    n = String(n || '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').trim();
    return n || fallback;
  }

  // The name the sealed PDF is shared under: the uploaded file's own name when
  // it is a PDF; a decrypted .voice file is shared as its .pdf name.
  function sealedPdfName(uploadedName, sealId) {
    var n = safeName(uploadedName, '');
    if (/\.pdf$/i.test(n)) return n;
    if (/\.voice$/i.test(n)) return n.replace(/\.voice$/i, '') + '.pdf';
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

  function senderText(sealId, url, info) {
    info = info || {};
    var t = 'Sealed document ' + sealLabel(sealId) + ' from Verum Omnis. ' +
      'Attached: the sealed PDF exactly as verified';
    if (info.certificate !== false) t += ', with its verification certificate';
    if (info.ots === 'native') t += ' and its verification .ots';
    else if (info.ots === 'txt') t += ' and its verification .ots (saved as ' + info.otsName + '; rename it to end in .ots to upload it)';
    t += '. Please verify it on your own device at ' + url +
      ' and send your verification certificate and .ots back to me.';
    return t;
  }

  function recipientText(sealId, url, info) {
    info = info || {};
    var t = 'My verification of sealed document ' + sealLabel(sealId) +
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
    var otsState = parts.ots ? null : (parts.otsPending ? 'missing' : 'none');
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
    return { mode: 'download', files: base.concat(parts.ots ? [parts.ots] : []), ots: parts.ots ? 'native' : (otsState || 'none'), otsName: parts.ots ? parts.ots.name : null, omitted: omitted };
  }

  function describePlan(plan, role) {
    var notes = [];
    var what = role === 'recipient' ? 'your verification certificate' : 'the sealed PDF and verification certificate';
    if (plan.mode === 'files') {
      if (plan.ots === 'txt') notes.push('This browser does not allow .ots files in its share sheet, so the verification .ots is attached as ' + plan.otsName + ' (same bytes; rename it to end in .ots).');
      else if (plan.ots === 'missing') notes.push('The verification .ots is not ready yet (the OpenTimestamps calendars have not answered), so it was not attached. Download it below once it appears and send it separately.');
      else if (plan.ots === 'unshared') notes.push('The verification .ots could not be attached to the share. Download it below and send it separately.');
      if (plan.omitted.length) notes.push('Not attached: ' + plan.omitted.join(', ') + '.');
    } else {
      notes.push('This browser cannot share files, so ' + what + (plan.ots === 'native' ? ' and the verification .ots' : '') + ' were downloaded and the verify link was copied. Attach the downloaded files to your email, WhatsApp or other message.');
      if (plan.ots === 'missing') notes.push('The verification .ots is not ready yet (the OpenTimestamps calendars have not answered).');
      if (plan.omitted.length) notes.push('Not available: ' + plan.omitted.join(', ') + '.');
    }
    return notes.join(' ');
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
    'The recipient should download the original file from Drive (not a preview or a printed copy) and verify it on this site. Drive keeps the file\'s bytes unchanged. ' +
    'You can also tap Download all and upload the files to your cloud storage yourself.';

  function largeBundleNote(files) {
    if (!isLargeBundle(files)) return '';
    return 'These files total ' + humanSize(bundleBytes(files)) + '. ' + LARGE_BUNDLE_NOTE;
  }


  // ===== "Upload to my Google Drive" (no backend) =====
  // The one config constant. Empty until the Google OAuth client ID exists;
  // while empty the button stays hidden and the share-sheet Drive path is used.
  var VO_GOOGLE_CLIENT_ID = '';
  var DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
  var DRIVE_LINK_TEXT = 'Download the original sealed file from Drive and verify it at verumglobal.foundation/verify';

  function driveEnabled(clientId) {
    return typeof clientId === 'string' && clientId.trim().length > 0;
  }

  function driveLinkText(link, sealId) {
    return DRIVE_LINK_TEXT + (sealId && sealId !== 'NONE' ? ' (seal ' + sealId + ')' : '') + '\n' + link;
  }

  async function driveJson(fetchImpl, url, opts, what) {
    var res = await fetchImpl(url, opts);
    if (!res.ok) {
      var detail = '';
      try { detail = (await res.text()).slice(0, 200); } catch (e) {}
      throw new Error(what + ' failed (HTTP ' + res.status + ')' + (detail ? ': ' + detail : ''));
    }
    return res;
  }

  // Resumable upload of one file's exact bytes into a folder.
  async function driveUploadFile(fetchImpl, token, folderId, file) {
    var start = await driveJson(fetchImpl,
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
    var put = await driveJson(fetchImpl, location, {
      method: 'PUT',
      headers: { 'Content-Type': file.type || 'application/octet-stream' },
      body: file
    }, 'Uploading ' + file.name + ' to Drive');
    return put.json();
  }

  /*
   * Create a folder in the user's own Drive, upload the files into it, make
   * the folder viewable by anyone with the link, and return the links.
   * files: File[] (sealed PDF first, then certificate, then .ots)
   */
  async function uploadBundleToDrive(opts) {
    var fetchImpl = opts.fetch || (typeof fetch === 'function' ? fetch.bind(global) : null);
    if (!fetchImpl) throw new Error('fetch is not available');
    if (!opts.token) throw new Error('no Google access token');
    var files = (opts.files || []).filter(Boolean);
    if (!files.length) throw new Error('nothing to upload');
    var folder = await (await driveJson(fetchImpl, 'https://www.googleapis.com/drive/v3/files?fields=id,webViewLink', {
      method: 'POST',
      headers: { 'Authorization': 'Bearer ' + opts.token, 'Content-Type': 'application/json; charset=UTF-8' },
      body: JSON.stringify({ name: opts.folderName || 'Verum Omnis sealed document', mimeType: 'application/vnd.google-apps.folder' })
    }, 'Creating the Drive folder')).json();
    var uploaded = [];
    for (var i = 0; i < files.length; i++) {
      if (opts.onProgress) { try { opts.onProgress(i, files.length, files[i].name); } catch (e) {} }
      uploaded.push(await driveUploadFile(fetchImpl, opts.token, folder.id, files[i]));
    }
    await driveJson(fetchImpl, 'https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(folder.id) + '/permissions', {
      method: 'POST',
      headers: { 'Authorization': 'Bearer ' + opts.token, 'Content-Type': 'application/json; charset=UTF-8' },
      body: JSON.stringify({ role: 'reader', type: 'anyone' })
    }, 'Creating the Drive link');
    var pdf = uploaded[0] || {};
    var folderLink = folder.webViewLink || ('https://drive.google.com/drive/folders/' + folder.id);
    return {
      folderId: folder.id,
      folderLink: folderLink,
      pdfWebViewLink: pdf.webViewLink || null,
      pdfWebContentLink: pdf.webContentLink || (pdf.id ? 'https://drive.google.com/uc?id=' + pdf.id + '&export=download' : null),
      files: uploaded
    };
  }

  global.VoVerifyShare = {    VO_GOOGLE_CLIENT_ID: VO_GOOGLE_CLIENT_ID,
    DRIVE_SCOPE: DRIVE_SCOPE,
    DRIVE_LINK_TEXT: DRIVE_LINK_TEXT,
    driveEnabled: driveEnabled,
    driveLinkText: driveLinkText,
    uploadBundleToDrive: uploadBundleToDrive,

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
