// Privacy-safe contradiction learning (21 December 2026). The founder: when people
// verify, the workers "mustn't take data, but they must just update contradictions".
//
//   1. sanitizeLearningPattern(): a strict ALLOW-LIST. A feedback pattern survives only
//      if its detectorId AND its type are codes the engine or the pages emit (CT01-CT62,
//      SP01-SP17, fixed markers) or one of ten generic labels. Free text, names, quotes,
//      amounts, dates and file names are dropped and never stored; only their NUMBER is.
//      The trainer (aggregateFeedback) reads old buckets through the same list.
//   2. refreshSharedPack(): once a week, the counts per (signal, pattern type) become a
//      new version, b9share:pack:vNNNNNN, when they changed. b9share:latest names the
//      newest one. A public request never writes a pack.
//   3. GET /api/v1/rules/contradiction-learning serves the newest pack, or ?version=N.
//
// Groundwork: nothing reads the pack yet. The engine's rules come from the signed rule
// package only. The counts are what browsers reported, not checked observations.

export const SHARE_SCHEMA = "vo-b9-shared-rules/1";
export const SHARE_PACK_PREFIX = "b9share:pack:v";
export const SHARE_LATEST_KEY = "b9share:latest";

// ---- Allow-lists -----------------------------------------------------------

// Contradiction / finding taxonomy codes CT01-CT62.
const CT_CODES = Array.from({ length: 62 }, (_, i) => "CT" + String(i + 1).padStart(2, "0"));

// Serial-pattern names emitted by the website engine (SERIAL_PATTERNS keys).
export const SERIAL_NAMES = [
  "SP01_ADVANCE_FEE_FRAUD", "SP02_GHOST_EMPLOYEE_SCHEME", "SP03_SHELL_COMPANY_FRAUD",
  "SP04_INVOICE_FRAUD", "SP05_VAT_CAROUSEL", "SP06_DOCUMENT_FORGERY_CHAIN",
  "SP07_IDENTITY_THEFT_CHAIN", "SP08_BRIBERY_SCHEME", "SP09_LOAN_FRAUD",
  "SP10_INSURANCE_FRAUD", "SP11_TENDER_MANIPULATION", "SP12_MONEY_LAUNDERING",
  "SP13_DIGITAL_SIGNATURE_FRAUD", "SP14_CONTRACT_FRUAD", "SP15_WITNESS_TAMPERING",
  "SP16_PERJURY_CHAIN", "SP17_SYSTEMIC_FRAUD"
];
const SERIAL_CODES = Array.from({ length: 17 }, (_, i) => "SP" + String(i + 1).padStart(2, "0"));

const MARKERS = [
  "SERIAL", "CLEAN_SCAN", "UNKNOWN", "UNDETERMINED", "DATE", "SEAL", "FONT_SUBSET",
  "COVERED_TEXT", "TRUETYPE", "VERIFICATION_OUTCOME", "OTS_ANCHOR", "SEAL_FORMAT"
];

// detectorId values the pages send.
const DETECTOR_IDS = new Set([
  ...CT_CODES, ...SERIAL_CODES, ...SERIAL_NAMES, ...MARKERS,
  "AI_IDENTIFIED", "AI_IDENTIFIED_UNANCHORED", "AI_REVIEW_UNSUPPORTED",
  "B9_EVIDENTIARY_RECOMMENDATION", "B9_RECOMMENDATION", "DXX_SIGNED_RULE_PACKAGE",
  "VERIFY_GENUINE", "VERIFY_TAMPERED", "VERIFY_FORMAT_ONLY", "VERIFY_ERROR",
  "OTS_ANCHOR_CONFIRMED", "OTS_ANCHOR_PENDING", "OTS_ANCHOR_OFFLINE",
  ...["ANCHOR_CERT", "SEAL_CERT", "VO_SEAL2", "VO_OTS", "VO_SEAL", "LEGACY"].map((f) => "SEAL_FORMAT_" + f)
]);
// A hit from a signed rule package names its rule id (FK01, BM03, ...), never content.
const SIGNED_RULE_RE = /^SIGNED_RULE_(?:FK|BM|CT|SP|CC)\d{1,4}$/;
const SEAL_FORMAT_RE = /^SEAL_FORMAT_(?:VO_SEAL\d?|SEAL_CERT|ANCHOR_CERT|VO_OTS)$/;

