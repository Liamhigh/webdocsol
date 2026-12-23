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
    if (ch === '\u00ad' || ch === '\u200b' || ch === '\ufeff') continue;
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
// The quote on one page: { quote, context, fragment } in the source's own
// characters, { cut: true } when it matches only part of a word or a figure
// ("R100" inside "R100,000"), or null.
function voAiLocateOn(folded, needle) {
  var hay = folded.text, from = 0, cut = false, i;
  while (needle && (i = hay.indexOf(needle, from)) >= 0) {
    from = i + 1;
    var j = i + needle.length, before = hay.slice(Math.max(0, i - 2), i), after = hay.slice(j, j + 5);
    var first = needle[0], last = needle[needle.length - 1];
    if ((/[A-Za-z0-9]/.test(first) && /[A-Za-z0-9]$/.test(before)) ||
        (/[A-Za-z0-9]/.test(last) && /^[A-Za-z0-9]/.test(after)) ||
        (/\d/.test(first) && /\d[.,]$/.test(before)) ||
        (/\d/.test(last) && (/^[.,]\d/.test(after) || /^ \d{3}(?!\d)/.test(after)))) { cut = true; continue; }
    var a = folded.at[i], b = folded.end[j - 1];
    var lead = hay.slice(0, i).replace(/\s+$/, '');
    return {
      quote: folded.source.slice(a, b).replace(/\s+/g, ' ').trim(),
      fragment: /[A-Za-z0-9,;]$/.test(lead),
      before: folded.source.slice(folded.at[Math.max(0, i - VO_AI_CONTEXT_CHARS)], a),
      context: folded.source.slice(folded.at[Math.max(0, i - VO_AI_CONTEXT_CHARS)], folded.end[Math.min(hay.length, j + VO_AI_CONTEXT_CHARS) - 1]).replace(/\s+/g, ' ').trim()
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
// R-001, RC-01: padded for reading, never cut, so no two entries share an id.
function voAiId(prefix, n, width) {
  var s = String(n);
  while (s.length < width) s = '0' + s;
  return prefix + s;
}

// What the AI says about the source of a passage: sender, recipient, date,
// subject, type, author, clause. A field is kept only when the page carries the
// words; one it does not carry is named in `notFound`, never filled in.
var VO_AI_DOC_FIELDS = ['type', 'author', 'sender', 'recipient', 'date', 'subject', 'clause'];
function voAiDocumentOn(raw, pageText) {
  var d = raw && typeof raw === 'object' ? raw : {}, page = voAiFold(String(pageText || '').toLowerCase()), out = {}, notFound = [];
  VO_AI_DOC_FIELDS.forEach(function (k) {
    var v = voAiClean(d[k], 160);
    if (!v) return;
    var hit = voAiLocateOn(page, voAiFold(v).text.trim().toLowerCase());
    if (hit && !hit.cut) out[k] = v; else notFound.push(k);
  });
  return { fields: out, notFound: notFound };
}
// The date of the event: the page's own words, whether they stand inside the
// quotation, and whether day and month could be read either way.
function voAiDateOn(raw, quote, pageText) {
  var v = voAiClean(raw, 40), key = v ? voDateSortKey(v) : null, m;
  var on = function (text) { var h = voAiLocateOn(voAiFold(String(text).toLowerCase()), voAiFold(v).text.trim().toLowerCase()); return !!h && !h.cut; };
  if (!key || !on(pageText)) return { date: '', dateKey: null, dateInQuote: false, dateAmbiguous: false };
  m = /^(\d{1,2})[\/.\-](\d{1,2})[\/.\-]\d{2,4}$/.exec(v);
  return { date: v, dateKey: key, dateInQuote: on(quote), dateAmbiguous: !!m && +m[1] <= 12 && +m[2] <= 12 && +m[1] !== +m[2] };
}

// Gate (a) for the AI's statements. proposals: [{ quote, page, speaker, reading }].
// opts: { excludedPages, ocrPages }. Returns { statements, rejected, duplicates }.
function voConfirmAiStatements(proposals, pageTexts, opts) {
  opts = opts || {};
  var pages = Array.isArray(pageTexts) ? pageTexts : [], excluded = opts.excludedPages || [], ocr = opts.ocrPages || [];
  var folded = pages.map(voAiFold);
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
    for (i = 0; i < order.length && !hit; i++) {
      var r = voAiLocateOn(folded[order[i] - 1], needle);
      if (!r) continue;
      if (r.cut) { cut = true; continue; }
      if (excluded.indexOf(order[i]) >= 0) { onExcluded = true; continue; }
      hit = r; page = order[i];
    }
    if (!hit) return reject(onExcluded ? 'the quotation stands only on a page excluded from the evidence (an earlier analysis, a template or a seal page)'
      : cut ? 'the quotation matches only part of a word or a figure in the sealed text'
      : 'the quotation is not in the sealed bundle');
    var key = page + '|' + needle;
    if (seen[key]) { out.duplicates++; return; }
    seen[key] = true;
    var speaker = voAiClean(p.speaker, 80);
    var speakerAt = speaker ? voAiLocateOn(voAiFold(hit.context.toLowerCase()), voAiFold(speaker).text.toLowerCase()) : null;
    var named = !!speakerAt && !speakerAt.cut, labelled = named && voAiSpeakerLabelled(speaker, hit.before, hit.quote);
    var reading = voAiReading(p.reading, [pages[page - 1]], [page]);
    var src = voAiDocumentOn(p.document, pages[page - 1]), when = voAiDateOn(p.date, hit.quote, pages[page - 1]);
    out.statements.push({
      document: src.fields, documentNotFound: src.notFound, background: p.background === true,
      date: when.date, dateKey: when.dateKey, dateInQuote: when.dateInQuote, dateAmbiguous: when.dateAmbiguous,
      quote: hit.quote, page: page, context: hit.context, fragment: hit.fragment,
      pageCorrectedFrom: claimed !== page ? (claimed > 0 ? claimed : null) : undefined,
      speaker: labelled ? speaker : '', speakerUnconfirmed: named && !labelled ? speaker : '', speakerRejected: speaker && !named ? speaker : '',
      reading: reading.text, readingWithheld: reading.withheld, readingProposed: reading.proposed || '',
      integritySignal: reading.signal, contextLimited: ocr.indexOf(page) >= 0 || /^\s*\[OCR\]/.test(pages[page - 1]),
      state: VO_AI_READ_STATE
    });
  });
  out.statements.sort(function (a, b) { return a.page - b.page || (a.quote < b.quote ? -1 : a.quote > b.quote ? 1 : 0); });
  out.statements.forEach(function (s, n) { s.id = voAiId('R-', n + 1, 3); });
  return out;
}

// The AI's contradictions: pairs of statements the engine has already located.
// pairs: [{ a, b, reading }] by statement id. The engine checks that both sides
// are confirmed, different and on different pages. It does not judge the pairing.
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
    if (fa.indexOf(fb) >= 0 || fb.indexOf(fa) >= 0) return reject('the two sides are the same passage');
    if (a.page === b.page) return reject('both sides stand on the same page (p. ' + a.page + ')');
    var key = a.id + '|' + b.id;
    if (seen[key]) { out.duplicates++; return; }
    seen[key] = true;
    var reading = voAiReading(p.reading, [pageTexts[a.page - 1], pageTexts[b.page - 1]], [a.page, b.page]);
    // Why both cannot be true: the [D] test needs it, and it passes the same checks.
    var because = voAiReading(voAiClean(p.because, 400).replace(/^(?:these|both|the two)\b[^.]{0,40}?\bbecause\s+/i, ''), [pageTexts[a.page - 1], pageTexts[b.page - 1]], [a.page, b.page]);
    out.pairs.push({ because: because.text, becauseWithheld: because.withheld, a: a.id, b: b.id, pageA: a.page, pageB: b.page, reading: reading.text, readingWithheld: reading.withheld,
      readingProposed: reading.proposed || '', integritySignal: reading.signal || because.signal,
      contextLimited: a.contextLimited || b.contextLimited, antithesis: { outcome: 'NOT_RUN', text: '' }, state: VO_AI_READ_STATE });
  });
  out.pairs.forEach(function (p, n) { p.id = voAiId('RC-', n + 1, 2); });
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
    if (o === 'EXPLAINED' && !said.text) o = 'UNCLEAR';
    p.antithesis = { outcome: o, text: said.text, withheld: said.withheld, integritySignal: said.signal };
  });
  return pairs;
}
