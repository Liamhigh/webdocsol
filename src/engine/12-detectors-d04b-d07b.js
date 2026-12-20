
  // D04B: a document that predates its own contents. The Marius-folder
  // schedule (item 9): Annexure L is dated 13 April 2025 on its cover yet
  // records a "Structural Repair Date: 21 April 2025" inside — a report
  // finalised on the 13th cannot record an accomplished repair dated the
  // 21st. Only LABELLED completion-type dates count ("Repair Date:",
  // "Completion Date:" ...), so a report legitimately referencing a future
  // hearing or deadline is not flagged.
  D04B_DETECT_DOCUMENT_PREDATES_CONTENT: function(textBlocks) {
    var findings = [];
    var blocks = textBlocks || [];
    var MONTHS4 = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
    var DAY_RE = '(\\d{1,2})(?:st|nd|rd|th)?\\s+([A-Za-z]{3,9})\\.?,?\\s+(\\d{4})';
    function normG(day, monS, year) {
      var mon = MONTHS4[monS.slice(0, 3).toLowerCase()];
      if (!mon) return null;
      var stamp = Date.UTC(+year, mon - 1, +day), chk = new Date(stamp);
      if (chk.getUTCFullYear() !== +year || chk.getUTCMonth() + 1 !== mon || chk.getUTCDate() !== +day) return null;
      return stamp;
    }
    // The document's own date: a labelled "Date:" on one of the first two
    // pages (cover conventions), month-name dates only (the D03 rule).
    var COVER_RE = new RegExp('\\bDate:\\s*' + DAY_RE);
    var docStamp = null, docRaw = '', docPage = 0;
    for (var b = 0; b < Math.min(2, blocks.length); b++) {
      var cm = COVER_RE.exec(String(blocks[b] || ''));
      if (cm) {
        var st = normG(cm[1], cm[2], cm[3]);
        if (st) { docStamp = st; docRaw = cm[1] + ' ' + cm[2] + ' ' + cm[3]; docPage = b + 1; break; }
      }
    }
    if (docStamp === null) return findings;
    var INNER_G = new RegExp('(?:structural\\s+repair|repair|completion|completed|finalised|finalized|revised|updated|signature)\\s+date[:\\s]+' + DAY_RE, 'gi');
    for (var b2 = 0; b2 < blocks.length; b2++) {
      var W = String(blocks[b2] || '');
      INNER_G.lastIndex = 0;
      var m;
      while ((m = INNER_G.exec(W)) !== null) {
        var ist = normG(m[1], m[2], m[3]);
        if (!ist || ist <= docStamp) continue;
        var raw = m[1] + ' ' + m[2] + ' ' + m[3];
        var s = Math.max(0, m.index - 60), e = Math.min(W.length, m.index + m[0].length + 60);
        findings.push({ type: 'CT04', severity: 5,
          evidence: 'The document is dated ' + docRaw + ' (p. ' + docPage + ') yet records an accomplished fact dated later: "' + W.slice(s, e).replace(/\s+/g, ' ').trim() + '" (' + raw + ', p. ' + (b2 + 1) + '). A document finalised on ' + docRaw + ' cannot record as done something dated ' + raw + '. Which date is true is for the record, not the engine.',
          location: 'Page ' + docPage + ' vs Page ' + (b2 + 1) });
      }
    }
    return findings;
  },

  // D01B: theft vs scam. The camera case: the record carries "the theft
  // case against you ... will continue" and "the camera was stolen" beside
  // "you tried to sell the camera ... and got conned" and "lost in a
  // courier scam, not stolen". A taking with intent to deprive and a
  // disclosed sale that ended in a scam are different events; the record
  // cannot carry both characterisations of the same property.
  D01B_DETECT_THEFT_VS_SCAM_CHARACTERISATION: function(textBlocks) {
    var findings = [];
    var blocks = textBlocks || [];
    var THEFT_G = /\b(?:theft|stolen|stealing)\b/gi;
    var SCAM_G = /\b(?:scam(?:med)?|conned)\b/gi;
    var theft = [], scam = [];
    for (var b = 0; b < blocks.length; b++) {
      var W = String(blocks[b] || '');
      var m;
      THEFT_G.lastIndex = 0;
      while ((m = THEFT_G.exec(W)) !== null) {
        if (voNegatedBefore(W, m.index)) continue; // "not stolen" alleges no theft
        theft.push({ page: b + 1, idx: m.index, win: W.slice(Math.max(0, m.index - 220), m.index + 220).toLowerCase(), quote: (voSentenceAround(W, W.slice(Math.max(0, m.index - 40), m.index + m[0].length + 40)) || m[0]).replace(/\s+/g, ' ').trim() });
      }
      SCAM_G.lastIndex = 0;
      while ((m = SCAM_G.exec(W)) !== null) {
        if (voNegatedBefore(W, m.index)) continue;
        scam.push({ page: b + 1, idx: m.index, win: W.slice(Math.max(0, m.index - 220), m.index + 220).toLowerCase(), quote: (voSentenceAround(W, W.slice(Math.max(0, m.index - 40), m.index + m[0].length + 40)) || m[0]).replace(/\s+/g, ' ').trim() });
      }
    }
    var tsPair = null;
    // Two characterisations can only oppose each other if they are about the
    // SAME property, and that property has to be named on both sides. The
    // Southbridge run paired "financial theft involving UAE-linked individuals"
    // (p.188) with a table cell reading "Camera theft | Witness statement
    // (Belinda Fraser) confirms scam against complainant" (p.19): one is a list
    // of crimes in a letter to the Ministry of Interior, the other a row in a
    // comparison table. Nothing in either names a shared asset, and the record
    // can hold both without any tension.
    var VO_TS_STOP = { that: 1, this: 1, with: 1, from: 1, have: 1, has: 1, had: 1, been: 1, were: 1, was: 1, are: 1, and: 1, the: 1, for: 1, which: 1, shall: 1, will: 1, would: 1, into: 1, upon: 1, under: 1, over: 1, such: 1, they: 1, their: 1, there: 1, these: 1, those: 1, when: 1, where: 1, what: 1, who: 1, whom: 1, but: 1, not: 1, nor: 1, its: 1, his: 1, her: 1, our: 1, your: 1, out: 1, off: 1, per: 1, via: 1, within: 1, without: 1, between: 1, against: 1, about: 1, above: 1, below: 1, after: 1, before: 1, during: 1, until: 1, since: 1, while: 1, theft: 1, stolen: 1, stealing: 1, scam: 1, scammed: 1, conned: 1, tried: 1, shareholder: 1, shareholders: 1, company: 1, records: 1, record: 1, evidence: 1, allegations: 1, allegation: 1, documents: 1, document: 1, complainant: 1, financial: 1, fraud: 1, criminal: 1, matter: 1, case: 1, file: 1, letter: 1, will: 1, was: 1, were: 1, said: 1, told: 1, page: 1, pages: 1, true: 1, false: 1, then: 1, than: 1, them: 1, also: 1 };
    function tsTokens(txt) {
      var ws = String(txt || '').toLowerCase().match(/[a-z]{4,}/g) || [], out = {};
      for (var wi = 0; wi < ws.length; wi++) if (!VO_TS_STOP[ws[wi]]) out[ws[wi]] = 1;
      return out;
    }
    function tsSharesProperty(a, b) {
      // The shared word must be in the two STATEMENTS, not in the pages around
      // them: a 298-page case file repeats "shareholder", "records" and the
      // company name on every second page, which says nothing about whether the
      // two passages describe the same property.
      var ta = tsTokens(a.quote), tb = tsTokens(b.quote);
      for (var k in ta) if (tb[k]) return true;
      return false;
    }
    // A characterisation must be a SENTENCE on the page. A cue word lifted out
    // of a table cell ("Camera theft", "confirms scam against complainant") is a
    // term in a list, not a statement about a property, and the record can carry
    // any number of those without contradicting itself.
    function tsIsStatement(r) {
      var q = String(r.quote || '').trim();
      return q.length >= 25 && q.split(/\s+/).length >= 5;
    }
    theft = theft.filter(tsIsStatement);
    scam = scam.filter(tsIsStatement);
    for (var ti = 0; ti < theft.length && !tsPair; ti++) {
      for (var si = 0; si < scam.length; si++) {
        // One sentence ("lost in a courier scam, not stolen") is one position,
        // not two opposing statements. Separate events need separate passages.
        if (theft[ti].page !== scam[si].page || Math.abs(theft[ti].idx - scam[si].idx) > 400) {
          if (!tsSharesProperty(theft[ti], scam[si])) continue;
          tsPair = { theft: theft[ti], scam: scam[si] }; break;
        }
      }
    }
    if (tsPair) {
      var tp = [], sp = [], i;
      for (i = 0; i < theft.length; i++) if (tp.indexOf(theft[i].page) < 0) tp.push(theft[i].page);
      for (i = 0; i < scam.length; i++) if (sp.indexOf(scam[i].page) < 0) sp.push(scam[i].page);
      findings.push({ type: 'CT01', severity: 4,
        evidence: 'The record characterises the same property event in two incompatible ways: as theft ("' + tsPair.theft.quote + '", p. ' + tsPair.theft.page + (tp.length > 1 ? '; also p. ' + tp.slice(1).join(', ') : '') + ') and as a scam in which the seller was deceived ("' + tsPair.scam.quote + '", p. ' + tsPair.scam.page + (sp.length > 1 ? '; also p. ' + sp.slice(1).join(', ') : '') + '). Theft requires an intention to deprive; a disclosed attempted sale ending in a scam records the opposite. Which characterisation is true is for the record, not the engine.',
        location: 'Pages ' + tp.join(', ') + ' vs Pages ' + sp.join(', ') });
    }
    return findings;
  },

  // D01C: denial then admission of the same transaction. The camera case
  // and the Greensky file: "there were no sales" / "we never invoiced at
  // all" beside "Kevin's Export proceeded with the deal". Both positions must
  // be direct: a narrator's report of someone else's denial is not paired with
  // a third party's conduct as if one actor had contradicted himself.
  D01C_DETECT_DENIAL_ADMISSION_PAIR: function(textBlocks) {
    var findings = [];
    var blocks = textBlocks || [];
    var DENY_G = /\b(?:there were no sales|no sales were (?:made|recorded)|never invoiced|nothing was sold|the deal fell through|the deal did not happen|the deal didn't happen|order (?:did not|didn't) happen)\b/gi;
    var ADMIT_G = /\b(?:proceeded with the deal|the deal happened|the deal went ahead|sale was made|sales were made|invoiced and exported)\b/gi;
    var denials = [], admissions = [];
    function occurrenceSentence(text, m) {
      var pre = text.slice(0, m.index);
      var start = Math.max(pre.lastIndexOf('. '), pre.lastIndexOf('? '), pre.lastIndexOf('! ')) + 1;
      return (voSentenceAround(text.slice(start), m[0]) || m[0]).replace(/\s+/g, ' ').trim();
    }
    function reportedPosition(W, idx, quote) {
      // Generic speaker attribution only — never a party-name list. An express
      // quotation remains reviewable; narrative attribution is not a direct
      // statement by the person whose conduct is reported.
      if (/["“]/.test(quote)) return false;
      var before = W.slice(Math.max(0, idx - 100), idx);
      return /\b(?:[\w'’-]+\s+){1,3}(?:told\s+me|said|claimed|alleged|stated)\b[^.;]{0,90}$/i.test(before);
    }
    for (var b = 0; b < blocks.length; b++) {
      var W = String(blocks[b] || '');
      var m;
      DENY_G.lastIndex = 0;
      while ((m = DENY_G.exec(W)) !== null) {
        // A narrator's report that someone else denied a transaction is not
        // paired with a third party's conduct as if one actor contradicted himself.
        var denialQuote = occurrenceSentence(W, m);
        if (/\?/.test(denialQuote) || /^\s*["“']?[^"”']+["”']?\s+means\b/i.test(denialQuote) || reportedPosition(W, m.index, denialQuote)) continue;
        denials.push({ page: b + 1, quote: denialQuote });
      }
      ADMIT_G.lastIndex = 0;
      while ((m = ADMIT_G.exec(W)) !== null) {
        // The admission must be direct too: both sides of this pair need the
        // same source-quality discipline.
        var admissionQuote = occurrenceSentence(W, m);
        if (/\?/.test(admissionQuote) || reportedPosition(W, m.index, admissionQuote)) continue;
        admissions.push({ page: b + 1, quote: admissionQuote });
      }
    }
    if (denials.length && admissions.length) {
      var dn = null, ad = null;
      for (var di = 0; di < denials.length; di++) for (var ai = 0; ai < admissions.length; ai++) {
        if (denials[di].page === admissions[ai].page && denials[di].quote === admissions[ai].quote) continue;
        if (!dn || denials[di].page !== admissions[ai].page) { dn = denials[di]; ad = admissions[ai]; }
      }
      if (!dn) return findings;
      findings.push({ type: 'CT01', severity: 4,
        evidence: 'The record carries both a denial of the transaction ("' + dn.quote + '", p. ' + dn.page + ') and an admission that it went ahead ("' + ad.quote + '", p. ' + ad.page + '). A transaction that never happened cannot later be admitted to have proceeded; which statement was true when made is for the record, not the engine.',
        location: 'Page ' + dn.page + ' vs Page ' + ad.page });
    }
    return findings;
  },

  // D04C: competing meeting accounts. The camera case: "refused to attend a
  // meeting I had requested" / "refused to meet and blocked" sit in the
  // same record as "I've asked quite a few times to have a meeting with
  // you" and "I requested a meeting on March 9th". Private/group meetings
  // and different periods require review; this is a tension, not an impossibility.
  D04C_DETECT_MEETING_REQUEST_REFUSAL_REVERSAL: function(textBlocks) {
    var findings = [];
    var blocks = textBlocks || [];
    var REFUSE_G = /\brefused to (?:attend|meet)|refus(?:ed|ing) (?:my|the|a) meeting/gi;
    var REQUEST_G = /\b(?:asked|asking|requested|request)(?:[^.]{0,60}?)(?:a\s+)?(?:private\s+|personal\s+)?meeting|meeting[^.]{0,40}\b(?:request|asked)\b/gi;
    var refusals = [], requests = [];
    for (var b = 0; b < blocks.length; b++) {
      var W = String(blocks[b] || '');
      var m;
      REFUSE_G.lastIndex = 0;
      while ((m = REFUSE_G.exec(W)) !== null) refusals.push({ page: b + 1, idx: m.index, quote: W.slice(Math.max(0, m.index - 80), m.index + m[0].length + 80).replace(/\s+/g, ' ').trim() });
      REQUEST_G.lastIndex = 0;
      while ((m = REQUEST_G.exec(W)) !== null) requests.push({ page: b + 1, idx: m.index, quote: W.slice(Math.max(0, m.index - 80), m.index + m[0].length + 80).replace(/\s+/g, ' ').trim() });
    }
    // A single sentence like "he refused the meeting I requested" is one
    // event, not a reversal: require a refusal and a request that are not
    // the same passage.
    var pair = null;
    for (var i = 0; i < refusals.length && !pair; i++) {
      for (var j = 0; j < requests.length && !pair; j++) {
        if (refusals[i].page !== requests[j].page || Math.abs(refusals[i].idx - requests[j].idx) > 400) pair = { r: refusals[i], q: requests[j] };
      }
    }
    if (pair) {
      findings.push({ type: 'CT01', severity: 4, meetingDispute: true,
        evidence: 'The record carries an accusation that a meeting was refused ("' + pair.r.quote + '", p. ' + pair.r.page + ') and statements that meetings were requested and went unanswered ("' + pair.q.quote + '", p. ' + pair.q.page + '). These accounts require review of whether they concern the same meeting, a private or group meeting, and the same period; they do not by themselves establish a direct contradiction.',
        location: 'Page ' + pair.r.page + ' vs Page ' + pair.q.page });
    }
    return findings;
  },

  // D06B: same asset, two owners. The camera case: Marius's message calls
  // it "my camera, valued at approximately R7,000" while the same record
  // styles it the "Greensky Ornamentals camera" and "property belonging to
  // Greensky ...". One asset cannot be both a party's personal property
  // and the company's.
  D06B_DETECT_OWNERSHIP_ATTRIBUTION_CONFLICT: function(textBlocks) {
    var findings = [];
    var blocks = textBlocks || [];
    var STOPN = { name: 1, account: 1, email: 1, emails: 1, phone: 1, signature: 1, opinion: 1, understanding: 1, recollection: 1, statement: 1, affidavit: 1, client: 1, attorney: 1, attorneys: 1, lawyer: 1, wife: 1, girlfriend: 1, husband: 1, partner: 1, brother: 1, sister: 1, mother: 1, father: 1, son: 1, daughter: 1, friend: 1, colleague: 1, time: 1, life: 1, mind: 1, view: 1, position: 1, case: 1, matter: 1, side: 1, word: 1, words: 1, hands: 1, way: 1, part: 1, share: 1, shares: 1, exit: 1, salary: 1, drawing: 1, drawings: 1, dad: 1, attention: 1, knowledge: 1, behalf: 1, own: 1, response: 1, reply: 1, input: 1, request: 1, company: 1, business: 1, complaint: 1, contentions: 1, submissions: 1, papers: 1, pleadings: 1, version: 1, application: 1, opposition: 1, evidence: 1, defence: 1, defense: 1, argument: 1, story: 1, authority: 1, capacity: 1, mandate: 1,
      // Court-process and document nouns can never be possessable ASSETS —
      // "my rescission" vs "the Constitutional Court rescission" is not two
      // owners of one asset (LPC complaint bundle, 31 Oct 2026 live run).
      rescission: 1, proceedings: 1, proceeding: 1, referral: 1, arbitration: 1, litigation: 1, action: 1, counterclaim: 1, summons: 1, plea: 1, replication: 1, rejoinder: 1, surrejoinder: 1, judgment: 1, judgement: 1, order: 1, appeal: 1, condonation: 1, interdict: 1, mediation: 1, motion: 1, hearing: 1, trial: 1, discovery: 1, subpoena: 1, notice: 1, report: 1, document: 1, letter: 1,
      // Communications and legal acts are not ownable physical assets. The
      // Greensky run paired "my message" with a CIPC disclaimer and "my
      // resignation" with a company-secretary narrative as two asset owners.
      message: 1, call: 1, text: 1, sms: 1, voicemail: 1, conversation: 1, correspondence: 1,
      resignation: 1, decision: 1, dismissal: 1, termination: 1, appointment: 1,
      demand: 1, instruction: 1, confirmation: 1, approval: 1,
      claim: 1, submission: 1 };
    // A possessable asset is a concrete noun: not an -ing form, not a plural.
    function isAsset(a) { return !STOPN[a] && !/ing$/.test(a) && !/s$/.test(a); }
    var MY_G = /\bmy\s+([a-z][a-z-]{2,20})\b/g;
    var ENT_G = /\b([A-Z][A-Za-z&]+(?:\s+[A-Z][A-Za-z&]+){1,3})\s+([a-z][a-z-]{2,20})\b/g;
    var personal = {}, entity = {};
    function add(map, asset, rec) { (map[asset] = map[asset] || []).push(rec); }
    for (var b = 0; b < blocks.length; b++) {
      var W = String(blocks[b] || '');
      var m;
      MY_G.lastIndex = 0;
      while ((m = MY_G.exec(W)) !== null) {
        var a = m[1].toLowerCase();
        if (!isAsset(a)) continue;
        add(personal, a, { page: b + 1, quote: W.slice(Math.max(0, m.index - 70), m.index + m[0].length + 70).replace(/\s+/g, ' ').trim() });
      }
      ENT_G.lastIndex = 0;
      while ((m = ENT_G.exec(W)) !== null) {
        var a2 = m[2].toLowerCase();
        if (!isAsset(a2)) continue;
        add(entity, a2, { page: b + 1, ent: m[1], quote: W.slice(Math.max(0, m.index - 70), m.index + m[0].length + 70).replace(/\s+/g, ' ').trim() });
      }
    }
    for (var asset in personal) {
      if (!Object.prototype.hasOwnProperty.call(personal, asset) || !entity[asset]) continue;
      var P = personal[asset][0], Erec = entity[asset][0];
      // R4 (issue #379 ruling): a modifier misread as the asset ("my only")
      // or as the entity ("Only contract") is not two owners of one asset.
      // An attribution whose "entity" normalizes to stopwords and modifiers
      // names no entity at all; and the propositions must share substance:
      // normalized token overlap of "my <asset>" against "<entity> <asset>"
      // at 0.2 or more with at least one shared non-numeric content token.
      Erec = null;
      for (var ei = 0; ei < entity[asset].length; ei++) {
        var candidate = entity[asset][ei];
        if (!voCt06Tokens(candidate.ent).length) continue;
        if (!voCt06Overlap('my ' + asset, candidate.ent + ' ' + asset).keep) continue;
        Erec = candidate;
        break;
      }
      if (!Erec) continue;
      // Co-reference check (case-file review F001): "my forensic file" and
      // "Verum Omnis forensic format" share the token "forensic" but name
      // different referents. When both sides carry a head noun after the
      // asset, the head nouns must match; otherwise the pair is suppressed.
      var pHead = voCt06HeadNoun(P.quote, asset), eHead = voCt06HeadNoun(Erec.quote, asset);
      if (pHead && eHead && pHead !== eHead) continue;
      // A file is not an asset. When the head noun on either side names a
      // container or a format ("my forensic file", "the forensic format"), the
      // shared token describes a document, not property that can belong to
      // anyone. The 11 December 2026 case-file run reported "forensic" as an
      // asset on pages 22 and 23 on exactly that basis; the co-reference guard
      // above missed it because only one side carried a head noun.
      if (VO_CT06_CONTAINER_HEAD[pHead] || VO_CT06_CONTAINER_HEAD[eHead]) continue;
      findings.push({ type: 'CT06', severity: 4,
        evidence: 'The same asset ("' + asset + '") is claimed as personal property ("' + P.quote + '", p. ' + P.page + ') and attributed to an entity ("' + Erec.quote + '" — ' + Erec.ent + ', p. ' + Erec.page + '). One asset cannot be both a party\'s personal property and the entity\'s; whose it is — and what the invoice shows — is for the record, not the engine.',
        location: 'Page ' + P.page + ' vs Page ' + Erec.page });
    }
    return findings;
  },

  // ---- BATCH 5: shapes from the defamation record (case 2026-179949) -------
  // Each detector below is anchored to a real instance in the sealed record
  // (LH19 schedule / LH30 narrative / evidence schedule A7-A10 / the two
  // firms' letters of 7 and 9 July 2026) and is worded as an observation of
  // the record, never a conclusion of law.

  // D02D: billed for a period after the record says it ended. The narrative
  // pleads the lease ended 31 July 2026, yet INV98185 charges "Damages
  // October 2026" and INV68876/INV68913 charge August 2026; 87 months of
  // rent are claimed after the purported expiry. A charge for a period after
  // the claimed end is either an admission that it had not ended or a charge
  // that should not exist — which it is, is for the record, not the engine.
  // Codex review (PR #266): pair an end with a charge only when their
  // contexts share a distinguishing token — in a bundle spanning two matters,
  // Site A's lease ending in July must not pair with Site B's October rental.
  D02D_DETECT_BILLING_AFTER_CLAIMED_END: function(textBlocks) {
    var findings = [];
    var blocks = textBlocks || [];
    var MONTHS = { january: 1, february: 2, march: 3, april: 4, may: 5, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12 };
    var END_G = /\b(?:lease|tenancy|agreement|contract|occupation|employment|mandate|engagement|appointment|supply|membership)\b[^.\n]{0,200}?\b(?:terminated|came to an end|ended|expired|lapsed|cancelled|canceled|ceased)\b[^.\n]{0,120}?(\d{1,2})\s+(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{4})/gi;
    // Occupation is a possession period, not itself a monetary charge. Only
    // an actual billing/charge noun can found a post-termination billing lead.
    var CHARGE_G = /\b(?:rent|rental|invoice|damages|levy|instalment|installment|fee|charge)s?\b[^.\n]{0,80}?\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{4})/gi;
    // Distinguishing tokens only: party, site and instrument names. The
    // generic vocabulary of ends and charges (agreement, invoice, payment…)
    // is shared by EVERY matter in a bundle, so it cannot pair them.
    var STOPW = { lease: 1, tenancy: 1, agreement: 1, contract: 1, occupation: 1, employment: 1, mandate: 1, engagement: 1, appointment: 1, supply: 1, membership: 1, terminated: 1, ended: 1, expired: 1, lapsed: 1, cancelled: 1, canceled: 1, ceased: 1, invoice: 1, rental: 1, damages: 1, instalment: 1, installment: 1, charge: 1, charges: 1, payment: 1, payable: 1, amount: 1, period: 1, between: 1, parties: 1, plaintiff: 1, defendant: 1, respondent: 1, applicant: 1, effluxion: 1, pleaded: 1, particulars: 1, within: 1, presentation: 1, october: 1, january: 1, february: 1, march: 1, april: 1, june: 1, july: 1, august: 1, september: 1, november: 1, december: 1 };
    function ctxOf(W, i) {
      var win = W.slice(Math.max(0, i - 250), i + 250).toLowerCase().replace(/[^a-z\s]/g, ' ');
      var toks = win.split(/\s+/), ctx = {};
      for (var ti = 0; ti < toks.length; ti++) if (toks[ti].length >= 5 && !STOPW[toks[ti]]) ctx[toks[ti]] = 1;
      return ctx;
    }
    function snip(W, i) {
      var s = Math.max(0, i - 60), e = Math.min(W.length, i + 110);
      var t = W.slice(s, e).replace(/\s+/g, ' ').trim();
      return (s > 0 ? '…' : '') + t + (e < W.length ? '…' : '');
    }
    var ends = [], charges = [];
    for (var b = 0; b < blocks.length; b++) {
      var W = String(blocks[b] || '');
      var m;
      END_G.lastIndex = 0;
      while ((m = END_G.exec(W)) !== null) {
        ends.push({ key: parseInt(m[3], 10) * 12 + MONTHS[m[2].toLowerCase()], raw: m[1] + ' ' + m[2] + ' ' + m[3], page: b + 1, quote: snip(W, m.index), ctx: ctxOf(W, m.index) });
      }
      CHARGE_G.lastIndex = 0;
      while ((m = CHARGE_G.exec(W)) !== null) {
        // A month preceded by a day number is a full date ("from 7 July
        // 2026"), not a billing period — mora interest and dated events are
        // not period charges.
        var pre = m[0].slice(0, m[0].length - m[0].match(/(January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{4}$/i)[0].length);
        if (/\d\s*$/.test(pre)) continue;
        // An investigative checklist or evidence-gathering instruction ("Assemble
        // Roseville's fuel invoices spanning the March 2022 margin cut") is not
        // a bill raised for a period.
        var chargeCtx = W.slice(Math.max(0, m.index - 100), m.index + m[0].length);
        if (/\b(?:assemble|compile|obtain|collect|gather|request|subpoena|locate|retrieve|review|inspect|examine|audit|verify|reconcile|compare|secure|source|pull|extract|track|catalogue|catalog)\b/i.test(chargeCtx) ||
            /\b(?:action\s+item|next\s+step|checklist|to-?do|eviden(?:ce|tiary)\s+gap|investigation\s+step|document\s+request|discovery\s+request)\b/i.test(chargeCtx) ||
            /\bspanning\s+the\b/i.test(m[0])) continue;
        charges.push({ key: parseInt(m[2], 10) * 12 + MONTHS[m[1].toLowerCase()], raw: m[1] + ' ' + m[2], page: b + 1, quote: snip(W, m.index), ctx: ctxOf(W, m.index) });
      }
    }
    var seen = {};
    for (var e = 0; e < ends.length; e++) {
      for (var c = 0; c < charges.length; c++) {
        if (charges[c].key <= ends[e].key) continue;
        var shared = 0;
        for (var tk in ends[e].ctx) if (Object.prototype.hasOwnProperty.call(ends[e].ctx, tk) && charges[c].ctx[tk]) { shared = 1; break; }
        if (!shared) continue;
        var k = ends[e].key + '|' + charges[c].key;
        if (seen[k]) continue;
        seen[k] = 1;
        if (findings.length >= 6) return findings;
        findings.push({ type: 'CT51', severity: 4,
          evidence: 'The record says the relationship ended ' + ends[e].raw + ' ("' + ends[e].quote + '", p. ' + ends[e].page + ') yet a charge is raised for the later period of ' + charges[c].raw + ' ("' + charges[c].quote + '", p. ' + charges[c].page + '). A charge for a period after the claimed end is either an admission that it had not ended or a charge that should not exist; which it is, is for the record, not the engine.',
          location: ends[e].page === charges[c].page ? 'Page ' + ends[e].page : 'Page ' + ends[e].page + ' vs Page ' + charges[c].page });
      }
    }
    return findings;
  },

  // D01D: the same charge under two names. The record: INV68876 bills
  // "Rental August 2026" of R199,405.63 and INV68913 bills "Damages August
  // 2026" of the same R199,405.63. One charge for one period cannot be both
  // rent and damages — the label decides what must be proved for it. The
  // pair is caught only when the SAME amount AND the SAME period carry two
  // different charge-nouns; an amount match alone is coincidence too often.
  D01D_DETECT_RELABELLING_PAIR: function(textBlocks) {
    var findings = [];
    var blocks = textBlocks || [];
    var NOUN_G = /\b(rent|rental|damages|penalty|penalties|levy|deposit|refund|instalment|installment)\b/gi;
    var AMT_G = /R\s?(\d[\d, ]{0,14}\d(?:\.\d{2})?)/g;
    var MY_G = /\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{4})\b/gi;
    function amtVal(s) { return parseFloat(s.replace(/[,\s]/g, '')); }
    var mentions = [];
    for (var b = 0; b < blocks.length; b++) {
      var W = String(blocks[b] || '');
      NOUN_G.lastIndex = 0;
      var m;
      while ((m = NOUN_G.exec(W)) !== null) {
        var noun = m[1].toLowerCase();
        if (noun === 'rental') noun = 'rent';
        if (noun === 'penalties') noun = 'penalty';
        if (noun === 'installment') noun = 'instalment';
        var win = W.slice(Math.max(0, m.index - 60), m.index + 180);
        AMT_G.lastIndex = 0;
        var vals = {}, am;
        while ((am = AMT_G.exec(win)) !== null) vals[amtVal(am[1])] = am[1];
        MY_G.lastIndex = 0;
        var my = null, ym;
        while ((ym = MY_G.exec(win)) !== null) {
          // skip full dates ("7 July 2026"): a day number before the month
          // means the period is not a billing label
          if (/\d\s*$/.test(win.slice(0, ym.index))) continue;
          my = ym[1] + ' ' + ym[2];
          break;
        }
        if (!my) continue;
        mentions.push({ noun: noun, vals: vals, my: my, page: b + 1,
          quote: W.slice(Math.max(0, m.index - 60), m.index + m[0].length + 90).replace(/\s+/g, ' ').trim() });
      }
    }
    var seen = {};
    for (var a = 0; a < mentions.length; a++) {
      for (var c = 0; c < mentions.length; c++) {
        if (a === c) continue;
        var A = mentions[a], C = mentions[c];
        if (A.noun === C.noun || A.my !== C.my) continue;
        for (var v in A.vals) {
          if (!Object.prototype.hasOwnProperty.call(A.vals, v) || !C.vals[v]) continue;
          var k = [A.noun, C.noun].sort().join('|') + '|' + v + '|' + A.my;
          if (seen[k]) continue;
          seen[k] = 1;
          if (findings.length >= 5) return findings;
          findings.push({ type: 'CT01', severity: 4,
            evidence: 'The same amount of R' + A.vals[v] + ' for ' + A.my + ' is called "' + A.noun + '" in one place ("' + A.quote + '", p. ' + A.page + ') and "' + C.noun + '" in another ("' + C.quote + '", p. ' + C.page + '). One charge for one period cannot be both; which it truly is decides what must be proved for it — and that is for the record, not the engine.',
            location: A.page === C.page ? 'Page ' + A.page : 'Page ' + A.page + ' vs Page ' + C.page });
          break;
        }
      }
    }
    return findings;
  },

  // D07A: authority claimed, instrument absent. LH19 Contradiction 2: two
  // answering affidavits each depose "I am duly authorised" yet across the
  // whole filing no board resolution, power of attorney or written consent
  // is cited or annexed. The engine cannot know whether such an instrument
  // exists — only that none appears IN this record. Worded as the gap it is.
  // Gated on litigation language ("affidavit"/"deponent") so an ordinary
  // contract's "authorised signatory" clause stays silent.
  D07A_DETECT_UNEVIDENCED_AUTHORITY: function(textBlocks) {
    var findings = [];
    var blocks = textBlocks || [];
    var joined = blocks.join('\n');
    if (!/\b(?:affidavit|deponent|founding|answering)\b/i.test(joined)) return findings;
    var CLAIM_G = /\b(?:i\s+am\s+)?(?:duly\s+)?authori[sz]ed\s+to\s+(?:depose|bring|institute|launch)/gi;
    var INSTRUMENT_G = /\b(?:board|directors'?|members'?|shareholders'?|special|written|company)\s+resolution\b|\bresolution\b[^.;!?\n]{0,80}?\b(?:annexed|attached|furnished|provided|cited)\b|\bannexure\s+["']?[A-Z]{1,3}\d*["']?[^.;!?\n]{0,60}?\bresolution\b|\bpower\s+of\s+attorney\b/gi;
    var NEGATED_INSTRUMENT_BEFORE_RE = /\b(?:no|not|never|without|zero|missing|absence\s+of)\s+(?:(?:the|any|a|an)\s+)?(?:(?:board|directors'?|members'?|shareholders'?|special|written|company)\s+)?$/i;
    var NEGATED_INSTRUMENT_AFTER_RE = /\b(?:resolution|power\s+of\s+attorney|annexure)\b[^.;!?\n]{0,90}\b(?:not|never)\s+(?:(?:ever|been)\s+)*(?:attached|annexed|produced|provided|furnished|cited|executed)\b/i;
    var segs = voDetectDocuments(blocks) || [];
    function isAffidavitHead(text) {
      var t = String(text || '');
      return /^\s*(?:(?:first|second|third|fourth|further|additional|supplementary|supplemental|confirmatory|founding|answering|replying|responding|opposing|supporting|counter|joint|urgent|rejoinder|interlocutory)\s+){0,5}affidavit\b/i.test(t) ||
        /^\s*(?:[A-Z][A-Z0-9.'&-]*\s+){1,5}AFFIDAVIT\b/.test(t);
    }
    function segmentAt(page) {
      for (var s = 0; s < segs.length; s++) {
        if (page < segs[s].start || page > segs[s].end) continue;
        var known = { start: segs[s].start, end: segs[s].end };
        for (var prev = page; prev > known.start; prev--) {
          if (isAffidavitHead(blocks[prev - 1])) { known.start = prev; break; }
        }
        for (var next = page + 1; next <= known.end; next++) {
          if (isAffidavitHead(blocks[next - 1])) { known.end = next - 1; break; }
        }
        return known;
      }
      var start = page, end = page;
      if (page > 1 && !isAffidavitHead(blocks[page - 1])) start--;
      if (page < blocks.length && !isAffidavitHead(blocks[page])) end++;
      return { start: start, end: end, bounded: true };
    }
    function positiveInstrument(page) {
      var W = String(blocks[page - 1] || ''), m, count = 0;
      INSTRUMENT_G.lastIndex = 0;
      while ((m = INSTRUMENT_G.exec(W)) !== null) {
        // "No board resolution has ever been produced" records the absence;
        // it is not itself a resolution and must not suppress the finding.
        var before = W.slice(Math.max(0, m.index - 80), m.index);
        var attachedClause = W.slice(m.index, Math.min(W.length, m.index + 160)).split(/[.;!?\n]/)[0];
        if (NEGATED_INSTRUMENT_BEFORE_RE.test(before) || NEGATED_INSTRUMENT_AFTER_RE.test(attachedClause)) continue;
        count++;
      }
      return count;
    }
    var groups = {}, order = [];
    for (var b = 0; b < blocks.length; b++) {
      var W = String(blocks[b] || ''), m;
      CLAIM_G.lastIndex = 0;
      while ((m = CLAIM_G.exec(W)) !== null) {
        var seg = segmentAt(b + 1), key = seg.start + '|' + seg.end;
        if (!groups[key]) { groups[key] = { seg: seg, claims: [], instruments: 0 }; order.push(key); }
        groups[key].claims.push({ page: b + 1, quote: W.slice(Math.max(0, m.index - 60), m.index + m[0].length + 60).replace(/\s+/g, ' ').trim() });
      }
    }
    for (var gi = 0; gi < order.length; gi++) {
      var group = groups[order[gi]], gseg = group.seg;
      for (var p = gseg.start; p <= gseg.end; p++) group.instruments += positiveInstrument(p);
      if (!group.claims.length || group.instruments !== 0) continue;
      var first = group.claims[0], where = gseg.start === gseg.end ? ('page ' + gseg.start) :
        ((gseg.bounded ? 'the bounded window around the claim, pages ' : 'the same affidavit segment, pages ') + gseg.start + '-' + gseg.end);
      findings.push({ type: 'CT52', severity: 3,
        evidence: 'Authority to act is claimed ("' + first.quote + '", p. ' + first.page + (group.claims.length > 1 ? ' — ' + group.claims.length + ' such claim(s) in this scope' : '') + ') but no resolution, power of attorney or written consent is cited or annexed in ' + where + '. ' +
          (gseg.bounded ? 'The search is limited to this window; an instrument may appear elsewhere in the record. ' : 'A reference in another affidavit cannot supply this affidavit\'s instrument. ') +
          'An express statement that no instrument exists is not counted as the instrument. Whether an instrument exists, and what it authorises, is for a person to establish.',
        location: 'Page ' + first.page });
    }
    return findings;
  },

  // D07B: an instrument treated as operative with its execution blocks
  // blank. The record: a tripartite agreement under which R1.5m moved
  // carries three "SIGNED at ___" blocks, every one blank; a goodwill-
  // forfeiture MOU was never countersigned. A blank block alone is a
  // template; a blank block on an instrument the record elsewhere treats
  // as binding is the finding.
  D07B_DETECT_BLANK_SIGNATURE_BLOCKS: function(textBlocks) {
    var findings = [];
    var blocks = textBlocks || [];
    var BLANKS = [
      /\bSIGNED\s+at\s+(?:_{2,}|\.{3,}|…+|\[\s*•?\s*\])/i,
      /\bon\s+this\s+(?:_{2,}|\.{3,}|…+)\s+day\s+of\b/i,
      /\b(?:signature|deponent|witness(?:es)?|signed)\b\s*[:\-]?\s*(?:_{3,}|\.{4,}|…{2,})/i
    ];
    var INSTRUMENT_WORD = /\b(?:agreement|contract|memorandum|MOU|deed|lease|affidavit)\b/i;
    var OPERATIVE_G = /\b(?:in terms of|pursuant to|under|breach of|cancelled|terminated|bound by)\s+(?:the\s+|this\s+|that\s+)?(?:agreement|contract|memorandum|MOU|deed|lease)\b/i;
    // Codex review (PR #266): the operative check must sit near the blank
    // block, not anywhere in the record — a compiled bundle can hold an
    // operative lease AND an unrelated blank specimen, and the specimen is
    // not the instrument the record relies on. A ±10-page window keeps the
    // anchor (the tripartite's own payment clause is pages from its blank
    // blocks) and drops the unrelated specimen.
    for (var b = 0; b < blocks.length && findings.length < 3; b++) {
      var W = String(blocks[b] || '');
      if (!INSTRUMENT_WORD.test(W)) continue;
      var operative = false;
      for (var q = Math.max(0, b - 10); q <= Math.min(blocks.length - 1, b + 10); q++) {
        OPERATIVE_G.lastIndex = 0;
        if (OPERATIVE_G.test(String(blocks[q] || ''))) { operative = true; break; }
      }
      if (!operative) continue;
      var hit = null;
      for (var p = 0; p < BLANKS.length; p++) { var m = BLANKS[p].exec(W); if (m) { hit = m; break; } }
      if (!hit) continue;
      var quote = W.slice(Math.max(0, hit.index - 70), hit.index + hit[0].length + 70).replace(/\s+/g, ' ').trim();
      findings.push({ type: 'CT53', severity: 3,
        evidence: 'An execution block on this page is blank ("' + quote + '", p. ' + (b + 1) + ') while the record elsewhere treats the instrument as operative. A blank block alone is a template; a blank block on an instrument relied on is not. Whether a signed counterpart exists is for a person to establish.',
        location: 'Page ' + (b + 1) });
    }
    return findings;
  },
