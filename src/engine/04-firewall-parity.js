// ===================== FIREWALL 15.0.6 PARITY MODULES =====================
// Deterministic review signals & integrity observations ported from Fraud
// Firewall v15.0.6:
//   1. voDetectSelectiveQuotations — selective / truncated clause quotations
//      (with v15.0.6 clause-number boundary guards: 4.1 never matches 5.4.1,
//      bare clause numbers without quotation/ellipsis/emphasis/lead-verb are
//      never flagged).
//   2. voAnalyseBundleSealIntegrity — merged multi-seal bundles, unsealed
//      pages in sealed bundles, seal page-counter sequence anomalies, and PDF
//      Subject metadata SHA-512 mismatches.
//   3. voAnalyseTemporalNormalisation — Africa/Johannesburg (+02:00 / SAST)
//      timestamp normalisation, ZONE_UNKNOWN marking without guessing,
//      distinct PDF metadata creation/modified IDs, and repeated-date event
//      checks (with v15.0.6 generic-noun guard: bare "letter", "notice",
//      "submissions" etc. never fire).
//
// Every output is a neutral, source-anchored review signal or integrity
// observation. Verum Omnis never accuses or issues verdicts.

var VO_SELECTIVE_QUOTATION_NOTE =
  'Source-anchored quotation comparison for human review. Does not assert intent and is not an accepted contradiction.';

var VO_BUNDLE_SEAL_INTEGRITY_NOTE =
  'Deterministic bundle and seal integrity observations for human review. Verum Omnis never accuses or issues verdicts.';

var VO_TEMPORAL_NORMALISATION_NOTE =
  'Timestamps with explicit zones or offsets are normalised to Africa/Johannesburg (UTC+2, SAST). Timestamps without a zone are marked ZONE_UNKNOWN without guessing. Repeated-date event differences are undetermined date relationships, not accepted contradictions.';

function _voParityHashHex(text) {
  var s = String(text || '');
  if (typeof require === 'function') {
    try {
      return require('crypto').createHash('sha512').update(s).digest('hex');
    } catch (_e) { /* fall through to browser fallback */ }
  }
  var contracts = typeof globalThis !== 'undefined' ? globalThis.VOAnalysisContracts : null;
  if (contracts && typeof contracts.sha512Hex === 'function') {
    return contracts.sha512Hex(s);
  }
  // Deterministic 64-bit FNV-1a hex fallback if neither Node crypto nor contracts is loaded.
  var h1 = 0x811c9dc5, h2 = 0x01000193;
  for (var i = 0; i < s.length; i++) {
    var c = s.charCodeAt(i);
    h1 ^= c; h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= (c + i) & 0xff; h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
  }
  return ('00000000' + h1.toString(16)).slice(-8) + ('00000000' + h2.toString(16)).slice(-8);
}

