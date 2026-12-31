
  // D40: Role / capacity contradiction. An actor claims to act in a CORPORATE or
  // restricted capacity, but the same record shows conduct that capacity cannot
  // hold -- money routed to an explicitly PERSONAL account, or a briefing the
  // stated role bars. Both halves must be present and each is anchored to its
  // page + quote. Deliberately conservative to protect precision: the corporate
  // claim must name an entity by its registered-form suffix (Pty Ltd / CC / Ltd /
  // Inc / NPC), and the account half must be labelled "personal" -- so a lawful
  // firm/attorney trust account ("our trust account", "the firm's account") and
  // an ordinary corporate payment do NOT trip it. It favours precision over
  // recall; the contextual cases it cannot resolve deterministically are for the
  // AI-review layer, not a guess. Never a determination -- an INDICATOR anchored
  // to quoted text (Prime Directive 4).
  D40_DETECT_ROLE_CAPACITY_CONFLICT: function(textBlocks) {
    var findings = [];
    var blocks = textBlocks || [];
    // Anchor each half to its PAGE + quote (case-insensitive match on lowered
    // text; quote taken from the original), mirroring D38/D39.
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
    var loc = function (a, c) { return a.page === c.page ? 'Page ' + a.page : 'Page ' + a.page + ' vs Page ' + c.page; };

    // Path A -- corporate capacity claim + payment to an explicitly PERSONAL
    // account. The capacity phrase must be followed (within one clause) by a
    // registered-form entity suffix, so "on behalf of my client" alone is inert.
    var corpClaim = pageOf(/(?:in (?:my|his|her|its) capacity as|acting (?:on behalf of|for)|on behalf of)[^.]{0,60}(?:\(pty\) ?ltd|pty ltd|\bltd\b|\bcc\b|\binc\b|\bnpc\b|natural resource management)/);
    var personalPay = pageOf(/(?:pay|payment|deposit|remit|transfer|paid|funds?)[^.]{0,80}personal (?:bank |trust )?account|personal (?:bank |trust )?account[^.]{0,80}(?:pay|deposit|remit|transfer|paid)/);
    if (corpClaim && personalPay) {
      findings.push({ type: 'CT46', severity: 4,
        evidence: 'A corporate capacity is claimed: "' + corpClaim.quote + '" — yet payment is routed to an account labelled personal: "' + personalPay.quote + '". Acting for a company while banking through a personal account is inconsistent on its face. Its legal characterisation is for the court.',
        location: loc(corpClaim, personalPay) });
    }

    // Path B -- a stated restriction on the actor's capacity, contradicted by
    // stated conduct that breaches it (a role-specific internal contradiction).
    var restriction = pageOf(/(?:may not|not entitled to|prohibited from|not permitted to|precluded from)[^.]{0,50}(?:accept|take|receive|hold)[^.]{0,40}(?:brief|instruction|client (?:funds|money)|from (?:a )?member of the public|from the public)/);
    var breach = pageOf(/(?:accepted|took|received|was briefed with|acting on)[^.]{0,40}(?:a |an |the )?(?:brief|instruction)[^.]{0,40}(?:from|by)[^.]{0,30}(?:member of the public|the public|a client)/);
    if (restriction && breach) {
      findings.push({ type: 'CT46', severity: 4,
        evidence: 'The record states a restriction on the actor\'s capacity: "' + restriction.quote + '" — yet also records conduct that breaches it: "' + breach.quote + '". Its legal characterisation is for the court.',
        location: loc(restriction, breach) });
    }
    return findings;
  },

  D37_DETECT_INTERNAL_CONFLICT_CATCHALL: function(textBlocks, otherFindings) {
    var findings = [];

    // ---- Clause-numbering discontinuity (template surgery fingerprint) ----
    // When a short instrument is cut down from a longer one, the sub-clause
    // numbering of the surviving clauses is the thing that gets left behind:
    // the Thongasi MOU carries a heading "9. VARIATIONS" whose sub-clauses are
    // numbered "10.1" and "10.2" — numbering from an instrument in which
    // VARIATIONS was clause 10. The comparable Port Edward MOU numbers the
    // same clause 9 / 9.1 correctly, so this is not a house drafting habit.
    //
    // This states a fact of the document and nothing more. It does NOT say the
    // clause was cut from anywhere, does not name a source instrument, and does
    // not reach for intent — which document a clause came from, and why, is not
    // something numbering can establish (PD16; Constitution v8.0 s15.2).
    //
    // Guards, because a false "this was tampered with" is the worst thing this
    // detector could say:
    //  - the sub-clause must follow its heading with NO intervening numbered
    //    heading, so an ordinary "9. VARIATIONS ... 10. NOTICES 10.1 ..." run
    //    is silent;
    //  - only the FIRST sub-clause after a heading is tested (a genuine 9.1 is
    //    often followed by a cross-reference to 10.1, which is not an error);
    //  - the mismatch must be a whole-number jump of exactly 1..3, so an OCR
    //    digit swap ("9.1" -> "91") and unrelated decimals are excluded;
    //  - a heading whose own number is absent is skipped entirely.
    var HEADING_RE = /(?:^|\n)\s*(\d{1,2})\s*\.?\s*(?:\n|\s)\s*([A-Z][A-Z'’\s&/-]{3,40})(?=\n|\s\s|$)/g;
    var SUBCLAUSE_RE = /(?:^|\n|\s)(\d{1,2})\.(\d{1,2})\b/g;
    for (var cb = 0; cb < textBlocks.length; cb++) {
      var page = textBlocks[cb] || '';
      if (page.length < 40) continue;
      var heads = [];
      HEADING_RE.lastIndex = 0;
      var hm;
      while ((hm = HEADING_RE.exec(page)) !== null) {
        heads.push({ num: parseInt(hm[1], 10), title: hm[2].replace(/\s+/g, ' ').trim(), end: hm.index + hm[0].length });
      }
      for (var hi = 0; hi < heads.length; hi++) {
        var stop = hi + 1 < heads.length ? heads[hi + 1].end - heads[hi + 1].title.length : page.length;
        var window = page.slice(heads[hi].end, Math.max(heads[hi].end, stop));
        SUBCLAUSE_RE.lastIndex = 0;
        var sm = SUBCLAUSE_RE.exec(window);
        if (!sm) continue;
        var parent = parseInt(sm[1], 10);
        var gap = parent - heads[hi].num;
        if (gap < 1 || gap > 3) continue;
        var quoteAt = heads[hi].end + sm.index;
        var quote = page.slice(Math.max(0, quoteAt - 60), quoteAt + 80).replace(/\s+/g, ' ').trim();
        findings.push({ type: 'CT43', severity: 3,
          evidence: 'Clause numbering does not run continuously: the heading is numbered ' +
            heads[hi].num + ' ("' + heads[hi].title + '") but its first sub-clause is numbered ' +
            sm[1] + '.' + sm[2] + ': "' + quote + '" — compare the clause numbering against the ' +
            'instrument this clause was drawn from',
          location: 'Page ' + (cb + 1) });
        break; // one numbering note per page
      }
    }

    // If multiple different contradiction types found, flag as systematic fraud
    var uniqueTypes = {};
    for (var i = 0; i < otherFindings.length; i++) {
      uniqueTypes[otherFindings[i].type] = true;
    }
    var typeCount = Object.keys(uniqueTypes).length;
    // Breadth of indicator TYPES is context, not itself a contradiction, and it
    // must never be labelled "fraud" — that is a conclusion the engine cannot
    // draw, and it double-counts (some of those types may be low-signal). It is
    // a meta-observation about the engine's own output, so it must not be
    // COUNTED as a finding either (an external reviewer flagged exactly that):
    // contextOnly routes it into the extraction notes, out of the findings.
    if (typeCount >= 8) {
      findings.push({ type: 'CT43', severity: 0, contextOnly: true,
        evidence: 'Breadth note: ' + typeCount + ' different finding types were triggered across the document by the engine run, before the advisory review and before any note or lead was set aside — a high count reflects variety of checks, not a determination of wrongdoing.',
        location: 'Full document' });
    }
    return findings;
  },

  // ---- Coercive-conduct indicators (CT47) --------------------------------
  // Coercion is conduct, not a contradiction: a party pressing the other with
  // threats, ultimatums or consequences. The contradiction detectors say
  // nothing about it, so a record full of pressure tactics could scan "clean".
  // This detector surfaces the PASSAGES as indicators for human review — it
  // never says conduct WAS coercion (a legal determination, for the court);
  // it says these words appear, on these pages: read them in context.
  //
  // Precision guards:
  //  - contract boilerplate ("shall", "notwithstanding", "in terms of",
  //    "entitled to") is excluded — rights-reservation clauses in agreements
  //    are standard drafting, not pressure tactics;
  //  - sentence length 25-400 characters, one count per page;
  //  - one aggregated finding per run, at most 3 example passages.
  D41_DETECT_COERCIVE_CONDUCT: function(textBlocks) {
    var findings = [];
    var VO_COERCE_ADVICE_SHAPED_CUES = [
      /\bfailing which\b/i,
      /\bshould you (?:fail|refuse|not)\b/i,
      /\bif you (?:fail|do not|refuse)\b[^.]{0,120}\b(?:will|shall)\b/i,
      /\b(?:will|shall) be (?:forced|left with no (?:option|choice|alternative))(?: to| but)?\b/i,
      /\bno (?:option|choice|alternative) but to\b/i
    ];
    var VO_COERCE_CONCRETE_CUES = [
      /\b(?:cut|stop|suspend|terminate|disconnect|interrupt|withhold)\w*\s+(?:off\s+)?(?:the\s+|your\s+|all\s+)?(?:supply|supplies|fuel|deliver\w*|power|water|stock|payment\w*)\b/i,
      /\block(?:ed|ing)?\s+(?:you|them|him|her)\s+out\b|\bchange[sd]?\s+the\s+locks\b|\brepossess\b/i,
      /\btake it or leave it\b|\bnon-negotiable\b/i,
      /\bunder protest\b|\bunder duress\b|\bpressur(?:ed|ised)(?:\s+(?:me|us|them|into))?\b|\bforced (?:me|us|them|into)\b|\bagainst (?:my|our|their) will\b|\bcoerc(?:ed|ion|ive)\b/i
    ];
    var VO_COERCE_CUES = VO_COERCE_ADVICE_SHAPED_CUES.concat(VO_COERCE_CONCRETE_CUES);
    var VO_COERCE_BOILER = /\b(?:shall|hereby|notwithstanding|entitled to|in terms of|pursuant to|herein|thereof)\b/i;
    var VO_COERCE_ADVICE = /\b(?:seek|obtain|take|get)\s+(?:legal\s+|professional\s+)?(?:advice|counsel)\b|\blegal\s+advice\b|\bconsult(?:ing)?\s+(?:our|my)\s+(?:attorneys?|lawyers?)\b|\bseek\s+(?:redress|relief)\s+(?:through|from|in)\b|\bapproach\s+(?:the\s+)?court\b/i;
    var VO_COERCE_CONTRACT_CONSENT = /\b(?:consent|signature)\b[^.]{0,100}\brequired\s+by\s+(?:any\s+)?competent\s+authority\b[^.]{0,100}\bobliged\s+to\s+furnish\b/i;
    var VO_COERCE_STATUTORY_CITATION = /\bsection\s+\d+\s+of\s+the\s+(?:CPA|consumer\s+protection\s+act)\b/i;
    // Clause numbers ("59.1") contain dots; test citation and prohibition
    // independently instead of letting a sentence-boundary class split them.
    var VO_COERCE_STATUTORY_PROHIBITION = /\b(?:must|shall)\s+not\b[\s\S]{0,100}\b(?:coerc\w*|undue\s+influence|pressure|unfair\s+tactics)\b/i;
    var pages = [], examples = [], seenPassages = {};
    for (var cp = 0; cp < textBlocks.length; cp++) {
      var sents = voSplitSentences(textBlocks[cp]);
      for (var si = 0; si < sents.length; si++) {
        var sen = sents[si].replace(/\s+/g, ' ').trim();
        if (sen.length < 25 || sen.length > 400) continue;
        // A quoted statutory prohibition records the law, not a party's conduct.
        if (VO_COERCE_STATUTORY_CITATION.test(sen) && VO_COERCE_STATUTORY_PROHIBITION.test(sen)) continue;
        if (VO_COERCE_BOILER.test(sen) || voBehaviouralSecondhand(sen)) continue;
        // An institution's account OF a complaint is never independent
        // corroboration, even when it repeats direct coercion wording. A direct
        // statement in the underlying complaint remains available on its own page.
        var institutionalSummary = /^(?:institutional\s+)?summary\s*:/i.test(sen) ||
          /\b(?:complainant|complaint|referral)\b[^.]{0,100}\b(?:reports?|alleges?|describes?|summari[sz]es?)\b/i.test(sen);
        if (institutionalSummary) continue;
        // Naming "coercion" as a complaint's legal characterisation is not a
        // passage of coercive conduct either.
        var complaintFrame = /\b(?:complaint|matter|referral|summary|allegation|charge)\b[^.]{0,160}\b(?:concerns?|reports?|alleges?|describes?|coerc(?:ion|ive))\b/i.test(sen);
        if (complaintFrame && /\bcoerc(?:ion|ive)\b/i.test(sen) && !/\b(?:coerced|pressur(?:ed|ised)|forced\s+(?:me|us|them)|under\s+duress)\b/i.test(sen)) continue;
        var hit = false, cueAt = null;
        for (var ci = 0; ci < VO_COERCE_CUES.length; ci++) { cueAt = VO_COERCE_CUES[ci].exec(sen); if (cueAt) { hit = true; break; } }
        if (!hit) continue;
        // "under duress" in a PROTECTION claim is the opposite of coercion.
        // The Southbridge run counted the platform's own privacy paragraph --
        // "Each submission is isolated, ensuring that users cannot be profiled
        // or tracked even under duress" -- as coercive conduct on page 35.
        if (/\bunder duress\b|\bpressur(?:ed|ised)\b/i.test(sen) &&
            /\b(?:cannot|can\s+not|can't|protect\w*|safeguard\w*|shield\w*|immune|free\s+from|ensur\w+\s+that)\b/i.test(sen)) {
          var adviceShaped = false;
          for (var as2 = 0; as2 < VO_COERCE_ADVICE_SHAPED_CUES.length; as2++) {
            if (VO_COERCE_ADVICE_SHAPED_CUES[as2].test(sen)) { adviceShaped = true; break; }
          }
          if (!adviceShaped) continue;
        }
        if (VO_COERCE_ADVICE.test(sen) || VO_COERCE_CONTRACT_CONSENT.test(sen)) {
          // Ordinary recourse to lawyers/regulators and administrative consent
          // clauses are not coercion. A concrete threat in the same sentence
          // remains visible on its own evidentiary footing.
          var independentCue = false;
          for (var ac = 0; ac < VO_COERCE_CONCRETE_CUES.length; ac++) {
            if (VO_COERCE_CONCRETE_CUES[ac].test(sen)) { independentCue = true; break; }
          }
          if (!independentCue) continue;
        }
        var passageKey = voBehaviouralKey(sen);
        if (seenPassages[passageKey]) continue;
        seenPassages[passageKey] = true;
        pages.push(cp + 1);
        if (examples.length < 3 && sen.length >= 40) {
          // A long sentence is cut around the words that matched, so the reader sees why.
          var cut0 = sen.length > 220 ? Math.max(0, Math.min(cueAt.index - 90, sen.length - 220)) : 0, shown = sen.slice(cut0, cut0 + 220);
          if (cut0 && /\S/.test(sen[cut0 - 1])) shown = shown.replace(/^\S+\s+/, '');
          if (cut0 + 220 < sen.length) shown = shown.replace(/\s+\S*$/, '') + '...';
          examples.push((cut0 ? '...' : '') + shown);
        }
        break; // one count per page
      }
    }
    if (pages.length) {
      var plist = pages.length > 10 ? pages.slice(0, 10).join(', ') + ' and ' + (pages.length - 10) + ' more' : pages.join(', ');
      findings.push({ type: 'CT47', severity: 3,
        evidence: 'Coercive-conduct indicators: threat, ultimatum or pressure language appears on ' + pages.length + ' page(s) (' + plist + '). Example passage' + (examples.length > 1 ? 's' : '') + ': ' + examples.map(function (q) { return '"' + q + '"'; }).join(' ; ') + '. These are indicators for human review, not a determination that coercion occurred — read each passage in its full context.',
        location: 'Page ' + plist, pages: pages.slice() });
    }
    return findings;
  },

  D42_DETECT_REALITY_DENIAL: function(textBlocks) {
    var findings = [];
    var VO_DENIAL_CUES = [
      /\bthat never happened\b/i,
      /\bno such (?:agreement|contract|arrangement|meeting|conversation|instruction|understanding)\b/i,
      /\bwe have no record of\b|\bno record (?:exists|of)\b/i,
      /\bnever received (?:your|the|any)\b/i,
      /\byou are (?:mistaken|confused|incorrect)\b|\byou are simply wrong\b/i,
      /\byour (?:recollection|version|account|memory) (?:of events )?is (?:wrong|incorrect|mistaken|false|flawed)\b/i,
      /\bmis-?remember/i,
      // "Fabricated allegations" is a complainant's case theory, not by itself
      // an opposing party's denial of reality. "Figment of" remains direct language.
      /\bfigment of\b/i,
      /\bthat is not what (?:was )?(?:said|agreed|happened)\b|\bnot what (?:was )?(?:said|agreed|happened)\b/i,
      /\byou (?:are )?(?:imagining|dreamt|dreamed)\b|\bmade (?:that|this|it) up\b/i
    ];
    var VO_DENIAL_BOILER = /\b(?:shall|hereby|notwithstanding|entitled to|in terms of|pursuant to|herein|thereof)\b/i;
    var pages = [], examples = [], seenPassages = {};
    for (var cp = 0; cp < textBlocks.length; cp++) {
      var sents = voSplitSentences(textBlocks[cp]);
      for (var si = 0; si < sents.length; si++) {
        var sen = sents[si].replace(/\s+/g, ' ').trim();
        if (sen.length < 25 || sen.length > 400) continue;
        if (VO_DENIAL_BOILER.test(sen) || voBehaviouralSecondhand(sen)) continue;
        var hit = false;
        for (var ci = 0; ci < VO_DENIAL_CUES.length; ci++) { if (VO_DENIAL_CUES[ci].test(sen)) { hit = true; break; } }
        if (!hit) continue;
        // A denial inside quotation marks is a denial the author is REPORTING,
        // not one they are making. The Southbridge run counted the client's own
        // analysis -- "A screenshot from our communication records shows Marius
        // Nortje acknowledging the P2 aquaculture business, which directly
        // contradicts statements made by his attorney that "no such agreement
        // existed."" -- as gaslighting by the client.
        var outsideQuotes = sen.replace(/"[^"]{0,400}"|\u201c[^\u201d]{0,400}\u201d/g, ' ');
        var stillHit = false;
        for (var qi2 = 0; qi2 < VO_DENIAL_CUES.length; qi2++) { if (VO_DENIAL_CUES[qi2].test(outsideQuotes)) { stillHit = true; break; } }
        if (!stillHit) continue;
        var passageKey = voBehaviouralKey(sen);
        if (seenPassages[passageKey]) continue;
        seenPassages[passageKey] = true;
        pages.push(cp + 1);
        if (examples.length < 3 && sen.length >= 40) {
          examples.push(sen.length > 220 ? sen.slice(0, 220).replace(/\s+\S*$/, '') + '...' : sen);
        }
        break; // one count per page
      }
    }
    if (pages.length) {
      var plist = pages.length > 10 ? pages.slice(0, 10).join(', ') + ' and ' + (pages.length - 10) + ' more' : pages.join(', ');
      findings.push({ type: 'CT48', severity: 3,
        evidence: 'Gaslighting / reality-denial indicators: denial-of-record or recollection-attack language appears on ' + pages.length + ' page(s) (' + plist + '). Example passage' + (examples.length > 1 ? 's' : '') + ': ' + examples.map(function (q) { return '"' + q + '"'; }).join(' ; ') + '. These are indicators for human review, not a determination that gaslighting occurred — read each passage in its full context.',
        location: 'Page ' + plist, pages: pages.slice() });
    }
    return findings;
  },

  D43_DETECT_BLAME_REVERSAL: function(textBlocks) {
    var findings = [];
    var VO_DARVO_CUES = [
      /\bwe are the (?:injured|aggrieved|real|true) (?:party|victims?)\b/i,
      /\bif anyone (?:was|has been|is) (?:defrauded|deceived|misled|wronged|harmed)\b/i,
      /\byour (?:harassment|intimidation|abuse|threats?) (?:of|towards?)\b/i,
      /\byou(?:r|\s+are)\b[^.;]{0,40}\bvexatious\b/i,
      /\byour\s+abuse\s+of\s+(?:process|court)\b/i,
      /\byour\b[^.;]{0,40}\b(?:defamatory|defamation)\b/i,
      /\byour\s+counter-?claim\b/i,
      /\bhold you liable\b/i,
      /\brecover.{0,40}(?:costs|damages) from you\b/i,
      /\b(?:institute|bring|pursue) (?:counter-?)?proceedings against you\b/i
    ];
    var VO_DARVO_BOILER = /\b(?:shall|hereby|notwithstanding|entitled to|in terms of|pursuant to|herein|thereof)\b/i;
    var pages = [], examples = [], seenPassages = {};
    for (var cp = 0; cp < textBlocks.length; cp++) {
      var sents = voSplitSentences(textBlocks[cp]);
      for (var si = 0; si < sents.length; si++) {
        var sen = sents[si].replace(/\s+/g, ' ').trim();
        if (sen.length < 25 || sen.length > 400) continue;
        if (VO_DARVO_BOILER.test(sen) || voBehaviouralSecondhand(sen)) continue;
        var hit = false;
        for (var ci = 0; ci < VO_DARVO_CUES.length; ci++) { if (VO_DARVO_CUES[ci].test(sen)) { hit = true; break; } }
        if (!hit) continue;
        var passageKey = voBehaviouralKey(sen);
        if (seenPassages[passageKey]) continue;
        seenPassages[passageKey] = true;
        pages.push(cp + 1);
        if (examples.length < 3 && sen.length >= 40) {
          examples.push(sen.length > 220 ? sen.slice(0, 220).replace(/\s+\S*$/, '') + '...' : sen);
        }
        break; // one count per page
      }
    }
    if (pages.length) {
      var plist = pages.length > 10 ? pages.slice(0, 10).join(', ') + ' and ' + (pages.length - 10) + ' more' : pages.join(', ');
      findings.push({ type: 'CT49', severity: 3,
        evidence: 'Blame-reversal (DARVO) indicators: attack-the-claimant or reverse-victim language appears on ' + pages.length + ' page(s) (' + plist + '). Example passage' + (examples.length > 1 ? 's' : '') + ': ' + examples.map(function (q) { return '"' + q + '"'; }).join(' ; ') + '. These are indicators for human review, not a determination of intent — read each passage in its full context.',
        location: 'Page ' + plist, pages: pages.slice() });
    }
    return findings;
  },

  // CT62 -- common control across entities presented as separate parties.
  // Conservative by design. It needs (a) a legal entity carrying a company
  // suffix and (b) a natural person tied to it by a signing block
  // ("Name: ...") or by a capacity cue (director / on behalf of / signatory),
  // the person lying within a bounded window of the entity name so a
  // signature block is read as one passage. A person appearing for two
  // DIFFERENT entities on DIFFERENT pages is reported, both halves quoted.
  // A group director signing for two subsidiaries looks identical here, which
  // is why the text says "measurement of shared control" and stops.
  D64_DETECT_COMMON_CONTROL: function(textBlocks) {
    var findings = [];
    var blocks = textBlocks || [];
    var SUFFIX = '(?:Pty\\s*\\.?\\s*Ltd\\.?|\\(Pty\\)\\s*Ltd|Ltd\\.?|Limited|LLC|L\\.L\\.C\\.?|Inc\\.?|Incorporated|PLC|NPC|CC|GmbH|FZ-?LLC|FZ-?L\\.L\\.C\\.?)';
    var ENT_RE = new RegExp('([A-Z][A-Za-z0-9&\'\u2019.\\-]*(?:\\s+(?:[A-Z][A-Za-z0-9&\'\u2019.\\-]*|of|and|the|&)){0,5})\\s+' + SUFFIX + '\\b', 'g');
    var CAP_RE = /\b(?:director|managing member|member|signatory|sole director|authorised representative|authorized representative|representative|attorney|agent|trustee|on behalf of|for and on behalf of|in my capacity as|duly authorised|duly authorized)\b/i;
    var NAME_LABEL = /\bName[ \t]*:[ \t]*([A-Z][A-Za-z\u2019'.\-]+(?:[ \t]+[A-Z][A-Za-z\u2019'.\-]+){0,3})/;
    var ROLE = {
      director: 1, directors: 1, member: 1, members: 1, signatory: 1, representative: 1,
      attorney: 1, attorneys: 1, trustee: 1, trustees: 1, agent: 1, company: 1, companies: 1,
      holding: 1, holdings: 1, investments: 1, investment: 1, trading: 1, enterprises: 1,
      services: 1, group: 1, limited: 1, ltd: 1, incorporated: 1, inc: 1, managing: 1,
      authorised: 1, authorized: 1, capacity: 1, name: 1, signature: 1, signed: 1,
      south: 1, africa: 1, african: 1, republic: 1
    };
    var DROP = { pty: 1, ltd: 1, limited: 1, llc: 1, inc: 1, incorporated: 1, plc: 1, npc: 1, cc: 1, gmbh: 1, fz: 1, l: 1, c: 1 };
    // Sentence-openers and connectives the entity regex can absorb before a
    // real company name ("Also Alpha Trading", "Signed for Alpha Trading").
    var LEAD = { also: 1, signed: 1, and: 1, the: 1, hereby: 1, herewith: 1, by: 1, for: 1, between: 1, with: 1, to: 1, from: 1, of: 1 };
    function normEntity(s) {
      var toks = String(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(/\s+/);
      var out = [];
      for (var i = 0; i < toks.length; i++) if (toks[i] && !DROP[toks[i]]) out.push(toks[i]);
      while (out.length > 1 && LEAD[out[0]]) out.shift();
      return out.join(' ').trim();
    }
    function cleanPerson(s) {
      return String(s).replace(/\s+/g, ' ').replace(/[.,;:]+$/, '').trim();
    }
    function plausiblePerson(s) {
      var toks = String(s).trim().split(/\s+/);
      if (toks.length < 2 || toks.length > 4) return false;
      for (var i = 0; i < toks.length; i++) {
        if (ROLE[toks[i].toLowerCase().replace(/[^a-z]/g, '')]) return false;
      }
      return true;
    }
    var seen = {};
    var personPages = {};
    for (var b = 0; b < blocks.length; b++) {
      var W = String(blocks[b] || '');
      ENT_RE.lastIndex = 0;
      var mm;
      while ((mm = ENT_RE.exec(W)) !== null) {
        var entityName = mm[0].replace(/\s+/g, ' ').trim();
        var entityKey = normEntity(entityName);
        if (!entityKey || entityKey.length < 4) continue;
        var ws = Math.max(0, mm.index - 220), we = Math.min(W.length, mm.index + mm[0].length + 260);
        var win = W.slice(ws, we);
        var person = null;
        var nm = win.match(NAME_LABEL);
        if (nm && plausiblePerson(nm[1])) person = cleanPerson(nm[1]);
        if (!person) {
          var winPerson = win.split(entityName).join('   ');
          var CAND = /\b([A-Z][a-z]{1,20}(?:[ \t]+[A-Z]\.?)?[ \t]+[A-Z][a-z]{1,20})\b/g, c;
          while ((c = CAND.exec(winPerson)) !== null) {
            if (!plausiblePerson(c[1])) continue;
            var near = winPerson.slice(Math.max(0, c.index - 70), c.index + c[0].length + 70);
            if (CAP_RE.test(near)) { person = cleanPerson(c[1]); break; }
          }
        }
        if (!person) continue;
        var personKey = person.toLowerCase().replace(/[^a-z ]/g, '').trim();
        if (!personKey) continue;
        var k = entityKey + '|' + personKey;
        if (seen[k]) continue;
        seen[k] = 1;
        if (!personPages[personKey]) personPages[personKey] = { person: person, entities: {} };
        if (!personPages[personKey].entities[entityKey]) {
          var qAt = Math.max(0, mm.index - ws - 20);
          personPages[personKey].entities[entityKey] = {
            entity: entityName, page: b + 1, quote: voSnapWindow(win, qAt, qAt + 240)
          };
        }
      }
    }
    for (var pk in personPages) {
      var rec = personPages[pk];
      var keys = Object.keys(rec.entities);
      if (keys.length < 2) continue;
      var pages = {};
      for (var i2 = 0; i2 < keys.length; i2++) pages[rec.entities[keys[i2]].page] = 1;
      if (Object.keys(pages).length < 2) continue;
      var A = rec.entities[keys[0]], B = rec.entities[keys[1]];
      findings.push({
        type: 'CT62', severity: 3,
        evidence: rec.person + ' is named in a representative or signing capacity for two entities presented as separate parties: "' +
          A.quote + '" (p. ' + A.page + ') and "' + B.quote + '" (p. ' + B.page + '). This is a measurement of shared control; whether it defeats the separation is for the court.',
        location: 'Page ' + A.page + ' vs Page ' + B.page,
        anchor: { quote: [A.quote, B.quote], page: [A.page, B.page] }
      });
      break;
    }
    return findings;
  }
};

