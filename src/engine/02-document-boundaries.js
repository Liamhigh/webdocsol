// ===================== 63 DETECTOR FUNCTIONS =====================
// Each detector scans for a specific type of contradiction or fraud indicator.
// Detectors return an array of findings: [{ type, severity, evidence, location }]


// ---- DOCUMENT BOUNDARIES IN A COMPILED BUNDLE ------------------------------
// Once bundles hold several documents, a finding anchored to "p. 464" is
// opaque: nothing tells the reader that page 464 is the third document. The
// boundaries are recoverable from the documents' OWN internal page numbering
// — "Page N of M" markers share an M within one document, and N restarts at 1
// when the next begins. Deterministic, text-only, no guessing: a boundary is
// reported only where the record states its own numbering.
// Levenshtein distance for short strings (domains, names); deterministic.
function voEditDistance(a, b) {
  a = String(a || ''); b = String(b || '');
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  var prev = [], cur = [], i, j;
  for (j = 0; j <= b.length; j++) prev[j] = j;
  for (i = 1; i <= a.length; i++) {
    cur[0] = i;
    for (j = 1; j <= b.length; j++) {
      var cost = a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
    }
    var tmp = prev; prev = cur; cur = tmp;
  }
  return prev[b.length];
}

// Document boundaries are read from the seal footers (below), and the footers
// are removed from the text before the detectors run (voStripSealFurniture):
// the boundaries are therefore computed once, on the unstripped blocks, and
// returned from this cache for the same array afterwards.
var _voDocSegsCache = new WeakMap();
function voCacheDocSegs(textBlocks) {
  _voDocSegsCache.delete(textBlocks);
  var segs = voDetectDocuments(textBlocks);
  _voDocSegsCache.set(textBlocks, segs);
  return segs;
}
// Which document a page belongs to, as a key two pages can be compared by.
// A page no stated document covers (an unnumbered run after a document that
// reached its last page, or a run too short to count) is NOT "the same
// document" as every other such page: each contiguous run of them is its own
// document. One shared "-1" bucket once paired an annexure after one
// agreement with a schedule after another (definitions in D30, an expiry and
// an invoice in D04) — the evidence-bundle-7 review, 5 October 2026.
function voDocKeyOf(segs, pageCount) {
  var ids = [];
  for (var d = 0; d < (segs || []).length; d++) {
    for (var q = segs[d].start; q <= segs[d].end; q++) ids[q - 1] = 'd' + d;
  }
  var run = 0;
  for (var i = 0; i < pageCount; i++) {
    if (ids[i] !== undefined) continue;
    if (i === 0 || String(ids[i - 1]).charAt(0) !== 'u') run = i;
    ids[i] = 'u' + run;
  }
  return function (pageIdx) { return ids[pageIdx] !== undefined ? ids[pageIdx] : 'u' + pageIdx; };
}

function voDetectHeadingDocuments(textBlocks) {
  var starts = [], seen = {};
  var heading = /^\s*(?:\[OCR\]\s*)?(franchise agreement|memorandum of understanding|mou|lease agreement|deed of lease|bank statement|witness statement|founding affidavit|opposing affidavit|supplementary affidavit)\b(?=\s|[.:;,\-]|$)/i;
  var annexure = /^\s*(?:\[OCR\]\s*)?(annexure\s+[A-Z0-9]{1,4})(?=\s|[.:;\-]|$)/i;
  for (var i = 0; i < textBlocks.length; i++) {
    var match = heading.exec(String(textBlocks[i] || '')) || annexure.exec(String(textBlocks[i] || ''));
    if (!match) continue;
    var title = match[1].replace(/\s+/g, ' ');
    var key = title.toLowerCase();
    if (seen[key]) {
      if (starts.length && starts[starts.length - 1].key !== key) return [];
      continue;
    }
    if (i > 0) {
      var previous = String(textBlocks[i - 1] || '').slice(-500);
      var next = i + 1 < textBlocks.length ? heading.exec(String(textBlocks[i + 1] || '')) : null;
      var signed = /(?:^|[.!?]\s+)(?:signed\s+(?:by|at|on)\b|signature\s*(?:of\b|:)|commissioner\s+of\s+oaths\b)/i.test(previous);
      var runningHeader = next && next[1].replace(/\s+/g, ' ').toLowerCase() === key;
      if (!signed && !runningHeader) return [];
    }
    seen[key] = true;
    starts.push({ page: i + 1, title: title, key: key });
  }
  if (starts.length < 2 || starts[0].page !== 1) return [];
  var out = [];
  for (var j = 0; j < starts.length; j++) {
    var end = j + 1 < starts.length ? starts[j + 1].page - 1 : textBlocks.length;
    if (end - starts[j].page + 1 < 3) return [];
    out.push({ start: starts[j].page, end: end, pages: end - starts[j].page + 1, statedTotal: null, title: starts[j].title });
  }
  return out;
}

