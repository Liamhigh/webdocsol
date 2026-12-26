// ===================== SECONDARY SOURCES =====================
// A document that describes itself as an extract, summary or commentary
// prepared after the fact ("Extract prepared 30 Sept 2026 - pages
// reproduced…") is somebody's account of the record, not the record. The
// evidence-bundle-4 run sealed a "signature missing" finding and a goodwill
// denial on the words of such an extract (p.557). A finding whose every cited
// page sits in a secondary document is a LEAD — it moves to the engine notes
// and is never a finding; one with some pages there keeps its anchor at
// reduced weight, tagged, until the primary document is produced.
// A secondary document names itself as an account of the record: an extract,
// summary, synopsis, commentary, chronology or digest that was prepared,
// compiled, drafted, reproduced or annotated, or "pages reproduced". The
// primary record describes itself in the same words — a tax invoice "prepared
// for ABC Motors on 12 March 2024", a quotation "prepared for Mr Nel", annual
// financial statements "prepared on the historical cost basis", "notes to the
// financial statements" — and is never secondary: "prepared by/on/for + a
// date" on its own is not a title, "notes" and "analysis" count only as
// "notes on" and "analysis of", and a secondary noun that follows the name of
// a primary record ("Summary of significant accounting policies … prepared")
// is a heading inside that record.
// The gap between the noun and the verb tolerates an abbreviation period
// ("Extract from Mr. Bentz's affidavit, prepared", "Extract of pp. 12-15
// reproduced"); a participle needs no verb ("Extracted pages", "Summarised by
// counsel", "Commentary on the MOU"). The verb is captured so an auxiliary
// before it ("the financial statements have been prepared") can be told from
// the title's own participle ("Extract …, prepared 30 Sept 2026").
var VO_SECONDARY_TITLE_RE = /\b(?:extracts?|summary|synopsis|commentary|chronology|digest|notes?\s+on|analysis\s+of)\b(?:[^.]|\.(?=\s*\d)|\b(?:Mr|Mrs|Ms|Dr|pp|cl|no|para|adv|att)\.){0,60}?\b(prepared|compiled|drafted|reproduced|annotated|extracted|summaris(?:ed|ation))\b|\b(pages\s+reproduced|extracted\s+(?:pages|portions|from)|summaris(?:ed|ation)\s+(?:by|of)|commentary\s+on)\b/i;
// The record describing itself, read from the secondary noun to a little past
// the verb: a primary noun BEFORE the noun names the extract's source
// ("Franchise Agreement — Extract prepared …") and does not make it primary.
var VO_PRIMARY_RECORD_RE = /\b(?:tax\s+invoice|invoice\s+no|quotation|statement\s+of\s+account|bank\s+statement|account\s+summary|summary\s+of\s+(?:account|charges|transactions)|financial\s+statements|accounting\s+polic|historical\s+cost|going\s+concern|basis\s+of\s+preparation|in\s+accordance\s+with|certificate\s+of|valuation\s+report)\b/i;
var VO_SECONDARY_AUX_RE = /\b(?:have|has|had|been|are|is|was|were|be)\s+$/i;
// A quotation note ("Here is the exact wording of the relevant portions of
// the Franchise Agreement", p.444 of evidence-bundle-4) and a page compiled
// by an AI assistant are accounts of the record too.
var VO_QUOTATION_NOTE_RE = /\bhere\s+(?:is|are)\s+the\s+(?:exact\s+)?(?:wording|text|clauses?|portions?)\b|\bexact\s+wording\s+of\b|\bquoted\s+(?:below|verbatim)\b|\bverbatim\s+(?:extract|copy|wording|quotation)\b/i;
function voIsSecondaryHead(text) {
  var t = String(text || '');
  if (!t) return false;
  if (VO_QUOTATION_NOTE_RE.test(t) || VO_AI_COMPILED_RE.test(t)) return true;
  var m = VO_SECONDARY_TITLE_RE.exec(t);
  if (!m) return false;
  if (m[2]) return true; // a participle form needs no further reading
  var verb = m[1] || '';
  var beforeVerb = m[0].slice(0, m[0].length - verb.length);
  if (VO_SECONDARY_AUX_RE.test(beforeVerb)) return false;
  if (/\baccount\s+$/i.test(t.slice(Math.max(0, m.index - 12), m.index))) return false;
  var window = t.slice(m.index, Math.min(t.length, m.index + m[0].length + 60));
  return !VO_PRIMARY_RECORD_RE.test(window);
}
// A party's own submission about other sealed records ("Response to Public
// Protector Referral …", which quotes "the sealed Thongasi-AllFuels contract
// (Seal ID: VO-210B029F1A0B)") is an account of those records, not the
// record: its author's characterisations were sealed as three findings on the
// Public Protector submission run. Both cues are required — a submission
// title on the document's first page AND a citation of another Verum seal in
// its body (the document's own seal footer is stripped before this runs and
// reads "Seal:", never "Seal ID:").
var VO_SUBMISSION_HEAD_RE = /^\s*(?:response|submissions?|representations|written\s+representations|heads\s+of\s+argument)\s+(?:to|on|regarding|for|in\s+(?:response|reply)\s+to)\b/i;
// A pleading carries a court caption and is a primary record.
var VO_COURT_CAPTION_RE = /\bIN\s+THE\s+(?:HIGH|MAGISTRATES?'?|CONSTITUTIONAL|LABOUR|SUPREME|REGIONAL|DISTRICT|LAND|EQUALITY|TAX|COMPETITION)\b|\bCASE\s+(?:NO|NUMBER)\b/i;
// A page whose head opens a new record ends a cover submission: what follows
// (an annexure, an email, an invoice, a fresh "Page 1 of") is the record.
var VO_NEW_RECORD_HEAD_RE = /^\s*(?:annexure|annex|exhibit|appendix|schedule)\s+[A-Z0-9]|^\s*(?:from|sent)\s*:|^\s*tax\s+invoice\b|\bpage\s+1\s+of\s+\d+\b/i;
var VO_CITES_SEAL_RE = /\bseal(?:ed)?\s+(?:id|as|no\.?|number)\s*:?\s*VO-\s?[0-9A-F]{4}|\bquote\s+from\s+sealed\s+evidence\b/i;
// The last page of a party's submission that starts at `start` (0 when the
// head is not one): the submission runs to the page before the first page
// that opens a new record, and must cite another seal within that span. A
// cover submission in front of its annexures is secondary; the annexures are
// not (verification of this run: a whole bundle was demoted by its cover).
function voSubmissionSpan(blocks, start, end) {
  var head = String(blocks[start - 1] || '').replace(/\s+/g, ' ').slice(0, 300);
  if (!VO_SUBMISSION_HEAD_RE.test(head) || VO_COURT_CAPTION_RE.test(head)) return 0;
  var last = start;
  for (var p = start + 1; p <= end; p++) {
    if (VO_NEW_RECORD_HEAD_RE.test(String(blocks[p - 1] || '').replace(/\s+/g, ' ').slice(0, 300))) break;
    last = p;
  }
  for (var q = start; q <= last; q++) if (VO_CITES_SEAL_RE.test(String(blocks[q - 1] || '').replace(/\s+/g, ' '))) return last;
  return 0;
}
function voIsSubmissionOnSealed(head, blocks, start, end) { return voSubmissionSpan(blocks, start, end) > 0; }
var VO_SECONDARY_NOTE = function (pages) { return ' [secondary source on p. ' + pages.join(', ') + ': an extract or commentary prepared after the fact, not the primary record — verify against the primary document]'; };
// Stated documents are tested by title and first-page head. Pages no stated
// document covers (a one-document file, a run shorter than three pages, an
// orphan page between two documents) are tested by their own head, so an
// extract sealed on its own is secondary from its first page to its last.
// A Verum Omnis analysis is an account of the record wherever it sits, not
// only on the pages that carry its masthead. The evidence-bundle-7-docs
// exhibit VO-553451FF1282 (pp. 9-57) was the founder's own compilation: a
// "Verum Omnis Forensic Narrative" (masthead on p. 9 only, set aside), its
// continuation pages 10-18, a 30-page report (set aside by its running
// title), and a "Verum Omnis — CCT 19/20 Google Drive Index • Page N of 9".
// Three of its four sealed findings rested on pp. 13-17 and 52-54 — the
// narrative's and the index's own words. So: (a) the pages of a stated
// document whose first page was set aside as a Verum Omnis report are its
// continuation, secondary up to the first page that opens a new record; and
// (b) a page whose own running title names a Verum Omnis analysis document
// ("Verum Omnis — <title> Index/Narrative/Report… • Page N of M") is
// secondary. Their findings become leads to verify against the primary record.
var VO_REPORT_PLACEHOLDER_HEAD_RE = /^\s*prior verum omnis report page excluded\./;
var VO_GENERIC_ANALYSIS_PLACEHOLDER_HEAD_RE = /^\s*prior analysis page excluded\./i;
// Marks of a page written about the record rather than being it: this
// platform's name, a Verum Omnis seal id cited in the text (the seal footers
// are stripped before this runs), a bundle-page citation ("bundle pp 290") or
// a compiled-bundle exhibit label ("CB9").
var VO_ANALYSIS_SIGNAL_RE = /\bVerum\s+Omnis\b|\bVO-\s?[0-9A-F]{12}\b|\bCB\s?\d{1,3}\b|\bbundle\s+pp?\.?\s*\d/i;
var VO_ANALYSIS_RUNNING_TITLE_RE = /\bVerum\s+Omnis\s*[—–-]\s*[^•|]{3,90}?\b(?:index|narrative|report|summary|analysis|chronology|brief|submission|timeline)\b[^•|]{0,40}•\s*page\s+\d{1,4}\s+of\s+\d{1,4}\b/i;
function voIsVerumAnalysisPage(text) {
  var t = String(text || '').replace(/\s+/g, ' ');
  return VO_ANALYSIS_RUNNING_TITLE_RE.test(t) && voHasIndependentAnalysisContent(t);
}
function voSecondarySegments(segs, textBlocks) {
  var out = [], list = segs || [], blocks = textBlocks || [], covered = {};
  var headOf = function (p) { return String(blocks[p - 1] || '').replace(/\s+/g, ' ').slice(0, 300); };
  for (var d = 0; d < list.length; d++) {
    var seg = list[d];
    for (var c = seg.start; c <= seg.end; c++) covered[c] = true;
    var head = headOf(seg.start);
    if (VO_GENERIC_ANALYSIS_PLACEHOLDER_HEAD_RE.test(head)) {
      var genericEnd = seg.start;
      for (var gp = seg.start + 1; gp <= seg.end; gp++) {
        var genericText = String(blocks[gp - 1] || '');
        var genericHead = headOf(gp);
        if (VO_PRIMARY_RECORD_HEAD_RE.test(genericHead) || VO_NEW_RECORD_HEAD_RE.test(genericHead)) break;
        if (VO_GENERIC_ANALYSIS_PLACEHOLDER_HEAD_RE.test(genericHead) ||
            VO_REPORT_PLACEHOLDER_HEAD_RE.test(genericHead) ||
            voIsSecondaryAnalysisContinuation(genericText)) {
          genericEnd = gp;
          continue;
        }
        break;
      }
      out.push({ start: seg.start, end: genericEnd, title: 'Prior analysis report', analysis: true });
      for (var gr = genericEnd + 1; gr <= seg.end; gr++) delete covered[gr];
      continue;
    }
    if (VO_REPORT_PLACEHOLDER_HEAD_RE.test(head)) {
      // A continuation page must carry its own mark of being written about
      // the record (VO_ANALYSIS_SIGNAL_RE): the narrative's pages 10-18 each
      // cite the bundle's exhibits ("CB9, bundle pp 290-293") or other seals.
      // A page without one is evidence sealed with the report — a chat, a
      // letter, a statement — and is read as the record (a lookalike domain
      // on such pages was turned into a lead by the first version of this
      // rule; the review of 5 October 2026).
      // Each page is judged on its own mark, up to the first page that opens
      // a new record: a continuation page without one does not end the
      // analysis (Combine 06 April 2026: pp. 10-31 of a 24-page Verum Omnis
      // analysis were scanned as the record because one early page carried
      // no exhibit citation, and its p. 12 was sealed as a CT45 finding).
      var vStop = seg.end;
      for (var vp = seg.start + 1; vp <= seg.end; vp++) { if (VO_NEW_RECORD_HEAD_RE.test(headOf(vp))) { vStop = vp - 1; break; } }
      var vRun = null;
      for (var vq = seg.start + 1; vq <= vStop; vq++) {
        if (VO_ANALYSIS_SIGNAL_RE.test(String(blocks[vq - 1] || '').replace(/\s+/g, ' '))) {
          if (vRun && vRun.end === vq - 1) vRun.end = vq;
          else { vRun = { start: vq, end: vq, title: 'Verum Omnis analysis (its first page set aside)', analysis: true }; out.push(vRun); }
        }
      }
      // The pages after it in the same exhibit are tested page by page below.
      for (var vr = seg.start + 1; vr <= seg.end; vr++) delete covered[vr];
      continue;
    }
    if (!(voIsSecondaryHead(seg.title) || voIsSecondaryHead(head))) {
      var subEnd = voSubmissionSpan(blocks, seg.start, seg.end);
      if (subEnd) out.push({ start: seg.start, end: subEnd, title: String(seg.title || head).replace(/\s+/g, ' ').trim().slice(0, 80), submission: true });
      continue;
    }
    out.push({ start: seg.start, end: seg.end, title: String(seg.title || head).replace(/\s+/g, ' ').trim().slice(0, 80) });
  }
  if (!list.length && blocks.length && voIsSecondaryHead(headOf(1))) {
    return [{ start: 1, end: blocks.length, title: headOf(1).trim().slice(0, 80) }];
  }
  if (!list.length && blocks.length) {
    var subEnd1 = voSubmissionSpan(blocks, 1, blocks.length);
    if (subEnd1) {
      out.push({ start: 1, end: subEnd1, title: headOf(1).trim().slice(0, 80), submission: true });
      for (var sc = 1; sc <= subEnd1; sc++) covered[sc] = true;
    }
  }
  // A page carrying a Verum Omnis analysis's running title is secondary
  // wherever it sits (b); consecutive pages join one segment.
  var inOut = function (p) { for (var k = 0; k < out.length; k++) if (p >= out[k].start && p <= out[k].end) return true; return false; };
  for (var genericPage = 1; genericPage <= blocks.length; genericPage++) {
    if (covered[genericPage] || inOut(genericPage) ||
        !VO_GENERIC_ANALYSIS_PLACEHOLDER_HEAD_RE.test(headOf(genericPage))) continue;
    var genericRunEnd = genericPage;
    for (var genericNext = genericPage + 1; genericNext <= blocks.length; genericNext++) {
      var nextText = String(blocks[genericNext - 1] || '');
      var nextHead = headOf(genericNext);
      if (VO_PRIMARY_RECORD_HEAD_RE.test(nextHead) || VO_NEW_RECORD_HEAD_RE.test(nextHead)) break;
      if (VO_GENERIC_ANALYSIS_PLACEHOLDER_HEAD_RE.test(nextHead) ||
          VO_REPORT_PLACEHOLDER_HEAD_RE.test(nextHead) ||
          voIsSecondaryAnalysisContinuation(nextText)) {
        genericRunEnd = genericNext;
        continue;
      }
      break;
    }
    out.push({ start: genericPage, end: genericRunEnd, title: 'Prior analysis report', analysis: true });
    for (var genericCovered = genericPage; genericCovered <= genericRunEnd; genericCovered++) covered[genericCovered] = true;
    genericPage = genericRunEnd;
  }
  for (var vpg = 1; vpg <= blocks.length; vpg++) {
    if (inOut(vpg) || !voIsVerumAnalysisPage(blocks[vpg - 1])) continue;
    covered[vpg] = true;
    var lastV = out.length ? out[out.length - 1] : null;
    if (lastV && lastV.analysis && lastV.end === vpg - 1) { lastV.end = vpg; continue; }
    out.push({ start: vpg, end: vpg, title: 'Verum Omnis analysis (its running title names it)', analysis: true });
  }
  for (var p = 1; p <= blocks.length; p++) {
    if (covered[p]) continue;
    var h = headOf(p);
    if (!voIsSecondaryHead(h)) continue;
    var last = out.length ? out[out.length - 1] : null;
    if (last && last.orphan && last.end === p - 1) { last.end = p; continue; }
    out.push({ start: p, end: p, title: h.trim().slice(0, 80), orphan: true });
  }
  out.sort(function (a, b) { return a.start - b.start; });
  return out;
}
function voSecondaryPages(segs, textBlocks) {
  var out = [], list = voSecondarySegments(segs, textBlocks);
  for (var d = 0; d < list.length; d++) for (var p = list[d].start; p <= list[d].end; p++) out.push(p);
  return out;
}

// A page whose text carries chat-style markdown markup is a rendered analysis
// — a pasted AI-assistant transcript or compiled commentary — not the record.
// Evidence documents (contracts, emails, invoices, affidavits) never carry
// literal "**" bold markers; printed LLM output does. On the 3 October 2026
// Greensky run, an AI case summary bound into the bundle four times
// ("Forensic Finding:** This is an explicit admission of guilt…", pp. 5, 63,
// 143, 272) was sealed as a CT01 finding, its heading became the party
// "Forensic Finding", and its date entered the timeline. Two bold pairs, or a
// single heading-colon-into-bold ("Finding:**" — OCR often loses the opening
// pair), mark the page; the classification is disclosed and the page's claims
// become leads to verify against the primary record (voDemoteSecondarySource).
// The signals are markdown STRUCTURE, never bare asterisks: a bold pair must
// WRAP words ("**Key Findings**"), because bare "**" counts also live on
// genuine evidence — masked card numbers ("**** **** **** 1234"), PIN
// masking ("PIN:****"), fax separator runs, code exponents ("2**8") and
// footnote markers ("Fees** include VAT") are all primary-record text
// (Greensky rerun review). The heading-colon-into-bold form ("Finding:**
// This is…") must be followed by text, not more asterisks; "##" headings
// (two to four hashes — a shell comment's single "#" never counts) add a
// signal for an analysis whose bold marks OCR dropped. Two signals mark the
// page; the "X:** text" form is distinctive enough to mark it alone.
function voMarkdownAnalysisPages(textBlocks) {
  var out = [];
  for (var i = 0; i < (textBlocks || []).length; i++) {
    var t = String(textBlocks[i] || '');
    if (t.indexOf('*') === -1 && t.indexOf('#') === -1) continue;
    var boldPairs = (t.match(/\*\*[A-Za-z][^*\n]{0,60}[A-Za-z.!?:]\*\*/g) || []).length;
    var colonBold = /[A-Za-z]\s?:\*\*\s*[A-Za-z]/.test(t) ? 1 : 0;
    // Extracted page text is often space-joined, so a heading is recognised
    // after any whitespace, not only a line start.
    var hashHeads = (t.match(/(^|\s)#{2,4}\s+[A-Za-z]/g) || []).length;
    if (hashHeads > 2) hashHeads = 2;
    if (boldPairs + hashHeads >= 2 || colonBold) out.push(i + 1);
  }
  return out;
}
// The note names each secondary document and its page range, so a reader can
// see which pages the leads sit on: ' (p. 540-580: "Extract prepared …")'.
function voSecondaryWhere(secSegs) {
  var parts = [];
  for (var d = 0; d < (secSegs || []).length; d++) {
    var g = secSegs[d];
    parts.push('p. ' + (g.start === g.end ? g.start : g.start + '-' + g.end) + ': "' + g.title + '"');
  }
  return parts.length ? ' (' + parts.join('; ') + ')' : '';
}
// A D17 near-empty-page finding every page of which has no text layer of its
// own and was rendered for OCR is a reading limit, not a format anomaly: it
// becomes an engine note naming the page (Combine 06 April 2026). D17 now emits
// CT54; legacy CT26 input remains supported. D08A's separate unreadable-run CT54
// stays a finding. A thin page the OCR pass did not render keeps the D17 check.
function voImageOnlyCt26ToNotes(findings, imageOnlyPages) {
  var kept = [], notes = [];
  for (var i = 0; i < (findings || []).length; i++) {
    var f = findings[i];
    var d17NearEmpty = f && (f.type === 'CT26' || (f.type === 'CT54' && /near-empty|nearly empty/i.test(String(f.evidence || ''))));
    if (!d17NearEmpty) { kept.push(f); continue; }
    var fp = voFindingPages(f);
    if (!fp.length || !fp.every(function (pg) { return (imageOnlyPages || []).indexOf(pg) !== -1; })) { kept.push(f); continue; }
    notes.push({ type: f.type, location: f.location || '', text: (fp.length === 1 ? 'Page ' + fp[0] + ' has' : 'Pages ' + fp.join(', ') + ' have') + ' no text layer of its own and was rendered for OCR, which recovered little or no legible text (blank, photographic, or print too poor to read): a reading limit, not a finding. Read the page itself.' });
  }
  return { kept: kept, notes: notes };
}
function voDemoteSecondarySource(findings, secondaryPages) {
  var leads = [], kept = [], capped = 0;
  if (!Array.isArray(findings)) return { kept: findings, leads: leads, capped: capped };
  if (!Array.isArray(secondaryPages) || !secondaryPages.length) return { kept: findings, leads: leads, capped: capped };
  for (var i = 0; i < findings.length; i++) {
    var f = findings[i];
    if (!f) continue;
    var pages = voFindingPages(f);
    if (!pages.length || f.contextOnly) { kept.push(f); continue; }
    var sec = [];
    for (var p = 0; p < pages.length; p++) if (secondaryPages.indexOf(pages[p]) !== -1) sec.push(pages[p]);
    if (!sec.length) { kept.push(f); continue; }
    // A finding of two halves ("Page 12 vs Page 557") with either half on a
    // secondary page is a contradiction between the record and an account
    // of the record, not of the record: a lead, never a finding.
    if (sec.length === pages.length || /\bvs\b/i.test(String(f.location || ''))) { f.secondaryLead = true; leads.push(f); continue; }
    if (f.severity > 2) f.severity = 2;
    f.secondaryCapped = true;
    if (String(f.evidence || '').indexOf('[secondary source on p.') === -1) f.evidence = (f.evidence || '') + VO_SECONDARY_NOTE(sec);
    capped++;
    kept.push(f);
  }
  return { kept: kept, leads: leads, capped: capped };
}

// Format checks read characters, and OCR guesses characters. A finding of a
// character-sensitive type (registration, VAT, identity and account numbers,
// section numbers, definitions, figures, dates, signature marks) whose EVERY
// cited page was OCR-recovered is held at severity 2 with the reason on the
// finding, until the quoted characters are verified against the page image.
// CT15/CT22 (an invoice's own arithmetic) are figures too: the
// evidence-bundle-4 run sealed "stated R1.08" from an OCR'd invoice at full
// weight because they were missing here.
var VO_OCR_FORMAT_TYPES = { CT02: 1, CT03: 1, CT08: 1, CT09: 1, CT13: 1, CT15: 1, CT18: 1, CT19: 1, CT20: 1, CT22: 1, CT23: 1, CT33: 1 };
var VO_OCR_CAP_NOTE = ' [OCR page: weight reduced until the quoted characters are verified against the page image]';
// A contradiction anchored only on OCR-recovered pages (CT01, CT44, CT45 …)
// is held below the serious line (severity 3) until a person has read the
// page image: an OCR-recovered contradiction never heads the executive
// summary (evidence-bundle-4 critique, founder direction 14 applied to
// every type, not only the format checks).
// Below this recogniser confidence (0-100) an invoice's figures are a note.
var VO_OCR_FIGURE_MIN_CONFIDENCE = 60;
var VO_OCR_HELD_NOTE = ' [OCR-recovered pages only: held below serious until the quoted wording is verified against the page image]';
// A page of typed text may also hold a picture whose words OCR read. A finding on such a
// page rests on OCR when a word or figure it quotes stands in the picture and not in the
// typed text. pictureText: { page: words of its pictures }; pageTexts: the pages, 0-based,
// typed text first, then VO_PICTURE_MARK and the picture's words.
var VO_PICTURE_MARK = ' [OCR of a picture on this page] ';
function voRestsOnPicture(f, page, pictureText, pageTexts) {
  var pic = pictureText && pictureText[page];
  if (!pic) return false;
  var words = function (t) { return String(t || '').toLowerCase().match(/[a-z\u00C0-\u024F]{4,}|\d[\d.,\/:-]*\d|\d/g) || []; };
  var typed = {}, drawn = {}, i, w;
  w = words(String((pageTexts || [])[page - 1] || '').split(VO_PICTURE_MARK)[0]);
  for (i = 0; i < w.length; i++) typed[w[i]] = true;
  w = words(pic);
  for (i = 0; i < w.length; i++) if (!typed[w[i]]) drawn[w[i]] = true;
  var said = String(f.evidence || ''), quotes = said.match(/["\u201C][^"\u201C\u201D]{3,}["\u201D]/g);
  w = words(quotes ? quotes.join(' ') : said.replace(/[A-Za-z\u00C0-\u024F]+/g, ' '));
  for (i = 0; i < w.length; i++) if (Object.prototype.hasOwnProperty.call(drawn, w[i])) return true;
  return false;
}
function voCapOcrFormatFindings(findings, ocrPages, pictureText, pageTexts) {
  var capped = 0, types = [], held = 0, heldTypes = [];
  if (!Array.isArray(findings) || !Array.isArray(ocrPages) || (!ocrPages.length && !pictureText)) return { capped: 0, types: types, held: 0, heldTypes: heldTypes };
  for (var i = 0; i < findings.length; i++) {
    var f = findings[i];
    if (!f) continue;
    var pages = voFindingPages(f);
    if (!pages.length) continue;
    var allOcr = true, onPicture = [];
    for (var p = 0; p < pages.length; p++) {
      if (ocrPages.indexOf(pages[p]) !== -1) continue;
      if (voRestsOnPicture(f, pages[p], pictureText, pageTexts)) onPicture.push(pages[p]); else allOcr = false;
    }
    if (onPicture.length) f.picturePages = onPicture;
    if (!allOcr) continue;
    // Every finding anchored only on OCR-recovered pages is marked, whatever
    // its type or severity: the report counts such findings apart.
    f.ocrAnchored = true;
    // A signed-package phrase rule matched words, not characters: the cap's
    // reason does not apply to it, and the report still counts it apart.
    if (f.packageRule) continue;
    if (!VO_OCR_FORMAT_TYPES[f.type]) {
      if (!(f.severity > 3)) continue;
      f.severity = 3;
      f.ocrCapped = true;
      f.ocrHeld = true;
      if (String(f.evidence || '').indexOf(VO_OCR_HELD_NOTE) === -1) f.evidence = (f.evidence || '') + VO_OCR_HELD_NOTE;
      held++;
      if (heldTypes.indexOf(f.type) === -1) heldTypes.push(f.type);
      continue;
    }
    if (!(f.severity > 2)) continue;
    f.severity = 2;
    f.ocrCapped = true;
    if (String(f.evidence || '').indexOf(VO_OCR_CAP_NOTE) === -1) f.evidence = (f.evidence || '') + VO_OCR_CAP_NOTE;
    capped++;
    if (types.indexOf(f.type) === -1) types.push(f.type);
  }
  return { capped: capped, types: types, held: held, heldTypes: heldTypes };
}

// OCR debris is not evidence. A passage counts as garbled when it carries
// symbols no typed document uses ("2012/22¢ pu pees = CHL ein sr"), or runs of
// five consonants, or several short digit-letter fragments — the marks a
// scanned page leaves when the recogniser guessed. Detectors that validate a
// FORMAT (registration numbers, definitions) stay silent on such text rather
// than turn a mis-read into a finding; the page is still named in the report's
// OCR provenance for a person to read.
// Typed documents draw bullets, pipes, section signs, dashes and quotes as
// text; those are not debris. Debris is a character outside the Latin-1 and
// general-punctuation ranges, a cent sign, a stray "=", a brace or a
// backslash, a run of six consonants, or a short digit-letter fragment that
// is not an ordinal (1st), an amount (R5) or a clause reference (12a, a2).
var VO_GARBLE_SYMBOL = /[^\x20-\x7E -ÿ‐-‧‰-⁞]|[¢¦^{}\\=]/;
function voLooksGarbled(text) {
  var t = String(text || '');
  if (!t.trim()) return false;
  var tokens = t.split(/\s+/).filter(Boolean);
  var bad = 0;
  for (var i = 0; i < tokens.length; i++) {
    var w = tokens[i];
    if (VO_GARBLE_SYMBOL.test(w)) { bad += 1; continue; }
    var letters = w.replace(/[^a-z]/gi, '');
    if (/[bcdfghjklmnpqrstvwxz]{6,}/i.test(letters) && !/(?:ghts|ngths|tchs|rths)$/i.test(letters)) { bad += 1; continue; }
    if (/^(?=.*\d)(?=.*[a-z])[a-z0-9]{2,3}$/i.test(w) && !/^\d+(?:st|nd|rd|th)$/i.test(w) && !/^(?:R|N|P|K|ZAR|USD|GBP|EUR)\d+$/i.test(w) && !/^\d+[a-z]$/i.test(w) && !/^[a-z]\d+$/i.test(w)) bad += 1;
  }
  return bad >= 3 || (bad >= 2 && bad / tokens.length > 0.2);
}

// ---- Capture-OCR text-layer classification (Brief R, R2) -------------------
// A filed record's pages can carry an embedded text layer written by a phone
// or scanner capture pass (the filing party's own OCR), not by this engine's
// rescue. That layer is treated by extraction as born-digital text, so a
// misread reads as a finding at full weight. The page-level check below reads
// the whole page: a capture layer carries a steady scatter of misread tokens,
// where a typed page carries essentially none. Pages over the line are marked
// exactly as if the engine's own OCR had recovered them ("[OCR] " prefix and
// the ocrPages registry), so every existing guard that already trusts only
// clean text — the registration-number twin repair, the lookalike-domain text
// requirement, the OCR severity cap — engages for them unchanged.
// The per-token test reuses the window-level debris rules above and adds the
// two shapes a capture pass produces at length: a digit seated inside an
// alpha word of five letters or more ("w0rld", "Dux8Au" — clause references
// like "s12B" are too short to match), and a character repeated four times
// inside a word. Amounts (R1258), ordinals (1st), dates and references are
// never debris.
function voCaptureOcrTokenIsDebris(w) {
  if (VO_GARBLE_SYMBOL.test(w)) return true;
  var letters = w.replace(/[^a-z]/gi, '');
  if (/[bcdfghjklmnpqrstvwxz]{6,}/i.test(letters) && !/(?:ghts|ngths|tchs|rths)$/i.test(letters)) return true;
  if (/^(?=.*\d)(?=.*[a-z])[a-z0-9]{2,3}$/i.test(w) && !/^\d+(?:st|nd|rd|th)$/i.test(w) && !/^(?:R|N|P|K|ZAR|USD|GBP|EUR)\d+$/i.test(w) && !/^\d+[a-z]$/i.test(w) && !/^[a-z]\d+$/i.test(w)) return true;
  // A digit with letters on both sides inside a token of five or more
  // characters is a misread glyph, not a reference (references run letter-
  // then-digits, or digits alone).
  if (/^[('"“‘\[]*s\d+[a-z]?(?:\([a-z0-9]+\))*[)\]"'”’.,;:]*$/i.test(w)) return false;
  if (w.length >= 5 && /[a-zA-Z]\d+[a-zA-Z]/.test(w)) return true;
  // Four or more repeats of one letter inside a token ("loooong") — a plain
  // backreference test; a leading [a-zA-Z]* here only bought quadratic
  // backtracking on long tokens, never a different verdict.
  if (/([a-zA-Z])\1{3,}/.test(w)) return true;
  return false;
}
var VO_CAPTURE_OCR_MIN_TOKENS = 80;
var VO_CAPTURE_OCR_MIN_DEBRIS = 6;
var VO_CAPTURE_OCR_MIN_RATIO = 0.05;
function voDetectCaptureOcrPages(textBlocks) {
  var pages = [];
  if (!Array.isArray(textBlocks)) return pages;
  for (var i = 0; i < textBlocks.length; i++) {
    var t = String(textBlocks[i] || '');
    if (/^\s*\[OCR\]/.test(t)) continue; // already engine-recovered: marked
    var tokens = t.split(/\s+/).filter(Boolean);
    if (tokens.length < VO_CAPTURE_OCR_MIN_TOKENS) continue;
    var debris = 0;
    for (var k = 0; k < tokens.length; k++) if (voCaptureOcrTokenIsDebris(tokens[k])) debris++;
    if (debris >= VO_CAPTURE_OCR_MIN_DEBRIS && debris / tokens.length >= VO_CAPTURE_OCR_MIN_RATIO) pages.push(i + 1);
  }
  return pages;
}

var VO_ANCHOR_EXEMPT_LOC = /metadata|pdf structure|pages \d/i;

// ---- CT06 entity-overlap guard (Brief R, R4) --------------------------------
// "My camera" beside "Sunbird Packaging camera" is one asset with two
// owners; "my only" beside "Only contract" is a modifier misread as an asset
// and an adverb misread as an entity. The guard normalizes both propositions
// (lowercase, punctuation stripped, stopwords and the fixed modifier stoplist
// removed), then scores token-set overlap: the pair is suppressed when the
// shared set is empty, when Jaccard overlap falls below 0.2, or when the
// shared tokens are numeric/unit tokens only (ruling, issue #379).
var VO_CT06_STOPWORDS = { the: 1, a: 1, an: 1, of: 1, to: 1, in: 1, for: 1, on: 1, at: 1, by: 1, with: 1, from: 1, and: 1, or: 1, is: 1, was: 1, are: 1, were: 1, be: 1, been: 1, it: 1, its: 1, this: 1, that: 1, these: 1, those: 1, as: 1, my: 1, his: 1, her: 1, their: 1, our: 1, your: 1 };
var VO_CT06_MODIFIERS = { only: 1, each: 1, any: 1, all: 1, same: 1, every: 1, no: 1, not: 1 };
var VO_CT06_UNIT_TOKEN = /^[\d.,]+$|^(?:r|zar|usd|gbp|eur|kg|km|cm|mm|ml)$/i;
// Head nouns that name a container or a format rather than a thing that can be
// owned. Two documents are not one asset.
var VO_CT06_CONTAINER_HEAD = { file: 1, files: 1, format: 1, formats: 1, document: 1, documents: 1, record: 1, records: 1, report: 1, reports: 1, bundle: 1, bundles: 1, copy: 1, copies: 1, version: 1, versions: 1, set: 1, list: 1, listing: 1, extract: 1, extracts: 1, printout: 1, scan: 1, scans: 1, dataset: 1, data: 1, archive: 1, folder: 1, pdf: 1, email: 1, message: 1, correspondence: 1, narrative: 1, submission: 1, exhibit: 1, annexure: 1 };
function voCt06Tokens(s) {
  var out = [], seen = {};
  var parts = String(s || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/);
  for (var i = 0; i < parts.length; i++) {
    var w = parts[i];
    if (!w || VO_CT06_STOPWORDS[w] || VO_CT06_MODIFIERS[w] || seen[w]) continue;
    seen[w] = 1;
    out.push(w);
  }
  return out;
}
function voCt06Overlap(personalPhrase, entityPhrase) {
  var a = voCt06Tokens(personalPhrase), b = voCt06Tokens(entityPhrase);
  var bSet = {}, shared = [];
  for (var i = 0; i < b.length; i++) bSet[b[i]] = 1;
  for (var j = 0; j < a.length; j++) if (bSet[a[j]]) shared.push(a[j]);
  var union = a.length + b.length - shared.length;
  var score = union ? shared.length / union : 0;
  var sharedNumericOnly = shared.length > 0;
  for (var k = 0; k < shared.length; k++) if (!VO_CT06_UNIT_TOKEN.test(shared[k])) { sharedNumericOnly = false; break; }
  // Suppress: empty intersection, overlap below 0.2, or numeric/unit-only
  // shared tokens. Keep: overlap >= 0.2 with at least one shared non-numeric
  // content token.
  var keep = shared.length > 0 && score >= 0.2 && !sharedNumericOnly;
  return { score: score, shared: shared, keep: keep };
}
// The head noun is the word immediately after the asset in the matched quote
// ("forensic file" -> "file", "forensic format" -> "format"). Absent when the
// asset is followed by punctuation or the quote ends ("my camera, valued ...").
// Function words that can follow a noun without being the head of a noun
// phrase ("my car is ..."). They are not head nouns and never disambiguate.
var VO_CT06_HEAD_STOP = { is: 1, are: 1, was: 1, were: 1, be: 1, been: 1, being: 1, to: 1, of: 1, and: 1, or: 1, in: 1, on: 1, at: 1, for: 1, with: 1, by: 1, from: 1, that: 1, which: 1, who: 1, as: 1, it: 1, its: 1, this: 1, these: 1, those: 1, has: 1, have: 1, had: 1, not: 1, no: 1, a: 1, an: 1, the: 1, his: 1, her: 1, their: 1, our: 1, my: 1, your: 1, will: 1, shall: 1, may: 1, can: 1, then: 1, than: 1, so: 1, if: 1, when: 1, while: 1, but: 1 };
function voCt06HeadNoun(quote, asset) {
  if (!asset) return null;
  // Two-character heads count: the Southbridge run paired "my forensic AI
  // platform" with "the Verum Omnis forensic system" and the co-reference guard
  // did not fire, because the word after the asset on the personal side is
  // "AI" and the pattern demanded three characters. The next word is whatever
  // follows, and a function word is not a head noun.
  var m = new RegExp('\\b' + asset + '\\s+([A-Za-z][A-Za-z-]{1,20})\\b').exec(String(quote || ''));
  if (!m) return null;
  var head = m[1].toLowerCase();
  return VO_CT06_HEAD_STOP[head] ? null : head;
}
function voEnforceAnchorRule(findings) {
  var kept = [], unanchored = [];
  for (var ua = 0; ua < findings.length; ua++) {
    var uf = findings[ua];
    if (!uf) continue;
    var uloc = String(uf.location || '');
    if (/page\s*\d/i.test(uloc) || VO_ANCHOR_EXEMPT_LOC.test(uloc)) { kept.push(uf); continue; }
    uf.unanchored = true;
    unanchored.push(uf);
  }
  return { kept: kept, unanchored: unanchored };
}

