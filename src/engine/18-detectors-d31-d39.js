
  // D31-D37: Advanced detectors
  D31_DETECT_CAUSAL_IMPOSSIBILITY: function(textBlocks) {
    // The old check ran `before.*received.*sent` across the ENTIRE document as
    // one string — on a 353-page file those three words appear somewhere in
    // order almost by chance, and the resulting finding ("Possible causal
    // impossibility in event sequence", no quote, no page) was unverifiable
    // noise. Now the impossible ordering must occur INSIDE ONE SENTENCE, and
    // the finding quotes that sentence with its page — or stays silent.
    var findings = [];
    var causalPatterns = [
      /\breceived\b[^.!?]{0,120}\bbefore\b[^.!?]{0,120}\b(?:it\s+was\s+|being\s+|be(?:en)?\s+)?sent\b/i,
      /\breplied\b[^.!?]{0,120}\bbefore\b[^.!?]{0,120}\breceiv(?:ed|ing)\b/i,
      /\bdelivered\b[^.!?]{0,120}\bbefore\b[^.!?]{0,120}\b(?:it\s+was\s+|being\s+|be(?:en)?\s+)?dispatched\b/i
    ];
    for (var b = 0; b < textBlocks.length; b++) {
      var t = textBlocks[b] || '';
      for (var i = 0; i < causalPatterns.length; i++) {
        var m = causalPatterns[i].exec(t);
        if (m) {
          var quote = m[0].replace(/\s+/g, ' ').trim();
          if (quote.length > 220) quote = quote.substring(0, 220) + '…';
          findings.push({ type: 'CT05', severity: 3,
            evidence: 'A cause is stated after its effect within one sentence: "' + quote + '"',
            location: 'Page ' + (b + 1) });
          break; // one finding per page is enough; dedup caps the rest
        }
      }
    }
    return findings;
  },

  D32_DETECT_SIGNATURE_ANOMALY: function(textBlocks, unanchoredProcedures) {
    var findings = [];
    // A signature-METHOD anomaly means the document was executed by an unusual
    // mechanism -- a conformed "/s/" mark, a per-procurationem (p.p.) surrogate
    // signing, an "on behalf of" execution. It does NOT mean the phrase "power
    // of attorney" appears somewhere in the bundle: a power of attorney is a
    // legal INSTRUMENT, not a way of signing, and treating it as one (reported
    // at a fictional "Signature block") was a false positive that fired on any
    // correspondence that merely discussed a POA. "electronic/digital
    // signature" is dropped too -- it is the ordinary modern method, not an
    // anomaly. Each surviving hit is anchored to its real page with the quote.
    // "signed on behalf of" is how every company executes a contract — it is
    // dropped. A conformed "/s/" must stand alone: the annexure EB run matched
    // it inside "All Fue/s/Caltex" (an OCR reading of "Fuels/Caltex").
    var sigPatterns = ['/s/', 'signed per pro', 'per procurationem', 'signed by proxy'];
    for (var i = 0; i < textBlocks.length; i++) {
      var low = (textBlocks[i] || '').toLowerCase();
      for (var p = 0; p < sigPatterns.length; p++) {
        var pat = sigPatterns[p];
        var sre = new RegExp('(?:^|[^A-Za-z0-9])' + pat.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&') + '(?![A-Za-z0-9])');
        var sm = sre.exec(low);
        if (!sm) continue;
        var idx = sm.index + sm[0].length - pat.length;
        var quote = textBlocks[i].substring(Math.max(0, idx - 20), idx + pat.length + 20).replace(/\s+/g, ' ').trim();
        findings.push({ type: 'CT23', severity: 3,
          evidence: 'Non-standard signature method "' + pat + '": "' + quote + '"',
          location: 'Page ' + (i + 1) });
      }
    }
    // Missing-countersignature statements. When a party enforces or bills
    // under an agreement the record itself says was never fully executed, the
    // absence of the countersignature is the load-bearing fact — on the
    // AllFuels bundle the record said "uncountersigned" in terms and the
    // engine stayed silent. Cite-or-stay-silent discipline: this fires ONLY
    // on the document's own words stating a signature is absent, never on an
    // inferred blank line (OCR cannot prove a blank). Severity 4: reliance on
    // an unexecuted instrument is a serious integrity signal for counsel.
    var unsignedCues = ['uncountersigned', 'not countersigned', 'never countersigned',
      'never signed', 'remains unsigned', 'was not signed', 'has not been signed',
      'no signature from', 'without a countersignature', 'failed to countersign',
      'did not countersign', 'unsigned agreement', 'unsigned mou', 'unsigned lease',
      'unsigned contract'];
    // Enforcement/billing context near the missing-signature statement. The
    // finding NEVER asserts reliance as a fact (an unsigned draft "for
    // discussion only" is an ordinary document, and PD16 findings are stated
    // as fact) — the evidence text quotes only the record. Nearby enforcement
    // language raises the severity; without it this is a low note to verify.
    var VO_UNSIGNED_RELIANCE_RE = /\bdemand(?:s|ed)?\b|\binvoic(?:e[sd]?|ing)\b|\bbill(?:s|ed|ing)?\b|\bpayment\b|\bamount(?:s)? (?:due|owing)\b|\bowes?\b|\bowing\b|\benforc\w+\b|\bterminated? (?:under|pursuant)\b|\bclaim(?:s|ed)?\b/i;
    // ONE aggregated finding, not one per page. A bundle that carries its own
    // written analysis repeats "uncountersigned MOU" on page after page — the
    // AllFuels rerun produced 25 scattered CT23 rows that buried the fact
    // instead of stating it once. Every page stating the same absence is one
    // fact of the record: report it once, cite every page.
    var unsignedPages = [], unsignedQuote = null, unsignedCue = null, unsignedRelied = false, unsignedQuotePage = 0;
    for (var u = 0; u < textBlocks.length; u++) {
      var lowU = (textBlocks[u] || '').toLowerCase();
      for (var q = 0; q < unsignedCues.length; q++) {
        var at = lowU.indexOf(unsignedCues[q]);
        // "unsigned agreements" in the plural names a category of documents
        // ("a common scheme involving unsigned agreements", a party's own
        // submission), not one instrument's execution: only a specific
        // instrument counts.
        // A plural with a determiner or count before it ("the unsigned
        // agreements dated …", "both unsigned leases"), or a date or annexure
        // after it, names specific instruments and still counts.
        // A signature stated as missing inside a conditional is the writer's
        // hypothesis, not the record's statement: "If the files produce a
        // surrender document the incumbent never signed …" was sealed as an
        // unsigned agreement (evidence-bundle-3, p. 10).
        var voHypotheticalAt = function (lowText, pos) {
          // Only the clause the cue sits in is read: a conditional separated by
          // a semicolon or colon from an independent assertion does not make
          // that assertion hypothetical.
          var win = String(lowText || '').slice(Math.max(0, pos - 160), pos);
          var cut = Math.max(win.lastIndexOf('. '), win.lastIndexOf('? '), win.lastIndexOf('! '), win.lastIndexOf('\n'),
            win.lastIndexOf(';'), win.lastIndexOf(':'));
          if (cut !== -1) win = win.slice(cut + 1);
          return /\b(?:if|unless|whether|in\s+the\s+event|provided\s+that|assuming)\b/.test(win);
        };
        var voCategoryPlural = function (pos, cue) {
          if (!/^unsigned /.test(cue) || !/^s\b/.test(lowU.slice(pos + cue.length))) return false;
          var afterPlural = lowU.slice(pos + cue.length + 1, pos + cue.length + 80);
          var winAround = lowU.slice(Math.max(0, pos - 140), pos + cue.length + 140);
          // A narrative summary table or discovery schedule listing a category
          // of documents ("The unsigned MOUs / tenure instruments | Discovery
          // record | Annexures to earlier") is not a signature-mismatch finding.
          if (/^\s*\//.test(afterPlural)) return true;
          if (/\b(?:discovery\s+record|annexures?\s+to\s+earlier|content\s+request|summary\s+table|evidence\s+schedule|document\s+schedule|mirrors?\s+the|status\s+table)\b/.test(winAround)) return true;
          if (/\b(?:the|both|two|three|four|these|those|its|their|his|her|our|said|such)\s+$/.test(lowU.slice(Math.max(0, pos - 24), pos))) return false;
          if (/\b(?:dated|annexures?|marked|signed\s+on)\b/.test(lowU.slice(pos + cue.length + 1, pos + cue.length + 61))) return false;
          return true;
        };
        while (at !== -1 && (voCategoryPlural(at, unsignedCues[q]) || voHypotheticalAt(lowU, at) ||
            (Array.isArray(unanchoredProcedures) && unanchoredProcedures.some(function (observation) {
              if (observation && observation.re && typeof observation.page === 'number') {
                return observation.page === u + 1 && observation.index === at &&
                  observation.re.test(unsignedCues[q]);
              }
              if (!(observation instanceof RegExp) || !observation.test(unsignedCues[q])) return false;
              var exact = new RegExp(observation.source, observation.flags.replace(/[gy]/g, ''));
              var match;
              while ((match = exact.exec(lowU)) !== null) {
                if (match.index === at) return true;
                if (!match[0].length) exact.lastIndex++;
              }
              return false;
            })))) at = lowU.indexOf(unsignedCues[q], at + 1);
        if (at === -1) continue;
        unsignedPages.push(u + 1);
        if (!unsignedQuote) {
          unsignedCue = unsignedCues[q];
          // Snapped to whole words: a raw 60-character window began "nd Smith"
          // for "Desmond Smith" (Public Protector submission run).
          unsignedQuote = voSnapWindow(textBlocks[u], at - 60, at + unsignedCues[q].length + 60);
          unsignedQuotePage = u + 1;
        }
        var ctxWin = textBlocks[u].substring(Math.max(0, at - 200), at + unsignedCues[q].length + 200);
        if (VO_UNSIGNED_RELIANCE_RE.test(ctxWin)) unsignedRelied = true;
        break; // one count per page
      }
    }
    if (unsignedPages.length) {
      var upList = unsignedPages.length > 8
        ? unsignedPages.slice(0, 8).join(', ') + ' and ' + (unsignedPages.length - 8) + ' more'
        : unsignedPages.join(', ');
      findings.push({ type: 'CT23', severity: unsignedRelied ? 4 : 2,
        evidence: 'The record states a signature is missing ("' + unsignedCue + '"): "' + unsignedQuote + '"' +
          // The quote is from one page; the location lists every page.
          (unsignedPages.length > 1 ? ' (quoted from p. ' + unsignedQuotePage + ') — stated on ' + unsignedPages.length + ' pages (' + upList + ')' : '') +
          ' — verify execution against the signature pages of the original',
        location: 'Page ' + upList, pages: unsignedPages.slice() });
    }
    return findings;
  },

  D33_DETECT_IMAGE_MANIPULATION: function(textBlocks) {
    var findings = [];
    var fullText = textBlocks.join(' ').toLowerCase();
    // Only flag when a manipulation verb sits NEXT TO an actual image reference.
    // The old version flagged the bare word "compressed" anywhere -- including
    // the file name -- so a document a user had to compress to upload was
    // accused of "image manipulation". "compressed" is dropped entirely (file
    // compression is benign and ubiquitous); the rest must be near an image noun.
    var imageNoun = '(?:image|images|photo|photos|photograph|picture|screenshot|figure|exhibit|scan|jpeg|jpg|png)';
    var manipTerms = ['resized','cropped','filtered','retouched','photoshopped','edited image','doctored'];
    for (var i = 0; i < manipTerms.length; i++) {
      var term = manipTerms[i].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      var re = new RegExp('(?:' + imageNoun + '[^.]{0,40}' + term + '|' + term + '[^.]{0,40}' + imageNoun + ')');
      if (re.test(fullText)) {
        findings.push({ type: 'CT28', severity: 3,
          evidence: 'The record references "' + manipTerms[i] + '" beside an image; examine the image against its original',
          location: 'Image sections' });
      }
    }
    return findings;
  },

  D34_DETECT_CURRENCY_FRAUD: function(textBlocks) {
    var findings = [];
    var currencies = [];
    var currencyRe = /\b(R|ZAR|USD|\$|EUR|€|GBP|£)\s*[\d,.]+/g;
    for (var i = 0; i < textBlocks.length; i++) {
      var match;
      while ((match = currencyRe.exec(textBlocks[i])) !== null) {
        currencies.push(match[1]);
      }
    }
    var unique = {};
    for (var j = 0; j < currencies.length; j++) unique[currencies[j]] = true;
    var currList = Object.keys(unique);
    if (currList.length >= 2) {
      // Anchor to a financial document (invoice/receipt/statement structure),
      // never to the bundle at large: a cross-border record legitimately
      // holds several currencies, and an unanchored currency observation is
      // dropped by the anchor rule rather than sealed as a finding.
      var finPages = [];
      var finRe = /\b(?:tax\s+invoice|invoice\s*(?:no\.?|number|#)|receipt\s*(?:no\.?|number|#)|statement\s+of\s+account|amount\s+due|total\s+due|balance\s+due|remittance\s+advice)\b/i;
      for (var k = 0; k < textBlocks.length; k++) {
        if (finRe.test(String(textBlocks[k] || ''))) finPages.push(k + 1);
      }
      if (finPages.length) {
        findings.push({ type: 'CT16', severity: 3,
          evidence: 'Multiple currencies without conversion (' + currList.join(', ') + ') on financial document(s) at page(s) ' + finPages.join(', ') + '. Whether a conversion was required is for the record, not the engine.',
          location: 'Pages ' + finPages.join(', ') });
      }
    }
    return findings;
  },

  D35_DETECT_VERSION_ANOMALY: function(textBlocks) {
    var findings = [];
    // Require the full word "version"/"revision" -- the old pattern matched bare
    // "v" and "rev", so "v9" and "v3" anywhere (or in a file name) were read as
    // a version going backwards, which produced false anomalies.
    var versionRe = /\b(version|revision)\s*[:=.]?\s*(\d+\.?\d*)\b/gi;
    var versions = [];
    for (var i = 0; i < textBlocks.length; i++) {
      var match;
      while ((match = versionRe.exec(textBlocks[i])) !== null) {
        versions.push({ num: match[2], page: i });
      }
    }
    if (versions.length >= 2) {
      var first = parseFloat(versions[0].num);
      var last = parseFloat(versions[versions.length-1].num);
      if (last < first) {
        findings.push({ type: 'CT30', severity: 3,
          evidence: 'Version decreased from ' + versions[0].num + ' to ' + versions[versions.length-1].num,
          location: 'Document header/footer' });
      }
    }
    return findings;
  },

  D36_DETECT_SOURCE_FAILURE: function(textBlocks) {
    var findings = [];
    // The old guard — fullText.indexOf(match[2]) === match.index — compared
    // the source's first occurrence with the start of the WHOLE match (cue
    // phrase included), so it was almost never true and the detector was
    // silent. The intended test: a source is cited but never appears anywhere
    // else in the record — no heading, exhibit label or second reference — so
    // the citation cannot be followed up. One finding per distinct source.
    var fullText = textBlocks.join(' ').toLowerCase();
    var sourceRe = /\b(according to|as per|in accordance with|citing|referenced in)\s+["']?([^"'.]{5,50})["']?/gi;
    // A "source" for this detector is a document-like artefact — citing a
    // person or a fact is not a missing-source signal.
    var DOC_NOUN = /\b(agreement|contract|lease|report|statement|invoice|letter|annexure|exhibit|policy|record|affidavit|deed|certificate|valuation|assessment|notice|order)\b/i;
    var seen = {};
    for (var i = 0; i < textBlocks.length; i++) {
      var raw = String(textBlocks[i] || '');
      var match;
      sourceRe.lastIndex = 0;
      while ((match = sourceRe.exec(raw)) !== null) {
        var m2 = match[2].trim().replace(/\s+/g, ' ');
        var dn = DOC_NOUN.exec(m2);
        if (!dn) continue;
        // The source candidate ends at the document noun: "the lease
        // agreement", not the trailing clause the regex also captured.
        var src = m2.slice(0, dn.index + dn[0].length).trim();
        if (src.length < 8) continue;
        // Batch 6 (evidence-bundle-6 review): an internal self-reference —
        // "the terms of this Contract", "the provisions of this Contract" —
        // cites the document itself, not a missing external source. Two of
        // that run's four CT32 findings were exactly this boilerplate.
        if (/^(?:the\s+)?(?:terms|provisions|conditions|clauses?)\s+of\s+(?:this|the|that|said)\b/i.test(src)) continue;
        if (/\bthis\s+(?:agreement|contract|lease|document|affidavit|application|deed|notice|order)\b/i.test(src)) continue;
        var key = src.toLowerCase();
        if (seen[key]) continue;
        // Occurrences across the record. One occurrence = this citation only.
        var count = fullText.split(key).length - 1;
        if (count <= 1) {
          seen[key] = true;
          findings.push({ type: 'CT32', severity: 2,
            evidence: 'Source cited once and nowhere else in the record: "' + src + '"',
            location: 'Page ' + (i + 1) });
        }
      }
    }
    return findings;
  },

  // D38: Conditional-clause trap (Caltex Franchise Agreement cl. 3.2.3). A
  // termination/expiry rests on a clause whose precondition is that the party is
  // the LESSEE (not the owner) under a head lease, but the record shows that
  // party had become the OWNER. The clause's trigger never occurred. This is the
  // evidence the engine missed: the lease clause must be read against ownership.
  // Requires an ownership-ACQUISITION phrase (not just the word "owner", which a
  // franchise agreement uses generically in its definitions), so clean
  // agreements that merely define "lessee"/"owner" do not trip it.
  D38_DETECT_CONDITIONAL_CLAUSE_MISINVOKED: function(textBlocks) {
    var findings = [];
    var blocks = textBlocks || [];
    // Anchor to the PAGE + quote where each half sits, so the finding names a
    // real WHERE (page) instead of a pseudo-location the anchor rule demotes.
    // Matching is case-insensitive; the quote is taken from the original text.
    function pageOf(re) {
      for (var i = 0; i < blocks.length; i++) {
        var raw = String(blocks[i] || '');
        var m = re.exec(raw.toLowerCase());
        if (m) {
          var q = voSnapWindow(raw, m.index - 10, m.index + m[0].length + 40);
          return { page: i + 1, quote: q };
        }
      }
      return null;
    }
    // Which PARTY each half is about. Annexure EB sealed "the Franchisee is not
    // the owner of the Premises" (p.28) against "All Fuels … the Owner/Lessor of
    // the site" (p.112): two different parties, no trap. The party denied
    // ownership must be the party the record shows became owner — read as the
    // side (grantee: lessee/franchisee/tenant/licensee; grantor: lessor/
    // franchisor/landlord/licensor/owner) named just before each phrase. A half
    // that names no side stays compatible (the fixture's "Bright Idea Projects
    // … became the registered owner" names the company, not a role).
    var SIDE_RE = /\b(sub-?lessee|lessee|tenant|franchisee|licensee|occupier)\b|\b(sub-?lessor|lessor|landlord|franchisor|licensor|owner\s*\/\s*lessor)\b/gi;
    // The role word nearest the phrase names the side the phrase is about:
    // read back to the start of the phrase's own sentence (at most 300
    // characters — a recital runs long: "BRIGHT IDEA PROJECTS … (hereinafter
    // referred to as THE FRANCHISOR/OWNER) is: a duly appointed Branded
    // Marketer … AND the owner of the immovable property", where the role sat
    // 120 characters before "the owner"), the phrase itself, and 20 after.
    function sideNear(raw, idx, len) {
      var from = Math.max(0, idx - 300);
      var stop = raw.lastIndexOf('. ', idx);
      if (stop >= from) from = stop + 2;
      var w = raw.slice(from, Math.min(raw.length, idx + len + 20));
      var best = null, bestDist = Infinity, m;
      SIDE_RE.lastIndex = 0;
      while ((m = SIDE_RE.exec(w)) !== null) {
        var pos = from + m.index, dist = pos < idx ? idx - pos : pos - idx;
        if (dist < bestDist) { bestDist = dist; best = m[1] ? 'grantee' : 'grantor'; }
      }
      return best;
    }
    // The ownership half must be about the premises: "is the owner of certain
    // Intellectual Property" (evidence-bundle-4, p.16) is not the property the
    // lessee clause is about. The FIRST object the clause names decides, read
    // to the sentence end: "owns the premises, the equipment and the stock"
    // and "the owner of property on which the business was operated" (p.78)
    // are about immovable property; "the owner of all right, title and
    // interest in and to the Intellectual Property" is not, however far out
    // the words sit. OCR's "lntellectual | Property" reads as the same words
    // (column rules are dropped, l/1 for I accepted). A deed of transfer, a
    // title deed or a deeds-registry number names immovable property by itself.
    var OWNER_OBJECT_RE = /\b(?:premises|property|site|land|erf|erven|building|immovable|farm|stand|plot|portion|deed\s+of\s+transfer|title\s+deeds?|deeds\s+(?:registry|office)|t\d{3,6}\/(?:19|20)\d{2})\b/i;
    var OWNER_NOT_RE = /\b(?:[il1]nte[il1]{2}ectua[il1]\s+propert(?:y|ies)|trade\s*marks?|copyright|goodwill|shares?|equipment|vehicles?|goods|stock|brand|business(?!\s+premises))\b/i;
    function ownerObjectOk(phrase, tail) {
      var clause = (phrase + tail).replace(/[|*_]+/g, ' ').replace(/\s+/g, ' ');
      var stop = clause.search(/[.;!?]\s/);
      if (stop !== -1) clause = clause.slice(0, stop);
      var obj = OWNER_OBJECT_RE.exec(clause);
      if (!obj) return false;
      var not = OWNER_NOT_RE.exec(clause);
      return !(not && not.index <= obj.index);
    }
    function allPagesOf(re, objectCheck) {
      var out = [];
      for (var i = 0; i < blocks.length; i++) {
        var raw = String(blocks[i] || '');
        var lower = raw.toLowerCase();
        var g = new RegExp(re.source, 'g'), m;
        while ((m = g.exec(lower)) !== null) {
          // "is NOT the owner" is the lessee clause itself, not an ownership record.
          if (/\bnot\s+(?:the\s+)?$/.test(lower.slice(Math.max(0, m.index - 12), m.index))) continue;
          // A notification instruction ("address of the owner", "notify the
          // owner") refers to whoever owns the property; it records no acquisition.
          var genericOwner = /^(?:the\s+owner|registered\s+owner|is\s+(?:the\s+)?owner)$/.test(m[0]);
          if (objectCheck && genericOwner && /\b(?:address|notify|notification|notice|contact|details)\b[^.;:]{0,80}$/.test(lower.slice(Math.max(0, m.index - 100), m.index))) continue;
          // A condition is not a record: "In the event that the Franchisee is
          // the owner of the Premises and at any time during the Term …" is a
          // clause of the agreement providing for a case, not a statement
          // that the case occurred (Combine 06 April 2026, p. 327).
          if (objectCheck && /\b(?:if|in the event (?:that|of)|in the case (?:that|where|of)|should|whether|unless|provided that|on condition that|to the extent that)\b[^.;:]{0,80}$/.test(lower.slice(Math.max(0, m.index - 80), m.index))) continue;
          // "Where X owns the premises or holds them by lease" states an
          // alternative condition. A factual relative clause ("the premises,
          // where X is the owner") remains an ownership statement.
          if (objectCheck && /\bwhere\b[^.;:]{0,80}$/.test(lower.slice(Math.max(0, m.index - 80), m.index)) &&
              /\bor\b[^.;:]{0,100}\b(?:holds?|leases?|lessee|occup(?:y|ies|ied|ying))\b/.test(lower.slice(m.index + m[0].length, m.index + m[0].length + 120))) continue;
          if (objectCheck && !ownerObjectOk(m[0], lower.slice(m.index + m[0].length, m.index + m[0].length + 120))) continue;
          var q = voSnapWindow(raw, m.index - 10, m.index + m[0].length + 40);
          out.push({ page: i + 1, quote: q, side: sideNear(raw, m.index, m[0].length) });
          if (out.length > 200) return out;
        }
      }
      return out;
    }
    var lesseeHits = allPagesOf(/not the owner[^.]{0,60}lessee|lessee[^.]{0,60}head lease|head lease[^.]{0,80}(terminat|expir)/);
    // Generic "the owner" wording can record ownership in a narrative, but
    // notification and conditional uses are excluded by allPagesOf above.
    var ownerHits = allPagesOf(/became(\s+[a-z]+){0,4}\s+owner\b|is\s+(the\s+)?owner\b|registered\s+owner\b|the\s+owner\b|purchased the property|acquired the property|took transfer|bought the site|owns the (premises|property)|ownership of the premises/, true);
    // Whose ownership the half records. A half on the clause's own side
    // ("THE FRANCHISOR/OWNER … is the owner of the immovable property") pairs
    // with the clause wherever it sits in the record: the proof that the
    // clause's party owns the premises lives in another instrument (a deed,
    // a recital, a letter), never in the clause itself. A half with no side
    // word ("Caltex was also the owner of property on which the business was
    // operated") does not say which party it is about, so it pairs only
    // within the same stated document and the same passage of the record
    // (twenty pages); further away it is a note, not a finding — an MOU's
    // recital that somebody else owns another site is two instruments, not a
    // trap. Same-side pairs are preferred; a pair across two documents, or
    // one made where no document boundaries could be read and the halves sit
    // far apart, is one step down and tagged for the reader to verify.
    var VO_D38_NEAR = 20;
    var d38Segs = voDetectDocuments(blocks) || [];
    var d38DocOf = function (page) {
      for (var d = 0; d < d38Segs.length; d++) { if (page >= d38Segs[d].start && page <= d38Segs[d].end) return d; }
      return -1;
    };
    var d38SameDoc = function (a, b) { return !d38Segs.length || (d38DocOf(a) !== -1 && d38DocOf(a) === d38DocOf(b)); };
    // The termination language must sit on the lessee clause's own page or
    // the next (a clause split by a page break): in a 651-page contract
    // bundle some block always says "terminate", and a head-lease recital
    // with no termination consequence is not the trap. Tested per lessee hit,
    // so a recital that precedes the clause never shadows it.
    var VO_TERMINATION_RE = /(effluxion|deemed to have terminated|expires?|expiry|terminat)/;
    var invokesTerm = function (hit) {
      if (!hit) return false;
      return VO_TERMINATION_RE.test(String(blocks[hit.page - 1] || '').toLowerCase()) || VO_TERMINATION_RE.test(String(blocks[hit.page] || '').toLowerCase());
    };
    var lessee = null, owner = null, farHalf = null;
    for (var pass = 0; pass < 2 && !owner; pass++) {
      for (var lh = 0; lh < lesseeHits.length && !owner; lh++) {
        if (!invokesTerm(lesseeHits[lh])) continue;
        for (var oh = 0; oh < ownerHits.length; oh++) {
          var lSide = lesseeHits[lh].side, oSide = ownerHits[oh].side;
          // "the Owner/Lessor" names the grantor as owner: only a grantor-side
          // lessee clause can contradict it; a grantee-side clause is about
          // somebody else.
          if (lSide && oSide && lSide !== oSide) continue;
          var sameSide = !!(lSide && oSide);
          if (pass === 0) { if (!sameSide) continue; }
          else {
            if (sameSide || !d38SameDoc(lesseeHits[lh].page, ownerHits[oh].page)) continue;
            if (Math.abs(lesseeHits[lh].page - ownerHits[oh].page) > VO_D38_NEAR) {
              if (!farHalf) farHalf = { lessee: lesseeHits[lh], owner: ownerHits[oh] };
              continue;
            }
          }
          lessee = lesseeHits[lh]; owner = ownerHits[oh]; break;
        }
      }
    }
    var invokesTermination = invokesTerm(lessee);
    if (lessee && owner && invokesTermination) {
      var crossDoc = d38Segs.length > 0 && !d38SameDoc(lessee.page, owner.page);
      var farApart = !d38Segs.length && Math.abs(lessee.page - owner.page) > VO_D38_NEAR;
      findings.push({ type: 'CT44', severity: (crossDoc || farApart) ? 4 : 5,
        evidence: 'Termination/expiry rests on a lessee-only clause (party not the owner): "' + lessee.quote + '" — yet the record shows the party had become the owner of the premises: "' + owner.quote + '". The clause\'s precondition never occurred. Its legal characterisation is for the court.' +
          (crossDoc ? ' [the two halves sit in different documents of the record: verify that they concern the same party, the same premises and the same period]' :
           farApart ? ' [the record\'s document boundaries could not be read and the two halves sit ' + Math.abs(lessee.page - owner.page) + ' pages apart: verify that they concern the same party, the same premises and the same period]' : ''),
        location: (lessee.page === owner.page) ? 'Page ' + lessee.page : 'Page ' + lessee.page + ' vs Page ' + owner.page });
    } else if (!owner && farHalf && invokesTerm(farHalf.lessee)) {
      findings.push({ type: 'CT44', severity: 0, contextOnly: true,
        evidence: 'A lessee-only clause on page ' + farHalf.lessee.page + ' ("' + farHalf.lessee.quote + '") and a statement of ownership on page ' + farHalf.owner.page + ' ("' + farHalf.owner.quote + '") sit ' + Math.abs(farHalf.lessee.page - farHalf.owner.page) + ' pages apart, and the statement names no party role; whose ownership it records is not stated, so the two were not paired. Read both before relying on either.',
        location: 'Page ' + farHalf.lessee.page + ' vs Page ' + farHalf.owner.page });
    }
    return findings;
  },

  // D39: Goodwill / value of the business recognised or quantified in one place
  // but denied or said to have no compensable value in another. "You only take
  // away what exists": a forfeiture or clawback of goodwill is an admission it
  // exists. The denial must be goodwill/value-specific to avoid tripping on an
  // ordinary "no compensation for improvements on termination" clause.
  D39_DETECT_ASSET_VALUE_DENIAL: function(textBlocks) {
    var findings = [];
    var blocks = textBlocks || [];
    // Anchor to the PAGE + quote of each half (recognition, denial), so the
    // finding names a real WHERE instead of a pseudo-location the anchor rule
    // demotes. Case-insensitive match; quote from the original text.
    function pageOf(re, denial, exclude) {
      for (var i = 0; i < blocks.length; i++) {
        var raw = String(blocks[i] || '');
        var matches = new RegExp(re.source, 'gi'), m;
        while ((m = matches.exec(raw)) !== null) {
          var start = 0, end = raw.length, sep = /[!?](?:\s|$)|\.(?:\s|$)/g, boundary;
          while ((boundary = sep.exec(raw)) !== null) {
            if (boundary.index < m.index) start = boundary.index + 1;
            else { end = boundary.index + 1; break; }
          }
          var before = raw.slice(start, m.index), after = raw.slice(m.index + m[0].length, end);
          var straightOpening = before.lastIndexOf('"'), curlyOpening = before.lastIndexOf('“');
          var opening = Math.max(straightOpening, curlyOpening);
          var closing = after.indexOf(opening === curlyOpening && curlyOpening >= 0 ? '”' : '"');
          var quoted = opening !== -1 && closing !== -1 &&
            !/^[^"“”]{1,60}['’"]\s+means\b/i.test(raw.slice(start + opening + 1, m.index + m[0].length));
          var sentence = raw.slice(start, end);
          var citationPrefix = quoted && before.slice(0, opening);
          var citation = citationPrefix && /\b(?:clause|paragraph)\s+\d+(?:\.\d+)*(?:\s*\(\s*page\s+\d+\s*\))?\s*$/i.exec(citationPrefix);
          var citedDeclaration = citation && !/\b(?:if|why|whether|how|what|would|could|does|did|is|are|was|were|can|should|will|has|have|had|do|shall|may|might)\b/i.test(citationPrefix.slice(Math.max(0, citation.index - 80), citation.index)) &&
            !/\?/.test(raw.slice(start + opening + 1, m.index + m[0].length + closing));
          if ((/\?/.test(sentence) && !citedDeclaration) ||
              (denial && /\b(?:if|unless)\s*$/i.test(before)) ||
              (denial && /^\s*(?:if|unless)\b/i.test(before)) ||
              (denial && /^\s+(?:if|unless)\b/i.test(after)) ||
              (denial && /^\s*["“']?[^"”']+["”']?\s+means\b/i.test(sentence)) ||
              (exclude && exclude.page === i + 1 && exclude.sentenceStart === start)) {
            matches.lastIndex = m.index + 1;
            continue;
          }
          var q = quoted
            ? raw.slice(start + opening + 1, m.index + m[0].length + closing)
            : raw.slice(m.index, m.index + m[0].length);
          return { page: i + 1, quote: q.replace(/\s+/g, ' ').trim(), quoteStart: quoted ? start + opening + 1 : m.index, sentenceStart: start, narrative: quoted };
        }
      }
      return null;
    }
    function independent(a, b) { return a && b && (a.page !== b.page || a.sentenceStart !== b.sentenceStart); }
    function resolveQuotedInstrument(hit) {
      if (!hit || !hit.narrative) return hit;
      var source = String(blocks[hit.page - 1] || '');
      var at = hit.quoteStart;
      var pre = source.slice(Math.max(0, at - 100), at);
      var ref = /\b([a-z][a-z0-9'-]*(?:\s+[a-z][a-z0-9'-]*){0,5})\s+(mou|agreement|contract|memorandum|lease|instrument)\s+(?:clause|paragraph)\s+(\d+(?:\.\d+)*)\s*\(\s*page\s+(\d+)\s*\)\s*["“]?$/i.exec(pre);
      if (!ref || /^(?:the|this|that|an?|their|our|your|its)$/i.test(ref[1])) return hit;
      var candidates = [];
      var clause = new RegExp('\\b(?:clause|paragraph)\\s+' + ref[3].replace(/\./g, '\\.') + '(?!\\d|\\.\\d)', 'i');
      var quotedClause = new RegExp(hit.quote.split(/\s+/).map(function (word) {
        return word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      }).join('\\s+'), 'gi');
      var segments = voDetectDocuments(blocks);
      var kind = ref[2].toLowerCase();
      var kindPattern = kind === 'mou' || kind === 'memorandum' ? '(?:mou|memorandum)' : kind;
      var titlePattern = ref[1].split(/\s+/).map(function (word) {
        return word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      }).join('\\s+') + '\\s+' + kindPattern;
      for (var i = 0; i < blocks.length; i++) {
        if (i + 1 === hit.page) continue;
        var target = String(blocks[i] || '');
        var sourceHeading = new RegExp('^\\s*' + titlePattern + '\\b', 'i').test(voInstrumentHeading(target));
        var statedPage = /\b(?:page|pg)\s*(\d+)\s*(?:of|\/)\s*\d+\b/gi, pageMatch, statedPageMatches = false;
        while (sourceHeading && (pageMatch = statedPage.exec(target)) !== null) {
          if (Number(pageMatch[1]) === Number(ref[4])) { statedPageMatches = true; break; }
        }
        var segmentMatches = false;
        for (var d = 0; !segmentMatches && ref[1] && d < segments.length; d++) {
          var seg = segments[d];
          if (i + 1 < seg.start || i + 1 > seg.end || i + 2 - seg.start !== Number(ref[4])) continue;
          var title = voInstrumentHeading(blocks[seg.start - 1]);
          segmentMatches = new RegExp('^\\s*' + titlePattern + '\\b', 'i').test(title);
        }
        var sourceStrength = statedPageMatches ? 2 : (segmentMatches ? 1 : 0);
        if (!sourceStrength) continue;
        var clauseMarker = /\b(?:clause|paragraph)\s+\d+(?:\.\d+)*/gi, clauseMatch, found;
        quotedClause.lastIndex = 0;
        while ((found = quotedClause.exec(target)) !== null) {
          var nearestClause = '';
          clauseMarker.lastIndex = 0;
          while ((clauseMatch = clauseMarker.exec(target)) !== null && clauseMatch.index < found.index) nearestClause = clauseMatch[0];
          if (!clause.test(nearestClause)) continue;
          var existing = null;
          for (var ec = 0; ec < candidates.length; ec++) if (candidates[ec].page === i + 1) existing = candidates[ec];
          if (!existing || sourceStrength > existing.strength) {
            if (existing) candidates.splice(candidates.indexOf(existing), 1);
            candidates.push({ page: i + 1, quote: found[0].replace(/\s+/g, ' ').trim(),
              sentenceStart: found.index, narrative: false, strength: sourceStrength });
          }
          break;
        }
      }
      if (candidates.length) {
        var strongest = candidates.reduce(function (max, candidate) { return Math.max(max, candidate.strength); }, 0);
        var best = candidates.filter(function (candidate) { return candidate.strength === strongest; });
        if (best.length === 1) return best[0];
      }
      return hit;
    }
    var loc = function (a, c) { return a.page === c.page ? 'Page ' + a.page : 'Page ' + a.page + ' vs Page ' + c.page; };
    // Path A — explicit goodwill recognised then denied. "forfeit" counts as
    // recognition (nothing to forfeit unless the asset exists); the denial may
    // be phrased negation-before ("held no compensable goodwill") or -after.
    function recognition(exclude) {
      return pageOf(/(goodwill|value of the business)[^.]{0,120}(clawback|inure|percentage|value|means|quantif|recognis|forfeit)/, false, exclude) ||
        pageOf(/(clawback|percentage of the value)[^.]{0,80}(goodwill|value of the business)/, false, exclude);
    }
    var recog = recognition();
    // "Goodwill: N/A" in a schedule is a denial in table form — the AllFuels
    // franchise agreement declares goodwill N/A on one page while defining it
    // as a quantifiable asset on another.
    var denyPattern = /goodwill[^.]{0,40}(no|not)[^.]{0,20}(compensable|value)|no compensable value|goodwill has no value|(goodwill|value of the business)[^.]{0,40}(no value|not compensable)|(no|not|without)\s+(any\s+)?compensable\s+goodwill|goodwill\s+(is|was)\s+(valueless|worthless)|goodwill\s*[:\-]?\s*n\s*\/\s*a\b|goodwill\s*[:\-]\s*n\/?a\b/;
    var denies = pageOf(denyPattern, true, recog);
    if (!denies && recog) {
      var firstDenial = pageOf(denyPattern, true);
      var laterRecognition = firstDenial && recognition(firstDenial);
      if (laterRecognition) { recog = laterRecognition; denies = firstDenial; }
    }
    if (independent(recog, denies)) {
      findings.push({ type: 'CT45', severity: 3,
        evidence: 'Goodwill / value of the business is recognised: "' + recog.quote + '" — yet denied or said to have no compensable value: "' + denies.quote + '". The forfeiture/clawback is itself an admission the asset exists. Its legal characterisation is for the court.',
        location: loc(recog, denies) });
    }
    // Path A2 — "Goodwill: N/A" declared in a schedule while the SAME
    // agreement defines goodwill as a quantifiable asset. pageOf() returns
    // only the first match, so when a bundle's commentary already supplies a
    // recognition/denial pair (AllFuels p.2/3), the schedule-level N/A pair
    // deeper in the agreement (p.89 vs p.104) went unreported. A distinct
    // page-pair is a distinct fact of the record.
    var defRecog = pageOf(/goodwill[^.]{0,80}means[^.]{0,120}(quantifiable|asset|reputation)/);
    var naDeny = pageOf(/goodwill\s*[:\-]?\s*n\s*\/\s*a\b|goodwill\s*[:\-]\s*n\/?a\b/, true, defRecog);
    if (independent(naDeny, defRecog) &&
        !(recog && denies && recog.page === defRecog.page && denies.page === naDeny.page)) {
      findings.push({ type: 'CT45', severity: 3,
        evidence: 'A schedule states "Goodwill: N/A": "' + naDeny.quote + '" — while the agreement itself defines goodwill as an asset: "' + defRecog.quote + '". The definition and the N/A declaration cannot both hold. Its legal characterisation is for the court.',
        location: loc(defRecog, naDeny) });
    }
    // A no-compensation clause for structural improvements beside a right to
    // buy the property at market value allocates contractual risk; it does not
    // recognise and then deny the same asset. It is not a CT45 contradiction.
    // Both halves must belong to one agreement: one stated document, or —
    // where no boundaries can be read — one passage of the record (twenty
    // pages, as D38). A no-compensation clause on p. 246 and a purchase
    // right on p. 422 of a 684-page bundle were sealed as one trap
    // (Combine 06 April 2026).
    var d39Segs = voDetectDocuments(blocks) || [];
    var d39Key = voDocKeyOf(d39Segs, blocks.length);
    var d39OneAgreement = function (a, c) {
      if (a.page === c.page || !d39Segs.length) return true; // a file that states no boundaries is one document (as D03, D30)
      var ka = d39Key(a.page - 1), kc = d39Key(c.page - 1);
      if (ka !== kc) return false;
      return ka.charAt(0) === 'd' || Math.abs(a.page - c.page) <= 20;
    };
    // Path C — goodwill priced after extinction or beyond the agreement term.
    // A sale confined to the remaining term before expiry is compatible with
    // goodwill ending at expiry (368-page scan review, 14 Nov 2026, paras 261
    // vs 274), so it is expressly excluded. Both halves must sit in one stated
    // document, so two different parties' affidavits are not fused.
    var extinct = pageOf(/goodwill[^.]{0,100}(terminates?|ceases?|extinguish(?:es|ed)?|dies\b)[^.]{0,80}(never|remain|survive|exist)|goodwill[^.]{0,100}can\s+never[^.]{0,60}(remain|survive|exist|argued)/, true);
    var priced = pageOf(/(?:sell|sale of|sold)[^.]{0,100}(?:tenure|franchise|business)[^.]{0,90}\br\s?\d|would not recover (?:his|the|their|its) investment/, false, extinct);
    // A sale before expiry — including a sale of the remaining term — is
    // compatible with goodwill ending at expiry. Require the pricing passage
    // itself to place the sale after extinction or beyond the term.
    var remainingTerm = pageOf(/(?:remaining|balance of the)\s+(?:six\s+months|\d+\s+(?:days?|months?|years?)|term|tenure)|six\s+months\s+remaining|months\s+remaining\s+in\s+the\s+(?:franchise\s+)?agreement/);
    var postExtinction = pageOf(/(?:after|following|once)[^.]{0,80}(?:agreement|franchise|tenure|term)[^.]{0,40}(?:expir\w*|terminat\w*)|(?:sell|sale of|sold)[^.]{0,120}(?:expired|terminated)/);
    if (independent(extinct, priced) && postExtinction && postExtinction.page === priced.page && !(remainingTerm && remainingTerm.page === priced.page) && d39OneAgreement(extinct, priced)) {
      findings.push({ type: 'CT45', severity: 3,
        evidence: 'Goodwill is said to die with the agreement: "' + extinct.quote + '" — yet the same record prices that goodwill after extinction or beyond the remaining term: "' + priced.quote + '". Those propositions cannot both stand; a sale confined to the remaining term is not this finding. Its legal characterisation is for the court.',
        location: loc(extinct, priced) });
    }
    // Path D — defined as asset, barred absolutely. The master bundle holds
    // the franchisor's own franchise agreement defining goodwill as "a
    // quantifiable asset ... calculated as part of its value when it is sold"
    // (cl. 1.1.50) while its MOU (cl. 7, 11 Dec 2018) states the operator
    // "shall not be entitled to goodwill under any circumstances". The two
    // halves sit in DIFFERENT instruments by the SAME party, so the
    // one-agreement guard does not apply; both phrases are distinctive
    // enough that they never appear in ordinary prose.
    var defAsset = pageOf(/goodwill[^.]{0,40}means[^.]{0,200}quantifiable\s+asset/);
    var barred = pageOf(/shall\s+not\s+be\s+entitled\s+to\s+(?:any\s+)?goodwill[^.]{0,80}(under\s+any\s+circumstances?|in\s+any\s+circumstances?|whatsoever)/, true, defAsset);
    barred = resolveQuotedInstrument(barred);
    if (independent(defAsset, barred)) {
      findings.push({ type: 'CT45', severity: 3,
        evidence: 'Goodwill is defined as a quantifiable asset: "' + defAsset.quote + '" — yet the record bars entitlement to it: "' + barred.quote + '".' + (barred.narrative ? ' The latter clause is quoted in narrative; its original instrument was not resolved.' : '') + ' Its legal characterisation is for the court.',
        location: loc(defAsset, barred) });
    }
    return findings;
  },
