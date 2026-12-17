// ===================== WELL-FORMEDNESS GATE (batch 5f) =====================
// Borrowed from formal-verification practice (component contracts, and the
// well-formedness checks a model must pass before verification may run): a
// fixed set of integrity checks on the CONTAINER, disclosed ahead of the
// findings on the CONTENTS. The gate changes no finding, no score and no
// verdict; it states the condition of the record the detectors ran against,
// so a reader can see the ground the analysis stands on. Every check is
// deterministic and derived from signals the pipeline already computed.
function voWellFormedness(o) {
  o = o || {};
  var checks = [];
  var blocks = o.textBlocks || [];
  var nPages = blocks.length;
  var avgChars = nPages ? Math.round((o.contentChars || 0) / nPages) : 0;
  var capList = function (pages) {
    var l = pages.slice(0, 12).join(', ');
    return pages.length > 12 ? l + ', … (' + pages.length + ' in total)' : l;
  };

  // WF1 — text layer. The unreadable guard below trusts the same 200
  // characters/page line; the gate states it up front as a container check.
  checks.push({
    id: 'WF1', name: 'Machine-readable text layer',
    pass: avgChars >= 200,
    note: avgChars >= 200
      ? 'the record averages ' + avgChars + ' machine-readable characters per page over ' + nPages + ' page(s)'
      : 'the record averages only ' + avgChars + ' machine-readable characters per page — effectively no text layer; zero findings here means the content was not examined'
  });

  // WF2 — page coverage: every page readable after OCR rescue. The
  // image-only list holds BOTH the pages OCR recovered and the pages it
  // could not (the rescue loop marks both), so the gate may only fail on
  // the UNEXAMINED remainder. Greensky (5 Nov 2026): 30 image-only pages
  // were reported as "not examined" while 22 of them had been OCR-recovered
  // and examined — only 8 were truly unreadable.
  var io = o.imageOnlyPages || [];
  var rescued = o.ocrPages || [];
  var unexamined = [];
  for (var wfi = 0; wfi < io.length; wfi++) if (rescued.indexOf(io[wfi]) === -1) unexamined.push(io[wfi]);
  checks.push({
    id: 'WF2', name: 'Every page carries readable text',
    pass: unexamined.length === 0,
    note: unexamined.length === 0
      ? (rescued.length
        ? 'yes — ' + rescued.length + ' image page(s) had no text layer and were recovered by OCR rescue and examined'
        : 'yes — no image-only pages')
      : unexamined.length + ' page(s) carry no machine-readable text (p. ' + capList(unexamined) + '); those pages were not examined' +
        (rescued.length ? ' — a further ' + rescued.length + ' image page(s) were recovered by OCR rescue and examined' : '')
  });

  // WF3 — the record is the record, not an analysis of it. Identified
  // analysis pages are quarantined as secondary sources, so a few do not
  // fail the gate; a bundle that is ALL rendered analysis has no underlying
  // record to examine.
  var md = o.markdownPages || [];
  var reports = o.reportPages || [];
  var quarantined = {};
  for (var rp = 0; rp < reports.length; rp++) {
    var reportPage = Number(reports[rp]);
    if (reportPage > 0 && reportPage <= nPages) quarantined[reportPage] = true;
  }
  for (var mp = 0; mp < md.length; mp++) {
    var markdownPage = Number(md[mp]);
    if (markdownPage > 0 && markdownPage <= nPages) quarantined[markdownPage] = true;
  }
  var quarantinedCount = Object.keys(quarantined).length;
  var allQuarantined = nPages > 0 && quarantinedCount >= nPages;
  var allMd = nPages > 0 && md.length >= nPages;
  checks.push({
    id: 'WF3', name: 'Record is the record, not an analysis of it',
    pass: !allQuarantined,
    note: reports.length
      ? 'prior analysis found and excluded on ' + reports.length + ' page(s) (p. ' + capList(reports) + '); see extraction notes' +
        (md.length ? '; ' + md.length + ' rendered AI or chat analysis page(s) (p. ' + capList(md) + ') were quarantined as a secondary source' : '') +
        (allQuarantined ? '; no unquarantined record page remains to examine' : '')
      : md.length === 0
      ? 'no rendered AI or chat analysis pages found'
      : (allMd
        ? 'every page reads as a rendered AI or chat analysis — there is no underlying record to examine'
        : md.length + ' page(s) (p. ' + capList(md) + ') read as a rendered AI or chat analysis and were quarantined as a secondary source' +
          (allQuarantined ? '; no unquarantined record page remains to examine' : ''))
  });

  // WF4 — at least one party identified, so findings can be attributed.
  var parties = o.parties || [];
  checks.push({
    id: 'WF4', name: 'At least one party identified',
    pass: parties.length >= 1,
    note: parties.length >= 1
      ? parties.length + ' part' + (parties.length === 1 ? 'y' : 'ies') + ' or person(s) identified in the record'
      : 'no party or person could be identified — findings cannot be attributed to anyone'
  });

  // WF5 — at least one parseable date, so sequence can be tested at all.
  var dates = o.dates || [];
  checks.push({
    id: 'WF5', name: 'At least one parseable date',
    pass: dates.length >= 1,
    note: dates.length >= 1
      ? dates.length + ' distinct date(s) parse from the record'
      : 'no date could be parsed — temporal contradictions cannot be tested'
  });

  // WF6 — bundle structure segmented: the engine distinguished the documents
  // inside the file (one segment = a single-document file; zero means there
  // was nothing to examine).
  var segs = o.docSegs || [];
  checks.push({
    id: 'WF6', name: 'Bundle structure segmented',
    pass: segs.length >= 1,
    note: segs.length >= 1
      ? segs.length + ' document segment(s) distinguished within the file: ' + segs.map(function (s) {
        return (s.title || 'Document') + ' (' + (s.statedTotal === null ? 'heading-estimated, ' : '') +
          'p. ' + s.start + (s.end && s.end !== s.start ? '-' + s.end : '') + ')';
      }).join('; ')
      : 'no document structure could be distinguished'
  });

  // WF7 — prior-seal recognition. A file that is itself a prior Verum Omnis
  // sealed output is disclosed, never silently re-analysed as fresh evidence
  // (disclosure only; the report-page exclusion handles it).
  checks.push({
    id: 'WF7', name: 'Prior sealed output recognised',
    pass: true,
    note: o.selfSealUndetermined
      ? 'no evidence pages remain to assess prior-seal status; see the extraction notes for which pages were set aside'
      : o.selfSealed
      ? (o.reportPagesExcluded > 0
        ? 'this file is itself a prior Verum Omnis sealed output; ' + o.reportPagesExcluded + ' analytical report page(s) were excluded from contradiction scanning'
        : 'this file is itself a prior Verum Omnis sealed output; no analytical report page was recognised or excluded, so its sealed evidence pages remain eligible for scanning')
      : 'this file is not a prior Verum Omnis sealed output'
  });

  var passed = 0;
  for (var wfi = 0; wfi < checks.length; wfi++) if (checks[wfi].pass) passed++;
  return { checks: checks, passed: passed, total: checks.length };
}

