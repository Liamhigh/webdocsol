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
// it: the hash stands in the file, so it is set back to zeros before hashing.
// A bundle made by merging sealed files can inherit the seal of one of them.
async function voFileSeal(pdfBytes, subject) {
  var m = /^VO-SEAL2\|([0-9a-f]{128})\|(VO-[0-9A-F]{6,})/i.exec(String(subject || ''));
  if (!m || !pdfBytes || !pdfBytes.length) return null;
  var claimed = m[1].toLowerCase(), out = { sealId: m[2].toUpperCase(), state: 'NOT_CHECKED' };
  function hex16(s) { var h = ''; for (var i = 0; i < s.length; i++) h += ('000' + s.charCodeAt(i).toString(16)).slice(-4); return h.toUpperCase(); }
  var needle = hex16('VO-SEAL2|' + m[1]), bytes = new Uint8Array(pdfBytes), hits = [];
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

// rawPages still carry the seal footers; cleanPages are the record the engine read.
async function voRecordIntegrity(rawPages, cleanPages, pdfBytes, subject) {
  var chat = voChatExportSigns(cleanPages);
  return { sealRuns: voSealRuns(rawPages), fileSeal: await voFileSeal(pdfBytes, subject), pagesTotal: (rawPages || []).length,
    weekdays: voWeekdayMismatches(cleanPages), doubledStamps: chat.doubledStamps, media: chat.media };
}

