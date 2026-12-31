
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
