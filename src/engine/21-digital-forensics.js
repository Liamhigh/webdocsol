// ===================== DIGITAL FORENSICS (raw PDF structure) =====================
// Deterministic, on-device checks on the raw PDF bytes + Info dictionary. These
// look at what the FILE says about its own history — revision snapshots, XMP vs
// Info disagreement, post-signature saves, embedded active content. Every output
// is an INDICATOR with an innocent explanation stated alongside; none is a
// determination of tampering. Designed not to self-flag Verum's own sealed
// outputs (pdf-lib full-save writes a single revision and no XMP).

function voToU8(bytes) {
  if (bytes instanceof Uint8Array) return bytes;
  if (bytes && bytes.buffer instanceof ArrayBuffer) return new Uint8Array(bytes.buffer);
  return new Uint8Array(bytes);
}

// Find an ASCII needle in a byte array (no big string materialisation).
function voByteIndexOf(u8, needle, from) {
  var n0 = needle.charCodeAt(0), nLen = needle.length, max = u8.length - nLen;
  for (var i = Math.max(0, from | 0); i <= max; i++) {
    if (u8[i] !== n0) continue;
    var hit = true;
    for (var j = 1; j < nLen; j++) { if (u8[i + j] !== needle.charCodeAt(j)) { hit = false; break; } }
    if (hit) return i;
  }
  return -1;
}

function voByteOffsets(u8, needle, cap) {
  var out = [], at = 0;
  while (out.length < (cap || 1000)) {
    var idx = voByteIndexOf(u8, needle, at);
    if (idx === -1) break;
    out.push(idx);
    at = idx + needle.length;
  }
  return out;
}

// Slice a byte range to a latin1 string (bounded, for XMP parsing only).
function voBytesToLatin1(u8, start, end) {
  var s = '', e = Math.min(end, u8.length);
  for (var i = Math.max(0, start); i < e; i++) s += String.fromCharCode(u8[i]);
  return s;
}

// Pull the XMP packet (if any) as text, capped at 128KB.
function voExtractXmp(u8) {
  var a = voByteIndexOf(u8, '<x:xmpmeta', 0);
  if (a === -1) return null;
  var b = voByteIndexOf(u8, '</x:xmpmeta>', a);
  if (b === -1 || b - a > 131072) b = Math.min(a + 131072, u8.length);
  return voBytesToLatin1(u8, a, b + 12);
}

function voXmpValue(xmp, tag) {
  // Element form <tag>value</tag> or attribute form tag="value".
  var m = new RegExp('<' + tag + '>([^<]{1,80})</' + tag + '>').exec(xmp);
  if (m) return m[1].trim();
  m = new RegExp(tag + '="([^"]{1,80})"').exec(xmp);
  return m ? m[1].trim() : null;
}

