# Tests

The Node test suite for WebDocSol uses Node built-ins plus the browser libraries vendored in
`vendor/` (pdf-lib, pdf.js, Tesseract, qrcode, QPDF-WASM). There are no production dependencies.
CI pins Node 22 LTS and installs development-only Playwright and QPDF-WASM packages with `npm ci`.
Current status and source-derived counts: [`STATUS.md`](../STATUS.md). The browser gate has
54 Playwright tests across Chromium, Firefox and WebKit.

```bash
# from the repository root
npm ci                  # development-only browser/QPDF tooling; no production dependencies
npm test                # every registered Node suite
npm run check           # node --check on shipped source and worker files
npm run test:browser    # Chromium, Firefox and WebKit gates
node tests/<file>       # one suite, e.g. node tests/worker.test.mjs
```

## How the suite runs

- **Run from the repository root.** `run-all.js` does not set a working directory, and 14 suites
  read repository files (`seal-document.html`, `verify.html`, `wrangler.toml`,
  `constitution.json`, `forensic-engine-page.js` and others) by paths relative to it. Run from
  `tests/`, those 14 fail with `ENOENT`. `npm test` and the `npm run test:*` aliases work from
  any folder, because npm runs scripts from the package root.
- Each suite runs in its own Node process, in the order listed in `run-all.js`. A suite fails
  only by exiting non-zero. `run-all.js` runs every suite regardless, then prints
  `RESULT: all suites GREEN`, or `RESULT: <n> suite(s) FAILED` and exits 1.
- Each suite ends with `[<label>] PASS=<n> FAIL=<m>`. `run-all.js` prints no total, so every
  total written in the docs is a hand count. To get one:

  ```bash
  node tests/run-all.js 2>&1 | grep -E '^\[[a-z-]+\] PASS=' \
    | awk -F'PASS=' '{split($2,a," "); s+=a[1]} END {print NR " suites, " s " assertions"}'
  ```

- `npm run check` runs `node --check` on `seal-guard.js`, `forensic-engine-page.js`,
  `forensic-report.js`, `ots-proof.js`, `pdf-encrypt.js`, `later-anchor.js`, `verify-share.js`, `drive-qr.js`,
  `password-request.js`,
  `seal-share-bundle.js`, `scan-awake.js`, `worker/contradiction-learning.js`, `nine-brain-contracts.js`,
  `nine-brain-source-register.js`, `nine-brain-preview.js`, every module under
  `development/nine-brain/`, `worker/verum-rules.js`,
  `worker/static-proxy.js` and `worker/site-assets.js`. It does not cover `functions/[[path]].js`
  or the page-native scripts inside the HTML pages; `page-boot` evaluates the inline script of
  `seal-document.html` instead.
- Eleven suites have an npm alias: `test:forensic`, `test:ots`, `test:worker`, `test:page-boot`,
  `test:engine-perf`, `test:voice-crypto`, `test:pdf-encrypt`, `test:find-seal`,
  `test:seal-guard`, `test:inline-scripts`, `test:browser`. Run any other suite with `node tests/<file>`.
- Expected noise in a green run: `pdf-encrypt` prints pdf.js warnings (`DOMMatrix`, `Path2D`,
  fake worker, standard font data), and `pages-bridge` prints Node's `MODULE_TYPELESS_PACKAGE_JSON`
  warning for `functions/[[path]].js`. Do not add `"type": "module"` to `package.json` to silence
  it: `run-all.js` and the five `.js` suites are CommonJS.
- `.github/workflows/test.yml` runs syntax and Node suites on pull requests and pushes to
  `main`, then runs Playwright in Chromium, Firefox and WebKit. The separate
  `.github/workflows/live-site-probe.yml` remains a manual outside probe and does not replace CI.
  Run the suite and `npm run check` yourself before every push: merge to `main` is the deploy.

## What is covered

