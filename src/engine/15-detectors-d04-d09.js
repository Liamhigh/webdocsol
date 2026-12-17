
  D04_DETECT_TEMPORAL_IMPOSSIBILITY: function(textBlocks) {
    var findings = [];
    var fullText = textBlocks.join(' ').toLowerCase();
    // A temporal conflict requires the two opposing markers to describe the SAME
    // event, so they must sit close together (one clause/sentence). The old
    // version flagged the pair if each word merely appeared SOMEWHERE in the
    // document -- on a long legal bundle "preceding"/"following" and
    // "earlier"/"later" are ordinary relational words that co-occur by default,
    // so it fired on essentially every multi-page file (a confirmed false
    // positive on the 148-page scanned bundle). The bare relational pairs are
    // dropped entirely (no forensic signal); the phrase pairs are kept but only
    // when they appear within a short window of each other.
    var PROXIMITY = 140;
    var impossibleSequences = [
      ['before the incident','after the incident'],
      ['prior to','subsequent to']
    ];
    for (var i = 0; i < impossibleSequences.length; i++) {
      var a = impossibleSequences[i][0], b = impossibleSequences[i][1];
      var near = false, from = 0, ai;
      while ((ai = fullText.indexOf(a, from)) !== -1) {
        // b within PROXIMITY chars on either side of this occurrence of a.
        var windowStart = Math.max(0, ai - PROXIMITY);
        var windowEnd = ai + a.length + PROXIMITY;
        if (fullText.substring(windowStart, windowEnd).indexOf(b) !== -1) { near = true; break; }
        from = ai + a.length;
      }
      if (near) {
        findings.push({ type: 'CT04', severity: 3,
          evidence: 'Temporal language conflict: "' + a + '" and "' + b + '" describe the same event',
          location: 'Full document' });
      }
    }

    // Billing after a stated expiry. On the AllFuels bundle, rent was invoiced
    // in March 2026 under a lease the record says expired 31 July 2024 — the
    // engine reported the amounts but missed the sequence, which is the
    // load-bearing fact. Deterministic: a date labelled as a lease/agreement
    // expiry or termination, and an invoice/statement dated LATER, both quoted
    // and anchored. Month-name and ISO dates only (numeric DD/MM vs MM/DD is
    // ambiguous — same discipline as D03). The latest stated expiry is the
    // baseline, so a renewed agreement whose expiry postdates the invoices
    // never fires; whether the invoice belongs to the expired instrument is
    // for the reviewer — the finding says exactly that.
    var VO_EXP_LABEL = /\b(?:lease|agreement|contract|licen[cs]e|franchise)\s+(?:(?:shall\s+)?(?:expire[sd]?|terminate[sd]?)(?:\s+on)?|expiry\s+date|expiration\s+date|termination\s+date)\b[:\s]*|\b(?:expiry|expiration|termination)\s+date\s+of\s+the\s+(?:lease|agreement|contract)\b[:\s]*/gi;
    // On a real invoice page "TAX INVOICE" is a heading and "Date:" sits in
    // the details block below it — the adjacency-only pattern never matched,
    // so the AllFuels p.334 invoice was invisible to this check across two
    // runs. The bridged alternative requires the strong "tax invoice" heading
    // (bare "invoice" bridges too easily in prose) and an explicit Date label
    // within 120 chars.
    var VO_INV_LABEL = /\b(?:tax\s+invoice|invoice|statement)\s+(?:date[d]?|issued)(?:\s+on)?\b[:\s]*|\btax\s+invoice\b[^]{0,120}?\bdate\s*[:\-]\s*|\binvoiced\s+on\b[:\s]*/gi;
    // Month-name, ISO, and numeric DD/MM/YYYY dates. A numeric date is
    // ambiguous (01/03/2026 is 1 March or 3 January), so it carries BOTH
    // readings as a range [keyMin, keyMax]; the comparison below only fires
    // when it holds under EVERY reading — the invoice on the AllFuels bundle
    // was dated "01/03/2026" and was invisible to the month-name-only check,
    // even though both readings put it two years past the stated expiry.
    var VO_TL_DATE = /\b(?:(\d{1,2})\s+([A-Za-z]{3,9})\.?,?\s+(\d{4})|([A-Za-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})|(\d{4})-(\d{2})-(\d{2})|(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4}))\b/;
    var VO_TL_MONTHS = { jan:1, feb:2, mar:3, apr:4, may:5, jun:6, jul:7, aug:8, sep:9, oct:10, nov:11, dec:12 };
    function voTlKey(y, mo, d) { return y * 10000 + mo * 100 + d; }
    function voTlDate(m) {
      var day, mon, year;
      if (m[1]) { day = +m[1]; mon = VO_TL_MONTHS[m[2].slice(0, 3).toLowerCase()]; year = +m[3]; }
      else if (m[4]) { mon = VO_TL_MONTHS[m[4].slice(0, 3).toLowerCase()]; day = +m[5]; year = +m[6]; }
      else if (m[7]) { year = +m[7]; mon = +m[8]; day = +m[9]; }
      else {
        // Numeric: keep every valid reading (DD/MM and MM/DD).
        var a = +m[10], b = +m[11], yr = +m[12];
        var keys = [];
        if (b >= 1 && b <= 12 && a >= 1 && a <= 31) keys.push(voTlKey(yr, b, a)); // DD/MM
        if (a >= 1 && a <= 12 && b >= 1 && b <= 31) keys.push(voTlKey(yr, a, b)); // MM/DD
        if (!keys.length) return null;
        return { keyMin: Math.min.apply(null, keys), keyMax: Math.max.apply(null, keys), raw: m[0] };
      }
      if (!mon || mon < 1 || mon > 12 || day < 1 || day > 31) return null;
      var k = voTlKey(year, mon, day);
      return { keyMin: k, keyMax: k, raw: m[0] };
    }
    // Same window discipline as D02/D03: a label's date must lie strictly
    // BEFORE the next label of either kind. A fixed lookahead let an expiry
    // label with no date of its own ("Lease expiry date: see schedule.
    // Invoice date: 31 July 2024") borrow the next field's date and
    // manufacture an expiry the record never states.
    function voTlCollect(blocks) {
      var exp = [], inv = [];
      for (var b = 0; b < blocks.length; b++) {
        var block = blocks[b] || '';
        var marks = [], lm;
        VO_EXP_LABEL.lastIndex = 0;
        while ((lm = VO_EXP_LABEL.exec(block)) !== null) marks.push({ kind: 'exp', start: lm.index, end: lm.index + lm[0].length });
        VO_INV_LABEL.lastIndex = 0;
        while ((lm = VO_INV_LABEL.exec(block)) !== null) marks.push({ kind: 'inv', start: lm.index, end: lm.index + lm[0].length });
        marks.sort(function (x, y) { return x.start - y.start; });
        for (var k = 0; k < marks.length; k++) {
          var from = marks[k].end;
          var boundary = k + 1 < marks.length ? marks[k + 1].start : block.length;
          var to = Math.min(boundary, from + 50);
          if (to <= from) continue;
          var dm = block.slice(from, to).match(VO_TL_DATE);
          if (!dm) continue;
          var nd = voTlDate(dm);
          if (!nd) continue;
          var quote = block.slice(marks[k].start, from + dm.index + dm[0].length).replace(/\s+/g, ' ').trim();
          (marks[k].kind === 'exp' ? exp : inv).push({ keyMin: nd.keyMin, keyMax: nd.keyMax, raw: nd.raw, page: b, quote: quote });
        }
      }
      return { expiries: exp, invoices: inv };
    }
    var _tl = voTlCollect(textBlocks);
    var expiries = _tl.expiries;
    var invoices = _tl.invoices;
    // The invoice must be billing under THE EXPIRED INSTRUMENT, not merely a
    // later date somewhere in the bundle. Annexure EB sealed "agreement expired
    // 28 Feb 2018" (p.326) against an invoice of 2025 (p.412) from a different
    // exhibit. Two deterministic links are required where the record offers
    // them: the pages lie in the same document when the bundle states its own
    // document boundaries (voDetectDocuments), and the company names printed
    // on the two pages overlap when both pages print any. A page that names no
    // company cannot be excluded on that ground; the finding still tells the
    // reader to verify the instrument.
    var tlSegs = voDetectDocuments(textBlocks) || [];
    var tlDocOf = voDocKeyOf(tlSegs, textBlocks.length);
    var TL_COMPANY_RE = /\b([A-Z][A-Za-z&'.-]*(?:\s+[A-Z0-9][A-Za-z0-9&'.-]*){0,4})\s+(?:\(Pty\)\s*Ltd|Pty\s*Ltd|\(Proprietary\)\s*Limited|Limited|Ltd|CC|Inc\.?|Incorporated|LLC|PLC)\b/g;
    var tlCompanies = function (pageIdx) {
      var out = {}, any = false, m2, txt = String(textBlocks[pageIdx] || '');
      TL_COMPANY_RE.lastIndex = 0;
      while ((m2 = TL_COMPANY_RE.exec(txt)) !== null) {
        var k = m2[1].toLowerCase().replace(/[^a-z0-9]/g, '');
        if (k.length >= 4) { out[k] = true; any = true; }
      }
      return any ? out : null;
    };
    var tlLinked = function (a, b) {
      if (a.page === b.page) return true;
      if (tlSegs.length && tlDocOf(a.page) !== tlDocOf(b.page)) return false;
      var ca = tlCompanies(a.page), cb = tlCompanies(b.page);
      // Pages no stated document covers (a run of unnumbered pages in a
      // bundle) are linked only by a positive mark — a company both pages
      // name — never by default: "lease expires – never renewed 11 Dec 2018"
      // in a page of notes and an invoice 48 pages away were sealed as
      // "billing after the stated expiry" (Combine 06 April 2026, p. 97 vs
      // p. 49).
      // Adjacent pages of one unnumbered run (within five) are one schedule.
      if (tlSegs.length && tlDocOf(a.page).charAt(0) === 'u' && Math.abs(a.page - b.page) > 5 && (!ca || !cb)) return false;
      if (!ca || !cb) return true;
      for (var k in ca) { if (cb[k]) return true; }
      return false;
    };
    if (expiries.length && invoices.length) {
      // Conservative under ambiguity: the baseline expiry is the LATEST
      // reading of any stated expiry, and an invoice counts as late only when
      // its EARLIEST reading is still after that — so no ambiguous numeric
      // date can ever manufacture the finding.
      var lastExp = expiries[0];
      for (var e2 = 1; e2 < expiries.length; e2++) if (expiries[e2].keyMax > lastExp.keyMax) lastExp = expiries[e2];
      var late = invoices.filter(function (iv) { return iv.keyMin > lastExp.keyMax && tlLinked(lastExp, iv); });
      // Dedupe repeated identical invoice dates; cap the citation list.
      var seenIv = {}, cited = [];
      for (var v2 = 0; v2 < late.length; v2++) {
        if (seenIv[late[v2].keyMin]) continue;
        seenIv[late[v2].keyMin] = true;
        cited.push(late[v2]);
      }
      if (cited.length) {
        var ivDesc = cited.slice(0, 3).map(function (iv) { return iv.raw + ' (p.' + (iv.page + 1) + ')'; }).join(', ');
        findings.push({ type: 'CT04', severity: 4,
          evidence: 'Billing after the stated expiry: the record states an expiry/termination — "' + lastExp.quote + '" (p.' + (lastExp.page + 1) + ') — yet ' + (cited.length === 1 ? 'an invoice is' : cited.length + ' invoices are') + ' dated after it: ' + ivDesc + '. Verify the invoice(s) relate to the expired instrument and on what authority the billing continued',
          location: 'Page ' + (lastExp.page + 1) + ' vs Page ' + cited.slice(0, 3).map(function (iv) { return iv.page + 1; }).join(', ') });
      }
    }
    return findings;
  },

  D05_DETECT_LOGICAL_IMPOSSIBILITY: function(textBlocks) {
    var findings = [];
    // One flat phrase list. The old nested pairs were only ever read at index
    // [0], so "registered and dissolved" and "appointed and removed" were
    // unreachable. Each phrase must occur WITHIN one sentence — a state pair
    // split across sentences is narrative, not an impossible state.
    var impossibleStates = [
      'active and deregistered',
      'registered and dissolved',
      'solvent and insolvent',
      'employed and terminated',
      'appointed and removed'
    ];
    var seen = {};
    for (var i = 0; i < textBlocks.length; i++) {
      var sentences = String(textBlocks[i] || '').toLowerCase().split(/[.!?;]+/);
      for (var s = 0; s < sentences.length; s++) {
        for (var p = 0; p < impossibleStates.length; p++) {
          if (seen[impossibleStates[p]]) continue;
          if (sentences[s].indexOf(impossibleStates[p]) !== -1) {
            seen[impossibleStates[p]] = true;
            findings.push({ type: 'CT06', severity: 5,
              evidence: 'Logically impossible state: "' + impossibleStates[p] + '"',
              location: 'Page ' + (i + 1) });
          }
        }
      }
    }
    return findings;
  },

  // D06-D10: Identity detectors
  D06_DETECT_IDENTITY_CONFLICT: function(textBlocks) {
    var findings = [];
    var idPatterns = [
      /\b\d{6}\s?\d{4}\s?\d{2}\s?\d\b/g,        // SA ID: 13 digits (YYMMDD SSSS C A Z), spaces tolerated
      /\b[A-Z]{2}\d{7,10}\b/g,                    // Passport patterns
      /\b[A-Z]{1,2}\d{6,8}[A-Z]?\b/g              // Generic ID
    ];
    // Context, not shape alone. The old 13-digit pattern was one digit short
    // (it matched 12) and the letter+digits pattern matched Rand amounts: the
    // annexure EB run reported "R103509, R129749, R2489726, R2653184" — lease
    // rentals — as "identity-shaped numbers". A currency prefix is never an
    // identity, a 13-digit value must start with a plausible YYMMDD, and a
    // lettered code counts only when the record labels it (ID, identity,
    // passport) within the same passage.
    var ID_CUE = /\b(?:id|i\.d\.|identity|identification|passport|id no\.?|id number|identity number)\b/i;
    var CURRENCY_PREFIX = /^(?:R|ZAR|N|P|K|USD|GBP|EUR|AED|Rs)$/;
    // Classify the identifier TYPE before comparing. The Louw v Naidoo run
    // (evidence-bundle-6-docs) fused one man's SA ID, a DFFE fishing-right
    // number and a second man's SA ID into "4 different identity numbers
    // attributed to one labelled subject": the right number LF210223 is not an
    // identity number at all, and "4805175068087" / "480517 5068 08 7" are the
    // SAME ID typed solid and spaced. A finding only fires within ONE identifier
    // type ('said' = 13-digit SA ID led by a plausible YYMMDD; 'alpha' = a
    // labelled passport/lettered code). Fishing/sardine rights (LF…, KSBS…),
    // vessel registrations (DTD…) and company registrations (NNNN/NNNNNN/NN,
    // CK…) are other kinds of number and never an identity. The canonical form
    // (digits only for 'said') is what dedupes the spaced/solid pair.
    var idCanon = function (value) { return value.replace(/\s+/g, '').toUpperCase(); };
    // A letter-prefixed code is only EXCLUDED as a right/vessel/company number
    // when the surrounding text labels it one; otherwise a labelled passport or
    // identity code that happens to share a reserved prefix (an "LF…"/"CK…"
    // passport) is still classified. The 13-digit SA-ID and the
    // NNNN/NNNNNN/NN company shapes are unambiguous and need no cue.
    var RIGHT_CUE = /\b(?:right|permit|licen[cs]e|quota|fishing|linefish|sardine|seine|zone)\b/i;
    var VESSEL_CUE = /\b(?:vessel|boat|ski-?boat|craft|hull|samsa|dinghy|registration of)\b/i;
    var COMPANY_CUE = /\b(?:cc|close corp|\(pty\)|company reg|cipc|enterprise|holdings)\b/i;
    var idClass = function (value, around) {
      var cx = String(around || '');
      var v = value.replace(/\s+/g, '');
      if (/^\d{13}$/.test(v)) {
        var mm = +v.slice(2, 4), dd = +v.slice(4, 6);
        return (mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31) ? 'said' : null;
      }
      if (/^\d{4}\/\d{6}\/\d{2}$/.test(v)) return null;            // company registration (unambiguous shape)
      if (/^(?:LF|KSBS)\d/i.test(v) && RIGHT_CUE.test(cx)) return null;   // fishing / sardine-beach-seine right
      if (/^DTD\d+[A-Z]?$/i.test(v) && VESSEL_CUE.test(cx)) return null;  // vessel registration
      if (/^CK\d/i.test(v) && COMPANY_CUE.test(cx)) return null;          // close-corporation registration
      if (/^[A-Z]{1,2}\d{6,10}[A-Z]?$/.test(v)) return 'alpha';    // labelled passport / lettered identity code
      return null;
    };
    // Whose identity? A lease names the lessor's and the lessee's identity
    // numbers; an affidavit carries the deponent's and the commissioner's.
    // Two people, two numbers, is the ordinary shape of a South African
    // instrument, not a contradiction. The finding fires only when the SAME
    // person (nearest capitalised name before the value) carries two
    // different numbers, or when two labelled values with no visible name
    // sit in one passage.
    var personRe = /\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,3})\b/g;
    var NOT_PERSON = /^(?:Identity|Passport|Number|South|Department|Republic|Home Affairs|Commissioner|Applicant|Deponent|Lessor|Lessee|Franchisor|Franchisee)/;
    function personBefore(text, idx) {
      var pre = text.slice(Math.max(0, idx - 120), idx), m, lastName = null;
      personRe.lastIndex = 0;
      while ((m = personRe.exec(pre)) !== null) {
        var nm = m[1].replace(/^(?:Applicant|Deponent|Holder|Lessor|Lessee|Franchisor|Franchisee|Mr|Mrs|Ms|Dr|Adv|Prof)\s+/, '');
        if (nm.indexOf(' ') === -1 || NOT_PERSON.test(nm)) continue;
        lastName = nm;
      }
      return lastName ? lastName.toLowerCase() : null;
    }
    var ids = [];
    for (var i = 0; i < textBlocks.length; i++) {
      for (var p = 0; p < idPatterns.length; p++) {
        var match;
        while ((match = idPatterns[p].exec(textBlocks[i])) !== null) {
          var val = match[0];
          var around = textBlocks[i].slice(Math.max(0, match.index - 60), match.index + val.length + 20);
          if (!ID_CUE.test(around)) continue; // an unlabelled number is a reference or a barcode, not an identity
          if (p === 0) {
            var digits = val.replace(/\s+/g, '');
            var mm = +digits.slice(2, 4), dd = +digits.slice(4, 6);
            if (mm < 1 || mm > 12 || dd < 1 || dd > 31) continue; // not a YYMMDD-led identity number
          } else {
            var letters = (val.match(/^[A-Z]+/) || [''])[0];
            if (CURRENCY_PREFIX.test(letters)) continue; // R103509 is money, not a person
          }
          var cls = idClass(val, around);
          if (!cls) continue; // a right/permit, vessel or company number is not an identity
          ids.push({ value: val, canon: idCanon(val), cls: cls, page: i, pos: match.index, who: personBefore(textBlocks[i], match.index) });
        }
      }
    }
    // Check for same person with different IDs
    var names = [];
    var nameRe = /\b([A-Z][a-z]+\s+[A-Z][a-z]+)\b/g;
    for (var j = 0; j < textBlocks.length; j++) {
      var nm;
      while ((nm = nameRe.exec(textBlocks[j])) !== null) {
        names.push({ value: nm[1], page: j });
      }
    }
    // Count DISTINCT values, not raw matches: on a bank statement the same
    // reference code repeats on every line, which made the old count report
    // "3 different ID numbers" when it was one code seen three times. And a
    // finding that cannot say WHICH numbers is not actionable -- cite-or-stay-
    // silent -- so name the values and stay honest that they are ID-*shaped*
    // strings (a Capitec client reference matches the same pattern as an ID).
    // Group distinct canonical values to ONE subject, and keep each subject's
    // conflict SEPARATE: two people, each carrying two IDs, are two findings,
    // never one list of four attributed to the last name seen. A subject is the
    // SAME resolved name (keyed per identifier type), or — for ambiguous
    // lettered codes with no visible name — one passage (same page). Two
    // different 13-digit SA IDs with no name between them are the ordinary
    // lessor/lessee shape, not one subject, so a 'said' pair never groups on the
    // no-name branch. Values of different identifier types are never grouped;
    // canonical de-duplication collapses the solid/spaced form of one ID.
    var groups = {};
    var addToGroup = function (key, whoName, e) {
      var g = groups[key] || (groups[key] = { who: whoName || null, values: [], canon: {}, pages: {} });
      if (!g.canon[e.canon]) { g.canon[e.canon] = 1; g.values.push(e.value); }
      g.pages[e.page + 1] = 1;
    };
    for (var a = 0; a < ids.length; a++) {
      for (var b = a + 1; b < ids.length; b++) {
        var ea = ids[a], eb = ids[b];
        if (ea.canon === eb.canon) continue;   // the same identity, solid vs spaced
        if (ea.cls !== eb.cls) continue;        // an SA ID and a passport are two kinds of number, not a contradiction
        var key = null, whoName = null;
        if (ea.who && eb.who && ea.who === eb.who) { key = 'who:' + ea.cls + ':' + ea.who; whoName = ea.who; }
        else if (!ea.who && !eb.who && ea.cls === 'alpha' && ea.page === eb.page && Math.abs(ea.pos - eb.pos) <= 200) { key = 'pg:' + ea.page; }
        if (!key) continue;
        addToGroup(key, whoName, ea); addToGroup(key, whoName, eb);
      }
    }
    Object.keys(groups).forEach(function (key) {
      var g = groups[key];
      if (g.values.length < 2) return;
      var pgs = Object.keys(g.pages).map(Number).sort(function (x, y) { return x - y; });
      findings.push({ type: 'CT09', severity: 4,
        evidence: g.values.length + ' different identity numbers are attributed to ' + (g.who ? 'the same person (' + g.who.replace(/\b[a-z]/g, function (c) { return c.toUpperCase(); }) + ')' : 'one labelled subject in the same passage') + ': ' +
          g.values.slice(0, 6).join(', ') + (g.values.length > 6 ? ' …' : '') +
          ' — confirm which is that person\'s identity number',
        location: 'Pages ' + pgs.join(', ') });
    });
    return findings;
  },

  D07_DETECT_ROLE_CONTRADICTION: function(textBlocks) {
    var findings = [];
    var fullText = textBlocks.join(' ').toLowerCase();
    // Only flag a role when the text EXPLICITLY challenges its authority. The old
    // version flagged a role whenever a supporting-document phrase ("power of
    // attorney", "trust deed", ...) was merely absent from the document -- but
    // absence is not a contradiction, and it fired on ordinary documents that
    // simply named an "authorized signatory" or "trustee".
    var roles = ['managing director','company secretary','authorized signatory','executor','trustee','liquidator'];
    var challenge = /(?:without (?:the )?authority|no authority|not authoris|not authorized|unauthoris|unauthorized|lacked (?:the )?authority|purport(?:ed|s|ing)?|falsely (?:claim|represent)|had no (?:power|right|mandate))/;
    for (var i = 0; i < roles.length; i++) {
      var idx = fullText.indexOf(roles[i]);
      while (idx !== -1) {
        var windowText = fullText.slice(Math.max(0, idx - 90), idx + roles[i].length + 90);
        if (challenge.test(windowText)) {
          findings.push({ type: 'CT10', severity: 3,
            evidence: 'Role "' + roles[i] + '" is expressly challenged as lacking authority',
            location: 'Full document' });
          break;
        }
        idx = fullText.indexOf(roles[i], idx + 1);
      }
    }
    return findings;
  },

  D08_DETECT_AUTHORITY_EXCEEDED: function(textBlocks) {
    var findings = [];
    var fullText = textBlocks.join(' ').toLowerCase();
    // Bound the gap: an unbounded .*? with match() stretched from the first
    // "signed by" to any later anchor, capturing hundreds of chars (including
    // seal-footer debris) as one "finding". Cap it so only a genuinely local
    // "approved by <junior role>" phrase matches. Dots in p.p. are escaped.
    var authorityPatterns = [
      /approved\s+by\s+.{0,40}?(?:clerk|assistant|junior|trainee)/gi,
      /authorized\s+by\s+.{0,40}?(?:intern|temp|contractor)/gi,
      /signed\s+by\s+.{0,40}?(?:on behalf of|p\.p\.|per pro)/gi
    ];
    // Negation gate: a phrase like "signed by or on behalf of" read out of a
    // NEGATED clause ("… was never signed by or on behalf of the respondent")
    // is the ABSENCE of a signature, not an excess of authority. The first
    // non-negated match per pattern raises the finding; if every match is
    // negated, none does. `.exec` (not `.match`) so the match index is known.
    for (var i = 0; i < authorityPatterns.length; i++) {
      var apat = authorityPatterns[i]; apat.lastIndex = 0;
      var am;
      while ((am = apat.exec(fullText)) !== null) {
        if (!voNegatedBefore(fullText, am.index)) {
          findings.push({ type: 'CT11', severity: 4,
            evidence: 'Potential authority exceeded: "' + am[0] + '"',
            location: 'Full document' });
          break; // one finding per pattern, as before
        }
        if (am.index === apat.lastIndex) apat.lastIndex++;
      }
    }

    // ---- Revoked authority, later dated act ----
    // External review of the test fixture: the record stated a person's
    // signature authority was revoked on a date, and the same record showed
    // that person signing and approving on later dates — and the engine said
    // nothing. Both halves are the document's own words, so this is squarely
    // detectable under cite-or-stay-silent. The finding states the two dated
    // facts; whether the later act binds anyone is for the court.
    // Guards:
    //  - the revocation must be explicit ("authority revoked" / "revoked
    //    signature authority" / "signature revoked") with a parseable date;
    //  - the act needs an act word AND a date strictly AFTER the revocation,
    //    close to the person's name — an act dated before the revocation was
    //    within authority and stays silent;
    //  - a dated re-grant/reinstatement after the revocation silences the
    //    person entirely: the record answers its own question;
    //  - name matching tolerates "M. Wellington" for "Marcus Wellington"
    //    (initial + surname), nothing looser.
    var VO_DATE_TXT = '(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept?|Oct|Nov|Dec)\\.?\\s+\\d{1,2},?\\s+\\d{4}|\\d{1,2}\\s+(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept?|Oct|Nov|Dec)\\.?\\s+\\d{4}';
    var revRe = new RegExp('([A-Z][\\w\'’.]*(?:\\s+[A-Z][\\w\'’.]*){0,3})[^.\\n]{0,60}?(?:(?:signature\\s+)?authority\\s+(?:was\\s+)?revoked|revoked\\s+signature\\s+authority)(?:[^A-Za-z0-9]{0,15}(' + VO_DATE_TXT + '))?', 'g');
    var revokedPeople = {};
    for (var rp = 0; rp < textBlocks.length; rp++) {
      var rt = textBlocks[rp] || '', rm;
      revRe.lastIndex = 0;
      while ((rm = revRe.exec(rt)) !== null) {
        var rname = rm[1].replace(/[,.]+$/, '').trim();
        var rkey = voDateSortKey(rm[2] || '');
        if (!rname || rkey === null) continue; // undated revocations cannot order an act
        var rtoks = rname.split(/\s+/);
        var surname = rtoks[rtoks.length - 1].toLowerCase();
        if (!revokedPeople[surname] || rkey < revokedPeople[surname].dateKey) {
          revokedPeople[surname] = { name: rname, firstInitial: rtoks[0].charAt(0).toLowerCase(),
            dateKey: rkey, dateStr: rm[2], page: rp + 1,
            quote: rt.substring(Math.max(0, rm.index - 10), rm.index + rm[0].length + 10).replace(/\s+/g, ' ').trim() };
        }
      }
    }
    for (var sk in revokedPeople) {
      var person = revokedPeople[sk];
      // Re-grant guard: a dated grant/reinstatement AFTER the revocation, near
      // the same surname, means the record resolved itself — stay silent.
      var regrantRe = new RegExp('\\b\\w*' + sk.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b[^.\\n]{0,80}?authority[^.\\n]{0,20}?(?:granted|reinstated|restored)[^A-Za-z0-9]{0,15}(' + VO_DATE_TXT + ')', 'gi');
      var regranted = false;
      for (var gp = 0; gp < textBlocks.length && !regranted; gp++) {
        var gm; regrantRe.lastIndex = 0;
        while ((gm = regrantRe.exec(textBlocks[gp] || '')) !== null) {
          var gkey = voDateSortKey(gm[1]);
          if (gkey !== null && gkey > person.dateKey) { regranted = true; break; }
        }
      }
      if (regranted) continue;
      // Later dated act: the person's name (full, or initial + surname), an
      // act word, and a parseable date after the revocation, all in one
      // tight window.
      var nameForms = new RegExp('\\b(?:' + person.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '|' + person.firstInitial.toUpperCase() + '\\.?\\s+' + sk.charAt(0).toUpperCase() + sk.slice(1) + ')\\b');
      var act = null;
      for (var ap = 0; ap < textBlocks.length && !act; ap++) {
        var at = textBlocks[ap] || '';
        var nm2 = at.match(nameForms);
        if (!nm2) continue;
        var win = at.substring(Math.max(0, nm2.index - 120), nm2.index + 220);
        if (!/sign|approv|authoriz/i.test(win)) continue;
        var dre = new RegExp(VO_DATE_TXT, 'g'), dm2;
        while ((dm2 = dre.exec(win)) !== null) {
          var akey = voDateSortKey(dm2[0]);
          if (akey !== null && akey > person.dateKey) {
            act = { page: ap + 1, dateStr: dm2[0],
              quote: win.replace(/\s+/g, ' ').trim().substring(0, 180) };
            break;
          }
        }
      }
      if (act) {
        findings.push({ type: 'CT11', severity: 4,
          evidence: 'The record states ' + person.name + '’s signature authority was revoked ("' +
            person.quote + '", p.' + person.page + ') and shows a later dated act by the same name ("' +
            act.quote + '", p.' + act.page + ') — verify on what authority the later act was performed',
          location: 'Pages ' + person.page + ', ' + act.page });
      }
    }
    return findings;
  },

  D09_DETECT_ENTITY_STATUS_FAKE: function(textBlocks) {
    var findings = [];
    // A status word only counts when it is used ABOUT AN ENTITY. The old check
    // paired any "registered" with any "liquidated" across the whole corpus, so
    // "utilities is to be registered" (a lease clause) + a case-law mention of
    // liquidation 200 pages away produced a CRITICAL "conflicting status"
    // with no quotes — unverifiable, and read by reviewers as fabrication.
    // Now: each status word must appear near an entity noun, common non-status
    // uses of "registered" are excluded, and the finding quotes BOTH passages
    // with their pages so it can be checked against the source in seconds.
    var ENTITY_NEAR = /\b(compan(?:y|ies)|close corporation|\bcc\b|pty|ltd|limited|corporation|entity|entities|enterprise|business|firm|trust|incorporated)\b/i;
    // Delivery-method uses may carry intervening words ("registered RECORDED
    // DELIVERY letters" in the Greensky MOA notices clause slipped a strict
    // "registered mail|letter" list and produced a CRITICAL false positive).
    var NOT_STATUS_REGISTERED = /\bregistered\s+(?:[a-z]+\s+){0,2}?(?:mail|post|letters?|office|address|owners?|deliver(?:y|ies))\b|\bto\s+be\s+registered\b|\bregistered\s+in\s+whose\s+name\b|\bregistered\s+against\b|\bis\s+to\s+be\s+registered\b/i;
    // A status word inside a PROVISION ("shall be dissolved", "in the event of
    // liquidation", "upon winding-up") describes a hypothetical, not the
    // entity's current status — an MOA's dissolution clause is not a claim
    // that the company IS dissolved.
    var NOT_STATUS_PROVISION_BEFORE = /\b(?:shall|may|must|will|would|can|could|to)\s+be\s+(?:[a-z]+\s+){0,2}?$/i;
    var NOT_STATUS_PROVISION_NEAR = /\bin\s+the\s+event\s+(?:of|that)\b|\bupon\s+(?:the\s+)?(?:dissolution|liquidation|winding[\s-]?up|deregistration)\b|\bon\s+(?:dissolution|liquidation|winding[\s-]?up)\b|\b(?:will|would|may|might|can|could|shall)\b[^.!?]{0,90}\b(?:deregist(?:er|ered|ration)|dissolv(?:e|ed|ution)|liquidat(?:e|ed|ion)|wind\s+up|wound\s+up)\b/i;
    // Two more clause shapes seen in real franchise agreements (PD16 makes a
    // false status "fact" the worst possible output, so these stay strict):
    // (a) a conditional within the same sentence — "if/should/until the
    //     Franchisee is finally liquidated ..." is a trigger, not a status;
    // (b) an ENUMERATION of insolvency events joined by "or" — "liquidated or
    //     placed under judicial management", "sequestrated or wound up". A
    //     statement of an entity's actual status asserts ONE event; a clause
    //     lists the menu. ("and" is excluded: "was liquidated in 2019 and
    //     remains in liquidation" is an assertion, not a menu.)
    var NOT_STATUS_CONDITIONAL = /\b(?:if|should|unless|until|where|whether)\b[^.!?]{0,80}\b(?:be|is|are|been|becomes?)\s+(?:finally\s+|provisionally\s+)?(?:liquidat|sequestrat|deregister|dissolv|wound|placed\s+under)/i;
    var NOT_STATUS_EVENT_MENU = /\b(?:liquidat(?:ed|ion)|sequestrat(?:ed|ion)|deregist(?:ered|ration)|dissol(?:ved|ution)|wound\s+up|winding[\s-]?up)\b[^.!?]{0,40}\bor\b[^.!?]{0,40}\b(?:liquidat|sequestrat|deregist|dissolv|wound|winding|judicial\s+management|business\s+rescue|placed\s+under)/i;
    var statusClaims = [
      ['registered','deregistered','dissolved','liquidated'],
      ['active','suspended','under administration'],
      ['compliant','non-compliant','delinquent']
    ];
    function findStatusUse(word) {
      // First occurrence of `word` used as an entity status; returns
      // { page, snippet } or null.
      // A Word-made "non‑compliant" carries U+2010-U+2013 or a soft hyphen.
      var re = new RegExp('\\b' + word.replace(/ /g, '\\s+').replace(/-/g, '[-\‐-\–\­]') + '\\b', 'gi');
      for (var b = 0; b < textBlocks.length; b++) {
        var t = textBlocks[b] || '';
        var m;
        re.lastIndex = 0;
        while ((m = re.exec(t)) !== null) {
          var win = t.substring(Math.max(0, m.index - 90), Math.min(t.length, m.index + m[0].length + 90));
          var pre = t.substring(Math.max(0, m.index - 40), m.index);
          // "compliant" inside "non-compliant" is the negation itself, read a
          // second time (\b falls at the hyphen): the Public Protector
          // submission run paired one "non-compliant" with itself.
          if (/\bnon[-‐-–­\s]?$/i.test(pre)) continue;
          var excluded = ((word === 'registered') && NOT_STATUS_REGISTERED.test(win)) ||
                         NOT_STATUS_PROVISION_BEFORE.test(pre) ||
                         NOT_STATUS_PROVISION_NEAR.test(win) ||
                         NOT_STATUS_CONDITIONAL.test(win) ||
                         NOT_STATUS_EVENT_MENU.test(win);
          if (!excluded && ENTITY_NEAR.test(win)) {
            return { page: b + 1, idx: m.index, snippet: voSnapWindow(t, m.index - 90, m.index + m[0].length + 90) };
          }
        }
      }
      return null;
    }
    for (var i = 0; i < statusClaims.length; i++) {
      var uses = [];
      for (var j = 0; j < statusClaims[i].length; j++) {
        var u = findStatusUse(statusClaims[i][j]);
        if (!u) continue;
        // Two status words at one place in the text are one claim, not two.
        var overlaps = uses.some(function (x) { return x.page === u.page && Math.abs(x.idx - u.idx) < 24; });
        if (!overlaps) uses.push({ word: statusClaims[i][j], page: u.page, idx: u.idx, snippet: u.snippet });
      }
      if (uses.length > 1) {
        var a = uses[0], c = uses[1];
        findings.push({ type: 'CT14', severity: 5,
          evidence: 'Conflicting entity-status claims: "…' + a.snippet + '…" (' + a.word + ', page ' + a.page + ') vs "…' + c.snippet + '…" (' + c.word + ', page ' + c.page + ')',
          location: a.page === c.page ? 'Page ' + a.page : 'Page ' + a.page + ' and Page ' + c.page });
      }
    }
    return findings;
  },
