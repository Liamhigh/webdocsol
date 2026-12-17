// ===== Cross-document conflict detection (stage B) ===========================
// It reads the fact index (RECORD pages only) and reports where two record
// pages make claims about the SAME subject that the record cannot reconcile. It
// is a contradiction detector, NOT a judge: it names no offence, declares no
// owner, and reaches no conclusion. Each conflict quotes both pages.
//
// The SHAPE of a conflict is classified before a sentence is written about it
// (the durable fix for the founder's wording review of 6 October): two pages
// merely naming the same vessel is not a conflict. A conflict needs the SAME
// previous owner (transferor) transferring the vessel to two DIFFERENT people —
//  - type A, same date: two transfers on one day; both cannot be the sole one;
//  - type B, different dates: successive transfers the record does not reconcile
//    (it does not state how the previous owner still held the vessel to make the
//    second transfer). Successive owners on different dates are NOT, by
//    themselves, a contradiction — only the unexplained same-transferor chain is.
// The wording is fixed per type and pinned by a forbidden-words test and a
// runtime guard (no offence word, no verdict, no "therefore"/"valid"/"title"…).
var VO_NAME_STOP_TOK = { pty: 1, ltd: 1, limited: 1, cc: 1, inc: 1, llp: 1, trust: 1, npc: 1, edms: 1, bpk: 1, request: 1, in: 1, ref: 1, no: 1, number: 1, the: 1, of: 1, and: 1, to: 1, mr: 1, mrs: 1, ms: 1, dr: 1, adv: 1, prof: 1 };
function voNameCore(n) { return String(n || '').toLowerCase().replace(/\(.*?\)/g, ' ').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim(); }
function voNameTokens(n) { return voNameCore(n).split(' ').filter(function (t) { return t && !VO_NAME_STOP_TOK[t]; }); }
function voNameSurname(n) { var t = voNameTokens(n); return t.length ? t[t.length - 1] : ''; }
// Do two first-name sets belong to the same person? A bare surname (no first
// name on one side) cannot disprove identity. Otherwise the leading given names
// must be compatible: an initial against a name beginning with that letter
// ("R." ↔ "Ritzema", "T." ↔ "Terry"), two equal names, or one a prefix of the
// other ("Ritz" ⊂ "Ritzema"). Two different full first names ("John" vs "Jane")
// are NOT compatible — a shared surname does not make them one party.
function voNameFirstCompatible(a, b) {
  var fa = voNameTokens(a), fb = voNameTokens(b);
  fa = fa.slice(0, Math.max(0, fa.length - 1)); // drop the surname token
  fb = fb.slice(0, Math.max(0, fb.length - 1));
  if (!fa.length || !fb.length) return true;
  var x = fa[0], y = fb[0];
  if (x === y) return true;
  if (x.length === 1 || y.length === 1) return x.charAt(0) === y.charAt(0);
  return x.indexOf(y) === 0 || y.indexOf(x) === 0;
}
// Two party names are the SAME party when, after dropping titles and non-name
// noise ("Mr", a mis-parsed trailing "REQUEST"), one core contains the other (an
// initialled or sub-name form of the same name), OR they share a surname AND
// their given names are compatible. A shared surname ALONE is not enough — two
// different people can share one (Sourcery #1). An unreadable name is not assumed
// to match. This keeps "R. Louw", "Ritzema Louw" and "Ritzema Louw REQUEST" as
// one party while keeping, e.g., "John Smith" and "Jane Smith" apart.
function voSameParty(a, b) {
  var ta = voNameTokens(a).join(' '), tb = voNameTokens(b).join(' ');
  if (!ta || !tb) return false;
  if (ta === tb || ta.indexOf(tb) !== -1 || tb.indexOf(ta) !== -1) return true;
  var sa = voNameSurname(a), sb = voNameSurname(b);
  if (!sa || sa !== sb) return false;
  return voNameFirstCompatible(a, b);
}
// No conflict statement may read as a verdict or a legal conclusion.
var VO_CONFLICT_FORBIDDEN = /\b(fraud|fraudulent|forgery|forged|illegal|unlawful|the (?:true|rightful) owner|therefore|consequently|which (?:proves|shows)|guilty|crime|criminal|liable|wrongdoing|valid|invalid|void|title)\b/i;
function voCrossDocConflicts(factIndex) {
  var out = [], seen = {};
  var recs = (factIndex && factIndex.records) || [];
  var byVessel = {};
  for (var i = 0; i < recs.length; i++) {
    var r = recs[i];
    if (!r.ownerTo || !r.ownerFrom || !r.vessels || !r.vessels.length) continue; // need a transferor AND a new owner
    // Bind the transfer to ITS vessel, not every vessel on the page (Sourcery #2):
    // the vessel named in the transfer passage, else the sole vessel on the page,
    // else none — a multi-vessel page whose transfer names no vessel is not grouped.
    var tv = (r.ownerVessel && r.vessels.indexOf(r.ownerVessel) !== -1) ? r.ownerVessel
           : (r.vessels.length === 1 ? r.vessels[0] : null);
    if (!tv) continue;
    (byVessel[tv] = byVessel[tv] || []).push(r);
  }
  Object.keys(byVessel).sort().forEach(function (vessel) {
    var list = byVessel[vessel];
    for (var a = 0; a < list.length; a++) {
      for (var b = a + 1; b < list.length; b++) {
        var ra = list[a], rb = list[b];
        if (ra.page === rb.page) continue;
        if (!voSameParty(ra.ownerFrom, rb.ownerFrom)) continue;  // not the same previous owner — not this conflict
        if (voSameParty(ra.ownerTo, rb.ownerTo)) continue;        // same new owner — no conflict
        var key = vessel + '|' + Math.min(ra.page, rb.page) + '|' + Math.max(ra.page, rb.page);
        if (seen[key]) continue;
        seen[key] = true;
        // Order and classify by the TRANSFER date (ownerDate — the date in the
        // transfer's own clause), never the first date on the page, so an
        // unrelated page date cannot flip Type A (same day) vs Type B (chain gap).
        var ka = voDateSortKey(ra.ownerDate || ''), kb = voDateSortKey(rb.ownerDate || '');
        var lo, hi;
        if (ka !== null && kb !== null && ka !== kb) { lo = ka < kb ? ra : rb; hi = ka < kb ? rb : ra; }
        else { lo = ra.page <= rb.page ? ra : rb; hi = ra.page <= rb.page ? rb : ra; }
        var transferor = lo.ownerFrom;
        var sameDate = (lo.ownerDate && hi.ownerDate && lo.ownerDate === hi.ownerDate);
        var type, statement;
        if (sameDate) {
          type = 'A';
          // Both owners named inline, symmetric with type B: a reader sees at a
          // glance which two parties are in conflict (founder sign-off, 9 Oct 2026).
          statement = 'Page ' + lo.page + ' states ' + transferor + ' transferred ' + vessel + ' to ' + lo.ownerTo + ' on ' + lo.ownerDate + '. ' +
            'Page ' + hi.page + ' states ' + transferor + ' transferred the same vessel to ' + hi.ownerTo + ' on the same date, ' + hi.ownerDate + '. ' +
            'The record states two transfers of the same vessel by the same previous owner on the same day to two different people; both cannot be the sole transfer.';
        } else {
          type = 'B';
          var loDate = lo.ownerDate ? ' on ' + lo.ownerDate : '', hiDate = hi.ownerDate ? ' on ' + hi.ownerDate : '';
          statement = 'Page ' + lo.page + ' states ' + transferor + ' transferred ' + vessel + ' to ' + lo.ownerTo + loDate + '. ' +
            'Page ' + hi.page + ' states ' + transferor + ' transferred the same vessel to ' + hi.ownerTo + hiDate + '. ' +
            'The record states two transfers of the same vessel by the same previous owner to two different people, and does not explain how the previous owner retained the vessel to make the second transfer' + (lo.ownerDate && hi.ownerDate ? ' after the first' : '') + '.';
        }
        if (VO_CONFLICT_FORBIDDEN.test(statement)) continue; // never emit a statement that reads as a conclusion
        out.push({
          kind: 'ownership', type: type, subject: vessel, transferor: transferor,
          a: { page: lo.page, owner: lo.ownerTo, date: lo.ownerDate || null, quote: lo.ownerQuote || null, quoteFull: lo.ownerQuoteFull || null },
          b: { page: hi.page, owner: hi.ownerTo, date: hi.ownerDate || null, quote: hi.ownerQuote || null, quoteFull: hi.ownerQuoteFull || null },
          statement: statement
        });
      }
    }
  });
  return out;
}

