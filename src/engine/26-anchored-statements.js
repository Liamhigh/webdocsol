// ===================== ANCHORED STATEMENT LAYER (v5.4) =====================
// A forensic instrument must not merely say "a contradiction exists" — it must
// bind the finding to WHO, WHERE (page), WHAT (verbatim quote), WHEN (date),
// and — only when the document ITSELF cites one — WHICH provision. The engine
// never invents a statute. It quotes the citation already on the page, or it
// stays silent on law. (The breathalyzer states its reading; it does not write
// the charge sheet. The reading is the machine's; the charge is the court's.)
//
// The timeline is what turns bound findings into a story a human can read:
// ordered by date — "on <date> <party> stated X; on <date> the same point is
// denied" — the narrative form people understand without touching a hash.

// id -> canonical type. CONTRADICTION_TYPES is keyed by long name
// (CT01_DIRECT_STATEMENT) but each value carries .id ('CT01'); findings speak
// in ids, so resolve through this rather than the raw map.
var _VO_CT_BY_ID = null;
function voCtById(id) {
  if (!_VO_CT_BY_ID) {
    _VO_CT_BY_ID = {};
    for (var k in CONTRADICTION_TYPES) {
      if (!Object.prototype.hasOwnProperty.call(CONTRADICTION_TYPES, k)) continue;
      var t = CONTRADICTION_TYPES[k];
      if (t && t.id) _VO_CT_BY_ID[t.id] = t;
    }
  }
  return _VO_CT_BY_ID[id] || null;
}

// Pre-seal page normalisation decision. A PDF CropBox smaller than its MediaBox
// HIDES part of the page from every viewer — the Wallers Garage franchise
// agreement arrived with 58 pages cropped to a landscape slice, so a reader (and
// the sealed copy) saw only ~half of each page though the whole page was in the
// file. Given the MediaBox and CropBox as [x0,y0,x1,y1] arrays, returns true
// when the crop insets any edge beyond a 1pt tolerance (i.e. hides content). A
// CropBox equal to, or larger than, the MediaBox is not a hide and is left
// alone. Deterministic and side-effect-free so the seal pipeline can decide
// per page whether to restore the full page before stamping.
function voCropHidesContent(media, crop) {
  if (!media || !crop || media.length < 4 || crop.length < 4) return false;
  var m = [Number(media[0]), Number(media[1]), Number(media[2]), Number(media[3])];
  var c = [Number(crop[0]), Number(crop[1]), Number(crop[2]), Number(crop[3])];
  for (var i = 0; i < 4; i++) { if (isNaN(m[i]) || isNaN(c[i])) return false; }
  var tol = 1; // sub-point differences are rounding, not a crop
  return (c[0] > m[0] + tol) || (c[1] > m[1] + tol) || (c[2] < m[2] - tol) || (c[3] < m[3] - tol);
}

// Party-role vocabulary for two-sided instruments. A role ("Lessee") is a more
// durable anchor than a personal name and survives redaction.
var VO_PARTY_ROLES = ['lessor','lessee','landlord','tenant','sublessor','sublessee','plaintiff','defendant','applicant','respondent','appellant','purchaser','seller','buyer','vendor','franchisor','franchisee','licensor','licensee','mortgagor','mortgagee','creditor','debtor','guarantor','surety','cedent','cessionary','employer','employee','grantor','grantee','transferor','transferee','assignor','assignee','trustee','beneficiary','insurer','insured'];

