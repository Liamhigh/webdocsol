// ============== FORENSIC CONTRADICTION ENGINE v5.7.6-web ================
// 62 Contradiction Types | 64 Detectors | 17 Serial Patterns
// ========================================================================


// ========================================================================
// VERUM OMNIS FORENSIC CONTRADICTION ENGINE v5.7.6-web
// 62 Contradiction Types | 64 Detectors | 17 Serial Patterns
// + signed rule packages, applied additively (see SIGNED RULE PACKAGES below)
// ========================================================================
// This engine analyzes documents for internal contradictions, fraudulent
// patterns, and forensic anomalies. It is designed to detect perjury,
// forgery, document tampering, and systemic fraud across any document.
//
// Lineage: port of the sealed Python engine v5.3.1c (Seal
// VO-CE-v531c-DIGSIM-20260713, Constitution v6.0 Final) — previously
// versioned "v2.0" here, which detached the web engine from its sealed
// lineage. v5.3.2-web adds the 1 Aug 2026 external-review fixes (CT14/CT38/
// CT05/CT39/CT43, template suppression, no-anchor-no-weight), subject
// alignment (v5.2.9 lineage) and per-detector confidence calibration.
// Every scan result stamps this version so a sealed report can always be
// traced to the exact engine that produced it. v5.3.3-web enforces the
// anchor rule in full (an unanchorable content finding is moved out of the
// findings into the disclosed engine notes — the Constitution's "if a
// sentence cannot cite anchors, it cannot exist", not merely demoted) and
// threads this version into the findings JSON and report stamps, which
// previously carried a hard-coded "v2.0".
// ========================================================================
var VO_ENGINE_VERSION = '5.7.6-web';

// Content mass: how much DISTINCT content a page carries, for page-emptiness
// statistics only (never for the detectors, which see the full text). Raw
// character counts are defeated by the engine's own seal footers: a bundle
// sealed N times carries N identical footer layers per page, so an image-only
// page in an 8x-sealed Greensky bundle measured 1,000+ chars, looked like a
// text page, silently skipped OCR, and lost the "unread pages" disclosure.
// Here: known Verum Omnis boilerplate, emails, phones, hashes and digits are
// stripped, then each distinct word counts ONCE — identical footer layers
// collapse to nothing while real prose keeps its mass.
// A page carrying less distinct-content mass than this is "near-empty" —
// CT26 reports such pages as most likely image-only and not captured by OCR.
// The OCR candidate threshold (VO_OCR_EMPTY_CHARS, page-native in
// seal-document.html) must stay >= this value, or the engine names a gap it
// never tried to close. Exported and drift-locked by tests/ocr-rescue.
var VO_NEAR_EMPTY_CHARS = 40;
// Minimum substantive character mass a page must retain after seal and
// transport furniture are removed before CT55 may compare it with another.
// A signature-only or blank page carries no drafting to coordinate.
var VO_COORDINATION_MIN_MASS = 120;
// Words that belong to the transport, the calendar header or the machine, never
// to the drafting. A page whose only surviving vocabulary is this list carries
// nothing to compare: the 11 December 2026 case-file run reduced six email pages
// to exactly this residue and still paired them at 100%.
var VO_TRANSPORT_WORDS = { com: 1, net: 1, org: 1, gov: 1, edu: 1, outlook: 1, office365: 1, eurprd: 1, prod: 1, mail: 1, smtp: 1, esmtp: 1, tls: 1, ssl: 1, cipher: 1, ecdhe: 1, rsa: 1, aes: 1, gcm: 1, sha: 1, mime: 1, charset: 1, utf: 1, ascii: 1, quoted: 1, printable: 1, multipart: 1, alternative: 1, boundary: 1, version: 1, frontend: 1, transport: 1, receiver: 1, client: 1, sender: 1, header: 1, headers: 1, dkim: 1, dmarc: 1, spf: 1, compauth: 1, reason: 1, helo: 1, ip: 1, dns: 1, editor: 1, jan: 1, feb: 1, mar: 1, apr: 1, may: 1, jun: 1, jul: 1, aug: 1, sep: 1, sept: 1, oct: 1, nov: 1, dec: 1, mon: 1, tue: 1, wed: 1, thu: 1, fri: 1, sat: 1, sun: 1, gmt: 1, utc: 1, pdt: 1, sast: 1, with: 1, for: 1 };
// A page must carry this many distinct drafting words before CT55 may pair it.
var VO_COORDINATION_MIN_DRAFTING_WORDS = 25;
var VO_PROSE_FUNCTION_WORD = /^(?:the|and|of|to|in|that|this|these|those|was|were|is|are|for|with|on|by|from|they|he|she|it|as|not|which|who|whom|whose|a|an|has|have|had|be|been|will|would|shall|should|may|must|or|but|if|when|after|before|under|upon|there|their|its|our|your|his|her|them|we|us|at|into|than|then|so|such)\b/i;
function voCoordinationDraftingWords(text) {
  // Only prose counts. A DKIM block leaves fragments such as "momeq" and
  // "llewgf" behind, which are alphabetic and vowel-bearing but are not words a
  // person drafted. A run counts only if it reads as a sentence: enough words,
  // and the function words that prose always carries.
  var runs = String(text || '').split(/[.!?;]|\n+/);
  var seen = {}, count = 0;
  for (var r = 0; r < runs.length; r++) {
    var words = runs[r].toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/).filter(function (w) { return w.length > 0; });
    if (words.length < 5) continue;
    var fn = 0;
    for (var f = 0; f < words.length; f++) if (VO_PROSE_FUNCTION_WORD.test(words[f])) fn++;
    if (fn < 2) continue;
    for (var i = 0; i < words.length; i++) {
      var t = words[i];
      if (t.length < 3 || seen[t] || VO_TRANSPORT_WORDS[t]) continue;
      if (!/[aeiouy]/.test(t)) continue;
      seen[t] = 1; count++;
    }
  }
  return count;
}
// A mail header line, including the ones RFC-822 lets wrap. Used to cut the
// whole header block rather than only the first line of it.
var VO_TRANSPORT_HEADER_RE = /^[ \t]*(?:received|dkim-signature|domainkey-signature|authentication-results|arc-seal|arc-message-signature|arc-authentication-results|x-[a-z0-9-]+|content-[a-z-]+|mime-version|boundary|message-id|return-path|received-spf|reply-to|sender|from|to|cc|bcc|subject|date|thread-index|thread-topic|importance|priority|user-agent|x-mailer|list-[a-z0-9-]+|errors-to|delivered-to|envelope-to|in-reply-to|references)\s*:/i;
// A shared eight-word sequence that is itself transport or seal furniture
// cannot prove that a person drafted anything: it proves the same footer was
// printed twice.
var VO_TRANSPORT_FURNITURE_RE = /\b(?:dkim|dmarc|spf|authentication-results|arc-seal|arc-message-signature|received|quoted-printable|charset|mime-version|message-id|content-type|content-transfer-encoding|boundary|diagnosticdata|createmessage|x-forwarded|x-mailer|unsubscribe|opentimestamps|patent\s+pending|private\s+seal|free\s+tier|drive\s+folder|sealed\s+files|verum\s+omnis|sealed\s+original|scan\s+the\s+code)\b/i;

