
  // D08A: pages the engine could not read. The defamation record's own
  // evidence bundle holds runs of image-only pages, and every one of the
  // plaintiffs' pleaded filings is a scan with no text layer. A page with no
  // machine-readable text is not evidence of anything — but the report must
  // say those pages went unchecked, so the reader knows the record was only
  // partially examined. This is a limit of the examination, never a defect
  // found in the record.
  D08A_DETECT_SCAN_ONLY_PAGE: function(textBlocks, ocrInfo) {
    var findings = [];
    var blocks = textBlocks || [];
    if (!blocks.length) return findings;
    var lens = [], recordPages = 0, excludedPages = 0;
    for (var b = 0; b < blocks.length; b++) {
      var blockText = String(blocks[b] || '');
      if (/^\s*(?:prior analysis page excluded|prior verum omnis report page excluded)\./i.test(blockText)) {
        lens.push(null);
        excludedPages++;
      } else {
        lens.push(blockText.replace(/\s+/g, ' ').trim().length);
        recordPages++;
      }
    }
    if (!recordPages) return findings;
    var nonzero = lens.filter(function(l) { return l > 0; }).sort(function(a, b) { return a - b; });
    if (!nonzero.length) {
      if (excludedPages) {
        var unreadableRecordPages = [];
        for (var ep = 0; ep < lens.length; ep++) if (lens[ep] !== null) unreadableRecordPages.push(ep + 1);
        var unreadablePageList = unreadableRecordPages.length > 12
          ? unreadableRecordPages.slice(0, 12).join(', ') + ', … (' + unreadableRecordPages.length + ' in total)'
          : unreadableRecordPages.join(', ');
        findings.push({ type: 'CT54', severity: 2,
          evidence: 'No page remaining for examination carries machine-readable text. Prior-analysis pages were set aside and are not included in this examination limit. OCR the remaining pages and re-run before this record is treated as examined.',
          location: 'Pages ' + unreadablePageList,
          ocrAttempted: !!(ocrInfo && ocrInfo.ocrRan) });
        return findings;
      }
      // Every page is empty: the whole document is an image-only scan (or
      // extraction failed entirely) — the single most important case in the
      // defamation record, where the pleaded filings carry no text layer.
      // Sourcery review (PR #266): this must run before any page-count gate —
      // a wholly unreadable one- or two-page filing is exactly the case.
      findings.push({ type: 'CT54', severity: 2,
        evidence: (ocrInfo && ocrInfo.ocrRan)
          ? 'No page of this document carries machine-readable text, and OCR rescue was run over the image pages without recovering legible text from them. Nothing in it could be checked; a person must read the page images before this record is treated as examined.'
          : 'No page of this document carries machine-readable text: it is an image-only scan, or extraction failed. Nothing in it could be checked. OCR the pages and re-run before this record is treated as examined.',
        location: 'Entire document',
        ocrAttempted: !!(ocrInfo && ocrInfo.ocrRan) });
      return findings;
    }
    // A mixed short document stays silent: with fewer than three pages a
    // thin page is not statistically anomalous against its neighbours.
    if (recordPages < 3) return findings;
    var median = nonzero[Math.floor(nonzero.length / 2)];
    if (median < 400) return findings; // a short document: thin pages are not anomalous
    // Batch 6 (evidence-bundle-6 review, 5 November 2026): a thin page the OCR
    // pass rendered carries the "[OCR] " prefix. Such a page did NOT "go
    // unchecked" — OCR was attempted and too little legible text came back —
    // and WF2 already counts it as examined. Runs are split on that
    // provenance so the finding says which of the two limits it records.
    var runs = [], cur = null;
    for (var p = 0; p < lens.length; p++) {
      if (lens[p] !== null && lens[p] < 40) {
        var _oc = /^\s*\[OCR\]/.test(String(blocks[p] || '')) || !!(ocrInfo && ocrInfo.ocrPages && ocrInfo.ocrPages.indexOf(p + 1) !== -1);
        if (!cur || cur.ocr !== _oc) { if (cur) runs.push(cur); cur = { from: p + 1, to: p + 1, ocr: _oc }; }
        else cur.to = p + 1;
      } else if (cur) { runs.push(cur); cur = null; }
    }
    if (cur) runs.push(cur);
    var wholeDoc = !excludedPages && runs.length === 1 && runs[0].from === 1 && runs[0].to === lens.length;
    for (var r = 0; r < runs.length && findings.length < 4; r++) {
      var run = runs[r];
      var _pg = run.from === run.to ? 'Page ' + run.from : 'Pages ' + run.from + '–' + run.to;
      var _ev;
      if (wholeDoc && !run.ocr) {
        _ev = (ocrInfo && ocrInfo.ocrRan)
          ? 'No page of this document carries machine-readable text, and OCR rescue was run over the image pages without recovering legible text from them. Nothing in it could be checked; a person must read the page images before this record is treated as examined.'
          : 'No page of this document carries machine-readable text: it is an image-only scan, or extraction failed. Nothing in it could be checked. OCR the pages and re-run before this record is treated as examined.';
      } else if (run.ocr) {
        _ev = _pg + ' ' + (run.from === run.to ? 'was' : 'were') + ' recovered by OCR rescue, but fewer than 40 legible characters could be read from ' + (run.from === run.to ? 'it' : 'them') + ' — the scan quality did not allow machine reading. A person must read the page image before ' + (run.from === run.to ? 'this page is' : 'these pages are') + ' treated as examined. This is a limit of the examination, not a defect found in the record.';
      } else {
        _ev = _pg + ' ' + (run.from === run.to ? 'carries' : 'carry') + ' no machine-readable text while the surrounding record is text-bearing — an image-only scan or an extraction gap. ' + (run.from === run.to ? 'This page went' : 'These pages went') + ' unchecked; OCR and re-run before treating ' + (run.from === run.to ? 'it' : 'them') + ' as examined. This is a limit of the examination, not a defect found in the record.';
      }
      findings.push({ type: 'CT54', severity: 2,
        evidence: _ev,
        location: wholeDoc ? 'Entire document' : _pg,
        ocrAttempted: !!run.ocr || (wholeDoc && !!(ocrInfo && ocrInfo.ocrRan)) });
    }
    return findings;
  },

  // D09A: two documents in the record drafted as one. The record: a letter
  // of 7 July 2026 from one firm and a letter of 9 July 2026 from another
  // are word-for-word the same bar the letterhead and signature. Form
  // letters explain some overlap, so this threshold is the strictest in the
  // engine: near-total token overlap on substantial texts (85%+ of distinct
  // vocabulary, 40+ distinct words each, comparable length) AND a closing
  // block that differs — same words, different hand. An indicator for human
  // review, never a determination of collusion.
  D09A_DETECT_COORDINATION_NEAR_DUP: function(textBlocks, options) {
    var findings = [];
    var blocks = textBlocks || [];
    options = options || {};
    var STOP = { the: 1, and: 1, for: 1, that: 1, this: 1, with: 1, from: 1, are: 1, was: 1, were: 1, has: 1, have: 1, had: 1, not: 1, but: 1, you: 1, your: 1, yours: 1, our: 1, ours: 1, their: 1, they: 1, them: 1, his: 1, her: 1, its: 1, who: 1, whom: 1, which: 1, will: 1, would: 1, shall: 1, should: 1, can: 1, could: 1, may: 1, might: 1, must: 1, any: 1, all: 1, per: 1, via: 1, ref: 1, dear: 1, sir: 1, madam: 1, regards: 1, faithfully: 1, sincerely: 1, herein: 1, thereto: 1, thereof: 1, hereby: 1, above: 1, below: 1, upon: 1, into: 1, out: 1, off: 1, over: 1, under: 1, then: 1, than: 1, too: 1, also: 1, such: 1, same: 1, been: 1, being: 1, between: 1, without: 1, within: 1, during: 1, before: 1, after: 1, against: 1, about: 1 };
    function sourceTokens(text) {
      var source = String(text || ''), tokenRe = /[A-Za-z]+/g, tokens = [], match;
      while ((match = tokenRe.exec(source)) !== null) {
        var word = match[0].toLowerCase();
        if (word.length >= 3) tokens.push({ word: word, start: match.index, end: tokenRe.lastIndex });
      }
      return tokens;
    }
    function quoteForShingle(source, tokens, shingle) {
      var words = shingle.split(' ');
      for (var i = 0; i + words.length <= tokens.length; i++) {
        var same = true;
        for (var w = 0; w < words.length; w++) if (tokens[i + w].word !== words[w]) { same = false; break; }
        if (same) return source.slice(tokens[i].start, tokens[i + words.length - 1].end);
      }
      return '';
    }
    function explicitAuthor(text) {
      var s = String(text || ''), match =
        /(?:^|\n)\s*(?:from|sender|author)\s*:\s*([A-Z][A-Za-z'.-]+(?:\s+[A-Z][A-Za-z'.-]+){1,3})/im.exec(s) ||
        /\bper\s*:\s*([A-Z][A-Za-z'.-]+(?:\s+[A-Z][A-Za-z'.-]+){1,3})/i.exec(s) ||
        /\b(?:signed\s+by|yours\s+(?:faithfully|sincerely)|kind\s+regards|regards|sincerely)\s*[,:\-]?\s*([A-Z][A-Za-z'.-]+(?:\s+[A-Z][A-Za-z'.-]+){1,3})/i.exec(s);
      return match ? match[1].toLowerCase().replace(/[^a-z]+/g, ' ').trim() : '';
    }
    // The same form, printed twice, is one instrument, not two hands. Both
    // copies carry the same form heading and the same date at the head; the
    // evidence-bundle-3 run read two copies of "MOTIVATION FOR RETAIL LICENCE
    // APPLICATION 10 February 2026" (pp. 22 and 67) as coordinated drafting,
    // because OCR noise at each page's end looked like a different closing
    // block. The guard needs BOTH the heading and the date: two different
    // letters on one letterhead stay detectable.
    function formSignature(text) {
      var head = voStripSealFurniture(String(text || '')).replace(/\s+/g, ' ').trim().slice(0, 240);
      var heading = head.match(/\b[A-Z][A-Z0-9 ,'&\/()\u2013-]{14,}\b/);
      if (!heading) return '';
      var stamped = head.match(/\b\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?,?\s+\d{4}\b|\b\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}\b/i);
      if (!stamped) return '';
      return heading[0].replace(/[^A-Z0-9]+/g, ' ').replace(/\s+/g, ' ').trim() + '|' +
        stamped[0].toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    }
    // A statutory form is not a hand. The evidence-bundle-3 run reported the
    // DMRE "DOCUMENTS TO BE ATTACHED ..." checklist (pp. 24 vs 67 and 27 vs 70)
    // and the CIPC COR39 field block (pp. 37 vs 88) as coordinated drafting:
    // two separate applications legitimately carry the same printed form, so
    // 87-94% shared vocabulary is the printing, not two people writing alike.
    // A shared sequence that IS the form's own instructions proves the form was
    // printed twice; it does not prove one hand drafted both.
    var FORM_INSTRUCTION_RE = /\bdocuments?\s+to\s+be\s+attached\b|\bfor\s+official\s+use\s+only\b|\ba\s+motivation\b|\bauditor\s*(?:&|and)\s*annual\s+return\b|\bdirector\s+details\b|\bcomplete\s+all\s+applicable\b|\btick\s+the\s+applicable\b/i;
    function documentForPage(page) {
      var segments = Array.isArray(options.docSegs) ? options.docSegs : [];
      for (var i = 0; i < segments.length; i++) {
        if (page >= Number(segments[i].start || 0) && page <= Number(segments[i].end || 0)) return i;
      }
      return -1;
    }

    function prof(W) {
      // Seal furniture off first: the footer carries the seal id and hash,
      // and a fixed-width tail window can slice mid-word through it,
      // manufacturing a spurious "different closing block" (b3 corpus,
      // pp. 61/129: "stamps" vs "tamps" was one footer cut at two offsets).
      var T = voStripEmailTransport(voStripSealFurniture(String(W || '')));
      // Two pages that are nothing but furniture are not two drafts. Once the
      // footer and the header block are removed, a signature-only page leaves a
      // handful of tokens; the 11 December 2026 run still paired six of them at
      // 98% "shared vocabulary". Below the floor there is no drafting to compare.
      if (voContentMass(T) < VO_COORDINATION_MIN_MASS) return null;
      if (voCoordinationDraftingWords(T) < VO_COORDINATION_MIN_DRAFTING_WORDS) return null;
      var toks = T.toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/);
      var set = {}, n = 0, seq = [];
      for (var i = 0; i < toks.length; i++) {
        var tk = toks[i];
        if (tk.length < 3) continue;
        seq.push(tk);
        if (STOP[tk]) continue;
        if (!set[tk]) { set[tk] = 1; n++; }
      }
      // Vocabulary overlap ignores word order and therefore treats two unlike
      // legal pages as near-duplicates. Require shared eight-word sequences as
      // well. Standard numbered contract wording is a form, not two hands
      // coordinating a letter, and is excluded even when the sequence matches.
      var shingles = {};
      for (var sh = 0; sh + 8 <= seq.length; sh++) shingles[seq.slice(sh, sh + 8).join(' ')] = 1;
      var clauseMarks = T.match(/\b\d+(?:\.\d+)+\s+/g) || [];
      var standardForm = clauseMarks.length >= 2 && /\b(?:shall|agreement|contract|franchisee|franchisor|lessor|lessee)\b/i.test(T);
      var tailRaw = T.slice(-160);
      if (T.length > 160) {
        // The window cut can land mid-word; a leading fragment ("oller" from
        // "Roller") is not a token and would fake a closing-block difference.
        var sp = tailRaw.search(/\s/);
        if (sp >= 0) tailRaw = tailRaw.slice(sp + 1);
      }
      var tail = tailRaw.toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/);
      var tset = {};
      for (var j = 0; j < tail.length; j++) { var u = tail[j]; if (u.length >= 3 && !STOP[u]) tset[u] = 1; }
      var source = String(W || '');
      return {
        set: set, n: n, tail: tset, shingles: shingles,
        shingleCount: Math.max(0, seq.length - 7), standardForm: standardForm,
        source: source, author: n >= 40 ? explicitAuthor(source) : '',
        form: n >= 40 ? formSignature(source) : '',
        sourceTokens: n >= 40 ? sourceTokens(source) : []
      };
    }
    var profs = [];
    for (var b = 0; b < blocks.length; b++) {
      var pr = prof(blocks[b]);
      if (pr && pr.n >= 40) profs.push({ page: b + 1, p: pr });
    }
    var pairs = [];
    for (var a = 0; a < profs.length; a++) {
      for (var c = a + 1; c < profs.length; c++) {
        var A = profs[a].p, B = profs[c].p;
        if (documentForPage(profs[a].page) >= 0 &&
            documentForPage(profs[a].page) === documentForPage(profs[c].page)) continue;
        var authorA = A.author, authorB = B.author;
        if (authorA && authorB && authorA === authorB) continue;
        // One instrument printed twice is not two hands. Two DIFFERENT named
        // authors on the same form and date are two hands, and stay reportable.
        if (A.form && B.form && A.form === B.form && !(authorA && authorB && authorA !== authorB)) continue;
        var lo = Math.min(A.n, B.n), hi = Math.max(A.n, B.n);
        if (lo / hi < 0.7) continue;
        var small = A.n <= B.n ? A.set : B.set, big = A.n <= B.n ? B.set : A.set;
        var inter = 0;
        for (var t in small) if (Object.prototype.hasOwnProperty.call(small, t) && big[t]) inter++;
        var jac = inter / (A.n + B.n - inter);
        if (jac < 0.85) continue;
        if (A.standardForm && B.standardForm) continue;
        var shSmall = A.shingleCount <= B.shingleCount ? A.shingles : B.shingles;
        var shBig = A.shingleCount <= B.shingleCount ? B.shingles : A.shingles;
        var shInter = 0;
        var sharedShingle = '', sharedQuoteA = '', sharedQuoteB = '';
        for (var shKey in shSmall) {
          if (!Object.prototype.hasOwnProperty.call(shSmall, shKey) || !shBig[shKey]) continue;
          shInter++;
          if (!sharedShingle && !FORM_INSTRUCTION_RE.test(shKey) && !VO_TRANSPORT_FURNITURE_RE.test(shKey)) {
            var quoteA = quoteForShingle(A.source, A.sourceTokens, shKey);
            var quoteB = quoteForShingle(B.source, B.sourceTokens, shKey);
            if (quoteA && quoteB) { sharedShingle = shKey; sharedQuoteA = quoteA; sharedQuoteB = quoteB; }
          }
        }
        if (!A.shingleCount || !B.shingleCount || shInter / Math.min(A.shingleCount, B.shingleCount) < 0.8) continue;
        if (!sharedShingle) continue;
        // The closing blocks must differ — same words, different hand.
        // Identical duplicates (a page scanned twice) stay silent.
        var diff = 0;
        for (var u in A.tail) if (Object.prototype.hasOwnProperty.call(A.tail, u) && !B.tail[u]) diff++;
        for (var v in B.tail) if (Object.prototype.hasOwnProperty.call(B.tail, v) && !A.tail[v]) diff++;
        if (diff < 2) continue;
        pairs.push({
          a: profs[a].page, b: profs[c].page, sim: Math.round(jac * 100),
          shingle: sharedShingle,
          quoteA: sharedQuoteA,
          quoteB: sharedQuoteB
        });
      }
    }
    pairs.sort(function(x, y) { return y.sim - x.sim; });
    var parent = {};
    function root(page) {
      if (parent[page] === undefined) parent[page] = page;
      if (parent[page] !== page) parent[page] = root(parent[page]);
      return parent[page];
    }
    for (var up = 0; up < pairs.length; up++) {
      var ra = root(pairs[up].a), rb = root(pairs[up].b);
      if (ra !== rb) parent[rb] = ra;
    }
    var grouped = {};
    for (var gp = 0; gp < pairs.length; gp++) {
      var groupRoot = root(pairs[gp].a);
      if (!grouped[groupRoot]) grouped[groupRoot] = { pages: {}, pairs: [] };
      grouped[groupRoot].pages[pairs[gp].a] = true;
      grouped[groupRoot].pages[pairs[gp].b] = true;
      grouped[groupRoot].pairs.push(pairs[gp]);
    }
    var clusters = Object.keys(grouped).map(function (key) { return grouped[key]; });
    clusters.sort(function (x, y) { return y.pairs[0].sim - x.pairs[0].sim; });
    for (var k = 0; k < clusters.length && findings.length < 5; k++) {
      var cluster = clusters[k], representative = cluster.pairs[0];
      var clusterPages = Object.keys(cluster.pages).map(Number).sort(function (x, y) { return x - y; });
      var pageText = clusterPages.length === 2
        ? 'Page ' + clusterPages[0] + ' vs Page ' + clusterPages[1]
        : 'Pages ' + clusterPages.join(', ');
      findings.push({ type: 'CT55', severity: 3,
        evidence: pageText + ' share near-identical substantive word sequences (' + representative.sim + '% shared vocabulary) under different closing blocks. Source A (p. ' + representative.a + '): “' + representative.quoteA + '”. Source B (p. ' + representative.b + '): “' + representative.quoteB + '”. Standard-form contract wording is excluded. The similarity is an indicator for direct human comparison; it does not by itself establish coordinated drafting or collusion.',
        location: pageText,
        pages: clusterPages,
        anchor: { where: clusterPages.slice(), quote: [representative.quoteA, representative.quoteB] }
      });
    }
    return findings;
  },

  // D10A: a party STAFFS the section 12B statutory arbitration track
  // (nominating arbitrators, agreeing to an appointment, acting "in
  // compliance with section 12B of the Act") while the same instrument
  // asserts the counterparty's petroleum licence is dead (terminated,
  // expired, defunct, cancelled, lapsed, no longer valid or operative).
  // Section 12B of the Petroleum Products Act 120 of 1977 exists between
  // licensed participants, so the two positions sit in tension. The live-run
  // record: F&R letter to G.L. Seethal Attorneys, 29 Sep 2026 — nomination
  // "strictly in compliance with the process contemplated in section 12B"
  // at paras 3.1-3.2, licence "terminated and / or expired and / or is
  // otherwise no longer valid or operative" at para 3.9. A party CAN
  // legitimately arbitrate the consequences of a termination, so this is an
  // indicator for legal review, never a determination of inconsistency.
  // Mere mention of a pending s 12B process stays silent — the cue is active
  // participation (nominating/appointing arbitrators), not the word
  // "arbitration".
  D10A_DETECT_S12B_LICENCE_PREDICATE_CONFLICT: function(textBlocks) {
    var findings = [];
    var blocks = textBlocks || [];
    var TRACK_G = /\b(?:section|s)\s*12b\b|\b12b\s+of\s+the\s+act\b/gi;
    var PART_G = /\bnominat\w*|appoint\w*\s+(?:an?\s+|the\s+)?arbitrator|prospective\s+arbitrators?\b/gi;
    var DEAD_G = /\blicen[cs]e\b[^.]{0,100}\b(?:terminat\w*|expir\w*|defunct|cancel\w*|laps\w*|inoperative|invalid|no\s+longer\s+(?:valid|operative)|not\s+valid)\b|\b(?:terminat\w*|expir\w*|defunct|cancelled|canceled|lapsed|inoperative|invalid|no\s+longer\s+(?:valid|operative))\b[^.]{0,100}\blicen[cs]e\b/gi;
    function flags(s) {
      TRACK_G.lastIndex = 0; PART_G.lastIndex = 0; DEAD_G.lastIndex = 0;
      return { track: TRACK_G.test(s), part: PART_G.test(s), dead: DEAD_G.test(s) };
    }
    function quote(s, re) {
      re.lastIndex = 0;
      var m = re.exec(s);
      if (!m) return '';
      var start = Math.max(0, m.index - 40);
      var q = s.slice(start, m.index + m[0].length + 80).replace(/\s+/g, ' ').trim();
      if (q.length > 160) q = q.slice(0, 157) + '...';
      return q;
    }
    var F = [];
    var seen = {};
    for (var i = 0; i < blocks.length; i++) F.push(flags(String(blocks[i] || '')));
    for (var a = 0; a < blocks.length && findings.length < 3; a++) {
      // Participation on the statutory track: the s 12B reference and the
      // arbitrator-staffing act on the same or the following page (forward
      // scan only — a lookbehind here re-finds the region just reported).
      var tp = -1;
      for (var w = a; w <= Math.min(blocks.length - 1, a + 1); w++) {
        if (F[w].track && F[w].part) { tp = w; break; }
      }
      if (tp < 0) continue;
      // The licence-death assertion within two pages either side.
      var dp = -1;
      for (var w2 = Math.max(0, tp - 2); w2 <= Math.min(blocks.length - 1, tp + 2); w2++) {
        if (F[w2].dead) { dp = w2; break; }
      }
      if (dp < 0) continue;
      var key = tp + ':' + dp;
      if (seen[key]) continue;
      seen[key] = 1;
      var q1 = quote(String(blocks[tp] || ''), TRACK_G);
      var q2 = quote(String(blocks[dp] || ''), DEAD_G);
      findings.push({ type: 'CT56', severity: 3,
        evidence: 'The record staffs the section 12B statutory arbitration track ("' + q1 + '", p. ' + (tp + 1) + ') while asserting the counterparty\'s licence is dead ("' + q2 + '", p. ' + (dp + 1) + '). Section 12B of the Petroleum Products Act 120 of 1977 exists between licensed participants, so the two positions sit in tension; a party may still arbitrate the consequences of a termination, so this is an indicator for legal review, not a determination of inconsistency.',
        location: 'Page ' + (tp + 1) + ' vs Page ' + (dp + 1) });
      a = Math.max(a, Math.max(tp, dp));
    }
    return findings;
  },

  D10B_DETECT_FACTIVE_COMMITMENT_DENIAL: function(textBlocks) {
    // CT57. A factive verb (confirmed/admitted/acknowledged/certified/declared)
    // commits the author to the truth of its complement. A statement elsewhere
    // in the record that denies the same proposition cannot stand with the
    // commitment. Cross-vocabulary denials ("not cancelled" vs "terminated")
    // need domain patterns like D10A; this detector covers the same-vocabulary
    // case generally.
    var findings = [];
    var blocks = textBlocks || [];
    // Certificate/certification headings are documents, not factive verbs.
    var FACT_G = /\b(confirm\w+|admit\w+|acknowledg\w+|certif(?:y|ies|ied|ying)|declar(?:e|es|ed|ing|ation|ations))\s+(?:that\s+)?([^.!?]{10,140})/gi;
    var NEG_G = /\b(not|never|no\s+longer|deny|denies|denied|denial|false|falsely|incorrect|untrue|retract\w*|withdraw(?:s|n|ing|al|als)?\b(?!\s+from\b)|repudiat\w*|disput\w+)\b/i;
    var STOP = { that:1, this:1, with:1, from:1, have:1, has:1, had:1, been:1, were:1, was:1, are:1, and:1, the:1, for:1, which:1, shall:1, will:1, would:1, could:1, should:1, must:1, into:1, upon:1, under:1, over:1, such:1, any:1, all:1, each:1, other:1, than:1, then:1, them:1, they:1, their:1, there:1, these:1, those:1, when:1, where:1, what:1, who:1, whom:1, whose:1, how:1, but:1, not:1, nor:1, its:1, his:1, her:1, our:1, your:1, out:1, off:1, per:1, via:1, within:1, without:1, between:1, against:1, about:1, above:1, below:1, after:1, before:1, during:1, until:1, since:1, while:1, applicant:1, applicants:1, respondent:1, respondents:1, plaintiff:1, plaintiffs:1, defendant:1, defendants:1, appellant:1, appellants:1 };
    // A recital of authority is not a party commitment: "confirmed by the
    // Supreme Court of Appeal" or "declared ... in the case of X v Y" reports
    // what a court held, not what the author stands behind (b3/b4 corpora).
    var CITE_G = /\b(?:court|appeal|tribunal|judg[em]ent|constitutional|supreme|magistrate|arbitrat\w+|case\s+of|\bv\.?\s+[A-Z])/i;
    function lemmas(s) {
      var ws = String(s).toLowerCase().match(/[a-z]{4,}/g) || [];
      var out = {};
      for (var i = 0; i < ws.length; i++) if (!STOP[ws[i]]) out[ws[i]] = 1;
      return out;
    }
    function overlap(a, b) { var n = 0; for (var k in a) if (b[k]) n++; return n; }
    function size(a) { var n = 0; for (var k in a) n++; return n; }
    function snap(s, i0, i1) {
      var q = String(s).slice(Math.max(0, i0), Math.min(String(s).length, i1)).replace(/\s+/g, ' ').trim();
      if (q.length > 140) q = q.slice(0, 137) + '...';
      return q;
    }
    var commits = [];
    for (var b = 0; b < blocks.length; b++) {
      // Mail transport is not a party speaking. The Southbridge run paired the
      // Subject line "UAE Law Firm Misconduct and Institutional Silence on
      // Certified Fraud Evidence" with a "---------- Forwarded message ---------"
      // header block as a commitment and its denial.
      var t = voStripEmailTransport(voStripSealFurniture(String(blocks[b] || '')));
      FACT_G.lastIndex = 0;
      var m;
      while ((m = FACT_G.exec(t)) !== null) {
        var prop = m[2];
        NEG_G.lastIndex = 0;
        if (NEG_G.test(prop)) continue; // a negative commitment is not a deniable positive
        CITE_G.lastIndex = 0;
        if (CITE_G.test(m[0])) continue; // authority recital, not a party commitment
        // "Admitted Attorney (RSA)" is an admission to practice, not an
        // admission of a fact: the participle names a qualification and the
        // complement that follows is a letterhead (address, phone, web). The
        // evidence-bundle-3 run paired one such letterhead (p. 16) with a
        // memorandum clause on shareholders' meetings (p. 19) and sealed the
        // pair as a factive commitment and its denial.
        if (/^admit/i.test(m[1]) && /^\s*(?:attorney|advocate|notar|conveyanc|legal\s+practitioner|practitioner|as\s+an?\s+attorney)/i.test(prop)) continue;
        // A "declaration by the licensed wholesaler …" is a form of licence
        // condition, not the author standing behind a proposition (pp. 31/39).
        if (/^declaration/i.test(m[1]) && /^\s*(?:by|of)\b/i.test(prop)) continue;
        // Negation BEFORE the verb makes the sentence itself the denial
        // ("the Respondent does not acknowledge any rights ...", b3/b4).
        var sentStart = Math.max(t.lastIndexOf('.', m.index), t.lastIndexOf('!', m.index), t.lastIndexOf('?', m.index)) + 1;
        if (/\b(do(?:es|id)?\s+not|never|no\s+longer|no|deny|denies|denied|denial|refus\w+|fail\w*\s+to|cannot|can't|won't|would\s+not)\b/i.test(t.slice(sentStart, m.index))) continue;
        var lm = lemmas(prop);
        if (size(lm) < 3) continue;     // too thin to match reliably
        commits.push({ page: b + 1, prop: prop, lm: lm, verb: m[1], snippet: snap(t, m.index, m.index + m[0].length) });
      }
    }
    if (!commits.length) return findings;
    var seen = {};
    for (var b2 = 0; b2 < blocks.length && findings.length < 3; b2++) {
      var t2 = voStripEmailTransport(voStripSealFurniture(String(blocks[b2] || '')));
      // Keep numbered clauses and semicolon-separated propositions apart. A
      // "not limited" clause must not swallow the next affirmative definition.
      var sents = t2.replace(/([.!?]+)\s|;\s*|(?=\b\d+(?:\.\d+)+\s+)/g, '$1\n').split('\n');
      for (var si = 0; si < sents.length && findings.length < 3; si++) {
        var s = sents[si];
        if (/\?/.test(s) || /^\s*["“']?[^"”']+["”']?\s+means\b/i.test(s)) continue;
        // A parenthetical aside denies the clause it glosses, not the
        // sentence's proposition ("(a proposition that is vehemently
        // denied)", b3/b4) — test and read the sentence without its asides.
        var sNoAsides = s.replace(/\([^()]*\)|\[[^\[\]]*\]/g, ' ');
        NEG_G.lastIndex = 0;
        if (!NEG_G.test(sNoAsides)) continue;
        // A standard clause's incidental prohibition ("will not divulge",
        // "not limited") is not a denial of another proposition. Require an
        // express denial/repudiation or a direct finite-verb negation.
        // The NOUN "denial" is not a denial. The Southbridge summary read
        // "acknowledgment of the Verum Omnis forensic system, followed by later
        // contradiction and denial" -- the author describing what the other side
        // did, not denying anything. A denial is a verb, or an express
        // repudiation.
        // "Beyond dispute" / "in dispute" affirm; they are not denials.
        var denialProbe = sNoAsides.replace(/\b(?:beyond|without|in|no|any)\s+disput\w*/ig, ' ');
        var expressDenial = /\b(?:deny|denies|denied|disput(?:e|es|ed|ing)|retract\w*|repudiat\w*|withdraw(?:s|n|ing|al|als)?)\b/i.test(denialProbe);
        var directNegation = /\b(?:never|did\s+not|does\s+not|do\s+not|was\s+not|were\s+not|is\s+not|are\s+not)\b/i.test(sNoAsides);
        if (!expressDenial && !directNegation) continue;
        // A sentence carrying BOTH a standalone negator and a denial verb
        // has ambiguous negation scope ("bear no merit ... nowhere does it
        // dispute X's ownership" AFFIRMS ownership, b3/b4) — skip it rather
        // than guess which way the scope falls.
        if (/\b(not|never|nowhere|no)\b/i.test(sNoAsides) &&
            /\b(deny|denies|denied|denial|disput\w+|retract\w+|repudiat\w+|withdraw(?:s|n|ing|al|als)?)\b/i.test(sNoAsides)) continue;
        var dl = lemmas(sNoAsides);
        if (size(dl) < 3) continue;
        for (var ci = 0; ci < commits.length; ci++) {
          var c = commits[ci];
          var ov = overlap(c.lm, dl);
          if (ov < 4 || ov < 0.75 * Math.min(size(c.lm), size(dl))) continue;
          if (c.page === b2 + 1 && s.indexOf(c.prop.slice(0, 40)) !== -1) continue; // the commitment sentence itself
          var key = Object.keys(c.lm).sort().join(',').slice(0, 160);
          if (seen[key]) continue;
          seen[key] = 1;
          findings.push({ type: 'CT57', severity: 3,
            evidence: 'Factive commitment ("' + c.verb.toLowerCase() + '": "' + c.snippet + '", p. ' + c.page + ') versus denial of the same proposition ("' + snap(s, 0, 150) + '", p. ' + (b2 + 1) + '). A factive verb presupposes the truth of its complement, so the two cannot both stand; this is an indicator for legal review, not a determination.',
            location: c.page === (b2 + 1) ? 'Page ' + c.page : 'Page ' + c.page + ' vs Page ' + (b2 + 1) });
          break;
        }
      }
    }
    return findings;
  },

  D10C_DETECT_FRAME_POLARITY_CONFLICT: function(textBlocks) {
    // CT58. Frame collision: two statements share an identical frame of >= 6
    // content words and differ only in polarity (a negation particle or an
    // antonym pole). Frame identity is the precision guard; boilerplate repeats
    // share polarity and stay silent.
    var findings = [];
    var blocks = textBlocks || [];
    var NEG = { not:1, never:1, cannot:1, "can't":1, "won't":1, "didn't":1, "doesn't":1, "isn't":1, "wasn't":1, "aren't":1, "weren't":1, neither:1, nor:1 };
    var PAIRS = [
      ['include', 'exclude'], ['included', 'excluded'], ['including', 'excluding'],
      ['granted', 'refused'], ['valid', 'invalid'], ['operative', 'inoperative'],
      ['binding', 'non-binding'], ['paid', 'unpaid'], ['disclosed', 'withheld'],
      ['delivered', 'undelivered'], ['accepted', 'rejected'], ['present', 'absent'],
      ['true', 'false'], ['lawful', 'unlawful'], ['authorised', 'unauthorised'], ['authorized', 'unauthorized']
    ];
    var POLE = {};
    for (var pi = 0; pi < PAIRS.length; pi++) { POLE[PAIRS[pi][0]] = 'A' + pi + 'a'; POLE[PAIRS[pi][1]] = 'A' + pi + 'b'; }
    var byFrame = {};
    for (var b = 0; b < blocks.length; b++) {
      var t = String(blocks[b] || '');
      var sents = t.replace(/([.!?]+)\s+/g, '$1\n').split('\n');
      for (var si = 0; si < sents.length; si++) {
        var raw = sents[si];
        if (raw.length < 25 || raw.length > 400) continue;
        var toks = raw.toLowerCase().match(/[a-z][a-z'-]*/g) || [];
        var frame = [], poles = [];
        for (var ti = 0; ti < toks.length; ti++) {
          var w = toks[ti];
          if (NEG[w]) { poles.push('NEG'); continue; }
          if (POLE[w]) { poles.push(POLE[w]); frame.push(POLE[w].slice(0, 2)); continue; }
          frame.push(w);
        }
        if (frame.length < 6) continue;
        var key = frame.join(' ');
        var pk = poles.slice().sort().join('+');
        var invalidDenial = /\?/.test(raw) || (/^\s*["“']?[^"”']+["”']?\s+means\b/i.test(raw) && poles.some(function (p) { return p === 'NEG' || /^A\d+b$/.test(p); }));
        if (!byFrame[key]) byFrame[key] = [];
        var dup = false;
        for (var ri = 0; ri < byFrame[key].length; ri++) if (byFrame[key][ri].pk === pk && (!byFrame[key][ri].invalidDenial || invalidDenial)) { dup = true; break; }
        if (!dup) byFrame[key].push({ page: b + 1, pk: pk, invalidDenial: invalidDenial, snippet: raw.replace(/\s+/g, ' ').trim().slice(0, 150) });
      }
    }
    for (var key in byFrame) {
      if (findings.length >= 3) break;
      var recs = byFrame[key];
      if (recs.length < 2) continue;
      var a = null, c = null;
      for (var x = 0; x < recs.length && !a; x++) {
        for (var y = x + 1; y < recs.length; y++) {
          if (!recs[x].invalidDenial && !recs[y].invalidDenial) { a = recs[x]; c = recs[y]; break; }
        }
      }
      if (!a) continue;
      findings.push({ type: 'CT58', severity: 4,
        evidence: 'Two statements share one frame and differ only in polarity: "' + a.snippet + '" (p. ' + a.page + ') versus "' + c.snippet + '" (p. ' + c.page + '). Identical framing with opposite polarity is a direct conflict between the statements; an indicator for legal review, not a determination of which is true.',
        location: a.page === c.page ? 'Page ' + a.page : 'Page ' + a.page + ' vs Page ' + c.page });
    }
    return findings;
  },
