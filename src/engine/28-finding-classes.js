// ===================== FINDING CLASSES (batch 6) =====================
// The evidence-bundle-6 review (5 November 2026) graded the engine's
// detection well but its labelling harshly: a missing annexure, a page OCR
// could not read and a self-conflicting date are not the same kind of
// statement, and a report that prints them as one count overclaims. Every
// finding now carries an epistemic CLASS — what kind of statement the engine
// can honestly make about it:
//   CONTRADICTION     two anchored propositions that cannot both stand
//   TENSION           an indicator that weakens consistency, for review
//   COMPLETENESS      something the record references is missing or unfollowable
//   EXAMINATION_LIMIT the engine could not examine — not a defect found
//   BEHAVIORAL        conduct language (threat, reality-denial, blame-reversal)
var VO_FINDING_CLASS = {
  CT01: 'CONTRADICTION', CT02: 'CONTRADICTION', CT03: 'CONTRADICTION', CT04: 'CONTRADICTION',
  CT05: 'CONTRADICTION', CT06: 'CONTRADICTION', CT08: 'CONTRADICTION', CT09: 'CONTRADICTION',
  CT10: 'CONTRADICTION', CT11: 'CONTRADICTION', CT13: 'CONTRADICTION', CT14: 'CONTRADICTION',
  CT15: 'CONTRADICTION', CT16: 'CONTRADICTION', CT17: 'CONTRADICTION', CT18: 'CONTRADICTION',
  CT19: 'CONTRADICTION', CT20: 'CONTRADICTION', CT21: 'CONTRADICTION', CT22: 'CONTRADICTION',
  CT24: 'CONTRADICTION', CT29: 'CONTRADICTION', CT36: 'CONTRADICTION', CT37: 'CONTRADICTION',
  CT39: 'CONTRADICTION', CT40: 'CONTRADICTION', CT42: 'CONTRADICTION', CT44: 'CONTRADICTION',
  CT45: 'CONTRADICTION', CT46: 'CONTRADICTION', CT51: 'CONTRADICTION', CT59: 'CONTRADICTION',
  CT07: 'TENSION', CT12: 'TENSION', CT23: 'TENSION', CT25: 'TENSION', CT26: 'TENSION',
  CT27: 'TENSION', CT28: 'TENSION', CT30: 'TENSION', CT34: 'TENSION', CT35: 'TENSION',
  CT38: 'TENSION', CT41: 'TENSION', CT43: 'TENSION', CT52: 'TENSION', CT55: 'TENSION',
  CT56: 'TENSION', CT57: 'TENSION', CT58: 'TENSION', CT60: 'TENSION', CT61: 'TENSION', CT62: 'TENSION',
  CT31: 'COMPLETENESS', CT32: 'COMPLETENESS', CT33: 'COMPLETENESS', CT53: 'COMPLETENESS',
  CT54: 'EXAMINATION_LIMIT',
  CT47: 'BEHAVIORAL', CT48: 'BEHAVIORAL', CT49: 'BEHAVIORAL', CT50: 'BEHAVIORAL'
};

// A contradiction needs two anchored sides. Two quoted passages, two distinct
// cited pages, or the detector's own "X vs Y" framing count; a single quoted
// passage does not (the evidence-bundle-6 "Conduct Admission" finding whose
// counter-proposition was empty).
function voFindingTwoSides(f) {
  // A quoted fragment under twelve characters is not a proposition: the
  // evidence-bundle-6 "Conduct Admission" paired a full passage with the
  // seven-character fragment "i admit" and sealed it as a contradiction.
  var q = ((f.anchor && f.anchor.quote) || []).filter(function (x) { return String(x || '').length >= 12; });
  if (q.length >= 2) return true;
  var w = (f.anchor && f.anchor.where) || [];
  if (w.length >= 2) return true;
  return /\s(?:vs\.?|versus)\s/i.test(String(f.evidence || ''));
}

