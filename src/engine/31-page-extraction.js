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

