
  // D21-D25: Cross-reference detectors
  D21_DETECT_MISSING_APPENDIX: function(textBlocks) {
    var findings = [];
    var appendixRefs = [];
    // "see Annexure A", "refer to Appendix 12", "as per Schedule B2". The LABEL
    // must be a genuine annexure label: an uppercase letter / short code (A, B2)
    // or a number (1, 12). OCR routinely splits the word itself --
    // "annexure" -> "annex ure", "annexures" -> "annex ure", "schedules" ->
    // "schedule s" -- and the lowercase tail ("ure", "ee", "s") was being
    // captured as a label, then reported as a phantom missing annexure (9 such
    // false positives on the 148-page scanned bundle). Requiring an
    // uppercase/numeric label rejects those OCR fragments. match[2] preserves
    // original case, so the case-sensitive test below is what does the filtering
    // (the /i regex alone would still accept "ure").
    var appendixRe = /(?:see|refer(?:red|ring)?\s+to|as\s+per|per|under|in|(?:attached|annexed|enclosed)(?:\s+(?:hereto|herewith))?(?:\s+(?:and\s+)?marked)?(?:\s+as)?|marked(?:\s+as)?)\s+["'“‘]?(appendix|annexures?|annex|schedules?|exhibits?)\s*([A-Za-z]{1,3}\d{0,3}|\d{1,3})\b/gi;
    for (var i = 0; i < textBlocks.length; i++) {
      var match;
      while ((match = appendixRe.exec(textBlocks[i])) !== null) {
        var label = match[2];
        // Genuine label: uppercase letters (<=3) optionally trailed by digits, or
        // a bare number. Lowercase fragments (OCR word-splits) are rejected.
        if (!/^[A-Z]{1,3}\d{0,3}$/.test(label) && !/^\d{1,3}$/.test(label)) continue;
        appendixRefs.push({ label: label.toLowerCase(), ref: (match[1] + ' ' + label).toLowerCase(), page: i });
      }
    }
    // The reference is satisfied if the SAME label appears as a heading anywhere
    // beside any annexure-kind word (annexure/annex/appendix/schedule/exhibit) --
    // tolerant of the keyword variant so "refer to Annex A" is not reported
    // missing merely because the heading reads "Annexure A".
    var fullText = textBlocks.join(' ').toLowerCase();
    for (var j = 0; j < appendixRefs.length; j++) {
      var lbl = appendixRefs[j].label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      var headingRe = new RegExp('(?:appendix|annexures?|annex|schedules?|exhibits?)\\s*' + lbl + '\\b', 'g');
      var occurrences = (fullText.match(headingRe) || []).length;
      // >=2 occurrences means the label appears somewhere beyond the reference
      // itself (i.e. it resolves). Only 1 occurrence => referenced but absent.
      var resolved = occurrences >= 2;
      var refText = String(textBlocks[appendixRefs[j].page] || '');
      // Roman I and Arabic 1 are the same schedule number. Where the contract
      // expressly says "Base Schedule, being Annexure 1", substantive schedule
      // content resolves Annexure I even when the schedule page has no heading.
      if (!resolved && /^(?:annexures?|annex)\s+(?:i|1)$/.test(appendixRefs[j].ref) &&
          /base\s+schedule\s*,?\s*being\s+annexure\s*1\b/i.test(fullText) &&
          /applicable\s+advertising\s+fund\s+contribution\s+rates?|franchise\s+fees?|royalty\s+rates?/i.test(fullText)) resolved = true;
      // CIPC incorporation forms put Annexure A's content on the following
      // CoR 14.1A page without repeating the words "Annexure A". Resolve the
      // reference only when both the reference and next page name that content.
      if (!resolved && /^(?:annexures?|annex)\s+a$/.test(appendixRefs[j].ref) &&
          /initial\s+directors?/i.test(refText) && appendixRefs[j].page + 1 < textBlocks.length &&
          /initial\s+director\s+details/i.test(String(textBlocks[appendixRefs[j].page + 1] || '')) &&
          /full\s+name/i.test(String(textBlocks[appendixRefs[j].page + 1] || ''))) resolved = true;
      if (!resolved) {
        findings.push({ type: 'CT31', severity: 3,
          evidence: 'Referenced "' + appendixRefs[j].ref + '" not found in document',
          location: 'Page ' + (appendixRefs[j].page + 1) });
      }
    }
    return findings;
  },

  D22_DETECT_INVALID_LEGAL_REF: function(textBlocks) {
    var findings = [];
    var legalRe = /\b(section|regulation|act|rule)\s+(\d+[A-Z]*)\s+(?:of|in)\s+(?:the\s+)?([A-Za-z\s]+(?:Act|Regulations|Rules))/gi;
    var fullText = textBlocks.join(' ');
    var match;
    while ((match = legalRe.exec(fullText)) !== null) {
      // Flag if section number seems invalid (>500 for most acts)
      var sectionNum = parseInt(match[2]);
      // "Section 1987 of Illinois" is the Franchise Disclosure Act of 1987: a
      // year after "Act"/"of" is a date, not a section (annexure EB, CT33).
      if (sectionNum >= 1900 && sectionNum <= 2100) continue;
      if (sectionNum > 500) {
        findings.push({ type: 'CT33', severity: 3,
          evidence: 'Suspiciously high section number: Section ' + match[2] + ' of ' + match[3],
          location: 'Full document' });
      }
    }
    return findings;
  },

  D23_DETECT_PROCEDURE_BREACH: function(textBlocks) {
    var findings = [];
    var lowerBlocks = textBlocks.map(function (t) { return String(t || '').toLowerCase(); });
    var fullText = lowerBlocks.join(' ');
    // Only flag an EXPLICIT statement that a required procedure was NOT followed.
    // The previous version flagged "may require witness but none found" whenever
    // the word "agreement" appeared without "witness" -- absence of a keyword is
    // not evidence of a breach, and it fired on clean documents. Inventing a
    // procedural breach is a fabricated allegation, the worst thing a forensic
    // detector can do, so this now keys on the breach being stated in the text.
    var breaches = VO_PROCEDURE_BREACHES;
    for (var i = 0; i < breaches.length; i++) {
      var occurrence = breaches[i].re.exec(fullText);
      if (occurrence) {
        findings.push({ type: 'CT35', severity: 4,
          evidence: breaches[i].msg, location: 'Full document',
          procedureOccurrence: { offset: occurrence.index, length: occurrence[0].length } });
      }
    }
    return findings;
  },

  // D24-D28: Contact/location detectors
  D24_DETECT_ADDRESS_CONFLICT: function(textBlocks) {
    var findings = [];
    // Street name bounded to letters/spaces on one line (no newlines, max ~30
    // chars) so it cannot swallow OCR blobs. The old greedy [A-Za-z\s]+ matched
    // across lines and produced 276 phantom "addresses" on a scanned bundle.
    var addressRe = /\b\d{1,4}\s+[A-Za-z][A-Za-z ]{2,30}?\b(?:Street|St|Avenue|Ave|Road|Rd|Lane|Ln|Drive|Dr|Way|Boulevard|Blvd)\b/gi;
    var records = [];
    for (var i = 0; i < textBlocks.length; i++) {
      var match;
      var block = String(textBlocks[i] || '');
      addressRe.lastIndex = 0;
      while ((match = addressRe.exec(block)) !== null) {
        // The signal is ONE PARTY at two addresses -- the worker's own
        // definition of CT36 is "the same party is given conflicting
        // addresses". Counting distinct addresses across the document does not
        // do that: a judgment names the applicant's address and the
        // respondent's, and the sworn affidavit of 2 July 2026 was flagged as an
        // address contradiction for carrying "2005 Paul Road" (Kevin Keith
        // Lapperman, the applicant) beside "19 Wingate Avenue" (Liam Anthony
        // Highcock, the respondent). Each address is bound to the nearest named
        // person before the match, and only a person with two addresses counts.
        var pre = block.slice(Math.max(0, match.index - 220), match.index);
        var names = pre.match(/\b[A-Z][a-z]{1,}(?:\s+[A-Z][a-z]{1,}){0,3}\b/g) || [];
        var who = names.length ? names[names.length - 1].toLowerCase().replace(/\s+/g, ' ').trim().split(' ').pop() : '';
        records.push({ addr: match[0].toLowerCase().replace(/\s+/g, ' ').trim(), who: who, page: i + 1 });
      }
    }
    var unique = {};
    for (var r0 = 0; r0 < records.length; r0++) unique[records[r0].addr] = true;
    var addrList = Object.keys(unique);
    // An implausibly high count is OCR/regex noise, not evidence, so it is
    // suppressed rather than reported as "276 different addresses".
    if (addrList.length < 2 || addrList.length > 40) return findings;
    var byPerson = {};
    for (var r1 = 0; r1 < records.length; r1++) {
      if (!records[r1].who) continue;
      (byPerson[records[r1].who] = byPerson[records[r1].who] || {})[records[r1].addr] = true;
    }
    var conflicts = [], pages = [];
    for (var person in byPerson) {
      if (!Object.prototype.hasOwnProperty.call(byPerson, person)) continue;
      var addrs = Object.keys(byPerson[person]);
      if (addrs.length < 2) continue;
      conflicts.push({ person: person, addrs: addrs });
      for (var r2 = 0; r2 < records.length; r2++) {
        if (records[r2].who !== person) continue;
        if (pages.indexOf(records[r2].page) === -1) pages.push(records[r2].page);
      }
    }
    if (conflicts.length) {
      pages.sort(function (a, b) { return a - b; });
      findings.push({ type: 'CT36', severity: 2,
        evidence: conflicts.length + ' part' + (conflicts.length === 1 ? 'y is' : 'ies are') + ' given more than one address: ' +
          conflicts.map(function (c) { return c.person + ' at ' + c.addrs.join(' and '); }).join('; ') +
          '. Which address is current is for the record, not the engine.',
        location: 'Page ' + pages.join(', ') });
    }
    return findings;
  },

  // A correspondence bundle always carries many email domains (the bank's,
  // the customer's, a clinic's, a webmail provider's): listing them was not a
  // contradiction, and the evidence-bundle-2-docs run sealed "Multiple email
  // domains: standardbank.co.za, gmail.com, …" as a finding, with the seal
  // footer's own domain among them. The signal that IS a contact-detail
  // mismatch is a LOOKALIKE: a domain one or two characters from another in
  // the same record ("standandbank.co.za" beside "standardbank.co.za"),
  // which is how an impersonation address is built. Guards: both domains must
  // be read from a text page (OCR manufactures lookalikes by mis-reading
  // characters); the platform's own seal footer is boilerplate, never a
  // contact; a domain that merely prefixes another is a truncated read of it.
  D25_DETECT_CONTACT_MISMATCH: function(textBlocks) {
    var findings = [];
    // Registration under these suffixes is restricted to government bodies,
    // so a fraudster cannot hold a lookalike under one of them. Two domains are
    // exempt only when BOTH sit under a listed restricted suffix ("dmre.gov.za"
    // / "dmpr.gov.za"); "sars.gov.za" beside "sars.go.za", "sars.gov.io" or
    // "nta.go.to" still fires, because the second suffix is not restricted.
    var VO_GOV_SUFFIX = { 'gov.za': 1, 'mil.za': 1, 'gov.uk': 1, 'gc.ca': 1, 'gov.au': 1, 'govt.nz': 1, 'gov.in': 1, 'gov.ng': 1, 'go.ke': 1, 'go.jp': 1, 'gov.sg': 1, 'gouv.fr': 1, 'gob.mx': 1, 'gob.es': 1, 'gov.br': 1, 'gov.ae': 1, 'gov.cn': 1, 'gov.il': 1, 'gov.ie': 1, 'gov.bw': 1, 'gov.na': 1, 'gov.zw': 1, 'gov.zm': 1, 'gov.ls': 1, 'gov.sz': 1, 'gov.mz': 1, 'go.tz': 1, 'go.ug': 1 };
    var voGovSuffix = function (dom) {
      var parts = dom.split('.');
      if (parts.length >= 2 && (parts[parts.length - 1] === 'gov' || parts[parts.length - 1] === 'mil')) return parts[parts.length - 1];
      var two = parts.slice(-2).join('.');
      return VO_GOV_SUFFIX[two] ? two : null;
    };
    var emailRe = /\b[A-Za-z0-9._%+-]+@([A-Za-z0-9.-]+\.[A-Za-z]{2,})\b/g;
    var byDomain = {};
    for (var i = 0; i < textBlocks.length; i++) {
      var raw = String(textBlocks[i] || '');
      var isOcr = /^\s*\[OCR\]/.test(raw);
      var t = raw.replace(VO_SEAL_BOILERPLATE_RE, ' ');
      var match;
      emailRe.lastIndex = 0;
      while ((match = emailRe.exec(t)) !== null) {
        var dom = match[1].toLowerCase().replace(/^www\./, '').replace(/\.+$/, '');
        var d = byDomain[dom] || (byDomain[dom] = { pages: [], text: false });
        if (d.pages.indexOf(i + 1) === -1) d.pages.push(i + 1);
        if (!isOcr) d.text = true;
      }
    }
    var domains = Object.keys(byDomain).sort();
    var fmtPages = function (pgs) { return pgs.length > 4 ? pgs.slice(0, 4).join(', ') + ' and ' + (pgs.length - 4) + ' more' : pgs.join(', '); };
    // Collect qualifying lookalike EDGES, then group the domains those edges
    // connect into clusters. A correspondence bundle with gmail.com, gmall.com,
    // ymail.com and ymail.coi within one or two characters of each other is ONE
    // cluster of lookalikes, not six separate findings (the Louw v Naidoo run
    // emitted six, each then fanned out across every name on its pages). One
    // finding per cluster; a two-domain cluster keeps the original "A beside B"
    // wording so the record and the regressions are unchanged.
    var parent = {}, edge = {};
    var find = function (x) { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
    var unite = function (x, y) { parent[find(x)] = find(y); };
    for (var a = 0; a < domains.length; a++) {
      for (var b = a + 1; b < domains.length; b++) {
        var da = domains[a], db = domains[b];
        if (!byDomain[da].text || !byDomain[db].text) continue;
        if (da.length < 8 || db.length < 8) continue;
        if (db.indexOf(da) === 0 || da.indexOf(db) === 0) continue;
        // Two domains under restricted government suffixes are never a
        // fraudster's lookalike: "dmre.gov.za" and "dmpr.gov.za" are one renamed
        // department, listed together for one mailbox.
        if (voGovSuffix(da) && voGovSuffix(db)) continue;
        var dist = voEditDistance(da, db);
        if (dist < 1 || dist > 2) continue;
        // Strip multi-part public suffixes (.co.za, .co.uk, .com.au, etc.) so
        // two distinct short domains under a shared public suffix ("law.co.za"
        // vs "lawfr.co.za") are not flagged as lookalikes merely because the
        // suffix inflates their length past 8 chars.
        var pubSufRe = /\.(?:co|org|net|web|ac|nom|gov|mil|edu|com)\.[a-z]{2}$|\.[a-z]{2,}$/;
        var sufA = (da.match(pubSufRe) || [''])[0];
        var sufB = (db.match(pubSufRe) || [''])[0];
        if (sufA && sufA === sufB) {
          var labA = da.slice(0, da.length - sufA.length);
          var labB = db.slice(0, db.length - sufB.length);
          if (dist >= 2 && Math.min(labA.length, labB.length) < 4) continue;
          if (dist >= 2 && (labB.indexOf(labA) === 0 || labA.indexOf(labB) === 0 ||
              (labA.length <= labB.length ? labB.slice(labB.length - labA.length) === labA : labA.slice(labA.length - labB.length) === labB))) continue;
        }
        if (!(da in parent)) parent[da] = da;
        if (!(db in parent)) parent[db] = db;
        unite(da, db);
        edge[da + '|' + db] = dist;
      }
    }
    var clusters = {};
    Object.keys(parent).forEach(function (d) { var r = find(d); (clusters[r] || (clusters[r] = [])).push(d); });
    Object.keys(clusters).sort().forEach(function (r) {
      var members = clusters[r].sort();
      var pageOf = function (dom) { return byDomain[dom].pages; };
      var union = [];
      members.forEach(function (dom) { pageOf(dom).forEach(function (p) { if (union.indexOf(p) === -1) union.push(p); }); });
      union.sort(function (x, y) { return x - y; });
      var loc = 'Page ' + (union.length > 8 ? union.slice(0, 8).join(', ') + ' and ' + (union.length - 8) + ' more' : union.join(', '));
      var ev;
      if (members.length === 2) {
        var d0 = members[0], d1 = members[1], dd = edge[d0 + '|' + d1];
        ev = 'Lookalike email domain: "' + d0 + '" (p. ' + fmtPages(pageOf(d0)) + ') beside "' + d1 + '" (p. ' + fmtPages(pageOf(d1)) + ') — ' +
          dd + ' character' + (dd === 1 ? '' : 's') + ' apart; confirm which is genuine before relying on messages from either';
      } else {
        ev = 'Lookalike email domains in one record: ' +
          members.map(function (dom) { return '"' + dom + '" (p. ' + fmtPages(pageOf(dom)) + ')'; }).join(', ') +
          ' — each within one or two characters of another; confirm which is genuine before relying on messages from any of them';
      }
      findings.push({ type: 'CT37', severity: 3, evidence: ev, location: loc, pages: union.slice() });
    });
    return findings;
  },

  D26_DETECT_JURISDICTIONAL_ISSUE: function(textBlocks) {
    // Naming more than one jurisdiction is not an impossibility — every
    // cross-border matter (parties in two countries, agreements spanning both)
    // does it, so scoring it as a MEDIUM finding was guaranteed noise. An
    // external reviewer of the Greensky report called it out as "not a finding
    // at all", and they were right. The observation is still worth recording
    // for context, so it is emitted as an UNSCORED context note (contextOnly)
    // that the engine routes into the extraction notes, never the findings.
    var findings = [];
    var fullText = textBlocks.join(' ').toLowerCase();
    var jurisdictions = [
      ['south africa','dubai','uae','u.k','u.s.a','australia','india'],
      ['high court','magistrate','supreme court','federal court']
    ];
    var foundJurisdictions = [];
    for (var i = 0; i < jurisdictions[0].length; i++) {
      if (fullText.indexOf(jurisdictions[0][i]) !== -1) foundJurisdictions.push(jurisdictions[0][i]);
    }
    if (foundJurisdictions.length > 1) {
      findings.push({ type: 'CT38', severity: 0, contextOnly: true,
        evidence: 'Context: multiple jurisdictions are referenced (' + foundJurisdictions.join(', ') + ') — expected in a cross-border matter and not recorded as a finding.',
        location: 'Full document' });
    }
    return findings;
  },

  // D27-D30: Evidence/witness detectors
  D27_DETECT_CUSTODY_GAP: function(textBlocks) {
    // A custody GAP only exists where custody documentation is EXPECTED. The
    // old check counted five hand-over phrases across the whole document and
    // flagged any compilation of emails/screenshots as an "incomplete chain of
    // custody" — technically wrong for a bundle, as an external reviewer noted.
    // Now: silent unless the document itself claims chain-of-custody
    // procedures; and when it does, the finding quotes that claim with its page.
    var findings = [];
    var CUSTODY_CONTEXT = /\bchain\s+of\s+custody\b|\bcustody\s+(?:log|register|record)\b|\bevidence\s+(?:register|bag|locker|log)\b|\bexhibit\s+register\b/gi;
    // A mention of ANOTHER document that records custody is not this
    // document claiming a custody procedure: "my supporting affidavit
    // recording the forensic collection and the chain of custody
    // (VO-E543924CB79B)" names an affidavit filed elsewhere, and was sealed as
    // a custody gap because this narrative did not itself list five hand-over
    // steps (evidence-bundle-7-docs, 5 October 2026). Such a mention is
    // skipped: a document (affidavit, certificate, annexure, exhibit, report,
    // statement, register) said to record or set out the custody just before
    // it, or a seal id, annexure or exhibit reference right after it.
    var REF_BEFORE = /\b(?:affidavit|certificate|annexure|annex|exhibit|report|statement|register|log|record)s?\b[^.;]{0,80}\b(?:record(?:s|ed|ing)?|set(?:s|ting)?\s+out|describ(?:es|ed|ing)|document(?:s|ed|ing)|deal(?:s|ing)?\s+with|explain(?:s|ed|ing)?|cover(?:s|ing)?)\b[^.;]{0,60}$/i;
    var REF_AFTER = /^[^.;]{0,30}\((?:VO-[0-9A-F]{6,}|Annexure|Annex|Exhibit|CB\d|[A-Z]{1,3}\d{1,3}\b)/i;
    // A document that speaks of ITSELF is not a reference to another one:
    // "This affidavit records the chain of custody", "In this statement I set
    // out the chain of custody" are this document's own custody claims, and
    // are checked (the review of 5 October 2026).
    var SELF_NOUN = /\b(?:this|these|the\s+present)\s+(?:affidavit|certificate|annexure|annex|exhibit|report|statement|register|log|record)s?\b[^.;]{0,80}$/i;
    var SELF_FIRST = /\b(?:I|[Ww]e)\s+(?:have\s+|hereby\s+)?(?:record(?:ed)?|set(?:\s+out)?|describe[ds]?|document(?:ed)?|deal\s+with|explain(?:ed)?|cover(?:ed)?)\b[^.;]{0,60}$/;
    var ctxPage = 0, ctxSnippet = '';
    for (var b = 0; b < textBlocks.length && !ctxPage; b++) {
      var t = textBlocks[b] || '', m;
      CUSTODY_CONTEXT.lastIndex = 0;
      while ((m = CUSTODY_CONTEXT.exec(t)) !== null) {
        var pre = t.substring(Math.max(0, m.index - 160), m.index);
        var post = t.substring(m.index + m[0].length, m.index + m[0].length + 40);
        if ((REF_BEFORE.test(pre) && !SELF_NOUN.test(pre) && !SELF_FIRST.test(pre)) || REF_AFTER.test(post)) continue;
        // A GUARANTEE of custody is not a RECORD of custody. The Southbridge
        // bundle carries a passage about the platform: "This architecture
        // ensures that all court-ready records are immutable, with a verifiable
        // chain of custody that adheres to globally recognized standards" --
        // counted as a custody gap because a 298-page case file does not list
        // "received by / handed to / transferred to". A design claim about what
        // the software does cannot be answered by hand-over steps.
        var guaranteeProbe = (pre.slice(-80) + ' ' + m[0] + ' ' + post).toLowerCase();
        if (/\bverifiable\b|\bimmutable\b|\bguarantee[sd]?\b|\btamper-proof\b|\badheres?\s+to\b|\bglobally\s+recogni[sz]ed\s+standards\b|\bconformance\b/.test(guaranteeProbe)) continue;
        // Only a claim that THIS record logs custody counts. A sentence about
        // what custody standards require, or what a product conforms to, is not
        // a custody register and cannot be short of hand-over steps. The
        // Southbridge bundle's sole custody mention was "Conformance with
        // international standards for forensic chain of custody and legal
        // admissibility issues" -- product marketing in a 298-page case file.
        var claimTail = m[0] + ' ' + post.slice(0, 60);
        var selfClaim = SELF_NOUN.test(pre) || SELF_FIRST.test(pre) ||
          /\b(?:register|log|ledger|schedule)\b/i.test(m[0] + ' ' + post.slice(0, 40)) ||
          // "The chain of custody of the exhibits is recorded below" is this
          // document pointing at its own record.
          /\b(?:is|are)\s+(?:recorded|set\s+out|documented|logged|maintained|kept)\b/i.test(claimTail) ||
          /\b(?:below|herein|in\s+this\s+(?:document|record|statement|affidavit|schedule))\b/i.test(post.slice(0, 60));
        if (!selfClaim) continue;
        ctxPage = b + 1;
        ctxSnippet = t.substring(Math.max(0, m.index - 60), Math.min(t.length, m.index + m[0].length + 60)).replace(/\s+/g, ' ').trim();
        break;
      }
    }
    if (!ctxPage) return findings;
    var fullText = textBlocks.join(' ').toLowerCase();
    var custodyTerms = ['received by','handed to','transferred to','logged by','signed for'];
    var found = [];
    for (var i = 0; i < custodyTerms.length; i++) {
      if (fullText.indexOf(custodyTerms[i]) !== -1) found.push(custodyTerms[i]);
    }
    if (found.length < 3) {
      findings.push({ type: 'CT39', severity: 2,
        evidence: 'Chain-of-custody documentation is claimed ("…' + ctxSnippet + '…", page ' + ctxPage + ') but only ' + found.length + ' of ' + custodyTerms.length + ' expected hand-over steps (received by / handed to / transferred to / logged by / signed for) appear where the claim is made',
        location: 'Page ' + ctxPage });
    }
    return findings;
  },

  D28_DETECT_WITNESS_CONFLICT: function(textBlocks) {
    var findings = [];
    var fullText = textBlocks.join(' ').toLowerCase();
    // Look for phrases suggesting conflicting accounts
    var conflictMarkers = [
      'however the witness','contrary to','in contrast','on the other hand',
      'the witness stated','according to the witness'
    ];
    var count = 0;
    for (var i = 0; i < conflictMarkers.length; i++) {
      if (fullText.indexOf(conflictMarkers[i]) !== -1) count++;
    }
    if (count >= 3) {
      findings.push({ type: 'CT40', severity: 3,
        evidence: count + ' witness conflict markers found',
        location: 'Witness statements' });
    }
    return findings;
  },

  D29_DETECT_SCOPE_CREEP: function(textBlocks) {
    var findings = [];
    var fullText = textBlocks.join(' ').toLowerCase();
    var originalScope = fullText.match(/\b(scope of work|scope of services|what is included)\b/gi);
    var expandedTerms = fullText.match(/\b(additionally|furthermore|including but not limited to|etc|and so on)\b/gi);
    if (originalScope && expandedTerms && expandedTerms.length > 5) {
      findings.push({ type: 'CT07', severity: 2,
        evidence: 'The record carries ' + originalScope.length + ' scope reference(s) against ' + expandedTerms.length + ' scope-expansion phrase(s); read them together to establish whether the scope grew beyond the original grant',
        location: 'Full document' });
    }
    return findings;
  },

  D30_DETECT_TERM_DEFINITION_CONFLICT: function(textBlocks) {
    var findings = [];
    // A real defined term is a quoted phrase or a content word — not a function
    // word. The old rule matched any \w+ before "means", so "by means of" and
    // "this means that" were reported as defined terms "by" and "this". Guard
    // with a stoplist, a length floor, and reject the "means of" grammar.
    var TERM_STOP = { the:1, this:1, that:1, those:1, these:1, then:1, than:1,
      by:1, of:1, to:1, in:1, on:1, at:1, for:1, and:1, nor:1, or:1, but:1,
      any:1, all:1, such:1, each:1, both:1, either:1, it:1, its:1, is:1, are:1,
      was:1, were:1, be:1, been:1, as:1, so:1, if:1, which:1, who:1, whom:1,
      shall:1, will:1, may:1, must:1, agreement:1, party:1, parties:1, clause:1,
      section:1, hereto:1, herein:1, hereof:1, thereof:1, herewith:1,
      // "by other means", "by similar means", "by whatever means": the noun
      // "means", not a definition (annexure EB sealed "other" as a term).
      other:1, others:1, similar:1, appropriate:1, reasonable:1, suitable:1,
      alternative:1, electronic:1, lawful:1, legal:1, available:1, necessary:1,
      proper:1, several:1, various:1, whatever:1, following:1, foregoing:1,
      above:1, below:1, said:1, same:1, certain:1, only:1, also:1, otherwise:1,
      effective:1, adequate:1, normal:1, usual:1, ordinary:1, general:1,
      particular:1, specific:1, further:1, additional:1, express:1, implied:1,
      written:1, sufficient:1, practicable:1, possible:1, prior:1, fair:1 };
    // A defined term is the WHOLE quoted phrase, or a run of Capitalised words:
    // 'Accommodation Rental' and 'All Fuels Computer System Rental' are two
    // terms, not two definitions of "rental" (annexure EB sealed five such
    // CT08 rows: 'rental', 'fees', 'equipment', 'fuel', 'products'). Straight
    // and curly double and single quotes are all read; an apostrophe inside a
    // word is not a quote (the opening quote must follow a space or bracket).
    // The opening and closing quote need not match: a typeset agreement opens
    // with " and closes with ' ("Astron Motor Fuel' means …), and the
    // evidence-bundle-4 run then read the inner words "Motor Fuel'" as the
    // term and set them against the real "Motor Fuel" definition. Any opener
    // (after a space or bracket), any closer, no inner quote except a
    // possessive apostrophe; the key drops the quotes and the spaces inside.
    // A matched double-quote pair is read first, whatever it holds inside
    // ("Shareholders' Agreement", "Lessees' Improvements" — a plural
    // possessive is not a closing quote); the mixed pair follows.
    var definitionRe = /(?:^|[\s(\[])(?:("[^"“”\n]{2,80}"|“[^"“”\n]{2,80}”|["“'‘]\s?(?:[^"“”'‘’\n]|['’](?=[A-Za-z])){2,80}["”'’])|([a-z][a-z'-]{3,}(?:\s+[a-z][a-z'-]{2,}){0,3}))\s+(?:shall mean|means|is defined as|refers to)\b(?!\s+of\b)/gi;
    // Is the position at the end of `span` inside a quoted phrase that was
    // opened and never closed (a closer OCR dropped: `"Astron Motor Fuel
    // means …`)? Counted from the last clause boundary; no lookbehind.
    function voInsideOpenQuote(span) {
      // A term may wrap onto the next line, so a line break is folded, not
      // a boundary; the clause ends at ";" or ". ". OCR draws an opener as
      // two apostrophes, a backtick, or an apostrophe before a space.
      var t = String(span || '').replace(/\s+/g, ' ');
      var cut = Math.max(t.lastIndexOf(';'), t.lastIndexOf('. '));
      t = t.slice(cut + 1);
      var open = 0;
      for (var k = 0; k < t.length; k++) {
        var c = t.charAt(k), prev = k > 0 ? t.charAt(k - 1) : ' ', next = k + 1 < t.length ? t.charAt(k + 1) : ' ';
        var next2 = k + 2 < t.length ? t.charAt(k + 2) : ' ';
        if (c === '"') { open = open > 0 ? open - 1 : open + 1; continue; }
        if (c === '“' || c === '`') { open++; continue; }
        if (c === '”') { if (open > 0) open--; continue; }
        if (c === "'" || c === '‘' || c === '’') {
          if (/[\s(\[]/.test(prev) && (c === "'" && next === "'")) { open++; k++; continue; } // '' drawn for "
          if (/[\s(\[]/.test(prev) && (/[A-Za-z]/.test(next) || (next === ' ' && /[A-Za-z]/.test(next2)))) { open++; continue; } // an opener
          if (/[A-Za-z]/.test(prev) && !/[A-Za-z]/.test(next) && open > 0) { open--; continue; } // a closer (not a possessive)
        }
      }
      return open > 0;
    }
    // A definition the page CITES from another instrument ("In terms of
    // clause 1.36 of the Franchise Agreement, "Goodwill" means …" in a
    // pleading) is not this document's own definition.
    var CITED_DEFINITION_RE = /\b(?:in\s+terms\s+of|pursuant\s+to|under|per|as\s+defined\s+in|as\s+per|defines?|definition\s+(?:in|of|at))\b[^;\n]{0,60}\b(?:clause|section|paragraph|annexure|agreement|schedule|deed|lease|mou)\b[^;\n]{0,40}$/i;
    // "Defined twice" is NOT a contradiction — a definitions chapter restated in
    // an index, or the same agreement bound twice into a bundle, defines every
    // term twice, IDENTICALLY (a real run produced 25 such non-findings from one
    // glossary). The conflict exists only when the DEFINITIONS DIFFER, so the
    // definition's own words are captured and compared; identical text stays
    // silent, and a real conflict now quotes both versions (PD2/PD16).
    //
    // OCR noise must not manufacture a conflict. A duplicated agreement re-read
    // by OCR yields "CAL TEX" for "CALTEX", "thari" for "than", "portions" for
    // "portion", or a copy cut one letter shorter — and exact comparison then
    // reports identical definitions as differing (8 such false facts in one
    // real 330-page bundle). So: compare letters-and-digits only, over the
    // shared length, and require a MATERIAL difference — more than 10% edit
    // distance. OCR jitter perturbs a character or two; a real conflict
    // rewrites the wording ("Expiration Date" vs "Termination Date" still
    // fires; "other than" vs "other thari" stays silent).
    // (The shared module-scope voEditDistance is used here — a local copy once
    // shadowed it inside D30, so a fix to one would silently not reach the
    // other.)
    // One definition read twice by OCR differs only in misread letters,
    // scattered from its first word: "auy information thai car be wed
    // directly" and "avy Information fiat cor 03 used directiy" (Combine 06
    // April 2026, pp. 649 and 652). Two definitions whose opening forty
    // letters agree exactly and that part later ("… supplied by the
    // Franchisor to the Franchisee for resale" / "… supplied by the Franchisor
    // including lubricants") are two different definitions, read cleanly: the
    // strict test above decides them. So the OCR allowance applies only when
    // the opening itself carries the recogniser's errors (at most four in ten).
    function voDefSameReadTwice(prev, snippet, ocr) {
      if (!ocr) return false;
      var ca = String(prev.snippet).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 40);
      var cb = String(snippet).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 40);
      var n = Math.min(ca.length, cb.length);
      if (n < 20 || ca.slice(0, n) === cb.slice(0, n)) return false;
      return voEditDistance(ca.slice(0, n), cb.slice(0, n)) / n <= 0.4;
    }
    // Two definitions of "the Premises" that name different properties (Lot
    // 967 Port Edward, Lot 26 Bluff) belong to two agreements over two sites,
    // bound into one bundle (Combine 06 April 2026, pp. 641 and 644).
    function voDefDifferentProperties(a, b) {
      var ids = function (t) {
        var out = [], m, re = /\b(?:lot|erf|portion|stand|farm|sub(?:division)?|remainder\s+of\s+(?:lot|erf))\s*(?:no\.?\s*)?(\d{1,6})/gi;
        while ((m = re.exec(String(t))) !== null) out.push(m[0].toLowerCase().replace(/\s+/g, ' '));
        return out;
      };
      var ia = ids(a), ib = ids(b);
      if (!ia.length || !ib.length) return false;
      for (var x = 0; x < ia.length; x++) if (ib.indexOf(ia[x]) !== -1) return false;
      return true;
    }
    function voMateriallyDiffer(a, b) {
      var ca = String(a).toLowerCase().replace(/[^a-z0-9]/g, '');
      var cb = String(b).toLowerCase().replace(/[^a-z0-9]/g, '');
      var shared = Math.min(ca.length, cb.length);
      if (shared < 12) return false; // too little text to establish a conflict
      ca = ca.slice(0, shared); cb = cb.slice(0, shared);
      if (ca === cb) return false;
      return (voEditDistance(ca, cb) / shared) > 0.1;
    }
    // Two DOCUMENTS may define one word differently without contradicting
    // each other: the franchise agreement's "Business" and a later report's
    // "business" are two instruments. Definitions are compared within one
    // document only, using the bundle's own page numbering (voDetectDocuments);
    // a bundle that states no boundaries is one document.
    var docSegs = voDetectDocuments(textBlocks) || [];
    var docOf = voDocKeyOf(docSegs, textBlocks.length);
    var definitions = {};
    var reported = {};
    for (var i = 0; i < textBlocks.length; i++) {
      var match;
      while ((match = definitionRe.exec(textBlocks[i])) !== null) {
        var quoted = !!match[1];
        var rawTerm = quoted ? match[1].slice(1, -1) : match[2];
        var term = rawTerm.toLowerCase().replace(/^["“”'‘’\s]+|["“”'‘’\s]+$/g, '').replace(/\s+/g, ' ').trim();
        if (!term) continue;
        // An unquoted run inside a quoted phrase whose closer was dropped is
        // the inside of that term, never a term of its own.
        if (!quoted && voInsideOpenQuote(textBlocks[i].slice(Math.max(0, match.index - 200), match.index + 1))) continue;
        if (CITED_DEFINITION_RE.test(textBlocks[i].slice(Math.max(0, match.index - 120), match.index + 1).replace(/\s+/g, ' '))) continue; // the citation may wrap onto the next line
        // Bare (unquoted) words must be plausible defined terms, not boilerplate:
        // a defined term is Capitalised in the instrument that defines it — every
        // word of a multi-word term.
        if (!quoted) {
          var words = rawTerm.split(/\s+/);
          var capOk = true;
          for (var wI = 0; wI < words.length; wI++) { if (!/^[A-Z]/.test(words[wI])) { capOk = false; break; } }
          if (!capOk || TERM_STOP[term] || TERM_STOP[words[0].toLowerCase()] || term.length < 4) continue;
        }
        // A term that is the tail of a longer defined phrase ('the Value of
        // the "Franchised Business" means the price …') is that phrase's
        // definition, not the term's (Combine 06 April 2026, p. 317).
        if (/\b(?:of|for)\s+(?:the\s+|a\s+|an\s+)?["“'‘]?$/i.test(String(textBlocks[i]).slice(Math.max(0, match.index - 24), match.index + 1).replace(/\s+/g, ' '))) continue;
        var snippet = String(textBlocks[i]).substr(match.index + match[0].length, 90).replace(/\s+/g, ' ').trim();
        if (voLooksGarbled(snippet)) continue; // OCR debris is not a definition
        var norm = snippet.toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').slice(0, 60);
        var dkey = (docSegs.length ? docOf(i) : 0) + ':' + term; // each document keeps its own first definition
        var prev = definitions[dkey];
        if (prev && prev.page !== i && prev.norm && norm && prev.norm !== norm &&
            voMateriallyDiffer(prev.snippet, snippet) && !reported[dkey] &&
            !voDefSameReadTwice(prev, snippet, /^\s*\[OCR\]/.test(String(textBlocks[i] || '')) || prev.ocr)) {
          reported[dkey] = true;
          if (voDefDifferentProperties(prev.snippet, snippet)) {
            // Two properties under one defined term: usually two agreements
            // bound into one run; stated as a note to read, never dropped.
            findings.push({ type: 'CT08', severity: 0, contextOnly: true,
              evidence: 'Term "' + term + '" names a different property in two places: "' + prev.snippet.slice(0, 70) + '" (Page ' + (prev.page + 1) + ') and "' + snippet.slice(0, 70) + '" (Page ' + (i + 1) + ') — usually two agreements over two sites; read both before treating them as one instrument. Not a finding.',
              location: 'Page ' + (prev.page + 1) + ' and Page ' + (i + 1) });
            continue;
          }
          // Severity 2: definitional drift across a long agreement is common
          // boilerplate; on the AllFuels rerun eight CT08 rows at Medium buried
          // the critical findings. The conflict is still reported and quoted.
          findings.push({ type: 'CT08', severity: 2,
            evidence: 'Term "' + term + '" is defined differently in two places: "' + prev.snippet.slice(0, 70) + '" (Page ' + (prev.page + 1) + ') vs "' + snippet.slice(0, 70) + '" (Page ' + (i + 1) + ')',
            location: 'Page ' + (prev.page + 1) + ' and Page ' + (i + 1) });
        }
        if (!prev) definitions[dkey] = { page: i, snippet: snippet, norm: norm, ocr: /^\s*\[OCR\]/.test(String(textBlocks[i] || '')) };
      }
    }
    return findings;
  },
