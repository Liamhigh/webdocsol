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
        snippet = flat.slice(Math.max(0, rel - 100), rel + 100).trim();
        if (snippet.length > 200) snippet = snippet.slice(0, 197) + '...';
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