function _voParityEscapeRe(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// ---- 1. Selective / Truncated Quotation Detection (Firewall 15.0.6) ----

var _VO_SQ_STOP_WORDS = {
  the: 1, and: 1, 'for': 1, that: 1, 'this': 1, 'with': 1, from: 1, have: 1, has: 1, had: 1,
  will: 1, shall: 1, may: 1, not: 1, any: 1, all: 1, are: 1, was: 1, were: 1, been: 1,
  being: 1, its: 1, their: 1, such: 1, under: 1, upon: 1, into: 1, unto: 1, other: 1,
  than: 1, then: 1, when: 1, where: 1, which: 1, who: 1, whom: 1, whose: 1, hereof: 1,
  hereto: 1, herein: 1, thereof: 1, thereto: 1, clause: 1, section: 1, page: 1
};

// v15.8 parity: same page-furniture rule as the Firewall (PAGE_FURNITURE_RE), so seal footers
// between the two halves of a quotation that crosses a page break are not read as clause text.
var _VO_SQ_FURNITURE_RE =
  /VERUM OMNIS SEALED ORIGINAL|PRIVATE SEAL|VERUM OMNIS SEAL\b|Seal:\s*VO-[0-9A-F]{12}|SHA-512:\s*[0-9a-f]{8,}\.\.\.|verumglobal\.foundation(?:\/verify)?|OpenTimestamps \| Patent Pending|scan the code or verify at|Africa\/Johannesburg\s*\|\s*\d+\s*\/\s*\d+|^\s*Page \d+ of \d+\s*$/i;

function _voSqCleanPage(raw) {
  return String(raw || '')
    .split(/\r?\n/)
    .filter(function (line) { return !_VO_SQ_FURNITURE_RE.test(line); })
    .join('\n');
}

function _voSqNormWords(text) {
  return String(text || '').toLowerCase().match(/[a-z0-9]+/g) || [];
}

function _voSqContentWords(text) {
  var words = _voSqNormWords(text);
  var set = {};
  for (var i = 0; i < words.length; i++) {
    var w = words[i];
    if (w.length >= 4 && !_VO_SQ_STOP_WORDS[w] && !/^\d+$/.test(w)) set[w] = 1;
  }
  return set;
}

function _voSqSharedWordCount(a, b) {
  var n = 0;
  for (var w in a) if (Object.prototype.hasOwnProperty.call(a, w) && b[w]) n++;
  return n;
}

function _voSqNextSiblings(clauseNum) {
  var parts = clauseNum.split('.').map(Number);
  if (parts.length !== 2 || isNaN(parts[0]) || isNaN(parts[1])) return [];
  return [
    parts[0] + '.' + (parts[1] + 1),
    (parts[0] + 1) + '.',
    (parts[0] + 1) + '.1'
  ];
}

// v15.8 parity: regex source for a clause number tolerating OCR spaces around its dots ("11. 1").
function _voSqSpacedClause(clauseNumber) {
  return String(clauseNumber).split('.').map(_voParityEscapeRe).join('\\s*\\.\\s*');
}

// v15.8 parity: commentary ABOUT a quotation is not itself a quotation of the clause.
var _VO_SQ_COMMENTARY_CUE_RE =
  /\b(?:introduces|displays|repeats\s+substantially|stopping\s+after|stops\s+after|cut\s+short|truncated|truncation|elided|elision|omitted|omission|incomplete|selective(?:ly)?|presentation|instances?|documented)\b/i;

function _voSqExtractFullClauses(pageTexts) {
  var out = [];
  for (var i = 0; i < pageTexts.length; i++) {
    // v15.8 parity: a clause printed across a page break continues on the next page; read both so the
    // full clause is not cut at the page end. Headings on the continuation are skipped below.
    var ownText = _voSqCleanPage(pageTexts[i]);
    var text = ownText;
    var headingRe = /(?:^|\n)[ \t]*(\d{1,2})[ \t]*\.[ \t]*(\d{1,2})(?:\.?)[ \t]*(?:\n[ \t]*|[ \t]+)(?=[A-Za-z])/g;
    var m;
    while ((m = headingRe.exec(text)) !== null) {
      var clauseNum = m[1] + '.' + m[2];
      var startIdx = m.index + (m[0].charAt(0) === '\n' ? 1 : 0);
      if (startIdx > ownText.length) continue; // heading belongs to the next page
      var before = text.slice(Math.max(0, startIdx - 40), startIdx);
      if (/[\u201c"']\s*$/.test(before) || /\b(?:clause|section)\s*$/i.test(before)) continue;

      var windowText = text.slice(startIdx, startIdx + 4500);
      var siblings = _voSqNextSiblings(clauseNum);
      var endOffset = windowText.length;
      for (var s = 0; s < siblings.length; s++) {
        var sibRe = new RegExp('\\n[ \\t]*' + _voParityEscapeRe(siblings[s]) + '(?:\\s|$)');
        var sm = sibRe.exec(windowText.slice(clauseNum.length + 2));
        if (sm) {
          var candEnd = clauseNum.length + 2 + sm.index;
          if (candEnd < endOffset) endOffset = candEnd;
        }
      }
      var block = windowText.slice(0, endOffset).trim();
      if (block.length < 80) continue;
      if (/(?:\u2026|\.\.\.|\. \. \.)/.test(block)) continue;

      var subRe = new RegExp('(?:^|\\n)[ \\t]*(' + _voSqSpacedClause(clauseNum) + '\\s*\\.\\s*\\d{1,2})\\.?[ \\t]+', 'g');
      var subStarts = [];
      var subM;
      while ((subM = subRe.exec(block)) !== null) {
        var sStart = subM.index + (subM[0].charAt(0) === '\n' ? 1 : 0);
        subStarts.push({ id: subM[1].replace(/\s+/g, ''), start: sStart });
      }
      var subClauses = [];
      for (var k = 0; k < subStarts.length; k++) {
        var cur = subStarts[k];
        var nextStart = k + 1 < subStarts.length ? subStarts[k + 1].start : block.length;
        var rawSub = block.slice(cur.start, nextStart).trim();
        var cleanedSub = rawSub
          .replace(/\n[ \t]*\d{1,3}[ \t]*\n+[ \t]*[\u2014\u2013-]?\s*Page \d+ of [^\n]+[\u2014\u2013-]?\n[^\n]*\n/gi, '\n')
          .replace(/[ \t]+/g, ' ')
          .trim();
        subClauses.push({ id: cur.id, text: cleanedSub });
      }
      var leadIn = subStarts.length > 0
        ? block.slice(0, subStarts[0].start).replace(/\s+/g, ' ').trim()
        : block.replace(/\s+/g, ' ').trim();
      if (subClauses.length >= 2 || (subClauses.length === 0 && leadIn.length >= 100)) {
        out.push({
          clause_number: clauseNum,
          page: i + 1,
          full_text: block,
          lead_in: leadIn,
          sub_clauses: subClauses,
          content_words: _voSqContentWords(block)
        });
      }
    }
  }
  return out;
}

function _voSqTrimQuoteWindow(snippet, clauseNum) {
  var re = new RegExp(_voSqSpacedClause(clauseNum), 'g');
  var idx = -1, m;
  while ((m = re.exec(snippet)) !== null) {
    var prev = m.index > 0 ? snippet.charAt(m.index - 1) : '';
    var next = snippet.charAt(m.index + m[0].length);
    if (!/[\d.]/.test(prev) && !/[\d.]/.test(next)) { idx = m.index; break; }
  }
  var start = idx > 0 ? Math.max(0, snippet.lastIndexOf('\n', Math.max(0, idx - 1)) + 1) : 0;
  var cut = snippet.slice(start);
  var endMarker = /(?:\((?:emphasis\s+added|my\s+emphasis|our\s+emphasis|own\s+emphasis)\)[\u201d"']?|[\u201d"]\s*(?:\n|$))/i.exec(cut.slice(40));
  if (endMarker) {
    cut = cut.slice(0, 40 + endMarker.index + endMarker[0].length);
  } else if (cut.length > 900) {
    cut = cut.slice(0, 900);
  }
  return cut.trim();
}

function _voSqExtractQuoteCandidates(pageTexts, knownNumbers) {
  var out = [];
  var nums = Object.keys(knownNumbers);
  if (!nums.length) return out;
  for (var i = 0; i < pageTexts.length; i++) {
    var text = _voSqCleanPage(pageTexts[i]);
    var nextText = i + 1 < pageTexts.length ? _voSqCleanPage(pageTexts[i + 1]) : '';
    for (var n = 0; n < nums.length; n++) {
      var clauseNum = nums[n];
      // v15.0.6 boundary fix: clause 4.1 must never match inside 5.4.1 or 4.1.2.
      var refRe = new RegExp('(?:clause\\s+)?' + _voSqSpacedClause(clauseNum), 'gi');
      var m;
      var seenSlices = {};
      while ((m = refRe.exec(text)) !== null) {
        if (!m[0].length) { refRe.lastIndex++; continue; }
        var prevCh = m.index > 0 ? text.charAt(m.index - 1) : '';
        var rest = text.slice(m.index + m[0].length);
        if (/[\d.]/.test(prevCh) || /^\d/.test(rest) || /^\.\s*\d/.test(rest)) continue;

        var bucket = Math.floor(m.index / 300);
        if (seenSlices[bucket]) continue;

        var winStart = Math.max(0, m.index - 80);
        var snippet = text.slice(winStart, Math.min(text.length, m.index + 1200)).trim();
        var nearBefore = text.slice(Math.max(0, m.index - 120), m.index + m[0].length + 30);
        var beforeRef = text.slice(Math.max(0, m.index - 80), m.index);

        var hasOpeningQuoteNear = /[\u201c"']\s*(?:\d{1,2}\.\s*[^\n]{0,60}\n\s*)?$/.test(beforeRef);
        var hasEllipsis = /(?:\u2026|\.\.\.|\. \. \.)/.test(snippet);
        var hasEmphasis = /\((?:emphasis\s+added|my\s+emphasis|our\s+emphasis|own\s+emphasis)\)/i.test(snippet);
        var hasLeadVerb = /\b(?:provides\s+that|reads(?:\s+as\s+follows)?|states\s+that|stipulates\s+that|quoted\s+as\s+follows)\b/i.test(nearBefore);
        var subId = function (k) {
          return new RegExp('(?:^|[^\\d.])' + _voSqSpacedClause(clauseNum) + '\\s*\\.\\s*' + k + '(?!\\d)');
        };
        var hasSubClauseJump = subId(2).test(snippet) && !subId(1).test(snippet);
        var leadFramed = /\b(?:clause|section)\s*$/i.test(beforeRef.replace(/["\u201c\u201d']\s*$/, '')) || hasLeadVerb;

        // v15.8 parity: a quotation that starts near the foot of a page and closes ("..." /
        // "(emphasis added)") on the next page is read across the page break.
        var continues;
        var afterRef = text.slice(m.index);
        var closeRe = /(?:\u2026|\.\.\.|\.\s\.\s\.|\((?:emphasis\s+added|my\s+emphasis|our\s+emphasis|own\s+emphasis)\))/i;
        var closedHere = closeRe.test(afterRef);
        if (!closedHere && nextText && (hasLeadVerb || hasOpeningQuoteNear || /[\u201c"]/.test(beforeRef))) {
          var head = nextText.slice(0, 1500);
          var closeM = closeRe.exec(head);
          if (closeM && closeM.index <= 1200) {
            snippet = (snippet + '\n' + head.slice(0, closeM.index + closeM[0].length + 40)).trim();
            continues = i + 2;
          }
        }

        var ellipsisAny = hasEllipsis || /(?:\u2026|\.\.\.|\. \. \.)/.test(snippet);
        var emphasisAny = hasEmphasis || /\((?:emphasis\s+added|my\s+emphasis|our\s+emphasis|own\s+emphasis)\)/i.test(snippet);
        var framed = hasOpeningQuoteNear || emphasisAny || leadFramed;
        if (!framed && !ellipsisAny && !hasSubClauseJump) continue;

        // v15.8 parity: the clause number as a line-start heading with no quotation framing is
        // the instrument's own body (e.g. a scanned agreement), not a quotation of it.
        var lineStart = text.lastIndexOf('\n', Math.max(0, m.index - 1)) + 1;
        var lineStartHeading = /^[ \t]*$/.test(text.slice(lineStart, m.index));
        if (lineStartHeading && !framed) continue;

        // v15.8 parity: commentary describing a quotation is not a quotation, unless the passage is itself framed.
        if (!framed && _VO_SQ_COMMENTARY_CUE_RE.test(snippet)) continue;
        seenSlices[bucket] = 1;

        var bounded = _voSqTrimQuoteWindow(snippet, clauseNum);
        out.push({
          clause_number: clauseNum,
          page: i + 1,
          text: bounded,
          ellipsis_present: /(?:\u2026|\.\.\.|\. \. \.)/.test(bounded),
          emphasis_added_noted: /\((?:emphasis\s+added|my\s+emphasis|our\s+emphasis|own\s+emphasis)\)/i.test(bounded),
          continues_on_page: continues
        });
      }
    }
  }
  return out;
}

function _voSqCompareSubClause(sub, quoteText) {
  var fullBody = sub.text.replace(new RegExp('^' + _voParityEscapeRe(sub.id) + '\\.?\\s*'), '').trim();
  var fullWords = _voSqNormWords(fullBody);
  if (fullWords.length < 4) {
    var hasId = new RegExp('\\b' + _voParityEscapeRe(sub.id) + '\\b').test(quoteText);
    return hasId ? { status: 'PRESENT_FULL' } : { status: 'OMITTED' };
  }
  var quoteWords = _voSqNormWords(quoteText);
  var probeLen = Math.min(5, fullWords.length);
  var probe = fullWords.slice(0, probeLen);
  var matchStart = -1;
  for (var i = 0; i + probeLen <= quoteWords.length; i++) {
    var hits = 0;
    for (var j = 0; j < probeLen; j++) if (quoteWords[i + j] === probe[j]) hits++;
    if (hits >= probeLen - 1) { matchStart = i; break; }
  }
  if (matchStart < 0) {
    var subContent = _voSqContentWords(fullBody);
    var subCount = Object.keys(subContent).length;
    var overlap = _voSqSharedWordCount(subContent, _voSqContentWords(quoteText));
    if (subCount >= 4 && overlap / subCount >= 0.65) return { status: 'PRESENT_FULL' };
    return { status: 'OMITTED' };
  }
  var f = 0, q = matchStart;
  while (f < fullWords.length && q < quoteWords.length) {
    if (fullWords[f] === quoteWords[q]) { f++; q++; }
    else if (f + 1 < fullWords.length && q + 1 < quoteWords.length && fullWords[f + 1] === quoteWords[q + 1]) { f += 2; q += 2; }
    else if (q + 1 < quoteWords.length && fullWords[f] === quoteWords[q + 1]) { q++; }
    else break;
  }
  var missingWords = fullWords.length - f;
  var missingRatio = missingWords / fullWords.length;
  if (missingWords >= 5 && missingRatio >= 0.25) {
    var rawTokens = fullBody.split(/\s+/);
    var splitAt = Math.min(rawTokens.length, Math.max(1, Math.round((f / fullWords.length) * rawTokens.length)));
    return {
      status: 'TRUNCATED',
      quoted_text: rawTokens.slice(0, splitAt).join(' '),
      omitted_tail: rawTokens.slice(splitAt).join(' ')
    };
  }
  return { status: 'PRESENT_FULL' };
}

function voDetectSelectiveQuotations(pageTexts) {
  var pages = Array.isArray(pageTexts) ? pageTexts : [];
  var fullClauses = _voSqExtractFullClauses(pages);
  if (!fullClauses.length) return [];

  var knownNumbers = {};
  for (var i = 0; i < fullClauses.length; i++) knownNumbers[fullClauses[i].clause_number] = 1;
  var candidates = _voSqExtractQuoteCandidates(pages, knownNumbers);
  var signals = [];
  var seen = {};

  for (var c = 0; c < candidates.length; c++) {
    var cand = candidates[c];
    var candWords = _voSqContentWords(cand.text);
    var bestClause = null, bestOverlap = 0;
    for (var f = 0; f < fullClauses.length; f++) {
      var fc = fullClauses[f];
      if (fc.clause_number !== cand.clause_number) continue;
      if (fc.page === cand.page) continue;
      var overlap = _voSqSharedWordCount(candWords, fc.content_words);
      if (overlap >= 5 && overlap > bestOverlap) {
        bestOverlap = overlap;
        bestClause = fc;
      }
    }
    if (!bestClause) continue;

    var omittedSubClauses = [];
    var truncatedSubClauses = [];
    if (bestClause.sub_clauses.length >= 2) {
      var presentOrTruncated = 0;
      for (var s = 0; s < bestClause.sub_clauses.length; s++) {
        var sub = bestClause.sub_clauses[s];
        var cmp = _voSqCompareSubClause(sub, cand.text);
        if (cmp.status === 'OMITTED') {
          omittedSubClauses.push({ sub_clause: sub.id, omitted_text: sub.text });
        } else if (cmp.status === 'TRUNCATED') {
          presentOrTruncated++;
          truncatedSubClauses.push({
            sub_clause: sub.id,
            quoted_text: cmp.quoted_text || '',
            omitted_tail: cmp.omitted_tail || ''
          });
        } else {
          presentOrTruncated++;
        }
      }
      if (!omittedSubClauses.length && !truncatedSubClauses.length) continue;
      if (presentOrTruncated === 0 && _voSqSharedWordCount(candWords, _voSqContentWords(bestClause.lead_in)) < 4) continue;
    } else {
      var cmpSingle = _voSqCompareSubClause({ id: bestClause.clause_number, text: bestClause.full_text }, cand.text);
      if (cmpSingle.status !== 'TRUNCATED') continue;
      truncatedSubClauses.push({
        sub_clause: bestClause.clause_number,
        quoted_text: cmpSingle.quoted_text || '',
        omitted_tail: cmpSingle.omitted_tail || ''
      });
    }

    var dedupeKey = cand.page + '|' + bestClause.page + '|' + cand.clause_number;
    if (seen[dedupeKey]) continue;
    seen[dedupeKey] = 1;

    var ellipsisMarking = 'NO_ELLIPSIS';
    if (cand.ellipsis_present) {
      var ellipsisCount = (cand.text.match(/(?:\u2026|\.\.\.|\. \. \.)/g) || []).length;
      var omissionSites = (omittedSubClauses.length > 0 ? 1 : 0) + truncatedSubClauses.length;
      ellipsisMarking = ellipsisCount >= omissionSites ? 'EXPLICIT_ELLIPSIS' : 'PARTIAL_OR_UNMARKED';
    }

    var parts = [];
    if (omittedSubClauses.length) {
      parts.push('Omitted sub-clause(s): ' + omittedSubClauses.map(function (o) { return o.sub_clause; }).join(', '));
    }
    if (truncatedSubClauses.length) {
      parts.push('Truncated text in: ' + truncatedSubClauses.map(function (t) { return t.sub_clause; }).join(', '));
    }
    parts.push(
      ellipsisMarking === 'EXPLICIT_ELLIPSIS'
        ? 'Ellipsis marks the omission'
        : ellipsisMarking === 'PARTIAL_OR_UNMARKED'
          ? 'Ellipsis present for part of the omission; additional text/sub-clauses omitted'
          : 'No ellipsis marks the omission'
    );

    signals.push({
      signal_id: 'SQ-' + _voParityHashHex(dedupeKey).slice(0, 16),
      kind: 'SELECTIVE_OR_TRUNCATED_QUOTATION',
      status: 'REVIEW_SIGNAL_NOT_CONTRADICTION',
      clause_number: cand.clause_number,
      quoted_passage: { page: cand.page, text: cand.text, sha512: _voParityHashHex(cand.text) },
      full_clause_passage: { page: bestClause.page, text: bestClause.full_text, sha512: _voParityHashHex(bestClause.full_text) },
      omitted_sub_clauses: omittedSubClauses,
      truncated_sub_clauses: truncatedSubClauses,
      omitted_text_summary: parts.join('. ') + (cand.continues_on_page ? ' The quotation continues onto page ' + cand.continues_on_page : '') + '.',
      ellipsis_present: cand.ellipsis_present,
      ellipsis_marks_omission: ellipsisMarking,
      emphasis_added_noted: cand.emphasis_added_noted,
      note: VO_SELECTIVE_QUOTATION_NOTE
    });
  }
  return signals;
}

// ---- 2. Bundle & Seal Integrity Analysis (Firewall 15.0.6) ----

function _voBsiFormatPageRanges(pages) {
  if (!pages.length) return [];
  var sorted = pages.filter(function (p, i, a) { return a.indexOf(p) === i; }).sort(function (a, b) { return a - b; });
  var ranges = [];
  var start = sorted[0], prev = sorted[0];
  for (var i = 1; i < sorted.length; i++) {
    if (sorted[i] === prev + 1) {
      prev = sorted[i];
    } else {
      ranges.push(start === prev ? String(start) : start + '-' + prev);
      start = prev = sorted[i];
    }
  }
  ranges.push(start === prev ? String(start) : start + '-' + prev);
  return ranges;
}

function _voBsiParsePageSeal(pageText) {
  var text = String(pageText || '');
  // Match across line breaks or space-joined PDF content streams.
  var sealMatch = /\bSeal:\s*(VO-[A-F0-9]{6,})\b/i.exec(text);
  if (!sealMatch) return null;
  var winStart = Math.max(0, sealMatch.index - 40);
  var winEnd = Math.min(text.length, sealMatch.index + 240);
  var line = text.slice(winStart, winEnd).split(/\r?\n/)[0].trim();
  // Prefer the full line containing Seal: if line-broken.
  var lines = text.split(/\r?\n/);
  for (var i = 0; i < lines.length; i++) {
    if (/\bSeal:\s*VO-[A-F0-9]{6,}\b/i.test(lines[i])) {
      line = lines[i].trim();
      break;
    }
  }
  var hashMatch = /\bSHA-512:\s*([a-f0-9]{8,})/i.exec(line);
  // Look for counter "| n/N" near the end of the seal footer (or right after the timestamp).
  var counterMatch = /\|\s*(\d{1,5})\s*\/\s*(\d{1,5})(?:\s*$|\s+(?:VERUM|Page|Seal:))/i.exec(line) ||
    /Africa\/Johannesburg\s*\|\s*(\d{1,5})\s*\/\s*(\d{1,5})\b/i.exec(line);
  return {
    seal_id: sealMatch[1].toUpperCase(),
    sha512_prefix: hashMatch ? hashMatch[1].toLowerCase() : null,
    counter_n: counterMatch ? Number(counterMatch[1]) : null,
    counter_total: counterMatch ? Number(counterMatch[2]) : null,
    line: line.slice(0, 260)
  };
}

function _voBsiParseMetadataSeal(subject) {
  var s = String(subject || '').trim();
  if (!s) return null;
  var v2 = /^VO-SEAL\d*\|([a-f0-9]{64,128})\|(VO-[A-F0-9]{6,})(?:\|ORIG:([a-f0-9]{64,128}))?/i.exec(s);
  if (v2) {
    return {
      claimed_sha512: v2[1].toLowerCase(),
      seal_id: v2[2].toUpperCase(),
      claimed_orig_sha512: v2[3] ? v2[3].toLowerCase() : null,
      subject: s
    };
  }
  if (/\bVO-SEAL|\bVO-[A-F0-9]{8,}/i.test(s)) {
    var idm = /\b(VO-[A-F0-9]{6,})\b/i.exec(s);
    var hm = /\b([a-f0-9]{128})\b/i.exec(s);
    return {
      seal_id: idm ? idm[1].toUpperCase() : null,
      claimed_sha512: hm ? hm[1].toLowerCase() : null,
      claimed_orig_sha512: null,
      subject: s
    };
  }
  return null;
}

function voAnalyseBundleSealIntegrity(rawPageTexts, opts) {
  opts = opts || {};
  var pages = Array.isArray(rawPageTexts) ? rawPageTexts : [];
  var subject = typeof opts.metadataSubject === 'string' ? opts.metadataSubject : '';
  var actualSha512 = typeof opts.actualFileSha512 === 'string' ? opts.actualFileSha512.toLowerCase() : null;

  var pageSeals = [];
  var sealedCount = 0;
  for (var i = 0; i < pages.length; i++) {
    var seal = _voBsiParsePageSeal(pages[i]);
    if (seal) sealedCount++;
    pageSeals.push({ page: i + 1, text: String(pages[i] || ''), seal: seal });
  }
  var metaSeal = _voBsiParseMetadataSeal(subject);
  if (sealedCount === 0 && !metaSeal) {
    return {
      total_pages: pages.length,
      sealed_page_count: 0,
      unsealed_pages: [],
      unsealed_page_ranges: [],
      sealed_segments: [],
      sequence_anomalies: [],
      metadata_seal_mismatch: null,
      observations: [],
      total_observations: 0,
      note: VO_BUNDLE_SEAL_INTEGRITY_NOTE
    };
  }

  var segments = [];
  var sequenceAnomalies = [];
  var observations = [];
  var curSeg = [];

  function flushSegment() {
    if (!curSeg.length) return;
    var first = curSeg[0];
    var last = curSeg[curSeg.length - 1];
    var declaredTotal = first.seal.counter_total;
    var complete = true;

    for (var k = 0; k < curSeg.length; k++) {
      var entry = curSeg[k];
      var expectedN = k + 1;
      if (entry.seal.counter_n !== null && entry.seal.counter_total !== null) {
        if (entry.seal.counter_n !== expectedN) {
          complete = false;
          sequenceAnomalies.push({
            seal_id: entry.seal.seal_id,
            page: entry.page,
            expected: expectedN + '/' + (declaredTotal !== null ? declaredTotal : entry.seal.counter_total),
            observed: entry.seal.counter_n + '/' + entry.seal.counter_total,
            quoted_line: entry.seal.line,
            sha512: _voParityHashHex(entry.seal.line)
          });
        } else if (declaredTotal !== null && entry.seal.counter_total !== declaredTotal) {
          complete = false;
          sequenceAnomalies.push({
            seal_id: entry.seal.seal_id,
            page: entry.page,
            expected: expectedN + '/' + declaredTotal,
            observed: entry.seal.counter_n + '/' + entry.seal.counter_total,
            quoted_line: entry.seal.line,
            sha512: _voParityHashHex(entry.seal.line)
          });
        }
      }
    }

    if (declaredTotal !== null && curSeg.length !== declaredTotal) {
      complete = false;
      sequenceAnomalies.push({
        seal_id: first.seal.seal_id,
        page: last.page,
        expected: declaredTotal + ' pages (1/' + declaredTotal + ' to ' + declaredTotal + '/' + declaredTotal + ')',
        observed: curSeg.length + ' pages (ending at ' + (last.seal.counter_n !== null ? last.seal.counter_n : '?') + '/' + (last.seal.counter_total !== null ? last.seal.counter_total : '?') + ')',
        quoted_line: last.seal.line,
        sha512: _voParityHashHex(last.seal.line)
      });
    }

    segments.push({
      seal_id: first.seal.seal_id,
      sha512_prefix: first.seal.sha512_prefix,
      start_page: first.page,
      end_page: last.page,
      page_count: curSeg.length,
      declared_total: declaredTotal,
      counter_start: first.seal.counter_n,
      counter_end: last.seal.counter_n,
      counter_complete: complete
    });
    curSeg = [];
  }

  for (var p = 0; p < pageSeals.length; p++) {
    if (pageSeals[p].seal) {
      if (curSeg.length && curSeg[0].seal.seal_id !== pageSeals[p].seal.seal_id) flushSegment();
      curSeg.push({ page: pageSeals[p].page, seal: pageSeals[p].seal });
    } else {
      flushSegment();
    }
  }
  flushSegment();

  var unsealedPages = pageSeals.filter(function (ps) { return !ps.seal; }).map(function (ps) { return ps.page; });
  var unsealedRanges = _voBsiFormatPageRanges(unsealedPages);
  if (unsealedPages.length) {
    var samplePage = pageSeals[unsealedPages[0] - 1];
    var sampleLines = (samplePage ? samplePage.text : '').split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean);
    var sampleLine = sampleLines[0] || '(blank page)';
    var uDetail = 'Pages ' + unsealedRanges.join(', ') + ' (' + unsealedPages.length + ' page(s)) carry no Verum Omnis seal header/footer, while ' + sealedCount + ' other page(s) in the file are sealed.';
    observations.push({
      observation_id: 'BSI-' + _voParityHashHex('UNSEALED|' + unsealedRanges.join(',')).slice(0, 16),
      kind: 'UNSEALED_PAGES_IN_SEALED_BUNDLE',
      status: 'INTEGRITY_OBSERVATION_NOT_CONTRADICTION',
      pages: unsealedPages,
      detail: uDetail,
      quoted_anchor: sampleLine.slice(0, 240),
      sha512: _voParityHashHex(sampleLine)
    });
  }

  var distinctIds = [];
  for (var s = 0; s < segments.length; s++) {
    if (distinctIds.indexOf(segments[s].seal_id) === -1) distinctIds.push(segments[s].seal_id);
  }
  if (distinctIds.length > 1) {
    var segDesc = segments.map(function (seg) {
      return 'pp. ' + seg.start_page + '-' + seg.end_page + ' (' +
        (seg.counter_start !== null ? seg.counter_start : '?') + '/' + (seg.declared_total !== null ? seg.declared_total : '?') +
        '\u2013' + (seg.counter_end !== null ? seg.counter_end : '?') + '/' + (seg.declared_total !== null ? seg.declared_total : '?') +
        ' under ' + seg.seal_id + ')';
    }).join('; ');
    var mDetail = 'File contains ' + distinctIds.length + ' distinct seal IDs in one merged PDF: ' + segDesc + '.';
    observations.push({
      observation_id: 'BSI-' + _voParityHashHex('MULTI|' + distinctIds.join(',')).slice(0, 16),
      kind: 'MERGED_MULTI_SEAL_BUNDLE',
      status: 'INTEGRITY_OBSERVATION_NOT_CONTRADICTION',
      pages: segments.map(function (seg) { return seg.start_page; }),
      detail: mDetail,
      quoted_anchor: segDesc,
      sha512: _voParityHashHex(segDesc)
    });
  }

  for (var a = 0; a < sequenceAnomalies.length; a++) {
    var anom = sequenceAnomalies[a];
    observations.push({
      observation_id: 'BSI-' + _voParityHashHex('SEQ|' + anom.seal_id + '|' + anom.page + '|' + anom.observed).slice(0, 16),
      kind: 'SEAL_COUNTER_SEQUENCE_ANOMALY',
      status: 'INTEGRITY_OBSERVATION_NOT_CONTRADICTION',
      pages: [anom.page],
      detail: 'Seal ' + anom.seal_id + ' page counter anomaly on page ' + anom.page + ': expected ' + anom.expected + ', observed ' + anom.observed + '.',
      quoted_anchor: anom.quoted_line,
      sha512: anom.sha512
    });
  }

  var metadataMismatch = null;
  if (metaSeal && actualSha512) {
    var matchesClaimed = metaSeal.claimed_sha512 !== null && actualSha512 === metaSeal.claimed_sha512;
    var matchesOrig = metaSeal.claimed_orig_sha512 !== null && actualSha512 === metaSeal.claimed_orig_sha512;
    if (metaSeal.claimed_sha512 && !matchesClaimed && !matchesOrig) {
      var mmDetail = 'PDF Subject metadata claims seal ' + (metaSeal.seal_id || '(unknown)') +
        ' (SHA-512 ' + metaSeal.claimed_sha512.slice(0, 16) + '\u2026), but this file\'s SHA-512 is ' +
        actualSha512.slice(0, 16) + '\u2026. Verify each standalone sealed file against its own hash.';
      metadataMismatch = {
        claimed_seal_id: metaSeal.seal_id,
        claimed_sha512: metaSeal.claimed_sha512,
        claimed_orig_sha512: metaSeal.claimed_orig_sha512,
        actual_file_sha512: actualSha512,
        metadata_subject: metaSeal.subject,
        detail: mmDetail
      };
      observations.push({
        observation_id: 'BSI-' + _voParityHashHex('META|' + metaSeal.claimed_sha512 + '|' + actualSha512).slice(0, 16),
        kind: 'METADATA_SEAL_HASH_MISMATCH',
        status: 'INTEGRITY_OBSERVATION_NOT_CONTRADICTION',
        pages: [1],
        detail: mmDetail,
        quoted_anchor: metaSeal.subject,
        sha512: _voParityHashHex(metaSeal.subject)
      });
    }
  }

  return {
    total_pages: pages.length,
    sealed_page_count: sealedCount,
    unsealed_pages: unsealedPages,
    unsealed_page_ranges: unsealedRanges,
    sealed_segments: segments,
    sequence_anomalies: sequenceAnomalies,
    metadata_seal_mismatch: metadataMismatch,
    observations: observations,
    total_observations: observations.length,
    note: VO_BUNDLE_SEAL_INTEGRITY_NOTE
  };
}

// ---- 3. SAST Temporal Normalisation & Repeated-Date Check (Firewall 15.0.6) ----

var _VO_TN_ZONES = {
  'africa/johannesburg': 120, sast: 120, cat: 120,
  utc: 0, gmt: 0, z: 0,
  bst: 60, cet: 60, cest: 120, eet: 120, eest: 180, gst: 240, ist: 330,
  est: -300, edt: -240, cst: -360, cdt: -300, mst: -420, mdt: -360, pst: -480, pdt: -420
};

var _VO_TN_MONTHS = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4,
  may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8,
  sep: 9, sept: 9, september: 9, oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12
};

var _VO_TN_ZONE_PATTERN =
  '(?:Africa\\/Johannesburg|UTC[+-]\\d{1,2}(?::?\\d{2})?|GMT[+-]\\d{1,2}(?::?\\d{2})?|[+-]\\d{2}:?\\d{2}|[+-]\\d{2}(?!\\d)|Z\\b|(?:SAST|UTC|GMT|CAT|BST|CET|CEST|EET|EEST|GST|IST|EST|EDT|CST|CDT|MST|MDT|PST|PDT)\\b)';

function _voTnPad2(n) { return n < 10 ? '0' + n : String(n); }

function _voTnParseOffset(rawZone) {
  var z = String(rawZone || '').trim();
  var low = z.toLowerCase();
  if (Object.prototype.hasOwnProperty.call(_VO_TN_ZONES, low)) return _VO_TN_ZONES[low];
  var off = /^(?:(?:UTC|GMT))?([+-])(\d{1,2})(?::?(\d{2}))?$/i.exec(z);
  if (!off) return null;
  var sign = off[1] === '-' ? -1 : 1;
  var hh = Number(off[2]), mm = Number(off[3] || '0');
  if (hh > 14 || mm > 59) return null;
  return sign * (hh * 60 + mm);
}

function _voTnToUtcMs(y, mo, d, hh, mi, ss, offsetMin) {
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || hh > 23 || mi > 59 || ss > 59) return null;
  var chk = new Date(Date.UTC(y, mo - 1, d, hh, mi, ss));
  if (chk.getUTCFullYear() !== y || chk.getUTCMonth() !== mo - 1 || chk.getUTCDate() !== d) return null;
  return chk.getTime() - offsetMin * 60000;
}

function _voTnFormatSast(utcMs) {
  var d = new Date(utcMs + 120 * 60000);
  return {
    sast: d.getUTCFullYear() + '-' + _voTnPad2(d.getUTCMonth() + 1) + '-' + _voTnPad2(d.getUTCDate()) +
      'T' + _voTnPad2(d.getUTCHours()) + ':' + _voTnPad2(d.getUTCMinutes()) + ':' + _voTnPad2(d.getUTCSeconds()) + '+02:00',
    utc: new Date(utcMs).toISOString()
  };
}

function _voTnLineCtx(text, start, end) {
  var ls = text.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
  var nl = text.indexOf('\n', end);
  var le = nl < 0 ? text.length : nl;
  return text.slice(ls, le).trim().slice(0, 260);
}

function _voTnScanText(text, page, sourceLocation, out) {
  var covered = [];
  function overlaps(s, e) {
    for (var i = 0; i < covered.length; i++) if (s < covered[i][1] && e > covered[i][0]) return true;
    return false;
  }
  function record(matchText, start, end, y, mo, d, hh, mi, ss, rawZone) {
    if (overlaps(start, end)) return;
    covered.push([start, end]);
    var quoted = _voTnLineCtx(text, start, end);
    // v15.0.6 fix: include quoted context (e.g. "creation_date: ..." vs "modified_date: ...")
    // so identical creation and modified timestamps always get distinct observation IDs.
    var id = 'TS-' + _voParityHashHex(page + '|' + sourceLocation + '|' + start + '|' + matchText + '|' + quoted).slice(0, 16);
    if (rawZone) {
      var off = _voTnParseOffset(rawZone);
      var utcMs = off !== null ? _voTnToUtcMs(y, mo, d, hh, mi, ss, off) : null;
      if (utcMs !== null) {
        var fmt = _voTnFormatSast(utcMs);
        out.push({
          observation_id: id,
          page: page,
          source_location: sourceLocation,
          original_text: matchText,
          original_zone: rawZone.trim(),
          zone_status: 'NORMALISED_TO_SAST',
          normalised_sast: fmt.sast,
          utc_iso: fmt.utc,
          quoted_text: quoted,
          sha512: _voParityHashHex(quoted),
          note: 'Normalised from ' + rawZone.trim() + ' to Africa/Johannesburg (+02:00).'
        });
        return;
      }
    }
    if (_voTnToUtcMs(y, mo, d, hh, mi, ss, 0) === null) return;
    out.push({
      observation_id: id,
      page: page,
      source_location: sourceLocation,
      original_text: matchText,
      original_zone: null,
      zone_status: 'ZONE_UNKNOWN',
      normalised_sast: null,
      utc_iso: null,
      quoted_text: quoted,
      sha512: _voParityHashHex(quoted),
      note: 'Timestamp carries no time zone or UTC offset; not converted to Africa/Johannesburg.'
    });
  }

  var isoRe = new RegExp('\\b((?:19|20)\\d{2})-(\\d{2})-(\\d{2})[T ](\\d{2}):(\\d{2})(?::(\\d{2}))?(?:\\.\\d{1,3})?(?:\\s*(' + _VO_TN_ZONE_PATTERN + '))?', 'g');
  var m;
  while ((m = isoRe.exec(text)) !== null) {
    record(m[0], m.index, m.index + m[0].length, Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4]), Number(m[5]), Number(m[6] || '0'), m[7] || null);
  }
  var dmyRe = new RegExp('\\b(\\d{2})[/-](\\d{2})[/-]((?:19|20)\\d{2})(?:,)?\\s+(?:at\\s+)?(\\d{2}):(\\d{2})(?::(\\d{2}))?(?:\\s*(' + _VO_TN_ZONE_PATTERN + '))?', 'g');
  while ((m = dmyRe.exec(text)) !== null) {
    var dd = Number(m[1]), mo = Number(m[2]);
    if (mo >= 1 && mo <= 12 && dd >= 1 && dd <= 31) {
      record(m[0], m.index, m.index + m[0].length, Number(m[3]), mo, dd, Number(m[4]), Number(m[5]), Number(m[6] || '0'), m[7] || null);
    }
  }
  var monthNames = 'Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?';
  var namedRe = new RegExp('\\b(\\d{1,2})\\s+(' + monthNames + ')\\s+((?:19|20)\\d{2})(?:,)?\\s+(?:at\\s+)?(\\d{1,2}):(\\d{2})(?::(\\d{2}))?(?:\\s*(' + _VO_TN_ZONE_PATTERN + '))?', 'gi');
  while ((m = namedRe.exec(text)) !== null) {
    var mo2 = _VO_TN_MONTHS[m[2].toLowerCase()];
    if (mo2) {
      record(m[0], m.index, m.index + m[0].length, Number(m[3]), mo2, Number(m[1]), Number(m[4]), Number(m[5]), Number(m[6] || '0'), m[7] || null);
    }
  }
}

var _VO_RD_GENERIC_KEYS = {
  affidavit: 1, submission: 1, submissions: 1, notice: 1, agreement: 1, contract: 1,
  certificate: 1, order: 1, application: 1, plea: 1, index: 1, schedule: 1,
  letter: 1, report: 1, memorandum: 1
};

var _VO_RD_EVENT_GROUPS = [
  { group: 'commissioning', re: /\b(commissioned|sworn|deposed|attested|signed\s+and\s+sworn|re-commissioned|commissioner\s+of\s+oaths)\b/i },
  { group: 'signing', re: /\b(signed|executed|subscribed)\b/i },
  { group: 'filing', re: /\b(filed|lodged|issued|registered)\b/i },
  { group: 'service', re: /\b(served|delivered\s+by\s+hand)\b/i }
];

var _VO_RD_DOC_RE = /\b((?:(?:first|second|third|fourth|fifth|supplementary|founding|answering|replying|confirmatory|supporting|amended|final)\s+){0,3}(?:affidavit|submissions?|notice|agreement|contract|certificate|order|application|plea|index|schedule|letter|report|memorandum))\b/gi;

function _voRdExtractDays(seg) {
  var days = {};
  var m;
  var isoRe = /\b((?:19|20)\d{2})-(\d{2})-(\d{2})\b/g;
  while ((m = isoRe.exec(seg)) !== null) {
    if (_voTnToUtcMs(Number(m[1]), Number(m[2]), Number(m[3]), 0, 0, 0, 0) !== null) {
      days[m[1] + '-' + m[2] + '-' + m[3]] = 1;
    }
  }
  var monthNames = 'Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?';
  var dmyNamed = new RegExp('\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(' + monthNames + ')\\s+((?:19|20)\\d{2})\\b', 'gi');
  while ((m = dmyNamed.exec(seg)) !== null) {
    var mo = _VO_TN_MONTHS[m[2].toLowerCase()];
    var dd = Number(m[1]), yy = Number(m[3]);
    if (mo && _voTnToUtcMs(yy, mo, dd, 0, 0, 0, 0) !== null) {
      days[yy + '-' + _voTnPad2(mo) + '-' + _voTnPad2(dd)] = 1;
    }
  }
  var mdyNamed = new RegExp('\\b(' + monthNames + ')\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+((?:19|20)\\d{2})\\b', 'gi');
  while ((m = mdyNamed.exec(seg)) !== null) {
    var mo2 = _VO_TN_MONTHS[m[1].toLowerCase()];
    var dd2 = Number(m[2]), yy2 = Number(m[3]);
    if (mo2 && _voTnToUtcMs(yy2, mo2, dd2, 0, 0, 0, 0) !== null) {
      days[yy2 + '-' + _voTnPad2(mo2) + '-' + _voTnPad2(dd2)] = 1;
    }
  }
  return Object.keys(days);
}

function _voRdOrdinal(docKey) {
  var m = /\b(first|second|third|fourth|fifth|founding|answering|replying|confirmatory)\b/.exec(docKey);
  return m ? m[1] : '';
}

function _voDetectRepeatedDateSignals(pageTexts) {
  var records = [];
  for (var i = 0; i < pageTexts.length; i++) {
    var raw = String(pageTexts[i] || '');
    var rawSegs = raw.split(/(?:\r?\n){2,}|[.!?]\s+(?=[A-Z0-9])/);
    for (var s = 0; s < rawSegs.length; s++) {
      var seg = rawSegs[s].replace(/\s+/g, ' ').trim();
      if (seg.length < 20 || seg.length > 600) continue;
      _VO_RD_DOC_RE.lastIndex = 0;
      var docMatches = [], dm;
      while ((dm = _VO_RD_DOC_RE.exec(seg)) !== null) {
        docMatches.push(dm[1].replace(/\s+/g, ' ').trim());
      }
      if (!docMatches.length) continue;
      docMatches.sort(function (x, y) {
        var xg = (x.toLowerCase() === 'index' || x.toLowerCase() === 'schedule') ? 0 : 1;
        var yg = (y.toLowerCase() === 'index' || y.toLowerCase() === 'schedule') ? 0 : 1;
        if (xg !== yg) return yg - xg;
        return y.length - x.length;
      });
      var bestDoc = docMatches[0];
      var docKey = bestDoc.toLowerCase().replace(/\s+/g, ' ').trim();
      // v15.0.6 fix: bare generic document nouns ("letter", "notice", "submissions", etc.) never trigger.
      if (_VO_RD_GENERIC_KEYS[docKey]) continue;

      var eventHit = null;
      for (var eg = 0; eg < _VO_RD_EVENT_GROUPS.length; eg++) {
        if (_VO_RD_EVENT_GROUPS[eg].re.test(seg)) { eventHit = _VO_RD_EVENT_GROUPS[eg]; break; }
      }
      if (!eventHit) continue;

      var uniqueDays = _voRdExtractDays(seg);
      if (uniqueDays.length !== 1) continue;

      records.push({
        event_group: eventHit.group,
        doc_key: docKey,
        doc_label: bestDoc,
        iso_date: uniqueDays[0],
        page: i + 1,
        text: seg
      });
    }
  }

  var signals = [];
  var seen = {};
  for (var a = 0; a < records.length; a++) {
    for (var b = a + 1; b < records.length; b++) {
      var ra = records[a], rb = records[b];
      if (ra.event_group !== rb.event_group) continue;
      if (ra.iso_date === rb.iso_date) continue;
      var ordA = _voRdOrdinal(ra.doc_key), ordB = _voRdOrdinal(rb.doc_key);
      if (ordA && ordB && ordA !== ordB) continue;
      if (ra.doc_key !== rb.doc_key) {
        var sameBase = ra.doc_key.slice(-rb.doc_key.length) === rb.doc_key ||
          rb.doc_key.slice(-ra.doc_key.length) === ra.doc_key;
        var hasSpecific = ra.doc_key.split(' ').length >= 2 && rb.doc_key.split(' ').length >= 2;
        if (!sameBase || !hasSpecific) continue;
      }
      var d1 = ra.iso_date < rb.iso_date ? ra.iso_date : rb.iso_date;
      var d2 = ra.iso_date < rb.iso_date ? rb.iso_date : ra.iso_date;
      var key = ra.event_group + '|' + ra.doc_key + '|' + d1 + '|' + d2;
      if (seen[key]) continue;
      seen[key] = 1;
      signals.push({
        signal_id: 'RD-' + _voParityHashHex(key).slice(0, 16),
        kind: 'REPEATED_EVENT_DIFFERENT_DATES',
        relationship_type: 'UNDETERMINED',
        status: 'UNDETERMINED_DATE_RELATIONSHIP',
        event_type: ra.event_group,
        document_subject: ra.doc_label.length >= rb.doc_label.length ? ra.doc_label : rb.doc_label,
        date_a: ra.iso_date,
        date_b: rb.iso_date,
        passage_a: { page: ra.page, text: ra.text, sha512: _voParityHashHex(ra.text) },
        passage_b: { page: rb.page, text: rb.text, sha512: _voParityHashHex(rb.text) },
        note: 'Same document event recorded with different dates in different places. Classified as an undetermined date relationship for human review, not an accepted contradiction.'
      });
    }
  }
  return signals;
}

function voAnalyseTemporalNormalisation(rawPageTexts, opts) {
  opts = opts || {};
  var pages = Array.isArray(rawPageTexts) ? rawPageTexts : [];
  var timestamps = [];
  if (opts.creationDate && typeof opts.creationDate === 'string') {
    _voTnScanText('creation_date: ' + opts.creationDate.trim(), 0, 'PDF_METADATA', timestamps);
  }
  if (opts.modifiedDate && typeof opts.modifiedDate === 'string') {
    _voTnScanText('modified_date: ' + opts.modifiedDate.trim(), 0, 'PDF_METADATA', timestamps);
  }
  for (var i = 0; i < pages.length; i++) {
    _voTnScanText(String(pages[i] || ''), i + 1, 'PAGE_TEXT', timestamps);
  }
  var repeatedDateSignals = _voDetectRepeatedDateSignals(pages);
  var normCount = 0, unkCount = 0;
  for (var t = 0; t < timestamps.length; t++) {
    if (timestamps[t].zone_status === 'NORMALISED_TO_SAST') normCount++;
    else unkCount++;
  }
  return {
    target_timezone: 'Africa/Johannesburg',
    target_utc_offset: '+02:00',
    total_timestamps: timestamps.length,
    normalised_count: normCount,
    zone_unknown_count: unkCount,
    timestamps: timestamps,
    repeated_date_signals: repeatedDateSignals,
    note: VO_TEMPORAL_NORMALISATION_NOTE
  };
}
