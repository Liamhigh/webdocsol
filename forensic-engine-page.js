// ============== FORENSIC CONTRADICTION ENGINE v5.7.6-web ================
// 62 Contradiction Types | 64 Detectors | 17 Serial Patterns
// ========================================================================


// ========================================================================
// VERUM OMNIS FORENSIC CONTRADICTION ENGINE v5.7.6-web
// 62 Contradiction Types | 64 Detectors | 17 Serial Patterns
// + signed rule packages, applied additively (see SIGNED RULE PACKAGES below)
// ========================================================================
// This engine analyzes documents for internal contradictions, fraudulent
// patterns, and forensic anomalies. It is designed to detect perjury,
// forgery, document tampering, and systemic fraud across any document.
//
// Lineage: port of the sealed Python engine v5.3.1c (Seal
// VO-CE-v531c-DIGSIM-20260713, Constitution v6.0 Final) — previously
// versioned "v2.0" here, which detached the web engine from its sealed
// lineage. v5.3.2-web adds the 1 Aug 2026 external-review fixes (CT14/CT38/
// CT05/CT39/CT43, template suppression, no-anchor-no-weight), subject
// alignment (v5.2.9 lineage) and per-detector confidence calibration.
// Every scan result stamps this version so a sealed report can always be
// traced to the exact engine that produced it. v5.3.3-web enforces the
// anchor rule in full (an unanchorable content finding is moved out of the
// findings into the disclosed engine notes — the Constitution's "if a
// sentence cannot cite anchors, it cannot exist", not merely demoted) and
// threads this version into the findings JSON and report stamps, which
// previously carried a hard-coded "v2.0".
// ========================================================================
var VO_ENGINE_VERSION = '5.7.6-web';

// Content mass: how much DISTINCT content a page carries, for page-emptiness
// statistics only (never for the detectors, which see the full text). Raw
// character counts are defeated by the engine's own seal footers: a bundle
// sealed N times carries N identical footer layers per page, so an image-only
// page in an 8x-sealed Greensky bundle measured 1,000+ chars, looked like a
// text page, silently skipped OCR, and lost the "unread pages" disclosure.
// Here: known Verum Omnis boilerplate, emails, phones, hashes and digits are
// stripped, then each distinct word counts ONCE — identical footer layers
// collapse to nothing while real prose keeps its mass.
// A page carrying less distinct-content mass than this is "near-empty" —
// CT26 reports such pages as most likely image-only and not captured by OCR.
// The OCR candidate threshold (VO_OCR_EMPTY_CHARS, page-native in
// seal-document.html) must stay >= this value, or the engine names a gap it
// never tried to close. Exported and drift-locked by tests/ocr-rescue.
var VO_NEAR_EMPTY_CHARS = 40;
// Minimum substantive character mass a page must retain after seal and
// transport furniture are removed before CT55 may compare it with another.
// A signature-only or blank page carries no drafting to coordinate.
var VO_COORDINATION_MIN_MASS = 120;
// Words that belong to the transport, the calendar header or the machine, never
// to the drafting. A page whose only surviving vocabulary is this list carries
// nothing to compare: the 11 December 2026 case-file run reduced six email pages
// to exactly this residue and still paired them at 100%.
var VO_TRANSPORT_WORDS = { com: 1, net: 1, org: 1, gov: 1, edu: 1, outlook: 1, office365: 1, eurprd: 1, prod: 1, mail: 1, smtp: 1, esmtp: 1, tls: 1, ssl: 1, cipher: 1, ecdhe: 1, rsa: 1, aes: 1, gcm: 1, sha: 1, mime: 1, charset: 1, utf: 1, ascii: 1, quoted: 1, printable: 1, multipart: 1, alternative: 1, boundary: 1, version: 1, frontend: 1, transport: 1, receiver: 1, client: 1, sender: 1, header: 1, headers: 1, dkim: 1, dmarc: 1, spf: 1, compauth: 1, reason: 1, helo: 1, ip: 1, dns: 1, editor: 1, jan: 1, feb: 1, mar: 1, apr: 1, may: 1, jun: 1, jul: 1, aug: 1, sep: 1, sept: 1, oct: 1, nov: 1, dec: 1, mon: 1, tue: 1, wed: 1, thu: 1, fri: 1, sat: 1, sun: 1, gmt: 1, utc: 1, pdt: 1, sast: 1, with: 1, for: 1 };
// A page must carry this many distinct drafting words before CT55 may pair it.
var VO_COORDINATION_MIN_DRAFTING_WORDS = 25;
var VO_PROSE_FUNCTION_WORD = /^(?:the|and|of|to|in|that|this|these|those|was|were|is|are|for|with|on|by|from|they|he|she|it|as|not|which|who|whom|whose|a|an|has|have|had|be|been|will|would|shall|should|may|must|or|but|if|when|after|before|under|upon|there|their|its|our|your|his|her|them|we|us|at|into|than|then|so|such)\b/i;
function voCoordinationDraftingWords(text) {
  // Only prose counts. A DKIM block leaves fragments such as "momeq" and
  // "llewgf" behind, which are alphabetic and vowel-bearing but are not words a
  // person drafted. A run counts only if it reads as a sentence: enough words,
  // and the function words that prose always carries.
  var runs = String(text || '').split(/[.!?;]|\n+/);
  var seen = {}, count = 0;
  for (var r = 0; r < runs.length; r++) {
    var words = runs[r].toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/).filter(function (w) { return w.length > 0; });
    if (words.length < 5) continue;
    var fn = 0;
    for (var f = 0; f < words.length; f++) if (VO_PROSE_FUNCTION_WORD.test(words[f])) fn++;
    if (fn < 2) continue;
    for (var i = 0; i < words.length; i++) {
      var t = words[i];
      if (t.length < 3 || seen[t] || VO_TRANSPORT_WORDS[t]) continue;
      if (!/[aeiouy]/.test(t)) continue;
      seen[t] = 1; count++;
    }
  }
  return count;
}
// A mail header line, including the ones RFC-822 lets wrap. Used to cut the
// whole header block rather than only the first line of it.
var VO_TRANSPORT_HEADER_RE = /^[ \t]*(?:received|dkim-signature|domainkey-signature|authentication-results|arc-seal|arc-message-signature|arc-authentication-results|x-[a-z0-9-]+|content-[a-z-]+|mime-version|boundary|message-id|return-path|received-spf|reply-to|sender|from|to|cc|bcc|subject|date|thread-index|thread-topic|importance|priority|user-agent|x-mailer|list-[a-z0-9-]+|errors-to|delivered-to|envelope-to|in-reply-to|references)\s*:/i;
// A shared eight-word sequence that is itself transport or seal furniture
// cannot prove that a person drafted anything: it proves the same footer was
// printed twice.
var VO_TRANSPORT_FURNITURE_RE = /\b(?:dkim|dmarc|spf|authentication-results|arc-seal|arc-message-signature|received|quoted-printable|charset|mime-version|message-id|content-type|content-transfer-encoding|boundary|diagnosticdata|createmessage|x-forwarded|x-mailer|unsubscribe|opentimestamps|patent\s+pending|private\s+seal|free\s+tier|drive\s+folder|sealed\s+files|verum\s+omnis|sealed\s+original|scan\s+the\s+code)\b/i;

function voStripEmailTransport(T) {
  // Transport artifacts are not drafted substance (live-run F004-F008:
  // MIME headers, Forefront-Antispam reports, base64 blobs, quoted-reply
  // chains, "mailbox is full" auto-replies and notice footers all
  // produced spurious coordination pairs). Strip them before the
  // substantive comparison.
  var raw = String(T || '');
  // RFC-822 header blocks wrap across lines. Blanking only the line that
  // carries the header name leaves every continuation line behind, and a
  // Received chain routed through one mail tenant then hands two unrelated
  // messages the same machine names. The 11 December 2026 case-file run
  // reported five clusters of "coordinated drafting" that were nothing but
  // header furniture: DKIM bh=/b= values (p. 149), an Outlook Received chain
  // (p. 154), =?us-ascii?Q?...?= encoded words (p. 157).
  raw = raw.replace(/=\r?\n/g, '');
  var lines = raw.split('\n'), keptLines = [], inHeader = false;
  for (var li = 0; li < lines.length; li++) {
    var ln = lines[li];
    if (VO_TRANSPORT_HEADER_RE.test(ln)) { inHeader = true; continue; }
    if (inHeader && /^[ \t]+\S/.test(ln)) continue;
    inHeader = false;
    keptLines.push(ln);
  }
  raw = keptLines.join('\n');
  // A MIME encoded word can itself wrap, so the terminator is searched
  // forward rather than on one line.
  raw = raw.replace(/=\?[A-Za-z0-9._-]+\?[BQbq]\?[\s\S]{0,400}?\?=/g, ' ');
  // Exchange and capture containers label the transport, not the drafting.
  raw = raw.replace(/\[[^\]\n]{0,90}\b(?:Stage\s*:\s*[A-Za-z]+|DiagnosticData|CreateMessage|Exchange|SMTP|OCR)\b[^\]\n]{0,90}\]/gi, ' ');
  // A PDF extractor can separate a header label from the block it introduced,
  // so the continuation lines arrive with no "Received:" above them. Cut the
  // handshake and authentication lines by their own content instead.
  raw = raw.replace(/^[ \t]*.*(?:Microsoft\s+SMTP\s+Server|Frontend\s+Transport|with\s+SMTP|version\s*=\s*TLS|cipher\s*=|as\s+permitted\s+sender|dkim\s*=|dmarc\s*=|spf\s*=|compauth\s*=|smtp\.mailfrom|header\.from|header\.d|helo\s*=|client-ip\s*=|receiver\s*=|reason\s*=\s*\d|with\s+ESMTP|TLS_ECDHE|TLS_AES).*$/gim, ' ');
  // IP literals, hostnames and DKIM parameters are identifiers, not words.
  raw = raw.replace(/\(\s*(?:\d{1,3}\s*\.\s*){3}\d{1,3}[^)]{0,24}\)/g, ' ');
  raw = raw.replace(/\(\s*[0-9a-f]{1,4}(?::[0-9a-f]{0,4}){2,}[^)]{0,24}\)/gi, ' ');
  raw = raw.replace(/\b[A-Za-z0-9-]+(?:\s?\.\s?[A-Za-z0-9-]+){2,}\b/g, ' ');
  raw = raw.replace(/\b(?:darn|bh|b|d|s|t|x|h|i|p|v)\s*=\s*[^\s;,)]{0,120}/g, ' ');
  raw = raw.replace(/^[ \t]*>.*$/gm, ' ');
  raw = raw.replace(/https?:\/\/\S+/gi, ' ');
  raw = raw.replace(/[A-Za-z0-9+/]{24,}={0,2}/g, ' ');
  // Standard confidentiality/transmission language is shared by unrelated
  // firms. It cannot supply the substantive vocabulary for coordination.
  var parts = raw.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [];
  var keep = [];
  for (var i = 0; i < parts.length; i++) {
    var p = parts[i];
    var standard = /\b(?:confidential|intended\s+solely|named\s+recipient|received\s+this\s+email\s+in\s+error|notify\s+the\s+sender|transmission\s+errors?|interception|corruption|viruses?|email\s+disclaimer)\b/i.test(p) ||
      (/\bunauthori[sz]ed\s+(?:review|use|disclosure|copying|distribution)\b/i.test(p) && /\b(?:prohibited|delete|email|attachments?)\b/i.test(p)) ||
      /\b(?:mailbox\s+is\s+full|automatic(?:ally)?\s+(?:reply|response)|out\s+of\s+office|on\s+vacation|no\s+longer\s+(?:at|with)\s+this\s+(?:employer|company|organisation|organization))\b/i.test(p) ||
      /\bthis\s+notice\s+is\s+also\s+being\s+sent\b/i.test(p);
    if (!standard) keep.push(p);
  }
  return keep.join(' ');
}
var VO_SEAL_BOILERPLATE_RE = /VERUM\s+OMNIS\s+SEALED\s+ORIGINAL|PRIVATE\s+SEAL(?:\s*[-–—]+\s*FREE\s+TIER)?|VERIFY\s+SEAL|scan\s+the\s+code\s+or\s+verify\s+at|verumglobal\.foundation(?:\/verify\.html)?|OpenTimestamps(?:\s*:\s*verify\s+at\s+\/verify)?|Anchoring:\s*not\s+performed|Anchored\s+(?:once\s+its\s+\.ots\s+receipt\s+is\s+issued|by\s+its\s+\.ots\s+receipt)\s+\(Bitcoin\s+normally\s+confirms\s+within\s+a\s+couple\s+of\s+hours\s+of\s+sealing\)|With\s+its\s+\.ots\s+receipt,\s+anchored\s+to\s+the\s+Bitcoin\s+blockchain\s+\(confirmation\s+normally\s+takes\s+a\s+couple\s+of\s+hours\)|Patent\s+Pending|\bSAST\b|Africa\/Johannesburg|AI\s+FORENSICS\s+FOR\s+TRUTH|Founder,?\s+Verum\s+Omnis|\bVerum\s+Omnis\b|\bSeal:\s*|\bChain:\s*\d+\s*prev\b|\bUTC\b|\bFREE\s+TIER\b/gi;
function voContentMass(t) {
  var s = String(t || '').toLowerCase()
    .replace(VO_SEAL_BOILERPLATE_RE, ' ')
    .replace(/\S+@\S+/g, ' ')
    .replace(/\+?\d[\d\s()\/-]{6,}\d/g, ' ')
    .replace(/[0-9a-f]{10,}/g, ' ')
    .replace(/\d/g, ' ');
  var words = s.split(/[^a-z]+/);
  var seen = {}, mass = 0;
  for (var i = 0; i < words.length; i++) {
    var w = words[i];
    if (w.length > 2 && !seen[w]) { seen[w] = 1; mass += w.length + 1; }
  }
  return mass;
}

// ===================== 62 CONTRADICTION TYPES =====================
// Organized by forensic category. Each type has a detector function,
// severity weight, and evidentiary classification.

var CONTRADICTION_TYPES = {
  // === CATEGORY 1: STATEMENTAL CONTRADICTIONS (1-8) ===
  // Direct conflicts between statements, claims, or assertions

  CT01_DIRECT_STATEMENT: {
    id: 'CT01', name: 'Direct Statement Contradiction',
    desc: 'Two statements in the document directly oppose each other',
    severity: 5, category: 'STATEMENTAL', scope: ['self', 'pair'],
    example: '"Payment was made on 15 March" vs "No payment was ever made"'
  },
  CT02_NUMERICAL_DISCREPANCY: {
    id: 'CT02', name: 'Numerical Discrepancy',
    desc: 'Numbers, amounts, or quantities do not match across the document',
    severity: 4, category: 'STATEMENTAL', scope: ['self', 'pair'],
    example: 'Invoice total R50,000 but supporting docs show R45,000'
  },
  CT03_DATE_INCONSISTENCY: {
    id: 'CT03', name: 'Date Inconsistency',
    desc: 'Dates, timestamps, or chronological references conflict',
    severity: 5, category: 'STATEMENTAL', scope: ['self', 'pair'],
    example: 'Contract dated 2024-01-15 references an event from 2024-03-20'
  },
  CT04_TEMPORAL_SEQUENCE_BREAK: {
    id: 'CT04', name: 'Temporal Sequence Break',
    desc: 'Events are described in an impossible chronological order',
    severity: 4, category: 'STATEMENTAL', scope: ['self'],
    example: 'Document claims discovery happened before the incident occurred'
  },
  CT05_CAUSAL_IMPOSSIBILITY: {
    id: 'CT05', name: 'Causal Impossibility',
    desc: 'A claimed cause could not have produced the stated effect',
    severity: 3, category: 'STATEMENTAL', scope: ['self'],
    example: 'Email claims response was sent before the original was received'
  },
  CT06_LOGICAL_IMPOSSIBILITY: {
    id: 'CT06', name: 'Logical Impossibility',
    desc: 'The document asserts something that is logically impossible',
    severity: 5, category: 'STATEMENTAL', scope: ['self'],
    example: 'Entity claims to be both registered and deregistered simultaneously'
  },
  CT07_SCOPE_CREEP: {
    id: 'CT07', name: 'Scope Creep Indicator',
    desc: 'Document scope expands beyond original stated boundaries',
    severity: 2, category: 'STATEMENTAL', scope: ['pair'],
    example: 'Quote for kitchen renovation includes pool construction'
  },
  CT08_TERM_DEFINITION_CONFLICT: {
    id: 'CT08', name: 'Term Definition Contradiction',
    desc: 'Key terms are defined differently in different sections',
    severity: 3, category: 'STATEMENTAL', scope: ['self'],
    example: '"Net profit" defined one way in section 2, another in section 8'
  },

  // === CATEGORY 2: IDENTITY CONTRADICTIONS (9-14) ===
  // Conflicts involving people, entities, roles, or identities

  CT09_IDENTITY_CONTRADICTION: {
    id: 'CT09', name: 'Identity Contradiction',
    desc: 'The same person/entity is described with conflicting attributes',
    severity: 5, category: 'IDENTITY', scope: ['self', 'pair'],
    example: 'Director listed as John Smith (ID 760101) and John Smit (ID 850202)'
  },
  CT10_ROLE_CONTRADICTION: {
    id: 'CT10', name: 'Role Contradiction',
    desc: 'Person acts in a capacity they do not hold',
    severity: 4, category: 'IDENTITY', scope: ['self', 'pair'],
    example: 'Person signs as "Managing Director" but company records show different MD'
  },
  CT11_AUTHORITY_CONTRADICTION: {
    id: 'CT11', name: 'Authority Contradiction',
    desc: 'Action taken exceeds stated authority or delegation',
    severity: 5, category: 'IDENTITY', scope: ['self', 'pair'],
    example: 'Junior employee approves R5 million expenditure without authorization'
  },
  CT12_NAME_SPELLING_VARIATION: {
    id: 'CT12', name: 'Name Spelling Variation',
    desc: 'Same entity/person spelled differently across document',
    severity: 2, category: 'IDENTITY', scope: ['self', 'pair'],
    example: '"Johannes van der Merwe" vs "Johannes van der Merve"'
  },
  CT13_TITLE_INCONSISTENCY: {
    id: 'CT13', name: 'Title Inconsistency',
    desc: 'Professional titles, ranks, or designations do not match',
    severity: 2, category: 'IDENTITY', scope: ['self', 'pair'],
    example: 'Signatory titled "Dr" in one section, "Mr" in another'
  },
  CT14_ENTITY_STATUS_CONFLICT: {
    id: 'CT14', name: 'Entity Status Contradiction',
    desc: 'Organization claimed status does not match reality',
    severity: 5, category: 'IDENTITY', scope: ['self', 'pair'],
    example: 'Company claims "registered and active" but CIPC shows deregistered'
  },

  // === CATEGORY 3: FINANCIAL CONTRADICTIONS (15-22) ===
  // Monetary, accounting, and financial inconsistencies

  CT15_AMOUNT_DISCREPANCY: {
    id: 'CT15', name: 'Amount Discrepancy',
    desc: 'Financial amounts do not reconcile across the document',
    severity: 5, category: 'FINANCIAL', scope: ['self', 'pair'],
    example: 'Subtotal R100,000 + VAT R15,000 = Total R120,000 (should be R115,000)'
  },
  CT16_CURRENCY_MISMATCH: {
    id: 'CT16', name: 'Currency Mismatch',
    desc: 'Currency conversions or references are inconsistent',
    severity: 4, category: 'FINANCIAL', scope: ['self', 'pair'],
    example: 'Contract in USD but invoice in ZAR without conversion rate'
  },
  CT17_ACCOUNT_NUMBER_INVALID: {
    id: 'CT17', name: 'Account Number Invalidity',
    desc: 'Bank account numbers fail validation or are inconsistent',
    severity: 5, category: 'FINANCIAL', scope: ['self'],
    example: 'Bank account number changes between pages of same document'
  },
  CT18_BANK_DETAIL_MISMATCH: {
    id: 'CT18', name: 'Bank Detail Mismatch',
    desc: 'Banking details conflict with known or stated information',
    severity: 5, category: 'FINANCIAL', scope: ['pair'],
    example: 'Payment instruction to Bank A but company normally uses Bank B'
  },
  CT19_VAT_NUMBER_INVALID: {
    id: 'CT19', name: 'VAT Number Invalid',
    desc: 'VAT number is not in the valid South African form or is inconsistent',
    severity: 4, category: 'FINANCIAL', scope: ['self'],
    example: 'a stated VAT number is not a 10-digit number beginning with 4'
  },
  CT20_REGISTRATION_NUMBER_FAKE: {
    id: 'CT20', name: 'Registration Number Fake',
    desc: 'Company or entity registration number is invalid or fabricated',
    severity: 5, category: 'FINANCIAL', scope: ['self'],
    example: 'CIPC registration number does not match entity name'
  },
  CT21_QUOTATION_MISMATCH: {
    id: 'CT21', name: 'Quotation Mismatch',
    desc: 'Quoted terms, prices, or conditions differ from final document',
    severity: 3, category: 'FINANCIAL', scope: ['pair'],
    example: 'Quote states 30-day payment but invoice demands immediate payment'
  },
  CT22_FINANCIAL_CALCULATION_ERROR: {
    id: 'CT22', name: 'Financial Calculation Error',
    desc: 'Mathematical calculations in financial sections are incorrect',
    severity: 4, category: 'FINANCIAL', scope: ['self'],
    example: 'VAT calculated at 20% when standard rate is 15%'
  },

  // === CATEGORY 4: DOCUMENT INTEGRITY CONTRADICTIONS (23-30) ===
  // Physical and digital document manipulation indicators

  CT23_SIGNATURE_MISMATCH: {
    id: 'CT23', name: 'Signature Mismatch',
    desc: 'Signature does not match known specimen or appears forged',
    severity: 5, category: 'INTEGRITY', scope: ['self'],
    example: 'Signature on page 1 visibly different from signature on page 5'
  },
  CT24_METADATA_CONTRADICTION: {
    id: 'CT24', name: 'Metadata Contradiction',
    desc: 'PDF metadata conflicts with document content or claims',
    severity: 4, category: 'INTEGRITY', scope: ['self'],
    example: 'Document claims created 2024-01-01 but metadata shows 2024-06-15'
  },
  CT25_FONT_INCONSISTENCY: {
    id: 'CT25', name: 'Font Inconsistency',
    desc: 'Different fonts used where consistency is expected',
    severity: 3, category: 'INTEGRITY', scope: ['self'],
    example: 'Body text uses Arial on some pages, Times New Roman on others'
  },
  CT26_FORMAT_ANOMALY: {
    id: 'CT26', name: 'Format Anomaly',
    desc: 'Document formatting shows signs of editing or manipulation',
    severity: 3, category: 'INTEGRITY', scope: ['self'],
    example: 'Margins, headers, or page numbering change mid-document'
  },
  CT27_LAYOUT_MANIPULATION: {
    id: 'CT27', name: 'Layout Manipulation',
    desc: 'Page layout shows content was added, removed, or rearranged',
    severity: 4, category: 'INTEGRITY', scope: ['self'],
    example: 'Page 3 has different header/footer suggesting inserted page'
  },
  CT28_IMAGE_INTEGRITY_FAILURE: {
    id: 'CT28', name: 'Image Integrity Failure',
    desc: 'Embedded images show signs of manipulation or replacement',
    severity: 4, category: 'INTEGRITY', scope: ['self'],
    example: 'Logo image has different compression than surrounding content'
  },
  CT29_TIMESTAMP_MANIPULATION: {
    id: 'CT29', name: 'Timestamp Manipulation',
    desc: 'Document timestamps are inconsistent or impossible',
    severity: 5, category: 'INTEGRITY', scope: ['self'],
    example: 'Document modification time precedes creation time'
  },
  CT30_VERSION_CONTROL_ANOMALY: {
    id: 'CT30', name: 'Version Control Anomaly',
    desc: 'Document version tracking is inconsistent or absent',
    severity: 2, category: 'INTEGRITY', scope: ['self', 'pair'],
    example: 'Page footer says "Version 3" but header says "Version 1"'
  },

  // === CATEGORY 5: CROSS-REFERENCE CONTRADICTIONS (31-35) ===
  // Failures in internal and external document references

  CT31_CROSS_REFERENCE_FAILURE: {
    id: 'CT31', name: 'Cross-Reference Failure',
    desc: 'Referenced sections, clauses, or documents do not exist or conflict',
    severity: 3, category: 'CROSS_REF', scope: ['self', 'pair'],
    example: '"See Appendix A" but no Appendix A exists in document'
  },
  CT32_SOURCE_ATTRIBUTION_FAILURE: {
    id: 'CT32', name: 'Source Attribution Failure',
    desc: 'Cited sources cannot be verified or do not support claims',
    severity: 4, category: 'CROSS_REF', scope: ['self', 'pair'],
    example: 'Cites "Case 123/2024" but court records show no such case'
  },
  CT33_LEGAL_REFERENCE_INVALID: {
    id: 'CT33', name: 'Legal Reference Invalid',
    desc: 'Referenced legislation, cases, or regulations are incorrect',
    severity: 4, category: 'CROSS_REF', scope: ['self'],
    example: 'References "Section 42 of the Companies Act" but Act has no Section 42'
  },
  CT34_PRECEDENT_VIOLATION: {
    id: 'CT34', name: 'Precedent Violation',
    desc: 'Document contradicts established legal or procedural precedent',
    severity: 3, category: 'CROSS_REF', scope: ['conditional'],
    example: 'Court order format deviates from standard High Court requirements'
  },
  CT35_PROCEDURE_BREACH: {
    id: 'CT35', name: 'Procedure Breach',
    desc: 'Required procedural steps were skipped or incorrectly followed',
    severity: 4, category: 'CROSS_REF', scope: ['conditional'],
    example: 'Contract signed without required witness signatures'
  },

  // === CATEGORY 6: CONTACT & LOCATION CONTRADICTIONS (36-38) ===
  // Physical address, contact details, and jurisdictional issues

  CT36_ADDRESS_CONTRADICTION: {
    id: 'CT36', name: 'Address Contradiction',
    desc: 'Physical addresses are inconsistent or non-existent',
    severity: 3, category: 'CONTACT', scope: ['self', 'pair'],
    example: 'Registered address on page 1 differs from address on page 10'
  },
  CT37_CONTACT_DETAIL_MISMATCH: {
    id: 'CT37', name: 'Contact Detail Mismatch',
    desc: 'Phone numbers, emails, or other contacts are inconsistent',
    severity: 2, category: 'CONTACT', scope: ['self', 'pair'],
    example: 'Email domain changes from @company.co.za to @company-gmail.com'
  },
  CT38_JURISDICTIONAL_IMPOSSIBILITY: {
    id: 'CT38', name: 'Jurisdictional Impossibility',
    desc: 'Legal jurisdiction claims are impossible or contradictory',
    severity: 4, category: 'CONTACT', scope: ['conditional'],
    example: 'South African court order claims jurisdiction over Dubai entity'
  },

  // === CATEGORY 7: EVIDENCE & WITNESS CONTRADICTIONS (39-41) ===
  // Issues with evidence handling and witness statements

  CT39_CHAIN_OF_CUSTODY_BREAK: {
    id: 'CT39', name: 'Chain of Custody Break',
    desc: 'Evidence handling chain has gaps or inconsistencies',
    severity: 5, category: 'EVIDENCE', scope: ['pair'],
    example: 'Evidence receipt shows transfer to Person A but next record shows Person B'
  },
  CT40_WITNESS_STATEMENT_CONFLICT: {
    id: 'CT40', name: 'Witness Statement Conflict',
    desc: 'Witness accounts contradict each other or physical evidence',
    severity: 4, category: 'EVIDENCE', scope: ['pair'],
    example: 'Two witness statements describe mutually exclusive events'
  },
  CT41_EVIDENCE_TAMPERING_INDICATOR: {
    id: 'CT41', name: 'Evidence Tampering Indicator',
    desc: 'Evidence shows signs of alteration, substitution, or manipulation',
    severity: 5, category: 'EVIDENCE', scope: ['self'],
    example: 'Page numbers are non-sequential suggesting page removal'
  },

  // === CATEGORY 8: DIGITAL FORENSIC CONTRADICTIONS (42-43) ===
  // Digital artifacts and technical inconsistencies

  CT42_DIGITAL_FOOTPRINT_MISMATCH: {
    id: 'CT42', name: 'Digital Footprint Mismatch',
    desc: 'Digital traces (hashes, creation tools) conflict with claims',
    severity: 4, category: 'DIGITAL', scope: ['pair'],
    example: 'Document claims scanned original but metadata shows created in Word'
  },
  CT43_DOCUMENT_INTERNAL_CONFLICT: {
    id: 'CT43', name: 'Document Internal Conflict',
    desc: 'Catch-all: any other internal contradiction not covered above',
    severity: 3, category: 'DIGITAL', scope: ['self'],
    example: 'Multiple anomalies detected that suggest systematic document fraud'
  },

  // === CATEGORY 9: FRANCHISE / LEASE CONTRADICTIONS (44-45) ===
  // Conditional-right and asset-value contradictions surfaced by the AllFuels
  // case, where the lease agreement had to be read against the ownership record.

  CT44_CONDITIONAL_CLAUSE_MISINVOKED: {
    id: 'CT44', name: 'Conditional Clause Misinvoked (Lessee/Owner Trap)',
    desc: 'A termination or expiry rests on a clause conditioned on the party being the lessee (not the owner) under a head lease, but the record shows that party had become the owner of the premises — the triggering event never occurred; whether the termination is void is for the court.',
    severity: 5, category: 'FRANCHISE_LEASE', scope: ['conditional'],
    example: 'Franchise deemed "expired by effluxion" under cl. 3.2.3 (lessee-only), but the franchisor had purchased the site and was the registered owner.'
  },
  CT45_ASSET_VALUE_DENIAL: {
    id: 'CT45', name: 'Asset Value Recognised Then Denied (Goodwill)',
    desc: 'Goodwill or value of the business is recognised or quantified in one document but denied or said to have no compensable value in another — a forfeiture or clawback is itself an admission that the asset exists.',
    severity: 5, category: 'FRANCHISE_LEASE', scope: ['self', 'pair'],
    example: 'The clawback table quantifies the Value of the Business, yet a later submission argues "goodwill has no compensable value".'
  },

  // === CATEGORY 10: ROLE / CAPACITY CONTRADICTION (46) ===
  // An actor asserts one capacity but the record shows conduct that capacity
  // cannot hold — surfaced by the Ritz/Moolla matter, where a corporate capacity
  // was claimed while money moved through a personal account.
  CT46_ROLE_CAPACITY_CONFLICT: {
    id: 'CT46', name: 'Role / Capacity Contradiction',
    desc: 'An actor asserts they act in a corporate or restricted capacity (e.g. on behalf of a company, or a role barred from certain dealings) but the same record shows conduct inconsistent with that capacity — money routed to a personal account, or a briefing accepted that the stated capacity prohibits.',
    severity: 4, category: 'IDENTITY', scope: ['self', 'pair'],
    example: 'A party states they act "on behalf of X (Pty) Ltd" yet directs payment to their personal trust account; or states they "may not accept briefs from the public" yet accepted one.'
  },

  // === CATEGORY 11: CONDUCT INDICATORS (47) ===
  // Coercion is conduct, not a contradiction — the contradiction detectors
  // are silent on it. CT47 surfaces the passages where threat, ultimatum or
  // pressure language appears, as indicators for human review; it never
  // determines that coercion occurred (a legal conclusion, for the court).
  CT47_COERCIVE_CONDUCT: {
    id: 'CT47', name: 'Coercive Conduct Indicators',
    desc: 'Passages carrying threat, ultimatum or pressure language (consequences for refusal, supply or access cut off, lockout, "under protest/under duress" accounts) — indicators for human review, not a determination that coercion occurred.',
    severity: 3, category: 'BEHAVIOUR', scope: ['self', 'pair'],
    example: '"Should you fail to sign the addendum, we will have no option but to stop all fuel deliveries."'
  },

  // Gaslighting is conduct, not a contradiction: a party denies a documented
  // reality or attacks the other's recollection of it. CT48 surfaces the
  // passages as indicators for human review; it never determines that
  // gaslighting occurred (a psychological conclusion, not the engine's).
  CT48_REALITY_DENIAL: {
    id: 'CT48', name: 'Gaslighting / Reality-Denial Indicators',
    desc: 'Passages denying a documented event or record, or attacking the other party\'s recollection ("that never happened", "we have no record of", "your recollection is wrong", "fabrication") — indicators for human review, not a determination of gaslighting.',
    severity: 3, category: 'BEHAVIOUR', scope: ['pair'],
    example: '"No such agreement was ever concluded; your recollection of events is simply wrong."'
  },

  // DARVO — Deny, Attack, Reverse Victim and Offender: a party accused of
  // wrongdoing responds by attacking the complainant and casting itself as
  // the victim. CT49 surfaces the passages as indicators for human review;
  // it never determines intent (for the court).
  CT49_BLAME_REVERSAL: {
    id: 'CT49', name: 'Blame-Reversal / DARVO Indicators',
    desc: 'Passages where a party, facing a claim, attacks the claimant or casts itself as the injured party ("we are the injured party", "if anyone has been defrauded", "your harassment of our staff", "vexatious", threats of defamation or counterclaim) — indicators for human review, not a determination of intent.',
    severity: 3, category: 'BEHAVIOUR', scope: ['pair'],
    example: '"Your client\'s harassment of our staff leaves us no option; if anyone has been defrauded here, it is us."'
  },

  // The signed-rule learning loop's behavioural entry point: a curated
  // behavioral_markers rule (keyword set) the package teaches the engine
  // between releases. CT50 is the generic label; a rule may name a more
  // specific behavioural type via `produces` (CT47/CT48/CT49).
  CT50_SIGNED_BEHAVIOURAL_MARKER: {
    id: 'CT50', name: 'Behavioural Pattern Indicator (Signed Rule)',
    desc: 'A behavioural keyword set from the signed rule package matched the record — an indicator for human review, not a determination.',
    severity: 3, category: 'BEHAVIOUR', scope: ['pair'],
    example: 'A curated marker {stonewalling: "we are unable to comment", "your query is noted", "in due course"} matches two or more of its keywords on one page.'
  },

  // === BATCH 5 (defamation-record patterns, case 2026-179949, Oct 2026) ===

  CT51_BILLING_AFTER_CLAIMED_END: {
    id: 'CT51', name: 'Billing After Claimed End',
    desc: 'A charge is raised for a period after the record says the relationship ended',
    severity: 4, category: 'STATEMENTAL', scope: ['pair'],
    example: 'Lease pleaded to have ended 31 July, yet an invoice charges rent for October'
  },
  CT52_UNEVIDENCED_AUTHORITY_CLAIM: {
    id: 'CT52', name: 'Unevidenced Authority Claim',
    desc: 'Authority to depose or litigate is claimed but no supporting instrument appears anywhere in the record',
    severity: 3, category: 'IDENTITY', scope: ['self'],
    example: '"I am duly authorised to depose" with no resolution cited or annexed anywhere in the filing'
  },
  CT53_BLANK_EXECUTION_BLOCK: {
    id: 'CT53', name: 'Blank Execution Block',
    desc: 'An instrument the record treats as operative carries unsigned signature blocks',
    severity: 3, category: 'INTEGRITY', scope: ['self'],
    example: 'Tripartite agreement with all three "SIGNED at ___" blocks blank while payment moved under it'
  },
  CT54_UNREADABLE_PAGE: {
    id: 'CT54', name: 'Unreadable Page',
    desc: 'Pages carry no machine-readable text and so went unchecked — a limit of the examination, not a defect found',
    severity: 2, category: 'INTEGRITY', scope: ['self'],
    example: 'Pages 340-360 are image-only scans inside an otherwise text-bearing bundle'
  },
  CT55_COORDINATED_DRAFTING_INDICATOR: {
    id: 'CT55', name: 'Coordinated Drafting Indicator',
    desc: 'Near-identical texts under different closing blocks — an indicator for human review, never a determination of collusion',
    severity: 3, category: 'EVIDENCE', scope: ['pair'],
    example: 'Two firms\u2019 letters two days apart are word-for-word identical bar the letterhead and signature'
  },
  // CT56 is RETAINED in the taxonomy (old sealed runs cite it) but no longer
  // dispatched: v6.1 §1 merges it into CT61 (horns-of-dilemma), implemented by
  // D63. CT56 and CT61 never both run.
  CT56_S12B_LICENCE_PREDICATE_CONFLICT: {
    id: 'CT56', name: 'Section 12B Predicate Conflict Indicator',
    desc: 'A party staffs the s 12B statutory arbitration track while asserting the counterparty’s licence is terminated/expired/inoperative — s 12B exists between licensed participants; an indicator for legal review, never a determination',
    severity: 3, category: 'EVIDENCE', scope: ['conditional'],
    example: 'Same letter nominates three arbitrators "strictly in compliance with section 12B" and asserts the retailer’s licence "has terminated and/or expired"'
  },
  CT57_FACTIVE_COMMITMENT_DENIAL: {
    id: 'CT57', name: 'Factive Commitment vs Denial Indicator',
    desc: 'A factive verb (confirmed/admitted/acknowledged/certified/declared) commits the author to the truth of a proposition which the record elsewhere denies — an indicator for legal review, never a determination',
    severity: 3, category: 'EVIDENCE', scope: ['self', 'pair'],
    example: 'p.3 "the Controller confirmed that the account held cleared funds" vs p.9 "the account never held sufficient funds"'
  },
  CT58_FRAME_POLARITY_CONFLICT: {
    id: 'CT58', name: 'Same-Statement Polarity Conflict',
    desc: 'Two statements share an identical frame of six or more content words and differ only in polarity (a negation particle or an antonym pole) — an indicator for legal review, never a determination',
    severity: 4, category: 'EVIDENCE', scope: ['self', 'pair'],
    example: '"the defendant is liable for the loss" vs "the defendant is not liable for the loss"'
  },
  // Batch 7a (engine instrument v6.1 §1): the conduct detectors. A pleading's
  // word against the record's own dated conduct (CT59), a benefit taken while
  // its burden is denied (CT60), and a statutory mechanism invoked across the
  // death of its own predicate (CT61).
  CT59_CONDUCT_VS_PLEADING: {
    id: 'CT59', name: 'Conduct vs Pleading Contradiction',
    desc: 'The record pleads that a performance never happened (no rental paid, no agreement existed, nothing owing) while the record’s own sealed conduct ledger — dated invoices, receipts, payments — records that performance sustained (six or more dated events, or a span of 24 months or more): the assertion and the conduct cannot both stand',
    severity: 4, category: 'STATEMENTAL', scope: ['pair'],
    example: 'p.4 "no rental was ever paid for the premises" vs the ledger: 14 dated rental invoices and payments, March 2023 to March 2026 (pp. 87-214)'
  },
  CT60_BENEFIT_BURDEN_ASYMMETRY: {
    id: 'CT60', name: 'Benefit Taken / Burden Denied Indicator',
    desc: 'A party accepts a benefit under an instrument (occupies the premises, retains the deposit, trades under the licence) while denying the burden of the same instrument (the rental, the agreement’s binding force) — approbate and reprobate, named as candidate law only: an indicator for legal review, never a determination',
    severity: 3, category: 'FRANCHISE_LEASE', scope: ['pair'],
    example: 'Occupies and trades from the premises under the lease (p. 12) while denying any obligation to pay rental under that lease (p. 40)'
  },
  // CT62 -- common control. A measurement, not an allegation: one natural
  // person is named in a representative or signing capacity for two different
  // legal entities that the record presents as separate parties. A group
  // director signing for two subsidiaries produces the same measurement, so
  // the finding states what was measured and leaves the inference to the
  // reader. Never "sham", never "veil", never "fraud": those are verdicts.
  CT62_COMMON_CONTROL: {
    id: 'CT62', name: 'Common Control Indicator',
    desc: 'One natural person is named in a representative or signing capacity for two different legal entities that the record presents as separate parties',
    severity: 3, category: 'IDENTITY', scope: ['pair'],
    example: 'Signed for Alpha Trading (Pty) Ltd as director (p. 12) and for Beta Holdings (Pty) Ltd as director (p. 40)'
  },
  CT61_HORNS_OF_DILEMMA: {
    id: 'CT61', name: 'Horns-of-Dilemma Indicator',
    desc: 'A statutory mechanism operates only while a relationship exists; the record invokes the mechanism while asserting the relationship is dead — if the relationship lives the assertion fails, if it is dead the mechanism has no subject: either horn is adverse to the party advancing both. An indicator for legal review, never a determination',
    severity: 3, category: 'EVIDENCE', scope: ['conditional'],
    example: 'The letter nominates arbitrators "strictly in compliance with section 12B" (a track between licensed participants) and asserts the retailer’s licence "has terminated and/or expired" (subsumes CT56)'
  }
};

// ===================== 63 DETECTOR FUNCTIONS =====================
// Each detector scans for a specific type of contradiction or fraud indicator.
// Detectors return an array of findings: [{ type, severity, evidence, location }]


// ---- DOCUMENT BOUNDARIES IN A COMPILED BUNDLE ------------------------------
// Once bundles hold several documents, a finding anchored to "p. 464" is
// opaque: nothing tells the reader that page 464 is the third document. The
// boundaries are recoverable from the documents' OWN internal page numbering
// — "Page N of M" markers share an M within one document, and N restarts at 1
// when the next begins. Deterministic, text-only, no guessing: a boundary is
// reported only where the record states its own numbering.
// Levenshtein distance for short strings (domains, names); deterministic.
function voEditDistance(a, b) {
  a = String(a || ''); b = String(b || '');
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  var prev = [], cur = [], i, j;
  for (j = 0; j <= b.length; j++) prev[j] = j;
  for (i = 1; i <= a.length; i++) {
    cur[0] = i;
    for (j = 1; j <= b.length; j++) {
      var cost = a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
    }
    var tmp = prev; prev = cur; cur = tmp;
  }
  return prev[b.length];
}

// Document boundaries are read from the seal footers (below), and the footers
// are removed from the text before the detectors run (voStripSealFurniture):
// the boundaries are therefore computed once, on the unstripped blocks, and
// returned from this cache for the same array afterwards.
var _voDocSegsCache = new WeakMap();
function voCacheDocSegs(textBlocks) {
  _voDocSegsCache.delete(textBlocks);
  var segs = voDetectDocuments(textBlocks);
  _voDocSegsCache.set(textBlocks, segs);
  return segs;
}
// Which document a page belongs to, as a key two pages can be compared by.
// A page no stated document covers (an unnumbered run after a document that
// reached its last page, or a run too short to count) is NOT "the same
// document" as every other such page: each contiguous run of them is its own
// document. One shared "-1" bucket once paired an annexure after one
// agreement with a schedule after another (definitions in D30, an expiry and
// an invoice in D04) — the evidence-bundle-7 review, 5 October 2026.
function voDocKeyOf(segs, pageCount) {
  var ids = [];
  for (var d = 0; d < (segs || []).length; d++) {
    for (var q = segs[d].start; q <= segs[d].end; q++) ids[q - 1] = 'd' + d;
  }
  var run = 0;
  for (var i = 0; i < pageCount; i++) {
    if (ids[i] !== undefined) continue;
    if (i === 0 || String(ids[i - 1]).charAt(0) !== 'u') run = i;
    ids[i] = 'u' + run;
  }
  return function (pageIdx) { return ids[pageIdx] !== undefined ? ids[pageIdx] : 'u' + pageIdx; };
}

function voDetectHeadingDocuments(textBlocks) {
  var starts = [], seen = {};
  var heading = /^\s*(?:\[OCR\]\s*)?(franchise agreement|memorandum of understanding|mou|lease agreement|deed of lease|bank statement|witness statement|founding affidavit|opposing affidavit|supplementary affidavit)\b(?=\s|[.:;,\-]|$)/i;
  var annexure = /^\s*(?:\[OCR\]\s*)?(annexure\s+[A-Z0-9]{1,4})(?=\s|[.:;\-]|$)/i;
  for (var i = 0; i < textBlocks.length; i++) {
    var match = heading.exec(String(textBlocks[i] || '')) || annexure.exec(String(textBlocks[i] || ''));
    if (!match) continue;
    var title = match[1].replace(/\s+/g, ' ');
    var key = title.toLowerCase();
    if (seen[key]) {
      if (starts.length && starts[starts.length - 1].key !== key) return [];
      continue;
    }
    if (i > 0) {
      var previous = String(textBlocks[i - 1] || '').slice(-500);
      var next = i + 1 < textBlocks.length ? heading.exec(String(textBlocks[i + 1] || '')) : null;
      var signed = /(?:^|[.!?]\s+)(?:signed\s+(?:by|at|on)\b|signature\s*(?:of\b|:)|commissioner\s+of\s+oaths\b)/i.test(previous);
      var runningHeader = next && next[1].replace(/\s+/g, ' ').toLowerCase() === key;
      if (!signed && !runningHeader) return [];
    }
    seen[key] = true;
    starts.push({ page: i + 1, title: title, key: key });
  }
  if (starts.length < 2 || starts[0].page !== 1) return [];
  var out = [];
  for (var j = 0; j < starts.length; j++) {
    var end = j + 1 < starts.length ? starts[j + 1].page - 1 : textBlocks.length;
    if (end - starts[j].page + 1 < 3) return [];
    out.push({ start: starts[j].page, end: end, pages: end - starts[j].page + 1, statedTotal: null, title: starts[j].title });
  }
  return out;
}

// Fallback for flattened bundles (a 597-page platform-output export with no
// per-document "Page x of y", no seal footers and no known headings): cluster
// on repeated running-header signatures. A header line that recurs on three or
// more pages is a document's own masthead; a change of masthead is a boundary.
function voDetectDocumentsBySignature(textBlocks) {
  if (!textBlocks || textBlocks.length < 6) return [];
  var norm = function (s) { return String(s || '').replace(/\s+/g, ' ').trim().toLowerCase(); };
  var heads = [], i;
  for (i = 0; i < textBlocks.length; i++) {
    heads.push(norm(String(textBlocks[i] || '').slice(0, 80)));
  }
  var freq = {};
  for (i = 0; i < heads.length; i++) if (heads[i].length >= 12) freq[heads[i]] = (freq[heads[i]] || 0) + 1;
  var starts = [];
  for (i = 0; i < heads.length; i++) {
    if (!freq[heads[i]] || freq[heads[i]] < 3) continue;
    if (i > 0 && heads[i] === heads[i - 1]) continue;
    starts.push(i);
  }
  if (starts.length < 2 || starts[0] !== 0) return [];
  var out = [], covered = 0;
  for (var s = 0; s < starts.length; s++) {
    var end = s + 1 < starts.length ? starts[s + 1] - 1 : textBlocks.length - 1;
    var len = end - starts[s] + 1;
    if (len < 3) return [];
    covered += len;
    var head = String(textBlocks[starts[s]] || '').replace(/\s+/g, ' ').trim();
    var title = head.split(/[.;:]/)[0].replace(/[^A-Za-z0-9 &'\/,()-]/g, ' ').replace(/\s{2,}/g, ' ').trim();
    if (title.length > 58) title = title.substring(0, 58).replace(/\s+\S*$/, '') + '…';
    // The same furniture screen as voDetectDocuments: a running seal footer is
    // not a document's name.
    if (/verum omnis|sealed (?:original|document)|verumglobal\.foundation|opentimestamps/i.test(title)) title = '';
    out.push({ start: starts[s] + 1, end: end + 1, pages: len, statedTotal: null, title: title.length >= 4 ? title : '' });
  }
  if (out.length < 2 || covered < textBlocks.length * 0.5) return [];
  return out;
}

function voDetectDocumentsFallback(textBlocks) {
  var h = voDetectHeadingDocuments(textBlocks);
  return h.length ? h : voDetectDocumentsBySignature(textBlocks);
}

function voDetectDocuments(textBlocks) {
  if (textBlocks && _voDocSegsCache.has(textBlocks)) return _voDocSegsCache.get(textBlocks);
  if (!textBlocks || textBlocks.length < 6) return [];
  var marks = [];
  for (var i = 0; i < textBlocks.length; i++) {
    var txt = String(textBlocks[i] || '');
    var best = null;
    var consider = function (n, tot) {
      if (!isFinite(n) || !isFinite(tot) || tot < 2 || n < 1 || n > tot) return;
      // The bundle's OWN running numbering ("Clean Bundle Page 326 of 528" on
      // every page of a 528-page bundle) states nothing about the documents
      // inside it; only an exhibit's own "Page 3 of 12" does. Annexure EB's
      // footer made the whole bundle one document and hid every boundary.
      if (tot === textBlocks.length && n === i + 1) return;
      // Nested numberings on one page (a two-page letter sealed on its own,
      // bound into a seven-page compilation, bound into the bundle): the
      // smallest stated total is the document the sealer treated as a unit.
      if (!best || tot < best.total) best = { n: n, total: tot };
    };
    var re = /\b(?:page|p\.?|pg)\s*(\d{1,4})\s*(?:of|\/)\s*(\d{1,4})\b/gi, m;
    while ((m = re.exec(txt)) !== null) consider(parseInt(m[1], 10), parseInt(m[2], 10));
    // This platform's own seal footer states each sealed exhibit's page count
    // ("VERUM OMNIS SEALED ORIGINAL | Seal: VO-65C44F59360E | SHA-512: … |
    // 04/08/2026 12:41:58 Africa/Johannesburg | 45/61"), so a bundle of
    // previously sealed exhibits states its boundaries even when the exhibits
    // print no "Page x of y" of their own. The n/N sits after the last pipe;
    // the date's "04/08" is followed by "/2026" and is never read as one.
    var sealRe = /\bVO-[0-9A-F]{6,}\b(?:\s*\|[^|]{0,90}){0,3}?\s*\|\s*(\d{1,4})\/(\d{1,4})(?![\/\d])/gi;
    while ((m = sealRe.exec(txt)) !== null) consider(parseInt(m[1], 10), parseInt(m[2], 10));
    marks.push(best);
  }
  // Walk the bundle, cutting where the stated total changes or the stated page
  // number restarts. Pages with no marker inherit the run they sit in.
  var segs = [], cur = null;
  for (var p = 0; p < marks.length; p++) {
    var mk = marks[p];
    // An unmarked page inherits the run it sits in, unless that document has
    // already reached its stated last page: three printed emails after the
    // 49-page exhibit VO-553451FF1282 ("… | 49/49") were counted into it as
    // "p. 9 – 60, 52 pages" (evidence-bundle-7-docs, 5 October 2026).
    if (!mk) { if (cur && cur.lastN < cur.total) cur.end = p; continue; }
    var isNew = !cur || mk.total !== cur.total || mk.n <= cur.lastN;
    if (isNew) {
      // The document starts at its own page 1, which sits (n-1) pages back.
      var startIdx = Math.max(cur ? cur.end + 1 : 0, p - (mk.n - 1));
      cur = { start: startIdx, end: p, total: mk.total, lastN: mk.n };
      segs.push(cur);
    } else {
      cur.end = p;
      cur.lastN = mk.n;
    }
  }
  if (segs.length < 2) return voDetectDocumentsFallback(textBlocks);
  // A run must be substantial to count as a document, and the runs must cover
  // enough of the bundle to be worth stating at all.
  var out = [], covered = 0;
  for (var s = 0; s < segs.length; s++) {
    var len = segs[s].end - segs[s].start + 1;
    if (len < 3) continue;
    covered += len;
    out.push({ start: segs[s].start + 1, end: segs[s].end + 1, pages: len, statedTotal: segs[s].total });
  }
  if (out.length < 2 || covered < textBlocks.length * 0.5) return voDetectDocumentsFallback(textBlocks);
  // Name each document from the first line of its own first page, so the
  // reader sees "Caltex Franchise Agreement", not just a page range.
  for (var d = 0; d < out.length; d++) {
    var head = String(textBlocks[out[d].start - 1] || '').replace(/\s+/g, ' ').trim();
    // A first page the engine set aside carries its placeholder, never a
    // title ("prior verum omnis report page excluded" was printed as a
    // document's name, evidence-bundle-7-docs).
    if (/^prior verum omnis report page excluded\./.test(head)) { out[d].title = 'Verum Omnis analysis (set aside from scanning)'; continue; }
    if (/^prior analysis page excluded\./.test(head)) { out[d].title = 'Prior analysis (set aside from scanning)'; continue; }
    if (/^analysis template boilerplate excluded\./.test(head)) { out[d].title = 'Verum Omnis analysis template (set aside from scanning)'; continue; }
    // Drop the page marker and any seal furniture before reading a title. No
    // lookbehind here: Safari before 16.4 throws on it and the whole scan dies.
    head = head.replace(/^ocr\b[\s:.\-]*/i, ' ');
    head = head.replace(/\b(?:page|p\.?|pg)\s*\d+\s*(?:of|\/)\s*\d+\b/gi, ' ');
    head = head.replace(/^(?:verum omnis[^|]*\||[0-9a-f]{8,}\s*)/i, '').trim();
    // A head that is the platform's own seal furniture names nothing. The
    // 30-document run (9 December 2026) titled segment after segment after the
    // footer its own inner seals print on every page - "OCR GH2 i Verum Omnis
    // Sealed Document Source" - so the report listed the seal, not the
    // document, and no reader could tell one exhibit from another.
    if (/verum omnis|sealed (?:original|document)|verumglobal\.foundation|opentimestamps/i.test(head)) head = '';
    var title = (head.split(/[.;:]/)[0] || '')
      .replace(/[^A-Za-z0-9 &'\/,()-]/g, ' ').replace(/\s{2,}/g, ' ').trim();
    if (title.length > 58) title = title.substring(0, 58).replace(/\s+\S*$/, '') + '…';
    out[d].title = title.length >= 4 ? title : '';
  }
  return out;
}

// ===================== OATH-CONTEXT DETECTION =====================
// Which pages carry the language of a sworn instrument? A contradiction whose
// anchor page sits inside an affidavit is a materially different fact from one
// in correspondence — the reader (and counsel) must know, because a false
// statement under oath has its own legal character. The engine records ONLY
// the measurement: oath language appears on the page. It never classifies a
// statement as sworn testimony, and it never names the offence — "perjury" is
// a verdict-adjacent word that appears nowhere in engine output (§15.2; the
// report's candidate-law annex may cite statutes, which is PD16's one
// sanctioned exception).
//
// Guards (precision over recall, as everywhere in this engine):
//  - STRONG markers are execution formulae that essentially only occur inside
//    a sworn instrument ("commissioner of oaths", "make oath and say", "sworn
//    before me"). One suffices.
//  - WEAK markers ("affidavit", "deponent", "under oath") also occur in pages
//    that merely DISCUSS an affidavit — an index line reading "Supplementary
//    Affidavit, 9pp" is not an oath. Two DISTINCT weak markers are required.
//  - Body pages of a long affidavit may carry no markers at all and are not
//    tagged: under-tagging is a gap, mis-tagging is a false statement of fact.
var VO_OATH_STRONG = [
  /commissioner\s+of\s+oaths/i,
  /make[s]?\s+oath\s+and\s+(?:say|state)/i,
  /solemnly\s+(?:and\s+sincerely\s+)?(?:declare|affirm)/i,
  /depose[sd]?\s+and\s+(?:say|state)/i,
  /duly\s+sworn/i,
  /sworn\s+(?:to\s+)?before\s+me/i
];
var VO_OATH_WEAK = [
  /\baffidavit\b/i,
  /\bdeponent\b/i,
  /\bunder\s+oath\b/i,
  /\bi\s+make\s+oath\b/i
];
function voDetectSwornPages(textBlocks) {
  var pages = [];
  if (!textBlocks) return pages;
  for (var p = 0; p < textBlocks.length; p++) {
    var t = textBlocks[p] || '';
    if (!t) continue;
    var hit = false;
    for (var s = 0; s < VO_OATH_STRONG.length; s++) {
      if (VO_OATH_STRONG[s].test(t)) { hit = true; break; }
    }
    if (!hit) {
      var weak = 0;
      for (var w = 0; w < VO_OATH_WEAK.length; w++) {
        if (VO_OATH_WEAK[w].test(t)) weak++;
      }
      hit = weak >= 2;
    }
    if (hit) pages.push(p + 1);
  }
  return pages;
}

// Behavioural detectors record direct language, not a complainant's
// second-hand characterisation of what another person said. Express quotation
// marks keep a quoted passage available for review; narrative attribution alone
// does not establish independent opposing-party conduct.
function voBehaviouralSecondhand(sen) {
  var s = String(sen || '');
  var attributed = /\b(?:wrote|claimed|alleged|narrative|submit(?:s|ted|ting)?|argu(?:e|es|ed|ing)|according\s+to)\b/i.test(s);
  if (!attributed) {
    // Passive wording inside the denial itself ("that is not what was said")
    // is direct language, not a narrator attributing a position to someone else.
    var withoutPassiveSaid = s.replace(/\b(?:was|were|is|are|been|be)\s+said\b/ig, '');
    attributed = /\bsaid\b/i.test(withoutPassiveSaid);
  }
  if (!attributed) return false;
  return !/["“]/.test(s);
}
function voBehaviouralKey(sen) {
  return String(sen || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

var VO_PROCEDURE_BREACHES = [
  { re: /\b(?:not witnessed|without (?:a |any )?witness(?:es)?|no witness(?:es)?)\b/, msg: 'Document indicates it was executed without a witness' },
  { re: /\b(?:not notaris(?:ed|zed)|without notaris(?:ation|ing)|un-?notaris(?:ed|zed)|not certified)\b/, msg: 'Document indicates it was not notarised/certified' },
  { re: /\b(?:no board resolution|without (?:a )?(?:board |shareholder )?resolution|no resolution was (?:passed|taken|adopted))\b/, msg: 'Document indicates no board/shareholder resolution authorised the act' },
  { re: /\b(?:unstamped|not stamped|without stamp duty|no stamp duty (?:paid|was paid))\b/, msg: 'Document indicates stamp duty was not paid' },
  { re: /\b(?:not countersigned|never countersigned|without (?:a )?countersignature|uncountersigned)\b/, msg: 'Document indicates it was never countersigned' }
];
function voIsSentenceBoundary(text, at) {
  var ch = text.charAt(at);
  if (ch === '?' || ch === '!') return true;
  if (ch !== '.') return false;
  if (/\d/.test(text.charAt(at - 1)) && /\d/.test(text.charAt(at + 1))) return false;
  var prefix = text.slice(Math.max(0, at - 20), at + 1);
  if (/(?:^|[^a-z])(?:ltd|pty|inc|corp|co|llc|llp|plc)\.$/i.test(prefix) &&
      /^\s+(?:and|but|or|nor|yet|in|on|under|for|by|with|was|were|is|are|has|had|shall|will|may|must)\b/i.test(text.slice(at + 1))) return false;
  return !/(?:^|[^a-z])(?:mr|mrs|ms|dr|prof|adv|att|cl|para|no|pp)\.$/i.test(prefix);
}
function voStatementAt(text, at) {
  var s = String(text || ''), start = at, end = at;
  while (start > 0 && !voIsSentenceBoundary(s, start - 1)) start--;
  while (end < s.length && !voIsSentenceBoundary(s, end)) end++;
  return s.slice(start, end + 1).toLowerCase();
}
function voInstrumentHeading(text) {
  return String(text || '')
    .replace(/^\s*\[OCR\]\s*/i, '')
    .replace(/^\s*Verum\s+Omnis\s+Sealed\s+Evidence\s+Source\s*:\s*[^|]{1,200}?\.pdf\s+Page\s+\d+\s+of\s+\d+\s*/i, '');
}
function voProcedureClauseAt(text, at) {
  var s = String(text || ''), start = at, end = at;
  while (start > 0 && !/[.!?;]/.test(s.charAt(start - 1))) start--;
  while (end < s.length && !/[.!?;]/.test(s.charAt(end))) end++;
  var boundary = /,\s*(?:but|whereas|while)\s+/gi, match;
  boundary.lastIndex = start;
  while ((match = boundary.exec(s)) && match.index < end) {
    if (match.index < at) start = match.index + match[0].length;
    else { end = match.index; break; }
  }
  return s.slice(start, end + 1).toLowerCase();
}
// ===================== FIREWALL 15.0.6 PARITY MODULES =====================
// Deterministic review signals & integrity observations ported from Fraud
// Firewall v15.0.6:
//   1. voDetectSelectiveQuotations — selective / truncated clause quotations
//      (with v15.0.6 clause-number boundary guards: 4.1 never matches 5.4.1,
//      bare clause numbers without quotation/ellipsis/emphasis/lead-verb are
//      never flagged).
//   2. voAnalyseBundleSealIntegrity — merged multi-seal bundles, unsealed
//      pages in sealed bundles, seal page-counter sequence anomalies, and PDF
//      Subject metadata SHA-512 mismatches.
//   3. voAnalyseTemporalNormalisation — Africa/Johannesburg (+02:00 / SAST)
//      timestamp normalisation, ZONE_UNKNOWN marking without guessing,
//      distinct PDF metadata creation/modified IDs, and repeated-date event
//      checks (with v15.0.6 generic-noun guard: bare "letter", "notice",
//      "submissions" etc. never fire).
//
// Every output is a neutral, source-anchored review signal or integrity
// observation. Verum Omnis never accuses or issues verdicts.

var VO_SELECTIVE_QUOTATION_NOTE =
  'Source-anchored quotation comparison for human review. Does not assert intent and is not an accepted contradiction.';

var VO_BUNDLE_SEAL_INTEGRITY_NOTE =
  'Deterministic bundle and seal integrity observations for human review. Verum Omnis never accuses or issues verdicts.';

var VO_TEMPORAL_NORMALISATION_NOTE =
  'Timestamps with explicit zones or offsets are normalised to Africa/Johannesburg (UTC+2, SAST). Timestamps without a zone are marked ZONE_UNKNOWN without guessing. Repeated-date event differences are undetermined date relationships, not accepted contradictions.';

function _voParityHashHex(text) {
  var s = String(text || '');
  if (typeof require === 'function') {
    try {
      return require('crypto').createHash('sha512').update(s).digest('hex');
    } catch (_e) { /* fall through to browser fallback */ }
  }
  var contracts = typeof globalThis !== 'undefined' ? globalThis.VOAnalysisContracts : null;
  if (contracts && typeof contracts.sha512Hex === 'function') {
    return contracts.sha512Hex(s);
  }
  // Deterministic 64-bit FNV-1a hex fallback if neither Node crypto nor contracts is loaded.
  var h1 = 0x811c9dc5, h2 = 0x01000193;
  for (var i = 0; i < s.length; i++) {
    var c = s.charCodeAt(i);
    h1 ^= c; h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= (c + i) & 0xff; h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
  }
  return ('00000000' + h1.toString(16)).slice(-8) + ('00000000' + h2.toString(16)).slice(-8);
}

function _voParityEscapeRe(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// ---- 1. Selective / Truncated Quotation Detection (Firewall 15.0.6) ----

var _VO_SQ_STOP_WORDS = {
  the: 1, and: 1, 'for': 1, that: 1, 'this': 1, 'with': 1, from: 1, have: 1, has: 1, had: 1,
  will: 1, shall: 1, may: 1, not: 1, any: 1, all: 1, are: 1, was: 1, were: 1, been: 1,
  being: 1, its: 1, their: 1, such: 1, under: 1, upon: 1, into: 1, unto: 1, other: 1,
  than: 1, then: 1, when: 1, where: 1, which: 1, who: 1, whom: 1, whose: 1, hereof: 1,
  hereto: 1, herein: 1, thereof: 1, thereto: 1, clause: 1, section: 1, page: 1
};

// v15.8 parity: same page-furniture rule as the Firewall (PAGE_FURNITURE_RE), so seal footers
// between the two halves of a quotation that crosses a page break are not read as clause text.
var _VO_SQ_FURNITURE_RE =
  /VERUM OMNIS SEALED ORIGINAL|PRIVATE SEAL|VERUM OMNIS SEAL\b|Seal:\s*VO-[0-9A-F]{12}|SHA-512:\s*[0-9a-f]{8,}\.\.\.|verumglobal\.foundation(?:\/verify)?|OpenTimestamps \| Patent Pending|scan the code or verify at|Africa\/Johannesburg\s*\|\s*\d+\s*\/\s*\d+|^\s*Page \d+ of \d+\s*$/i;

function _voSqCleanPage(raw) {
  return String(raw || '')
    .split(/\r?\n/)
    .filter(function (line) { return !_VO_SQ_FURNITURE_RE.test(line); })
    .join('\n');
}

function _voSqNormWords(text) {
  return String(text || '').toLowerCase().match(/[a-z0-9]+/g) || [];
}

function _voSqContentWords(text) {
  var words = _voSqNormWords(text);
  var set = {};
  for (var i = 0; i < words.length; i++) {
    var w = words[i];
    if (w.length >= 4 && !_VO_SQ_STOP_WORDS[w] && !/^\d+$/.test(w)) set[w] = 1;
  }
  return set;
}

function _voSqSharedWordCount(a, b) {
  var n = 0;
  for (var w in a) if (Object.prototype.hasOwnProperty.call(a, w) && b[w]) n++;
  return n;
}

function _voSqNextSiblings(clauseNum) {
  var parts = clauseNum.split('.').map(Number);
  if (parts.length !== 2 || isNaN(parts[0]) || isNaN(parts[1])) return [];
  return [
    parts[0] + '.' + (parts[1] + 1),
    (parts[0] + 1) + '.',
    (parts[0] + 1) + '.1'
  ];
}

// v15.8 parity: regex source for a clause number tolerating OCR spaces around its dots ("11. 1").
function _voSqSpacedClause(clauseNumber) {
  return String(clauseNumber).split('.').map(_voParityEscapeRe).join('\\s*\\.\\s*');
}

// v15.8 parity: commentary ABOUT a quotation is not itself a quotation of the clause.
var _VO_SQ_COMMENTARY_CUE_RE =
  /\b(?:introduces|displays|repeats\s+substantially|stopping\s+after|stops\s+after|cut\s+short|truncated|truncation|elided|elision|omitted|omission|incomplete|selective(?:ly)?|presentation|instances?|documented)\b/i;

function _voSqExtractFullClauses(pageTexts) {
  var out = [];
  for (var i = 0; i < pageTexts.length; i++) {
    // v15.8 parity: a clause printed across a page break continues on the next page; read both so the
    // full clause is not cut at the page end. Headings on the continuation are skipped below.
    var ownText = _voSqCleanPage(pageTexts[i]);
    var text = ownText;
    var headingRe = /(?:^|\n)[ \t]*(\d{1,2})[ \t]*\.[ \t]*(\d{1,2})(?:\.?)[ \t]*(?:\n[ \t]*|[ \t]+)(?=[A-Za-z])/g;
    var m;
    while ((m = headingRe.exec(text)) !== null) {
      var clauseNum = m[1] + '.' + m[2];
      var startIdx = m.index + (m[0].charAt(0) === '\n' ? 1 : 0);
      if (startIdx > ownText.length) continue; // heading belongs to the next page
      var before = text.slice(Math.max(0, startIdx - 40), startIdx);
      if (/[\u201c"']\s*$/.test(before) || /\b(?:clause|section)\s*$/i.test(before)) continue;

      var windowText = text.slice(startIdx, startIdx + 4500);
      var siblings = _voSqNextSiblings(clauseNum);
      var endOffset = windowText.length;
      for (var s = 0; s < siblings.length; s++) {
        var sibRe = new RegExp('\\n[ \\t]*' + _voParityEscapeRe(siblings[s]) + '(?:\\s|$)');
        var sm = sibRe.exec(windowText.slice(clauseNum.length + 2));
        if (sm) {
          var candEnd = clauseNum.length + 2 + sm.index;
          if (candEnd < endOffset) endOffset = candEnd;
        }
      }
      var block = windowText.slice(0, endOffset).trim();
      if (block.length < 80) continue;
      if (/(?:\u2026|\.\.\.|\. \. \.)/.test(block)) continue;

      var subRe = new RegExp('(?:^|\\n)[ \\t]*(' + _voSqSpacedClause(clauseNum) + '\\s*\\.\\s*\\d{1,2})\\.?[ \\t]+', 'g');
      var subStarts = [];
      var subM;
      while ((subM = subRe.exec(block)) !== null) {
        var sStart = subM.index + (subM[0].charAt(0) === '\n' ? 1 : 0);
        subStarts.push({ id: subM[1].replace(/\s+/g, ''), start: sStart });
      }
      var subClauses = [];
      for (var k = 0; k < subStarts.length; k++) {
        var cur = subStarts[k];
        var nextStart = k + 1 < subStarts.length ? subStarts[k + 1].start : block.length;
        var rawSub = block.slice(cur.start, nextStart).trim();
        var cleanedSub = rawSub
          .replace(/\n[ \t]*\d{1,3}[ \t]*\n+[ \t]*[\u2014\u2013-]?\s*Page \d+ of [^\n]+[\u2014\u2013-]?\n[^\n]*\n/gi, '\n')
          .replace(/[ \t]+/g, ' ')
          .trim();
        subClauses.push({ id: cur.id, text: cleanedSub });
      }
      var leadIn = subStarts.length > 0
        ? block.slice(0, subStarts[0].start).replace(/\s+/g, ' ').trim()
        : block.replace(/\s+/g, ' ').trim();
      if (subClauses.length >= 2 || (subClauses.length === 0 && leadIn.length >= 100)) {
        out.push({
          clause_number: clauseNum,
          page: i + 1,
          full_text: block,
          lead_in: leadIn,
          sub_clauses: subClauses,
          content_words: _voSqContentWords(block)
        });
      }
    }
  }
  return out;
}

function _voSqTrimQuoteWindow(snippet, clauseNum) {
  var re = new RegExp(_voSqSpacedClause(clauseNum), 'g');
  var idx = -1, m;
  while ((m = re.exec(snippet)) !== null) {
    var prev = m.index > 0 ? snippet.charAt(m.index - 1) : '';
    var next = snippet.charAt(m.index + m[0].length);
    if (!/[\d.]/.test(prev) && !/[\d.]/.test(next)) { idx = m.index; break; }
  }
  var start = idx > 0 ? Math.max(0, snippet.lastIndexOf('\n', Math.max(0, idx - 1)) + 1) : 0;
  var cut = snippet.slice(start);
  var endMarker = /(?:\((?:emphasis\s+added|my\s+emphasis|our\s+emphasis|own\s+emphasis)\)[\u201d"']?|[\u201d"]\s*(?:\n|$))/i.exec(cut.slice(40));
  if (endMarker) {
    cut = cut.slice(0, 40 + endMarker.index + endMarker[0].length);
  } else if (cut.length > 900) {
    cut = cut.slice(0, 900);
  }
  return cut.trim();
}

function _voSqExtractQuoteCandidates(pageTexts, knownNumbers) {
  var out = [];
  var nums = Object.keys(knownNumbers);
  if (!nums.length) return out;
  for (var i = 0; i < pageTexts.length; i++) {
    var text = _voSqCleanPage(pageTexts[i]);
    var nextText = i + 1 < pageTexts.length ? _voSqCleanPage(pageTexts[i + 1]) : '';
    for (var n = 0; n < nums.length; n++) {
      var clauseNum = nums[n];
      // v15.0.6 boundary fix: clause 4.1 must never match inside 5.4.1 or 4.1.2.
      var refRe = new RegExp('(?:clause\\s+)?' + _voSqSpacedClause(clauseNum), 'gi');
      var m;
      var seenSlices = {};
      while ((m = refRe.exec(text)) !== null) {
        if (!m[0].length) { refRe.lastIndex++; continue; }
        var prevCh = m.index > 0 ? text.charAt(m.index - 1) : '';
        var rest = text.slice(m.index + m[0].length);
        if (/[\d.]/.test(prevCh) || /^\d/.test(rest) || /^\.\s*\d/.test(rest)) continue;

        var bucket = Math.floor(m.index / 300);
        if (seenSlices[bucket]) continue;

        var winStart = Math.max(0, m.index - 80);
        var snippet = text.slice(winStart, Math.min(text.length, m.index + 1200)).trim();
        var nearBefore = text.slice(Math.max(0, m.index - 120), m.index + m[0].length + 30);
        var beforeRef = text.slice(Math.max(0, m.index - 80), m.index);

        var hasOpeningQuoteNear = /[\u201c"']\s*(?:\d{1,2}\.\s*[^\n]{0,60}\n\s*)?$/.test(beforeRef);
        var hasEllipsis = /(?:\u2026|\.\.\.|\. \. \.)/.test(snippet);
        var hasEmphasis = /\((?:emphasis\s+added|my\s+emphasis|our\s+emphasis|own\s+emphasis)\)/i.test(snippet);
        var hasLeadVerb = /\b(?:provides\s+that|reads(?:\s+as\s+follows)?|states\s+that|stipulates\s+that|quoted\s+as\s+follows)\b/i.test(nearBefore);
        var subId = function (k) {
          return new RegExp('(?:^|[^\\d.])' + _voSqSpacedClause(clauseNum) + '\\s*\\.\\s*' + k + '(?!\\d)');
        };
        var hasSubClauseJump = subId(2).test(snippet) && !subId(1).test(snippet);
        var leadFramed = /\b(?:clause|section)\s*$/i.test(beforeRef.replace(/["\u201c\u201d']\s*$/, '')) || hasLeadVerb;

        // v15.8 parity: a quotation that starts near the foot of a page and closes ("..." /
        // "(emphasis added)") on the next page is read across the page break.
        var continues;
        var afterRef = text.slice(m.index);
        var closeRe = /(?:\u2026|\.\.\.|\.\s\.\s\.|\((?:emphasis\s+added|my\s+emphasis|our\s+emphasis|own\s+emphasis)\))/i;
        var closedHere = closeRe.test(afterRef);
        if (!closedHere && nextText && (hasLeadVerb || hasOpeningQuoteNear || /[\u201c"]/.test(beforeRef))) {
          var head = nextText.slice(0, 1500);
          var closeM = closeRe.exec(head);
          if (closeM && closeM.index <= 1200) {
            snippet = (snippet + '\n' + head.slice(0, closeM.index + closeM[0].length + 40)).trim();
            continues = i + 2;
          }
        }

        var ellipsisAny = hasEllipsis || /(?:\u2026|\.\.\.|\. \. \.)/.test(snippet);
        var emphasisAny = hasEmphasis || /\((?:emphasis\s+added|my\s+emphasis|our\s+emphasis|own\s+emphasis)\)/i.test(snippet);
        var framed = hasOpeningQuoteNear || emphasisAny || leadFramed;
        if (!framed && !ellipsisAny && !hasSubClauseJump) continue;

        // v15.8 parity: the clause number as a line-start heading with no quotation framing is
        // the instrument's own body (e.g. a scanned agreement), not a quotation of it.
        var lineStart = text.lastIndexOf('\n', Math.max(0, m.index - 1)) + 1;
        var lineStartHeading = /^[ \t]*$/.test(text.slice(lineStart, m.index));
        if (lineStartHeading && !framed) continue;

        // v15.8 parity: commentary describing a quotation is not a quotation, unless the passage is itself framed.
        if (!framed && _VO_SQ_COMMENTARY_CUE_RE.test(snippet)) continue;
        seenSlices[bucket] = 1;

        var bounded = _voSqTrimQuoteWindow(snippet, clauseNum);
        out.push({
          clause_number: clauseNum,
          page: i + 1,
          text: bounded,
          ellipsis_present: /(?:\u2026|\.\.\.|\. \. \.)/.test(bounded),
          emphasis_added_noted: /\((?:emphasis\s+added|my\s+emphasis|our\s+emphasis|own\s+emphasis)\)/i.test(bounded),
          continues_on_page: continues
        });
      }
    }
  }
  return out;
}

function _voSqCompareSubClause(sub, quoteText) {
  var fullBody = sub.text.replace(new RegExp('^' + _voParityEscapeRe(sub.id) + '\\.?\\s*'), '').trim();
  var fullWords = _voSqNormWords(fullBody);
  if (fullWords.length < 4) {
    var hasId = new RegExp('\\b' + _voParityEscapeRe(sub.id) + '\\b').test(quoteText);
    return hasId ? { status: 'PRESENT_FULL' } : { status: 'OMITTED' };
  }
  var quoteWords = _voSqNormWords(quoteText);
  var probeLen = Math.min(5, fullWords.length);
  var probe = fullWords.slice(0, probeLen);
  var matchStart = -1;
  for (var i = 0; i + probeLen <= quoteWords.length; i++) {
    var hits = 0;
    for (var j = 0; j < probeLen; j++) if (quoteWords[i + j] === probe[j]) hits++;
    if (hits >= probeLen - 1) { matchStart = i; break; }
  }
  if (matchStart < 0) {
    var subContent = _voSqContentWords(fullBody);
    var subCount = Object.keys(subContent).length;
    var overlap = _voSqSharedWordCount(subContent, _voSqContentWords(quoteText));
    if (subCount >= 4 && overlap / subCount >= 0.65) return { status: 'PRESENT_FULL' };
    return { status: 'OMITTED' };
  }
  var f = 0, q = matchStart;
  while (f < fullWords.length && q < quoteWords.length) {
    if (fullWords[f] === quoteWords[q]) { f++; q++; }
    else if (f + 1 < fullWords.length && q + 1 < quoteWords.length && fullWords[f + 1] === quoteWords[q + 1]) { f += 2; q += 2; }
    else if (q + 1 < quoteWords.length && fullWords[f] === quoteWords[q + 1]) { q++; }
    else break;
  }
  var missingWords = fullWords.length - f;
  var missingRatio = missingWords / fullWords.length;
  if (missingWords >= 5 && missingRatio >= 0.25) {
    var rawTokens = fullBody.split(/\s+/);
    var splitAt = Math.min(rawTokens.length, Math.max(1, Math.round((f / fullWords.length) * rawTokens.length)));
    return {
      status: 'TRUNCATED',
      quoted_text: rawTokens.slice(0, splitAt).join(' '),
      omitted_tail: rawTokens.slice(splitAt).join(' ')
    };
  }
  return { status: 'PRESENT_FULL' };
}

function voDetectSelectiveQuotations(pageTexts) {
  var pages = Array.isArray(pageTexts) ? pageTexts : [];
  var fullClauses = _voSqExtractFullClauses(pages);
  if (!fullClauses.length) return [];

  var knownNumbers = {};
  for (var i = 0; i < fullClauses.length; i++) knownNumbers[fullClauses[i].clause_number] = 1;
  var candidates = _voSqExtractQuoteCandidates(pages, knownNumbers);
  var signals = [];
  var seen = {};

  for (var c = 0; c < candidates.length; c++) {
    var cand = candidates[c];
    var candWords = _voSqContentWords(cand.text);
    var bestClause = null, bestOverlap = 0;
    for (var f = 0; f < fullClauses.length; f++) {
      var fc = fullClauses[f];
      if (fc.clause_number !== cand.clause_number) continue;
      if (fc.page === cand.page) continue;
      var overlap = _voSqSharedWordCount(candWords, fc.content_words);
      if (overlap >= 5 && overlap > bestOverlap) {
        bestOverlap = overlap;
        bestClause = fc;
      }
    }
    if (!bestClause) continue;

    var omittedSubClauses = [];
    var truncatedSubClauses = [];
    if (bestClause.sub_clauses.length >= 2) {
      var presentOrTruncated = 0;
      for (var s = 0; s < bestClause.sub_clauses.length; s++) {
        var sub = bestClause.sub_clauses[s];
        var cmp = _voSqCompareSubClause(sub, cand.text);
        if (cmp.status === 'OMITTED') {
          omittedSubClauses.push({ sub_clause: sub.id, omitted_text: sub.text });
        } else if (cmp.status === 'TRUNCATED') {
          presentOrTruncated++;
          truncatedSubClauses.push({
            sub_clause: sub.id,
            quoted_text: cmp.quoted_text || '',
            omitted_tail: cmp.omitted_tail || ''
          });
        } else {
          presentOrTruncated++;
        }
      }
      if (!omittedSubClauses.length && !truncatedSubClauses.length) continue;
      if (presentOrTruncated === 0 && _voSqSharedWordCount(candWords, _voSqContentWords(bestClause.lead_in)) < 4) continue;
    } else {
      var cmpSingle = _voSqCompareSubClause({ id: bestClause.clause_number, text: bestClause.full_text }, cand.text);
      if (cmpSingle.status !== 'TRUNCATED') continue;
      truncatedSubClauses.push({
        sub_clause: bestClause.clause_number,
        quoted_text: cmpSingle.quoted_text || '',
        omitted_tail: cmpSingle.omitted_tail || ''
      });
    }

    var dedupeKey = cand.page + '|' + bestClause.page + '|' + cand.clause_number;
    if (seen[dedupeKey]) continue;
    seen[dedupeKey] = 1;

    var ellipsisMarking = 'NO_ELLIPSIS';
    if (cand.ellipsis_present) {
      var ellipsisCount = (cand.text.match(/(?:\u2026|\.\.\.|\. \. \.)/g) || []).length;
      var omissionSites = (omittedSubClauses.length > 0 ? 1 : 0) + truncatedSubClauses.length;
      ellipsisMarking = ellipsisCount >= omissionSites ? 'EXPLICIT_ELLIPSIS' : 'PARTIAL_OR_UNMARKED';
    }

    var parts = [];
    if (omittedSubClauses.length) {
      parts.push('Omitted sub-clause(s): ' + omittedSubClauses.map(function (o) { return o.sub_clause; }).join(', '));
    }
    if (truncatedSubClauses.length) {
      parts.push('Truncated text in: ' + truncatedSubClauses.map(function (t) { return t.sub_clause; }).join(', '));
    }
    parts.push(
      ellipsisMarking === 'EXPLICIT_ELLIPSIS'
        ? 'Ellipsis marks the omission'
        : ellipsisMarking === 'PARTIAL_OR_UNMARKED'
          ? 'Ellipsis present for part of the omission; additional text/sub-clauses omitted'
          : 'No ellipsis marks the omission'
    );

    signals.push({
      signal_id: 'SQ-' + _voParityHashHex(dedupeKey).slice(0, 16),
      kind: 'SELECTIVE_OR_TRUNCATED_QUOTATION',
      status: 'REVIEW_SIGNAL_NOT_CONTRADICTION',
      clause_number: cand.clause_number,
      quoted_passage: { page: cand.page, text: cand.text, sha512: _voParityHashHex(cand.text) },
      full_clause_passage: { page: bestClause.page, text: bestClause.full_text, sha512: _voParityHashHex(bestClause.full_text) },
      omitted_sub_clauses: omittedSubClauses,
      truncated_sub_clauses: truncatedSubClauses,
      omitted_text_summary: parts.join('. ') + (cand.continues_on_page ? ' The quotation continues onto page ' + cand.continues_on_page : '') + '.',
      ellipsis_present: cand.ellipsis_present,
      ellipsis_marks_omission: ellipsisMarking,
      emphasis_added_noted: cand.emphasis_added_noted,
      note: VO_SELECTIVE_QUOTATION_NOTE
    });
  }
  return signals;
}

// ---- 2. Bundle & Seal Integrity Analysis (Firewall 15.0.6) ----

function _voBsiFormatPageRanges(pages) {
  if (!pages.length) return [];
  var sorted = pages.filter(function (p, i, a) { return a.indexOf(p) === i; }).sort(function (a, b) { return a - b; });
  var ranges = [];
  var start = sorted[0], prev = sorted[0];
  for (var i = 1; i < sorted.length; i++) {
    if (sorted[i] === prev + 1) {
      prev = sorted[i];
    } else {
      ranges.push(start === prev ? String(start) : start + '-' + prev);
      start = prev = sorted[i];
    }
  }
  ranges.push(start === prev ? String(start) : start + '-' + prev);
  return ranges;
}

function _voBsiParsePageSeal(pageText) {
  var text = String(pageText || '');
  // Match across line breaks or space-joined PDF content streams.
  var sealMatch = /\bSeal:\s*(VO-[A-F0-9]{6,})\b/i.exec(text);
  if (!sealMatch) return null;
  var winStart = Math.max(0, sealMatch.index - 40);
  var winEnd = Math.min(text.length, sealMatch.index + 240);
  var line = text.slice(winStart, winEnd).split(/\r?\n/)[0].trim();
  // Prefer the full line containing Seal: if line-broken.
  var lines = text.split(/\r?\n/);
  for (var i = 0; i < lines.length; i++) {
    if (/\bSeal:\s*VO-[A-F0-9]{6,}\b/i.test(lines[i])) {
      line = lines[i].trim();
      break;
    }
  }
  var hashMatch = /\bSHA-512:\s*([a-f0-9]{8,})/i.exec(line);
  // Look for counter "| n/N" near the end of the seal footer (or right after the timestamp).
  var counterMatch = /\|\s*(\d{1,5})\s*\/\s*(\d{1,5})(?:\s*$|\s+(?:VERUM|Page|Seal:))/i.exec(line) ||
    /Africa\/Johannesburg\s*\|\s*(\d{1,5})\s*\/\s*(\d{1,5})\b/i.exec(line);
  return {
    seal_id: sealMatch[1].toUpperCase(),
    sha512_prefix: hashMatch ? hashMatch[1].toLowerCase() : null,
    counter_n: counterMatch ? Number(counterMatch[1]) : null,
    counter_total: counterMatch ? Number(counterMatch[2]) : null,
    line: line.slice(0, 260)
  };
}

function _voBsiParseMetadataSeal(subject) {
  var s = String(subject || '').trim();
  if (!s) return null;
  var v2 = /^VO-SEAL\d*\|([a-f0-9]{64,128})\|(VO-[A-F0-9]{6,})(?:\|ORIG:([a-f0-9]{64,128}))?/i.exec(s);
  if (v2) {
    return {
      claimed_sha512: v2[1].toLowerCase(),
      seal_id: v2[2].toUpperCase(),
      claimed_orig_sha512: v2[3] ? v2[3].toLowerCase() : null,
      subject: s
    };
  }
  if (/\bVO-SEAL|\bVO-[A-F0-9]{8,}/i.test(s)) {
    var idm = /\b(VO-[A-F0-9]{6,})\b/i.exec(s);
    var hm = /\b([a-f0-9]{128})\b/i.exec(s);
    return {
      seal_id: idm ? idm[1].toUpperCase() : null,
      claimed_sha512: hm ? hm[1].toLowerCase() : null,
      claimed_orig_sha512: null,
      subject: s
    };
  }
  return null;
}

function voAnalyseBundleSealIntegrity(rawPageTexts, opts) {
  opts = opts || {};
  var pages = Array.isArray(rawPageTexts) ? rawPageTexts : [];
  var subject = typeof opts.metadataSubject === 'string' ? opts.metadataSubject : '';
  var actualSha512 = typeof opts.actualFileSha512 === 'string' ? opts.actualFileSha512.toLowerCase() : null;

  var pageSeals = [];
  var sealedCount = 0;
  for (var i = 0; i < pages.length; i++) {
    var seal = _voBsiParsePageSeal(pages[i]);
    if (seal) sealedCount++;
    pageSeals.push({ page: i + 1, text: String(pages[i] || ''), seal: seal });
  }
  var metaSeal = _voBsiParseMetadataSeal(subject);
  if (sealedCount === 0 && !metaSeal) {
    return {
      total_pages: pages.length,
      sealed_page_count: 0,
      unsealed_pages: [],
      unsealed_page_ranges: [],
      sealed_segments: [],
      sequence_anomalies: [],
      metadata_seal_mismatch: null,
      observations: [],
      total_observations: 0,
      note: VO_BUNDLE_SEAL_INTEGRITY_NOTE
    };
  }

  var segments = [];
  var sequenceAnomalies = [];
  var observations = [];
  var curSeg = [];

  function flushSegment() {
    if (!curSeg.length) return;
    var first = curSeg[0];
    var last = curSeg[curSeg.length - 1];
    var declaredTotal = first.seal.counter_total;
    var complete = true;

    for (var k = 0; k < curSeg.length; k++) {
      var entry = curSeg[k];
      var expectedN = k + 1;
      if (entry.seal.counter_n !== null && entry.seal.counter_total !== null) {
        if (entry.seal.counter_n !== expectedN) {
          complete = false;
          sequenceAnomalies.push({
            seal_id: entry.seal.seal_id,
            page: entry.page,
            expected: expectedN + '/' + (declaredTotal !== null ? declaredTotal : entry.seal.counter_total),
            observed: entry.seal.counter_n + '/' + entry.seal.counter_total,
            quoted_line: entry.seal.line,
            sha512: _voParityHashHex(entry.seal.line)
          });
        } else if (declaredTotal !== null && entry.seal.counter_total !== declaredTotal) {
          complete = false;
          sequenceAnomalies.push({
            seal_id: entry.seal.seal_id,
            page: entry.page,
            expected: expectedN + '/' + declaredTotal,
            observed: entry.seal.counter_n + '/' + entry.seal.counter_total,
            quoted_line: entry.seal.line,
            sha512: _voParityHashHex(entry.seal.line)
          });
        }
      }
    }

    if (declaredTotal !== null && curSeg.length !== declaredTotal) {
      complete = false;
      sequenceAnomalies.push({
        seal_id: first.seal.seal_id,
        page: last.page,
        expected: declaredTotal + ' pages (1/' + declaredTotal + ' to ' + declaredTotal + '/' + declaredTotal + ')',
        observed: curSeg.length + ' pages (ending at ' + (last.seal.counter_n !== null ? last.seal.counter_n : '?') + '/' + (last.seal.counter_total !== null ? last.seal.counter_total : '?') + ')',
        quoted_line: last.seal.line,
        sha512: _voParityHashHex(last.seal.line)
      });
    }

    segments.push({
      seal_id: first.seal.seal_id,
      sha512_prefix: first.seal.sha512_prefix,
      start_page: first.page,
      end_page: last.page,
      page_count: curSeg.length,
      declared_total: declaredTotal,
      counter_start: first.seal.counter_n,
      counter_end: last.seal.counter_n,
      counter_complete: complete
    });
    curSeg = [];
  }

  for (var p = 0; p < pageSeals.length; p++) {
    if (pageSeals[p].seal) {
      if (curSeg.length && curSeg[0].seal.seal_id !== pageSeals[p].seal.seal_id) flushSegment();
      curSeg.push({ page: pageSeals[p].page, seal: pageSeals[p].seal });
    } else {
      flushSegment();
    }
  }
  flushSegment();

  var unsealedPages = pageSeals.filter(function (ps) { return !ps.seal; }).map(function (ps) { return ps.page; });
  var unsealedRanges = _voBsiFormatPageRanges(unsealedPages);
  if (unsealedPages.length) {
    var samplePage = pageSeals[unsealedPages[0] - 1];
    var sampleLines = (samplePage ? samplePage.text : '').split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean);
    var sampleLine = sampleLines[0] || '(blank page)';
    var uDetail = 'Pages ' + unsealedRanges.join(', ') + ' (' + unsealedPages.length + ' page(s)) carry no Verum Omnis seal header/footer, while ' + sealedCount + ' other page(s) in the file are sealed.';
    observations.push({
      observation_id: 'BSI-' + _voParityHashHex('UNSEALED|' + unsealedRanges.join(',')).slice(0, 16),
      kind: 'UNSEALED_PAGES_IN_SEALED_BUNDLE',
      status: 'INTEGRITY_OBSERVATION_NOT_CONTRADICTION',
      pages: unsealedPages,
      detail: uDetail,
      quoted_anchor: sampleLine.slice(0, 240),
      sha512: _voParityHashHex(sampleLine)
    });
  }

  var distinctIds = [];
  for (var s = 0; s < segments.length; s++) {
    if (distinctIds.indexOf(segments[s].seal_id) === -1) distinctIds.push(segments[s].seal_id);
  }
  if (distinctIds.length > 1) {
    var segDesc = segments.map(function (seg) {
      return 'pp. ' + seg.start_page + '-' + seg.end_page + ' (' +
        (seg.counter_start !== null ? seg.counter_start : '?') + '/' + (seg.declared_total !== null ? seg.declared_total : '?') +
        '\u2013' + (seg.counter_end !== null ? seg.counter_end : '?') + '/' + (seg.declared_total !== null ? seg.declared_total : '?') +
        ' under ' + seg.seal_id + ')';
    }).join('; ');
    var mDetail = 'File contains ' + distinctIds.length + ' distinct seal IDs in one merged PDF: ' + segDesc + '.';
    observations.push({
      observation_id: 'BSI-' + _voParityHashHex('MULTI|' + distinctIds.join(',')).slice(0, 16),
      kind: 'MERGED_MULTI_SEAL_BUNDLE',
      status: 'INTEGRITY_OBSERVATION_NOT_CONTRADICTION',
      pages: segments.map(function (seg) { return seg.start_page; }),
      detail: mDetail,
      quoted_anchor: segDesc,
      sha512: _voParityHashHex(segDesc)
    });
  }

  for (var a = 0; a < sequenceAnomalies.length; a++) {
    var anom = sequenceAnomalies[a];
    observations.push({
      observation_id: 'BSI-' + _voParityHashHex('SEQ|' + anom.seal_id + '|' + anom.page + '|' + anom.observed).slice(0, 16),
      kind: 'SEAL_COUNTER_SEQUENCE_ANOMALY',
      status: 'INTEGRITY_OBSERVATION_NOT_CONTRADICTION',
      pages: [anom.page],
      detail: 'Seal ' + anom.seal_id + ' page counter anomaly on page ' + anom.page + ': expected ' + anom.expected + ', observed ' + anom.observed + '.',
      quoted_anchor: anom.quoted_line,
      sha512: anom.sha512
    });
  }

  var metadataMismatch = null;
  if (metaSeal && actualSha512) {
    var matchesClaimed = metaSeal.claimed_sha512 !== null && actualSha512 === metaSeal.claimed_sha512;
    var matchesOrig = metaSeal.claimed_orig_sha512 !== null && actualSha512 === metaSeal.claimed_orig_sha512;
    if (metaSeal.claimed_sha512 && !matchesClaimed && !matchesOrig) {
      var mmDetail = 'PDF Subject metadata claims seal ' + (metaSeal.seal_id || '(unknown)') +
        ' (SHA-512 ' + metaSeal.claimed_sha512.slice(0, 16) + '\u2026), but this file\'s SHA-512 is ' +
        actualSha512.slice(0, 16) + '\u2026. Verify each standalone sealed file against its own hash.';
      metadataMismatch = {
        claimed_seal_id: metaSeal.seal_id,
        claimed_sha512: metaSeal.claimed_sha512,
        claimed_orig_sha512: metaSeal.claimed_orig_sha512,
        actual_file_sha512: actualSha512,
        metadata_subject: metaSeal.subject,
        detail: mmDetail
      };
      observations.push({
        observation_id: 'BSI-' + _voParityHashHex('META|' + metaSeal.claimed_sha512 + '|' + actualSha512).slice(0, 16),
        kind: 'METADATA_SEAL_HASH_MISMATCH',
        status: 'INTEGRITY_OBSERVATION_NOT_CONTRADICTION',
        pages: [1],
        detail: mmDetail,
        quoted_anchor: metaSeal.subject,
        sha512: _voParityHashHex(metaSeal.subject)
      });
    }
  }

  return {
    total_pages: pages.length,
    sealed_page_count: sealedCount,
    unsealed_pages: unsealedPages,
    unsealed_page_ranges: unsealedRanges,
    sealed_segments: segments,
    sequence_anomalies: sequenceAnomalies,
    metadata_seal_mismatch: metadataMismatch,
    observations: observations,
    total_observations: observations.length,
    note: VO_BUNDLE_SEAL_INTEGRITY_NOTE
  };
}

// ---- 3. SAST Temporal Normalisation & Repeated-Date Check (Firewall 15.0.6) ----

var _VO_TN_ZONES = {
  'africa/johannesburg': 120, sast: 120, cat: 120,
  utc: 0, gmt: 0, z: 0,
  bst: 60, cet: 60, cest: 120, eet: 120, eest: 180, gst: 240, ist: 330,
  est: -300, edt: -240, cst: -360, cdt: -300, mst: -420, mdt: -360, pst: -480, pdt: -420
};

var _VO_TN_MONTHS = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4,
  may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8,
  sep: 9, sept: 9, september: 9, oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12
};

var _VO_TN_ZONE_PATTERN =
  '(?:Africa\\/Johannesburg|UTC[+-]\\d{1,2}(?::?\\d{2})?|GMT[+-]\\d{1,2}(?::?\\d{2})?|[+-]\\d{2}:?\\d{2}|[+-]\\d{2}(?!\\d)|Z\\b|(?:SAST|UTC|GMT|CAT|BST|CET|CEST|EET|EEST|GST|IST|EST|EDT|CST|CDT|MST|MDT|PST|PDT)\\b)';

function _voTnPad2(n) { return n < 10 ? '0' + n : String(n); }

function _voTnParseOffset(rawZone) {
  var z = String(rawZone || '').trim();
  var low = z.toLowerCase();
  if (Object.prototype.hasOwnProperty.call(_VO_TN_ZONES, low)) return _VO_TN_ZONES[low];
  var off = /^(?:(?:UTC|GMT))?([+-])(\d{1,2})(?::?(\d{2}))?$/i.exec(z);
  if (!off) return null;
  var sign = off[1] === '-' ? -1 : 1;
  var hh = Number(off[2]), mm = Number(off[3] || '0');
  if (hh > 14 || mm > 59) return null;
  return sign * (hh * 60 + mm);
}

function _voTnToUtcMs(y, mo, d, hh, mi, ss, offsetMin) {
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || hh > 23 || mi > 59 || ss > 59) return null;
  var chk = new Date(Date.UTC(y, mo - 1, d, hh, mi, ss));
  if (chk.getUTCFullYear() !== y || chk.getUTCMonth() !== mo - 1 || chk.getUTCDate() !== d) return null;
  return chk.getTime() - offsetMin * 60000;
}

function _voTnFormatSast(utcMs) {
  var d = new Date(utcMs + 120 * 60000);
  return {
    sast: d.getUTCFullYear() + '-' + _voTnPad2(d.getUTCMonth() + 1) + '-' + _voTnPad2(d.getUTCDate()) +
      'T' + _voTnPad2(d.getUTCHours()) + ':' + _voTnPad2(d.getUTCMinutes()) + ':' + _voTnPad2(d.getUTCSeconds()) + '+02:00',
    utc: new Date(utcMs).toISOString()
  };
}

function _voTnLineCtx(text, start, end) {
  var ls = text.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
  var nl = text.indexOf('\n', end);
  var le = nl < 0 ? text.length : nl;
  return text.slice(ls, le).trim().slice(0, 260);
}

function _voTnScanText(text, page, sourceLocation, out) {
  var covered = [];
  function overlaps(s, e) {
    for (var i = 0; i < covered.length; i++) if (s < covered[i][1] && e > covered[i][0]) return true;
    return false;
  }
  function record(matchText, start, end, y, mo, d, hh, mi, ss, rawZone) {
    if (overlaps(start, end)) return;
    covered.push([start, end]);
    var quoted = _voTnLineCtx(text, start, end);
    // v15.0.6 fix: include quoted context (e.g. "creation_date: ..." vs "modified_date: ...")
    // so identical creation and modified timestamps always get distinct observation IDs.
    var id = 'TS-' + _voParityHashHex(page + '|' + sourceLocation + '|' + start + '|' + matchText + '|' + quoted).slice(0, 16);
    if (rawZone) {
      var off = _voTnParseOffset(rawZone);
      var utcMs = off !== null ? _voTnToUtcMs(y, mo, d, hh, mi, ss, off) : null;
      if (utcMs !== null) {
        var fmt = _voTnFormatSast(utcMs);
        out.push({
          observation_id: id,
          page: page,
          source_location: sourceLocation,
          original_text: matchText,
          original_zone: rawZone.trim(),
          zone_status: 'NORMALISED_TO_SAST',
          normalised_sast: fmt.sast,
          utc_iso: fmt.utc,
          quoted_text: quoted,
          sha512: _voParityHashHex(quoted),
          note: 'Normalised from ' + rawZone.trim() + ' to Africa/Johannesburg (+02:00).'
        });
        return;
      }
    }
    if (_voTnToUtcMs(y, mo, d, hh, mi, ss, 0) === null) return;
    out.push({
      observation_id: id,
      page: page,
      source_location: sourceLocation,
      original_text: matchText,
      original_zone: null,
      zone_status: 'ZONE_UNKNOWN',
      normalised_sast: null,
      utc_iso: null,
      quoted_text: quoted,
      sha512: _voParityHashHex(quoted),
      note: 'Timestamp carries no time zone or UTC offset; not converted to Africa/Johannesburg.'
    });
  }

  var isoRe = new RegExp('\\b((?:19|20)\\d{2})-(\\d{2})-(\\d{2})[T ](\\d{2}):(\\d{2})(?::(\\d{2}))?(?:\\.\\d{1,3})?(?:\\s*(' + _VO_TN_ZONE_PATTERN + '))?', 'g');
  var m;
  while ((m = isoRe.exec(text)) !== null) {
    record(m[0], m.index, m.index + m[0].length, Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4]), Number(m[5]), Number(m[6] || '0'), m[7] || null);
  }
  var dmyRe = new RegExp('\\b(\\d{2})[/-](\\d{2})[/-]((?:19|20)\\d{2})(?:,)?\\s+(?:at\\s+)?(\\d{2}):(\\d{2})(?::(\\d{2}))?(?:\\s*(' + _VO_TN_ZONE_PATTERN + '))?', 'g');
  while ((m = dmyRe.exec(text)) !== null) {
    var dd = Number(m[1]), mo = Number(m[2]);
    if (mo >= 1 && mo <= 12 && dd >= 1 && dd <= 31) {
      record(m[0], m.index, m.index + m[0].length, Number(m[3]), mo, dd, Number(m[4]), Number(m[5]), Number(m[6] || '0'), m[7] || null);
    }
  }
  var monthNames = 'Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?';
  var namedRe = new RegExp('\\b(\\d{1,2})\\s+(' + monthNames + ')\\s+((?:19|20)\\d{2})(?:,)?\\s+(?:at\\s+)?(\\d{1,2}):(\\d{2})(?::(\\d{2}))?(?:\\s*(' + _VO_TN_ZONE_PATTERN + '))?', 'gi');
  while ((m = namedRe.exec(text)) !== null) {
    var mo2 = _VO_TN_MONTHS[m[2].toLowerCase()];
    if (mo2) {
      record(m[0], m.index, m.index + m[0].length, Number(m[3]), mo2, Number(m[1]), Number(m[4]), Number(m[5]), Number(m[6] || '0'), m[7] || null);
    }
  }
}

var _VO_RD_GENERIC_KEYS = {
  affidavit: 1, submission: 1, submissions: 1, notice: 1, agreement: 1, contract: 1,
  certificate: 1, order: 1, application: 1, plea: 1, index: 1, schedule: 1,
  letter: 1, report: 1, memorandum: 1
};

var _VO_RD_EVENT_GROUPS = [
  { group: 'commissioning', re: /\b(commissioned|sworn|deposed|attested|signed\s+and\s+sworn|re-commissioned|commissioner\s+of\s+oaths)\b/i },
  { group: 'signing', re: /\b(signed|executed|subscribed)\b/i },
  { group: 'filing', re: /\b(filed|lodged|issued|registered)\b/i },
  { group: 'service', re: /\b(served|delivered\s+by\s+hand)\b/i }
];

var _VO_RD_DOC_RE = /\b((?:(?:first|second|third|fourth|fifth|supplementary|founding|answering|replying|confirmatory|supporting|amended|final)\s+){0,3}(?:affidavit|submissions?|notice|agreement|contract|certificate|order|application|plea|index|schedule|letter|report|memorandum))\b/gi;

function _voRdExtractDays(seg) {
  var days = {};
  var m;
  var isoRe = /\b((?:19|20)\d{2})-(\d{2})-(\d{2})\b/g;
  while ((m = isoRe.exec(seg)) !== null) {
    if (_voTnToUtcMs(Number(m[1]), Number(m[2]), Number(m[3]), 0, 0, 0, 0) !== null) {
      days[m[1] + '-' + m[2] + '-' + m[3]] = 1;
    }
  }
  var monthNames = 'Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?';
  var dmyNamed = new RegExp('\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(' + monthNames + ')\\s+((?:19|20)\\d{2})\\b', 'gi');
  while ((m = dmyNamed.exec(seg)) !== null) {
    var mo = _VO_TN_MONTHS[m[2].toLowerCase()];
    var dd = Number(m[1]), yy = Number(m[3]);
    if (mo && _voTnToUtcMs(yy, mo, dd, 0, 0, 0, 0) !== null) {
      days[yy + '-' + _voTnPad2(mo) + '-' + _voTnPad2(dd)] = 1;
    }
  }
  var mdyNamed = new RegExp('\\b(' + monthNames + ')\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+((?:19|20)\\d{2})\\b', 'gi');
  while ((m = mdyNamed.exec(seg)) !== null) {
    var mo2 = _VO_TN_MONTHS[m[1].toLowerCase()];
    var dd2 = Number(m[2]), yy2 = Number(m[3]);
    if (mo2 && _voTnToUtcMs(yy2, mo2, dd2, 0, 0, 0, 0) !== null) {
      days[yy2 + '-' + _voTnPad2(mo2) + '-' + _voTnPad2(dd2)] = 1;
    }
  }
  return Object.keys(days);
}

function _voRdOrdinal(docKey) {
  var m = /\b(first|second|third|fourth|fifth|founding|answering|replying|confirmatory)\b/.exec(docKey);
  return m ? m[1] : '';
}

function _voDetectRepeatedDateSignals(pageTexts) {
  var records = [];
  for (var i = 0; i < pageTexts.length; i++) {
    var raw = String(pageTexts[i] || '');
    var rawSegs = raw.split(/(?:\r?\n){2,}|[.!?]\s+(?=[A-Z0-9])/);
    for (var s = 0; s < rawSegs.length; s++) {
      var seg = rawSegs[s].replace(/\s+/g, ' ').trim();
      if (seg.length < 20 || seg.length > 600) continue;
      _VO_RD_DOC_RE.lastIndex = 0;
      var docMatches = [], dm;
      while ((dm = _VO_RD_DOC_RE.exec(seg)) !== null) {
        docMatches.push(dm[1].replace(/\s+/g, ' ').trim());
      }
      if (!docMatches.length) continue;
      docMatches.sort(function (x, y) {
        var xg = (x.toLowerCase() === 'index' || x.toLowerCase() === 'schedule') ? 0 : 1;
        var yg = (y.toLowerCase() === 'index' || y.toLowerCase() === 'schedule') ? 0 : 1;
        if (xg !== yg) return yg - xg;
        return y.length - x.length;
      });
      var bestDoc = docMatches[0];
      var docKey = bestDoc.toLowerCase().replace(/\s+/g, ' ').trim();
      // v15.0.6 fix: bare generic document nouns ("letter", "notice", "submissions", etc.) never trigger.
      if (_VO_RD_GENERIC_KEYS[docKey]) continue;

      var eventHit = null;
      for (var eg = 0; eg < _VO_RD_EVENT_GROUPS.length; eg++) {
        if (_VO_RD_EVENT_GROUPS[eg].re.test(seg)) { eventHit = _VO_RD_EVENT_GROUPS[eg]; break; }
      }
      if (!eventHit) continue;

      var uniqueDays = _voRdExtractDays(seg);
      if (uniqueDays.length !== 1) continue;

      records.push({
        event_group: eventHit.group,
        doc_key: docKey,
        doc_label: bestDoc,
        iso_date: uniqueDays[0],
        page: i + 1,
        text: seg
      });
    }
  }

  var signals = [];
  var seen = {};
  for (var a = 0; a < records.length; a++) {
    for (var b = a + 1; b < records.length; b++) {
      var ra = records[a], rb = records[b];
      if (ra.event_group !== rb.event_group) continue;
      if (ra.iso_date === rb.iso_date) continue;
      var ordA = _voRdOrdinal(ra.doc_key), ordB = _voRdOrdinal(rb.doc_key);
      if (ordA && ordB && ordA !== ordB) continue;
      if (ra.doc_key !== rb.doc_key) {
        var sameBase = ra.doc_key.slice(-rb.doc_key.length) === rb.doc_key ||
          rb.doc_key.slice(-ra.doc_key.length) === ra.doc_key;
        var hasSpecific = ra.doc_key.split(' ').length >= 2 && rb.doc_key.split(' ').length >= 2;
        if (!sameBase || !hasSpecific) continue;
      }
      var d1 = ra.iso_date < rb.iso_date ? ra.iso_date : rb.iso_date;
      var d2 = ra.iso_date < rb.iso_date ? rb.iso_date : ra.iso_date;
      var key = ra.event_group + '|' + ra.doc_key + '|' + d1 + '|' + d2;
      if (seen[key]) continue;
      seen[key] = 1;
      signals.push({
        signal_id: 'RD-' + _voParityHashHex(key).slice(0, 16),
        kind: 'REPEATED_EVENT_DIFFERENT_DATES',
        relationship_type: 'UNDETERMINED',
        status: 'UNDETERMINED_DATE_RELATIONSHIP',
        event_type: ra.event_group,
        document_subject: ra.doc_label.length >= rb.doc_label.length ? ra.doc_label : rb.doc_label,
        date_a: ra.iso_date,
        date_b: rb.iso_date,
        passage_a: { page: ra.page, text: ra.text, sha512: _voParityHashHex(ra.text) },
        passage_b: { page: rb.page, text: rb.text, sha512: _voParityHashHex(rb.text) },
        note: 'Same document event recorded with different dates in different places. Classified as an undetermined date relationship for human review, not an accepted contradiction.'
      });
    }
  }
  return signals;
}

function voAnalyseTemporalNormalisation(rawPageTexts, opts) {
  opts = opts || {};
  var pages = Array.isArray(rawPageTexts) ? rawPageTexts : [];
  var timestamps = [];
  if (opts.creationDate && typeof opts.creationDate === 'string') {
    _voTnScanText('creation_date: ' + opts.creationDate.trim(), 0, 'PDF_METADATA', timestamps);
  }
  if (opts.modifiedDate && typeof opts.modifiedDate === 'string') {
    _voTnScanText('modified_date: ' + opts.modifiedDate.trim(), 0, 'PDF_METADATA', timestamps);
  }
  for (var i = 0; i < pages.length; i++) {
    _voTnScanText(String(pages[i] || ''), i + 1, 'PAGE_TEXT', timestamps);
  }
  var repeatedDateSignals = _voDetectRepeatedDateSignals(pages);
  var normCount = 0, unkCount = 0;
  for (var t = 0; t < timestamps.length; t++) {
    if (timestamps[t].zone_status === 'NORMALISED_TO_SAST') normCount++;
    else unkCount++;
  }
  return {
    target_timezone: 'Africa/Johannesburg',
    target_utc_offset: '+02:00',
    total_timestamps: timestamps.length,
    normalised_count: normCount,
    zone_unknown_count: unkCount,
    timestamps: timestamps,
    repeated_date_signals: repeatedDateSignals,
    note: VO_TEMPORAL_NORMALISATION_NOTE
  };
}
// ===================== RECORD INTEGRITY =====================
// What the file itself shows about its own make-up, for the [E] entries and the
// seal audit of the Report (the founder's report instructions, 24 December
// 2026). Each entry is a measurement and points to an examination. None of them
// says that a document was forged, altered or withheld, or by whom.

// Every seal footer on every page. A sealed document inside a sealed bundle
// carries one footer for each time it was sealed, so a page can hold several.
// The runs show which pages each seal numbers, and whether that is all of them.
var VO_PAGE_SEAL_RE = /\bSeal:\s*(VO-[0-9A-F]{6,})\b((?:(?!Seal:)[\s\S]){0,220}?)\|\s*(?:page\s+)?(\d{1,5})\s*\/\s*(\d{1,5})(?![\/\d])/gi;
function voSealRuns(rawPages) {
  var open = {}, runs = [];
  (rawPages || []).forEach(function (t, i) {
    var re = new RegExp(VO_PAGE_SEAL_RE.source, 'gi'), m, here = {};
    while ((m = re.exec(String(t || ''))) !== null) {
      var id = m[1].toUpperCase(), n = +m[3], total = +m[4];
      if (here[id] || !n || n > total) continue;
      here[id] = 1;
      var stamp = /\d{2}\/\d{2}\/\d{4}\s+\d{2}:\d{2}:\d{2}|\d{1,2}\s+[A-Z][a-z]{2}\s+\d{4}\s+\d{2}:\d{2}:\d{2}/.exec(m[2]), r = open[id];
      if (r && r.to === i && r.last === n - 1 && r.total === total) { r.to = i + 1; r.last = n; }
      else runs.push(open[id] = { sealId: id, stamp: stamp ? stamp[0].replace(/\s+/g, ' ') : '', from: i + 1, to: i + 1, first: n, last: n, total: total });
    }
  });
  runs.forEach(function (r) { r.complete = r.first === 1 && r.last === r.total; });
  return runs;
}

// A written date whose weekday is not the weekday of that date: "Mon. Mar 28.
// 2024", which was a Thursday. The month must be a word, so day and month cannot
// be confused. A full stop is allowed only after a shortened weekday; after a
// full one it ends a sentence and the date belongs to the next.
var VO_WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
var VO_WEEKDAY_DATE_RE = /\b(?:(sunday|monday|tuesday|wednesday|thursday|friday|saturday),?|(sun|mon|tues?|wed|thurs?|thu|fri|sat)[.,]{0,2})\s+(?:(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?([a-z]{3,9})[.,]{0,2}\s+(\d{4})|([a-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?[.,]{0,2}\s+(\d{4}))\b/gi;
function voWeekdayMismatches(pages) {
  var months = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'], out = [];
  (pages || []).forEach(function (t, i) {
    var re = new RegExp(VO_WEEKDAY_DATE_RE.source, 'gi'), m, seen = {}, ocr = /^\s*\[OCR\]/.test(String(t || ''));
    while ((m = re.exec(String(t || ''))) !== null) {
      var word = (m[4] || m[6]).toLowerCase(), day = +(m[3] || m[7]), year = +(m[5] || m[8]);
      var mon = months.findIndex(function (x) { return x === word || x.slice(0, 3) === word || (word === 'sept' && x === 'september'); });
      if (mon < 0 || year < 1900 || year > 2199) continue;
      var d = new Date(Date.UTC(year, mon, day));
      if (d.getUTCMonth() !== mon || d.getUTCDate() !== day) continue; // not a calendar date: D03 reads those
      var actual = VO_WEEKDAYS[d.getUTCDay()], text = m[0].replace(/\s+/g, ' ');
      if (actual.toLowerCase().indexOf((m[1] || m[2]).toLowerCase().slice(0, 3)) === 0 || seen[text]) continue;
      seen[text] = 1;
      out.push({ page: i + 1, text: text, actual: actual, ocr: ocr });
    }
  });
  return out;
}

// One timestamp printed twice in a row, and what a chat export says it left out
// or attached. The tokens are the export format's own, not words of the record.
function voChatExportSigns(pages) {
  var out = { doubledStamps: [], media: [] };
  (pages || []).forEach(function (t, i) {
    var s = String(t || ''), d = /(\b\d{1,4}[\/-]\d{1,2}[\/-]\d{1,4},?\s+\d{1,2}:\d{2}(?::\d{2})?)[\s\]-]+\1/.exec(s);
    if (d) out.doubledStamps.push({ page: i + 1, text: d[0].replace(/\s+/g, ' ') });
    var names = (s.match(/\b(?:IMG|VID|AUD|PTT|DOC|STK)-\d{8}-WA\d{4}\.[a-z0-9]{2,5}\b/gi) || []).filter(function (v, k, l) { return l.indexOf(v) === k; });
    var omitted = (s.match(/<Media omitted>/gi) || []).length;
    if (names.length || omitted) out.media.push({ page: i + 1, names: names, omitted: omitted });
  });
  return out;
}

// The seal the file names in its own data, recomputed the way verify.html does
// it: the hash stands in the file, so it is set back to zeros before hashing,
// in a copy: the page passes the buffer it goes on to seal.
// A bundle made by merging sealed files can inherit the seal of one of them.
async function voFileSeal(pdfBytes, subject) {
  var m = /^VO-SEAL2\|([0-9a-f]{128})\|(VO-[0-9A-F]{6,})/i.exec(String(subject || ''));
  if (!m || !pdfBytes || !pdfBytes.byteLength) return null;
  var claimed = m[1].toLowerCase(), out = { sealId: m[2].toUpperCase(), state: 'NOT_CHECKED' };
  function hex16(s) { var h = ''; for (var i = 0; i < s.length; i++) h += ('000' + s.charCodeAt(i).toString(16)).slice(-4); return h.toUpperCase(); }
  var needle = hex16('VO-SEAL2|' + m[1]), bytes = new Uint8Array(pdfBytes.slice(0)), hits = [];
  for (var p = bytes.indexOf(needle.charCodeAt(0)); p >= 0 && p <= bytes.length - needle.length && hits.length < 2; p = bytes.indexOf(needle.charCodeAt(0), p + 1)) {
    var k = 1;
    while (k < needle.length && (bytes[p + k] === needle.charCodeAt(k) || bytes[p + k] === needle.toLowerCase().charCodeAt(k))) k++;
    if (k === needle.length) hits.push(p);
  }
  if (hits.length !== 1) return out;
  var zeros = hex16(new Array(129).join('0')), at = hits[0] + hex16('VO-SEAL2|').length;
  for (var z = 0; z < zeros.length; z++) bytes[at + z] = zeros.charCodeAt(z);
  try { out.state = (await voSha512Hex(bytes)) === claimed ? 'MATCHES' : 'DIFFERS'; } catch (e) { /* SHA-512 unavailable: left as not checked */ }
  return out;
}
async function voSha512Hex(bytes) {
  if (typeof globalThis !== 'undefined' && globalThis.crypto && globalThis.crypto.subtle) {
    return Array.prototype.map.call(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-512', bytes)), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
  }
  return require('crypto').createHash('sha512').update(bytes).digest('hex');
}

// Hidden text and damaged data (founder ruling, 24 December 2026). Walks what
// each page uses: its content, its fonts, its pictures and the forms inside it.
// Hidden text is text a page draws invisibly (rendering mode 3); an OCR layer
// behind a scan is made that way, so its presence is ordinary and its words may
// differ from the picture. A stream is damaged when it does not unpack, or when
// what comes out fails the checksum the stream carries: pdf-lib unpacks most
// damaged data without an error, so the checksum is what finds it. Neither says
// that anyone changed the file.
// How much one run unpacks for this check. What does not fit is counted.
var VO_UNPACK_LIMIT = 200000000;
var VO_UNPACK_RE = /^\/(?:FlateDecode|LZWDecode|ASCII85Decode|ASCIIHexDecode|RunLengthDecode)$/;
// Adler-32, the checksum at the end of a zlib stream (RFC 1950).
function voAdler32(b) {
  var a = 1, c = 0;
  for (var i = 0; i < b.length;) {
    for (var e = Math.min(i + 3800, b.length); i < e; i++) { a += b[i]; c += a; }
    a %= 65521; c %= 65521;
  }
  return ((c << 16) | a) >>> 0;
}
// OK, FAILS, or NONE when the stream carries no checksum. packed: the stream's
// bytes; plain: what it unpacked to. Up to three line-end bytes may follow. A
// stream that ends in 00 00 FF FF was flushed and never closed: Adobe Fill & Sign
// writes signatures that way, and they are sound.
function voStreamChecksum(packed, plain) {
  var want = voAdler32(plain);
  for (var k = 0; k <= 3 && packed.length - k >= 4; k++) {
    if (k && packed[packed.length - k] !== 10 && packed[packed.length - k] !== 13) break;
    var at = packed.length - k - 4, v = ((packed[at] << 24) | (packed[at + 1] << 16) | (packed[at + 2] << 8) | packed[at + 3]) >>> 0;
    if (v === want) return 'OK';
    if (v === 0x0000FFFF) return 'NONE';
  }
  return 'FAILS';
}
async function voFileStreams(doc, hiddenByPage) {
  var out = { hiddenText: [], damaged: [], noChecksum: 0, tooLarge: 0 };
  if (!doc || !doc.context || typeof PDFLib === 'undefined' || typeof doc.getPages !== 'function') return out;
  if (doc.isEncrypted) { out.notChecked = true; return out; } // every stream of a protected file is scrambled
  var ctx = doc.context, seen = new Map(), spent = 0, N = function (s) { return PDFLib.PDFName.of(s); };
  function look(v) { try { return ctx.lookup(v); } catch (e) { return undefined; } }
  function get(o, k) { var d = o && o.dict && o.contents !== undefined ? o.dict : o; try { return d && typeof d.get === 'function' ? look(d.get(N(k))) : undefined; } catch (e) { return undefined; } }
  function values(o) { try { return o && typeof o.entries === 'function' ? o.entries().map(function (e) { return look(e[1]); }) : []; } catch (e) { return []; } }
  // { bad, bytes }. A JPEG or fax picture is another format, and only Flate data
  // carries a checksum, so what cannot be judged is counted, never called sound.
  function unpack(st) {
    var f = get(st, 'Filter'), names = f instanceof PDFLib.PDFArray ? f.asArray().map(look).map(String) : f ? [String(f)] : [];
    if (!st.contents.length) return { bad: false, bytes: null };
    if (!names.length) { out.noChecksum++; return { bad: false, bytes: st.contents }; }
    if (!names.every(function (x) { return VO_UNPACK_RE.test(x); })) { out.noChecksum++; return { bad: false, bytes: null }; }
    try {
      var d = PDFLib.decodePDFRawStream(st), left = VO_UNPACK_LIMIT - spent;
      while (!d.eof && d.bufferLength <= left) d.readBlock(); // stopped as it grows: a small file can unpack to any size
      spent += Math.min(d.bufferLength, left);
      if (!d.eof) { out.tooLarge++; return { bad: false, bytes: null }; }
      var plain = d.buffer.subarray(0, d.bufferLength), sum = names.length === 1 && names[0] === '/FlateDecode' ? voStreamChecksum(st.contents, plain) : 'NONE';
      if (sum === 'NONE') out.noChecksum++;
      return { bad: sum === 'FAILS', bytes: plain };
    } catch (e) { return { bad: true, bytes: null }; }
  }
  // What one object adds to the pages that use it, worked out once.
  function visit(st, kind, depth) {
    if (!(st instanceof PDFLib.PDFRawStream)) return { kinds: {}, hidden: 0 };
    if (seen.has(st)) return seen.get(st);
    var r = { kinds: {}, hidden: 0 };
    seen.set(st, r);
    if (kind === 'picture' && get(st, 'Subtype') !== N('Form')) {
      if (unpack(st).bad) r.kinds.picture = 1;
      merge(r, visit(get(st, 'SMask'), 'picture', depth));
      return r;
    }
    var u = unpack(st);
    if (u.bad) r.kinds[kind === 'picture' ? 'content' : kind] = 1;
    if (kind === 'picture' && depth < 6) { // a form: a page drawn inside the page
      if (u.bytes) { try { r.hidden += voCoveredTextScan(_voContentText(u.bytes)).hiddenChars; } catch (e) { /* unreadable form: nothing counted */ } }
      merge(r, resources(get(st, 'Resources'), depth + 1));
    }
    return r;
  }
  function merge(a, b) { Object.keys(b.kinds).forEach(function (k) { a.kinds[k] = 1; }); a.hidden += b.hidden; }
  function resources(res, depth) {
    var r = { kinds: {}, hidden: 0 };
    values(get(res, 'XObject')).forEach(function (x) { merge(r, visit(x, 'picture', depth)); });
    values(get(res, 'Font')).forEach(function (f) {
      var below = get(f, 'DescendantFonts'), d = below instanceof PDFLib.PDFArray && below.size() ? look(below.get(0)) : f, fd = get(d, 'FontDescriptor');
      [get(f, 'ToUnicode'), get(fd, 'FontFile'), get(fd, 'FontFile2'), get(fd, 'FontFile3')].forEach(function (s) { merge(r, visit(s, 'font', depth)); });
    });
    return r;
  }
  var pages = doc.getPages();
  for (var i = 0; i < pages.length; i++) {
    var node = pages[i].node, r = { kinds: {}, hidden: 0 }, c = get(node, 'Contents');
    (c instanceof PDFLib.PDFArray ? c.asArray().map(look) : [c]).forEach(function (s) { merge(r, visit(s, 'content', 0)); });
    merge(r, resources(typeof node.Resources === 'function' ? node.Resources() : get(node, 'Resources'), 0));
    var hidden = r.hidden + ((hiddenByPage && hiddenByPage[i + 1]) || 0), kinds = Object.keys(r.kinds).sort();
    if (hidden) out.hiddenText.push({ page: i + 1, chars: hidden });
    if (kinds.length) out.damaged.push({ page: i + 1, kinds: kinds });
    if ((i & 7) === 7) await _voYield();
  }
  return out;
}

// rawPages still carry the seal footers; cleanPages are the record the engine read.
async function voRecordIntegrity(rawPages, cleanPages, pdfBytes, subject, pdfDoc, hiddenByPage) {
  var chat = voChatExportSigns(cleanPages), files = { hiddenText: [], damaged: [], noChecksum: 0, tooLarge: 0 };
  try { files = await voFileStreams(pdfDoc, hiddenByPage); } catch (e) { files.notChecked = true; }
  return { sealRuns: voSealRuns(rawPages), fileSeal: await voFileSeal(pdfBytes, subject), pagesTotal: (rawPages || []).length,
    weekdays: voWeekdayMismatches(cleanPages), doubledStamps: chat.doubledStamps, media: chat.media,
    hiddenText: files.hiddenText, damaged: files.damaged, noChecksum: files.noChecksum, tooLarge: files.tooLarge, streamsNotChecked: files.notChecked === true };
}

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

  // Flags a *labelled* quantity that the document states at two different
  // values -- "Total: R450,000" on one page and "Total: R470,000" on another.
  //
  // This previously compared every amount in the document against every other
  // amount and reported any pair differing by >10%. That is not a
  // contradiction: a R150 line item and a R60,000 line item are simply
  // different line items. On the repo's 10-page test document it emitted 739
  // findings, drowning the 3 real ones, and being O(n^2) in amount count it
  // also scaled badly. Comparing like with like is the actual signal.
  D02_DETECT_NUMERICAL_DISCREPANCY: function(textBlocks) {
    var findings = [];
    var LABEL_RE = /\b(grand total|sub-?total|total|balance(?:\s+due)?|amount(?:\s+(?:due|payable|paid))?|invoice total|net(?:\s+amount)?|gross(?:\s+amount)?|vat|tax|deposit|purchase price|contract (?:value|price|sum))\b/gi;
    // Magnitude words are part of the amount: "R231.3 million" is
    // R231,300,000, not R231 (the AllFuels bundle's headline figure was read
    // with its decimal and magnitude stripped). One or two decimals allowed
    // when a magnitude word follows; bare amounts keep the strict two-decimal
    // rule so reference numbers are not misread as money.
    // Thousands may be grouped by a space as well as a comma ("R116 124.00"
    // in a bank's outcome letter); a space-grouped figure needs its currency
    // symbol so that two unrelated numbers are never joined into one amount.
    // The evidence-bundle-2-docs run read "R116 124.00" as R116.
    var AMOUNT_RE = /(?:[R$€£]\s*)\d+(?:[.,]\d{1,2})?\s*(?:million|billion|m|bn)\b|(?:[R$€£]\s*)\d{1,3}(?:[   ]\d{3})+(?:\.\d{2})?|(?:[R$€£]\s*)?\d{1,3}(?:,\d{3})+(?:\.\d{2})?|(?:[R$€£]\s*)\d+(?:\.\d{2})?/i;
    // The amount must follow its label directly, through at most a short
    // connector ("Total: R…", "an amount of R…", "purchase price (excl. VAT)
    // R…"). A label followed by other words is not stating that figure: the
    // column header "Amount Merchant" above a table row "R 8000.00 Makro" was
    // read as "amount = R8000" and set against "an amount of R116 124.00" in
    // another letter.
    var CONNECTOR_RE = /^[\s.:=\-–—(]*(?:of|is|was|be|at|to|due|payable|paid|owing|outstanding|\([^)]{0,40}\))?[\s.:=\-–—]*(?:of\s*)?$/i;
    // A labelled figure is restated only inside ONE document. Where the bundle
    // states its own boundaries (an exhibit's "Page x of y", a sealed
    // exhibit's footer), entries from different documents are never compared:
    // "an amount of R116 124.00" in one customer's outcome letter and an
    // "Amount" in another customer's are two subjects, not one figure.
    var d02Segs = voDetectDocuments(textBlocks) || [];
    var d02DocOf = function (pageIdx) {
      for (var d = 0; d < d02Segs.length; d++) { if (pageIdx + 1 >= d02Segs[d].start && pageIdx + 1 <= d02Segs[d].end) return d; }
      return -1;
    };

    // How far after a label an amount may sit and still belong to it.
    var MAX_LOOKAHEAD = 40;

    var byLabel = {};
    for (var i = 0; i < textBlocks.length; i++) {
      var block = textBlocks[i];

      // Collect every label position first so each one's search window can be
      // stopped at the next label. Scanning a fixed distance forward let a
      // label that states no amount of its own reach past the next label and
      // adopt its figure -- "Total: refer to annexure. Deposit R900,000" was
      // read as a Total of R900,000, manufacturing a discrepancy that is not
      // in the document. Inventing an allegation is the worst thing a forensic
      // detector can do, so a label's amount must lie strictly before the
      // next label, and a label with no amount of its own is skipped.
      var marks = [];
      LABEL_RE.lastIndex = 0;
      var m;
      while ((m = LABEL_RE.exec(block)) !== null) {
        marks.push({ text: m[0], start: m.index, end: m.index + m[0].length });
      }

      for (var k = 0; k < marks.length; k++) {
        var from = marks[k].end;
        var boundary = k + 1 < marks.length ? marks[k + 1].start : block.length;
        var to = Math.min(boundary, from + MAX_LOOKAHEAD);
        if (to <= from) continue;

        var am = block.slice(from, to).match(AMOUNT_RE);
        if (!am) continue;
        if (!CONNECTOR_RE.test(block.slice(from, from + am.index))) continue;
        var magM = am[0].match(/(million|billion|m|bn)\b\s*$/i);
        var numPart = magM ? am[0].slice(0, magM.index) : am[0];
        var value = parseFloat(numPart.replace(/[,   ](?=\d{3}\b)/g, '').replace(/[^0-9.,]/g, '').replace(',', '.'));
        if (magM) value *= /^b/i.test(magM[1]) ? 1e9 : 1e6;
        if (isNaN(value) || value <= 100) continue;

        var label = marks[k].text.toLowerCase().replace(/\s+/g, ' ').replace(/^sub-total$/, 'subtotal');
        // Distinguish modified generic labels ("Guarantee Amount" vs bare "amount",
        // "Call-out Amount" vs "Rental Amount") so two differently-qualified figures
        // are never paired under a bare generic label.
        var preLabel = block.slice(Math.max(0, marks[k].start - 30), marks[k].start);
        if (label === 'amount' || label === 'total' || label === 'balance') {
          var modM = preLabel.match(/\b(guarantee|surety|bond|security|call-?out|rental|rent|deposit|capital|claim|loan|credit|debit|monthly|annual|minimum|maximum|settlement|judgment|interest|principal|fee|penalty|retention|refund|facility|limit|instalment|installment|damages|arrear|arrears)\s+$/i);
          if (modM) label = modM[1].toLowerCase().replace(/-/g, '') + ' ' + label;
        }
        // Subject alignment (v5.2.9 lineage): "Invoice INV-001 Total" and
        // "Invoice INV-002 Total" are two subjects, not one figure restated.
        // Capture an explicit qualifying identifier just before the label;
        // entries with DIFFERENT qualifiers are never compared.
        var qual = null;
        var qm = block.slice(Math.max(0, marks[k].start - 40), marks[k].start)
          .match(/(?:invoice|annexure|exhibit|order|quote|erf|case|claim|account|matter)\s*(?:no\.?|number|#)?\s*([a-z0-9][a-z0-9\/-]*)\s*[:\s]*$/i);
        if (qm) qual = qm[1].toLowerCase();
        var rawAmt = am[0].trim();
        var hasCur = /^[R$€£]/.test(rawAmt);
        var ctxWords = {};
        if (label === 'amount') {
          var cWin = block.slice(Math.max(0, marks[k].start - 100), Math.min(block.length, from + am.index + rawAmt.length + 100))
            .toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/);
          var amtStop = { amount: 1, amounts: 1, total: 1, shall: 1, which: 1, their: 1, there: 1, where: 1, under: 1, terms: 1, hereof: 1, payable: 1, payment: 1, hundred: 1, thousand: 1, million: 1, rand: 1, rands: 1, every: 1, other: 1, being: 1, would: 1, could: 1, should: 1, about: 1, above: 1, below: 1 };
          for (var cw = 0; cw < cWin.length; cw++) if (cWin[cw].length >= 5 && !amtStop[cWin[cw]]) ctxWords[cWin[cw]] = 1;
        }
        // The person the amount was stated to ("emailed Jane Smith ... holding an amount
        // of R250 000"). Two letters to two people state two amounts, not one restated.
        var toWhom = null;
        if (label === 'amount') {
          var toRe = /\b(?:e-?mailed|wrote\s+to|informed|advised|notified|told|paid|refunded)\s+([A-Z][a-z]+\s+[A-Z][a-z]+)/g, toM;
          var toWin = block.slice(Math.max(0, marks[k].start - 300), marks[k].start);
          while ((toM = toRe.exec(toWin)) !== null) toWhom = toM[1].replace(/\s+/g, ' ').toLowerCase();
        }
        if (!byLabel[label]) byLabel[label] = [];
        byLabel[label].push({ value: value, raw: rawAmt, page: i, qual: qual, hasCur: hasCur, ctx: ctxWords, to: toWhom });
      }
    }

    for (var label in byLabel) {
      if (!Object.prototype.hasOwnProperty.call(byLabel, label)) continue;
      var entries = byLabel[label];
      if (entries.length < 2) continue;

      // A generic label ("amount", "total") that carries MANY different values is
      // a line-item list -- e.g. a bill of costs where every row is an "amount",
      // or a 180-page bundle of separate invoices -- NOT one figure restated. On
      // the Louw v Moolla scan this produced 19 false "amount is R225 vs
      // R275,000" findings. A genuine restatement is one labelled total stated
      // at two (occasionally three) values; more distinct values than that means
      // it is a list, so we skip the whole group rather than compare a min
      // against everything.
      var distinct = {};
      for (var e = 0; e < entries.length; e++) distinct[entries[e].value] = true;
      if (Object.keys(distinct).length > 3) continue;

      // Compare each distinct stated value against the lowest one, rather than
      // every pair, so N statements yield at most N-1 findings.
      var sorted = entries.slice().sort(function(x, y) { return x.value - y.value; });
      var base = sorted[0];
      var seenVals = {};
      for (var k = 1; k < sorted.length; k++) {
        var cur = sorted[k];
        if (seenVals[cur.value]) continue; // a repeated value is one discrepancy
        seenVals[cur.value] = true;
        // Different explicit qualifiers = different subjects, never a restatement.
        if (base.qual && cur.qual && base.qual !== cur.qual) continue;
        if (base.to && cur.to && base.to !== cur.to) continue;
        // Different stated documents = different subjects (see d02Segs above).
        if (d02Segs.length && (d02DocOf(base.page) !== d02DocOf(cur.page) || d02DocOf(base.page) === -1)) continue;
        // Bare generic "amount" across different pages requires consistent currency
        // marking and a shared subject token (unless both share an explicit qualifier).
        if (label === 'amount' && base.page !== cur.page && !(base.qual && cur.qual && base.qual === cur.qual)) {
          if (base.hasCur !== cur.hasCur) continue;
          var sharedAmtCtx = false;
          for (var atk in base.ctx) if (Object.prototype.hasOwnProperty.call(base.ctx, atk) && cur.ctx[atk]) { sharedAmtCtx = true; break; }
          if (!sharedAmtCtx) continue;
        }
        var diff = cur.value - base.value;
        var avg = (cur.value + base.value) / 2;
        // For the SAME label restated at two/three values, any material
        // difference is a genuine contradiction: >R1000 and >1% (the 1% floor
        // ignores rounding on very large sums).
        if (diff > 1000 && diff / avg > 0.01) {
          findings.push({ type: 'CT02', severity: 4,
            evidence: '"' + label + '" is stated as ' + base.raw + ' and as ' + cur.raw +
              ' (variance: ' + Math.round(diff / avg * 100) + '%)',
            location: 'Page ' + (base.page + 1) + ' vs Page ' + (cur.page + 1) });
        }
      }
    }

    // ---- Invoice-number-keyed totals ----
    // External review of the test fixture: "Invoice #2023-001" was totalled
    // at $125,000.00 on its own page and $128,500.00 in a supporting
    // reference, and the label pass above missed it because "TOTAL" and
    // "invoice total" key differently. An invoice number is a far stronger
    // key than a label word — the same invoice cannot have two totals.
    // Guards: only TOTAL-labelled amounts (or an amount immediately after
    // "INVOICE #X:") count — line items inside the invoice never do; amounts
    // are compared numerically so "$125,000" equals "$125,000.00"; one
    // finding per invoice number.
    var invTotals = {}; // invoice id -> [{val, raw, page}]
    var invRe = /\binvoice\s*#?\s*([A-Z0-9][\w-]{2,15})\b/gi;
    for (var ivp = 0; ivp < textBlocks.length; ivp++) {
      var ivt = textBlocks[ivp] || '', ivm;
      invRe.lastIndex = 0;
      var mentions = [];
      while ((ivm = invRe.exec(ivt)) !== null) {
        // "invoice date:", "invoice total", "invoice number" — label words, not
        // ids. Filter them HERE: if kept as mentions they would truncate the
        // real invoice's window and its second total would fall outside it.
        if (/^(date|no|number|total|amount)$/i.test(ivm[1])) continue;
        mentions.push({ id: ivm[1].toUpperCase(), start: ivm.index, end: ivm.index + ivm[0].length });
      }
      for (var mi = 0; mi < mentions.length; mi++) {
        var men = mentions[mi];
        var wEnd = mi + 1 < mentions.length ? mentions[mi + 1].start : Math.min(ivt.length, men.end + 700);
        var win2 = ivt.substring(men.end, wEnd);
        var amts = [];
        // TOTAL-labelled amount anywhere in this invoice's window
        var totRe = /total[^$\d\n]{0,20}\$\s?([\d,]+(?:\.\d{2})?)/gi, tm2;
        while ((tm2 = totRe.exec(win2)) !== null) amts.push(tm2[1]);
        // ...or an amount immediately after "INVOICE #X:" (summary-row form)
        var immediate = win2.match(/^\s*:?\s*\$\s?([\d,]+(?:\.\d{2})?)/);
        if (immediate) amts.push(immediate[1]);
        for (var ai = 0; ai < amts.length; ai++) {
          var v = parseFloat(amts[ai].replace(/,/g, ''));
          if (!isFinite(v) || v < 100) continue;
          (invTotals[men.id] = invTotals[men.id] || []).push({ val: v, raw: '$' + amts[ai], page: ivp + 1 });
        }
      }
    }
    for (var iid in invTotals) {
      var vs = invTotals[iid], uniq = [];
      for (var u = 0; u < vs.length; u++) {
        var dup = false;
        for (var q = 0; q < uniq.length; q++) if (Math.abs(uniq[q].val - vs[u].val) < 0.005) { dup = true; break; }
        if (!dup) uniq.push(vs[u]);
      }
      if (uniq.length >= 2) {
        uniq.sort(function (a, b) { return a.val - b.val; });
        var lo = uniq[0], hi = uniq[uniq.length - 1];
        findings.push({ type: 'CT02', severity: 4,
          evidence: 'Invoice ' + iid + ' is totalled at two different amounts in the record: ' +
            lo.raw + ' (p.' + lo.page + ') and ' + hi.raw + ' (p.' + hi.page + ') — verify which total governs',
          location: lo.page === hi.page ? 'Page ' + lo.page : 'Page ' + lo.page + ' vs Page ' + hi.page });
      }
    }
    return findings;
  },

  // D02B: one instrument, two invoice numbers. The Marius-folder schedule
  // (item 16): the same "Damages October 2026" charge for R199,405.63 is
  // cited as invoice INV98185 in FA8 and as INV69816 in FA11 — the same
  // amount, for the same thing, cannot bear two invoice numbers. Grouped by
  // exact amount; a shared context word ("damages") must sit near both
  // mentions so a deposit/balance pair on one account is not fused.
  D02B_DETECT_INVOICE_IDENTITY_CONFLICT: function(textBlocks) {
    var findings = [];
    var blocks = textBlocks || [];
    var STOPW = { invoice: 1, amount: 1, payment: 1, refund: 1, refunded: 1, account: 1, dated: 1, total: 1, value: 1, being: 1, which: 1, their: 1, there: 1, shall: 1, would: 1, could: 1, should: 1, about: 1, above: 1 };
    var INV_G = /\bINV[-\s]?(\d{4,6})\b/gi;
    var AMT_G = /R\s?(\d[\d,]*\.\d{2})/g;
    var mentions = [];
    for (var b = 0; b < blocks.length; b++) {
      var W = String(blocks[b] || '');
      INV_G.lastIndex = 0;
      var m;
      while ((m = INV_G.exec(W)) !== null) {
        var winRaw = W.slice(Math.max(0, m.index - 250), m.index + 250);
        AMT_G.lastIndex = 0;
        var am, amt = null;
        while ((am = AMT_G.exec(winRaw)) !== null) { amt = am[1]; }
        if (!amt) continue;
        var ctx = {};
        var toks = winRaw.toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/);
        for (var ti = 0; ti < toks.length; ti++) if (toks[ti].length >= 5 && !STOPW[toks[ti]]) ctx[toks[ti]] = 1;
        mentions.push({ inv: m[1], amt: amt, page: b + 1, ctx: ctx, quote: W.slice(Math.max(0, m.index - 80), m.index + 80).replace(/\s+/g, ' ').trim() });
      }
    }
    var byAmt = {};
    for (var i = 0; i < mentions.length; i++) (byAmt[mentions[i].amt] = byAmt[mentions[i].amt] || []).push(mentions[i]);
    var seen = {};
    for (var amt2 in byAmt) {
      if (!Object.prototype.hasOwnProperty.call(byAmt, amt2)) continue;
      var grp = byAmt[amt2];
      for (var a = 0; a < grp.length; a++) {
        for (var c = a + 1; c < grp.length; c++) {
          var A = grp[a], C = grp[c];
          if (A.inv === C.inv) continue;
          var shared = 0;
          for (var tk in A.ctx) if (Object.prototype.hasOwnProperty.call(A.ctx, tk) && C.ctx[tk]) { shared = 1; break; }
          if (!shared) continue;
          var key = amt2 + '|' + [A.inv, C.inv].sort().join('|');
          if (seen[key]) continue;
          seen[key] = 1;
          findings.push({ type: 'CT02', severity: 4,
            evidence: 'The same charge of R' + amt2 + ' is recorded under two invoice numbers: INV' + A.inv + ' ("' + A.quote + '", p. ' + A.page + ') and INV' + C.inv + ' ("' + C.quote + '", p. ' + C.page + '). One charge cannot bear two invoice numbers; which is the true instrument is for the record, not the engine.',
            location: A.page === C.page ? 'Page ' + A.page : 'Page ' + A.page + ' vs Page ' + C.page });
        }
      }
    }
    return findings;
  },

  // D02C: paid vs its own disclaimer. The schedule (items 14-15): an email
  // attaches "POP for refund for fuel in the amount of R 2 000 000" while
  // the attachment itself records a single unreleased R1,000,000 capture
  // and states it "IS NOT A PROOF OF PAYMENT". The disclaimer phrase is
  // rare in ordinary prose; a differing claimed amount near it is the trap.
  D02C_DETECT_PAYMENT_PROOF_MISMATCH: function(textBlocks) {
    var findings = [];
    var blocks = textBlocks || [];
    // Amounts tolerate spaced or comma'd thousands ("R 2 000 000" =
    // "R2,000,000.00") and compare NUMERICALLY — a string difference in
    // formatting is not a difference in money.
    var AMT_G = /R\s?(\d[\d, ]{0,14}\d(?:\.\d{2})?)/g;
    function amtVal(s) { return parseFloat(s.replace(/[,\s]/g, '')); }
    function amountsOf(W) {
      var out = [], m;
      AMT_G.lastIndex = 0;
      while ((m = AMT_G.exec(W)) !== null) {
        // R61 is a South African road designation in "the R61 corridor",
        // not a sixty-one-rand payment. Guard only the short, undecorated
        // form beside an explicit road cue; R61.00 or an ordinary amount in
        // a payment passage remains money.
        var aroundAfter = W.slice(m.index + m[0].length, m.index + m[0].length + 35);
        var aroundBefore = W.slice(Math.max(0, m.index - 35), m.index);
        if (/^R\s?\d{1,3}$/i.test(m[0]) && (/^\s*(?:corridor|road|route|highway|freeway|off-?ramp|interchange)\b/i.test(aroundAfter) || /\b(?:on|along|off|from)\s+the\s*$/i.test(aroundBefore))) continue;
        out.push({ amt: m[1], val: amtVal(m[1]), idx: m.index, end: m.index + m[0].length });
      }
      return out;
    }
    function snip(W, i) {
      var s = Math.max(0, i - 70), e = Math.min(W.length, i + 120);
      var t = W.slice(s, e).replace(/\s+/g, ' ').trim();
      return (s > 0 ? '…' : '') + t + (e < W.length ? '…' : '');
    }
    for (var b = 0; b < blocks.length; b++) {
      var W = String(blocks[b] || '');
      if (!/not\s+a\s+proof\s+of\s+payment/i.test(W)) continue;
      var disIdx = W.search(/not\s+a\s+proof\s+of\s+payment/i);
      var pageAmts = amountsOf(W), disAmts = [];
      // The comparison is with the CAPTURED ENTRY the disclaimer qualifies,
      // not an unrelated invoice or road number elsewhere on a compiled page.
      // An explicit "captured entry" label selects its nearest amount. Only
      // without that label do status cues or the local disclaimer passage apply.
      var captureCue = /\bcaptured?\s+(?:single\s+)?entry\b/i.exec(W);
      if (captureCue) {
        var captureAt = captureCue.index + captureCue[0].length;
        var afterCapture = W.slice(captureAt);
        var captureClauseEnd = afterCapture.search(/[.;!?\n]/);
        if (captureClauseEnd < 0) captureClauseEnd = afterCapture.length;
        for (var ca = 0; ca < pageAmts.length; ca++) {
          if (pageAmts[ca].idx < captureAt || pageAmts[ca].idx - captureAt > captureClauseEnd) continue;
          var link = W.slice(captureAt, pageAmts[ca].idx);
          if (/^[\s,:-]*(?:(?:is|was|of|for|in|the|amount|recorded|as|value|valued|at|shown|stated|equals|equal|totalling|totaling)\b[\s,:-]*)*$/i.test(link)) {
            disAmts.push(pageAmts[ca]);
            break;
          }
        }
        if (!disAmts.length) {
          for (var cb = pageAmts.length - 1; cb >= 0; cb--) {
            if (pageAmts[cb].end > captureCue.index || captureCue.index - pageAmts[cb].end > 80) continue;
            var priorLink = W.slice(pageAmts[cb].end, captureCue.index);
            if (/^[\s,:-]*(?:(?:is|was|the|amount|recorded|as|value|valued|at|shown|stated|equals|equal|captured)\b[\s,:-]*)*$/i.test(priorLink)) {
              disAmts.push(pageAmts[cb]);
              break;
            }
          }
        }
      }
      if (!captureCue) {
        for (var pa = 0; pa < pageAmts.length; pa++) {
          var paWin = W.slice(Math.max(0, pageAmts[pa].idx - 100), Math.min(W.length, pageAmts[pa].end + 100));
          if (/\b(?:awaiting\s+release|validated|processed)\b/i.test(paWin)) disAmts.push(pageAmts[pa]);
        }
      }
      if (!disAmts.length && !captureCue) for (var la = 0; la < pageAmts.length; la++) if (Math.abs(pageAmts[la].idx - disIdx) <= 180) disAmts.push(pageAmts[la]);
      if (!disAmts.length) continue;
      for (var w = Math.max(0, b - 2); w <= Math.min(blocks.length - 1, b + 2); w++) {
        var V = String(blocks[w] || '');
        var pm = /(?:\bPOP\b|proof\s+of\s+payment)[^.]{0,120}?(?:R\s?\d[\d, ]{0,14}\d(?:\.\d{2})?)|(?:paid|refund(?:ed)?)[^.]{0,80}?(?:R\s?\d[\d, ]{0,14}\d(?:\.\d{2})?)[^.]{0,60}(?:\bPOP\b|proof\s+of\s+payment)/i.exec(V);
        if (!pm) continue;
        var claimAmts = amountsOf(pm[0]);
        for (var ci = 0; ci < claimAmts.length; ci++) {
          for (var di = 0; di < disAmts.length; di++) {
            if (claimAmts[ci].val === disAmts[di].val) continue;
            findings.push({ type: 'CT02', severity: 4,
              evidence: 'An amount is presented as paid: "' + snip(V, pm.index) + '" (p. ' + (w + 1) + ') — yet the proof itself records R' + disAmts[di].amt + ' and states it is not a proof of payment: "' + snip(W, disIdx) + '" (p. ' + (b + 1) + '). A document that disclaims being proof cannot prove a different amount; what was actually paid is for the record, not the engine.',
              location: w === b ? 'Page ' + (b + 1) : 'Page ' + (w + 1) + ' vs Page ' + (b + 1) });
            ci = claimAmts.length; di = disAmts.length; // one finding per disclaimer page pair
          }
        }
      }
    }
    return findings;
  },

  D03_DETECT_DATE_INCONSISTENCY: function(textBlocks) {
    var findings = [];
    var dates = [];
    // Match various date formats
    var datePatterns = [
      /\b(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{2,4})\b/g,     // DD/MM/YYYY
      /\b(\d{4})[\/\-\.](\d{1,2})[\/\-\.](\d{1,2})\b/g,       // YYYY/MM/DD
      /\b(\d{1,2})\s+(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{4})\b/gi,
      /\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2}),?\s+(\d{4})\b/gi
    ];
    for (var i = 0; i < textBlocks.length; i++) {
      for (var p = 0; p < datePatterns.length; p++) {
        var match;
        while ((match = datePatterns[p].exec(textBlocks[i])) !== null) {
          dates.push({ raw: match[0], page: i, idx: match.index, text: textBlocks[i].substring(Math.max(0, match.index-30), match.index+30),
            after: textBlocks[i].substring(match.index + match[0].length, match.index + match[0].length + 12) });
        }
      }
    }
    // A slash/dash/dot date is only "impossible" when it is invalid read BOTH
    // ways -- as day/month/year AND as month/day/year. A South African bundle
    // routinely mixes DD/MM (local) and MM/DD (US) conventions, so 10/18/2024
    // is a perfectly valid US date (18 October) even though it is not a valid
    // DD/MM date. Flagging it as an "invalid month" was a false positive: the
    // engine must not manufacture an impossibility out of an ambiguous format.
    // 31/02/2021 stays flagged because NEITHER reading is a real calendar date.
    var months31 = [1,3,5,7,8,10,12];
    function voDaysInMonth(m, y) {
      if (m === 2) return ((y % 4 === 0 && y % 100 !== 0) || y % 400 === 0) ? 29 : 28;
      return months31.indexOf(m) !== -1 ? 31 : (m >= 1 && m <= 12 ? 30 : 0);
    }
    function voValidMD(mo, dy, yr) {
      return mo >= 1 && mo <= 12 && dy >= 1 && dy <= voDaysInMonth(mo, yr);
    }
    var voSawDMY = null, voSawMDY = null; // a clearly-DD/MM and a clearly-MM/DD example
    // Identical impossible tokens are grouped: the 3 October 2026 Greensky run
    // sealed "Impossible date: 15.20.9094" FOURTEEN times (the same two tokens
    // on eight invoice pages), and fourteen copies of one observation read as
    // fourteen contradictions. One finding per distinct token, every page cited.
    var voImpRaw = [], voImpByRaw = {};
    // A case, docket or reference number shaped like a date is not a date:
    // "CAS 96/6/2026" (a SAPS case number) was sealed as "Impossible date:
    // 96/6/2026" on the AllFuels timeline report (13 September 2026).
    var VO_CASE_CUE = /\b(?:cas|case\s*(?:no|number|#)?|docket|ref(?:erence)?(?:\s*no)?|file\s*(?:no|number)|matter\s*no|our\s*ref|your\s*ref|enquiry|inquiry)\s*[:.#]?\s*$/i;
    for (var d = 0; d < dates.length; d++) {
      var dd = dates[d].raw.match(/\b(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{4})\b/);
      if (!dd) continue;
      var before = String(dates[d].text || '').slice(0, Math.max(0, String(dates[d].text || '').indexOf(dates[d].raw)));
      if (VO_CASE_CUE.test(before)) continue;
      var a = parseInt(dd[1]), b = parseInt(dd[2]), year = parseInt(dd[3]);
      // A day or month of 0 is not a date anyone wrote: it is a digit OCR
      // lost ("0/09/2026" for "30/09/2026" on this platform's own seal
      // footer, 25 findings on the evidence-bundle-4 run). Not a claim of
      // the record, so not an impossible date; the OCR provenance names the
      // page for a person to read.
      if (a === 0 || b === 0) continue;
      // The year horizon applies to EVERY date reading, not only impossible
      // dates. "Application: E/2024/02/28/0001" is a reference number; its
      // 0001 tail must never establish a month/day/year convention.
      if (!voDocumentaryYearPlausible(year)) continue;
      // A date followed by a clock time in the company of a seal footer's
      // other words (hash, seal id, zone name, page marker) is the stamp. An
      // email header's or a till slip's own timestamp is the record's and
      // is still checked.
      if (VO_CLOCK_AFTER_RE.test(String(dates[d].after || '')) && voIsStampContext(textBlocks[dates[d].page], dates[d].idx, dates[d].raw.length)) continue;
      // A date has a month. A token whose two leading fields cannot be a month
      // (1-12) under EITHER reading is not a mistyped date: it is a table row,
      // an account number or a reference the recogniser joined out of cells.
      // The evidence-bundle-30-docs run (9 December 2026) sealed eleven
      // "Impossible date" findings at the top of the report from two
      // OCR-rescued bank-statement pages - 05/45/2000, 10/54/2073, 41/1/2001,
      // 07/33/2016 and the like - and not one was a date anyone had written.
      // 31/02/2021 still fires: its month reads in both conventions, and only
      // the calendar refuses it. The page is not lost: the OCR provenance
      // names it for a person to read.
      var voMonthReadable = (b >= 1 && b <= 12 && a >= 1 && a <= 31) || (a >= 1 && a <= 12 && b >= 1 && b <= 31);
      if (!voMonthReadable) continue;
      var okDMY = voValidMD(b, a, year); // day=a, month=b  (DD/MM/YYYY)
      var okMDY = voValidMD(a, b, year); // month=a, day=b  (MM/DD/YYYY)
      if (!okDMY && !okMDY) {
        // Year horizon. A dotted triplet whose "year" no document could carry
        // is not a date anyone wrote: "15.20.9094" and "15.20.9115" on the
        // Greensky customs invoices (3 October 2026 run, pp. 408-438) are
        // commodity-code tokens, and the engine sealed them as fourteen
        // "Impossible date" findings under fraud law. A date-shaped token is
        // only a date when its year field could be one (1200-2200 spans every
        // documentary horizon); an impossible day/month WITH a plausible year
        // (31/02/2021, 15.20.2025) keeps firing - that is the signature of a
        // fabricated or mistyped date, not of a part number.
        if (!voDocumentaryYearPlausible(year)) continue;
        var why = (a === 2 || b === 2) ? 'February cannot have that many days' : 'not a real calendar date';
        var impKey = dates[d].raw + '|' + why;
        if (!voImpByRaw[impKey]) { voImpByRaw[impKey] = { raw: dates[d].raw, why: why, pages: [] }; voImpRaw.push(impKey); }
        if (voImpByRaw[impKey].pages.indexOf(dates[d].page + 1) === -1) voImpByRaw[impKey].pages.push(dates[d].page + 1);
      } else {
        // Only one reading is valid -- record which convention it forces, so a
        // bundle that genuinely mixes BOTH can be noted once (below).
        if (okDMY && !okMDY && a > 12) voSawDMY = voSawDMY || dates[d]; // first field >12 -> must be DD/MM
        if (okMDY && !okDMY && b > 12) voSawMDY = voSawMDY || dates[d]; // second field >12 -> must be MM/DD
      }
    }
    // One finding per distinct impossible token, every page it appears on cited.
    for (var ik = 0; ik < voImpRaw.length; ik++) {
      var imp = voImpByRaw[voImpRaw[ik]];
      var impList = imp.pages.length > 8 ? imp.pages.slice(0, 8).join(', ') + ' and ' + (imp.pages.length - 8) + ' more' : imp.pages.join(', ');
      findings.push({ type: 'CT03', severity: 5,
        evidence: 'Impossible date: ' + imp.raw + ' (' + imp.why + ' read as day/month/year or month/day/year)' +
          (imp.pages.length > 1 ? ' — the same token appears on ' + imp.pages.length + ' pages (' + impList + ')' : ''),
        location: 'Page ' + impList, pages: imp.pages.slice() });
    }
    // A single anchored, non-overclaiming note when ONE document mixes
    // conventions. Two documents of a bundle written in two conventions are
    // two documents, not one mixed one (Combine 06 April 2026: "31/07/2016"
    // on p. 110 and "12/30/2020" on p. 147, in different documents).
    var d03Segs = voDetectDocuments(textBlocks) || [];
    var d03Key = voDocKeyOf(d03Segs, textBlocks.length);
    // One stated document, or one unnumbered run within twenty pages (a
    // schedule printed without page numbers is still one document).
    var d03SameDoc = function (pa, pb) { return pa === pb || (d03Key(pa) === d03Key(pb) && (d03Key(pa).charAt(0) === 'd' || Math.abs(pa - pb) <= 20)); };
    if (voSawDMY && voSawMDY && d03SameDoc(voSawDMY.page, voSawMDY.page)) {
      findings.push({ type: 'CT03', severity: 2,
        evidence: 'Document mixes date formats: "' + voSawDMY.raw + '" reads as day/month/year while "' + voSawMDY.raw + '" reads as month/day/year -- numeric dates in this document are ambiguous between the two conventions',
        location: 'Page ' + (voSawDMY.page + 1) + ' vs Page ' + (voSawMDY.page + 1) });
    }

    // A *labelled* date stated at two different values -- "Effective Date:
    // January 15, 2023" here, "Effective Date: March 1, 2023" there -- is the
    // date analogue of D02's restated amounts, and was previously invisible:
    // this detector only checked for impossible calendar dates. Same window
    // discipline as D02: a date belongs to a label only if it appears before
    // the next label, so a label with no date cannot borrow a neighbour's.
    var DATE_LABEL_RE = /\b(effective date|execution date|date signed|signed on|dated|date of signature|signature date|commencement date|termination date|expiry date|expiration date|invoice date|due date|closing date|notice date|meeting date|date of birth)\b/gi;
    var MONTHS = { jan:1, feb:2, mar:3, apr:4, may:5, jun:6, jul:7, aug:8, sep:9, oct:10, nov:11, dec:12 };
    // Month-name formats plus ISO (YYYY-MM-DD). Ambiguous day/month numeric
    // formats (DD/MM vs MM/DD) are still excluded because a false "restated
    // date" is a fabricated allegation -- but ISO is unambiguous, so a labelled
    // ISO date restated at two values is safe to flag.
    var LABELLED_DATE_RE = /\b(?:(\d{1,2})\s+([A-Za-z]{3,9})\.?,?\s+(\d{4})|([A-Za-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})|(\d{4})-(\d{2})-(\d{2}))\b/;
    function normDate(m) {
      var day, mon, year;
      if (m[1]) { day = +m[1]; mon = MONTHS[m[2].slice(0, 3).toLowerCase()]; year = +m[3]; }
      else if (m[4]) { mon = MONTHS[m[4].slice(0, 3).toLowerCase()]; day = +m[5]; year = +m[6]; }
      else { year = +m[7]; mon = +m[8]; day = +m[9]; }
      if (!mon || mon < 1 || mon > 12 || day < 1 || day > 31 || !voDocumentaryYearPlausible(year)) return null;
      return { key: year * 10000 + mon * 100 + day, raw: m[0] };
    }
    var byDateLabel = {};
    for (var b = 0; b < textBlocks.length; b++) {
      var block = textBlocks[b];
      var marks = [];
      DATE_LABEL_RE.lastIndex = 0;
      var lm;
      while ((lm = DATE_LABEL_RE.exec(block)) !== null) {
        marks.push({ text: lm[0], start: lm.index, end: lm.index + lm[0].length });
      }
      for (var k = 0; k < marks.length; k++) {
        var from = marks[k].end;
        var boundary = k + 1 < marks.length ? marks[k + 1].start : block.length;
        var to = Math.min(boundary, from + 50);
        if (to <= from) continue;
        var dm = block.slice(from, to).match(LABELLED_DATE_RE);
        if (!dm) continue;
        var nd = normDate(dm);
        if (!nd) continue;
        var lab = marks[k].text.toLowerCase().replace(/\s+/g, ' ');
        if (!byDateLabel[lab]) byDateLabel[lab] = [];
        byDateLabel[lab].push({ key: nd.key, raw: nd.raw, page: b });
      }
    }
    for (var lab2 in byDateLabel) {
      if (!Object.prototype.hasOwnProperty.call(byDateLabel, lab2)) continue;
      var st = byDateLabel[lab2].slice().sort(function (x, y) { return x.key - y.key; });
      // A generic date label ("dated") carrying MANY distinct dates is an index
      // of separately-dated documents in a bundle, not one date restated -- on
      // the Louw v Moolla scan "dated" alone produced 10 false findings. A
      // genuine restatement is one labelled date given as two (occasionally
      // three) values; more than that means it is a list, so skip the group.
      var distinctD = {};
      for (var di = 0; di < st.length; di++) distinctD[st[di].key] = true;
      if (Object.keys(distinctD).length > 3) continue;
      // A GENERIC label ("dated", "signed on") may only pair values on the
      // SAME page. Across a bundle, "dated 6 April" on p.5 and "dated 30
      // April" on p.368 are two separately-dated letters, not one date
      // restated — the Greensky run reported exactly that pair as a HIGH
      // finding twice. A qualified label ("termination date", "effective
      // date") names ONE event, so it still pairs across pages; and a generic
      // label restated on one page (the p.95 termination conflict pattern)
      // still fires.
      // A label that every instrument of its kind carries ("invoice date",
      // "due date", a person's "date of birth") names one date PER instrument:
      // two invoices dated 20 January and 31 March are two invoices
      // (Combine 06 April 2026, p. 49 vs p. 680). They pair on one page only.
      var GENERIC_DATE_LABEL = { 'dated': 1, 'date signed': 1, 'signed on': 1, 'invoice date': 1, 'due date': 1, 'date of birth': 1, 'notice date': 1, 'meeting date': 1 };
      var base2 = st[0];
      var seenKeys2 = {};
      for (var q = 1; q < st.length; q++) {
        if (st[q].key === base2.key) continue;
        if (seenKeys2[st[q].key]) continue; // a repeated value is one discrepancy, not many
        if (GENERIC_DATE_LABEL[lab2] && st[q].page !== base2.page) continue;
        // An event label ("termination date") names one event of ONE
        // instrument: across the documents of a bundle it is compared only
        // inside one stated document.
        if (!d03SameDoc(base2.page, st[q].page)) continue;
        seenKeys2[st[q].key] = true;
        findings.push({ type: 'CT03', severity: 4,
          evidence: '"' + lab2 + '" is stated as ' + base2.raw + ' and as ' + st[q].raw,
          location: 'Page ' + (base2.page + 1) + ' vs Page ' + (st[q].page + 1) });
      }
    }
    return findings;
  },


  // D03B: narrative event-date conflicts. D03 needs a LABEL ("termination
  // date: X" vs "termination date: Y"); real affidavits state events
  // narratively — "... terminated by the effluxion of time on 28 February
  // 2018" (ten pages of evidence-bundle-3) versus "as on 28 February 2019,
  // the franchise agreement terminated ..." (p. 136) — the same event at two
  // dates a year apart, missed until the external review of 22 October 2026.
  // The event is identified by a RARE shared bigram (two adjacent content
  // words, frequency 2-8 among dated sentences) whose tokens are not
  // commonplace, plus topical overlap, so two different letters' ordinary
  // dates never pair. A cluster carrying more than three distinct dates is a
  // list of separately-dated events, not a restatement. Month-name and ISO
  // dates only: an ambiguous day/month numeric pair is a fabricated
  // allegation, not a finding (the D03 rule).
  D03B_DETECT_EVENT_DATE_CONFLICT: function(textBlocks) {
    var findings = [];
    var blocks = textBlocks || [];
    var MONTHS2 = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
    // Ordinal suffixes included ("31st December 2017") — litigation prose
    // uses them heavily. Month-year dates with no day were tried and
    // rejected: "during February 2016" / "in March 2015" pair across a
    // correspondence narrative and multiplied false findings.
    var DATE_G = /\b(?:(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]{3,9})\.?,?\s+(\d{4})|([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})|(\d{4})-(\d{2})-(\d{2}))\b/g;
    function normD(m) {
      var day, mon, year;
      if (m[1]) { day = +m[1]; mon = MONTHS2[m[2].slice(0, 3).toLowerCase()]; year = +m[3]; }
      else if (m[4]) { mon = MONTHS2[m[4].slice(0, 3).toLowerCase()]; day = +m[5]; year = +m[6]; }
      else { year = +m[7]; mon = +m[8]; day = +m[9]; }
      if (!mon || mon < 1 || mon > 12 || day < 1 || day > 31 || !voDocumentaryYearPlausible(year)) return null;
      var stamp = Date.UTC(year, mon - 1, day), chk = new Date(stamp);
      if (chk.getUTCFullYear() !== year || chk.getUTCMonth() + 1 !== mon || chk.getUTCDate() !== day) return null;
      return { key: year * 10000 + mon * 100 + day, raw: m[0], day: day };
    }
    var STOP = { the: 1, and: 1, that: 1, this: 1, with: 1, from: 1, which: 1, have: 1, has: 1, had: 1, was: 1, were: 1, are: 1, not: 1, but: 1, for: 1, said: 1, been: 1, being: 1, into: 1, upon: 1, shall: 1, will: 1, would: 1, could: 1, should: 1, must: 1, any: 1, all: 1, its: 1, his: 1, her: 1, their: 1, there: 1, here: 1, then: 1, than: 1, thus: 1, also: 1, such: 1, same: 1, more: 1, most: 1, other: 1, between: 1, under: 1, over: 1, after: 1, before: 1, each: 1, both: 1, about: 1, above: 1, against: 1, within: 1, without: 1, through: 1, during: 1, these: 1, those: 1, them: 1, they: 1, what: 1, when: 1, where: 1, while: 1, whom: 1, whose: 1, case: 1, court: 1, page: 1, paragraph: 1, annexure: 1, supra: 1, infra: 1, honourable: 1, respectfully: 1, applicant: 1, respondent: 1, deponent: 1, affidavit: 1, matter: 1, terms: 1, regard: 1, refer: 1, referred: 1, refers: 1, contents: 1, record: 1, records: 1, document: 1, documents: 1, dated: 1, date: 1, does: 1, done: 1, made: 1, make: 1, take: 1, taken: 1, give: 1, given: 1, state: 1, states: 1, stated: 1 };
    // Shared legal vocabulary does not make two matters one event. Within a
    // stated document the pair may span the document; across unnumbered runs,
    // use the same twenty-page locality guard as D03 rather than comparing an
    // early agreement with a different case hundreds of pages later.
    var d03bSegs = voDetectDocuments(blocks) || [];
    var d03bKey = voDocKeyOf(d03bSegs, blocks.length);
    var d03bSameDocument = function (pa, pb) {
      return pa === pb || (d03bKey(pa) === d03bKey(pb) && (d03bKey(pa).charAt(0) === 'd' || Math.abs(pa - pb) <= 20));
    };
    var sents = [];
    for (var b = 0; b < blocks.length; b++) {
      var raw = String(blocks[b] || '');
      // PDF text wraps mid-sentence; a bare newline is a line break, not a
      // sentence boundary. Splitting on it severed "the franchise agreement"
      // from its verb ("terminated by the effluxion of time") on
      // evidence-bundle-4 and the pair died.
      var parts = voSplitSentences(raw);
      for (var sp = 0; sp < parts.length; sp++) {
        var sen = parts[sp].replace(/\s+/g, ' ').trim();
        if (sen.length < 40 || sen.length > 600) continue;
        DATE_G.lastIndex = 0;
        var m, dates = [], spans = [];
        while ((m = DATE_G.exec(sen)) !== null) {
          var nd = normD(m);
          if (nd) { nd.idx = m.index; dates.push(nd); spans.push([m.index, m.index + m[0].length]); }
        }
        if (!dates.length) continue;
        var stripped = sen.toLowerCase();
        for (var rr = spans.length - 1; rr >= 0; rr--) stripped = stripped.slice(0, spans[rr][0]) + ' ' + stripped.slice(spans[rr][1]);
        var seq = stripped.replace(/[^a-z\s]/g, ' ').split(/\s+/).filter(function (t) { return t.length >= 4 && !STOP[t]; });
        if (seq.length < 3) continue;
        var set = {}, bigr = [];
        for (var tq = 0; tq < seq.length; tq++) set[seq[tq]] = 1;
        for (var g = 1; g < seq.length; g++) bigr.push(seq[g - 1] + ' ' + seq[g]);
        sents.push({ page: b + 1, text: sen, dates: dates, set: set, n: Object.keys(set).length, bigrams: bigr, seq: seq });
        if (sents.length > 8000) return findings; // safety valve: absurd corpus
      }
    }
    // Frequencies over dated sentences: rare bigrams of uncommon tokens.
    var df = {}, tdf = {};
    for (var i = 0; i < sents.length; i++) {
      var seenB = {}, seenT = {};
      for (var j = 0; j < sents[i].bigrams.length; j++) {
        var bg = sents[i].bigrams[j];
        if (!seenB[bg]) { seenB[bg] = 1; df[bg] = (df[bg] || 0) + 1; }
      }
      for (var tk in sents[i].set) {
        if (Object.prototype.hasOwnProperty.call(sents[i].set, tk) && !seenT[tk]) { seenT[tk] = 1; tdf[tk] = (tdf[tk] || 0) + 1; }
      }
    }
    var tokCap = Math.max(4, Math.floor(sents.length * 0.2));
    var byBigram = {};
    for (var i2 = 0; i2 < sents.length; i2++) {
      var added = {};
      for (var j2 = 0; j2 < sents[i2].bigrams.length; j2++) {
        var bg2 = sents[i2].bigrams[j2];
        if (added[bg2]) continue;
        var w = bg2.split(' ');
        if ((df[bg2] || 0) >= 2 && df[bg2] <= 20 && (tdf[w[0]] || 0) <= tokCap && (tdf[w[1]] || 0) <= tokCap) {
          added[bg2] = 1;
          (byBigram[bg2] = byBigram[bg2] || []).push(i2);
        }
      }
    }
    function severalLetters(text) {
      return /\b(?:termination|cancellation|expiry)\s+(?:letters|notices)\b/i.test(text) ||
        (text.match(/\b(?:termination|cancellation|expiry)\s+(?:letter|notice)\b/gi) || []).length > 1;
    }
    // Candidate conflicts, aggregated by date pair: one finding per event
    // restated at two values, every stating page cited on its own side.
    var conflicts = {};
    for (var bg3 in byBigram) {
      if (!Object.prototype.hasOwnProperty.call(byBigram, bg3)) continue;
      var group = byBigram[bg3];
      for (var a = 0; a < group.length; a++) {
        for (var c = a + 1; c < group.length; c++) {
          var A = sents[group[a]], C = sents[group[c]];
          if (!d03bSameDocument(A.page - 1, C.page - 1)) continue;
          var inter = 0;
          for (var tok in A.set) if (Object.prototype.hasOwnProperty.call(A.set, tok) && C.set[tok]) inter++;
          var union = A.n + C.n - inter;
          if (!union || inter / union < 0.2) continue;
          // Template guard: two DIFFERENT instruments recite the same legal
          // boilerplate ("commenced ... for an initial period ... expiring by
          // effluxion of time thereafter as stipulated"), which shares enough
          // bigrams to pass Jaccard while describing different events. A true
          // restatement shares a token OUTSIDE the template lexicon -- the
          // subject of the event ("the FRANCHISE AGREEMENT terminated ...").
          // Require at least one shared content token not in the lexicon.
          var TLEX = { commenced: 1, commencing: 1, initial: 1, period: 1, expiring: 1, expires: 1, expired: 1, effluxion: 1, thereafter: 1, stipulated: 1, terminated: 1, terminates: 1, terminating: 1, termination: 1, time: 1, signed: 1, executed: 1, concluded: 1, entered: 1, renewed: 1, extended: 1, effective: 1 };
          var sharedOk = 0;
          for (var tok2 in A.set) {
            if (Object.prototype.hasOwnProperty.call(A.set, tok2) && C.set[tok2] && !TLEX[tok2]) { sharedOk = 1; break; }
          }
          if (!sharedOk) continue;
          var bw3 = bg3.split(' ');
          // Unique-event guard: the shared bigram must carry a UNIQUE-event
          // verb — an agreement terminates once, a judgment is delivered
          // once — so a restatement at two dates is a true conflict.
          // Repeatable events ("attorneys sent a letter on X" / "...on Y")
          // share party names and vocabulary while describing DIFFERENT
          // letters; without this guard they flooded the findings (29 pairs
          // on evidence-bundle-4, mostly correspondence noise).
          var VERB_BG = { terminated: 1, terminates: 1, termination: 1, effluxion: 1, expires: 1, expiry: 1, expired: 1, cancelled: 1, cancellation: 1, granted: 1, awarded: 1, judgment: 1, judgement: 1, dismissed: 1, reserved: 1, delivered: 1 };
          if (!VERB_BG[bw3[0]] && !VERB_BG[bw3[1]]) continue;
          // An agreement terminates once; termination LETTERS are sent to many. A sentence
          // that speaks of several of them ("issued a termination letter to A; on 1 September
          // a termination letter to B") is not one event restated at another date.
          if (severalLetters(A.text) || severalLetters(C.text)) continue;
          // A sentence can hold several dates ("bought in February 2003 ...
          // owned until August 2021"); only the date NEAREST the shared
          // subject belongs to the restated event. Pairing every date in
          // one sentence with every date in the other fused the tenure
          // endpoint into the acquisition conflict.
          function nearestDate(S, w0) {
            var pos = S.text.toLowerCase().indexOf(w0);
            if (pos < 0) pos = 0;
            var best = S.dates[0], bd = Infinity;
            for (var q = 0; q < S.dates.length; q++) {
              var dd = Math.abs(S.dates[q].idx - pos);
              if (dd < bd) { bd = dd; best = S.dates[q]; }
            }
            return best;
          }
          var dA = nearestDate(A, bw3[0]), dC = nearestDate(C, bw3[0]);
          var pairs = [[dA, dC]];
          for (var da = 0; da < pairs.length; da++) {
            var dc = 0;
            {
              var ka2 = pairs[da][0].key, kc2 = pairs[da][1].key;
              if (ka2 === kc2) continue;
              var lo = ka2 < kc2
                ? { d: pairs[da][0], page: A.page, text: A.text, k: ka2 }
                : { d: pairs[da][1], page: C.page, text: C.text, k: kc2 };
              var hi = ka2 < kc2
                ? { d: pairs[da][1], page: C.page, text: C.text, k: kc2 }
                : { d: pairs[da][0], page: A.page, text: A.text, k: ka2 };
              var ck = lo.k + '|' + hi.k;
              if (!conflicts[ck]) conflicts[ck] = { lo: lo.d, hi: hi.d, loPages: {}, hiPages: {}, loQuote: lo.text, hiQuote: hi.text };
              conflicts[ck].loPages[lo.page] = 1;
              conflicts[ck].hiPages[hi.page] = 1;
            }
          }
        }
      }
    }
    function plistOf(map) {
      var ps = Object.keys(map).map(Number).sort(function (x, y) { return x - y; });
      return ps.length > 8 ? ps.slice(0, 8).join(', ') + ' and ' + (ps.length - 8) + ' more' : ps.join(', ');
    }
    function snap(t) { return t.length > 180 ? t.slice(0, 177).trim() + '…' : t; }
    for (var ck2 in conflicts) {
      if (!Object.prototype.hasOwnProperty.call(conflicts, ck2)) continue;
      var cf = conflicts[ck2];
      // More than three pages on EACH side with many distinct dates was already
      // filtered by the date-pair key; a restatement pair is the finding.
      findings.push({ type: 'CT03', severity: 5,
        evidence: 'The same event is stated at two different dates: "' + snap(cf.loQuote) + '" (' + cf.lo.raw + ', p. ' + plistOf(cf.loPages) + ') versus "' + snap(cf.hiQuote) + '" (' + cf.hi.raw + ', p. ' + plistOf(cf.hiPages) + '). One event cannot carry both dates; which date is true is for the record, not the engine.',
        location: 'Page ' + plistOf(cf.loPages) + ' vs Page ' + plistOf(cf.hiPages) });
    }
    return findings;
  },

  // D03C: term arithmetic. The All Fuels letter of 1 September 2017 (master
  // pp. 383-385) grants "a franchise license ... for a period of 15 (fifteen)
  // years" over an agreement "dated 01 March 2013" and then states the same
  // agreement "finally terminates by the effluxion of time at midnight (00h00)
  // on the 28 February 2018" — five years, not fifteen. A start date, a
  // stated term and a stated end date form a sum the engine can check;
  // anchors must sit close together (one letter, one clause set), day-first
  // month-name dates only (the D03 rule: no fabricated allegation), and a
  // 60-day tolerance absorbs expiry-at-midnight phrasing.
  D03C_DETECT_TERM_ARITHMETIC: function(textBlocks) {
    var findings = [];
    var blocks = textBlocks || [];
    var MONTHS3 = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
    var FDATE_G = /\b(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]{3,9})\.?,?\s+(\d{4})\b/g;
    function normF(m) {
      var day = +m[1], mon = MONTHS3[m[2].slice(0, 3).toLowerCase()], year = +m[3];
      if (!mon || day < 1 || day > 31) return null;
      var stamp = Date.UTC(year, mon - 1, day), chk = new Date(stamp);
      if (chk.getUTCFullYear() !== year || chk.getUTCMonth() + 1 !== mon || chk.getUTCDate() !== day) return null;
      return { stamp: stamp, raw: m[0] };
    }
    function dateAfter(W, fromIdx, within) {
      FDATE_G.lastIndex = fromIdx;
      var m = FDATE_G.exec(W);
      if (m && m.index - fromIdx <= within) { var d = normF(m); if (d) { d.idx = m.index; return d; } }
      return null;
    }
    var TERM_G = /period of (\d{1,2})\s*(?:\([a-z]+\))?\s*years\b/gi;
    var START_G = /(?:agreement|contract|franchise agreement)\s+dated\s+/gi;
    var END_G = /\b(?:finally\s+)?(?:terminates?|expiry|expires?|expiring)\b/gi;
    var DAYMS = 86400000;
    function snip(W, i) {
      var s = Math.max(0, i - 60), e = Math.min(W.length, i + 120);
      var t = W.slice(s, e).replace(/\s+/g, ' ').trim();
      return (s > 0 ? '…' : '') + t + (e < W.length ? '…' : '');
    }
    var seen = {};
    for (var b = 0; b < blocks.length; b++) {
      var W = String(blocks[b] || '') + ' ' + String(blocks[b + 1] || '');
      if (W.length > 20000) W = W.slice(0, 20000);
      var terms = [], mT;
      TERM_G.lastIndex = 0;
      while ((mT = TERM_G.exec(W)) !== null) {
        var yrs = +mT[1];
        if (yrs >= 1 && yrs <= 99) terms.push({ years: yrs, idx: mT.index });
      }
      if (!terms.length) continue;
      var starts = [], mS;
      START_G.lastIndex = 0;
      while ((mS = START_G.exec(W)) !== null) {
        var sd = dateAfter(W, START_G.lastIndex, 40);
        if (sd) starts.push({ d: sd, idx: mS.index });
      }
      var ends = [], mE;
      END_G.lastIndex = 0;
      while ((mE = END_G.exec(W)) !== null) {
        var ed = dateAfter(W, END_G.lastIndex, 160);
        if (ed) ends.push({ d: ed, idx: mE.index });
      }
      if (!starts.length || !ends.length) continue;
      for (var ti = 0; ti < terms.length; ti++) {
        for (var si = 0; si < starts.length; si++) {
          if (Math.abs(terms[ti].idx - starts[si].idx) > 450) continue;
          for (var ei = 0; ei < ends.length; ei++) {
            if (Math.abs(ends[ei].idx - starts[si].idx) > 600) continue;
            var expected = starts[si].d.stamp + terms[ti].years * 365.25 * DAYMS;
            var diffDays = Math.abs(ends[ei].d.stamp - expected) / DAYMS;
            if (diffDays <= 60) continue;
            var ck = terms[ti].years + '|' + starts[si].d.stamp + '|' + ends[ei].d.stamp;
            if (seen[ck]) continue;
            seen[ck] = 1;
            var exp = new Date(expected);
            var expStr = exp.getUTCDate() + ' ' + ['January','February','March','April','May','June','July','August','September','October','November','December'][exp.getUTCMonth()] + ' ' + exp.getUTCFullYear();
            var onePage = ends[ei].idx < blocks[b].length && starts[si].idx < blocks[b].length && terms[ti].idx < blocks[b].length;
            findings.push({ type: 'CT03', severity: 5,
              evidence: 'The agreement is dated ' + starts[si].d.raw + ' ("' + snip(W, starts[si].idx) + '") with a stated period of ' + terms[ti].years + ' years ("' + snip(W, terms[ti].idx) + '"), yet the record states it ends on ' + ends[ei].d.raw + ' ("' + snip(W, ends[ei].idx) + '"). ' + terms[ti].years + ' years from ' + starts[si].d.raw + ' runs to about ' + expStr + ', not ' + ends[ei].d.raw + '. Which figure governs is for the record, not the engine.',
              location: onePage ? 'Page ' + (b + 1) : 'Pages ' + (b + 1) + '-' + (b + 2) });
          }
        }
      }
    }
    return findings;
  },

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

  // D10-D15: Financial detectors
  // D10 (VAT format) was removed: its regex only matched numbers already in
  // the valid form, so the "invalid" branch was unreachable, and the claimed
  // checksum does not exist for SA VAT numbers. A check that cannot fail is
  // not a check. CT19 remains in the taxonomy for signed rule packages.

  D11_DETECT_REGISTRATION_FAKE: function(textBlocks) {
    var findings = [];
    // A "registration number" is only what the document LABELS as one. The old
    // detector matched any bare 14-digit run and flagged it "fake" merely
    // because it recurred -- but a bank-statement reference (a Capitec client
    // code is 14 digits) is not a registration number, and a genuine company
    // registration number is SUPPOSED to recur across a document. Now: read the
    // token sitting after an explicit registration cue, and flag it only when it
    // is NOT a valid SA registration format. A number with no "registration"
    // label (the bank reference) never fires; a valid one that recurs never
    // fires. Each malformed value is reported once, anchored to its pages.
    var cueRe = /(?:company\s+)?registration\s+(?:number|no\.?|nr\.?)|reg(?:istration)?\.?\s*(?:number|no\.?|nr\.?)|enterprise\s+(?:number|no\.?|nr\.?)|CIPC/gi;
    // Every SA form: YYYY/NNNNNN/NN (companies), CKYYYY/NNNNNN/NN (close
    // corporations, e.g. CK2000/071982/23 — the old pattern wanted two digits
    // after CK and called a valid CC number fake on the annexure EB run), plus
    // the compact CK forms.
    // CK YY/NNNNN/NN is the classic close-corporation form ("CK 91/25755/23").
    // K + YYYY + NNNNNN (optionally + NN, with or without slashes) is the form
    // the CIPC portal itself prints an enterprise number in: "CIPC portal
    // screenshots for Sanarth Fuels (K2016392549)" is enterprise number
    // 2016/392549/07 and was sealed as "not a valid SA registration format"
    // (evidence-bundle-7-docs, 5 October 2026).
    var SA_REG = /^(?:\d{4}\/\d{6}\/\d{2}|CK\d{4}\/\d{6}\/\d{2}|CK\d{2}\/\d{5,6}\/\d{2}|CK\d{2}\/\d{5,6}|CK\d{7}|K(?:19|20)\d{2}\/?\d{6}(?:\/?\d{2})?)$/;
    // One digit off the SA form (a middle group of 5 or 7): a typing or OCR
    // slip is far likelier than a forgery — reported as a check, never as fake.
    var NEAR_SA_REG = /^\d{4}\/\d{5,7}\/\d{2}$/;
    // A VAT number (10 digits, leading 4) is not a company registration; the
    // cue
    // "VAT REGISTRATION NUMBER" is not a company registration label.
    var VAT_SHAPE = /^4\d{9}$/;
    // A 13-digit value led by a plausible YYMMDD is a natural person's identity
    // number (a complainant on a CPA form gave one under "registration number").
    var idShaped = function (v) {
      if (!/^\d{12,13}$/.test(v)) return false;
      var mm = +v.slice(2, 4), dd = +v.slice(4, 6);
      return mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31;
    };
    // A registration issued by a FOREIGN registry is not supposed to match the
    // SA format. On the Greensky run a RAKEZ (Ras Al Khaimah free-zone) licence
    // number was reported "Registration Number Fake" at severity 4 because it
    // failed the CIPC pattern — a false accusation manufactured out of a
    // format mismatch. When the text around the cue names a foreign registry,
    // the finding downgrades to a verification note against THAT registry.
    var FOREIGN_REG_RE = /\brakez\b|ras\s+al\s+khaimah|free\s*zone|fz-?llc|\bfze\b|\bfzco\b|\buae\b|united arab emirates|dubai|abu dhabi|sharjah|ajman|\bdifc\b|\badgm\b|\bjafza\b|\bdmcc\b|companies house|\bein\b|delaware/i;
    // Every clean SA registration number printed anywhere in the bundle, by its
    // digits. A malformed token within two edits of one of them (a slash read
    // as "1", a dropped slash, one digit misread) is an OCR reading of a known
    // number, not a false number: the evidence-bundle-4 run sealed
    // "20121226353/07" beside the clean "2012/226353/07" on another page.
    // Clean numbers are harvested from native-text pages first (an OCR page's
    // own misread can pass the format); only a bundle with no text page falls
    // back to every page. The nearest twin wins, not the first in page order.
    var cleanRegs = {}, cleanRegsAll = {};
    var cleanRe = /\b(?:CK)?\d{4}\/\d{6}\/\d{2}\b|\bCK\s?\d{2}\/\d{5}\/\d{2}\b/g;
    // A CK YY/NNNNN/NN number's twin is its long form 19YY/0NNNNN/NN, so an
    // OCR reading "1991 1 G25755/" of "CK 91/25755/23" is repaired too.
    var regDigits = function (v) {
      var ck = /^CK\s?(\d{2})\/(\d{5})\/(\d{2})$/.exec(v);
      return ck ? ['19' + ck[1] + '0' + ck[2] + ck[3], v.replace(/\D/g, '')] : [v.replace(/\D/g, '')];
    };
    for (var ci = 0; ci < textBlocks.length; ci++) {
      var cmm, isOcrBlock = /^\s*\[OCR\]/.test(textBlocks[ci] || ''); cleanRe.lastIndex = 0;
      while ((cmm = cleanRe.exec(textBlocks[ci] || '')) !== null) {
        var rds = regDigits(cmm[0]);
        for (var rd = 0; rd < rds.length; rd++) { cleanRegsAll[rds[rd]] = cmm[0]; if (!isOcrBlock) cleanRegs[rds[rd]] = cmm[0]; }
      }
    }
    if (!Object.keys(cleanRegs).length) cleanRegs = cleanRegsAll;
    var cleanDigits = Object.keys(cleanRegs);
    // A short garbled token ("G25755/", "025755") is compared through every
    // digit in the 40-character window after the cue ("1991 1 G25755/" reads
    // 1991125755), and a reading OCR cut short is matched against the twin's
    // leading digits.
    var ocrVariantOf = function (v, win) {
      var d = String(v).replace(/\D/g, '');
      var wd = String(win || '').replace(/\D/g, '');
      if (d.length < 10 && wd.length >= 8) d = wd;
      if (d.length < 8 || d.length > 15) return null;
      var best = null, bestDist = 3;
      for (var k = 0; k < cleanDigits.length; k++) {
        var full = cleanDigits[k], dist = 3;
        if (Math.abs(full.length - d.length) <= 2) dist = full === d ? 0 : voEditDistance(full, d);
        // A reading OCR cut short is matched against the twin's leading digits.
        if (full.length > d.length) { var head = full.slice(0, d.length); var hd = head === d ? 0 : voEditDistance(head, d); if (hd < dist) dist = hd; }
        if (dist < bestDist) { bestDist = dist; best = cleanRegs[full]; }
      }
      return best;
    };
    // "ID/Registration number" on a complaint form is one field for either
    // number; a value that starts with a plausible date of birth is the
    // person's identity number (OCR may have dropped a digit or two).
    var idShapedLoose = function (v) {
      var d = String(v).replace(/\D/g, '');
      if (d.length < 10 || d.length > 13) return false;
      var mm = +d.slice(2, 4), dd = +d.slice(4, 6);
      return mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31;
    };
    var bad = {}, repaired = [], unreadable = [];
    for (var i = 0; i < textBlocks.length; i++) {
      var block = textBlocks[i] || '';
      var ocrPage = /^\s*\[OCR\]/.test(block);
      cueRe.lastIndex = 0;
      var cm;
      while ((cm = cueRe.exec(block)) !== null) {
        var before = block.slice(Math.max(0, cm.index - 12), cm.index);
        if (/\bvat\s*$/i.test(before)) continue; // "VAT REGISTRATION NUMBER": a VAT number, not a company registration
        var idField = /\b(?:id|identity(?:\s+number)?)\s*(?:\/|or|\|)\s*$/i.test(before);
        var afterCue = block.slice(cm.index + cm[0].length, cm.index + cm[0].length + 40);
        // "Registration number of complainant" is a person's field: a natural
        // person's number there is an identity number (Combine 06 April 2026,
        // p. 400, where OCR had dropped the form's "ID/").
        if (!idField && /^\s*[:.]?\s*of\s+(?:the\s+)?(?:complainant|applicant|respondent|deponent|member|director|person|individual|claimant)\b/i.test(afterCue)) idField = true;
        // The number must START within 40 characters of the cue but may run
        // past that window: "CIPC company-history search on 2002/059909/23"
        // was cut to "2002/059909/2" by a fixed 40-character slice and then
        // called "not a valid SA registration format" (13 September 2026).
        var after = block.slice(cm.index + cm[0].length, cm.index + cm[0].length + 40);
        if (voLooksGarbled(after)) continue; // unreadable OCR around the cue: nothing to validate
        var afterFull = block.slice(cm.index + cm[0].length, cm.index + cm[0].length + 70);
        // "CK 91/25755/23" is written with a space after the prefix.
        // PDF table extraction may print "2016 / 392549 / 07" or an identity
        // number as "510209 5091 004". Read the whole spaced token before
        // validating it; never truncate it to its first digit run.
        // Normalise internal OCR whitespace in valid SA registration numbers
        // (e.g. "19 11/001154/07" -> "1911/001154/07") before validating.
        var spacedSaReg = afterFull.match(/\b(?:(?:19|20)\s*\d\s*\d\s*\/\s*(?:\d\s*){6}\/\s*\d\s*\d|CK\s*(?:\d\s*){2,4}\/\s*(?:\d\s*){5,6}\/\s*\d\s*\d)\b/i);
        if (spacedSaReg && spacedSaReg.index < 40 && SA_REG.test(spacedSaReg[0].replace(/\s+/g, ''))) continue;
        var tok = afterFull.match(/\b[A-Z]{0,2}\s?\d(?:\d|\s*\/\s*){5,35}/);
        // More than two slashes means the broad malformed-token reader has
        // consumed a neighbouring reference; retain only the registration.
        if (tok && (tok[0].match(/\//g) || []).length > 2) {
          tok = afterFull.match(/\b[A-Z]{0,2}\s?\d+(?:\s*\/\s*\d+){0,2}/);
        }
        var spacedIdentity = afterFull.match(/\d[\d ]{9,16}\d/);
        if (tok && spacedIdentity && spacedIdentity.index === tok.index + tok[0].search(/\d/) &&
            tok[0].indexOf('/') === -1 && spacedIdentity[0].replace(/\D/g, '').length >= 12) tok = spacedIdentity;
        if (!tok || tok.index >= 40) continue;
        // A bare "CIPC" names the registry, not a number: the number must sit
        // right after it ("CIPC: 2016/392549/07"). Forty characters on, the
        // first digits are whatever the sentence goes on to say — a document's
        // seal id ("Cipc compilation (VO35E910616402, 31 pp") or a search date
        // ("CIPC Search 20260907"), both sealed as false registration numbers
        // in the evidence-bundle-7-docs index (5 October 2026).
        // A "number" word between them still names the number ("listed with
        // CIPC under the number 2016/39254/07").
        if (/^cipc$/i.test(cm[0]) && tok.index > 12 && !/\b(?:number|no\.?|nr\.?)\s*[:#]?\s*$/i.test(afterFull.slice(0, tok.index))) continue;
        var val = tok[0].replace(/\s+/g, '');
        if (SA_REG.test(val)) continue; // a valid registration format is not "fake" (and the street number after it is not part of it)
        // A token inside a Verum Omnis seal id (VO-XXXXXXXXXXXX, with or
        // without the dash) is a seal, not a registration number.
        var tokAt = cm.index + cm[0].length + tok.index;
        if (/VO-?[0-9A-F]{0,12}$/i.test(block.slice(Math.max(0, tokAt - 14), tokAt)) && /^[0-9A-F]/i.test(block.charAt(tokAt))) continue;
        // An eight-digit date (YYYYMMDD) after a bare "CIPC", or beside a
        // "search" or "date" word, is a date stamp, not a registration. Under a
        // registration label ("Registration No: 19991231") it is still checked.
        var ymd = /^(19|20)\d{2}(\d{2})(\d{2})$/.exec(val);
        if (ymd && +ymd[2] >= 1 && +ymd[2] <= 12 && +ymd[3] >= 1 && +ymd[3] <= 31 &&
            (/^cipc$/i.test(cm[0]) || /\b(?:search(?:ed)?|dated?)\b[^.;]{0,12}$/i.test(block.slice(Math.max(0, tokAt - 24), tokAt)))) continue;
        // An identity number typed with spaces ("510209 5091 08") reads as a
        // shorter digit run: take the spaced digits only when the first run is
        // digits alone and the spaced form is identity-length.
        if (/^\d+$/.test(val)) {
          var sp = after.match(/(\d[\d ]{9,16}\d)/);
          if (sp) {
            var spv = sp[1].replace(/\s+/g, '');
            if (spv.length >= 12 && spv.length <= 13 && spv.indexOf(val) === 0) val = spv;
            else if (idField && spv.indexOf(val) === 0 && idShapedLoose(spv)) val = spv; // an identity number OCR cut short
          }
        }
        var context = block.slice(Math.max(0, cm.index - 300), cm.index + cm[0].length + 300);
        if (VAT_SHAPE.test(val) && /\bvat\b/i.test(context)) continue; // a VAT number under a registration cue on a page that names VAT
        // On an OCR page the characters are the recogniser's guess: a token
        // within two edits of a clean number is a reading of it, and any other
        // malformed token is unreadable — a note naming the page, never a
        // finding (founder direction 14). On a native-text page the record
        // printed exactly these characters: "1911/0001154/07" beside
        // "1911/001154/07" in the same pleading is a one-digit discrepancy
        // the Low check below reports as before.
        // Under an "ID/Registration" cue a date-of-birth-shaped value is the
        // person's identity number and is never "repaired" into a company
        // number; under a plain registration cue a 12-digit run within two
        // edits of a clean company number is that number with its slashes
        // dropped (2002/059909/23 read as 200205930923), twin first.
        var isIdField = idField && (idShaped(val) || idShapedLoose(val));
        if (ocrPage && !isIdField) {
          var cleanTwin = ocrVariantOf(val, after);
          if (cleanTwin) { var rep1 = val + ' (p.' + (i + 1) + ') reads as ' + cleanTwin; if (repaired.indexOf(rep1) === -1) repaired.push(rep1); continue; }
          if (!idShaped(val) && !FOREIGN_REG_RE.test(context)) {
            var unr = '"' + block.substring(cm.index, cm.index + cm[0].length + tok.index + tok[0].length).replace(/\s+/g, ' ').trim() + '" (p.' + (i + 1) + ')';
            if (unreadable.indexOf(unr) === -1) unreadable.push(unr);
            continue;
          }
        }
        // A person's field and a company's field are kept apart: one person's
        // number in a complainant's field never silences the same number
        // printed under a company's registration label elsewhere.
        var bkey = isIdField ? val + '|id' : val;
        if (!bad[bkey]) {
          var quote = block.substring(cm.index, cm.index + cm[0].length + tok.index + tok[0].length).replace(/\s+/g, ' ').trim();
          bad[bkey] = { pages: [], quote: quote, foreign: false, near: NEAR_SA_REG.test(val), idShaped: idShaped(val) || isIdField, idField: isIdField, digits: val.replace(/\D/g, '') };
        }
        if (FOREIGN_REG_RE.test(context)) bad[bkey].foreign = true;
        if (bad[bkey].pages.indexOf(i + 1) === -1) bad[bkey].pages.push(i + 1);
      }
    }
    if (repaired.length) {
      findings.push({ type: 'CT20', severity: 0, contextOnly: true,
        evidence: 'Registration numbers read by OCR as variants of a number printed cleanly elsewhere in the bundle, not reported as findings: ' + repaired.slice(0, 8).join('; ') + (repaired.length > 8 ? ' and ' + (repaired.length - 8) + ' more' : ''),
        location: 'Multiple pages' });
    }
    if (unreadable.length) {
      findings.push({ type: 'CT20', severity: 0, contextOnly: true,
        evidence: 'Registration numbers on OCR-recovered pages that could not be read reliably, not reported as findings until a person has read the page image: ' + unreadable.slice(0, 8).join('; ') + (unreadable.length > 8 ? ' and ' + (unreadable.length - 8) + ' more' : ''),
        location: 'Multiple pages' });
    }
    // B3 (closed by Brief R, R1): a token whose digits exactly match a
    // registration printed in valid SA format elsewhere in the bundle is that
    // number with its punctuation dropped or shifted ("200205990923" beside
    // "2002/059909/23"). The formats differ; the number does not. That is a
    // printing variant, not a false registration — a note, never a finding.
    var cleanDigitMap = {};
    for (var cd = 0; cd < cleanDigits.length; cd++) cleanDigitMap[cleanDigits[cd]] = true;
    var punctTwin = [];
    for (var v in bad) {
      if (!Object.prototype.hasOwnProperty.call(bad, v)) continue;
      var bd = bad[v].digits || '';
      if (bd.length >= 10 && bd.length <= 15 && cleanDigitMap[bd]) {
        punctTwin.push(bad[v].quote + ' (p.' + bad[v].pages.join(', ') + ')');
        delete bad[v];
      }
    }
    if (punctTwin.length) {
      findings.push({ type: 'CT20', severity: 0, contextOnly: true,
        evidence: 'Registration numbers printed without the SA punctuation whose digits exactly match a valid registration printed elsewhere in the bundle — the same number, not reported as findings: ' + punctTwin.slice(0, 8).join('; ') + (punctTwin.length > 8 ? ' and ' + (punctTwin.length - 8) + ' more' : ''),
        location: 'Multiple pages' });
    }
    for (var v in bad) {
      if (!Object.prototype.hasOwnProperty.call(bad, v)) continue;
      if (bad[v].foreign) {
        findings.push({ type: 'CT20', severity: 2,
          evidence: 'A registration number does not match the SA (CIPC) format, and the surrounding text names a foreign registry (e.g. RAKEZ/UAE) — verify it against that registry, not the SA format: "' + bad[v].quote + '"',
          location: 'Page ' + bad[v].pages.join(', ') });
      } else if (bad[v].idField) {
        // An identity number in a person's ID/registration field is what the
        // field asks for: an engine note, never a finding (it once counted as
        // a Low finding; Combine 06 April 2026 printed two, pp. 400 and 425,
        // for one person's number).
        findings.push({ type: 'CT20', severity: 0, contextOnly: true,
          evidence: 'An identity number in a person\'s ID/registration field is that person\'s identity number, not a company registration; not a finding: "' + bad[v].quote + '"',
          location: 'Page ' + bad[v].pages.join(', ') });
      } else if (bad[v].idShaped) {
        // A sole proprietor's identity number under a registration label is a
        // drafting/field-classification anomaly, not a "fake registration"
        // contradiction. Preserve it as a verification note only.
        findings.push({ type: 'CT20', severity: 0, contextOnly: true,
          evidence: 'A natural person\'s identity number appears under a registration label; this is a field/labelling anomaly to verify, not a fake-company-registration finding: "' + bad[v].quote + '"',
          location: 'Page ' + bad[v].pages.join(', ') });
      } else if (bad[v].near) {
        findings.push({ type: 'CT20', severity: 2,
          evidence: 'A number labelled as a registration is one digit off the SA (CIPC) format YYYY/NNNNNN/NN — a typing or OCR slip is likelier than a false number; verify against the CIPC record: "' + bad[v].quote + '"',
          location: 'Page ' + bad[v].pages.join(', ') });
      } else {
        findings.push({ type: 'CT20', severity: 4,
          evidence: 'A number labelled as a registration is not a valid SA registration format (expected YYYY/NNNNNN/NN or CK…): "' + bad[v].quote + '"',
          location: 'Page ' + bad[v].pages.join(', ') });
      }
    }
    return findings;
  },

  D12_DETECT_BANK_DETAIL_MISMATCH: function(textBlocks) {
    var findings = [];
    // Only treat a 9-12 digit number as a bank account when it sits next to
    // banking context ("account", "a/c", "acc no", "bank", "branch", "iban").
    // The old detector matched ANY 8+ digit run, so in a legal bundle it read
    // dates (11122018 = 11/12/2018), concatenated years (20162017), reference
    // and case numbers as "account numbers" and cried mismatch. False positives
    // like that on a HIGH finding destroy the report's credibility.
    // The floor is 9 digits: SA account numbers run 9-11 digits, and OCR of a
    // scanned bundle sheds digits — a confirmed run counted the 8-digit OCR
    // fragment "40821030" as a fourth account beside three real 10-digit ones,
    // inflating the mismatch. An 8-digit run near banking context is far more
    // likely a truncated read of a real account than a distinct account.
    var CONTEXT = /(account|acc\.?\s*no|a\/c|bank|branch|iban|swift)/i;
    // Reject values that are really dates or year-runs.
    function looksLikeDateOrYears(n) {
      if (/^(19|20)\d{2}(19|20)\d{2}$/.test(n)) return true;      // 20162017
      if (/^\d{2}\d{2}(19|20)\d{2}$/.test(n)) {                    // DDMMYYYY / MMDDYYYY
        var dd = +n.slice(0,2), mm = +n.slice(2,4);
        if (dd >= 1 && dd <= 31 && mm >= 1 && mm <= 12) return true;
        if (mm >= 1 && mm <= 31 && dd >= 1 && dd <= 12) return true;
      }
      if (/^(19|20)\d{2}\d{2}\d{2}$/.test(n)) {                    // YYYYMMDD
        var m2 = +n.slice(4,6), d2 = +n.slice(6,8);
        if (m2 >= 1 && m2 <= 12 && d2 >= 1 && d2 <= 31) return true;
      }
      return false;
    }
    // The jurisdictional length assumption lives in these two constants only
    // (SA accounts run 9-11 digits; 12 is headroom for other formats). Adjust
    // here — the matching regex is built from them.
    var VO_ACCOUNT_MIN_DIGITS = 9, VO_ACCOUNT_MAX_DIGITS = 12;
    var numRe = new RegExp('\\b\\d{' + VO_ACCOUNT_MIN_DIGITS + ',' + VO_ACCOUNT_MAX_DIGITS + '}\\b', 'g');
    // Whose account? A bundle that names several parties carries several
    // accounts, and that is not a mismatch: the annexure EB run counted the
    // franchisor's, the landlord's and the operator's own accounts as "4
    // different bank account numbers" at HIGH. The holder is the nearest
    // preceding capitalised name (2-5 words, company suffixes allowed) or a
    // "holder / beneficiary / in the name of" cue. Two accounts conflict only
    // when the record attributes both to the SAME party, or when a holder is
    // not visible and the accounts sit in the same payment instruction (same
    // page, or both beside "pay / deposit / transfer / banking details" — the
    // changed-bank-details redirection that the detector exists to catch).
    var PAY_CTX = /\b(?:pay(?:ment|able)?|deposit|transfer|remit|eft|banking details|bank details|use (?:the )?account|new account)\b/i;
    var BANK_NAME = /\b(?:bank|fnb|absa|nedbank|capitec|investec|standard|branch|swift|iban|first national|tyme|discovery)\b/i;
    var LABEL_WORDS = /\b(?:account|number|no|holder|name|branch|code|details|banking|swift|iban|reference|type|sort|beneficiary|payee|invoice|statement|rental|total|amount|date|page|january|february|march|april|may|june|july|august|september|october|november|december)\b/i;
    var ADDRESS_RE = /\b(?:road|street|str|avenue|ave|drive|lane|crescent|close|place|boulevard|highway|suite|floor|building|box)\b/i;
    // The same party spelt two ways is one party: case, punctuation, company
    // suffixes and honorifics are not identity.
    function normHolder(s) {
      var n = String(s || '').toLowerCase().replace(/\(pty\)|\bpty\b|\bltd\b|\bcc\b|\binc\b|\bt\/a\b|\bmr\b|\bmrs\b|\bms\b|\bdr\b/g, ' ').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
      return n || null;
    }
    function holderBefore(text, idx) {
      var pre = text.slice(Math.max(0, idx - 220), idx);
      var cue = /\b(?:account\s+holder|account\s+name|holder|beneficiary|in\s+the\s+name\s+of|payee)\b\s*[:\-]?\s*([^\n:;,|]{2,60})/i.exec(pre);
      if (cue) { var c = normHolder(cue[1]); if (c && !LABEL_WORDS.test(c) && !BANK_NAME.test(c)) return c; }
      // "payable to the Franchisor", "paid into the account of ABC (Pty) Ltd": the payee is the party.
      // Names stop at a full stop: "the Lessor. Banking details" is "Lessor".
      var roleRe = /\b(?:payable|paid|pay|remit(?:ted)?|transfer(?:red)?|deposit(?:ed)?)\s+(?:in\s+full\s+)?(?:to|into)\s+(?:the\s+)?(?:account\s+of\s+(?:the\s+)?)?([A-Z][A-Za-z&'-]*(?:\s+(?:[A-Z][A-Za-z&'-]*|\(Pty\)|Ltd|CC|Inc))*)/g, rm, roleLast = null;
      while ((rm = roleRe.exec(pre)) !== null) { if (!BANK_NAME.test(rm[1]) && !LABEL_WORDS.test(rm[1])) roleLast = rm[1]; }
      if (roleLast) { var rc = normHolder(roleLast); if (rc) return rc; }
      // The nearest capitalised name that is not the bank, a field label or an
      // address; candidates never cross a line, colon, pipe or semicolon.
      var segs = pre.split(/[\n:|;]/), last = null;
      var nameRe = /\b([A-Z][A-Za-z&'-]+(?:\s+(?:[A-Z][A-Za-z&'-]+|\(Pty\)|Ltd|CC|Inc|t\/a)){1,4})\b/g;
      for (var sg = 0; sg < segs.length; sg++) {
        var m; nameRe.lastIndex = 0;
        while ((m = nameRe.exec(segs[sg])) !== null) {
          if (BANK_NAME.test(m[1]) || LABEL_WORDS.test(m[1]) || ADDRESS_RE.test(m[1])) continue;
          last = m[1];
        }
      }
      return last ? normHolder(last) : null;
    }
    // "Kindly note our new banking details": the redirection letter itself.
    var CHANGE_CUE = /\b(?:new|changed|updated|amended|revised)\s+(?:bank(?:ing)?\s+details|account(?:\s+number)?)|with\s+immediate\s+effect|please\s+(?:now\s+)?use|no\s+longer\s+use|instead\s+of\s+the\s+(?:previous|old)/i;
    // A telephone number is not an account: "Mobile +27 638230461", "Tel:
    // 011 636 9112", "Cell 0824583886". The cue, or a country code, sits
    // right before the digits.
    var PHONE_CUE = /(?:\b(?:tel|telephone|mobile|mob|cell|cellphone|phone|fax|whatsapp|contact)\b\.?\s*(?:no\.?|number|#)?\s*[:.\-]?\s*|\+\s?\d{1,3}\s*(?:\(0\))?\s*)$/i;
    var entries = [];
    for (var i = 0; i < textBlocks.length; i++) {
      var text = textBlocks[i], match;
      while ((match = numRe.exec(text)) !== null) {
        var n = match[0];
        if (looksLikeDateOrYears(n)) continue;
        // Part of a longer reference, not a number of its own: "Case Ref:
        // 2026-1099145183" (a bank's case number) was counted as an account.
        var pre1 = text.slice(Math.max(0, match.index - 2), match.index);
        var post1 = text.slice(match.index + n.length, match.index + n.length + 2);
        if (/[A-Za-z0-9][\-\/.]$/.test(pre1) || /^[\-\/][A-Za-z0-9]/.test(post1)) continue;
        if (PHONE_CUE.test(text.slice(Math.max(0, match.index - 24), match.index))) continue;
        // require a banking keyword within 40 chars before the number
        var windowStart = Math.max(0, match.index - 40);
        if (!CONTEXT.test(text.slice(windowStart, match.index))) continue;
        if (entries.some(function (e) { return e.n === n; })) continue;
        entries.push({ n: n, page: i + 1, holder: holderBefore(text, match.index),
          pay: PAY_CTX.test(text.slice(Math.max(0, match.index - 80), match.index + 40)),
          change: CHANGE_CUE.test(text.slice(Math.max(0, match.index - 240), match.index + 60)) });
      }
    }
    // Unknown holders: the accounts must at least sit in the same document
    // (the bundle's own page numbering; a bundle without boundaries is one).
    var segs = voDetectDocuments(textBlocks) || [];
    var docOf = function (page) {
      for (var d = 0; d < segs.length; d++) if (page >= segs[d].start && page <= segs[d].end) return d;
      return -1;
    };
    var conflict = [], pages = [], holderNamed = null;
    for (var a = 0; a < entries.length; a++) {
      for (var b = a + 1; b < entries.length; b++) {
        var ea = entries[a], eb = entries[b], qualifies = false;
        if (ea.change || eb.change) qualifies = true; // a changed-details instruction is the very thing to report
        else if (ea.holder && eb.holder) qualifies = (ea.holder === eb.holder);
        else qualifies = (ea.page === eb.page) || (ea.pay && eb.pay) || (segs.length === 0) || (docOf(ea.page) === docOf(eb.page) && docOf(ea.page) !== -1);
        if (!qualifies) continue;
        if (conflict.indexOf(ea.n) === -1) conflict.push(ea.n);
        if (conflict.indexOf(eb.n) === -1) conflict.push(eb.n);
        if (pages.indexOf(ea.page) === -1) pages.push(ea.page);
        if (pages.indexOf(eb.page) === -1) pages.push(eb.page);
        if (ea.holder && ea.holder === eb.holder) holderNamed = ea.holder;
      }
    }
    if (conflict.length >= 2) {
      pages.sort(function (x, y) { return x - y; });
      // Every number counted is listed: "4 different … : a, b, c" named four
      // and printed three on the evidence-bundle-2-docs run.
      var listed = conflict.slice(0, 6).join(', ') + (conflict.length > 6 ? ' and ' + (conflict.length - 6) + ' more' : '');
      findings.push({ type: 'CT18', severity: 4,
        evidence: conflict.length + ' different bank account numbers found near banking references' +
          (holderNamed ? ' for the same party (' + holderNamed.replace(/\b[a-z]/g, function (c) { return c.toUpperCase(); }) + ')' : ' in the same payment context') +
          ': ' + listed + ' — confirm which account the record authorises',
        location: 'Page ' + pages.join(', ') });
    }
    return findings;
  },

  // An invoice's arithmetic is checked on ONE page at a time (the first
  // subtotal, VAT and total anywhere in a 651-page bundle were being combined
  // across pages), and only when the figures could be an invoice at all: a
  // VAT line between zero and a quarter of the subtotal, a total between half
  // and twice it. "subtotal R1161950, VAT R1, total R1.08" is an OCR reading
  // of a scanned invoice, not a finding; it is noted for a person to read the
  // page image.
  D13_DETECT_CALCULATION_ERROR: function(textBlocks) {
    var findings = [];
    // A labelled amount: the label, an optional rate written before the
    // amount ("VAT 15% R150.00", "VAT (@15%) R150.00"), an optional colon, an
    // optional currency sign and the figure. Figures are read as this
    // country's documents print them: thousands grouped by spaces or commas,
    // decimals after a point or a comma ("R 1 161 950,00", "R1,336,242.50").
    // A figure followed by "%" is a rate, never an amount; "Tax Invoice No.
    // 1234" carries no amount at all.
    var calcRe = /\b(sub-?\s?total|total|vat|tax)\b\s*(?:\(?\s*@?\s*1[45](?:[.,]5)?\s*%\s*\)?\s*)?[:=]?\s*(?:\(?\s*@?\s*1[45](?:[.,]5)?\s*%\s*\)?\s*)?[R$€£]?\s*(\d{1,3}(?:[  ,.]\d{3})+(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?)(?!\s*%|\d)/gi;
    // A discount, delivery or credit line between the subtotal and the VAT
    // or total changes the sum and the VAT base; the page is then not checked.
    var betweenRe = /\b(?:discount|delivery|shipping|less|credit|deposit|rounding|freight|handling)\b/i;
    function parseAmount(tok) {
      var t = String(tok).replace(/[\s ]/g, '');
      var m = /^(.*?)([.,])(\d{1,2})$/.exec(t);
      var whole = (m ? m[1] : t).replace(/[.,]/g, '');
      return parseFloat(whole + (m ? '.' + m[3] : ''));
    }
    for (var i = 0; i < textBlocks.length; i++) {
      var text = String(textBlocks[i] || '');
      var ocrPage = /^\s*\[OCR\]/.test(text);
      var amounts = [], match;
      calcRe.lastIndex = 0;
      while ((match = calcRe.exec(text)) !== null) {
        var val = parseAmount(match[2]);
        if (!isNaN(val)) amounts.push({ label: match[1].toLowerCase().replace(/[-\s]/g, ''), value: val, index: match.index });
      }
      var subtotal = amounts.find(function(a){return a.label==='subtotal';});
      var vat = amounts.find(function(a){return a.label==='vat'||a.label==='tax';});
      var total = amounts.find(function(a){return a.label==='total';});
      if (!subtotal || !vat || !(subtotal.value > 0)) continue;
      // Figures that could not be an invoice are a parse of the wrong figure
      // far more often than an invoice: a VAT line that is neither zero
      // (zero-rated) nor within a tenth to a quarter of the subtotal, or a
      // total outside half to twice the subtotal. A note names the page and
      // the figures; it claims OCR damage only on an OCR-recovered page.
      var vatPlausible = vat.value === 0 || (vat.value >= subtotal.value * 0.10 && vat.value <= subtotal.value * 0.25);
      var totalPlausible = !total || (total.value >= subtotal.value * 0.5 && total.value <= subtotal.value * 2);
      if (!vatPlausible || !totalPlausible) {
        findings.push({ type: 'CT22', severity: 0, contextOnly: true,
          evidence: 'Figures ' + (ocrPage ? 'recognised ' : '') + 'on page ' + (i + 1) + ' do not read as one invoice (subtotal R' + subtotal.value + ', VAT R' + vat.value + (total ? ', total R' + total.value : '') + '): read the page' + (ocrPage ? ' image' : '') + ' before relying on any of them',
          location: 'Page ' + (i + 1) });
        continue;
      }
      var lo = Math.min(subtotal.index, vat.index, total ? total.index : subtotal.index);
      var hi = Math.max(subtotal.index, vat.index, total ? total.index : subtotal.index);
      if (betweenRe.test(text.slice(lo, hi))) continue;
      // The standard rate is 15 per cent since 1 April 2018 and was 14 per cent
      // before it; a zero VAT line is zero-rated. The printed words carry no
      // percentage (PD1), only the two computed amounts.
      var tol = subtotal.value * 0.005;  // 0.5% tolerance
      if (vat.value !== 0 && Math.abs(vat.value - subtotal.value * 0.15) > tol && Math.abs(vat.value - subtotal.value * 0.14) > tol) {
        findings.push({ type: 'CT22', severity: 4,
          evidence: 'VAT mismatch: calculated R' + (subtotal.value * 0.15).toFixed(2) + ' at the standard rate (R' + (subtotal.value * 0.14).toFixed(2) + ' at the rate in force before April 2018) but stated R' + vat.value.toFixed(2),
          location: 'Page ' + (i + 1) });
      }
      if (total) {
        var expectedTotal = subtotal.value + vat.value;
        if (Math.abs(total.value - expectedTotal) > 0.01) {
          findings.push({ type: 'CT15', severity: 5,
            evidence: 'Total mismatch: ' + subtotal.label + '(R' + subtotal.value + ') + ' + vat.label + '(R' + vat.value + ') = R' + expectedTotal + ' but stated R' + total.value,
            location: 'Page ' + (i + 1) });
        }
      }
    }
    return findings;
  },

  D14_DETECT_AMOUNT_ROUNDING_ANOMALY: function(textBlocks) {
    var findings = [];
    // Suspiciously round amounts may indicate fabrication
    var amountRe = /[R$€£]\s*([\d,]+(?:\.\d{2})?)/g;
    var roundAmounts = 0, totalAmounts = 0;
    for (var i = 0; i < textBlocks.length; i++) {
      var match;
      while ((match = amountRe.exec(textBlocks[i])) !== null) {
        var val = parseFloat(match[1].replace(/,/g, ''));
        if (val > 1000 && val % 1000 === 0) roundAmounts++;
        if (val > 100) totalAmounts++;
      }
    }
    if (totalAmounts >= 3 && roundAmounts / totalAmounts > 0.7) {
      findings.push({ type: 'CT15', severity: 2,
        evidence: roundAmounts + ' of ' + totalAmounts + ' amounts are suspiciously round (multiples of 1000)',
        location: 'Financial sections' });
    }
    return findings;
  },

  // D15-D20: Document integrity detectors
  D15_DETECT_METADATA_FRAUD: function(pdfDoc) {
    var findings = [];
    try {
      var producer = (pdfDoc.getProducer() || '').toLowerCase();
      var creator = (pdfDoc.getCreator() || '').toLowerCase();
      var creationDate = pdfDoc.getCreationDate();
      var modDate = pdfDoc.getModificationDate();
      var suspiciousTools = ['photoshop','gimp','pixelmator','affinity','canva','paint','illustrator'];
      for (var i = 0; i < suspiciousTools.length; i++) {
        if (producer.indexOf(suspiciousTools[i]) !== -1 || creator.indexOf(suspiciousTools[i]) !== -1) {
          findings.push({ type: 'CT24', severity: 4,
            evidence: 'Document created/edited with image manipulation tool: ' + suspiciousTools[i],
            location: 'PDF metadata' });
        }
      }
      if (creationDate && modDate && modDate < creationDate) {
        findings.push({ type: 'CT29', severity: 5,
          evidence: 'Modification date (' + modDate + ') before creation date (' + creationDate + ')',
          location: 'PDF metadata' });
      }
    } catch(e) {}
    return findings;
  },

  D16_DETECT_FONT_ANOMALY: function(textBlocks, pdfDoc) {
    var findings = [];
    // Check for font changes mid-document via text characteristics
    var fontMarkers = [];
    for (var i = 0; i < textBlocks.length; i++) {
      // Check for mixed character widths (indicates font mixing)
      var lines = textBlocks[i].split('\n');
      var widths = [];
      for (var j = 0; j < lines.length; j++) {
        if (lines[j].trim()) widths.push(lines[j].length);
      }
      if (widths.length > 1) {
        var avg = widths.reduce(function(a,b){return a+b;},0) / widths.length;
        var variance = widths.reduce(function(a,b){return a+Math.pow(b-avg,2);},0) / widths.length;
        if (variance > 500) {
          fontMarkers.push(i);
        }
      }
    }
    if (fontMarkers.length >= 2) {
      findings.push({ type: 'CT25', severity: 3,
        evidence: 'Font inconsistencies detected on ' + fontMarkers.length + ' pages',
        location: 'Pages ' + fontMarkers.map(function(x){return x+1;}).join(', ') });
    }
    return findings;
  },

  D17_DETECT_FORMAT_ANOMALY: function(textBlocks) {
    var findings = [];
    // Generic page-length variance is NOT a forensic indicator -- title pages,
    // dense pages and sparse pages are all normal, and flagging every one of
    // them produced a "red cross on every page" report. A near-empty page is an
    // examination-coverage limit only: the original image must be read before
    // anyone can say why it is empty. It is never insertion/removal evidence.
    // Content mass, not raw length: seal-footer layers on a re-sealed scan
    // otherwise make an image-only page look like a text page (see voContentMass).
    // A page the engine itself set aside (a prior Verum Omnis report, the
    // analysis template) carries a placeholder, not the page's text: it is
    // neither near-empty nor part of the average. The evidence-bundle-7-docs
    // report would have sealed "35 near-empty pages (9-55) … image-only pages
    // OCR did not capture" over the 35 report pages it had excluded on
    // purpose (the AI review dropped that finding; since 5 October 2026 the
    // AI drops nothing, so the engine must not raise it).
    var setAside = textBlocks.map(function (t) { return /^\s*(?:prior verum omnis report page excluded\.|prior analysis page excluded\.|analysis template boilerplate excluded\.)/.test(String(t || '')); });
    var lensAll = textBlocks.map(function(t){ return voContentMass(t); });
    var lens = lensAll.filter(function (x, k) { return !setAside[k]; });
    var pageOf = []; for (var pk = 0; pk < lensAll.length; pk++) if (!setAside[pk]) pageOf.push(pk);
    if (lens.length >= 4) {
      var avg = lens.reduce(function(a,b){ return a+b; }, 0) / lens.length;
      // Distinct-word mass runs roughly half of raw character length on real
      // prose (repeated words count once), so the old raw-length gate of 300
      // rescales to ~180 here.
      if (avg > 180) {
        var blanks = [];
        for (var i = 0; i < lens.length; i++) {
          if (lens[i] < VO_NEAR_EMPTY_CHARS && lens[i] < avg * 0.1) blanks.push(pageOf[i]);
        }
        // A RUN of near-empty pages (or many of them) commonly marks an
        // image-only / scanned section that OCR could not read. Collapse that
        // case to one honest, low-severity examination limit. An isolated blank
        // is treated the same way: page layout alone cannot establish insertion,
        // removal, alteration or an offence.
        var consecutive = blanks.length > 1 && blanks.every(function (p, k) { return k === 0 || p === blanks[k-1] + 1; });
        if (blanks.length > 3 || consecutive) {
          var span = (blanks[0]+1) + (blanks.length > 1 ? '-' + (blanks[blanks.length-1]+1) : '');
          findings.push({ type: 'CT54', severity: 2,
            evidence: blanks.length + ' near-empty pages (' + span + ') among pages averaging ' + Math.round(avg) + ' chars — pages with no machine-readable text: image-only pages OCR did not capture, or intentional dividers. This is an examination-coverage limit, not evidence of insertion, removal, alteration or any offence. Establish which from the original; re-scan with OCR enabled to read them',
            location: 'Pages ' + span });
        } else {
          for (var b = 0; b < blanks.length; b++) {
            var pi = blanks[b];
            var isolated = (pi > 0 && pi < lensAll.length - 1 && !setAside[pi-1] && !setAside[pi+1] && lensAll[pi-1] >= avg * 0.5 && lensAll[pi+1] >= avg * 0.5);
            findings.push({ type: 'CT54', severity: 2,
              evidence: 'Page ' + (pi+1) + ' is nearly empty (' + lensAll[pi] + ' chars) among pages averaging ' + Math.round(avg) +
                (isolated ? ' — an isolated blank between two full pages. This is an examination-coverage limit, not evidence of insertion or removal; read the original page image' : ' — the page yielded almost no machine-readable text: either an image-only page OCR could not read, or a genuinely blank page. This is an examination-coverage limit, not a defect found in the record. Establish which from the original'),
              location: 'Page ' + (pi+1) });
          }
        }
      }
    }
    return findings;
  },

  D18_DETECT_PAGE_MANIPULATION: function(textBlocks) {
    var findings = [];
    // Check for repeated internal page numbers. A couple of duplicates is worth
    // flagging individually; MANY repeats just means a compiled bundle (each
    // document restarts at page 1), so we collapse those into ONE summary rather
    // than emitting 25 near-identical findings that drown the substantive ones.
    var pageNumRe = /\b(page|p\.?|pg)\s*(\d+)\s*(?:of|\/)\s*(\d+)\b/gi;
    var seenNumbers = {}, repeated = {};
    for (var i = 0; i < textBlocks.length; i++) {
      var match;
      while ((match = pageNumRe.exec(textBlocks[i])) !== null) {
        var num = parseInt(match[2]);
        if (seenNumbers[num] !== undefined && seenNumbers[num] !== i) repeated[num] = true;
        seenNumbers[num] = i;
      }
    }
    var nums = Object.keys(repeated).map(Number).sort(function (a, b) { return a - b; });
    if (nums.length === 0) return findings;
    if (nums.length <= 2) {
      for (var n = 0; n < nums.length; n++) {
        findings.push({ type: 'CT27', severity: 4,
          evidence: 'Page number ' + nums[n] + ' appears on multiple pages (a repeated page number; whether a page was duplicated or inserted is for the investigator)',
          location: 'Multiple pages' });
      }
    } else {
      findings.push({ type: 'CT27', severity: 4,
        evidence: nums.length + ' internal page numbers repeat across the document (' +
          nums.slice(0, 10).join(', ') + (nums.length > 10 ? ', …' : '') +
          ') — typical of a compiled multi-document bundle; check the page order if this is meant to be one document',
        location: 'Whole document' });
    }
    return findings;
  },

  D19_DETECT_EVIDENCE_TAMPERING: function(textBlocks) {
    var findings = [];
    // Only phrases that are themselves an allegation of tampering. "Scanned
    // copy" was dropped: nearly every filed document says it is a scanned
    // copy, so the phrase accused ordinary bundles of severity-5 tampering.
    var tamperingIndicators = [
      'white out','whited out','correction fluid','tippex','tipp-ex',
      'photocopied signature','pasted signature','stamped signature',
      'inserted page','removed page','replaced page','added later'
    ];
    var fullText = textBlocks.join(' ').toLowerCase();
    for (var i = 0; i < tamperingIndicators.length; i++) {
      if (fullText.indexOf(tamperingIndicators[i]) !== -1) {
        findings.push({ type: 'CT41', severity: 5,
          evidence: 'The record contains the tampering indicator "' + tamperingIndicators[i] + '"',
          location: 'Full document' });
      }
    }
    return findings;
  },

  D20_DETECT_DIGITAL_FOOTPRINT_MISMATCH: function(pdfDoc) {
    var findings = [];
    try {
      var producer = pdfDoc.getProducer() || '';
      var creator = pdfDoc.getCreator() || '';
      // If it claims to be scanned but metadata says word processor
      if ((producer.indexOf('Scan') !== -1 || creator.indexOf('Scan') !== -1) &&
          (producer.indexOf('Microsoft') !== -1 || creator.indexOf('Microsoft') !== -1)) {
        findings.push({ type: 'CT42', severity: 4,
          evidence: 'Claims scanned but metadata shows word processor: ' + producer + ' / ' + creator,
          location: 'PDF metadata' });
      }
    } catch(e) {}
    return findings;
  },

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

// ===================== 17 SERIAL PATTERNS =====================
// Multi-step fraud schemes that unfold across a document or document set.
// Each pattern is a sequence of stages that, when detected together,
// indicate a sophisticated fraud operation.

var SERIAL_PATTERNS = {

  SP01_ADVANCE_FEE_FRAUD: {
    name: 'Advance Fee Fraud (419 Scam)',
    stages: [
      { indicator: 'Unsolicited contact', keywords: ['dear beneficiary','dear friend','confidential proposal'] },
      { indicator: 'Large sum promised', keywords: ['million dollars','inheritance','unclaimed funds','compensation'] },
      { indicator: 'Upfront fee requested', keywords: ['processing fee','transfer fee','legal fee','release fee'] },
      { indicator: 'Urgency pressure', keywords: ['urgent','time sensitive','act now','expires'] },
      { indicator: 'Secrecy demanded', keywords: ['confidential','do not disclose','keep secret','private matter'] }
    ],
    severity: 5, category: 'FINANCIAL_FRAUD'
  },

  SP02_GHOST_EMPLOYEE_SCHEME: {
    name: 'Ghost Employee Scheme',
    stages: [
      { indicator: 'Fictitious staff', keywords: ['ghost employee','fictitious employee','phantom worker'] },
      { indicator: 'Payroll manipulation', keywords: ['payroll','salary','wages','direct deposit'] },
      { indicator: 'Identity fabrication', keywords: ['id number','bank account','fake identity'] },
      { indicator: 'Supervisor collusion', keywords: ['approved by','authorized by','manager sign off'] }
    ],
    severity: 5, category: 'PAYROLL_FRAUD'
  },

  SP03_SHELL_COMPANY_FRAUD: {
    name: 'Shell Company Fraud',
    stages: [
      { indicator: 'New entity creation', keywords: ['new company','new registration','recently formed'] },
      { indicator: 'No physical presence', keywords: ['virtual office','mailing address','no premises'] },
      { indicator: 'Round-trip invoicing', keywords: ['invoice','payment','supplier','vendor'] },
      { indicator: 'Beneficial owner hidden', keywords: ['nominee director','trust arrangement','beneficial owner'] }
    ],
    severity: 5, category: 'CORPORATE_FRAUD'
  },

  SP04_INVOICE_FRAUD: {
    name: 'Invoice Fraud',
    stages: [
      { indicator: 'Duplicate invoice', keywords: ['duplicate invoice','copy invoice','reissued'] },
      { indicator: 'Altered details', keywords: ['amended','corrected','revised','updated'] },
      { indicator: 'Bank detail change', keywords: ['new bank details','updated banking','account change'] },
      { indicator: 'Pressure to pay', keywords: ['urgent payment','overdue','final demand','immediate'] }
    ],
    severity: 4, category: 'FINANCIAL_FRAUD'
  },

  SP05_VAT_CAROUSEL: {
    name: 'VAT Carousel Fraud',
    stages: [
      { indicator: 'Cross-border trade', keywords: ['import','export','cross-border','eu member'] },
      { indicator: 'Missing trader', keywords: ['missing trader','disappeared','cannot locate'] },
      { indicator: 'Circular transactions', keywords: ['supplier','customer','broker','agent'] },
      { indicator: 'VAT reclaim', keywords: ['vat refund','input tax','zero-rated','export vat'] }
    ],
    severity: 5, category: 'TAX_FRAUD'
  },

  SP06_DOCUMENT_FORGERY_CHAIN: {
    name: 'Document Forgery Chain',
    stages: [
      { indicator: 'Template acquisition', keywords: ['template','original document','scanned copy'] },
      { indicator: 'Content manipulation', keywords: ['edited','modified','changed','updated'] },
      { indicator: 'Signature fabrication', keywords: ['scanned signature','pasted','copied signature'] },
      { indicator: 'Metadata cleaning', keywords: ['properties removed','metadata cleared','anonymized'] }
    ],
    severity: 5, category: 'DOCUMENT_FRAUD'
  },

  SP07_IDENTITY_THEFT_CHAIN: {
    name: 'Identity Theft Document Chain',
    stages: [
      { indicator: 'ID document theft', keywords: ['stolen id','lost passport','compromised identity'] },
      { indicator: 'Account takeover', keywords: ['account access','password reset','unauthorized access'] },
      { indicator: 'Fraudulent application', keywords: ['new account','credit application','loan application'] },
      { indicator: 'Financial exploitation', keywords: ['unauthorized transaction','fraudulent withdrawal','false claim'] }
    ],
    severity: 5, category: 'IDENTITY_FRAUD'
  },

  SP08_BRIBERY_SCHEME: {
    name: 'Bribery and Corruption Scheme',
    stages: [
      { indicator: 'Approach', keywords: ['gift','hospitality','facilitation payment','consulting fee'] },
      { indicator: 'Agreement', keywords: ['arrangement','understanding','mutual benefit','quid pro quo'] },
      { indicator: 'Payment', keywords: ['cash','offshore','shell company','third party'] },
      { indicator: 'Action', keywords: ['favorable decision','contract award','exemption','waiver'] }
    ],
    severity: 5, category: 'CORRUPTION'
  },

  SP09_LOAN_FRAUD: {
    name: 'Loan Application Fraud',
    stages: [
      { indicator: 'Income inflation', keywords: ['salary','income','revenue','turnover'] },
      { indicator: 'Asset overstatement', keywords: ['property value','asset','collateral','security'] },
      { indicator: 'Liability concealment', keywords: ['existing loan','debt','obligation','commitment'] },
      { indicator: 'Identity fabrication', keywords: ['employment letter','payslip','bank statement'] }
    ],
    severity: 4, category: 'FINANCIAL_FRAUD'
  },

  SP10_INSURANCE_FRAUD: {
    name: 'Insurance Claim Fraud',
    stages: [
      { indicator: 'Staged event', keywords: ['accident','incident','loss','damage'] },
      { indicator: 'Exaggerated claim', keywords: ['total loss','beyond repair','irreparable'] },
      { indicator: 'False documentation', keywords: ['repair quote','assessment','valuation','medical report'] },
      { indicator: 'Previous claims', keywords: ['prior claim','previous loss','another incident'] }
    ],
    severity: 4, category: 'INSURANCE_FRAUD'
  },

  SP11_TENDER_MANIPULATION: {
    name: 'Tender/RFP Manipulation',
    stages: [
      { indicator: 'Specification rigging', keywords: ['exclusive requirement','unique specification','only supplier'] },
      { indicator: 'Bid collusion', keywords: ['agreed price','coordinated bid','market allocation'] },
      { indicator: 'Evaluation bias', keywords: ['preferred bidder','pre-selected','favored'] },
      { indicator: 'Award irregularity', keywords: ['deviation','waiver','exception','urgent award'] }
    ],
    severity: 5, category: 'PROCUREMENT_FRAUD'
  },

  SP12_MONEY_LAUNDERING: {
    name: 'Money Laundering Documentation',
    stages: [
      { indicator: 'Layering', keywords: ['multiple transfers','intermediary','broker','agent'] },
      { indicator: 'Integration', keywords: ['investment','property purchase','business acquisition'] },
      { indicator: 'Source concealment', keywords: ['consulting fee','commission','referral','introduction'] },
      { indicator: 'Offshore routing', keywords: ['offshore account','tax haven','shell company','trust'] }
    ],
    severity: 5, category: 'MONEY_LAUNDERING'
  },

  SP13_DIGITAL_SIGNATURE_FRAUD: {
    name: 'Digital Signature Forgery',
    stages: [
      { indicator: 'Signature theft', keywords: ['scanned signature','signature file','image of signature'] },
      { indicator: 'Document preparation', keywords: ['template','blank form','pre-filled'] },
      { indicator: 'Signature application', keywords: ['pasted','inserted','placed','applied'] },
      { indicator: 'Distribution', keywords: ['email','fax','scanned copy','pdf'] }
    ],
    severity: 4, category: 'DIGITAL_FRAUD'
  },

  SP14_CONTRACT_FRUAD: {
    name: 'Contract Fraud',
    stages: [
      { indicator: 'Bait terms', keywords: ['introductory rate','special offer','limited period'] },
      { indicator: 'Hidden clauses', keywords: ['fine print','schedule','annex','appendix'] },
      { indicator: 'Unilateral change', keywords: ['reserves the right','may change','at our discretion'] },
      { indicator: 'Enforcement barrier', keywords: ['arbitration','foreign jurisdiction','governing law'] }
    ],
    severity: 3, category: 'CONTRACT_FRAUD'
  },

  SP15_WITNESS_TAMPERING: {
    name: 'Witness Statement Tampering',
    stages: [
      { indicator: 'Statement acquisition', keywords: ['witness statement','affidavit','deposition'] },
      { indicator: 'Content alteration', keywords: ['amended','corrected','clarified','revised'] },
      { indicator: 'Coercion indicators', keywords: ['persuaded','convinced','advised','suggested'] },
      { indicator: 'Submission fraud', keywords: ['signed','certified','true copy','original'] }
    ],
    severity: 5, category: 'EVIDENCE_TAMPERING'
  },

  SP16_PERJURY_CHAIN: {
    name: 'Perjury Documentation Chain',
    stages: [
      { indicator: 'False oath', keywords: ['sworn','affirm','solemnly declare','under oath'] },
      { indicator: 'False statement', keywords: ['i swear','i affirm','to the best of my knowledge'] },
      { indicator: 'Material falsity', keywords: ['specifically','exactly','precisely','definitely'] },
      { indicator: 'Corroboration failure', keywords: ['i recall','i remember','as far as i know'] }
    ],
    severity: 5, category: 'PERJURY'
  },

  SP17_SYSTEMIC_FRAUD: {
    name: 'Systemic Institutional Fraud',
    stages: [
      { indicator: 'Pattern of victims', keywords: ['multiple complaints','class action','group claim'] },
      { indicator: 'Institutional cover-up', keywords: ['internal investigation','confidential settlement','non-disclosure'] },
      { indicator: 'Regulatory evasion', keywords: ['exemption','waiver','special permission','temporary relief'] },
      { indicator: 'Continued operation', keywords: ['ongoing','continues to','still operating','business as usual'] }
    ],
    severity: 5, category: 'SYSTEMIC_FRAUD'
  }
};

// ===================== SERIAL PATTERN DETECTOR =====================

// Serial patterns are multi-stage fraud schemes (e.g. a 419 letter: big sum
// promised -> upfront fee -> urgency -> secrecy). A real scheme has those
// stages TOGETHER in one short document. The old detector joined every page
// into one string and asked whether each stage's keyword appeared ANYWHERE --
// so a 528-page legal bundle "matched" 419 Scam, Money Laundering, Bribery and
// more purely because those common words each occur somewhere across 500 pages.
// That is a false-positive machine that put fabricated fraud-scheme headlines
// on top of the report.
//
// Co-location fix: a pattern is only detected when its stages cluster within a
// sliding window of consecutive pages (WINDOW). A genuine scam email (1-3 pages)
// still matches; scattered vocabulary across a large bundle does not. The
// detected location becomes the real page range of the cluster, not
// "Full document". textBlocks are per-page (see extractPageText); a single
// collapsed block (short doc / OCR fallback) is treated as one window.
var SERIAL_WINDOW_PAGES = 3;

// A stage may only be satisfied by a DISTINCTIVE keyword: a multi-word phrase,
// or one of these strong single words. Generic single words (pdf, signed,
// income, urgent, compensation, confidential, amended, advised, placed,
// template, security, obligation, …) appear innocently all over legal bundles,
// so on their own they matched fraud "stages" and produced scary false labels
// (Digital Signature Forgery on "pdf"; Witness Tampering on "signed"). Those
// words still exist in the pattern definitions but no longer, alone, satisfy a
// stage. All matching is word-boundary (so "signed" ≠ "designed"/"assigned").
var SERIAL_DISTINCTIVE_SINGLE = {
  racketeering: 1, embezzlement: 1, kickback: 1, laundering: 1, forgery: 1,
  ponzi: 1, bribery: 1, affidavit: 1, deposition: 1, perjury: 1, collusion: 1
};
function voSerialStageStrong(kw) {
  return kw.indexOf(' ') !== -1 || SERIAL_DISTINCTIVE_SINGLE[kw] === 1;
}
function voSerialKeywordHit(windowText, kw) {
  var re = new RegExp('\\b' + kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b');
  return re.test(windowText);
}

// ===================== DIGITAL FORENSICS (raw PDF structure) =====================
// Deterministic, on-device checks on the raw PDF bytes + Info dictionary. These
// look at what the FILE says about its own history — revision snapshots, XMP vs
// Info disagreement, post-signature saves, embedded active content. Every output
// is an INDICATOR with an innocent explanation stated alongside; none is a
// determination of tampering. Designed not to self-flag Verum's own sealed
// outputs (pdf-lib full-save writes a single revision and no XMP).

function voToU8(bytes) {
  if (bytes instanceof Uint8Array) return bytes;
  if (bytes && bytes.buffer instanceof ArrayBuffer) return new Uint8Array(bytes.buffer);
  return new Uint8Array(bytes);
}

// Find an ASCII needle in a byte array (no big string materialisation).
function voByteIndexOf(u8, needle, from) {
  var n0 = needle.charCodeAt(0), nLen = needle.length, max = u8.length - nLen;
  for (var i = Math.max(0, from | 0); i <= max; i++) {
    if (u8[i] !== n0) continue;
    var hit = true;
    for (var j = 1; j < nLen; j++) { if (u8[i + j] !== needle.charCodeAt(j)) { hit = false; break; } }
    if (hit) return i;
  }
  return -1;
}

function voByteOffsets(u8, needle, cap) {
  var out = [], at = 0;
  while (out.length < (cap || 1000)) {
    var idx = voByteIndexOf(u8, needle, at);
    if (idx === -1) break;
    out.push(idx);
    at = idx + needle.length;
  }
  return out;
}

// Slice a byte range to a latin1 string (bounded, for XMP parsing only).
function voBytesToLatin1(u8, start, end) {
  var s = '', e = Math.min(end, u8.length);
  for (var i = Math.max(0, start); i < e; i++) s += String.fromCharCode(u8[i]);
  return s;
}

// Pull the XMP packet (if any) as text, capped at 128KB.
function voExtractXmp(u8) {
  var a = voByteIndexOf(u8, '<x:xmpmeta', 0);
  if (a === -1) return null;
  var b = voByteIndexOf(u8, '</x:xmpmeta>', a);
  if (b === -1 || b - a > 131072) b = Math.min(a + 131072, u8.length);
  return voBytesToLatin1(u8, a, b + 12);
}

function voXmpValue(xmp, tag) {
  // Element form <tag>value</tag> or attribute form tag="value".
  var m = new RegExp('<' + tag + '>([^<]{1,80})</' + tag + '>').exec(xmp);
  if (m) return m[1].trim();
  m = new RegExp(tag + '="([^"]{1,80})"').exec(xmp);
  return m ? m[1].trim() : null;
}

// Revision structure of a PDF (Phase 1 of the December 2026 extraction audit).
// A bare count of "%%EOF" strings misreads ordinary files as edited:
//   * a linearized ("fast web view") file writes a first-page section that ends
//     with its own startxref/%%EOF before the main body - not an edit;
//   * a save that appends only an xref section, or only metadata (an Info
//     dictionary or an XMP /Metadata stream), changes nothing a reader sees;
//   * "%%EOF" can occur as text inside a stream - not a file ending.
// A file ending is a %%EOF preceded by "startxref <offset>". The first ending
// closes the original save (the second, for a linearized file); each later
// ending closes one incremental update, classified by the objects it adds.
// Deterministic; no lookbehind; large updates are not parsed and count as
// content updates (the conservative reading).
var VO_REVISION_PARSE_MAX = 4 * 1024 * 1024;
function voIsStructuralEof(u8, at) {
  var from = Math.max(0, at - 48);
  var tail = voBytesToLatin1(u8, from, at);
  return /startxref\s+\d+\s*$/.test(tail);
}
function voClassifyRevisionSegment(u8, start, end) {
  if (end - start > VO_REVISION_PARSE_MAX) return { benign: false, kinds: ['a large update (' + (end - start) + ' bytes, not parsed)'] };
  var text = voBytesToLatin1(u8, start, end);
  var re = /(\d+)\s+(\d+)\s+obj\b/g, m, heads = [];
  while ((m = re.exec(text)) !== null) heads.push(m.index);
  if (!heads.length) return { benign: true, reason: 'no_objects', kinds: [] };
  var kinds = [], other = 0;
  var tag = function (k) { if (kinds.indexOf(k) === -1) kinds.push(k); };
  for (var i = 0; i < heads.length; i++) {
    var stop = i + 1 < heads.length ? heads[i + 1] : text.length;
    var body = text.slice(heads[i], stop);
    var st = body.indexOf('stream');
    var dict = (st === -1 ? body : body.slice(0, st)).slice(0, 4000);
    if (/\/Type\s*\/XRef\b/.test(dict)) continue;
    if (/\/Type\s*\/Metadata\b/.test(dict)) continue;
    if (!/\/Type\s*\//.test(dict) && /\/(?:Producer|ModDate|CreationDate|Creator|Author|Title)\b/.test(dict) &&
        !/\/(?:Contents|Font|Annots|Kids|Resources|Fields|ByteRange)\b/.test(dict)) continue;
    other++;
    if (/\/Type\s*\/ObjStm\b/.test(dict)) tag('compressed objects');
    else if (/\/(?:ByteRange|Type\s*\/Sig)\b/.test(dict)) tag('a signature');
    else if (/\/Type\s*\/Annot\b|\/Subtype\s*\/(?:Text|FreeText|Link|Widget|Stamp|Ink|Highlight)\b/.test(dict)) tag('annotations');
    else if (/\/Type\s*\/Font\b|\/FontFile\d?\b|\/Type\s*\/FontDescriptor\b/.test(dict)) tag('fonts');
    else if (/\/Type\s*\/Pages?\b/.test(dict)) tag('pages');
    else if (/\/Subtype\s*\/Image\b|\/Type\s*\/XObject\b|\/Subtype\s*\/Form\b/.test(dict)) tag('images or form objects');
    else if (/\/AcroForm\b|\/Fields\b|\/FT\s*\//.test(dict)) tag('form fields');
    else if (/\/Type\s*\/Catalog\b/.test(dict)) tag('the document catalog');
    else if (st !== -1) tag('content streams');
    else tag('other objects');
  }
  if (!other) return { benign: true, reason: 'metadata_only', kinds: [] };
  return { benign: false, kinds: kinds };
}
function voPdfRevisions(u8) {
  var raw = voByteOffsets(u8, '%%EOF', 200), eofs = [];
  for (var i = 0; i < raw.length; i++) if (voIsStructuralEof(u8, raw[i])) eofs.push(raw[i]);
  // A file whose endings carry no startxref (damaged, or a bare test shape)
  // keeps the plain count rather than reading as a single clean save.
  if (!eofs.length) eofs = raw.slice();
  var head = voBytesToLatin1(u8, 0, Math.min(u8.length, 1024));
  var linearized = /\/Linearized\b/.test(head) && eofs.length >= 2;
  var baseIdx = linearized ? 1 : 0;
  var updates = [];
  for (var j = baseIdx + 1; j < eofs.length; j++) {
    var c = voClassifyRevisionSegment(u8, eofs[j - 1] + 5, eofs[j]);
    updates.push({ end: eofs[j], benign: c.benign, reason: c.reason || null, kinds: c.kinds });
  }
  return {
    rawEofCount: raw.length, structuralEofs: eofs, linearized: linearized,
    updates: updates,
    contentUpdates: updates.filter(function (u) { return !u.benign; }),
    benignUpdates: updates.filter(function (u) { return u.benign; })
  };
}

function voDigitalForensicsScan(pdfBytes, pdfDoc, opts) {
  var findings = [];
  var u8;
  try { u8 = voToU8(pdfBytes); } catch (e) { return findings; }
  if (!u8 || u8.length < 100) return findings;

  // 1. Embedded revision snapshots. Every incremental save appends a new xref +
  // %%EOF, leaving the previous version recoverable inside the file. Read from
  // the file's structure (voPdfRevisions): a linearized file's first-page
  // section and updates that add only metadata or no objects are not edits.
  // Two or more content updates after the original save mean the file carries
  // real revision history (the threshold of the former "three %%EOF" rule on a
  // non-linearized file; it never fires where that rule did not).
  var rev = voPdfRevisions(u8);
  var eofs = rev.structuralEofs;
  var cu = rev.contentUpdates;
  if (cu.length >= 2) {
    var touched = [];
    for (var ck = 0; ck < cu.length; ck++) for (var kk = 0; kk < cu[ck].kinds.length; kk++) if (touched.indexOf(cu[ck].kinds[kk]) === -1) touched.push(cu[ck].kinds[kk]);
    findings.push({ type: 'CT30', severity: 2,
      evidence: 'The file contains ' + cu.length + ' embedded revision snapshots (incremental saves after the original save) that add or change ' + (touched.length ? touched.join(', ') : 'objects') +
        ' — earlier versions of the document are embedded within this file and can be examined with a PDF forensic tool. Common in normal editing workflows; on a document presented as a final/original, examine the embedded revisions.' +
        (rev.linearized || rev.benignUpdates.length ? ' Not counted: ' + [rev.linearized ? 'the linearized ("fast web view") first-page section' : '', rev.benignUpdates.length ? rev.benignUpdates.length + ' update(s) adding only metadata or no objects' : ''].filter(Boolean).join('; ') + '.' : ''),
      location: 'PDF structure' });
  } else if (rev.rawEofCount >= 3) {
    // The former rule would have reported this file. Say why it does not.
    findings.voRevisionNote = 'Revision structure: the file has ' + rev.rawEofCount + ' "%%EOF" markers but ' + cu.length + ' incremental update' + (cu.length === 1 ? '' : 's') + ' that add' + (cu.length === 1 ? 's' : '') + ' or change content after the original save' +
      (rev.linearized ? '; one marker closes the linearized ("fast web view") first-page section' : '') +
      (rev.benignUpdates.length ? '; ' + rev.benignUpdates.length + ' update(s) add only metadata or no objects' : '') +
      (rev.rawEofCount > eofs.length ? '; ' + (rev.rawEofCount - eofs.length) + ' marker(s) are not file endings (no startxref before them)' : '') +
      '. No revision-history finding is reported; a person can still examine the file with a PDF forensic tool.';
  }

  // 2. Content saved AFTER a digital signature. A signature's own revision ends
  // with one %%EOF; any %%EOF after the signature object means the file was
  // saved again after signing. (Some later saves are benign, e.g. adding a
  // second signature — which is why this stays an indicator.)
  var byteRangeAt = voByteIndexOf(u8, '/ByteRange', 0);
  if (byteRangeAt !== -1) {
    var eofsAfterSig = 0;
    for (var i = 0; i < eofs.length; i++) { if (eofs[i] > byteRangeAt) eofsAfterSig++; }
    if (eofsAfterSig >= 2) {
      findings.push({ type: 'CT41', severity: 4,
        evidence: 'The file was saved ' + (eofsAfterSig - 1) + ' more time(s) AFTER a digital signature was applied. A second signature or form fill also produces this; verify the signed revision against the final file.',
        location: 'PDF structure' });
    }
  }

  // 3. Embedded active content (JavaScript / auto-run action). Legitimate PDFs
  // rarely need it; on evidence it deserves a look because scripts can change
  // what a document displays.
  if (voByteIndexOf(u8, '/JavaScript', 0) !== -1 ||
      (voByteIndexOf(u8, '/OpenAction', 0) !== -1 && voByteIndexOf(u8, '/JS', 0) !== -1)) {
    findings.push({ type: 'CT42', severity: 2,
      evidence: 'The file embeds active content (JavaScript / auto-run action). Scripts can alter what a PDF displays; review with a PDF forensic tool before relying on the on-screen rendering.',
      location: 'PDF structure' });
  }

  // 4. XMP vs Info dictionary disagreement. The two metadata stores are written
  // together by well-behaved tools; large disagreement means the file passed
  // through multiple tools or was edited with only one store updated.
  try {
    var xmp = voExtractXmp(u8);
    // SELF-SEAL GUARD. Verum's own sealing pass calls setProducer('Verum Omnis
    // …') and setCreationDate(now) on the output. So on any sealed file that
    // carried pre-existing XMP, the Info dictionary describes OUR SEAL (today's
    // date, our tool) while the XMP still describes the original document —
    // and both the creation-date and producer comparisons below fire every
    // single time. On the AllFuels rerun that produced a "Timestamp
    // Manipulation" finding whose real cause was the user's own seal, which is
    // exactly the kind of allegation that gets a bundle impeached. When the
    // Info dictionary is ours, these two comparisons say nothing about the
    // document's history and are suppressed — disclosed, never silent.
    var _selfProducer = '';
    try { _selfProducer = pdfDoc ? (pdfDoc.getProducer() || '') : ''; } catch (eSp) {}
    // Producer alone is not enough: a file sealed by an earlier pipeline (or
    // compressed after sealing) carries pdf-lib's default producer, not ours
    // — the 3 October 2026 Greensky run sealed a "Timestamp Manipulation" and
    // a "Metadata Contradiction" finding against a bundle wearing this
    // platform's own seal footers on 419 pages (XMP "Skia/PDF" vs Info
    // "pdf-lib", XMP 2025-06-23 vs Info 2026-08-05 — the seal date). When the
    // page text carries our seal furniture, the file has by definition been
    // through our sealer and the Info dictionary describes the seal pass.
    // Live-run fix (LPC complaint bundle, 31 Oct 2026): the current sealer
    // (v1.3.0) writes "Verum Omnis Document Sealing Service v1.3.0" into the
    // XMP pdf:Producer, and a pdf-lib re-serialisation in the pipeline reverts
    // the Info dictionary to pdf-lib's default — so OUR name can sit in EITHER
    // store. Check both stores before comparing them against each other,
    // otherwise every website-sealed file self-flags CT24/CT29.
    var _xmpSelfTool = xmp ? (voXmpValue(xmp, 'pdf:Producer') || voXmpValue(xmp, 'xmp:CreatorTool') || '') : '';
    var _isVerumSealed = /verum\s*omnis/i.test(_selfProducer) ||
      /verum\s*omnis/i.test(_xmpSelfTool) ||
      !!(opts && opts.sealedByThisPlatform);
    if (_isVerumSealed && xmp) {
      findings.voSelfSealNote = 'Metadata comparison suppressed: this file was sealed by Verum Omnis, so one of its metadata stores describes the SEAL pass (our tool, the seal date) rather than the source document. The XMP-vs-Info creation-date and producer differences that follow from that are artefacts of sealing, not evidence about the document, and were NOT reported as findings. To test the original document\'s metadata, scan the unsealed original.';
    }
    if (xmp && pdfDoc && !_isVerumSealed) {
      var xmpCreate = voXmpValue(xmp, 'xmp:CreateDate');
      var infoCreate = null;
      try { infoCreate = pdfDoc.getCreationDate(); } catch (e2) {}
      if (xmpCreate && infoCreate) {
        var xd = Date.parse(xmpCreate);
        if (isFinite(xd) && Math.abs(xd - infoCreate.getTime()) > 26 * 3600 * 1000) {
          findings.push({ type: 'CT29', severity: 3,
            evidence: 'The file\'s two metadata stores disagree on the creation date: XMP says ' + xmpCreate + ' but the Info dictionary says ' + infoCreate.toISOString() + '. One store was updated and the other was not. Request the native original to establish the true date.',
            location: 'PDF metadata' });
        }
      }
      var xmpTool = voXmpValue(xmp, 'pdf:Producer') || voXmpValue(xmp, 'xmp:CreatorTool');
      var infoProducer = '';
      try { infoProducer = pdfDoc.getProducer() || ''; } catch (e3) {}
      if (xmpTool && infoProducer) {
        var a2 = xmpTool.toLowerCase().replace(/\s+/g, ' ').trim();
        var b2 = infoProducer.toLowerCase().replace(/\s+/g, ' ').trim();
        if (a2 && b2 && a2.indexOf(b2) === -1 && b2.indexOf(a2) === -1) {
          findings.push({ type: 'CT24', severity: 2,
            evidence: 'The file\'s two metadata stores name different creating tools: XMP says "' + xmpTool + '" but the Info dictionary says "' + infoProducer + '" — the file has passed through more than one tool since creation.',
            location: 'PDF metadata' });
        }
      }
    }
  } catch (e4) {}

  return findings;
}

// ===================== PAGE-ANCHOR BACK-FILL =====================
// Most detectors scan the joined text and report location "Full document", which
// downstream becomes page 0 — so the highest-value findings (CT01/CT14/CT35/…)
// arrived unanchored. This pass pins a finding to a real page when its evidence
// resolves to EXACTLY ONE page: either a verbatim quoted passage found on one
// page, or the distinctive tokens after a colon co-occurring on one page. If the
// evidence spans multiple pages or can't be located, the finding stays "Full
// document" — no false precision, and a genuinely cross-page conflict is not
// misreported as living on a single page.
function voNormMatch(s) {
  // Keep Unicode letters/numbers (accented names, non-Latin scripts) rather than
  // stripping to a-z0-9, which would mangle e.g. "Nortjé"; collapse the rest to
  // spaces. \p{L}\p{N} needs the /u flag (ES2018, supported in every browser we
  // target and in Node).
  // NFC first so a precomposed "é" and a decomposed "e"+combining-acute compare
  // equal (the combining mark would otherwise be stripped from only one side).
  return String(s == null ? '' : s).normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N} ]+/gu, ' ').replace(/\s+/g, ' ').trim();
}

function voPageForEvidence(ev, normBlocks) {
  var text = String(ev == null ? '' : ev);
  // 1. Verbatim quoted fragments (straight or curly quotes), 14+ chars.
  var frags = [];
  var qRe = /["“”‘’']([^"“”‘’']{14,})["“”‘’']/g, m;
  while ((m = qRe.exec(text)) !== null) frags.push(m[1]);
  for (var i = 0; i < frags.length; i++) {
    var norm = voNormMatch(frags[i]);
    if (norm.length < 12) continue;
    // Use a solid inner window so a fragment cut at a page edge still matches.
    var start = Math.floor((norm.length - 30) / 2);
    var probe = norm.length > 40 ? norm.slice(start, start + 30) : norm;
    var hits = [];
    for (var b = 0; b < normBlocks.length; b++) { if (normBlocks[b].indexOf(probe) !== -1) hits.push(b + 1); }
    if (hits.length === 1) return hits[0];
  }
  // 2. Distinctive tokens after a colon ("... claims: registered, liquidated").
  var colon = text.indexOf(':');
  if (colon !== -1) {
    var toks = voNormMatch(text.slice(colon + 1)).split(' ').filter(function (w) { return w.length >= 5; });
    toks = toks.slice(0, 4);
    if (toks.length >= 2) {
      var pages = [];
      for (var b2 = 0; b2 < normBlocks.length; b2++) {
        var all = true;
        for (var t = 0; t < toks.length; t++) { if (normBlocks[b2].indexOf(toks[t]) === -1) { all = false; break; } }
        if (all) pages.push(b2 + 1);
      }
      if (pages.length === 1) return pages[0];
    }
  }
  return 0;
}

// MULTI-PAGE ANCHORING. A document-wide pattern — many email domains, a bank
// account repeated across correspondence — is NOT unanchorable; it is anchored
// to a SET of pages. voPageForEvidence resolves a page only when a probe hits
// EXACTLY one, so these findings ("Multiple email domains: …", location
// "Multiple pages") failed the anchor rule and dropped out of the report as
// unanchored observations, even though every instance sits on a known page.
//
// This UPHOLDS the anchor rule rather than waiving it: the finding must still
// cite real pages, and a pattern that cannot be enumerated to a bounded page
// set stays unanchored. Probes must be >= 4 normalised chars, so a bare "R" or
// "$" (which appears on nearly every page) can never anchor anything.
var VO_MULTIPAGE_CAP = 25; // hitting more pages than this is noise, not an anchor
function voPagesForEvidence(ev, normBlocks, cap) {
  var text = String(ev == null ? '' : ev);
  // `cap === undefined` rather than a truthiness test, so an explicit cap of 0
  // ("anchor nothing") is honoured instead of silently becoming the default.
  var limit = (cap === undefined || cap === null) ? VO_MULTIPAGE_CAP : cap;
  var probes = [], i, m;
  // Items enumerated after a colon: "Multiple email domains: a.com, b.org".
  var colon = text.indexOf(':');
  if (colon !== -1) {
    var items = text.slice(colon + 1).split(/[,;]/);
    for (i = 0; i < items.length; i++) {
      var t = voNormMatch(items[i]);
      if (t.length >= 4) probes.push(t);
    }
  }
  // Verbatim quoted fragments.
  var qRe = /["“”‘’']([^"“”‘’']{6,})["“”‘’']/g;
  while ((m = qRe.exec(text)) !== null) {
    var q = voNormMatch(m[1]);
    if (q.length >= 4) probes.push(q);
  }
  if (!probes.length) return [];
  // Short-circuit once the page set passes the cap: beyond it the answer is
  // already "not an anchor", so scanning the rest of a 491-page bundle for every
  // remaining probe is pure waste. This is the common case for a probe that is
  // too generic, and it is exactly the case that was slowest.
  var pageSet = {}, found = 0;
  for (i = 0; i < probes.length; i++) {
    for (var b = 0; b < normBlocks.length; b++) {
      if (normBlocks[b].indexOf(probes[i]) === -1) continue;
      if (pageSet[b + 1]) continue;
      pageSet[b + 1] = true;
      if (++found > limit) return []; // too widespread to be an anchor
    }
  }
  var pages = Object.keys(pageSet).map(Number).sort(function (x, y) { return x - y; });
  if (pages.length < 2) return [];
  return pages;
}

function voBackfillPageAnchors(findings, blocks) {
  if (!blocks || blocks.length < 2) return findings; // one block: nothing to pin against
  var normBlocks = blocks.map(voNormMatch);
  for (var i = 0; i < findings.length; i++) {
    var f = findings[i];
    if (/page\s+\d+/i.test(String(f.location || ''))) continue; // detector already anchored it
    var pg = voPageForEvidence(f.evidence, normBlocks);
    if (pg > 0) { f.location = 'Page ' + pg; continue; }
    // Single page failed: a document-wide pattern is anchored to a page SET.
    var multi = voPagesForEvidence(f.evidence, normBlocks);
    if (multi.length) f.location = 'Pages ' + multi.join(', ');
  }
  return findings;
}

// Template/boilerplate suppression. Case bundles built on the Verum Omnis
// analysis template embed the template's own pages, whose ILLUSTRATIVE text
// ("cropped WhatsApp logs", "forged messages", worked contradiction examples,
// jurisdiction checklists) uses exactly the vocabulary the detectors hunt for.
// A keyword detector cannot tell teaching text from evidence — the Greensky
// scan's unanchored "image manipulation" finding matched the template's own
// example, not the screenshots. Pages carrying the template masthead are
// excluded from evidence scanning (replaced IN PLACE with a neutral
// placeholder so page numbering and page-count statistics survive), and the
// exclusion is disclosed via the returned note (Prime Directive 6).
var VO_TEMPLATE_PAGE_RE = /INSTITUTIONAL\s+REVIEW\s+TEMPLATE|GOLD\s+STANDARD\s+FOR\s+FORENSIC\s+CHAT\s+LOG\s+ANALYSIS/i;
var VO_TEMPLATE_PLACEHOLDER = new Array(11).join('analysis template boilerplate excluded. ');
function voExcludeTemplatePages(textBlocks) {
  if (!textBlocks || textBlocks.length < 2) return null;
  var templatePages = [];
  for (var tp = 0; tp < textBlocks.length; tp++) {
    if (VO_TEMPLATE_PAGE_RE.test(textBlocks[tp] || '')) {
      templatePages.push(tp + 1);
      textBlocks[tp] = VO_TEMPLATE_PLACEHOLDER;
    }
  }
  if (!templatePages.length) return null;
  var tpList = templatePages.length > 12
    ? templatePages.slice(0, 12).join(', ') + ', … (' + templatePages.length + ' in total)'
    : templatePages.join(', ');
  return 'Template boilerplate: ' + templatePages.length + ' page(s) (' + tpList +
    ') carry the Verum Omnis analysis-template masthead. Their text is instructional boilerplate' +
    ' (worked examples, keyword checklists), not case evidence, and was excluded from contradiction scanning.';
}

// A PRIOR VERUM OMNIS REPORT bound into the bundle is analysis, not evidence.
// Annexure EB opened with a 26-page Verum Omnis supplementary report (masthead
// "VERUM OMNIS FORENSIC REPORT … Report Reference: VO-AF-2026-0523-SUPP"), and
// the engine read its own earlier narrative as the record: "goodwill forfeiture
// contradiction" on p.2 was sealed as a CT45 finding against p.3, and the
// running title "…Unsigned Agreements…" on 40 pages became a CT23 signature
// finding. The engine must never analyse a Verum Omnis report as evidence, so
// pages carrying a Verum Omnis report masthead — and pages carrying that
// report's own running title — are excluded in place (page numbering and
// counts survive) and the exclusion is disclosed (Prime Directive 6). Pages
// without an analysis signal remain available even between recognised pages.
var VO_SECONDARY_REPORT_REF_RE = /Report\s+Reference\s*:\s*VO-/i;
// The brand and the KIND OF REPORT must sit together ("VERUM OMNIS FORENSIC
// REPORT", "Verum Omnis Court-Ready Narrative", "Verum Omnis Preliminary
// Documentary Review"): an exhibit inside a
// Verum-sealed bundle that merely mentions "the forensic report" beside the
// seal footer is evidence, not a report page. A SEALED DOCUMENT is not a
// report either: "Verum Omnis Sealed Document | Source: … | Page 1 of 4" and
// "VERUM OMNIS SEAL | seal-…" are the footers this platform prints on the
// EVIDENCE it seals, and a bundle of previously sealed exhibits is the common
// case. The 27 Sep 2026 evidence-bundle-2-docs run excluded its first 38
// pages (an email chain, statements, an affidavit) on those footers alone and
// then reported that every page had been read.
var VO_SECONDARY_REPORT_MASTHEAD_RE = /V\s?E\s?R\s?U\s?M\s+O\s?M\s?N\s?I\s?S[\s|\-–—:·•]{1,40}(?:FORENSIC\s+(?:EVIDENCE\s+)?REPORT|FORENSIC\s+ANALYSIS|FORENSIC\s+NARRATIVE|COURT-?\s?READY\s+NARRATIVE|NARRATIVE\s+REPORT|FORENSIC\s+LEDGER|PRELIMINARY\s+(?:FORENSIC\s+)?DOCUMENTARY\s+REVIEW)/i;
var VO_SECONDARY_SPACED_REPORT_RE = /\bF\s+O\s+R\s+E\s+N\s+S\s+I\s+C\s+R\s+E\s+P\s+O\s+R\s+T\b/i;
var VO_SECONDARY_FACTUAL_RECORD_RE = /\bComplete\s+Factual\s+Record\b/i;
var VO_SECONDARY_CONTRADICTION_SCHEDULE_RE = /\bSchedule\s+of\s+Contradictions\b/i;
var VO_CONSTITUTION_REPORT_TEMPLATE_RE = /\bEvery\s+forensic\s+report\s+generated\s+under\s+this\s+Constitution\s+must\s+follow\s+this\s+template\b/i;
var VO_SECONDARY_REPORT_TITLE_RE = /\b((?:supplementary|forensic|final|interim|preliminary|investigation)\s+report\s*:\s*[^\n]{10,160})/i; // page text is space-joined, so the title is read from the cue, not from a line start
var VO_SECONDARY_REPORT_PLACEHOLDER = new Array(11).join('prior verum omnis report page excluded. ');
var VO_GENERIC_REPORT_PLACEHOLDER = new Array(11).join('prior analysis page excluded. ');
var VO_GENERIC_REPORT_PLACEHOLDER_HEAD_RE = /^\s*prior analysis page excluded\./i;
var VO_ANALYSIS_SECTION_RE = /\b(?:executive\s+summary|findings?|analysis|conclusion|recommendations?|contradictions?|contradiction\s+ledger|narrative|chronology|triple\s+verification|thesis|antithesis|synthesis|court[- ]ready\s+declaration|provenance(?:\s*(?:&|and)\s*certification)?)\b/i;
var VO_ANALYTICAL_PROSE_RE = /\b(?:this|the|these|our)\s+(?:report|assessment|analysis|review|schedule|findings?|evidence|record|statements?|documents?)\b[^.!?]{0,120}\b(?:finds?|concludes?|compares?|analy[sz](?:e|es|ed|ing)|assesses?|reviews?|identifies?|states?|shows?|supports?|contradicts?|conflicts?|establishes?|records?|reveals?|indicates?|separates?|draws?)\b|\b(?:report|assessment|analysis|review)\s+(?:finds?|concludes?|compares?|analy[sz](?:e|es|ed|ing)|assesses?|reviews?|identifies?|states?|shows?|supports?|contradicts?|conflicts?|establishes?|records?|reveals?|indicates?|separates?|draws?)\b|\b(?:primary\s+)?(?:contradictions?|findings?|statements?)\s+(?:were|are|have\s+been)\s+(?:identified|found|compared|reviewed)\b|\b(?:the\s+)?reviewer\b[^.!?]{0,100}\b(?:finds?|concludes?|compares?|analy[sz](?:e|es|ed|ing)|assesses?|reviews?|identifies?|states?|shows?|supports?|contradicts?|conflicts?|records?|reveals?|indicates?|narrates?|draws?)\b|\b(?:two|both|these)\s+(?:statements?|accounts?|documents?)\b[^.!?]{0,80}\b(?:conflict|contradict|cannot\s+both)\b/i;
var VO_PRIMARY_RECORD_PREFIX_RE = /^\s*(?:letter\b|email\b|correspondence\b|affidavit\b|answering\s+affidavit\b|agreement\b|contract\b|invoice\b|memorandum\b|mou\b|lease\b|deed\b|notice\b|statement\b|certificate\b|court\s+order\b|judgment\b|minutes\b|resolution\b|record\b|primary\s+record\b|from\s*:|sent\s*:|dear\s+(?:sir|madam|registrar|advocate|court)\b|in\s+the\s+(?:high|magistrates?'?|constitutional|labour|supreme|regional|district|land|equality|tax|competition)\s+court\b)/i;
var VO_PRIMARY_RECORD_HEAD_RE = /^\s*(?:letter\b|email\b|correspondence\b|affidavit\b|answering\s+affidavit\b|agreement\b|contract\b|invoice\b|memorandum\b|mou\b|lease\b|deed\b|notice\b|statement\b|certificate\b|court\s+order\b|judgment\b|minutes\b|resolution\b|record\b|primary\s+record\b|from\s*:|sent\s*:|dear\s+(?:sir|madam|registrar|advocate|court)\b)|\bIN\s+THE\s+(?:HIGH|MAGISTRATES?'?|CONSTITUTIONAL|LABOUR|SUPREME|REGIONAL|DISTRICT|LAND|EQUALITY|TAX|COMPETITION)\s+COURT\b/i;
function voHasStructuredAnalysisContent(t) {
  var structuredLedger = /\bcontradiction\s+ledger\b/i.test(t) &&
    /\bB1\b[^.]{0,60}\bcontradiction\s+brain\b/i.test(t) &&
    /\b(?:brain\s+outputs|identified\s+in\s+the\s+evidence)\b/i.test(t) &&
    VO_ANALYTICAL_PROSE_RE.test(t);
  var brainAnalysis = /\bB4\b[^.]{0,40}\blinguistics\b/i.test(t) &&
    /\bB5\b[^.]{0,40}\bmulti[- ]actor\b/i.test(t) &&
    /\bB6\b[^.]{0,40}\bfinancial\s+brain\b/i.test(t) &&
    /\b(?:triple\s+verification|brain\s+outputs|contradiction\s+ledger)\b/i.test(t) &&
    VO_ANALYTICAL_PROSE_RE.test(t);
  return structuredLedger || brainAnalysis;
}
function voHasIndependentAnalysisContent(text) {
  var t = String(text || '');
  return (VO_ANALYSIS_SECTION_RE.test(t) && VO_ANALYTICAL_PROSE_RE.test(t)) ||
    voHasStructuredAnalysisContent(t) ||
    voHasAnalysisFindingTable(t);
}
// A findings table is the engine's own taxonomy printed on the page: three or
// more distinct CT codes, or three or more distinct F### finding identifiers,
// beside the vocabulary of a report. CT codes and F### ids are assigned by
// this engine — a primary record never carries them — so the combination
// identifies an analysis page wherever it sits in the bundle, including the
// finding tables and case-style summaries the prose-based signals miss
// (Brief R, R3). Flagging demotes the page to a disclosed secondary source;
// nothing is deleted.
function voHasAnalysisFindingTable(text) {
  var t = String(text || '');
  var ct = t.match(/\bCT\d{2}\b/g) || [];
  var fid = t.match(/\bF\d{3}\b/g) || [];
  var seen = {}, ctDistinct = 0, fDistinct = 0, i;
  for (i = 0; i < ct.length; i++) if (!seen[ct[i]]) { seen[ct[i]] = 1; ctDistinct++; }
  seen = {};
  for (i = 0; i < fid.length; i++) if (!seen[fid[i]]) { seen[fid[i]] = 1; fDistinct++; }
  var vocab = /\bseverity\b/i.test(t) || /\bfindings?\b/i.test(t) || VO_ANALYSIS_SECTION_RE.test(t);
  return vocab && (ctDistinct >= 3 || fDistinct >= 3);
}
function voIsStandaloneAnalysisCover(text) {
  var t = String(text || '');
  // These covers introduce an analysis rather than an ordinary sealed exhibit.
  if (!voHasIndependentAnalysisContent(t)) return false;
  if (/\bVERUM\s+OMNIS[\s|\-–—:·•]{1,40}FORENSIC\s+NARRATIVE\b/i.test(t)) return /\bPrepared\s+by\s+Verum\s+Omnis\b/i.test(t) && /\bSource\s+seal\s*:/i.test(t);
  if (VO_SECONDARY_FACTUAL_RECORD_RE.test(t)) return /\bPrepared\s+by\s*:[^|]{0,180}\bForensic\s+Investigator\s*,\s*Verum\s+Omnis\b/i.test(t) && /\bHow\s+to\s+read\s+this\s+report\b/i.test(t);
  if (VO_SECONDARY_CONTRADICTION_SCHEDULE_RE.test(t)) return /\bPrepared\s+by\s+Verum\s+Omnis\s+for\s+use\s+in\b/i.test(t) && /\bStatus\s*:\s*FINAL\b/i.test(t) && /\bPurpose\b/i.test(t);
  return false;
}
function voIsFrameworkAnalysisPage(text) {
  var t = String(text || '').replace(/\s+/g, ' ');
  var primaryRecord = VO_PRIMARY_RECORD_PREFIX_RE.test(t.slice(0, 300));
  // Generic report discussion inside a letter or affidavit remains evidence;
  // a complete analytical ledger/brain structure still identifies embedded analysis.
  return (!primaryRecord || voHasStructuredAnalysisContent(t)) && voHasIndependentAnalysisContent(t);
}
function voIsPlatformAnalysisPage(text) {
  var t = String(text || '');
  return voIsFrameworkAnalysisPage(t) &&
    /\bPrepared\s+by\s*:?\s*(?:(?:the\s+)?Forensic\s+Investigator\s*,?\s*)?(?:the\s+)?Verum\s+Omnis\b/i.test(t);
}
function voIsPlatformOutputPage(text) {
  var t = String(text || '');
  var head = t.slice(0, 300);
  if (VO_PRIMARY_RECORD_HEAD_RE.test(head) ||
      /^\s*(?:annexure|annex|exhibit|appendix|schedule)\s+[A-Z0-9]/i.test(head)) return false;
  if (/This\s+document\s+was\s+generated\s+under\s+the\s+Verum\s+Omnis\s+forensic\s+protocol/i.test(t)) return true;
  if (/\bVERUM\s+OMNIS\b[\s\S]{0,80}\bSEAL\s+MANIFEST\b/i.test(t)) return true;
  return /\bFraud\s+Liability\s+Trigger\s+Memo\b/i.test(t) &&
    (/\bVERUM\s+OMNIS\b/i.test(t) || /\bVO-[0-9A-F]{6,}\b/i.test(t));
}
function voIsSecondaryReportPage(text) {
  var t = String(text || '');
  // The Constitution's required-template sentence, a masthead, report
  // reference, cover claim, seal ID or page total is corroboration only.
  return voIsPlatformOutputPage(t) || voIsFrameworkAnalysisPage(t);
}
function voIsSecondaryAnalysisContinuation(text) {
  var t = String(text || '');
  if (voHasIndependentAnalysisContent(t) || /\bDocuments\s+Analysed\b/i.test(t)) return true;
  if (/^\s*(?:\d+(?:\.\d+)*\.?\s*)?(?:analysis|conclusion|contradiction|provenance|certification|findings?)\b/i.test(t) &&
      /\b(?:the\s+)?(?:reviewer|report|analysis)\b/i.test(t)) return true;
  // An analytical D1/D2/D3 source key is the continuation of the analysis,
  // not fresh primary evidence. Exhibit labels alone are common in primary
  // court pages: require three DISTINCT keys and analytical attribution.
  var keys = t.match(/\bD[1-9]\d*\b/g) || [], distinct = [];
  for (var k = 0; k < keys.length; k++) { if (distinct.indexOf(keys[k]) < 0) distinct.push(keys[k]); }
  if (distinct.length < 3) return false;
  return /\bD[1-9]\d*\b[^.]{0,80}\b(?:records?|describes?|adds?|concedes?|discloses?|asserts?|bears?|presents?)\b/i.test(t);
}
function voReportPageMarker(text) {
  var m = /\b(?:page|p\.?)\s*(\d{1,4})\s*(?:of|\/)\s*(\d{1,4})\b/i.exec(String(text || ''));
  return m ? { page: Number(m[1]), total: Number(m[2]) } : null;
}
function voReportPageContinues(previous, current) {
  return !!previous && !!current && current.page === previous.page + 1 &&
    (current.total === previous.total || (previous.page === 1 && previous.total === null && current.page === 2));
}
// A running head that carries the page number, "Private & Confidential — Page 4".
function voRunningHead(head) {
  var m = /\b([A-Za-z]+\s+[A-Za-z&]+\s+[A-Za-z]+)\s*[—–|-]\s*page\s+(\d{1,4})\b/i.exec(head);
  return m ? { label: m[1].replace(/\s+/g, ' ').toLowerCase(), page: Number(m[2]) } : null;
}
// The seals stamped on a page. A page out of a file that was sealed before it went into
// the bundle carries that file's seal as well as the bundle's.
function voStampedSeals(text) {
  var ids = [], re = /\bVERUM\s+OMNIS\s+SEALED\s+ORIGINAL\s*(?:[|—–-]\s*)?(?:Seal:\s*)?(VO-[0-9A-F]{6,})/gi, m;
  while ((m = re.exec(String(text || '')))) if (ids.indexOf(m[1]) < 0) ids.push(m[1]);
  return ids.sort().join(' ');
}
// One document that goes on from page to page. A schedule of contradictions uploaded
// by itself (30 December 2026, 8 pages) says "this schedule
// sets out the contradictions": three pages read as an earlier analysis, five did not,
// and the report left out what stood on the three. A page is a continuation when it
// opens in the middle of the sentence before it, or when a numbered entry on it
// follows one on the page before (A4 then A5).
function voEntryNumbers(text) {
  var out = {}, m, re = /(?:^|\s)([A-Z]?)(\d{1,3})\.\s+(?=["'\u2018\u201c(]?[A-Z])/g;
  while ((m = re.exec(String(text || '')))) out[m[1] + Number(m[2])] = true;
  return out;
}
function voPageGoesOn(previous, current) {
  var end = String(previous || '').trim(), head = String(current || '').trim();
  if (/[A-Za-z0-9,;(\u2013\u2014-]$/.test(end) && /^[a-z]/.test(head)) return true;
  var a = voEntryNumbers(end), b = voEntryNumbers(head);
  return Object.keys(a).some(function (k) {
    var next = k.replace(/\d+$/, function (n) { return String(Number(n) + 1); });
    return !a[next] && b[next] === true;
  });
}
// The words every page after the first opens with, when they repeat at least three words
// of the first page's own head: a title set at the top of each page. '' when there is none.
function voRepeatedTitle(own) {
  if (own.length < 3) return '';
  var words = own.slice(1).map(function (t) { return t.slice(0, 300).split(/\s+/); }), n = 0;
  while (n < words[0].length && words.every(function (w) { return w[n] === words[0][n]; })) n++;
  var title = words[0].slice(0, n), plain = function (t) { return ' ' + t.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() + ' '; };
  var first = plain(own[0].slice(0, 600)), said = plain(title.join(' ')).trim().split(' ');
  for (var k = 0; k + 3 <= said.length; k++) if (first.indexOf(' ' + said.slice(k, k + 3).join(' ') + ' ') >= 0) return title.join(' ');
  return '';
}
// True when the words that read as analysis are the document's own way of speaking:
// the file is one document from its first page to its last, and no page carries this
// platform's own report masthead, report reference, finding table or brain ledger. An
// earlier report, and an analysis bound into a bundle of exhibits, fail one of these and
// stay excluded. One document is shown in one of two ways:
//   - it opens on such a page, some of its pages do not read as analysis, and each page
//     goes on from the one before; or
//   - each page opens with the title of the first, and none is the start of another record.
// In the second case the report masthead is looked for at the top of a page, where a report
// prints it: a document that cites an earlier report by name in its text is not that report.
// The seal cover of a file put in already sealed is not a page of the document: on 31
// December 2026 it stood in front, and the whole document behind it was left unread.
var VO_OWN_REPORT_MASTHEAD_RE = /V\s?E\s?R\s?U\s?M\s+O\s?M\s?N\s?I\s?S[\s|\-\u2013\u2014:\u00b7\u2022]{1,40}(?:FORENSIC\s+(?:EVIDENCE\s+)?REPORT|FORENSIC\s+NARRATIVE|COURT-?\s?READY\s+NARRATIVE|NARRATIVE\s+REPORT|FORENSIC\s+LEDGER|PRELIMINARY\s+(?:FORENSIC\s+)?DOCUMENTARY\s+REVIEW)/i;
function voIsOneContinuousDocument(textBlocks, isReport) {
  var own = textBlocks.map(function (t) { return voStripSealFurniture(String(t || '')).replace(/^\s*(?:\[OCR\]\s*)?/, '').trim(); }), from = 0;
  if (own.length && VO_SEAL_COVER_HEAD_RE.test(own[0])) { from = 1; own = own.slice(1); }
  if (own.length < 2) return false;
  // What the page itself says, not the run the seal's own page count ("page 3/9") carries on.
  var read = own.map(function (t, i) { return isReport[i + from] === true && voIsSecondaryReportPage(textBlocks[i + from]); }), title = voRepeatedTitle(own);
  if (!read.some(Boolean) || (!title && (!read[0] || read.every(Boolean)))) return false;
  for (var i = 0; i < own.length; i++) {
    var t = own[i], head = (i > 0 ? t.slice(title.length) : t).trim().slice(0, 300);
    if (voIsPlatformOutputPage(t) || voHasStructuredAnalysisContent(t) || voHasAnalysisFindingTable(t) || voIsStandaloneAnalysisCover(t) ||
        VO_SECONDARY_REPORT_REF_RE.test(t) || VO_SECONDARY_SPACED_REPORT_RE.test(t) || VO_CONSTITUTION_REPORT_TEMPLATE_RE.test(t) ||
        (title ? VO_OWN_REPORT_MASTHEAD_RE.test(t.slice(0, 120)) : VO_SECONDARY_REPORT_MASTHEAD_RE.test(t))) return false;
    // Under the document's own title, "Affidavit, paras 4.1" is the rest of a citation.
    if (title && /^(?:[a-z]|[A-Za-z]+\s*[,(])/.test(head)) head = '';
    if (i > 0 && (VO_PRIMARY_RECORD_HEAD_RE.test(head) || VO_NEW_RECORD_HEAD_RE.test(head) || VO_SEAL_COVER_HEAD_RE.test(t) || (!title && !voPageGoesOn(own[i - 1], t)))) return false;
  }
  return true;
}
var VO_SEAL_COVER_HEAD_RE = /^[\s\S]{0,60}?\bSEALED\s+(?:BUNDLE|DOCUMENT)\b[\s\S]{0,240}?\bScan\s+with\s+any\s+phone\s+camera\b/i;
function voExcludeSecondaryReportPages(textBlocks, selfAuthoredPages) {
  if (!textBlocks || !textBlocks.length) return null;
  // Pages the intake step already knows are the platform's own output. A
  // bundle assembled from this engine's own report, narrative or certificate
  // is analysis of the record, not the record: the evidence-bundle-3 run
  // (9 December 2026) read the founder's own narrative back as evidence and
  // sealed its conditionals as admissions (pp. 4, 10). The intake names them;
  // the classifier is never asked to guess from page text it cannot see.
  var seeded = {}, seededPages = [];
  var seedList = Array.isArray(selfAuthoredPages) ? selfAuthoredPages : [];
  for (var sd = 0; sd < seedList.length; sd++) {
    var seedPage = Number(seedList[sd]);
    if (!(seedPage > 0) || seedPage > textBlocks.length || seeded[seedPage]) continue;
    seeded[seedPage] = true;
    seededPages.push(seedPage);
  }
  seededPages.sort(function (a, b) { return a - b; });
  var isReport = [], platformReport = [], i;
  for (i = 0; i < textBlocks.length; i++) {
    isReport[i] = !!seeded[i + 1] || voIsSecondaryReportPage(textBlocks[i]);
    if (!isReport[i]) continue;
    platformReport[i] = !!seeded[i + 1] || voIsPlatformAnalysisPage(textBlocks[i]) || voIsPlatformOutputPage(textBlocks[i]);
  }
  // Independent analysis content opens a run. Matching sequential page markers
  // corroborate continuations, but primary-record heads and page-number resets
  // end it; a report reference or seal ID alone never extends the run.
  // The heads are read without the seal's own line above them. A sealed bundle numbers
  // every page of every document in it ("page 14/200"), so on 24 December 2026 that count
  // carried an earlier report through the affidavit and the Constitutional Court order
  // behind it: their headings stood below the seal line and were never seen.
  var analysisOpen = false, previousMarker = null, previousHead = null, previousSeals = '';
  for (i = 0; i < textBlocks.length; i++) {
    var currentText = String(textBlocks[i] || ''), currentMarker = voReportPageMarker(currentText);
    var ownText = voStripSealFurniture(currentText).replace(/^\s*(?:\[OCR\]\s*)?/, ''), ownHead = ownText.slice(0, 300);
    var runningHead = voRunningHead(ownHead), seals = voStampedSeals(currentText);
    // The analysis numbering its own next page: a court named in a section title does not end it.
    var ownNext = analysisOpen && !!runningHead && !!previousHead &&
      runningHead.label === previousHead.label && runningHead.page === previousHead.page + 1;
    var otherFile = analysisOpen && seals !== previousSeals;
    previousHead = runningHead;
    previousSeals = seals;
    if (isReport[i]) {
      analysisOpen = true;
      previousMarker = currentMarker || { page: 1, total: null };
      continue;
    }
    if (analysisOpen && !ownNext && (VO_PRIMARY_RECORD_HEAD_RE.test(ownHead) ||
        VO_NEW_RECORD_HEAD_RE.test(ownHead) || VO_SEAL_COVER_HEAD_RE.test(ownText) || otherFile ||
        (currentMarker && currentMarker.page === 1))) {
      analysisOpen = false;
      previousMarker = null;
      continue;
    }
    if (analysisOpen && (ownNext || voIsSecondaryAnalysisContinuation(currentText) ||
        voReportPageContinues(previousMarker, currentMarker))) {
      isReport[i] = true;
      platformReport[i] = false;
      previousMarker = currentMarker || previousMarker;
      continue;
    }
    analysisOpen = false;
    previousMarker = null;
  }
  if (!seededPages.length && voIsOneContinuousDocument(textBlocks, isReport)) {
    var ownPages = [];
    for (i = 0; i < textBlocks.length; i++) if (isReport[i]) ownPages.push(i + 1);
    return { pages: [], ownAnalysisPages: ownPages, note: 'One continuous document that compares other records: page(s) ' + ownPages.join(', ') + ' discuss contradictions or findings in the document\'s own words. Every page was read. What the file says about another document is this file\'s account of it; check it against that document.' };
  }
  var pages = [];
  for (i = 0; i < textBlocks.length; i++) {
    if (!isReport[i]) continue;
    pages.push(i + 1);
    textBlocks[i] = platformReport[i] ? VO_SECONDARY_REPORT_PLACEHOLDER : VO_GENERIC_REPORT_PLACEHOLDER;
  }
  if (!pages.length) return null;
  var seededNote = seededPages.length
    ? 'The platform\'s own output: page(s) ' + (seededPages.length > 12 ? seededPages.slice(0, 12).join(', ') + ', \u2026 (' + seededPages.length + ' in total)' : seededPages.join(', ')) +
      ' came from a file this engine produced (a sealed report, narrative, findings record or certificate). That file is analysis of the record, not the record, so those pages were excluded from contradiction scanning. '
    : '';
  var notePrefix = seededNote + 'Prior analysis report: ';
  var pageNotes = pages.map(function (p) { return 'Prior analysis excluded: page ' + p + '.'; }).join(' ');
  if (pages.length === textBlocks.length) {
    return { pages: pages, note: notePrefix + 'every page (' + pages.length + ') was identified by independent analysis-content signals or a sequential continuation of that analysis. A prior report is analysis, not evidence, and is never scanned for contradictions; nothing in this file was examined as evidence. ' + pageNotes };
  }
  var list = pages.length > 12 ? pages.slice(0, 12).join(', ') + ', … (' + pages.length + ' in total)' : pages.join(', ');
  return { pages: pages, note: notePrefix + pages.length + ' page(s) (' + list + ') were identified by independent analysis-content signals or a sequential continuation of that analysis. Prior analysis bound into a bundle is analysis, not evidence, and was excluded from contradiction scanning; the exhibits that follow it were scanned. ' + pageNotes };
}

// A file that says on its first pages that it is a compiled summary written by
// an AI assistant ("Compiled by: Claude", "I'm Claude, not a separate forensic
// engine", "generated by ChatGPT") is analysis of other documents, not the
// record itself. It is still scanned — its statements may conflict — but the
// reader is told, in the extraction notes, that every finding on it describes
// what the summary says and must be verified against the primary documents
// it cites (PD6). Never an exclusion: only Verum Omnis's own reports and the
// analysis template are excluded (voExcludeSecondaryReportPages,
// voExcludeTemplatePages).
var VO_AI_COMPILED_RE = /\b(?:compiled|prepared|drafted|generated|written|produced|summari[sz]ed)\s+(?:by|with)\s*:?\s*(?:an?\s+)?(?:ai\b|ai[- ]assistant|claude|chatgpt|gpt-?\d|gemini|deepseek|copilot|grok|llama|mistral|perplexity|language\s+model)|\bI(?:'|’)m\s+(?:claude|chatgpt|gemini|deepseek|copilot|an\s+ai\b)/i;
function voNoteAiCompiledSummary(textBlocks) {
  if (!textBlocks || !textBlocks.length) return null;
  for (var i = 0; i < Math.min(2, textBlocks.length); i++) {
    var m = VO_AI_COMPILED_RE.exec(String(textBlocks[i] || ''));
    if (m) {
      var q = m[0].replace(/\s+/g, ' ').trim();
      return 'AI-compiled summary: page ' + (i + 1) + ' states "' + q + '". This file is a secondary summary of other documents, not the record itself; every finding on it describes what the summary says and must be verified against the primary documents it cites.';
    }
  }
  return null;
}

// The anchor rule, in full (Constitution v6.0, Prime Directives: "If a
// sentence cannot cite anchors, it cannot exist"; Anchor = artifact hash +
// page/line + timestamp + source path). v5.3.2-web only DEMOTED an
// unanchorable finding to LOW — the Greensky rerun showed that still leaves
// findings with source_page 0 inside a sealed report, which is a breach.
// Now: a CONTENT finding that cannot cite a page after back-fill is MOVED OUT
// of the findings entirely. It is not silently dropped (Prime Directive 6):
// its full text goes into the engine notes as an unanchored observation for a
// human to chase. Artifact-level findings (PDF metadata / PDF structure) are
// anchored by the artifact itself and stay; page-span locations ("Pages
// 12-14") are anchored. Pseudo-locations ("Signature block", "Image
// sections", "Full document") are NOT anchors and no longer exempt anything.
// A page whose only text is a seal footer ("VERUM OMNIS SEALED ORIGINAL |
// VO-… | … | 12/528", "VERIFY SEAL", "Clean Bundle Page 12 of 528") carries
// no evidence a finding could quote. Such pages are taken out of the scan the
// way template pages are, so no finding can be anchored to a footer — a
// reviewer of the annexure EB run reported findings cited to seal-only pages.
// The placeholder weighs 17 by voContentMass — UNDER VO_NEAR_EMPTY_CHARS — so
// the CT26 near-empty disclosure ("image-only pages OCR did not capture")
// still names an unread scanned page; only anchoring is refused.
var VO_FOOTER_PLACEHOLDER = 'seal footer only. ';
var VO_SEAL_FOOTER_SIGNATURE = /VERUM\s+OMNIS\s+SEALED\s+(?:ORIGINAL|DOCUMENT)|VERIFY\s+SEAL|clean\s+bundle\s+page\s+\d+\s+of\s+\d+|\bVO-[0-9A-F]{6,}\b/i;
function voIsFooterOnlyPage(text) {
  var t = String(text || '');
  if (!t.trim()) return false;
  if (!VO_SEAL_FOOTER_SIGNATURE.test(t)) return false; // no seal footer on it: an ordinary page
  var rest = t.replace(/^\s*\[OCR\]\s*/, '')
    .replace(VO_SEAL_BOILERPLATE_RE, ' ')
    .replace(/clean bundle page \d+ of \d+/gi, ' ')
    .replace(/\bpage \d+ of \d+\b/gi, ' ')
    .replace(/\bVO-[0-9A-F]{6,}\b/gi, ' ')
    .replace(/\b(?:SHA-?512|SHA-?256|BLOCKCHAIN ANCHORED|SEALED (?:ORIGINAL|DOCUMENT)|seal-[0-9a-f]{8,})\b/gi, ' ')
    .replace(/[0-9a-f]{10,}(?:…[0-9a-f]{8}\b)?/gi, ' ') // a shortened hash, its tail included
    .replace(/\d{4}-\d{2}-\d{2}(?:[ T]\d{2}:\d{2}(?::\d{2})?)?/g, ' ')
    .replace(/\b\d{1,2}\/\d{1,2}\/\d{4}(?:\s+\d{2}:\d{2}(?::\d{2})?)?/g, ' ') // the footer's own "04/08/2026 12:41:58"
    .replace(/\b\d{1,2} [A-Z][a-z]{2} \d{4} \d{2}:\d{2}:\d{2}/g, ' ')
    .replace(/\b(?:page\s+)?\d{1,4}\s*\/\s*\d{1,4}\b/gi, ' ')
    .replace(/[|…–—]/g, ' ');
  // Any word of three letters or any run of three digits outside the footer
  // is evidence: a signature line, a figures-only table, an account number,
  // an "Annexure A" divider all stay. Only a page with nothing else goes.
  if (/[a-zA-Z]{3,}/.test(rest) || /\d{3,}/.test(rest)) return false;
  return true;
}
function voExcludeFooterOnlyPages(textBlocks) {
  var pages = [];
  if (!textBlocks || textBlocks.length < 2) return { pages: pages, note: null };
  for (var i = 0; i < textBlocks.length; i++) {
    if (voIsFooterOnlyPage(textBlocks[i])) { pages.push(i + 1); textBlocks[i] = VO_FOOTER_PLACEHOLDER; }
  }
  if (!pages.length) return { pages: pages, note: null };
  var list = pages.length > 12 ? pages.slice(0, 12).join(', ') + ', … (' + pages.length + ' in total)' : pages.join(', ');
  return { pages: pages, note: 'Seal-footer pages: ' + pages.length + ' page(s) (' + list + ') carry only a seal footer as machine-readable text (an unread page image or a blank page); no finding can be anchored to them.' };
}

// ===================== SEAL FURNITURE =====================
// This platform prints a seal footer on every page it seals, and a bundle of
// previously sealed exhibits carries one on every page — with the seal's own
// date and time. Left in the text, the stamp reads as a date the document
// states ("30/09/2026 15:41:47", and "0/09/2026" once OCR drops the leading
// digit: 25 "impossible date" findings on the evidence-bundle-4 run), the
// timeline pins findings to the seal date, and the footer's words sit in
// every window the AI reads. The furniture is removed from every block AFTER
// the document boundaries have been read from it (voCacheDocSegs) and after
// footer-only pages have been recognised (voExcludeFooterOnlyPages). The
// "[OCR] " provenance prefix is kept. The last two patterns are backstops for
// a footer the recogniser mangled: a date-shaped token followed by a clock
// time is a stamp, never a stated date. Only the bounded platform manifest
// signature fields are stripped; text between them remains evidence.
var VO_SEAL_FURNITURE_RES = [
  /(?:VERUM\s+OMNIS\s+)?SHA-?512\s*\(\s*partial\s*\)\s*:\s*[0-9a-f]{12,}\s+(?:Verum\s+Omnis\s+)?Sealed\s+Evidence\s+Source\s*:\s*[^|]{1,120}?\.pdf(?:\s+Page\s+\d+\s+of\s+\d+)?/gi,
  /VERUM\s+OMNIS\s+SEALED\s+ORIGINAL\s*(?:[|—–-]\s*)?(?:Seal:\s*)?VO-[0-9A-F]{6,}[\s\S]{0,220}?\|\s*(?:page\s*)?\d{1,4}\s*\/\s*\d{1,4}(?![\/\d])(?:\s*\|\s*Chain:\s*\d+\s*prev)?/gi,
  /VERUM\s+OMNIS\s+SEALED\s+ORIGINAL\s*[—–-]*\s*scan\s+the\s+code\s+or\s+verify\s+at\s+verumglobal\.foundation\/verify\.html/gi,
  /Verum\s+Omnis\s+Sealed\s+Document\s+Source:[\s\S]{0,160}?Page\s+\d+\s+of\s+\d+\s+VERIFY\s+SEAL\s+VERUM\s+OMNIS\s+SEAL\s*\|[\s\S]{0,240}?\|\s*Constitution\s*\|\s*\d+/gi,
  /Blockchain\s+timestamping\s+via\s+OpenTimestamps\s+is\s+in\s+progress[^.]*\.(?:\s*[^.]*registration\s+pending\.)?/gi,
  /PRIVATE\s+SEAL\s*[-–—]+\s*FREE\s+TIER(?:\s*\|\s*Chain:\s*\d+\s*prev)?/gi,
  // The sealer's other footer family -- "✔ Patent Pending – Verum Omnis | SHA-512
  // (source): …" over "Verum Omnis Sealed Document / Source: <file> Page n of m /
  // VERUM OMNIS SEAL | seal-…". The existing block pattern expects the line to end
  // "| Constitution | n", so on a document sealed by the current build not one word
  // of the footer was stripped: the sworn affidavit of 2 July 2026 went into the
  // engine carrying its own seal id, page marker and hash as if they were the
  // record's words. This is the same defect as the §12.4 footer, one generation on.
  /✔?\s*Patent\s+Pending\s*[-–—]\s*Verum\s+Omnis(?:\s*\|\s*SHA-?512\s*\(source\)\s*:\s*[0-9a-f]{8,}(?:…|\.{2,3})?)?/gi,
  /SHA-?512\s+Hash\s+of\s+Source\s+Document\s*:\s*[0-9a-f]{64,}(?:\.{2,3})?/gi,
  /Scan\s+the\s+QR\s+to\s+retrieve\s+the\s+full\s+hash\s+string\.?/gi,
  /Verum\s+Omnis\s+Sealed\s+Document\s+Source:[\s\S]{0,160}?Page\s+\d+\s+of\s+\d+\s+VERUM\s+OMNIS\s+SEAL\s*\|[\s\S]{0,300}?\|\s*[0-9a-f]{6,}\s+\d{1,4}\s*\/\s*\d{1,4}(?![\d\/])/gi,
  /verumglobal\.foundation(?:\/verify\.html)?\s*\|\s*(?:OpenTimestamps(?:\s*:\s*verify\s+at\s+\/verify)?|Anchoring\s*:\s*not\s+performed|Anchored\s+(?:once\s+its\s+\.ots\s+receipt\s+is\s+issued|by\s+its\s+\.ots\s+receipt)\s+\(Bitcoin\s+normally\s+confirms\s+within\s+a\s+couple\s+of\s+hours\s+of\s+sealing\)|With\s+its\s+\.ots\s+receipt,\s+anchored\s+to\s+the\s+Bitcoin\s+blockchain\s+\(confirmation\s+normally\s+takes\s+a\s+couple\s+of\s+hours\))\s*\|\s*Patent\s+Pending/gi,
  /\b20\d{2}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}\s+UTC\b/g,
  // the brand line as OCR renders it (E read as 3, I as 1 or l, O as 0), through to the page marker, the tier line or the zone name
  /V[E3]RUM\s*[O0]MN[I1l]S\s*S[E3]AL[E3]D\s*[O0]R[I1l]G[I1l]NAL[\s\S]{0,230}?(?:\|\s*\d{1,4}\s*\/\s*\d{1,4}(?![\/\d])|Patent\s+Pending|Johannesburg)(?:\s*\|\s*page\s*\d{1,4}\s*\/\s*\d{1,4}(?![\/\d]))?(?:\s*\|\s*Chain:\s*\d+\s*prev)?/gi,
  /\bAfrica\/Johannesburg\b/g,
  /\bVERIFY\s+SEAL\b/g
];
// A date-shaped token (the day may have lost a digit to OCR) followed by a
// clock time: a stamp ONLY in the company of the footer's other words — the
// hash, the seal id, the zone name, the page marker. A bank line
// ("15/03/2024 10:30 POS purchase"), an email header ("Sent: 31/02/2024
// 14:32") or a till slip keeps its date: those are the record's own
// timestamps, and D03/D04 read them.
// The clock after a stamp date as OCR leaves it: "15:41:47", "1S:41:47",
// "15 41 47", "l5.41.47", "| 15:41:47". Only ever read in footer context.
var VO_CLOCK_AFTER_RE = /^\s*\|?\s*[\dOlIS]{1,2}[:. ]?[\dOlIS]{2}(?:[:. ][\dOlIS]{2})?/;
var VO_STAMP_RE = /(^|[^\d\/])(\d{0,2}\/\d{1,2}\/20\d{2}\s*\|?\s*[\dOlIS]{1,2}[:. ]?[\dOlIS]{2}(?:[:. ][\dOlIS]{2})?)/g;
var VO_FOOTER_CONTEXT_RE = /sha[\s-]*512|[0-9a-f]{12,}\.{2,3}|\bVO-[0-9A-Z]{4,}|africa\s*\/\s*johannes|s[e3]al[e3]d\s+[o0]r[i1l]g[i1l]nal|v[e3]rum\s+[o0]mn[i1l]s|opentimestamps|patent\s+pending|\|\s*\d{1,4}\s*\/\s*\d{1,4}\b/i;
function voIsStampContext(text, idx, len) {
  var t = String(text || '');
  return VO_FOOTER_CONTEXT_RE.test(t.slice(Math.max(0, idx - 100), Math.min(t.length, idx + len + 60)));
}
function voStripSealFurniture(text) {
  var s = String(text == null ? '' : text);
  var manifestSignature = /\bEVIDENCE\s+MANIFEST\s*&\s*CHAIN\s+OF\s+CUSTODY\b[\s\S]{0,600}?\bPrimary\s+Artifact\s*:[\s\S]{0,240}?\bArtifact\s+SHA-?512(?:\s*\([^)]{0,30}\))?\s*:\s*(?:[0-9a-f]{8,}(?:\.{2,})?)?/gi;
  s = s.replace(manifestSignature, function (block) {
    return block
      .replace(/\bEVIDENCE\s+MANIFEST\s*&\s*CHAIN\s+OF\s+CUSTODY\b/i, ' ')
      .replace(/\bPrimary\s+Artifact\s*:\s*[A-Za-z0-9._ -]{1,120}?\.pdf\b/i, ' ')
      .replace(/\bArtifact\s+SHA-?512(?:\s*\([^)]{0,30}\))?\s*:\s*(?:[0-9a-f]{8,}(?:\.{2,})?)?/i, ' ');
  });
  for (var i = 0; i < VO_SEAL_FURNITURE_RES.length; i++) s = s.replace(VO_SEAL_FURNITURE_RES[i], ' ');
  s = s.replace(VO_STAMP_RE, function (m, pre, stamp, offset) {
    return voIsStampContext(s, offset + pre.length, stamp.length) ? pre + ' ' : m;
  });
  return s;
}
function voStripSealFurnitureBlocks(textBlocks, affectedPages) {
  var changed = 0;
  if (!textBlocks) return 0;
  for (var i = 0; i < textBlocks.length; i++) {
    var before = String(textBlocks[i] || '');
    var after = voStripSealFurniture(before);
    if (after !== before) {
      textBlocks[i] = after;
      changed++;
      if (Array.isArray(affectedPages)) affectedPages.push(i + 1);
    }
  }
  return changed;
}

// ===================== SECONDARY SOURCES =====================
// A document that describes itself as an extract, summary or commentary
// prepared after the fact ("Extract prepared 30 Sept 2026 - pages
// reproduced…") is somebody's account of the record, not the record. The
// evidence-bundle-4 run sealed a "signature missing" finding and a goodwill
// denial on the words of such an extract (p.557). A finding whose every cited
// page sits in a secondary document is a LEAD — it moves to the engine notes
// and is never a finding; one with some pages there keeps its anchor at
// reduced weight, tagged, until the primary document is produced.
// A secondary document names itself as an account of the record: an extract,
// summary, synopsis, commentary, chronology or digest that was prepared,
// compiled, drafted, reproduced or annotated, or "pages reproduced". The
// primary record describes itself in the same words — a tax invoice "prepared
// for ABC Motors on 12 March 2024", a quotation "prepared for Mr Nel", annual
// financial statements "prepared on the historical cost basis", "notes to the
// financial statements" — and is never secondary: "prepared by/on/for + a
// date" on its own is not a title, "notes" and "analysis" count only as
// "notes on" and "analysis of", and a secondary noun that follows the name of
// a primary record ("Summary of significant accounting policies … prepared")
// is a heading inside that record.
// The gap between the noun and the verb tolerates an abbreviation period
// ("Extract from Mr. Bentz's affidavit, prepared", "Extract of pp. 12-15
// reproduced"); a participle needs no verb ("Extracted pages", "Summarised by
// counsel", "Commentary on the MOU"). The verb is captured so an auxiliary
// before it ("the financial statements have been prepared") can be told from
// the title's own participle ("Extract …, prepared 30 Sept 2026").
var VO_SECONDARY_TITLE_RE = /\b(?:extracts?|summary|synopsis|commentary|chronology|digest|notes?\s+on|analysis\s+of)\b(?:[^.]|\.(?=\s*\d)|\b(?:Mr|Mrs|Ms|Dr|pp|cl|no|para|adv|att)\.){0,60}?\b(prepared|compiled|drafted|reproduced|annotated|extracted|summaris(?:ed|ation))\b|\b(pages\s+reproduced|extracted\s+(?:pages|portions|from)|summaris(?:ed|ation)\s+(?:by|of)|commentary\s+on)\b/i;
// The record describing itself, read from the secondary noun to a little past
// the verb: a primary noun BEFORE the noun names the extract's source
// ("Franchise Agreement — Extract prepared …") and does not make it primary.
var VO_PRIMARY_RECORD_RE = /\b(?:tax\s+invoice|invoice\s+no|quotation|statement\s+of\s+account|bank\s+statement|account\s+summary|summary\s+of\s+(?:account|charges|transactions)|financial\s+statements|accounting\s+polic|historical\s+cost|going\s+concern|basis\s+of\s+preparation|in\s+accordance\s+with|certificate\s+of|valuation\s+report)\b/i;
var VO_SECONDARY_AUX_RE = /\b(?:have|has|had|been|are|is|was|were|be)\s+$/i;
// A quotation note ("Here is the exact wording of the relevant portions of
// the Franchise Agreement", p.444 of evidence-bundle-4) and a page compiled
// by an AI assistant are accounts of the record too.
var VO_QUOTATION_NOTE_RE = /\bhere\s+(?:is|are)\s+the\s+(?:exact\s+)?(?:wording|text|clauses?|portions?)\b|\bexact\s+wording\s+of\b|\bquoted\s+(?:below|verbatim)\b|\bverbatim\s+(?:extract|copy|wording|quotation)\b/i;
function voIsSecondaryHead(text) {
  var t = String(text || '');
  if (!t) return false;
  if (VO_QUOTATION_NOTE_RE.test(t) || VO_AI_COMPILED_RE.test(t)) return true;
  var m = VO_SECONDARY_TITLE_RE.exec(t);
  if (!m) return false;
  if (m[2]) return true; // a participle form needs no further reading
  var verb = m[1] || '';
  var beforeVerb = m[0].slice(0, m[0].length - verb.length);
  if (VO_SECONDARY_AUX_RE.test(beforeVerb)) return false;
  if (/\baccount\s+$/i.test(t.slice(Math.max(0, m.index - 12), m.index))) return false;
  var window = t.slice(m.index, Math.min(t.length, m.index + m[0].length + 60));
  return !VO_PRIMARY_RECORD_RE.test(window);
}
// A party's own submission about other sealed records ("Response to Public
// Protector Referral …", which quotes "the sealed Thongasi-AllFuels contract
// (Seal ID: VO-210B029F1A0B)") is an account of those records, not the
// record: its author's characterisations were sealed as three findings on the
// Public Protector submission run. Both cues are required — a submission
// title on the document's first page AND a citation of another Verum seal in
// its body (the document's own seal footer is stripped before this runs and
// reads "Seal:", never "Seal ID:").
var VO_SUBMISSION_HEAD_RE = /^\s*(?:response|submissions?|representations|written\s+representations|heads\s+of\s+argument)\s+(?:to|on|regarding|for|in\s+(?:response|reply)\s+to)\b/i;
// A pleading carries a court caption and is a primary record.
var VO_COURT_CAPTION_RE = /\bIN\s+THE\s+(?:HIGH|MAGISTRATES?'?|CONSTITUTIONAL|LABOUR|SUPREME|REGIONAL|DISTRICT|LAND|EQUALITY|TAX|COMPETITION)\b|\bCASE\s+(?:NO|NUMBER)\b/i;
// A page whose head opens a new record ends a cover submission: what follows
// (an annexure, an email, an invoice, a fresh "Page 1 of") is the record.
var VO_NEW_RECORD_HEAD_RE = /^\s*(?:annexure|annex|exhibit|appendix|schedule)\s+[A-Z0-9]|^\s*(?:from|sent)\s*:|^\s*tax\s+invoice\b|\bpage\s+1\s+of\s+\d+\b/i;
var VO_CITES_SEAL_RE = /\bseal(?:ed)?\s+(?:id|as|no\.?|number)\s*:?\s*VO-\s?[0-9A-F]{4}|\bquote\s+from\s+sealed\s+evidence\b/i;
// The last page of a party's submission that starts at `start` (0 when the
// head is not one): the submission runs to the page before the first page
// that opens a new record, and must cite another seal within that span. A
// cover submission in front of its annexures is secondary; the annexures are
// not (verification of this run: a whole bundle was demoted by its cover).
function voSubmissionSpan(blocks, start, end) {
  var head = String(blocks[start - 1] || '').replace(/\s+/g, ' ').slice(0, 300);
  if (!VO_SUBMISSION_HEAD_RE.test(head) || VO_COURT_CAPTION_RE.test(head)) return 0;
  var last = start;
  for (var p = start + 1; p <= end; p++) {
    if (VO_NEW_RECORD_HEAD_RE.test(String(blocks[p - 1] || '').replace(/\s+/g, ' ').slice(0, 300))) break;
    last = p;
  }
  for (var q = start; q <= last; q++) if (VO_CITES_SEAL_RE.test(String(blocks[q - 1] || '').replace(/\s+/g, ' '))) return last;
  return 0;
}
function voIsSubmissionOnSealed(head, blocks, start, end) { return voSubmissionSpan(blocks, start, end) > 0; }
var VO_SECONDARY_NOTE = function (pages) { return ' [secondary source on p. ' + pages.join(', ') + ': an extract or commentary prepared after the fact, not the primary record — verify against the primary document]'; };
// Stated documents are tested by title and first-page head. Pages no stated
// document covers (a one-document file, a run shorter than three pages, an
// orphan page between two documents) are tested by their own head, so an
// extract sealed on its own is secondary from its first page to its last.
// A Verum Omnis analysis is an account of the record wherever it sits, not
// only on the pages that carry its masthead. The evidence-bundle-7-docs
// exhibit VO-553451FF1282 (pp. 9-57) was the founder's own compilation: a
// "Verum Omnis Forensic Narrative" (masthead on p. 9 only, set aside), its
// continuation pages 10-18, a 30-page report (set aside by its running
// title), and a "Verum Omnis — CCT 19/20 Google Drive Index • Page N of 9".
// Three of its four sealed findings rested on pp. 13-17 and 52-54 — the
// narrative's and the index's own words. So: (a) the pages of a stated
// document whose first page was set aside as a Verum Omnis report are its
// continuation, secondary up to the first page that opens a new record; and
// (b) a page whose own running title names a Verum Omnis analysis document
// ("Verum Omnis — <title> Index/Narrative/Report… • Page N of M") is
// secondary. Their findings become leads to verify against the primary record.
var VO_REPORT_PLACEHOLDER_HEAD_RE = /^\s*prior verum omnis report page excluded\./;
var VO_GENERIC_ANALYSIS_PLACEHOLDER_HEAD_RE = /^\s*prior analysis page excluded\./i;
// Marks of a page written about the record rather than being it: this
// platform's name, a Verum Omnis seal id cited in the text (the seal footers
// are stripped before this runs), a bundle-page citation ("bundle pp 290") or
// a compiled-bundle exhibit label ("CB9").
var VO_ANALYSIS_SIGNAL_RE = /\bVerum\s+Omnis\b|\bVO-\s?[0-9A-F]{12}\b|\bCB\s?\d{1,3}\b|\bbundle\s+pp?\.?\s*\d/i;
var VO_ANALYSIS_RUNNING_TITLE_RE = /\bVerum\s+Omnis\s*[—–-]\s*[^•|]{3,90}?\b(?:index|narrative|report|summary|analysis|chronology|brief|submission|timeline)\b[^•|]{0,40}•\s*page\s+\d{1,4}\s+of\s+\d{1,4}\b/i;
function voIsVerumAnalysisPage(text) {
  var t = String(text || '').replace(/\s+/g, ' ');
  return VO_ANALYSIS_RUNNING_TITLE_RE.test(t) && voHasIndependentAnalysisContent(t);
}
function voSecondarySegments(segs, textBlocks) {
  var out = [], list = segs || [], blocks = textBlocks || [], covered = {};
  var headOf = function (p) { return String(blocks[p - 1] || '').replace(/\s+/g, ' ').slice(0, 300); };
  for (var d = 0; d < list.length; d++) {
    var seg = list[d];
    for (var c = seg.start; c <= seg.end; c++) covered[c] = true;
    var head = headOf(seg.start);
    if (VO_GENERIC_ANALYSIS_PLACEHOLDER_HEAD_RE.test(head)) {
      var genericEnd = seg.start;
      for (var gp = seg.start + 1; gp <= seg.end; gp++) {
        var genericText = String(blocks[gp - 1] || '');
        var genericHead = headOf(gp);
        if (VO_PRIMARY_RECORD_HEAD_RE.test(genericHead) || VO_NEW_RECORD_HEAD_RE.test(genericHead)) break;
        if (VO_GENERIC_ANALYSIS_PLACEHOLDER_HEAD_RE.test(genericHead) ||
            VO_REPORT_PLACEHOLDER_HEAD_RE.test(genericHead) ||
            voIsSecondaryAnalysisContinuation(genericText)) {
          genericEnd = gp;
          continue;
        }
        break;
      }
      out.push({ start: seg.start, end: genericEnd, title: 'Prior analysis report', analysis: true });
      for (var gr = genericEnd + 1; gr <= seg.end; gr++) delete covered[gr];
      continue;
    }
    if (VO_REPORT_PLACEHOLDER_HEAD_RE.test(head)) {
      // A continuation page must carry its own mark of being written about
      // the record (VO_ANALYSIS_SIGNAL_RE): the narrative's pages 10-18 each
      // cite the bundle's exhibits ("CB9, bundle pp 290-293") or other seals.
      // A page without one is evidence sealed with the report — a chat, a
      // letter, a statement — and is read as the record (a lookalike domain
      // on such pages was turned into a lead by the first version of this
      // rule; the review of 5 October 2026).
      // Each page is judged on its own mark, up to the first page that opens
      // a new record: a continuation page without one does not end the
      // analysis (Combine 06 April 2026: pp. 10-31 of a 24-page Verum Omnis
      // analysis were scanned as the record because one early page carried
      // no exhibit citation, and its p. 12 was sealed as a CT45 finding).
      var vStop = seg.end;
      for (var vp = seg.start + 1; vp <= seg.end; vp++) { if (VO_NEW_RECORD_HEAD_RE.test(headOf(vp))) { vStop = vp - 1; break; } }
      var vRun = null;
      for (var vq = seg.start + 1; vq <= vStop; vq++) {
        if (VO_ANALYSIS_SIGNAL_RE.test(String(blocks[vq - 1] || '').replace(/\s+/g, ' '))) {
          if (vRun && vRun.end === vq - 1) vRun.end = vq;
          else { vRun = { start: vq, end: vq, title: 'Verum Omnis analysis (its first page set aside)', analysis: true }; out.push(vRun); }
        }
      }
      // The pages after it in the same exhibit are tested page by page below.
      for (var vr = seg.start + 1; vr <= seg.end; vr++) delete covered[vr];
      continue;
    }
    if (!(voIsSecondaryHead(seg.title) || voIsSecondaryHead(head))) {
      var subEnd = voSubmissionSpan(blocks, seg.start, seg.end);
      if (subEnd) out.push({ start: seg.start, end: subEnd, title: String(seg.title || head).replace(/\s+/g, ' ').trim().slice(0, 80), submission: true });
      continue;
    }
    out.push({ start: seg.start, end: seg.end, title: String(seg.title || head).replace(/\s+/g, ' ').trim().slice(0, 80) });
  }
  if (!list.length && blocks.length && voIsSecondaryHead(headOf(1))) {
    return [{ start: 1, end: blocks.length, title: headOf(1).trim().slice(0, 80) }];
  }
  if (!list.length && blocks.length) {
    var subEnd1 = voSubmissionSpan(blocks, 1, blocks.length);
    if (subEnd1) {
      out.push({ start: 1, end: subEnd1, title: headOf(1).trim().slice(0, 80), submission: true });
      for (var sc = 1; sc <= subEnd1; sc++) covered[sc] = true;
    }
  }
  // A page carrying a Verum Omnis analysis's running title is secondary
  // wherever it sits (b); consecutive pages join one segment.
  var inOut = function (p) { for (var k = 0; k < out.length; k++) if (p >= out[k].start && p <= out[k].end) return true; return false; };
  for (var genericPage = 1; genericPage <= blocks.length; genericPage++) {
    if (covered[genericPage] || inOut(genericPage) ||
        !VO_GENERIC_ANALYSIS_PLACEHOLDER_HEAD_RE.test(headOf(genericPage))) continue;
    var genericRunEnd = genericPage;
    for (var genericNext = genericPage + 1; genericNext <= blocks.length; genericNext++) {
      var nextText = String(blocks[genericNext - 1] || '');
      var nextHead = headOf(genericNext);
      if (VO_PRIMARY_RECORD_HEAD_RE.test(nextHead) || VO_NEW_RECORD_HEAD_RE.test(nextHead)) break;
      if (VO_GENERIC_ANALYSIS_PLACEHOLDER_HEAD_RE.test(nextHead) ||
          VO_REPORT_PLACEHOLDER_HEAD_RE.test(nextHead) ||
          voIsSecondaryAnalysisContinuation(nextText)) {
        genericRunEnd = genericNext;
        continue;
      }
      break;
    }
    out.push({ start: genericPage, end: genericRunEnd, title: 'Prior analysis report', analysis: true });
    for (var genericCovered = genericPage; genericCovered <= genericRunEnd; genericCovered++) covered[genericCovered] = true;
    genericPage = genericRunEnd;
  }
  for (var vpg = 1; vpg <= blocks.length; vpg++) {
    if (inOut(vpg) || !voIsVerumAnalysisPage(blocks[vpg - 1])) continue;
    covered[vpg] = true;
    var lastV = out.length ? out[out.length - 1] : null;
    if (lastV && lastV.analysis && lastV.end === vpg - 1) { lastV.end = vpg; continue; }
    out.push({ start: vpg, end: vpg, title: 'Verum Omnis analysis (its running title names it)', analysis: true });
  }
  for (var p = 1; p <= blocks.length; p++) {
    if (covered[p]) continue;
    var h = headOf(p);
    if (!voIsSecondaryHead(h)) continue;
    var last = out.length ? out[out.length - 1] : null;
    if (last && last.orphan && last.end === p - 1) { last.end = p; continue; }
    out.push({ start: p, end: p, title: h.trim().slice(0, 80), orphan: true });
  }
  out.sort(function (a, b) { return a.start - b.start; });
  return out;
}
function voSecondaryPages(segs, textBlocks) {
  var out = [], list = voSecondarySegments(segs, textBlocks);
  for (var d = 0; d < list.length; d++) for (var p = list[d].start; p <= list[d].end; p++) out.push(p);
  return out;
}

// A page whose text carries chat-style markdown markup is a rendered analysis
// — a pasted AI-assistant transcript or compiled commentary — not the record.
// Evidence documents (contracts, emails, invoices, affidavits) never carry
// literal "**" bold markers; printed LLM output does. On the 3 October 2026
// Greensky run, an AI case summary bound into the bundle four times
// ("Forensic Finding:** This is an explicit admission of guilt…", pp. 5, 63,
// 143, 272) was sealed as a CT01 finding, its heading became the party
// "Forensic Finding", and its date entered the timeline. Two bold pairs, or a
// single heading-colon-into-bold ("Finding:**" — OCR often loses the opening
// pair), mark the page; the classification is disclosed and the page's claims
// become leads to verify against the primary record (voDemoteSecondarySource).
// The signals are markdown STRUCTURE, never bare asterisks: a bold pair must
// WRAP words ("**Key Findings**"), because bare "**" counts also live on
// genuine evidence — masked card numbers ("**** **** **** 1234"), PIN
// masking ("PIN:****"), fax separator runs, code exponents ("2**8") and
// footnote markers ("Fees** include VAT") are all primary-record text
// (Greensky rerun review). The heading-colon-into-bold form ("Finding:**
// This is…") must be followed by text, not more asterisks; "##" headings
// (two to four hashes — a shell comment's single "#" never counts) add a
// signal for an analysis whose bold marks OCR dropped. Two signals mark the
// page; the "X:** text" form is distinctive enough to mark it alone.
function voMarkdownAnalysisPages(textBlocks) {
  var out = [];
  for (var i = 0; i < (textBlocks || []).length; i++) {
    var t = String(textBlocks[i] || '');
    if (t.indexOf('*') === -1 && t.indexOf('#') === -1) continue;
    var boldPairs = (t.match(/\*\*[A-Za-z][^*\n]{0,60}[A-Za-z.!?:]\*\*/g) || []).length;
    var colonBold = /[A-Za-z]\s?:\*\*\s*[A-Za-z]/.test(t) ? 1 : 0;
    // Extracted page text is often space-joined, so a heading is recognised
    // after any whitespace, not only a line start.
    var hashHeads = (t.match(/(^|\s)#{2,4}\s+[A-Za-z]/g) || []).length;
    if (hashHeads > 2) hashHeads = 2;
    if (boldPairs + hashHeads >= 2 || colonBold) out.push(i + 1);
  }
  return out;
}
// The note names each secondary document and its page range, so a reader can
// see which pages the leads sit on: ' (p. 540-580: "Extract prepared …")'.
function voSecondaryWhere(secSegs) {
  var parts = [];
  for (var d = 0; d < (secSegs || []).length; d++) {
    var g = secSegs[d];
    parts.push('p. ' + (g.start === g.end ? g.start : g.start + '-' + g.end) + ': "' + g.title + '"');
  }
  return parts.length ? ' (' + parts.join('; ') + ')' : '';
}
// A D17 near-empty-page finding every page of which has no text layer of its
// own and was rendered for OCR is a reading limit, not a format anomaly: it
// becomes an engine note naming the page (Combine 06 April 2026). D17 now emits
// CT54; legacy CT26 input remains supported. D08A's separate unreadable-run CT54
// stays a finding. A thin page the OCR pass did not render keeps the D17 check.
function voImageOnlyCt26ToNotes(findings, imageOnlyPages) {
  var kept = [], notes = [];
  for (var i = 0; i < (findings || []).length; i++) {
    var f = findings[i];
    var d17NearEmpty = f && (f.type === 'CT26' || (f.type === 'CT54' && /near-empty|nearly empty/i.test(String(f.evidence || ''))));
    if (!d17NearEmpty) { kept.push(f); continue; }
    var fp = voFindingPages(f);
    if (!fp.length || !fp.every(function (pg) { return (imageOnlyPages || []).indexOf(pg) !== -1; })) { kept.push(f); continue; }
    notes.push({ type: f.type, location: f.location || '', text: (fp.length === 1 ? 'Page ' + fp[0] + ' has' : 'Pages ' + fp.join(', ') + ' have') + ' no text layer of its own and was rendered for OCR, which recovered little or no legible text (blank, photographic, or print too poor to read): a reading limit, not a finding. Read the page itself.' });
  }
  return { kept: kept, notes: notes };
}
function voDemoteSecondarySource(findings, secondaryPages) {
  var leads = [], kept = [], capped = 0;
  if (!Array.isArray(findings)) return { kept: findings, leads: leads, capped: capped };
  if (!Array.isArray(secondaryPages) || !secondaryPages.length) return { kept: findings, leads: leads, capped: capped };
  for (var i = 0; i < findings.length; i++) {
    var f = findings[i];
    if (!f) continue;
    var pages = voFindingPages(f);
    if (!pages.length || f.contextOnly) { kept.push(f); continue; }
    var sec = [];
    for (var p = 0; p < pages.length; p++) if (secondaryPages.indexOf(pages[p]) !== -1) sec.push(pages[p]);
    if (!sec.length) { kept.push(f); continue; }
    // A finding of two halves ("Page 12 vs Page 557") with either half on a
    // secondary page is a contradiction between the record and an account
    // of the record, not of the record: a lead, never a finding.
    if (sec.length === pages.length || /\bvs\b/i.test(String(f.location || ''))) { f.secondaryLead = true; leads.push(f); continue; }
    if (f.severity > 2) f.severity = 2;
    f.secondaryCapped = true;
    if (String(f.evidence || '').indexOf('[secondary source on p.') === -1) f.evidence = (f.evidence || '') + VO_SECONDARY_NOTE(sec);
    capped++;
    kept.push(f);
  }
  return { kept: kept, leads: leads, capped: capped };
}

// Format checks read characters, and OCR guesses characters. A finding of a
// character-sensitive type (registration, VAT, identity and account numbers,
// section numbers, definitions, figures, dates, signature marks) whose EVERY
// cited page was OCR-recovered is held at severity 2 with the reason on the
// finding, until the quoted characters are verified against the page image.
// CT15/CT22 (an invoice's own arithmetic) are figures too: the
// evidence-bundle-4 run sealed "stated R1.08" from an OCR'd invoice at full
// weight because they were missing here.
var VO_OCR_FORMAT_TYPES = { CT02: 1, CT03: 1, CT08: 1, CT09: 1, CT13: 1, CT15: 1, CT18: 1, CT19: 1, CT20: 1, CT22: 1, CT23: 1, CT33: 1 };
var VO_OCR_CAP_NOTE = ' [OCR page: weight reduced until the quoted characters are verified against the page image]';
// A contradiction anchored only on OCR-recovered pages (CT01, CT44, CT45 …)
// is held below the serious line (severity 3) until a person has read the
// page image: an OCR-recovered contradiction never heads the executive
// summary (evidence-bundle-4 critique, founder direction 14 applied to
// every type, not only the format checks).
// Below this recogniser confidence (0-100) an invoice's figures are a note.
var VO_OCR_FIGURE_MIN_CONFIDENCE = 60;
var VO_OCR_HELD_NOTE = ' [OCR-recovered pages only: held below serious until the quoted wording is verified against the page image]';
// A page of typed text may also hold a picture whose words OCR read. A finding on such a
// page rests on OCR when a word or figure it quotes stands in the picture and not in the
// typed text. pictureText: { page: words of its pictures }; pageTexts: the pages, 0-based,
// typed text first, then VO_PICTURE_MARK and the picture's words.
var VO_PICTURE_MARK = ' [OCR of a picture on this page] ';
function voRestsOnPicture(f, page, pictureText, pageTexts) {
  var pic = pictureText && pictureText[page];
  if (!pic) return false;
  var words = function (t) { return String(t || '').toLowerCase().match(/[a-z\u00C0-\u024F]{4,}|\d[\d.,\/:-]*\d|\d/g) || []; };
  var typed = {}, drawn = {}, i, w;
  w = words(String((pageTexts || [])[page - 1] || '').split(VO_PICTURE_MARK)[0]);
  for (i = 0; i < w.length; i++) typed[w[i]] = true;
  w = words(pic);
  for (i = 0; i < w.length; i++) if (!typed[w[i]]) drawn[w[i]] = true;
  var said = String(f.evidence || ''), quotes = said.match(/["\u201C][^"\u201C\u201D]{3,}["\u201D]/g);
  w = words(quotes ? quotes.join(' ') : said.replace(/[A-Za-z\u00C0-\u024F]+/g, ' '));
  for (i = 0; i < w.length; i++) if (Object.prototype.hasOwnProperty.call(drawn, w[i])) return true;
  return false;
}
function voCapOcrFormatFindings(findings, ocrPages, pictureText, pageTexts) {
  var capped = 0, types = [], held = 0, heldTypes = [];
  if (!Array.isArray(findings) || !Array.isArray(ocrPages) || (!ocrPages.length && !pictureText)) return { capped: 0, types: types, held: 0, heldTypes: heldTypes };
  for (var i = 0; i < findings.length; i++) {
    var f = findings[i];
    if (!f) continue;
    var pages = voFindingPages(f);
    if (!pages.length) continue;
    var allOcr = true, onPicture = [];
    for (var p = 0; p < pages.length; p++) {
      if (ocrPages.indexOf(pages[p]) !== -1) continue;
      if (voRestsOnPicture(f, pages[p], pictureText, pageTexts)) onPicture.push(pages[p]); else allOcr = false;
    }
    if (onPicture.length) f.picturePages = onPicture;
    if (!allOcr) continue;
    // Every finding anchored only on OCR-recovered pages is marked, whatever
    // its type or severity: the report counts such findings apart.
    f.ocrAnchored = true;
    // A signed-package phrase rule matched words, not characters: the cap's
    // reason does not apply to it, and the report still counts it apart.
    if (f.packageRule) continue;
    if (!VO_OCR_FORMAT_TYPES[f.type]) {
      if (!(f.severity > 3)) continue;
      f.severity = 3;
      f.ocrCapped = true;
      f.ocrHeld = true;
      if (String(f.evidence || '').indexOf(VO_OCR_HELD_NOTE) === -1) f.evidence = (f.evidence || '') + VO_OCR_HELD_NOTE;
      held++;
      if (heldTypes.indexOf(f.type) === -1) heldTypes.push(f.type);
      continue;
    }
    if (!(f.severity > 2)) continue;
    f.severity = 2;
    f.ocrCapped = true;
    if (String(f.evidence || '').indexOf(VO_OCR_CAP_NOTE) === -1) f.evidence = (f.evidence || '') + VO_OCR_CAP_NOTE;
    capped++;
    if (types.indexOf(f.type) === -1) types.push(f.type);
  }
  return { capped: capped, types: types, held: held, heldTypes: heldTypes };
}

// OCR debris is not evidence. A passage counts as garbled when it carries
// symbols no typed document uses ("2012/22¢ pu pees = CHL ein sr"), or runs of
// five consonants, or several short digit-letter fragments — the marks a
// scanned page leaves when the recogniser guessed. Detectors that validate a
// FORMAT (registration numbers, definitions) stay silent on such text rather
// than turn a mis-read into a finding; the page is still named in the report's
// OCR provenance for a person to read.
// Typed documents draw bullets, pipes, section signs, dashes and quotes as
// text; those are not debris. Debris is a character outside the Latin-1 and
// general-punctuation ranges, a cent sign, a stray "=", a brace or a
// backslash, a run of six consonants, or a short digit-letter fragment that
// is not an ordinal (1st), an amount (R5) or a clause reference (12a, a2).
var VO_GARBLE_SYMBOL = /[^\x20-\x7E -ÿ‐-‧‰-⁞]|[¢¦^{}\\=]/;
function voLooksGarbled(text) {
  var t = String(text || '');
  if (!t.trim()) return false;
  var tokens = t.split(/\s+/).filter(Boolean);
  var bad = 0;
  for (var i = 0; i < tokens.length; i++) {
    var w = tokens[i];
    if (VO_GARBLE_SYMBOL.test(w)) { bad += 1; continue; }
    var letters = w.replace(/[^a-z]/gi, '');
    if (/[bcdfghjklmnpqrstvwxz]{6,}/i.test(letters) && !/(?:ghts|ngths|tchs|rths)$/i.test(letters)) { bad += 1; continue; }
    if (/^(?=.*\d)(?=.*[a-z])[a-z0-9]{2,3}$/i.test(w) && !/^\d+(?:st|nd|rd|th)$/i.test(w) && !/^(?:R|N|P|K|ZAR|USD|GBP|EUR)\d+$/i.test(w) && !/^\d+[a-z]$/i.test(w) && !/^[a-z]\d+$/i.test(w)) bad += 1;
  }
  return bad >= 3 || (bad >= 2 && bad / tokens.length > 0.2);
}

// ---- Capture-OCR text-layer classification (Brief R, R2) -------------------
// A filed record's pages can carry an embedded text layer written by a phone
// or scanner capture pass (the filing party's own OCR), not by this engine's
// rescue. That layer is treated by extraction as born-digital text, so a
// misread reads as a finding at full weight. The page-level check below reads
// the whole page: a capture layer carries a steady scatter of misread tokens,
// where a typed page carries essentially none. Pages over the line are marked
// exactly as if the engine's own OCR had recovered them ("[OCR] " prefix and
// the ocrPages registry), so every existing guard that already trusts only
// clean text — the registration-number twin repair, the lookalike-domain text
// requirement, the OCR severity cap — engages for them unchanged.
// The per-token test reuses the window-level debris rules above and adds the
// two shapes a capture pass produces at length: a digit seated inside an
// alpha word of five letters or more ("w0rld", "Dux8Au" — clause references
// like "s12B" are too short to match), and a character repeated four times
// inside a word. Amounts (R1258), ordinals (1st), dates and references are
// never debris.
function voCaptureOcrTokenIsDebris(w) {
  if (VO_GARBLE_SYMBOL.test(w)) return true;
  var letters = w.replace(/[^a-z]/gi, '');
  if (/[bcdfghjklmnpqrstvwxz]{6,}/i.test(letters) && !/(?:ghts|ngths|tchs|rths)$/i.test(letters)) return true;
  if (/^(?=.*\d)(?=.*[a-z])[a-z0-9]{2,3}$/i.test(w) && !/^\d+(?:st|nd|rd|th)$/i.test(w) && !/^(?:R|N|P|K|ZAR|USD|GBP|EUR)\d+$/i.test(w) && !/^\d+[a-z]$/i.test(w) && !/^[a-z]\d+$/i.test(w)) return true;
  // A digit with letters on both sides inside a token of five or more
  // characters is a misread glyph, not a reference (references run letter-
  // then-digits, or digits alone).
  if (/^[('"“‘\[]*s\d+[a-z]?(?:\([a-z0-9]+\))*[)\]"'”’.,;:]*$/i.test(w)) return false;
  if (w.length >= 5 && /[a-zA-Z]\d+[a-zA-Z]/.test(w)) return true;
  // Four or more repeats of one letter inside a token ("loooong") — a plain
  // backreference test; a leading [a-zA-Z]* here only bought quadratic
  // backtracking on long tokens, never a different verdict.
  if (/([a-zA-Z])\1{3,}/.test(w)) return true;
  return false;
}
var VO_CAPTURE_OCR_MIN_TOKENS = 80;
var VO_CAPTURE_OCR_MIN_DEBRIS = 6;
var VO_CAPTURE_OCR_MIN_RATIO = 0.05;
function voDetectCaptureOcrPages(textBlocks) {
  var pages = [];
  if (!Array.isArray(textBlocks)) return pages;
  for (var i = 0; i < textBlocks.length; i++) {
    var t = String(textBlocks[i] || '');
    if (/^\s*\[OCR\]/.test(t)) continue; // already engine-recovered: marked
    var tokens = t.split(/\s+/).filter(Boolean);
    if (tokens.length < VO_CAPTURE_OCR_MIN_TOKENS) continue;
    var debris = 0;
    for (var k = 0; k < tokens.length; k++) if (voCaptureOcrTokenIsDebris(tokens[k])) debris++;
    if (debris >= VO_CAPTURE_OCR_MIN_DEBRIS && debris / tokens.length >= VO_CAPTURE_OCR_MIN_RATIO) pages.push(i + 1);
  }
  return pages;
}

var VO_ANCHOR_EXEMPT_LOC = /metadata|pdf structure|pages \d/i;

// ---- CT06 entity-overlap guard (Brief R, R4) --------------------------------
// "My camera" beside "Sunbird Packaging camera" is one asset with two
// owners; "my only" beside "Only contract" is a modifier misread as an asset
// and an adverb misread as an entity. The guard normalizes both propositions
// (lowercase, punctuation stripped, stopwords and the fixed modifier stoplist
// removed), then scores token-set overlap: the pair is suppressed when the
// shared set is empty, when Jaccard overlap falls below 0.2, or when the
// shared tokens are numeric/unit tokens only (ruling, issue #379).
var VO_CT06_STOPWORDS = { the: 1, a: 1, an: 1, of: 1, to: 1, in: 1, for: 1, on: 1, at: 1, by: 1, with: 1, from: 1, and: 1, or: 1, is: 1, was: 1, are: 1, were: 1, be: 1, been: 1, it: 1, its: 1, this: 1, that: 1, these: 1, those: 1, as: 1, my: 1, his: 1, her: 1, their: 1, our: 1, your: 1 };
var VO_CT06_MODIFIERS = { only: 1, each: 1, any: 1, all: 1, same: 1, every: 1, no: 1, not: 1 };
var VO_CT06_UNIT_TOKEN = /^[\d.,]+$|^(?:r|zar|usd|gbp|eur|kg|km|cm|mm|ml)$/i;
// Head nouns that name a container or a format rather than a thing that can be
// owned. Two documents are not one asset.
var VO_CT06_CONTAINER_HEAD = { file: 1, files: 1, format: 1, formats: 1, document: 1, documents: 1, record: 1, records: 1, report: 1, reports: 1, bundle: 1, bundles: 1, copy: 1, copies: 1, version: 1, versions: 1, set: 1, list: 1, listing: 1, extract: 1, extracts: 1, printout: 1, scan: 1, scans: 1, dataset: 1, data: 1, archive: 1, folder: 1, pdf: 1, email: 1, message: 1, correspondence: 1, narrative: 1, submission: 1, exhibit: 1, annexure: 1 };
function voCt06Tokens(s) {
  var out = [], seen = {};
  var parts = String(s || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/);
  for (var i = 0; i < parts.length; i++) {
    var w = parts[i];
    if (!w || VO_CT06_STOPWORDS[w] || VO_CT06_MODIFIERS[w] || seen[w]) continue;
    seen[w] = 1;
    out.push(w);
  }
  return out;
}
function voCt06Overlap(personalPhrase, entityPhrase) {
  var a = voCt06Tokens(personalPhrase), b = voCt06Tokens(entityPhrase);
  var bSet = {}, shared = [];
  for (var i = 0; i < b.length; i++) bSet[b[i]] = 1;
  for (var j = 0; j < a.length; j++) if (bSet[a[j]]) shared.push(a[j]);
  var union = a.length + b.length - shared.length;
  var score = union ? shared.length / union : 0;
  var sharedNumericOnly = shared.length > 0;
  for (var k = 0; k < shared.length; k++) if (!VO_CT06_UNIT_TOKEN.test(shared[k])) { sharedNumericOnly = false; break; }
  // Suppress: empty intersection, overlap below 0.2, or numeric/unit-only
  // shared tokens. Keep: overlap >= 0.2 with at least one shared non-numeric
  // content token.
  var keep = shared.length > 0 && score >= 0.2 && !sharedNumericOnly;
  return { score: score, shared: shared, keep: keep };
}
// The head noun is the word immediately after the asset in the matched quote
// ("forensic file" -> "file", "forensic format" -> "format"). Absent when the
// asset is followed by punctuation or the quote ends ("my camera, valued ...").
// Function words that can follow a noun without being the head of a noun
// phrase ("my car is ..."). They are not head nouns and never disambiguate.
var VO_CT06_HEAD_STOP = { is: 1, are: 1, was: 1, were: 1, be: 1, been: 1, being: 1, to: 1, of: 1, and: 1, or: 1, in: 1, on: 1, at: 1, for: 1, with: 1, by: 1, from: 1, that: 1, which: 1, who: 1, as: 1, it: 1, its: 1, this: 1, these: 1, those: 1, has: 1, have: 1, had: 1, not: 1, no: 1, a: 1, an: 1, the: 1, his: 1, her: 1, their: 1, our: 1, my: 1, your: 1, will: 1, shall: 1, may: 1, can: 1, then: 1, than: 1, so: 1, if: 1, when: 1, while: 1, but: 1 };
function voCt06HeadNoun(quote, asset) {
  if (!asset) return null;
  // Two-character heads count: the Southbridge run paired "my forensic AI
  // platform" with "the Verum Omnis forensic system" and the co-reference guard
  // did not fire, because the word after the asset on the personal side is
  // "AI" and the pattern demanded three characters. The next word is whatever
  // follows, and a function word is not a head noun.
  var m = new RegExp('\\b' + asset + '\\s+([A-Za-z][A-Za-z-]{1,20})\\b').exec(String(quote || ''));
  if (!m) return null;
  var head = m[1].toLowerCase();
  return VO_CT06_HEAD_STOP[head] ? null : head;
}
function voEnforceAnchorRule(findings) {
  var kept = [], unanchored = [];
  for (var ua = 0; ua < findings.length; ua++) {
    var uf = findings[ua];
    if (!uf) continue;
    var uloc = String(uf.location || '');
    if (/page\s*\d/i.test(uloc) || VO_ANCHOR_EXEMPT_LOC.test(uloc)) { kept.push(uf); continue; }
    uf.unanchored = true;
    unanchored.push(uf);
  }
  return { kept: kept, unanchored: unanchored };
}

// ===================== EXTRACTION GAPS (Phase 1, Directive 6) =====================
// Every place the engine could not read, could not trust what it read, or set a
// candidate aside for reasons of extraction quality is disclosed as a structured
// diagnostic, never dropped silently. An extraction gap is NOT a finding: it
// states where a person must look, never what is there. Deterministic: built
// only from the run's own inputs, with a fixed kind order and sorted pages.
var VO_EXTRACTION_GAP_KINDS = ['RAW_TEXT_FALLBACK', 'OCR_FAILED', 'UNREAD_PAGE', 'UNREAD_PICTURE', 'LOW_CONFIDENCE_OCR',
  'OCR_CANDIDATE_WITHHELD', 'UNRESOLVED_ANCHOR', 'AMBIGUOUS_DATE'];
var VO_UNREAD_REASONS = [
  ['capped', 'ocr_cap', 'image-only page beyond the on-device OCR limit; never converted to text'],
  ['timedOut', 'ocr_timeout', 'exceeded the per-page OCR time limit; reading was stopped'],
  ['renderFailed', 'render_failed', 'could not be rendered for OCR'],
  ['noText', 'no_legible_text', 'rendered for OCR but no legible text was recovered'],
  ['footerOnly', 'footer_only', 'carries only a seal footer as machine-readable text']
];
var VO_AMBIGUOUS_DATE_MAX_PER_PAGE = 5;
function voSortedPages(list) {
  var out = [];
  for (var i = 0; i < (list || []).length; i++) {
    var n = parseInt(list[i], 10);
    if (n > 0 && out.indexOf(n) === -1) out.push(n);
  }
  return out.sort(function (a, b) { return a - b; });
}
// Numeric day/month dates whose convention the record does not fix. A token
// such as 06/04/2026 is 6 April (day first) or 4 June (month first). The bundle
// fixes the convention only when its other numeric dates use exactly one of the
// two (a first field above 12 is day-first; a second field above 12 is
// month-first). The engine never chooses a reading here: it names the token and
// its page for a person to read in context. No lookbehind (Safari < 16.4).
function voAmbiguousDateGaps(textBlocks, skipPages) {
  var skip = {};
  for (var s = 0; s < (skipPages || []).length; s++) skip[skipPages[s]] = true;
  var re = /(^|[^0-9.\/-])(\d{1,2})([\/.-])(\d{1,2})\3((?:19|20)\d{2})(?![0-9])/g;
  var dmy = false, mdy = false, perPage = [];
  for (var p = 0; p < (textBlocks || []).length; p++) {
    // A skipped page (prior analysis, template) is not the record: it neither
    // raises a gap nor fixes the record's date convention.
    if (skip[p + 1]) continue;
    var text = String(textBlocks[p] || ''), m, seen = {}, tokens = [];
    re.lastIndex = 0;
    while ((m = re.exec(text)) !== null) {
      var a = parseInt(m[2], 10), b = parseInt(m[4], 10);
      if (a < 1 || b < 1 || a > 31 || b > 31) continue;
      if (a > 12 && b <= 12) dmy = true;
      else if (b > 12 && a <= 12) mdy = true;
      else if (a <= 12 && b <= 12 && a !== b) {
        var tok = m[2] + m[3] + m[4] + m[3] + m[5];
        if (!seen[tok]) { seen[tok] = true; tokens.push(tok); }
      }
    }
    if (tokens.length) perPage.push({ page: p + 1, tokens: tokens });
  }
  if (dmy !== mdy) return [];
  var basis = (dmy && mdy)
    ? 'the bundle uses both day-first and month-first numeric dates elsewhere'
    : 'no unambiguous numeric date in the bundle fixes day-first or month-first';
  return perPage.map(function (e) {
    return {
      kind: 'AMBIGUOUS_DATE', reason_code: dmy && mdy ? 'mixed_conventions' : 'no_locale_cue', pages: [e.page],
      tokens: e.tokens.slice(0, VO_AMBIGUOUS_DATE_MAX_PER_PAGE), token_count: e.tokens.length,
      description: 'Numeric date' + (e.tokens.length === 1 ? '' : 's') + ' ' + e.tokens.slice(0, VO_AMBIGUOUS_DATE_MAX_PER_PAGE).join(', ') +
        (e.tokens.length > VO_AMBIGUOUS_DATE_MAX_PER_PAGE ? ' and ' + (e.tokens.length - VO_AMBIGUOUS_DATE_MAX_PER_PAGE) + ' more' : '') +
        ' can be read day-first or month-first, and ' + basis + '. The engine did not choose a reading; read the date in context.'
    };
  });
}
function voBuildExtractionGaps(input) {
  var g = input || {}, out = [];
  if (g.wholeDocumentFallback) {
    out.push({ kind: 'RAW_TEXT_FALLBACK', reason_code: 'per_page_extraction_failed', pages: [],
      description: 'Per-page text extraction failed and the whole document was scanned as one raw text stream; page anchors are degraded and every page must be read by a person.' });
  }
  var failed = voSortedPages(g.ocrFailedPages);
  if (g.ocrFailed) {
    out.push({ kind: 'OCR_FAILED', reason_code: 'ocr_error', pages: failed,
      description: 'On-device OCR failed' + (g.ocrFailedReason ? ' (' + String(g.ocrFailedReason).slice(0, 160) + ')' : '') + '; pages with little or no text layer of their own were not read.' });
  }
  var up = g.unreadPages || {}, listed = {};
  for (var r = 0; r < VO_UNREAD_REASONS.length; r++) {
    var src = VO_UNREAD_REASONS[r][0] === 'footerOnly' ? g.footerOnlyPages : up[VO_UNREAD_REASONS[r][0]];
    var pages = voSortedPages(src).filter(function (pg) { return !listed[pg]; });
    if (!pages.length) continue;
    for (var lp = 0; lp < pages.length; lp++) listed[pages[lp]] = true;
    out.push({ kind: 'UNREAD_PAGE', reason_code: VO_UNREAD_REASONS[r][1], pages: pages,
      description: 'Page' + (pages.length === 1 ? ' ' : 's ') + pages.join(', ') + ': ' + VO_UNREAD_REASONS[r][2] + '. Nothing on ' + (pages.length === 1 ? 'it' : 'them') + ' was examined.' });
  }
  var pics = voSortedPages(up.pictures).filter(function (pg) { return !listed[pg]; });
  if (pics.length) {
    out.push({ kind: 'UNREAD_PICTURE', reason_code: 'picture_not_read_reliably', pages: pics,
      description: 'Page' + (pics.length === 1 ? ' ' : 's ') + pics.join(', ') + ': the typed text was examined, but a picture on ' + (pics.length === 1 ? 'this page' : 'each of these pages') + ' could not be read reliably by OCR (too small, unclear, without words, or not reached). A person must look at it.' });
  }
  var low = [], conf = g.ocrConfidence || null, thr = typeof g.lowConfidenceThreshold === 'number' ? g.lowConfidenceThreshold : VO_OCR_FIGURE_MIN_CONFIDENCE;
  if (conf && typeof conf === 'object') {
    for (var k in conf) {
      if (!Object.prototype.hasOwnProperty.call(conf, k)) continue;
      if (typeof conf[k] === 'number' && conf[k] < thr) low.push(k);
    }
  }
  low = voSortedPages(low).filter(function (pg) { return !listed[pg]; });
  if (low.length) {
    out.push({ kind: 'LOW_CONFIDENCE_OCR', reason_code: 'below_engine_threshold', pages: low,
      description: 'Page' + (low.length === 1 ? ' ' : 's ') + low.join(', ') + ' were read by OCR below the engine\'s confidence threshold; check every quoted character and figure against the page image.' });
  }
  var wh = g.withheldOcrCandidates || [];
  for (var w = 0; w < wh.length; w++) {
    out.push({ kind: 'OCR_CANDIDATE_WITHHELD', reason_code: 'low_confidence_figures', pages: voSortedPages(wh[w].pages), type: wh[w].type || null,
      description: 'A ' + (wh[w].type || 'candidate') + ' observation on ' + (wh[w].location || 'the cited page') + ' rests on figures OCR read below the engine\'s confidence threshold and was withheld from the findings until a person reads the page image.' });
  }
  var ua = g.unanchored || [];
  for (var u = 0; u < ua.length; u++) {
    out.push({ kind: 'UNRESOLVED_ANCHOR', reason_code: 'no_page_anchor', pages: [], type: ua[u].type || null,
      description: 'A ' + (ua[u].type || 'detector') + ' observation could not be pinned to a page and is not a finding (no anchor, no sentence): ' + String(ua[u].evidence || '').replace(/\s+/g, ' ').slice(0, 200) });
  }
  if (!g.wholeDocumentFallback) out = out.concat(voAmbiguousDateGaps(g.textBlocks, g.skipDatePages));
  out.sort(function (a, b) {
    var ka = VO_EXTRACTION_GAP_KINDS.indexOf(a.kind), kb = VO_EXTRACTION_GAP_KINDS.indexOf(b.kind);
    if (ka !== kb) return ka - kb;
    var pa = a.pages.length ? a.pages[0] : 0, pb = b.pages.length ? b.pages[0] : 0;
    return pa - pb;
  });
  for (var i = 0; i < out.length; i++) {
    out[i].gap_id = 'EG' + (i + 1);
    out[i].finding = false;
    out[i].human_review_required = true;
  }
  return out;
}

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

// ===================== CONDUCT LEDGER (batch 7a, v6.1 §6) =====================
// Bank statements, rent receipts, invoices and remittances are not argument —
// they are the dated ledger of what the parties actually DID. The engine reads
// each dated conduct event out of the record ({date, kind, amount, reference,
// source_page, snippet}) and the ledger is sealed with the bundle: it travels
// inside the findings JSON (SHA-512'd as findingsJsonSha512), so an unsealed
// ledger cannot found a finding and any tampering changes the fingerprint.
var VO_CONDUCT_KIND_RES = [
  { kind: 'invoice',    re: /\b(?:tax\s+)?invoice\b/i },
  { kind: 'rental',     re: /\b(?:rent|rental)\b/i },
  { kind: 'remittance', re: /\bremittance\b/i },
  { kind: 'receipt',    re: /\breceipt\b/i },
  { kind: 'statement',  re: /\b(?:bank|account)\s+statement\b/i },
  { kind: 'payment',    re: /\b(?:payment|paid|deposit|eft|electronic\s+transfer)\b/i }
];
// ZA money: R173,396.20 or R 173 396,20 or R1 234.00. An amount needs a
// decimal part, a thousands group, or four or more digits — a bare "R120" is
// more often an Act number ("Act 120 of 1977") or a rule than money.
var VO_CONDUCT_AMOUNT_RE = /\bR\s?-?\d{1,3}(?:(?:[,\s]\d{3})+|\d{3,})(?:[.,]\d{2})\b|\bR\s?-?\d{1,3}(?:[,\s]\d{3})+\b|\bR\s?-?\d{4,}\b/g;
// A reference only when the record labels it ("invoice no: INV98185") and the
// token carries a digit — never guessed.
var VO_CONDUCT_REF_RE = /\b(?:invoice|inv|receipt|remittance|statement|ref(?:erence)?)\s*(?:no|number|nr|#)\s*[:.]?\s*([A-Za-z]{0,6}[0-9][A-Za-z0-9\/-]{1,}|\d{3,})/i;
// An invoice, a demand and receipt OF A NOTICE record claims or communication,
// not money movement. CT59 may use only affirmative completed-payment conduct.
var VO_CONDUCT_DOCUMENT_RECEIPT_RE = /\breceipt\s+of\s+(?:this|the|your|our|any)?\s*(?:notice|letter|demand|document|email|correspondence|application|summons|claim)\b/i;
var VO_CONDUCT_DEMAND_RE = /\b(?:demand\w*|called\s+upon\s+to\s+pay|payment\s+(?:is|was|remains)?\s*(?:due|owing|payable|overdue)|outstanding|arrears|unpaid|settlement\s+demand|notice\s+of)\b/i;
var VO_CONDUCT_PAID_RES = [
  /\b(?:payment|deposit|remittance|eft|electronic\s+transfer)\b(?:[^.;]|\d\.\d){0,70}\b(?:received|made|paid|transferred|remitted|cleared)\b/gi,
  /\b(?:rental|rent)\b(?:[^.;]|\d\.\d){0,35}\b(?:received|paid)\b/gi,
  /\b(?:paid|deposited|transferred|remitted)\b[^.;]{0,60}(?:\bR\s?\d|\bpayment\b|\bdeposi?t\b)/gi,
  /\bproof\s+of\s+payment\b/gi
];
var VO_CONDUCT_PAYMENT_NEGATED_RE = /\b(?:not|never|no)\b/i;
var VO_CONDUCT_PAYMENT_FUTURE_RE = /\b(?:(?:to|will|shall|must|should|would|could|may)\s+be|(?:is|are|was|were)\s+(?:yet\s+)?to\s+be)\s+(?:made|paid|received|transferred|remitted|cleared)\b/i;
function voConductPaymentProved(win) {
  for (var i = 0; i < VO_CONDUCT_PAID_RES.length; i++) {
    var re = VO_CONDUCT_PAID_RES[i]; re.lastIndex = 0;
    var m;
    while ((m = re.exec(win)) !== null) {
      var phrase = m[0];
      if (voNegatedBefore(win, m.index) ||
          VO_CONDUCT_PAYMENT_NEGATED_RE.test(phrase) ||
          VO_CONDUCT_PAYMENT_FUTURE_RE.test(phrase)) continue;
      return true;
    }
  }
  return false;
}
// Record a payee only when the page itself states the receiving direction.
// Unknown stays null; it is never inferred from a party name elsewhere in the window.
var VO_CONDUCT_PAYEE_RE = /\bto\s+([A-Z][A-Za-z'’&-]*(?:\s+(?!(?:received|for|on|ref|reference)\b)[A-Z][A-Za-z'’&-]*){0,4})/;
function voConductPayee(win) {
  var s = String(win || ''), m;
  var re = /\b(?:payment|deposit|remittance|transfer|paid)\b(?:[^.;:]|\d\.\d){0,60}?\bto\s+/gi;
  while ((m = re.exec(s)) !== null) {
    var pm = VO_CONDUCT_PAYEE_RE.exec(s.slice(m.index));
    if (pm) return pm[1].trim();
  }
  return null;
}
function voSameConductPayee(a, b) {
  var norm = function (x) { return String(x || '').toLowerCase().replace(/[^a-z0-9]/g, ''); };
  var aa = norm(a), bb = norm(b);
  return !!aa && !!bb && (aa === bb || aa.indexOf(bb) !== -1 || bb.indexOf(aa) !== -1);
}

// "173,396.20" and "173 396,20" are one number: with two separator kinds the
// rightmost is the decimal; one separator kind is decimal when its tail is
// two digits and it is not a clean thousands chain ("1,234,567").
function voParseAmountSa(s) {
  var t = String(s == null ? '' : s).replace(/^[Rr]\s?/, '').replace(/\s/g, '');
  if (!/^\d[\d.,]*$/.test(t)) return null;
  var lastComma = t.lastIndexOf(','), lastDot = t.lastIndexOf('.');
  var dec = Math.max(lastComma, lastDot);
  if (dec === -1) return parseFloat(t);
  var sep = t.charAt(dec) === ',' ? ',' : '.';
  var thousandsChain = new RegExp('^\\d{1,3}(\\' + sep + '\\d{3})+$');
  var n;
  if (lastComma !== -1 && lastDot !== -1) n = t.slice(0, dec).replace(/[.,]/g, '') + '.' + t.slice(dec + 1);
  else if ((t.length - dec - 1) === 2 && !thousandsChain.test(t)) n = t.slice(0, dec).replace(/[.,]/g, '') + '.' + t.slice(dec + 1);
  else n = t.replace(/[.,]/g, '');
  var v = parseFloat(n);
  return isFinite(v) ? v : null;
}

// Inclusive month span between two YYYYMMDD sort keys: March 2023 to March
// 2026 is 37 months.
function voConductSpanMonths(minKey, maxKey) {
  var mo = function (k) { return Math.floor(k / 10000) * 12 + (Math.floor(k / 100) % 100); };
  return mo(maxKey) - mo(minKey) + 1;
}

function voExtractConductLedger(textBlocks) {
  var blocks = textBlocks || [];
  var events = [], byEvent = {};
  var citationCueRe = /(?:government\s+notice|government\s+gazette|provincial\s+gazette|proclamation)\s*(?:no\.?|number)?\s*r?\.?\s*\d+/ig;
  // Wider than VO_DATE_TOKEN_RE on purpose: the month position accepts any
  // 3+ letter word so an OCR-misread month ("13 Apnl 2025") is captured here;
  // voDateSortKey (with the VO_MON_OCR_ALIAS table) then accepts it or rejects
  // it, so no non-date can enter the ledger through this path.
  var VO_CONDUCT_DATE_RE = /\b(?:\d{1,2}\s+[a-z]{3,9}\.?,?\s+\d{4}|[a-z]{3,9}\.?\s+\d{1,2},?\s+\d{4}|\d{4}-\d{2}-\d{2}|\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}|\d{1,2}\.\d{1,2}\.\d{4})\b/gi;
  for (var i = 0; i < blocks.length; i++) {
    var s = String(blocks[i] || '').replace(VO_SEAL_BOILERPLATE_RE, ' ');
    VO_CONDUCT_DATE_RE.lastIndex = 0;
    var m;
    while ((m = VO_CONDUCT_DATE_RE.exec(s)) !== null) {
      var dateText = m[0].replace(/\s+/g, ' ').trim();
      var key = voDateSortKey(dateText);
      if (key === null) continue;
      // The same guards as voExtractDates: a seal stamp is not a stated date,
      // and a dotted triple after "clause" is a clause number (the AllFuels
      // "clause 1.1.10" lesson).
      var after = s.slice(m.index + m[0].length, m.index + m[0].length + 60);
      if (VO_CLOCK_AFTER_RE.test(after.slice(0, 14)) && voIsStampContext(s, m.index, m[0].length)) continue;
      if (/^\d/.test(m[0]) && VO_CLAUSE_CUE_RE.test(s.slice(Math.max(0, m.index - 12), m.index))) continue;
      var from = Math.max(0, m.index - 160), to = Math.min(s.length, m.index + m[0].length + 160);
      var dateLookback = s.slice(from, m.index), citationMatch, citationDate = false;
      citationCueRe.lastIndex = 0;
      while ((citationMatch = citationCueRe.exec(dateLookback)) !== null) {
        var afterCitation = dateLookback.slice(citationMatch.index + citationMatch[0].length);
        var hasConductAfterCitation = false;
        for (var cI = 0; cI < VO_CONDUCT_KIND_RES.length; cI++) {
          if (VO_CONDUCT_KIND_RES[cI].re.test(afterCitation)) { hasConductAfterCitation = true; break; }
        }
        if (!/[.!?;]/.test(afterCitation) && !hasConductAfterCitation) { citationDate = true; break; }
      }
      if (citationDate) continue;
      var win = s.slice(from, to);
      var kind = null;
      for (var kI = 0; kI < VO_CONDUCT_KIND_RES.length; kI++) {
        if (VO_CONDUCT_KIND_RES[kI].re.test(win)) { kind = VO_CONDUCT_KIND_RES[kI].kind; break; }
      }
      var provesPayment = voConductPaymentProved(win);
      if (provesPayment && (!kind || kind === 'invoice' || kind === 'rental' || kind === 'entry')) kind = 'payment';
      if (!provesPayment && (kind === 'payment' || kind === 'receipt')) {
        kind = VO_CONDUCT_DEMAND_RE.test(win) || VO_CONDUCT_DOCUMENT_RECEIPT_RE.test(win) ? 'demand' : 'entry';
      }
      VO_CONDUCT_AMOUNT_RE.lastIndex = 0;
      var am = null, amountCandidate;
      while ((amountCandidate = VO_CONDUCT_AMOUNT_RE.exec(win)) !== null) {
        var amountEnd = from + amountCandidate.index + amountCandidate[0].length;
        var amountContext = s.slice(Math.max(0, from + amountCandidate.index - 60), amountEnd);
        citationCueRe.lastIndex = 0;
        citationMatch = citationCueRe.exec(amountContext);
        if (citationMatch && citationMatch.index + citationMatch[0].length === amountContext.length &&
            amountContext.slice(-amountCandidate[0].length) === amountCandidate[0]) continue;
        am = amountCandidate;
        break;
      }
      // A bare date is not conduct: the window must name a money instrument
      // (invoice/rental/payment/receipt/remittance/statement) or an amount.
      if (!kind && !am) continue;
      var refM = VO_CONDUCT_REF_RE.exec(win);
      var rel = m.index - from;
      var snippet = win.replace(/\s+/g, ' ').trim();
      if (snippet.length > 200) {
        var flat = win.replace(/\s+/g, ' ');
        snippet = voWordWindow(flat, rel - 100, rel + 100);
      }
      // One real-world event cited on two pages (the invoice and the covering
      // letter) is one event: merge by date + kind + amount + stated payee,
      // keeping every page it appears on. Same-day payments of the same value
      // to different recipients are separate conduct and must never collapse.
      var payee = voConductPayee(win);
      var payeeKey = String(payee || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      var ekey = key + '|' + (kind || '-') + '|' + (am ? am[0].replace(/\s+/g, '') : '-') + '|' + (payeeKey || '-');
      if (byEvent[ekey]) {
        var ex = byEvent[ekey];
        if (ex.source_page !== i + 1 && ex.also_on_pages.indexOf(i + 1) === -1) ex.also_on_pages.push(i + 1);
        continue;
      }
      var ev = {
        date: Math.floor(key / 10000) + '-' + ('0' + (Math.floor(key / 100) % 100)).slice(-2) + '-' + ('0' + (key % 100)).slice(-2),
        date_key: key,
        date_text: dateText,
        kind: kind || 'entry',
        amount: am ? voParseAmountSa(am[0]) : null,
        amount_text: am ? am[0].replace(/\s+/g, ' ').trim() : null,
        // Asserted amounts ("USD 45.9B/day accrues") are claims in the text;
        // evidenced amounts sit beside a money instrument and a reference
        // (invoice no., receipt, EFT). The ledger never treats them alike.
        amount_basis: am ? (/\b(?:invoice|receipt|remittance|eft|proof of payment|bank transfer)\b/i.test(win) && refM ? 'evidenced' : 'asserted') : null,
        reference: refM ? refM[1] : null,
        // Payer/payee are NOT guessed from a snippet: payee is recorded only
        // where the text expressly states the receiving direction.
        payer: null,
        payee: payee,
        proves_payment: provesPayment,
        source_page: i + 1,
        also_on_pages: [],
        snippet: snippet
      };
      byEvent[ekey] = ev;
      events.push(ev);
    }
  }
  events.sort(function (a, b) { return a.date_key - b.date_key || a.source_page - b.source_page; });
  var kinds = {}, total = 0, anyAmount = false;
  for (var e = 0; e < events.length; e++) {
    kinds[events[e].kind] = (kinds[events[e].kind] || 0) + 1;
    if (typeof events[e].amount === 'number') { total += events[e].amount; anyAmount = true; }
  }
  var summary = { event_count: events.length, span_months: 0, total_value: null, first_date: null, last_date: null, kinds: kinds };
  if (events.length) {
    summary.first_date = events[0].date;
    summary.last_date = events[events.length - 1].date;
    summary.span_months = voConductSpanMonths(events[0].date_key, events[events.length - 1].date_key);
    if (anyAmount) summary.total_value = Math.round(total * 100) / 100;
  }
  return { ledger_version: '1.0.0', events: events, summary: summary };
}

// The flat statement: the finding stated as a declarative fact, no hedge words,
// with its anchors bound in. Legal characterisation (fraud/misrepresentation)
// is named once as the court's, so the fact is never weakened by the caveat.
function voStatement(f) {
  var ct = voCtById(f.type);
  var label = ct ? ct.name : f.type;
  var a = f.anchor || {};
  var where = (a.where && a.where.length) ? ' (p.' + a.where.join('/') + ')' : '';
  var out = label + where + ': ' + String(f.evidence || '').replace(/\s+/g, ' ').trim();
  var who = (a.who || []).map(function (x) { return x.name; });
  if (who.length) out += ' Parties: ' + who.join(', ') + '.';
  if (a.law && a.law.length) out += ' Provision cited in the document: ' + a.law.join(', ') + '.';
  return out;
}

// Bind each surviving finding to who/where/quote/when/law. Evidence prose (which
// the detectors curated) is the primary source; the cited page text is a
// fallback for context that the evidence string did not carry.

// Numbered paragraph / clause references — "clause 1.1.50", "paragraph 227",
// "AD PARAGRAPH 227" — the document's OWN internal numbering, which is how a
// reviewer finds the passage in a pleading or agreement (batch 6, founder
// requirement, 5 November 2026: the clause numbers are important in the
// evidence). Statutes and Acts stay with voExtractCitations.
function voExtractClauseRefs(text) {
  var s = String(text == null ? '' : text), out = [], seen = {}, m;
  var pats = [
    /\bAD\s+PARAGRAPH\s+\d+(?:\.\d+)*/gi,
    /\b(?:sub-?)?clause\s+\d+(?:\.\d+)*(?:\([a-z0-9]+\))?/gi,
    /\bparagraph\s+\d+(?:\.\d+)*(?:\([a-z0-9]+\))?/gi,
    /\bpara\.?\s+\d+(?:\.\d+)+/gi,
    /\bcl\.?\s+\d+(?:\.\d+)*(?:\([a-z0-9]+\))*/gi
  ];
  for (var p = 0; p < pats.length; p++) {
    pats[p].lastIndex = 0;
    while ((m = pats[p].exec(s)) !== null) {
      var c = m[0].replace(/\s+/g, ' ').trim(), k = c.toLowerCase();
      if (!seen[k]) { seen[k] = true; out.push(c); }
    }
  }
  // Drop a match wholly contained in a longer one: "PARAGRAPH 227" is not a
  // second reference beside "AD PARAGRAPH 227".
  return out.filter(function (c) {
    return !out.some(function (other) {
      return other !== c && other.toLowerCase().indexOf(c.toLowerCase()) !== -1;
    });
  });
}

// The numbered paragraph a quoted passage sits UNDER: scan backwards from the
// quote for the nearest "AD PARAGRAPH 227" / "paragraph 227" / "clause 1.1.50"
// marker on the same page — the way a deponent's answer is found in an
// affidavit. Whitespace-normalised search: anchor quotes arrive collapsed.
var VO_CLAUSE_HEAD_RE = /(?:AD\s+PARAGRAPH|PARAGRAPH|PARA\.?|(?:SUB-?)?CLAUSE|CL\.?)\s+\d+(?:\.\d+)*/gi;
function voClauseContextOf(pageText, quote) {
  var norm = String(pageText || '').replace(/\s+/g, ' ');
  var q = String(quote || '').replace(/\s+/g, ' ').trim();
  if (!norm || q.length < 6) return null;
  var idx = norm.indexOf(q.slice(0, 60));
  if (idx === -1) idx = norm.indexOf(q.slice(0, 24));
  if (idx === -1) return null;
  var win = norm.slice(Math.max(0, idx - 800), idx);
  VO_CLAUSE_HEAD_RE.lastIndex = 0;
  var m, last = null;
  while ((m = VO_CLAUSE_HEAD_RE.exec(win)) !== null) last = m[0];
  return last ? last.replace(/\s+/g, ' ').trim() : null;
}

// ===================== FINDING CLASSES (batch 6) =====================
// The evidence-bundle-6 review (5 November 2026) graded the engine's
// detection well but its labelling harshly: a missing annexure, a page OCR
// could not read and a self-conflicting date are not the same kind of
// statement, and a report that prints them as one count overclaims. Every
// finding now carries an epistemic CLASS — what kind of statement the engine
// can honestly make about it:
//   CONTRADICTION     two anchored propositions that cannot both stand
//   TENSION           an indicator that weakens consistency, for review
//   COMPLETENESS      something the record references is missing or unfollowable
//   EXAMINATION_LIMIT the engine could not examine — not a defect found
//   BEHAVIORAL        conduct language (threat, reality-denial, blame-reversal)
var VO_FINDING_CLASS = {
  CT01: 'CONTRADICTION', CT02: 'CONTRADICTION', CT03: 'CONTRADICTION', CT04: 'CONTRADICTION',
  CT05: 'CONTRADICTION', CT06: 'CONTRADICTION', CT08: 'CONTRADICTION', CT09: 'CONTRADICTION',
  CT10: 'CONTRADICTION', CT11: 'CONTRADICTION', CT13: 'CONTRADICTION', CT14: 'CONTRADICTION',
  CT15: 'CONTRADICTION', CT16: 'CONTRADICTION', CT17: 'CONTRADICTION', CT18: 'CONTRADICTION',
  CT19: 'CONTRADICTION', CT20: 'CONTRADICTION', CT21: 'CONTRADICTION', CT22: 'CONTRADICTION',
  CT24: 'CONTRADICTION', CT29: 'CONTRADICTION', CT36: 'CONTRADICTION', CT37: 'CONTRADICTION',
  CT39: 'CONTRADICTION', CT40: 'CONTRADICTION', CT42: 'CONTRADICTION', CT44: 'CONTRADICTION',
  CT45: 'CONTRADICTION', CT46: 'CONTRADICTION', CT51: 'CONTRADICTION', CT59: 'CONTRADICTION',
  CT07: 'TENSION', CT12: 'TENSION', CT23: 'TENSION', CT25: 'TENSION', CT26: 'TENSION',
  CT27: 'TENSION', CT28: 'TENSION', CT30: 'TENSION', CT34: 'TENSION', CT35: 'TENSION',
  CT38: 'TENSION', CT41: 'TENSION', CT43: 'TENSION', CT52: 'TENSION', CT55: 'TENSION',
  CT56: 'TENSION', CT57: 'TENSION', CT58: 'TENSION', CT60: 'TENSION', CT61: 'TENSION', CT62: 'TENSION',
  CT31: 'COMPLETENESS', CT32: 'COMPLETENESS', CT33: 'COMPLETENESS', CT53: 'COMPLETENESS',
  CT54: 'EXAMINATION_LIMIT',
  CT47: 'BEHAVIORAL', CT48: 'BEHAVIORAL', CT49: 'BEHAVIORAL', CT50: 'BEHAVIORAL'
};

// A contradiction needs two anchored sides. Two quoted passages, two distinct
// cited pages, or the detector's own "X vs Y" framing count; a single quoted
// passage does not (the evidence-bundle-6 "Conduct Admission" finding whose
// counter-proposition was empty).
function voFindingTwoSides(f) {
  // A quoted fragment under twelve characters is not a proposition: the
  // evidence-bundle-6 "Conduct Admission" paired a full passage with the
  // seven-character fragment "i admit" and sealed it as a contradiction.
  var q = ((f.anchor && f.anchor.quote) || []).filter(function (x) { return String(x || '').length >= 12; });
  if (q.length >= 2) return true;
  var w = (f.anchor && f.anchor.where) || [];
  if (w.length >= 2) return true;
  return /\s(?:vs\.?|versus)\s/i.test(String(f.evidence || ''));
}

function voQuotedOccurrences(blocks, pageNumber, needle, visitOccurrence) {
  var page = String(blocks[pageNumber - 1] || '').replace(/\s+/g, ' ');
  var pattern = String(needle || '').split(/\s+/).map(function (word) {
    return word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }).join('\\s+');
  if (!pattern) return [];
  var matcher = new RegExp(pattern, 'gi'), occurrences = visitOccurrence ? null : [], ranges = [], start = 0;
  var lastRangeKey = null, lastRangeText = '';
  var punctuation = /[.!?]/g, boundary;
  while ((boundary = punctuation.exec(page)) !== null) {
    var pos = boundary.index;
    if (voIsSentenceBoundary(page, pos)) {
      ranges.push({ start: start, end: pos + 1 });
      start = pos + 1;
    }
  }
  if (start < page.length) ranges.push({ start: start, end: page.length });
  var match;
  while ((match = matcher.exec(page)) !== null) {
    var low = 0, high = ranges.length - 1, range = null;
    while (low <= high) {
      var mid = Math.floor((low + high) / 2), candidate = ranges[mid];
      if (match.index < candidate.start) high = mid - 1;
      else if (match.index >= candidate.end) low = mid + 1;
      else { range = candidate; break; }
    }
    if (!range) continue;
    var rangeKey = range.start + ':' + range.end;
    if (lastRangeKey !== rangeKey) {
      lastRangeKey = rangeKey;
      lastRangeText = page.slice(range.start, range.end).trim().toLowerCase();
    }
    var occurrence = { page: pageNumber, start: range.start, from: match.index,
      to: match.index + match[0].length, crossesStatement: match.index + match[0].length > range.end,
      text: lastRangeText };
    if (visitOccurrence) {
      if (visitOccurrence(occurrence) === false) break;
    } else occurrences.push(occurrence);
  }
  return occurrences || [];
}

// Same-actor types assert ONE party cannot square its own record with itself.
// When the two quoted sides name different parties that is a dispute, not an
// impossibility (the review's example: a CT06 "Logical Impossibility" whose
// two sides were the Learned Judge and Crompton Motors).
var VO_SAME_ACTOR_TYPES = { CT05: 1, CT06: 1, CT10: 1, CT11: 1, CT46: 1 };
function voQuoteParties(q) {
  var ps = voExtractParties(String(q || '')) || [], out = [];
  for (var i = 0; i < ps.length; i++) {
    var n = String((ps[i] && ps[i].name) || '').toLowerCase().trim();
    if (n) out.push(n);
  }
  return out;
}
function voNamesDisjoint(a, b) {
  var STOP = { the: 1, and: 1, of: 1, ltd: 1, pty: 1, cc: 1, mr: 1, mrs: 1, ms: 1, dr: 1 };
  var tokA = {}, t;
  for (var i = 0; i < a.length; i++) {
    var ws = a[i].split(/\s+/);
    for (var j = 0; j < ws.length; j++) { t = ws[j]; if (t.length >= 3 && !STOP[t]) tokA[t] = true; }
  }
  for (var x = 0; x < b.length; x++) {
    var w2 = b[x].split(/\s+/);
    for (var y = 0; y < w2.length; y++) { t = w2[y]; if (t.length >= 3 && !STOP[t] && tokA[t]) return false; }
  }
  return true;
}

function voClassifyFinding(f) {
  if (!f || f.type === 'SERIAL') return null;
  // One party's admission is evidence, not two opposing propositions. Meeting
  // request/refusal accounts likewise need same-meeting and timeline review.
  if (f.conductAdmission || f.meetingDispute) return 'TENSION';
  return VO_FINDING_CLASS[f.type] || 'TENSION';
}

// Assigns f.findingClass to every non-serial finding, with two demotion gates
// (a gate can only move CONTRADICTION down to TENSION — never up, and no
// finding is removed: the measurement stands, its label is made honest).
// Runs after voAnchorEnrich because both gates read the anchors.
function voDistinctAnchoredStatements(f, blocks) {
  var quotes = (f.anchor && f.anchor.quote) || [];
  var pages = (f.anchor && f.anchor.where) || [];
  var statementsByQuote = [];
  for (var q = 0; q < quotes.length; q++) {
    var quoteStatements = [];
    var needle = String(quotes[q] || '').replace(/^[\s.…]+|[\s.…]+$/g, '').replace(/\s+/g, ' ').toLowerCase();
    if (needle.length < 12) continue;
    for (var p = 0; p < pages.length; p++) {
      voQuotedOccurrences(blocks, Number(pages[p]), needle, function (occurrence) {
        if (occurrence.crossesStatement) return true;
        if (quoteStatements.indexOf(occurrence.text) === -1) {
          quoteStatements.push(occurrence.text);
          return quoteStatements.length < 2;
        }
        return true;
      });
      if (quoteStatements.length > 1) break;
    }
    statementsByQuote[q] = quoteStatements;
  }
  for (var a = 0; a < statementsByQuote.length; a++) {
    if (!statementsByQuote[a] || !statementsByQuote[a].length) continue;
    for (var b = a + 1; b < statementsByQuote.length; b++) {
      if (!statementsByQuote[b] || !statementsByQuote[b].length) continue;
      if (statementsByQuote[a].length > 1 || statementsByQuote[b].length > 1 ||
          statementsByQuote[a][0] !== statementsByQuote[b][0]) return true;
    }
  }
  return false;
}
function voApplyFindingClasses(findings, blocks) {
  for (var i = 0; i < findings.length; i++) {
    var f = findings[i];
    var cls = voClassifyFinding(f);
    if (!cls) continue;
    if (cls === 'CONTRADICTION') {
      if (!Array.isArray(blocks) || !voDistinctAnchoredStatements(f, blocks)) {
        f.findingClass = 'TENSION';
        f.classNote = 'Two distinct statements could not be established from the quoted anchors; this is recorded for review, not as a contradiction.';
        continue;
      }
      var scope = null;
      for (var ck in CONTRADICTION_TYPES) {
        if (CONTRADICTION_TYPES[ck].id === f.type) { scope = CONTRADICTION_TYPES[ck].scope || []; break; }
      }
      // Gate 1 — empty counter-proposition: a pair-scoped detector whose
      // finding could anchor only one side has not demonstrated a conflict.
      if (scope && scope.indexOf('pair') !== -1 && !voFindingTwoSides(f)) {
        f.findingClass = 'TENSION';
        f.classNote = 'Only one side of the claimed conflict could be anchored to quoted text or a second page, so it is recorded as a tension for review, not a demonstrated contradiction.';
        continue;
      }
      // Gate 2 — actor mismatch, same-actor types only: two passages that name
      // different parties are a dispute between them, not an impossibility.
      if (VO_SAME_ACTOR_TYPES[f.type]) {
        var qs = (f.anchor && f.anchor.quote) || [];
        if (qs.length >= 2) {
          var pa = voQuoteParties(qs[0]), pb = voQuoteParties(qs[1]);
          if (pa.length && pb.length && voNamesDisjoint(pa, pb)) {
            f.findingClass = 'TENSION';
            f.actorMismatch = true;
            f.classNote = 'The two quoted passages name different parties (' + pa[0] + ' vs ' + pb[0] + '): one party’s statement cannot by itself make another party’s statement impossible, so this is recorded as a tension for review, not a demonstrated contradiction.';
            continue;
          }
        }
      }
    }
    f.findingClass = cls;
  }
  return findings;
}

function voCalibrateFindingSeverity(findings, blocks) {
  for (var i = 0; i < findings.length; i++) {
    var f = findings[i], anchor = f.anchor || {}, pages = anchor.where || [], quotes = anchor.quote || [];
    if ((f.findingClass === 'COMPLETENESS' || f.findingClass === 'EXAMINATION_LIMIT') && pages.length <= 1) {
      f.severity = Math.min(f.severity, 2);
    }
    if (!(f.severity > 3)) continue;
    var narrativeOnly = pages.length > 0;
    for (var p = 0; p < pages.length; p++) {
      var page = String(blocks[pages[p] - 1] || '');
      if (/^\s*(?:agreement|contract|affidavit|invoice|deed|memorandum|lease|instrument)\b/i.test(voInstrumentHeading(page)) ||
          (!/^\s*(?:(?:commentary|analysis|opinion|argument|narrative|advisory letter)\b|this (?:article|report|analysis)\b|in (?:my|our) (?:view|opinion)\b|(?:i|we) (?:submit|contend|argue)\b)/i.test(page) &&
          !/\b(?:advisory\s+letter|in\s+(?:my|our)\s+(?:view|opinion)|(?:i|we)\s+(?:submit|contend|argue))\b/i.test(page.slice(0, 250)))) narrativeOnly = false;
    }
    if (narrativeOnly || /\bnarrative (?:quotation|provenance|source)\b/i.test(String(f.evidence || ''))) {
      f.severity = Math.min(f.severity, 3);
      continue;
    }
    if (f.severity < 5) continue;
    var sides = [];
    var segments = voDetectDocuments(blocks);
    for (var q = 0; q < quotes.length; q++) {
      var needle = String(quotes[q] || '').replace(/^[\s.…]+|[\s.…]+$/g, '').replace(/\s+/g, ' ').toLowerCase();
      if (needle.length < 12 || /\?/.test(needle)) continue;
      for (var j = 0; j < pages.length; j++) {
        var source = String(blocks[pages[j] - 1] || '').replace(/\s+/g, ' ');
        var headingSource = source;
        for (var seg = 0; seg < segments.length; seg++) {
          if (pages[j] >= segments[seg].start && pages[j] <= segments[seg].end) {
            headingSource = String(blocks[segments[seg].start - 1] || '');
            break;
          }
        }
        var docHeading = /^\s*(agreement|contract|affidavit|invoice|deed|memorandum|lease|instrument)\b/i.exec(voInstrumentHeading(headingSource));
        if (!docHeading) continue;
        var parties = voQuoteParties(String(quotes[q] || ''));
        parties = parties.filter(function (name) {
          var escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          return new RegExp('\\b' + escaped + '\\s+(?:says|said|states|stated|declares|declared|agrees|agreed|deposes|confirms|confirmed)\\b', 'i').test(needle);
        });
        var declarativeOccurrence = false;
        voQuotedOccurrences(blocks, Number(pages[j]), needle, function (occurrence) {
          if (!occurrence.crossesStatement && !/\?/.test(occurrence.text)) {
            declarativeOccurrence = true;
            return false;
          }
          return true;
        });
        if (declarativeOccurrence) sides.push({ quote: q, page: Number(pages[j]), parties: parties });
      }
    }
    var eligible = false;
    for (var a = 0; a < sides.length && !eligible; a++) {
      for (var b = a + 1; b < sides.length; b++) {
        if (sides[a].quote === sides[b].quote) continue;
        var segs = voDetectDocuments(blocks), docA = -1, docB = -1;
        for (var sg = 0; sg < segs.length; sg++) {
          if (sides[a].page >= segs[sg].start && sides[a].page <= segs[sg].end) docA = sg;
          if (sides[b].page >= segs[sg].start && sides[b].page <= segs[sg].end) docB = sg;
        }
        var differentPage = sides[a].page !== sides[b].page;
        var differentDocument = docA >= 0 && docB >= 0 && docA !== docB;
        if (!differentPage && !differentDocument) continue;
        for (var n = 0; n < sides[a].parties.length; n++) {
          if (sides[b].parties.indexOf(sides[a].parties[n]) !== -1) { eligible = true; break; }
        }
      }
    }
    if (!eligible || !voDistinctAnchoredStatements(f, blocks)) f.severity = 4;
  }
  return findings;
}

function voMergeCoverageFindings(findings, pageCount) {
  var groups = [], output = [];
  for (var i = 0; i < findings.length; i++) {
    var f = findings[i];
    if (!f || f.type !== 'CT54') { output.push({ index: i, finding: f }); continue; }
    var pages = Array.isArray(f.pages) && f.pages.length
      ? f.pages.map(Number).filter(function (n) { return n > 0; })
      : voRulePagesOf(f.location || '');
    if (!pages.length && /^entire document$/i.test(String(f.location || ''))) {
      for (var pg = 1; pg <= pageCount; pg++) pages.push(pg);
    }
    if (!pages.length) { output.push({ index: i, finding: f }); continue; }
    var group = { finding: f, index: i, pages: pages.slice(), evidence: [String(f.evidence || '')], merged: false };
    for (var g = groups.length - 1; g >= 0; g--) {
      if (!groups[g].pages.some(function (n) { return group.pages.indexOf(n) !== -1; })) continue;
      var prior = groups.splice(g, 1)[0];
      prior.pages.forEach(function (n) { if (group.pages.indexOf(n) === -1) group.pages.push(n); });
      group.evidence = prior.evidence.concat(group.evidence);
      group.finding = prior.finding;
      group.index = prior.index;
      group.merged = true;
      g = groups.length;
    }
    groups.push(group);
  }
  for (var k = 0; k < groups.length; k++) {
    var item = groups[k];
    if (item.merged) {
      item.pages.sort(function (a, b) { return a - b; });
      item.finding.pages = item.pages;
      item.finding.location = (item.pages.length === 1 ? 'Page ' : 'Pages ') + item.pages.join(', ');
      item.finding.evidence = item.evidence.filter(function (e, n, all) { return e && all.indexOf(e) === n; }).join(' ');
    }
    output.push({ index: item.index, finding: item.finding });
  }
  output.sort(function (a, b) { return a.index - b.index; });
  return output.map(function (item) { return item.finding; });
}

function voAnchorEnrich(findings, textBlocks, secondaryPages) {
  var blocks = textBlocks || [];
  // Built once per document, then reused for every finding (see voBuildNameRoster).
  var roster = voBuildNameRoster(blocks, 0, secondaryPages);
  for (var i = 0; i < findings.length; i++) {
    var f = findings[i];
    if (!f) continue;
    var ct55Quotes = f.type === 'CT55' && f.anchor && Array.isArray(f.anchor.quote) && f.anchor.quote.length === 2
      ? f.anchor.quote.slice() : null;
    var ev = String(f.evidence || '');
    var pages = voFindingPages(f);
    // CT54 is the one type whose "location" is a page SET. A merge of several
    // unreadable runs produced a location covering every page between the
    // first and the last -- 274 pages on the Southbridge bundle, printed as
    // "p. 21, 22, 23 ... and 268 more" and dragging ten unrelated names in as
    // "parties named on the cited page(s)". The pages the finding is about are
    // the ones its own statement names, so take them from there.
    if (f.type === 'CT54') {
      var covPages = voCoveragePagesOf(ev);
      if (covPages.length) {
        pages = covPages;
        f.location = (covPages.length === 1 ? 'Page ' : 'Pages ') + covPages.join(', ');
      }
    }
    var ctx = ev;
    for (var p = 0; p < pages.length; p++) { var b = blocks[pages[p] - 1]; if (b) ctx += ' ' + b; }
    // Verum's own seal footer repeats on every sealed page ("PRIVATE SEAL",
    // "VERUM OMNIS SEALED ORIGINAL", "OpenTimestamps"). Left in, it gets indexed
    // as a party. Strip it before any party scan — the seal is not a person.
    var ctxParties = ctx.replace(VO_SEAL_BOILERPLATE_RE, ' ');
    // WHEN: a date the finding's own words carry; failing that, one date from
    // the sentence on the cited page that holds the quote. Never a date from
    // elsewhere on the page — the evidence-bundle-4 timeline dated a
    // registration-number finding "1 October 2005" from an unrelated line and
    // pinned others to the seal stamp.
    var dates = voExtractDates(ev).filter(function (d) { return voDateSortKey(d) !== null; });
    if (!dates.length) {
      var pageTxt = ctx.slice(ev.length);
      var qs = voExtractQuotes(ev);
      for (var qi = 0; qi < qs.length && !dates.length; qi++) {
        var sent = voSentenceAround(pageTxt, qs[qi]);
        if (sent) dates = voExtractDates(sent).slice(0, 1);
      }
    }
    // LAW: a provision the finding's own words cite; failing that, the
    // provisions in the sentence on the cited page that holds the quote. The
    // whole page put the Public Protector Notice's "paragraph 3.3" on an
    // email-domain finding and Petroleum Products Act s12B on a signature
    // finding, under "Provision cited in the document".
    var law = voExtractCitations(ev);
    if (!law.length) {
      var lawPage = ctx.slice(ev.length), lawQs = voExtractQuotes(ev), lawSeen = {};
      for (var lq = 0; lq < lawQs.length; lq++) {
        var lawSent = voSentenceAround(lawPage, lawQs[lq]);
        if (!lawSent) continue;
        var lc = voExtractCitations(lawSent);
        for (var lci = 0; lci < lc.length; lci++) if (!lawSeen[lc[lci]]) { lawSeen[lc[lci]] = true; law.push(lc[lci]); }
      }
    }
    // CLAUSES (batch 6): the numbered paragraph or clause the finding's own
    // words cite; failing that, the numbered paragraph the quoted passage sits
    // under on its cited page ("AD PARAGRAPH 227" above the quote). This is
    // how a reviewer finds the passage in the record.
    var clauses = voExtractClauseRefs(ev);
    var clSeen = {};
    for (var cl0 = 0; cl0 < clauses.length; cl0++) clSeen[clauses[cl0].toLowerCase()] = true;
    if (pages.length) {
      var clQs = voExtractQuotes(ev);
      for (var cq = 0; cq < clQs.length && clauses.length < 3; cq++) {
        var clHead = voClauseContextOf(blocks[pages[0] - 1], clQs[cq]);
        if (clHead && !clSeen[clHead.toLowerCase()]) { clSeen[clHead.toLowerCase()] = true; clauses.push(clHead); }
      }
    }
    // Parties: the evidence snippet first (tightest link to the contradiction),
    // then the people the CITED PAGE names via email headers / signature lines.
    // The old form was `ev.length > 20 ? ev : ctx`, and detector evidence is
    // essentially always longer than 20 chars — so the page text was never
    // searched and the person index came back empty on a bundle whose OCR'd
    // pages were full of names. Dates and law already fell back to ctx; parties
    // now do too.
    var _who = voExtractParties(ev);
    var _seenWho = {};
    for (var _w = 0; _w < _who.length; _w++) _seenWho[_who[_w].name.toLowerCase()] = true;
    var _ctxWho = voExtractPersonsFromContext(ctxParties, 6);
    for (var _c = 0; _c < _ctxWho.length && _who.length < 10; _c++) {
      if (!_seenWho[_ctxWho[_c].name.toLowerCase()]) { _seenWho[_ctxWho[_c].name.toLowerCase()] = true; _who.push(_ctxWho[_c]); }
    }
    // Recurring document parties named in ordinary prose on the cited page.
    var _ctxLower = ctxParties.toLowerCase();
    var _fromRoster = 0;
    for (var _r = 0; _r < roster.length && _who.length < 10 && _fromRoster < VO_ROSTER_PER_FINDING; _r++) {
      var _rk = roster[_r].name.toLowerCase();
      if (_seenWho[_rk]) continue;
      if (_ctxLower.indexOf(_rk) === -1) continue; // must appear on the cited page
      _seenWho[_rk] = true;
      _who.push({ name: roster[_r].name, kind: 'name' });
      _fromRoster++;
    }
    f.anchor = {
      who: _who,
      where: pages.length ? pages : null,
      quote: ct55Quotes || voExtractQuotes(ev),
      when: dates,
      law: law, // cite-or-stay-silent: [] means the engine asserts no provision
      clauses: clauses // the record's own numbering: [] means none identified
    };
    f.statement = voStatement(f);
  }
  return findings;
}

// The timeline narrative: every dated finding becomes one chronological line a
// human can read top to bottom. This is the story layer — the sealed proof
// stays underneath; this is what a person actually reads.
// The timeline is built from two sources, both descriptive and page-anchored:
// the dates a finding already carries (anchor.when), AND — when the per-page
// text is passed in — every other real date the record states. The Louw v
// Naidoo run emitted "no dated events" because its findings were ID/email/
// registration (dateless), even though the pages named 22 May 2024, 21 June
// 2024, 15 July 2024 and more; those dates now enter the chronology. An
// impossible date (voDateSortKey returns null, e.g. 25/13/2024) is never
// ordered and never guessed — it stays the CT03 finding it already is. No date
// is inferred; the event quotes the line the date sits on.
// The sentence a date stands in, in the page's own words. A long one is cut
// between words and marked with "…". A window cut by length began inside a word
// and printed "never received" as "ever received" (live scan, 24 December 2026).
var VO_DATED_SIDE = 260;
function voDatedPassage(raw, at, len) {
  var head = raw.slice(Math.max(0, at - 400), at).split(/\n\s*\n/).pop(), tail = raw.slice(at + len, at + len + 400).split(/\n\s*\n/)[0];
  var whole = at <= 400 || head.length < 400;
  var first = voSplitSentences(head + 'X').pop().slice(0, -1), next = voSplitSentences('Word' + tail)[0].slice(4);
  if (first.length < head.length) whole = true;
  var stop = (/^[.!?]+/.exec(tail.slice(next.length)) || [''])[0];
  // The words after "Dear Sipho," start a sentence of their own.
  first = first.replace(/\s+/g, ' ').replace(/^ /, ''); next = next.replace(/\s+/g, ' ');
  var greeting = /^.*\b(?:Dear|Hi|Hello|Beste|Geagte) [^.!?:;,]{1,60}, (?=[A-Z])/.exec(first);
  if (greeting) { first = first.slice(greeting[0].length); whole = true; }
  // A date in the heading of a letter or an email ends where the letter begins.
  var opens = next.search(/ (?:Dear|Hi|Hello|Beste|Geagte) [^.!?:;,]{1,60}, [A-Z]/);
  if (opens >= 0) { next = next.slice(0, opens); stop = ''; }
  if (first.length > VO_DATED_SIDE || !whole) first = '…' + first.slice(-VO_DATED_SIDE).replace(/^\S*\s/, '');
  if (next.length > VO_DATED_SIDE) next = next.slice(0, VO_DATED_SIDE).replace(/\s\S*$/, '') + '…'; else next += stop;
  return (first + raw.slice(at, at + len).replace(/\s+/g, ' ') + next).trim();
}
// Where the running head and the running foot of each page end and begin: the words a
// page opens or closes with that stand in the same place on two pages near it, page
// numbers apart, four words at least. A document that prints "Analysis, v2, 25 December
// 2026, Page 12 of 19" at the foot of every page records no event on each of them.
function voRunningEnds(blocks) {
  var words = blocks.map(function (t) {
    var out = [], re = /\S+/g, m;
    while ((m = re.exec(t))) out.push({ w: m[0], at: m.index, end: m.index + m[0].length });
    return out;
  });
  function shared(a, b, foot) {
    var n = 0, most = Math.min(a.length, b.length, 40);
    while (n < most) {
      var x = a[foot ? a.length - 1 - n : n].w, y = b[foot ? b.length - 1 - n : n].w;
      // A page number changes from page to page; a date in the foot does not.
      if (x !== y && !(/^\d{1,4}(?:\/\d{1,4})?$/.test(x) && /^\d{1,4}(?:\/\d{1,4})?$/.test(y))) break;
      n++;
    }
    return n;
  }
  return words.map(function (w, p) {
    var end = [false, true].map(function (foot) {
      var times = {}, best = 0;
      for (var q = Math.max(0, p - 4); q <= Math.min(words.length - 1, p + 4); q++) if (q !== p) {
        var n = shared(w, words[q], foot);
        if (n >= 4 && n < w.length) times[n] = (times[n] || 0) + 1;
      }
      // The length most pages agree on: two pages may also open with the same first word.
      Object.keys(times).forEach(function (k) { if (times[k] > 1 && (!best || times[k] >= times[best])) best = +k; });
      // "... 2025." at the end of two pages is the end of their sentences, not of the foot.
      if (foot) for (var k = 3; k > 0; k--) if (best > k && /[.!?]["'\u2019\u201d)]?$/.test(w[w.length - best + k - 1].w)) return best - k >= 4 ? best - k : 0;
      return best;
    });
    return { from: end[0] ? w[end[0] - 1].end : 0, to: end[1] ? w[w.length - end[1]].at : blocks[p].length };
  });
}
function voBuildTimeline(findings, textBlocks, secondaryPages) {
  var events = [];
  var seen = {}; // one event per (calendar date, page), findings first
  var secSet = {};
  if (Array.isArray(secondaryPages)) for (var sp = 0; sp < secondaryPages.length; sp++) secSet[secondaryPages[sp]] = true;
  for (var i = 0; i < findings.length; i++) {
    var f = findings[i];
    if (!f || !f.anchor) continue;
    var dates = f.anchor.when || [];
    var fpage = (f.anchor.where && f.anchor.where[0]) || null;
    for (var d = 0; d < dates.length; d++) {
      var key = voDateSortKey(dates[d]);
      if (key === null) continue;
      seen[key + '@' + (fpage || 0)] = true;
      events.push({
        key: key, date: dates[d], type: f.type, source: 'finding',
        page: fpage,
        who: (f.anchor.who || []).map(function (x) { return x.name; }),
        evidence: String(f.evidence || '').replace(/\s+/g, ' ').trim()
      });
    }
  }
  if (textBlocks && textBlocks.length) {
    var VO_TL_MAX_DOC = 150;
    var added = 0, texts = textBlocks.map(function (t) { return String(t || '').replace(VO_SEAL_BOILERPLATE_RE, ' '); }), ends = voRunningEnds(texts);
    for (var p = 0; p < textBlocks.length && added < VO_TL_MAX_DOC; p++) {
      // A secondary-source, submission or analysis page is an account OF the
      // record, not the record; its dates are not presented as record events
      // (the engine demotes findings on these pages the same way).
      if (secSet[p + 1] || voIsVerumAnalysisPage(textBlocks[p])) continue;
      var raw = texts[p].slice(ends[p].from, Math.max(ends[p].from, ends[p].to));
      var ds = voExtractDates(raw);
      for (var k = 0; k < ds.length && added < VO_TL_MAX_DOC; k++) {
        // A numeric date with a two-digit year does not establish its century;
        // placing it would guess one, so it is not ordered (no date beats a
        // wrong one). Month-name and ISO forms always carry a four-digit year.
        if (/^\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2}$/.test(ds[k])) continue;
        var dk = voDateSortKey(ds[k]);
        if (dk === null) continue; // impossible / unparseable — not ordered, not guessed
        var sk = dk + '@' + (p + 1);
        if (seen[sk]) continue;    // a finding already carries this date on this page
        // Quote the line the date sits on, trimmed, so the event is anchored to
        // the record's own words — never a paraphrase or an inferred fact.
        // (the date itself may run over a line break).
        var stands = new RegExp(ds[k].replace(/[^A-Za-z0-9 ]/g, '\\$&').replace(/ /g, '\\s+')).exec(raw);
        if (!stands) continue;
        var snip = voDatedPassage(raw, stands.index, stands[0].length);
        // OCR debris around a date is an extraction limit, not a historical
        // event. Keep it out of the chronology until a person reads the image.
        if (voLooksGarbled(snip)) continue;
        seen[sk] = true;
        events.push({ key: dk, date: ds[k], type: 'DATE', source: 'document', page: p + 1, who: [], evidence: snip });
        added++;
      }
    }
  }
  events.sort(function (a, b) { return (a.key - b.key) || ((a.page || 0) - (b.page || 0)); });
  var lines = [];
  for (var e = 0; e < events.length; e++) {
    var ev = events[e];
    var whoStr = ev.who.length ? ev.who.join(', ') + ' — ' : '';
    var pgStr = ev.page ? ' (p.' + ev.page + ')' : '';
    lines.push('On ' + ev.date + ': ' + whoStr + ev.evidence + pgStr);
  }
  return { events: events, narrative: lines.join('\n') };
}

// The person-mention index: for every party the engine bound to a finding
// (anchor.who), the pages where they appear and the findings on those pages.
// This is DESCRIPTIVE — it maps who the DOCUMENT names to where, so a human can
// pull everything about a person quickly. It asserts NO culpability: being named
// near a contradiction is not being guilty of it. That determination is the
// court's; this index only says "here is where this name appears."
function voPersonIndexCandidate(name, kind) {
  var s = String(name || '').replace(/\s+/g, ' ').trim();
  if (/^(?:on|in|by|for|from|to|the|of|at)\b/i.test(s) ||
      /\b(?:human\s+rights|bar\s+association|association|memo(?:randum)?|trigger|misconduct|liability|fraud\s+liability|report|analysis|manifest|certificate)\b/i.test(s)) return false;
  return kind === 'role' || voLooksLikePerson(s);
}
function voBuildPersonIndex(findings) {
  var byName = {};
  for (var i = 0; i < findings.length; i++) {
    var f = findings[i];
    if (!f || !f.anchor || !f.anchor.who) continue;
    var pages = f.anchor.where || [];
    for (var w = 0; w < f.anchor.who.length; w++) {
      var person = f.anchor.who[w];
      if (!person || !person.name || !voPersonIndexCandidate(person.name, person.kind)) continue;
      var key = person.name.toLowerCase();
      if (!byName[key]) byName[key] = { name: person.name, kind: person.kind, pages: {}, mentions: [] };
      // A personal name is a stronger label than a bare role if both are seen.
      if (byName[key].kind === 'role' && person.kind === 'name') { byName[key].kind = 'name'; byName[key].name = person.name; }
      for (var p = 0; p < pages.length; p++) byName[key].pages[pages[p]] = true;
      byName[key].mentions.push({
        type: f.type,
        pages: pages.slice(),
        severity: f.severity || 0,
        evidence: String(f.evidence || '').replace(/\s+/g, ' ').trim()
      });
    }
  }
  var out = [];
  for (var k in byName) {
    if (!Object.prototype.hasOwnProperty.call(byName, k)) continue;
    var e = byName[k];
    var pageList = Object.keys(e.pages).map(Number).sort(function (a, b) { return a - b; });
    out.push({ name: e.name, kind: e.kind, pages: pageList, mentionCount: e.mentions.length, mentions: e.mentions });
  }
  // Most-mentioned first (the names a reviewer should look at soonest), then A→Z.
  out.sort(function (a, b) { return (b.mentionCount - a.mentionCount) || a.name.localeCompare(b.name); });
  return out;
}

// ===== Document fact index (descriptive; no contradictions, no verdicts) =====
// The foundation of cross-document reading (CROSS-DOC-CONTRADICTION-DESIGN.md,
// stage A). It classifies each page and extracts a small, page-anchored fact
// record from the RECORD pages, each field quoted from the page. It is purely
// descriptive: it states what a page says, quoted and paged. It asserts NO
// contradiction, names NO offence, reaches NO conclusion about ownership or
// anyone's conduct — those are not the engine's to make (Verdict Reservation).
// A secondary-source, submission or analysis page is classified as such and is
// NOT a record fact, so an account OF the record is never read as the record.
var VO_FACT_CLASS_CUES = [
  ['ownership-notice', /\b(?:notice of change of ownership|change of ownership of a vessel|change of ownership)\b/i],
  ['sale', /\b(?:deed of sale|agreement of sale|sale agreement|bill of sale|hereby sells?|sells? (?:to|the)|purchase price|sold (?:to|the)\b)/i],
  ['swap', /\b(?:swap(?:ped)?|exchange of vessels?|in exchange for|no money changing hands|exchanged the vessel)\b/i],
  ['lease', /\b(?:lease agreement|rental agreement|rental contract|monthly rental|the lessee|the lessor)\b/i],
  ['permit', /\b(?:permit conditions|fishing right|linefish right|licen[cs]e conditions|quota|permit number|zone [a-z]\b)/i],
  ['certificate', /\b(?:local general safety certificate|buoyancy certificate|survey certificate|safety certificate|certificate of)\b/i],
  ['correspondence', /\b(?:dear (?:sir|madam|mr|mrs|ms)|yours (?:faithfully|sincerely)|kind regards|subject:\s|^from:\s|^to:\s)/im]
];
function voClassifyPage(text, isSecondary) {
  if (isSecondary || voIsVerumAnalysisPage(text)) return 'analysis-secondary';
  var s = String(text || '').replace(/\s+/g, ' ');
  for (var i = 0; i < VO_FACT_CLASS_CUES.length; i++) if (VO_FACT_CLASS_CUES[i][1].test(s)) return VO_FACT_CLASS_CUES[i][0];
  return 'other';
}
var VO_FACT_VESSEL_RE = /\bDTD\s?\d{1,4}\s?[A-Z]\b/ig;
var VO_FACT_RIGHT_RE = /\b(?:LF|KSBS)\d{3,}\b/ig;
var VO_FACT_AMOUNT_RE = /\b(?:R|ZAR|USD|US\$|\$|EUR|€|GBP|£)\s?\d[\d  ,.]{2,}\d\b/ig;
var VO_FACT_COMPANYREG_RE = /\b\d{4}\/\d{6}\/\d{2}\b/g;
// A party name: a capitalised word, then capitalised words OR lowercase name
// particles ("van der", "de la", "von"), with an optional company suffix
// ("(Pty) Ltd", "CC", "Trust"), so "Pieter van der Merwe" and "Harbor (Pty)
// Ltd" are captured whole, not truncated to the first word.
var VO_FACT_PARTICLE = '(?:van(?:\\s+der|\\s+den)?|von|de(?:\\s+la|\\s+le)?|du|le|la|den|der|ter|ten|bin|al)';
var VO_FACT_SUFFIX = '(?:\\s+\\(Pty\\)\\s+Ltd|\\s+\\(Pty\\)\\s+Limited|\\s+\\(Edms\\)\\s+Bpk|\\s+CC|\\s+Ltd|\\s+Limited|\\s+Inc|\\s+LLP|\\s+Trust|\\s+NPC)?';
var VO_FACT_NAME = '([A-Z][A-Za-z.\'’-]+(?:\\s+(?:' + VO_FACT_PARTICLE + '|[A-Z][A-Za-z.\'’-]+)){0,4}' + VO_FACT_SUFFIX + ')';
// Shared negation/context gate (used by the authority detector D08 and by the
// cross-document owner-direction extractor). It answers one question: does the
// phrase at `idx` sit inside a NEGATED clause — "was never signed by or on
// behalf of…", "was never transferred from X to Y" — so a detector must not
// read it as a positive assertion? The negator must be the operative token
// immediately governing the phrase (end-anchored, at most a couple of adverbial
// fillers between), so a distant noun-negation ("there is no dispute that X
// transferred…") does NOT suppress a real claim. No regex lookbehind
// (Safari < 16.4): the preceding clause text is sliced out and tested forward.
var VO_NEGATOR_TAIL = /(?:\bno\b|\bnever\b|\bnot\b|\bcannot\b|\bwithout\b|\bneither\b|\bnor\b|\bun(?:signed|executed|dated)\b|\bfail(?:ed|s)?\s+to\b|\brefus(?:ed|es|e)\s+to\b|\bdeclin(?:ed|es|e)\s+to\b|\b\w*n['’]t\b)(?:\s+(?:been|yet|ever|actually|duly|validly|in\s+fact))*\s*$/i;
function voNegatedBefore(text, idx) {
  // the current clause only: drop everything up to the last clause terminator
  // within a bounded look-back, so a negator in an earlier sentence is ignored.
  var pre = String(text || '').slice(Math.max(0, idx - 48), idx).replace(/^[\s\S]*[.;:]\s/, '');
  return VO_NEGATOR_TAIL.test(pre);
}
var VO_FACT_OWNER_DIR = [
  new RegExp('previous owner\\s*:?\\s*' + VO_FACT_NAME + '[\\s\\S]{0,60}?new owner\\s*:?\\s*' + VO_FACT_NAME, 'i'),
  new RegExp('(?:transferred|transfer|changed|passed|sold)\\s+from\\s+' + VO_FACT_NAME + '\\s+to\\s+' + VO_FACT_NAME, 'i'),
  // "X (hereby) sells/sold/transferred/conveyed … to Y" — names both the
  // transferor and the new owner, as a sale or swap deed does. The transferor
  // is anchored to a sentence start (begin, or after a ". "/"; ") so it cannot
  // run back across a sentence boundary into a document title ("Deed of sale.
  // T.F. Hardouin…"). No lookbehind (Safari < 16.4) — the boundary is consumed.
  new RegExp('(?:^|[.;:]\\s+)' + VO_FACT_NAME + '\\s+(?:hereby\\s+)?(?:sell[s]?|sold|transfer(?:s|red)?|convey(?:s|ed)?)\\b[\\s\\S]{0,40}?\\bto\\s+' + VO_FACT_NAME, 'i')
];
// Acquirer only ("sells/transfers/conveys … to Y", "the vessel passes to Y"):
// a sale or swap page often names who the vessel goes TO without a "from X".
var VO_FACT_ACQUIRER = new RegExp('(?:sell[s]?|sold|transfer[s]?|transferred|convey[s]?|conveyed|awarded|passes|passed)\\b[\\s\\S]{0,40}?\\bto\\s+' + VO_FACT_NAME, 'i');
function voFactSnippet(raw, idx, len) {
  return voWordWindow(raw, idx - 90, idx + Math.min(len || 0, 60) + 90);
}
// The bounds [start,end) of the sentence/clause containing position `pos`,
// bounded by a real terminator on each side and capped so a run-on with no
// terminator cannot return the whole page. A terminator is [.;:] followed by
// whitespace, or a newline — but NOT a period inside an initial ("T.F.", "R.")
// nor inside a registration ("DTD200A."), which are masked first so they are not
// read as sentence ends. The mask is length-preserving, so positions map 1:1 to
// the original. Keyed off `pos` (a match START), never a match length, because
// the owner-name regex can greedily consume a trailing word. No regex lookbehind.
function voSentenceBounds(s, pos) {
  s = String(s || '');
  var MAX = 600;
  var mask = s.replace(/\b[A-Z]\./g, function (x) { return x.charAt(0) + '\x01'; });
  var TERM = /[.;:](?=\s)|\n/g, t, start = 0, end = s.length;
  while ((t = TERM.exec(mask)) !== null) {
    if (t.index < pos) { start = t.index + 1; }
    else { end = t.index + 1; break; }
    if (t.index === TERM.lastIndex) TERM.lastIndex++;
  }
  if (pos - start > MAX) start = pos - MAX;
  if (end - pos > MAX) end = pos + MAX;
  return { start: start, end: end };
}
// The FULL transfer sentence, stored BYTE-FAITHFULLY from the PRISTINE text —
// exact whitespace, the whole sentence (not a fixed window), read from the
// untouched source (not the boilerplate-stripped `raw`), so the record's quote is
// the real passage and "quoted from the page" is literally true (Sourcery #3/#4).
function voFullQuote(orig, idx) {
  var sb = voSentenceBounds(orig, idx);
  return String(orig || '').slice(sb.start, sb.end);
}
// Every vessel registration named in a span, normalised to the vessel key.
function voVesselsIn(str) {
  var out = [], m;
  VO_FACT_VESSEL_RE.lastIndex = 0;
  while ((m = VO_FACT_VESSEL_RE.exec(String(str || ''))) !== null) {
    out.push(m[0].replace(/\s+/g, '').toUpperCase());
    if (m.index === VO_FACT_VESSEL_RE.lastIndex) VO_FACT_VESSEL_RE.lastIndex++;
  }
  return out;
}
// The date that belongs to a transfer, not just the first date on the page. It
// is read from the transfer's own clause (the part of the sentence before the
// owner-direction match, back to the last terminator) plus a bounded window
// after it, where "on <date>" / "Dated <date>" sits. A date in another sentence
// on the page is never used, so it cannot flip a conflict's Type A/B shape. Only
// an established (four-digit-year) date qualifies; a two-digit year is ignored.
function voTransferDate(raw, start, len) {
  raw = String(raw || '');
  var before = raw.slice(Math.max(0, start - 60), start).replace(/^[\s\S]*[.;:]\s/, '');
  var win = before + raw.slice(start, start + (len || 0) + 100);
  var ds = voExtractDates(win);
  for (var i = 0; i < ds.length; i++) {
    if (!/^\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2}$/.test(ds[i]) && voDateSortKey(ds[i]) !== null) return ds[i];
  }
  return null;
}
// The vessel a transfer is ABOUT, so on a page naming more than one vessel the
// transfer binds to the right one, not to every vessel on the page (Sourcery #2).
// (1) the vessel named in the transfer's OWN sentence; else (2) the immediately-
// preceding sentence, but ONLY when it names exactly one vessel (a single-subject
// "Vessel DTDxxx." line) — never a multi-vessel listing, which is ambiguous and
// must not bind the transfer. Null when neither resolves to a single vessel.
// Searched on the pristine text (same indices as `raw`, which is length-preserving).
function voOwnerVessel(orig, idx) {
  orig = String(orig || '');
  var sb = voSentenceBounds(orig, idx);
  var inSent = voVesselsIn(orig.slice(sb.start, sb.end));
  if (inSent.length) return inSent[0];
  if (sb.start > 0) {
    var prev = voSentenceBounds(orig, sb.start - 1);
    var inPrev = voVesselsIn(orig.slice(prev.start, prev.end));
    if (inPrev.length === 1) return inPrev[0];
  }
  return null;
}
// Does a text span itself state a transfer (an owner direction or an acquirer)?
// Used so a leading document title is NOT stripped when the opening sentence is
// also the transfer ("Deed: Terry Hardouin sells DTD910Z to Ritzema Louw.") —
// stripping it would lose the transfer (Sourcery #4).
function voHasOwnerDir(s) {
  s = String(s || '');
  for (var i = 0; i < VO_FACT_OWNER_DIR.length; i++) if (VO_FACT_OWNER_DIR[i].test(s)) return true;
  return VO_FACT_ACQUIRER.test(s);
}
// Every match of a repeatable field, each with the verbatim line it sits on,
// so a page that names two vessels (a swap) shows both — never only the first.
function voFactAll(re, raw, norm) {
  var out = [], seen = {}, m;
  re.lastIndex = 0;
  while ((m = re.exec(raw)) !== null) {
    var v = norm ? norm(m[0]) : m[0].replace(/\s+/g, ' ').trim();
    if (seen[v]) continue;
    seen[v] = true;
    out.push({ value: v, quote: voFactSnippet(raw, m.index, m[0].length) });
    if (m.index === re.lastIndex) re.lastIndex++;
  }
  return out;
}
// The facts a single page states. Every value is kept WITH the verbatim line it
// came from (per-value quote), and repeatable fields keep all their matches. A
// field is empty/null when the page does not state it; nothing is inferred.
function voExtractPageFacts(text) {
  // `orig` is the pristine page text (byte-faithful quotes read from it). `raw`
  // has seal boilerplate blanked for matching — but LENGTH-PRESERVING (each match
  // replaced by an equal run of spaces) so an index in `raw` is the same index in
  // `orig`, and a quote sliced from `orig` is the untouched source (Sourcery #3).
  var orig = String(text || '');
  var raw = orig.replace(VO_SEAL_BOILERPLATE_RE, function (m) { return Array(m.length + 1).join(' '); });
  var facts = {
    vessels: voFactAll(VO_FACT_VESSEL_RE, raw, function (x) { return x.replace(/\s+/g, '').toUpperCase(); }),
    rights: voFactAll(VO_FACT_RIGHT_RE, raw, function (x) { return x.toUpperCase(); }),
    amounts: voFactAll(VO_FACT_AMOUNT_RE, raw),
    companyRegs: voFactAll(VO_FACT_COMPANYREG_RE, raw),
    date: null, dateQuote: null, ownerFrom: null, ownerTo: null, ownerQuote: null, ownerQuoteFull: null, ownerDate: null, ownerVessel: null
  };
  var ds = voExtractDates(raw);
  for (var di = 0; di < ds.length; di++) {
    // the instrument's date: the first date with an established (four-digit) year
    if (!/^\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2}$/.test(ds[di]) && voDateSortKey(ds[di]) !== null) {
      facts.date = ds[di];
      var dAt = raw.indexOf(ds[di]);
      facts.dateQuote = dAt >= 0 ? voFactSnippet(raw, dAt, ds[di].length) : null;
      break;
    }
  }
  // A trailing capitalised non-name word ("Dated", "Signed", "The") can be
  // pulled into the name match; strip it so the party is just the party. A
  // company suffix (Ltd/CC/Trust) is NOT a trailing stopword and is kept.
  var VO_FACT_NAME_TAIL = /\s+(?:dated|date|signed|on|of|at|in|by|and|for|to|the|this|that|vessel|registration|previous|new|owner|hereby|was|is)\b[\s\S]*$/i;
  var cleanName = function (n) { return n.replace(/\s+/g, ' ').trim().replace(VO_FACT_NAME_TAIL, '').replace(/[\s.,;:]+$/, '').trim(); };
  // Drop a leading document title ("DEED OF SALE.", "Notice of Change of
  // Ownership of a Vessel.") before reading the owner direction, so a transferor
  // name is never captured from the title instead of the body. The offset is
  // kept so the quote still points into the real page text.
  // …UNLESS the opening sentence is itself the transfer ("Deed: Terry Hardouin
  // sells DTD910Z to Ritzema Louw."), in which case stripping it would lose the
  // transfer — so only strip a title that does not itself state one (Sourcery #4).
  var titleM = raw.match(/^\s*[\s\S]{0,80}?\b(?:deed|notice|agreement|memorandum|certificate|licen[cs]e|lease|contract|minute|affidavit|letter|register|application)\b[^.]{0,80}?\.\s+/i);
  var bodyAt = (titleM && !voHasOwnerDir(titleM[0])) ? titleM[0].length : 0;
  var body = raw.slice(bodyAt);
  // A NEGATED transfer ("… was never transferred from X to Y") is not a transfer:
  // skip it so a non-event never becomes a positive ownership claim. The date is
  // read from the transfer's own clause (voTransferDate), never the first date on
  // the page, so an unrelated page date cannot flip the conflict's shape.
  for (var oi = 0; oi < VO_FACT_OWNER_DIR.length; oi++) {
    var om = body.match(VO_FACT_OWNER_DIR[oi]);
    if (om && !voNegatedBefore(raw, bodyAt + om.index)) {
      facts.ownerFrom = cleanName(om[1]); facts.ownerTo = cleanName(om[2]);
      facts.ownerQuote = voFactSnippet(raw, bodyAt + om.index, om[0].length);
      facts.ownerQuoteFull = voFullQuote(orig, bodyAt + om.index);
      facts.ownerDate = voTransferDate(raw, bodyAt + om.index, om[0].length);
      facts.ownerVessel = voOwnerVessel(orig, bodyAt + om.index);
      break;
    }
  }
  if (!facts.ownerTo) {
    var am = body.match(VO_FACT_ACQUIRER);
    if (am && !voNegatedBefore(raw, bodyAt + am.index)) {
      facts.ownerTo = cleanName(am[1]);
      facts.ownerQuote = voFactSnippet(raw, bodyAt + am.index, am[0].length);
      facts.ownerQuoteFull = voFullQuote(orig, bodyAt + am.index);
      facts.ownerDate = voTransferDate(raw, bodyAt + am.index, am[0].length);
      facts.ownerVessel = voOwnerVessel(orig, bodyAt + am.index);
    }
  }
  return facts;
}
// Flatten a page's facts into {label, value, quote} rows so every stated value
// carries its own verbatim support.
function voFactRows(f) {
  var rows = [];
  f.vessels.forEach(function (v) { rows.push({ label: 'vessel', value: v.value, quote: v.quote }); });
  if (f.ownerFrom || f.ownerTo) rows.push({ label: 'owner', value: (f.ownerFrom || '?') + ' → ' + (f.ownerTo || '?'), quote: f.ownerQuote });
  f.rights.forEach(function (v) { rows.push({ label: 'right', value: v.value, quote: v.quote }); });
  f.amounts.forEach(function (v) { rows.push({ label: 'amount', value: v.value, quote: v.quote }); });
  f.companyRegs.forEach(function (v) { rows.push({ label: 'company reg', value: v.value, quote: v.quote }); });
  if (f.date) rows.push({ label: 'date', value: f.date, quote: f.dateQuote });
  return rows;
}
// One record per RECORD page that states at least one fact; secondary/analysis
// pages are listed separately and never enter the record set. Each record
// carries the flattened fact rows, every one with its own verbatim quote.
function voBuildFactIndex(textBlocks, secondaryPages) {
  var records = [], excluded = [];
  if (!textBlocks || !textBlocks.length) return { records: records, excluded: excluded };
  var secSet = {};
  if (Array.isArray(secondaryPages)) for (var s = 0; s < secondaryPages.length; s++) secSet[secondaryPages[s]] = true;
  for (var p = 0; p < textBlocks.length; p++) {
    var page = p + 1;
    var kind = voClassifyPage(textBlocks[p], !!secSet[page]);
    if (kind === 'analysis-secondary') { excluded.push({ page: page, kind: kind }); continue; }
    var f = voExtractPageFacts(textBlocks[p]);
    var rows = voFactRows(f);
    if (!rows.length) continue;
    records.push({
      page: page, kind: kind, facts: rows,
      vessels: f.vessels.map(function (x) { return x.value; }),
      rights: f.rights.map(function (x) { return x.value; }),
      amounts: f.amounts.map(function (x) { return x.value; }),
      companyRegs: f.companyRegs.map(function (x) { return x.value; }),
      date: f.date, ownerFrom: f.ownerFrom, ownerTo: f.ownerTo, ownerQuote: f.ownerQuote, ownerQuoteFull: f.ownerQuoteFull, ownerDate: f.ownerDate, ownerVessel: f.ownerVessel
    });
  }
  return { records: records, excluded: excluded };
}

// ===== Cross-document conflict detection (stage B) ===========================
// It reads the fact index (RECORD pages only) and reports where two record
// pages make claims about the SAME subject that the record cannot reconcile. It
// is a contradiction detector, NOT a judge: it names no offence, declares no
// owner, and reaches no conclusion. Each conflict quotes both pages.
//
// The SHAPE of a conflict is classified before a sentence is written about it
// (the durable fix for the founder's wording review of 6 October): two pages
// merely naming the same vessel is not a conflict. A conflict needs the SAME
// previous owner (transferor) transferring the vessel to two DIFFERENT people —
//  - type A, same date: two transfers on one day; both cannot be the sole one;
//  - type B, different dates: successive transfers the record does not reconcile
//    (it does not state how the previous owner still held the vessel to make the
//    second transfer). Successive owners on different dates are NOT, by
//    themselves, a contradiction — only the unexplained same-transferor chain is.
// The wording is fixed per type and pinned by a forbidden-words test and a
// runtime guard (no offence word, no verdict, no "therefore"/"valid"/"title"…).
var VO_NAME_STOP_TOK = { pty: 1, ltd: 1, limited: 1, cc: 1, inc: 1, llp: 1, trust: 1, npc: 1, edms: 1, bpk: 1, request: 1, in: 1, ref: 1, no: 1, number: 1, the: 1, of: 1, and: 1, to: 1, mr: 1, mrs: 1, ms: 1, dr: 1, adv: 1, prof: 1 };
function voNameCore(n) { return String(n || '').toLowerCase().replace(/\(.*?\)/g, ' ').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim(); }
function voNameTokens(n) { return voNameCore(n).split(' ').filter(function (t) { return t && !VO_NAME_STOP_TOK[t]; }); }
function voNameSurname(n) { var t = voNameTokens(n); return t.length ? t[t.length - 1] : ''; }
// Do two first-name sets belong to the same person? A bare surname (no first
// name on one side) cannot disprove identity. Otherwise the leading given names
// must be compatible: an initial against a name beginning with that letter
// ("R." ↔ "Ritzema", "T." ↔ "Terry"), two equal names, or one a prefix of the
// other ("Ritz" ⊂ "Ritzema"). Two different full first names ("John" vs "Jane")
// are NOT compatible — a shared surname does not make them one party.
function voNameFirstCompatible(a, b) {
  var fa = voNameTokens(a), fb = voNameTokens(b);
  fa = fa.slice(0, Math.max(0, fa.length - 1)); // drop the surname token
  fb = fb.slice(0, Math.max(0, fb.length - 1));
  if (!fa.length || !fb.length) return true;
  var x = fa[0], y = fb[0];
  if (x === y) return true;
  if (x.length === 1 || y.length === 1) return x.charAt(0) === y.charAt(0);
  return x.indexOf(y) === 0 || y.indexOf(x) === 0;
}
// Two party names are the SAME party when, after dropping titles and non-name
// noise ("Mr", a mis-parsed trailing "REQUEST"), one core contains the other (an
// initialled or sub-name form of the same name), OR they share a surname AND
// their given names are compatible. A shared surname ALONE is not enough — two
// different people can share one (Sourcery #1). An unreadable name is not assumed
// to match. This keeps "R. Louw", "Ritzema Louw" and "Ritzema Louw REQUEST" as
// one party while keeping, e.g., "John Smith" and "Jane Smith" apart.
function voSameParty(a, b) {
  var ta = voNameTokens(a).join(' '), tb = voNameTokens(b).join(' ');
  if (!ta || !tb) return false;
  if (ta === tb || ta.indexOf(tb) !== -1 || tb.indexOf(ta) !== -1) return true;
  var sa = voNameSurname(a), sb = voNameSurname(b);
  if (!sa || sa !== sb) return false;
  return voNameFirstCompatible(a, b);
}
// No conflict statement may read as a verdict or a legal conclusion.
var VO_CONFLICT_FORBIDDEN = /\b(fraud|fraudulent|forgery|forged|illegal|unlawful|the (?:true|rightful) owner|therefore|consequently|which (?:proves|shows)|guilty|crime|criminal|liable|wrongdoing|valid|invalid|void|title)\b/i;
function voCrossDocConflicts(factIndex) {
  var out = [], seen = {};
  var recs = (factIndex && factIndex.records) || [];
  var byVessel = {};
  for (var i = 0; i < recs.length; i++) {
    var r = recs[i];
    if (!r.ownerTo || !r.ownerFrom || !r.vessels || !r.vessels.length) continue; // need a transferor AND a new owner
    // Bind the transfer to ITS vessel, not every vessel on the page (Sourcery #2):
    // the vessel named in the transfer passage, else the sole vessel on the page,
    // else none — a multi-vessel page whose transfer names no vessel is not grouped.
    var tv = (r.ownerVessel && r.vessels.indexOf(r.ownerVessel) !== -1) ? r.ownerVessel
           : (r.vessels.length === 1 ? r.vessels[0] : null);
    if (!tv) continue;
    (byVessel[tv] = byVessel[tv] || []).push(r);
  }
  Object.keys(byVessel).sort().forEach(function (vessel) {
    var list = byVessel[vessel];
    for (var a = 0; a < list.length; a++) {
      for (var b = a + 1; b < list.length; b++) {
        var ra = list[a], rb = list[b];
        if (ra.page === rb.page) continue;
        if (!voSameParty(ra.ownerFrom, rb.ownerFrom)) continue;  // not the same previous owner — not this conflict
        if (voSameParty(ra.ownerTo, rb.ownerTo)) continue;        // same new owner — no conflict
        var key = vessel + '|' + Math.min(ra.page, rb.page) + '|' + Math.max(ra.page, rb.page);
        if (seen[key]) continue;
        seen[key] = true;
        // Order and classify by the TRANSFER date (ownerDate — the date in the
        // transfer's own clause), never the first date on the page, so an
        // unrelated page date cannot flip Type A (same day) vs Type B (chain gap).
        var ka = voDateSortKey(ra.ownerDate || ''), kb = voDateSortKey(rb.ownerDate || '');
        var lo, hi;
        if (ka !== null && kb !== null && ka !== kb) { lo = ka < kb ? ra : rb; hi = ka < kb ? rb : ra; }
        else { lo = ra.page <= rb.page ? ra : rb; hi = ra.page <= rb.page ? rb : ra; }
        var transferor = lo.ownerFrom;
        var sameDate = (lo.ownerDate && hi.ownerDate && lo.ownerDate === hi.ownerDate);
        var type, statement;
        if (sameDate) {
          type = 'A';
          // Both owners named inline, symmetric with type B: a reader sees at a
          // glance which two parties are in conflict (founder sign-off, 9 Oct 2026).
          statement = 'Page ' + lo.page + ' states ' + transferor + ' transferred ' + vessel + ' to ' + lo.ownerTo + ' on ' + lo.ownerDate + '. ' +
            'Page ' + hi.page + ' states ' + transferor + ' transferred the same vessel to ' + hi.ownerTo + ' on the same date, ' + hi.ownerDate + '. ' +
            'The record states two transfers of the same vessel by the same previous owner on the same day to two different people; both cannot be the sole transfer.';
        } else {
          type = 'B';
          var loDate = lo.ownerDate ? ' on ' + lo.ownerDate : '', hiDate = hi.ownerDate ? ' on ' + hi.ownerDate : '';
          statement = 'Page ' + lo.page + ' states ' + transferor + ' transferred ' + vessel + ' to ' + lo.ownerTo + loDate + '. ' +
            'Page ' + hi.page + ' states ' + transferor + ' transferred the same vessel to ' + hi.ownerTo + hiDate + '. ' +
            'The record states two transfers of the same vessel by the same previous owner to two different people, and does not explain how the previous owner retained the vessel to make the second transfer' + (lo.ownerDate && hi.ownerDate ? ' after the first' : '') + '.';
        }
        if (VO_CONFLICT_FORBIDDEN.test(statement)) continue; // never emit a statement that reads as a conclusion
        out.push({
          kind: 'ownership', type: type, subject: vessel, transferor: transferor,
          a: { page: lo.page, owner: lo.ownerTo, date: lo.ownerDate || null, quote: lo.ownerQuote || null, quoteFull: lo.ownerQuoteFull || null },
          b: { page: hi.page, owner: hi.ownerTo, date: hi.ownerDate || null, quote: hi.ownerQuote || null, quoteFull: hi.ownerQuoteFull || null },
          statement: statement
        });
      }
    }
  });
  return out;
}

function detectSerialPatterns(textBlocks) {
  var findings = [];
  var blocks = (textBlocks && textBlocks.length) ? textBlocks.map(function (b) { return String(b || '').toLowerCase(); }) : [''];
  var nWin = Math.max(1, blocks.length - SERIAL_WINDOW_PAGES + 1);

  for (var spKey in SERIAL_PATTERNS) {
    var pattern = SERIAL_PATTERNS[spKey];
    var best = null; // { matchedStages, details, startPage, endPage }

    for (var w = 0; w < nWin; w++) {
      var windowText = blocks.slice(w, w + SERIAL_WINDOW_PAGES).join(' ');
      var matchedStages = 0, matchedDetails = [], matchedTrace = [];
      for (var s = 0; s < pattern.stages.length; s++) {
        var stage = pattern.stages[s];
        for (var k = 0; k < stage.keywords.length; k++) {
          var kw = stage.keywords[k];
          if (!voSerialStageStrong(kw)) continue; // generic single word cannot alone satisfy a stage
          if (voSerialKeywordHit(windowText, kw)) {
            matchedStages++;
            matchedDetails.push(stage.indicator + ': "' + kw + '"');
            // Trace anchor (batch 5f): the first page of this window whose own
            // text carries the keyword, so a corroborated pattern can be read
            // stage by stage, page by page, in the scheme's own order. A hit
            // that only spans the page boundary of the joined window text
            // anchors to the window's first page.
            var kwPage = w + 1;
            for (var pg = w; pg < Math.min(blocks.length, w + SERIAL_WINDOW_PAGES); pg++) {
              if (voSerialKeywordHit(blocks[pg], kw)) { kwPage = pg + 1; break; }
            }
            matchedTrace.push({ stage: stage.indicator, keyword: kw, page: kwPage });
            break;
          }
        }
      }
      if (!best || matchedStages > best.matchedStages) {
        best = { matchedStages: matchedStages, details: matchedDetails, trace: matchedTrace, startPage: w + 1, endPage: Math.min(blocks.length, w + SERIAL_WINDOW_PAGES) };
      }
    }

    var enough = (pattern.stages.length >= 4) ? (best.matchedStages >= 3) : (best.matchedStages >= 2);
    if (!enough) continue;

    // Report the location as the page cluster where the stages co-occurred.
    var loc = (blocks.length <= 1)
      ? 'Full document'
      : (best.startPage === best.endPage ? ('Page ' + best.startPage) : ('Pages ' + best.startPage + '-' + best.endPage));
    findings.push({
      type: 'SERIAL',
      serialPattern: spKey,
      serialName: pattern.name,
      severity: pattern.severity,
      category: pattern.category,
      evidence: pattern.name + ' detected: ' + best.matchedStages + '/' + pattern.stages.length + ' stages matched within a ' +
        SERIAL_WINDOW_PAGES + '-page window. ' + best.details.join('; '),
      // Stage-by-stage trace in scheme order, each stage anchored to the page
      // where its keyword was found (batch 5f; rendered as the trace view in
      // the report's Serial Pattern Analysis section, exported as
      // serial_trace in the findings JSON).
      trace: best.trace,
      location: loc
    });
  }

  return findings;
}

// ===================== PER-PAGE TEXT EXTRACTION (with ToUnicode CMap) =====================
// Restores per-page forensic page anchoring. Uses pdf-lib low-level objects.
// Returns array of word tokens for one page (same shape as extractPdfText).

function _voParseToUnicode(cmapStr) {
  // Parse beginbfchar / beginbfrange blocks of a ToUnicode CMap.
  var map = {};
  var i, j;
  // CODE WIDTH. A CMap's codespacerange states how many bytes one character
  // code is: <00> <FF> is one byte, <0000> <FFFF> two. Chromium/Skia "print
  // to PDF" (every markdown export, every web page saved as PDF) draws text
  // with Type3 fonts and ONE-BYTE codes (<39> Tj); the decoder below once
  // assumed two bytes for every mapped font, read <39> as nothing, and a
  // 17-page native-text report reached the engine as seventeen empty pages
  // (13 September 2026: "AllFuels_Timeline_Report"). The width is recorded on
  // the map (non-enumerable, so key counts stay honest) and, absent a
  // codespacerange, inferred from the mapped keys' own length.
  var codeBytes = 0;
  var csRe = /begincodespacerange([\s\S]*?)endcodespacerange/g, csm;
  while ((csm = csRe.exec(cmapStr)) !== null) {
    var csPairs = csm[1].match(/<([0-9A-Fa-f]+)>/g) || [];
    for (i = 0; i < csPairs.length; i++) {
      var w = Math.ceil((csPairs[i].length - 2) / 2);
      if (w >= 1 && w <= 4 && (codeBytes === 0 || w < codeBytes)) codeBytes = w;
    }
  }
  var bfcharRe = /beginbfchar([\s\S]*?)endbfchar/g;
  var m;
  while ((m = bfcharRe.exec(cmapStr)) !== null) {
    var pairs = m[1].match(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g) || [];
    for (i = 0; i < pairs.length; i++) {
      var p = pairs[i].match(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/);
      if (p) map[p[1].toUpperCase()] = _voHexToUniStr(p[2]);
    }
  }
  var bfrangeRe = /beginbfrange([\s\S]*?)endbfrange/g;
  while ((m = bfrangeRe.exec(cmapStr)) !== null) {
    var body = m[1];
    // Array form: <start> <end> [<u1> <u2> ...]
    var arrRe = /<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*\[([\s\S]*?)\]/g;
    var am;
    while ((am = arrRe.exec(body)) !== null) {
      var start = parseInt(am[1], 16);
      var codes = am[3].match(/<([0-9A-Fa-f]+)>/g) || [];
      for (j = 0; j < codes.length; j++) {
        var codeHex = (start + j).toString(16).toUpperCase();
        while (codeHex.length < am[1].length) codeHex = '0' + codeHex;
        map[codeHex] = _voHexToUniStr(codes[j].slice(1, -1));
      }
    }
    // Sequential form: <start> <end> <base>
    var seqRe = /<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g;
    var sm;
    var bodyNoArr = body.replace(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*\[[\s\S]*?\]/g, '');
    while ((sm = seqRe.exec(bodyNoArr)) !== null) {
      var lo = parseInt(sm[1], 16), hi = parseInt(sm[2], 16);
      var baseHex = sm[3];
      var base = parseInt(baseHex, 16);
      if (hi - lo > 4096) continue; // sanity guard
      for (j = lo; j <= hi; j++) {
        var ch = (j).toString(16).toUpperCase();
        while (ch.length < sm[1].length) ch = '0' + ch;
        var uni = (base + (j - lo)).toString(16).toUpperCase();
        while (uni.length < baseHex.length) uni = '0' + uni;
        map[ch] = _voHexToUniStr(uni);
      }
    }
  }
  if (!codeBytes) {
    var keys = Object.keys(map), minLen = 0;
    for (i = 0; i < keys.length; i++) { if (!minLen || keys[i].length < minLen) minLen = keys[i].length; }
    codeBytes = minLen ? Math.max(1, Math.min(4, Math.ceil(minLen / 2))) : 2;
  }
  try { Object.defineProperty(map, '__codeBytes', { value: codeBytes, enumerable: false }); } catch (eDef) {}
  return map;
}

// The number of bytes in one character code for a parsed ToUnicode map.
function _voCmapCodeBytes(cmap) {
  var b = cmap && cmap.__codeBytes;
  return (b >= 1 && b <= 4) ? b : 2;
}

// A code as the CMap keys it: zero-padded to the code width, upper-case.
function _voCmapKey(code, codeBytes) {
  var k = code.toString(16).toUpperCase();
  while (k.length < codeBytes * 2) k = '0' + k;
  return k;
}

function _voHexToUniStr(hex) {
  // Interpret hex as UTF-16BE code units
  var out = '';
  if (hex.length % 4 !== 0) hex = ('000' + hex).slice(-(Math.ceil(hex.length / 4) * 4));
  for (var i = 0; i + 4 <= hex.length; i += 4) {
    out += String.fromCharCode(parseInt(hex.substring(i, i + 4), 16));
  }
  return out;
}

// A content stream is bytes, not UTF-8: read as UTF-8, a letter such as \xE9 or a curly
// quote stored as \x92 became an unknown-character sign, and a two-byte code was destroyed.
function _voContentText(u8) {
  var out = '';
  for (var i = 0; i < u8.length; i += 8192) out += String.fromCharCode.apply(null, u8.subarray(i, i + 8192));
  return out;
}

// A font of two-byte codes may draw a literal string as well as a hex one. The same codes
// as hex, or null when the string is of one-byte codes.
function _voWideLiteral(text, cmap, simple) {
  if (simple || !cmap || cmap.__codeBytes !== 2 || !text || text.length % 2) return null;
  var hex = '';
  for (var i = 0; i < text.length; i++) { var code = text.charCodeAt(i); if (code > 255) return null; hex += _voCmapKey(code, 1); }
  return hex;
}

function _voDecodeParenString(raw) {
  // Decode PDF literal string escapes
  var out = '';
  for (var i = 0; i < raw.length; i++) {
    var c = raw[i];
    if (c === '\\' && i + 1 < raw.length) {
      var n = raw[i + 1];
      if (n === 'n') { out += '\n'; i++; }
      else if (n === 'r') { out += '\r'; i++; }
      else if (n === 't') { out += '\t'; i++; }
      else if (n === 'b') { out += '\b'; i++; } // a code like any other: the font's map may call it an apostrophe
      else if (n === 'f') { out += '\f'; i++; }
      else if (n === '(' || n === ')' || n === '\\') { out += n; i++; }
      else if (n >= '0' && n <= '7') {
        var oct = n; var k = i + 2;
        while (k < raw.length && k < i + 4 && raw[k] >= '0' && raw[k] <= '7') { oct += raw[k]; k++; }
        out += String.fromCharCode(parseInt(oct, 8) & 0xFF);
        i = k - 1;
      }
      else if (n === '\n' || n === '\r') { i++; if (n === '\r' && raw[i + 1] === '\n') i++; }
      else { out += n; i++; }
    } else {
      out += c;
    }
  }
  return out;
}

// WinAnsiEncoding 0x80-0x9F (the part that differs from Latin-1); '' = unassigned.
var VO_WINANSI_HIGH = ['€', '', '‚', 'ƒ', '„', '…', '†', '‡', 'ˆ', '‰', 'Š', '‹', 'Œ', '', 'Ž', '',
  '', '‘', '’', '“', '”', '•', '–', '—', '˜', '™', 'š', '›', 'œ', '', 'ž', 'Ÿ'];
function _voDecodeHexString(hex, cmap, simpleFont) {
  hex = hex.replace(/\s+/g, '');
  var out = '';
  if (!(cmap && Object.keys(cmap).length > 0) && simpleFont) {
    // A simple font with no ToUnicode map: one byte per glyph, read as
    // WinAnsi (the standard-14 fonts' encoding; 0x80-0x9F carry the curly
    // quotes, dashes and ellipsis a report prints). Never UTF-16.
    for (var sb = 0; sb + 2 <= hex.length; sb += 2) {
      var sv = parseInt(hex.substring(sb, sb + 2), 16);
      if (sv >= 0x80 && sv <= 0x9F) { var wa = VO_WINANSI_HIGH[sv - 0x80]; if (wa) out += wa; continue; }
      if (sv >= 32 && sv !== 127 && sv <= 255) out += String.fromCharCode(sv);
    }
    return out;
  }
  if (cmap && Object.keys(cmap).length > 0) {
    // Codes are as wide as the CMap says (Identity-H: 2 bytes; Chromium's
    // Type3 fonts and most simple fonts with a ToUnicode: 1 byte).
    var width = _voCmapCodeBytes(cmap) * 2;
    if (hex.length % 2 === 1) hex += '0';
    for (var i = 0; i + width <= hex.length; i += width) {
      var code = hex.substring(i, i + width).toUpperCase();
      if (cmap[code] !== undefined) out += cmap[code];
      else {
        var cp = parseInt(code, 16);
        if (cp >= 32 && cp < 0xD800) out += String.fromCharCode(cp);
      }
    }
  } else {
    // No cmap: try UTF-16BE then latin1 bytes
    if (hex.length % 4 === 0) {
      for (var j = 0; j + 4 <= hex.length; j += 4) {
        var v = parseInt(hex.substring(j, j + 4), 16);
        if (v >= 32 && v < 0xD800) out += String.fromCharCode(v);
      }
    }
    if (!out) {
      for (var k = 0; k + 2 <= hex.length; k += 2) {
        var b = parseInt(hex.substring(k, k + 2), 16);
        if (b >= 32 && b <= 126) out += String.fromCharCode(b);
      }
    }
  }
  return out;
}

// Tokenise one text-showing string into glyph tokens for the page buffer.
// Whitespace becomes a ' ' sentinel; EVERY visible glyph is kept, punctuation
// included. The old filter dropped any token without a letter or digit, and on
// a PDF that draws each glyph with its own operator the full stop, slash,
// brackets and ampersand vanished before the letters were re-joined: the
// annexure EB cover "Confirmed Losses: R231.3 Million" was sealed into the
// report as "R2313 Million", "t/a" became "ta", "(Pty)" became "Pty", and a
// registration number lost its slashes and was then reported as fake. A quote
// in a sealed report must be the record's own characters (PD2).
var VO_LIGATURES = ['ff', 'fi', 'fl', 'ffi', 'ffl', 'st', 'st'];
function _voGlyphTokens(t, texts) {
  if (!t) return;
  // C0/C1 control bytes (a WinAnsi bullet \225 in a font with no ToUnicode
  // map) are not characters the record shows; drop them before tokenising.
  // A ligature is one drawn sign for two or three letters ("certi\uFB01cate"): it is
  // read as its letters, or no search for the word would ever find it.
  var parts = String(t).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F-\x9F]/g, '')
    .replace(/[\uFB00-\uFB06]/g, function (c) { return VO_LIGATURES[c.charCodeAt(0) - 0xFB00]; }).split(/(\s+)/);
  for (var q = 0; q < parts.length; q++) {
    var w = parts[q];
    if (!w) continue;
    if (/^\s+$/.test(w)) { texts.push(' '); continue; } // word boundary sentinel
    texts.push(w);
  }
}

// The widths a font gives its codes, in thousandths of an em: /Widths of a simple
// font, /W and /DW of a composite one. Null when the file does not say, or when the
// codes are not two bytes wide; nothing is then measured.
function _voFontWidths(doc, fobj, simple) {
  var name = function (n) { return PDFLib.PDFName.of(n); };
  var num = function (o) { o = o && doc.context.lookup(o); return o && typeof o.asNumber === 'function' ? o.asNumber() : null; };
  var arr = function (o) { o = o && doc.context.lookup(o); return o && typeof o.size === 'function' && typeof o.get === 'function' ? o : null; };
  try {
    var by = {}, i;
    if (simple) {
      var ws = arr(fobj.get(name('Widths'))), first = num(fobj.get(name('FirstChar')));
      if (!ws || first === null) return null;
      // A Type3 font (Chromium) states its widths in its own units; its matrix gives the em.
      var per = 1;
      if (/Type3/.test(String(fobj.get(name('Subtype'))))) {
        var fm = arr(fobj.get(name('FontMatrix'))), fx = fm ? num(fm.get(0)) : null;
        if (!(fx > 0)) return null;
        per = fx * 1000;
      }
      for (i = 0; i < ws.size(); i++) { var one = num(ws.get(i)); by[first + i] = one === null ? null : one * per; }
      return { bytes: 1, by: by, other: null };
    }
    if (!/Identity-H/.test(String(fobj.get(name('Encoding'))))) return null;
    var kid = doc.context.lookup(arr(fobj.get(name('DescendantFonts'))).get(0)), w = arr(kid.get(name('W')));
    var dw = num(kid.get(name('DW')));
    for (i = 0; w && i + 1 < w.size();) {
      var from = num(w.get(i)), list = arr(w.get(i + 1));
      if (list) { for (var k = 0; k < list.size(); k++) by[from + k] = num(list.get(k)); i += 2; continue; }
      var to = num(w.get(i + 1)), each = num(w.get(i + 2));
      if (from === null || to === null || to - from > 65535) return null;
      for (var c = from; c <= to; c++) by[c] = each;
      i += 3;
    }
    return { bytes: 2, by: by, other: dw === null ? 1000 : dw };
  } catch (e) { return null; }
}
// How far one drawn string moves the pen, in ems. Null when a width is unknown.
function _voRunWidth(widths, hex, literal) {
  if (!widths) return null;
  var codes = [], i;
  if (hex !== null) {
    hex = hex.replace(/\s+/g, '');
    for (i = 0; i + widths.bytes * 2 <= hex.length; i += widths.bytes * 2) codes.push(parseInt(hex.substr(i, widths.bytes * 2), 16));
  } else {
    if (widths.bytes !== 1) return null;
    for (i = 0; i < literal.length; i++) codes.push(literal.charCodeAt(i));
  }
  var sum = 0;
  for (i = 0; i < codes.length; i++) {
    var w = widths.by[codes[i]];
    if (typeof w !== 'number') w = widths.other;
    if (typeof w !== 'number') return null;
    sum += w;
  }
  return sum / 1000;
}
// Two strings drawn on one line belong to one word when the second starts where the
// first ends. Chromium breaks a word at every kerned pair ("W" + "atkins", "T" +
// "omlin"), and each piece used to be read as a word of its own, so names were
// misspelt and a true quotation could fail to be found. A word space is about a
// quarter of an em; a kerned pair is set closer than its widths, never this far apart.
var VO_TOUCHING_EM = 0.08;
var VO_OVERLAP_EM = -0.4;
var VO_NEW_LINE_EM = 0.5;

// Merge glyph-level tokens into words. Rules, in order:
//  - a ' ' sentinel ends the current word;
//  - single-character tokens with nothing between them form one word
//    ("N","F","O" -> "NFO"; "R","2","3","1",".","3" -> "R231.3");
//  - a punctuation glyph drawn right after a multi-character token attaches to
//    it, and the word then continues ("R231" + "." + "3" -> "R231.3",
//    "agreement" + "." -> "agreement.");
//  - a glyph run that ends in punctuation attaches to the word drawn right
//    after it ("(" + "Pty" + ")" -> "(Pty)");
//  - two multi-character tokens, or a letter/digit glyph beside a word, stay
//    separate words: kerned words drawn as separate strings keep their space
//    ("a" + "lease" -> "a lease", exactly as before).
var VO_TJ_SPACE_KERN = -180; // thousandths of an em; a word space is typically -250 to -333
var VO_GLYPH_OPENER = /^[(\[{"“‘]$/;   // never attaches backward; carried onto the next word
var VO_GLYPH_JOINER = /[\/\-@']$/;               // a word ending in one of these pulls the next word onto itself ('&' is a word of its own: "Agreements & The")
function _voMergeGlyphRuns(texts) {
  var merged = [], run = [], attach = false;
  var isAlnum = function (c) { return /[a-zA-Z0-9]/.test(c); };
  var flush = function () { if (run.length) merged.push(run.join('')); run = []; };
  var last = function () { return merged.length ? merged[merged.length - 1] : ''; };
  for (var t = 0; t <= texts.length; t++) {
    var tok = t < texts.length ? texts[t] : null;
    if (tok === null) { flush(); break; }
    if (tok === ' ') { flush(); attach = false; continue; } // word boundary
    var prevTok = t > 0 ? texts[t - 1] : ' ';
    if (tok.length === 1) {
      if (attach && merged.length) {
        // A word is being continued through a punctuation glyph. A letter or
        // digit continues it only through a joiner of its own class — R231 +
        // "." + 3, 2012 + "/" + 12, O + "'" + Neil, web + "-" + based. After
        // "Agreement" + "." a following "I" is the next sentence, not a suffix
        // (a line-end full stop in another font is drawn as its own glyph).
        if (isAlnum(tok)) {
          var w = last();
          var continues = (/\d[.,\/:\-]$/.test(w) && /\d/.test(tok)) || (/[a-zA-Z]['\-]$/.test(w) && /[a-zA-Z]/.test(tok));
          if (continues) { merged[merged.length - 1] += tok; continue; }
          attach = false; run.push(tok); continue;
        }
        merged[merged.length - 1] += tok; continue;
      }
      if (!run.length && merged.length && !isAlnum(tok) && !attach && prevTok !== ' ' && prevTok.length > 1 && !VO_GLYPH_OPENER.test(tok)) {
        // punctuation glyph straight after a word: attach it ("agreement.")
        merged[merged.length - 1] += tok; attach = true; continue;
      }
      run.push(tok); continue;
    }
    // multi-character token
    if (run.length && /[(\[{"“‘\/\-@&']$/.test(run[run.length - 1])) { run.push(tok); flush(); attach = true; continue; } // "(" + "Pty" -> "(Pty"; "paid." + "No" stays two words
    if (attach && merged.length && VO_GLYPH_JOINER.test(last()) && prevTok !== ' ') { merged[merged.length - 1] += tok; attach = false; continue; } // "12/" + "12" -> "12/12"
    flush(); merged.push(tok); attach = false;
  }
  return merged;
}

// `preloadedDoc` is the already-parsed document. Without it this reloaded and
// re-parsed the whole PDF once per page, making extraction quadratic in
// document size: a 159-page file meant 159 full parses, which locked up the
// browser for so long the scan looked permanently frozen.
// Covered text ("x-ray" check). Text drawn on a page and then painted over by
// an opaque dark rectangle is invisible on the rendered page but still in the
// file: anyone who copies the page's text reads it. A redaction applied as a
// black box over live text leaves exactly this; so does a design element drawn
// over text. The engine reads such text like any other, so a page that carries
// it is disclosed for a person to compare the rendered page with the extracted
// text (Directive 6). It is never a finding and never names a cause. The
// covered text itself is not repeated anywhere: if it was meant to be hidden,
// the report does not publish it.
//
// voCoveredTextScan walks ONE page's content (all its streams joined, in
// order) with the graphics state the check needs: the CTM (q/Q, cm), the fill
// colour (g, rg, k, cs/sc/scn), the fill alpha (gs, through opts.gsAlpha), the
// text state (BT, Tf, Tm, Td, TD, T*, TL, Tc, Tw, Tz, Ts, Tr) and rectangle
// fills (re, then f, F, f*, B, B*, b, b*). A text run's box is estimated from
// its glyph count (half an em per glyph: no font metrics are read), so the
// test is deliberately coarse: a run counts as covered only when a dark
// rectangle painted AFTER it overlaps at least VO_COVER_MIN_FRACTION of its
// box. Underlines and strike-through rules never reach that. Invisible text
// (Tr 3 or 7: an OCR layer) is not drawn and is not checked. Rectangles inside
// form XObjects, non-rectangular paths, images and annotations are not
// examined. Deterministic; no regex lookbehind.
var VO_COVER_SCAN_MAX_CHARS = 8000000;
var VO_COVER_MAX_OPS = 2000000;
var VO_COVER_MIN_FRACTION = 0.8;
var VO_COVER_DARK_MAX = 0.2;
var VO_COVER_MIN_ALPHA = 0.95;
// Box-against-line comparisons per page before the check stops (a page of
// vector artwork can carry tens of thousands of each); a stopped page is
// marked truncated and reports what it found up to there.
var VO_COVER_MAX_WORK = 20000000;

function _voMatMul(a, b) {
  return [a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3],
    a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3],
    a[4] * b[0] + a[5] * b[2] + b[4], a[4] * b[1] + a[5] * b[3] + b[5]];
}
function _voBoxThrough(m, x0, y0, x1, y1) {
  var xs = [], ys = [];
  var pts = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]];
  for (var i = 0; i < 4; i++) {
    xs.push(m[0] * pts[i][0] + m[2] * pts[i][1] + m[4]);
    ys.push(m[1] * pts[i][0] + m[3] * pts[i][1] + m[5]);
  }
  return { x0: Math.min.apply(null, xs), y0: Math.min.apply(null, ys), x1: Math.max.apply(null, xs), y1: Math.max.apply(null, ys) };
}
function _voDarkFill(space, vals) {
  var v = [];
  for (var i = 0; i < vals.length; i++) { if (typeof vals[i] !== 'number') return false; v.push(vals[i]); }
  var n = v.length;
  if (space === 'DeviceGray' || space === 'CalGray' || (!space && n === 1)) return n === 1 && v[0] <= VO_COVER_DARK_MAX;
  if (space === 'DeviceRGB' || space === 'CalRGB' || (!space && n === 3)) return n === 3 && Math.max(v[0], v[1], v[2]) <= VO_COVER_DARK_MAX;
  if (space === 'DeviceCMYK' || (!space && n === 4)) {
    if (n !== 4) return false;
    var r = (1 - v[0]) * (1 - v[3]), g = (1 - v[1]) * (1 - v[3]), b = (1 - v[2]) * (1 - v[3]);
    return Math.max(r, g, b) <= VO_COVER_DARK_MAX;
  }
  return false;
}
function _voInitialFill(space) {
  // A colour space's initial colour: black in the device and CIE-based
  // spaces; anything else (Pattern, Separation, Indexed, a named resource)
  // is not known to be dark.
  return space === 'DeviceGray' || space === 'DeviceRGB' || space === 'DeviceCMYK' || space === 'CalGray' || space === 'CalRGB';
}

function voCoveredTextScan(src, opts) {
  opts = opts || {};
  var out = { coveredRuns: 0, coveredChars: 0, darkRects: 0, textRuns: 0, hiddenChars: 0 };
  var s = String(src || '');
  if (!s) return out;
  if (s.length > VO_COVER_SCAN_MAX_CHARS) { s = s.slice(0, VO_COVER_SCAN_MAX_CHARS); out.truncated = true; }
  var n = s.length;
  var gs = { ctm: [1, 0, 0, 1, 0, 0], fillSpace: 'DeviceGray', fillDark: true, alpha: 1,
    font: null, fs: 0, tc: 0, tw: 0, th: 1, tl: 0, rise: 0, tr: 0 };
  var stack = [];
  var tm = [1, 0, 0, 1, 0, 0], tlm = [1, 0, 0, 1, 0, 0];
  var runs = [], rects = [];
  // The subpath being built from m/l (device space): a closed four-corner
  // axis-aligned subpath is a rectangle (pdf-lib and many producers draw boxes
  // this way, not with re); a curve makes it something else.
  var sub = null;
  var operands = [], arrStack = [];
  var ops = 0, i = 0, work = 0;
  function isWs(c) { return c === ' ' || c === '\n' || c === '\r' || c === '\t' || c === '\f' || c === '\0'; }
  function isDelim(c) { return c === '(' || c === ')' || c === '<' || c === '>' || c === '[' || c === ']' || c === '{' || c === '}' || c === '/' || c === '%'; }
  function push(tok) { if (arrStack.length) arrStack[arrStack.length - 1].push(tok); else operands.push(tok); }
  function num(k) { var t = operands[operands.length - k]; return (t && t.t === 'num') ? t.v : null; }
  function cloneGs(g) { var c = {}; for (var key in g) if (Object.prototype.hasOwnProperty.call(g, key)) c[key] = g[key]; return c; }
  function glyphText(tok) {
    var kind = tok.t === 'hex' ? 'hex' : 'lit';
    if (typeof opts.decode === 'function') {
      try { var d = opts.decode(kind, tok.v, gs.font); if (typeof d === 'string') return d; } catch (e) {}
    }
    if (kind === 'hex') {
      var h = tok.v.replace(/\s+/g, '');
      var per = (typeof opts.simple === 'function' && gs.font && opts.simple(gs.font) === false) ? 4 : 2;
      return new Array(Math.floor(h.length / per) + 1).join('x');
    }
    return _voDecodeParenString(tok.v);
  }
  function show(items) {
    // items: strings and kerning numbers, as in a TJ array. The run's box runs
    // from where it starts to where its last glyph advances to, in text space.
    var start = tm, chars = 0, glyphs = 0, w = 0;
    for (var k = 0; k < items.length; k++) {
      var it = items[k];
      if (it.t === 'num') { w += -it.v / 1000 * gs.fs * gs.th; continue; }
      if (it.t !== 'str' && it.t !== 'hex') continue;
      var txt = glyphText(it);
      var g = txt.length;
      var sp = (txt.match(/ /g) || []).length;
      glyphs += g;
      chars += txt.replace(/\s+/g, '').length;
      w += (g * 0.5 * gs.fs + g * gs.tc + sp * gs.tw) * gs.th;
    }
    tm = _voMatMul([1, 0, 0, 1, w, 0], tm);
    if (gs.tr === 3) out.hiddenChars += chars; // drawn invisibly: an OCR layer behind a scan
    if (!glyphs || !chars || gs.tr === 3 || gs.tr === 7 || !(gs.fs > 0)) return;
    var box = _voBoxThrough(_voMatMul(start, gs.ctm), Math.min(0, w), gs.rise - 0.2 * gs.fs, Math.max(0, w), gs.rise + 0.8 * gs.fs);
    if (!(box.x1 > box.x0 && box.y1 > box.y0)) return;
    runs.push({ box: box, chars: chars, covered: false });
    out.textRuns++;
  }
  function devPt(x, y) { var m = gs.ctm; return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]; }
  function closeSub() {
    if (sub && !sub.curved) {
      var pts = sub.pts.slice();
      var eq = function (a, b) { return Math.abs(a[0] - b[0]) < 0.01 && Math.abs(a[1] - b[1]) < 0.01; };
      if (pts.length === 5 && eq(pts[0], pts[4])) pts.pop();
      if (pts.length === 4) {
        var xs = pts.map(function (p) { return p[0]; }), ys = pts.map(function (p) { return p[1]; });
        var bx = { x0: Math.min.apply(null, xs), y0: Math.min.apply(null, ys), x1: Math.max.apply(null, xs), y1: Math.max.apply(null, ys) };
        var corners = [[bx.x0, bx.y0], [bx.x1, bx.y0], [bx.x1, bx.y1], [bx.x0, bx.y1]];
        // Each side runs along an edge of the box: consecutive points share
        // an x or a y, and the four points are the four corners.
        var axis = true;
        for (var a2 = 0; a2 < 4; a2++) {
          var p1 = pts[a2], p2 = pts[(a2 + 1) % 4];
          if (!(Math.abs(p1[0] - p2[0]) < 0.01 || Math.abs(p1[1] - p2[1]) < 0.01)) axis = false;
        }
        var all = corners.every(function (cc) { return pts.some(function (p) { return eq(p, cc); }); });
        if (axis && all && bx.x1 > bx.x0 && bx.y1 > bx.y0) rects.push(bx);
      }
    }
    sub = null;
  }
  function paintFill() {
    closeSub();
    if (gs.fillDark && gs.alpha >= VO_COVER_MIN_ALPHA) {
      for (var r = 0; r < rects.length; r++) {
        var R = rects[r];
        out.darkRects++;
        if (work > VO_COVER_MAX_WORK) { out.truncated = true; break; }
        work += runs.length;
        for (var k = 0; k < runs.length; k++) {
          var T = runs[k].box;
          if (runs[k].covered) continue;
          var ix = Math.min(T.x1, R.x1) - Math.max(T.x0, R.x0);
          var iy = Math.min(T.y1, R.y1) - Math.max(T.y0, R.y0);
          if (ix <= 0 || iy <= 0) continue;
          if ((ix * iy) / ((T.x1 - T.x0) * (T.y1 - T.y0)) >= VO_COVER_MIN_FRACTION) {
            runs[k].covered = true; out.coveredRuns++; out.coveredChars += runs[k].chars;
          }
        }
      }
    }
    rects = [];
  }
  function doOp(op) {
    var px, py;
    var a;
    switch (op) {
      case 'q': stack.push(cloneGs(gs)); break;
      case 'Q': if (stack.length) gs = stack.pop(); break;
      case 'cm':
        if (operands.length >= 6) {
          a = []; for (var k = 6; k >= 1; k--) a.push(num(k));
          if (a.every(function (x) { return x !== null; })) gs.ctm = _voMatMul(a, gs.ctm);
        }
        break;
      case 'g': gs.fillSpace = 'DeviceGray'; gs.fillDark = _voDarkFill('DeviceGray', [num(1)]); break;
      case 'rg': gs.fillSpace = 'DeviceRGB'; gs.fillDark = _voDarkFill('DeviceRGB', [num(3), num(2), num(1)]); break;
      case 'k': gs.fillSpace = 'DeviceCMYK'; gs.fillDark = _voDarkFill('DeviceCMYK', [num(4), num(3), num(2), num(1)]); break;
      case 'cs': {
        var nm = operands[operands.length - 1];
        var sp = (nm && nm.t === 'name') ? nm.v : '';
        gs.fillSpace = /^(?:DeviceGray|DeviceRGB|DeviceCMYK|CalGray|CalRGB)$/.test(sp) ? sp : '';
        gs.fillDark = _voInitialFill(gs.fillSpace);
        break;
      }
      case 'sc': case 'scn': {
        var vals = [];
        for (var v = 0; v < operands.length; v++) vals.push(operands[v].t === 'num' ? operands[v].v : null);
        gs.fillDark = vals.length > 0 && _voDarkFill(gs.fillSpace, vals);
        break;
      }
      case 'gs': {
        var gn = operands[operands.length - 1];
        if (gn && gn.t === 'name' && typeof opts.gsAlpha === 'function') {
          var al = null;
          try { al = opts.gsAlpha(gn.v); } catch (e) {}
          if (typeof al === 'number' && isFinite(al)) gs.alpha = al;
        }
        break;
      }
      case 're': {
        closeSub();
        var x = num(4), y = num(3), w = num(2), h = num(1);
        if (x !== null && y !== null && w !== null && h !== null && w !== 0 && h !== 0) {
          rects.push(_voBoxThrough(gs.ctm, Math.min(x, x + w), Math.min(y, y + h), Math.max(x, x + w), Math.max(y, y + h)));
        }
        break;
      }
      case 'm':
        closeSub();
        px = num(2); py = num(1);
        if (px !== null && py !== null) sub = { pts: [devPt(px, py)], curved: false };
        break;
      case 'l':
        px = num(2); py = num(1);
        if (sub && px !== null && py !== null) sub.pts.push(devPt(px, py));
        break;
      case 'c': case 'v': case 'y': if (sub) sub.curved = true; break;
      case 'h': closeSub(); break;
      case 'f': case 'F': case 'f*': case 'B': case 'B*': case 'b': case 'b*': paintFill(); break;
      case 'S': case 's': case 'n': sub = null; rects = []; break;
      case 'BT': tm = [1, 0, 0, 1, 0, 0]; tlm = [1, 0, 0, 1, 0, 0]; break;
      case 'Tf': { var fnm = operands[operands.length - 2]; gs.font = (fnm && fnm.t === 'name') ? fnm.v : gs.font; var fsz = num(1); if (fsz !== null) gs.fs = Math.abs(fsz); break; }
      case 'Tc': if (num(1) !== null) gs.tc = num(1); break;
      case 'Tw': if (num(1) !== null) gs.tw = num(1); break;
      case 'Tz': if (num(1) !== null) gs.th = num(1) / 100; break;
      case 'TL': if (num(1) !== null) gs.tl = num(1); break;
      case 'Ts': if (num(1) !== null) gs.rise = num(1); break;
      case 'Tr': if (num(1) !== null) gs.tr = num(1); break;
      case 'Tm': {
        a = []; for (var t = 6; t >= 1; t--) a.push(num(t));
        if (a.every(function (x) { return x !== null; })) { tm = a; tlm = a.slice(); }
        break;
      }
      case 'Td': case 'TD': {
        var tx = num(2), ty = num(1);
        if (tx !== null && ty !== null) { if (op === 'TD') gs.tl = -ty; tlm = _voMatMul([1, 0, 0, 1, tx, ty], tlm); tm = tlm.slice(); }
        break;
      }
      case 'T*': tlm = _voMatMul([1, 0, 0, 1, 0, -gs.tl], tlm); tm = tlm.slice(); break;
      case 'Tj': { var sj = operands[operands.length - 1]; if (sj) show([sj]); break; }
      case "'": { tlm = _voMatMul([1, 0, 0, 1, 0, -gs.tl], tlm); tm = tlm.slice(); var sq = operands[operands.length - 1]; if (sq) show([sq]); break; }
      case '"': {
        if (num(3) !== null) gs.tw = num(3);
        if (num(2) !== null) gs.tc = num(2);
        tlm = _voMatMul([1, 0, 0, 1, 0, -gs.tl], tlm); tm = tlm.slice();
        var sd = operands[operands.length - 1]; if (sd) show([sd]); break;
      }
      case 'TJ': { var arr = operands[operands.length - 1]; if (arr && arr.t === 'arr') show(arr.v); break; }
      default: break;
    }
  }
  while (i < n) {
    var c = s[i];
    if (isWs(c)) { i++; continue; }
    if (c === '%') { while (i < n && s[i] !== '\n' && s[i] !== '\r') i++; continue; }
    if (c === '(') {
      var depth = 1, j = i + 1;
      while (j < n && depth > 0) {
        var cj = s[j];
        if (cj === '\\') { j += 2; continue; }
        if (cj === '(') depth++;
        else if (cj === ')') { depth--; if (!depth) break; }
        j++;
      }
      push({ t: 'str', v: s.slice(i + 1, Math.min(j, n)) });
      i = j + 1; continue;
    }
    if (c === '<') {
      if (s[i + 1] === '<') {
        // A dictionary operand (BDC properties, inline-image keys): skipped whole.
        var dd = 0, p = i;
        while (p < n) {
          if (s[p] === '<' && s[p + 1] === '<') { dd++; p += 2; continue; }
          if (s[p] === '>' && s[p + 1] === '>') { dd--; p += 2; if (!dd) break; continue; }
          if (s[p] === '(') { var pd = 1; p++; while (p < n && pd > 0) { if (s[p] === '\\') { p += 2; continue; } if (s[p] === '(') pd++; else if (s[p] === ')') pd--; p++; } continue; }
          p++;
        }
        push({ t: 'dict' }); i = p; continue;
      }
      var e = s.indexOf('>', i + 1);
      if (e === -1) e = n;
      push({ t: 'hex', v: s.slice(i + 1, e) });
      i = e + 1; continue;
    }
    if (c === '[') { arrStack.push([]); i++; continue; }
    if (c === ']') { var done = arrStack.pop() || []; push({ t: 'arr', v: done }); i++; continue; }
    if (c === '{' || c === '}' || c === '>' || c === ')') { i++; continue; }
    var j2 = i + 1;
    while (j2 < n && !isWs(s[j2]) && !isDelim(s[j2])) j2++;
    if (c === '/') { push({ t: 'name', v: s.slice(i + 1, j2) }); i = j2; continue; }
    var word = s.slice(i, j2);
    i = j2;
    if (/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(word)) { push({ t: 'num', v: parseFloat(word) }); continue; }
    if (word === 'true' || word === 'false' || word === 'null') { push({ t: 'kw', v: word }); continue; }
    if (word === 'BI') {
      // Inline image: its data is binary. Skip to the EI that ends it.
      var idAt = s.indexOf('ID', i);
      var q2 = idAt === -1 ? n : idAt + 3;
      while (q2 < n) {
        var ei = s.indexOf('EI', q2);
        if (ei === -1) { q2 = n; break; }
        if (isWs(s[ei - 1]) && (ei + 2 >= n || isWs(s[ei + 2]))) { q2 = ei + 2; break; }
        q2 = ei + 2;
      }
      i = q2; operands = []; arrStack = []; continue;
    }
    if (arrStack.length) { arrStack = []; }
    if (++ops > VO_COVER_MAX_OPS) { out.truncated = true; break; }
    doOp(word);
    operands = [];
  }
  return out;
}

// Font-subset tracking. An embedded subset font carries a six-letter tag
// before its name (ABCDEF+Calibri). A file normally embeds one subset of each
// font it uses; a PDF editor that adds or changes text draws it in a NEW
// subset of the same font, so a page that draws text in two subsets of one
// font, with different tags, carries that trace. Combining pages from
// separately produced files onto one page, or a producer that splits a large
// font, leaves the same trace, so this is disclosed per page for a person to
// compare with the source (Directive 6). It is never a finding, never counted
// and never feeds CT25/D16 (open with the founder, ENGINE.md §12.14 (d)).
//
// Only fonts the page's content actually selects (Tf) count, not every font
// its resources list. Untagged fonts never count (this platform's seal footer
// draws in the standard, untagged Helvetica). A group whose tags are all of
// the sequential form a producer gives the parts of one split font
// (AAAAAA, BAAAAA, CAAAAA…) is not reported.
var VO_SUBSET_TAG_RE = /^([A-Z]{6})\+(.+)$/;
var VO_SUBSET_SEQUENTIAL_RE = /^[A-Z]A{5}$/;
var VO_FONT_SUBSET_NOTE_MAX = 50;
function _voPdfNameText(s) {
  var t = String(s || '').replace(/^\//, '');
  t = t.replace(/#([0-9A-Fa-f]{2})/g, function (m, h) { return String.fromCharCode(parseInt(h, 16)); });
  return t.replace(/[^\x20-\x7E]/g, '').slice(0, 80);
}
// fonts: [{ base: 'ABCDEF+Calibri', subtype: 'TrueType' }] for the fonts the
// page's content selects. Returns [{ font, tags, subtypes }] in font order.
function voFontSubsetGroups(fonts) {
  var byFont = {}, order = [];
  var list = Array.isArray(fonts) ? fonts : [];
  for (var i = 0; i < list.length; i++) {
    var f = list[i];
    if (!f) continue;
    var m = VO_SUBSET_TAG_RE.exec(_voPdfNameText(f.base));
    if (!m) continue;
    var fam = m[2];
    if (!byFont[fam]) { byFont[fam] = { tags: [], subtypes: [] }; order.push(fam); }
    if (byFont[fam].tags.indexOf(m[1]) === -1) byFont[fam].tags.push(m[1]);
    var st = _voPdfNameText(f.subtype);
    if (st && byFont[fam].subtypes.indexOf(st) === -1) byFont[fam].subtypes.push(st);
  }
  order.sort();
  var out = [];
  for (var k = 0; k < order.length; k++) {
    var g = byFont[order[k]];
    if (g.tags.length < 2) continue;
    if (g.tags.every(function (t) { return VO_SUBSET_SEQUENTIAL_RE.test(t); })) continue;
    out.push({ font: order[k], tags: g.tags.slice().sort(), subtypes: g.subtypes.slice().sort() });
  }
  return out;
}
// pages: [{ page, groups: voFontSubsetGroups(...) }]. One note per page.
function voFontSubsetNotes(pages) {
  var out = [];
  var list = (Array.isArray(pages) ? pages : []).filter(function (p) { return p && p.groups && p.groups.length; });
  list.sort(function (a, b) { return a.page - b.page; });
  for (var i = 0; i < list.length && i < VO_FONT_SUBSET_NOTE_MAX; i++) {
    var parts = [];
    for (var g = 0; g < list[i].groups.length; g++) {
      var gr = list[i].groups[g];
      parts.push(gr.tags.length + ' separately embedded subsets of the font ' + gr.font + ' (subset tags ' + gr.tags.join(', ') +
        (gr.subtypes.length > 1 ? '; font types ' + gr.subtypes.join(', ') : '') + ')');
    }
    out.push({ type: 'FONT_SUBSET', location: 'Page ' + list[i].page,
      text: 'Font subsets: the text on this page is drawn in ' + parts.join(' and in ') + '. A file normally embeds one subset of each font it uses. A PDF editor that adds or changes text draws it in a new subset of the same font; pages combined from separately produced files, or a producer that splits a large font, also leave more than one. Compare this page with its source before relying on any text on it. Not a finding.' });
  }
  if (list.length > VO_FONT_SUBSET_NOTE_MAX) {
    var more = list.length - VO_FONT_SUBSET_NOTE_MAX;
    out.push({ type: 'FONT_SUBSET', location: 'Page ' + list[VO_FONT_SUBSET_NOTE_MAX].page,
      text: 'Font subsets: ' + more + ' further page' + (more === 1 ? '' : 's') + ' from this page on draw text in more than one subset of the same font, as above. Not a finding.' });
  }
  return out;
}

// One context note per page that carries covered text. No figure about the
// covered text is printed beyond its size, and never the text itself.
var VO_COVER_NOTE_MAX = 50;
function voCoveredTextNotes(pages) {
  var out = [];
  var list = Array.isArray(pages) ? pages.slice() : [];
  list.sort(function (a, b) { return a.page - b.page; });
  for (var i = 0; i < list.length && i < VO_COVER_NOTE_MAX; i++) {
    var p = list[i];
    if (!p || !(p.runs > 0)) continue;
    out.push({ type: 'COVERED_TEXT', location: 'Page ' + p.page,
      text: 'Covered text: ' + p.runs + ' line' + (p.runs === 1 ? '' : 's') + ' of text (about ' + p.chars + ' character' + (p.chars === 1 ? '' : 's') + ') on this page lie under a dark filled box drawn over them. The text is still in the file and the engine read it with the rest of the page, but it does not show on the rendered page. A redaction applied as a black box over live text leaves text like this; so can a design element drawn over text. Compare the rendered page with its extracted text before relying on, or passing on, anything read from this page. Not a finding.' });
  }
  if (list.length > VO_COVER_NOTE_MAX) {
    out.push({ type: 'COVERED_TEXT', location: 'Page ' + list[VO_COVER_NOTE_MAX].page,
      text: 'Covered text: ' + (list.length - VO_COVER_NOTE_MAX) + ' further page' + (list.length - VO_COVER_NOTE_MAX === 1 ? '' : 's') + ' from this page on carry text under a dark filled box, as above. Not a finding.' });
  }
  return out;
}

var VO_FORM_MAX_DEPTH = 5, VO_FORM_MAX_PER_PAGE = 200;
async function extractPageText(pdfBytes, pageIndex, preloadedDoc) {
  var texts = [];
  try {
    var doc = preloadedDoc || await PDFLib.PDFDocument.load(pdfBytes, { ignoreEncryption: true });
    var page = doc.getPages()[pageIndex];
    if (!page) return texts;

    // Build per-font ToUnicode maps from page resources. A font's Subtype
    // decides how wide its codes are: a simple font (Type1, TrueType, Type3,
    // MMType1) draws ONE byte per glyph whatever its strings look like; only
    // a composite (Type0) font draws multi-byte codes. pdf-lib's standard
    // Helvetica carries no ToUnicode map and draws hex strings, and an
    // even-length one was being guessed as UTF-16 — every seal footer on a
    // previously sealed page ("VERUM OMNIS SEALED ORIGINAL | Seal: VO-… |
    // … | 39/61") came out as a run of CJK characters.
    var fontMaps = {}, fontSimple = {}, fontWidths = {}, fontWinAnsi = {};
    // Base font and type per resource name, and the names the content selects
    // (voFontSubsetGroups).
    var fontInfo = {}, fontsUsed = [];
    var res = null;
    var loadFonts = function (fromRes) {
    try {
      var res = fromRes;
      var fontsRef = res && res.get(PDFLib.PDFName.of('Font'));
      var fonts = fontsRef && doc.context.lookup(fontsRef);
      if (fonts && fonts.entries) {
        var entries = fonts.entries();
        for (var e = 0; e < entries.length; e++) {
          var fname = entries[e][0].asString().replace(/^\//, '');
          var fobj = doc.context.lookup(entries[e][1]);
          var cmap = null;
          try {
            var bfObj = fobj && fobj.get && fobj.get(PDFLib.PDFName.of('BaseFont'));
            var stObj = fobj && fobj.get && fobj.get(PDFLib.PDFName.of('Subtype'));
            var stText = stObj ? String(typeof stObj.asString === 'function' ? stObj.asString() : stObj).replace(/^\//, '') : '';
            if (stText === 'Type0') {
              var dfs = doc.context.lookup(fobj.get(PDFLib.PDFName.of('DescendantFonts')));
              var df0 = dfs && typeof dfs.get === 'function' && dfs.size && dfs.size() ? doc.context.lookup(dfs.get(0)) : null;
              var dSub = df0 && df0.get && df0.get(PDFLib.PDFName.of('Subtype'));
              if (dSub) stText += '/' + String(typeof dSub.asString === 'function' ? dSub.asString() : dSub).replace(/^\//, '');
            }
            if (bfObj) fontInfo[fname] = { base: String(typeof bfObj.asString === 'function' ? bfObj.asString() : bfObj), subtype: stText };
          } catch (eBf) {}
          try {
            var subObj = fobj && fobj.get && fobj.get(PDFLib.PDFName.of('Subtype'));
            var subName = subObj && (typeof subObj.asString === 'function' ? subObj.asString() : String(subObj));
            fontSimple[fname] = /^\/?(?:Type1|TrueType|Type3|MMType1)$/.test(String(subName || ''));
          } catch (eSub) {}
          try {
            var tuRef = fobj && fobj.get(PDFLib.PDFName.of('ToUnicode'));
            var tuObj = tuRef && doc.context.lookup(tuRef);
            if (tuObj && PDFLib.PDFRawStream && tuObj instanceof PDFLib.PDFRawStream) {
              var cmapBytes = PDFLib.decodePDFRawStream(tuObj).decode();
              cmap = _voParseToUnicode(new TextDecoder('utf-8', { fatal: false }).decode(cmapBytes));
            }
          } catch (e2) {}
          fontMaps[fname] = cmap;
          var wKey = String(entries[e][1]), wSeen = doc.voFontWidths || (doc.voFontWidths = {});
          if (!/^\d+ \d+ R$/.test(wKey)) fontWidths[fname] = _voFontWidths(doc, fobj, fontSimple[fname]);
          else fontWidths[fname] = Object.prototype.hasOwnProperty.call(wSeen, wKey) ? wSeen[wKey] : (wSeen[wKey] = _voFontWidths(doc, fobj, fontSimple[fname]));
          // WinAnsi codes 0x80-0x9F (curly quotes, dashes, bullets) of a font with no map.
          try {
            var encObj = doc.context.lookup(fobj.get(PDFLib.PDFName.of('Encoding')));
            if (encObj && typeof encObj.get === 'function') encObj = encObj.get(PDFLib.PDFName.of('BaseEncoding'));
            fontWinAnsi[fname] = !cmap && !!fontSimple[fname] && /^\/?WinAnsiEncoding$/.test(String(encObj || ''));
          } catch (eEnc) {}
        }
      }
    } catch (e) {}
    };
    try { res = doc.context.lookup(page.node.get(PDFLib.PDFName.of('Resources'))); } catch (eRes) {}
    loadFonts(res);

    // Decode page content stream(s)
    var contents = doc.context.lookup(page.node.get(PDFLib.PDFName.of('Contents')));
    var streams = [];
    if (contents) {
      if (PDFLib.PDFArray && contents instanceof PDFLib.PDFArray) {
        for (var k = 0; k < contents.size(); k++) streams.push(doc.context.lookup(contents.get(k)));
      } else {
        streams.push(contents);
      }
    }

    var curFont = null;
    // Where the pen is. at: the text line's matrix and the pen on it; end: where the
    // last string stopped, null when a width or a move is not known; space: which
    // drawing scale (cm, q, Q) both were set in. touching: the next string starts
    // where the last one stopped.
    var touching = false, fontSize = 0, at = null, line = null, end = null, space = 0, spaces = [], spaceSeen = 0;
    var pushText = function (t) {
      var last = texts.length - 1;
      if (touching && t && last >= 0 && texts[last] !== ' ' && !/^\s/.test(t)) {
        var rest = [];
        _voGlyphTokens(t, rest);
        if (rest.length) texts[last] += rest.shift();
        for (var r = 0; r < rest.length; r++) texts.push(rest[r]);
      } else _voGlyphTokens(t, texts);
      touching = false;
    };
    var advance = function (ems) {
      if (!at) { end = null; return; }
      if (ems === null) { at = end = null; return; }
      at.x += ems * fontSize * at.a; at.y += ems * fontSize * at.b;
      end = { x: at.x, y: at.y, space: space };
      touching = true; // a string drawn with no move after this one starts where it stopped
    };
    // Compares a new pen position with the end of the last string. True: another line.
    var moved = function () {
      touching = false;
      var em = at ? fontSize * Math.sqrt(at.a * at.a + at.b * at.b) : 0;
      if (!end || !(em > 0) || end.space !== space) return false;
      var ux = at.a * fontSize / em, uy = at.b * fontSize / em, dx = at.x - end.x, dy = at.y - end.y;
      var along = (dx * ux + dy * uy) / em, across = Math.abs(dy * ux - dx * uy) / em;
      touching = across < VO_TOUCHING_EM && along < VO_TOUCHING_EM && along > VO_OVERLAP_EM;
      return across > VO_NEW_LINE_EM;
    };
    var _voPageContent = [];

    // A form (Form XObject) is a page drawn inside the page: an e-signature stamp, a
    // placed page. Its text is read where it is drawn, with the form's own fonts.
    var curRes = res, formDepth = 0, formsRead = 0, pictures = [];
    var readForm = function (name) {
      if (formDepth >= VO_FORM_MAX_DEPTH || formsRead >= VO_FORM_MAX_PER_PAGE) return;
      var form, formText, kept = [fontMaps, fontSimple, fontWidths, fontWinAnsi, fontInfo, fontsUsed, curFont, fontSize, curRes];
      try {
        var xo = curRes && doc.context.lookup(curRes.get(PDFLib.PDFName.of('XObject')));
        form = xo && doc.context.lookup(xo.get(PDFLib.PDFName.of(name)));
        if (form && form.dict && String(form.dict.get(PDFLib.PDFName.of('Subtype'))) === '/Image') {
          var side = function (key) { var n = doc.context.lookup(form.dict.get(PDFLib.PDFName.of(key))); return n && typeof n.asNumber === 'function' ? n.asNumber() : 0; };
          if (pictures.length < 200) pictures.push({ id: String(xo.get(PDFLib.PDFName.of(name))), w: side('Width'), h: side('Height') });
          return;
        }
        if (!form || !(form instanceof PDFLib.PDFRawStream) || String(form.dict.get(PDFLib.PDFName.of('Subtype'))) !== '/Form') return;
        formText = _voContentText(PDFLib.decodePDFRawStream(form).decode());
      } catch (eForm) { return; }
      formDepth++; formsRead++;
      try {
        var own = doc.context.lookup(form.dict.get(PDFLib.PDFName.of('Resources')));
        fontMaps = {}; fontSimple = {}; fontWidths = {}; fontWinAnsi = {}; fontInfo = {}; fontsUsed = [];
        curRes = own || curRes;
        loadFonts(curRes);
        pushText(' '); at = line = end = null;
        readStream(formText);
        pushText(' '); at = line = end = null;
      } catch (eRead) {}
      formDepth--;
      fontMaps = kept[0]; fontSimple = kept[1]; fontWidths = kept[2]; fontWinAnsi = kept[3]; fontInfo = kept[4]; fontsUsed = kept[5]; curFont = kept[6]; fontSize = kept[7]; curRes = kept[8];
    };

    for (var s = 0; s < streams.length; s++) {
      var st = streams[s];
      if (!(PDFLib.PDFRawStream && st instanceof PDFLib.PDFRawStream)) continue;
      var u8;
      try { u8 = PDFLib.decodePDFRawStream(st).decode(); } catch (e3) { continue; }
      var str = _voContentText(u8);
      _voPageContent.push(str);
      readStream(str);
    }

    function readStream(str) {
      // A string may hold a backslash and a line break (Acrobat breaks every long string
      // so), and a pair of brackets of its own. \\. does not match a line break: every
      // such line used to be lost whole, up to nine tenths of a page (25 December 2026).
      // Walk the stream in order: font selects, literal strings, hex strings,
      // TJ arrays — and LINE MOVES. A text matrix (Tm) whose vertical position
      // changes, a Td/TD with a vertical component, T* and the '/" operators
      // all start a new line; a producer that draws no space glyph at a line
      // end (Chromium/Skia positions every glyph itself) otherwise glues the
      // last word of one line to the first of the next ("side ofthe same").
      // A font resource name is any PDF name: /F1, /C2_0, /TT1, /Helvetica-7098
      // (pdf-lib), /ABCDEF+Calibri-Bold. The old [A-Za-z0-9]+ never matched a
      // name with an underscore, hyphen or plus, so the font's ToUnicode map
      // was never selected and its text decoded through no map at all.
      var re = /\/([^\s\/\[\]()<>{}%]+)\s+-?[\d.]+\s+Tf|\(((?:\\[\s\S]|[^\\()]|\((?:\\[\s\S]|[^\\()]|\((?:\\[\s\S]|[^\\()])*\))*\))*)\)\s*(Tj|'|")|<([0-9A-Fa-f\s]+)>\s*Tj|\[([\s\S]*?)\]\s*TJ|(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+Tm\b|(-?[\d.]+)\s+(-?[\d.]+)\s+T[dD]\b|\bT\*|\bBT\b|\bq\b|\bQ\b|\bcm\b|\/([^\s\/\[\]()<>{}%]+)\s+Do\b/g;
      var m, lastTmY = null;
      // Letter, word or horizontal scaling moves the pen by more than the widths say.
      var measured = !(str.match(/-?[\d.]+\s+T[czw]\b/g) || []).some(function (op) { return parseFloat(op) !== (/z$/.test(op) ? 100 : 0); });
      var widthOf = function (hex, literal) { return measured && curFont ? _voRunWidth(fontWidths[curFont], hex, literal) : null; };
      while ((m = re.exec(str)) !== null) {
        if (m[1]) { curFont = m[1]; fontSize = parseFloat(m[0].slice(m[1].length + 1)) || 0; if (fontsUsed.indexOf(m[1]) === -1) fontsUsed.push(m[1]); continue; }
        if (m[6] !== undefined) { var tmY = parseFloat(m[11]); if (lastTmY !== null && Math.abs(tmY - lastTmY) > 0.5) pushText(' '); lastTmY = tmY; at = { a: parseFloat(m[6]), b: parseFloat(m[7]), c: parseFloat(m[8]), d: parseFloat(m[9]), x: parseFloat(m[10]), y: tmY }; at.lx = at.x; at.ly = at.y; line = at; moved(); continue; }
        if (m[12] !== undefined) {
          if (!line) continue;
          var tx = parseFloat(m[12]), ty = parseFloat(m[13]);
          line.lx += tx * line.a + ty * line.c; line.ly += tx * line.b + ty * line.d;
          at = line; at.x = at.lx; at.y = at.ly;
          if (moved()) pushText(' ');
          continue;
        }
        if (m[14] !== undefined) { readForm(m[14]); continue; }
        if (m[0] === 'q') { spaces.push(space); continue; }
        if (m[0] === 'Q') { if (spaces.length) space = spaces.pop(); continue; }
        if (m[0] === 'cm') { space = ++spaceSeen; continue; }
        if (m[0] === 'BT') { at = line = { a: 1, b: 0, c: 0, d: 1, x: 0, y: 0, lx: 0, ly: 0 }; touching = false; continue; }
        if (m[0] === 'T*') { pushText(' '); at = line = end = null; continue; }
        if (m[3] === "'" || m[3] === '"') { pushText(' '); at = line = end = null; }
        var cmap = curFont ? fontMaps[curFont] : null;
        var simple = !!(curFont && fontSimple[curFont]);
        if (m[2] !== undefined) { var lit = _voDecodeParenString(m[2]), wide = _voWideLiteral(lit, cmap, simple); pushText(wide ? _voDecodeHexString(wide, cmap, simple) : _voMapLiteral(lit, cmap, fontWinAnsi[curFont])); advance(widthOf(wide, lit)); continue; }
        if (m[4] !== undefined) { pushText(_voDecodeHexString(m[4], cmap, simple)); advance(widthOf(m[4], null)); continue; }
        if (m[5] !== undefined) {
          // TJ array: mix of <hex> and (literal) chunks with kerning numbers
          var body = m[5];
          // Chunks AND the kerning numbers between them. pdfTeX and many other
          // producers draw word spaces as a large negative adjustment instead
          // of a space glyph ([(Confirmed) -333 (Losses:)]); ignoring the
          // numbers glued such words together. A negative adjustment beyond
          // VO_TJ_SPACE_KERN between two multi-character chunks is a space;
          // letter-spaced headings ([(V) -200 (A) -200 (L)…]) are single-
          // character chunks and stay one word.
          var chunkRe = /<([0-9A-Fa-f\s]+)>|\(((?:\\[\s\S]|[^\\()]|\((?:\\[\s\S]|[^\\()]|\((?:\\[\s\S]|[^\\()])*\))*\))*)\)|(-?\d+(?:\.\d+)?)/g;
          var cm;
          var acc = '', lastChunk = '', kern = 0, ems = 0;
          while ((cm = chunkRe.exec(body)) !== null) {
            if (cm[3] !== undefined) { kern += parseFloat(cm[3]); continue; }
            var part = cm[1] === undefined ? _voDecodeParenString(cm[2]) : null, partHex = part === null ? cm[1] : _voWideLiteral(part, cmap, simple);
            var chunkEms = widthOf(partHex, part);
            ems = ems === null || chunkEms === null ? null : ems + chunkEms - kern / 1000;
            var piece = partHex !== null ? _voDecodeHexString(partHex, cmap, simple) : _voMapLiteral(part, cmap, fontWinAnsi[curFont]);
            if (kern <= VO_TJ_SPACE_KERN && lastChunk.length > 1 && piece.length > 1 && !/\s$/.test(acc) && !/^\s/.test(piece)) acc += ' ';
            acc += piece; lastChunk = piece; kern = 0;
          }
          pushText(acc);
          advance(ems);
        }
      }
    }
    // Merge glyph-level runs into words (see _voMergeGlyphRuns).
    texts = _voMergeGlyphRuns(texts);
    if (pictures.length) texts.voPictures = pictures;

    // Covered text (voCoveredTextScan): the page's streams are one content
    // sequence, scanned in order. The result rides on the returned array; the
    // caller discloses a page that carries covered text.
    try {
      var _gsAlpha = function (name) {
        var egs = res && res.get(PDFLib.PDFName.of('ExtGState'));
        var egsDict = egs && doc.context.lookup(egs);
        var one = egsDict && egsDict.get && doc.context.lookup(egsDict.get(PDFLib.PDFName.of(name)));
        var ca = one && one.get && one.get(PDFLib.PDFName.of('ca'));
        ca = ca && doc.context.lookup(ca);
        if (ca && typeof ca.asNumber === 'function') return ca.asNumber();
        if (ca && typeof ca.numberValue === 'number') return ca.numberValue;
        return null;
      };
      var _cov = voCoveredTextScan(_voPageContent.join('\n'), {
        gsAlpha: _gsAlpha,
        simple: function (f) { return Object.prototype.hasOwnProperty.call(fontSimple, f) ? !!fontSimple[f] : null; },
        decode: function (kind, raw, f) {
          var cm2 = f ? fontMaps[f] : null;
          return kind === 'hex' ? _voDecodeHexString(raw, cm2, !!(f && fontSimple[f])) : _voMapLiteral(_voDecodeParenString(raw), cm2);
        }
      });
      if (_cov && _cov.coveredRuns > 0) texts.voCovered = _cov;
      if (_cov && _cov.hiddenChars) texts.voHiddenChars = _cov.hiddenChars;
    } catch (eCov) {}
    try {
      var _used = [];
      for (var fu = 0; fu < fontsUsed.length; fu++) if (fontInfo[fontsUsed[fu]]) _used.push(fontInfo[fontsUsed[fu]]);
      var _fsg = voFontSubsetGroups(_used);
      if (_fsg.length) texts.voFontSubsets = _fsg;
    } catch (eFs) {}
  } catch (e) {}
  return texts;
}

// The pictures worth reading, by page (1-based): large enough to hold words, and not a
// logo, watermark or QR code that repeats through the file. drawn: { page: [{ id, w, h }] }.
var VO_PICTURE_MIN_SIDE = 100, VO_PICTURE_THIN_SIDE = 60, VO_PICTURE_MIN_PIXELS = 20000, VO_PICTURE_MAX_PER_PAGE = 12;
function voEvidencePictures(drawn, pageCount) {
  var on = {}, out = {}, p, i;
  for (p in drawn) for (i = 0; i < drawn[p].length; i++) { var id = drawn[p][i].id; (on[id] || (on[id] = {}))[p] = true; }
  for (p in drawn) {
    var kept = [], seen = {};
    for (i = 0; i < drawn[p].length && kept.length < VO_PICTURE_MAX_PER_PAGE; i++) {
      var pic = drawn[p][i], times = Object.keys(on[pic.id]).length;
      // A long thin picture is a phone screenshot, even when it is under 100 pixels wide: it
      // was passed over without a word (31 December 2026). A rule or a border is thinner.
      var side = Math.min(pic.w, pic.h), thin = side >= VO_PICTURE_THIN_SIDE && Math.max(pic.w, pic.h) <= side * 10 && pic.w * pic.h >= VO_PICTURE_MIN_PIXELS * 2;
      if (seen[pic.id] || (side < VO_PICTURE_MIN_SIDE && !thin) || pic.w * pic.h < VO_PICTURE_MIN_PIXELS) continue;
      if (times >= 10 || (times >= 3 && times * 2 >= pageCount)) continue;
      seen[pic.id] = true; kept.push(pic);
    }
    if (kept.length) out[p] = kept;
  }
  return out;
}

// A literal string drawn with a ONE-BYTE-code font that carries a ToUnicode
// map is a run of codes, not of characters: pdfTeX draws "fi" as \014 and a
// Chromium Type3 font may draw (9) for "T". Each byte is looked up in the
// map and kept as itself when the map does not name it (so a font whose map
// is partial loses nothing). Two-byte maps never apply to literal strings
// here: those fonts draw hex strings.
// Without a map, a WinAnsi font's codes 0x80-0x9F are the curly quotes, dashes and
// bullets ("buyer\222s" is "buyer’s", never "buyers").
function _voMapLiteral(text, cmap, winAnsi) {
  if (!cmap && winAnsi && text) return text.replace(/[\x80-\x9F]/g, function (c) { return VO_WINANSI_HIGH[c.charCodeAt(0) - 0x80]; });
  if (!cmap || _voCmapCodeBytes(cmap) !== 1 || !text) return text;
  var out = '';
  for (var i = 0; i < text.length; i++) {
    var code = text.charCodeAt(i);
    if (code > 255) { out += text[i]; continue; }
    var mapped = cmap[_voCmapKey(code, 1)];
    out += (mapped !== undefined) ? mapped : text[i];
  }
  return out;
}

// Yields to the event loop so the browser can repaint mid-scan.
function _voYield() {
  return new Promise(function (r) { setTimeout(r, 0); });
}

// ===================== AI READING, CONFIRMED BY THE ENGINE =====================
// The Hybrid Protocol v1 (founder ruling 24, 23 December 2026): the AI reads the
// sealed bundle and extracts the statements and contradictions; the engine does
// one thing with them - it confirms that what the AI said is in the sealed
// bundle. Nothing here proposes a finding, reads meaning or calls a model. The
// gate relocates text; it cannot tell a true pairing of two genuine passages
// from a false one. That is for the antithesis pass and the human reviewer.
//
// Every proposal leaves with an outcome: confirmed, or kept with its proposed
// text and the reason. Nothing is dropped silently.
var VO_AI_READ_STATE = 'ENGINE-ACCEPTED — CONSTITUTIONAL REVIEW PENDING';
var VO_AI_READ_MIN_QUOTE = 12;
var VO_AI_CONTEXT_CHARS = 140;
// Wording in the AI's OWN reading that says a document was forged or altered.
// It is a signal, never a statement of fact (step 3, gate b).
var VO_AI_INTEGRITY_RE = /\b(?:forg(?:ed|ery|eries|ing)|falsif\w*|tamper\w*|doctored|fabricat\w*|back-?dat\w*|photoshop\w*|counterfeit\w*|manipulat\w*|(?:was|were|been|is|are|appears?|seems?|looks?)\s+(?:to\s+(?:be|have\s+been)\s+)?(?:altered|edited|modified)|(?:may|might|could)\s+be\s+(?:altered|edited)(?!\s+(?:only\s+)?by\s+(?:the\s+parties|(?:written\s+|mutual\s+)?agreement))|(?:may|might|could)\s+have\s+been\s+changed)\b/i;

// The page text as a string the quote can be searched in, with a map back to the
// source's own characters. Only what a PDF text layer and a model write
// differently is folded: spacing, quote marks, dashes, ligatures and soft
// hyphens. Case, words, figures and punctuation must match.
function voAiFold(text) {
  text = String(text || '');
  var out = '', at = [], end = [];
  for (var i = 0; i < text.length; i++) {
    var ch = text[i];
    // Characters that print nothing: soft hyphens, joiners and marks of writing direction.
    if (/[\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u2064\u2066-\u2069\ufeff]/.test(ch)) continue;
    if (/\s/.test(ch)) {
      if (out && out[out.length - 1] !== ' ') { out += ' '; at.push(i); end.push(i + 1); }
      else if (out) end[end.length - 1] = i + 1;
      continue;
    }
    if (/[\u2018\u2019\u02bc\u0060\u00b4]/.test(ch)) ch = "'";
    else if (/[\u201c\u201d\u201e]/.test(ch)) ch = '"';
    else if (/[\u2010-\u2015\u2212]/.test(ch)) ch = '-';
    else if (ch >= '\ufb00' && ch <= '\ufb06') ch = ch.normalize('NFKC');
    for (var c = 0; c < ch.length; c++) { out += ch[c]; at.push(i); end.push(i + 1); }
  }
  return { text: out, at: at, end: end, source: text };
}
// The same page without its double quotation marks. A page that writes: the lease ended
// "by notice given on 3 March 2025" was given back by the AI without the mark
// in the middle, and the only passage carrying that date was refused (30 December 2026).
// Every word must still match, and the page's own marks are what is printed.
function voAiUnquoted(folded) {
  var out = { text: '', at: [], end: [], source: folded.source };
  for (var i = 0; i < folded.text.length; i++) {
    if (folded.text[i] === '"') continue;
    out.text += folded.text[i]; out.at.push(folded.at[i]); out.end.push(folded.end[i]);
  }
  return out;
}
// The same page for a third look, when neither of the first two found the words. The
// live scan of 31 December 2026 listed 23 quotations as absent and at least 17 of them
// stood in the bundle: the AI had given a sentence a capital, the page had set the
// letters of "9th" apart from the 9, or a line had ended on the hyphen of "on-site".
// Capitals, a hyphen between two letters, the space before a mark and the space inside
// "9 th" are layout. Every word and every figure must still match, and the page's own
// characters are what is printed.
// `joined` also drops the hyphen itself, for a word the page broke at the end of a line.
function voAiLoose(folded, joined) {
  var out = { text: '', at: [], end: [], source: folded.source }, t = folded.text.toLowerCase(), i;
  function letter(ch) { return !!ch && /[a-z\u00c0-\u024f]/.test(ch); }
  for (i = 0; i < t.length; i++) {
    var ch = t[i];
    if (ch === '"') continue;
    if (ch === '-' && letter(t[i - 1])) {
      var on = t[i + 1] === ' ' ? i + 2 : i + 1;
      if (letter(t[on])) { if (!joined) { out.text += '-'; out.at.push(folded.at[i]); out.end.push(folded.end[on - 1]); } i = on - 1; continue; }
    }
    if (ch === ' ' && (/^ [,;:!?)]/.test(t.slice(i, i + 2)) || /^ \.(?!\d)/.test(t.slice(i, i + 3)))) continue;
    if (ch === ' ' && /\d/.test(t[i - 1] || '') && /^ (?:st|nd|rd|th)(?![a-z])/.test(t.slice(i, i + 4))) continue;
    if (ch === ' ' && out.text[out.text.length - 1] === ' ') continue;
    out.text += ch; out.at.push(folded.at[i]); out.end.push(folded.end[i]);
  }
  return out;
}
function voAiLooseNeedle(needle, joined) { return voAiLoose(voAiFold(needle), joined).text.trim().replace(/[\s.,;:!?]+$/, '').replace(/^[\s.,;:!?]+/, ''); }
// Words that begin at the foot of one page and end at the top of the next. Both parts
// are whole words, together they are every word of the quotation, and only a header or
// a footer stands between them. Returns { head, tail } as voAiLocateOn gives them.
var VO_AI_SPAN_GAP = 420;
function voAiAcrossPages(here, next, needle) {
  var words = needle.split(' ');
  for (var k = words.length - 2; k >= 2; k--) {
    var a = words.slice(0, k).join(' '), b = words.slice(k).join(' ');
    if (a.length < 8 || b.length < 8) continue;
    var i = here.text.lastIndexOf(a), j = next.text.indexOf(b);
    if (i < 0 || j < 0 || here.text.length - i - a.length > VO_AI_SPAN_GAP || j > VO_AI_SPAN_GAP) continue;
    var from = Math.max(0, i - 200), cut = { text: here.text.slice(from), at: here.at.slice(from), end: here.end.slice(from), source: here.source };
    var head = voAiLocateOn(cut, a), tail = voAiLocateOn(next, b);
    if (head && !head.cut && tail && !tail.cut) return { head: head, tail: tail };
  }
  return null;
}
// Pages that repeat an earlier page word for word: { page: the first page that has it }.
// Spacing and capitals are ignored and a page with little text is never matched, as in
// the Report's duplicate map (voDuplicatePages).
function voRepeatedPages(pageTexts, excluded) {
  var seen = {}, out = {};
  (pageTexts || []).forEach(function (t, i) {
    if ((excluded || []).indexOf(i + 1) >= 0) return;
    var k = String(t || '').toLowerCase().replace(/\s+/g, ' ').trim();
    if (k.length < 80) return;
    if (seen['=' + k]) out[i + 1] = seen['=' + k]; else seen['=' + k] = i + 1;
  });
  return out;
}
// The quote on one page: { quote, context, fragment } in the source's own
// characters, { cut: true } when it matches only part of a word or a figure
// ("R100" inside "R100,000"), or null.
// "Dear Sipho," is not the start of the sentence after it.
var VO_AI_GREETING_RE = /\b(?:dear|hi|hello|good (?:day|morning|afternoon|evening)|beste|geagte)\b[^.!?:;]{0,60},$/i;
function voAiLocateOn(folded, needle) {
  var hay = folded.text, from = 0, cut = false, i;
  while (needle && (i = hay.indexOf(needle, from)) >= 0) {
    from = i + 1;
    var j = i + needle.length, before = hay.slice(Math.max(0, i - 2), i), after = hay.slice(j, j + 5);
    var first = needle[0], last = needle[needle.length - 1];
    if ((/[A-Za-z0-9]/.test(first) && /[A-Za-z0-9]$/.test(before)) ||
        // The number of a footnote set against the last word ("validation2. ") is not part of it.
        (/[A-Za-z0-9]/.test(last) && /^[A-Za-z0-9]/.test(after) && !(/[a-z]{5}$/.test(needle) && /^\d{1,2}(?:[.,;:]?(?: |$))/.test(after))) ||
        (/\d/.test(first) && /\d[.,]$/.test(before)) ||
        (/\d/.test(last) && (/^[.,]\d/.test(after) || /^ \d{3}(?!\d)/.test(after)))) { cut = true; continue; }
    var a = folded.at[i], b = folded.end[j - 1];
    var lead = hay.slice(0, i).replace(/\s+$/, '');
    var c0 = Math.max(0, i - VO_AI_CONTEXT_CHARS), c1 = Math.min(hay.length, j + VO_AI_CONTEXT_CHARS);
    var from0 = folded.at[c0];
    while (c0 > 0 && c0 < i && /\S/.test(hay[c0 - 1])) c0++; // the context starts and ends on a whole word
    while (c1 < hay.length && c1 > j && /\S/.test(hay[c1])) c1--;
    return {
      quote: folded.source.slice(a, b).replace(/\s+/g, ' ').trim(),
      start: a,
      end: b,
      fragment: /[A-Za-z0-9,;]$/.test(lead) && !VO_AI_GREETING_RE.test(lead.slice(-90)),
      before: folded.source.slice(from0, a),
      context: (c0 > 0 ? '… ' : '') + folded.source.slice(folded.at[c0], folded.end[c1 - 1]).replace(/\s+/g, ' ').trim() + (c1 < hay.length ? ' …' : '')
    };
  }
  return cut ? { cut: true } : null;
}
// Figures and months stated in a piece of text, comparable across "R100,000",
// "R100 000" and "R100000".
function voAiFigures(text) {
  var t = String(text || '').replace(/(\d)[,\u00a0 ](?=\d{3}(?!\d))/g, '$1');
  var out = (t.match(/\d+(?:\.\d+)?/g) || []).map(function (n) { return n.replace(/^0+(?=\d)/, ''); });
  var months = t.match(/\b(?:January|February|March|April|May|June|July|August|September|October|November|December)\b/g) || [];
  return out.concat(months.map(function (m) { return m.slice(0, 3).toLowerCase(); }));
}
function voAiFigureSet(text) {
  var set = {}, list = voAiFigures(text);
  for (var i = 0; i < list.length; i++) set[list[i]] = true;
  var abbr = String(text || '').match(/\b(?:Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\b/gi) || [];
  for (var a = 0; a < abbr.length; a++) set[abbr[a].slice(0, 3).toLowerCase()] = true;
  // An all-numeric or ISO date also states its month, whichever field carries it.
  var names = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'], m;
  var re = /\b(\d{1,4})[\/.\-](\d{1,2})[\/.\-](\d{1,4})\b/g;
  while ((m = re.exec(String(text || ''))) !== null) for (var k = 1; k <= 3; k++) {
    var n = parseInt(m[k], 10);
    set[String(n)] = true;
    if (n >= 1 && n <= 12) set[names[n - 1]] = true;
  }
  return set;
}
// The first figure or month in the AI's own words that the cited text does not
// carry, or ''. A reference to one of the cited pages is not a figure.
function voAiFigureNotIn(words, sourceText, pages) {
  var w = String(words || '').replace(/\b(?:pages?|pp?\.)\s*(\d+)/gi, function (all, n) { return pages.indexOf(Number(n)) >= 0 ? ' ' : all; });
  var have = voAiFigureSet(sourceText), said = voAiFigures(w);
  for (var i = 0; i < said.length; i++) if (!have[said[i]]) return said[i];
  return '';
}
function voAiClean(v, max) {
  return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '';
}
// The first passage the AI's own words put in quotation marks that no cited page
// carries, or ''. `sources` holds one text per cited page: words that only meet
// where two pages are joined are on neither. Spacing, capitals and closing
// punctuation are free. When a single quotation mark could also be an apostrophe
// the longest reading is checked, so doubt withholds the wording.
function voAiQuotedNotIn(words, sources) {
  var w = voAiFold(String(words || '').replace(/[\u00ab\u00bb\u201f\u301d-\u301f\uff02]/g, '"').replace(/[\u2039\u203a\u201a\u201b]/g, "'")).text;
  var folded = sources.map(function (t) { return { text: voAiFold(t).text.toLowerCase(), at: [], end: [], source: '' }; });
  var found = [], m, re = /(?:^|[\s(.,;:-])'(?=[^\s'])((?:(?![\s(]'[^\s]).)*)'(?=[\s.,;:)!?-]|$)/g;
  // A quotation left open runs to the end of the AI's text.
  w = w.replace(/"([^"]*)(?:"|$)/g, function (all, q) { found.push(q); return ' | '; });
  w = w.replace(re, function (all, q) { found.push(q); return ' | '; });
  if ((m = /(?:^|[\s(.,;:-])'(?=[^\s'\d])(.+)$/.exec(w)) !== null) found.push(m[1]);
  for (var i = 0; i < found.length; i++) {
    var q = found[i].replace(/^[\s']+|[\s.,;:!?']+$/g, '').toLowerCase();
    if (!/[a-z0-9]/.test(q)) continue;
    var on = folded.some(function (f) { var hit = voAiLocateOn(f, q); return !!hit && !hit.cut; });
    if (!on) return found[i];
  }
  return '';
}
// Whether the page itself labels the passage with this name, as a chat export or
// a transcript does: "Name: words". Anything looser is about meaning, which the
// engine does not judge; the name is then the AI's attribution, not confirmed.
function voAiSpeakerLabelled(speaker, before, quote) {
  var name = voAiFold(speaker).text.trim().toLowerCase();
  if (!name) return false;
  function labels(text) {
    text = text.replace(/\s*(?:\([^()]{0,40}\)\s*)?:["'\s\u0001]*$/, function (all) { return all.indexOf(':') >= 0 ? '\u0000' : all; });
    if (text.slice(-1 - name.length) !== name + '\u0000') return false;
    // The label opens a line, a sentence or follows a timestamp: "Dear Mr Botha:" is not one.
    return /(?:^|[\d\].!?\u0001-]|[ap]m)\s*$/.test(text.slice(0, -1 - name.length));
  }
  var q = voAiFold(quote).text.toLowerCase(), colon = q.indexOf(':', name.length);
  // A line break is a boundary too; folding would lose it.
  return labels(voAiFold(String(before).replace(/\s*\n\s*/g, ' \u0001')).text.toLowerCase()) || (q.indexOf(name) === 0 && colon >= 0 && labels(q.slice(0, colon + 1)));
}
// The line of a chat export a passage stands in: its date and the name before the
// colon, which the passage may itself begin with. A message can hold several sentences; its label belongs to all of them.
function voAiChatLine(pageText, at) {
  var re = /(\d{1,4}[\/.\-]\d{1,2}[\/.\-]\d{1,4}),?\s+\d{1,2}[:.]\d{2}(?::\d{2})?(?:\s*[ap]\.?m\.?)?\]?\s*(?:[-\u2013]\s*)?([^:\n]{1,60}):\s/gi, m, last = null;
  var text = String(pageText || '').slice(0, at);
  while ((m = re.exec(text)) !== null) last = { date: m[1], name: m[2].trim() };
  return last;
}
// The AI's explanation of confirmed text: printable, withheld with a reason, or
// an integrity signal. The confirmed quotation stands whichever it is.
function voAiReading(words, sources, pages) {
  var text = voAiClean(words, 400);
  if (!text) return { text: '', withheld: '', signal: false };
  if (VO_AI_INTEGRITY_RE.test(text)) return { text: '', withheld: 'it suggests a document was forged or altered, which stays a signal', signal: true, proposed: text };
  var bad = voAiFigureNotIn(text, sources.join('\n'), pages);
  if (bad) return { text: '', withheld: 'it states "' + bad + '", which is not on the cited page', signal: false, proposed: text };
  if (voAiQuotedNotIn(text, sources)) return { text: '', withheld: 'it puts words in quotation marks that are not on the cited page', signal: false, proposed: text };
  return { text: text, withheld: '', signal: false };
}
// F-001 (documentary finding), R-01 (contradiction): padded for reading, never cut, so no two entries share an id.
function voAiId(prefix, n, width) {
  var s = String(n);
  while (s.length < width) s = '0' + s;
  return prefix + s;
}

// What the AI says about the source of a passage: sender, recipient, date,
// subject, type, author, clause. A field is kept only when the page carries the
// words; one it does not carry is named in `notFound`, never filled in.
var VO_AI_DOC_FIELDS = ['type', 'author', 'sender', 'recipient', 'date', 'subject', 'clause', 'jurisdiction'];
// A name that merely stands on the page does not say who wrote it. The page has
// to give the name in that place: after "From:" or "To:", before "wrote:", after a
// sign-off, or as the label of the passage. Otherwise the name is kept and marked
// as the AI's attribution, as an unlabelled speaker is.
var VO_AI_ROLE_LABEL = {
  sender: '\\b(?:from|sender|van)\\s*:\\s*', recipient: '\\b(?:to|cc|recipient|aan)\\s*:\\s*',
  author: '\\b(?:(?:from|author|by|name|deponent|signed)\\s*:|(?:yours\\s+(?:faithfully|sincerely|truly)|(?:kind\\s+|best\\s+)?regards)[\\s,.]*|i,\\s+(?:the\\s+undersigned,?\\s+)?)\\s*'
};
function voAiRoleLabelled(role, name, foldedPage, speaker) {
  var v = voAiFold(name).text.trim().toLowerCase(), esc = v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), end = '(?![a-z0-9])';
  if (!v) return false;
  if (role !== 'recipient' && speaker && voAiFold(speaker).text.trim().toLowerCase() === v) return true;
  if (new RegExp(VO_AI_ROLE_LABEL[role] + '["\'<(\\[]*' + esc + end).test(foldedPage)) return true;
  return role !== 'recipient' && new RegExp(esc + end + '[^:]{0,80}\\bwrote\\s*:').test(foldedPage);
}
function voAiDocumentOn(raw, pageText, speaker) {
  var d = raw && typeof raw === 'object' ? raw : {}, page = voAiFold(String(pageText || '').toLowerCase()), out = {}, notFound = [], unlabelled = [];
  VO_AI_DOC_FIELDS.forEach(function (k) {
    // A list of names is never cut short: the whole list is on the page or the field is not given.
    var v = voAiClean(d[k], 4000).replace(/[\s,;]+$/, '');
    if (!v) return;
    var hit = voAiLocateOn(page, voAiFold(v).text.trim().toLowerCase());
    if (hit && !hit.cut) out[k] = v; else notFound.push(k);
    if (out[k] && VO_AI_ROLE_LABEL[k] && !voAiRoleLabelled(k, v, page.text, speaker)) unlabelled.push(k);
  });
  return { fields: out, notFound: notFound, unlabelled: unlabelled };
}
// The date of the event: the page's own words, whether they stand inside the
// quotation, and whether day and month could be read either way.
function voAiDateOn(raw, quote, pageText) {
  // A weekday before the date, a time after it and "4th" for "4" do not change the day.
  var v = voAiClean(raw, 40), m;
  var bare = v.replace(/^(?:(?:sun|mon|tues|wednes|thurs|fri|satur)day|sun|mon|tues?|wed|thurs?|thu|fri|sat)[.,]*\s+/i, '').replace(/,?\s+(?:at\s+)?\d{1,2}[:h]\d{2}(?::\d{2})?(?:\s*[ap]\.?m\.?)?$/i, '').replace(/^(\d{1,2})(?:st|nd|rd|th)\b/i, '$1');
  var key = bare ? voDateSortKey(bare) : null;
  var on = function (text) { var h = voAiLocateOn(voAiFold(String(text).toLowerCase()), voAiFold(v).text.trim().toLowerCase()); return !!h && !h.cut; };
  if (key && !on(pageText)) {
    // The AI may write the day in another form; the form the page has is kept.
    var text = String(pageText || '');
    v = voExtractDates(text).concat(text.match(/\b\d{4}([\/.])\d{1,2}\1\d{1,2}\b/g) || []).filter(function (d) { return voDateSortKey(d) === key; })[0] || bare;
  }
  if (!key || !on(pageText)) return { date: '', dateKey: null, dateInQuote: false, dateAmbiguous: false, unread: !key };
  m = /^(\d{1,2})[\/.\-](\d{1,2})[\/.\-]\d{2,4}$/.exec(v);
  return { date: v, dateKey: key, dateInQuote: on(quote), dateAmbiguous: !!m && +m[1] <= 12 && +m[2] <= 12 && +m[1] !== +m[2] };
}

// Gate (a) for the AI's statements. proposals: [{ quote, page, speaker, reading }].
// opts: { excludedPages, ocrPages }. Returns { statements, rejected, duplicates }.
function voConfirmAiStatements(proposals, pageTexts, opts) {
  opts = opts || {};
  var pages = Array.isArray(pageTexts) ? pageTexts : [], excluded = opts.excludedPages || [], ocr = opts.ocrPages || [];
  var folded = pages.map(voAiFold), unquoted = null, loose = null, joined = null, repeated = voRepeatedPages(pages, excluded);
  var out = { statements: [], rejected: [], duplicates: 0 }, seen = {};
  (Array.isArray(proposals) ? proposals : []).forEach(function (raw) {
    var p = raw && typeof raw === 'object' ? raw : {};
    var claimed = Number(p.page), proposed = voAiClean(p.quote, 600);
    var needle = voAiFold(proposed).text.trim().replace(/^["']+|["']+$/g, '').trim();
    function reject(why) { out.rejected.push({ kind: 'statement', quote: proposed, page: claimed > 0 ? claimed : null, stage: 'presence check', reason: why }); }
    if (needle.length < VO_AI_READ_MIN_QUOTE) return reject('the quotation is too short to locate reliably');
    var order = [], i;
    if (claimed >= 1 && claimed <= pages.length && claimed === Math.floor(claimed)) order.push(claimed);
    for (i = 1; i <= pages.length; i++) if (order.indexOf(i) < 0) order.push(i);
    var hit = null, page = 0, cut = false, onExcluded = false;
    function look(from, words) {
      for (i = 0; i < order.length && !hit; i++) {
        var r = voAiLocateOn(from[order[i] - 1], words);
        if (!r) continue;
        if (r.cut) { cut = true; continue; }
        if (excluded.indexOf(order[i]) >= 0) { onExcluded = true; continue; }
        hit = r; page = order[i];
      }
    }
    look(folded, needle);
    if (!hit && !cut && !onExcluded) look(unquoted || (unquoted = folded.map(voAiUnquoted)), needle.replace(/"/g, ''));
    // The third look, and then the two pages a sentence runs across.
    var over = 0, soft = '';
    if (!hit && !cut && !onExcluded) {
      loose = loose || folded.map(voAiLoose); soft = voAiLooseNeedle(proposed.replace(/^["'\u2018-\u201d]+/, ''));
      if (soft.length >= VO_AI_READ_MIN_QUOTE) look(loose, soft);
      if (!hit && !cut && !onExcluded && soft.length >= VO_AI_READ_MIN_QUOTE) look(joined || (joined = folded.map(function (f) { return voAiLoose(f, true); })), voAiLooseNeedle(proposed.replace(/^["'\u2018-\u201d]+/, ''), true));
      if (!hit && !cut && !onExcluded && soft.length >= VO_AI_READ_MIN_QUOTE * 2) for (i = 0; i < order.length && !hit; i++) {
        var pg = order[i];
        if (pg >= pages.length || excluded.indexOf(pg) >= 0 || excluded.indexOf(pg + 1) >= 0) continue;
        var two = voAiAcrossPages(loose[pg - 1], loose[pg], soft);
        if (!two) continue;
        page = pg; over = pg + 1;
        hit = Object.assign({}, two.head, { quote: two.head.quote + ' ' + two.tail.quote, context: two.head.context + ' [PDF p. ' + over + '] ' + two.tail.context });
      }
    }
    // A repeated page is one passage. The first page that has it is cited.
    if (hit && !over && repeated[page]) {
      var first = voAiLocateOn(folded[repeated[page] - 1], voAiFold(hit.quote).text);
      if (first && !first.cut) { if (claimed === page) claimed = repeated[page]; page = repeated[page]; hit = first; }
    }
    if (!hit) return reject(onExcluded ? 'the quotation stands only on a page excluded from the evidence (an earlier analysis, a template or a seal page)'
      : cut ? 'the quotation matches only part of a word or a figure in the sealed text'
      : 'the quotation was not located in the sealed bundle in these words');
    var key = page + '|' + voAiLooseNeedle(hit.quote);
    if (seen[key]) { out.duplicates++; return; }
    seen[key] = true;
    // What the AI said about the passage and the page does not carry: kept, with the reason.
    var lost = [], given = p.document && typeof p.document === 'object' ? p.document : {};
    function lose(field, value, why) { lost.push({ field: field, value: voAiClean(value, 300), reason: why }); }
    var speaker = voAiClean(p.speaker, 80);
    var speakerAt = speaker ? voAiLocateOn(voAiFold(hit.context.toLowerCase()), voAiFold(speaker).text.toLowerCase()) : null;
    var line = speaker ? voAiChatLine(pages[page - 1], hit.start + ((/^.{0,100}?:\s/.exec(hit.quote) || [''])[0].length)) : null, same = function (n) { return voAiFold(n).text.trim().toLowerCase() === voAiFold(speaker).text.trim().toLowerCase(); };
    if (line && !same(line.name)) line = null;
    var named = !!line || (!!speakerAt && !speakerAt.cut), labelled = !!line || (named && voAiSpeakerLabelled(speaker, hit.before, hit.quote));
    var reading = voAiReading(p.reading, [pages[page - 1]], [page]);
    var src = voAiDocumentOn(p.document, pages[page - 1], labelled ? speaker : '');
    // A message is dated by its own line, not by another line of the same page.
    if (line) {
      var other = voAiClean(given.date, 40);
      if (other && voAiDateOn(other, '', pages[page - 1]).dateKey !== voDateSortKey(line.date)) lose('date of the document', other, 'the page dates this message ' + line.date);
      src.fields.date = line.date;
      src.notFound = src.notFound.filter(function (k) { return k !== 'date'; });
    }
    var when = voAiDateOn(p.date, hit.quote, pages[page - 1]), sent = voAiDateOn(src.fields.date, '', pages[page - 1]);
    // The page gives this person as sender or author, so nothing about the name is open.
    var byPage = speaker && ['sender', 'author'].some(function (k) { return src.fields[k] && src.unlabelled.indexOf(k) < 0 && same(src.fields[k]); });
    var names = voAiDocumentOn({ author: p.names }, pages[page - 1]);
    if (voAiClean(p.date, 300) && !when.date) lose('date of the event', p.date, when.unread ? 'it is not a full date the engine can read' : 'the date is not on this page');
    if (speaker && !named && !byPage) lose('speaker', speaker, 'the name does not stand near the passage');
    // An email seldom calls itself one. With a sender or recipient the page gives, the Report says email.
    var mail = ['sender', 'recipient'].some(function (k) { return src.fields[k] && src.unlabelled.indexOf(k) < 0; });
    src.notFound.forEach(function (k) { if (!(mail && k === 'type' && /^e-?mail$/i.test(voAiClean(given[k], 40)))) lose(k === 'date' ? 'date of the document' : k === 'type' ? 'type of the document' : k, given[k], 'it is not on this page'); });
    if (names.notFound.length) lose('who the clause names', p.names, 'it is not on this page');
    out.statements.push({
      document: src.fields, documentNotFound: src.notFound, documentUnconfirmed: src.unlabelled, contractClause: p.contractClause === true, clauseNames: names.fields.author || '', detailsNotFound: lost, raisedBy: [],
      documentDateKey: sent.dateKey, documentDateAmbiguous: sent.dateAmbiguous,
      date: when.date, dateKey: when.dateKey, dateInQuote: when.dateInQuote, dateAmbiguous: when.dateAmbiguous,
      runsTo: over || undefined, alsoOn: over ? [] : Object.keys(repeated).map(Number).filter(function (n) { return repeated[n] === page; }),
      quote: hit.quote, page: page, at: hit.start, to: hit.end, context: hit.context, fragment: hit.fragment,
      pageCorrectedFrom: claimed !== page ? (claimed > 0 ? claimed : null) : undefined,
      speaker: labelled ? speaker : '', speakerUnconfirmed: named && !labelled && !byPage ? speaker : '', speakerRejected: speaker && !named && !byPage ? speaker : '',
      reading: reading.text, readingWithheld: reading.withheld, readingProposed: reading.proposed || '',
      integritySignal: reading.signal, contextLimited: ocr.indexOf(page) >= 0 || /^\s*\[OCR\]/.test(pages[page - 1]),
      state: VO_AI_READ_STATE
    });
  });
  out.statements.sort(function (a, b) { return a.page - b.page || a.at - b.at || (a.quote < b.quote ? -1 : a.quote > b.quote ? 1 : 0); }); // as the page has them
  out.statements.forEach(function (s, n) { s.id = voAiId('F-', n + 1, 3); });
  return out;
}

// The AI's contradictions: pairs of statements the engine has already located.
// pairs: [{ a, b, reading }] by statement id. The engine checks that both sides
// are confirmed and are two separate passages, on one page or on two. It does not
// judge the pairing.
// Material or background (protocol v3-4, section 16), as a fixed rule. A charter,
// contract or memorandum clause is material when a dispute document raises the
// subject of its duty or right:
//   1. The clause's subjects are its pairs of neighbouring content words, less
//      grammar words, the names in the bundle's anchors and who the clause names.
//   2. A pair that stands in three or more clauses and in over a third of them is
//      the instrument's common wording, not one clause's subject.
//   3. A dispute document is a page the reading located a named person's own
//      statement on, and no clause.
//   4. The clause is material when both words of one of its pairs stand within
//      four words of each other on such a page, in either order.
// The AI does not decide it. The rule compares words, not meaning: the same
// subject in other words is not matched, and the Report says so.
var VO_GRAMMAR_WORDS = ' shall must will would should could have been being were with from that this these those such their there them they then than which when where while what whose upon within under over into onto about after before between during through every each either other another same also only both more most less least here hereby hereof herein hereto thereof therein thereto unless until without against because made make given give including include includes case cases time times ';
function voSubjectWords(text) {
  var re = /[A-Za-z\u00C0-\u024F][A-Za-z\u00C0-\u024F'\u2019-]*|[.;:!?]/g, m, out = [], n = 0;
  while ((m = re.exec(String(text || '')))) {
    var w = m[0].toLowerCase().replace(/['\u2019]s?$/, '');
    if (/^[.;:!?]$/.test(w)) { out.push({ stop: true, at: n, from: m.index, to: m.index + 1 }); continue; }
    n++;
    var stem = w.length < 4 || VO_GRAMMAR_WORDS.indexOf(' ' + w + ' ') >= 0 ? '' : w.replace(/ies$/, 'y').replace(/([^s])s$/, '$1');
    if (stem.length > 6) stem = stem.replace(/(?:ing|ed)$/, '').replace(/([b-df-hj-np-tv-z])\1$/, '$1');
    out.push({ stem: stem, at: n, from: m.index, to: m.index + m[0].length });
  }
  return out;
}
function voSubjectPairs(text, skip) {
  var last = null, seen = {}, out = [];
  voSubjectWords(text).forEach(function (w) {
    if (w.stop) { last = null; return; }
    if (!w.stem || skip[w.stem]) return;
    if (last && last !== w.stem) { var k = last < w.stem ? last + ' ' + w.stem : w.stem + ' ' + last; if (!seen[k]) { seen[k] = true; out.push(k); } }
    last = w.stem;
  });
  return out;
}
function voClassifyClauses(statements, pageTexts) {
  var list = statements || [], clauses = list.filter(function (s) { return s.contractClause === true; }), names = {}, clausePage = {}, pages = {}, count = {};
  function addNames(t, into) { voSubjectWords(t).forEach(function (w) { if (w.stem) into[w.stem] = true; }); }
  list.forEach(function (s) { var d = s.document || {}; [d.sender, d.recipient, d.author, s.speaker].forEach(function (t) { addNames(t, names); }); });
  clauses.forEach(function (c) { clausePage[c.page] = true; });
  list.forEach(function (s) {
    // A name the page does not give in that place makes no dispute document.
    var d = s.document || {}, loose = s.documentUnconfirmed || [];
    var named = s.speaker || (d.sender && loose.indexOf('sender') < 0) || (d.author && loose.indexOf('author') < 0);
    if (s.contractClause === true || clausePage[s.page] || pages[s.page] || !named) return;
    pages[s.page] = { by: s.id, words: voSubjectWords((pageTexts || [])[s.page - 1]) };
  });
  var subjects = clauses.map(function (c) {
    var skip = Object.assign({}, names); addNames(c.clauseNames, skip);
    var k = voSubjectPairs(c.quote, skip);
    k.forEach(function (x) { count[x] = (count[x] || 0) + 1; });
    return k;
  });
  clauses.forEach(function (c, i) {
    c.raisedBy = [];
    var keys = {};
    subjects[i].forEach(function (k) { if (!(count[k] >= 3 && count[k] * 3 > clauses.length)) keys[k] = true; });
    Object.keys(pages).map(Number).sort(function (a, b) { return a - b; }).forEach(function (pg) {
      var w = pages[pg].words.filter(function (x) { return x.stem; }), text = String(pageTexts[pg - 1]);
      for (var a = 0; a < w.length; a++) for (var b = a + 1; b < w.length && w[b].at - w[a].at <= 4; b++) {
        if (!keys[w[a].stem < w[b].stem ? w[a].stem + ' ' + w[b].stem : w[b].stem + ' ' + w[a].stem]) continue;
        // The page's own words, from two words before the pair to its end.
        var from = w[a].from, back = pages[pg].words.filter(function (x) { return !x.stop && x.at < w[a].at && x.at >= w[a].at - 2; });
        if (back.length && !/[.;:!?\n]/.test(text.slice(back[0].from, from))) from = back[0].from;
        c.raisedBy.push({ id: pages[pg].by, page: pg, words: text.slice(from, w[b].to).replace(/\s+/g, ' ') });
        return;
      }
    });
  });
  return clauses.filter(function (c) { return c.raisedBy.length; }).length;
}
function voConfirmAiPairs(pairs, statements, pageTexts) {
  var byId = {}, order = {}, out = { pairs: [], rejected: [], duplicates: 0 }, seen = {};
  (statements || []).forEach(function (s, n) { byId[s.id] = s; order[s.id] = n; });
  (Array.isArray(pairs) ? pairs : []).forEach(function (raw) {
    var p = raw && typeof raw === 'object' ? raw : {};
    var a = byId[p.a], b = byId[p.b];
    function reject(why) {
      out.rejected.push({ kind: 'contradiction', a: a ? a.id : voAiClean(p.a, 20), b: b ? b.id : voAiClean(p.b, 20), proposed: voAiClean(p.reading, 400), stage: 'pair check', reason: why });
    }
    if (!a || !b) return reject('a side is not a statement the engine located');
    if (a.id === b.id) return reject('the two sides are the same statement');
    if (order[a.id] > order[b.id]) { var t = a; a = b; b = t; }
    var fa = voAiFold(a.quote).text.toLowerCase(), fb = voAiFold(b.quote).text.toLowerCase();
    // Two passages of one page that run into each other are one passage as well.
    var overlap = a.page === b.page && a.at < b.to && b.at < a.to;
    if (overlap || fa.indexOf(fb) >= 0 || fb.indexOf(fa) >= 0) return reject('the two sides are the same passage');
    var key = a.id + '|' + b.id;
    if (seen[key]) { out.duplicates++; return; }
    seen[key] = true;
    var reading = voAiReading(p.reading, [pageTexts[a.page - 1], pageTexts[b.page - 1]], [a.page, b.page]);
    // Why both cannot be true: the [D] test needs it, and it passes the same checks.
    var because = voAiReading(voAiClean(p.because, 400).replace(/^(?:these|both|the two)\b[^.]{0,40}?\bbecause\s+/i, ''), [pageTexts[a.page - 1], pageTexts[b.page - 1]], [a.page, b.page]);
    out.pairs.push({ samePage: a.page === b.page, because: because.text, becauseWithheld: because.withheld, a: a.id, b: b.id, pageA: a.page, pageB: b.page, reading: reading.text, readingWithheld: reading.withheld,
      readingProposed: reading.proposed || '', integritySignal: reading.signal || because.signal,
      contextLimited: a.contextLimited || b.contextLimited, antithesis: { outcome: 'NOT_RUN', text: '' }, state: VO_AI_READ_STATE });
  });
  out.pairs.forEach(function (p, n) { p.id = voAiId('R-', n + 1, 2); });
  return out;
}

// Attach the antithesis pass. replies: [{ id, outcome, explanation }]. A pair the
// pass explains is set aside with the explanation; a pair with no usable reply
// stays NOT_RUN. Neither is ever counted as a contradiction.
function voApplyAntithesis(pairs, replies, pageTexts) {
  var byId = {};
  (Array.isArray(replies) ? replies : []).forEach(function (r) { if (r && typeof r === 'object' && typeof r.id === 'string' && !byId[r.id]) byId[r.id] = r; });
  (pairs || []).forEach(function (p) {
    var r = byId[p.id], o = r && String(r.outcome || '').toUpperCase();
    if (o !== 'REMAINS' && o !== 'EXPLAINED' && o !== 'UNCLEAR') return;
    var said = voAiReading(r.explanation, [pageTexts[p.pageA - 1], pageTexts[p.pageB - 1]], [p.pageA, p.pageB]);
    // "Explained" sets a contradiction aside, so it needs an explanation the
    // engine can print. Without one the pair stays open.
    // It also needs the words of the record it rests on: an explanation the AI
    // made up ("a misunderstanding") is a guess. The live scan of 24 December
    // 2026 set four plain contradictions aside that way.
    var guess = false, support = '';
    if (o === 'EXPLAINED') {
      var needle = voAiFold(voAiClean(r.support, 600)).text.trim().replace(/^["']+|["']+$/g, '').trim();
      if (needle.length >= VO_AI_READ_MIN_QUOTE) [p.pageA, p.pageB].forEach(function (n) { var h = voAiLocateOn(voAiFold(pageTexts[n - 1]), needle); if (!support && h && !h.cut) support = h.quote; });
      guess = !support;
      if (guess || !said.text) o = 'UNCLEAR';
    }
    p.antithesis = { outcome: o, text: said.text, withheld: said.withheld, integritySignal: said.signal, unsupported: guess, support: o === 'EXPLAINED' ? support : '' };
  });
  return pairs;
}

// The check by two AIs (founder, 31 December 2026: a contradiction prints only when both
// AIs agree that the two statements cannot both be true). DeepSeek and Mistral are each
// asked on their own; neither sees what the other said or why the pair was put forward.
// replies: [{ readers: [{ reader, outcome, items: [{ id, both_can_be_true, reason }] }] }].
// A reader that gave no usable answer for a pair is recorded as not having answered.
var VO_AI_READERS = ['deepseek', 'mistral'];
function voApplyAgreement(pairs, replies, pageTexts) {
  var said = {};
  (Array.isArray(replies) ? replies : []).forEach(function (reply) {
    (reply && Array.isArray(reply.readers) ? reply.readers : []).forEach(function (r) {
      if (!r || VO_AI_READERS.indexOf(r.reader) < 0 || r.outcome !== 'ok' || !Array.isArray(r.items)) return;
      r.items.forEach(function (x) {
        if (!x || typeof x.id !== 'string' || typeof x.both_can_be_true !== 'boolean') return;
        var k = r.reader + '|' + x.id;
        // Two answers that differ for one pair are no answer.
        if (said[k] && said[k].both_can_be_true !== x.both_can_be_true) { said[k] = { both_can_be_true: null }; return; }
        if (!said[k]) said[k] = x;
      });
    });
  });
  (pairs || []).forEach(function (p) {
    var was = p.agreement || {}, out = {};
    VO_AI_READERS.forEach(function (name) {
      var x = said[name + '|' + p.id];
      if (was[name] && was[name].answer !== 'NONE') { out[name] = was[name]; return; }
      if (!x || x.both_can_be_true === null) { out[name] = { answer: 'NONE', text: '' }; return; }
      var why = voAiReading(x.reason, [pageTexts[p.pageA - 1], pageTexts[p.pageB - 1]], [p.pageA, p.pageB]);
      out[name] = { answer: x.both_can_be_true ? 'BOTH_CAN' : 'CANNOT', text: why.text, withheld: why.withheld };
    });
    p.agreement = out;
  });
  return pairs;
}
function voAgreementComplete(p) { return !!p.agreement && VO_AI_READERS.every(function (n) { return p.agreement[n] && p.agreement[n].answer !== 'NONE'; }); }

// Documents the record says are attached, enclosed or relied on, as the AI listed them
// while reading: [{ quote, page, document }]. The engine keeps one whose quotation it
// located, and prints the name only when the page carries it. The same document named in
// the same words on several pages is one entry.
var VO_AI_MAX_REFERENCES = 60;
function voConfirmReferences(raw, pageTexts, opts) {
  var gate = voConfirmAiStatements((Array.isArray(raw) ? raw : []).map(function (x) { return x && typeof x === 'object' ? { quote: x.quote, page: x.page } : {}; }), pageTexts, opts);
  var by = {}, names = {}, out = [];
  (Array.isArray(raw) ? raw : []).forEach(function (x) { if (x && x.quote) { var k = voAiLooseNeedle(voAiClean(x.quote, 600)), n = voAiClean(x.document, 160); names[k + '|' + Number(x.page)] = n; if (!names[k]) names[k] = n; } });
  gate.statements.forEach(function (s) {
    var page = voAiLoose(voAiFold(pageTexts[s.page - 1])), k = voAiLooseNeedle(s.quote), name = names[k + '|' + (s.pageCorrectedFrom || s.page)] || names[k] || '', on = name && voAiLocateOn(page, voAiLooseNeedle(name));
    name = on && !on.cut ? on.quote : '';
    var key = voAiLooseNeedle(name || s.quote);
    if (by[key]) { if (by[key].pages.indexOf(s.page) < 0) by[key].pages.push(s.page); return; }
    out.push(by[key] = { quote: s.quote, page: s.page, pages: [s.page], document: name, state: 'NOT_LOOKED_FOR' });
  });
  var kept = out.slice(0, VO_AI_MAX_REFERENCES);
  kept.forEach(function (x, n) { x.id = voAiId('M-', n + 1, 2); });
  return { references: kept, more: out.length - kept.length };
}
// The answers to "is this document in the bundle?": [{ id, in_bundle, page, quote }]. A
// document counts as found only when the words given for it stand on the page given, and
// that is not a page that merely mentions it. It counts as missing only when the AI says
// it found none. Anything else stays open.
function voApplyReferences(refs, results, pageTexts) {
  var by = {};
  (Array.isArray(results) ? results : []).forEach(function (r) { if (r && typeof r.id === 'string' && !by[r.id]) by[r.id] = r; });
  (refs || []).forEach(function (x) {
    var r = by[x.id];
    if (!r || typeof r.in_bundle !== 'boolean') return;
    if (!r.in_bundle) { x.state = 'NOT_FOUND'; return; }
    var n = Number(r.page), words = voAiLooseNeedle(voAiClean(r.quote, 300));
    var hit = n >= 1 && n <= pageTexts.length && x.pages.indexOf(n) < 0 && words.length >= VO_AI_READ_MIN_QUOTE ? voAiLocateOn(voAiLoose(voAiFold(pageTexts[n - 1])), words) : null;
    if (hit && !hit.cut) { x.state = 'FOUND'; x.foundOn = n; } else x.state = 'NOT_SETTLED';
  });
  return refs;
}
// The opening words of every page, so that a document can be looked for by what its first
// page says. A line that a third of the pages carry is the bundle's own header.
function voPageOpenings(pageTexts, excluded, room) {
  var count = {}, lines = (pageTexts || []).map(function (t) {
    var l = String(t || '').split(/\n+/).map(function (x) { return x.replace(/\s+/g, ' ').trim(); }).filter(Boolean), once = {};
    l.forEach(function (x) { var k = x.toLowerCase().replace(/\d+/g, '#'); if (!once[k]) { once[k] = true; count[k] = (count[k] || 0) + 1; } });
    return l;
  });
  var list = [], often = Math.max(3, lines.length / 3), each;
  lines.forEach(function (l, i) {
    if ((excluded || []).indexOf(i + 1) >= 0) return;
    var t = l.filter(function (x) { return count[x.toLowerCase().replace(/\d+/g, '#')] < often; }).join(' ');
    // A page that holds nothing but lines other pages share is still a page to look at.
    t = t || l.join(' ');
    if (t) list.push({ page: i + 1, opens: t });
  });
  each = Math.max(40, Math.min(220, Math.floor(room / Math.max(1, list.length))));
  return list.map(function (x) { return { page: x.page, opens: x.opens.slice(0, each) }; });
}
// ---- The case-law citation check (founder, 31 December 2026; ENGINE.md §13.22) ----
// What a paralegal does with a list of authorities, for any country: every decided
// case the pages name, with its page; the court the citation itself gives against the
// court the page says decided it; the same case cited two ways. Two AIs (DeepSeek and
// Mistral) read the pages separately and then check each other. The engine locates
// every word they give and compares the citations. It never says that a case exists or
// what it decided: that is on the court's own copy, which a person must open.

// Courts by the code of their neutral citation: code -> [country, court, level].
// Level C constitutional or final, A appeal, H high or trial, S special.
var VO_CASE_COURTS = {};
(function () {
  function add(country, list) { list.forEach(function (x) { VO_CASE_COURTS[x[0]] = [country, x[1], x[2]]; }); }
  add('South Africa', [['ZACC', 'Constitutional Court', 'C'], ['ZASCA', 'Supreme Court of Appeal', 'A'], ['ZAGPJHC', 'Gauteng Local Division, Johannesburg', 'H'], ['ZAGPPHC', 'Gauteng Division, Pretoria', 'H'], ['ZAKZDHC', 'KwaZulu-Natal Local Division, Durban', 'H'],
    ['ZAKZPHC', 'KwaZulu-Natal Division, Pietermaritzburg', 'H'], ['ZAWCHC', 'Western Cape Division', 'H'], ['ZAECELLC', 'Eastern Cape Local Division, East London', 'H'], ['ZAECGHC', 'Eastern Cape Division, Grahamstown', 'H'], ['ZAECMKHC', 'Eastern Cape Division, Makhanda', 'H'],
    ['ZAECMHC', 'Eastern Cape Local Division, Mthatha', 'H'], ['ZAECPEHC', 'Eastern Cape Local Division, Port Elizabeth', 'H'], ['ZAECQBHC', 'Eastern Cape Local Division, Gqeberha', 'H'], ['ZAFSHC', 'Free State Division', 'H'], ['ZALMPPHC', 'Limpopo Division', 'H'],
    ['ZAMPMBHC', 'Mpumalanga Division', 'H'], ['ZANWHC', 'North West Division', 'H'], ['ZANCHC', 'Northern Cape Division', 'H'], ['ZALAC', 'Labour Appeal Court', 'S'], ['ZALC', 'Labour Court', 'S'], ['ZALCJHB', 'Labour Court, Johannesburg', 'S'], ['ZALCCT', 'Labour Court, Cape Town', 'S'],
    ['ZALCD', 'Labour Court, Durban', 'S'], ['ZALCC', 'Land Claims Court', 'S'], ['ZACAC', 'Competition Appeal Court', 'S'], ['ZACT', 'Competition Tribunal', 'S'], ['ZAEQC', 'Equality Court', 'S'], ['ZATC', 'Tax Court', 'S']]);
  add('United Kingdom', [['UKSC', 'Supreme Court of the United Kingdom', 'C'], ['UKHL', 'House of Lords', 'C'], ['UKPC', 'Judicial Committee of the Privy Council', 'C'], ['EWCA Civ', 'Court of Appeal of England and Wales, Civil Division', 'A'], ['EWCA Crim', 'Court of Appeal of England and Wales, Criminal Division', 'A'],
    ['EWHC', 'High Court of England and Wales', 'H'], ['EWFC', 'Family Court', 'S'], ['EWCOP', 'Court of Protection', 'S'], ['UKUT', 'Upper Tribunal', 'S'], ['UKFTT', 'First-tier Tribunal', 'S'], ['UKEAT', 'Employment Appeal Tribunal', 'S'], ['EAT', 'Employment Appeal Tribunal', 'S'],
    ['CSIH', 'Court of Session, Inner House', 'A'], ['CSOH', 'Court of Session, Outer House', 'H'], ['HCJAC', 'High Court of Justiciary, Appeal Court', 'A'], ['NICA', 'Court of Appeal in Northern Ireland', 'A'], ['NIKB', 'High Court of Northern Ireland', 'H'], ['NIQB', 'High Court of Northern Ireland', 'H'], ['NICh', 'High Court of Northern Ireland', 'H']]);
  add('Ireland', [['IESC', 'Supreme Court of Ireland', 'C'], ['IECA', 'Court of Appeal of Ireland', 'A'], ['IEHC', 'High Court of Ireland', 'H']]);
  add('Australia', [['HCA', 'High Court of Australia', 'C'], ['FCAFC', 'Full Court of the Federal Court of Australia', 'A'], ['FCA', 'Federal Court of Australia', 'H'], ['NSWCA', 'Court of Appeal of New South Wales', 'A'], ['NSWCCA', 'Court of Criminal Appeal of New South Wales', 'A'], ['NSWSC', 'Supreme Court of New South Wales', 'H'],
    ['VSCA', 'Court of Appeal of Victoria', 'A'], ['VSC', 'Supreme Court of Victoria', 'H'], ['QCA', 'Court of Appeal of Queensland', 'A'], ['QSC', 'Supreme Court of Queensland', 'H'], ['WASCA', 'Court of Appeal of Western Australia', 'A'], ['WASC', 'Supreme Court of Western Australia', 'H'],
    ['SASCA', 'Court of Appeal of South Australia', 'A'], ['SASCFC', 'Full Court of the Supreme Court of South Australia', 'A'], ['SASC', 'Supreme Court of South Australia', 'H'], ['TASSC', 'Supreme Court of Tasmania', 'H'], ['ACTCA', 'Court of Appeal of the Australian Capital Territory', 'A'], ['ACTSC', 'Supreme Court of the Australian Capital Territory', 'H'], ['NTSC', 'Supreme Court of the Northern Territory', 'H']]);
  add('New Zealand', [['NZSC', 'Supreme Court of New Zealand', 'C'], ['NZCA', 'Court of Appeal of New Zealand', 'A'], ['NZHC', 'High Court of New Zealand', 'H'], ['NZDC', 'District Court of New Zealand', 'S']]);
  add('Singapore', [['SGCA', 'Court of Appeal of Singapore', 'C'], ['SGHC', 'High Court of Singapore', 'H'], ['SGHC(A)', 'Appellate Division of the High Court of Singapore', 'A'], ['SGHC(I)', 'Singapore International Commercial Court', 'H'], ['SGDC', 'District Court of Singapore', 'S']]);
  add('Hong Kong', [['HKCFA', 'Court of Final Appeal of Hong Kong', 'C'], ['HKCA', 'Court of Appeal of Hong Kong', 'A'], ['HKCFI', 'Court of First Instance of Hong Kong', 'H'], ['HKDC', 'District Court of Hong Kong', 'S']]);
  add('Kenya', [['KESC', 'Supreme Court of Kenya', 'C'], ['KECA', 'Court of Appeal of Kenya', 'A'], ['KEHC', 'High Court of Kenya', 'H'], ['KEELC', 'Environment and Land Court of Kenya', 'S'], ['KEELRC', 'Employment and Labour Relations Court of Kenya', 'S']]);
  add('Uganda', [['UGSC', 'Supreme Court of Uganda', 'C'], ['UGCC', 'Constitutional Court of Uganda', 'C'], ['UGCA', 'Court of Appeal of Uganda', 'A'], ['UGHC', 'High Court of Uganda', 'H']]);
  add('Tanzania', [['TZCA', 'Court of Appeal of Tanzania', 'C'], ['TZHC', 'High Court of Tanzania', 'H']]);
  add('Ghana', [['GHASC', 'Supreme Court of Ghana', 'C'], ['GHACA', 'Court of Appeal of Ghana', 'A'], ['GHAHC', 'High Court of Ghana', 'H']]);
  add('Nigeria', [['NGSC', 'Supreme Court of Nigeria', 'C'], ['NGCA', 'Court of Appeal of Nigeria', 'A']]);
  add('Namibia', [['NASC', 'Supreme Court of Namibia', 'C'], ['NAHC', 'High Court of Namibia', 'H'], ['NAHCMD', 'High Court of Namibia, Main Division', 'H']]);
  add('Zimbabwe', [['ZWCC', 'Constitutional Court of Zimbabwe', 'C'], ['ZWSC', 'Supreme Court of Zimbabwe', 'A'], ['ZWHHC', 'High Court of Zimbabwe, Harare', 'H'], ['ZWBHC', 'High Court of Zimbabwe, Bulawayo', 'H']]);
  add('Zambia', [['ZMSC', 'Supreme Court of Zambia', 'C'], ['ZMCC', 'Constitutional Court of Zambia', 'C'], ['ZMCA', 'Court of Appeal of Zambia', 'A'], ['ZMHC', 'High Court of Zambia', 'H']]);
  add('Botswana', [['BWCA', 'Court of Appeal of Botswana', 'C'], ['BWHC', 'High Court of Botswana', 'H']]);
  add('Lesotho', [['LSCA', 'Court of Appeal of Lesotho', 'C'], ['LSHC', 'High Court of Lesotho', 'H']]);
  add('eSwatini', [['SZSC', 'Supreme Court of Eswatini', 'C'], ['SZHC', 'High Court of Eswatini', 'H']]);
  add('Malawi', [['MWSC', 'Supreme Court of Appeal of Malawi', 'C'], ['MWHC', 'High Court of Malawi', 'H']]);
  add('India', [['INSC', 'Supreme Court of India', 'C']]);
  add('United Arab Emirates', [['DIFC CA', 'DIFC Court of Appeal', 'A'], ['DIFC CFI', 'DIFC Court of First Instance', 'H'], ['DIFC SCT', 'DIFC Small Claims Tribunal', 'S'], ['ADGMCA', 'ADGM Court of Appeal', 'A'], ['ADGMCFI', 'ADGM Court of First Instance', 'H']]);
})();
// Canadian neutral citations carry no brackets (2020 SCC 5).
var VO_CASE_COURTS_CA = { SCC: ['Supreme Court of Canada', 'C'], FCA: ['Federal Court of Appeal', 'A'], FC: ['Federal Court', 'H'], ONCA: ['Court of Appeal for Ontario', 'A'], ONSC: ['Superior Court of Justice of Ontario', 'H'], BCCA: ['Court of Appeal for British Columbia', 'A'], BCSC: ['Supreme Court of British Columbia', 'H'],
  ABCA: ['Court of Appeal of Alberta', 'A'], ABQB: ["Court of Queen's Bench of Alberta", 'H'], ABKB: ["Court of King's Bench of Alberta", 'H'], QCCA: ['Court of Appeal of Quebec', 'A'], QCCS: ['Superior Court of Quebec', 'H'], MBCA: ['Court of Appeal of Manitoba', 'A'], SKCA: ['Court of Appeal for Saskatchewan', 'A'], NSCA: ['Court of Appeal of Nova Scotia', 'A'], NSSC: ['Supreme Court of Nova Scotia', 'H'], NBCA: ['Court of Appeal of New Brunswick', 'A'] };
// The court in brackets after a South African report, and the old provincial reports.
var VO_CASE_ZA = { CC: ['Constitutional Court', 'C'], SCA: ['Supreme Court of Appeal', 'A'], A: ['Appellate Division', 'A'], AD: ['Appellate Division', 'A'], E: ['Eastern Cape Division', 'H'], ECD: ['Eastern Cape Division', 'H'], EDL: ['Eastern Districts Local Division', 'H'], SE: ['South Eastern Cape Local Division', 'H'], ECG: ['Eastern Cape Division, Grahamstown', 'H'], ECP: ['Eastern Cape Local Division, Port Elizabeth', 'H'], ECM: ['Eastern Cape Local Division, Mthatha', 'H'],
  W: ['Witwatersrand Local Division', 'H'], WLD: ['Witwatersrand Local Division', 'H'], T: ['Transvaal Provincial Division', 'H'], TPD: ['Transvaal Provincial Division', 'H'], C: ['Cape Provincial Division', 'H'], CPD: ['Cape Provincial Division', 'H'], WCC: ['Western Cape Division', 'H'], N: ['Natal Provincial Division', 'H'], NPD: ['Natal Provincial Division', 'H'], D: ['Durban and Coast Local Division', 'H'],
  O: ['Orange Free State Provincial Division', 'H'], OPD: ['Orange Free State Provincial Division', 'H'], FB: ['Free State Division', 'H'], NC: ['Northern Cape Division', 'H'], NCD: ['Northern Cape Division', 'H'], NCK: ['Northern Cape Division', 'H'], NWM: ['North West Division', 'H'], B: ['Bophuthatswana Division', 'H'], GNP: ['North Gauteng High Court, Pretoria', 'H'], GSJ: ['South Gauteng High Court, Johannesburg', 'H'], GP: ['Gauteng Division, Pretoria', 'H'], GJ: ['Gauteng Local Division, Johannesburg', 'H'],
  KZP: ['KwaZulu-Natal Division, Pietermaritzburg', 'H'], KZD: ['KwaZulu-Natal Local Division, Durban', 'H'], LP: ['Limpopo Division', 'H'], LAC: ['Labour Appeal Court', 'S'], LC: ['Labour Court', 'S'], LCC: ['Land Claims Court', 'S'], CAC: ['Competition Appeal Court', 'S'], CT: ['Competition Tribunal', 'S'] };
var VO_CASE_ZA_CODES = Object.keys(VO_CASE_ZA).sort(function (a, b) { return b.length - a.length; }).join('|');
// Law reports published by year in square brackets, which look like a neutral citation.
var VO_CASE_REPORTS = /^(?:AC|QB|KB|Ch|P|Fam|WLR|All ER(?: \(Comm\))?|Lloyd'?s Rep|BCLC|BCC|ICR|IRLR|Cr App R|RPC|FSR|All SA|BLLR|BCLR|ZACC Rep|SLR|SLR\(R\)|HKLRD|HKCFAR|NZLR|EA|KLR|eKLR|NWLR|MLJ|CLJ|IR|ILRM|SCR|SCC|Imm AR|ECR)$/;
var VO_CASE_FORMS = [
  // [2020] EWHC 5 (Ch), [2021] DIFC CA 001, [1932] AC 562, [2013] 1 All SA 393 (SCA)
  { re: /\[(\d{4})\]\s+(?:(\d{1,2})\s+)?(DIFC (?:CA|CFI|SCT)|EWCA (?:Civ|Crim)|All (?:ER|SA)(?: \(Comm\))?|SGHC\([AI]\)|SLR\(R\)|Lloyd'?s Rep|Cr App R|Imm AR|[A-Z][A-Za-z]{0,9})\s+(\d{1,5})(?![\d/])(?:\s+\((Ch|QB|KB|Comm|Admin|TCC|Fam|Pat|IPEC|SCCO|CC|SCA|[A-Z]{1,3})\))?/g,
    read: function (m) {
      var code = m[3], court = !m[2] && VO_CASE_COURTS[code], paren = m[5] || '';
      if (court) return { key: m[1] + ' ' + code + ' ' + Number(m[4]) + (code === 'EWHC' && paren ? ' ' + paren : ''), year: +m[1], neutral: true, code: code, country: court[0], court: court[1], level: court[2] };
      if (code === 'eKLR') return null;
      var za = /^(?:All SA|BLLR|BCLR)$/.test(code) ? VO_CASE_ZA[paren] : null;
      return { key: m[1] + ' ' + (m[2] || '') + ' ' + code + ' ' + m[4], year: +m[1], report: VO_CASE_REPORTS.test(code), unknown: !VO_CASE_REPORTS.test(code), series: code, country: za || /^All SA$/.test(code) ? 'South Africa' : '', court: za ? za[0] : '', level: za ? za[1] : '' };
    } },
  // 2001 (1) SA 673 (E) at 675, 2021 (11) BCLR 1203 (CC)
  { re: new RegExp('\\b(\\d{4})\\s+\\((\\d{1,2})\\)\\s+(SA|SACR|BCLR|SALR|ILJ)\\s+(\\d{1,5})(?:\\s+\\((' + VO_CASE_ZA_CODES + ')\\))?', 'g'),
    read: function (m) { var c = VO_CASE_ZA[m[5]]; return { key: m[1] + ' ' + m[2] + ' ' + m[3] + ' ' + m[4], year: +m[1], report: true, series: m[3], country: 'South Africa', court: c ? c[0] : '', level: c ? c[1] : '', code: m[5] || '' }; } },
  // 1924 OPD 163
  { re: /\b(1[89]\d{2})\s+(AD|TPD|WLD|CPD|NPD|OPD|EDL|GWL|SWA)\s+(\d{1,4})\b/g,
    read: function (m) { var c = VO_CASE_ZA[m[2]]; return { key: m[1] + ' ' + m[2] + ' ' + m[3], year: +m[1], report: true, series: m[2], country: 'South Africa', court: c ? c[0] : '', level: c ? c[1] : '', code: m[2] }; } },
  // 2020 SCC 5
  { re: new RegExp('\\b(\\d{4})\\s+(' + Object.keys(VO_CASE_COURTS_CA).join('|') + ')\\s+(\\d{1,5})\\b', 'g'),
    read: function (m) { var c = VO_CASE_COURTS_CA[m[2]]; return { key: m[1] + ' ' + m[2] + ' CA ' + m[3], year: +m[1], neutral: true, code: m[2], country: 'Canada', court: c[0], level: c[1] }; } },
  // 2023 INSC 104, (2020) 5 SCC 1, AIR 1973 SC 1461
  { re: /\b(\d{4})\s+INSC\s+(\d{1,5})\b/g, read: function (m) { return { key: m[1] + ' INSC ' + m[2], year: +m[1], neutral: true, code: 'INSC', country: 'India', court: 'Supreme Court of India', level: 'C' }; } },
  { re: /\((\d{4})\)\s+(\d{1,2})\s+SCC\s+(\d{1,5})\b/g, read: function (m) { return { key: m[1] + ' ' + m[2] + ' SCC ' + m[3], year: +m[1], report: true, series: 'SCC', country: 'India', court: 'Supreme Court of India', level: 'C' }; } },
  { re: /\bAIR\s+(\d{4})\s+(SC|[A-Z][a-z]{2,9})\s+(\d{1,5})\b/g, read: function (m) { return { key: 'AIR ' + m[1] + ' ' + m[2] + ' ' + m[3], year: +m[1], report: true, series: 'AIR', country: 'India', court: m[2] === 'SC' ? 'Supreme Court of India' : '', level: m[2] === 'SC' ? 'C' : 'H' }; } },
  // [2017] eKLR
  { re: /\[(\d{4})\]\s+eKLR\b/g, read: function (m) { return { key: '', year: +m[1], report: true, series: 'eKLR', country: 'Kenya', court: '', level: '' }; } },
  // (1992) 175 CLR 1
  { re: /\((\d{4})\)\s+(\d{1,3})\s+(CLR|ALR|FCR|ALJR|NSWLR|VR|SASR)\s+(\d{1,5})\b/g, read: function (m) { return { key: m[1] + ' ' + m[2] + ' ' + m[3] + ' ' + m[4], year: +m[1], report: true, series: m[3], country: 'Australia', court: m[3] === 'CLR' ? 'High Court of Australia' : '', level: m[3] === 'CLR' ? 'C' : '' }; } },
  // 410 U.S. 113 (1973), 347 F.3d 1024 (7th Cir. 2003), 95 F. Supp. 2d 12
  { re: /\b(\d{1,4})\s+(U\.\s?S\.|S\.\s?Ct\.|L\.\s?Ed\.(?:\s?2d)?|F\.(?:\s?2d|\s?3d|\s?4th)?|F\.\s?Supp\.(?:\s?[23]d)?)\s+(\d{1,5})(?:,\s*\d{1,5})?(?:\s+\(([^)]{0,30}?)(\d{4})\))?/g,
    read: function (m) { var s = m[2].replace(/\s/g, ''), top = /^(?:U\.S\.|S\.Ct\.|L\.Ed)/.test(s); return { key: m[1] + ' ' + s + ' ' + m[3], year: m[5] ? +m[5] : 0, report: true, series: s, country: 'United States of America', court: top ? 'Supreme Court of the United States' : /Supp/.test(s) ? 'a United States District Court' : 'a United States Court of Appeals', level: top ? 'C' : /Supp/.test(s) ? 'H' : 'A' }; } },
  // ECLI:EU:C:2014:317, ECLI:NL:HR:2019:2006
  { re: /\bECLI:([A-Z]{2}):([A-Z0-9]{1,7}):(\d{4}):([A-Z0-9.]{0,24}[A-Z0-9])/g,
    read: function (m) { var eu = m[1] === 'EU', ce = m[1] === 'CE'; return { key: m[0], year: +m[3], neutral: true, code: 'ECLI', country: eu ? 'European Union' : ce ? 'Council of Europe' : '', court: eu ? ({ C: 'Court of Justice of the European Union', T: 'General Court of the European Union' }[m[2]] || '') : ce ? 'European Court of Human Rights' : '', level: eu && m[2] === 'C' || ce ? 'C' : '' }; } }
];
// Where the court's own copy, or the nearest public one, is found.
var VO_CASE_SOURCES = { 'South Africa': 'saflii.org', 'United Kingdom': 'caselaw.nationalarchives.gov.uk', Ireland: 'courts.ie', Australia: 'austlii.edu.au', 'New Zealand': 'nzlii.org', Canada: 'canlii.org', Singapore: 'elitigation.sg', 'Hong Kong': 'hklii.hk', Kenya: 'new.kenyalaw.org', India: 'sci.gov.in',
  'United States of America': 'courtlistener.com', 'European Union': 'curia.europa.eu', 'Council of Europe': 'hudoc.echr.coe.int', Uganda: 'ulii.org', Tanzania: 'tanzlii.org', Ghana: 'ghalii.org', Nigeria: 'nigerialii.org', Namibia: 'namiblii.org', Zimbabwe: 'zimlii.org', Zambia: 'zambialii.org', Malawi: 'malawilii.org', Lesotho: 'lesotholii.org', eSwatini: 'eswatinilii.org' };

function voCaseFlat(text) { return String(text || '').replace(/[\u00a0\s]+/g, ' '); }
// The name before the citation: "X v Y", walked back over capitals and small joining words.
var VO_CASE_JOIN = /^(?:of|the|and|for|on|de|van|von|der|den|du|la|le|del|di|al|bin|t\/a|ex|parte|re|obo|no|n\.?o\.?|qq|plc|llp|bv|nv|&|et|others?|another)$/i;
var VO_CASE_LEAD = /^(?:(?:[\d\u2013\[\]-]+(?=\s+and\s)|in|under|see|also|and|but|cf\.?|per|as|from|finally|both|compare|citing|following|with|by|of|the|on|for|where|while|although|because|since|that|or|e\.g\.)[,:;]?\s+)+/i;
function voCaseName(before) {
  var s = voCaseFlat(before).replace(/(?:\s*\([^()]{0,60}\))*[\s,;:]*$/, function (m) { return /\((?:Pty|Pvt|Ltd|RF|Edms|Bpk|NPC|[A-Z][a-z]+ (?:Division|Region|Branch))\)?[^()]*$/.test(m) ? m : ''; }).trim();
  var at = -1, m, re = /\s(?:v|vs|versus)\.?\s/gi;
  while ((m = re.exec(s))) at = m.index;
  if (at < 0 || s.length - at > 260) return '';
  var right = s.slice(at).trim();
  if (/[\]]|\d{4}\s*\(|[;!?]|\.\s+[A-Z][a-z]+\s+[a-z]/.test(right.replace(/^vs?\./, ''))) return '';
  var words = s.slice(0, at).split(' '), left = [];
  for (var i = words.length - 1; i >= 0 && left.length < 24; i--) {
    var w = words[i], bare = w.replace(/^[("'\u2018\u201c]+|[)"'\u2019\u201d,]+$/g, '');
    if (/[;:!?\]]$/.test(w) || (/\.$/.test(w) && !/^(?:[A-Z]\.)+$|^(?:Ltd|Inc|Co|Corp|No|St|Mr|Mrs|Dr|Bros)\.$/.test(w)) || (/,$/.test(w) && !/^(?:Ltd|Inc|Pty|LLC)/.test(words[i + 1] || ''))) break;
    if (!/^[A-Z0-9]/.test(bare) && !VO_CASE_JOIN.test(bare) && !/^\((?:Pty|Pvt|Edms|RF)\)/i.test(w)) break;
    left.unshift(w);
  }
  var name = (left.join(' ').replace(/^[("'\u2018\u201c]+/, '').replace(VO_CASE_LEAD, function (x) { return /^(?:in )?(?:re|ex parte)\s/i.test(x) ? x : ''; }) + ' ' + right).trim();
  return left.length && /^[A-Z0-9]/.test(name) ? name : '';
}
function voCaseNameKey(name) {
  return String(name || '').toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/\b(?:and|&)\s+(?:others|another)\b.*$/, '').replace(/\b(?:the|pty|ltd|limited|cc|inc|plc|llc|co|company)\b/g, ' ').replace(/\bvs?\b\.?/g, ' v ').replace(/[^a-z0-9]+/g, ' ').trim();
}
// Every citation on one page, longest form first where two overlap, in page order.
function voCitationsOn(text) {
  var found = [];
  VO_CASE_FORMS.forEach(function (f) {
    var m; f.re.lastIndex = 0;
    while ((m = f.re.exec(text))) {
      var r = f.read(m);
      if (r) { r.raw = m[0]; r.at = m.index; r.to = m.index + m[0].length; found.push(r); }
    }
  });
  found.sort(function (a, b) { return a.at - b.at || b.to - a.to; });
  return found.filter(function (r, i) { return !found.slice(0, i).some(function (q) { return q.to > r.at; }); });
}
// The one court that words on the page name: { level, country }, or null when they name
// none or courts of two levels. Inside the country of the citation the short name also
// counts ("the Court of Appeal"), unless that country uses it for two levels.
function voCourtInWords(words, country) {
  var t = ' ' + voCaseFlat(words).toLowerCase().replace(/[^a-z0-9' -]+/g, ' ').replace(/\s+/g, ' ') + ' ', names = {};
  function add(name, level, where) {
    if (country && where !== country) return;
    function put(n) { n = n.toLowerCase().replace(/[^a-z0-9' -]+/g, ' ').replace(/\s+/g, ' ').trim(); names[n] = names[n] && names[n].level !== level ? { level: '' } : { level: level, country: where }; }
    put(name);
    if (country && / of (?!appeal|justice|protection|first|session|final|criminal|queen|king)/i.test(name)) put(name.replace(/ of (?!Appeal|Justice|Protection|First|Session|Final|Criminal|Queen|King).*$/, ''));
  }
  Object.keys(VO_CASE_COURTS).forEach(function (c) { var x = VO_CASE_COURTS[c]; add(x[1], x[2], x[0]); });
  Object.keys(VO_CASE_COURTS_CA).forEach(function (c) { add(VO_CASE_COURTS_CA[c][0], VO_CASE_COURTS_CA[c][1], 'Canada'); });
  Object.keys(VO_CASE_ZA).forEach(function (c) { add(VO_CASE_ZA[c][0], VO_CASE_ZA[c][1], 'South Africa'); });
  if (country === 'South Africa') add('High Court', 'H', country);
  var hits = Object.keys(names).filter(function (n) { return t.indexOf(' ' + n + ' ') >= 0; });
  hits = hits.filter(function (n) { return !hits.some(function (o) { return o !== n && o.indexOf(n) >= 0; }); });
  if (!hits.length || hits.some(function (n) { return !names[n].level || names[n].level !== names[hits[0]].level || names[n].country !== names[hits[0]].country; })) return null;
  return names[hits[0]];
}
// The sentence or list the citation stands in, for the reader and for the two AIs.
function voCasePassage(text, at, to) {
  var from = Math.max(0, at - 420), end = Math.min(text.length, to + 260);
  while (from > 0 && /\S/.test(text[from - 1])) from++;
  while (end < text.length && /\S/.test(text[end])) end--;
  return (from > 0 ? '\u2026 ' : '') + text.slice(from, end).trim() + (end < text.length ? ' \u2026' : '');
}

// The register of cases. aiItems: what the AIs said, each { page, citation, court,
// cited_for, point, problem, reader }, every one located here or refused with its reason.
function voCaseRegister(pageTexts, aiItems) {
  var pages = (pageTexts || []).map(voCaseFlat), runs = [], refused = [];
  pages.forEach(function (text, p) {
    var run = null;
    voCitationsOn(text).forEach(function (c) {
      // References that follow each other with nothing but brackets and dates between are one case.
      var gap = run ? text.slice(run.to, c.at) : '';
      // Two of the same kind (two neutral citations, two of one report) are two cases.
      var kind = function (x) { return x.neutral ? 'neutral' : x.series; }, twice = run && run.cites.some(function (x) { return kind(x) === kind(c); });
      if (run && !twice && gap.length < 90 && /^[\s,;=]*(?:(?:at\s+)?(?:paras?|paragraphs?|pp?)?\.?\s*\[?[\d\u2013,\s-]*\]?|\([^()]{0,45}\)|[\s,;])*$/.test(gap) && !/\band\b/.test(gap)) { run.cites.push(c); run.to = c.to; return; }
      run = { page: p + 1, at: c.at, to: c.to, cites: [c], prev: run ? run.to : 0 };
      runs.push(run);
    });
  });
  runs.forEach(function (r) {
    var text = pages[r.page - 1];
    r.name = voCaseName(text.slice(Math.max(r.prev, r.at - 420), r.at));
    var tail = /^(?:\s*,?\s*\((?:\d{1,2} )?[A-Z][a-z]+ \d{4}\))?\s*,?\s*(?:at\s+)?((?:paras?|paragraphs?|pp?)\.?\s*\[?\d+\]?(?:\s*(?:[-\u2013,]|and|to)\s*\[?\d+\]?)*|(?:at)\s+\d+[A-J]?(?:\s*[-\u2013]\s*\d*[A-J]?)?)/i.exec(text.slice(r.to, r.to + 90));
    r.point = tail ? tail[1].trim() : '';
    var d = /^\s*,?\s*\((\d{1,2} [A-Z][a-z]+ (\d{4}))\)/.exec(text.slice(r.to, r.to + 40));
    r.dated = d ? { text: d[1], year: +d[2] } : null;
    r.passage = voCasePassage(text, Math.max(r.prev, r.at - (r.name ? r.name.length + 2 : 0)), r.to);
  });
  // One case is every run that shares a citation. The same two parties can have had two
  // decisions, so a name joins runs only when nothing in the citations speaks against it.
  var cases = [], byKey = {}, byName = {};
  function fits(c, run) {
    return !run.cites.some(function (x) { return c.cites.some(function (y) {
      return (x.neutral ? 'neutral' : x.series) === (y.neutral ? 'neutral' : y.series) || (x.level && y.level && x.level !== y.level) || (x.country && y.country && x.country !== y.country) || (x.year && y.year && Math.abs(x.year - y.year) > 2);
    }); });
  }
  function join(run) {
    var nk = voCaseNameKey(run.name), c = null;
    run.cites.some(function (x) { return (c = x.key && byKey[x.key]) || false; });
    var named = (nk.length > 6 && byName[nk]) || [];
    c = c || named.filter(function (k) { return fits(k, run); })[0] || null;
    if (!c) { c = { twin: named[0] || null, name: '', cites: [], mentions: [], readers: [], notes: [] }; cases.push(c); }
    if (run.name && (!c.name || run.name.length > c.name.length)) c.name = run.name;
    run.cites.forEach(function (x) { if (x.key) byKey[x.key] = c; if (!c.cites.some(function (y) { return y.key === x.key && x.key; })) c.cites.push(x); });
    if (nk.length > 6 && named.indexOf(c) < 0) byName[nk] = named.concat(c);
    c.mentions.push({ page: run.page, at: run.at, to: run.to, raw: pages[run.page - 1].slice(run.at, run.to), point: run.point, dated: run.dated, neutral: run.cites.filter(function (x) { return x.neutral; })[0] || null, passage: run.passage });
    return c;
  }
  runs.forEach(join);
  // What the AIs add. A quotation that is not on the page is refused, never repaired.
  var folded = pages.map(voAiFold);
  function onPage(page, words) { var w = voAiFold(String(words || '')).text.trim(); return w && folded[page - 1] ? voAiLocateOn(folded[page - 1], w) : null; }
  (Array.isArray(aiItems) ? aiItems : []).forEach(function (raw) {
    var x = raw && typeof raw === 'object' ? raw : {}, given = voAiClean(x.citation, 700), reader = String(x.reader || '');
    function refuse(why) { refused.push({ reader: reader, page: Number(x.page) || 0, citation: given, reason: why }); }
    if (given.length < 3) return refuse('no citation was given');
    // "Botha, Khumalo and Mokoena were read": a short name of a case the pages cite in full. It
    // is one more page of that case, and a short name is no fault in the citation.
    var brief = /^[^\d]{3,60}$/.test(given) && !/\sv(?:s?\.?|ersus)\s/i.test(given) && voCaseFlat(given).trim(), whole = null;
    if (brief) {
      var same = cases.filter(function (k) { return k.cites.length && (' ' + k.name.replace(/[^\p{L}\p{M}]+/gu, ' ') + ' ').indexOf(' ' + brief.replace(/[^\p{L}\p{M}]+/gu, ' ').trim() + ' ') >= 0; });
      if (same.length === 1) whole = same[0];
    }
    if (given.length < 6 && !whole) return refuse('no citation was given');
    var page = Number(x.page) || 0, hit = onPage(page, given);
    if (!hit || hit.cut) { hit = null; for (var p = 1; p <= pages.length && !hit; p++) { var h = onPage(p, given); if (h && !h.cut) { hit = h; page = p; } } }
    if (!hit) return refuse('these words are not on any page');
    if (whole) {
      if (!whole.mentions.some(function (m) { return m.page === page; })) whole.mentions.push({ page: page, at: hit.start, to: hit.end, raw: hit.quote, point: '', dated: null, passage: voCasePassage(pages[page - 1], hit.start, hit.end) });
      if (reader && whole.readers.indexOf(reader) < 0) whole.readers.push(reader);
      return;
    }
    var c = null;
    cases.some(function (k) { return k.mentions.some(function (m) { return m.page === page && m.at < hit.end && hit.start < m.to ? ((c = k), true) : false; }); });
    if (!c) {
      // A case in a form the engine has no rule for. It is listed as the page writes it.
      var nm = /\sv(?:s?\.?|ersus)\s/i.test(hit.quote) ? hit.quote : '', nk2 = voCaseNameKey(nm);
      c = (nk2.length > 6 && byName[nk2] && byName[nk2][0]) || null;
      if (!c) { c = { name: nm, cites: [], mentions: [], readers: [], notes: [], asWritten: hit.quote }; cases.push(c); if (nk2.length > 6) byName[nk2] = [c]; }
      c.mentions.push({ page: page, at: hit.start, to: hit.end, raw: hit.quote, point: '', dated: null, passage: voCasePassage(pages[page - 1], hit.start, hit.end) });
    }
    if (reader && c.readers.indexOf(reader) < 0) c.readers.push(reader);
    var note = { reader: reader, page: page, court: '', citedFor: '', problem: '' };
    var court = onPage(page, voAiClean(x.court, 160)), use = onPage(page, voAiClean(x.cited_for, 340));
    if (court && !court.cut && Math.min(Math.abs(court.start - hit.start), Math.abs(court.start - hit.end)) < 900) note.court = court.quote;
    if (use && !use.cut) note.citedFor = use.quote;
    if (x.problem) { var said = voAiReading(voAiClean(x.problem, 300), [pages[page - 1]], [page]); note.problem = said.text; note.problemWithheld = said.withheld || ''; }
    c.notes.push(note);
  });
  cases.forEach(function (c) {
    c.mentions.sort(function (a, b) { return a.page - b.page || a.at - b.at; });
    var main = c.cites.filter(function (x) { return x.court && x.neutral; })[0] || c.cites.filter(function (x) { return x.court; })[0] || null;
    c.court = main ? main.court : ''; c.level = main ? main.level : ''; c.country = (main || c.cites.filter(function (x) { return x.country; })[0] || {}).country || '';
    c.checks = voCaseChecks(c, main);
    c.source = VO_CASE_SOURCES[c.country] || '';
    var za = c.cites.filter(function (x) { return x.neutral && x.country === 'South Africa'; })[0];
    c.link = za ? 'https://www.saflii.org/za/cases/' + za.code + '/' + za.year + '/' + Number(za.key.split(' ')[2]) + '.html' : '';
  });
  cases.sort(function (a, b) { return a.mentions[0].page - b.mentions[0].page || a.mentions[0].at - b.mentions[0].at; });
  cases.forEach(function (c, n) { c.id = voAiId('C-', n + 1, 2); });
  cases.forEach(function (c) {
    if (c.twin) c.checks.push('It names the same parties as ' + c.twin.id + ' under another citation. Look whether these are two decisions or one case cited in two ways.');
    delete c.twin;
  });
  return { cases: cases, refused: refused, pagesRead: pages.filter(function (t) { return t.trim(); }).length };
}
// What the pages themselves show to be wrong or unclear. Each is a sentence a person can check.
function voCaseChecks(c, main) {
  var out = [], seen = {};
  function say(t) { if (!seen[t]) { seen[t] = true; out.push(t); } return true; }
  var bySeries = {};
  c.cites.forEach(function (x) {
    if (main && x.court && x !== main && (x.level !== main.level || x.country !== main.country)) say('"' + main.raw + '" is a citation of the ' + main.court + ' and "' + x.raw + '" of the ' + x.court + '.');
    if (main && main.neutral && x.report && x.year && x.year < main.year) say('"' + x.raw + '" was reported in a year before the year of the judgment, "' + main.raw + '".');
    if (x.unknown) say('The engine does not know the court or law report "' + x.series + '" in "' + x.raw + '".');
    var s = x.neutral ? 'neutral' : x.series;
    if (x.key && bySeries[s] && bySeries[s].key !== x.key && s) say('The pages give this case two different citations: "' + bySeries[s].raw + '" and "' + x.raw + '".');
    bySeries[s] = bySeries[s] || x;
  });
  c.mentions.forEach(function (m) {
    if (m.neutral && m.dated && m.dated.year !== m.neutral.year) say('The page dates the judgment ' + m.dated.text + ', but its citation is "' + m.neutral.raw + '" (PDF p. ' + m.page + ').');
  });
  if (main) c.notes.forEach(function (n) {
    var named = n.court && (voCourtInWords(n.court, main.country) || voCourtInWords(n.court, ''));
    if (named && (named.level !== main.level || named.country !== main.country)) n.courtDiffers = say('The page says "' + n.court + '" (PDF p. ' + n.page + '). The citation "' + main.raw + '" is of the ' + main.court + '.');
  });
  return out;
}
// Each AI checks what the other said. replies: [{ reader, id, agree, reason }].
function voApplyCaseReview(register, replies) {
  var byId = {};
  register.cases.forEach(function (c) { byId[c.id] = c; c.reviews = []; });
  (Array.isArray(replies) ? replies : []).forEach(function (r) {
    var c = r && byId[r.id], reader = String((r && r.reader) || '');
    if (!c || !reader || (r.agree !== true && r.agree !== false) || c.reviews.some(function (x) { return x.reader === reader; })) return;
    var pp = c.mentions.map(function (m) { return m.page; }), said = voAiReading(voAiClean(r.reason, 300), [c.mentions.map(function (m) { return m.passage; }).join(' ')], pp);
    c.reviews.push({ reader: reader, agree: r.agree, reason: said.text, reasonWithheld: said.withheld || '' });
  });
  return register;
}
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

// ===================== MAIN FORENSIC ENGINE =====================

var VOAnalysisConfig = (typeof globalThis !== 'undefined' && globalThis.VOAnalysisConfig)
  ? globalThis.VOAnalysisConfig
  : (typeof require === 'function' ? require('./analysis-config.js') : null);

async function voCitationInputSha512(pages) {
  var normalized = pages.map(function (page, index) {
    return {
      extraction: { kind: page.extraction.kind },
      page: index + 1,
      text: page.text
    };
  });
  var serialized = JSON.stringify(normalized);
  var bytes = new TextEncoder().encode(serialized);
  var cryptoApi = typeof globalThis !== 'undefined' ? globalThis.crypto : null;
  if (cryptoApi && cryptoApi.subtle) {
    var digest = await cryptoApi.subtle.digest('SHA-512', bytes);
    var cryptoHash = Array.prototype.map.call(new Uint8Array(digest), function (byte) {
      return byte.toString(16).padStart(2, '0');
    }).join('');
    if (/^[0-9a-f]{128}$/.test(cryptoHash) && cryptoHash !== '0'.repeat(128)) return cryptoHash;
  }
  if (typeof require === 'function') {
    var nodeHash = require('crypto').createHash('sha512').update(bytes).digest('hex');
    if (/^[0-9a-f]{128}$/.test(nodeHash) && nodeHash !== '0'.repeat(128)) return nodeHash;
  }
  var contracts = typeof globalThis !== 'undefined' ? globalThis.VOAnalysisContracts : null;
  if (contracts && typeof contracts.sha512Hex === 'function') {
    var contractHash = contracts.sha512Hex(serialized);
    if (/^[0-9a-f]{128}$/.test(contractHash) && contractHash !== '0'.repeat(128)) return contractHash;
  }
  throw new Error('SHA-512 is unavailable for citation module input identity');
}

async function runForensicEngine(pdfBytes, pdfDoc, onProgress, opts) {
  if (!VOAnalysisConfig) throw new Error('analysis-config.js must load before the forensic engine');
  opts = VOAnalysisConfig.withAnalysisDefaults(opts);
  var allFindings = [];

  // Extract text blocks (one per page)
  var textBlocks = [];
  var extractionNote = 'Per-page PDF content-stream decoding with ToUnicode CMaps.';
  var _ocrPages = [], _ocrConfidence = null, _imageOnlyPages = [], _ocrRan = false;
  var _wholeDocumentFallback = false;
  // Phase 1 extraction gaps: what the host could not read, and whether OCR failed.
  var _hostUnreadPages = null, _ocrFailed = false, _ocrFailedReason = null, _ocrFailedPages = [];
  // Pages whose text layer carries text painted over by a dark rectangle.
  var _voCoveredPages = [];
  // Characters a page draws invisibly (text rendering mode 3), by page.
  var _voHiddenChars = {};
  // Pages that draw text in more than one subset of the same font.
  var _voFontSubsetPages = [];
  // Pictures each page draws, and the words OCR read in those on a page of typed text.
  var _voDrawnPictures = {}, _voPictureText = null;
  try {
    var pages = pdfDoc.getPages();
    for (var i = 0; i < pages.length; i++) {
      var texts = await extractPageText(pdfBytes, i, pdfDoc);
      if (texts.voFontSubsets) _voFontSubsetPages.push({ page: i + 1, groups: texts.voFontSubsets });
      if (texts.voHiddenChars) _voHiddenChars[i + 1] = texts.voHiddenChars;
      // A picture with its own invisible text layer has been read already.
      if (texts.voPictures && !(texts.voHiddenChars > 40)) _voDrawnPictures[i + 1] = texts.voPictures;
      if (texts.voCovered) _voCoveredPages.push({ page: i + 1, runs: texts.voCovered.coveredRuns, chars: texts.voCovered.coveredChars });
      textBlocks.push(texts.join(' '));
      // Hand the main thread back periodically. `await` on an already-resolved
      // value only drains microtasks, so without this the browser never
      // repaints during a long scan and the page appears hung.
      if ((i & 7) === 7) {
        if (onProgress) onProgress(i + 1, pages.length);
        await _voYield();
      }
    }
    // OCR rescue hook (optional). A page whose text layer is empty is
    // invisible to every detector -- exactly where scanned exhibits hide.
    // When the hosting page provides window.voOcrRescuePages (on-device
    // tesseract.js, vendored), it may recover text for image-only pages.
    // Runs BEFORE the too-little-text check so a fully scanned document can
    // be rescued rather than falling through to the raw-stream fallback.
    // Inert when absent; a failure is disclosed, never fatal (PD6).
    // Pages with (almost) no text layer of their own; only those the OCR
    // pass then rendered count for the D17 hand-over below.
    var _nativeThin = [];
    for (var nti = 0; nti < textBlocks.length; nti++) if (String(textBlocks[nti] || '').replace(/\s+/g, '').length < 50) _nativeThin.push(nti + 1);
    try {
      var _g = (typeof window !== 'undefined') ? window : (typeof globalThis !== 'undefined' ? globalThis : null);
      if (_g && typeof _g.voOcrRescuePages === 'function' && textBlocks.length > 1) {
        var _ocr = await _g.voOcrRescuePages(pdfBytes, textBlocks, onProgress, { pictures: voEvidencePictures(_voDrawnPictures, textBlocks.length) });
        if (_ocr && Array.isArray(_ocr.textBlocks) && _ocr.textBlocks.length === textBlocks.length) {
          if (!_ocr.picturesOnly) _ocrRan = true;
          textBlocks = _ocr.textBlocks;
          // A thin page the OCR pass rendered: it returned text ("[OCR] …"),
          // or the host names it as rendered with no legible text.
          var _noTextHost = Array.isArray(_ocr.noTextPages) ? _ocr.noTextPages : [];
          for (var nt2 = 0; nt2 < _nativeThin.length; nt2++) {
            var ntp = _nativeThin[nt2];
            if (/^\s*\[OCR\]/.test(String(textBlocks[ntp - 1] || '')) || _noTextHost.indexOf(ntp) !== -1) _imageOnlyPages.push(ntp);
          }
          // The host also renders pages whose native layer carries a little
          // text -- a capture-written layer, mis-read at a high rate -- and
          // finds nothing legible on them. Those pages never entered
          // _nativeThin (they clear the 50-character floor), so the loop above
          // could not see them and WF2 reported 5 unread pages on the
          // Southbridge bundle while the extraction note and the report cover
          // both said 8. The host is the authority on what it rendered.
          for (var nh = 0; nh < _noTextHost.length; nh++) {
            var nnp = parseInt(_noTextHost[nh], 10);
            if (nnp > 0 && _imageOnlyPages.indexOf(nnp) === -1) _imageOnlyPages.push(nnp);
          }
          if (_ocr.note) extractionNote += ' ' + _ocr.note;
          // OCR provenance travels with the result: which pages (1-based)
          // were machine-recovered and, per page, how sure the recogniser was.
          if (Array.isArray(_ocr.ocrPages)) _ocrPages = _ocr.ocrPages.slice();
          // The text itself carries its provenance ("[OCR] "), so the page set
          // never depends on the host's list alone (Combine 06 April 2026: 203
          // pages were OCR-recovered and no finding on them was held).
          for (var opx = 0; opx < textBlocks.length; opx++) if (/^\s*\[OCR\]/.test(String(textBlocks[opx] || '')) && _ocrPages.indexOf(opx + 1) === -1) _ocrPages.push(opx + 1);
          _ocrPages.sort(function (a, b) { return a - b; });
          if (_ocr.pictureText && typeof _ocr.pictureText === 'object') {
            _voPictureText = _ocr.pictureText;
            for (var ptx in _voPictureText) if (textBlocks[ptx - 1] !== undefined && _voPictureText[ptx]) textBlocks[ptx - 1] += VO_PICTURE_MARK + _voPictureText[ptx];
          }
          if (_ocr.ocrConfidence && typeof _ocr.ocrConfidence === 'object') _ocrConfidence = _ocr.ocrConfidence;
          if (_ocr.unreadPages && typeof _ocr.unreadPages === 'object') _hostUnreadPages = _ocr.unreadPages;
        }
      }
    } catch (ocrErr) {
      extractionNote += ' OCR rescue attempted but failed (' + (ocrErr && ocrErr.message ? ocrErr.message : 'unknown') + '); image-only pages remain unread.';
      _ocrFailed = true;
      _ocrFailedReason = (ocrErr && ocrErr.message) ? String(ocrErr.message) : 'unknown';
      _ocrFailedPages = _nativeThin.slice();
    }
    // If per-page extraction yielded almost nothing (image-only PDF or parse
    // failure), disclose it and use the whole-document raw scan instead.
    if (textBlocks.join(' ').replace(/\s+/g, '').length < 20) {
      throw new Error('per-page extraction yielded too little text');
    }
  } catch(e) {
    // Fallback: treat entire document as one block
    _wholeDocumentFallback = true;
    extractionNote = 'FALLBACK: per-page text extraction failed (' + (e && e.message ? e.message : 'unknown error') + '); whole-document raw stream scan used. Page anchors may be degraded.';
    var allTexts = await extractPdfText(pdfBytes);
    textBlocks = [allTexts.join(' ')];
  }

  var _sweepOriginalPages = textBlocks.slice();
  // Capture footer signals before exclusions replace page text.
  // A seal prints its line, or one and the same ID, on page after page. A page that
  // only names the seals of other documents was not sealed by this platform (an
  // unsealed schedule of 30 December 2026 cited nine of them).
  var _voSealLineRe = /VERUM\s+OMNIS\s+SEALED\s+(?:ORIGINAL|DOCUMENT)/i, _voIdPages = {};
  var _voPageIds = textBlocks.map(function (t) {
    var ids = (String(t || '').match(/\bVO-[0-9A-F]{6,}\b/gi) || []).map(function (s) { return s.toUpperCase(); });
    ids = ids.filter(function (s, n) { return ids.indexOf(s) === n; });
    ids.forEach(function (s) { _voIdPages[s] = (_voIdPages[s] || 0) + 1; });
    return ids;
  });
  var _voBrandPages = textBlocks.map(function (t, n) {
    return _voSealLineRe.test(String(t || '')) || _voPageIds[n].some(function (s) { return _voIdPages[s] >= 2 && _voIdPages[s] * 3 >= textBlocks.length; });
  });

  // Cache source document boundaries before any analysis/template page is
  // replaced by a placeholder; the later detectors use this original map.
  var _docSegs = voCacheDocSegs(textBlocks);

  // Template/boilerplate suppression (see voExcludeTemplatePages).
  var _templatePages = [];
  for (var tpi = 0; tpi < textBlocks.length; tpi++) {
    if (textBlocks.length > 1 && VO_TEMPLATE_PAGE_RE.test(String(textBlocks[tpi] || ''))) _templatePages.push(tpi + 1);
  }
  var templateNote = voExcludeTemplatePages(textBlocks);
  if (templateNote) extractionNote += ' ' + templateNote;
  var _secondary = voExcludeSecondaryReportPages(textBlocks, opts.selfAuthoredPages);
  if (_secondary && _secondary.note) extractionNote += ' ' + _secondary.note;
  for (var sdi = 0; sdi < _docSegs.length; sdi++) {
    var segmentHead = String(textBlocks[_docSegs[sdi].start - 1] || '');
    if (VO_REPORT_PLACEHOLDER_HEAD_RE.test(segmentHead)) _docSegs[sdi].title = 'Verum Omnis analysis (set aside from scanning)';
    else if (VO_GENERIC_REPORT_PLACEHOLDER_HEAD_RE.test(segmentHead) ||
        VO_GENERIC_ANALYSIS_PLACEHOLDER_HEAD_RE.test(segmentHead)) _docSegs[sdi].title = 'Prior analysis (set aside from scanning)';
  }
  var _aiCompiledPages = [];
  for (var acp = 0; acp < Math.min(2, textBlocks.length); acp++) {
    if (VO_AI_COMPILED_RE.test(String(textBlocks[acp] || ''))) _aiCompiledPages.push(acp + 1);
  }
  var _aiCompiled = voNoteAiCompiledSummary(textBlocks);
  if (_aiCompiled) extractionNote += ' ' + _aiCompiled;
  var _footer = voExcludeFooterOnlyPages(textBlocks);
  if (_footer.note) extractionNote += ' ' + _footer.note;
  var _furniturePages = [];
  var _furniture = voStripSealFurnitureBlocks(textBlocks, _furniturePages);
  if (_furniture) extractionNote += ' Platform output: this platform\'s own seal footers and evidence-manifest blocks (manifest heading, primary-artifact label and artifact SHA-512 label) were removed before detection. ' +
    _furniturePages.map(function (p) { return 'Platform output excluded from page ' + p + '.'; }).join(' ') +
    ' A platform seal or manifest is not a statement in the record.';
  // Capture-OCR text layers (Brief R, R2): a page whose embedded text was
  // written by a phone/scanner capture pass carries a steady scatter of
  // misread tokens. Mark it exactly as an engine-OCR page — "[OCR] " prefix
  // and the ocrPages registry — so the registration-twin repair, the
  // lookalike-domain text requirement and the OCR severity cap all engage.
  // Runs after the platform-furniture strip so a seal footer's hash is never
  // read as debris. The mark is disclosed; nothing is removed.
  var _captureOcrPages = voDetectCaptureOcrPages(_voPictureText ? textBlocks.map(function (t) { return String(t || '').split(VO_PICTURE_MARK)[0]; }) : textBlocks);
  if (_captureOcrPages.length) {
    for (var cpi = 0; cpi < _captureOcrPages.length; cpi++) {
      var cp = _captureOcrPages[cpi];
      textBlocks[cp - 1] = '[OCR] ' + String(textBlocks[cp - 1] || '');
      if (_ocrPages.indexOf(cp) === -1) _ocrPages.push(cp);
    }
    _ocrPages.sort(function (a, b) { return a - b; });
    var _capList = _captureOcrPages.length > 12 ? _captureOcrPages.slice(0, 12).join(', ') + ', … (' + _captureOcrPages.length + ' in total)' : _captureOcrPages.join(', ');
    extractionNote += ' Capture-OCR text layer: ' + _captureOcrPages.length + ' page(s) (p. ' + _capList + ') carry an embedded text layer with a high misread-token rate (capture-quality OCR written into the file, not this engine\'s rescue). They are treated as OCR-recovered pages: findings resting on them carry reduced weight until the quoted characters are verified against the page image.';
  }
  // Quarantine register: every page whose text is OCR-recovered (this engine's
  // rescue or a capture-quality layer) is listed here so a reviewer can see
  // exactly which pages rest on machine-read text.
  var _ocrQuarantined = _ocrPages.slice();
  var _secondarySegs = voSecondarySegments(_docSegs, textBlocks);
  var _secondaryPages = voSecondaryPages(_docSegs, textBlocks);
  // Markdown-formatted analysis pages (a pasted AI transcript or compiled
  // commentary) are secondary wherever they sit — they need no heading and
  // recur scattered through a bundle (Greensky, 3 October 2026: pp. 5, 63,
  // 143, 272 carried the same AI case summary).
  var _mdPages = voMarkdownAnalysisPages(textBlocks);
  var _secondaryAllPages = _secondaryPages.slice();
  if (_secondary && Array.isArray(_secondary.pages)) for (var exp = 0; exp < _secondary.pages.length; exp++) if (_secondaryAllPages.indexOf(_secondary.pages[exp]) === -1) _secondaryAllPages.push(_secondary.pages[exp]);
  for (var mdp = 0; mdp < _mdPages.length; mdp++) if (_secondaryAllPages.indexOf(_mdPages[mdp]) === -1) _secondaryAllPages.push(_mdPages[mdp]);
  _secondaryAllPages.sort(function (a, b) { return a - b; });
  var _packageExcludedPages = _secondaryAllPages.concat(_templatePages, _footer.pages, _aiCompiledPages);
  var _voEvidenceCount = 0, _voEvidenceBrandCount = 0;
  for (var eb = 0; eb < _voBrandPages.length; eb++) {
    if (_packageExcludedPages.indexOf(eb + 1) !== -1) continue;
    _voEvidenceCount++;
    if (_voBrandPages[eb]) _voEvidenceBrandCount++;
  }
  var _voSelfSealed = textBlocks.length > 1 && _voEvidenceCount > 0 && _voEvidenceBrandCount * 2 > _voEvidenceCount;
  if (_mdPages.length) {
    var _mdList = _mdPages.length > 12 ? _mdPages.slice(0, 12).join(', ') + ', … (' + _mdPages.length + ' in total)' : _mdPages.join(', ');
    extractionNote += ' Markdown-formatted analysis: ' + _mdPages.length + ' page(s) (' + _mdList + ') carry chat-style markdown markup ("**" bold marks) and read as a rendered AI or chat analysis, not the record; their claims are treated as a secondary source and any observation resting only on them is a lead, never a finding.';
  }

  // Phase 2 (B7 legal mapping): the citations module. When the caller enables
  // the flag, the neutral occurrence core (legal-citations.js) runs over the
  // final page texts — after any OCR rescue, so each anchor carries the page's
  // extraction provenance — behind the explicit jurisdiction packs the caller
  // selected (never inferred from IP, device region or locale). Extraction is
  // an observation, never a contradiction: the envelope's findings array is
  // always empty and nothing here feeds the detector pipeline. A module
  // failure is disclosed in its envelope and never stops detection.
  var _citationModule = null;
  if (opts.modules.citations === true) {
    var _LC = null, _LP = null, _LCt = null;
    var _citPages = [];
    for (var cp = 0; cp < textBlocks.length; cp++) {
      _citPages.push({
        text: String(textBlocks[cp] || ''),
        extraction: { kind: !_wholeDocumentFallback && _ocrPages.indexOf(cp + 1) !== -1 ? 'ocr' : 'pdf_text' }
      });
    }
    var _citSpec = {
      module_id: 'legal-citations',
      module_version: '1.0.0',
      implementation_digest: '0'.repeat(128),
      status: 'failed',
      input_sha512: null,
      reference_time: opts.referenceTime || null,
      configuration: { jurisdiction_packs: Array.isArray(opts.jurisdictionPacks) ? opts.jurisdictionPacks.slice() : [] },
      dependencies: [],
      coverage: {
        units_total: textBlocks.length,
        units_processed: 0,
        units_skipped: [],
        units_failed: textBlocks.map(function (_page, index) { return index + 1; })
      }
    };
    try {
      _citSpec.input_sha512 = await voCitationInputSha512(_citPages);
      _LC = (typeof globalThis !== 'undefined' && globalThis.VOLegalCitations)
        ? globalThis.VOLegalCitations
        : (typeof require === 'function' ? require('./legal-citations.js') : null);
      _LP = (typeof globalThis !== 'undefined' && globalThis.VOLegalPacks)
        ? globalThis.VOLegalPacks
        : (typeof require === 'function' ? require('./legal-packs.js') : null);
      _LCt = (typeof globalThis !== 'undefined' && globalThis.VOAnalysisContracts)
        ? globalThis.VOAnalysisContracts
        : (typeof require === 'function' ? require('./analysis-contracts.js') : null);
      if (!_LC || !_LP || !_LCt) throw new Error('legal-citations.js, legal-packs.js and analysis-contracts.js must load before the citations module runs');
      _citSpec.module_version = _LC.MODULE_VERSION;
      _citSpec.input_sha512 = _LCt.sha512Hex(_LCt.stableStringify(_LC.normalizePages(_citPages)));
      if (typeof require === 'function' && !_LP.has('za')) require('./legal-packs/za.js');
      _citationModule = _LC.runCitationModule(_citPages, {
        packs: _LP.resolvePacks(opts.jurisdictionPacks.slice()),
        referenceTime: opts.referenceTime || null
      });
    } catch (_citError) {
      if (!/^[0-9a-f]{128}$/.test(_citSpec.input_sha512) || _citSpec.input_sha512 === '0'.repeat(128)) {
        throw new Error('Citation module input identity could not be established');
      }
      var _citMessage = 'The citations module could not run: ' + String(_citError && _citError.message).slice(0, 200);
      var _citFailure = _LCt
        ? _LCt.createFailure('citation_module_error', _citMessage)
        : { code: 'citation_module_error', message: _citMessage };
      _citationModule = _LCt
        ? _LCt.createFailureEnvelope(_citSpec, _citFailure)
        : Object.freeze({
          module_id: _citSpec.module_id,
          module_version: _citSpec.module_version,
          implementation_digest: _citSpec.implementation_digest,
          status: 'failed',
          input_sha512: _citSpec.input_sha512,
          reference_time: _citSpec.reference_time,
          configuration: Object.freeze({
            jurisdiction_packs: Object.freeze(_citSpec.configuration.jurisdiction_packs.slice())
          }),
          dependencies: Object.freeze([]),
          coverage: Object.freeze({
            units_total: _citSpec.coverage.units_total,
            units_processed: 0,
            units_skipped: Object.freeze([]),
            units_failed: Object.freeze(_citSpec.coverage.units_failed.slice())
          }),
          observations: Object.freeze([]),
          findings: Object.freeze([]),
          warnings: Object.freeze([]),
          failure: Object.freeze(_citFailure)
        });
    }
  }

  var _pdfGraphModule = null;
  if (opts.modules.pdfGraph === true) {
    var _pdfGraph = (typeof globalThis !== 'undefined' && globalThis.VOPdfGraph)
      ? globalThis.VOPdfGraph
      : (typeof require === 'function' ? require('./pdf-graph.js') : null);
    if (!_pdfGraph || typeof _pdfGraph.run !== 'function') {
      throw new Error('pdf-graph.js must load before the active-graph module runs');
    }
    _pdfGraphModule = await _pdfGraph.run(pdfBytes);
  }

  // Batch 7a: the conduct ledger is extracted once over the final page texts
  // (after any OCR rescue) and handed to the detectors that measure pleadings
  // against it (D61). It is sealed with the bundle — it travels inside the
  // findings JSON, SHA-512'd as findingsJsonSha512 — because an unsealed
  // ledger cannot found a finding.
  var _conductLedger = voExtractConductLedger(textBlocks);

  // Run every detector (61 -- keep DETECTOR_COUNT in forensic-report.js in sync)
  var detectors = [
    DETECTORS.D01_DETECT_DIRECT_CONTRADICTION,
    DETECTORS.D02_DETECT_NUMERICAL_DISCREPANCY,
    DETECTORS.D03_DETECT_DATE_INCONSISTENCY,
    DETECTORS.D03B_DETECT_EVENT_DATE_CONFLICT,
    DETECTORS.D03C_DETECT_TERM_ARITHMETIC,
    DETECTORS.D02B_DETECT_INVOICE_IDENTITY_CONFLICT,
    DETECTORS.D02C_DETECT_PAYMENT_PROOF_MISMATCH,
    DETECTORS.D04B_DETECT_DOCUMENT_PREDATES_CONTENT,
    DETECTORS.D01B_DETECT_THEFT_VS_SCAM_CHARACTERISATION,
    DETECTORS.D01C_DETECT_DENIAL_ADMISSION_PAIR,
    DETECTORS.D04C_DETECT_MEETING_REQUEST_REFUSAL_REVERSAL,
    DETECTORS.D06B_DETECT_OWNERSHIP_ATTRIBUTION_CONFLICT,
    DETECTORS.D02D_DETECT_BILLING_AFTER_CLAIMED_END,
    DETECTORS.D01D_DETECT_RELABELLING_PAIR,
    DETECTORS.D07A_DETECT_UNEVIDENCED_AUTHORITY,
    DETECTORS.D07B_DETECT_BLANK_SIGNATURE_BLOCKS,
    DETECTORS.D08A_DETECT_SCAN_ONLY_PAGE,
    DETECTORS.D09A_DETECT_COORDINATION_NEAR_DUP,
    // D10A is retained (exported, directly testable) but no longer runs in
    // the pipeline: v6.1 §1 merges CT56 into CT61 (D63). CT56 and CT61 never
    // both run.
    DETECTORS.D10B_DETECT_FACTIVE_COMMITMENT_DENIAL,
    DETECTORS.D10C_DETECT_FRAME_POLARITY_CONFLICT,
    DETECTORS.D61_DETECT_CONDUCT_VS_PLEADING,
    DETECTORS.D62_DETECT_BENEFIT_BURDEN_ASYMMETRY,
    DETECTORS.D63_DETECT_HORNS_OF_DILEMMA,
    DETECTORS.D04_DETECT_TEMPORAL_IMPOSSIBILITY,
    DETECTORS.D05_DETECT_LOGICAL_IMPOSSIBILITY,
    DETECTORS.D06_DETECT_IDENTITY_CONFLICT,
    DETECTORS.D07_DETECT_ROLE_CONTRADICTION,
    DETECTORS.D08_DETECT_AUTHORITY_EXCEEDED,
    DETECTORS.D09_DETECT_ENTITY_STATUS_FAKE,
    DETECTORS.D11_DETECT_REGISTRATION_FAKE,
    DETECTORS.D12_DETECT_BANK_DETAIL_MISMATCH,
    DETECTORS.D13_DETECT_CALCULATION_ERROR,
    DETECTORS.D14_DETECT_AMOUNT_ROUNDING_ANOMALY,
    DETECTORS.D15_DETECT_METADATA_FRAUD,
    DETECTORS.D16_DETECT_FONT_ANOMALY,
    DETECTORS.D17_DETECT_FORMAT_ANOMALY,
    DETECTORS.D18_DETECT_PAGE_MANIPULATION,
    DETECTORS.D19_DETECT_EVIDENCE_TAMPERING,
    DETECTORS.D20_DETECT_DIGITAL_FOOTPRINT_MISMATCH,
    DETECTORS.D21_DETECT_MISSING_APPENDIX,
    DETECTORS.D22_DETECT_INVALID_LEGAL_REF,
    DETECTORS.D23_DETECT_PROCEDURE_BREACH,
    DETECTORS.D24_DETECT_ADDRESS_CONFLICT,
    DETECTORS.D25_DETECT_CONTACT_MISMATCH,
    DETECTORS.D26_DETECT_JURISDICTIONAL_ISSUE,
    DETECTORS.D27_DETECT_CUSTODY_GAP,
    DETECTORS.D28_DETECT_WITNESS_CONFLICT,
    DETECTORS.D29_DETECT_SCOPE_CREEP,
    DETECTORS.D30_DETECT_TERM_DEFINITION_CONFLICT,
    DETECTORS.D31_DETECT_CAUSAL_IMPOSSIBILITY,
    DETECTORS.D32_DETECT_SIGNATURE_ANOMALY,
    DETECTORS.D33_DETECT_IMAGE_MANIPULATION,
    DETECTORS.D34_DETECT_CURRENCY_FRAUD,
    DETECTORS.D35_DETECT_VERSION_ANOMALY,
    DETECTORS.D36_DETECT_SOURCE_FAILURE,
    DETECTORS.D38_DETECT_CONDITIONAL_CLAUSE_MISINVOKED,
    DETECTORS.D39_DETECT_ASSET_VALUE_DENIAL,
    DETECTORS.D40_DETECT_ROLE_CAPACITY_CONFLICT,
    DETECTORS.D41_DETECT_COERCIVE_CONDUCT,
    DETECTORS.D42_DETECT_REALITY_DENIAL,
    DETECTORS.D43_DETECT_BLAME_REVERSAL,
    DETECTORS.D64_DETECT_COMMON_CONTROL
  ];

  for (var d = 0; d < detectors.length; d++) {
    try {
      var detectorFindings;
      if (detectors[d] === DETECTORS.D15_DETECT_METADATA_FRAUD ||
          detectors[d] === DETECTORS.D20_DETECT_DIGITAL_FOOTPRINT_MISMATCH) {
        detectorFindings = detectors[d](pdfDoc);
      } else if (detectors[d] === DETECTORS.D16_DETECT_FONT_ANOMALY) {
        detectorFindings = detectors[d](textBlocks, pdfDoc);
      } else if (detectors[d] === DETECTORS.D08A_DETECT_SCAN_ONLY_PAGE) {
        // Batch 6: the scan-only detector reconciles with the OCR rescue —
        // a page OCR rendered but could not read is an OCR-attempted limit,
        // not a page that "went unchecked" (WF2 counts it as examined).
        detectorFindings = detectors[d](textBlocks, { ocrRan: _ocrRan, ocrPages: _ocrPages });
      } else if (detectors[d] === DETECTORS.D09A_DETECT_COORDINATION_NEAR_DUP) {
        detectorFindings = detectors[d](textBlocks, { docSegs: _docSegs });
      } else if (detectors[d] === DETECTORS.D61_DETECT_CONDUCT_VS_PLEADING) {
        // Batch 7a: the pleading is measured against the sealed conduct
        // ledger extracted above — never against a re-read of the pages.
        detectorFindings = detectors[d](textBlocks, _conductLedger);
      } else {
        detectorFindings = detectors[d](textBlocks);
      }
      allFindings = allFindings.concat(detectorFindings);
    } catch(e) {
      console.warn('Detector ' + (d+1) + ' failed:', e.message);
    }
  }

  // Route contextOnly output (CT38 multi-jurisdiction note, CT43 breadth note)
  // into the extraction notes: context is disclosed, but it is never scored,
  // never counted in totalFindings, and never rendered as a contradiction.
  // Each note keeps its type and page (structured: result.contextNotes), so
  // the reports print it under its own heading with its page — never as an
  // item "that could not be pinned to a page" (evidence-bundle-4 critique).
  var _voContextNotes = [];
  var _voSplitContext = function (list) {
    var kept = [];
    for (var cn = 0; cn < list.length; cn++) {
      if (list[cn] && list[cn].contextOnly) _voContextNotes.push({ type: list[cn].type || '', location: list[cn].location || '', text: String(list[cn].evidence || '') });
      else kept.push(list[cn]);
    }
    return kept;
  };
  allFindings = _voSplitContext(allFindings);
  // A document dated after the day it was analysed for sealing: recorded as a
  // note, never scored (a letter dated for its delivery day is ordinary).
  var _voFirstPages = [1];
  for (var dsx = 0; dsx < (_docSegs || []).length; dsx++) if (_docSegs[dsx] && _voFirstPages.indexOf(_docSegs[dsx].start) === -1) _voFirstPages.push(_docSegs[dsx].start);
  var _voDatedAfter = voDatedAfterReference(textBlocks, opts && opts.referenceTime, _voFirstPages);
  for (var dan = 0; dan < _voDatedAfter.length; dan++) _voContextNotes.push(_voDatedAfter[dan]);
  var _voCoveredNotes = voCoveredTextNotes(_voCoveredPages);
  for (var cvn = 0; cvn < _voCoveredNotes.length; cvn++) _voContextNotes.push(_voCoveredNotes[cvn]);
  var _voFontSubsetNotes = voFontSubsetNotes(_voFontSubsetPages);
  for (var fsn = 0; fsn < _voFontSubsetNotes.length; fsn++) _voContextNotes.push(_voFontSubsetNotes[fsn]);

  // Run catch-all detector (needs other findings)
  try {
    var catchallFindings = _voSplitContext(DETECTORS.D37_DETECT_INTERNAL_CONFLICT_CATCHALL(textBlocks, allFindings));
    allFindings = allFindings.concat(catchallFindings);
  } catch(e) {}

  // Run serial pattern detection
  try {
    var serialFindings = detectSerialPatterns(textBlocks);
    allFindings = allFindings.concat(serialFindings);
  } catch(e) {}

  // A secondary document (an extract or commentary prepared after the fact)
  // is an account of the record, not the record (see voDemoteSecondarySource).
  // Runs before the signed rule package and the per-type cap, so a lead
  // neither blocks a package rule nor consumes a type's budget, and before
  // the OCR cap, so a lead carries no cap tag. Each lead goes to the engine
  // notes with its page, where both reports print it.
  // A near-empty page that has no text layer of its own is a scanned page
  // OCR could barely read: a reading limit, disclosed with the unread and
  // OCR pages, not a format anomaly of the record (Combine 06 April 2026:
  // p. 664, 30 characters at OCR confidence 39, and p. 676, no legible text,
  // were sealed as CT26 findings, one "for the investigator" to say whether
  // a page was inserted or removed).
  if (_ocrRan && _imageOnlyPages.length) {
    var _io = voImageOnlyCt26ToNotes(allFindings, _imageOnlyPages);
    allFindings = _io.kept;
    for (var ion = 0; ion < _io.notes.length; ion++) _voContextNotes.push(_io.notes[ion]);
  }
  var _sec = voDemoteSecondarySource(allFindings, _secondaryAllPages);
  allFindings = _sec.kept;
  // A finding whose detector names no page ("Same passage", "Full document")
  // is pinned to its page only later (voBackfillPageAnchors), so this pass
  // cannot see it. They are held here and passed through the same rule once
  // they have a page (Combine 06 April 2026, 5 October: a CT01 on a markdown
  // analysis page, p. 192, and a CT45 inside a Verum Omnis analysis, p. 12,
  // were sealed as findings that way).
  var _secPending = [];
  for (var spn = 0; spn < allFindings.length; spn++) if (allFindings[spn] && !voFindingPages(allFindings[spn]).length) _secPending.push(allFindings[spn]);
  // Their pages are found now (the backfill below leaves an anchored finding
  // alone), before the per-type cap, so a late lead takes no slot of its
  // type's budget. A finding whose pages are ALL secondary is a lead; one
  // with a page of the record is re-anchored to its record pages at full
  // weight — a bound-in analysis quoting the record does not weaken the
  // record's own finding (the review of this rule, 5 October 2026).
  if (_secPending.length && _secondaryAllPages.length) {
    voBackfillPageAnchors(_secPending, textBlocks);
    var _lateLeads = [];
    for (var lpi = 0; lpi < _secPending.length; lpi++) {
      var lf0 = _secPending[lpi], lpg = voFindingPages(lf0);
      if (!lpg.length) continue;
      var lprim = lpg.filter(function (pg) { return _secondaryAllPages.indexOf(pg) === -1; });
      if (!lprim.length) { lf0.secondaryLead = true; _lateLeads.push(lf0); continue; }
      if (lprim.length < lpg.length) lf0.location = (lprim.length === 1 ? 'Page ' : 'Pages ') + lprim.join(', ');
    }
    if (_lateLeads.length) {
      allFindings = allFindings.filter(function (f) { return _lateLeads.indexOf(f) === -1; });
      for (var sl2 = 0; sl2 < _lateLeads.length; sl2++) {
        var _ld2 = _lateLeads[sl2];
        _voContextNotes.push({ type: _ld2.type || '', location: _ld2.location || '',
          text: 'Secondary-source lead, not a finding: ' + String(_ld2.evidence || '').replace(/\s+/g, ' ').trim() + ' — verify against the primary record' });
      }
      extractionNote += ' Located later: ' + _lateLeads.length + ' further observation(s) whose page was found after the first pass sit entirely on secondary or analysis pages and are recorded under the engine notes as leads, NOT as findings.';
    }
  }
  if (_sec.leads.length || _sec.capped) {
    for (var sl = 0; sl < _sec.leads.length; sl++) {
      var _ld = _sec.leads[sl];
      _voContextNotes.push({ type: _ld.type || '', location: _ld.location || '',
        text: 'Secondary-source lead, not a finding: ' + String(_ld.evidence || '').replace(/\s*\[secondary source on p\.[^\]]*\]/g, '').replace(/\s*\[OCR page: weight reduced[^\]]*\]/g, '').replace(/\s+/g, ' ').trim() + ' — verify against the primary record' });
    }
    // Say which cue made each document secondary: a party's submission does
    // not describe itself as an extract, and a markdown analysis page carries
    // neither heading (its own note above names its pages).
    var _subOnly = _secondarySegs.length && _secondarySegs.every(function (g) { return g.submission; });
    var _subSome = _secondarySegs.some(function (g) { return g.submission; });
    var _anaOnly = _secondarySegs.length && _secondarySegs.every(function (g) { return g.analysis; });
    var _anaSome = _secondarySegs.some(function (g) { return g.analysis; });
    var _kinds = [];
    if (_secondarySegs.some(function (g) { return !g.submission && !g.analysis; })) _kinds.push('a document that describes itself as an extract, summary or commentary prepared after the fact');
    if (_subSome) _kinds.push(_subOnly ? 'a party\'s submission that cites other sealed records (its characterisations of those records are not the records themselves)' : 'a party\'s submission that cites other sealed records');
    if (_anaSome) _kinds.push('a Verum Omnis analysis (a narrative, report or index written about the record, set aside in part by its masthead or named by its own running title)' + (_anaOnly ? '; an analysis of the record is not the record' : ''));
    var _srcDesc = _secondaryPages.length ? (_secondaryPages.length) + ' page(s) belong to ' + (_kinds.join(', or to ') || 'a secondary document') + voSecondaryWhere(_secondarySegs) : '';
    if (_mdPages.length) _srcDesc += (_srcDesc ? ', and ' : '') + _mdPages.length + ' page(s) carry chat-style markdown analysis markup (listed above)';
    extractionNote += ' Secondary sources: ' + _srcDesc + '; ' +
      (_sec.leads.length ? _sec.leads.length + ' observation(s) sit entirely on those pages and are recorded under the engine notes as leads to verify against the primary record, NOT as findings' : '') +
      (_sec.leads.length && _sec.capped ? '; ' : '') +
      (_sec.capped ? _sec.capped + ' finding(s) with one half on those pages held at reduced weight' : '') + '.';
  }

  // Signed rule package (the engine-update loop; see SIGNED RULE PACKAGES).
  // The hosting page verifies the manifest's signature and hands the compiled
  // package over as globalThis.voRulePackage; the engine applies it
  // additively after every built-in detector has spoken, so a package rule
  // can only add a finding where the engine reported nothing on that page.
  // Inert -- byte-identical results -- when no package was handed over.
  var _rulePkgInfo = null;
  try {
    var _gp = (typeof window !== 'undefined') ? window : (typeof globalThis !== 'undefined' ? globalThis : null);
    var _pkg = _gp && _gp.voRulePackage;
    if (_pkg && typeof _pkg === 'object' && _pkg.version && (Array.isArray(_pkg.pairs) || Array.isArray(_pkg.groups) || Array.isArray(_pkg.markers))) {
      var _pr = voRunPackageRules(_pkg, voPackageEvidenceBlocks(textBlocks, _packageExcludedPages), allFindings);
      allFindings = allFindings.concat(_pr.findings);
      _rulePkgInfo = {
        version: _pkg.version,
        publishedAt: _pkg.publishedAt || null,
        keyId: _pkg.keyId || VO_RULES_PUBLIC_KEY_ID,
        sha512: _pkg.sha512 || null,
        counts: _pkg.counts || null,
        pairRules: _pkg.pairs.length,
        groupRules: Array.isArray(_pkg.groups) ? _pkg.groups.length : 0,
        builtInGroupsSkipped: Array.isArray(_pkg.builtInGroupsSkipped) ? _pkg.builtInGroupsSkipped.length : 0,
        applied: _pr.findings.length,
        withheld: _pr.withheld
      };
      extractionNote += ' Signed rule package v' + _pkg.version + ' (key ' + _rulePkgInfo.keyId +
        (_pkg.sha512 ? ', SHA-512 ' + String(_pkg.sha512).slice(0, 16) + '...' : '') + ') applied additively: ' +
        _pkg.pairs.length + ' phrase-pair rule(s) and ' + (Array.isArray(_pkg.groups) ? _pkg.groups.length : 0) + ' co-occurrence group(s) beyond the built-in detectors, ' + _pr.findings.length +
        ' candidate finding(s) raised, ' + _pr.withheld + ' withheld where a built-in detector had already reported the page' +
        (_rulePkgInfo.builtInGroupsSkipped ? '; ' + _rulePkgInfo.builtInGroupsSkipped + ' package group(s) skipped as this engine\'s own vocabulary' : '') + '.';
    }
  } catch(e) {}

  // Digital forensics on the raw PDF structure (revisions, post-signature
  // saves, active content, XMP vs Info disagreement).
  try {
    // A file most of whose pages carry this platform's branded seal footer
    // has been through this sealer, so its Info dictionary describes the
    // seal pass, not the source document (computed above, before stripping).
    var _dfFindings = voDigitalForensicsScan(pdfBytes, pdfDoc, { sealedByThisPlatform: _voSelfSealed });
    // Disclose any self-seal metadata suppression (Prime Directive 6).
    if (_dfFindings && _dfFindings.voSelfSealNote) _voContextNotes.push({ type: 'SEAL', location: 'PDF metadata', text: String(_dfFindings.voSelfSealNote) });
    if (_dfFindings && _dfFindings.voRevisionNote) _voContextNotes.push({ type: 'CT30', location: 'PDF structure', text: String(_dfFindings.voRevisionNote) });
    allFindings = allFindings.concat(_dfFindings);
  } catch(e) {}

  allFindings = voMergeCoverageFindings(allFindings, textBlocks.length);

  // Drop findings that repeat an earlier one verbatim, and bound how many any
  // single contradiction type may contribute. A detector that misfires
  // otherwise buries the real findings -- D02 alone once produced 739 of 742.
  // Suppression is reported rather than silent: a report that quietly dropped
  // evidence would be worse than a noisy one.
  var MAX_PER_TYPE = 25;
  var deduped = [];
  var seenEvidence = {};
  var countPerType = {};
  var suppressed = {};
  for (var g = 0; g < allFindings.length; g++) {
    var cand = allFindings[g];
    var sig = cand.type + '|' + (cand.evidence || '') + '|' + (cand.location || '');
    if (seenEvidence[sig]) { suppressed[cand.type] = (suppressed[cand.type] || 0) + 1; continue; }
    seenEvidence[sig] = true;
    countPerType[cand.type] = (countPerType[cand.type] || 0) + 1;
    if (countPerType[cand.type] > MAX_PER_TYPE) {
      suppressed[cand.type] = (suppressed[cand.type] || 0) + 1;
      continue;
    }
    deduped.push(cand);
  }
  var suppressedTypes = Object.keys(suppressed);
  if (suppressedTypes.length) {
    var parts = [];
    for (var s = 0; s < suppressedTypes.length; s++) {
      parts.push(suppressedTypes[s] + ': ' + suppressed[suppressedTypes[s]]);
    }
    extractionNote += ' Duplicate/over-cap findings withheld (max ' + MAX_PER_TYPE +
      ' per contradiction type) -- ' + parts.join(', ') + '.';
  }
  allFindings = deduped;

  // Pin findings to a real page where their evidence resolves to exactly one.
  allFindings = voBackfillPageAnchors(allFindings, textBlocks);


  // OCR provenance has a consequence, not just a footnote (annexure EB): a
  // FORMAT check whose every cited page came through OCR is held at Low until
  // a person has read the characters on the page image.
  // An invoice's arithmetic read by OCR at low confidence is a note, not a
  // finding: the recogniser's own per-page confidence is in hand
  // (evidence-bundle-4 critique, item 8b).
  var _withheldOcr = [], _unanchoredGaps = [];
  if (_ocrConfidence && typeof _ocrConfidence === 'object') {
    var _lowConf = [];
    _withheldOcr = [];
    for (var lc = 0; lc < allFindings.length; lc++) {
      var lf = allFindings[lc];
      if (!lf || (lf.type !== 'CT15' && lf.type !== 'CT22') || lf.contextOnly) continue;
      var lps = voFindingPages(lf), lowest = null;
      for (var lp = 0; lp < lps.length; lp++) { var c = _ocrConfidence[lps[lp]]; if (typeof c === 'number' && (lowest === null || c < lowest)) lowest = c; }
      if (lowest !== null && lowest < VO_OCR_FIGURE_MIN_CONFIDENCE) {
        _voContextNotes.push({ type: lf.type, location: lf.location || '', text: 'Figures on ' + (lf.location || 'the cited page') + ' were read by OCR below the engine\'s confidence threshold and are not reported as a finding until a person has read the page image: ' + String(lf.evidence || '').replace(/\s+/g, ' ').slice(0, 200) });
        _lowConf.push(lc);
        _withheldOcr.push({ type: lf.type, location: lf.location || '', pages: lps });
      }
    }
    for (var li = _lowConf.length - 1; li >= 0; li--) allFindings.splice(_lowConf[li], 1);
  }
  var _ocrCap = voCapOcrFormatFindings(allFindings, _ocrPages, _voPictureText, _sweepOriginalPages);
  if (_ocrCap.capped || _ocrCap.held) {
    extractionNote += ' OCR provenance: ' + (_ocrCap.capped ? _ocrCap.capped + ' format-check finding(s) anchored only to OCR-recovered pages held at Low pending verification against the page image (' + _ocrCap.types.join(', ') + ')' : '') +
      (_ocrCap.capped && _ocrCap.held ? '; ' : '') +
      (_ocrCap.held ? _ocrCap.held + ' contradiction(s) anchored only on OCR-recovered pages held below serious until the page image is read (' + _ocrCap.heldTypes.join(', ') + ')' : '') + '.';
  }

  // The anchor rule (see voEnforceAnchorRule): unanchorable content findings
  // move out of the findings into the disclosed engine notes. Skipped when
  // the whole document is one raw-fallback block: page anchors are impossible
  // there and that degradation is already disclosed above.
  if (textBlocks.length > 1) {
    var anchored = voEnforceAnchorRule(allFindings);
    allFindings = anchored.kept;
    _unanchoredGaps = anchored.unanchored.map(function (uf) { return { type: uf.type, evidence: uf.evidence }; });
    if (anchored.unanchored.length) {
      var uaTexts = [];
      var unanchoredProcedures = [];
      for (var un = 0; un < anchored.unanchored.length; un++) {
        var uif = anchored.unanchored[un];
        uaTexts.push('[' + uif.type + '] ' + (uif.evidence || ''));
        if (uif.type === 'CT35') {
          for (var ub = 0; ub < VO_PROCEDURE_BREACHES.length; ub++) {
            if (VO_PROCEDURE_BREACHES[ub].msg !== uif.evidence || !uif.procedureOccurrence) continue;
            var procedureBase = 0, procedureOffset = uif.procedureOccurrence.offset;
            for (var procedurePage = 0; procedurePage < textBlocks.length; procedurePage++) {
              var procedurePageLength = String(textBlocks[procedurePage] || '').toLowerCase().length;
              if (procedureOffset >= procedureBase && procedureOffset < procedureBase + procedurePageLength) {
                unanchoredProcedures.push({
                  re: VO_PROCEDURE_BREACHES[ub].re,
                  page: procedurePage + 1,
                  index: procedureOffset - procedureBase
                });
                break;
              }
              procedureBase += procedurePageLength + 1;
            }
          }
        }
      }
      extractionNote += ' Anchor rule: ' + anchored.unanchored.length +
        ' observation(s) could not be pinned to a page and are recorded here as unanchored observations, NOT as findings' +
        ' (no anchor, no sentence): ' + uaTexts.join(' | ');
      if (unanchoredProcedures.length) {
        var _retained = [], _suppressed = [];
        var _remainingSignature = DETECTORS.D32_DETECT_SIGNATURE_ANOMALY(textBlocks, unanchoredProcedures).filter(function (f) {
          return /^The record states a signature is missing /.test(String(f.evidence || ''));
        });
        voCapOcrFormatFindings(_remainingSignature, _ocrPages, _voPictureText, _sweepOriginalPages);
        for (var ui = 0; ui < allFindings.length; ui++) {
          var candidate = allFindings[ui];
          if (candidate.type === 'CT23' && candidate.severity >= 3 &&
              /^The record states a signature is missing /.test(String(candidate.evidence || ''))) {
            var replacement = _remainingSignature.shift();
            if (!replacement || replacement.evidence !== candidate.evidence || replacement.location !== candidate.location) {
              _suppressed.push(candidate.location);
            }
            if (replacement) {
              replacement.severity = Math.min(candidate.severity, replacement.severity);
              _retained.push(replacement);
            }
          } else _retained.push(candidate);
        }
        allFindings = _retained;
        if (_suppressed.length) extractionNote += ' CT23 candidate(s) at ' + _suppressed.join(', ') + ' suppressed or narrowed: the same statement was also recorded as an unanchored CT35 observation.';
      }
    }
  }

  // Bind each surviving finding to its anchors (who/where/quote/when/law) so
  // every finding names WHO, WHERE, WHAT and — where the document itself cites
  // one — WHICH provision. Runs on the kept, page-anchored findings only.
  voAnchorEnrich(allFindings, textBlocks, _secondaryAllPages);

  // Batch 6: bind each finding's epistemic class (CONTRADICTION / TENSION /
  // COMPLETENESS / EXAMINATION_LIMIT / BEHAVIORAL). Runs here because both
  // demotion gates read the anchors voAnchorEnrich just bound.
  voApplyFindingClasses(allFindings, textBlocks);
  voCalibrateFindingSeverity(allFindings, textBlocks);

  // Oath-context tagging: where a finding's anchor page carries the language
  // of a sworn instrument, record that FACT on the finding. The tag drives a
  // context line and candidate-law entry in the report; it asserts nothing
  // about the truth or falsity of anything sworn.
  var swornPages = voDetectSwornPages(textBlocks);
  if (swornPages.length) {
    var swornSet = {};
    for (var spx = 0; spx < swornPages.length; spx++) swornSet[swornPages[spx]] = true;
    for (var sfx = 0; sfx < allFindings.length; sfx++) {
      var sfw = (allFindings[sfx].anchor && allFindings[sfx].anchor.where) || [];
      for (var sww = 0; sww < sfw.length; sww++) {
        if (swornSet[sfw[sww]]) { allFindings[sfx].swornContext = true; break; }
      }
    }
  }

  // Disclose the context notes gathered earlier. A cross-border "Context:"
  // note keeps its own segment; every other note (a page whose figures or
  // numbers could not be read, an ownership line not paired, the self-seal
  // disclosure) goes under a labelled "Engine notes" segment with its page,
  // and travels structurally as result.contextNotes.
  if (_voContextNotes.length) {
    var _ctxSeg = [], _noteSeg = [];
    for (var cni = 0; cni < _voContextNotes.length; cni++) {
      var _cn = _voContextNotes[cni];
      if (/^\s*Context:/.test(_cn.text)) _ctxSeg.push(_cn.text);
      else _noteSeg.push((_cn.location ? _cn.location + ': ' : '') + _cn.text);
    }
    if (_ctxSeg.length) extractionNote += ' ' + _ctxSeg.join(' ');
    if (_noteSeg.length) extractionNote += ' Engine notes (' + _noteSeg.length + '): ' + _noteSeg.join(' • ');
  }

  // Calculate overall score — confidence-weighted per indicator type
  // (v5.2.9 lineage: per-detector calibration). A written figure restated at
  // two values (CT02) and a fuzzy image-manipulation keyword hit (CT28) are
  // not equally reliable, and scoring them equally is how "multiple
  // jurisdictions referenced" once outweighed real contradictions. Weights
  // reflect each detector's observed false-positive propensity across the
  // AllFuels, Louw v Moolla and Greensky runs; unlisted types get 0.75.
  // Each finding carries its weight (confidence) so reports can show it.
  var VO_DETECTOR_CONFIDENCE = {
    CT01: 0.85, CT02: 0.9, CT03: 0.9, CT06: 0.9, CT07: 0.85, CT09: 0.85,
    CT10: 0.8, CT13: 0.9, CT14: 0.85, CT24: 0.9, CT29: 0.9, CT42: 0.9,
    CT35: 0.8, CT04: 0.5, CT08: 0.7, CT26: 0.7, CT27: 0.6, CT28: 0.6,
    CT05: 0.6, CT31: 0.6, CT36: 0.6, CT39: 0.6, SERIAL: 0.7,
    CT51: 0.85, CT52: 0.8, CT53: 0.8, CT54: 0.9, CT55: 0.6, CT56: 0.6, CT57: 0.6, CT58: 0.7
  };
  var totalScore = 0;
  var maxScore = 0;
  var findingsByType = {};
  var findingsByCategory = {};

  for (var f = 0; f < allFindings.length; f++) {
    var finding = allFindings[f];
    var cw = VO_DETECTOR_CONFIDENCE[finding.type];
    if (cw === undefined) cw = 0.75;
    // A signed-package rule is a candidate signal (Android: MODERATE, 0.5),
    // never weighted like the detector whose type it borrows.
    if (finding.packageRule) cw = Math.min(cw, VO_PACKAGE_RULE_CONFIDENCE);
    finding.confidence = cw;
    totalScore += finding.severity * cw;
    maxScore += 5; // max severity per finding at full confidence

    if (!findingsByType[finding.type]) findingsByType[finding.type] = [];
    findingsByType[finding.type].push(finding);

    // Look up by the type's id (CT01), not the map key (CT01_DIRECT_...): the
    // old key lookup NEVER matched, so every finding fell into "UNKNOWN" and the
    // results panel showed "UNKNOWN: 13 findings" instead of real categories.
    var ct = null;
    for (var ck in CONTRADICTION_TYPES) {
      if (CONTRADICTION_TYPES[ck].id === finding.type) { ct = CONTRADICTION_TYPES[ck]; break; }
    }
    var cat = ct ? ct.category : (finding.category || 'UNCATEGORISED');
    if (!findingsByCategory[cat]) findingsByCategory[cat] = [];
    findingsByCategory[cat].push(finding);
  }
  if (allFindings.length) {
    // The calibration weights only the internal ordering; a report never
    // prints it (PD1: "Score calibration" in the methodology read as a score,
    // evidence-bundle-7-docs review, 5 October 2026).
  }

  var overallScore = maxScore > 0 ? Math.round((totalScore / maxScore) * 100) : 0;
  var confidence = overallScore >= 80 ? 'VERY_HIGH' : overallScore >= 60 ? 'HIGH' :
                   overallScore >= 40 ? 'MODERATE' : overallScore >= 20 ? 'LOW' : 'CLEAN';

  // False-clean guard (Prime Directive 6). A scanned document that was sealed
  // before carries ~130 chars of seal-footer text per page, which passed the
  // "some text exists" check while the page CONTENT stayed unread -- and a
  // 187-page image bundle then reported "CLEAN: internally consistent". If
  // zero findings came out of a multi-page document averaging under 200
  // non-space chars per page, the honest verdict is UNREADABLE, not clean.
  var _contentChars = 0;
  for (var _tb = 0; _tb < textBlocks.length; _tb++) _contentChars += voContentMass(textBlocks[_tb]);
  var unreadable = allFindings.length === 0 && textBlocks.length >= 3 &&
                   (_contentChars / textBlocks.length) < 200;
  // A page set aside as an earlier analysis or a template has its text; it was not
  // scanned. On 31 December 2026 four typed pages of five were set aside and the
  // report said the file had "effectively no text layer". The text layer is measured
  // on the pages as they were read, and the two reasons are told apart.
  var _layerChars = 0;
  for (var _lb = 0; _lb < textBlocks.length; _lb++) {
    _layerChars += voContentMass(_packageExcludedPages.indexOf(_lb + 1) === -1 ? textBlocks[_lb] : voStripSealFurniture(_sweepOriginalPages[_lb]));
  }
  var _setAsidePages = _packageExcludedPages.filter(function (p, i, a) { return a.indexOf(p) === i; }).length;
  var _notScanned = unreadable && _setAsidePages > 0 && (_layerChars / textBlocks.length) >= 200;
  if (_notScanned) {
    confidence = 'INSUFFICIENT';
    extractionNote += ' NOT EXAMINED: the document has readable text, but ' + _setAsidePages + ' of its ' + textBlocks.length +
      ' pages were set aside before scanning and the rest hold too little text to scan. Zero findings here means the content was NOT examined, not that it is consistent.';
  } else if (unreadable) {
    confidence = 'INSUFFICIENT';
    extractionNote += ' UNREADABLE: the document averages under 200 machine-readable characters per page (' +
      Math.round(_contentChars / textBlocks.length) + ' chars/page over ' + textBlocks.length +
      ' pages) -- effectively no text layer. Zero findings here means the content was NOT examined, not that it is consistent.';
  }

  var _factIndex = voBuildFactIndex(textBlocks, _secondaryAllPages);
  var _timeline = voBuildTimeline(allFindings, textBlocks, _secondaryAllPages);
  var _personIndex = voBuildPersonIndex(allFindings);
  // Batch 5f: the well-formedness gate — container checks disclosed ahead of
  // the contents' findings (see voWellFormedness). Parties and dates are
  // extracted once over the full record for the gate; both extractors
  // already skip seal-stamp text.
  var _wfText = textBlocks.join('\n');
  var _wellFormed = voWellFormedness({
    textBlocks: textBlocks,
    contentChars: _layerChars,
    imageOnlyPages: _imageOnlyPages,
    ocrRan: _ocrRan,
    ocrPages: _ocrPages,
    ocrQuarantinedPages: _ocrQuarantined,
    markdownPages: _mdPages,
    reportPages: _secondary ? _secondary.pages : [],
    docSegs: _docSegs || [],
    footerOnlyPages: _footer.pages,
    selfSealed: _voSelfSealed,
    selfSealUndetermined: _voEvidenceCount === 0,
    reportPagesExcluded: _secondary && _secondary.pages ? _secondary.pages.length : 0,
    parties: voExtractParties(_wfText),
    dates: voExtractDates(_wfText)
  });

  // Phase 1 (Directive 6): every extraction limit of this run as a structured,
  // page-anchored diagnostic. Never a finding; never counted with the findings.
  var _extractionGaps = voBuildExtractionGaps({
    wholeDocumentFallback: _wholeDocumentFallback,
    ocrFailed: _ocrFailed, ocrFailedReason: _ocrFailedReason, ocrFailedPages: _ocrFailedPages,
    unreadPages: _hostUnreadPages,
    footerOnlyPages: _footer.pages,
    ocrConfidence: _ocrConfidence,
    withheldOcrCandidates: _withheldOcr,
    unanchored: _unanchoredGaps,
    textBlocks: textBlocks,
    skipDatePages: _secondaryAllPages.concat(_templatePages)
  });
  // Firewall 15.0.6 parity signals & integrity observations (neutral review
  // signals; never promoted to contradictions; Verum Omnis never accuses or issues verdicts).
  var _paritySubject = '';
  var _parityCreation = '';
  var _parityModified = '';
  try {
    if (pdfDoc && typeof pdfDoc.getSubject === 'function') _paritySubject = pdfDoc.getSubject() || '';
    if (pdfDoc && typeof pdfDoc.getCreationDate === 'function') {
      var _cd = pdfDoc.getCreationDate();
      if (_cd && !isNaN(_cd.getTime())) _parityCreation = _cd.toISOString();
    }
    if (pdfDoc && typeof pdfDoc.getModificationDate === 'function') {
      var _md = pdfDoc.getModificationDate();
      if (_md && !isNaN(_md.getTime())) _parityModified = _md.toISOString();
    }
  } catch (_metaErr) { /* ignore malformed PDF metadata dates */ }
  var _actualFileSha512 = null;
  try {
    if (pdfBytes && pdfBytes.length) {
      if (typeof require === 'function') {
        _actualFileSha512 = require('crypto').createHash('sha512').update(Buffer.from(pdfBytes)).digest('hex');
      } else if (typeof globalThis !== 'undefined' && globalThis.crypto && globalThis.crypto.subtle) {
        var _fd = await globalThis.crypto.subtle.digest('SHA-512', pdfBytes);
        _actualFileSha512 = Array.prototype.map.call(new Uint8Array(_fd), function (b) { return b.toString(16).padStart(2, '0'); }).join('');
      }
    }
  } catch (_hashErr) { /* ignore if SHA-512 unavailable */ }
  var _recordIntegrity = await voRecordIntegrity(_sweepOriginalPages, textBlocks, pdfBytes, _paritySubject, pdfDoc, _voHiddenChars);
  var _selectiveQuotationSignals = voDetectSelectiveQuotations(textBlocks);
  var _bundleSealIntegrity = voAnalyseBundleSealIntegrity(_sweepOriginalPages, {
    metadataSubject: _paritySubject,
    actualFileSha512: _actualFileSha512
  });
  var _temporalNormalisation = voAnalyseTemporalNormalisation(_sweepOriginalPages, {
    creationDate: _parityCreation,
    modifiedDate: _parityModified
  });

  var _result = {
    engineVersion: VO_ENGINE_VERSION,
    // The signed rule package this scan applied (version, key, canonical
    // SHA-512, counts) or null: built-in rules only.
    rulePackage: _rulePkgInfo,
    clean: unreadable ? false : overallScore < 20,
    unreadable: unreadable,
    pagesSetAside: _notScanned ? _setAsidePages : 0,
    overallScore: overallScore,
    maxPossibleScore: 100,
    confidence: confidence,
    totalFindings: allFindings.length,
    findings: allFindings,
    // Batch 7a (v6.1 §6): the dated conduct ledger the findings were measured
    // against — invoices, receipts, payments, statements. Sealed with the
    // bundle (it is exported inside the findings JSON, SHA-512'd as
    // findingsJsonSha512): an unsealed ledger cannot found a finding.
    conductLedger: _conductLedger,
    // Per-page extracted text, in page order (index 0 = page 1). Exposed so the
    // caller can build an AI-narrator excerpt centred on the pages the findings
    // actually anchor to, rather than the first N characters of the bundle. It
    // is deliberately NOT part of the findings JSON export (buildFindingsJson
    // whitelists fields) and is dropped after the narrate call.
    pageTexts: textBlocks,
    sweepExcludedPages: _packageExcludedPages.filter(function (p, i, a) { return a.indexOf(p) === i; }).sort(function (a, b) { return a - b; }),
    sweepPageTexts: textBlocks.map(function (text, i) { return _packageExcludedPages.indexOf(i + 1) !== -1 ? _sweepOriginalPages[i] : text; }),
    documentMap: voDetectDocuments(textBlocks),
    factIndex: _factIndex,
    crossDocConflicts: voCrossDocConflicts(_factIndex),
    swornPages: swornPages,
    timeline: _timeline,
    personIndex: _personIndex,
    wellFormedness: _wellFormed,
    findingsByType: findingsByType,
    findingsByCategory: findingsByCategory,
    contradictionTypesUsed: Object.keys(findingsByType).length,
    serialPatternsDetected: allFindings.filter(function(f){return f.type==='SERIAL';}).length,
    extractionNotes: extractionNote,
    contextNotes: _voContextNotes,
    // The analysis instant the caller passed (null when none): recorded so the
    // dated-after note is reproducible from the findings JSON.
    referenceTime: (opts && opts.referenceTime) ? String(opts.referenceTime) : null,
    // Complete replay input. Every enhancement flag defaults to false in Phase 0;
    // this additive result field does not alter findings or the findings JSON shape.
    analysisConfiguration: VOAnalysisConfig.selectedConfiguration(opts),
    ocrPages: _ocrPages,
    // Capture-quality embedded text layers (Brief R, R2): the pages marked
    // "[OCR] " above whose text a phone/scanner capture pass wrote before
    // filing, so the report can tell them apart from the pages this engine's
    // own OCR rescued. Additive result field: does not alter findings or
    // the findings JSON shape.
    captureOcrPages: _captureOcrPages,
    ocrConfidence: _ocrConfidence,
    footerOnlyPages: _footer.pages,
    // Phase 1: Findings JSON 1.14.0 exports these as extraction_gaps.
    extractionGaps: _extractionGaps,
    // Firewall 15.0.6 parity review signals & integrity observations.
    selectiveQuotationSignals: _selectiveQuotationSignals,
    bundleSealIntegrity: _bundleSealIntegrity,
    temporalNormalisation: _temporalNormalisation,
    recordIntegrity: _recordIntegrity,
    summary: _notScanned
      ? 'NOT EXAMINED: ' + _setAsidePages + ' of ' + textBlocks.length + ' pages were set aside before scanning (an earlier analysis, a template or a seal page). ' +
        'No contradiction analysis was performed. This is NOT a clean result.'
      : unreadable
      ? 'UNREADABLE: the document has no usable machine-readable text (scanned or image-only PDF). ' +
        'No contradiction analysis was performed. This is NOT a clean result -- it is an unread document. ' +
        'Re-submit a text-layer copy, or rely on the OCR-rescued pages disclosed in the extraction notes.'
      : generateSummary(allFindings, overallScore)
  };
  // Enhancement module envelopes are present only when a caller enables them;
  // with every flag off the result is byte-identical to the pre-module output.
  if (_citationModule || _pdfGraphModule) {
    _result.moduleResults = {};
    if (_citationModule) _result.moduleResults.citations = _citationModule;
    if (_pdfGraphModule) _result.moduleResults.pdfGraph = _pdfGraphModule;
  }
  return _result;
}

function generateSummary(findings, score) {
  // PD1 and §15.2: the summary states the count and nothing graded. It once
  // let the internal score choose the sentence — "4 minor contradictions
  // established. The document is largely consistent" (evidence-bundle-7-docs,
  // 5 October 2026) and, above 80, "The documents evidence systematic fraud",
  // a characterisation the court reserves — and a document with more than
  // three low-ranked findings read "No contradictions were detected".
  // `score` is accepted for callers and not used.
  var n = Array.isArray(findings) ? findings.length : 0;
  if (!n) return 'No contradictions were detected. Every detector ran; none triggered.';
  return n + ' finding' + (n === 1 ? '' : 's') + ' established, each set out with its page or file-level location. ' +
    'Read each finding against the original at the cited page.';
}

// ===================== EXPORT =====================
// ===================== SIGNED RULE PACKAGES (additive engine update) =====================
// The engine-update loop (worker/rule-format.md): the seal and verify pages
// send anonymised pattern feedback -> /api/v1/ai/curate drafts rule candidates
// from the aggregate -> a human publishes a signed package via
// /api/v1/admin/publish -> every client fetches /api/v1/rules/manifest,
// verifies the RSA-SHA512 signature against the pinned master key and applies
// the package ADDITIVELY. The Android app (RuleProvider.kt +
// ContradictionDetectors.detectDownloadedFraudPairs) and the fraud-firewall
// (ruleUpdate.ts) already do; this is the website's copy of the same
// contract, deliberately identical in what it applies:
//   * fraud_keywords[].pairs -> opposing-phrase pairs. A pair fires once per
//     page where both phrases sit inside one passage (the same 80-character
//     window D01 uses) and no built-in detector already reported that type
//     on that page. Groups whose `source_detector` names a built-in detector
//     are this engine's own vocabulary, exported for the apps, and are
//     skipped here -- the package adds what the engine does not know, never
//     a looser second copy of what it does (§4.12 false-positive guards).
//   * fraud_keywords[].terms, behavioral_markers, contradiction_patterns,
//     serial_patterns, case_configs -> parsed and counted for the report,
//     never executed: a single keyword is not a contradiction.
// Determinism: the engine reads only the compiled, already-verified package
// the hosting page hands over (globalThis.voRulePackage); with none, results
// are byte-identical to the built-in engine (the Node harness never sets
// it). The report and the findings JSON name the package version and the
// SHA-512 of its canonical bytes, so a re-run can reproduce the scan.
var VO_RULES_PUBLIC_KEY_ID = 'vo-master-1';
var VO_RULES_ALGORITHM = 'RSASSA-PKCS1-v1_5-SHA512';
// worker/public-key.der.b64 (SubjectPublicKeyInfo DER, base64) -- the key the
// Android app pins as Constitution.RULES_PUBLIC_KEY_DER_B64 and the
// fraud-firewall as VO_RULES_PUBLIC_KEY_DER_B64. tests/rule-package.test.mjs
// locks this constant to the file byte for byte.
var VO_RULES_PUBLIC_KEY_DER_B64 = 'MIICIjANBgkqhkiG9w0BAQEFAAOCAg8AMIICCgKCAgEA9FQPTWCsFh1qMs/mrOOgZvdjCh8APmlsJlallCm3CmWgMoFAyRHRAauvXWFoBoiaUQGGx7OGtZ6eBCpBlOGLxSnVk0T2hBgd6kxZwj1vHEITw9KmXMjy5qmUY1hd3BO3y4aAfrPKu+6ENSJo7Ax77fvBnHPG1oL8m3724oqU913HYI7Miob+CdL0Oi36oCBKhlw5sCYH+evMPU1PmOqTrmz8zUkDk4osqX8INTIchmk2j3BguMw8sjmKRnrB//t6LPYme4motggMPVMNR3hLJHX+ehCYDUtJLshZq1MPLjTT7aK36gCIPg2ja6BxWfYdx7ZzSFVcL+gapy4pA7VnDrhQ7jb10ojGnofssEbQEi7k9FpswMFegmGNmKEH5TQcKlI4VJvQcZddbhZXYwpfgsL/raEFMChEuzR3A49oIXgBBmi9AdQtdEHpfb2i9/PimxsilhDxa8Pi+8cEQUMbHcPeodfX/IWf+wotnc3VKGoffVL/8+hSU/voPhxfXyOcnbRYkFGeOZhcrE/u4Nh6Vkq6y1+cpVUtrIzOnaeNbNF248ZS7f65IZci8MTeo4nAqkWGmXcZHrZLT7YIvHSyAryYzBNoofm2uTuiTxp8Oiwa2yfU2UMQfg0eGZa0LBHCLbG72pxiVd2TGvdHh3QguO1/zM5NNRtoUnqHfuLBOJECAwEAAQ==';
var VO_PACKAGE_RULE_CONFIDENCE = 0.5;   // Android: MODERATE confidence, weight 0.5
var VO_PACKAGE_RULE_MAX_SEVERITY = 3;   // Android: MODERATE severity
var VO_PACKAGE_RULE_WINDOW = 80;        // D01's one-clause window
var VO_PACKAGE_RULE_MAX_FINDINGS = 25;  // per scan, before the per-type cap
var VO_PACKAGE_RULE_FALLBACK_TYPE = 'CT43'; // Document Internal Conflict, when a rule names no type
var VO_PACKAGE_MARKER_FALLBACK_TYPE = 'CT50'; // Behavioural Pattern Indicator, when a marker names no type
var VO_PACKAGE_GROUP_WINDOW_PAGES = 3;      // co-occurrence groups: the serial detector's page window
// The seed package (worker/seed-rules.json v1.0.0) is this engine's own
// vocabulary exported for the apps: these twelve groups are skipped when a
// package carries them, because applying them here again would be a looser
// second copy of the detectors they were taken from. Every other group -- a
// curated addition, whatever detector its `source_detector` label points at
// -- is what the package adds. tests/rule-package.test.mjs locks this list
// to the seed's groups whose source_detector is a built-in detector.
var VO_ENGINE_OWN_RULE_GROUPS = ['FK01', 'FK02', 'FK03', 'FK04', 'FK05', 'FK06', 'FK07', 'FK08', 'FK09', 'FK10', 'FK11', 'FK12'];
// Same discipline for the seed's behavioural markers (BM01-BM10): each is a
// built-in detector's or serial pattern's own vocabulary (SP01, D07, D08,
// D28, D29, SP16). Applying them here would be a looser second copy --
// "confidential" + "private matter" firing beside the airtight SP01 stage.
// Only CURATED markers (BM11+, the learning loop's output) are applied.
var VO_ENGINE_OWN_MARKERS = ['BM01', 'BM02', 'BM03', 'BM04', 'BM05', 'BM06', 'BM07', 'BM08', 'BM09', 'BM10'];

// Canonical JSON -- the signed bytes (rule-format.md): UTF-8, no whitespace,
// object keys sorted recursively, arrays in order, JSON.stringify escaping.
function voCanonicalJson(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) {
    var parts = [];
    for (var i = 0; i < value.length; i++) parts.push(voCanonicalJson(value[i]));
    return '[' + parts.join(',') + ']';
  }
  var keys = Object.keys(value).sort();
  var out = [];
  for (var k = 0; k < keys.length; k++) {
    out.push(JSON.stringify(keys[k]) + ':' + voCanonicalJson(value[keys[k]]));
  }
  return '{' + out.join(',') + '}';
}

function voRulesB64ToBytes(b64) {
  var clean = String(b64 || '').replace(/[^A-Za-z0-9+/=]/g, '');
  var bin = (typeof atob === 'function') ? atob(clean)
    : (typeof Buffer !== 'undefined' ? Buffer.from(clean, 'base64').toString('binary') : '');
  var bytes = new Uint8Array(bin.length);
  for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function voRulesBytesToHex(bytes) {
  var hex = '';
  for (var i = 0; i < bytes.length; i++) hex += (bytes[i] < 16 ? '0' : '') + bytes[i].toString(16);
  return hex;
}

// Semver "a is newer than b". Non-semver strings never win.
function voSemverNewer(a, b) {
  var pa = /^(\d+)\.(\d+)\.(\d+)$/.exec(String(a || ''));
  var pb = /^(\d+)\.(\d+)\.(\d+)$/.exec(String(b || ''));
  if (!pa) return false;
  if (!pb) return true;
  for (var i = 1; i <= 3; i++) {
    var x = parseInt(pa[i], 10), y = parseInt(pb[i], 10);
    if (x !== y) return x > y;
  }
  return false;
}

var VO_RULE_GROUPS = ['contradiction_patterns', 'fraud_keywords', 'behavioral_markers', 'serial_patterns', 'case_configs'];

// Structural checks a manifest must pass BEFORE any cryptography: the wire
// shape of rule-format.md, the algorithm and key id this client pins, a
// semver version and the five rule arrays. Returns { ok, reason, package }.
function voRulePackageShape(manifest) {
  if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) return { ok: false, reason: 'manifest_not_object' };
  var pkg = manifest['package'];
  if (!pkg || typeof pkg !== 'object' || Array.isArray(pkg)) return { ok: false, reason: 'package_missing' };
  if (typeof manifest.signature !== 'string' || !/^[A-Za-z0-9+/=\s]{64,}$/.test(manifest.signature)) return { ok: false, reason: 'signature_missing' };
  if (manifest.algorithm !== VO_RULES_ALGORITHM) return { ok: false, reason: 'algorithm_unsupported' };
  if (manifest.publicKeyId !== VO_RULES_PUBLIC_KEY_ID) return { ok: false, reason: 'key_id_unknown' };
  if (typeof pkg.version !== 'string' || !/^\d+\.\d+\.\d+$/.test(pkg.version)) return { ok: false, reason: 'version_invalid' };
  if (!pkg.rules || typeof pkg.rules !== 'object' || Array.isArray(pkg.rules)) return { ok: false, reason: 'rules_missing' };
  var total = 0;
  for (var g = 0; g < VO_RULE_GROUPS.length; g++) {
    var arr = pkg.rules[VO_RULE_GROUPS[g]];
    if (!Array.isArray(arr)) return { ok: false, reason: 'rules_group_missing:' + VO_RULE_GROUPS[g] };
    total += arr.length;
  }
  if (total === 0) return { ok: false, reason: 'rules_empty' };
  if (total > 5000) return { ok: false, reason: 'rules_too_many' };
  return { ok: true, reason: null, package: pkg };
}

// Verify a manifest's signature over the canonical JSON of its package with
// the pinned public key (RSASSA-PKCS1-v1_5, SHA-512 -- the Worker's
// signPackage, the Android client's SHA512withRSA). opts.subtle supplies a
// WebCrypto SubtleCrypto (Node tests pass require('node:crypto').webcrypto.subtle);
// opts.publicKeyB64 overrides the pinned key (tests only). Resolves to
// { ok, reason, package, sha512 } -- sha512 is the hex digest of the exact
// bytes the signature covers, which the report prints as the package's
// fingerprint. Never throws.
async function voVerifyRulePackage(manifest, opts) {
  opts = opts || {};
  var shape = voRulePackageShape(manifest);
  if (!shape.ok) return { ok: false, reason: shape.reason, package: null, sha512: null };
  var subtle = opts.subtle || ((typeof crypto !== 'undefined' && crypto && crypto.subtle) ? crypto.subtle : null);
  if (!subtle) return { ok: false, reason: 'no_webcrypto', package: null, sha512: null };
  try {
    var canonical = voCanonicalJson(shape.package);
    var data = new TextEncoder().encode(canonical);
    var keyBytes = voRulesB64ToBytes(opts.publicKeyB64 || VO_RULES_PUBLIC_KEY_DER_B64);
    var key = await subtle.importKey('spki', keyBytes, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-512' }, false, ['verify']);
    var sig = voRulesB64ToBytes(manifest.signature);
    var valid = await subtle.verify('RSASSA-PKCS1-v1_5', key, sig, data);
    if (!valid) return { ok: false, reason: 'signature_invalid', package: null, sha512: null };
    var digest = await subtle.digest('SHA-512', data);
    return { ok: true, reason: null, package: shape.package, sha512: voRulesBytesToHex(new Uint8Array(digest)) };
  } catch (e) {
    return { ok: false, reason: 'verify_error:' + ((e && e.message) ? String(e.message).slice(0, 80) : 'unknown'), package: null, sha512: null };
  }
}

function voRulesTrimLower(s) {
  return String(s === undefined || s === null ? '' : s).replace(/[-‐-―­]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
}

// Compile a VERIFIED package into what the engine applies. meta carries the
// provenance the report prints ({ sha512, keyId, fetchedFrom }). Mirrors the
// Android RuleProvider: pairs from fraud_keywords[].pairs, flat string terms
// from fraud_keywords[].terms, keywords from behavioral_markers[].keywords
// (applied as behavioural-indicator findings; the learning loop's way of
// teaching the engine new behavioural patterns between releases); everything
// else is counted. `builtIn` names the groups skipped because
// their source_detector is one of this engine's own detectors.
function voCompileRulePackage(pkg, meta) {
  meta = meta || {};
  var rules = (pkg && pkg.rules && typeof pkg.rules === 'object') ? pkg.rules : {};
  var detectors = (typeof DETECTORS !== 'undefined' && DETECTORS) ? DETECTORS : {};
  var builtInDetector = {};
  for (var dk in detectors) {
    if (!Object.prototype.hasOwnProperty.call(detectors, dk)) continue;
    var did = /^(D\d{2})/.exec(dk);
    if (did) builtInDetector[did[1]] = true;
  }
  var pairs = [], terms = [], markers = [], groups = [], builtIn = [], seenPair = {};
  var fk = Array.isArray(rules.fraud_keywords) ? rules.fraud_keywords : [];
  for (var i = 0; i < fk.length; i++) {
    var entry = fk[i];
    if (!entry || typeof entry !== 'object') continue;
    var ruleId = (typeof entry.id === 'string' && entry.id) ? entry.id.slice(0, 32) : ('FK?' + i);
    var src = (typeof entry.source_detector === 'string') ? entry.source_detector.trim().toUpperCase() : '';
    var produces = (typeof entry.produces === 'string' && /^CT\d{2}$/.test(entry.produces.trim()) && voCtById(entry.produces.trim()))
      ? entry.produces.trim() : null;
    // The engine's own exported vocabulary: a seed group (by id) whose
    // source_detector is one of the built-in detectors. A curated group that
    // merely LABELS a built-in detector (e.g. "produces CT43 via D37") is not
    // the engine's own and is applied.
    if (VO_ENGINE_OWN_RULE_GROUPS.indexOf(ruleId) >= 0 && src && builtInDetector[src]) { builtIn.push(ruleId); continue; }
    var pl = Array.isArray(entry.pairs) ? entry.pairs : [];
    for (var p = 0; p < pl.length; p++) {
      var pr = pl[p];
      if (!Array.isArray(pr) || pr.length < 2) continue;
      var a = voRulesTrimLower(pr[0]), b = voRulesTrimLower(pr[1]);
      if (!a || !b || a === b || a.length < 3 || b.length < 3) continue;
      var sig = a + '|' + b;
      if (seenPair[sig]) continue;
      seenPair[sig] = true;
      pairs.push({ ruleId: ruleId, first: a, second: b, produces: produces });
    }
    var tl = Array.isArray(entry.terms) ? entry.terms : [];
    for (var t = 0; t < tl.length; t++) {
      if (typeof tl[t] !== 'string') continue; // array entries are co-occurrence sets, not single terms
      var term = voRulesTrimLower(tl[t]);
      if (term) terms.push({ ruleId: ruleId, term: term, produces: produces });
    }
    // Co-occurrence groups (the shape the curated v1.1.0 rules use): a set of
    // phrases, each benign alone, that fires only when at least `min` distinct
    // phrases co-occur. The threshold comes from an explicit `min_cooccur`
    // field, else from the description's ">= N" / "at least N", else half the
    // phrases (never below 2).
    var gl = Array.isArray(entry.groups) ? entry.groups : [];
    for (var gi = 0; gi < gl.length; gi++) {
      var gset = gl[gi];
      if (!Array.isArray(gset)) continue;
      var phrases = [], seenPh = {};
      for (var px = 0; px < gset.length; px++) {
        var ph = voRulesTrimLower(gset[px]);
        if (!ph || ph.length < 3 || seenPh[ph]) continue;
        seenPh[ph] = true; phrases.push(ph);
      }
      if (phrases.length < 2) continue;
      var min = parseInt(entry.min_cooccur, 10);
      if (!isFinite(min) || min < 2) {
        var dm = /(?:>=|≥|at least|minimum of|no fewer than)\s*(\d+)/i.exec(String(entry.description || ''));
        min = dm ? parseInt(dm[1], 10) : Math.max(2, Math.ceil(phrases.length / 2));
      }
      min = Math.max(2, Math.min(min, phrases.length));
      groups.push({ ruleId: ruleId, name: (typeof entry.group === 'string' ? entry.group.slice(0, 64) : ruleId), phrases: phrases, min: min, produces: produces });
    }
  }
  var bm = Array.isArray(rules.behavioral_markers) ? rules.behavioral_markers : [];
  for (var m = 0; m < bm.length; m++) {
    var mk = bm[m];
    if (!mk || typeof mk !== 'object') continue;
    var mkId = (typeof mk.id === 'string' ? mk.id.slice(0, 32) : ('BM?' + m));
    // The engine's own exported vocabulary (seed BM01-BM10) is skipped, the
    // same discipline as the FK seed groups; curated markers are applied.
    if (VO_ENGINE_OWN_MARKERS.indexOf(mkId) >= 0) { builtIn.push(mkId); continue; }
    var kws = [];
    var kl = Array.isArray(mk.keywords) ? mk.keywords : [];
    for (var kx = 0; kx < kl.length; kx++) {
      var kw = voRulesTrimLower(kl[kx]);
      if (kw) kws.push(kw);
    }
    markers.push({ ruleId: mkId, name: (typeof mk.name === 'string' ? mk.name.slice(0, 80) : ''), keywords: kws,
      produces: (typeof mk.produces === 'string' && /^CT\d{2}$/.test(mk.produces.trim()) && voCtById(mk.produces.trim())) ? mk.produces.trim() : null,
      minCooccur: parseInt(mk.min_cooccur, 10) });
  }
  var counts = {};
  for (var g = 0; g < VO_RULE_GROUPS.length; g++) {
    counts[VO_RULE_GROUPS[g]] = Array.isArray(rules[VO_RULE_GROUPS[g]]) ? rules[VO_RULE_GROUPS[g]].length : 0;
  }
  return {
    version: String(pkg && pkg.version || '0.0.0'),
    publishedAt: (pkg && typeof pkg.published_at === 'string') ? pkg.published_at : null,
    source: (pkg && typeof pkg.source === 'string') ? pkg.source.slice(0, 120) : null,
    sha512: meta.sha512 || null,
    keyId: meta.keyId || VO_RULES_PUBLIC_KEY_ID,
    fetchedFrom: meta.fetchedFrom || null,
    counts: counts,
    pairs: pairs,
    groups: groups,
    terms: terms,
    markers: markers,
    builtInGroupsSkipped: builtIn
  };
}

// Word-boundary positions of a phrase in lower-cased text.
function voRulePhrasePositions(text, phrase) {
  var re = new RegExp('(?:^|[^a-z0-9])(' + phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')(?![a-z0-9])', 'g');
  var m, out = [];
  while ((m = re.exec(text)) !== null) {
    out.push(m.index + m[0].length - m[1].length);
    if (m.index === re.lastIndex) re.lastIndex++;
  }
  return out;
}

// Every page a finding's location names: "Page 2", "Pages 1-3" (expanded),
// "p. 95 vs 224", "Pages 17, 17". Empty for "Full document" and the like.
// A finding that lists more than eight pages prints "… and N more": the full
// page array travels on the finding (f.pages) and every page test reads it.
function voFindingPages(f) {
  if (f && Array.isArray(f.pages) && f.pages.length) {
    var out = [];
    for (var i = 0; i < f.pages.length; i++) { var n = parseInt(f.pages[i], 10); if (n > 0 && out.indexOf(n) === -1) out.push(n); }
    if (out.length) return out;
  }
  return voRulePagesOf((f && f.location) || '');
}
// A quote window snapped to word boundaries, so a quoted record never starts
// or ends mid-word ("CHISOR is not the owner … agreement wi").
function voSnapWindow(raw, from, to) {
  var s = String(raw || '');
  from = Math.max(0, from); to = Math.min(s.length, to);
  var a = from, b = to;
  while (a > 0 && a > from - 20 && /\S/.test(s.charAt(a - 1))) a--;
  while (b < s.length && b < to + 20 && /\S/.test(s.charAt(b))) b++;
  return s.substring(a, b).replace(/\s+/g, ' ').trim();
}
// Page numbers that a finding's own prose names ("Page 27", "Pages 49-50",
// "Page 244"). Only numbers that follow the word Page/Pages count, so
// "fewer than 40 legible characters" cannot masquerade as page 40.
function voCoveragePagesOf(text) {
  var out = [], seen = {}, re = /Pages?\s+([0-9]{1,5}(?:[\s,\u2013-]+(?:and\s+)?[0-9]{1,5})*)/g, m;
  while ((m = re.exec(String(text || ''))) !== null) {
    var got = voRulePagesOf(m[1]);
    for (var i = 0; i < got.length; i++) if (!seen[got[i]]) { seen[got[i]] = true; out.push(got[i]); }
  }
  return out.sort(function (a, b) { return a - b; });
}
function voRulePagesOf(location) {
  // "… and 3 more" is a count, "(clause 7)" a qualifier: neither is a page.
  var loc = String(location || '').replace(/\s+and\s+\d+\s+more\b/gi, ' ').replace(/\([^)]*\)/g, ' ');
  var out = [], seen = {};
  // Every page named: single pages, lists ("Page 3, 12") and ranges
  // ("Pages 12-14", expanded), in one set.
  var re = /(\d{1,5})(?:\s*[-–]\s*(\d{1,5}))?/g, m;
  while ((m = re.exec(loc)) !== null) {
    var lo = parseInt(m[1], 10), hi = m[2] ? parseInt(m[2], 10) : lo;
    if (!(lo > 0)) continue;
    if (!(hi >= lo) || hi - lo > 2000) hi = lo;
    for (var pg = lo; pg <= hi; pg++) { if (!seen[pg]) { seen[pg] = true; out.push(pg); } }
  }
  return out;
}

// Apply a compiled package to per-page text. `existing` are the findings the
// built-in detectors already produced; a package finding is withheld when one
// of them already reports the same type on the same page. Returns
// { findings, withheld } -- deterministic: rules in package order, pages
// ascending, first passage per page. Never throws.
// Signed rules obey the same source discipline as built-in detectors. Mask
// every known secondary/analysis page before either pair or group matching;
// otherwise a package finding added after the demotion pass could rest wholly
// on commentary, or use commentary to complete a primary-page co-occurrence.
function voPackageEvidenceBlocks(textBlocks, secondaryPages) {
  var blocks = (textBlocks || []).slice(), pages = secondaryPages || [];
  for (var i = 0; i < pages.length; i++) {
    var p = +pages[i];
    if (p >= 1 && p <= blocks.length) blocks[p - 1] = '';
  }
  return blocks;
}
function voRunPackageRules(compiled, textBlocks, existing) {
  var out = { findings: [], withheld: 0 };
  if (!compiled) return out;
  if (!Array.isArray(compiled.pairs)) compiled.pairs = [];
  if (!Array.isArray(compiled.groups)) compiled.groups = [];
  if (!Array.isArray(compiled.markers)) compiled.markers = [];
  if (!compiled.pairs.length && !compiled.groups.length && !compiled.markers.length) return out;
  var blocks = (textBlocks && textBlocks.length) ? textBlocks : [''];
  // Keep the length unchanged so match positions still index the original page.
  var lower = [];
  for (var b = 0; b < blocks.length; b++) {
    var original = String(blocks[b] || ''), folded = original.toLowerCase();
    if (folded.length !== original.length) folded = original.replace(/[A-Z]/g, function (ch) { return ch.toLowerCase(); });
    lower.push(folded.replace(/[-‐-―­\s]/g, ' '));
  }
  var reported = {};
  var ex = Array.isArray(existing) ? existing : [];
  for (var e = 0; e < ex.length; e++) {
    var f = ex[e];
    if (!f || !f.type) continue;
    var pgs = voFindingPages(f);
    if (!pgs.length) pgs = [1];
    for (var q = 0; q < pgs.length; q++) reported[f.type + '@' + pgs[q]] = true;
  }
  for (var r = 0; r < compiled.pairs.length && out.findings.length < VO_PACKAGE_RULE_MAX_FINDINGS; r++) {
    var rule = compiled.pairs[r];
    var type = rule.produces || VO_PACKAGE_RULE_FALLBACK_TYPE;
    var ct = voCtById(type) || voCtById(VO_PACKAGE_RULE_FALLBACK_TYPE);
    var severity = Math.min(ct && ct.severity ? ct.severity : 3, VO_PACKAGE_RULE_MAX_SEVERITY);
    for (var pg = 0; pg < lower.length && out.findings.length < VO_PACKAGE_RULE_MAX_FINDINGS; pg++) {
      var text = lower[pg];
      if (!text || text.indexOf(rule.first) < 0 || text.indexOf(rule.second) < 0) continue;
      var aPos = voRulePhrasePositions(text, rule.first);
      var bPos = voRulePhrasePositions(text, rule.second);
      if (!aPos.length || !bPos.length) continue;
      var hit = null;
      for (var ai = 0; ai < aPos.length && !hit; ai++) {
        var pa = aPos[ai], inside = false;
        // "paid" inside "not paid" is one phrase, not two.
        for (var bi = 0; bi < bPos.length; bi++) {
          if (pa >= bPos[bi] && pa < bPos[bi] + rule.second.length) { inside = true; break; }
        }
        if (inside) continue;
        for (var bj = 0; bj < bPos.length; bj++) {
          var pb = bPos[bj];
          if (pb >= pa && pb < pa + rule.first.length) continue;
          if (Math.abs(pb - pa) <= VO_PACKAGE_RULE_WINDOW) { hit = { a: pa, b: pb }; break; }
        }
      }
      if (!hit) continue;
      var pageNo = pg + 1;
      if (reported[type + '@' + pageNo]) { out.withheld++; continue; }
      var start = Math.max(0, Math.min(hit.a, hit.b) - 40);
      var end = Math.min(text.length, Math.max(hit.a + rule.first.length, hit.b + rule.second.length) + 40);
      var passage = String(blocks[pg] || '').slice(start, end).replace(/\s+/g, ' ').trim();
      if (passage.length > 220) passage = passage.slice(0, 220).replace(/\s+\S*$/, '') + '...';
      out.findings.push({
        type: type,
        severity: severity,
        evidence: 'Signed rule ' + rule.ruleId + ' (package v' + compiled.version + '): opposing phrases "' +
          String(blocks[pg] || '').slice(hit.a, hit.a + rule.first.length) + '" and "' +
          String(blocks[pg] || '').slice(hit.b, hit.b + rule.second.length) + '" in one passage: "' + passage + '"',
        location: (lower.length <= 1) ? 'Full document' : ('Page ' + pageNo),
        packageRule: rule.ruleId,
        packageVersion: compiled.version,
        detectorId: 'DXX_SIGNED_RULE_PACKAGE'
      });
      reported[type + '@' + pageNo] = true;
    }
  }
  // Co-occurrence groups: slide the serial detector's page window, count the
  // DISTINCT phrases present, keep the best (most phrases, earliest) window;
  // fire once per group when it reaches the group's threshold. Anchored to
  // the page cluster, like a serial pattern.
  var nWin = Math.max(1, lower.length - VO_PACKAGE_GROUP_WINDOW_PAGES + 1);
  for (var gr = 0; gr < compiled.groups.length && out.findings.length < VO_PACKAGE_RULE_MAX_FINDINGS; gr++) {
    var grp = compiled.groups[gr];
    if (!grp || !Array.isArray(grp.phrases) || grp.phrases.length < 2) continue;
    var gType = grp.produces || VO_PACKAGE_RULE_FALLBACK_TYPE;
    var gCt = voCtById(gType) || voCtById(VO_PACKAGE_RULE_FALLBACK_TYPE);
    var gSev = Math.min(gCt && gCt.severity ? gCt.severity : 3, VO_PACKAGE_RULE_MAX_SEVERITY);
    var best = null;
    for (var w = 0; w < nWin; w++) {
      var found = [];
      for (var ph = 0; ph < grp.phrases.length; ph++) {
        var phrase = grp.phrases[ph];
        for (var wp = w; wp < Math.min(lower.length, w + VO_PACKAGE_GROUP_WINDOW_PAGES); wp++) {
          var positions = lower[wp].indexOf(phrase) >= 0 ? voRulePhrasePositions(lower[wp], phrase) : [];
          if (positions.length) {
            found.push({ phrase: phrase, page: wp + 1, quote: String(blocks[wp] || '').slice(positions[0], positions[0] + phrase.length) });
            break;
          }
        }
      }
      if (!best || found.length > best.found.length) best = { found: found, start: w + 1, end: Math.min(lower.length, w + VO_PACKAGE_GROUP_WINDOW_PAGES) };
      if (best.found.length === grp.phrases.length) break;
    }
    if (!best || best.found.length < grp.min) continue;
    // Anchor to the pages the phrases actually sit on, not the whole window.
    var loPg = best.found[0].page, hiPg = best.found[0].page;
    for (var fp = 1; fp < best.found.length; fp++) { if (best.found[fp].page < loPg) loPg = best.found[fp].page; if (best.found[fp].page > hiPg) hiPg = best.found[fp].page; }
    var anchorPage = loPg;
    var gLoc = (lower.length <= 1) ? 'Full document' : (loPg === hiPg ? ('Page ' + loPg) : ('Pages ' + loPg + '-' + hiPg));
    if (reported[gType + '@' + anchorPage]) { out.withheld++; continue; }
    var hits = [];
    for (var hx = 0; hx < best.found.length; hx++) hits.push('"' + best.found[hx].quote + '" (p. ' + best.found[hx].page + ')');
    out.findings.push({
      type: gType,
      severity: gSev,
      evidence: 'Signed rule ' + grp.ruleId + ' (package v' + compiled.version + '): ' + best.found.length + ' of ' + grp.phrases.length +
        ' phrases of the "' + grp.name + '" group co-occur (threshold ' + grp.min + '): ' + hits.join(', ') + '.',
      location: gLoc,
      packageRule: grp.ruleId,
      packageVersion: compiled.version,
      detectorId: 'DXX_SIGNED_RULE_PACKAGE'
    });
    reported[gType + '@' + anchorPage] = true;
  }
  // Behavioural markers: keyword sets the signed package teaches the engine
  // (B4 of the constitution: gaslighting, deception, victim-stress). A marker
  // fires on a page when enough of its DISTINCT keywords appear there:
  // min_cooccur if the rule sets it, else 2 (or 1 for a single-keyword
  // marker). A rule may name a specific behavioural type via `produces`;
  // otherwise the generic CT50 applies. Doctrine wording travels on every
  // finding: indicators for human review, not a determination.
  for (var mr = 0; mr < compiled.markers.length && out.findings.length < VO_PACKAGE_RULE_MAX_FINDINGS; mr++) {
    var mk = compiled.markers[mr];
    if (!mk || !Array.isArray(mk.keywords) || !mk.keywords.length) continue;
    var mType = mk.produces || VO_PACKAGE_MARKER_FALLBACK_TYPE;
    var mCt = voCtById(mType) || voCtById(VO_PACKAGE_MARKER_FALLBACK_TYPE);
    var mSev = Math.min(mCt && mCt.severity ? mCt.severity : 3, VO_PACKAGE_RULE_MAX_SEVERITY);
    var mMin = (typeof mk.minCooccur === 'number' && isFinite(mk.minCooccur) && mk.minCooccur >= 1) ? mk.minCooccur : (mk.keywords.length === 1 ? 1 : 2);
    mMin = Math.max(1, Math.min(mMin, mk.keywords.length));
    for (var mp = 0; mp < lower.length && out.findings.length < VO_PACKAGE_RULE_MAX_FINDINGS; mp++) {
      var mtext = lower[mp];
      if (!mtext) continue;
      var mHits = [];
      for (var mkw = 0; mkw < mk.keywords.length && mHits.length < 4; mkw++) {
        var mPositions = voRulePhrasePositions(mtext, mk.keywords[mkw]);
        if (mPositions.length) mHits.push({ position: mPositions[0], quote: String(blocks[mp] || '').slice(mPositions[0], mPositions[0] + mk.keywords[mkw].length) });
      }
      if (mHits.length < mMin) continue;
      var mPage = mp + 1;
      if (reported[mType + '@' + mPage]) { out.withheld++; continue; }
      var mPos = mHits[0].position;
      var mStart = Math.max(0, mPos - 60);
      var mEnd = Math.min(String(blocks[mp] || '').length, mPos + mHits[0].quote.length + 140);
      var mPassage = String(blocks[mp] || '').slice(mStart, mEnd).replace(/\s+/g, ' ').trim();
      if (mPassage.length > 220) mPassage = mPassage.slice(0, 220).replace(/\s+\S*$/, '') + '...';
      out.findings.push({
        type: mType,
        severity: mSev,
        evidence: 'Signed rule ' + mk.ruleId + ' (package v' + compiled.version + '): behavioural marker "' + (mk.name || mk.ruleId) + '" matched ' + mHits.length + ' keyword(s): ' + mHits.map(function (k) { return '"' + k.quote + '"'; }).join(', ') + '. Passage: "' + mPassage + '". Behavioural indicators are for human review, not a determination.',
        location: (lower.length <= 1) ? 'Full document' : ('Page ' + mPage),
        packageRule: mk.ruleId,
        packageVersion: compiled.version,
        detectorId: 'DXX_SIGNED_RULE_PACKAGE'
      });
      reported[mType + '@' + mPage] = true;
    }
  }
  return out;
}

// B9 hands gate-passing recommendations back to the deterministic engine.
// The raw recommendation stays advisory; this function records the engine's
// own outcome. Source provenance and contradiction sufficiency are separate:
// a dated, attributed email can anchor what was said without supplying the
// counter-statement a two-statement contradiction requires.
function voB9EvaluationSide(side) {
  if (!side || typeof side !== 'object') return null;
  return { quote: String(side.quote || ''), page: Math.max(0, parseInt(side.page, 10) || 0) };
}

function voB9FindingMatchesCandidate(finding, candidate) {
  if (!finding || !candidate || finding.type !== candidate.type) return false;
  var a = candidate.sourceA || { page: candidate.page, quote: candidate.quote };
  var page = Math.max(0, parseInt(a && a.page, 10) || 0);
  if (!page || voFindingPages(finding).indexOf(page) === -1) return false;
  var quote = String(a && a.quote || '').replace(/\s+/g, ' ').trim().toLowerCase();
  if (!quote) return true;
  var hay = (String(finding.evidence || '') + ' ' + String(finding.quote || '')).replace(/\s+/g, ' ').trim().toLowerCase();
  return hay.indexOf(quote) !== -1 || quote.indexOf(hay) !== -1 || !!finding.conduct_vs_pleading;
}

function voEvaluateB9Candidates(recommendations, context) {
  var recs = Array.isArray(recommendations) ? recommendations : [];
  var ctx = context || {};
  var engineFindings = Array.isArray(ctx.findings) ? ctx.findings : [];
  var blocks = Array.isArray(ctx.textBlocks) ? ctx.textBlocks : [];
  var outcomes = [], promotedFindings = [];
  var gatePassed = recs.filter(function (r) {
    return r && r.anchored === true && r.evidentiaryGatePassed === true && r.fromQuarantinedPage === false;
  });
  for (var i = 0; i < gatePassed.length; i++) {
    var rec = gatePassed[i];
    var base = {
      candidate_id: 'B9-' + String(i + 1).padStart(3, '0'),
      type: String(rec.type || ''),
      page: Math.max(0, parseInt(rec.page, 10) || 0),
      sourceA: voB9EvaluationSide(rec.sourceA || { quote: rec.quote, page: rec.page }),
      sourceB: voB9EvaluationSide(rec.sourceB),
      rule_package_candidate: {
        detector_id: 'B9_EVIDENTIARY_RECOMMENDATION', type: String(rec.type || ''),
        page_count: Math.max(0, parseInt(ctx.pageCount, 10) || 0),
        current_package_version: ctx.rulePackage && ctx.rulePackage.version ? String(ctx.rulePackage.version) : null,
        current_package_sha512: ctx.rulePackage && ctx.rulePackage.sha512 ? String(ctx.rulePackage.sha512) : null,
        publication_status: 'EXISTING_FEEDBACK_LOOP'
      }
    };
    if (!base.sourceB) {
      outcomes.push(Object.assign(base, {
        outcome: 'SINGLE_INSTANCE', reason_code: 'COUNTER_STATEMENT_MISSING',
        reason: 'The communication provenance anchors what was said, but the counter-statement required for this two-statement contradiction is absent.',
        verification: {
          thesis: 'PASS — the source statement is anchored.',
          antithesis: 'INSUFFICIENT — no counter-statement was supplied.',
          synthesis: 'FAIL — a two-statement contradiction cannot be stated.'
        }
      }));
      continue;
    }
    var match = null;
    for (var e = 0; e < engineFindings.length && !match; e++) {
      if (voB9FindingMatchesCandidate(engineFindings[e], rec)) match = engineFindings[e];
    }
    var detectorMatch = null;
    if (!match && rec.type === 'CT59' && blocks.length && DETECTORS && DETECTORS.D61_DETECT_CONDUCT_VS_PLEADING) {
      var ct59 = DETECTORS.D61_DETECT_CONDUCT_VS_PLEADING(blocks, ctx.conductLedger || null) || [];
      for (var d = 0; d < ct59.length && !detectorMatch; d++) {
        if (voB9FindingMatchesCandidate(ct59[d], rec)) detectorMatch = ct59[d];
      }
    }
    if (match || detectorMatch) {
      var promoted = detectorMatch ? Object.assign({}, detectorMatch) : match;
      if (detectorMatch) {
        promoted.source = 'engine';
        promoted.b9Promotion = { candidate_id: base.candidate_id, recommendation_type: rec.type };
        promotedFindings.push(promoted);
      }
      outcomes.push(Object.assign(base, {
        outcome: 'PROMOTED', reason_code: 'DETERMINISTIC_DETECTOR_CONFIRMED',
        reason: 'The deterministic ' + rec.type + ' detector confirmed the candidate from the full sealed record. The finding is engine output; B9 supplied the review lead.',
        verification: {
          thesis: 'PASS — both source statements are anchored.',
          antithesis: 'PASS — the full-record context did not resolve the contradiction.',
          synthesis: 'PASS — the deterministic detector reproduced the finding.'
        }
      }));
      continue;
    }
    var claimRejection = rec.type === 'CT59' && /\breject\s+your\s+claim\b|\bwill\s+not\s+be\s+paying\b/i.test(String(rec.quote || ''));
    outcomes.push(Object.assign(base, {
      outcome: 'DECLINED',
      reason_code: claimRejection ? 'CONTEXT_SUBJECT_MISMATCH' : 'DETERMINISTIC_DETECTOR_DID_NOT_CONFIRM',
      reason: claimRejection
        ? 'The quoted words reject a civil compensation claim and future payment; they do not deny that an invoice, order or shipment occurred. CT59 requires a negative-existence pleading about past payment performance and sustained completed-payment conduct for the same subject. The quoted conduct does not resolve that different legal claim.'
        : (rec.type === 'CT59'
          ? 'The deterministic CT59 detector did not confirm a denial of past payment performance supported by six or more completed-payment events, or a 24-month payment span, for the same subject.'
          : 'The full deterministic engine run contains no matching ' + rec.type + ' finding. B9 rationale is not substituted for detector evidence and full-record context.'),
      verification: {
        thesis: 'PASS — the source statements are anchored.',
        antithesis: claimRejection ? 'FAIL — the denial and the cited conduct concern different propositions.' : 'INSUFFICIENT — the deterministic detector did not establish the required proposition and context.',
        synthesis: 'FAIL — the record does not support stating this candidate as an engine finding.'
      }
    }));
  }
  return { outcomes: outcomes, promotedFindings: promotedFindings };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    generateSummary: generateSummary, voEditDistance: voEditDistance, voWellFormedness: voWellFormedness,
    voStripSealFurniture: voStripSealFurniture, voStripSealFurnitureBlocks: voStripSealFurnitureBlocks, voCacheDocSegs: voCacheDocSegs,
    voSecondaryPages: voSecondaryPages, voSecondarySegments: voSecondarySegments, voIsVerumAnalysisPage: voIsVerumAnalysisPage, voMarkdownAnalysisPages: voMarkdownAnalysisPages, voFindingPages: voFindingPages, voCoveragePagesOf: voCoveragePagesOf, voAnchorEnrich: voAnchorEnrich, voTrimPersonName: voTrimPersonName, voSnapWindow: voSnapWindow, voSecondaryWhere: voSecondaryWhere, voIsSecondaryHead: voIsSecondaryHead, voIsSubmissionOnSealed: voIsSubmissionOnSealed, voSubmissionSpan: voSubmissionSpan, voFragmentCut: voFragmentCut, voDemoteSecondarySource: voDemoteSecondarySource, voImageOnlyCt26ToNotes: voImageOnlyCt26ToNotes, voSentenceAround: voSentenceAround, voDatedAfterReference: voDatedAfterReference, voIsStampContext: voIsStampContext,
    VO_ENGINE_VERSION: VO_ENGINE_VERSION,
    CONTRADICTION_TYPES: CONTRADICTION_TYPES,
    DETECTORS: DETECTORS,
    SERIAL_PATTERNS: SERIAL_PATTERNS,
    runForensicEngine: runForensicEngine,
    detectSerialPatterns: detectSerialPatterns,
    voDetectDocuments: voDetectDocuments,
    voDocKeyOf: voDocKeyOf,
    voDetectSwornPages: voDetectSwornPages,
    voBackfillPageAnchors: voBackfillPageAnchors,
    voPageForEvidence: voPageForEvidence,
    voPagesForEvidence: voPagesForEvidence,
    voDigitalForensicsScan: voDigitalForensicsScan,
    voExcludeTemplatePages: voExcludeTemplatePages,
    voExcludeSecondaryReportPages: voExcludeSecondaryReportPages,
    voHasAnalysisFindingTable: voHasAnalysisFindingTable,
    voIsSecondaryReportPage: voIsSecondaryReportPage,
    voIsPlatformOutputPage: voIsPlatformOutputPage,
    _voParseToUnicode: _voParseToUnicode,
    voNoteAiCompiledSummary: voNoteAiCompiledSummary,
    _voDecodeHexString: _voDecodeHexString,
    _voMapLiteral: _voMapLiteral,
    _voCmapCodeBytes: _voCmapCodeBytes,
    extractPageText: extractPageText,
    voEnforceAnchorRule: voEnforceAnchorRule,
    voContentMass: voContentMass,
    VO_NEAR_EMPTY_CHARS: VO_NEAR_EMPTY_CHARS,
    voCtById: voCtById,
    voCropHidesContent: voCropHidesContent,
    voExtractCitations: voExtractCitations,
    voExtractParties: voExtractParties,
    voExtractPersonsFromContext: voExtractPersonsFromContext,
    voLooksLikePerson: voLooksLikePerson,
    voCleanPersonName: voCleanPersonName,
    voBuildNameRoster: voBuildNameRoster,
    voExtractDates: voExtractDates,
    voStripEmailTransport: voStripEmailTransport,
    voContentMass: voContentMass,
    VO_TRANSPORT_HEADER_RE: VO_TRANSPORT_HEADER_RE,
    VO_TRANSPORT_FURNITURE_RE: VO_TRANSPORT_FURNITURE_RE,
    VO_COORDINATION_MIN_MASS: VO_COORDINATION_MIN_MASS,
    voCoordinationDraftingWords: voCoordinationDraftingWords,
    VO_COORDINATION_MIN_DRAFTING_WORDS: VO_COORDINATION_MIN_DRAFTING_WORDS,
    VO_CT06_CONTAINER_HEAD: VO_CT06_CONTAINER_HEAD,
    voExtractQuotes: voExtractQuotes,
    voParsePages: voParsePages,
    voDateSortKey: voDateSortKey,
    voExtractConductLedger: voExtractConductLedger,
    voEvaluateB9Candidates: voEvaluateB9Candidates,
    voPdfRevisions: voPdfRevisions,
    voCoveredTextScan: voCoveredTextScan,
    voSplitSentences: voSplitSentences,
    VO_AI_READ_STATE: VO_AI_READ_STATE,
    voConfirmAiStatements: voConfirmAiStatements,
    voConfirmAiPairs: voConfirmAiPairs,
    voCaseRegister: voCaseRegister,
    voApplyCaseReview: voApplyCaseReview,
    voCitationsOn: voCitationsOn,
    voClassifyClauses: voClassifyClauses,
    voApplyAntithesis: voApplyAntithesis,
    voApplyAgreement: voApplyAgreement, voAgreementComplete: voAgreementComplete, voRepeatedPages: voRepeatedPages,
    voConfirmReferences: voConfirmReferences, voApplyReferences: voApplyReferences, voPageOpenings: voPageOpenings,
    voCoveredTextNotes: voCoveredTextNotes,
    voFontSubsetGroups: voFontSubsetGroups,
    voFontSubsetNotes: voFontSubsetNotes,
    voBuildExtractionGaps: voBuildExtractionGaps,
    voEvidencePictures: voEvidencePictures,
    voAmbiguousDateGaps: voAmbiguousDateGaps,
    VO_EXTRACTION_GAP_KINDS: VO_EXTRACTION_GAP_KINDS,
    voParseAmountSa: voParseAmountSa,
    voConductSpanMonths: voConductSpanMonths,
    voStatement: voStatement,
    voAnchorEnrich: voAnchorEnrich,
    voClassifyFinding: voClassifyFinding,
    voApplyFindingClasses: voApplyFindingClasses,
    voCalibrateFindingSeverity: voCalibrateFindingSeverity,
    VO_FINDING_CLASS: VO_FINDING_CLASS,
    voExtractClauseRefs: voExtractClauseRefs,
    voClauseContextOf: voClauseContextOf,
    voBuildTimeline: voBuildTimeline,
    voClassifyPage: voClassifyPage,
    voExtractPageFacts: voExtractPageFacts,
    voBuildFactIndex: voBuildFactIndex,
    voFactRows: voFactRows,
    voCrossDocConflicts: voCrossDocConflicts,
    voSameParty: voSameParty,
    voNegatedBefore: voNegatedBefore,
    voTransferDate: voTransferDate,
    voBuildPersonIndex: voBuildPersonIndex,
    VO_RULES_PUBLIC_KEY_ID: VO_RULES_PUBLIC_KEY_ID,
    VO_RULES_ALGORITHM: VO_RULES_ALGORITHM,
    VO_RULES_PUBLIC_KEY_DER_B64: VO_RULES_PUBLIC_KEY_DER_B64,
    VO_PACKAGE_RULE_CONFIDENCE: VO_PACKAGE_RULE_CONFIDENCE,
    VO_PACKAGE_RULE_MAX_SEVERITY: VO_PACKAGE_RULE_MAX_SEVERITY,
    VO_ENGINE_OWN_RULE_GROUPS: VO_ENGINE_OWN_RULE_GROUPS,
    VO_ENGINE_OWN_MARKERS: VO_ENGINE_OWN_MARKERS,
    VO_PACKAGE_GROUP_WINDOW_PAGES: VO_PACKAGE_GROUP_WINDOW_PAGES,
    voCanonicalJson: voCanonicalJson,
    voSemverNewer: voSemverNewer,
    voRulePackageShape: voRulePackageShape,
    voVerifyRulePackage: voVerifyRulePackage,
    voCompileRulePackage: voCompileRulePackage,
    voRunPackageRules: voRunPackageRules,
    voPackageEvidenceBlocks: voPackageEvidenceBlocks,
    voRulePagesOf: voRulePagesOf,
    _voGlyphTokens: _voGlyphTokens,
    voLooksGarbled: voLooksGarbled,
    voCaptureOcrTokenIsDebris: voCaptureOcrTokenIsDebris,
    voDetectCaptureOcrPages: voDetectCaptureOcrPages,
    voCt06Tokens: voCt06Tokens,
    voCt06Overlap: voCt06Overlap,
    voCt06HeadNoun: voCt06HeadNoun,
    voIsFooterOnlyPage: voIsFooterOnlyPage,
    voExcludeFooterOnlyPages: voExcludeFooterOnlyPages,
    voCapOcrFormatFindings: voCapOcrFormatFindings,
    _voMergeGlyphRuns: _voMergeGlyphRuns,
    voDetectSelectiveQuotations: voDetectSelectiveQuotations,
    voAnalyseBundleSealIntegrity: voAnalyseBundleSealIntegrity,
    voSealRuns: voSealRuns, voWeekdayMismatches: voWeekdayMismatches, voChatExportSigns: voChatExportSigns, voFileSeal: voFileSeal, voFileStreams: voFileStreams, voRecordIntegrity: voRecordIntegrity,
    voAnalyseTemporalNormalisation: voAnalyseTemporalNormalisation,
    VO_SELECTIVE_QUOTATION_NOTE: VO_SELECTIVE_QUOTATION_NOTE,
    VO_BUNDLE_SEAL_INTEGRITY_NOTE: VO_BUNDLE_SEAL_INTEGRITY_NOTE,
    VO_TEMPORAL_NORMALISATION_NOTE: VO_TEMPORAL_NORMALISATION_NOTE
  };
}
