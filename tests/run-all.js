// Runs every test file in its own Node process so per-file assertion counters
// stay isolated. Exits non-zero if any suite fails.
//
// Run:  node tests/run-all.js   (or:  npm test)

const { spawnSync } = require('node:child_process');
const path = require('path');

const suites = [
  'forensic-engine.test.js',
  'ots-proof.test.js',
  'ots-chain-confirmation.test.mjs',
  'ots-upgrade-receipt.test.mjs',
  'worker.test.mjs',
  'contradiction-learning.test.mjs',
  'page-boot.test.mjs',
  'engine-perf.test.mjs',
  'voice-crypto.test.mjs',
  'pdf-encrypt.test.mjs',
  'find-seal.test.mjs',
  'seal-guard.test.mjs',
  'franchise-lease.test.mjs',
  'role-capacity.test.mjs',
  'detector-recall.test.mjs',
  'digital-forensics.test.mjs',
  'ocr-rescue.test.mjs',
  'reading-faults.test.mjs',
  'schedule-scan.test.mjs',
  'case-citations.test.mjs',
  'rule-classify.test.mjs',
  'findings-json.test.mjs',
  'constitution-in-seal.test.mjs',
  'seal-cover.test.mjs',
  'finding-anchors.test.mjs',
  'wrangler-config.test.mjs',
  'crop-normalize.test.mjs',
  'encrypt-detect.test.mjs',
  'constitution-lock.test.mjs',
  'ai-assess-batch.test.mjs',
  'narrate-excerpt.test.mjs',
  'human-report.test.mjs',
  'preliminary-review.test.mjs',
  'forensic-narrative.test.mjs',
  'site-serving.test.mjs',
  'pages-bridge.test.mjs',
  'zip-intake.test.mjs',
  'photo-intake.test.mjs',
  'rule-package.test.mjs',
  'pr327-review.test.mjs',
  'detection-credibility.test.mjs',
  'inline-scripts.test.mjs',
  'legal-analysis.test.js',
  'greensky-regression.test.js',
  'allfuels-regression.test.js',
  'annexure-eb-regression.test.mjs',
  'evidence-bundle-7-regression.test.mjs',
  'combine-06-april-regression.test.mjs',
  'louw-naidoo-regression.test.mjs',
  'event-date-conflict.test.mjs',
  'term-arithmetic.test.mjs',
  'batch3-detectors.test.mjs',
  'batch4-detectors.test.mjs',
  'batch5-detectors.test.mjs',
  'batch5f-gate-trace.test.mjs',
  'batch6-finding-classes.test.mjs',
  'batch7-conduct-ledger.test.mjs',
  'batch7b-greensky-corrections.test.mjs',
  'firewall-parity-5.7.5.test.mjs',
  'batch7c-court-corrections.test.mjs',
  'brief-r-guards.test.mjs',
  'batch7d-ots-delivered-bytes.test.mjs',
  'batch7d-anchor-tolerance.test.mjs',
  'batch7d-pipeline-reliability.test.mjs',
  'timeline-dates.test.mjs',
  'doc-fact-index.test.mjs',
  'cross-doc-conflicts.test.mjs',
  'scan11-findings-repair.test.mjs',
  'analysis-contracts.test.mjs',
  'documentation-consistency.test.mjs',
  'evaluation-metrics.test.mjs',
  'evaluation-contractnli.test.mjs',
  'evaluation-contradoc.test.mjs',
  'evaluation-eyecite.test.mjs',
  'legal-citations.test.mjs',
  'legal-citations-za.test.mjs',
  'redaction-fixtures.test.mjs',
  'pdf-graph.test.mjs',
  'finding-verification.test.mjs',
  'verify-first-timer.test.mjs',
  'verify-gps-visibility.test.mjs',
  'verify-receipt-label.test.mjs',
  'verify-certificate.test.mjs',
  'later-anchor.test.mjs',
  'quick-share-files.test.mjs',
  'evidence-bundle-3-regression.test.mjs',
  'narrative-defects-20261210.test.mjs',
  'transport-furniture.test.mjs',
  'narrative-source-claims.test.mjs',
  'southbridge-regression.test.mjs',
  'public-claims.test.mjs',
  'covered-text.test.mjs',
  'font-subsets.test.mjs',
  'sentence-split.test.mjs',
  'engine-parts.test.mjs',
  'mode-disclosure.test.mjs',
  'hybrid-protocol.test.mjs',
  'ai-reading.test.mjs',
  'seal-share-zip.test.mjs',
  'seal-verify-audit.test.mjs',
  'scan-awake.test.mjs',
  'word-pieces.test.mjs',
];

// A suite PASSES only if its own process exits 0. The runner prints its OWN
// authoritative result line per suite, derived from the exit code (and signal),
// NOT from any banner the suite printed — a suite's stdout can be misleading or
// truncated, but spawnSync's status/signal cannot be hidden by adjacent output.
let failed = 0;
const results = [];
for (const s of suites) {
  console.log('\n======================================================');
  console.log('RUN  ' + s);
  console.log('======================================================');
  const res = spawnSync(process.execPath, [path.join(__dirname, s)], { stdio: 'inherit' });
  const ok = res.status === 0 && !res.signal && !res.error;
  if (!ok) failed++;
  const why = res.error ? ('spawn error: ' + res.error.message)
    : res.signal ? ('killed by signal ' + res.signal)
    : ('exit ' + res.status);
  results.push({ s, ok, why });
  console.log('[run-all] ' + (ok ? 'PASS' : 'FAIL') + ' ' + s + ' (' + why + ')');
}

console.log('\n======================================================');
console.log('[run-all] per-suite results (authoritative, by exit code):');
for (const r of results) console.log('  ' + (r.ok ? 'PASS' : 'FAIL') + '  ' + r.s + '  (' + r.why + ')');
if (failed) {
  console.log('RESULT: ' + failed + ' of ' + suites.length + ' suite(s) FAILED');
  process.exit(1);
}
console.log('RESULT: all ' + suites.length + ' suites GREEN');
