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