// Fixed list of GENERIC tactic labels an AI candidate may carry. Only these
// exact labels (case-insensitive, whole value) are kept; any other free label
// is dropped and counted, because a free label can carry a name or content.
export const TACTIC_LABELS = [
  "INVOICE_SPLITTING", "UNDISCLOSED_RELATED_PARTY", "BACKDATING", "TRUNCATED_CLAUSE",
  "DATE_CONFLICT", "AMOUNT_MISMATCH", "NEGATION", "ROUND_TRIPPING",
  "DUPLICATE_PAYMENT", "SIGNATURE_MISMATCH"
];
const TACTICS = new Set(TACTIC_LABELS);

// type values the pages send.
const TYPES = new Set([
  ...CT_CODES, ...SERIAL_CODES, ...SERIAL_NAMES, ...MARKERS, ...TACTIC_LABELS
]);

// Structural feature of the statement-level types, from their taxonomy names.
const CT_FEATURE = {
  CT01: "statement-pair", CT02: "amount", CT03: "date", CT04: "sequence",
  CT05: "causation", CT06: "logic", CT07: "scope", CT08: "definition"
};

// Structural feature each generic tactic label concerns.
const TACTIC_FEATURE = {
  INVOICE_SPLITTING: "amount", UNDISCLOSED_RELATED_PARTY: "identity", BACKDATING: "date",
  TRUNCATED_CLAUSE: "selective-quotation", DATE_CONFLICT: "date", AMOUNT_MISMATCH: "amount",
  NEGATION: "negation", ROUND_TRIPPING: "sequence", DUPLICATE_PAYMENT: "amount",
  SIGNATURE_MISMATCH: "signature"
};

function norm(v) {
  return typeof v === "string" ? v.trim().toUpperCase() : null;
}

export function allowedDetectorId(v) {
  const d = norm(v);
  if (d === null || d.length > 64) return null;
  if (DETECTOR_IDS.has(d) || SIGNED_RULE_RE.test(d) || SEAL_FORMAT_RE.test(d)) return d;
  return null;
}

export function allowedType(v) {
  const t = norm(v);
  if (t === null || t.length > 64) return null;
  return TYPES.has(t) ? t : null;
}

export function pageCountClass(n) {
  const p = Number(n);
  if (!Number.isInteger(p) || p <= 0) return "unknown";
  if (p <= 5) return "1-5";
  if (p <= 20) return "6-20";
  if (p <= 50) return "21-50";
  if (p <= 200) return "51-200";
  return "201+";
}

/**
 * Strict allow-list sanitiser for one feedback pattern.
 * Returns { kept: {detectorId, type, severity, pageCount} } or { kept: null }.
 * The rejected input is never copied into the result.
 */
export function sanitizeLearningPattern(p) {
  if (!p || typeof p !== "object" || Array.isArray(p)) return { kept: null };
  const detectorId = allowedDetectorId(p.detectorId);
  const type = allowedType(p.type);
  const sev = Number(p.severity);
  if (!detectorId || !type) return { kept: null };
  if (!Number.isInteger(sev) || sev < 1 || sev > 5) return { kept: null };
  const pc = Number.isInteger(p.pageCount) && p.pageCount >= 0 ? p.pageCount : 0;
  return { kept: { detectorId, type, severity: sev, pageCount: pc } };
}