**102 registered production/baseline suites**: the 55-suite audited baseline of 15 November 2026, two Phase 0 suites, four Phase 1 evaluation suites, two Phase 2 citation suites, one Phase 3 redaction-fixture suite, one Phase 4 active-graph suite, one PR #327 review suite, one detection-credibility suite, one verifier-adjudication suite, one OTS chain-confirmation suite, three recipient-UX suites, one Brief R guard suite, one constitution-in-seal suite and one seal-cover suite and one evidence-bundle-3 suite one verification-certificate suite, one Southbridge regression suite, one public-claims suite, one covered-text suite, one font-subset suite, one sentence-split suite, one engine-parts suite, one mode-disclosure suite and one reading-faults suite, one schedule-scan suite, one case-citations suite. `run-all.js` is that registry — **a production/baseline test file that is not listed in it does not run**. Separately gated development contracts are registered in `run-development.js`; `npm test` runs both registries. What each production/baseline suite guards, and the real evidence bundle behind it, is in
[`../ENGINE.md`](../ENGINE.md) §10; the guards themselves are §4.

The five development suites are:

| File | Checks | Exercises |
|---|---|---|
| `nine-brain-contracts.test.mjs` | 200 | NB-0/NB-1 records and read-only preview |
| `nine-brain-orchestration-research-legal.test.mjs` | 265 | Two passes, P1–P7/audit/guardian/certification, B4/B8/B9 boundaries, RES-1–RES-9, all 169 Allen compositions, B7 cross-border gaps and adapter gating |
| `nine-brain-verification-adjudication.test.mjs` | 94 | Bounded immutable packets, trusted audit lineage, isolated mocked providers with cancellation, fail-closed panels, revision-history dispositions, packet-grounded narrative and authoritative-state annexes |

These suites use synthetic fixtures only. They do not call live providers, modify production Findings JSON, or exercise a production Worker route.

The registry, in run order. The label is what the suite prints in its `PASS=` line.