function voQuotedOccurrences(blocks, pageNumber, needle, visitOccurrence) {
  var page = String(blocks[pageNumber - 1] || '').replace(/\s+/g, ' ');
  var pattern = String(needle || '').split(/\s+/).map(function (word) {
    return word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }).join('\\s+');
  if (!pattern) return [];
  var matcher = new RegExp(pattern, 'gi'), occurrences = visitOccurrence ? null : [], ranges = [], start = 0;
  var lastRangeKey = null, lastRangeText = '';
  var punctuation = /[.!?]/g, boundary;
  while ((boundary = punctuation.exec(page)) !== null) {
    var pos = boundary.index;
    if (voIsSentenceBoundary(page, pos)) {
      ranges.push({ start: start, end: pos + 1 });
      start = pos + 1;
    }
  }
  if (start < page.length) ranges.push({ start: start, end: page.length });
  var match;
  while ((match = matcher.exec(page)) !== null) {
    var low = 0, high = ranges.length - 1, range = null;
    while (low <= high) {
      var mid = Math.floor((low + high) / 2), candidate = ranges[mid];
      if (match.index < candidate.start) high = mid - 1;
      else if (match.index >= candidate.end) low = mid + 1;
      else { range = candidate; break; }
    }
    if (!range) continue;
    var rangeKey = range.start + ':' + range.end;
    if (lastRangeKey !== rangeKey) {
      lastRangeKey = rangeKey;
      lastRangeText = page.slice(range.start, range.end).trim().toLowerCase();
    }
    var occurrence = { page: pageNumber, start: range.start, from: match.index,
      to: match.index + match[0].length, crossesStatement: match.index + match[0].length > range.end,
      text: lastRangeText };
    if (visitOccurrence) {
      if (visitOccurrence(occurrence) === false) break;
    } else occurrences.push(occurrence);
  }
  return occurrences || [];
}

// Same-actor types assert ONE party cannot square its own record with itself.
// When the two quoted sides name different parties that is a dispute, not an
// impossibility (the review's example: a CT06 "Logical Impossibility" whose
// two sides were the Learned Judge and Crompton Motors).
var VO_SAME_ACTOR_TYPES = { CT05: 1, CT06: 1, CT10: 1, CT11: 1, CT46: 1 };
function voQuoteParties(q) {
  var ps = voExtractParties(String(q || '')) || [], out = [];
  for (var i = 0; i < ps.length; i++) {
    var n = String((ps[i] && ps[i].name) || '').toLowerCase().trim();
    if (n) out.push(n);
  }
  return out;
}
function voNamesDisjoint(a, b) {
  var STOP = { the: 1, and: 1, of: 1, ltd: 1, pty: 1, cc: 1, mr: 1, mrs: 1, ms: 1, dr: 1 };
  var tokA = {}, t;
  for (var i = 0; i < a.length; i++) {
    var ws = a[i].split(/\s+/);
    for (var j = 0; j < ws.length; j++) { t = ws[j]; if (t.length >= 3 && !STOP[t]) tokA[t] = true; }
  }
  for (var x = 0; x < b.length; x++) {
    var w2 = b[x].split(/\s+/);
    for (var y = 0; y < w2.length; y++) { t = w2[y]; if (t.length >= 3 && !STOP[t] && tokA[t]) return false; }
  }
  return true;
}

function voClassifyFinding(f) {
  if (!f || f.type === 'SERIAL') return null;
  // One party's admission is evidence, not two opposing propositions. Meeting
  // request/refusal accounts likewise need same-meeting and timeline review.
  if (f.conductAdmission || f.meetingDispute) return 'TENSION';
  return VO_FINDING_CLASS[f.type] || 'TENSION';
}

