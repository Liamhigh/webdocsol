import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const require = createRequire(import.meta.url);
const { ok, done } = require('./_assert.js');
const Engine = require('../forensic-engine-page.js');
const read = (file) => readFileSync(file, 'utf8');
const engineSource = read('forensic-engine-page.js');
const reportSource = read('forensic-report.js');
const html = read('seal-document.html');

console.log('======================================================');
console.log('RUN  documentation-consistency.test.mjs');
console.log('======================================================\n');

const ctKeys = Object.keys(Engine.CONTRADICTION_TYPES);
const detectorKeys = Object.keys(Engine.DETECTORS);
const numericPrefixes = new Set(detectorKeys.map((key) => (key.match(/^D(\d+)/) || [])[1]).filter(Boolean));
const unsuffixed = detectorKeys.filter((key) => /^D\d+_/.test(key));
const suffixed = detectorKeys.filter((key) => /^D\d+[A-Z]_/.test(key));
const runStart = engineSource.indexOf('  var detectors = [');
const runEnd = engineSource.indexOf('  ];', runStart);
const runList = [...engineSource.slice(runStart, runEnd).matchAll(/DETECTORS\.(D\w+)/g)].map((match) => match[1]);
const reportCounts = reportSource.match(/var DETECTOR_COUNT = (\d+), CT_COUNT = (\d+), SP_COUNT = (\d+);/);
const builderVersion = reportSource.match(/FORENSIC REPORT BUILDER v(\d+\.\d+\.\d+)/);
const findingsVersion = html.match(/findings_json_version:\s*'([^']+)'/);
const suiteRegistry = read('tests/run-all.js');
const suiteCount = [...suiteRegistry.matchAll(/^  '[^']+\.test\.(?:mjs|js)',$/gm)].length;
const developmentCount = [...read('tests/run-development.js').matchAll(/^  '[^']+\.test\.(?:mjs|js)'[,]?$/gm)].length;
const browserListing = JSON.parse(execFileSync(process.execPath, [require.resolve('@playwright/test/cli'), 'test', '--list', '--reporter=json'], { encoding: 'utf8' }));
const countBrowserTests = (suite) => (suite.specs || []).reduce((n, spec) => n + spec.tests.length, 0) +
  (suite.suites || []).reduce((n, child) => n + countBrowserTests(child), 0);
const browserCount = browserListing.suites.reduce((n, suite) => n + countBrowserTests(suite), 0);
const browserProjects = browserListing.config.projects.map((project) => project.name);
const serialCount = Object.keys(Engine.SERIAL_PATTERNS).length;

ok(Engine.VO_ENGINE_VERSION === '5.7.6-web', 'engine version is the audited current source version');
ok(reportSource.includes("var ENGINE_VERSION = '5.7.6-web';"), 'report engine version agrees with engine source');
ok(builderVersion && builderVersion[1] === '1.3.1', 'report builder version comes from report source');
ok(ctKeys.length === 62 && ctKeys.some((key) => key.startsWith('CT62_')), 'taxonomy contains CT01 through CT62');
ok(detectorKeys.length === 64, 'detector registry contains 64 entries');
ok(numericPrefixes.size === 47 && unsuffixed.length === 46 && suffixed.length === 18, 'detector terminology distinguishes 47 numeric prefixes, 46 unsuffixed and 18 suffixed entries');
ok(runStart >= 0 && runEnd > runStart && runList.length === 62 && new Set(runList).size === 62, 'main run-list contains 62 unique registered entries');
const engineBanner = '// ' + ctKeys.length + ' Contradiction Types | ' + detectorKeys.length + ' Detectors | 17 Serial Patterns';
ok(engineSource.includes(engineBanner), 'the engine header banner states the source-derived counts, not a remembered total');
ok(!runList.includes('D37_DETECT_INTERNAL_CONFLICT_CATCHALL') && detectorKeys.includes('D37_DETECT_INTERNAL_CONFLICT_CATCHALL'), 'D37 is registered and runs separately from the main run-list');
ok(!runList.includes('D10A_DETECT_S12B_LICENCE_PREDICATE_CONFLICT') && detectorKeys.includes('D10A_DETECT_S12B_LICENCE_PREDICATE_CONFLICT'), 'D10A is retained but inactive');
ok(reportCounts && +reportCounts[1] === runList.length && +reportCounts[2] === ctKeys.length && +reportCounts[3] === 17, 'report fallback counts match main run-list, taxonomy and serial registry');
ok(findingsVersion && findingsVersion[1] === '1.15.0', 'production Findings JSON version is source-derived 1.15.0');
ok(suiteCount === 100 && ['contradiction-learning', 'later-anchor', 'quick-share-files', 'seal-share-zip', 'scan-awake', 'word-pieces', 'seal-verify-audit', 'reading-faults'].every((s) => suiteRegistry.includes("'" + s + ".test.mjs'")) && suiteRegistry.includes("'ai-reading.test.mjs'") && suiteRegistry.includes("'preliminary-review.test.mjs'") && suiteRegistry.includes("'ots-upgrade-receipt.test.mjs'") && suiteRegistry.includes("'engine-parts.test.mjs'") && suiteRegistry.includes("'mode-disclosure.test.mjs'") && suiteRegistry.includes("'sentence-split.test.mjs'") && suiteRegistry.includes("'font-subsets.test.mjs'") && suiteRegistry.includes("'covered-text.test.mjs'") && suiteRegistry.includes("'brief-r-guards.test.mjs'") && suiteRegistry.includes("'constitution-in-seal.test.mjs'") && suiteRegistry.includes("'ots-chain-confirmation.test.mjs'") && suiteRegistry.includes("'finding-verification.test.mjs'") && suiteRegistry.includes("'verify-first-timer.test.mjs'") && suiteRegistry.includes("'verify-gps-visibility.test.mjs'") && suiteRegistry.includes("'verify-receipt-label.test.mjs'") && suiteRegistry.includes("'verify-certificate.test.mjs'") && suiteRegistry.includes("'detection-credibility.test.mjs'") && suiteRegistry.includes("'pr327-review.test.mjs'") && suiteRegistry.includes("'analysis-contracts.test.mjs'") && suiteRegistry.includes("'documentation-consistency.test.mjs'") && suiteRegistry.includes("'evaluation-metrics.test.mjs'") && suiteRegistry.includes("'evaluation-contractnli.test.mjs'") && suiteRegistry.includes("'evaluation-contradoc.test.mjs'") && suiteRegistry.includes("'evaluation-eyecite.test.mjs'") && suiteRegistry.includes("'legal-citations.test.mjs'") && suiteRegistry.includes("'legal-citations-za.test.mjs'") && suiteRegistry.includes("'redaction-fixtures.test.mjs'") && suiteRegistry.includes("'pdf-graph.test.mjs'") && suiteRegistry.includes("'seal-cover.test.mjs'") && suiteRegistry.includes("'narrative-source-claims.test.mjs'") && suiteRegistry.includes("'transport-furniture.test.mjs'") && suiteRegistry.includes("'narrative-defects-20261210.test.mjs'") && suiteRegistry.includes("'southbridge-regression.test.mjs'") && suiteRegistry.includes("'public-claims.test.mjs'"), 'all 100 Node suites are explicitly registered');
const testsGuide = read('tests/README.md');
ok(testsGuide.includes('| 58 | `evaluation-metrics` | `evaluation-metrics.test.mjs` | 116 |') &&
   testsGuide.includes('| 60 | `evaluation-contradoc` | `evaluation-contradoc.test.mjs` | 101 |') &&
 testsGuide.includes('**100 registered production/baseline suites**') &&
 testsGuide.includes('| 86 | `engine-parts` | `engine-parts.test.mjs` | 17 |') &&
 testsGuide.includes('| 87 | `mode-disclosure` | `mode-disclosure.test.mjs` | 30 |') &&
 testsGuide.includes('| 85 | `sentence-split` | `sentence-split.test.mjs` | 25 |') &&
 testsGuide.includes('| 84 | `font-subsets` | `font-subsets.test.mjs` | 33 |') &&
 testsGuide.includes('| 83 | `covered-text` | `covered-text.test.mjs` | 62 |') &&
 testsGuide.includes('| 82 | `public-claims` | `public-claims.test.mjs` | 106 |') &&
 testsGuide.includes('| 76 | `evidence-bundle-3` | `evidence-bundle-3-regression.test.mjs` | 61 |') &&
 testsGuide.includes('| 77 | `narrative-defects-20261210` | `narrative-defects-20261210.test.mjs` | 38 |') &&
 testsGuide.includes('| 78 | `transport-furniture` | `transport-furniture.test.mjs` | 35 |') &&
 testsGuide.includes('| 79 | `narrative-source-claims` | `narrative-source-claims.test.mjs` | 13 |') &&
 testsGuide.includes('| 80 | `verify-certificate` | `verify-certificate.test.mjs` | 159 |') &&
 testsGuide.includes('| 81 | `southbridge` | `southbridge-regression.test.mjs` | 22 |') &&
 testsGuide.includes('| 73 | `brief-r-guards` | `brief-r-guards.test.mjs` | 35 |') &&
   testsGuide.includes('| 74 | `constitution-in-seal` | `constitution-in-seal.test.mjs` | 28 |') &&
   testsGuide.includes('| 75 | `seal-cover` | `seal-cover.test.mjs` | 54 |') &&
   testsGuide.includes('| 69 | `ots-chain-confirmation` | `ots-chain-confirmation.test.mjs` | 206 |') &&
 testsGuide.includes('| 70 | `verify-first-timer` | `verify-first-timer.test.mjs` | 24 |') &&
 testsGuide.includes('| 71 | `verify-gps-visibility` | `verify-gps-visibility.test.mjs` | 6 |') &&
 testsGuide.includes('| 72 | `verify-receipt-label` | `verify-receipt-label.test.mjs` | 8 |') &&
 testsGuide.includes('| 66 | `pr327-review` | `pr327-review.test.mjs` | 40 |'),
'test guidance records the current 100-suite registry and exact recipient-suite assertions');

const measuredReadmeCounts = [
  ['forensic-engine', 'forensic-engine.test.js', 509],
  ['worker', 'worker.test.mjs', 558],
  ['page-boot', 'page-boot.test.mjs', 102],
  ['franchise-lease', 'franchise-lease.test.mjs', 17],
  ['digital-forensics', 'digital-forensics.test.mjs', 28],
  ['ocr-rescue', 'ocr-rescue.test.mjs', 79],
  ['wrangler-config', 'wrangler-config.test.mjs', 40],
  ['crop-normalize', 'crop-normalize.test.mjs', 203],
  ['human-report', 'human-report.test.mjs', 124],
  ['site-serving', 'site-serving.test.mjs', 80],
  ['rule-package', 'rule-package.test.mjs', 142],
  ['inline-scripts', 'inline-scripts.test.mjs', 51],
  ['legal-analysis', 'legal-analysis.test.js', 221],
  ['allfuels-regression', 'allfuels-regression.test.js', 60],
  ['combine-06-april', 'combine-06-april-regression.test.mjs', 31],
  ['brief-r-guards', 'brief-r-guards.test.mjs', 35],
  ['narrative-defects-20261210', 'narrative-defects-20261210.test.mjs', 38],
  ['public-claims', 'public-claims.test.mjs', 106]
];
ok(measuredReadmeCounts.every(([label, file, count]) =>
  testsGuide.includes('| `' + label + '` | `' + file + '` | ' + count + ' |')),
'test guidance assertion inventory matches the measured suite counts');

const status = read('STATUS.md');
const packageVersion = JSON.parse(read('package.json')).version;
const sealingStandard = read('seal-module/SPEC.md').match(/^# (VO-DSS-[\d.]+) Technical Specification/m);
ok(status.includes('Site package `' + packageVersion + '`') &&
   status.includes('engine `' + Engine.VO_ENGINE_VERSION + '`') &&
   status.includes('report builder `' + builderVersion[1] + '`') &&
   status.includes('`' + findingsVersion[1] + '`; sealing standard') &&
   sealingStandard && status.includes('`' + sealingStandard[1] + '`') &&
   reportSource.includes('Sealed under ' + sealingStandard[1]),
  'STATUS versions and sealing standard agree with production sources');
ok(status.includes('CT01–CT' + String(ctKeys.length).padStart(2, '0')) &&
   status.includes(detectorKeys.length + ' registered detector entries') &&
   status.includes(numericPrefixes.size + ' numeric prefixes, ' + unsuffixed.length + ' unsuffixed entries') &&
   status.includes(suffixed.length + ' suffixed entries') &&
   status.includes('main run-list has ' + runList.length + ' entries') &&
   status.includes('D37 runs separately and D10A') &&
   status.includes('Serial patterns: ' + serialCount),
  'STATUS taxonomy, detector and serial counts agree with the engine registry');
ok(status.includes(suiteCount + ' production/baseline suites') &&
   status.includes(developmentCount + ' separately gated development suites') &&
   status.includes(browserCount + ' Playwright tests') &&
   browserProjects.join(',') === 'chromium,firefox,webkit' &&
   status.includes('Chromium, Firefox and WebKit'),
  'STATUS suite and browser counts agree with their registries');
ok(status.includes('Next code investigation: **#412**') &&
   status.includes('reproduce the Seal Certificate byte-check concern before') &&
   status.includes('Older open issues have not all been') &&
   status.includes('Only the founder marks a PR ready and merges it'),
  'STATUS preserves the next investigation, roadmap limits and founder-only merge');

const readme = read('README.md');
ok(readme.includes('VO_ENGINE_VERSION 5.7.6-web') && readme.includes('CT01–CT62') && readme.includes('Findings JSON 1.15.0'), 'README current engine/taxonomy/findings line agrees with source');
ok(readme.includes('report builder v1.3.1'), 'README names the source-derived report builder');
ok(readme.includes('website + Android `1verum`') && readme.includes('Android reference `cursorfu`') && readme.includes('Guardian firewall `firebase`'), 'README retains the four-system surface model');
ok(readme.includes('`seal-module/web/` is NOT the live site') && readme.includes('Edit the root files.'), 'README distinguishes root production sources from obsolete snapshots');

const agents = read('AGENTS.md');
const normalizedAgents = agents.replace(/\s+/g, ' ');
ok(agents.includes('47 numeric prefixes, 46 unsuffixed entries and 18 suffixed entries') && agents.includes('62 entries in the main run-list'), 'AGENTS Quick facts uses precise detector terminology');
ok(agents.includes('**100 registered suites**'), 'AGENTS Quick facts names the current registered suite count');
ok(normalizedAgents.includes('Secondary-report exclusion is classification, not authentication:') &&
   normalizedAgents.includes('platform output — report pages, seal footers, and manifest blocks — is never evidence') &&
   normalizedAgents.includes('metadata cues corroborate an independently established report but never establish it') &&
   normalizedAgents.includes('Retain an extraction-note disclosure for each affected page'),
  'AGENTS preserves the report-exclusion and disclosure invariant');

const architecture = read('ARCHITECTURE.md');
ok(architecture.includes('is at v1.15.0') && architecture.includes('provenance appears only in the printed report'), 'ARCHITECTURE names the current findings version and report-only verifier provenance');
ok(architecture.includes('authoritative') || architecture.includes('`FINDINGS_JSON_SCHEMA.json` is kept in `1verum` and `firebase`'), 'ARCHITECTURE retains the external authoritative findings schema boundary');
ok(architecture.includes('**64 entries**') && architecture.includes('**62 entries**'), 'ARCHITECTURE distinguishes total registry and main run-list');

const reference = read('REFERENCE.md');
ok(reference.includes('**`analysis-contracts.js`**') && reference.includes('**`analysis-config.js`**'), 'REFERENCE documents both new shared scripts');
ok(reference.includes('**100 registered suites**') && reference.includes('QPDF-WASM and Playwright are development-only'), 'REFERENCE has current tests and dependency posture');

const engineDoc = read('ENGINE.md');
ok(engineDoc.includes('## 2. Contradiction types (CT01–CT62)') && engineDoc.includes('## 3. Detector inventory (64 registered entries)'), 'ENGINE current taxonomy and detector headings agree with source');
const measuredEngineCounts = [
  ['forensic-engine.test.js', 509],
  ['legal-analysis.test.js', 221],
  ['worker.test.mjs', 558],
  ['human-report.test.mjs', 124],
  ['site-serving.test.mjs', 80],
  ['pages-bridge.test.mjs', 34],
  ['ocr-rescue.test.mjs', 79],
  ['allfuels-regression.test.js', 60],
  ['narrative-defects-20261210.test.mjs', 38],
  ['public-claims.test.mjs', 106],
  ['rule-package.test.mjs', 142],
  ['crop-normalize.test.mjs', 203],
  ['inline-scripts.test.mjs', 51],
  ['wrangler-config.test.mjs', 40],
  ['batch3-detectors.test.mjs', 23],
  ['batch5-detectors.test.mjs', 72],
  ['batch5f-gate-trace.test.mjs', 44],
  ['batch7c-court-corrections.test.mjs', 41],
  ['batch7d-ots-delivered-bytes.test.mjs', 43],
  ['seal-guard.test.mjs` / `ots-proof.test.js', '52 / 16']
];
ok(measuredEngineCounts.every(([file, count]) =>
  engineDoc.includes('| `' + file + '` | ' + count + ' |')),
  'ENGINE assertion inventory matches the measured suite counts');
ok(engineDoc.includes(suiteCount + ' registered suites —') &&
   engineDoc.includes('main detector run-list           ' + runList.length + ' registered entries'),
  'ENGINE operating rules and pipeline agree with the source registries');
ok(engineDoc.includes('**Findings JSON:** v1.15.0') && engineDoc.includes('report builder v1.3.1'), 'ENGINE header has current findings and report-builder versions');
ok(engineDoc.includes('**100 registered suites**') && engineDoc.includes('| `ai-reading.test.mjs` | 188 |') && engineDoc.includes('| `preliminary-review.test.mjs` | 96 |') && engineDoc.includes('| `engine-parts.test.mjs` | 17 |') && engineDoc.includes('| `mode-disclosure.test.mjs` | 30 |') && engineDoc.includes('| `sentence-split.test.mjs` | 25 |') && engineDoc.includes('| `font-subsets.test.mjs` | 33 |') && engineDoc.includes('| `covered-text.test.mjs` | 62 |') && engineDoc.includes('| `constitution-in-seal.test.mjs` | 28 |') && engineDoc.includes('| `seal-cover.test.mjs` | 54 |') && engineDoc.includes('| `evidence-bundle-3-regression.test.mjs` | 61 |') && engineDoc.includes('| `narrative-defects-20261210.test.mjs` | 38 |'), 'ENGINE test section names the current registry size and lists the newest suites');
ok(engineDoc.includes('| `verify-first-timer.test.mjs` | 24 |') &&
   engineDoc.includes('| `verify-gps-visibility.test.mjs` | 6 |') &&
   engineDoc.includes('| `verify-receipt-label.test.mjs` | 8 |'),
  'ENGINE records the measured recipient-suite assertion counts');
const testReadme = read('tests/README.md');
const enhancementPlan = read('ENHANCEMENT-PLAN.md');
const implementationPlan = read('ENHANCEMENT-IMPLEMENTATION-PLAN.md');
ok(enhancementPlan.includes('PR #335, merged 2026-11-26') &&
   enhancementPlan.includes('historical 20 November baseline') &&
   implementationPlan.includes('Historical reviewed baseline') &&
   implementationPlan.includes('48836bc7c2f245b00e181d66b539c199d6fcaf2d') &&
   implementationPlan.includes('RESULT: all 65 suites GREEN'),
  'enhancement plans distinguish the historical baseline and merged correction');
ok([readme, agents, enhancementPlan, implementationPlan].every((doc) => doc.includes('./STATUS.md')),
  'entry and roadmap documents point to current status');
ok(read('CLAUDE.md').startsWith('# webdocsol — current status first') &&
   read('REFERENCE.md').includes('PR #433 removed the three legacy lookbehinds and added a static guard') &&
   !read('REFERENCE.md').includes('three older ones kept as known debt'),
  'agent entry and reference guidance reflect current status and the lookbehind guard');
ok(implementationPlan.includes('At the reviewed commit, all 65 registered suites were green') &&
   implementationPlan.includes('Historical WP-A1 recommendation at the reviewed commit') &&
   implementationPlan.includes('| **Capability**                  | **Verified state at the reviewed commit**') &&
   !implementationPlan.includes('**Verified current state**') &&
   implementationPlan.includes('65 as the 20 November reviewed-commit baseline; the current production registry has 87 suites') &&
   implementationPlan.includes('Module flags at reviewed commit') &&
   implementationPlan.includes('Node baseline at reviewed commit') &&
   implementationPlan.includes('Browser baseline at reviewed commit') &&
   !implementationPlan.includes('All 65 current suites remain green'),
  'implementation-plan acceptance and WP-A1 baseline are explicitly historical');
ok(engineDoc.includes('| `annexure-eb-regression.test.mjs` | 515 |') &&
   testReadme.includes('| 33 | `annexure-eb` | `annexure-eb-regression.test.mjs` | 515 |') &&
   engineDoc.includes('| `redaction-fixtures.test.mjs` | 54 |') &&
   testReadme.includes('| 64 | `redaction-fixtures` | `redaction-fixtures.test.mjs` | 54 |'),
  'Annexure EB and redaction fixture assertion counts match the measured suite outputs in both inventories');

ok(!html.includes("of 46 contradiction types triggered") && !html.includes("'/46 triggered"), 'stale 46-type user-facing totals are gone');
const detectorProgress = html.match(/\b\d+ contradiction detectors running\.\.\./g) || [];
ok(!html.includes('40 contradiction detectors running...') && detectorProgress.length === 2 && detectorProgress.every((message) => message === runList.length + ' contradiction detectors running...'), 'both forensic progress messages use the source-derived 62-entry main run-list count');
const dynamicTotals = html.match(/Object\.keys\(CONTRADICTION_TYPES\)\.length/g) || [];
ok(dynamicTotals.length >= 2 && html.includes("' of ' + Object.keys(CONTRADICTION_TYPES).length + ' contradiction types triggered'"), 'seal-page result totals derive from the live taxonomy');
ok(html.includes('/* VO-INLINE:analysis-contracts.js:START */') && html.includes('/* VO-INLINE:analysis-config.js:START */'), 'new shared contracts are inlined into the production seal page');
const configPosition = html.indexOf('/* VO-INLINE:analysis-config.js:START */');
const enginePosition = html.indexOf('/* VO-INLINE:forensic-engine-page.js:START */');
ok(configPosition >= 0 && configPosition < enginePosition, 'configuration loads before the engine that consumes it');
ok(/findings_json_version:\s*'1\.15\.0'/.test(html) &&
   !/verification:\s*f\.verification/.test(html) &&
   !/analysis_extensions\s*:/.test(html.slice(html.indexOf('function buildFindingsJson'), html.indexOf('function buildLocalNarrative'))),
  'production Findings JSON is 1.15.0 and adds no verifier fields or analysis_extensions');

done('documentation-consistency');
