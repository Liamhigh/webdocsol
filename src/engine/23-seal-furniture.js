// ===================== SEAL FURNITURE =====================
// This platform prints a seal footer on every page it seals, and a bundle of
// previously sealed exhibits carries one on every page — with the seal's own
// date and time. Left in the text, the stamp reads as a date the document
// states ("30/09/2026 15:41:47", and "0/09/2026" once OCR drops the leading
// digit: 25 "impossible date" findings on the evidence-bundle-4 run), the
// timeline pins findings to the seal date, and the footer's words sit in
// every window the AI reads. The furniture is removed from every block AFTER
// the document boundaries have been read from it (voCacheDocSegs) and after
// footer-only pages have been recognised (voExcludeFooterOnlyPages). The
// "[OCR] " provenance prefix is kept. The last two patterns are backstops for
// a footer the recogniser mangled: a date-shaped token followed by a clock
// time is a stamp, never a stated date. Only the bounded platform manifest
// signature fields are stripped; text between them remains evidence.
var VO_SEAL_FURNITURE_RES = [
  /(?:VERUM\s+OMNIS\s+)?SHA-?512\s*\(\s*partial\s*\)\s*:\s*[0-9a-f]{12,}\s+(?:Verum\s+Omnis\s+)?Sealed\s+Evidence\s+Source\s*:\s*[^|]{1,120}?\.pdf(?:\s+Page\s+\d+\s+of\s+\d+)?/gi,
  /VERUM\s+OMNIS\s+SEALED\s+ORIGINAL\s*(?:[|—–-]\s*)?(?:Seal:\s*)?VO-[0-9A-F]{6,}[\s\S]{0,220}?\|\s*(?:page\s*)?\d{1,4}\s*\/\s*\d{1,4}(?![\/\d])(?:\s*\|\s*Chain:\s*\d+\s*prev)?/gi,
  /VERUM\s+OMNIS\s+SEALED\s+ORIGINAL\s*[—–-]*\s*scan\s+the\s+code\s+or\s+verify\s+at\s+verumglobal\.foundation\/verify\.html/gi,
  /Verum\s+Omnis\s+Sealed\s+Document\s+Source:[\s\S]{0,160}?Page\s+\d+\s+of\s+\d+\s+VERIFY\s+SEAL\s+VERUM\s+OMNIS\s+SEAL\s*\|[\s\S]{0,240}?\|\s*Constitution\s*\|\s*\d+/gi,
  /Blockchain\s+timestamping\s+via\s+OpenTimestamps\s+is\s+in\s+progress[^.]*\.(?:\s*[^.]*registration\s+pending\.)?/gi,
  /PRIVATE\s+SEAL\s*[-–—]+\s*FREE\s+TIER(?:\s*\|\s*Chain:\s*\d+\s*prev)?/gi,
  // The sealer's other footer family -- "✔ Patent Pending – Verum Omnis | SHA-512
  // (source): …" over "Verum Omnis Sealed Document / Source: <file> Page n of m /
  // VERUM OMNIS SEAL | seal-…". The existing block pattern expects the line to end
  // "| Constitution | n", so on a document sealed by the current build not one word
  // of the footer was stripped: the sworn affidavit of 2 July 2026 went into the
  // engine carrying its own seal id, page marker and hash as if they were the
  // record's words. This is the same defect as the §12.4 footer, one generation on.
  /✔?\s*Patent\s+Pending\s*[-–—]\s*Verum\s+Omnis(?:\s*\|\s*SHA-?512\s*\(source\)\s*:\s*[0-9a-f]{8,}(?:…|\.{2,3})?)?/gi,
  /SHA-?512\s+Hash\s+of\s+Source\s+Document\s*:\s*[0-9a-f]{64,}(?:\.{2,3})?/gi,
  /Scan\s+the\s+QR\s+to\s+retrieve\s+the\s+full\s+hash\s+string\.?/gi,
  /Verum\s+Omnis\s+Sealed\s+Document\s+Source:[\s\S]{0,160}?Page\s+\d+\s+of\s+\d+\s+VERUM\s+OMNIS\s+SEAL\s*\|[\s\S]{0,300}?\|\s*[0-9a-f]{6,}\s+\d{1,4}\s*\/\s*\d{1,4}(?![\d\/])/gi,
  /verumglobal\.foundation(?:\/verify\.html)?\s*\|\s*(?:OpenTimestamps(?:\s*:\s*verify\s+at\s+\/verify)?|Anchoring\s*:\s*not\s+performed|Anchored\s+(?:once\s+its\s+\.ots\s+receipt\s+is\s+issued|by\s+its\s+\.ots\s+receipt)\s+\(Bitcoin\s+normally\s+confirms\s+within\s+a\s+couple\s+of\s+hours\s+of\s+sealing\)|With\s+its\s+\.ots\s+receipt,\s+anchored\s+to\s+the\s+Bitcoin\s+blockchain\s+\(confirmation\s+normally\s+takes\s+a\s+couple\s+of\s+hours\))\s*\|\s*Patent\s+Pending/gi,
  /\b20\d{2}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}\s+UTC\b/g,
  // the brand line as OCR renders it (E read as 3, I as 1 or l, O as 0), through to the page marker, the tier line or the zone name
  /V[E3]RUM\s*[O0]MN[I1l]S\s*S[E3]AL[E3]D\s*[O0]R[I1l]G[I1l]NAL[\s\S]{0,230}?(?:\|\s*\d{1,4}\s*\/\s*\d{1,4}(?![\/\d])|Patent\s+Pending|Johannesburg)(?:\s*\|\s*page\s*\d{1,4}\s*\/\s*\d{1,4}(?![\/\d]))?(?:\s*\|\s*Chain:\s*\d+\s*prev)?/gi,
  /\bAfrica\/Johannesburg\b/g,
  /\bVERIFY\s+SEAL\b/g
];
// A date-shaped token (the day may have lost a digit to OCR) followed by a
// clock time: a stamp ONLY in the company of the footer's other words — the
// hash, the seal id, the zone name, the page marker. A bank line
// ("15/03/2024 10:30 POS purchase"), an email header ("Sent: 31/02/2024
// 14:32") or a till slip keeps its date: those are the record's own
// timestamps, and D03/D04 read them.
// The clock after a stamp date as OCR leaves it: "15:41:47", "1S:41:47",
// "15 41 47", "l5.41.47", "| 15:41:47". Only ever read in footer context.
var VO_CLOCK_AFTER_RE = /^\s*\|?\s*[\dOlIS]{1,2}[:. ]?[\dOlIS]{2}(?:[:. ][\dOlIS]{2})?/;
var VO_STAMP_RE = /(^|[^\d\/])(\d{0,2}\/\d{1,2}\/20\d{2}\s*\|?\s*[\dOlIS]{1,2}[:. ]?[\dOlIS]{2}(?:[:. ][\dOlIS]{2})?)/g;
var VO_FOOTER_CONTEXT_RE = /sha[\s-]*512|[0-9a-f]{12,}\.{2,3}|\bVO-[0-9A-Z]{4,}|africa\s*\/\s*johannes|s[e3]al[e3]d\s+[o0]r[i1l]g[i1l]nal|v[e3]rum\s+[o0]mn[i1l]s|opentimestamps|patent\s+pending|\|\s*\d{1,4}\s*\/\s*\d{1,4}\b/i;
function voIsStampContext(text, idx, len) {
  var t = String(text || '');
  return VO_FOOTER_CONTEXT_RE.test(t.slice(Math.max(0, idx - 100), Math.min(t.length, idx + len + 60)));
}
function voStripSealFurniture(text) {
  var s = String(text == null ? '' : text);
  var manifestSignature = /\bEVIDENCE\s+MANIFEST\s*&\s*CHAIN\s+OF\s+CUSTODY\b[\s\S]{0,600}?\bPrimary\s+Artifact\s*:[\s\S]{0,240}?\bArtifact\s+SHA-?512(?:\s*\([^)]{0,30}\))?\s*:\s*(?:[0-9a-f]{8,}(?:\.{2,})?)?/gi;
  s = s.replace(manifestSignature, function (block) {
    return block
      .replace(/\bEVIDENCE\s+MANIFEST\s*&\s*CHAIN\s+OF\s+CUSTODY\b/i, ' ')
      .replace(/\bPrimary\s+Artifact\s*:\s*[A-Za-z0-9._ -]{1,120}?\.pdf\b/i, ' ')
      .replace(/\bArtifact\s+SHA-?512(?:\s*\([^)]{0,30}\))?\s*:\s*(?:[0-9a-f]{8,}(?:\.{2,})?)?/i, ' ');
  });
  for (var i = 0; i < VO_SEAL_FURNITURE_RES.length; i++) s = s.replace(VO_SEAL_FURNITURE_RES[i], ' ');
  s = s.replace(VO_STAMP_RE, function (m, pre, stamp, offset) {
    return voIsStampContext(s, offset + pre.length, stamp.length) ? pre + ' ' : m;
  });
  return s;
}
function voStripSealFurnitureBlocks(textBlocks, affectedPages) {
  var changed = 0;
  if (!textBlocks) return 0;
  for (var i = 0; i < textBlocks.length; i++) {
    var before = String(textBlocks[i] || '');
    var after = voStripSealFurniture(before);
    if (after !== before) {
      textBlocks[i] = after;
      changed++;
      if (Array.isArray(affectedPages)) affectedPages.push(i + 1);
    }
  }
  return changed;
}