// Assigns f.findingClass to every non-serial finding, with two demotion gates
// (a gate can only move CONTRADICTION down to TENSION — never up, and no
// finding is removed: the measurement stands, its label is made honest).
// Runs after voAnchorEnrich because both gates read the anchors.
function voDistinctAnchoredStatements(f, blocks) {
  var quotes = (f.anchor && f.anchor.quote) || [];
  var pages = (f.anchor && f.anchor.where) || [];
  var statementsByQuote = [];
  for (var q = 0; q < quotes.length; q++) {
    var quoteStatements = [];
    var needle = String(quotes[q] || '').replace(/^[\s.…]+|[\s.…]+$/g, '').replace(/\s+/g, ' ').toLowerCase();
    if (needle.length < 12) continue;
    for (var p = 0; p < pages.length; p++) {
      voQuotedOccurrences(blocks, Number(pages[p]), needle, function (occurrence) {
        if (occurrence.crossesStatement) return true;
        if (quoteStatements.indexOf(occurrence.text) === -1) {
          quoteStatements.push(occurrence.text);
          return quoteStatements.length < 2;
        }
        return true;
      });
      if (quoteStatements.length > 1) break;
    }
    statementsByQuote[q] = quoteStatements;
  }
  for (var a = 0; a < statementsByQuote.length; a++) {
    if (!statementsByQuote[a] || !statementsByQuote[a].length) continue;
    for (var b = a + 1; b < statementsByQuote.length; b++) {
      if (!statementsByQuote[b] || !statementsByQuote[b].length) continue;
      if (statementsByQuote[a].length > 1 || statementsByQuote[b].length > 1 ||
          statementsByQuote[a][0] !== statementsByQuote[b][0]) return true;
    }
  }
  return false;
}
function voApplyFindingClasses(findings, blocks) {
  for (var i = 0; i < findings.length; i++) {
    var f = findings[i];
    var cls = voClassifyFinding(f);
    if (!cls) continue;
    if (cls === 'CONTRADICTION') {
      if (!Array.isArray(blocks) || !voDistinctAnchoredStatements(f, blocks)) {
        f.findingClass = 'TENSION';
        f.classNote = 'Two distinct statements could not be established from the quoted anchors; this is recorded for review, not as a contradiction.';
        continue;
      }
      var scope = null;
      for (var ck in CONTRADICTION_TYPES) {
        if (CONTRADICTION_TYPES[ck].id === f.type) { scope = CONTRADICTION_TYPES[ck].scope || []; break; }
      }
      // Gate 1 — empty counter-proposition: a pair-scoped detector whose
      // finding could anchor only one side has not demonstrated a conflict.
      if (scope && scope.indexOf('pair') !== -1 && !voFindingTwoSides(f)) {
        f.findingClass = 'TENSION';
        f.classNote = 'Only one side of the claimed conflict could be anchored to quoted text or a second page, so it is recorded as a tension for review, not a demonstrated contradiction.';
        continue;
      }
      // Gate 2 — actor mismatch, same-actor types only: two passages that name
      // different parties are a dispute between them, not an impossibility.
      if (VO_SAME_ACTOR_TYPES[f.type]) {
        var qs = (f.anchor && f.anchor.quote) || [];
        if (qs.length >= 2) {
          var pa = voQuoteParties(qs[0]), pb = voQuoteParties(qs[1]);
          if (pa.length && pb.length && voNamesDisjoint(pa, pb)) {
            f.findingClass = 'TENSION';
            f.actorMismatch = true;
            f.classNote = 'The two quoted passages name different parties (' + pa[0] + ' vs ' + pb[0] + '): one party’s statement cannot by itself make another party’s statement impossible, so this is recorded as a tension for review, not a demonstrated contradiction.';
            continue;
          }
        }
      }
    }
    f.findingClass = cls;
  }
  return findings;
}

