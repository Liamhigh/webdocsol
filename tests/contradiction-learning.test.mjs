// Privacy-safe contradiction learning (GB-92, 21 Dec 2026).
// Proves: identifying content sent in feedback is dropped and never stored;
// the shared rule store holds abstract pattern types, features and counts only;
// shared packs are versioned and never overwritten; the pull endpoint serves them.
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

  // shared pack
  const g = await get(kv);
  const gj = await g.json();
  ok(g.status === 200 && gj.pack.version === 1 && gj.pack.schema === 'vo-b9-shared-rules/1', 'shared pack v1 served');
  const rules = gj.pack.rules;
  ok(rules.length === 3, 'three abstract rules (' + rules.length + ')');
  ok(rules.some((x) => x.signal === 'ai-found' && x.patternType === 'CT05' && x.feature === 'selective-quotation' && x.count === 1), 'AI-found CT05 counted with its structural feature');
  ok(rules.every((x) => Object.keys(x).every((k) => ['id', 'signal', 'patternType', 'feature', 'count', 'days', 'avgSeverity', 'pageCountClasses'].includes(k))), 'rules carry only abstract fields');
  ok(gj.pack.droppedUnlisted === 6, 'pack reports dropped count');
  const served = JSON.stringify(gj);
  for (const s of SECRETS) ok(!served.toLowerCase().includes(s.toLowerCase()), 'shared pack serves no identifying string: ' + s);

  // 3. versioning: identical aggregate -> no new version; changed -> new version; old never overwritten
  await post(kv, { patterns: [{ detectorId: 'ZZZ_NEW', type: 'NOT_A_CODE', severity: 1, pageCount: 1 }] });
  let latest = Number(kv.store['b9share:latest']);
  ok(latest === 2, 'a submission that only adds dropped patterns changes the dropped count -> v2 (' + latest + ')');
  await post(kv, { patterns: [{ detectorId: 'CT03', type: 'CT03', severity: 5, pageCount: 42 }] });
  latest = Number(kv.store['b9share:latest']);
  ok(latest === 3, 'new counts -> v3 (' + latest + ')');
  const packWrites = kv.writes.filter((w) => /^b9share:pack:v/.test(w.k));
  ok(packWrites.length === 3 && packWrites.every((w) => !w.existed), 'every pack version written once, none overwritten');
  const v1 = await (await get(kv, '?version=1')).json();
  ok(v1.pack.version === 1 && v1.pack.rules.find((x) => x.patternType === 'CT03').count === 1, 'v1 still readable and unchanged');
  ok((await get(kv, '?version=99')).status === 404, 'unknown version -> 404');
}

// 4. Legacy buckets written before this change (free-label types) are re-sanitised on read
{
  const kv = memKV({
    'feedback:2026-12-01': JSON.stringify([{ received_at: 'x', count: 2, patterns: [
      { detectorId: 'AI_IDENTIFIED', type: 'INVOICE_SPLITTING', severity: 4, pageCount: 12 },
      { detectorId: 'AI_IDENTIFIED', type: 'John Smith', severity: 4, pageCount: 12 },
      { detectorId: 'CT01', type: 'CT01', severity: 5, pageCount: 12 }
    ] }])
  });
  const res = await L.refreshSharedPack(kv);
  ok(res.written === 'b9share:pack:v000001', 'legacy buckets folded into v1');
  const all = JSON.stringify(kv.store).replace(/feedback:[^]*?feedback:/, '');
  const pack = kv.store['b9share:pack:v000001'];
  ok(!/John Smith/i.test(pack), 'legacy free-text labels never enter the shared pack');
  ok(/INVOICE_SPLITTING/.test(pack) && JSON.parse(pack).rules.some((x) => x.patternType === 'INVOICE_SPLITTING' && x.feature === 'amount'), 'legacy generic tactic label INVOICE_SPLITTING kept as an abstract rule');
  ok(JSON.parse(pack).droppedUnlisted === 1 && JSON.parse(pack).rules.length === 2, 'legacy free-text label counted as dropped');
  void all;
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
