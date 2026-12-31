
  // ------------------------------------------------------------------
  // Batch 7a (engine instrument v6.1 §1, §6): the conduct detectors. They
  // measure the record's pleadings against the record's own dated conduct —
  // the sealed conduct ledger (voExtractConductLedger). An unsealed ledger
  // cannot found a finding: the ledger travels inside the findings JSON
  // (SHA-512'd as findingsJsonSha512) and every finding built on it cites
  // the ledger's pages.
  // ------------------------------------------------------------------

  D61_DETECT_CONDUCT_VS_PLEADING: function(textBlocks, conductLedger) {
    // CT59. A negative-existence pleading assertion ("no rental was ever
    // paid", "no payment was made") measured against the record's own dated
    // completed-payment conduct for the same subject. Fires only on a SUSTAINED ledger: six or
    // more dated COMPLETED-PAYMENT events, or a span of 24 months or more —
    // severity CRITICAL (5) when both, HIGH (4) otherwise. An invoice, demand,
    // shipment or receipt-of-notice is not payment performance and cannot
    // disprove non-payment. A named payee must match the receiving direction
    // stated in the event; an unknown or different recipient stays silent.
    var findings = [];
    var blocks = textBlocks || [];
    var ledger = conductLedger || voExtractConductLedger(blocks);
    var events = (ledger && ledger.events) || [];
    // One event can never found the claim: no span, no sustained pattern.
    if (events.length < 2) return findings;
    var SUBJECT_KINDS = {
      rental: { payment: 1, receipt: 1, statement: 1, remittance: 1 },
      payment: { payment: 1, receipt: 1, remittance: 1, statement: 1 }
    };
    // Each denial is a negative-existence claim about PAST PERFORMANCE. A
    // payment cannot prove that an agreement existed, and historic payments do
    // not disprove a denial that a present balance remains due; those are
    // different propositions and stay outside CT59.
    var DENIALS = [
      { re: /\bno\s+(?:rental|rent)\s+(?:(?:was|were|is|has\s+been|had\s+been)\s+)?(?:ever\s+)?(?:paid|received|made)\b/gi, subject: 'rental' },
      { re: /\b(?:never|not)\s+(?:ever\s+)?(?:paid|received)\s+(?:any\s+)?(?:rental|rent)\b/gi, subject: 'rental' },
      { re: /\bno\s+(?:payment|payments|amount|sum|monies|moneys)\s+(?:(?:was|were|is|has\s+been|have\s+been)\s+)?(?:ever\s+)?(?:paid|received|made)\b/gi, subject: 'payment' }
    ];
    var ROLE_RE = /\b(?:applicant|respondent|plaintiff|defendant|lessor|lessee|landlord|tenant|franchisor|franchisee|seller|purchaser)\b/i;
    var bestBySubject = {};
    for (var i = 0; i < blocks.length; i++) {
      var s = String(blocks[i] || '');
      for (var dI = 0; dI < DENIALS.length; dI++) {
        var re = DENIALS[dI].re;
        re.lastIndex = 0;
        var m;
        while ((m = re.exec(s)) !== null) {
          var subject = DENIALS[dI].subject;
          var quote = voSentenceAround(s, m[0]) || m[0];
          quote = quote.replace(/\s+/g, ' ').trim();
          if (quote.length > 220) quote = quote.slice(0, 217) + '...';
          // Only affirmative money movement answers a denial of performance.
          // Invoices, demands, shipments and receipt-of-notice are not payment.
          // Where the denial names a payee, an unknown or different payee cannot
          // contradict it: the recipient and subject must match the proposition.
          var denialPayee = voConductPayee(quote);
          var hits = [];
          for (var e = 0; e < events.length; e++) {
            if (!SUBJECT_KINDS[subject][events[e].kind]) continue;
            if (events[e].proves_payment !== true) continue;
            if (events[e].source_page === i + 1) continue;
            if (denialPayee && !voSameConductPayee(denialPayee, events[e].payee)) continue;
            hits.push(events[e]);
          }
          var n = hits.length;
          var span = 0;
          if (n) span = voConductSpanMonths(hits[0].date_key, hits[n - 1].date_key);
          if (n < 6 && span < 24) continue;
          var cand = { page: i + 1, quote: quote, subject: subject, hits: hits, count: n, span: span };
          var prev = bestBySubject[subject];
          if (!prev || n > prev.count || (n === prev.count && span > prev.span)) bestBySubject[subject] = cand;
        }
      }
    }
    var ORDER = ['rental', 'payment'];
    for (var o = 0; o < ORDER.length && findings.length < 4; o++) {
      var cand = bestBySubject[ORDER[o]];
      if (!cand) continue;
      var both = cand.count >= 6 && cand.span >= 24;
      var ev1 = cand.hits[0], evLast = cand.hits[cand.hits.length - 1];
      var pages = [], seenP = {};
      for (var h = 0; h < cand.hits.length; h++) {
        var pg = cand.hits[h].source_page;
        if (!seenP[pg]) { seenP[pg] = 1; pages.push(pg); }
      }
      pages.sort(function (x, y) { return x - y; });
      if (pages.length > 12) pages = pages.slice(0, 12);
      var roleM = ROLE_RE.exec(cand.quote);
      findings.push({
        type: 'CT59',
        severity: both ? 5 : 4,
        evidence: 'The record pleads that there was no such performance ("' + cand.quote + '", p. ' + cand.page + '), yet the record’s own conduct ledger — sealed with this bundle inside the findings JSON (SHA-512) — contains ' + cand.count + ' dated ' + cand.subject + ' events spanning ' + cand.span + ' months (p. ' + ev1.source_page + ': "' + ev1.snippet.slice(0, 120) + '"; p. ' + evLast.source_page + ': "' + evLast.snippet.slice(0, 120) + '"). A denial of any performance and a sustained dated record of that same performance cannot both stand. An unsealed ledger cannot found a finding; this ledger is sealed, and any tampering changes the fingerprint.',
        location: 'Page ' + cand.page + ' vs Pages ' + pages.join(', '),
        conduct_vs_pleading: {
          asserting_party: roleM ? roleM[0].toLowerCase() : null,
          proposition: cand.quote,
          proposition_page: cand.page,
          conduct_type: cand.subject,
          conduct_pages: pages,
          span_months: cand.span,
          event_count: cand.count,
          confidence: both ? 'HIGH' : 'MODERATE'
        }
      });
    }
    return findings;
  },

  D62_DETECT_BENEFIT_BURDEN_ASYMMETRY: function(textBlocks) {
    // CT60. Approbate and reprobate: a benefit is taken under an instrument
    // (occupation, trading, money kept) while the burden of the SAME
    // instrument is denied (no obligation to pay, not bound). The doctrine is
    // named as candidate law only — the engine records the asymmetry; whether
    // it bars the denial is for the court. Indicator, never a determination.
    var findings = [];
    var blocks = textBlocks || [];
    var GROUPS = [
      { g: 'lease',     re: /\b(?:lease|premises|rental|rent|occupation|possession)\b/i },
      { g: 'agreement', re: /\b(?:agreement|contract|terms)\b/i },
      { g: 'licence',   re: /\blicen[cs]e\b/i },
      { g: 'assets',    re: /\b(?:stock|assets?|goodwill|proceeds)\b/i }
    ];
    var INSTR = '(?:lease|premises|rental|rent|agreement|contract|licen[cs]e|deposit|stock|assets?|goodwill|proceeds)';
    // Possessive verbs near any instrument word, either order ("occupied the
    // premises", "the deposit was retained"). Accept/receive count only with
    // money in hand — "received the agreement" is post, not a benefit.
    // "Taken" is procedural as often as possessive ("issues ... taken to the
    // High Court"), so it cannot establish a benefit under an instrument.
    var VERB_POS = '(?:enjoy\\w*|retain\\w*|kept|collect\\w*|pocket\\w*|occup(?:y|ies|ied|ying)|possession\\s+of|trad(?:e|es|ed|ing)\\s+(?:from|at|under))';
    var MONEY = '(?:rental|rent|deposit|payment|proceeds|stock|assets?|goodwill)';
    // Only completed receipt counts as money in hand. "Will accept payment"
    // defines a payment method; it does not record a benefit received.
    var BENEFIT_RE = new RegExp('\\b' + VERB_POS + '\\b[^.;]{0,90}?\\b' + INSTR + '\\b|\\b' + INSTR + '\\b[^.;]{0,90}?\\b' + VERB_POS + '\\b|\\breceived\\b[^.;]{0,60}?\\b' + MONEY + '\\b', 'gi');
    // The burden denied must be an EXISTING payment/performance obligation.
    // Refusing to renew, extend or enter an agreement is not a denial of its
    // existing burden and cannot establish approbate-and-reprobate asymmetry.
    var DENIAL_RE = new RegExp('\\b(?:den(?:y|ies|ied|ying)|reject\\w+|repudiat\\w+|not\\s+(?:liable|bound|obliged|obligated|responsible)|no\\s+(?:obligation|liability|duty))\\b[^.;]{0,110}?\\b(?:pay\\w*|rental|rent|arrears|obligation\\w*|liabilit\\w+|debt|perform\\w*)\\b|\\brefus\\w+\\b[^.;]{0,110}?\\b(?:pay\\w*|rental|rent|arrears|obligation\\w*|liabilit\\w+|debt|perform\\w*)\\b|\\b(?:rental|rent|arrears|obligation\\w*|liabilit\\w+|debt)\\b[^.;]{0,60}?\\b(?:denied|refused|rejected|repudiated)\\b|\\brepudiat\\w+\\s+(?:the\\s+|this\\s+|that\\s+|its\\s+)?(?:existing\\s+|current\\s+)?(?:lease|agreement|contract|terms?)\\b', 'gi');
    var ROLE_RE = /\b(?:applicant|respondent|plaintiff|defendant|lessor|lessee|landlord|tenant|franchisor|franchisee|seller|purchaser)\b/i;
    var benefits = [], denials = [];
    var collect = function (list, re, pageText, pageNo) {
      re.lastIndex = 0;
      var m;
      while ((m = re.exec(pageText)) !== null) {
        // "Never repudiated the lease" and "did not repudiate the lease"
        // negate the denial; they do not establish one.
        if (list === denials && /\b(?:never|not)\s+$/.test(pageText.slice(Math.max(0, m.index - 16), m.index))) continue;
        var quote = voSentenceAround(pageText, m[0]) || m[0];
        quote = quote.replace(/\s+/g, ' ').trim();
        if (quote.length > 220) quote = quote.slice(0, 217) + '...';
        // The instrument is named by the SENTENCE, not by the matched span:
        // the lazy match stops at the first burden word ("denies any
        // obligation") while the instrument ("...under the lease") follows it.
        var group = null;
        for (var gI = 0; gI < GROUPS.length; gI++) {
          if (GROUPS[gI].re.test(quote)) { group = GROUPS[gI].g; break; }
        }
        if (!group) continue;
        list.push({ page: pageNo, quote: quote, group: group });
      }
    };
    for (var i = 0; i < blocks.length; i++) {
      var s = String(blocks[i] || '');
      collect(benefits, BENEFIT_RE, s, i + 1);
      collect(denials, DENIAL_RE, s, i + 1);
    }
    for (var g2 = 0; g2 < GROUPS.length && findings.length < 3; g2++) {
      var g = GROUPS[g2].g;
      var bs = [], ds = [];
      for (var bI = 0; bI < benefits.length; bI++) if (benefits[bI].group === g) bs.push(benefits[bI]);
      for (var dI2 = 0; dI2 < denials.length; dI2++) if (denials[dI2].group === g) ds.push(denials[dI2]);
      if (!bs.length || !ds.length) continue;
      var b0 = bs[0], d0 = ds[0];
      // The same sentence is one position, not an asymmetry.
      if (b0.page === d0.page && b0.quote === d0.quote) continue;
      var bps = [], dps = [], sp = {};
      var j;
      for (j = 0; j < bs.length && bps.length < 6; j++) if (!sp['b' + bs[j].page]) { sp['b' + bs[j].page] = 1; bps.push(bs[j].page); }
      for (j = 0; j < ds.length && dps.length < 6; j++) if (!sp['d' + ds[j].page]) { sp['d' + ds[j].page] = 1; dps.push(ds[j].page); }
      var roleM = ROLE_RE.exec(d0.quote) || ROLE_RE.exec(b0.quote);
      findings.push({
        type: 'CT60', severity: 3,
        evidence: 'The record takes a benefit under the ' + g + ' ("' + b0.quote + '", p. ' + b0.page + ') while denying the burden of the same instrument ("' + d0.quote + '", p. ' + d0.page + '). Taking the benefit of an instrument while rejecting its burden is the approbate-and-reprobate asymmetry — the doctrine is named as candidate law only: an indicator for legal review, never a determination.',
        location: b0.page === d0.page ? 'Page ' + b0.page : 'Page ' + b0.page + ' vs Page ' + d0.page,
        benefit_burden: {
          party: roleM ? roleM[0].toLowerCase() : null,
          benefit_pages: bps,
          burden_denial_pages: dps,
          instrument_reference: g,
          indicator: true
        }
      });
    }
    return findings;
  },

  D63_DETECT_HORNS_OF_DILEMMA: function(textBlocks) {
    // CT61. Horns of dilemma: a statutory mechanism operates only while a
    // relationship exists; the record invokes the mechanism while asserting
    // the relationship is dead — if the relationship lives the assertion
    // fails, if it is dead the mechanism has no subject, and either horn is
    // adverse to the party advancing both. v6.1 §1 merges CT56 into CT61: the
    // s 12B subtype below IS that merge (D10A stays exported for
    // compatibility but no longer runs in the pipeline — CT56 and CT61 never
    // both run). An indicator for legal review, never a determination.
    var findings = [];
    var blocks = textBlocks || [];
    var TRACK_G = /\b(?:section|s)\s*12b\b|\b12b\s+of\s+the\s+act\b/gi;
    var PART_G = /\bnominat\w*|appoint\w*\s+(?:an?\s+|the\s+)?arbitrator|prospective\s+arbitrators?\b/gi;
    var DEAD_G = /\blicen[cs]e\b[^.]{0,100}\b(?:terminat\w*|expir\w*|defunct|cancel\w*|laps\w*|inoperative|invalid|no\s+longer\s+(?:valid|operative)|not\s+valid)\b|\b(?:terminat\w*|expir\w*|defunct|cancelled|canceled|lapsed|inoperative|invalid|no\s+longer\s+(?:valid|operative))\b[^.]{0,100}\blicen[cs]e\b/gi;
    // "The licence was never cancelled" says the licence lives. The live scan of 30
    // December 2026 quoted those words as the assertion that it was dead.
    var DENIED = /\b(?:never|not|nor|neither|without|cannot|(?:is|was|were|has|had|have|did|does)n['\u2019]t)\b(?:\s+(?:been|be|yet|being|was|is|validly|lawfully|formally|ever)){0,3}\s*$/i;
    var DEAD_WORD = /\b(?:terminat\w*|expir\w*|defunct|cancel\w*|laps\w*|inoperative|invalid|no\s+longer\s+(?:valid|operative)|not\s+valid)\b/gi;
    // A status told as a fact ("expired"), not a noun ("a cancellation record").
    var TOLD = /^(?:terminated|expire[ds]|defunct|cancell?ed|lapse[ds]|inoperative|invalid|no\s+longer\s+\w+|not\s+valid)$/i;
    // The statuses a sentence about a licence denies ("never cancelled, lapsed or
    // terminated"), and those it states as a fact beside the denial ("never cancelled
    // but later expired"). A status both denied and stated is two records side by side.
    function statuses(s) {
      var w, out = { denied: [], told: [] }, deniedTo = -1;
      DEAD_WORD.lastIndex = 0;
      while ((w = DEAD_WORD.exec(s))) {
        var before = s.slice(Math.max(0, w.index - 160), w.index), to = w.index + w[0].length;
        var listed = deniedTo >= 0 && /^[\s,]*(?:(?:or|nor|and)\s+)?$/i.test(s.slice(deniedTo, w.index));
        if (listed || (DENIED.test(before) && /\blicen[cs]e\b[^.]*$/i.test(before))) { out.denied.push(w[0].slice(0, 4).toLowerCase()); deniedTo = to; }
        else if (TOLD.test(w[0])) out.told.push({ stem: w[0].slice(0, 4).toLowerCase(), at: w.index, to: to });
      }
      out.told = out.told.filter(function (t) { return out.denied.indexOf(t.stem) < 0; });
      return out;
    }
    function denies(s) { return statuses(s).denied.length > 0; }
    // Where a page asserts that a licence ended, or null. A sentence that only denies
    // it, or also denies it ("a cancellation record against the confirmation that the licence was never
    // cancelled") sets two records side by side and asserts neither. Beside such a
    // denial (alive), "the first licence" is another licence, not the counterparty's.
    var OTHER_LICENCE = /\b(?:first|second|third|other|earlier|previous|former|new)\s+(?:[a-z]+\s+)?licen[cs]e\b/i;
    function deadAt(s, alive) {
      var m;
      DEAD_G.lastIndex = 0;
      while ((m = DEAD_G.exec(s))) {
        // The next match may start inside this one ("never cancelled ... lapsed licence").
        DEAD_G.lastIndex = m.index + 1;
        var from = s.lastIndexOf('.', m.index) + 1, to = s.indexOf('.', m.index + m[0].length);
        var said = statuses(s.slice(from, to < 0 ? s.length : to)), at = m.index - from, upTo = at + m[0].length;
        if (said.denied.length && !said.told.some(function (t) { return t.at >= at && t.to <= upTo; })) continue;
        if ((alive && OTHER_LICENCE.test(s.slice(Math.max(0, m.index - 30), m.index + m[0].length)))) continue;
        return m;
      }
      return null;
    }
    function flags(s) {
      TRACK_G.lastIndex = 0; PART_G.lastIndex = 0;
      return { track: TRACK_G.test(s), part: PART_G.test(s), dead: !!deadAt(s), alive: denies(s) };
    }
    function quote(s, m) {
      if (!m) return '';
      var start = Math.max(0, m.index - 40), end = Math.min(s.length, m.index + m[0].length + 80);
      // Whole words only: "er of 4 May" is not what the page says.
      while (start > 0 && start < m.index && /\S/.test(s[start - 1])) start++;
      while (end < s.length && end > m.index + m[0].length && /\S/.test(s[end])) end--;
      var q = s.slice(start, end).replace(/\s+/g, ' ').trim();
      if (q.length > 160) q = q.slice(0, 157).replace(/\s+\S*$/, '') + '...';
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
        if (F[w2].dead && (!F[tp].alive || deadAt(String(blocks[w2] || ''), true))) { dp = w2; break; }
      }
      if (dp < 0) continue;
      var key = tp + ':' + dp;
      if (seen[key]) continue;
      seen[key] = 1;
      TRACK_G.lastIndex = 0;
      var q1 = quote(String(blocks[tp] || ''), TRACK_G.exec(String(blocks[tp] || '')));
      var q2 = quote(String(blocks[dp] || ''), deadAt(String(blocks[dp] || ''), F[tp].alive));
      findings.push({ type: 'CT61', severity: 3,
        evidence: 'The record invokes section 12B of the Petroleum Products Act 120 of 1977 — a mechanism that operates between licensed participants ("' + q1 + '", p. ' + (tp + 1) + ') — while asserting the counterparty\'s licence is terminated, expired or inoperative ("' + q2 + '", p. ' + (dp + 1) + '). If the licence lives, the licence-death assertion fails; if the licence is dead, the s 12B track has no subject: either horn is adverse to the party advancing both. An indicator for legal review, never a determination.',
        location: 'Page ' + (tp + 1) + ' vs Page ' + (dp + 1),
        horns: {
          statute: 'section 12B, Petroleum Products Act 120 of 1977',
          branch_a: 'the record staffs the statutory arbitration track (nominating arbitrators under s 12B)',
          branch_a_pages: [tp + 1],
          branch_b: 'the record asserts the counterparty\'s licence is terminated, expired or inoperative',
          branch_b_pages: [dp + 1]
        } });
      a = Math.max(a, Math.max(tp, dp));
    }
    return findings;
  },