function detectSerialPatterns(textBlocks) {
  var findings = [];
  var blocks = (textBlocks && textBlocks.length) ? textBlocks.map(function (b) { return String(b || '').toLowerCase(); }) : [''];
  var nWin = Math.max(1, blocks.length - SERIAL_WINDOW_PAGES + 1);

  for (var spKey in SERIAL_PATTERNS) {
    var pattern = SERIAL_PATTERNS[spKey];
    var best = null; // { matchedStages, details, startPage, endPage }

    for (var w = 0; w < nWin; w++) {
      var windowText = blocks.slice(w, w + SERIAL_WINDOW_PAGES).join(' ');
      var matchedStages = 0, matchedDetails = [], matchedTrace = [];
      for (var s = 0; s < pattern.stages.length; s++) {
        var stage = pattern.stages[s];
        for (var k = 0; k < stage.keywords.length; k++) {
          var kw = stage.keywords[k];
          if (!voSerialStageStrong(kw)) continue; // generic single word cannot alone satisfy a stage
          if (voSerialKeywordHit(windowText, kw)) {
            matchedStages++;
            matchedDetails.push(stage.indicator + ': "' + kw + '"');
            // Trace anchor (batch 5f): the first page of this window whose own
            // text carries the keyword, so a corroborated pattern can be read
            // stage by stage, page by page, in the scheme's own order. A hit
            // that only spans the page boundary of the joined window text
            // anchors to the window's first page.
            var kwPage = w + 1;
            for (var pg = w; pg < Math.min(blocks.length, w + SERIAL_WINDOW_PAGES); pg++) {
              if (voSerialKeywordHit(blocks[pg], kw)) { kwPage = pg + 1; break; }
            }
            matchedTrace.push({ stage: stage.indicator, keyword: kw, page: kwPage });
            break;
          }
        }
      }
      if (!best || matchedStages > best.matchedStages) {
        best = { matchedStages: matchedStages, details: matchedDetails, trace: matchedTrace, startPage: w + 1, endPage: Math.min(blocks.length, w + SERIAL_WINDOW_PAGES) };
      }
    }

    var enough = (pattern.stages.length >= 4) ? (best.matchedStages >= 3) : (best.matchedStages >= 2);
    if (!enough) continue;

    // Report the location as the page cluster where the stages co-occurred.
    var loc = (blocks.length <= 1)
      ? 'Full document'
      : (best.startPage === best.endPage ? ('Page ' + best.startPage) : ('Pages ' + best.startPage + '-' + best.endPage));
    findings.push({
      type: 'SERIAL',
      serialPattern: spKey,
      serialName: pattern.name,
      severity: pattern.severity,
      category: pattern.category,
      evidence: pattern.name + ' detected: ' + best.matchedStages + '/' + pattern.stages.length + ' stages matched within a ' +
        SERIAL_WINDOW_PAGES + '-page window. ' + best.details.join('; '),
      // Stage-by-stage trace in scheme order, each stage anchored to the page
      // where its keyword was found (batch 5f; rendered as the trace view in
      // the report's Serial Pattern Analysis section, exported as
      // serial_trace in the findings JSON).
      trace: best.trace,
      location: loc
    });
  }

  return findings;
}

