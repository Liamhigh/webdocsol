var DETECTORS = {

  // D01-D05: Statemental detectors
  D01_DETECT_DIRECT_CONTRADICTION: function(textBlocks) {
    var findings = [];
    // Genuine same-subject action negations. The loose topic-word pairs that
    // used to be here (true/false, valid/invalid, agreed/disputed,
    // authorized/unauthorized) were removed: they co-occur in ordinary legal
    // and constitutional prose and flagged clean documents. Just as important,
    // the two terms must now appear TOGETHER (same passage), not merely both
    // somewhere in the document -- "paid" on page 1 and "not paid" on page 12
    // is not a contradiction.
    var negationPairs = [
      ['paid','not paid'],['received','not received'],['approved','rejected'],
      ['accepted','declined'],['completed','incomplete'],['submitted','not submitted'],
      ['confirmed','denied'],['registered','deregistered']
    ];
    var fullText = textBlocks.join(' ');
    var WINDOW = 80; // ~one clause; both terms must sit this close to be a local contradiction
    function sentenceAt(pos) {
      var pageStart = 0, pageEnd = fullText.length;
      for (var pg = 0, offset = 0; pg < textBlocks.length; pg++) {
        var next = offset + String(textBlocks[pg] || '').length;
        if (pos >= offset && pos < next) { pageStart = offset; pageEnd = next; break; }
        offset = next + 1;
      }
      var start = pos;
      while (start > pageStart && !voIsSentenceBoundary(fullText, start - 1)) start--;
      var end = pos;
      while (end < pageEnd && !voIsSentenceBoundary(fullText, end)) end++;
      return { start: start, text: fullText.slice(start, end + 1).trim() };
    }
    function definitionStatement(text) {
      return /^\s*(?!this\b|that\b|it\b|what\b)(?:(?:the\s+)?(?:term|word|phrase|concept)\s+)?(?:["“'][^"”']+["”']|[a-z][^.!?]{0,120}?)\s+means\b/i.test(text);
    }
    function validPair(affirmed, denied) {
      var a = sentenceAt(affirmed), b = sentenceAt(denied);
      return a.start !== b.start && !/\?/.test(a.text) && !/\?/.test(b.text) &&
        !definitionStatement(a.text) && !definitionStatement(b.text);
    }
    function positions(term) {
      var re = new RegExp('\\b' + term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'gi');
      var m, out = [];
      while ((m = re.exec(fullText)) !== null) out.push(m.index);
      return out;
    }
    // Subject alignment (v5.2.9 lineage: opposing statements must be ABOUT THE
    // SAME THING). "The invoice was paid ... the deposit was not paid" is two
    // facts, not a contradiction. The last content word before each term is its
    // approximate subject; pronouns (it/same/such/...) refer back and align
    // with anything, and when no subject is visible we stay permissive.
    var SUBJ_STOP = /^(?:the|a|an|was|were|is|are|be|been|being|has|have|had|later|also|then|and|or|nor|of|to|in|on|by|for|with|that|which|as|at|from|shall|will|may|must|not|never|no|any|all|both|each|his|her|their|our|your|s)$/;
    var SUBJ_PRONOUN = /^(?:it|its|same|such|this|these|those|they|them|he|she|matter|latter|former|aforesaid|said)$/;
    function subjectBefore(pos) {
      var pre = fullText.slice(Math.max(0, pos - 48), pos);
      var words = pre.toLowerCase().replace(/[^a-z' -]/g, ' ').split(/\s+/).filter(Boolean);
      for (var w = words.length - 1; w >= 0; w--) {
        if (SUBJ_PRONOUN.test(words[w])) return '*'; // refers back: aligns with anything
        if (!SUBJ_STOP.test(words[w]) && words[w].length > 2) return words[w];
      }
      return null; // no visible subject: stay permissive
    }
    function subjectsAligned(pa, pb) {
      var sa = subjectBefore(pa), sb = subjectBefore(pb);
      if (sa === null || sb === null || sa === '*' || sb === '*') return true;
      return sa === sb;
    }
    for (var i = 0; i < negationPairs.length; i++) {
      var a = negationPairs[i][0], b = negationPairs[i][1];
      // A positive assertion of `a` is one NOT already negated by "not ".
      var aPos = positions(a).filter(function(p) { return fullText.slice(Math.max(0, p - 4), p) !== 'not '; });
      var bPos = positions(b);
      var hit = null;
      for (var hp = 0; hp < aPos.length && !hit; hp++) {
        for (var hq = 0; hq < bPos.length; hq++) {
          if (Math.abs(aPos[hp] - bPos[hq]) <= WINDOW && validPair(aPos[hp], bPos[hq]) && subjectsAligned(aPos[hp], bPos[hq])) { hit = [aPos[hp], bPos[hq]]; break; }
        }
      }
      if (hit) {
        findings.push({ type: 'CT01', severity: 4,
          evidence: 'Opposing statements "' + a + '" and "' + b + '" appear in the same passage',
          location: 'Same passage' });
      }
    }

    // Generic same-token assertion-vs-negation. The fixed pairs above only know
    // a hard-coded vocabulary ("paid"/"not paid"), so "payment was made ... no
    // payment" or "the debt is owed ... denied ... debt" slipped through.
    //
    // It is restricted to a CURATED set of claim words. An earlier version keyed
    // on any 4+ letter word near a negator, which on a real 341-page bundle
    // over-fired (25 findings) and even grabbed PDF-extraction fragments -- "V
    // alue" split across a line break was reported as negating "alue". Keying on
    // whole known claim words kills both problems, and the finding now quotes
    // BOTH the affirming and the negating passage so it is self-explanatory.
    var CLAIM_WORDS = ['paid','payment','owed','signed','countersigned','witnessed','notarised','notarized','valid','agreed','consented','authorised','authorized','received','delivered','renewed','terminated','expired','entitled','breached','disclosed','refunded','cancelled','approved','accepted'];
    // The negator must attach to the claim word itself: at most three
    // intervening words, all from a closed set of auxiliaries and determiners
    // ("not been paid", "never duly signed", "without any signed waiver").
    // Under the old "any five words" rule the annexure EB lease's "without
    // notice claim immediate payment" was read as a negation of "payment" and
    // sealed as a Direct Statement Contradiction — "without" there qualifies
    // "notice", and the passage affirms payment twice.
    var NEG_FILLER = /^(?:been|be|being|is|are|was|were|has|have|had|yet|ever|any|a|an|the|duly|properly|fully|formally|validly|so|then|actually|in|fact|to|by|him|her|them|it|its|such|that|this|these|those|of|at|all|still|even|once|again|now|also|already|make|made|making|makes|effect|effected|render|rendered|give|given|gave|the|his|her|their|our|my|your)$/;
    var NEG_WORD = /\b(?:no longer|not|never|without|denied|denies|refused to|refuses to|failed to|no)\b/g;
    // The negator NEAREST the claim word decides ("It is not disputed that the
    // Lessor never received the notice" negates through "never", not "not");
    // "denied that the resolution was approved" keeps ONE content word (the
    // subject) between negator and claim; "without notice claim immediate
    // payment" keeps three, and is no negation of "payment". The word right
    // before the claim word is its modifier ("royalty payment") and is free.
    var NEG_BEFORE = { test: function (pre) {
      var m, lastM = null;
      NEG_WORD.lastIndex = 0;
      while ((m = NEG_WORD.exec(pre)) !== null) lastM = m;
      if (!lastM) return false;
      var between = pre.slice(lastM.index + lastM[0].length).trim().split(/\s+/).filter(Boolean);
      if (between.length > 5) return false;
      var content = 0;
      for (var w = 0; w < between.length; w++) {
        if (NEG_FILLER.test(between[w])) continue;
        if (w === between.length - 1) continue; // the claim word's own modifier
        content++;
      }
      return content <= 1;
    } };
    // Object alignment: the affirmed and the negated occurrence must be about
    // the same object when both name one. "entitled to effect repairs" and
    // "not entitled to any compensation" share a word, not a proposition (the
    // annexure EB lease, sealed as CT01). The first content word after the
    // claim word, inside the same sentence, is the object; when either side
    // ends its sentence there, the check stays permissive.
    var OBJ_SKIP = /^(?:to|of|for|the|a|an|any|all|such|its|his|her|their|be|been|in|on|under|with|was|were|is|are|has|have|had|ever|never|not|both|either|also|then|so|that|which|as|at|from|and|or|during|within|before|after|between|full|part|whole|parties|party|lessor|lessee|franchisor|franchisee|january|february|march|april|may|june|july|august|september|october|november|december)$/;
    function objectAfter(pos, word) {
      var seg = fullText.slice(pos + word.length, pos + word.length + 60).split(/[.;:!?]/)[0];
      var words = seg.replace(/[^a-z' -]/g, ' ').split(/\s+/).filter(Boolean);
      if (words.length && words[0] === 'by') return null; // "signed by X": an agent, not an object — stay permissive
      for (var w = 0; w < words.length && w < 6; w++) {
        if (OBJ_SKIP.test(words[w]) || words[w].length <= 2) continue;
        if (/ly$/.test(words[w])) continue; // adverb ("timeously")
        return words[w];
      }
      return null;
    }
    function objectsAligned(pa, pb, word) {
      var oa = objectAfter(pa, word), ob = objectAfter(pb, word);
      if (oa === null || ob === null) return true;
      return oa === ob;
    }
    // A negator whose path to the claim word passes through unless/until/
    // except/provided is a CONDITIONAL REQUIREMENT, not a negation: "shall not
    // be valid unless it is approved by X" states a rule about approval — it
    // neither affirms nor denies that anything WAS approved. The Greensky MOA
    // produced exactly this false CT01 ("approved by 75% majority" vs
    // "approved by ras al khaimah") from two requirement clauses.
    var REQ_BETWEEN = /\b(?:no longer|not|never|without|denied|denies|refused to|refuses to|failed to|no)\b(?:\s+\w+){0,4}?\s+(?:unless|until|except|save|provided)\b(?:\s+\w+){0,4}\s*$/;
    var mkSnip = function (idx) { return fullText.slice(Math.max(0, idx - 30), idx + 45).replace(/\s+/g, ' ').trim(); };
    for (var ci = 0; ci < CLAIM_WORDS.length; ci++) {
      var cw = CLAIM_WORDS[ci];
      var occRe = new RegExp('\\b' + cw + '\\b', 'g');
      var occ, asserts = [], negs = [];
      while ((occ = occRe.exec(fullText)) !== null) {
        var pre = fullText.slice(Math.max(0, occ.index - 45), occ.index);
        if (REQ_BETWEEN.test(pre)) continue; // requirement clause: neither an assertion nor a negation
        if (NEG_BEFORE.test(pre)) negs.push(occ.index); else asserts.push(occ.index);
      }
      if (!asserts.length || !negs.length) continue;
      // Require an affirmed and a negated occurrence of the SAME word inside one
      // passage (240 chars) -- a document-wide coincidence is not a contradiction.
      var pair = null;
      for (var ai = 0; ai < asserts.length && !pair; ai++) {
        for (var ni = 0; ni < negs.length; ni++) {
          if (Math.abs(asserts[ai] - negs[ni]) <= 240 && validPair(asserts[ai], negs[ni]) && subjectsAligned(asserts[ai], negs[ni]) && objectsAligned(asserts[ai], negs[ni], cw)) { pair = [asserts[ai], negs[ni]]; break; }
        }
      }
      if (!pair) continue;
      findings.push({ type: 'CT01', severity: 4,
        evidence: 'The document both affirms and negates "' + cw + '": "…' + mkSnip(pair[0]) + '…" vs "…' + mkSnip(pair[1]) + '…"',
        location: 'Same passage' });
    }

    // Explicit admission statements. The Greensky review's central miss: a
    // written first-person admission ("I admit that…", "we concede…") is the
    // strongest statement a record can carry, and the engine had no detector
    // for admission LANGUAGE at all. Cite-or-stay-silent: only explicit
    // first-person admission phrasing fires — the engine quotes the sentence,
    // it does not judge what was admitted (narrative admissions that only
    // read as admissions in context belong to the AI review layer). One
    // aggregated finding, every stating page cited.
    // A cue is a phrase, not a fragment. In a commissioner-of-oaths block the
    // letters of "i admit" sit inside "i Admitted Attorney (RSA)", and the
    // evidence-bundle-3 run (9 December 2026) sealed that oath block as an
    // explicit admission (p. 60). Every cue is matched as whole words.
    var VO_CUE_BOX = {};
    function voCueAt(hay, cue, from) {
      var re = VO_CUE_BOX[cue];
      if (!re) {
        re = VO_CUE_BOX[cue] = new RegExp('(?:^|[^a-z0-9])(' + cue.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')(?![a-z0-9])', 'g');
      }
      re.lastIndex = from || 0;
      var m = re.exec(hay);
      return m ? m.index + (m[0].length - m[1].length) : -1;
    }
    var admissionCues = ['i admit', 'we admit', 'i concede', 'we concede',
      'i acknowledge that', 'we acknowledge that', 'i accept that', 'we accept that',
      'i was wrong', 'we were wrong', 'i misled', 'we misled',
      'admitted under oath', 'admission of guilt'];
    // A pleading admits paragraphs, not facts: "AD PARAGRAPH 13 … I admit the
    // contents of this paragraph" is the form of an answering affidavit, and
    // the evidence-bundle-4 run sealed eight pages of it as a contradiction.
    // The form test reads the cue's own sentence in the pleading grammar
    // ("admit the contents/allegations contained in/of this/sub-/paragraph
    // 13.2", "admit the correctness of the contents of this paragraph", "admit
    // the contents hereof", "admit paragraph 13"). An AD PARAGRAPH heading on
    // its own never suppresses a sentence — "AD PARAGRAPH 7: I admit that I
    // signed the deed of suretyship" is an admission of fact — and every
    // occurrence of a cue on a page is read, so a form sentence never hides a
    // later sentence of fact.
    var PLEADING_ADMISSION_RE = /\badmit(?:s|ted)?\s+(?:only\s+)?(?:the\s+)?(?:(?:contents?|allegations?|averments?|correctness|opening\s+sentence|first\s+sentence|remainder|balance|rest)\s+(?:of\s+the\s+(?:contents?|allegations?|averments?)\s+)?(?:contained\s+in\s+|set\s+out\s+in\s+|of\s+|in\s+)?(?:(?:this|the|these|that|said|each)\s+(?:said\s+|aforesaid\s+)?(?:sub-?)?para(?:graph)?s?\b|(?:sub-?)?para(?:graph)?s?\s+\d)|(?:contents?|allegations?|averments?)\s+(?:hereof|thereof|herein|therein)\b|(?:sub-?)?para(?:graph)?s?\s+\d)/i;
    // A routine admission of service or transmission is not a conduct
    // admission: "I admit that annexure B was sent to the Controller" settles
    // delivery only. A substantive first-person admission remains untouched.
    var VO_PROCEDURAL_SERVICE_ADMISSION_RE = /\b(?:i|we)\s+(?:admit|acknowledge|accept)\s+(?:that\s+)?(?:(?:a|the)\s+copy\s+of\s+)?(?:(?:the|a|an)\s+)?(?:annexure|attachment|document|letter|notice|application|affidavit|bundle)s?\s*["'“‘’]?\s*[A-Z]?\d*\s*["'“”’]?\s*(?:was|were)\s+(?:sent|served|filed|delivered|provided|attached)\b/i;
    // A sentence that CALLS another statement an admission is analysis, not an
    // admission: "Forensic Finding:** This is an explicit admission of guilt"
    // (an AI-written case summary bound into the Greensky bundle, pp. 5, 63,
    // 143, 272 of the 3 October 2026 run) was sealed as "The record carries an
    // explicit admission". The admission the engine quotes must be the
    // admitting party's own sentence, never a commentator's label for one.
    // The test anchors on the words immediately BEFORE the cue — an equative
    // verb reaching the cue ("is an explicit…", "constitutes a clear…",
    // "treated as an…") — so the subject can be anything ("Mr Nortje's
    // email", "that email", "his reply"), and it applies only to the
    // noun-shaped cue: a first-person "I admit…" is never a label and is
    // never guard-killed (the Greensky rerun review broke a closed subject
    // list both ways).
    var VO_ADM_CHARACTERISATION_RE = /\b(?:is|was|are|were|be|being|been|constitutes?|amount(?:s|ed)?\s+to|represent(?:s|ed)?|reads?\s+as|read\s+as|deem(?:s|ed)?|treat(?:s|ed)?\s+as|considered|regarded\s+as)\s+(?:an?\s+)?(?:\w+[-\s]+){0,3}?$/i;
    var VO_ADM_NOUN_CUES = { 'admission of guilt': 1 };
    var admPages = [], admQuote = null, admCue = null, admSeen = {};
    for (var ap = 0; ap < textBlocks.length; ap++) {
      var lowA = (textBlocks[ap] || '').toLowerCase();
      var admCounted = false;
      for (var ac = 0; ac < admissionCues.length && !admCounted; ac++) {
        var atA = voCueAt(lowA, admissionCues[ac], 0);
        while (atA !== -1) {
          // The cue's own sentence: from the cue to the next sentence end (a
          // clause number's "13.2" has no space after its point).
          var sentA = lowA.slice(atA, atA + 200).split(/[.!?]\s|\n/)[0];
          // ...and the words reaching the cue, so a label for an admission
          // ("this is an explicit admission of guilt") is read as the
          // characterisation it is. Only the cue's own sentence is read.
          if (VO_ADM_NOUN_CUES[admissionCues[ac]]) {
            var headA = lowA.slice(Math.max(0, atA - 120), atA);
            var headBreak = Math.max(headA.lastIndexOf('. '), headA.lastIndexOf('; '), headA.lastIndexOf('! '), headA.lastIndexOf('? '), headA.lastIndexOf('\n'));
            if (headBreak !== -1) headA = headA.slice(headBreak + 1);
            if (VO_ADM_CHARACTERISATION_RE.test(headA)) {
              atA = voCueAt(lowA, admissionCues[ac], atA + admissionCues[ac].length);
              continue;
            }
          }
          // A prediction or hypothetical put into another person's mouth is
          // the writer's argument, not that person's admission ("perhaps later
          // you'll think … I was wrong" in Liam's Greensky letter).
          var beforeCueA = lowA.slice(Math.max(0, atA - 90), atA);
          if (/\b(?:you|he|she|they)\b[^.;!?]{0,80}\b(?:think|may|might|could|would|predict|expect)\b[^.;!?]{0,45}$/i.test(beforeCueA)) {
            atA = voCueAt(lowA, admissionCues[ac], atA + admissionCues[ac].length);
            continue;
          }
          var admKey = sentA.replace(/[^a-z0-9]+/g, ' ').trim();
          var service = VO_PROCEDURAL_SERVICE_ADMISSION_RE.exec(sentA);
          var serviceOnly = false;
          if (service) {
            var continuation = sentA.slice(service.index + service[0].length)
              .split(/[,;]|\b(?:and|but|which|that)\b/i);
            serviceOnly = true;
            for (var cont = 0; cont < continuation.length; cont++) {
              var clause = continuation[cont].trim().replace(/^that\s+/i, '').replace(/[.!?]+\s*$/, '');
              if (!clause) continue;
              var serviceDetail = /^(?:(?:it|they|the\s+(?:annexure|attachment|document|letter|notice|application|affidavit|bundle))\s+)?(?:(?:was|were|is|are|has\s+been|had\s+been)\s+)?(?:sent|served|filed|delivered|provided|attached|received|acknowledged)\b/i.test(clause) ||
                /^(?:to|by|on\s+behalf\s+of)\s+(?:the\s+)?[\w'-]+(?:\s+[\w'-]+){0,5}$/i.test(clause) ||
                /^(?:in\s+response\s+to|at\s+the\s+request\s+of|as\s+requested\s+by|following\s+(?:the\s+)?request\s+(?:of|from))\b/i.test(clause) ||
                /^(?:(?:i|we|the\s+[\w'-]+)\s+)?received\s+(?:a|an|the)?\s*(?:delivery\s+)?(?:receipt|proof|annexure|attachment|document|letter|notice|application|affidavit|bundle|it)\b/i.test(clause) ||
                /^(?:the\s+)?[\w'-]+(?:\s+[\w'-]+){0,4}\s+received\s+(?:it|the\s+(?:annexure|attachment|document|letter|notice|application|affidavit|bundle))\b/i.test(clause);
              if (!serviceDetail) {
                serviceOnly = false;
                break;
              }
            }
          }
          if (!PLEADING_ADMISSION_RE.test(sentA) && !serviceOnly && !admSeen[admKey]) {
            admSeen[admKey] = true;
            admPages.push(ap + 1);
            if (!admQuote) {
              admCue = admissionCues[ac];
              admQuote = voSnapWindow(textBlocks[ap], atA - 40, atA + admissionCues[ac].length + 120);
            }
            admCounted = true; // one count per page
            break;
          }
          atA = voCueAt(lowA, admissionCues[ac], atA + admissionCues[ac].length);
        }
      }
    }
    // CONDUCT ADMISSION — a party, in their own words, explaining WHY the
    // disputed transaction went ahead. The explicit cues above never fire on
    // real correspondence: nobody writes "I admit". The Greensky bundle
    // carries the shape that DOES appear, from Marius Nortje's email of
    // 6 April 2025 (pp. 53-54, requoted on 82, 86, 211, 215):
    //   "Because you refused to communicate with Kevin's Export and me,
    //    Kevin's Export proceeded with the deal, since Sealife Hong Kong was
    //    already his client."
    // Signature: a causal justification + the transaction proceeding + the
    // writer placing themselves in it. Precision guards: contract boilerplate
    // ("the parties shall proceed...") is excluded, and a bare first-person
    // account with NO justification ("we completed the sale in 2019") does
    // not fire — affidavits are full of those and would flood the report.
    var VO_CAUSE_RE = /\b(?:because|since|as a result|due to|owing to|given that|seeing that)\b/i;
    var VO_PROCEED_RE = /\b(?:proceeded|went\s+ahead|carried\s+on|continued|concluded|completed|finalised|finalized|executed)\b[^.]{0,80}\b(?:deal|transaction|sale|shipment|order|export|contract|agreement|payment|transfer)\b/i;
    var VO_SELF_RE = /\b(?:i|we|me|my|our|us)\b/i;
    var VO_BOILER_RE = /\b(?:shall|hereby|whereas|herein|the\s+parties\s+agree)\b/i;
    var condPages = [], condQuote = null, condSeen = {};
    for (var cp = 0; cp < textBlocks.length; cp++) {
      var sentsC = voSplitSentences(textBlocks[cp]);
      for (var sc = 0; sc < sentsC.length; sc++) {
        var senC = sentsC[sc];
        if (senC.length < 30 || senC.length > 600) continue;
        if (VO_BOILER_RE.test(senC)) continue;
        if (!VO_CAUSE_RE.test(senC) || !VO_PROCEED_RE.test(senC) || !VO_SELF_RE.test(senC)) continue;
        var condKey = senC.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
        if (condSeen[condKey]) continue;
        condSeen[condKey] = true;
        condPages.push(cp + 1);
        if (!condQuote) {
          // Where the passage is requoted under the bundle's own heading
          // ("Marius Admission Email 6 April 2025 Quoted from ... :"), the
          // sentence begins with that furniture and the real admission gets
          // truncated away. Start the quote at the justification itself.
          var cutC = senC.search(VO_CAUSE_RE);
          condQuote = (cutC > 30 ? senC.slice(cutC) : senC).replace(/\s+/g, ' ').trim();
        }
        break; // one count per page
      }
    }
    if (condPages.length) {
      var cpList = condPages.length > 8
        ? condPages.slice(0, 8).join(', ') + ' and ' + (condPages.length - 8) + ' more'
        : condPages.join(', ');
      findings.push({ type: 'CT01', severity: 4, conductAdmission: true,
        evidence: 'A party gives their own account of why the disputed transaction went ahead: "' + condQuote + '"' +
          (condPages.length > 1 ? ' — the same account appears on ' + condPages.length + ' pages (' + cpList + ')' : '') +
          ' — the words are the writer\'s own; read the full passage in context and establish what it settles',
        location: 'Page ' + cpList, pages: condPages.slice() });
    }

    if (admPages.length) {
      var apList = admPages.length > 8
        ? admPages.slice(0, 8).join(', ') + ' and ' + (admPages.length - 8) + ' more'
        : admPages.join(', ');
      findings.push({ type: 'CT01', severity: 4, conductAdmission: true,
        evidence: 'The record carries an explicit admission ("' + admCue + '"): "' + admQuote + '"' +
          (admPages.length > 1 ? ' — admission language appears on ' + admPages.length + ' pages (' + apList + ')' : '') +
          ' — read the full passage in context; what is admitted, and by whom, is for the reviewer',
        location: 'Page ' + apList, pages: admPages.slice() });
    }
    return findings;
  },