export function sanitizeLearningPatterns(list) {
  const kept = [];
  let dropped = 0;
  for (const p of Array.isArray(list) ? list : []) {
    const r = sanitizeLearningPattern(p);
    if (r.kept) kept.push(r.kept);
    else dropped++;
  }
  return { kept, dropped };
}

// Which learning signal a detectorId represents.
export function signalOf(detectorId) {
  const d = String(detectorId || "");
  if (d === "AI_IDENTIFIED" || d === "AI_IDENTIFIED_UNANCHORED") return "ai-found";
  if (d === "B9_EVIDENTIARY_RECOMMENDATION" || d === "B9_RECOMMENDATION") return "b9-recommended";
  if (d === "AI_REVIEW_UNSUPPORTED") return "ai-doubted-engine-finding";
  if (/^VERIFY_/.test(d) || /^OTS_ANCHOR_/.test(d) || /^SEAL_FORMAT_/.test(d)) return "verification-outcome";
  if (d === "CLEAN_SCAN") return "clean-scan";
  return "engine-found";
}

export function featureOf(type) {
  const t = String(type || "");
  if (CT_FEATURE[t]) return CT_FEATURE[t];
  if (TACTICS.has(t)) return TACTIC_FEATURE[t] || "tactic";
  if (/^CT\d{2}$/.test(t)) return "contradiction-taxonomy";
  if (/^SP\d{2}/.test(t) || t === "SERIAL") return "serial-pattern";
  return "marker";
}

// Which list a pattern type comes from: only CT codes are contradiction types.
export function taxonomyOf(type) {
  if (/^CT\d{2}$/.test(type)) return "CT";
  if (/^SP\d{2}/.test(type)) return "SP";
  return TACTICS.has(type) ? "LABEL" : "MARKER";
}

/**
 * Build the pack body from feedback day buckets. Every stored pattern is
 * sanitised again on read: buckets written before 24 December 2026 can hold
 * free labels.
 */
export function buildSharedRules(bucketsByDay) {
  const agg = new Map();
  let dropped = 0;
  const days = Object.keys(bucketsByDay || {}).sort();
  for (const day of days) {
    const bucket = bucketsByDay[day];
    if (!Array.isArray(bucket)) continue;
    for (const rec of bucket) {
      // Patterns dropped at intake are counted, never described.
      if (rec && Number.isInteger(rec.dropped)) dropped += rec.dropped;
      const pats = rec && Array.isArray(rec.patterns) ? rec.patterns : [];
      for (const p of pats) {
        const s = sanitizeLearningPattern(p);
        if (!s.kept) { dropped++; continue; }
        const signal = signalOf(s.kept.detectorId);
        const key = signal + "|" + s.kept.type;
        const e = agg.get(key) || { signal, patternType: s.kept.type, feature: featureOf(s.kept.type), count: 0, severitySum: 0, days: new Set(), pageCountClasses: {} };
        e.count++;
        e.severitySum += s.kept.severity;
        e.days.add(day);
        const c = pageCountClass(s.kept.pageCount);
        e.pageCountClasses[c] = (e.pageCountClasses[c] || 0) + 1;
        agg.set(key, e);
      }
    }
  }
  const rules = [...agg.values()]
    .sort((a, b) => b.count - a.count || a.signal.localeCompare(b.signal) || a.patternType.localeCompare(b.patternType))
    .map((e, i) => ({
      id: "WS-" + String(i + 1).padStart(3, "0"),
      signal: e.signal,
      patternType: e.patternType,
      taxonomy: taxonomyOf(e.patternType),
      feature: e.feature,
      count: e.count,
      days: e.days.size,
      avgSeverity: Math.round((e.severitySum / e.count) * 100) / 100,
      pageCountClasses: e.pageCountClasses
    }));
  return { rules, droppedUnlisted: dropped, daysCovered: days.length };
}

const packKey = (v) => SHARE_PACK_PREFIX + String(v).padStart(6, "0");

