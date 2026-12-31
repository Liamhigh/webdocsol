// ===================== PAGE-ANCHOR BACK-FILL =====================
// Most detectors scan the joined text and report location "Full document", which
// downstream becomes page 0 — so the highest-value findings (CT01/CT14/CT35/…)
// arrived unanchored. This pass pins a finding to a real page when its evidence
// resolves to EXACTLY ONE page: either a verbatim quoted passage found on one
// page, or the distinctive tokens after a colon co-occurring on one page. If the
// evidence spans multiple pages or can't be located, the finding stays "Full
// document" — no false precision, and a genuinely cross-page conflict is not
// misreported as living on a single page.
function voNormMatch(s) {
  // Keep Unicode letters/numbers (accented names, non-Latin scripts) rather than
  // stripping to a-z0-9, which would mangle e.g. "Nortjé"; collapse the rest to
  // spaces. \p{L}\p{N} needs the /u flag (ES2018, supported in every browser we
  // target and in Node).
  // NFC first so a precomposed "é" and a decomposed "e"+combining-acute compare
  // equal (the combining mark would otherwise be stripped from only one side).
  return String(s == null ? '' : s).normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N} ]+/gu, ' ').replace(/\s+/g, ' ').trim();
}

function voPageForEvidence(ev, normBlocks) {
  var text = String(ev == null ? '' : ev);
  // 1. Verbatim quoted fragments (straight or curly quotes), 14+ chars.
  var frags = [];
  var qRe = /["“”‘’']([^"“”‘’']{14,})["“”‘’']/g, m;
  while ((m = qRe.exec(text)) !== null) frags.push(m[1]);
  for (var i = 0; i < frags.length; i++) {
    var norm = voNormMatch(frags[i]);
    if (norm.length < 12) continue;
    // Use a solid inner window so a fragment cut at a page edge still matches.
    var start = Math.floor((norm.length - 30) / 2);
    var probe = norm.length > 40 ? norm.slice(start, start + 30) : norm;
    var hits = [];
    for (var b = 0; b < normBlocks.length; b++) { if (normBlocks[b].indexOf(probe) !== -1) hits.push(b + 1); }
    if (hits.length === 1) return hits[0];
  }
  // 2. Distinctive tokens after a colon ("... claims: registered, liquidated").
  var colon = text.indexOf(':');
  if (colon !== -1) {
    var toks = voNormMatch(text.slice(colon + 1)).split(' ').filter(function (w) { return w.length >= 5; });
    toks = toks.slice(0, 4);
    if (toks.length >= 2) {
      var pages = [];
      for (var b2 = 0; b2 < normBlocks.length; b2++) {
        var all = true;
        for (var t = 0; t < toks.length; t++) { if (normBlocks[b2].indexOf(toks[t]) === -1) { all = false; break; } }
        if (all) pages.push(b2 + 1);
      }
      if (pages.length === 1) return pages[0];
    }
  }
  return 0;
}

// MULTI-PAGE ANCHORING. A document-wide pattern — many email domains, a bank
// account repeated across correspondence — is NOT unanchorable; it is anchored
// to a SET of pages. voPageForEvidence resolves a page only when a probe hits
// EXACTLY one, so these findings ("Multiple email domains: …", location
// "Multiple pages") failed the anchor rule and dropped out of the report as
// unanchored observations, even though every instance sits on a known page.
//
// This UPHOLDS the anchor rule rather than waiving it: the finding must still
// cite real pages, and a pattern that cannot be enumerated to a bounded page
// set stays unanchored. Probes must be >= 4 normalised chars, so a bare "R" or
// "$" (which appears on nearly every page) can never anchor anything.
var VO_MULTIPAGE_CAP = 25; // hitting more pages than this is noise, not an anchor
function voPagesForEvidence(ev, normBlocks, cap) {
  var text = String(ev == null ? '' : ev);
  // `cap === undefined` rather than a truthiness test, so an explicit cap of 0
  // ("anchor nothing") is honoured instead of silently becoming the default.
  var limit = (cap === undefined || cap === null) ? VO_MULTIPAGE_CAP : cap;
  var probes = [], i, m;
  // Items enumerated after a colon: "Multiple email domains: a.com, b.org".
  var colon = text.indexOf(':');
  if (colon !== -1) {
    var items = text.slice(colon + 1).split(/[,;]/);
    for (i = 0; i < items.length; i++) {
      var t = voNormMatch(items[i]);
      if (t.length >= 4) probes.push(t);
    }
  }
  // Verbatim quoted fragments.
  var qRe = /["“”‘’']([^"“”‘’']{6,})["“”‘’']/g;
  while ((m = qRe.exec(text)) !== null) {
    var q = voNormMatch(m[1]);
    if (q.length >= 4) probes.push(q);
  }
  if (!probes.length) return [];
  // Short-circuit once the page set passes the cap: beyond it the answer is
  // already "not an anchor", so scanning the rest of a 491-page bundle for every
  // remaining probe is pure waste. This is the common case for a probe that is
  // too generic, and it is exactly the case that was slowest.
  var pageSet = {}, found = 0;
  for (i = 0; i < probes.length; i++) {
    for (var b = 0; b < normBlocks.length; b++) {
      if (normBlocks[b].indexOf(probes[i]) === -1) continue;
      if (pageSet[b + 1]) continue;
      pageSet[b + 1] = true;
      if (++found > limit) return []; // too widespread to be an anchor
    }
  }
  var pages = Object.keys(pageSet).map(Number).sort(function (x, y) { return x - y; });
  if (pages.length < 2) return [];
  return pages;
}