// Revision structure of a PDF (Phase 1 of the December 2026 extraction audit).
// A bare count of "%%EOF" strings misreads ordinary files as edited:
//   * a linearized ("fast web view") file writes a first-page section that ends
//     with its own startxref/%%EOF before the main body - not an edit;
//   * a save that appends only an xref section, or only metadata (an Info
//     dictionary or an XMP /Metadata stream), changes nothing a reader sees;
//   * "%%EOF" can occur as text inside a stream - not a file ending.
// A file ending is a %%EOF preceded by "startxref <offset>". The first ending
// closes the original save (the second, for a linearized file); each later
// ending closes one incremental update, classified by the objects it adds.
// Deterministic; no lookbehind; large updates are not parsed and count as
// content updates (the conservative reading).
var VO_REVISION_PARSE_MAX = 4 * 1024 * 1024;
function voIsStructuralEof(u8, at) {
  var from = Math.max(0, at - 48);
  var tail = voBytesToLatin1(u8, from, at);
  return /startxref\s+\d+\s*$/.test(tail);
}
function voClassifyRevisionSegment(u8, start, end) {
  if (end - start > VO_REVISION_PARSE_MAX) return { benign: false, kinds: ['a large update (' + (end - start) + ' bytes, not parsed)'] };
  var text = voBytesToLatin1(u8, start, end);
  var re = /(\d+)\s+(\d+)\s+obj\b/g, m, heads = [];
  while ((m = re.exec(text)) !== null) heads.push(m.index);
  if (!heads.length) return { benign: true, reason: 'no_objects', kinds: [] };
  var kinds = [], other = 0;
  var tag = function (k) { if (kinds.indexOf(k) === -1) kinds.push(k); };
  for (var i = 0; i < heads.length; i++) {
    var stop = i + 1 < heads.length ? heads[i + 1] : text.length;
    var body = text.slice(heads[i], stop);
    var st = body.indexOf('stream');
    var dict = (st === -1 ? body : body.slice(0, st)).slice(0, 4000);
    if (/\/Type\s*\/XRef\b/.test(dict)) continue;
    if (/\/Type\s*\/Metadata\b/.test(dict)) continue;
    if (!/\/Type\s*\//.test(dict) && /\/(?:Producer|ModDate|CreationDate|Creator|Author|Title)\b/.test(dict) &&
        !/\/(?:Contents|Font|Annots|Kids|Resources|Fields|ByteRange)\b/.test(dict)) continue;
    other++;
    if (/\/Type\s*\/ObjStm\b/.test(dict)) tag('compressed objects');
    else if (/\/(?:ByteRange|Type\s*\/Sig)\b/.test(dict)) tag('a signature');
    else if (/\/Type\s*\/Annot\b|\/Subtype\s*\/(?:Text|FreeText|Link|Widget|Stamp|Ink|Highlight)\b/.test(dict)) tag('annotations');
    else if (/\/Type\s*\/Font\b|\/FontFile\d?\b|\/Type\s*\/FontDescriptor\b/.test(dict)) tag('fonts');
    else if (/\/Type\s*\/Pages?\b/.test(dict)) tag('pages');
    else if (/\/Subtype\s*\/Image\b|\/Type\s*\/XObject\b|\/Subtype\s*\/Form\b/.test(dict)) tag('images or form objects');
    else if (/\/AcroForm\b|\/Fields\b|\/FT\s*\//.test(dict)) tag('form fields');
    else if (/\/Type\s*\/Catalog\b/.test(dict)) tag('the document catalog');
    else if (st !== -1) tag('content streams');
    else tag('other objects');
  }
  if (!other) return { benign: true, reason: 'metadata_only', kinds: [] };
  return { benign: false, kinds: kinds };
}
function voPdfRevisions(u8) {
  var raw = voByteOffsets(u8, '%%EOF', 200), eofs = [];
  for (var i = 0; i < raw.length; i++) if (voIsStructuralEof(u8, raw[i])) eofs.push(raw[i]);
  // A file whose endings carry no startxref (damaged, or a bare test shape)
  // keeps the plain count rather than reading as a single clean save.
  if (!eofs.length) eofs = raw.slice();
  var head = voBytesToLatin1(u8, 0, Math.min(u8.length, 1024));
  var linearized = /\/Linearized\b/.test(head) && eofs.length >= 2;
  var baseIdx = linearized ? 1 : 0;
  var updates = [];
  for (var j = baseIdx + 1; j < eofs.length; j++) {
    var c = voClassifyRevisionSegment(u8, eofs[j - 1] + 5, eofs[j]);
    updates.push({ end: eofs[j], benign: c.benign, reason: c.reason || null, kinds: c.kinds });
  }
  return {
    rawEofCount: raw.length, structuralEofs: eofs, linearized: linearized,
    updates: updates,
    contentUpdates: updates.filter(function (u) { return !u.benign; }),
    benignUpdates: updates.filter(function (u) { return u.benign; })
  };
}

function voDigitalForensicsScan(pdfBytes, pdfDoc, opts) {
  var findings = [];
  var u8;
  try { u8 = voToU8(pdfBytes); } catch (e) { return findings; }
  if (!u8 || u8.length < 100) return findings;

  // 1. Embedded revision snapshots. Every incremental save appends a new xref +
  // %%EOF, leaving the previous version recoverable inside the file. Read from
  // the file's structure (voPdfRevisions): a linearized file's first-page
  // section and updates that add only metadata or no objects are not edits.
  // Two or more content updates after the original save mean the file carries
  // real revision history (the threshold of the former "three %%EOF" rule on a
  // non-linearized file; it never fires where that rule did not).
  var rev = voPdfRevisions(u8);
  var eofs = rev.structuralEofs;
  var cu = rev.contentUpdates;
  if (cu.length >= 2) {
    var touched = [];
    for (var ck = 0; ck < cu.length; ck++) for (var kk = 0; kk < cu[ck].kinds.length; kk++) if (touched.indexOf(cu[ck].kinds[kk]) === -1) touched.push(cu[ck].kinds[kk]);
    findings.push({ type: 'CT30', severity: 2,
      evidence: 'The file contains ' + cu.length + ' embedded revision snapshots (incremental saves after the original save) that add or change ' + (touched.length ? touched.join(', ') : 'objects') +
        ' — earlier versions of the document are embedded within this file and can be examined with a PDF forensic tool. Common in normal editing workflows; on a document presented as a final/original, examine the embedded revisions.' +
        (rev.linearized || rev.benignUpdates.length ? ' Not counted: ' + [rev.linearized ? 'the linearized ("fast web view") first-page section' : '', rev.benignUpdates.length ? rev.benignUpdates.length + ' update(s) adding only metadata or no objects' : ''].filter(Boolean).join('; ') + '.' : ''),
      location: 'PDF structure' });
  } else if (rev.rawEofCount >= 3) {
    // The former rule would have reported this file. Say why it does not.
    findings.voRevisionNote = 'Revision structure: the file has ' + rev.rawEofCount + ' "%%EOF" markers but ' + cu.length + ' incremental update' + (cu.length === 1 ? '' : 's') + ' that add' + (cu.length === 1 ? 's' : '') + ' or change content after the original save' +
      (rev.linearized ? '; one marker closes the linearized ("fast web view") first-page section' : '') +
      (rev.benignUpdates.length ? '; ' + rev.benignUpdates.length + ' update(s) add only metadata or no objects' : '') +
      (rev.rawEofCount > eofs.length ? '; ' + (rev.rawEofCount - eofs.length) + ' marker(s) are not file endings (no startxref before them)' : '') +
      '. No revision-history finding is reported; a person can still examine the file with a PDF forensic tool.';
  }

  // 2. Content saved AFTER a digital signature. A signature's own revision ends
  // with one %%EOF; any %%EOF after the signature object means the file was
  // saved again after signing. (Some later saves are benign, e.g. adding a
  // second signature — which is why this stays an indicator.)
  var byteRangeAt = voByteIndexOf(u8, '/ByteRange', 0);
  if (byteRangeAt !== -1) {
    var eofsAfterSig = 0;
    for (var i = 0; i < eofs.length; i++) { if (eofs[i] > byteRangeAt) eofsAfterSig++; }
    if (eofsAfterSig >= 2) {
      findings.push({ type: 'CT41', severity: 4,
        evidence: 'The file was saved ' + (eofsAfterSig - 1) + ' more time(s) AFTER a digital signature was applied. A second signature or form fill also produces this; verify the signed revision against the final file.',
        location: 'PDF structure' });
    }
  }

  // 3. Embedded active content (JavaScript / auto-run action). Legitimate PDFs
  // rarely need it; on evidence it deserves a look because scripts can change
  // what a document displays.
  if (voByteIndexOf(u8, '/JavaScript', 0) !== -1 ||
      (voByteIndexOf(u8, '/OpenAction', 0) !== -1 && voByteIndexOf(u8, '/JS', 0) !== -1)) {
    findings.push({ type: 'CT42', severity: 2,
      evidence: 'The file embeds active content (JavaScript / auto-run action). Scripts can alter what a PDF displays; review with a PDF forensic tool before relying on the on-screen rendering.',
      location: 'PDF structure' });
  }

  // 4. XMP vs Info dictionary disagreement. The two metadata stores are written
  // together by well-behaved tools; large disagreement means the file passed
  // through multiple tools or was edited with only one store updated.
  try {
    var xmp = voExtractXmp(u8);
    // SELF-SEAL GUARD. Verum's own sealing pass calls setProducer('Verum Omnis
    // …') and setCreationDate(now) on the output. So on any sealed file that
    // carried pre-existing XMP, the Info dictionary describes OUR SEAL (today's
    // date, our tool) while the XMP still describes the original document —
    // and both the creation-date and producer comparisons below fire every
    // single time. On the AllFuels rerun that produced a "Timestamp
    // Manipulation" finding whose real cause was the user's own seal, which is
    // exactly the kind of allegation that gets a bundle impeached. When the
    // Info dictionary is ours, these two comparisons say nothing about the
    // document's history and are suppressed — disclosed, never silent.
    var _selfProducer = '';
    try { _selfProducer = pdfDoc ? (pdfDoc.getProducer() || '') : ''; } catch (eSp) {}
    // Producer alone is not enough: a file sealed by an earlier pipeline (or
    // compressed after sealing) carries pdf-lib's default producer, not ours
    // — the 3 October 2026 Greensky run sealed a "Timestamp Manipulation" and
    // a "Metadata Contradiction" finding against a bundle wearing this
    // platform's own seal footers on 419 pages (XMP "Skia/PDF" vs Info
    // "pdf-lib", XMP 2025-06-23 vs Info 2026-08-05 — the seal date). When the
    // page text carries our seal furniture, the file has by definition been
    // through our sealer and the Info dictionary describes the seal pass.
    // Live-run fix (LPC complaint bundle, 31 Oct 2026): the current sealer
    // (v1.3.0) writes "Verum Omnis Document Sealing Service v1.3.0" into the
    // XMP pdf:Producer, and a pdf-lib re-serialisation in the pipeline reverts
    // the Info dictionary to pdf-lib's default — so OUR name can sit in EITHER
    // store. Check both stores before comparing them against each other,
    // otherwise every website-sealed file self-flags CT24/CT29.
    var _xmpSelfTool = xmp ? (voXmpValue(xmp, 'pdf:Producer') || voXmpValue(xmp, 'xmp:CreatorTool') || '') : '';
    var _isVerumSealed = /verum\s*omnis/i.test(_selfProducer) ||
      /verum\s*omnis/i.test(_xmpSelfTool) ||
      !!(opts && opts.sealedByThisPlatform);
    if (_isVerumSealed && xmp) {
      findings.voSelfSealNote = 'Metadata comparison suppressed: this file was sealed by Verum Omnis, so one of its metadata stores describes the SEAL pass (our tool, the seal date) rather than the source document. The XMP-vs-Info creation-date and producer differences that follow from that are artefacts of sealing, not evidence about the document, and were NOT reported as findings. To test the original document\'s metadata, scan the unsealed original.';
    }
    if (xmp && pdfDoc && !_isVerumSealed) {
      var xmpCreate = voXmpValue(xmp, 'xmp:CreateDate');
      var infoCreate = null;
      try { infoCreate = pdfDoc.getCreationDate(); } catch (e2) {}
      if (xmpCreate && infoCreate) {
        var xd = Date.parse(xmpCreate);
        if (isFinite(xd) && Math.abs(xd - infoCreate.getTime()) > 26 * 3600 * 1000) {
          findings.push({ type: 'CT29', severity: 3,
            evidence: 'The file\'s two metadata stores disagree on the creation date: XMP says ' + xmpCreate + ' but the Info dictionary says ' + infoCreate.toISOString() + '. One store was updated and the other was not. Request the native original to establish the true date.',
            location: 'PDF metadata' });
        }
      }
      var xmpTool = voXmpValue(xmp, 'pdf:Producer') || voXmpValue(xmp, 'xmp:CreatorTool');
      var infoProducer = '';
      try { infoProducer = pdfDoc.getProducer() || ''; } catch (e3) {}
      if (xmpTool && infoProducer) {
        var a2 = xmpTool.toLowerCase().replace(/\s+/g, ' ').trim();
        var b2 = infoProducer.toLowerCase().replace(/\s+/g, ' ').trim();
        if (a2 && b2 && a2.indexOf(b2) === -1 && b2.indexOf(a2) === -1) {
          findings.push({ type: 'CT24', severity: 2,
            evidence: 'The file\'s two metadata stores name different creating tools: XMP says "' + xmpTool + '" but the Info dictionary says "' + infoProducer + '" — the file has passed through more than one tool since creation.',
            location: 'PDF metadata' });
        }
      }
    }
  } catch (e4) {}

  return findings;
}