function voCalibrateFindingSeverity(findings, blocks) {
  for (var i = 0; i < findings.length; i++) {
    var f = findings[i], anchor = f.anchor || {}, pages = anchor.where || [], quotes = anchor.quote || [];
    if ((f.findingClass === 'COMPLETENESS' || f.findingClass === 'EXAMINATION_LIMIT') && pages.length <= 1) {
      f.severity = Math.min(f.severity, 2);
    }
    if (!(f.severity > 3)) continue;
    var narrativeOnly = pages.length > 0;
    for (var p = 0; p < pages.length; p++) {
      var page = String(blocks[pages[p] - 1] || '');
      if (/^\s*(?:agreement|contract|affidavit|invoice|deed|memorandum|lease|instrument)\b/i.test(voInstrumentHeading(page)) ||
          (!/^\s*(?:(?:commentary|analysis|opinion|argument|narrative|advisory letter)\b|this (?:article|report|analysis)\b|in (?:my|our) (?:view|opinion)\b|(?:i|we) (?:submit|contend|argue)\b)/i.test(page) &&
          !/\b(?:advisory\s+letter|in\s+(?:my|our)\s+(?:view|opinion)|(?:i|we)\s+(?:submit|contend|argue))\b/i.test(page.slice(0, 250)))) narrativeOnly = false;
    }
    if (narrativeOnly || /\bnarrative (?:quotation|provenance|source)\b/i.test(String(f.evidence || ''))) {
      f.severity = Math.min(f.severity, 3);
      continue;
    }
    if (f.severity < 5) continue;
    var sides = [];
    var segments = voDetectDocuments(blocks);
    for (var q = 0; q < quotes.length; q++) {
      var needle = String(quotes[q] || '').replace(/^[\s.…]+|[\s.…]+$/g, '').replace(/\s+/g, ' ').toLowerCase();
      if (needle.length < 12 || /\?/.test(needle)) continue;
      for (var j = 0; j < pages.length; j++) {
        var source = String(blocks[pages[j] - 1] || '').replace(/\s+/g, ' ');
        var headingSource = source;
        for (var seg = 0; seg < segments.length; seg++) {
          if (pages[j] >= segments[seg].start && pages[j] <= segments[seg].end) {
            headingSource = String(blocks[segments[seg].start - 1] || '');
            break;
          }
        }
        var docHeading = /^\s*(agreement|contract|affidavit|invoice|deed|memorandum|lease|instrument)\b/i.exec(voInstrumentHeading(headingSource));
        if (!docHeading) continue;
        var parties = voQuoteParties(String(quotes[q] || ''));
        parties = parties.filter(function (name) {
          var escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          return new RegExp('\\b' + escaped + '\\s+(?:says|said|states|stated|declares|declared|agrees|agreed|deposes|confirms|confirmed)\\b', 'i').test(needle);
        });
        var declarativeOccurrence = false;
        voQuotedOccurrences(blocks, Number(pages[j]), needle, function (occurrence) {
          if (!occurrence.crossesStatement && !/\?/.test(occurrence.text)) {
            declarativeOccurrence = true;
            return false;
          }
          return true;
        });
        if (declarativeOccurrence) sides.push({ quote: q, page: Number(pages[j]), parties: parties });
      }
    }
    var eligible = false;
    for (var a = 0; a < sides.length && !eligible; a++) {
      for (var b = a + 1; b < sides.length; b++) {
        if (sides[a].quote === sides[b].quote) continue;
        var segs = voDetectDocuments(blocks), docA = -1, docB = -1;
        for (var sg = 0; sg < segs.length; sg++) {
          if (sides[a].page >= segs[sg].start && sides[a].page <= segs[sg].end) docA = sg;
          if (sides[b].page >= segs[sg].start && sides[b].page <= segs[sg].end) docB = sg;
        }
        var differentPage = sides[a].page !== sides[b].page;
        var differentDocument = docA >= 0 && docB >= 0 && docA !== docB;
        if (!differentPage && !differentDocument) continue;
        for (var n = 0; n < sides[a].parties.length; n++) {
          if (sides[b].parties.indexOf(sides[a].parties[n]) !== -1) { eligible = true; break; }
        }
      }
    }
    if (!eligible || !voDistinctAnchoredStatements(f, blocks)) f.severity = 4;
  }
  return findings;
}

function voMergeCoverageFindings(findings, pageCount) {
  var groups = [], output = [];
  for (var i = 0; i < findings.length; i++) {
    var f = findings[i];
    if (!f || f.type !== 'CT54') { output.push({ index: i, finding: f }); continue; }
    var pages = Array.isArray(f.pages) && f.pages.length
      ? f.pages.map(Number).filter(function (n) { return n > 0; })
      : voRulePagesOf(f.location || '');
    if (!pages.length && /^entire document$/i.test(String(f.location || ''))) {
      for (var pg = 1; pg <= pageCount; pg++) pages.push(pg);
    }
    if (!pages.length) { output.push({ index: i, finding: f }); continue; }
    var group = { finding: f, index: i, pages: pages.slice(), evidence: [String(f.evidence || '')], merged: false };
    for (var g = groups.length - 1; g >= 0; g--) {
      if (!groups[g].pages.some(function (n) { return group.pages.indexOf(n) !== -1; })) continue;
      var prior = groups.splice(g, 1)[0];
      prior.pages.forEach(function (n) { if (group.pages.indexOf(n) === -1) group.pages.push(n); });
      group.evidence = prior.evidence.concat(group.evidence);
      group.finding = prior.finding;
      group.index = prior.index;
      group.merged = true;
      g = groups.length;
    }
    groups.push(group);
  }
  for (var k = 0; k < groups.length; k++) {
    var item = groups[k];
    if (item.merged) {
      item.pages.sort(function (a, b) { return a - b; });
      item.finding.pages = item.pages;
      item.finding.location = (item.pages.length === 1 ? 'Page ' : 'Pages ') + item.pages.join(', ');
      item.finding.evidence = item.evidence.filter(function (e, n, all) { return e && all.indexOf(e) === n; }).join(' ');
    }
    output.push({ index: item.index, finding: item.finding });
  }
  output.sort(function (a, b) { return a.index - b.index; });
  return output.map(function (item) { return item.finding; });
}