// Statute / clause citations the document ITSELF carries. Cite-or-stay-silent:
// law is attached ONLY where one of these literally appears — nothing here
// derives, infers, or looks up an applicable law. It quotes what is on the page.
function voExtractCitations(text) {
  var s = String(text == null ? '' : text);
  var out = [], seen = {};
  var add = function (c) { c = c.replace(/\s+/g, ' ').trim(); var k = c.toLowerCase(); if (c && !seen[k]) { seen[k] = true; out.push(c); } };
  var pats = [
    /\b(?:sub-?)?clause\s+\d+(?:\.\d+)*(?:\([a-z0-9]+\))?/gi,
    /\bparagraph\s+\d+(?:\.\d+)*(?:\([a-z0-9]+\))?/gi,
    /\bpara\.?\s+\d+(?:\.\d+)+/gi,
    /\bsection\s+\d+[A-Z]?(?:\([a-z0-9]+\))*/gi,
    /\bs\.?\s?\d+[A-Z]?(?:\([a-z0-9]+\))+/g,   // s 12(1)(a) — require a bracket so bare "s 12" cannot over-fire
    /\bregulation\s+\d+(?:\.\d+)*/gi,
    /\barticle\s+\d+(?:\.\d+)*(?:\([a-z0-9]+\))*/gi,   // Article 110(2)
    // Abbreviated provision references the Greensky template itself uses:
    // "Art. 110(2)", "Sec. 86(1)", "reg. 4", "cl. 4.5.2". A digit must follow,
    // so a name like "Art Vandelay" or the word "section" cannot trip it.
    /\b(?:art|sec|reg|cl)\.?\s+\d+[A-Z]?(?:\.\d+)*(?:\([a-z0-9]+\))*/gi,
    /\b(?:[A-Z][A-Za-z'’]+\s+){0,4}Act(?:,?\s+(?:No\.?\s*)?\d+)?\s+of\s+\d{4}/g,  // Companies Act 71 of 2008 / Act No. 71 of 2008
    /\bAct\s+(?:No\.?\s*)?\d+\s+of\s+\d{4}/gi,
    /\b(?:Federal\s+)?Law\s+(?:No\.?\s*)?\d+(?:\/\d+)*\/\d{4}/gi   // Federal Law 32/2021
  ];
  for (var p = 0; p < pats.length; p++) { var m; pats[p].lastIndex = 0; while ((m = pats[p].exec(s)) !== null) add(m[0]); }
  // Drop any citation wholly contained in a longer one it overlaps — "Act 71 of
  // 2008" is not a separate provision from "Companies Act 71 of 2008".
  return out.filter(function (c) {
    return !out.some(function (other) {
      return other !== c && other.toLowerCase().indexOf(c.toLowerCase()) !== -1;
    });
  });
}

// Parties present in a passage: explicit legal roles, plus 2–3-token proper
// names (Gary Highcock / Norton Rose Fulbright). Conservative and deterministic
// — a lone capitalised word (sentence start) is not a party.
var VO_NAME_STOP = { The:1, This:1, That:1, These:1, Page:1, Total:1, Date:1, Effective:1, Signed:1, Same:1, Opposing:1, Impossible:1, Invalid:1, Company:1, Document:1, Parties:1, Provision:1, February:1, March:1, January:1 };

// Tokens that mean "this capitalised run is not a person". The Greensky rerun
// indexed "PRIVATE SEAL" (Verum's own seal footer), "Gooale Drive" (an OCR
// mangling of Google Drive) and "Kevin. Late Mares The" as parties — a person
// index that names the seal itself is worse than an empty one, because a
// reviewer may act on it. Checked case-insensitively against EVERY token, so a
// stop word anywhere in the run rejects it, not just in first position.
var VO_NON_PERSON_TOK = (function () {
  var m = {}, words = ('the this that these those page total date effective signed same opposing impossible ' +
    'invalid company document documents parties provision clause section article annexure annexures exhibit ' +
    'agreement contract invoice tax rental escalation notice report summary appendix schedule attachment ' +
    'seal sealed private public original certificate verify verification timestamps opentimestamps patent ' +
    'pending free tier verum omnis foundation drive folder file scan copy version draft final ' +
    'january february march april may june july august september october november december ' +
    'monday tuesday wednesday thursday friday saturday sunday ' +
    // Furniture the Greensky rerun bound as parties: 'Confidential RAKEZ
    // Case', 'Legal Relevance', 'Hong Kong Legal Relevance'. 'Case' can be a
    // rare surname; losing it is the safe direction for a forensic index.
    'confidential case legal relevance matter notice correspondence whatsapp screenshot screenshots email emails ' +
    // A statement line ("PAYMENT TO HOLLYWOODBETS") is a transaction, not a party.
    'payment payments to debit credit fee fees purchase transfer ' +
    // A court, a trade, a form label: "Supreme Court", "Service Station",
    // "Auditors Name Postal Address" were parties on the evidence-bundle-4 run.
    'supreme magistrate magistrates auditors auditor postal address physical landline cellphone fax ' +
    // AllFuels run: 'Cnr' (corner, address furniture) and 'Dispossession'
    // (heading language) were bound into party names.
    'cnr dispossession ' +
    // 4-doc bundle run (22 Aug 2026): 'Particular Terms' — a contract heading —
    // was listed as a party in the sealed report's front page. 'Terms' and
    // 'Particular' are contract furniture, never surnames.
    'terms particular ' +
    // From the 3 Aug Greensky rerun: hash fragments ('BCFF SHA-', 'EC SHA-'),
    // 'Evidence Analyzed', and the SAPS case-number label ('SAPS CAS') were
    // bound as parties. 'Cas' can be a given name; safe direction is exclusion.
    'sha cas evidence analyzed analysis ' +
    // From the AllFuels/Des Caltex franchise-agreement OCR: a scanned contract's
    // "Yes/No" schedule cells were bound as a party ("Yes No"). "Yes"/"No" are
    // never person names; losing them is costless.
    'yes no ' +
    // evidence-bundle-4 critique: the detector's own label ("Registration
    // Number"), form and address words, headings and defined terms were
    // parties ("ADD DISBURSEMENTS I R", "Franchise Interest", "AS WITNESSES",
    // "Associates Tel", "CENTURY CITY", "Crompton Street"). None is a name.
    'registration number vat name tel telephone cell mobile witnesses witness act period supplier margin ' +
    'street road avenue boulevard city office disbursements paragraph interest add all fuel franchise ' +
    'retail operating accounting approved branded secrets marketer expenses ' +
    // A pleading role is a role, never a surname ("First Respondent"); a
    // manual is a document.
    'respondent respondents applicant applicants plaintiff plaintiffs defendant defendants appellant complainant accused manual ' +
    // Public Protector submission run: a title ("Mr Jacob Mbele Director-General",
    // "… Department"), a running page header ("Systemic Unfair Practices"),
    // and headings and phrase starts bound as names ("Petroleum Resources",
    // "Trevenna Campus", "Personal Assistant", "Concerns Regarding",
    // "Critical Point", "Instrument Does").
    // Only words that are never part of a name are tokens; the headings are
    // whole phrases below, so "Maria Campos", "Exxaro Resources" and "Texas
    // Instruments" survive (a token also stops its one-edit neighbours).
    // Header words end a colon-free header value ("Rabia Seedat Cc Amrit").
    'director director-general department assistant regarding does cc bcc subject sent dear to from date regards sincerely ' +
    // Greensky 3 October 2026 run: an AI case summary's own heading ("Forensic
    // Finding:** This is an explicit admission…") was bound as the party
    // "Forensic Finding". No person is named Finding, and "forensic" never
    // opens a person's name.
    'finding findings forensic ' +
    // evidence-bundle-7-docs (5 October 2026): a header label, a defined
    // term, a title word and a heading were bound into names ("Liam Highcock
    // E-mail", "Highcock MOU", "Andy Mothibi National", "Part IV").
    'e-mail mail mou memorandum national part').split(' ');
  for (var i = 0; i < words.length; i++) m[words[i]] = 1;
  return m;
})();

// WHOLE-PHRASE furniture. A scanned contract is full of capitalised DEFINED
// TERMS ("Business System", "Trade Marks", "Intellectual Property") and schedule
// headings that recur enough to clear the roster's recurrence bar and masquerade
// as parties. Blocking them per-token would also drop real surnames that happen
// to be common words ("Marks", "Business"), so they are blocked as whole phrases
// only — the exact string must match, so a person merely sharing one word is safe.
var VO_NON_PERSON_PHRASE = (function () {
  var m = {}, phrases = ('business system|trade marks|trade mark|intellectual property|' +
    'franchised business|franchise agreement|value of the business|retail outlet|' +
    'retail outlet standards manual|motor fuel|petroleum products|convenience area|' +
    'designated area|food area|confidential information|commencement date|force majeure|' +
    'electronic tag|resolution of disputes|conditions precedent|books of account|' +
    'minimum sales|agreement schedule|table of contents|business day|' +
    'yes no|no yes|yes yes|no no|caltex card|caltex facilities|caltex outlets|' +
    'caltex franchisees|caltex operated outlets|starmart franchise system|' +
    // From the 7 Aug Greensky run: the party index bound a country ("South
    // Africa"), legal furniture ("Trade License", "Fiduciary Duty"), a degree
    // ("LL B") and a free-zone fragment ("Ras Al Khaimah Economic") as parties.
    // Places and legal concepts are facts of a page, not actors on it.
    'south africa|united arab emirates|hong kong|sri lanka|saudi arabia|' +
    'new zealand|united kingdom|united states|ras al khaimah|' +
    'ras al khaimah economic|al khaimah economic|trade license|trade licence|' +
    // AllFuels run (14 Aug): an address fragment ("Cnr R…"), a town
    // ("Port Edward") and a heading fragment ("Desmond Smith's
    // Dispossession") were bound as parties.
    'fiduciary duty|ll b|port edward|' +
    // evidence-bundle-4: "Supreme Court" was a party. "Court" is also an
    // English surname ("Margaret Court"), so the court is stopped as a
    // phrase, never as a token.
    'supreme court|high court|magistrates court|magistrate court|constitutional court|' +
    'labour court|court order|court roll|court of appeal|court file|' +
    'registration number|vat registration number|limited registration number|company registration number|' +
    'franchise interest|trade secrets|accounting period|approved supplier|branded marketer|retail margin|' +
    'ras retail margin|operating expenses margin|office park|lakeside office park|derby place|century city|' +
    'zulu natal|kwazulu natal|kwa zulu natal|as witnesses|ad paragraph|consumer protection act|protection act|' +
    // "High" and "Station" are surnames ("Jennifer High"); the court and the
    // forecourt are phrases.
    'service station|police station|filling station|petrol station|fuel station|station commander|' +
    // Public Protector submission run: the product's own heading ("Verum Omnis
    // Forensic Platform") recurred into the roster as "Forensic Platform".
    'forensic platform|verum omnis forensic platform|' +
    'petroleum resources|mineral resources|mineral and petroleum resources|trevenna campus|personal assistant|' +
    'critical point|instrument does|concerns regarding|systemic unfair practices|unfair practices|unfair business practices|' +
    'documented unfair practices|practice description victims|practice description|systemic unfair|' +
    // Greensky 3 October 2026 run: a letter signed "General Manager" put the
    // ROLE in the party index. "General" and "Manager" are each part of real
    // names ("General Electric", "Sipho Manager" is improbable but possible),
    // so the role is stopped as the exact phrase only.
    'general manager|managing director|chief executive|chief executive officer|financial manager|operations manager').split('|');
  for (var i = 0; i < phrases.length; i++) m[phrases[i]] = 1;
  return m;
})();

// A candidate run is a person/party name only if it is 2-4 tokens, carries no
// stop token, and does not run through a sentence end (a word ending in "." that
// is not an initial) — which is how "Kevin." glued itself to "Late Mares The".
// "Kevin Lappeman’s" and "Kevin Lappeman" are one party: strip a trailing
// possessive before validity checks and dedupe, so both forms collapse.
function voCleanPersonName(n) {
  // A courtesy title before a full name is not part of it ("Mr Jacob Mbele" is
  // "Jacob Mbele"); "Mrs Smith" keeps it, or one token would be left.
  return String(n == null ? '' : n).replace(/[’']s$/i, '').replace(/[\s.,;:]+$/, '').trim()
    .replace(/^(?:Mr|Mrs|Ms|Miss|Dr|Adv|Prof|Advocate)\.?\s+(?=\S+\s+\S)/, '');
}
var VO_NON_PERSON_TOK6 = (function () { var out = []; for (var k in VO_NON_PERSON_TOK) if (k.length >= 6) out.push(k); return out; })();
function voNearNonPersonTok(tok) {
  for (var i = 0; i < VO_NON_PERSON_TOK6.length; i++) {
    var k = VO_NON_PERSON_TOK6[i];
    if (Math.abs(k.length - tok.length) <= 1 && voEditDistance(tok, k) <= 1) return true;
  }
  return false;
}
// A stop phrase as OCR leaves it ("Service Statlon"): the same number of
// tokens, each equal or, at six letters or more, within one edit.
var VO_NON_PERSON_PHRASE_TOKS = (function () { var out = []; for (var k in VO_NON_PERSON_PHRASE) out.push(k.split(' ')); return out; })();
function voNearNonPersonPhrase(toks) {
  var low = [];
  for (var t = 0; t < toks.length; t++) low.push(toks[t].replace(/[.'’-]+$/, '').toLowerCase());
  for (var i = 0; i < VO_NON_PERSON_PHRASE_TOKS.length; i++) {
    var ph = VO_NON_PERSON_PHRASE_TOKS[i];
    if (ph.length !== low.length) continue;
    var all = true;
    for (var j = 0; j < ph.length && all; j++) {
      if (low[j] === ph[j]) continue;
      if (!(low[j].length >= 6 && Math.abs(low[j].length - ph[j].length) <= 1 && voEditDistance(low[j], ph[j]) <= 1)) all = false;
    }
    if (all) return true;
  }
  return false;
}
// A capitalised run that carries a stop word is trimmed to the name before
// it, never dropped whole: "Zeyd Timol Postal Address" is "Zeyd Timol", and
// "Zeyd Timol de" (a particle cut at a line end) is "Zeyd Timol". A single
// remaining token is not a party.
// A role or title in front of a name ("Director Andy Mothibi", "The National
// Director Andy Mothibi", "First Respondent Wayne Nel") is skipped, so the
// stop word does not cut the name away with it; a role with no name after it
// ("First Respondent") still binds nothing.
var VO_ROLE_PREAMBLE_TOK = { the: 1, national: 1, first: 1, second: 1, third: 1, fourth: 1, acting: 1, deputy: 1, chief: 1, senior: 1, executive: 1, personal: 1 };
var VO_ROLE_LEAD_TOK = { director: 1, 'director-general': 1, assistant: 1, commissioner: 1, respondent: 1, applicant: 1, plaintiff: 1, defendant: 1, appellant: 1, complainant: 1, accused: 1 };
function voTrimPersonName(name) {
  var toks = String(name == null ? '' : name).replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  // An address opens with "Corner" ("Corner Francis Baard and Meintjies
  // Streets"); as a last token it can be a surname, so only the lead is stopped.
  if (toks.length && /^(?:corner|cnr)$/i.test(toks[0].replace(/[.,]+$/, ''))) return '';
  var lead = 0, low = function (t) { return t.replace(/[.,:;'’]+$/, '').toLowerCase(); };
  while (lead < toks.length && VO_ROLE_PREAMBLE_TOK[low(toks[lead])]) lead++;
  if (lead < toks.length && VO_ROLE_LEAD_TOK[low(toks[lead])]) {
    // "General" belongs to the role only directly after "Director" ("Director
    // General Jacob Mbele"); on its own it is a word ("General Motors").
    while (lead < toks.length && (VO_ROLE_LEAD_TOK[low(toks[lead])] || (low(toks[lead]) === 'general' && lead > 0 && low(toks[lead - 1]) === 'director'))) lead++;
    if (toks.length - lead >= 2) toks = toks.slice(lead);
    else if (lead > 0 && low(toks[lead - 1]) === 'general') return ''; // the window cut the name: bind nothing rather than "General Jacob"
  }
  var keep = toks.length;
  for (var i = 0; i < toks.length; i++) {
    var bare = toks[i].replace(/[.'’-]+$/, '').toLowerCase();
    var stop = !!VO_NON_PERSON_TOK[bare] || (bare.length >= 6 && /^[a-z]+$/.test(bare) && voNearNonPersonTok(bare));
    for (var len = 3; len >= 2 && !stop; len--) {
      if (i + len <= toks.length && VO_NON_PERSON_PHRASE[toks.slice(i, i + len).join(' ').toLowerCase().replace(/[.,;:]+$/, '')]) stop = true;
    }
    if (stop) { keep = i; break; }
  }
  toks = toks.slice(0, keep);
  // A possessive is not part of a name: "Brian Denny’s" is Brian Denny.
  if (toks.length) toks[toks.length - 1] = toks[toks.length - 1].replace(/^([A-Za-z][A-Za-z-]{2,})['’]s$/, '$1');
  while (toks.length) {
    var last = toks[toks.length - 1].replace(/[.'’-]+$/, '');
    if (/^(?:de|van|der|den|du|le|la|von|bin|al)$/.test(last) || /^(?:Van|Der|Den|Von|De|Al)$/.test(last)) { toks.pop(); continue; }
    break;
  }
  return toks.length >= 2 ? toks.join(' ') : '';
}
function voLooksLikePerson(name) {
  var toks = String(name == null ? '' : name).split(/\s+/).filter(Boolean);
  if (toks.length < 2 || toks.length > 4) return false;
  if (/^corner$/i.test(toks[0])) return false; // an address, never a person
  // Whole-phrase furniture (a scanned contract's defined terms / schedule cells).
  if (VO_NON_PERSON_PHRASE[toks.join(' ').toLowerCase()]) return false;
  if (voNearNonPersonPhrase(toks)) return false;
  var initials = 0;
  for (var i = 0; i < toks.length; i++) {
    var bare = toks[i].replace(/[.'’-]+$/, '');
    if (!bare) return false;
    if (VO_NON_PERSON_TOK[bare.toLowerCase()]) return false;
    // OCR's "Audifors", "Statlon", "Posts": a token of six letters or more
    // within one edit of a stop token is that stop token.
    if (bare.length >= 6 && /^[A-Za-z]+$/.test(bare) && voNearNonPersonTok(bare.toLowerCase())) return false;
    // A single letter after the first token is a case title's "v" or an
    // invoice column ("ADD DISBURSEMENTS I R"), unless written as an initial
    // with its period ("J. P. Smith"); a single first letter before an
    // all-caps word is "V BRIGHT IDEA PROJECTS".
    if (bare.length === 1 && i > 0 && !/\.$/.test(toks[i])) return false;
    if (bare.length === 1 && i === 0 && toks.length > 1 && /^[A-Z]{2,}$/.test(toks[1].replace(/[.'’-]+$/, ''))) return false;
    if (i < toks.length - 1 && /\.$/.test(toks[i]) && bare.length > 1) return false; // sentence end mid-run
    // OCR garbage is not a party: a case flip inside a word ("YWoODBETS",
    // "YooDRETS" — a scanned statement's "HOLLYWOODBETS"), a word of four or
    // more letters with no vowel, or more than one bare initials group
    // ("Banas TT JT ETE"). "McDonald", "de Waal" and "NMC Nyembezi" pass.
    if (/[a-z][A-Z]{2}/.test(bare) || /[A-Z]{2,}[a-z]+[A-Z]/.test(bare)) return false;
    if (bare.length >= 4 && /^[A-Za-z]+$/.test(bare) && !/[aeiouyAEIOUY]/.test(bare)) return false;
    // OCR debris: a Title-case three-letter token with no vowel ("Mls Eanes
    // Rear"); courtesy titles are the exception.
    if (bare.length === 3 && /^[A-Z][a-z]{2}$/.test(bare) && !/[aeiouy]/i.test(bare) && !/^(?:Mr|Mrs|Ms|Dr|St|Jr|Sr)$/.test(bare)) return false;
    if (/^[A-Z]{2,3}$/.test(bare)) initials++;
  }
  if (initials > 1) return false;
  // A name that ends on a surname particle is cut short ("Timol de"): a
  // lowercase final particle, or one that never stands alone (Van, Der, Den,
  // Von, De, Al). A capitalised final Le, La, Du or Bin is the name as
  // written ("Thanh Le", "Li Bin").
  var lastTok = toks[toks.length - 1].replace(/[.'’-]+$/, '');
  if (/^(?:de|van|der|den|du|le|la|von|bin|al)$/.test(lastTok)) return false;
  if (/^(?:Van|Der|Den|Von|De|Al)$/.test(lastTok)) return false;
  return true;
}
function voExtractParties(text) {
  var s = String(text == null ? '' : text);
  var out = [], seen = {};
  var add = function (n, kind) { n = voCleanPersonName(n); var k = n.toLowerCase(); if (n && !seen[k]) { seen[k] = true; out.push({ name: n, kind: kind }); } };
  for (var r = 0; r < VO_PARTY_ROLES.length; r++) {
    if (new RegExp('\\b' + VO_PARTY_ROLES[r] + '\\b', 'i').test(s)) {
      var role = VO_PARTY_ROLES[r];
      add(role.charAt(0).toUpperCase() + role.slice(1), 'role');
    }
  }
  // ASCII \b treats accented letters as non-word, so a trailing \b let the
  // match end before the accent ("Marius Nortj"). Unicode-aware boundaries.
  // Up to four tokens, so a Title-Case particle name ("Johan Van Der Merwe")
  // is read whole rather than cut to a rejected "Johan Van Der".
  // A name never spans a line break ("Seton Smith & Associates\n\nTel 021"
  // is not "Associates Tel"), and one cut by a slash or a digit ("All Fue/s")
  // is a fragment.
  var nameRe = new RegExp("(?:^|[^" + VO_NAME_ANY + "])([" + VO_NAME_UC + "][a-zß-ɏ]{1,}(?:[ \\t]+[" + VO_NAME_UC + "][a-zß-ɏ'’.]+){1,3})(?![" + VO_NAME_ANY + "])", "g"), nm;
  while ((nm = nameRe.exec(s)) !== null) {
    if (/[\/\d]/.test(s.charAt(nm.index + nm[0].length))) continue;
    var cand = voTrimPersonName(nm[1]);
    if (!cand) continue;
    if (VO_NAME_STOP[cand.split(' ')[0]]) continue;
    if (!voLooksLikePerson(cand)) continue; // seal boilerplate / OCR garbage
    add(cand, 'name');
  }
  return out;
}

// Parties named on the CITED PAGE rather than inside the short evidence
// snippet. Scanning raw page text for any capitalised pair would pull document
// furniture ("Rental Escalation", "Tax Invoice") into a person index, so the
// scan is anchored to the places documents actually name people: email headers
// (From/To/Cc), salutations and sign-offs, signature and attestation lines, and
// courtesy titles. On the AllFuels bundle these are precisely where the OCR'd
// email chain names Gary Highcock, Rabia Seedat, Amrit Singh and Mohamed Ally.
// "from", "to", "cc", "bcc" and "per" are prepositions in prose ("the licence
// issued to Sanarth Fuels", "the email to Astron Energy"): as header markers
// they need their colon. Salutations and sign-offs stay colon-free.
// Page text carries no line breaks in production, so a colon-free "From",
// "To" or "Cc" counts only in header company (an email address or another
// header word close after it), and a colon-free "Per" only after a sign-off.
var VO_PERSON_MARKER_RE = /(?:^|[\s>|;])(from|to|cc|bcc|per|dear|regards|sincerely|attention|attn|signed\s+by|deponent|witnessed\s+by|witness)\s*(:?)\s+/gi;
var VO_HEADER_COMPANY_RE = /<[^>\s]*@|\b[\w.+-]+@[\w-]+\.[a-z]{2,}|\b(?:sent|subject|date|cc|bcc|to|from)\s*:|\b(?:sent|subject)\b/i;
// A name token is a capitalised word/initial, or a surname particle (de, van
// der, du …) so "E de Waal" survives. Separators are spaces/tabs ONLY — using
// \s let a name run across a line break and swallow the next email header
// label, producing "Rabia Seedat Cc" instead of "Rabia Seedat".
// À-ɏ covers Latin-1 Supplement + Extended-A/B, so "Nortjé" is one
// token instead of truncating at the accent ("Marius Nortj" in the Greensky run).
var VO_NAME_UC = "A-ZÀ-Þ";
var VO_NAME_ANY = "A-Za-zÀ-ɏ";
var VO_NAME_TOK = "(?:[" + VO_NAME_UC + "][" + VO_NAME_ANY + "'’.-]*|de|van|der|den|du|le|la|von|bin|al)";
var VO_TITLE_NAME_RE = new RegExp("\\b(?:Mr|Mrs|Ms|Miss|Dr|Prof|Adv|Advocate|Judge|Justice)\\.?[ \\t]+([" + VO_NAME_UC + "][" + VO_NAME_ANY + "'’.-]*(?:[ \\t]+" + VO_NAME_TOK + "){1,3})", "g");
var VO_NAME_SEQ_RE = new RegExp("^([" + VO_NAME_UC + "][" + VO_NAME_ANY + "'’.-]*(?:[ \\t]+" + VO_NAME_TOK + "){1,3})");
function voExtractPersonsFromContext(text, cap) {
  var s = String(text == null ? '' : text);
  var out = [], seen = {}, lim = cap || 8, m;
  var add = function (n) {
    n = voTrimPersonName(voCleanPersonName(String(n || '').replace(/\s+/g, ' ')));
    if (!n) return;
    if (VO_NAME_STOP[n.split(' ')[0]]) return;
    if (!voLooksLikePerson(n)) return; // seal boilerplate / OCR garbage
    var k = n.toLowerCase();
    if (!seen[k] && out.length < lim) { seen[k] = true; out.push({ name: n, kind: 'name' }); }
  };
  VO_PERSON_MARKER_RE.lastIndex = 0;
  while ((m = VO_PERSON_MARKER_RE.exec(s)) !== null) {
    var mk = m[1].toLowerCase();
    if (!m[2] && /^(?:from|to|cc|bcc)$/.test(mk) && !VO_HEADER_COMPANY_RE.test(s.slice(m.index + m[0].length, m.index + m[0].length + 140))) continue;
    if (!m[2] && mk === 'per' && !/\b(?:faithfully|sincerely|regards|inc|incorporated|attorneys|partners)\b/i.test(s.slice(Math.max(0, m.index - 60), m.index))) continue;
    // A header may list several people ("Cc: A Singh, M Ally"); walk the
    // comma-separated run and stop at the first fragment that is not a name.
    // Stop the run at a line break or the next header's colon, so one header's
    // value can never absorb the label that follows it.
    var raw = s.slice(m.index + m[0].length, m.index + m[0].length + 120);
    var cut = raw.search(/[\n\r:]/);
    if (cut !== -1) raw = raw.slice(0, cut);
    var tail = raw.split(/[,;]/);
    for (var t = 0; t < tail.length && t < 5; t++) {
      var nm = tail[t].trim().match(VO_NAME_SEQ_RE);
      if (!nm) break;
      add(nm[1]);
    }
  }
  VO_TITLE_NAME_RE.lastIndex = 0;
  while ((m = VO_TITLE_NAME_RE.exec(s)) !== null) add(m[1]);
  return out;
}

// DOCUMENT-LEVEL PARTY ROSTER. Marker-anchored extraction (From:/To:/Cc:,
// salutations, titles) catches people named in email headers, but the commonest
// case in a case bundle is a name in ORDINARY PROSE — "Kevin Lappeman operates
// the registered entity …" on the very page a finding cites. Those were never
// bound, so a finding read "not attributed to a named party" beside a page that
// names the person twice.
//
// Scanning prose for any capitalised pair would flood the index with noise, so
// the signal is RECURRENCE: a name that appears repeatedly across the bundle is
// a party to the matter; a capitalised pair that appears once is furniture. The
// roster is built once per document and reused for every finding.
var VO_ROSTER_MAX = 40;        // most-mentioned names kept
var VO_ROSTER_PER_FINDING = 4; // roster names attachable to any one finding
// Built once at load rather than per call (the roster runs over every page of a
// 491-page bundle, so the object churn is pointless).
var VO_ROSTER_NAME_RE = new RegExp("(?:^|[^" + VO_NAME_ANY + "])([" + VO_NAME_UC + "][" + VO_NAME_ANY + "'’-]{1,}(?:[ \\t]+" + VO_NAME_TOK + "){1,3})", "g");
function voBuildNameRoster(blocks, minMentions, secondaryPages) {
  var list = blocks || [];
  // A long bundle repeats a real party many times; a short one may name them
  // only twice, so the bar scales rather than silently excluding short documents.
  var min = minMentions || (list.length >= 10 ? 3 : 2);
  // OCR guesses characters, and a scanned statement's mis-read merchant
  // lines recur just like a name does. In a bundle that has text pages, a
  // roster name must be printed on at least one of them; a wholly scanned
  // bundle (annexure EB) keeps its OCR-only names, because there is nothing
  // else to read them from. A secondary page (a markdown analysis, an
  // extract) counts the same way as an OCR page: a name the primary record
  // never prints — asserted only by a bound AI commentary — must not become
  // a party to the matter (Greensky rerun review: the same AI summary bound
  // four times cleared the recurrence bar by itself).
  var sec = secondaryPages || [];
  var counts = {}, textCounts = {}, display = {}, anyTextPage = false;
  var re = VO_ROSTER_NAME_RE;
  for (var b = 0; b < list.length; b++) {
    var raw = String(list[b] || '');
    var isOcr = /^\s*\[OCR\]/.test(raw);
    var isSec = sec.indexOf(b + 1) !== -1;
    var s = raw.replace(VO_SEAL_BOILERPLATE_RE, ' ');
    if (!isOcr && !isSec && s.replace(/\s+/g, '').length > 60) anyTextPage = true;
    var m; re.lastIndex = 0;
    while ((m = re.exec(s)) !== null) {
      var n = voTrimPersonName(voCleanPersonName(m[1].replace(/\s+/g, ' ')));
      if (!n || !voLooksLikePerson(n)) continue;
      var k = n.toLowerCase();
      counts[k] = (counts[k] || 0) + 1;
      if (!isOcr && !isSec) textCounts[k] = (textCounts[k] || 0) + 1;
      if (!display[k]) display[k] = n;
    }
  }
  var out = [];
  for (var k2 in counts) {
    if (!Object.prototype.hasOwnProperty.call(counts, k2)) continue;
    if (anyTextPage && !textCounts[k2]) continue;
    if (counts[k2] >= min) out.push({ name: display[k2], count: counts[k2] });
  }
  out.sort(function (a, b) { return (b.count - a.count) || a.name.localeCompare(b.name); });
  return out.slice(0, VO_ROSTER_MAX);
}

// A dotted triple is a date only with a four-digit year: "1.1.50" and
// "2.3.12" are clause numbers in legal text. A numeric token that follows a
// clause, paragraph, section or item cue ("clause 12.3.2017") is a reference,
// and a date within forty characters before the footer's "Johannesburg" is
// the stamp however OCR left the clock.
var VO_DATE_TOKEN_RE = /\b(?:\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?,?\s+\d{4}|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{1,2},?\s+\d{4}|\d{4}-\d{2}-\d{2}|\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}|\d{1,2}\.\d{1,2}\.\d{4})\b/gi;
var VO_CLAUSE_CUE_RE = /(?:\b(?:clause|cl|para|paragraph|section|sec|item|annexure|schedule)\.?|\bC)\s*$/i;
// A date-shaped run inside a longer reference is a filing number, not a date.
// "E/2025/11/06/0003" contains "11/06/0003"; the evidence-bundle-3 run
// (9 December 2026) opened its whole chronology on that fragment, sorted it
// first as the year 2003, and split the record into three parts around it.
function voDateInsideReference(s, start, len) {
  var before = s.charAt(start - 1), after = s.charAt(start + len);
  if ((before === '/' || before === '-') && /[A-Za-z0-9]/.test(s.charAt(start - 2))) return true;
  if ((after === '/' || after === '-') && /[A-Za-z0-9]/.test(s.charAt(start + len + 1))) return true;
  return false;
}
function voExtractDates(text) {
  var s = String(text == null ? '' : text), out = [], seen = {}, m;
  VO_DATE_TOKEN_RE.lastIndex = 0;
  while ((m = VO_DATE_TOKEN_RE.exec(s)) !== null) {
    if (voDateInsideReference(s, m.index, m[0].length)) continue;
    var after = s.slice(m.index + m[0].length, m.index + m[0].length + 60);
    // A date followed by a clock time among a seal footer's words is the stamp, not a stated date.
    if (VO_CLOCK_AFTER_RE.test(after.slice(0, 14)) && voIsStampContext(s, m.index, m[0].length)) continue;
    if (/^[^.]{0,40}?johannesburg/i.test(after)) continue;
    if (/^\d/.test(m[0]) && VO_CLAUSE_CUE_RE.test(s.slice(Math.max(0, m.index - 12), m.index))) continue;
    var v = m[0].replace(/\s+/g, ' ').trim(), k = v.toLowerCase();
    if (!seen[k]) { seen[k] = true; out.push(v); }
  }
  return out;
}

// The sentence of `text` that contains `needle` (case- and space-insensitive
// on a short prefix of the needle), bounded to 400 characters each way; null
// when the needle is not on the page.
// The needle is keyed on its own words: a quote D01, D09 and D27 wrap in
// ellipses ("…tive attorneys, provides that…") loses them first, or its key
// would begin with "…" and never match the page.
var VO_ABBREV_TOK = { mr: 1, mrs: 1, ms: 1, dr: 1, no: 1, nos: 1, s: 1, ss: 1, cl: 1, para: 1, paras: 1, p: 1, pp: 1, pty: 1, ltd: 1, co: 1, v: 1, vs: 1, st: 1, adv: 1, prof: 1, inc: 1, art: 1, sec: 1, reg: 1, ch: 1, vol: 1, fig: 1, cf: 1, 'e.g': 1, 'i.e': 1, sa: 1, jnr: 1, snr: 1 };
// Sentence splitting that knows the abbreviations a legal record is full of
// (the December 2026 audit, Phase 1: sentence splitting, done here without an
// outside library). Five detectors split a page on /[.!?]+\s+/, which cut
// "Mr. Nortje", "clause no. 4", "Bright Idea Projects (Pty). Ltd" and "e.g. the"
// into fragments, and each fragment was judged on its own. A full stop after:
//  - a title (Mr, Mrs, Ms, Dr, Adv, Prof, St) or e.g, i.e, cf, v, vs, Pty,
//    or a single letter (an initial: "J. Smith"), never ends a sentence;
//  - a reference abbreviation (No, Nos, p, pp, para, paras, cl, s, ss, sec,
//    art, reg, ch, vol, fig) ends one only when no number follows;
//  - anything else (Ltd, Co, Inc, SA, Jnr, Snr included) does not end one when
//    a lower-case letter follows ("Pty Ltd. and the lessee").
// "!" and "?" always end a sentence. The pieces match what the old split gave
// wherever none of those cases occurs. Deterministic; no lookbehind.
var VO_SPLIT_NEVER = { mr: 1, mrs: 1, ms: 1, dr: 1, adv: 1, prof: 1, st: 1, 'e.g': 1, 'i.e': 1, eg: 1, ie: 1, cf: 1, v: 1, vs: 1, pty: 1 };
var VO_SPLIT_REF = { no: 1, nos: 1, p: 1, pp: 1, para: 1, paras: 1, cl: 1, s: 1, ss: 1, sec: 1, art: 1, reg: 1, ch: 1, vol: 1, fig: 1 };
function voSplitSentences(text) {
  var str = String(text == null ? '' : text);
  var out = [], start = 0, re = /[.!?]+\s+/g, m;
  while ((m = re.exec(str)) !== null) {
    var punct = m[0].replace(/\s+$/, '');
    var next = str.charAt(m.index + m[0].length);
    if (/^\.+$/.test(punct) && punct.length === 1) {
      var tok = (str.slice(start, m.index).match(/(\S+)$/) || ['', ''])[1].replace(/^[(\[{"\u201c\u2018']+/, '').toLowerCase();
      if (VO_SPLIT_NEVER[tok] || /^[a-z]$/.test(tok)) continue;
      if (VO_SPLIT_REF[tok] && /[0-9(]/.test(next)) continue;
      if (/[a-z]/.test(next)) continue;
    }
    out.push(str.slice(start, m.index));
    start = m.index + m[0].length;
  }
  out.push(str.slice(start));
  return out;
}
// The first real sentence boundary in the first 60 characters of a quote, or
// -1: never after an abbreviation, and never a ";" or ":" before a figure.
function voFragmentCut(n) {
  var re = /[.!?;:]\s+(?=[A-Z0-9"“(])/g, m;
  while ((m = re.exec(n)) !== null && m.index < 60) {
    var tok = (n.slice(0, m.index).match(/(\S+)$/) || ['', ''])[1].replace(/^[("“']+/, '').toLowerCase();
    if (m[0].charAt(0) === '.' && (VO_ABBREV_TOK[tok] || /^[a-z]$/.test(tok))) continue;
    if (/[;:]/.test(m[0].charAt(0)) && /^\d/.test(n.charAt(m.index + m[0].length))) continue;
    return m.index;
  }
  return -1;
}
// A window of the page's text on whole words, marked "…" where it is cut. A
// window cut by length alone can begin inside a word and lose its sense.
function voWordWindow(text, from, to) {
  var s = String(text == null ? '' : text);
  from = Math.max(0, from); to = Math.min(s.length, to);
  while (from > 0 && /\S/.test(s.charAt(from - 1)) && /\S/.test(s.charAt(from))) from--;
  while (to < s.length && /\S/.test(s.charAt(to - 1)) && /\S/.test(s.charAt(to))) to++;
  var w = s.slice(from, to).replace(/\s+/g, ' ').trim();
  return (s.slice(0, from).trim() ? '…' : '') + w + (s.slice(to).trim() ? '…' : '');
}
function voSentenceAround(text, needle) {
  var s = String(text == null ? '' : text), n = String(needle == null ? '' : needle).replace(/\s+/g, ' ').replace(/^[….\s]+|[….\s]+$/g, '').trim();
  // A quote that starts mid-word ("ication. The contradiction is stark …")
  // begins in the previous sentence: key it on its own sentence, or, with no
  // boundary in sight, on the words after the fragment.
  // A whole-word lowercase cue ("never countersigned") is keyed as it stands;
  // only a quote that really begins inside a word on the page loses its
  // fragment. A boundary after an abbreviation ("Mr.", "no.", "s.") is not a
  // sentence end.
  if (/^[a-z]/.test(n)) {
    var cutF = voFragmentCut(n);
    if (cutF !== -1) n = n.slice(cutF + 1).trim();
    else {
      var flatL = s.replace(/\s+/g, ' '), atL = flatL.toLowerCase().indexOf(n.slice(0, 60).toLowerCase());
      if (atL > 0 && /[A-Za-zÀ-ɏ]/.test(flatL.charAt(atL - 1))) n = n.replace(/^\S+\s+/, '');
    }
  }
  if (n.length < 12) return null;
  var key = n.slice(0, 60).toLowerCase();
  var flat = s.replace(/\s+/g, ' ');
  var at = flat.toLowerCase().indexOf(key);
  if (at === -1) return null;
  var start = Math.max(0, at - 400), end = Math.min(flat.length, at + key.length + 400);
  var seg = flat.slice(start, end), rel = at - start;
  // No sentence boundary on a form or OCR page: the window closes to 160
  // characters each side, so a letterhead date never dates the quote.
  var sb = seg.lastIndexOf('. ', rel); if (sb === -1) sb = seg.lastIndexOf('; ', rel);
  var se = seg.indexOf('. ', rel + key.length);
  var from = sb === -1 ? Math.max(0, rel - 160) : sb + 2;
  var to = se === -1 ? Math.min(seg.length, rel + key.length + 160) : se;
  // Fixed fallback windows can land inside a word. Expand to the actual word
  // boundaries rather than printing fragments such as "tial investment" or
  // ending at "tran" as if either were verbatim evidence.
  if (from > 0 && /[A-Za-zÀ-ɏ]/.test(seg.charAt(from - 1)) && /[A-Za-zÀ-ɏ]/.test(seg.charAt(from))) {
    while (from > 0 && /[A-Za-zÀ-ɏ]/.test(seg.charAt(from - 1))) from--;
  }
  if (to < seg.length && /[A-Za-zÀ-ɏ]/.test(seg.charAt(to - 1)) && /[A-Za-zÀ-ɏ]/.test(seg.charAt(to))) {
    while (to < seg.length && /[A-Za-zÀ-ɏ]/.test(seg.charAt(to))) to++;
  }
  return seg.slice(from, to);
}

// Nesting-aware: the record's own quotation marks inside a quoted passage
// ('The operator is "errant" and non-compliant') stay inside it. A flat
// /"([^"]+)"/ closed the passage at the record's inner opening mark, so the
// anchor quote lost "errant" and came back in pieces, each one twice (Public
// Protector submission run). Inside an open passage, a mark after a space and
// before a word opens an inner quotation and the next mark closes it; a
// passage cut before its closing mark ends at the last mark seen. The report's
// voQuoteSpans reads quotes the same way.
// Where a quoted passage that opens at `o` closes. Inside it, a straight
// mark after a space or "(" and before a word opens an inner quotation only
// when the next straight mark closes it inside the passage, and a curly “
// only when its ” comes first; otherwise the mark is the record's own
// unbalanced quotation, cut by the snippet window, and is a literal
// character. A straight mark followed by the engine's own structure (" (",
// " vs ", " — ", the end) always closes the passage, so engine text never
// leaks into the verbatim record (verification of this run).
function voQuoteClose(s, o) {
  var n = s.length, depth = 0, last = -1;
  var isQ = function (ch) { return ch === '"' || ch === '“' || ch === '”'; };
  var outerClose = function (b) { return /^(?:\s*$|\s*\(|\s+(?:vs\.?|versus|beside|yet|and\s+["“])(?=[\s"“]|$)|\s*[—–]|\s*[.;,]\s*(?:$|["“(]))/.test(s.slice(b + 1, b + 24)); };
  for (var b = o + 1; b < n; b++) {
    var c = s.charAt(b);
    if (!isQ(c)) continue;
    last = b;
    if (c === '"' && depth > 0 && outerClose(b)) return { close: b, last: last };
    if (c === '“') {
      var cc = s.indexOf('”', b + 1), stop = -1;
      for (var k = b + 1; k < n; k++) if (s.charAt(k) === '"' && outerClose(k)) { stop = k; break; }
      if (cc !== -1 && (stop === -1 || cc < stop)) depth++;
      continue;
    }
    var prev = s.charAt(b - 1), nextWord = b + 1 < n && /[A-Za-z0-9À-ɏ]/.test(s.charAt(b + 1));
    if (c === '"' && depth === 0 && b > o + 1 && nextWord && (/\s/.test(prev) || prev === '(' || prev === '[')) {
      var m1 = s.indexOf('"', b + 1);
      if (m1 !== -1 && !outerClose(m1)) depth++;
      continue;
    }
    if (depth > 0) { depth--; continue; }
    return { close: b, last: last };
  }
  return { close: -1, last: last };
}
function voExtractQuotes(text) {
  var s = String(text == null ? '' : text), out = [], seen = {}, m, n = s.length, i = 0;
  var push = function (q) { q = q.replace(/\s+/g, ' ').trim(); if (q.length >= 6 && !seen[q]) { seen[q] = true; out.push(q); } };
  while (i < n) {
    var o = -1;
    for (var a = i; a < n; a++) { var ca = s.charAt(a); if (ca === '"' || ca === '“' || ca === '”') { o = a; break; } }
    if (o === -1) break;
    var qc = voQuoteClose(s, o), close = qc.close === -1 ? qc.last : qc.close;
    if (close <= o) break;
    push(s.slice(o + 1, close));
    i = close + 1;
  }
  // A term in single quotes ('Astron Motor Fuel' means …) with no inner
  // apostrophe and at least twelve characters is a quote too.
  var sRe = /(?:^|[\s(\[:,])['‘]([^'‘’\n]{12,})['’](?=[\s.,;:)\]]|$)/g;
  while ((m = sRe.exec(s)) !== null) push(m[1]);
  return out;
}

function voParsePages(loc) {
  // Reads "Page 88", "Page 15 vs Page 85", AND the plural set form this engine
  // itself writes since multi-page anchoring — "Pages 1, 3, 4" / "Pages 12-14".
  // The old /page\s+\d+/ missed the plural entirely (anchor.where came back
  // null on set-anchored findings) and kept duplicates ("p.88/88").
  var s = String(loc == null ? '' : loc), out = [], seen = {}, m;
  var re = /pages?\s+((?:\d+)(?:\s*[,\-&]\s*\d+)*)/gi;
  while ((m = re.exec(s)) !== null) {
    var nums = m[1].match(/\d+/g) || [];
    for (var i = 0; i < nums.length; i++) {
      var n = parseInt(nums[i], 10);
      if (n > 0 && !seen[n]) { seen[n] = true; out.push(n); }
    }
  }
  return out;
}

// A sortable calendar key (YYYYMMDD) for a date token, or null if unparseable.
// Numeric DD/MM/YYYY is read day-first (South African convention).
var VO_MON = { jan:1, feb:2, mar:3, apr:4, may:5, jun:6, jul:7, aug:8, sep:9, oct:10, nov:11, dec:12 };
// OCR confusions of the three-letter month prefix ("13 Apnl 2025"): only
// unambiguous misreads are aliased; an ambiguous prefix stays unparsed rather
// than guessed (precision over recall, ENGINE.md §0).
var VO_MON_OCR_ALIAS = { apn: 4, apv: 4, mra: 3, mrc: 3, mau: 5, mry: 5, sem: 9 };
function voMonthOf(tok3) { return VO_MON[tok3] || VO_MON_OCR_ALIAS[tok3] || 0; }
// "Date: 3 October 2026" on a page, later than the calendar day (Africa/
// Johannesburg, UTC+2, no daylight saving) of the instant the caller passes
// as the analysis reference. The engine never reads the clock: the instant is
// an input (non-negotiable 5), and without one this returns nothing. The
// Public Protector submission was dated 3 October and sealed at 22:11 on
// 2 October; nothing read the date against the seal.
var VO_DATE_LABEL_HEAD_RE = /(?:^|[\s|>(])Date\s*:\s*/g;
var VO_DATE_QUALIFIER_RE = /\b(?:due|expiry|expiration|commencement|commencing|effective|hearing|termination|renewal|review|payment|invoice|valid|validity|completion|delivery|start|starting|end|ending|issue|birth|closing|signature|signing|transfer|registration|lodgement|lodgment|occupation|possession|cancellation|maturity|settlement|trial|court|return|filing|deadline|target|launch|release|order|purchase|sale|vesting|lease|expected|estimated|anticipated|next|last|final|new|reference|ref|meeting|inspection|appointment|interview|arrival|departure|travel|exam|examination)\s*$/i;
function voDatedAfterReference(textBlocks, referenceTime, firstPages) {
  var t = referenceTime ? Date.parse(String(referenceTime)) : NaN;
  if (!isFinite(t)) return [];
  var sast = new Date(t + 2 * 3600 * 1000);
  var refKey = sast.getUTCFullYear() * 10000 + (sast.getUTCMonth() + 1) * 100 + sast.getUTCDate();
  var MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var refTxt = sast.getUTCDate() + ' ' + MON[sast.getUTCMonth()] + ' ' + sast.getUTCFullYear();
  var byDate = {}, order = [];
  // A document states its own date on its first page; a "Commencement Date",
  // "Due Date" or "Hearing Date" is a date the document names, not its date.
  var pagesToRead = Array.isArray(firstPages) && firstPages.length ? firstPages : [1];
  for (var pr = 0; pr < pagesToRead.length; pr++) {
    var b = pagesToRead[pr] - 1;
    if (b < 0 || b >= (textBlocks || []).length) continue;
    var s = String(textBlocks[b] || '').replace(VO_SEAL_BOILERPLATE_RE, ' '), m;
    VO_DATE_LABEL_HEAD_RE.lastIndex = 0;
    while ((m = VO_DATE_LABEL_HEAD_RE.exec(s)) !== null) {
      if (VO_DATE_QUALIFIER_RE.test(s.slice(Math.max(0, m.index - 30), m.index + (m[0].search(/Date/i) > 0 ? m[0].search(/Date/i) : 0)))) continue;
      var head = s.slice(m.index + m[0].length, m.index + m[0].length + 40);
      var ds = voExtractDates(head);
      if (!ds.length || head.toLowerCase().indexOf(ds[0].toLowerCase()) !== 0) continue;
      var key = voDateSortKey(ds[0]);
      if (key === null || key <= refKey) continue;
      if (!byDate[ds[0]]) { byDate[ds[0]] = []; order.push(ds[0]); }
      if (byDate[ds[0]].indexOf(b + 1) === -1) byDate[ds[0]].push(b + 1);
    }
  }
  return order.slice(0, 3).map(function (d) {
    var pg = byDate[d];
    return { type: 'CT03', location: 'Page ' + pg.join(', '),
      text: 'The document is dated "' + d + '" (p. ' + pg.join(', ') + '), later than the day it was analysed for sealing (' + refTxt + ', Africa/Johannesburg): confirm the date it was signed or sent. Recorded, not scored.' };
  });
}

// Historical records are supported, but medieval/far-future years in OCR text
// are debris, not chronology events. Fixed bounds keep repeat scans deterministic
// while still admitting future expiry, hearing and commencement dates.
function voDocumentaryYearPlausible(year) {
  var y = Number(year);
  return isFinite(y) && y >= 1900 && y <= 2200;
}

function voDateSortKey(str) {
  var s = String(str == null ? '' : str).toLowerCase().trim(), m;
  // No date is better than an impossible one. A dropped range dash turned
  // "3–7 Mar 2025" into "37 Mar 2025" in the Greensky ledger; month-name
  // dates previously bypassed even the day/month bounds applied to numeric dates.
  function validKey(y, mo, d) {
    y = +y; mo = +mo; d = +d;
    if (!voDocumentaryYearPlausible(y) || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    var chk = new Date(Date.UTC(y, mo - 1, d));
    if (chk.getUTCFullYear() !== y || chk.getUTCMonth() + 1 !== mo || chk.getUTCDate() !== d) return null;
    return y * 10000 + mo * 100 + d;
  }
  if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/))) return validKey(m[1], m[2], m[3]);
  // Year first with strokes or dots is year, month, day: the form a WhatsApp export prints in South Africa.
  if ((m = s.match(/^(\d{4})([\/.])(\d{1,2})\2(\d{1,2})$/))) return validKey(m[1], m[3], m[4]);
  if ((m = s.match(/^(\d{1,2})\s+([a-z]{3,})\.?,?\s+(\d{4})$/))) { var mo = voMonthOf(m[2].slice(0, 3)); if (mo) return validKey(m[3], mo, m[1]); }
  if ((m = s.match(/^([a-z]{3,})\.?\s+(\d{1,2}),?\s+(\d{4})$/))) { var mo2 = voMonthOf(m[1].slice(0, 3)); if (mo2) return validKey(m[3], mo2, m[2]); }
  // Slash/dash numeric dates may carry 2-digit years (15/11/17). DOTTED triples
  // with a short final part ("1.1.10") are far more often CLAUSE NUMBERS than
  // dates in legal text — the AllFuels bundle put "clause 1.1.10" into the
  // story digest as "On 1.1.10" — so the dotted form requires a 4-digit year.
  if ((m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/))) {
    var y = +m[3]; if (y < 100) y += 2000;
    return validKey(y, m[2], m[1]);
  }
  if ((m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/))) return validKey(m[3], m[2], m[1]);
  return null;
}

