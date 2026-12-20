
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