// Fallback for flattened bundles (a 597-page platform-output export with no
// per-document "Page x of y", no seal footers and no known headings): cluster
// on repeated running-header signatures. A header line that recurs on three or
// more pages is a document's own masthead; a change of masthead is a boundary.
function voDetectDocumentsBySignature(textBlocks) {
  if (!textBlocks || textBlocks.length < 6) return [];
  var norm = function (s) { return String(s || '').replace(/\s+/g, ' ').trim().toLowerCase(); };
  var heads = [], i;
  for (i = 0; i < textBlocks.length; i++) {
    heads.push(norm(String(textBlocks[i] || '').slice(0, 80)));
  }
  var freq = {};
  for (i = 0; i < heads.length; i++) if (heads[i].length >= 12) freq[heads[i]] = (freq[heads[i]] || 0) + 1;
  var starts = [];
  for (i = 0; i < heads.length; i++) {
    if (!freq[heads[i]] || freq[heads[i]] < 3) continue;
    if (i > 0 && heads[i] === heads[i - 1]) continue;
    starts.push(i);
  }
  if (starts.length < 2 || starts[0] !== 0) return [];
  var out = [], covered = 0;
  for (var s = 0; s < starts.length; s++) {
    var end = s + 1 < starts.length ? starts[s + 1] - 1 : textBlocks.length - 1;
    var len = end - starts[s] + 1;
    if (len < 3) return [];
    covered += len;
    var head = String(textBlocks[starts[s]] || '').replace(/\s+/g, ' ').trim();
    var title = head.split(/[.;:]/)[0].replace(/[^A-Za-z0-9 &'\/,()-]/g, ' ').replace(/\s{2,}/g, ' ').trim();
    if (title.length > 58) title = title.substring(0, 58).replace(/\s+\S*$/, '') + '…';
    // The same furniture screen as voDetectDocuments: a running seal footer is
    // not a document's name.
    if (/verum omnis|sealed (?:original|document)|verumglobal\.foundation|opentimestamps/i.test(title)) title = '';
    out.push({ start: starts[s] + 1, end: end + 1, pages: len, statedTotal: null, title: title.length >= 4 ? title : '' });
  }
  if (out.length < 2 || covered < textBlocks.length * 0.5) return [];
  return out;
}

function voDetectDocumentsFallback(textBlocks) {
  var h = voDetectHeadingDocuments(textBlocks);
  return h.length ? h : voDetectDocumentsBySignature(textBlocks);
}

function voDetectDocuments(textBlocks) {
  if (textBlocks && _voDocSegsCache.has(textBlocks)) return _voDocSegsCache.get(textBlocks);
  if (!textBlocks || textBlocks.length < 6) return [];
  var marks = [];
  for (var i = 0; i < textBlocks.length; i++) {
    var txt = String(textBlocks[i] || '');
    var best = null;
    var consider = function (n, tot) {
      if (!isFinite(n) || !isFinite(tot) || tot < 2 || n < 1 || n > tot) return;
      // The bundle's OWN running numbering ("Clean Bundle Page 326 of 528" on
      // every page of a 528-page bundle) states nothing about the documents
      // inside it; only an exhibit's own "Page 3 of 12" does. Annexure EB's
      // footer made the whole bundle one document and hid every boundary.
      if (tot === textBlocks.length && n === i + 1) return;
      // Nested numberings on one page (a two-page letter sealed on its own,
      // bound into a seven-page compilation, bound into the bundle): the
      // smallest stated total is the document the sealer treated as a unit.
      if (!best || tot < best.total) best = { n: n, total: tot };
    };
    var re = /\b(?:page|p\.?|pg)\s*(\d{1,4})\s*(?:of|\/)\s*(\d{1,4})\b/gi, m;
    while ((m = re.exec(txt)) !== null) consider(parseInt(m[1], 10), parseInt(m[2], 10));
    // This platform's own seal footer states each sealed exhibit's page count
    // ("VERUM OMNIS SEALED ORIGINAL | Seal: VO-65C44F59360E | SHA-512: … |
    // 04/08/2026 12:41:58 Africa/Johannesburg | 45/61"), so a bundle of
    // previously sealed exhibits states its boundaries even when the exhibits
    // print no "Page x of y" of their own. The n/N sits after the last pipe;
    // the date's "04/08" is followed by "/2026" and is never read as one.
    var sealRe = /\bVO-[0-9A-F]{6,}\b(?:\s*\|[^|]{0,90}){0,3}?\s*\|\s*(\d{1,4})\/(\d{1,4})(?![\/\d])/gi;
    while ((m = sealRe.exec(txt)) !== null) consider(parseInt(m[1], 10), parseInt(m[2], 10));
    marks.push(best);
  }
  // Walk the bundle, cutting where the stated total changes or the stated page
  // number restarts. Pages with no marker inherit the run they sit in.
  var segs = [], cur = null;
  for (var p = 0; p < marks.length; p++) {
    var mk = marks[p];
    // An unmarked page inherits the run it sits in, unless that document has
    // already reached its stated last page: three printed emails after the
    // 49-page exhibit VO-553451FF1282 ("… | 49/49") were counted into it as
    // "p. 9 – 60, 52 pages" (evidence-bundle-7-docs, 5 October 2026).
    if (!mk) { if (cur && cur.lastN < cur.total) cur.end = p; continue; }
    var isNew = !cur || mk.total !== cur.total || mk.n <= cur.lastN;
    if (isNew) {
      // The document starts at its own page 1, which sits (n-1) pages back.
      var startIdx = Math.max(cur ? cur.end + 1 : 0, p - (mk.n - 1));
      cur = { start: startIdx, end: p, total: mk.total, lastN: mk.n };
      segs.push(cur);
    } else {
      cur.end = p;
      cur.lastN = mk.n;
    }
  }
  if (segs.length < 2) return voDetectDocumentsFallback(textBlocks);
  // A run must be substantial to count as a document, and the runs must cover
  // enough of the bundle to be worth stating at all.
  var out = [], covered = 0;
  for (var s = 0; s < segs.length; s++) {
    var len = segs[s].end - segs[s].start + 1;
    if (len < 3) continue;
    covered += len;
    out.push({ start: segs[s].start + 1, end: segs[s].end + 1, pages: len, statedTotal: segs[s].total });
  }
  if (out.length < 2 || covered < textBlocks.length * 0.5) return voDetectDocumentsFallback(textBlocks);
  // Name each document from the first line of its own first page, so the
  // reader sees "Caltex Franchise Agreement", not just a page range.
  for (var d = 0; d < out.length; d++) {
    var head = String(textBlocks[out[d].start - 1] || '').replace(/\s+/g, ' ').trim();
    // A first page the engine set aside carries its placeholder, never a
    // title ("prior verum omnis report page excluded" was printed as a
    // document's name, evidence-bundle-7-docs).
    if (/^prior verum omnis report page excluded\./.test(head)) { out[d].title = 'Verum Omnis analysis (set aside from scanning)'; continue; }
    if (/^prior analysis page excluded\./.test(head)) { out[d].title = 'Prior analysis (set aside from scanning)'; continue; }
    if (/^analysis template boilerplate excluded\./.test(head)) { out[d].title = 'Verum Omnis analysis template (set aside from scanning)'; continue; }
    // Drop the page marker and any seal furniture before reading a title. No
    // lookbehind here: Safari before 16.4 throws on it and the whole scan dies.
    head = head.replace(/^ocr\b[\s:.\-]*/i, ' ');
    head = head.replace(/\b(?:page|p\.?|pg)\s*\d+\s*(?:of|\/)\s*\d+\b/gi, ' ');
    head = head.replace(/^(?:verum omnis[^|]*\||[0-9a-f]{8,}\s*)/i, '').trim();
    // A head that is the platform's own seal furniture names nothing. The
    // 30-document run (9 December 2026) titled segment after segment after the
    // footer its own inner seals print on every page - "OCR GH2 i Verum Omnis
    // Sealed Document Source" - so the report listed the seal, not the
    // document, and no reader could tell one exhibit from another.
    if (/verum omnis|sealed (?:original|document)|verumglobal\.foundation|opentimestamps/i.test(head)) head = '';
    var title = (head.split(/[.;:]/)[0] || '')
      .replace(/[^A-Za-z0-9 &'\/,()-]/g, ' ').replace(/\s{2,}/g, ' ').trim();
    if (title.length > 58) title = title.substring(0, 58).replace(/\s+\S*$/, '') + '…';
    out[d].title = title.length >= 4 ? title : '';
  }
  return out;
}

