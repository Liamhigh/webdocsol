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
      if (u.bytes) { try { r.hidden += voCoveredTextScan(new TextDecoder('utf-8', { fatal: false }).decode(u.bytes)).hiddenChars; } catch (e) { /* unreadable form: nothing counted */ } }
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