| # | Label | File | Checks | Exercises |
|---|-------|------|--------|-----------|
| 1 | `forensic-engine` | `forensic-engine.test.js` | 509 | `forensic-engine-page.js`: every detector on edge inputs without throwing; known contradictions detected; clean text silent; the serial-pattern engine; `runForensicEngine` via the raw-text fallback |
| 2 | `ots-proof` | `ots-proof.test.js` | 16 | `ots-proof.js`: OpenTimestamps receipt format and round trips |
| 3 | `worker` | `worker.test.mjs` | 558 | `worker/verum-rules.js` against a mocked `env` (no live KV or AI) |
| 4 | `page-boot` | `page-boot.test.mjs` | 102 | `seal-document.html` boots with pdf-lib missing; vendored libraries present; locks on the page's wiring |
| 5 | `engine-perf` | `engine-perf.test.mjs` | 5 | Per-page extraction parses the PDF once (counts parses, not time) |
| 6 | `voice-crypto` | `voice-crypto.test.mjs` | 7 | `.voice` encryption round trip between `seal-document.html` and `verify.html` |
| 7 | `pdf-encrypt` | `pdf-encrypt.test.mjs` | 8 | `pdf-encrypt.js` output opened by the vendored pdf.js |
| 8 | `find-seal` | `find-seal.test.mjs` | 8 | The sealed-document finder in `verify.html` |
| 9 | `seal-guard` | `seal-guard.test.mjs` | 52 | `seal-guard.js`: no unsealed PDF leaves the page; a sealed document put back in is recognised by its SHA-512, read as it is and never sealed again, and only new documents are sealed (`ENGINE.md` §13.12); a changed one stops the run |
| 10 | `franchise-lease` | `franchise-lease.test.mjs` | 17 | D38/D39 (CT44/CT45) |
| 11 | `role-capacity` | `role-capacity.test.mjs` | 13 | D40/CT46, no hardcoded parties |
| 12 | `detector-recall` | `detector-recall.test.mjs` | 128 | Detector recall and the §4 false-positive guards |
| 13 | `digital-forensics` | `digital-forensics.test.mjs` | 28 | `voDigitalForensicsScan` (raw PDF structure); revision history read from structure, not a %%EOF count (§12.46) |
| 14 | `ocr-rescue` | `ocr-rescue.test.mjs` | 79 | The page's OCR fallback, loader and deadline helper |
| 15 | `rule-classify` | `rule-classify.test.mjs` | 9 | The deterministic classification fallback in `seal-document.html` |
| 16 | `findings-json` | `findings-json.test.mjs` | 100 | `buildFindingsJson`, Findings JSON v1.15.0 (incl. Phase 1 `extraction_gaps` and the `constitution` block), unchanged finding shape and legacy compatibility; verifier metadata is excluded from production exports |
| 17 | `finding-anchors` | `finding-anchors.test.mjs` | 91 | WHO / WHERE / WHAT / WHEN anchoring per finding |
| 18 | `wrangler-config` | `wrangler-config.test.mjs` | 40 | `wrangler.toml` drift lock, including the verifier usage Durable Object and migrations |
| 19 | `crop-normalize` | `crop-normalize.test.mjs` | 203 | CropBox normalisation, seal band, share ordering, certificate privacy, the voice-note path |
| 20 | `encrypt-detect` | `encrypt-detect.test.mjs` | 9 | `voPdfIsEncrypted` |
| 21 | `constitution-lock` | `constitution-lock.test.mjs` | 44 | `constitution.json`, `constitution.html` and the pages that cite a version agree |
| 22 | `ai-assess-batch` | `ai-assess-batch.test.mjs` | 20 | Client batching under the `/api/v1/ai/assess` caps; the review never removes or changes a finding, and a candidate is a duplicate only when it restates one |
| 23 | `narrate-excerpt` | `narrate-excerpt.test.mjs` | 16 | `voBuildNarrateExcerpt` |
| 24 | `human-report` | `human-report.test.mjs` | 124 | The court-ready narrative wiring: Worker, `forensic-report.js` and page agree; since 21 December 2026 it prints as the Preliminary Forensic Documentary Review (four_pillars retired from the page) |
| 25 | `site-serving` | `site-serving.test.mjs` | 80 | `worker/static-proxy.js` serving tiers, `.assetsignore`/deny-list parity including root and `development/nine-brain/` development modules, and `/api/v1/site/health` |
| 26 | `pages-bridge` | `pages-bridge.test.mjs` | 34 | `functions/[[path]].js`, the www bridge; static fallback denies Markdown; a missing asset answered with HTML is a 404 |
| 27 | `zip-intake` | `zip-intake.test.mjs` | 25 | The page's ZIP reader for WhatsApp chat exports |
| 28 | `rule-package` | `rule-package.test.mjs` | 142 | Signed rule packages on the website |
| 29 | `inline-scripts` | `inline-scripts.test.mjs` | 51 | The ten inline copies in `seal-document.html` are byte-identical to their sources |
| 30 | `legal-analysis` | `legal-analysis.test.js` | 221 | `forensic-report.js`: parties and jurisdiction, legal subjects, **PD16 language** (no scores, no bands, no hedging), the §15.2 narrative gate, sentence splitting, page anchors, SEALED FINDINGS integrity |
| 31 | `greensky-regression` | `greensky-regression.test.js` | 107 | The Greensky run of 7 August 2026, and its re-run of 3 October 2026 (§9; `ENGINE.md` §12.15) |
| 32 | `allfuels-regression` | `allfuels-regression.test.js` | 60 | The AllFuels run of 14 August 2026 |
| 33 | `annexure-eb` | `annexure-eb-regression.test.mjs` | 515 | The annexure EB run and every run after it up to the Public Protector submission (`ENGINE.md` §12.10–§12.14) |
| 34 | `evidence-bundle-7` | `evidence-bundle-7-regression.test.mjs` | 51 | The evidence-bundle-7-docs run of 5 October 2026, the founder's rulings, the §15.4 report sections and the review round (`ENGINE.md` §12.16) |
| 35 | `combine-06-april` | `combine-06-april-regression.test.mjs` | 31 | The Combine 06 April 2026 run and its review (`ENGINE.md` §12.17) |
| 56 | `analysis-contracts` | `analysis-contracts.test.mjs` | — | Deterministic envelopes, UTF-16/structural/OCR/pair anchors, stable ordering/IDs, disabled flags, old/new readers and fresh-process/time-zone replay |
| 57 | `documentation-consistency` | `documentation-consistency.test.mjs` | — | Current engine/taxonomy/detector/findings values and source-derived UI counts |
| 58 | `evaluation-metrics` | `evaluation-metrics.test.mjs` | 116 | Hand-calculated B9 development metrics, direct-call validation, bounded identifiers/diagnostics and early resource rejection, minimum-cost and scope-aware matching, distinct evidence locations, one-to-one evidence credit, UTF-16/normalization alignment, incomplete-pair exclusion, pairs, Unicode, negative documents, failures/exclusions, versioned canonical and atomic reports, strict UTF-8 and canonical-directory/symlink-safe CLI handling, and fully normalized encoded-path production isolation |
| 59 | `evaluation-contractnli` | `evaluation-contractnli.test.mjs` | 92 | ContractNLI adapter: pinned release/hashes, UTF-16 spans, conservative mapping, provenance and input safety, annotations, collision-free IDs, bounded shards, generation publication, zip integrity, CLI pipeline |
| 60 | `evaluation-contradoc` | `evaluation-contradoc.test.mjs` | 101 | ContraDoc adapter and dual metrics: verbatim evidence/ref anchoring, mapped scopes, incomplete-pair exclusion, verum_exact metrics with per-document negative-set false positives, published_comparable settings and input limits, generation publication, CLI pipeline |
| 61 | `evaluation-eyecite` | `evaluation-eyecite.test.mjs` | 60 | Eyecite conformance spike: bounded corpus and span validation, strict citation/group/cluster comparison, fixed adapter allowlist, package-pin and resolution-state handling, optional real extraction only for exact pinned installs, portable CLI and atomic-generator guards |
| 62 | `legal-citations` | `legal-citations.test.mjs` | 78 | Neutral citation occurrence core: registry and helper validation, exact spans and IDs, immediate-predecessor Id./exact-caption supra resolution, empty pack selection, envelope validity, engine flag on/off integration, exact failure identity and failed-page coverage |
| 63 | `legal-citations-za` | `legal-citations-za.test.mjs` | 98 | ZA pack fixtures: neutral/reported/docket/SAFLII forms and boundaries, multiword supra, pinpoints, captions, negatives and neutrality, verbatim round-trips, byte-identical replay |
| 64 | `redaction-fixtures` | `redaction-fixtures.test.mjs` | 54 | Phase 3 synthetic redaction corpus: exact UTF-16 ranges, protected verbatim evidence quotes, preserved references, and a fail-closed production-module flag |
| 65 | `pdf-graph` | `pdf-graph.test.mjs` | 28 | QPDF-WASM active graph: asset provenance, 256-MiB memory cap, pre-hash input limit and sentinel, resource limits, opt-in Worker, observations-only module and detector-finding parity |
| 66 | `pr327-review` | `pr327-review.test.mjs` | 40 | Synthetic review regressions for report exclusion, signed-rule masking, WF7, CT52, D02C, admissions and overlapping scans |
| 67 | `detection-credibility` | `detection-credibility.test.mjs` | 146 | Synthetic report exclusion, ledger furniture, contradiction, severity, coverage and narrative-privacy regressions |
| 68 | `finding-verification` | `finding-verification.test.mjs` | 469 | Strict mocked verifier contract, exhaustive status mapping, page-bounded context, quota/retry safeguards, prompt injection, narrative isolation, Section 4 placement, report outcomes and retained G3 candidates |
| 69 | `ots-chain-confirmation` | `ots-chain-confirmation.test.mjs` | 206 | Synthetic receipt paths, independent explorer agreement, calendar fallback and verification status handling |
| 70 | `verify-first-timer` | `verify-first-timer.test.mjs` | 24 | First-time recipient guidance and QR-payload entry points |
| 71 | `verify-gps-visibility` | `verify-gps-visibility.test.mjs` | 6 | GPS opt-in placement, default checkbox markup and disclosure |
| 72 | `verify-receipt-label` | `verify-receipt-label.test.mjs` | 8 | Verification receipt naming and included receipt details |
| 73 | `brief-r-guards` | `brief-r-guards.test.mjs` | 35 | Brief R guards: capture-OCR page classification, CT20/CT37 OCR-variant suppression, the B3 punctuation-twin note, the CT06 entity-overlap guard and analysis findings-table exclusion |
| 74 | `constitution-in-seal` | `constitution-in-seal.test.mjs` | 28 | The Constitution travels inside sealed output: the report's binding-rules section, the Court-Ready Narrative's, the Seal Certificate's constitutional page(s) with per-page seal footers, one source for all of them, exact fidelity to the narrator block (with its two stated departures), the internal weights unprinted; Findings JSON 1.12.0 carries the same block |
| 75 | `seal-cover` | `seal-cover.test.mjs` | 54 | The front-cover code carries the seal record itself (seal id, sealing time, full SHA-512, page total) so a plain phone camera shows it in court; identity/GPS/device only behind the opt-in latch; the record measured before the QR is sized; H→M fallback that never truncates the hash; no frame; the per-page band keeps the short verify link |
| 76 | `evidence-bundle-3` | `evidence-bundle-3-regression.test.mjs` | 61 | The 9 December 2026 run: a licence file number (`E/2025/11/06/0003`) is not a date and the chronology no longer opens in 2003, "i admit" no longer matches inside "i Admitted Attorney" on an oath block, a conditional ("If the files produce a surrender document the incumbent never signed") is not an unsigned agreement, "Admitted Attorney (RSA)" and "declaration by the licensed wholesaler" are not factive commitments, two copies of one form are not coordinated drafting — each beside a positive control; and a narrator reply cut off inside its text field is salvaged instead of returning `no_json` |
| 77 | `narrative-defects-20261210` | `narrative-defects-20261210.test.mjs` | 38 | The 10 December 2026 run: a dotted host is one token (no `www. [AI] jozini. [AI] gov. [AI] za`), an `[AI]` observation must be a complete sentence (no leaked `plainTerms`, no truncated tail), CT55 cannot be proved by a printed statutory form, the chronology cannot open on a threshold or close after the run, a JSON envelope is unwrapped and the repair disclosed, and a repeated sentence prints once. |
| 78 | `transport-furniture` | `transport-furniture.test.mjs` | 35 | The 11 December 2026 case-file run: mail transport is not drafted substance (DKIM, Received chains, MIME encoded words, Exchange containers), a page must carry drafting before CT55 may pair it, a furniture sequence is never the proof of coordination, and a file is not an asset. |
| 79 | `narrative-source-claims` | `narrative-source-claims.test.mjs` | 13 | The record's own advocacy is not the engine's finding: a party's liability claim, a hedged figure, and sealing that "guarantees authenticity" are all dropped from the narrator's voice, while plain dated events, unhedged figures and a truthful description of what the seal does still print. |
| 80 | `verify-certificate` | `verify-certificate.test.mjs` | 159 | The verify page's human certificate: a byte-for-byte match (or a mismatch, or an honest "no comparison was made"), the full SHA-512, the seal, the check time, and the Bitcoin block only when it is confirmed — plus the upgraded `.ots` upload that turns a pending receipt into an anchored certificate. |
| 81 | `southbridge` | `southbridge-regression.test.mjs` | 22 | **The 12 December 2026 run** (§12.39): a Direct Statement Contradiction cited five pages, quoted nothing, and still shipped as ENGINE-VERIFIED with the thesis leg claiming "quoted text on p. 19, 188, 192, 193, 278". A finding with no captured passage is now ENGINE-OBSERVED - NO VERBATIM ANCHOR and fails the thesis leg; an examination limit's anchor is the pages its own statement names, not every page between the first and the last; an 800-character statement ends on a sentence; the narrative's duplicate guard no longer ignores short repeats. |
| 82 | `public-claims` | `public-claims.test.mjs` | 106 | **The 13 December 2026 review** (§12.42): the seal maths were sound but the homepage promised a "constitutional HMAC", PDF/A-3B export, a "Silence Ledger" and that the platform "satisfies all four Daubert criteria" — on a page whose neighbouring card already disclaimed Daubert compliance. No HMAC, no PDF/A writer and no ledger exist in the code. The green tick was described as proof a document is "genuine", although the seal travels inside the file and a re-sealed copy gets its own tick; the receipt is the date proof. The seal page advertised AES-256 for the PDF path, which is RC4-128 revision 3. Also guards the CSP the verify page never had, a metadata-share box that was pre-ticked, two unescaped sinks, and an hourly usage reservation on the nine AI endpoints that had none. |
| 83 | `covered-text` | `covered-text.test.mjs` | 62 | **The December 2026 contradiction-extraction audit, Phase 1** (§12.47): text painted over by a dark box is invisible on the page but still extractable, and the engine read it without saying so. Each such page is now disclosed as a `COVERED_TEXT` context note, never a finding and never repeating the covered text. Guards the geometry (CTM, q/Q, `re` and four-corner paths, Tm/Td/T*/TJ), the colour and alpha rules, what must not count (a background drawn first, underlines, strike-throughs, outlines, clips, translucent, pattern or mid-grey fills, invisible OCR layers, partial overlaps), the work cap and an end-to-end pdf-lib run. |
| 84 | `font-subsets` | `font-subsets.test.mjs` | 33 | **The December 2026 contradiction-extraction audit, Phase 1** (§12.48): a PDF editor that adds or changes text draws it in a new subset of the page's font (`ABCDEF+Calibri` beside `GHIJKL+Calibri`), and the engine never looked. Each page whose content selects two or more tagged subsets of one font is now a `FONT_SUBSET` context note, never a finding and never CT25 (D16 stays as §12.14 (d) left it). Guards tag parsing, `#`-escaped names, untagged fonts (the seal footer's Helvetica), sequential split-font tags (`AAAAAA`, `BAAAAA`), listed-but-unselected fonts, the note's wording and cap, and an end-to-end run. |
| 85 | `sentence-split` | `sentence-split.test.mjs` | 25 | **The December 2026 contradiction-extraction audit, Phase 1** (§12.49): five passes (D03B, D01's conditional-justification pass, D41, D42, D43) cut a page on `/[.!?]+\s+/`, so "Mr. Nortje", "clause no. 4" and "e.g. the" became fragments judged and quoted on their own. Guards `voSplitSentences`: titles, initials, e.g./i.e./cf./v./Pty, reference abbreviations before a number, lower-case continuations; `?`, `!`, ellipses and decimals unchanged; byte-identical pieces on text without those cases; a D42 quote kept whole. Done without an outside library. |
| 86 | `engine-parts` | `engine-parts.test.mjs` | 17 | **Phase 2 of the December 2026 contradiction-extraction audit** (§12.50; build method approved by the founder on 17 December 2026): `forensic-engine-page.js` is assembled from the parts in `src/engine/`. Guards that the committed file is the byte-for-byte join of the parts in `parts.json` order (no transform), that every part is listed once and none is empty, split mid-line or over 64 KB, that each registered detector is defined in exactly one detector part, that the inline engine still matches, and that `src/` is not served. |
| 87 | `mode-disclosure` | `mode-disclosure.test.mjs` | 30 | **Phase 2 of the December 2026 contradiction-extraction audit** (§12.51; mode naming approved by the founder on 17 December 2026, keeping the 7 September ruling: two modes, no switches, the mode card is the disclosure). The two cards on `seal-document.html` are named **Air-gapped** (Seal document: nothing leaves this device) and **Cloud-assisted** (Seal document with forensic report). Every size the forensic-report panel discloses is read from the page constant that enforces it (classification slice, `VO_HUMAN_EXCERPT_CHARS`, `VO_HUMAN_RECORD_CHARS`, `VO_HUMAN_FINDINGS_JSON_CHARS`, `VO_HUMAN_TECH_REPORT_CHARS`, `AI_SWEEP_WINDOW_CHARS`, `AI_SWEEP_MAX_WINDOWS`) and checked against the Worker caps; the providers are named on the card. Caught the panel saying 64,000 characters of bundle text while the page sent up to 196,000. |
| 88 | `hybrid-protocol` | `hybrid-protocol.test.mjs` | 28 | **Hybrid Protocol / AI Paralegal Protocol** (20 December 2026): the canonical five-step text and one-sentence version are present verbatim on `hybrid-protocol.html`, the homepage methodology section and the report methodology; the homepage links the page; the sitemap lists it. |
| 89 | `ots-upgrade-receipt` | `ots-upgrade-receipt.test.mjs` | 23 | **Pending `.ots` upload on `verify.html`** (21 December 2026): a calendar receipt's pending attestation sits after the calendar's own nonce, hash and merkle operations, and the calendar files the upgraded proof under the commitment reached there. The page asked about the bare file digest (never found) and its CSP blocked the calendar the receipt names (`alice.btc.calendar.opentimestamps.org`), so every upload read "could not be reached". Guards `VoOts.upgradeReceipt`: it asks the receipt's own calendar for the commitment, grafts the answer after the pending attestation, is idempotent on a complete receipt, reports pending and offline honestly; and the page's `connect-src` allows the public calendars. |
| 90 | `preliminary-review` | `preliminary-review.test.mjs` | 96 | **The Preliminary Forensic Documentary Review** (21 December 2026, founder rulings 22 and 23; `ENGINE.md` §13.8): a verbatim passage located in the sealed page text is a [D] documented statement; a [D] documented contradiction is two different located passages on two different pages; a same-page, self-comparison, one-sided, unlocated-side or OCR-weighted contradiction keeps its located passages as a statement and its rejected reading with the reason; only an entry with no located passage is [I]; the fact check; duplicate control and its log; the not-found, rejected or not-read ledger; sections 0–13 and Appendices A–G read back from the rendered PDF; Section 0's principle, seal statement, Constitution seals and narrator model; independence PENDING and the final submission gate CLOSED; no severity band; the masthead pattern recognises a re-uploaded review. |
| 91 | `ai-reading` | `ai-reading.test.mjs` | 191 | **The AI reads, the engine confirms** (`ENGINE.md` §13.9, ruling 24): an invented quotation is refused with its reason, an invented figure or speaker is withheld, and a wrong page is corrected; a contradiction the AI raises needs two located passages on two different pages; a forgery suggestion stays a signal; the antithesis pass; the reading windows cover every readable page or name the ones left out; `/api/v1/ai/read` returns proposals only; the review prints the reading, its state and Appendix H, read back from the rendered PDF |
| 93 | `contradiction-learning` | `contradiction-learning.test.mjs` | 89 | Feedback allow-list, the weekly pack and its endpoint (`ENGINE.md` §13.13): a public request writes nothing, free text is never stored |
| 94 | `later-anchor` | `later-anchor.test.mjs` | 124 | A file sealed offline is timestamped when it is checked: only its SHA-256 is sent, SUBMITTED only with a calendar's receipt |
| 95 | `quick-share-files` | `quick-share-files.test.mjs` | 201 | Verify page sharing: the exact sealed bytes, phones that share one file, the verify link, Drive consent, the policy pages |
| 96 | `seal-share-zip` | `seal-share-zip.test.mjs` | 114 | The seal page's ZIP: contents, never the PRIVATE certificate, AES-256 with a password; 117 where 7-Zip is installed |
| 97 | `scan-awake` | `scan-awake.test.mjs` | 29 | A scan on a phone that sleeps or loses its connection waits and carries on (`ENGINE.md` §13.14) |
| 98 | `word-pieces` | `word-pieces.test.mjs` | 14 | A word a PDF draws in pieces is read as one word; a real gap stays a gap (`ENGINE.md` §13.14) |
| 99 | `seal-verify-audit` | `seal-verify-audit.test.mjs` | 51 | Long recordings read in pieces (`ENGINE.md` §13.19), and the seal and verify audit of 24 December 2026: position and device never sent to an AI, voice notes locked with the password, no invented transcript, readable page codes, a changed file never called harmless (`ENGINE.md` §13.15) |
| 100 | `reading-faults` | `reading-faults.test.mjs` | 31 | Words the reader lost, and pictures on typed pages it never read; one that cannot be read reliably is named (`ENGINE.md` §13.18) |
| 101 | `schedule-scan` | `schedule-scan.test.mjs` | 39 | One scan of a schedule of contradictions, and of a document put in already sealed (§13.23): every page read, same-page contradictions, and a narrative that neither loops nor leaves dates out (`ENGINE.md` §13.21) |
| 102 | `case-citations` | `case-citations.test.mjs` | 64 | The case-law citation check: citations of many countries, the court named against the court cited, two AIs that check each other, and a country found on the device (`ENGINE.md` §13.22) |
Rows 36–55 are the later detector, conduct, OTS, timeline, fact-index and cross-document suites;
`run-all.js` is always the authoritative complete production/baseline registry.

The separately gated development registry is `run-development.js`:

| Label | File | Checks | Exercises |
|-------|------|--------|-----------|
| `nine-brain-contracts` | `nine-brain-contracts.test.mjs` | 200 | NB-0 source register and unresolved concordance; NB-1 shared records and bundle evidence resolution; UTF-16/structural/media anchors; semantic run/output/engagement/promotion/audit/guardian reconciliation; malformed-input safety; read-only preview identity/tamper/replay and immutability checks |
| `nine-brain-orchestration-research-legal` | `nine-brain-orchestration-research-legal.test.mjs` | 265 | Exact promoted-candidate audit/guardian lineage; unresolved evidence preservation; B8 media-only views/anchors; unexecuted-analysis coverage; malformed Allen witnesses; unknown-object/equal-amount/formal-domain research guards; consistent oracle universes; B7 recomputed identity, coverage and conflicts reconciliation |
| `nine-brain-verification-adjudication` | `nine-brain-verification-adjudication.test.mjs` | 94 | Bounded quotes/privacy; semantic tamper tests with recomputed identities; trusted review provenance; distinct provider origins/transports; explicit source/context review; process-local shared compare-and-swap dispositions; revision-bound narrative approval and authoritative annex freshness |
| `nine-brain-console` | `nine-brain-console.test.mjs` | 50 | Nine-brain console runner, browser UI, and reset controls |
| `nine-brain-workflow-contract` | `nine-brain-workflow-contract.test.mjs` | 61 | Nine-brain workflow contract and output invariants |

**Writing a regression test:** use the **exact text from the real document** that caused the
failure, not a paraphrase. Every guard in `ENGINE.md` §4 has one, and that is why they have
survived reviewers asking for them to be "simplified".

## Adding a suite

1. Create `tests/<name>.test.mjs` (ES module) or `tests/<name>.test.js` (CommonJS:
   `package.json` has no `"type"` field).
2. Count with `tests/_assert.js` (`ok`, `noThrow`, `throws`, `done('<name>')`). It is CommonJS;
   from a `.mjs` file load it with `createRequire`, as `pages-bridge.test.mjs` does. A local
   `pass` / `fail` pair, as most suites use, works too.
3. End by printing `[<name>] PASS=<n> FAIL=<m>` and exit non-zero on any failure. `done()` does
   both. `run-all.js` reads only the exit status.
4. Add production/baseline files to the `suites` array in `tests/run-all.js`. Add an independently gated development contract to `tests/run-development.js` instead, leaving the production/baseline registry unchanged.
5. Build file paths from the test's own location (`path.join(__dirname, '..', f)`, or
   `import.meta.url` in a `.mjs` file), so the suite does not depend on the working directory.
