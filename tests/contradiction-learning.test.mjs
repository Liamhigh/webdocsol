// Privacy-safe contradiction learning (21 December 2026, PR #455).
// Proves: identifying content sent in feedback is dropped and never stored, and never
// reaches the trainer; the shared pack holds pattern types, features and counts only;
// only the weekly run writes a pack; published versions are never overwritten.
// Run: node tests/contradiction-learning.test.mjs

import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const worker = (await import(path.join(__dirname, '..', 'worker', 'verum-rules.js'))).default;
const L = await import(path.join(__dirname, '..', 'worker', 'contradiction-learning.js'));

let pass = 0, fail = 0;
const ok = (c, n) => { if (c) pass++; else { fail++; console.log('  ✗ FAIL: ' + n); } };

function memKV(seed = {}) {
  const store = { ...seed };
  const writes = [];
  return {
    store, writes,
    get: async (k) => (k in store ? store[k] : null),
    put: async (k, v, opts) => { writes.push({ k, v, opts, existed: k in store }); store[k] = v; },
    list: async ({ prefix }) => ({ keys: Object.keys(store).filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true })
  };
}
const post = (kv, payload) => worker.fetch(new Request('https://verumglobal.foundation/api/v1/feedback/patterns', {
  method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload)
}), { RULES_KV: kv, ENVIRONMENT: 'test' }, {});
const get = (kv, q = '') => worker.fetch(new Request('https://verumglobal.foundation/api/v1/rules/contradiction-learning' + q), { RULES_KV: kv, ENVIRONMENT: 'test' }, {});

// Identifying strings that must never be stored anywhere.
const SECRETS = ['John Smith', 'JOHN_SMITH', 'Lappeman', 'R50,000', '50000', '15 March 2024', 'lappeman@example.com',
  'Payment was made', 'No payment was ever made', 'contract.pdf', 'VO-DC367373B79D', '-30.31', '0821234567', 'seal-', 'Greensky'];

// 1. Sanitiser unit behaviour
{
  ok(L.sanitizeLearningPattern({ detectorId: 'CT02', type: 'CT02', severity: 4, pageCount: 3 }).kept.detectorId === 'CT02', 'engine code kept');
  ok(L.sanitizeLearningPattern({ detectorId: 'AI_IDENTIFIED', type: 'CT01', severity: 2, pageCount: 3 }).kept.type === 'CT01', 'AI-identified CT code kept');
  ok(L.sanitizeLearningPattern({ detectorId: 'SERIAL', type: 'SP04_INVOICE_FRAUD', severity: 2, pageCount: 3 }).kept !== null, 'serial name kept');
  ok(L.sanitizeLearningPattern({ detectorId: 'SIGNED_RULE_FK13', type: 'CT01', severity: 2, pageCount: 3 }).kept !== null, 'signed rule id kept');
  for (const t of L.TACTIC_LABELS) ok(L.sanitizeLearningPattern({ detectorId: 'AI_IDENTIFIED', type: t, severity: 2, pageCount: 3 }).kept.type === t, 'generic tactic label kept: ' + t);
  ok(L.TACTIC_LABELS.length === 10, 'exactly the ten fixed tactic labels');
  ok(L.sanitizeLearningPattern({ detectorId: 'AI_IDENTIFIED', type: ' undisclosed_related_party ', severity: 2, pageCount: 3 }).kept.type === 'UNDISCLOSED_RELATED_PARTY', 'tactic label matches case-insensitively, stored upper-case');
  for (const t of ['UNDISCLOSED_RELATED_PARTY_JOHN_SMITH', 'BACKDATING BY LAPPEMAN', 'INVOICE_SPLITTINGS', 'JOHN_SMITH_BACKDATING', 'ROUND-TRIPPING'])
    ok(L.sanitizeLearningPattern({ detectorId: 'AI_IDENTIFIED', type: t, severity: 2, pageCount: 3 }).kept === null, 'near-match / extended label dropped (exact match only): ' + t);
  for (const bad of [
    { detectorId: 'CT02', type: 'John Smith paid R50,000', severity: 3, pageCount: 1 },
    { detectorId: 'AI_IDENTIFIED', type: 'JOHN_SMITH_DENIED', severity: 3, pageCount: 1 },
    { detectorId: 'LAPPEMAN', type: 'CT01', severity: 3, pageCount: 1 },
    { detectorId: 'CT02', type: 'PAYMENT_WAS_MADE_ON_15_MARCH_2024', severity: 3, pageCount: 1 },
    { detectorId: 'SIGNED_RULE_JOHN_SMITH', type: 'CT01', severity: 3, pageCount: 1 },
    { detectorId: 'CT02', type: 'lappeman@example.com', severity: 3, pageCount: 1 },
    { detectorId: 'CT02', type: 'contract.pdf', severity: 3, pageCount: 1 },
    { detectorId: 'CT99', type: 'CT99', severity: 3, pageCount: 1 }
  ]) ok(L.sanitizeLearningPattern(bad).kept === null, 'dropped: ' + JSON.stringify(bad));
}

