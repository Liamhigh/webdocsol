// ===================== EXTRACTION GAPS (Phase 1, Directive 6) =====================
// Every place the engine could not read, could not trust what it read, or set a
// candidate aside for reasons of extraction quality is disclosed as a structured
// diagnostic, never dropped silently. An extraction gap is NOT a finding: it
// states where a person must look, never what is there. Deterministic: built
// only from the run's own inputs, with a fixed kind order and sorted pages.
var VO_EXTRACTION_GAP_KINDS = ['RAW_TEXT_FALLBACK', 'OCR_FAILED', 'UNREAD_PAGE', 'UNREAD_PICTURE', 'LOW_CONFIDENCE_OCR',
  'OCR_CANDIDATE_WITHHELD', 'UNRESOLVED_ANCHOR', 'AMBIGUOUS_DATE'];
var VO_UNREAD_REASONS = [
  ['capped', 'ocr_cap', 'image-only page beyond the on-device OCR limit; never converted to text'],
  ['timedOut', 'ocr_timeout', 'exceeded the per-page OCR time limit; reading was stopped'],
  ['renderFailed', 'render_failed', 'could not be rendered for OCR'],
  ['noText', 'no_legible_text', 'rendered for OCR but no legible text was recovered'],
  ['footerOnly', 'footer_only', 'carries only a seal footer as machine-readable text']
];
var VO_AMBIGUOUS_DATE_MAX_PER_PAGE = 5;
function voSortedPages(list) {
  var out = [];
  for (var i = 0; i < (list || []).length; i++) {
    var n = parseInt(list[i], 10);
    if (n > 0 && out.indexOf(n) === -1) out.push(n);
  }
  return out.sort(function (a, b) { return a - b; });
}
// Numeric day/month dates whose convention the record does not fix. A token
// such as 06/04/2026 is 6 April (day first) or 4 June (month first). The bundle
// fixes the convention only when its other numeric dates use exactly one of the
// two (a first field above 12 is day-first; a second field above 12 is
// month-first). The engine never chooses a reading here: it names the token and
// its page for a person to read in context. No lookbehind (Safari < 16.4).
function voAmbiguousDateGaps(textBlocks, skipPages) {
  var skip = {};
  for (var s = 0; s < (skipPages || []).length; s++) skip[skipPages[s]] = true;
  var re = /(^|[^0-9.\/-])(\d{1,2})([\/.-])(\d{1,2})\3((?:19|20)\d{2})(?![0-9])/g;
  var dmy = false, mdy = false, perPage = [];
  for (var p = 0; p < (textBlocks || []).length; p++) {
    // A skipped page (prior analysis, template) is not the record: it neither
    // raises a gap nor fixes the record's date convention.
    if (skip[p + 1]) continue;
    var text = String(textBlocks[p] || ''), m, seen = {}, tokens = [];
    re.lastIndex = 0;
    while ((m = re.exec(text)) !== null) {
      var a = parseInt(m[2], 10), b = parseInt(m[4], 10);
      if (a < 1 || b < 1 || a > 31 || b > 31) continue;
      if (a > 12 && b <= 12) dmy = true;
      else if (b > 12 && a <= 12) mdy = true;
      else if (a <= 12 && b <= 12 && a !== b) {
        var tok = m[2] + m[3] + m[4] + m[3] + m[5];
        if (!seen[tok]) { seen[tok] = true; tokens.push(tok); }
      }
    }
    if (tokens.length) perPage.push({ page: p + 1, tokens: tokens });
  }
  if (dmy !== mdy) return [];
  var basis = (dmy && mdy)
    ? 'the bundle uses both day-first and month-first numeric dates elsewhere'
    : 'no unambiguous numeric date in the bundle fixes day-first or month-first';
  return perPage.map(function (e) {
    return {
      kind: 'AMBIGUOUS_DATE', reason_code: dmy && mdy ? 'mixed_conventions' : 'no_locale_cue', pages: [e.page],
      tokens: e.tokens.slice(0, VO_AMBIGUOUS_DATE_MAX_PER_PAGE), token_count: e.tokens.length,
      description: 'Numeric date' + (e.tokens.length === 1 ? '' : 's') + ' ' + e.tokens.slice(0, VO_AMBIGUOUS_DATE_MAX_PER_PAGE).join(', ') +
        (e.tokens.length > VO_AMBIGUOUS_DATE_MAX_PER_PAGE ? ' and ' + (e.tokens.length - VO_AMBIGUOUS_DATE_MAX_PER_PAGE) + ' more' : '') +
        ' can be read day-first or month-first, and ' + basis + '. The engine did not choose a reading; read the date in context.'
    };
  });
}
function voBuildExtractionGaps(input) {
  var g = input || {}, out = [];
  if (g.wholeDocumentFallback) {
    out.push({ kind: 'RAW_TEXT_FALLBACK', reason_code: 'per_page_extraction_failed', pages: [],
      description: 'Per-page text extraction failed and the whole document was scanned as one raw text stream; page anchors are degraded and every page must be read by a person.' });
  }
  var failed = voSortedPages(g.ocrFailedPages);
  if (g.ocrFailed) {
    out.push({ kind: 'OCR_FAILED', reason_code: 'ocr_error', pages: failed,
      description: 'On-device OCR failed' + (g.ocrFailedReason ? ' (' + String(g.ocrFailedReason).slice(0, 160) + ')' : '') + '; pages with little or no text layer of their own were not read.' });
  }
  var up = g.unreadPages || {}, listed = {};
  for (var r = 0; r < VO_UNREAD_REASONS.length; r++) {
    var src = VO_UNREAD_REASONS[r][0] === 'footerOnly' ? g.footerOnlyPages : up[VO_UNREAD_REASONS[r][0]];
    var pages = voSortedPages(src).filter(function (pg) { return !listed[pg]; });
    if (!pages.length) continue;
    for (var lp = 0; lp < pages.length; lp++) listed[pages[lp]] = true;
    out.push({ kind: 'UNREAD_PAGE', reason_code: VO_UNREAD_REASONS[r][1], pages: pages,
      description: 'Page' + (pages.length === 1 ? ' ' : 's ') + pages.join(', ') + ': ' + VO_UNREAD_REASONS[r][2] + '. Nothing on ' + (pages.length === 1 ? 'it' : 'them') + ' was examined.' });
  }
  var pics = voSortedPages(up.pictures).filter(function (pg) { return !listed[pg]; });
  if (pics.length) {
    out.push({ kind: 'UNREAD_PICTURE', reason_code: 'picture_not_read_reliably', pages: pics,
      description: 'Page' + (pics.length === 1 ? ' ' : 's ') + pics.join(', ') + ': the typed text was examined, but a picture on ' + (pics.length === 1 ? 'this page' : 'each of these pages') + ' could not be read reliably by OCR (too small, unclear, without words, or not reached). A person must look at it.' });
  }
  var low = [], conf = g.ocrConfidence || null, thr = typeof g.lowConfidenceThreshold === 'number' ? g.lowConfidenceThreshold : VO_OCR_FIGURE_MIN_CONFIDENCE;
  if (conf && typeof conf === 'object') {
    for (var k in conf) {
      if (!Object.prototype.hasOwnProperty.call(conf, k)) continue;
      if (typeof conf[k] === 'number' && conf[k] < thr) low.push(k);
    }
  }
  low = voSortedPages(low).filter(function (pg) { return !listed[pg]; });
  if (low.length) {
    out.push({ kind: 'LOW_CONFIDENCE_OCR', reason_code: 'below_engine_threshold', pages: low,
      description: 'Page' + (low.length === 1 ? ' ' : 's ') + low.join(', ') + ' were read by OCR below the engine\'s confidence threshold; check every quoted character and figure against the page image.' });
  }
  var wh = g.withheldOcrCandidates || [];
  for (var w = 0; w < wh.length; w++) {
    out.push({ kind: 'OCR_CANDIDATE_WITHHELD', reason_code: 'low_confidence_figures', pages: voSortedPages(wh[w].pages), type: wh[w].type || null,
      description: 'A ' + (wh[w].type || 'candidate') + ' observation on ' + (wh[w].location || 'the cited page') + ' rests on figures OCR read below the engine\'s confidence threshold and was withheld from the findings until a person reads the page image.' });
  }
  var ua = g.unanchored || [];
  for (var u = 0; u < ua.length; u++) {
    out.push({ kind: 'UNRESOLVED_ANCHOR', reason_code: 'no_page_anchor', pages: [], type: ua[u].type || null,
      description: 'A ' + (ua[u].type || 'detector') + ' observation could not be pinned to a page and is not a finding (no anchor, no sentence): ' + String(ua[u].evidence || '').replace(/\s+/g, ' ').slice(0, 200) });
  }
  if (!g.wholeDocumentFallback) out = out.concat(voAmbiguousDateGaps(g.textBlocks, g.skipDatePages));
  out.sort(function (a, b) {
    var ka = VO_EXTRACTION_GAP_KINDS.indexOf(a.kind), kb = VO_EXTRACTION_GAP_KINDS.indexOf(b.kind);
    if (ka !== kb) return ka - kb;
    var pa = a.pages.length ? a.pages[0] : 0, pb = b.pages.length ? b.pages[0] : 0;
    return pa - pb;
  });
  for (var i = 0; i < out.length; i++) {
    out[i].gap_id = 'EG' + (i + 1);
    out[i].finding = false;
    out[i].human_review_required = true;
  }
  return out;
}

