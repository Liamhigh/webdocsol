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