// 2. End to end: mixed submission, only allow-listed patterns stored
{
  const kv = memKV();
  const r = await post(kv, { patterns: [
    { detectorId: 'CT03', type: 'CT03', severity: 5, pageCount: 42 },
    { detectorId: 'AI_IDENTIFIED', type: 'CT05', severity: 4, pageCount: 42 },
    { detectorId: 'VERIFY_GENUINE', type: 'VERIFICATION_OUTCOME', severity: 1, pageCount: 7 },
    { detectorId: 'AI_IDENTIFIED', type: 'JOHN_SMITH_DENIED_PAYMENT', severity: 4, pageCount: 42 },
    { detectorId: 'Lappeman R50,000', type: 'CT02', severity: 4, pageCount: 42 },
    { detectorId: 'CT01', type: 'Payment was made on 15 March 2024', severity: 4, pageCount: 42 },
    { detectorId: 'CT01', type: 'No payment was ever made', severity: 4, pageCount: 42 },
    { detectorId: 'contract.pdf', type: 'VO-DC367373B79D', severity: 4, pageCount: 42 },
    { detectorId: 'seal-Greensky', type: 'lappeman@example.com', severity: 4, pageCount: 42 }
  ] });
  const body = await r.json();
  ok(r.status === 200 && body.stored === 3 && body.dropped_unlisted === 6, 'stores 3 allow-listed, drops 6 (' + JSON.stringify(body) + ')');
  const all = JSON.stringify(kv.store);
  for (const s of SECRETS) ok(!all.toLowerCase().includes(s.toLowerCase()), 'KV holds no identifying string: ' + s);
  const day = Object.keys(kv.store).find((k) => k.startsWith('feedback:'));
  const rec = JSON.parse(kv.store[day])[0];
  ok(rec.dropped === 6 && rec.patterns.length === 3, 'day bucket keeps the dropped COUNT only');
  ok(Object.keys(rec).every((k) => ['received_at', 'count', 'patterns', 'dropped'].includes(k)), 'day bucket record has no extra fields');

  // shared pack: the weekly run writes it, a public request never does
  ok(!Object.keys(kv.store).some((k) => k.startsWith('b9share:')) && (await (await get(kv)).json()).pack.version === 0, 'a submission writes no pack');
  const weekly = async () => { const w = []; await worker.scheduled({}, { RULES_KV: kv }, { waitUntil: (p) => w.push(p) }); await Promise.all(w); };
  await weekly();
  const g = await get(kv);
  const gj = await g.json();
  ok(g.status === 200 && gj.pack.version === 1 && gj.pack.schema === 'vo-b9-shared-rules/1', 'shared pack v1 served');
  const rules = gj.pack.rules;
  ok(rules.length === 3, 'three abstract rules (' + rules.length + ')');
  ok(rules.some((x) => x.signal === 'ai-found' && x.patternType === 'CT05' && x.feature === 'causation' && x.taxonomy === 'CT' && x.count === 1), 'AI-found CT05 counted with its structural feature');
  ok(rules.every((x) => Object.keys(x).every((k) => ['id', 'signal', 'patternType', 'taxonomy', 'feature', 'count', 'days', 'avgSeverity', 'pageCountClasses'].includes(k))), 'rules carry only abstract fields');
  ok(gj.pack.droppedUnlisted === 6, 'pack reports dropped count');
  const served = JSON.stringify(gj);
  for (const s of SECRETS) ok(!served.toLowerCase().includes(s.toLowerCase()), 'shared pack serves no identifying string: ' + s);

  // 3. versioning: same counts -> no new version; changed -> a new one; published ones stay
  await weekly();
  ok(kv.store['b9share:latest'] === '1', 'the same counts make no new version');
  await post(kv, { patterns: [{ detectorId: 'ZZZ_NEW', type: 'NOT_A_CODE', severity: 1, pageCount: 1 }] });
  await weekly();
  await post(kv, { patterns: [{ detectorId: 'CT03', type: 'CT03', severity: 5, pageCount: 42 }] });
  kv.store['b9share:pack:v000003'] = '{"version":3,"orphan":true}'; // a pack whose pointer was never written
  ok((await get(kv, '?version=3')).status === 404, 'a pack that was never published is not served');
  await weekly();
  ok(kv.store['b9share:latest'] === '3', 'changed counts -> v2, then v3 (' + kv.store['b9share:latest'] + ')');
  const v1 = await (await get(kv, '?version=1')).json(), v3 = await (await get(kv, '?version=3')).json();
  ok(v1.pack.version === 1 && v1.pack.rules.find((x) => x.patternType === 'CT03').count === 1, 'v1 still readable and unchanged');
  ok(v3.pack.parent === 2 && v3.pack.rules.find((x) => x.patternType === 'CT03').count === 2, 'v3 names its parent and counts both reports');
  ok(kv.writes.filter((w) => w.k === 'b9share:pack:v000001').length === 1, 'a published version is written once');
  for (const q of ['?version=99', '?version=0', '?version=x']) ok((await get(kv, q)).status === 404, 'no such version -> 404: ' + q);
  delete kv.store['b9share:pack:v000003'];
  ok((await (await get(kv)).json()).pack.version === 2, 'a pointer that arrives before its pack serves the version before it');
}