const readPack = async (kv, v) => {
  const raw = await kv.get(packKey(v));
  return raw ? JSON.parse(raw) : null;
};
const latestVersion = async (kv) => Number(await kv.get(SHARE_LATEST_KEY)) || 0;

// The newest pack. KV is eventually consistent, so the pointer can arrive before
// the pack it names: the version before it is served until then.
export async function readLatestSharedPack(kv) {
  const latest = await latestVersion(kv);
  return latest ? await readPack(kv, latest) || (latest > 1 ? await readPack(kv, latest - 1) : null) : null;
}

// Every stored day. A bucket that cannot be read stops the refresh: a pack that
// silently leaves out a day would understate its counts.
async function readFeedbackDays(kv) {
  const out = [];
  let cursor;
  do {
    const listed = await kv.list(cursor ? { prefix: "feedback:", cursor } : { prefix: "feedback:" });
    for (const k of listed.keys || []) {
      const raw = await kv.get(k.name);
      if (raw) out.push({ key: k.name, day: k.name.slice("feedback:".length), expiration: k.expiration, bucket: JSON.parse(raw) });
    }
    cursor = listed.list_complete === false ? listed.cursor : null;
  } while (cursor);
  return out;
}

// Labels stored before the allow-list are removed from the bucket itself, which
// keeps its own expiry date. Today's bucket is still being written, so it waits.
async function cleanOldBuckets(kv, days, today) {
  for (const d of days) {
    if (d.day >= today || !d.expiration || !Array.isArray(d.bucket)) continue;
    let changed = false;
    const clean = d.bucket.map((rec) => {
      const s = sanitizeLearningPatterns(rec && rec.patterns);
      if (!s.dropped) return rec;
      changed = true;
      return { received_at: rec.received_at, count: s.kept.length, patterns: s.kept, dropped: s.dropped + (Number.isInteger(rec.dropped) ? rec.dropped : 0) };
    });
    if (changed) await kv.put(d.key, JSON.stringify(clean), { expiration: d.expiration });
  }
}

/**
 * The weekly run: recompute the counts and, if they differ from the newest
 * version, write a NEW version, then the pointer. A pack whose pointer was never
 * written was never served, so the next run writes over it.
 */
export async function refreshSharedPack(kv, now = () => new Date()) {
  const days = await readFeedbackDays(kv);
  const body = buildSharedRules(Object.fromEntries(days.map((d) => [d.day, d.bucket])));
  await cleanOldBuckets(kv, days, now().toISOString().slice(0, 10));
  const latest = await latestVersion(kv);
  const prev = latest ? await readPack(kv, latest) : null;
  if (prev && JSON.stringify([prev.rules, prev.droppedUnlisted]) === JSON.stringify([body.rules, body.droppedUnlisted])) return { written: null, version: latest };
  const v = latest + 1;
  await kv.put(packKey(v), JSON.stringify({
    schema: SHARE_SCHEMA,
    version: v,
    parent: latest || null,
    createdAt: now().toISOString(),
    privacy: "Pattern types and counts only. No document text, quotes, names, amounts, dates, page content, files or identifiers.",
    use: "Counts reported by browsers, not checked. Never an AI prompt. Never a finding by itself.",
    daysCovered: body.daysCovered,
    droppedUnlisted: body.droppedUnlisted,
    rules: body.rules
  }));
  await kv.put(SHARE_LATEST_KEY, String(v));
  return { written: packKey(v), version: v };
}

// null: no published version has that number.
export async function handleSharedPackGet(kv, url) {
  const asked = url && url.searchParams ? url.searchParams.get("version") : null;
  if (asked !== null) {
    const want = Number(asked);
    return Number.isInteger(want) && want > 0 && want <= await latestVersion(kv) ? readPack(kv, want) : null;
  }
  return await readLatestSharedPack(kv) || { schema: SHARE_SCHEMA, version: 0, parent: null, rules: [], droppedUnlisted: 0, daysCovered: 0 };
}