function voBackfillPageAnchors(findings, blocks) {
  if (!blocks || blocks.length < 2) return findings; // one block: nothing to pin against
  var normBlocks = blocks.map(voNormMatch);
  for (var i = 0; i < findings.length; i++) {
    var f = findings[i];
    if (/page\s+\d+/i.test(String(f.location || ''))) continue; // detector already anchored it
    var pg = voPageForEvidence(f.evidence, normBlocks);
    if (pg > 0) { f.location = 'Page ' + pg; continue; }
    // Single page failed: a document-wide pattern is anchored to a page SET.
    var multi = voPagesForEvidence(f.evidence, normBlocks);
    if (multi.length) f.location = 'Pages ' + multi.join(', ');
  }
  return findings;
}

// Template/boilerplate suppression. Case bundles built on the Verum Omnis
// analysis template embed the template's own pages, whose ILLUSTRATIVE text
// ("cropped WhatsApp logs", "forged messages", worked contradiction examples,
// jurisdiction checklists) uses exactly the vocabulary the detectors hunt for.
// A keyword detector cannot tell teaching text from evidence — the Greensky
// scan's unanchored "image manipulation" finding matched the template's own
// example, not the screenshots. Pages carrying the template masthead are
// excluded from evidence scanning (replaced IN PLACE with a neutral
// placeholder so page numbering and page-count statistics survive), and the
// exclusion is disclosed via the returned note (Prime Directive 6).
var VO_TEMPLATE_PAGE_RE = /INSTITUTIONAL\s+REVIEW\s+TEMPLATE|GOLD\s+STANDARD\s+FOR\s+FORENSIC\s+CHAT\s+LOG\s+ANALYSIS/i;
var VO_TEMPLATE_PLACEHOLDER = new Array(11).join('analysis template boilerplate excluded. ');
function voExcludeTemplatePages(textBlocks) {
  if (!textBlocks || textBlocks.length < 2) return null;
  var templatePages = [];
  for (var tp = 0; tp < textBlocks.length; tp++) {
    if (VO_TEMPLATE_PAGE_RE.test(textBlocks[tp] || '')) {
      templatePages.push(tp + 1);
      textBlocks[tp] = VO_TEMPLATE_PLACEHOLDER;
    }
  }
  if (!templatePages.length) return null;
  var tpList = templatePages.length > 12
    ? templatePages.slice(0, 12).join(', ') + ', … (' + templatePages.length + ' in total)'
    : templatePages.join(', ');
  return 'Template boilerplate: ' + templatePages.length + ' page(s) (' + tpList +
    ') carry the Verum Omnis analysis-template masthead. Their text is instructional boilerplate' +
    ' (worked examples, keyword checklists), not case evidence, and was excluded from contradiction scanning.';
}

