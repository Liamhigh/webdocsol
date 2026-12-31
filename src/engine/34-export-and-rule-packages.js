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
