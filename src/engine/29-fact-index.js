// ===== Document fact index (descriptive; no contradictions, no verdicts) =====
// The foundation of cross-document reading (CROSS-DOC-CONTRADICTION-DESIGN.md,
// stage A). It classifies each page and extracts a small, page-anchored fact
// record from the RECORD pages, each field quoted from the page. It is purely
// descriptive: it states what a page says, quoted and paged. It asserts NO
// contradiction, names NO offence, reaches NO conclusion about ownership or
// anyone's conduct — those are not the engine's to make (Verdict Reservation).
// A secondary-source, submission or analysis page is classified as such and is
// NOT a record fact, so an account OF the record is never read as the record.
var VO_FACT_CLASS_CUES = [
  ['ownership-notice', /\b(?:notice of change of ownership|change of ownership of a vessel|change of ownership)\b/i],
  ['sale', /\b(?:deed of sale|agreement of sale|sale agreement|bill of sale|hereby sells?|sells? (?:to|the)|purchase price|sold (?:to|the)\b)/i],
  ['swap', /\b(?:swap(?:ped)?|exchange of vessels?|in exchange for|no money changing hands|exchanged the vessel)\b/i],
  ['lease', /\b(?:lease agreement|rental agreement|rental contract|monthly rental|the lessee|the lessor)\b/i],
  ['permit', /\b(?:permit conditions|fishing right|linefish right|licen[cs]e conditions|quota|permit number|zone [a-z]\b)/i],
  ['certificate', /\b(?:local general safety certificate|buoyancy certificate|survey certificate|safety certificate|certificate of)\b/i],
  ['correspondence', /\b(?:dear (?:sir|madam|mr|mrs|ms)|yours (?:faithfully|sincerely)|kind regards|subject:\s|^from:\s|^to:\s)/im]
];
function voClassifyPage(text, isSecondary) {
  if (isSecondary || voIsVerumAnalysisPage(text)) return 'analysis-secondary';
  var s = String(text || '').replace(/\s+/g, ' ');
  for (var i = 0; i < VO_FACT_CLASS_CUES.length; i++) if (VO_FACT_CLASS_CUES[i][1].test(s)) return VO_FACT_CLASS_CUES[i][0];
  return 'other';
}
var VO_FACT_VESSEL_RE = /\bDTD\s?\d{1,4}\s?[A-Z]\b/ig;
var VO_FACT_RIGHT_RE = /\b(?:LF|KSBS)\d{3,}\b/ig;
var VO_FACT_AMOUNT_RE = /\b(?:R|ZAR|USD|US\$|\$|EUR|€|GBP|£)\s?\d[\d  ,.]{2,}\d\b/ig;
var VO_FACT_COMPANYREG_RE = /\b\d{4}\/\d{6}\/\d{2}\b/g;
// A party name: a capitalised word, then capitalised words OR lowercase name
// particles ("van der", "de la", "von"), with an optional company suffix
// ("(Pty) Ltd", "CC", "Trust"), so "Pieter van der Merwe" and "Harbor (Pty)
// Ltd" are captured whole, not truncated to the first word.
var VO_FACT_PARTICLE = '(?:van(?:\\s+der|\\s+den)?|von|de(?:\\s+la|\\s+le)?|du|le|la|den|der|ter|ten|bin|al)';
var VO_FACT_SUFFIX = '(?:\\s+\\(Pty\\)\\s+Ltd|\\s+\\(Pty\\)\\s+Limited|\\s+\\(Edms\\)\\s+Bpk|\\s+CC|\\s+Ltd|\\s+Limited|\\s+Inc|\\s+LLP|\\s+Trust|\\s+NPC)?';
var VO_FACT_NAME = '([A-Z][A-Za-z.\'’-]+(?:\\s+(?:' + VO_FACT_PARTICLE + '|[A-Z][A-Za-z.\'’-]+)){0,4}' + VO_FACT_SUFFIX + ')';
// Shared negation/context gate (used by the authority detector D08 and by the
// cross-document owner-direction extractor). It answers one question: does the
// phrase at `idx` sit inside a NEGATED clause — "was never signed by or on
// behalf of…", "was never transferred from X to Y" — so a detector must not
// read it as a positive assertion? The negator must be the operative token
// immediately governing the phrase (end-anchored, at most a couple of adverbial
// fillers between), so a distant noun-negation ("there is no dispute that X
// transferred…") does NOT suppress a real claim. No regex lookbehind
// (Safari < 16.4): the preceding clause text is sliced out and tested forward.
var VO_NEGATOR_TAIL = /(?:\bno\b|\bnever\b|\bnot\b|\bcannot\b|\bwithout\b|\bneither\b|\bnor\b|\bun(?:signed|executed|dated)\b|\bfail(?:ed|s)?\s+to\b|\brefus(?:ed|es|e)\s+to\b|\bdeclin(?:ed|es|e)\s+to\b|\b\w*n['’]t\b)(?:\s+(?:been|yet|ever|actually|duly|validly|in\s+fact))*\s*$/i;
function voNegatedBefore(text, idx) {
  // the current clause only: drop everything up to the last clause terminator
  // within a bounded look-back, so a negator in an earlier sentence is ignored.
  var pre = String(text || '').slice(Math.max(0, idx - 48), idx).replace(/^[\s\S]*[.;:]\s/, '');
  return VO_NEGATOR_TAIL.test(pre);
}
var VO_FACT_OWNER_DIR = [
  new RegExp('previous owner\\s*:?\\s*' + VO_FACT_NAME + '[\\s\\S]{0,60}?new owner\\s*:?\\s*' + VO_FACT_NAME, 'i'),
  new RegExp('(?:transferred|transfer|changed|passed|sold)\\s+from\\s+' + VO_FACT_NAME + '\\s+to\\s+' + VO_FACT_NAME, 'i'),
  // "X (hereby) sells/sold/transferred/conveyed … to Y" — names both the
  // transferor and the new owner, as a sale or swap deed does. The transferor
  // is anchored to a sentence start (begin, or after a ". "/"; ") so it cannot
  // run back across a sentence boundary into a document title ("Deed of sale.
  // T.F. Hardouin…"). No lookbehind (Safari < 16.4) — the boundary is consumed.
  new RegExp('(?:^|[.;:]\\s+)' + VO_FACT_NAME + '\\s+(?:hereby\\s+)?(?:sell[s]?|sold|transfer(?:s|red)?|convey(?:s|ed)?)\\b[\\s\\S]{0,40}?\\bto\\s+' + VO_FACT_NAME, 'i')
];
// Acquirer only ("sells/transfers/conveys … to Y", "the vessel passes to Y"):
// a sale or swap page often names who the vessel goes TO without a "from X".
var VO_FACT_ACQUIRER = new RegExp('(?:sell[s]?|sold|transfer[s]?|transferred|convey[s]?|conveyed|awarded|passes|passed)\\b[\\s\\S]{0,40}?\\bto\\s+' + VO_FACT_NAME, 'i');
function voFactSnippet(raw, idx, len) {
  var s = raw.slice(Math.max(0, idx - 90), idx + (len || 0) + 90).replace(/\s+/g, ' ').trim();
  return s.length > 200 ? s.slice(0, 197) + '…' : s;
}
// The bounds [start,end) of the sentence/clause containing position `pos`,
// bounded by a real terminator on each side and capped so a run-on with no
// terminator cannot return the whole page. A terminator is [.;:] followed by
// whitespace, or a newline — but NOT a period inside an initial ("T.F.", "R.")
// nor inside a registration ("DTD200A."), which are masked first so they are not
// read as sentence ends. The mask is length-preserving, so positions map 1:1 to
// the original. Keyed off `pos` (a match START), never a match length, because
// the owner-name regex can greedily consume a trailing word. No regex lookbehind.
function voSentenceBounds(s, pos) {
  s = String(s || '');
  var MAX = 600;
  var mask = s.replace(/\b[A-Z]\./g, function (x) { return x.charAt(0) + '\x01'; });
  var TERM = /[.;:](?=\s)|\n/g, t, start = 0, end = s.length;
  while ((t = TERM.exec(mask)) !== null) {
    if (t.index < pos) { start = t.index + 1; }
    else { end = t.index + 1; break; }
    if (t.index === TERM.lastIndex) TERM.lastIndex++;
  }
  if (pos - start > MAX) start = pos - MAX;
  if (end - pos > MAX) end = pos + MAX;
  return { start: start, end: end };
}
// The FULL transfer sentence, stored BYTE-FAITHFULLY from the PRISTINE text —
// exact whitespace, the whole sentence (not a fixed window), read from the
// untouched source (not the boilerplate-stripped `raw`), so the record's quote is
// the real passage and "quoted from the page" is literally true (Sourcery #3/#4).
function voFullQuote(orig, idx) {
  var sb = voSentenceBounds(orig, idx);
  return String(orig || '').slice(sb.start, sb.end);
}
// Every vessel registration named in a span, normalised to the vessel key.
function voVesselsIn(str) {
  var out = [], m;
  VO_FACT_VESSEL_RE.lastIndex = 0;
  while ((m = VO_FACT_VESSEL_RE.exec(String(str || ''))) !== null) {
    out.push(m[0].replace(/\s+/g, '').toUpperCase());
    if (m.index === VO_FACT_VESSEL_RE.lastIndex) VO_FACT_VESSEL_RE.lastIndex++;
  }
  return out;
}
// The date that belongs to a transfer, not just the first date on the page. It
// is read from the transfer's own clause (the part of the sentence before the
// owner-direction match, back to the last terminator) plus a bounded window
// after it, where "on <date>" / "Dated <date>" sits. A date in another sentence
// on the page is never used, so it cannot flip a conflict's Type A/B shape. Only
// an established (four-digit-year) date qualifies; a two-digit year is ignored.
function voTransferDate(raw, start, len) {
  raw = String(raw || '');
  var before = raw.slice(Math.max(0, start - 60), start).replace(/^[\s\S]*[.;:]\s/, '');
  var win = before + raw.slice(start, start + (len || 0) + 100);
  var ds = voExtractDates(win);
  for (var i = 0; i < ds.length; i++) {
    if (!/^\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2}$/.test(ds[i]) && voDateSortKey(ds[i]) !== null) return ds[i];
  }
  return null;
}
// The vessel a transfer is ABOUT, so on a page naming more than one vessel the
// transfer binds to the right one, not to every vessel on the page (Sourcery #2).
// (1) the vessel named in the transfer's OWN sentence; else (2) the immediately-
// preceding sentence, but ONLY when it names exactly one vessel (a single-subject
// "Vessel DTDxxx." line) — never a multi-vessel listing, which is ambiguous and
// must not bind the transfer. Null when neither resolves to a single vessel.
// Searched on the pristine text (same indices as `raw`, which is length-preserving).
function voOwnerVessel(orig, idx) {
  orig = String(orig || '');
  var sb = voSentenceBounds(orig, idx);
  var inSent = voVesselsIn(orig.slice(sb.start, sb.end));
  if (inSent.length) return inSent[0];
  if (sb.start > 0) {
    var prev = voSentenceBounds(orig, sb.start - 1);
    var inPrev = voVesselsIn(orig.slice(prev.start, prev.end));
    if (inPrev.length === 1) return inPrev[0];
  }
  return null;
}
// Does a text span itself state a transfer (an owner direction or an acquirer)?
// Used so a leading document title is NOT stripped when the opening sentence is
// also the transfer ("Deed: Terry Hardouin sells DTD910Z to Ritzema Louw.") —
// stripping it would lose the transfer (Sourcery #4).
function voHasOwnerDir(s) {
  s = String(s || '');
  for (var i = 0; i < VO_FACT_OWNER_DIR.length; i++) if (VO_FACT_OWNER_DIR[i].test(s)) return true;
  return VO_FACT_ACQUIRER.test(s);
}
// Every match of a repeatable field, each with the verbatim line it sits on,
// so a page that names two vessels (a swap) shows both — never only the first.
function voFactAll(re, raw, norm) {
  var out = [], seen = {}, m;
  re.lastIndex = 0;
  while ((m = re.exec(raw)) !== null) {
    var v = norm ? norm(m[0]) : m[0].replace(/\s+/g, ' ').trim();
    if (seen[v]) continue;
    seen[v] = true;
    out.push({ value: v, quote: voFactSnippet(raw, m.index, m[0].length) });
    if (m.index === re.lastIndex) re.lastIndex++;
  }
  return out;
}
// The facts a single page states. Every value is kept WITH the verbatim line it
// came from (per-value quote), and repeatable fields keep all their matches. A
// field is empty/null when the page does not state it; nothing is inferred.
function voExtractPageFacts(text) {
  // `orig` is the pristine page text (byte-faithful quotes read from it). `raw`
  // has seal boilerplate blanked for matching — but LENGTH-PRESERVING (each match
  // replaced by an equal run of spaces) so an index in `raw` is the same index in
  // `orig`, and a quote sliced from `orig` is the untouched source (Sourcery #3).
  var orig = String(text || '');
  var raw = orig.replace(VO_SEAL_BOILERPLATE_RE, function (m) { return Array(m.length + 1).join(' '); });
  var facts = {
    vessels: voFactAll(VO_FACT_VESSEL_RE, raw, function (x) { return x.replace(/\s+/g, '').toUpperCase(); }),
    rights: voFactAll(VO_FACT_RIGHT_RE, raw, function (x) { return x.toUpperCase(); }),
    amounts: voFactAll(VO_FACT_AMOUNT_RE, raw),
    companyRegs: voFactAll(VO_FACT_COMPANYREG_RE, raw),
    date: null, dateQuote: null, ownerFrom: null, ownerTo: null, ownerQuote: null, ownerQuoteFull: null, ownerDate: null, ownerVessel: null
  };
  var ds = voExtractDates(raw);
  for (var di = 0; di < ds.length; di++) {
    // the instrument's date: the first date with an established (four-digit) year
    if (!/^\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2}$/.test(ds[di]) && voDateSortKey(ds[di]) !== null) {
      facts.date = ds[di];
      var dAt = raw.indexOf(ds[di]);
      facts.dateQuote = dAt >= 0 ? voFactSnippet(raw, dAt, ds[di].length) : null;
      break;
    }
  }
  // A trailing capitalised non-name word ("Dated", "Signed", "The") can be
  // pulled into the name match; strip it so the party is just the party. A
  // company suffix (Ltd/CC/Trust) is NOT a trailing stopword and is kept.
  var VO_FACT_NAME_TAIL = /\s+(?:dated|date|signed|on|of|at|in|by|and|for|to|the|this|that|vessel|registration|previous|new|owner|hereby|was|is)\b[\s\S]*$/i;
  var cleanName = function (n) { return n.replace(/\s+/g, ' ').trim().replace(VO_FACT_NAME_TAIL, '').replace(/[\s.,;:]+$/, '').trim(); };
  // Drop a leading document title ("DEED OF SALE.", "Notice of Change of
  // Ownership of a Vessel.") before reading the owner direction, so a transferor
  // name is never captured from the title instead of the body. The offset is
  // kept so the quote still points into the real page text.
  // …UNLESS the opening sentence is itself the transfer ("Deed: Terry Hardouin
  // sells DTD910Z to Ritzema Louw."), in which case stripping it would lose the
  // transfer — so only strip a title that does not itself state one (Sourcery #4).
  var titleM = raw.match(/^\s*[\s\S]{0,80}?\b(?:deed|notice|agreement|memorandum|certificate|licen[cs]e|lease|contract|minute|affidavit|letter|register|application)\b[^.]{0,80}?\.\s+/i);
  var bodyAt = (titleM && !voHasOwnerDir(titleM[0])) ? titleM[0].length : 0;
  var body = raw.slice(bodyAt);
  // A NEGATED transfer ("… was never transferred from X to Y") is not a transfer:
  // skip it so a non-event never becomes a positive ownership claim. The date is
  // read from the transfer's own clause (voTransferDate), never the first date on
  // the page, so an unrelated page date cannot flip the conflict's shape.
  for (var oi = 0; oi < VO_FACT_OWNER_DIR.length; oi++) {
    var om = body.match(VO_FACT_OWNER_DIR[oi]);
    if (om && !voNegatedBefore(raw, bodyAt + om.index)) {
      facts.ownerFrom = cleanName(om[1]); facts.ownerTo = cleanName(om[2]);
      facts.ownerQuote = voFactSnippet(raw, bodyAt + om.index, om[0].length);
      facts.ownerQuoteFull = voFullQuote(orig, bodyAt + om.index);
      facts.ownerDate = voTransferDate(raw, bodyAt + om.index, om[0].length);
      facts.ownerVessel = voOwnerVessel(orig, bodyAt + om.index);
      break;
    }
  }
  if (!facts.ownerTo) {
    var am = body.match(VO_FACT_ACQUIRER);
    if (am && !voNegatedBefore(raw, bodyAt + am.index)) {
      facts.ownerTo = cleanName(am[1]);
      facts.ownerQuote = voFactSnippet(raw, bodyAt + am.index, am[0].length);
      facts.ownerQuoteFull = voFullQuote(orig, bodyAt + am.index);
      facts.ownerDate = voTransferDate(raw, bodyAt + am.index, am[0].length);
      facts.ownerVessel = voOwnerVessel(orig, bodyAt + am.index);
    }
  }
  return facts;
}
// Flatten a page's facts into {label, value, quote} rows so every stated value
// carries its own verbatim support.
function voFactRows(f) {
  var rows = [];
  f.vessels.forEach(function (v) { rows.push({ label: 'vessel', value: v.value, quote: v.quote }); });
  if (f.ownerFrom || f.ownerTo) rows.push({ label: 'owner', value: (f.ownerFrom || '?') + ' → ' + (f.ownerTo || '?'), quote: f.ownerQuote });
  f.rights.forEach(function (v) { rows.push({ label: 'right', value: v.value, quote: v.quote }); });
  f.amounts.forEach(function (v) { rows.push({ label: 'amount', value: v.value, quote: v.quote }); });
  f.companyRegs.forEach(function (v) { rows.push({ label: 'company reg', value: v.value, quote: v.quote }); });
  if (f.date) rows.push({ label: 'date', value: f.date, quote: f.dateQuote });
  return rows;
}
// One record per RECORD page that states at least one fact; secondary/analysis
// pages are listed separately and never enter the record set. Each record
// carries the flattened fact rows, every one with its own verbatim quote.
function voBuildFactIndex(textBlocks, secondaryPages) {
  var records = [], excluded = [];
  if (!textBlocks || !textBlocks.length) return { records: records, excluded: excluded };
  var secSet = {};
  if (Array.isArray(secondaryPages)) for (var s = 0; s < secondaryPages.length; s++) secSet[secondaryPages[s]] = true;
  for (var p = 0; p < textBlocks.length; p++) {
    var page = p + 1;
    var kind = voClassifyPage(textBlocks[p], !!secSet[page]);
    if (kind === 'analysis-secondary') { excluded.push({ page: page, kind: kind }); continue; }
    var f = voExtractPageFacts(textBlocks[p]);
    var rows = voFactRows(f);
    if (!rows.length) continue;
    records.push({
      page: page, kind: kind, facts: rows,
      vessels: f.vessels.map(function (x) { return x.value; }),
      rights: f.rights.map(function (x) { return x.value; }),
      amounts: f.amounts.map(function (x) { return x.value; }),
      companyRegs: f.companyRegs.map(function (x) { return x.value; }),
      date: f.date, ownerFrom: f.ownerFrom, ownerTo: f.ownerTo, ownerQuote: f.ownerQuote, ownerQuoteFull: f.ownerQuoteFull, ownerDate: f.ownerDate, ownerVessel: f.ownerVessel
    });
  }
  return { records: records, excluded: excluded };
}