// A PRIOR VERUM OMNIS REPORT bound into the bundle is analysis, not evidence.
// Annexure EB opened with a 26-page Verum Omnis supplementary report (masthead
// "VERUM OMNIS FORENSIC REPORT … Report Reference: VO-AF-2026-0523-SUPP"), and
// the engine read its own earlier narrative as the record: "goodwill forfeiture
// contradiction" on p.2 was sealed as a CT45 finding against p.3, and the
// running title "…Unsigned Agreements…" on 40 pages became a CT23 signature
// finding. The engine must never analyse a Verum Omnis report as evidence, so
// pages carrying a Verum Omnis report masthead — and pages carrying that
// report's own running title — are excluded in place (page numbering and
// counts survive) and the exclusion is disclosed (Prime Directive 6). Pages
// without an analysis signal remain available even between recognised pages.
var VO_SECONDARY_REPORT_REF_RE = /Report\s+Reference\s*:\s*VO-/i;
// The brand and the KIND OF REPORT must sit together ("VERUM OMNIS FORENSIC
// REPORT", "Verum Omnis Court-Ready Narrative", "Verum Omnis Preliminary
// Documentary Review"): an exhibit inside a
// Verum-sealed bundle that merely mentions "the forensic report" beside the
// seal footer is evidence, not a report page. A SEALED DOCUMENT is not a
// report either: "Verum Omnis Sealed Document | Source: … | Page 1 of 4" and
// "VERUM OMNIS SEAL | seal-…" are the footers this platform prints on the
// EVIDENCE it seals, and a bundle of previously sealed exhibits is the common
// case. The 27 Sep 2026 evidence-bundle-2-docs run excluded its first 38
// pages (an email chain, statements, an affidavit) on those footers alone and
// then reported that every page had been read.
var VO_SECONDARY_REPORT_MASTHEAD_RE = /V\s?E\s?R\s?U\s?M\s+O\s?M\s?N\s?I\s?S[\s|\-–—:·•]{1,40}(?:FORENSIC\s+(?:EVIDENCE\s+)?REPORT|FORENSIC\s+ANALYSIS|FORENSIC\s+NARRATIVE|COURT-?\s?READY\s+NARRATIVE|NARRATIVE\s+REPORT|FORENSIC\s+LEDGER|PRELIMINARY\s+(?:FORENSIC\s+)?DOCUMENTARY\s+REVIEW)/i;
var VO_SECONDARY_SPACED_REPORT_RE = /\bF\s+O\s+R\s+E\s+N\s+S\s+I\s+C\s+R\s+E\s+P\s+O\s+R\s+T\b/i;
var VO_SECONDARY_FACTUAL_RECORD_RE = /\bComplete\s+Factual\s+Record\b/i;
var VO_SECONDARY_CONTRADICTION_SCHEDULE_RE = /\bSchedule\s+of\s+Contradictions\b/i;
var VO_CONSTITUTION_REPORT_TEMPLATE_RE = /\bEvery\s+forensic\s+report\s+generated\s+under\s+this\s+Constitution\s+must\s+follow\s+this\s+template\b/i;
var VO_SECONDARY_REPORT_TITLE_RE = /\b((?:supplementary|forensic|final|interim|preliminary|investigation)\s+report\s*:\s*[^\n]{10,160})/i; // page text is space-joined, so the title is read from the cue, not from a line start
var VO_SECONDARY_REPORT_PLACEHOLDER = new Array(11).join('prior verum omnis report page excluded. ');
var VO_GENERIC_REPORT_PLACEHOLDER = new Array(11).join('prior analysis page excluded. ');
var VO_GENERIC_REPORT_PLACEHOLDER_HEAD_RE = /^\s*prior analysis page excluded\./i;
var VO_ANALYSIS_SECTION_RE = /\b(?:executive\s+summary|findings?|analysis|conclusion|recommendations?|contradictions?|contradiction\s+ledger|narrative|chronology|triple\s+verification|thesis|antithesis|synthesis|court[- ]ready\s+declaration|provenance(?:\s*(?:&|and)\s*certification)?)\b/i;
var VO_ANALYTICAL_PROSE_RE = /\b(?:this|the|these|our)\s+(?:report|assessment|analysis|review|schedule|findings?|evidence|record|statements?|documents?)\b[^.!?]{0,120}\b(?:finds?|concludes?|compares?|analy[sz](?:e|es|ed|ing)|assesses?|reviews?|identifies?|states?|shows?|supports?|contradicts?|conflicts?|establishes?|records?|reveals?|indicates?|separates?|draws?)\b|\b(?:report|assessment|analysis|review)\s+(?:finds?|concludes?|compares?|analy[sz](?:e|es|ed|ing)|assesses?|reviews?|identifies?|states?|shows?|supports?|contradicts?|conflicts?|establishes?|records?|reveals?|indicates?|separates?|draws?)\b|\b(?:primary\s+)?(?:contradictions?|findings?|statements?)\s+(?:were|are|have\s+been)\s+(?:identified|found|compared|reviewed)\b|\b(?:the\s+)?reviewer\b[^.!?]{0,100}\b(?:finds?|concludes?|compares?|analy[sz](?:e|es|ed|ing)|assesses?|reviews?|identifies?|states?|shows?|supports?|contradicts?|conflicts?|records?|reveals?|indicates?|narrates?|draws?)\b|\b(?:two|both|these)\s+(?:statements?|accounts?|documents?)\b[^.!?]{0,80}\b(?:conflict|contradict|cannot\s+both)\b/i;
var VO_PRIMARY_RECORD_PREFIX_RE = /^\s*(?:letter\b|email\b|correspondence\b|affidavit\b|answering\s+affidavit\b|agreement\b|contract\b|invoice\b|memorandum\b|mou\b|lease\b|deed\b|notice\b|statement\b|certificate\b|court\s+order\b|judgment\b|minutes\b|resolution\b|record\b|primary\s+record\b|from\s*:|sent\s*:|dear\s+(?:sir|madam|registrar|advocate|court)\b|in\s+the\s+(?:high|magistrates?'?|constitutional|labour|supreme|regional|district|land|equality|tax|competition)\s+court\b)/i;
var VO_PRIMARY_RECORD_HEAD_RE = /^\s*(?:letter\b|email\b|correspondence\b|affidavit\b|answering\s+affidavit\b|agreement\b|contract\b|invoice\b|memorandum\b|mou\b|lease\b|deed\b|notice\b|statement\b|certificate\b|court\s+order\b|judgment\b|minutes\b|resolution\b|record\b|primary\s+record\b|from\s*:|sent\s*:|dear\s+(?:sir|madam|registrar|advocate|court)\b)|\bIN\s+THE\s+(?:HIGH|MAGISTRATES?'?|CONSTITUTIONAL|LABOUR|SUPREME|REGIONAL|DISTRICT|LAND|EQUALITY|TAX|COMPETITION)\s+COURT\b/i;
function voHasStructuredAnalysisContent(t) {
  var structuredLedger = /\bcontradiction\s+ledger\b/i.test(t) &&
    /\bB1\b[^.]{0,60}\bcontradiction\s+brain\b/i.test(t) &&
    /\b(?:brain\s+outputs|identified\s+in\s+the\s+evidence)\b/i.test(t) &&
    VO_ANALYTICAL_PROSE_RE.test(t);
  var brainAnalysis = /\bB4\b[^.]{0,40}\blinguistics\b/i.test(t) &&
    /\bB5\b[^.]{0,40}\bmulti[- ]actor\b/i.test(t) &&
    /\bB6\b[^.]{0,40}\bfinancial\s+brain\b/i.test(t) &&
    /\b(?:triple\s+verification|brain\s+outputs|contradiction\s+ledger)\b/i.test(t) &&
    VO_ANALYTICAL_PROSE_RE.test(t);
  return structuredLedger || brainAnalysis;
}
function voHasIndependentAnalysisContent(text) {
  var t = String(text || '');
  return (VO_ANALYSIS_SECTION_RE.test(t) && VO_ANALYTICAL_PROSE_RE.test(t)) ||
    voHasStructuredAnalysisContent(t) ||
    voHasAnalysisFindingTable(t);
}
// A findings table is the engine's own taxonomy printed on the page: three or
// more distinct CT codes, or three or more distinct F### finding identifiers,
// beside the vocabulary of a report. CT codes and F### ids are assigned by
// this engine — a primary record never carries them — so the combination
// identifies an analysis page wherever it sits in the bundle, including the
// finding tables and case-style summaries the prose-based signals miss
// (Brief R, R3). Flagging demotes the page to a disclosed secondary source;
// nothing is deleted.
function voHasAnalysisFindingTable(text) {
  var t = String(text || '');
  var ct = t.match(/\bCT\d{2}\b/g) || [];
  var fid = t.match(/\bF\d{3}\b/g) || [];
  var seen = {}, ctDistinct = 0, fDistinct = 0, i;
  for (i = 0; i < ct.length; i++) if (!seen[ct[i]]) { seen[ct[i]] = 1; ctDistinct++; }
  seen = {};
  for (i = 0; i < fid.length; i++) if (!seen[fid[i]]) { seen[fid[i]] = 1; fDistinct++; }
  var vocab = /\bseverity\b/i.test(t) || /\bfindings?\b/i.test(t) || VO_ANALYSIS_SECTION_RE.test(t);
  return vocab && (ctDistinct >= 3 || fDistinct >= 3);
}
function voIsStandaloneAnalysisCover(text) {
  var t = String(text || '');
  // These covers introduce an analysis rather than an ordinary sealed exhibit.
  if (!voHasIndependentAnalysisContent(t)) return false;
  if (/\bVERUM\s+OMNIS[\s|\-–—:·•]{1,40}FORENSIC\s+NARRATIVE\b/i.test(t)) return /\bPrepared\s+by\s+Verum\s+Omnis\b/i.test(t) && /\bSource\s+seal\s*:/i.test(t);
  if (VO_SECONDARY_FACTUAL_RECORD_RE.test(t)) return /\bPrepared\s+by\s*:[^|]{0,180}\bForensic\s+Investigator\s*,\s*Verum\s+Omnis\b/i.test(t) && /\bHow\s+to\s+read\s+this\s+report\b/i.test(t);
  if (VO_SECONDARY_CONTRADICTION_SCHEDULE_RE.test(t)) return /\bPrepared\s+by\s+Verum\s+Omnis\s+for\s+use\s+in\b/i.test(t) && /\bStatus\s*:\s*FINAL\b/i.test(t) && /\bPurpose\b/i.test(t);
  return false;
}
function voIsFrameworkAnalysisPage(text) {
  var t = String(text || '').replace(/\s+/g, ' ');
  var primaryRecord = VO_PRIMARY_RECORD_PREFIX_RE.test(t.slice(0, 300));
  // Generic report discussion inside a letter or affidavit remains evidence;
  // a complete analytical ledger/brain structure still identifies embedded analysis.
  return (!primaryRecord || voHasStructuredAnalysisContent(t)) && voHasIndependentAnalysisContent(t);
}
function voIsPlatformAnalysisPage(text) {
  var t = String(text || '');
  return voIsFrameworkAnalysisPage(t) &&
    /\bPrepared\s+by\s*:?\s*(?:(?:the\s+)?Forensic\s+Investigator\s*,?\s*)?(?:the\s+)?Verum\s+Omnis\b/i.test(t);
}
function voIsPlatformOutputPage(text) {
  var t = String(text || '');
  var head = t.slice(0, 300);
  if (VO_PRIMARY_RECORD_HEAD_RE.test(head) ||
      /^\s*(?:annexure|annex|exhibit|appendix|schedule)\s+[A-Z0-9]/i.test(head)) return false;
  if (/This\s+document\s+was\s+generated\s+under\s+the\s+Verum\s+Omnis\s+forensic\s+protocol/i.test(t)) return true;
  if (/\bVERUM\s+OMNIS\b[\s\S]{0,80}\bSEAL\s+MANIFEST\b/i.test(t)) return true;
  return /\bFraud\s+Liability\s+Trigger\s+Memo\b/i.test(t) &&
    (/\bVERUM\s+OMNIS\b/i.test(t) || /\bVO-[0-9A-F]{6,}\b/i.test(t));
}
function voIsSecondaryReportPage(text) {
  var t = String(text || '');
  // The Constitution's required-template sentence, a masthead, report
  // reference, cover claim, seal ID or page total is corroboration only.
  return voIsPlatformOutputPage(t) || voIsFrameworkAnalysisPage(t);
}
function voIsSecondaryAnalysisContinuation(text) {
  var t = String(text || '');
  if (voHasIndependentAnalysisContent(t) || /\bDocuments\s+Analysed\b/i.test(t)) return true;
  if (/^\s*(?:\d+(?:\.\d+)*\.?\s*)?(?:analysis|conclusion|contradiction|provenance|certification|findings?)\b/i.test(t) &&
      /\b(?:the\s+)?(?:reviewer|report|analysis)\b/i.test(t)) return true;
  // An analytical D1/D2/D3 source key is the continuation of the analysis,
  // not fresh primary evidence. Exhibit labels alone are common in primary
  // court pages: require three DISTINCT keys and analytical attribution.
  var keys = t.match(/\bD[1-9]\d*\b/g) || [], distinct = [];
  for (var k = 0; k < keys.length; k++) { if (distinct.indexOf(keys[k]) < 0) distinct.push(keys[k]); }
  if (distinct.length < 3) return false;
  return /\bD[1-9]\d*\b[^.]{0,80}\b(?:records?|describes?|adds?|concedes?|discloses?|asserts?|bears?|presents?)\b/i.test(t);
}
function voReportPageMarker(text) {
  var m = /\b(?:page|p\.?)\s*(\d{1,4})\s*(?:of|\/)\s*(\d{1,4})\b/i.exec(String(text || ''));
  return m ? { page: Number(m[1]), total: Number(m[2]) } : null;
}
function voReportPageContinues(previous, current) {
  return !!previous && !!current && current.page === previous.page + 1 &&
    (current.total === previous.total || (previous.page === 1 && previous.total === null && current.page === 2));
}
// A running head that carries the page number, "Private & Confidential — Page 4".
function voRunningHead(head) {
  var m = /\b([A-Za-z]+\s+[A-Za-z&]+\s+[A-Za-z]+)\s*[—–|-]\s*page\s+(\d{1,4})\b/i.exec(head);
  return m ? { label: m[1].replace(/\s+/g, ' ').toLowerCase(), page: Number(m[2]) } : null;
}
// The seals stamped on a page. A page out of a file that was sealed before it went into
// the bundle carries that file's seal as well as the bundle's.
function voStampedSeals(text) {
  var ids = [], re = /\bVERUM\s+OMNIS\s+SEALED\s+ORIGINAL\s*(?:[|—–-]\s*)?(?:Seal:\s*)?(VO-[0-9A-F]{6,})/gi, m;
  while ((m = re.exec(String(text || '')))) if (ids.indexOf(m[1]) < 0) ids.push(m[1]);
  return ids.sort().join(' ');
}
// One document that goes on from page to page. A schedule of contradictions uploaded
// by itself (30 December 2026, 8 pages) says "this schedule
// sets out the contradictions": three pages read as an earlier analysis, five did not,
// and the report left out what stood on the three. A page is a continuation when it
// opens in the middle of the sentence before it, or when a numbered entry on it
// follows one on the page before (A4 then A5).
function voEntryNumbers(text) {
  var out = {}, m, re = /(?:^|\s)([A-Z]?)(\d{1,3})\.\s+(?=["'\u2018\u201c(]?[A-Z])/g;
  while ((m = re.exec(String(text || '')))) out[m[1] + Number(m[2])] = true;
  return out;
}
function voPageGoesOn(previous, current) {
  var end = String(previous || '').trim(), head = String(current || '').trim();
  if (/[A-Za-z0-9,;(\u2013\u2014-]$/.test(end) && /^[a-z]/.test(head)) return true;
  var a = voEntryNumbers(end), b = voEntryNumbers(head);
  return Object.keys(a).some(function (k) {
    var next = k.replace(/\d+$/, function (n) { return String(Number(n) + 1); });
    return !a[next] && b[next] === true;
  });
}
// The words every page after the first opens with, when they repeat at least three words
// of the first page's own head: a title set at the top of each page. '' when there is none.
function voRepeatedTitle(own) {
  if (own.length < 3) return '';
  var words = own.slice(1).map(function (t) { return t.slice(0, 300).split(/\s+/); }), n = 0;
  while (n < words[0].length && words.every(function (w) { return w[n] === words[0][n]; })) n++;
  var title = words[0].slice(0, n), plain = function (t) { return ' ' + t.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() + ' '; };
  var first = plain(own[0].slice(0, 600)), said = plain(title.join(' ')).trim().split(' ');
  for (var k = 0; k + 3 <= said.length; k++) if (first.indexOf(' ' + said.slice(k, k + 3).join(' ') + ' ') >= 0) return title.join(' ');
  return '';
}
// True when the words that read as analysis are the document's own way of speaking:
// the file is one document from its first page to its last, and no page carries this
// platform's own report masthead, report reference, finding table or brain ledger. An
// earlier report, and an analysis bound into a bundle of exhibits, fail one of these and
// stay excluded. One document is shown in one of two ways:
//   - it opens on such a page, some of its pages do not read as analysis, and each page
//     goes on from the one before; or
//   - each page opens with the title of the first, and none is the start of another record.
// In the second case the report masthead is looked for at the top of a page, where a report
// prints it: a document that cites an earlier report by name in its text is not that report.
// The seal cover of a file put in already sealed is not a page of the document: on 31
// December 2026 it stood in front, and the whole document behind it was left unread.
var VO_OWN_REPORT_MASTHEAD_RE = /V\s?E\s?R\s?U\s?M\s+O\s?M\s?N\s?I\s?S[\s|\-\u2013\u2014:\u00b7\u2022]{1,40}(?:FORENSIC\s+(?:EVIDENCE\s+)?REPORT|FORENSIC\s+NARRATIVE|COURT-?\s?READY\s+NARRATIVE|NARRATIVE\s+REPORT|FORENSIC\s+LEDGER|PRELIMINARY\s+(?:FORENSIC\s+)?DOCUMENTARY\s+REVIEW)/i;
function voIsOneContinuousDocument(textBlocks, isReport) {
  var own = textBlocks.map(function (t) { return voStripSealFurniture(String(t || '')).replace(/^\s*(?:\[OCR\]\s*)?/, '').trim(); }), from = 0;
  if (own.length && VO_SEAL_COVER_HEAD_RE.test(own[0])) { from = 1; own = own.slice(1); }
  if (own.length < 2) return false;
  // What the page itself says, not the run the seal's own page count ("page 3/9") carries on.
  var read = own.map(function (t, i) { return isReport[i + from] === true && voIsSecondaryReportPage(textBlocks[i + from]); }), title = voRepeatedTitle(own);
  if (!read.some(Boolean) || (!title && (!read[0] || read.every(Boolean)))) return false;
  for (var i = 0; i < own.length; i++) {
    var t = own[i], head = (i > 0 ? t.slice(title.length) : t).trim().slice(0, 300);
    if (voIsPlatformOutputPage(t) || voHasStructuredAnalysisContent(t) || voHasAnalysisFindingTable(t) || voIsStandaloneAnalysisCover(t) ||
        VO_SECONDARY_REPORT_REF_RE.test(t) || VO_SECONDARY_SPACED_REPORT_RE.test(t) || VO_CONSTITUTION_REPORT_TEMPLATE_RE.test(t) ||
        (title ? VO_OWN_REPORT_MASTHEAD_RE.test(t.slice(0, 120)) : VO_SECONDARY_REPORT_MASTHEAD_RE.test(t))) return false;
    // Under the document's own title, "Affidavit, paras 4.1" is the rest of a citation.
    if (title && /^(?:[a-z]|[A-Za-z]+\s*[,(])/.test(head)) head = '';
    if (i > 0 && (VO_PRIMARY_RECORD_HEAD_RE.test(head) || VO_NEW_RECORD_HEAD_RE.test(head) || VO_SEAL_COVER_HEAD_RE.test(t) || (!title && !voPageGoesOn(own[i - 1], t)))) return false;
  }
  return true;
}
var VO_SEAL_COVER_HEAD_RE = /^[\s\S]{0,60}?\bSEALED\s+(?:BUNDLE|DOCUMENT)\b[\s\S]{0,240}?\bScan\s+with\s+any\s+phone\s+camera\b/i;
function voExcludeSecondaryReportPages(textBlocks, selfAuthoredPages) {
  if (!textBlocks || !textBlocks.length) return null;
  // Pages the intake step already knows are the platform's own output. A
  // bundle assembled from this engine's own report, narrative or certificate
  // is analysis of the record, not the record: the evidence-bundle-3 run
  // (9 December 2026) read the founder's own narrative back as evidence and
  // sealed its conditionals as admissions (pp. 4, 10). The intake names them;
  // the classifier is never asked to guess from page text it cannot see.
  var seeded = {}, seededPages = [];
  var seedList = Array.isArray(selfAuthoredPages) ? selfAuthoredPages : [];
  for (var sd = 0; sd < seedList.length; sd++) {
    var seedPage = Number(seedList[sd]);
    if (!(seedPage > 0) || seedPage > textBlocks.length || seeded[seedPage]) continue;
    seeded[seedPage] = true;
    seededPages.push(seedPage);
  }
  seededPages.sort(function (a, b) { return a - b; });
  var isReport = [], platformReport = [], i;
  for (i = 0; i < textBlocks.length; i++) {
    isReport[i] = !!seeded[i + 1] || voIsSecondaryReportPage(textBlocks[i]);
    if (!isReport[i]) continue;
    platformReport[i] = !!seeded[i + 1] || voIsPlatformAnalysisPage(textBlocks[i]) || voIsPlatformOutputPage(textBlocks[i]);
  }
  // Independent analysis content opens a run. Matching sequential page markers
  // corroborate continuations, but primary-record heads and page-number resets
  // end it; a report reference or seal ID alone never extends the run.
  // The heads are read without the seal's own line above them. A sealed bundle numbers
  // every page of every document in it ("page 14/200"), so on 24 December 2026 that count
  // carried an earlier report through the affidavit and the Constitutional Court order
  // behind it: their headings stood below the seal line and were never seen.
  var analysisOpen = false, previousMarker = null, previousHead = null, previousSeals = '';
  for (i = 0; i < textBlocks.length; i++) {
    var currentText = String(textBlocks[i] || ''), currentMarker = voReportPageMarker(currentText);
    var ownText = voStripSealFurniture(currentText).replace(/^\s*(?:\[OCR\]\s*)?/, ''), ownHead = ownText.slice(0, 300);
    var runningHead = voRunningHead(ownHead), seals = voStampedSeals(currentText);
    // The analysis numbering its own next page: a court named in a section title does not end it.
    var ownNext = analysisOpen && !!runningHead && !!previousHead &&
      runningHead.label === previousHead.label && runningHead.page === previousHead.page + 1;
    var otherFile = analysisOpen && seals !== previousSeals;
    previousHead = runningHead;
    previousSeals = seals;
    if (isReport[i]) {
      analysisOpen = true;
      previousMarker = currentMarker || { page: 1, total: null };
      continue;
    }
    if (analysisOpen && !ownNext && (VO_PRIMARY_RECORD_HEAD_RE.test(ownHead) ||
        VO_NEW_RECORD_HEAD_RE.test(ownHead) || VO_SEAL_COVER_HEAD_RE.test(ownText) || otherFile ||
        (currentMarker && currentMarker.page === 1))) {
      analysisOpen = false;
      previousMarker = null;
      continue;
    }
    if (analysisOpen && (ownNext || voIsSecondaryAnalysisContinuation(currentText) ||
        voReportPageContinues(previousMarker, currentMarker))) {
      isReport[i] = true;
      platformReport[i] = false;
      previousMarker = currentMarker || previousMarker;
      continue;
    }
    analysisOpen = false;
    previousMarker = null;
  }
  if (!seededPages.length && voIsOneContinuousDocument(textBlocks, isReport)) {
    var ownPages = [];
    for (i = 0; i < textBlocks.length; i++) if (isReport[i]) ownPages.push(i + 1);
    return { pages: [], ownAnalysisPages: ownPages, note: 'One continuous document that compares other records: page(s) ' + ownPages.join(', ') + ' discuss contradictions or findings in the document\'s own words. Every page was read. What the file says about another document is this file\'s account of it; check it against that document.' };
  }
  var pages = [];
  for (i = 0; i < textBlocks.length; i++) {
    if (!isReport[i]) continue;
    pages.push(i + 1);
    textBlocks[i] = platformReport[i] ? VO_SECONDARY_REPORT_PLACEHOLDER : VO_GENERIC_REPORT_PLACEHOLDER;
  }
  if (!pages.length) return null;
  var seededNote = seededPages.length
    ? 'The platform\'s own output: page(s) ' + (seededPages.length > 12 ? seededPages.slice(0, 12).join(', ') + ', \u2026 (' + seededPages.length + ' in total)' : seededPages.join(', ')) +
      ' came from a file this engine produced (a sealed report, narrative, findings record or certificate). That file is analysis of the record, not the record, so those pages were excluded from contradiction scanning. '
    : '';
  var notePrefix = seededNote + 'Prior analysis report: ';
  var pageNotes = pages.map(function (p) { return 'Prior analysis excluded: page ' + p + '.'; }).join(' ');
  if (pages.length === textBlocks.length) {
    return { pages: pages, note: notePrefix + 'every page (' + pages.length + ') was identified by independent analysis-content signals or a sequential continuation of that analysis. A prior report is analysis, not evidence, and is never scanned for contradictions; nothing in this file was examined as evidence. ' + pageNotes };
  }
  var list = pages.length > 12 ? pages.slice(0, 12).join(', ') + ', … (' + pages.length + ' in total)' : pages.join(', ');
  return { pages: pages, note: notePrefix + pages.length + ' page(s) (' + list + ') were identified by independent analysis-content signals or a sequential continuation of that analysis. Prior analysis bound into a bundle is analysis, not evidence, and was excluded from contradiction scanning; the exhibits that follow it were scanned. ' + pageNotes };
}

// A file that says on its first pages that it is a compiled summary written by
// an AI assistant ("Compiled by: Claude", "I'm Claude, not a separate forensic
// engine", "generated by ChatGPT") is analysis of other documents, not the
// record itself. It is still scanned — its statements may conflict — but the
// reader is told, in the extraction notes, that every finding on it describes
// what the summary says and must be verified against the primary documents
// it cites (PD6). Never an exclusion: only Verum Omnis's own reports and the
// analysis template are excluded (voExcludeSecondaryReportPages,
// voExcludeTemplatePages).
var VO_AI_COMPILED_RE = /\b(?:compiled|prepared|drafted|generated|written|produced|summari[sz]ed)\s+(?:by|with)\s*:?\s*(?:an?\s+)?(?:ai\b|ai[- ]assistant|claude|chatgpt|gpt-?\d|gemini|deepseek|copilot|grok|llama|mistral|perplexity|language\s+model)|\bI(?:'|’)m\s+(?:claude|chatgpt|gemini|deepseek|copilot|an\s+ai\b)/i;
function voNoteAiCompiledSummary(textBlocks) {
  if (!textBlocks || !textBlocks.length) return null;
  for (var i = 0; i < Math.min(2, textBlocks.length); i++) {
    var m = VO_AI_COMPILED_RE.exec(String(textBlocks[i] || ''));
    if (m) {
      var q = m[0].replace(/\s+/g, ' ').trim();
      return 'AI-compiled summary: page ' + (i + 1) + ' states "' + q + '". This file is a secondary summary of other documents, not the record itself; every finding on it describes what the summary says and must be verified against the primary documents it cites.';
    }
  }
  return null;
}

// The anchor rule, in full (Constitution v6.0, Prime Directives: "If a
// sentence cannot cite anchors, it cannot exist"; Anchor = artifact hash +
// page/line + timestamp + source path). v5.3.2-web only DEMOTED an
// unanchorable finding to LOW — the Greensky rerun showed that still leaves
// findings with source_page 0 inside a sealed report, which is a breach.
// Now: a CONTENT finding that cannot cite a page after back-fill is MOVED OUT
// of the findings entirely. It is not silently dropped (Prime Directive 6):
// its full text goes into the engine notes as an unanchored observation for a
// human to chase. Artifact-level findings (PDF metadata / PDF structure) are
// anchored by the artifact itself and stay; page-span locations ("Pages
// 12-14") are anchored. Pseudo-locations ("Signature block", "Image
// sections", "Full document") are NOT anchors and no longer exempt anything.
// A page whose only text is a seal footer ("VERUM OMNIS SEALED ORIGINAL |
// VO-… | … | 12/528", "VERIFY SEAL", "Clean Bundle Page 12 of 528") carries
// no evidence a finding could quote. Such pages are taken out of the scan the
// way template pages are, so no finding can be anchored to a footer — a
// reviewer of the annexure EB run reported findings cited to seal-only pages.
// The placeholder weighs 17 by voContentMass — UNDER VO_NEAR_EMPTY_CHARS — so
// the CT26 near-empty disclosure ("image-only pages OCR did not capture")
// still names an unread scanned page; only anchoring is refused.
var VO_FOOTER_PLACEHOLDER = 'seal footer only. ';
var VO_SEAL_FOOTER_SIGNATURE = /VERUM\s+OMNIS\s+SEALED\s+(?:ORIGINAL|DOCUMENT)|VERIFY\s+SEAL|clean\s+bundle\s+page\s+\d+\s+of\s+\d+|\bVO-[0-9A-F]{6,}\b/i;
function voIsFooterOnlyPage(text) {
  var t = String(text || '');
  if (!t.trim()) return false;
  if (!VO_SEAL_FOOTER_SIGNATURE.test(t)) return false; // no seal footer on it: an ordinary page
  var rest = t.replace(/^\s*\[OCR\]\s*/, '')
    .replace(VO_SEAL_BOILERPLATE_RE, ' ')
    .replace(/clean bundle page \d+ of \d+/gi, ' ')
    .replace(/\bpage \d+ of \d+\b/gi, ' ')
    .replace(/\bVO-[0-9A-F]{6,}\b/gi, ' ')
    .replace(/\b(?:SHA-?512|SHA-?256|BLOCKCHAIN ANCHORED|SEALED (?:ORIGINAL|DOCUMENT)|seal-[0-9a-f]{8,})\b/gi, ' ')
    .replace(/[0-9a-f]{10,}(?:…[0-9a-f]{8}\b)?/gi, ' ') // a shortened hash, its tail included
    .replace(/\d{4}-\d{2}-\d{2}(?:[ T]\d{2}:\d{2}(?::\d{2})?)?/g, ' ')
    .replace(/\b\d{1,2}\/\d{1,2}\/\d{4}(?:\s+\d{2}:\d{2}(?::\d{2})?)?/g, ' ') // the footer's own "04/08/2026 12:41:58"
    .replace(/\b\d{1,2} [A-Z][a-z]{2} \d{4} \d{2}:\d{2}:\d{2}/g, ' ')
    .replace(/\b(?:page\s+)?\d{1,4}\s*\/\s*\d{1,4}\b/gi, ' ')
    .replace(/[|…–—]/g, ' ');
  // Any word of three letters or any run of three digits outside the footer
  // is evidence: a signature line, a figures-only table, an account number,
  // an "Annexure A" divider all stay. Only a page with nothing else goes.
  if (/[a-zA-Z]{3,}/.test(rest) || /\d{3,}/.test(rest)) return false;
  return true;
}
function voExcludeFooterOnlyPages(textBlocks) {
  var pages = [];
  if (!textBlocks || textBlocks.length < 2) return { pages: pages, note: null };
  for (var i = 0; i < textBlocks.length; i++) {
    if (voIsFooterOnlyPage(textBlocks[i])) { pages.push(i + 1); textBlocks[i] = VO_FOOTER_PLACEHOLDER; }
  }
  if (!pages.length) return { pages: pages, note: null };
  var list = pages.length > 12 ? pages.slice(0, 12).join(', ') + ', … (' + pages.length + ' in total)' : pages.join(', ');
  return { pages: pages, note: 'Seal-footer pages: ' + pages.length + ' page(s) (' + list + ') carry only a seal footer as machine-readable text (an unread page image or a blank page); no finding can be anchored to them.' };
}