function voAnchorEnrich(findings, textBlocks, secondaryPages) {
  var blocks = textBlocks || [];
  // Built once per document, then reused for every finding (see voBuildNameRoster).
  var roster = voBuildNameRoster(blocks, 0, secondaryPages);
  for (var i = 0; i < findings.length; i++) {
    var f = findings[i];
    if (!f) continue;
    var ct55Quotes = f.type === 'CT55' && f.anchor && Array.isArray(f.anchor.quote) && f.anchor.quote.length === 2
      ? f.anchor.quote.slice() : null;
    var ev = String(f.evidence || '');
    var pages = voFindingPages(f);
    // CT54 is the one type whose "location" is a page SET. A merge of several
    // unreadable runs produced a location covering every page between the
    // first and the last -- 274 pages on the Southbridge bundle, printed as
    // "p. 21, 22, 23 ... and 268 more" and dragging ten unrelated names in as
    // "parties named on the cited page(s)". The pages the finding is about are
    // the ones its own statement names, so take them from there.
    if (f.type === 'CT54') {
      var covPages = voCoveragePagesOf(ev);
      if (covPages.length) {
        pages = covPages;
        f.location = (covPages.length === 1 ? 'Page ' : 'Pages ') + covPages.join(', ');
      }
    }
    var ctx = ev;
    for (var p = 0; p < pages.length; p++) { var b = blocks[pages[p] - 1]; if (b) ctx += ' ' + b; }
    // Verum's own seal footer repeats on every sealed page ("PRIVATE SEAL",
    // "VERUM OMNIS SEALED ORIGINAL", "OpenTimestamps"). Left in, it gets indexed
    // as a party. Strip it before any party scan — the seal is not a person.
    var ctxParties = ctx.replace(VO_SEAL_BOILERPLATE_RE, ' ');
    // WHEN: a date the finding's own words carry; failing that, one date from
    // the sentence on the cited page that holds the quote. Never a date from
    // elsewhere on the page — the evidence-bundle-4 timeline dated a
    // registration-number finding "1 October 2005" from an unrelated line and
    // pinned others to the seal stamp.
    var dates = voExtractDates(ev).filter(function (d) { return voDateSortKey(d) !== null; });
    if (!dates.length) {
      var pageTxt = ctx.slice(ev.length);
      var qs = voExtractQuotes(ev);
      for (var qi = 0; qi < qs.length && !dates.length; qi++) {
        var sent = voSentenceAround(pageTxt, qs[qi]);
        if (sent) dates = voExtractDates(sent).slice(0, 1);
      }
    }
    // LAW: a provision the finding's own words cite; failing that, the
    // provisions in the sentence on the cited page that holds the quote. The
    // whole page put the Public Protector Notice's "paragraph 3.3" on an
    // email-domain finding and Petroleum Products Act s12B on a signature
    // finding, under "Provision cited in the document".
    var law = voExtractCitations(ev);
    if (!law.length) {
      var lawPage = ctx.slice(ev.length), lawQs = voExtractQuotes(ev), lawSeen = {};
      for (var lq = 0; lq < lawQs.length; lq++) {
        var lawSent = voSentenceAround(lawPage, lawQs[lq]);
        if (!lawSent) continue;
        var lc = voExtractCitations(lawSent);
        for (var lci = 0; lci < lc.length; lci++) if (!lawSeen[lc[lci]]) { lawSeen[lc[lci]] = true; law.push(lc[lci]); }
      }
    }
    // CLAUSES (batch 6): the numbered paragraph or clause the finding's own
    // words cite; failing that, the numbered paragraph the quoted passage sits
    // under on its cited page ("AD PARAGRAPH 227" above the quote). This is
    // how a reviewer finds the passage in the record.
    var clauses = voExtractClauseRefs(ev);
    var clSeen = {};
    for (var cl0 = 0; cl0 < clauses.length; cl0++) clSeen[clauses[cl0].toLowerCase()] = true;
    if (pages.length) {
      var clQs = voExtractQuotes(ev);
      for (var cq = 0; cq < clQs.length && clauses.length < 3; cq++) {
        var clHead = voClauseContextOf(blocks[pages[0] - 1], clQs[cq]);
        if (clHead && !clSeen[clHead.toLowerCase()]) { clSeen[clHead.toLowerCase()] = true; clauses.push(clHead); }
      }
    }
    // Parties: the evidence snippet first (tightest link to the contradiction),
    // then the people the CITED PAGE names via email headers / signature lines.
    // The old form was `ev.length > 20 ? ev : ctx`, and detector evidence is
    // essentially always longer than 20 chars — so the page text was never
    // searched and the person index came back empty on a bundle whose OCR'd
    // pages were full of names. Dates and law already fell back to ctx; parties
    // now do too.
    var _who = voExtractParties(ev);
    var _seenWho = {};
    for (var _w = 0; _w < _who.length; _w++) _seenWho[_who[_w].name.toLowerCase()] = true;
    var _ctxWho = voExtractPersonsFromContext(ctxParties, 6);
    for (var _c = 0; _c < _ctxWho.length && _who.length < 10; _c++) {
      if (!_seenWho[_ctxWho[_c].name.toLowerCase()]) { _seenWho[_ctxWho[_c].name.toLowerCase()] = true; _who.push(_ctxWho[_c]); }
    }
    // Recurring document parties named in ordinary prose on the cited page.
    var _ctxLower = ctxParties.toLowerCase();
    var _fromRoster = 0;
    for (var _r = 0; _r < roster.length && _who.length < 10 && _fromRoster < VO_ROSTER_PER_FINDING; _r++) {
      var _rk = roster[_r].name.toLowerCase();
      if (_seenWho[_rk]) continue;
      if (_ctxLower.indexOf(_rk) === -1) continue; // must appear on the cited page
      _seenWho[_rk] = true;
      _who.push({ name: roster[_r].name, kind: 'name' });
      _fromRoster++;
    }
    f.anchor = {
      who: _who,
      where: pages.length ? pages : null,
      quote: ct55Quotes || voExtractQuotes(ev),
      when: dates,
      law: law, // cite-or-stay-silent: [] means the engine asserts no provision
      clauses: clauses // the record's own numbering: [] means none identified
    };
    f.statement = voStatement(f);
  }
  return findings;
}