function voStripEmailTransport(T) {
  // Transport artifacts are not drafted substance (live-run F004-F008:
  // MIME headers, Forefront-Antispam reports, base64 blobs, quoted-reply
  // chains, "mailbox is full" auto-replies and notice footers all
  // produced spurious coordination pairs). Strip them before the
  // substantive comparison.
  var raw = String(T || '');
  // RFC-822 header blocks wrap across lines. Blanking only the line that
  // carries the header name leaves every continuation line behind, and a
  // Received chain routed through one mail tenant then hands two unrelated
  // messages the same machine names. The 11 December 2026 case-file run
  // reported five clusters of "coordinated drafting" that were nothing but
  // header furniture: DKIM bh=/b= values (p. 149), an Outlook Received chain
  // (p. 154), =?us-ascii?Q?...?= encoded words (p. 157).
  raw = raw.replace(/=\r?\n/g, '');
  var lines = raw.split('\n'), keptLines = [], inHeader = false;
  for (var li = 0; li < lines.length; li++) {
    var ln = lines[li];
    if (VO_TRANSPORT_HEADER_RE.test(ln)) { inHeader = true; continue; }
    if (inHeader && /^[ \t]+\S/.test(ln)) continue;
    inHeader = false;
    keptLines.push(ln);
  }
  raw = keptLines.join('\n');
  // A MIME encoded word can itself wrap, so the terminator is searched
  // forward rather than on one line.
  raw = raw.replace(/=\?[A-Za-z0-9._-]+\?[BQbq]\?[\s\S]{0,400}?\?=/g, ' ');
  // Exchange and capture containers label the transport, not the drafting.
  raw = raw.replace(/\[[^\]\n]{0,90}\b(?:Stage\s*:\s*[A-Za-z]+|DiagnosticData|CreateMessage|Exchange|SMTP|OCR)\b[^\]\n]{0,90}\]/gi, ' ');
  // A PDF extractor can separate a header label from the block it introduced,
  // so the continuation lines arrive with no "Received:" above them. Cut the
  // handshake and authentication lines by their own content instead.
  raw = raw.replace(/^[ \t]*.*(?:Microsoft\s+SMTP\s+Server|Frontend\s+Transport|with\s+SMTP|version\s*=\s*TLS|cipher\s*=|as\s+permitted\s+sender|dkim\s*=|dmarc\s*=|spf\s*=|compauth\s*=|smtp\.mailfrom|header\.from|header\.d|helo\s*=|client-ip\s*=|receiver\s*=|reason\s*=\s*\d|with\s+ESMTP|TLS_ECDHE|TLS_AES).*$/gim, ' ');
  // IP literals, hostnames and DKIM parameters are identifiers, not words.
  raw = raw.replace(/\(\s*(?:\d{1,3}\s*\.\s*){3}\d{1,3}[^)]{0,24}\)/g, ' ');
  raw = raw.replace(/\(\s*[0-9a-f]{1,4}(?::[0-9a-f]{0,4}){2,}[^)]{0,24}\)/gi, ' ');
  raw = raw.replace(/\b[A-Za-z0-9-]+(?:\s?\.\s?[A-Za-z0-9-]+){2,}\b/g, ' ');
  raw = raw.replace(/\b(?:darn|bh|b|d|s|t|x|h|i|p|v)\s*=\s*[^\s;,)]{0,120}/g, ' ');
  raw = raw.replace(/^[ \t]*>.*$/gm, ' ');
  raw = raw.replace(/https?:\/\/\S+/gi, ' ');
  raw = raw.replace(/[A-Za-z0-9+/]{24,}={0,2}/g, ' ');
  // Standard confidentiality/transmission language is shared by unrelated
  // firms. It cannot supply the substantive vocabulary for coordination.
  var parts = raw.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [];
  var keep = [];
  for (var i = 0; i < parts.length; i++) {
    var p = parts[i];
    var standard = /\b(?:confidential|intended\s+solely|named\s+recipient|received\s+this\s+email\s+in\s+error|notify\s+the\s+sender|transmission\s+errors?|interception|corruption|viruses?|email\s+disclaimer)\b/i.test(p) ||
      (/\bunauthori[sz]ed\s+(?:review|use|disclosure|copying|distribution)\b/i.test(p) && /\b(?:prohibited|delete|email|attachments?)\b/i.test(p)) ||
      /\b(?:mailbox\s+is\s+full|automatic(?:ally)?\s+(?:reply|response)|out\s+of\s+office|on\s+vacation|no\s+longer\s+(?:at|with)\s+this\s+(?:employer|company|organisation|organization))\b/i.test(p) ||
      /\bthis\s+notice\s+is\s+also\s+being\s+sent\b/i.test(p);
    if (!standard) keep.push(p);
  }
  return keep.join(' ');
}
var VO_SEAL_BOILERPLATE_RE = /VERUM\s+OMNIS\s+SEALED\s+ORIGINAL|PRIVATE\s+SEAL(?:\s*[-–—]+\s*FREE\s+TIER)?|VERIFY\s+SEAL|scan\s+the\s+code\s+or\s+verify\s+at|verumglobal\.foundation(?:\/verify\.html)?|OpenTimestamps(?:\s*:\s*verify\s+at\s+\/verify)?|Anchoring:\s*not\s+performed|Anchored\s+(?:once\s+its\s+\.ots\s+receipt\s+is\s+issued|by\s+its\s+\.ots\s+receipt)\s+\(Bitcoin\s+normally\s+confirms\s+within\s+a\s+couple\s+of\s+hours\s+of\s+sealing\)|With\s+its\s+\.ots\s+receipt,\s+anchored\s+to\s+the\s+Bitcoin\s+blockchain\s+\(confirmation\s+normally\s+takes\s+a\s+couple\s+of\s+hours\)|Patent\s+Pending|\bSAST\b|Africa\/Johannesburg|AI\s+FORENSICS\s+FOR\s+TRUTH|Founder,?\s+Verum\s+Omnis|\bVerum\s+Omnis\b|\bSeal:\s*|\bChain:\s*\d+\s*prev\b|\bUTC\b|\bFREE\s+TIER\b/gi;
function voContentMass(t) {
  var s = String(t || '').toLowerCase()
    .replace(VO_SEAL_BOILERPLATE_RE, ' ')
    .replace(/\S+@\S+/g, ' ')
    .replace(/\+?\d[\d\s()\/-]{6,}\d/g, ' ')
    .replace(/[0-9a-f]{10,}/g, ' ')
    .replace(/\d/g, ' ');
  var words = s.split(/[^a-z]+/);
  var seen = {}, mass = 0;
  for (var i = 0; i < words.length; i++) {
    var w = words[i];
    if (w.length > 2 && !seen[w]) { seen[w] = 1; mass += w.length + 1; }
  }
  return mass;
}