6. Load shipped code the way the existing suites do. The root scripts load with `require`
   (`forensic-report.js` needs a `PDFLib` stub or the vendored `vendor/pdf-lib.min.js`). The
   Worker is imported as an ES module and called with a mocked `env`. Page-native code in
   `seal-document.html` or `verify.html` is cut out of the page by a marker comment or a known
   line, then evaluated with `new Function` (`rule-classify`, `findings-json`) or in `node:vm`
   (`zip-intake`, `page-boot`).
7. Run the full suite from the repository root, then update the counts wherever they are
   written: this file, `ENGINE.md` (§0 and §10), `AGENTS.md`, `REFERENCE.md`, `README.md` and
   `DEPLOYMENT.md`.

## Notes

- `seal-document.html` carries `analysis-contracts.js`, `analysis-config.js`,
  `forensic-engine-page.js`, `forensic-report.js`, `seal-guard.js`, `ots-proof.js` and
  `pdf-encrypt.js` inline, between `VO-INLINE` markers. It fetches
  `/forensic-engine-page.js`, `/forensic-report.js` or `/ots-proof.js` only if the inline copy
  did not define its global (`voEnsureForensicScripts`). The tests load the root files;
  `inline-scripts` proves the inline copies match them. Edit the source file, then re-splice the
  inline copy (`ENGINE.md` §9); `inline-scripts` fails until you do. The engine's own source is
  its parts in `src/engine/`: edit the part and run `npm run build:engine` first; `engine-parts`
  fails while the assembled file and the parts differ (§12.50). There is no
  `forensic-engine.js` in this repository.
- `runForensicEngine`'s raw-text fallback calls `extractPdfText`, a global defined in
  `seal-document.html`; the pipeline test stubs it.
- Test inputs are built in the test files: verbatim strings from the real bundles, and synthetic
  bytes. The only PDF fixture a suite reads from disk is `forensic_test_document.pdf` at the
  repository root (`engine-perf`). `.assetsignore` keeps it, and `greensky-ocr-verify.pdf`, off
  the site.
- `page-boot` still runs the page's inline script in Node's `vm`, with pdf-lib absent, to catch
  the frozen-page regression. `tests/browser/` adds real Chromium, Firefox and WebKit boot,
  synthetic-PDF seal and root-`verify.html` checks. Browser tests read the result state rather
  than merely reaching `showResults`, block unexpected network egress, and retain only synthetic
  failure artifacts for three days in CI.