// 4. Buckets written before the allow-list
{
  const old = [{ received_at: 'x', count: 3, patterns: [
    { detectorId: 'AI_IDENTIFIED', type: 'INVOICE_SPLITTING', severity: 4, pageCount: 12 },
    { detectorId: 'AI_IDENTIFIED', type: 'John Smith', severity: 4, pageCount: 12 },
    { detectorId: 'CT01', type: 'CT01', severity: 5, pageCount: 12 }] }];
  const kv = memKV({ 'feedback:2026-12-01': JSON.stringify(old), 'feedback:2026-12-02': JSON.stringify(old.concat(old)), 'feedback:2026-12-24': JSON.stringify(old) });
  const seen = [];
  await worker.fetch(new Request('https://verumglobal.foundation/api/v1/ai/curate', { method: 'POST', headers: { 'x-admin-token': 't', 'content-type': 'application/json' }, body: '{}' }),
    { RULES_KV: kv, ADMIN_TOKEN: 't', AI: { run: async (m, o) => { seen.push(JSON.stringify(o)); return { response: '{"candidates":[]}' }; } } }, {}).then(async (r) => seen.push(await r.text()));
  ok(seen.length > 1 && !seen.some((x) => /john smith/i.test(x)) && seen.some((x) => /INVOICE_SPLITTING/.test(x)), 'an old free label never reaches the trainer, its AI or its answer');
  kv.list = async ({ prefix }) => ({ keys: Object.keys(kv.store).filter((k) => k.startsWith(prefix)).map((name) => ({ name, expiration: 1800000000 })), list_complete: true });
  const now = () => new Date('2026-12-24T03:00:00Z');
  ok((await L.refreshSharedPack(kv, now)).version === 1, 'old buckets are counted');
  const pack = JSON.parse(kv.store['b9share:pack:v000001']);
  ok(!/John Smith/i.test(JSON.stringify(pack)) && pack.droppedUnlisted === 4 && pack.rules.length === 2, 'an old free label is counted as dropped and not named');
  ok(pack.rules.some((x) => x.patternType === 'INVOICE_SPLITTING' && x.taxonomy === 'LABEL' && x.feature === 'amount'), 'a generic label is kept and is not presented as a CT type');
  const put = kv.writes.filter((w) => w.k === 'feedback:2026-12-02');
  ok(!/John Smith/.test(kv.store['feedback:2026-12-01'] + kv.store['feedback:2026-12-02']) && put.length === 1 && put[0].opts.expiration === 1800000000, 'the old label is removed from the bucket, which keeps its expiry date');
  ok(/John Smith/.test(kv.store['feedback:2026-12-24']), 'a bucket still being written today is left for the next run');
  ok((await L.refreshSharedPack(kv, now)).written === null, 'cleaning a bucket does not change the counts');
  kv.store['feedback:2026-12-03'] = '{broken';
  let stopped = false;
  try { await L.refreshSharedPack(kv, now); } catch { stopped = true; }
  ok(stopped && kv.store['b9share:latest'] === '1', 'a bucket that cannot be read stops the refresh: no partial pack');
}

// 5. All-dropped submission stores nothing identifying and does not fail
{
  const kv = memKV();
  const r = await post(kv, { patterns: [{ detectorId: 'Mr K. Lappeman', type: 'GreensKv', severity: 2, pageCount: 1 }] });
  const b = await r.json();
  ok(r.status === 200 && b.stored === 0 && b.dropped_unlisted === 1, 'all-dropped submission answered ok with stored 0');
  ok(!/lappeman|greensk/i.test(JSON.stringify(kv.store)), 'nothing identifying stored');
}

// 6. Method guard lists the new endpoint; POST is not allowed
{
  const r = await worker.fetch(new Request('https://verumglobal.foundation/api/v1/rules/contradiction-learning', { method: 'POST' }), { RULES_KV: memKV() }, {});
  ok(r.status === 405, 'POST on the pull endpoint -> 405 (' + r.status + ')');
}

console.log('contradiction-learning: ' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