// The timeline narrative: every dated finding becomes one chronological line a
// human can read top to bottom. This is the story layer — the sealed proof
// stays underneath; this is what a person actually reads.
// The timeline is built from two sources, both descriptive and page-anchored:
// the dates a finding already carries (anchor.when), AND — when the per-page
// text is passed in — every other real date the record states. The Louw v
// Naidoo run emitted "no dated events" because its findings were ID/email/
// registration (dateless), even though the pages named 22 May 2024, 21 June
// 2024, 15 July 2024 and more; those dates now enter the chronology. An
// impossible date (voDateSortKey returns null, e.g. 25/13/2024) is never
// ordered and never guessed — it stays the CT03 finding it already is. No date
// is inferred; the event quotes the line the date sits on.
// The sentence a date stands in, in the page's own words. A long one is cut
// between words and marked with "…". A window cut by length began inside a word
// and printed "never received" as "ever received" (live scan, 24 December 2026).
var VO_DATED_SIDE = 260;
function voDatedPassage(raw, at, len) {
  var head = raw.slice(Math.max(0, at - 400), at).split(/\n\s*\n/).pop(), tail = raw.slice(at + len, at + len + 400).split(/\n\s*\n/)[0];
  var whole = at <= 400 || head.length < 400;
  var first = voSplitSentences(head + 'X').pop().slice(0, -1), next = voSplitSentences('Word' + tail)[0].slice(4);
  if (first.length < head.length) whole = true;
  var stop = (/^[.!?]+/.exec(tail.slice(next.length)) || [''])[0];
  // The words after "Dear Sipho," start a sentence of their own.
  first = first.replace(/\s+/g, ' ').replace(/^ /, ''); next = next.replace(/\s+/g, ' ');
  var greeting = /^.*\b(?:Dear|Hi|Hello|Beste|Geagte) [^.!?:;,]{1,60}, (?=[A-Z])/.exec(first);
  if (greeting) { first = first.slice(greeting[0].length); whole = true; }
  // A date in the heading of a letter or an email ends where the letter begins.
  var opens = next.search(/ (?:Dear|Hi|Hello|Beste|Geagte) [^.!?:;,]{1,60}, [A-Z]/);
  if (opens >= 0) { next = next.slice(0, opens); stop = ''; }
  if (first.length > VO_DATED_SIDE || !whole) first = '…' + first.slice(-VO_DATED_SIDE).replace(/^\S*\s/, '');
  if (next.length > VO_DATED_SIDE) next = next.slice(0, VO_DATED_SIDE).replace(/\s\S*$/, '') + '…'; else next += stop;
  return (first + raw.slice(at, at + len).replace(/\s+/g, ' ') + next).trim();
}
// Where the running head and the running foot of each page end and begin: the words a
// page opens or closes with that stand in the same place on two pages near it, page
// numbers apart, four words at least. A document that prints "Analysis, v2, 25 December
// 2026, Page 12 of 19" at the foot of every page records no event on each of them.
function voRunningEnds(blocks) {
  var words = blocks.map(function (t) {
    var out = [], re = /\S+/g, m;
    while ((m = re.exec(t))) out.push({ w: m[0], at: m.index, end: m.index + m[0].length });
    return out;
  });
  function shared(a, b, foot) {
    var n = 0, most = Math.min(a.length, b.length, 40);
    while (n < most) {
      var x = a[foot ? a.length - 1 - n : n].w, y = b[foot ? b.length - 1 - n : n].w;
      // A page number changes from page to page; a date in the foot does not.
      if (x !== y && !(/^\d{1,4}(?:\/\d{1,4})?$/.test(x) && /^\d{1,4}(?:\/\d{1,4})?$/.test(y))) break;
      n++;
    }
    return n;
  }
  return words.map(function (w, p) {
    var end = [false, true].map(function (foot) {
      var times = {}, best = 0;
      for (var q = Math.max(0, p - 4); q <= Math.min(words.length - 1, p + 4); q++) if (q !== p) {
        var n = shared(w, words[q], foot);
        if (n >= 4 && n < w.length) times[n] = (times[n] || 0) + 1;
      }
      // The length most pages agree on: two pages may also open with the same first word.
      Object.keys(times).forEach(function (k) { if (times[k] > 1 && (!best || times[k] >= times[best])) best = +k; });
      // "... 2025." at the end of two pages is the end of their sentences, not of the foot.
      if (foot) for (var k = 3; k > 0; k--) if (best > k && /[.!?]["'\u2019\u201d)]?$/.test(w[w.length - best + k - 1].w)) return best - k >= 4 ? best - k : 0;
      return best;
    });
    return { from: end[0] ? w[end[0] - 1].end : 0, to: end[1] ? w[w.length - end[1]].at : blocks[p].length };
  });
}
function voBuildTimeline(findings, textBlocks, secondaryPages) {
  var events = [];
  var seen = {}; // one event per (calendar date, page), findings first
  var secSet = {};
  if (Array.isArray(secondaryPages)) for (var sp = 0; sp < secondaryPages.length; sp++) secSet[secondaryPages[sp]] = true;
  for (var i = 0; i < findings.length; i++) {
    var f = findings[i];
    if (!f || !f.anchor) continue;
    var dates = f.anchor.when || [];
    var fpage = (f.anchor.where && f.anchor.where[0]) || null;
    for (var d = 0; d < dates.length; d++) {
      var key = voDateSortKey(dates[d]);
      if (key === null) continue;
      seen[key + '@' + (fpage || 0)] = true;
      events.push({
        key: key, date: dates[d], type: f.type, source: 'finding',
        page: fpage,
        who: (f.anchor.who || []).map(function (x) { return x.name; }),
        evidence: String(f.evidence || '').replace(/\s+/g, ' ').trim()
      });
    }
  }
  if (textBlocks && textBlocks.length) {
    var VO_TL_MAX_DOC = 150;
    var added = 0, texts = textBlocks.map(function (t) { return String(t || '').replace(VO_SEAL_BOILERPLATE_RE, ' '); }), ends = voRunningEnds(texts);
    for (var p = 0; p < textBlocks.length && added < VO_TL_MAX_DOC; p++) {
      // A secondary-source, submission or analysis page is an account OF the
      // record, not the record; its dates are not presented as record events
      // (the engine demotes findings on these pages the same way).
      if (secSet[p + 1] || voIsVerumAnalysisPage(textBlocks[p])) continue;
      var raw = texts[p].slice(ends[p].from, Math.max(ends[p].from, ends[p].to));
      var ds = voExtractDates(raw);
      for (var k = 0; k < ds.length && added < VO_TL_MAX_DOC; k++) {
        // A numeric date with a two-digit year does not establish its century;
        // placing it would guess one, so it is not ordered (no date beats a
        // wrong one). Month-name and ISO forms always carry a four-digit year.
        if (/^\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2}$/.test(ds[k])) continue;
        var dk = voDateSortKey(ds[k]);
        if (dk === null) continue; // impossible / unparseable — not ordered, not guessed
        var sk = dk + '@' + (p + 1);
        if (seen[sk]) continue;    // a finding already carries this date on this page
        // Quote the line the date sits on, trimmed, so the event is anchored to
        // the record's own words — never a paraphrase or an inferred fact.
        // (the date itself may run over a line break).
        var stands = new RegExp(ds[k].replace(/[^A-Za-z0-9 ]/g, '\\$&').replace(/ /g, '\\s+')).exec(raw);
        if (!stands) continue;
        var snip = voDatedPassage(raw, stands.index, stands[0].length);
        // OCR debris around a date is an extraction limit, not a historical
        // event. Keep it out of the chronology until a person reads the image.
        if (voLooksGarbled(snip)) continue;
        seen[sk] = true;
        events.push({ key: dk, date: ds[k], type: 'DATE', source: 'document', page: p + 1, who: [], evidence: snip });
        added++;
      }
    }
  }
  events.sort(function (a, b) { return (a.key - b.key) || ((a.page || 0) - (b.page || 0)); });
  var lines = [];
  for (var e = 0; e < events.length; e++) {
    var ev = events[e];
    var whoStr = ev.who.length ? ev.who.join(', ') + ' — ' : '';
    var pgStr = ev.page ? ' (p.' + ev.page + ')' : '';
    lines.push('On ' + ev.date + ': ' + whoStr + ev.evidence + pgStr);
  }
  return { events: events, narrative: lines.join('\n') };
}

// The person-mention index: for every party the engine bound to a finding
// (anchor.who), the pages where they appear and the findings on those pages.
// This is DESCRIPTIVE — it maps who the DOCUMENT names to where, so a human can
// pull everything about a person quickly. It asserts NO culpability: being named
// near a contradiction is not being guilty of it. That determination is the
// court's; this index only says "here is where this name appears."
function voPersonIndexCandidate(name, kind) {
  var s = String(name || '').replace(/\s+/g, ' ').trim();
  if (/^(?:on|in|by|for|from|to|the|of|at)\b/i.test(s) ||
      /\b(?:human\s+rights|bar\s+association|association|memo(?:randum)?|trigger|misconduct|liability|fraud\s+liability|report|analysis|manifest|certificate)\b/i.test(s)) return false;
  return kind === 'role' || voLooksLikePerson(s);
}
function voBuildPersonIndex(findings) {
  var byName = {};
  for (var i = 0; i < findings.length; i++) {
    var f = findings[i];
    if (!f || !f.anchor || !f.anchor.who) continue;
    var pages = f.anchor.where || [];
    for (var w = 0; w < f.anchor.who.length; w++) {
      var person = f.anchor.who[w];
      if (!person || !person.name || !voPersonIndexCandidate(person.name, person.kind)) continue;
      var key = person.name.toLowerCase();
      if (!byName[key]) byName[key] = { name: person.name, kind: person.kind, pages: {}, mentions: [] };
      // A personal name is a stronger label than a bare role if both are seen.
      if (byName[key].kind === 'role' && person.kind === 'name') { byName[key].kind = 'name'; byName[key].name = person.name; }
      for (var p = 0; p < pages.length; p++) byName[key].pages[pages[p]] = true;
      byName[key].mentions.push({
        type: f.type,
        pages: pages.slice(),
        severity: f.severity || 0,
        evidence: String(f.evidence || '').replace(/\s+/g, ' ').trim()
      });
    }
  }
  var out = [];
  for (var k in byName) {
    if (!Object.prototype.hasOwnProperty.call(byName, k)) continue;
    var e = byName[k];
    var pageList = Object.keys(e.pages).map(Number).sort(function (a, b) { return a - b; });
    out.push({ name: e.name, kind: e.kind, pages: pageList, mentionCount: e.mentions.length, mentions: e.mentions });
  }
  // Most-mentioned first (the names a reviewer should look at soonest), then A→Z.
  out.sort(function (a, b) { return (b.mentionCount - a.mentionCount) || a.name.localeCompare(b.name); });
  return out;
}

