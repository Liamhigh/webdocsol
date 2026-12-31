# The Verum Omnis Forensic Engine — Definitive Reference

> **This repository's engine is the reference implementation.** Where any other surface
> (Android `1verum`/`cursorfu`, the Fraud Firewall `firebase`) disagrees with it, **this
> engine is correct** and the other surface is the one to fix. Every hard lesson from real
> evidence bundles is encoded here and locked by tests.

**Engine:** `forensic-engine-page.js` — `VO_ENGINE_VERSION = '5.7.6-web'`
**Report:** `forensic-report.js` — `ENGINE_VERSION = '5.7.6-web'`, report builder v1.3.1.
**Findings JSON:** v1.15.0, built by `buildFindingsJson` in `seal-document.html`, not by either
script (verifier provenance is report-only; the proposed `analysis_extensions` v0.1.0 is not emitted in production; 1.15.0 adds `source_files`, the sealed files of the run in page order when one of them came in already sealed, `[]` otherwise (§13.12); 1.14.0 adds `extraction_gaps` and `extraction_gap_count`, the run's extraction limits for human review, never findings (§12.45); 1.13.0 adds `advisory_layer_disclosure` and `b9_candidates_evaluated`, sealing the B9 file hash and deterministic outcomes without adopting raw recommendations; 1.12.0 adds the `constitution` block - the instrument, the governance charter and the sixteen binding rules plus Article X - under the founder ruling of 8 December 2026, §12.31; 1.11.0 adds the sealed conduct ledger and structured conduct-finding payloads; 1.10.0 added
the well-formedness gate and serial-stage trace; 1.9.0 added `cross_document_observations` with a
byte-faithful `quote_verbatim`; 1.8.0 added `candidate_law`)
**Host page:** `seal-document.html` (the engine, the report, two analysis contracts and three helper scripts are
inlined — see [§9 Inlining](#9-inlining))
**Governing law:** Constitution v6.1 (engine operating instrument, seal `VO-9E51D3F507E6`);
Constitution v8.0 (governance charter, seal `VO-9A4F3C5E825C`)

---

## 0. If you read nothing else

1. **Do not "simplify" a guard.** Most odd-looking conditions in this engine exist because a
   real bundle produced a false finding. §4 lists the founding guards, each with the case that
   caused it; the guards each later real-bundle run added are recorded in that run's section
   (§12.10–§12.17) and pinned in `tests/annexure-eb-regression.test.mjs` (the Greensky
   re-run's in `tests/greensky-regression.test.js`, the evidence-bundle-7 run's in
   `tests/evidence-bundle-7-regression.test.mjs`, the Combine 06 April 2026 run's in
   `tests/combine-06-april-regression.test.mjs`).
   Removing one re-introduces a false statement of fact under seal.
2. **Precision beats recall here.** A missed contradiction is a gap; a false contradiction is
   a lie in a court document. Recall is the AI layer's job: on the website the advisory review
   (`/api/v1/ai/assess`) raises AI candidates and Brain 9 (`/api/v1/ai/sweep`) feeds misses to
   the signed-rule loop (§12.7–§12.9); neither ever becomes a sealed finding, and neither ever
   removes or changes one (founder ruling, 5 October 2026, §12.16).
3. **Every finding must be anchored** to quoted text and a page. Unanchorable content findings
   are dropped, not demoted (`voEnforceAnchorRule`).
4. **No scores, no bands, no hedging** in anything a reader sees (Prime Directive 16, §6).
5. **`node tests/run-all.js` must be green and `npm run check` clean before every push.**
   102 registered suites — the 55-suite audited baseline of 15 November 2026 plus 47 suites added since, including 1 Phase 0 contract suite, 4 Phase 1 evaluation suites, 2 Phase 2 citation suites, 1 Phase 3 redaction-fixture suite, 1 Phase 4 active-graph suite, 1 PR #327 review suite, 1 detection-credibility suite, 1 OTS chain-confirmation suite, 1 OTS receipt-upgrade suite, 3 recipient-UX suites, 1 Brief R guard suite, 1 constitution-in-seal suite, 1 seal-cover suite, 1 evidence-bundle-3 suite, 1 verification-certificate suite 1 Southbridge regression suite, 1 public-claims suite, 1 covered-text suite, 1 font-subset suite, 1 sentence-split suite, 1 engine-parts suite, 1 mode-disclosure suite, 1 hybrid-protocol suite, 1 preliminary-review suite, 1 ai-reading suite, 1 contradiction-learning suite, 1 later-anchor suite, 1 quick-share suite 1 share-ZIP suite and 1 reading-faults suite, 1 schedule-scan suite, 1 case-citations suite; many exist solely to stop the regressions in §4 and §12.
6. **The report leads with the Constitution's §15.4 template** (§7): cover, contents, sections
   1–7, then the annexes with the plain-language pages first. That order is a founder ruling of
   5 October 2026, not a layout preference. No report calls a finding "verified" (§12.16).
7. **No regex lookbehind** (§4.16). None remains in production inline sources or the seal page;
   Safari < 16.4 throws at parse time and the whole scan dies silently.
8. **Tamper-evident, never immutable.** A SHA-512 fingerprint makes a change detectable; it
   does not prevent one. OpenTimestamps proves a file existed no later than the confirming
   Bitcoin block, never the device clock. No report, certificate or prompt may say a record
   "cannot be altered".
9. **The engine never reads the clock.** The seal page passes the analysis instant as
   `opts.referenceTime` (§8).

---

## 1. Pipeline

```
PDF bytes + pdf-lib PDFDocument (+ opts.referenceTime from the seal page)
  ├─ extractPageText()               text per page: pdf-lib content-stream decoding with ToUnicode CMaps
  ├─ window.voOcrRescuePages()       seal-page hook: on-device OCR (pdf.js render + tesseract.js) for image-only pages, and the pictures on typed pages (§13.18)
  │                                  (whole-document raw scan, extractPdfText, if per-page text fails)
  ├─ voCacheDocSegs()                source document boundaries read before any page is replaced by a placeholder
  ├─ voExcludeTemplatePages()        pages carrying the Verum Omnis analysis-template masthead, excluded in place
  ├─ voExcludeSecondaryReportPages() a prior Verum Omnis report bound into the bundle, excluded in place
  ├─ voNoteAiCompiledSummary()       an AI-compiled summary is scanned but disclosed as secondary
  ├─ voExcludeFooterOnlyPages()      pages whose only text is a seal footer
  ├─ voStripSealFurnitureBlocks()    this platform's own seal footers and manifest blocks removed before detection
  ├─ voSecondaryPages()              pages of extracts, commentaries and a party's submission about other sealed records
  ├─ voMarkdownAnalysisPages()       pages carrying chat-style markdown (bold runs, ## headings): a rendered AI or chat analysis (§12.15)
  ├─ citations module (flagged)      only when opts.modules.citations is true: the neutral occurrence core
  │                                  (legal-citations.js) runs over the final page texts behind the caller's explicit
  │                                  jurisdiction packs and records a module envelope in result.moduleResults.citations
  │                                  (observations only — the envelope's findings array is always empty; §8)
  ├─ main detector run-list           62 registered entries, each returns findings[] (§3)
  ├─ contextOnly split               CT38 / CT43 breadth notes go to the engine notes, never the findings
  ├─ voDatedAfterReference()         a first-page "Date:" later than opts.referenceTime's day becomes an engine note
  ├─ D37 catch-all                   reads the other detectors' findings
  ├─ detectSerialPatterns()          17 multi-stage patterns, 3-page window
  ├─ voDemoteSecondarySource()       findings wholly on secondary pages become leads in the engine notes
  ├─ voRunPackageRules()             signed rule package from globalThis.voRulePackage, additive (§12.7); inert when absent
  ├─ voDigitalForensicsScan()        raw PDF structure: revisions, saves after signing, embedded files
  ├─ dedupe + MAX_PER_TYPE = 25      verbatim repeats and over-cap findings withheld, and disclosed
  ├─ voBackfillPageAnchors()         pins each finding to the page(s) its evidence resolves to
  ├─ OCR consequences                CT15/CT22 read below OCR confidence 60 become notes; voCapOcrFormatFindings holds OCR-only findings
  ├─ voEnforceAnchorRule()           unanchorable content findings move to the notes (§5)
  ├─ voAnchorEnrich()                WHO / WHERE / WHAT / WHEN / provision per finding
  ├─ voDetectSwornPages()            oath language per page; findings on those pages get swornContext (§4.18)
  ├─ internal weighting              per-type confidence, overallScore and band: internal only, never printed (§6)
  ├─ false-clean guard               zero findings at < 200 characters a page over >= 3 pages is UNREADABLE, never clean
  └─ generateSummary()               the count and a read-against-the-page instruction, or the clean sentence (never the score, §12.16)
        ↓
   result → seal page: applyBundleMode (§4.8) → AI review / Brain 9 / bounded DeepSeek and Mistral adjudication → buildFindingsJson (v1.15.0; verifier provenance is report-only)
          → forensic-report.js build() → seal()
```

The seal page, not the engine, restores a CropBox that hides part of a page
(`voCropHidesContent`, called by `voNormalizeSealPageBoxes` before stamping).

`runForensicEngine(bytes, pdfDoc, onProgress, opts)` is the single entry point (`opts.referenceTime`, an ISO instant the caller passes, dates the "document dated after its analysis" note; the engine never reads the clock). It is **pure and
deterministic**: no `Date.now()`, no `Math.random()`, no network, no hidden state. Its only
other inputs are two hooks the seal page sets: `window.voOcrRescuePages` (on-device OCR) and
`globalThis.voRulePackage` (a verified signed rule package). Determinism therefore means: the
same text layer, the same OCR text and the same rule package give the same findings. OCR itself
can differ by device (the per-page time limit and the page cap), and the report and findings
JSON name the package applied. With neither hook set (the Node test harness), the results are
the built-in engine's. Same input → same findings, on any device, forever. This is Prime
Directive 4 and it is what makes a sealed report reproducible years later.

**Observed in the field (recorded 2026-08-21, #164, on the engine of that date; the two sealed
reports are not in this repository).** The same three-document bundle was
sealed twice as two separate sealing events and analysed independently; the two sealed reports
carried the same findings at the same page anchors (CT44 at pp. 8 vs 15; CT45 at pp. 11 vs 75
and p. 2; CT09 at pp. 134, 470, 473). Determinism is the property that lets a reader distinguish
a measurement from an opinion — treat any change that could make two runs differ as a
constitutional breach, not a bug.

---

## 2. Contradiction types (CT01–CT62)

62 types, grouped by engine category. `CONTRADICTION_TYPES` in the engine is the source of
truth; `CT_NAMES` / `CT_CATEGORY` / `NARRATIVE_MEANING` in `forensic-report.js` must stay in
step, and `worker/rule-format.md` documents the wire format.

| Category | Types |
|---|---|
| **STATEMENTAL** | CT01 Direct Statement Contradiction · CT02 Numerical Discrepancy · CT03 Date Inconsistency · CT04 Temporal Sequence Break · CT05 Causal Impossibility · CT06 Logical Impossibility · CT07 Scope Creep Indicator · CT08 Term Definition Contradiction · CT51 Billing After Claimed End · CT59 Conduct vs Pleading Contradiction |
| **IDENTITY** | CT09 Identity Contradiction · CT10 Role Contradiction · CT11 Authority Contradiction · CT12 Name Spelling Variation · CT13 Title Inconsistency · CT14 Entity Status Contradiction · CT46 Role / Capacity Contradiction · CT52 Unevidenced Authority Claim · CT62 Common Control Indicator |
| **FINANCIAL** | CT15 Amount Discrepancy · CT16 Currency Mismatch · CT17 Account Number Invalidity · CT18 Bank Detail Mismatch · CT19 VAT Number Invalid · CT20 Registration Number Fake · CT21 Quotation Mismatch · CT22 Financial Calculation Error |
| **INTEGRITY** | CT23 Signature Mismatch · CT24 Metadata Contradiction · CT25 Font Inconsistency · CT26 Format Anomaly · CT27 Layout Manipulation · CT28 Image Integrity Failure · CT29 Timestamp Manipulation · CT30 Version Control Anomaly · CT53 Blank Execution Block · CT54 Unreadable Page |
| **CROSS_REF** | CT31 Cross-Reference Failure · CT32 Source Attribution Failure · CT33 Legal Reference Invalid · CT34 Precedent Violation · CT35 Procedure Breach |
| **CONTACT** | CT36 Address Contradiction · CT37 Contact Detail Mismatch · CT38 Jurisdictional Impossibility |
| **EVIDENCE** | CT39 Chain of Custody Break · CT40 Witness Statement Conflict · CT41 Evidence Tampering Indicator · CT55 Coordinated Drafting Indicator · CT56 Section 12B Predicate Conflict Indicator · CT57 Factive Commitment vs Denial Indicator · CT58 Same-Statement Polarity Conflict · CT61 Horns-of-Dilemma Indicator |
| **DIGITAL** | CT42 Digital Footprint Mismatch · CT43 Document Internal Conflict |
| **FRANCHISE_LEASE** | CT44 Conditional Clause Misinvoked (Lessee/Owner Trap) · CT45 Asset Value Recognised Then Denied (Goodwill) · CT60 Benefit Taken / Burden Denied Indicator |
| **BEHAVIOUR** | CT47 Coercive Conduct Indicators · CT48 Gaslighting / Reality-Denial Indicators · CT49 Blame-Reversal / DARVO Indicators · CT50 Behavioural Pattern Indicator (Signed Rule) |

No built-in detector emits CT12, CT13, CT17, CT21 or CT34; they are in the taxonomy for signed
rule packages and AI candidates.

**Codes are permanent.** `tests/constitution-lock.test.mjs` pins load-bearing codes by name.
An external contradiction database once numbered its own CT23 as something else; two meanings
for one code in a court-facing document is a credibility attack, so renumbering fails the build.

---

## 3. Detector inventory (64 registered entries)

The registry has 47 distinct numeric prefixes (D01–D43 and D61–D64), 46 unsuffixed entries and 18
auxiliary/suffixed entries. The main run-list contains 62 entries; D37 runs separately as catch-all,
and D10A is retained/exported but inactive. Each detector is a pure function returning findings[].
Most take `textBlocks` (one string per page); D15 and D20 take the pdf-lib document, D16 takes
`(textBlocks, pdfDoc)`, and D37 takes `(textBlocks, otherFindings)` after the main run-list.

| Detector | Emits | What it establishes |
|---|---|---|
| D01 `DETECT_DIRECT_CONTRADICTION` | CT01 | The document both affirms and negates the same term |
| D02 `DETECT_NUMERICAL_DISCREPANCY` | CT02 | The same labelled quantity is given two different numbers; the same invoice number totalled at two amounts |
| D03 `DETECT_DATE_INCONSISTENCY` | CT03 | Impossible or conflicting dates |
| D04 `DETECT_TEMPORAL_IMPOSSIBILITY` | CT04 | Event ordering that cannot have happened |
| D05 `DETECT_LOGICAL_IMPOSSIBILITY` | CT06 | Mutually exclusive statements |
| D06 `DETECT_IDENTITY_CONFLICT` | CT09 | Identity details that do not line up |
| D07 `DETECT_ROLE_CONTRADICTION` | CT10 | One party in incompatible roles |
| D08 `DETECT_AUTHORITY_EXCEEDED` | CT11 | Acts beyond stated authority; a signatory whose stated revocation is followed by a later dated act |
| D09 `DETECT_ENTITY_STATUS_FAKE` | CT14 | An entity asserted both active and liquidated/dissolved |
| D10 `DETECT_VAT_INVALID` | CT19 | VAT number not in a valid format |
| D11 `DETECT_REGISTRATION_FAKE` | CT20 | Company registration number not in a valid format |
| D12 `DETECT_BANK_DETAIL_MISMATCH` | CT18 | Conflicting account numbers |
| D13 `DETECT_CALCULATION_ERROR` | CT22, CT15 | Arithmetic that does not add up |
| D14 `DETECT_AMOUNT_ROUNDING_ANOMALY` | CT15 | Amount discrepancies |
| D15 `DETECT_METADATA_FRAUD` | CT24, CT29 | Metadata / timestamp manipulation |
| D16 `DETECT_FONT_ANOMALY` | CT25 | Line-length variance on a page (unsound, and unreachable on production blocks, which carry no line breaks; open with the founder, §12.14 (d): do not revive it by restoring newlines) |
| D17 `DETECT_FORMAT_ANOMALY` | CT54 | Near-empty pages among full ones: examination-coverage limits |
| D18 `DETECT_PAGE_MANIPULATION` | CT27 | Layout / page-number manipulation |
| D19 `DETECT_EVIDENCE_TAMPERING` | CT41 | Explicit tampering indicators in text |
| D20 `DETECT_DIGITAL_FOOTPRINT_MISMATCH` | CT42 | Digital traces inconsistent with claimed origin |
| D21 `DETECT_MISSING_APPENDIX` | CT31 | A referenced annexure that is not in the document |
| D22 `DETECT_INVALID_LEGAL_REF` | CT33 | A cited section that does not exist |
| D23 `DETECT_PROCEDURE_BREACH` | CT35 | Stated procedure not followed |
| D24 `DETECT_ADDRESS_CONFLICT` | CT36 | Conflicting addresses |
| D25 `DETECT_CONTACT_MISMATCH` | CT37 | A lookalike email domain: two domains one or two characters apart, both on native-text pages; two domains under listed restricted government suffixes (gov.za, .gov, .mil, gouv.fr …) are exempt (§12.12 item 5, §12.14) |
| D26 `DETECT_JURISDICTIONAL_ISSUE` | CT38 | Jurisdictional impossibility (**contextOnly**, unscored — see §4.6) |
| D27 `DETECT_CUSTODY_GAP` | CT39 | Chain-of-custody break |
| D28 `DETECT_WITNESS_CONFLICT` | CT40 | Witness statements in conflict |
| D29 `DETECT_SCOPE_CREEP` | CT07 | Scope expanded beyond the original references |
| D30 `DETECT_TERM_DEFINITION_CONFLICT` | CT08 | A defined term given two **materially different** definitions |
| D31 `DETECT_CAUSAL_IMPOSSIBILITY` | CT05 | Received-before-sent style impossibility **inside one sentence** |
| D32 `DETECT_SIGNATURE_ANOMALY` | CT23 | A non-standard signature method (`/s/`, per pro, by proxy), or the record's own words that an agreement was never signed or countersigned (reported as "Unsigned Agreement Stated", a contract question; a category plural is skipped, §12.14) |
| D33 `DETECT_IMAGE_MANIPULATION` | CT28 | Image integrity failure |
| D34 `DETECT_CURRENCY_FRAUD` | CT16 | Currency mismatch |
| D35 `DETECT_VERSION_ANOMALY` | CT30 | Version-control anomaly |
| D36 `DETECT_SOURCE_FAILURE` | CT32 | Source attribution failure |
| D37 `DETECT_INTERNAL_CONFLICT_CATCHALL` | CT43 | Clause-numbering discontinuity (a heading numbered N whose first sub-clause is numbered N+1..N+3 — template-surgery fingerprint, §4.17); plus a breadth note (8 or more finding types) routed to the engine notes, never counted; runs after the other detectors, before the serial patterns, the rule package and the digital-forensics scan |
| D38 `DETECT_CONDITIONAL_CLAUSE_MISINVOKED` | CT44 | A right exercised on a condition the record itself contradicts (the "Lessee/Owner trap") |
| D39 `DETECT_ASSET_VALUE_DENIAL` | CT45 | Value/goodwill recognised in one place and denied in another |
| D40 `DETECT_ROLE_CAPACITY_CONFLICT` | CT46 | A party acting in a corporate capacity while the instrument is personal, or a stated restriction breached |
| D41 `DETECT_COERCIVE_CONDUCT` | CT47 | Coercive conduct indicators in the instrument's own words |
| D42 `DETECT_REALITY_DENIAL` | CT48 | Gaslighting / reality-denial indicators |
| D43 `DETECT_BLAME_REVERSAL` | CT49 | Blame-reversal / DARVO indicators |
| D61 `DETECT_CONDUCT_VS_PLEADING` | CT59 | Conduct established by the record but denied in pleading |
| D62 `DETECT_BENEFIT_BURDEN_ASYMMETRY` | CT60 | A benefit taken while its corresponding burden is denied |
| D63 `DETECT_HORNS_OF_DILEMMA` | CT61 | Two positions that cannot both be maintained |
| D64 `DETECT_COMMON_CONTROL` | CT62 | One natural person named in a signing or representative capacity for two entities the record presents as separate parties — shared control measured, the effect on the separation left to the court |
| D02B/D02C/D02D, D03B/D03C, D04B/D04C, D01B/D01C/D01D, D06B, D07A/D07B, D08A, D09A, D10B/D10C | Auxiliary CT02/03/04/01/09/11/53/54/55/57/58/51 checks | Suffixed registry entries retained by their permanent codes; their exact behavior is locked in the detector suites |
| D10A `DETECT_S12B_LICENCE_PREDICATE_CONFLICT` | CT56 | Retained/exported but not run: CT56 merged into CT61; do not count it as active |

**D38/D39/D40 are generic.** They were derived from the AllFuels/Caltex franchise matter but
contain **no hardcoded parties, names or account numbers**. Never add any — an engine that
names a party in its own code fabricates evidence rather than measuring it.

---

## 4. False-positive guards — DO NOT REMOVE

Each guard exists because a real bundle produced a false finding that a reviewer read as
fabrication. Each is pinned by a regression test using the **exact string from the real
document**. If a guard looks over-complicated, that is the scar tissue; read the case first.

### 4.1 D30 / CT08 — glossary repetition and OCR noise
A definitions chapter restated in an index defines every term twice, **identically** — one run
produced 25 such non-findings. A bundle containing the **same agreement bound twice** then
produced 8 more, because OCR re-read `CALTEX` as `CAL TEX`, `than` as `thari`, `portion` as
`portions`.

**Guard:** definitions fire only when the wording **materially differs** — letters-and-digits
compared over the shared length, requiring **>10% edit distance**. Identical text stays silent;
OCR jitter stays silent; a real rewrite (`Expiration Date` vs `Termination Date`) still fires,
quoting both versions.
**Tests:** `detector-recall.test.mjs` — identical-definition silence, CAL TEX/thari silence,
singular/plural silence, Expiration-vs-Termination still fires.

### 4.2 D09 / CT14 — status words that are not status claims
Five separate false CRITICALs came from this detector:
- `"utilities is to be registered"` (a lease clause) paired with an unrelated case-law mention of liquidation;
- `"registered recorded delivery letters"` (a notices clause);
- `"shall be dissolved by special resolution"` (a dissolution **provision**, not a status);
- `"if the Franchisee is finally liquidated **or** placed under judicial management"` (an insolvency **trigger clause** — evidence-bundle-7 p.72, rated CRITICAL);
- `"AllFuels' position: The operator is "errant" and non-compliant"` (the Public Protector submission, p.13): `\bcompliant\b` matched at the hyphen of "non-compliant" and paired one passage with itself.

**Guard:** a status word counts only when used **about an entity**; delivery-method uses,
provision phrasing (`shall/may/must be …`, `in the event of …`, `upon dissolution`),
conditionals (`if/should/unless/until … is liquidated`) and **or-joined menus of insolvency
events** are all excluded. A status word preceded by "non" and a hyphen, a dash from U+2010 to U+2013, a soft hyphen or
a space is the negation; two status words within 24 characters on one page are one claim; each
passage is snapped to whole words. An asserted status (`was finally liquidated by order of the
High Court`) still fires, quoting both passages with pages, and a company called compliant on
one page and non-compliant on another still fires.
**Tests:** `detector-recall.test.mjs` CT14 block (6 cases) · `annexure-eb-regression.test.mjs` §18.

### 4.3 D12 / CT18 — OCR-shortened account numbers
An 8-digit OCR fragment of a longer account number was reported as a bank-detail mismatch.
**Guard:** `VO_ACCOUNT_MIN_DIGITS = 9`, `VO_ACCOUNT_MAX_DIGITS = 12` (SA accounts run 9–11).

### 4.4 D31 / CT05 — corpus-wide causal matching
The old check ran `before.*received.*sent` across the **entire document as one string**; on a
353-page file those words appear in that order by chance. **Guard:** the impossible ordering
must occur **inside one sentence**, and the finding quotes that sentence with its page.

### 4.5 D21 / CT31 — the "annex ure" split
OCR splits words across lines. A cross-reference check matched fragments like `annex ure` and
reported a missing annexure that was present. **Guard:** the label must be an uppercase or
numeric annexure label; lowercase OCR word-splits are rejected.

### 4.6 D26 / CT38 — cross-border reality is not an impossibility
Naming two jurisdictions in a cross-border matter is normal. **Guard:** emitted as an
**unscored `contextOnly` note**, never a scored finding.

### 4.7 D17 / CT54 — near-empty pages are examination limits, not a verdict
A page with no machine-readable text is most often an **image-only page OCR did not capture**,
not a removed page. **Guard:** the CT54 extraction limit says exactly that and tells the reader to
establish which from the original; it never asserts insertion, removal, alteration or an offence.

### 4.8 Bundle context — structural notes are demoted, not counted as wrongdoing
Compiled bundles repeat page numbers and cross-references. The seal page applies this, not the
engine (`applyBundleMode`, run after `runForensicEngine`): when the case details mark a legal
case file, or the bundle is recognised from its own findings (50 or more pages and at least three
CT27 "appears on multiple pages" findings), CT04, CT08, CT27, CT31 and CT36 findings above
severity 2 are lowered to 2 and tagged `[bundle context: …]`. They are grouped at the end of each table, and the plain-language lead states
they are **not, by themselves, signs of tampering**.

### 4.9 `voDateSortKey` — clause numbers and impossible days are not dates
`clause 1.1.10` was being read as a date ("On 1.1.10 …"). **Guard:** dotted dates require a
4-digit year. Every accepted numeric or month-name date now passes real `Date.UTC` calendar
validation, including month lengths and leap years. A dropped range dash in `3–7 Mar 2025` can
never become `2025-03-37`; an impossible date returns `null`, never a guessed correction.

### 4.10 AI candidates are never findings, and the AI review never removes one
An AI-raised item is **candidate tier**. It is excluded from the engine count, the fact box,
SEALED FINDINGS, the court-ready narrative's [F#] numbering and the plain-language lead, and is
disclosed on its own advisory line (AI-Identified Candidates).
Mixing the two inflates the count and misdescribes the record.

The other direction holds too (founder ruling, 5 October 2026, §12.16): the advisory review
**never removes, changes, truncates or reorders an engine finding**. `aiAssessFindings` returns
copies of the original findings with the model's note attached (`aiAssessed`, `aiReviewNote`);
an UNSUPPORTED verdict is printed as an advisory note in the Findings & Contradiction Matrix
("AI Review Notes on Engine Findings", after the AI-Identified Candidates) and goes to the feedback
loop as `AI_REVIEW_UNSUPPORTED`, so the engine can be improved by a signed rule
or a code change, never by the model's say-so. A candidate that quotes an engine finding on the
same page is a duplicate and is counted, not listed.

### 4.11 D01 / conduct admission — a cause is not an admission
An "admission of conduct" detector that fired on causal wording alone flagged ordinary contract
boilerplate. **Guard:** all four conditions must hold in the same sentence (30–600 characters) — a causal marker
(`VO_CAUSE_RE`: because / since / as a result / due to / owing to / given that / seeing that),
a proceed verb (`VO_PROCEED_RE`: proceeded / went ahead / carried on / continued / concluded /
completed / finalised / finalized / executed, **within 80 characters, with no full stop between**, of deal / transaction / sale /
shipment / order / export / contract / agreement / payment / transfer), a first-person subject
(`VO_SELF_RE`: i / we / me / my / our / us), and **not** boilerplate (`VO_BOILER_RE`: shall /
hereby / whereas / herein / the parties agree). The quote starts at the causal marker when the
cut is more than 30 characters in. The same normalised sentence repeated through an email thread
is counted once. Explicit and conduct admissions are **TENSION** evidence leads, not two opposing
propositions, and are excluded from the dishonesty matrix. A prediction that another person may
later think "I was wrong" is not that person's admission.
**Tests:** `greensky-regression.test.js` · `batch7b-greensky-corrections.test.mjs`.

### 4.12 `secSealedFindings` — SEALED FINDINGS lists only what is established AND anchored
Section 5 once printed 21 findings while the executive summary counted 20, and one entry
rendered as `4. "" — Anchor: —.` — an AI candidate with no quote and no page, printed under
seal as a sealed finding. **Guard:** the section filters out demoted findings, `SERIAL`
aggregates, anything with `source === 'ai'`, anything whose `fmtLocation` is empty or `—`, and
anything whose quoted evidence is empty once punctuation and whitespace are stripped. A count
mismatch between the executive summary and Section 5 is a bug, not a rounding difference.
**Tests:** `legal-analysis.test.js`.

### 4.13 `scrubNarrative` — the §15.2 gate DROPS sentences, it never rewrites them
A worker-written narrative arrived on page 3 carrying `may have`, `appears to` and "red flag" —
§15.2-prohibited language, under seal, in the plain-language section a lay reader reads first.
**Guard:** `VO_BANNED_SENTENCE_RE` drops any sentence containing hedging (may, could, would,
appears to, suggests, indicates, consistent with …), "red flag" / "indicator" / "anomaly", a
score or confidence band in any dress, or person-level judgment (credibility, guilt, innocence,
lied, liar, perjurer, fraudster, defraud…, dishonest…, fraudulently). Headings are gated too;
"May" the month is not a hedge. In counter-narratives, `scrubRebuttals` also removes a rebuttal
whose claim was dropped, and counts it apart. It **drops**
— rewriting a hedge into an assertion would put words in the narrator's mouth that the evidence
may not carry. `voGatePasses` then requires `kept >= 1 && kept >= dropped` — the floor was two
sentences until the founder ruling of 9 December 2026 (§13.6); if the narrative
cannot clear that bar the deterministic narrative is used instead. On the real Greensky
narrative, 4 of 5 sentences were dropped and the gate correctly rejected it.
**Tests:** `legal-analysis.test.js`.

### 4.14 `splitSentences` — a period is not always a full stop
The old naive splitter cut `"Mr. Nortje may have signed it."` into a dangling `"Mr."`, and
turned `R3 800 000.00` into `R3 800 000. 00`. **Guard:** non-terminal periods are masked with
a `VO_DOT` sentinel (U+0001) before splitting and restored after — ellipses, a dot inside a token (a domain, a URL, a file
name), dots inside a quotation, decimals and clause numbers, "p. 99"-style citations, initials,
and the abbreviations in `VO_ABBREV_RE` (titles, company forms, no./nos., v/vs, e.g./i.e./et
al., street words, month abbreviations except May, and citation words: p, pp, para, paras, s,
ss, cl, art, sec, fig, ch, ex). It deliberately errs toward **under**-splitting: a run-on sentence is
ugly, a truncated quote under seal is a misquote.
**Tests:** `legal-analysis.test.js`.

### 4.15 `voDetectDocuments` — a bundle is one document until proven otherwise
Splitting a consolidated bundle on weak signals mislabels which document a finding came from,
which is worse than not splitting at all. **Guard:** ≥ 2 runs, ≥ 3 pages per run, ≥ 50 % page
coverage; below that it returns nothing. See §8.
**Tests:** `greensky-regression.test.js`.

### 4.16 No regex lookbehind
Safari < 16.4 throws on `(?<=…)` / `(?<!…)` at **parse** time, which kills the entire script —
the user sees a scan that silently never starts, not a failed detector. Do not add lookbehind
in any production inline source or `seal-document.html`; the inline-scripts test enforces this.
None remains there. Name and money matching consume the preceding non-letter boundary (or start
at the beginning), and capture group 1 holds the candidate without that prefix. Money also
rejects an underscore as a boundary and resets the global expression before extraction;
`voExtractParties` retains its right boundary and slash/digit fragment guards.

### 4.17 D37 clause-numbering discontinuity — heavily guarded, states only the numbering
Two real MOUs from the same drafter, same year: one numbers VARIATIONS as clause 9 with
sub-clauses 9.1; the other numbers the same heading 9 with sub-clauses **10.1 / 10.2** —
numbering left behind when a clause was carried over from a longer instrument. D37 reports the
discontinuity as CT43. **Guards:** an intervening numbered heading ends the search window
(`9. VARIATIONS … 10. NOTICES 10.1` is ordinary drafting); only the FIRST sub-clause after a
heading is tested (a genuine 9.1 followed by a cross-reference to 10.1 stays silent); the jump
must be forward and between 1 and 3 (an OCR digit swap like `91.2` is excluded); one note per
page. The finding quotes the numbering and **never** says the clause was "cut from" anything,
names a source instrument, or reaches for intent — a test asserts those words are absent.
**Tests:** `allfuels-regression.test.js`.

### 4.18 Oath context — measured, never inferred, and "perjury" never in a detector's evidence
A contradiction anchored inside an affidavit is a materially different fact from one in
correspondence. `voDetectSwornPages` tags pages carrying oath language: **strong** execution
formulae (commissioner of oaths, make(s) oath and say/state, sworn (to) before me, duly sworn,
solemnly (and sincerely) declare/affirm, depose(s) and say/state) tag on their own; **weak**
markers (affidavit, deponent, under oath, I make oath) require two distinct hits, so an index line ("Supplementary Affidavit,
9pp") or a page merely referring to an affidavit is never tagged. Unmarked body pages of a long
affidavit are not tagged — under-tagging is a gap, mis-tagging is a false statement of fact.
Findings on tagged pages get `swornContext = true`; the report renders one factual line ("oath
language appears on the cited page(s)… reserved to the court") plus a candidate-law bullet.
**No detector's evidence string carries the word "perjury"**, and the report source carries it
only inside candidate-law lines; both are locked by tests on the AllFuels fixture. One known
exception is open: the serial pattern SP16 is named "Perjury Documentation Chain", and a
corroborated match prints that name in the engine's evidence and the report's serial sections.
**Tests:** `allfuels-regression.test.js`.

### 4.19 Greensky output review — event semantics and source quality (engine v5.7.1-web)

The sealed Greensky output was preserved unchanged as a historical draft; the correction was made
in the engine for a future scan. `tests/batch7b-greensky-corrections.test.mjs` pins both silence on
the false positives and positive controls for genuine findings:

- **CT59 measures completed payment only.** Invoices, demands, shipment, receipt-of-notice,
  negated payment wording and future payment obligations are not payment performance. This
  includes "payment was not received", "payment was never made" and "payment to be made". A
  named payee must match the event's express receiving direction; payments to another person stay
  silent, and same-day same-value payments to different payees remain separate ledger events.
  Payments cannot prove that an agreement existed or disprove a denial that a present balance is
  due. Six completed payments to the denied payee still fire, including natural wording with a
  decimal amount between the payment noun and verb, as does the genuine long-span rental control.
- **A contradiction needs two direct positions.** Reported denials and reported admissions are not
  paired as one actor's self-contradiction. Negated theft wording is not an allegation, and one
  sentence cannot be split into theft and scam positions. Meeting request/refusal accounts are a
  **TENSION** requiring same-meeting, private/group and timeframe review.
- **Communications and legal acts are not physical assets.** Messages, calls, correspondence,
  resignations, decisions and demands cannot found a CT06 ownership conflict; the genuine camera
  ownership control remains.
- **Boilerplate is not coordinated drafting.** D09A removes standard email confidentiality and
  transmission-error language before its strict near-duplicate comparison. Substantively identical
  letters under different closing hands still fire CT55.
- **Behavioural language needs direct attribution and distinct passages.** Ordinary legal advice
  is not coercion, but mentioning legal advice cannot suppress an independent coercive cue in the
  same sentence. Complainant-side case theories and second-hand narrative attribution are not
  opposing-party reality denial or blame reversal; direct "that is not what was said" wording is
  not misclassified as second-hand attribution. Identical email-thread passages count once;
  direct threat, reality-denial and reverse-victim controls remain detectable.
- **Quotes snap to whole words.** Fixed fallback windows expand to their actual word boundaries
  rather than print fragments as verbatim evidence.
- **Legal verification is per candidate.** A lane answering is not a lane confirming; one
  citation's quorum cannot certify another. A three-lane 2-confirms/1-rejects split is DISPUTED,
  never a verified "quorum 2/2": disagreement excludes the citation and preserves the rejecting
  lane for lawyer review. Any unverified or disputed candidate suppresses the blanket-success
  declaration, and the report renderer independently replaces a stale positive declaration when
  its exclusion list is non-empty.

### 4.20 Court-bundle output review — proposition, source and field discipline (engine v5.7.2-web)

The uploaded 347-page court scan used `5.7.0-web`; its sealed artifacts remain unchanged historical
drafts. `tests/batch7c-court-corrections.test.mjs` reproduces the remaining defects under the
corrected engine and pins the general fixes beside positive controls:

- **Dates require a plausible documentary year.** The year horizon applies to convention detection
  as well as impossible-date reporting. The tail of `Application: E/2024/02/28/0001` cannot establish
  a month/day/year convention. The genuine 28 February 2018 versus 28 February 2019 event-date
  conflict remains unchanged.
- **Legal positions are not assets, and occupation is not billing.** Claims and submissions join the
  non-asset legal-act nouns; an occupation period cannot masquerade as an invoice or monetary charge.
  Genuine camera ownership and post-termination rental controls still fire.
- **A factive denial must deny the committed proposition.** Certificate headings are not factive
  verbs, and numbered or semicolon-separated clauses cannot borrow negation from one another. A
  direct denial of the same proposition remains detectable.
- **Approbate/reprobate requires an existing burden.** Procedural "taken" wording is not possession,
  and refusing to renew, extend or enter a contract is not denying an existing payment/performance
  obligation. Occupation while denying existing rental liability still fires.
- **Status and registration fields are read literally.** Registered ownership is not company-status
  registration; a future deregistration warning is not a present status. CIPC numbers tolerate spaces
  around slashes without consuming adjacent numbers. A natural person's identity number under a
  registration label is a context-only field/labelling note, never a fake-registration contradiction;
  the genuine seven-digit-middle-group CIPC discrepancy remains a Low verification finding.
- **Behavioural indicators require conduct.** Statutory prohibitions, ordinary contractual duties,
  legal/regulatory recourse and second-hand attribution are not coercion. Direct ultimatums and
  concrete threats remain visible.
- **Prior analyses are not primary evidence, and ownership wording needs context.** A
  `VERUM OMNIS — FORENSIC ANALYSIS` masthead and its analytical continuation pages are excluded on
  the same basis as a prior forensic report. Conditional ownership language and "address of the
  owner" notices do not record an acquisition. The source-verified rescan accordingly retains no
  substantive CT44 finding: the distant ownership statement names no party role and remains only a
  context-only verification note. Both CT45 findings are preserved, not suppressed.

---

## 5. The anchor rule

`voEnforceAnchorRule(findings)` implements Prime Directive 2: *if a sentence cannot cite
anchors, it cannot exist.* Content findings without a resolvable page anchor are **dropped**,
not demoted, and disclosed in the report as *"observations recorded here as unanchored
observations, NOT as findings (no anchor, no sentence)"*. The test is the finding's location: a
page ("Page 12", "Pages 3, 7") or a document-structure anchor ("PDF metadata", "PDF structure")
keeps it; anything else, "Full document" included, moves to the extraction notes. The rule is
skipped when the document is a single text block: a one-page document, or the raw
whole-document fallback after per-page extraction failed (that fallback is disclosed). SEALED FINDINGS and the court-ready narrative filter again (§4.12).

---

## 6. Report language — Prime Directive 16 (the Breathalyzer standard)

The report states measurements as fact and leaves the verdict to the court, exactly as a
breathalyzer prints a reading without pronouncing a conviction.

**Prohibited anywhere a reader can see it:**

| Prohibited | Why |
|---|---|
| Scores or percentages (`48/100`) | Ordinal Confidence is *"never expressed as percentages… no false precision"* |
| Confidence bands (`MODERATE`, `HIGH` as confidence) | A finding is established or it is not stated |
| Hedging (`some`, `appears to`, `may`, `possibly`, `likely`, `suggests`) | A measurement does not hedge |
| "How to read this report" | The report must not need a manual |
| A verdict on a named person | Belongs exclusively to the court |

**Required:**
- Opening: `The sealed record of "<doc>" (N pages) contains <count>. The following are established.` — the count
  is `voCountPhrase`'s: `N findings`, whether or not advisory review ran. A finding is never called
  "verified": Prime Directive 13 asks for three independent verifiers; external model assessments are disclosed
  separately and do not replace the engine's evidence requirements or establish a legal conclusion. Where some findings are
  anchored only on OCR-recovered pages or on a secondary source: `N findings: K at full weight, and M anchored
  only on OCR-recovered pages or on a secondary source, whose quoted wording is to be verified against the page
  image or the primary document before it is relied on (C of them held at reduced weight by the engine)`.
- Closing: `These findings are sealed under SHA-512 and <anchorPhrase>: any change to them is detectable, because
  the fingerprint would no longer match<timestampClause>. The verdict on any named person is for the court.` At
  sealing the proof is only submitted, so the seal page prints: `…sealed under SHA-512 and submitted for
  anchoring to the Bitcoin blockchain via OpenTimestamps (the Bitcoin confirmation was pending when this report
  was sealed; the OpenTimestamps proof completes it later): any change to them is detectable, because the
  fingerprint would no longer match, and the OpenTimestamps proof will fix the latest time by which they existed
  once the Bitcoin confirmation completes.` (Never "cannot be changed, altered, or deleted", and never "fixes
  when they existed": a hash makes tampering detectable, it does not prevent it, and OpenTimestamps proves
  existence no later than the confirming block.)
- Clean result: `No contradictions were detected. Every detector ran; none triggered.`
- Every finding anchored to quoted text and a page.

### The AI layer obeys the same rule — because the evidence is sealed

The narrator (`/api/v1/ai/narrate`) is given the reason in full; the advisory reviewer (`/assess`) and Brain 9
(`/sweep`) a one-line version; the court-ready narrator (`/human-report`) the rule alone ("Never hedge sealed
evidence"). The reason is given, not just the rule, because a model that understands *why* complies far more
reliably:

> WHY YOU STATE FACTS: every finding you receive was produced by a deterministic engine from a
> document sealed under SHA-512 (tamper-evident: any change to it is detectable). It is quoted
> evidence bound to a page of that sealed record. It is therefore not a suspicion to be hedged —
> it is a measurement to be reported.

(Until 5 October 2026 the prompts said "anchored to the Bitcoin blockchain" and "a record that
cannot be altered", which overstated the seal: the record is tamper-evident, and at sealing the
anchor is only submitted. `NARRATE_SYSTEM`, `ASSESS_SYSTEM` and `SWEEP_SYSTEM` now say any change
is detectable, and `tests/worker.test.mjs` fails if any of them calls the record unalterable,
immutable or anchored to Bitcoin.)

Concretely, the narrator prompt **bans** `appears`, `might`, `possibly`, `seems`, `could`,
`potentially`, `apparently`, `allegedly`, `suggests`, `indicates`, `may indicate`,
`is consistent with` for anchored facts, and forbids calling an established finding an
"indicator", "red flag", "concern" or "anomaly". The embedded constitution the model reads
carries PD1 in its v8.0 form (no scores, no percentages, **no confidence bands**), and the
severity weights are marked *internal weighting only — never shown to a reader*.
`tests/worker.test.mjs` asserts all of this, so a future edit cannot quietly reintroduce
probabilistic language into the AI layer.

**Two-tier naming.** An engine finding is a **finding**; an AI-raised item is a **candidate**.
The report's AI section is headed *AI-Identified Candidates* and counts candidates, never
findings. Do not blur the two words — the distinction is what keeps the engine count honest.

**Two deliberate exceptions, both mandated by the Constitution:**
1. **Ordinal severity, internal only** — each finding carries a severity of 1–5 (Prime
   Directive 1's ordinal ranking). It ranks what a finding *is*, not the probability that it is
   real. It fixes the engine's order of findings and travels in the findings JSON; no severity
   word (Critical / High / …), no severity column and, since 5 October 2026, no "most serious",
   "by severity", "serious" or "minor" prints either: the report says only that the findings are
   in the engine's fixed order (`VO_ORDER_NOTE`; AGENTS.md ruling 2, §12.16).
2. **Candidate law** — PD16 reserves the legal characterisation to the court, so the reports
   name provisions only as "Candidate law (for counsel to confirm)" (the court-ready narrative
   adds "not a legal conclusion"); the worker's court-ready-narrative gate also admits "may
   constitute" in a candidate-law sentence (§13). The technical report never prints "may
   constitute". The contradiction is stated as fact; what it *is* in law is not.

`overallScore` (and its internal band, `confidence`) still exist **internally** in the engine's
result: they set the `clean` flag and are sent to the narrator as context. Since 5 October 2026
the engine's summary sentence (`generateSummary`) no longer varies with them: it states the
count and the instruction to read each finding against the original page. Neither is in the findings JSON, and neither may ever be
displayed. `tests/legal-analysis.test.js` asserts the absence of `/100` and confidence
bands and will fail the build if either returns.

### The prompt is not the enforcement — `scrubNarrative` is

A prompt is a request; a gate is a guarantee. Everything the worker returns is passed through
`scrubNarrative` (§4.13) **before it is drawn on a page**, and the report falls back to the
deterministic narrative if too much was dropped. When you change the narrator prompt in
`worker/verum-rules.js`, change the gate's expectations in `tests/legal-analysis.test.js` too —
never loosen the gate to let a better-sounding prompt through.

**Overclaim (5 October 2026, §12.16 items 6 and 10).** Beside the §15.2 words, `scrubNarrative`
(through `voSentenceBanned` → `voSentenceOverclaims`) and the Worker's court-ready gate
(`humanOverclaim`, counted as `gate.overclaim`) hold three rules, on the sentence with its
quotations masked: only an [F#] finding is established, proved, revealed, demonstrated, shown or
confirmed (a sentence citing only a page reports what that page states); a contradiction is
stated only with its [F#] (a rebuttal frame excepted; at render time a finding kind's own name,
"Identity Contradiction", is a reference, not a claim); and conduct is never said to be,
constitute, amount to or be committed as fraud, coercion or any offence outside "may constitute"
candidate law — on every line, a stated gap and an [F#] sentence included; since §12.17 an offence
noun in the narrator's own voice is dropped however it is phrased ("a scheme of fraud", "a pattern
of … theft"), unless the sentence is candidate law, names a section or element, a body or a case,
or reports an allegation. Each verb is judged
where it stands: a negation counts only when it governs the verb in its own clause ("no doubt",
"not only" and "cannot be disputed" are not negations); a founding ("established in 2001", "by
deed", "in terms of the Act", "by Mr Smith", never "by the record"), reported speech ("The bank
confirmed receipt", "receipt was confirmed by the bank", "Page 2 shows a payment") and a
provision's own words ("Clause 5 establishes a 30-day notice period") are kept. A heading is held
to the §15.2 words and the offence rule only (`voHeadingBanned`; "WHAT THE FINDINGS ESTABLISH" is
kept, "CONDUCT CONSTITUTES COERCION" is not). Both gates also drop ranking words: "most serious",
"high-severity", "critical findings", "minor findings".

The narrator prompt also carries **FORMAT**, **SYNTHESIS** and **WHY IT MATTERS** rules
(founder request: "it mustn't be a text dump"). `narrativeBlocks` then renders the result as
typed heading / bullet / paragraph blocks. `tests/worker.test.mjs` locks the prompt text so a
future edit cannot quietly delete those rules.

---

## 7. Report anatomy (`forensic-report.js`)

`build(opts)` → main report PDF bytes · `buildNarrative(opts)` → the standalone
plain-language narrative PDF (kept and tested, but **no longer produced by the seal page** since
2026-09-07 — founder: not necessary; the forensic report's Part 1 is the plain-language telling and
the court-ready narrative is the covering document) · `buildHumanReport(opts)` → the court-ready narrative PDF (§13) ·
`seal(pdf, sealOpts)` → sealed PDF: a QR panel ("VERIFY SEAL", top right) and the navy seal footer
on every page, cover included, and the VO-SEAL2 Subject (legacy VO-SEAL when the patch is
impossible); `sealOpts.tag` labels the footer ("FORENSIC REPORT" by default, "NARRATIVE REPORT"
for the court-ready narrative). The QR opens `verify.html?h=<first 32 hex characters of the
SHA-512>&m=<metadata>`. The court-ready narrative's section order is in §13 (cover, contents
page, fifteen contract sections).

**The report leads with the Constitution's template (founder ruling of 5 October 2026, §12.16,
which replaces the story-first order of AGENTS.md ruling 5).** Cover → table of contents → the
§15.4 sections 1–7 → `secAnnexDivider` → the annexes, the plain-language pages first. Prime
Directive 19 asks for the template exactly; do not move the plain-language pages back in front of
section 1 without a founder decision. The plain-language pages are unchanged in content; they are
annexes now, numbered like the rest.

### The cover and the §15.4 template

| # | Section | What it is |
|---|---|---|
| — | **Cover** (`drawCover`) | `CONFIDENTIAL` banner, title FORENSIC EVIDENCE REPORT, subtitle `Findings by Forensic Software — Constitution v8.0 §15.4 Template`, the template's header fields (Timestamp, ISO (UTC); Jurisdiction(s) detected; Case Reference, or "none entered"; Report Type, `opts.coverReportType`; the jurisdiction line names its basis: the sealing location, the engine's findings, or the default home jurisdiction), case or document name, reference, date, source and source SHA-512, the case rows the sealer entered, the `INCOMPLETE READ` warning when pages went unread (§12.10 item 4; the `AI REVIEW NOT RUN` banner was removed on 5 October 2026: no finding depends on the AI), the three provenance lines (forensic software, not a generative AI), and `GOVERNED BY CONSTITUTION V8.0 \| ENGINE INSTRUMENT V6.1`. The verification QR is stamped by `seal()` |
| — | **Table of contents** | Placeholder page, drawn last once real page numbers are known |
| 1 | `secCriticalSubjects` | CRITICAL LEGAL SUBJECTS |
| 2 | `secDishonestyMatrix` | DISHONESTY DETECTION MATRIX |
| 3 | `secNineBrain` | NINE-BRAIN EXTRACTION FINDINGS: every engine finding under exactly one of B1–B7 (`brainOf`, `VO_BRAIN_OF_CT`; v8.0 §2 puts each detector in one brain). The block keeps the template's header ("TAMPER FOUND", "COMMUNICATION GAP FOUND", …) with a Finding line stating the measured fact; a kind no header describes prints as FINDING RECORDED under its brain (`VO_NEUTRAL_BLOCK_CT`: CT23, CT31, CT32 and CT39 in B2, CT37 in B3, CT33 and CT35 in B7, CT07 in B1). Each block's Finding line is `establishesOf`: a measured sentence per kind, the two-positions sentence only for a two-statement kind or two-sided evidence. No finding is set apart "not rendered under a brain"; structural notes of a compiled bundle are named as listed in the matrix. A section with nothing to show (a clean record) still prints its heading and says so; consecutive empty sections share a page (`voEmptyTemplateSection`) |
| 4 | `secTripleVerification` | TRIPLE VERIFICATION SUMMARY: one row per finding (the first 16), Thesis / Antithesis / Synthesis / Status (`tripleVerificationOf`: the Thesis passes on the anchored quote; the Antithesis is INSUFFICIENT when the finding rests on a secondary source or an OCR-recovered page, PASS otherwise; the Synthesis says what survives; the Status is ACCEPTED under the v8.0 §3 consensus rule and REJECTED on any FAIL, each leg with its reason). External model outcomes are never placed in these engine-check rows; configured DeepSeek/Mistral results and unavailable-provider outcomes appear in the Independent Model Assessment subsection, followed by WF1–WF7 container-integrity checks; no report calls a finding verified |
| 5 | `secSealedFindings` | SEALED FINDINGS: "The record contains N findings… The following are established" (§6), file-level findings counted beside the page-anchored list |
| 6 | `secVerdictReservation` | VERDICT RESERVATION |
| 7 | `secDeclaration` | CERTIFICATION, with AI-review effect, provenance and method, WF1–WF7 container-integrity checks in section 4, document fingerprints, OpenTimestamps status and report-seal details; what the seal check alone cannot show (a copy altered and re-sealed with its own hash; compare the delivered file's SHA-512 with the one the sender recorded) |

These headings are constitutional and are **not** renamed for accessibility.

### The annexes, plain language first

`secAnnexDivider`, then in build order:

| Annex | Section | What it is |
|---|---|---|
| plain | **`secExecutiveSummary`** | Source line, an **IN ONE PAGE** box, **The leading findings** (the first three in the engine's order, with *both* halves of a two-sided contradiction printed in full), **Key dates in the record**, **What to do next**, closing verdict reservation. "Key dates" prints with two or more dated events; "What to do next" adds an unread-pages step when pages went unread; the closing says "the documents cannot all be true at the same time" only when a finding has two sides |
| plain | **`secDocumentsInBundle`** | When `voDetectDocuments` recovered document boundaries: which documents are in the bundle, their page ranges, and which findings cross between them (`crossDocNote`) |
| plain | **`secShortVersion`** | Each finding as one line, contradictions split into their two sides by `contradictionSides`, identical lines collapsed into one naming every page |
| plain | **`secNarrative(ctx, data, { title: 'THE STORY IN PLAIN LANGUAGE' })`** | When the worker narrator ran (not the local template) and its draft clears the §15.2 and overclaim gates, it leads as "The analyst's telling", labelled advisory, with the count of sentences removed; the deterministic backbone ("The verifiable backbone: each pattern, anchored") follows, word-for-word repeatable, then "The story the dates tell" when two or more dated findings exist — always structured into headings/bullets/paragraphs by `narrativeBlocks`, never a text dump. It opens with the provenance statement: the findings are the output of deterministic forensic software, not the opinion of a generative AI |
| plain | **`secUnreadPages`** | Every page the engine could not read, named with its reason (`capped` / `noText` / `renderFailed` / `timedOut`), collapsed into ranges by `pageRanges`, with a human-review instruction — plus **PAGES READ THROUGH OCR** (`secOcrProvenance`), pages carrying only a seal footer, the pages set aside before scanning (a prior Verum Omnis report or the analysis template), and the engine notes (`secEngineNotes`). With nothing unread and only notes, the heading is PAGES THE ENGINE COULD NOT USE. No per-word OCR confidence is printed (PD1) |
| detail | `secExecSummary(ctx, data, { noLead: true })` | FINDINGS AT A GLANCE: the IN PLAIN LANGUAGE box ("In plain words, in the engine's order:"), the fact box ("Kinds of finding recorded: N (the engine checks for 46 kinds)" — never "N / 46"), the leading findings and evidence statistics; no severity table and no summary sentence |
| detail | `secAiReview` … `secMethodology` | `secAiReview` (headed FORENSIC NARRATIVE, ENGINE SUMMARY or AI REVIEW; nothing when neither ran) · `secPartyAnalysis` ("Parties named on the pages carrying findings", not a scorecard) · `secStatutoryAnchoring` (person → contradiction → page → candidate law) · `secOffenceMatrix` (with **Elements Evidenced**; the provisions are the union of each finding's own candidate law) · `secActions` (0–14 / 14–90 / 90+ days) · `secMonetaryFigures` · `secEvidenceIndex` · `secMatrix` (with AI-Identified Candidates and "AI Review Notes on Engine Findings" when the review ran) · `secFindingDetails` (F# for anchored engine findings, then P#, the same numbering as the narrator and the court-ready narrative; "Party implicated" only for a declared party named in the finding's own words, otherwise the names on the cited page are stated descriptively; location, legal subject, oath context (§4.18), OCR provenance, the provision the document cites, what it means, the verbatim quote and candidate law) · `secPersonIndex` · `secSerial` (no severity column) · `secTimeline` · `secEvidenceAppendix` · `secEvidenceMap` (Annexure A) · `secConstitution` |

The "HOW ANY CHANGE TO THIS RECORD IS DETECTED" page (`secSealExplainer`) was removed on 5
October 2026: PD20 bars manuals, and section 7 and the closing sentence of SEALED FINDINGS
already say what the seal shows and what it cannot. Display names come from `findingName` /
`ctLabel`: the taxonomy keeps its names in the findings JSON, and two print in measured words
(`VO_DISPLAY_NAME`: CT20 "Registration Number Format Invalid", CT39 "Chain-of-Custody Steps Not
Documented").

### Report facts the engine derives — never the user

The report **must not** rely on the user to name anything. It derives:

- **Parties** — `documentParties` / `effectiveParties` / `effectivePartiesWithRoles` read the
  names out of `anchor.who` on the findings themselves, deduped by `samePartyName`
  ("L. Highcock" and "Liam Highcock" are one party). A report saying "No parties were supplied"
  above a finding that names someone is a bug. The names describe; they do not attribute. A
  finding concerns a party only when the case details declare it and the finding's own words
  name it (`declaredPartyFor`, `partyStronglyNamed`: the whole name, or an initial and the
  surname), a counter-narrative quotes a party only when it is the speaker (`speakerOf`), and
  every other name is printed as "Named on the cited page (descriptive, not an attribution)"
  (§12.14).
- **Jurisdiction** — `detectJurisdictions` sets `home` from the sealing GPS fix using
  deterministic bounding boxes (ZA / AE / GB / US — **no geocoding service**, AGENTS.md
  ruling 6); without a fix, or outside those boxes, home is ZA; every other jurisdiction named in the record becomes a foreign leg.
  `statutesForSubject` lists `[home].concat(foreign)`, home first.
- **Page anchors** — `pageNumbers` / `fmtLocation` are plural- and list-aware ("Pages 11 and 12",
  "Page 89 vs Page 89") and dedupe before printing. `—` in a location field means the finding
  failed the anchor rule and should not have reached the page.

---

## 8. Public API

### `forensic-engine-page.js`
This is `module.exports` (the Node test seam, 80 names). In the browser the engine is not
wrapped in a closure, so every top-level function is a page global; the report, seal-guard,
ots-proof and pdf-encrypt scripts are closures and expose only `window.VerumReport`,
`window.VoSealGuard`, `window.VoOts` and `window.VOEncryptPDF`.

- **Core:** `VO_ENGINE_VERSION` · `CONTRADICTION_TYPES` · `DETECTORS` · `SERIAL_PATTERNS` ·
  `runForensicEngine` · `detectSerialPatterns` · `generateSummary`
- **Extraction:** `extractPageText` · `voParsePages` (page numbers out of a location string) ·
  `_voParseToUnicode` · `_voDecodeHexString` · `_voMapLiteral` · `_voCmapCodeBytes` ·
  `_voGlyphTokens` · `_voMergeGlyphRuns` · `voLooksGarbled`
- **Exclusions and secondary sources:** `voExcludeTemplatePages` · `voExcludeSecondaryReportPages` ·
  `voIsSecondaryReportPage` · `voNoteAiCompiledSummary` · `voIsFooterOnlyPage` ·
  `voExcludeFooterOnlyPages` · `voStripSealFurniture` · `voStripSealFurnitureBlocks` ·
  `voCacheDocSegs` · `voSecondaryPages` · `voSecondarySegments` · `voMarkdownAnalysisPages` ·
  `voSecondaryWhere` · `voIsSecondaryHead` · `voIsSubmissionOnSealed` · `voSubmissionSpan` ·
  `voDemoteSecondarySource` · `voIsStampContext`
- **Anchoring:** `voBackfillPageAnchors` · `voPageForEvidence` · `voPagesForEvidence` ·
  `voFindingPages` · `voEnforceAnchorRule` · `voAnchorEnrich` · `voSentenceAround` ·
  `voSnapWindow` · `voFragmentCut` · `voExtractQuotes` · `voExtractCitations` · `voExtractDates` ·
  `voDateSortKey` · `voDatedAfterReference` · `voStatement` · `voBuildTimeline` ·
  `voBuildPersonIndex`
- **Parties:** `voExtractParties` · `voExtractPersonsFromContext` · `voLooksLikePerson` ·
  `voCleanPersonName` · `voTrimPersonName` · `voBuildNameRoster` · `voEditDistance`
- **Structure:** **`voDetectDocuments`** · **`voDetectSwornPages`** · `voDigitalForensicsScan` ·
  `voCropHidesContent` · `voContentMass` · `VO_NEAR_EMPTY_CHARS` · `voCtById` ·
  `voCapOcrFormatFindings`
- **Rule packages (§12.7):** `VO_RULES_PUBLIC_KEY_ID` · `VO_RULES_ALGORITHM` ·
  `VO_RULES_PUBLIC_KEY_DER_B64` · `VO_PACKAGE_RULE_CONFIDENCE` · `VO_PACKAGE_RULE_MAX_SEVERITY` ·
  `VO_ENGINE_OWN_RULE_GROUPS` · `VO_PACKAGE_GROUP_WINDOW_PAGES` · `voCanonicalJson` ·
  `voSemverNewer` · `voRulePackageShape` · `voVerifyRulePackage` · `voCompileRulePackage` ·
  `voRunPackageRules` · `voRulePagesOf`

**`runForensicEngine(pdfBytes, pdfDoc, onProgress, opts)`** (async). `pdfDoc` is a pdf-lib
`PDFDocument`; `onProgress(done, total)` fires every eight pages (and from the OCR hook);
`opts.referenceTime` is an ISO instant the caller passes (the seal page:
`new Date().toISOString()`). Its Africa/Johannesburg calendar day dates the "document dated after
its analysis" note; without it no such note is made, and the engine never reads the clock. The
result: `engineVersion`, `rulePackage`, `clean`, `unreadable`, `overallScore` /
`maxPossibleScore` / `confidence` (internal only, §6), `totalFindings`, `findings`, `pageTexts`
(never in the findings JSON), `documentMap`, `swornPages`, `timeline`, `personIndex`,
`findingsByType`, `findingsByCategory`, `contradictionTypesUsed`, `serialPatternsDetected`,
`extractionNotes`, `contextNotes`, `referenceTime` (null when none; recorded in findings JSON
v1.6.0 as `analysis_reference_utc`), `ocrPages`, `ocrConfidence`, `footerOnlyPages`, `summary`.

`voApplyFindingClasses(findings, blocks)` requires the source page blocks to verify that two
distinct statements support a `CONTRADICTION` classification. The second argument is required
for that classification; a legacy one-argument call intentionally demotes candidate contradictions
to `TENSION` rather than restoring the former unguarded behavior.

`voDetectDocuments(textBlocks)` recovers document boundaries inside a consolidated bundle from
each document's own numbering: `Page N of M` markers and this platform's own seal footers
(`VO-… | n/N`). A new segment starts when the total changes or the number restarts; the
bundle's own running numbering is ignored, and on a page with nested numberings the smallest
total wins. It needs at least six pages, and is computed once on the unstripped pages
(`voCacheDocSegs`), before the seal furniture is removed. It
requires **≥ 2 runs, ≥ 3 pages each, and ≥ 50 % page coverage** before it reports anything —
below that it returns nothing rather than guess. Titles come from each document's *own* first
page (marker and seal furniture stripped, capped at 58 characters; a title shorter than four
characters is dropped). When numbering does not establish a map, distinct recognised
instrument headings beginning at page 1 can establish estimated ranges of at least three
pages each when a later heading follows an execution block or recurs as a running header;
an annexure marker following an execution block may also start a range. Repeated headings
are not restarts. WF6 labels and discloses those estimated ranges.
`runForensicEngine` attaches the result to its output as
`documentMap`.

The deterministic triple-verification antithesis has no type-specific counter-check:
for every CT it reports secondary-source or OCR limitations when applicable, otherwise
the existing honest "no engine counter-check applies" statement. A detector's own
measurement is not an independent counter-check of itself.

Findings JSON `case_ids` retains its existing string-array shape. Identifiers are
normalized and deduplicated from the extracted page text in reading order; `case_id`
is the first. Each identifier's first source page and exact extracted spelling are
disclosed in the existing `integrity_findings` extraction notes. No match leaves both empty.

**`voDetectSwornPages(textBlocks)`** returns the 1-based pages carrying oath language (guards in
§4.18). `runForensicEngine` attaches the list to its output as `swornPages` and sets
`swornContext = true` on any finding whose anchor page is in it.

### `forensic-report.js` (`window.VerumReport`)
`build` · **`buildNarrative`** · **`buildHumanReport`** · `seal` — plus test seams: `_sanitize` `_cleanQuote`
`_extractParties` `_extractPartiesWithRoles` `_partyRoleMap` `_legalSubjectOf` `_dishonestyOf`
`_listPhrase` `_narrativeMeaning` `_ctNames` `_narrativeMeaningMap` `_plainLeadLines`
`_narrativeBlocks` `_pageRanges` `_fmtLocation` `_pageNumbers` `_scrubNarrative`
`_contradictionSides` `_establishesOf` `_docsForLocation` `_crossDocNote` `_documentParties`
`_effectiveParties` `_effectivePartiesWithRoles` `_splitSentences` `_detectJurisdictions`
`_statutesForSubject` `_subjectOf` `_attributeParty` `_extractMoney` `_rulePackageLine`
`_brain9SweepLine` `_scrubRebuttals` `_isUnsignedStatement` `_declaredPartyFor` `_namedOnPages`
`_hintFor` `_anchorQuote` `_anchorQuotes` `_sameNameVariant` `_anchorPhrase` `_docTitle`
`_mergePersonIndex` `_ocrTouched` `_samePartyName` `_isEngineFinding` `_humanNumberable`
`_speakerOf` `_partyStronglyNamed` `_capText` `_aiSectionName` `_findingName`
`_hasTwoSidedFinding` `_isReducedWeight` `_isCappedWeight` `_voCountPhrase` `_statutesForFinding`
`_engineNotes` `_brainOfCt`

The report is a closure; page code reaches it only through `window.VerumReport`. A
closure-private helper called from the page fails at runtime ("fmtBytes is not defined", #205),
and `tests/annexure-eb-regression.test.mjs` scans the page for such names.

`build(opts)`, `buildNarrative(opts)` and `buildHumanReport(opts)` read the same option bag; the
human report adds `humanSections`, `humanFindings` and `humanProvenance` (§13) and ignores
`aiNarrative` / `aiNarrativeSource` (its prose arrives per section). The seal page calls `build`
and `buildHumanReport` (never `buildNarrative`, retired from the seal page on 2026-09-07) and must
pass `unreadPages`, `ocrPages`, `ocrConfidence` and `gps` to both, or the narrative silently
loses the unread-page and OCR disclosure and the home jurisdiction; `aiNarrative` and
`aiNarrativeSource` go to `build` only (§12.5).

### `legal-citations.js`, `legal-packs.js`, `legal-packs/za.js` (Phase 2, citations module)

The citation occurrence core is a **flagged module**, not a detector: it runs only when
`opts.modules.citations === true` (analysis-config.js; every other module flag still fails
closed). The seal page does not enable the flag in this phase — the module ships dark.

- `VOLegalCitations.runCitationModule(pages, { packs, referenceTime })` runs the registered
  packs over the final page texts (OCR pages keep `extraction.kind: 'ocr'`) and returns a
  frozen module envelope (`analysis-contracts.js`): status `completed`, every page a
  processed coverage unit, `observations` the occurrences, **`findings` always empty** —
  extraction is an observation, never a contradiction. The envelope lands in
  `result.moduleResults.citations`; with the flag off the result carries no `moduleResults`
  key and is byte-identical to the pre-module output.
- An occurrence records the pack and rule id, the kind (`neutral_case`, `reported_case`,
  `docket`, `source_url`, …), the verbatim `raw` text, its exact UTF-16 page span, an
  explicit-components object (nulls, never inventions), a best-effort caption component,
  and a deterministic `vo1|` occurrence id qualified by pack identity. `Id.` resolves only
  to the immediately preceding citation observation when it is a case; `supra` resolves only
  when the exact normalized first-party caption (before `v`) matches. Resolution remains
  `resolved` (one antecedent), `ambiguous` (several) or `unresolved` (none) — never a fuzzy
  score. The implementation digest covers core helpers, pack rule patterns and extractors,
  and declared pack helpers. Only repeated references to the identical pack object are
  collapsed; distinct objects with the same id are rejected. An explicit empty pack array
  completes with zero observations.
- `VOLegalPacks` registers jurisdiction packs (`za` ships first: `[2026] ZACC 1` neutral
  citations, SALR/SACR reported citations with court codes and `at para 12` pinpoints, CCT
  dockets, `Id.`/named `supra` short forms, SAFLII URLs with punctuation-trimmed exact hosts).
  Pack selection is explicit (`opts.jurisdictionPacks`), never
  inferred from IP, region or locale. Statute/section/Act forms stay with the legacy
  `voExtractCitations` until parity is demonstrated.
- A module error (an unregistered pack, a missing script) yields a disclosed `failed`
  envelope with a digest of the exact normalized analyzed pages and every page listed in
  `coverage.units_failed`, even when the contracts script itself cannot load; detection
  continues unchanged. Browser hashing falls back to the loaded analysis contract when Web
  Crypto and CommonJS are unavailable.

---

## 9. Inlining

`forensic-engine-page.js`, `forensic-report.js`, `seal-guard.js`, `ots-proof.js` and
`pdf-encrypt.js`, plus the Phase 0/2 contracts and citation scripts
(`analysis-contracts.js`, `analysis-config.js`, `legal-packs.js`, `legal-packs/za.js`,
`legal-citations.js`), are **inlined** into `seal-document.html` between
`/* VO-INLINE:<file>:START */` … `/* VO-INLINE:<file>:END */` markers, because root-level `.js`
fetches once intermittently returned the home page's HTML (recorded in
`tests/inline-scripts.test.mjs`; the rule stands since the move to Worker static assets, #186) —
a dropped script would mean a silent scan failure.

**Workflow: edit the source file, then re-splice.** `tests/inline-scripts.test.mjs` byte-compares
the copies (note: the inline block excludes the source's trailing newline) and fails on drift.

**The engine is edited as parts (§12.50).** `forensic-engine-page.js` is assembled from the files
listed in `src/engine/parts.json`. Edit the part (`src/engine/NN-name.js`), run
`npm run build:engine` (`node scripts/build-engine.mjs`), then re-splice as below. An edit made to
`forensic-engine-page.js` directly is overwritten by the next assembly, and `npm run check` and
`tests/engine-parts.test.mjs` fail while the file and the parts differ.

```js
// node resplice.cjs  (from the repo root; keep the script outside the repo or delete it after)
const fs = require('fs');
let html = fs.readFileSync('seal-document.html', 'utf8');
for (const file of ['seal-guard.js', 'forensic-report.js', 'forensic-engine-page.js', 'ots-proof.js', 'pdf-encrypt.js']) {
  const START = '/* VO-INLINE:' + file + ':START */\n', END = '\n/* VO-INLINE:' + file + ':END */';
  const src = fs.readFileSync(file, 'utf8').replace(/\n+$/, '');
  const s = html.indexOf(START), e = html.indexOf(END, s);
  if (s < 0 || e < 0) throw new Error('markers missing for ' + file);
  html = html.slice(0, s + START.length) + src + html.slice(e);
}
fs.writeFileSync('seal-document.html', html);
```
Then run `node tests/inline-scripts.test.mjs`. On an unchanged tree the script is idempotent.

The same test also forbids a `<script src="/<file>">` tag for any of the ten, and requires the
seal page's own CT maps (`CTNAME`, `CTCAT`, `CATLAB`, `CATORD` in `buildLocalNarrative`, outside
the inline blocks) to equal `CT_NAMES`, `CT_CATEGORY`, `CATEGORY_LABEL` and `CATEGORY_ORDER`.
Edit those by hand; re-splicing does not touch them.

**Do not** "de-duplicate" the inline copy into a shared module. The duplication is deliberate
and the test makes drift impossible.

---

## 10. Changing the engine without regressing it

Yesterday's extraction quality is the baseline. To protect it:

1. **Add a regression test first**, using the **exact text from the real document** that
   motivated the change. Every guard in §4 has one; that is why they have survived.
2. **Run the full suite and the syntax check** — `node tests/run-all.js` green and `npm run check`
   clean (`node --check` over the ten shipped scripts). Nothing else is acceptable before a push.
3. **Re-splice the inline copies** after every source edit (an engine edit is made in
   `src/engine/` and assembled with `npm run build:engine` first, §9).
4. **Never delete a guard to "increase recall."** If you believe a guard is wrong, prove it
   with the original document text in a test, and say so in the commit message.
5. **Never hardcode a party, name, account number or case fact** into a detector. Detectors
   measure structure; they do not know who anyone is.
6. **New contradiction type?** Add it to `CONTRADICTION_TYPES` (`forensic-engine-page.js`, part
   `src/engine/01-contradiction-types.js`) and,
   in `forensic-report.js`, to `CT_NAMES`, `CT_CATEGORY`, `CT_DETECTOR`, `NARRATIVE_MEANING`
   (test-locked), `LEGAL_SUBJECT_OF`, `DISHONESTY_OF` and `VO_BRAIN_OF_CT`; the last three default
   silently (`CONTRADICTION`, `CONTRADICTIONS`, `B1`), so a missing key mis-files the type rather than
   failing. For a new category, add `CATEGORY_ORDER` / `CATEGORY_LABEL` too (a missing category
   once dropped CT44/CT45 from the matrix, §12.13 item 10). Mirror the names in the seal page's
   hand-kept `CTNAME` / `CTCAT` (and `CATORD` / `CATLAB`) in `buildLocalNarrative`, outside the
   inline blocks (`tests/inline-scripts.test.mjs` pins them). Add it to `OFFENCE_ELEMENTS`,
   `VO_ESTABLISHES` and `VO_TWO_STATEMENT_TYPES` where it fits, mirror any `OFFENCE_ELEMENTS`
   change in the Worker's `HUMAN_PILLAR_TYPES` (`tests/human-report.test.mjs` pins them equal),
   and widen the "CT01-CT62" ranges in the Worker's prompts. Update `worker/rule-format.md` and
   the taxonomy lock in `tests/constitution-lock.test.mjs`, bump `CT_COUNT` (`forensic-report.js`,
   beside `DETECTOR_COUNT` and `SP_COUNT`; `DETECTOR_COUNT` too for a new detector), and
   re-splice the inline copies (§9).
7. **No `Date.now()` / `Math.random()` in analysis paths.** Determinism is constitutional.

### What the tests guard

**102 registered suites** (the 55-suite audited baseline of 15 November 2026 plus 47 suites added since, including 1 Phase 0 contract suite, 4 Phase 1 evaluation suites, 2 Phase 2 citation suites, 1 Phase 3 redaction-fixture suite, 1 Phase 4 active-graph suite, 1 PR #327 review suite, 1 detection-credibility suite, 1 OTS chain-confirmation suite, 1 OTS receipt-upgrade suite, 3 recipient-UX suites, 1 Brief R guard suite, 1 constitution-in-seal suite, 1 seal-cover suite, 1 evidence-bundle-3 suite, 1 verification-certificate suite 1 Southbridge regression suite, 1 public-claims suite, 1 covered-text suite, 1 font-subset suite, 1 sentence-split suite, 1 engine-parts suite, 1 mode-disclosure suite, 1 hybrid-protocol suite, 1 preliminary-review suite, 1 ai-reading suite, 1 contradiction-learning suite, 1 later-anchor suite, 1 quick-share suite 1 share-ZIP suite and 1 reading-faults suite, 1 schedule-scan suite, 1 case-citations suite; recount assertions after any test change).
`tests/run-all.js` is the registry — a new test file that is not registered there does not run.

| Suite | Checks | Guards |
|---|---|---|
| `forensic-engine.test.js` | 509 | Core engine behaviour, extraction quality and OCR regressions |
| `legal-analysis.test.js` | 221 | Party extraction, legal subjects, **PD16 language**, the §15.2 narrative gate, sentence splitting, page anchors, executive summary and SEALED FINDINGS integrity, OCR provenance (PD6) |
| `page-boot.test.mjs` | 102 | The seal page still boots when a library is missing |
| `detector-recall.test.mjs` | 128 | Recall + the §4 false-positive guards, pinned to real bundle strings (incl. the CT11 negation gate, §12.23) |
| `finding-anchors.test.mjs` | 91 | WHO/WHERE/WHAT/WHEN anchoring per finding |
| `worker.test.mjs` | 558 | Worker endpoints, limits, embedded constitution, **narrator prompt locks** (FORMAT / SYNTHESIS / WHY IT MATTERS), pattern-feedback contract, **the §12 institutional-engagement honesty clause** (no court has validated Verum Omnis — seven assertions), **the transcribe contract** (`machineGenerated:true`, clean failures, consent follows the sealing mode — no tick box, and the copy says the audio leaves the device), **the human-report endpoint** (anchor + §15.2 gate counts, temperature 0, no GPS/device, external-provider adapter) and **its gate hardening** (no anchor no sentence, headings gated, the BANNED list enforced, every anchor and quotation spelling checked, sanctioned one-line answers, the fallback budget), **the four-pillars gate** (a pillar claim is held to the elements-table types in every section; knowledge and inducement only as INSUFFICIENT; pillar headings recognised in any dress; findings held at reduced weight evidence no pillar), **the court-recognition ban** (paraphrases of court acceptance dropped, a statute's "admissible" kept), **the template quoting engine findings only**, **the overclaim rule** in the Worker gate and at render time (only an [F#] establishes; a contradiction only with its [F#]; no offence outside candidate law; reported speech and founding dates kept), **the tamper-evident wording of every AI prompt** (§12.16) and **the narrator failure diagnostics** (one metadata-only `[VO-WRITER-ROUTE]` record per failed narrate or human-report model call; no request text in the log; failure responses unchanged) |
| `preliminary-review.test.mjs` | 96 | **The Preliminary Forensic Documentary Review** (§13.8, rulings 22 and 23): the register's hard rules (a located verbatim passage is a [D] documented statement; a [D] documented contradiction is two different located quotations on two different pages; a same-page, self-comparison, one-sided, unlocated-side or OCR-weighted contradiction keeps its located passages as a statement and its rejected reading with the reason; only an entry with no located passage is [I]), the fact check, duplicate control and its log, the not-found ledger, the 0–13 / A–G order read back from the rendered PDF, Section 0's principle, seal statement, Constitution seals and narrator model, independence PENDING and the gate CLOSED, no band, no "perjury", the masthead pattern |
| `ai-reading.test.mjs` | 219 | **The AI reads, the engine confirms** (§13.9, ruling 24): an invented quotation is refused with its reason, an invented figure or speaker is withheld, and a wrong page is corrected; a contradiction the AI raises needs two separate located passages; a forgery suggestion stays a signal; the antithesis pass; the reading windows cover every readable page or name the ones left out; `/api/v1/ai/read` returns proposals only; the review prints the reading, its state and Appendix H, read back from the rendered PDF |
| `human-report.test.mjs` | 124 | **The court-ready narrative** (§13): one section contract in three artefacts, part of "Seal document with forensic report" with no separate switch (since 2026-09-07) and a disclosure that says what leaves the device, the render-time §15.2 gate on every AI section, deterministic fallbacks labelled as not machine-written, seal-guarded delivery, and **the four-pillars map** pinned equal to the elements table (`HUMAN_PILLAR_TYPES` in the Worker = `OFFENCE_ELEMENTS` in the report; knowledge and inducement have no types) |
| `site-serving.test.mjs` | 80 | **The site-serving chain** (DEPLOYMENT.md): the Worker's deny list mirrors `.assetsignore`; every local reference in every page resolves to a served file; the embedded fallback logo and watermark are real PNGs; the image tiers answer in order (assets → repo → KV → embedded) and name themselves; `/api/v1/site/health` reports the tier truthfully |
| `pages-bridge.test.mjs` | 34 | **The www bridge** (DEPLOYMENT.md "The bridge"), a dormant fallback since 2026-09-27 when the www zone route took over: the Pages Function hands every request to the Worker at the same path and query with method, headers and body; redirects pass through; a request marked `X-VO-Chain` is served from static files (no loop); an unreachable Worker falls back to static with an honest header; a missing asset (script, Wasm, image, JSON, `.gz`) that the static host answers with HTML is a 404, never the home page under 200 (§12.45); `functions/` never ships as a Worker asset |
| `zip-intake.test.mjs` | 25 | **WhatsApp chat exports unpacked on-device** (§12.6a): the page's ZIP reader against real archives (stored, deflated, data-descriptor, folder, macOS cruft, encrypted, garbage), expansion into typed Files, only evidence types admitted, documents inside a voice-note export named for a separate seal, the panel note, the .zip picker entry, the 25-note batch, the home-page copy and locally served photos |
| `photo-intake.test.mjs` | 41 | **Photos sealed as documents** (§12.18): the page's converter with the vendored pdf-lib against real images — one page per photo whose content paints the original JPEG byte for byte, the original file's SHA-512 recorded, EXIF orientation (JPEG and PNG, both byte orders) read and all eight cases mapped exactly onto the box, unreadable pictures named, and the intake wiring (selections queued in order; a voice-note batch keeps its screenshots) |
| `greensky-regression.test.js` | 107 | The Greensky bundle: D01 conduct admission (§4.11) and `voDetectDocuments` (§4.15); §9 the 3 October 2026 re-run (§12.15): commodity codes are not dates, a commentator's label is not an admission, markdown analysis pages are secondary, this platform's own seal is not tampering |
| `ocr-rescue.test.mjs` | 79 | OCR fallback path and the **deadline helper** — no unbounded `recognize()` promise |
| `schedule-scan.test.mjs` | 39 | **One scan of a schedule of contradictions, and of a document put in already sealed** (§13.21, ruling 28; §13.23): one continuous document is read on every page and an analysis bound into a bundle is not; cited seal IDs are not the document's own seal; "never cancelled" is not a cancelled licence; two separate passages of one page can be [D]; a narrator that loops, denies the page or leaves dates out is corrected |
| `case-citations.test.mjs` | 64 | **The case-law citation check** (§13.22): citations of many countries with their court and page; the court a page names against the court cited; an invented case refused; two AIs that read apart and check only each other; the country sent and the GPS position never; no judgment opened, and the Report says so |
| `reading-faults.test.mjs` | 34 | **Words the reader lost, and pictures it never read** (§13.18): broken strings, brackets, single-byte letters, ligatures, forms drawn on a page, two-byte literals; screenshots read whole, unreadable ones named |
| `constitution-lock.test.mjs` | 44 | Version chain, seal IDs, taxonomy renumber lock, **governance-first cover** |
| `constitution-in-seal.test.mjs` | 28 | **The Constitution travels inside sealed output** (§12.31): the report's binding-rules section prints all 16 directives plus Article X from one source, the Seal Certificate gains a constitutional governance page, every rule is verbatim from the narrator block (`worker/verum-rules.js` `VO_CONSTITUTION_V6`), the internal severity weights are never printed, and Findings JSON 1.13.0 carries the same block from the same source |
| `seal-cover.test.mjs` | 54 | **The front cover a judge scans** (§12.32): the cover code's payload is the seal record itself — seal id, sealing time with its zone, the full 128-hex SHA-512 and the page total — executed from `voCoverQrText`, so a plain phone camera shows those details without opening a page; identity/GPS/device only behind the `#includeIdentityInQr` latch; the record is measured before the QR is sized so no row is dropped; H-then-M level fallback that never truncates the hash; no frame around the code; the per-page band keeps the short verify link |
| `allfuels-regression.test.js` | 60 | The AllFuels bundle end to end, D37 clause-numbering (§4.17), oath context (§4.18) |
| `annexure-eb-regression.test.mjs` | 515 | **The annexure EB run, its re-run, the evidence-bundle-2-docs run, the evidence-bundle-4-docs run and the Public Protector submission run** (§12.10–§12.14): verbatim glyph extraction (R231.3, t/a, (Pty), slashes, `&`), every false CT01/CT09/CT20/CT23/CT33/CT08/CT18 finding silent beside a positive control, the OCR severity cap, footer-only pages, the honest review labels, the pre-flight and the OCR continue prompt; the embedded-report exclusion, CT44 party alignment, CT08 whole quoted terms, CT04 same-instrument link, no score/band in the template, one count, narrator provenance; the page-level closure lock; one-byte CMaps (a Chrome-printed PDF), font names with hyphens, line-end word boundaries, case numbers are not dates, the AI-compiled-summary note; sealed exhibits are never excluded, seal footers as document boundaries and as text (not CJK), CT02/CT18/CT37 precision, OCR-garbage parties, and the technical report and court-ready narrative rendered and read back: no AI candidate counted as a finding, exclusions disclosed, matched-by wording, the OCR block once; seal furniture stripped with boundaries cached, stamps are not dates, CT20 OCR variants and identity fields, CT08 quote pairs, CT44 object/side/document, CT01 pleadings, CT15/CT22 plausibility, secondary sources, finding dates from the quote's sentence, party stops, and the report read back: matrix category, dropped count, tamper-evidence wording, split counts, trimmed candidate law, rebuttals without orphans; and the Public Protector submission (§18, §18i, §18j): a status word inside its own negation (CT14), two government-suffix domains never a lookalike (CT37), a category plural is not one instrument and quotes are whole words (CT23), titles/addresses/headings are not parties, nesting-aware quotes with WHEN and LAW from the quote's own sentence, a party's submission citing other Verum seals read as secondary up to the first page that opens a new record, the dated-after-analysis note, attribution only to declared parties named whole or by initial and surname, the unsigned-agreement contract shape, the template's own Nine-Brain headers with a Finding line, and the technical report, court-ready narrative, Worker template, anchor certificate and verify.html read back, each confirmed defect of the verification pass pinned with the reviewer's reproduction |
| `evidence-bundle-7-regression.test.mjs` | 51 | **The evidence-bundle-7-docs run** (§12.16), on a synthetic bundle of the same shape built from the bundle's own strings: the CIPC K-form and a bare "CIPC" cue (CT20), a reference to a document that records the custody (CT39), set-aside pages are not near-empty (CT54), a document ends at its stated last page, header words and possessives are not names, the count-only summary sentence, a Verum Omnis analysis's running title is secondary, the lookalike domain still fires end to end, and the technical report read back: §15.4 sections in order, exact verdict reservation, WF1–WF7 and certification material in their sections, no prohibited language in the fixture, no explainer page, no "verified", severity or score words, the Thesis / Antithesis / Synthesis table, every finding under a brain; and §8, the review round: unnumbered runs keyed per run (D30, D04), a report page does not turn the evidence sealed with it into analysis, narrowed D11/D27 skips with positive controls, a clean report keeps sections 1-7, measured Finding lines, the AI-note table, the on-device summary |
| `evidence-bundle-3-regression.test.mjs` | 61 | **The evidence-bundle-3-docs run** (§12.34): a licence file number is not a date and the chronology no longer opens on `11/06/0003` widened to 2003; `i admit` never matches inside `i Admitted Attorney` on an oath block; a conditional is not an unsigned agreement; a qualification and a licence-condition noun are not factive commitments; two copies of one form with the same heading and date are not coordinated drafting; and a narrator reply cut off inside its text field is salvaged rather than returning `no_json` — every false case beside a positive control of the same type |
| `narrative-defects-20261210.test.mjs` | 38 | **The 10 December 2026 run** (§12.35): a dotted host is one token, so `www.jozini.gov.za` no longer splits into four `[AI]` fragments; an observation must be a complete sentence, so a truncated tail and a leaked `plainTerms` key never publish; CT55 cannot be proved by a printed statutory form (the DMRE checklist and the CIPC COR39 field block); the chronology cannot open on a threshold clause or close after the analysis instant; a JSON envelope is unwrapped and the repair disclosed (rule 6); a repeated sentence prints once. |
| `transport-furniture.test.mjs` | 35 | **The 11 December 2026 case-file run** (§12.36): a 597-page email archive produced nine findings of which six were the platform's own house style. Pages 140 and 218 are word-for-word identical (Jaccard 1.000) and 95.5% of their vocabulary is the seal footer that sits on all 598 pages; the other clusters quoted a Drive-folder signature, a DKIM `bh=`/`b=` value, an Outlook `Received` chain and `=?us-ascii?Q?` encoded words as proof of coordination. Mail transport is now stripped by content as well as by line, seal furniture by block, a page must clear a drafting-word floor before it may be paired, and a furniture sequence can never be the shared sequence. CT06 no longer reads a document container (`my forensic file`) as an asset. |
| `narrative-source-claims.test.mjs` | 13 | **The record's own claims are not the engine's** (§12.37): the 11 December 2026 narrative adopted the sealed file's advocacy as fact — "accrued liability at USD 45.9 billion per day", "approximately USD 8.35 trillion in compounded liability", and "guaranteeing authenticity and chain of custody". A page citation does not make any of them the engine's to assert: the third contradicts §30, the second is a hedge on a figure and the first is a conclusion of law, both forbidden by rule 1. |
| `southbridge-regression.test.mjs` | 22 | **The 12 December 2026 run** (§12.39): nine findings, all ENGINE-VERIFIED with triple verification ACCEPTED, and every quoted passage on the page its finding named (14 of 14) — the anchoring was sound, the reasoning was not. A CT01 cited five pages, captured no quotation, and passed with the thesis leg reading "quoted text on p. 19, 188, 192, 193, 278". No verbatim passage, no thesis, and no ENGINE-VERIFIED label. Also: an examination limit's anchor is the pages its statement names (a 274-page range printed as "p. 21, 22, 23 … and 268 more"); an 800-character statement ends on a sentence; the narrative's duplicate guard stops ignoring short repeats (239 × "No account on record."). |
| `public-claims.test.mjs` | 106 | **The 13 December 2026 review** (§12.42): the homepage claimed a constitutional HMAC (no HMAC exists), PDF/A-3B export (no PDF/A writer exists), a Silence Ledger (no ledger exists) and that the platform satisfies all four Daubert criteria -- contradicted by the card next to it, which already disclaimed Daubert compliance. The tick was called proof of a "genuine" document although a re-sealed copy earns its own tick. The seal page called the PDF password path AES-256; it is RC4-128 revision 3. The verify page had no CSP and a pre-ticked share box. Nine AI endpoints reserved no usage. |
| `verify-certificate.test.mjs` | 164 | **The verify page's human certificate** (§12.38): the JSON receipt is for machines, so the page now issues a printable PDF stating the one thing the check established — a byte-for-byte match, a byte-for-byte difference, or that no comparison was made — with the full SHA-512, the seal, the check time, and the Bitcoin block only when two independent explorers agree on it. An upgraded `.ots` can be uploaded to turn a pending receipt into an anchored certificate; pdf-lib is fetched only when the certificate is asked for. |
| `cross-doc-conflicts.test.mjs` | 41 | **Cross-document conflict detection** (§12.22, stage B; wording signed off): same previous owner transferring one vessel to two different people — type A (same date, both new owners named inline) and type B (different dates, chain-of-title gap), both sides quoted and paged; a same-party check (R. Louw ≈ Ritzema Louw) that avoids false conflicts; a legitimate A→B→C chain raises nothing; an analysis/secondary page can never raise one; a labelled-channel forbidden-words guard that filters engine prose only, leaving a verbatim quote (even one containing "valid title") intact; plus the shared negation gate and transfer-local date (§12.23) |
| `scan11-findings-repair.test.mjs` | 24 | **The 368-page scan review** (§12.27): same-matter event pairs, authority versus ownership, genuine goodwill claim/counter-claim pairs, pre-expiry-sale and currency-boundary exclusions, contract-form and annexure context, complaint-summary independence, CT54 extraction limits without candidate offences, and OCR-date quarantine, each beside a positive control |
| `doc-fact-index.test.mjs` | 27 | **Document fact index** (§12.21, cross-doc stage A): page classification (ownership-notice/sale/swap/lease/permit/certificate/correspondence/analysis-secondary) and page-anchored fact extraction (vessel, parties + owner direction, date, amount, right, company reg) with a verbatim quote; descriptive only; secondary/analysis pages excluded from the record set |
| `timeline-dates.test.mjs` | 17 | **Timeline date extraction** (§12.20): dates in the page text (text layer and OCR) become ordered, page-anchored events, not only dates a finding carries; impossible dates are excluded and never guessed; a finding date and the same calendar date in the text on one page are one event; finding-only when no page text is passed |
| `louw-naidoo-regression.test.mjs` | 14 | **The Louw v Naidoo run** (§12.19): D06/CT09 identifier-type classification (an SA ID typed solid and spaced is one id; a fishing right `LF…`, a vessel `DTD…` and a company registration are not identities; a `said` pair fires only for the same resolved person) and D25/CT37 cluster de-duplication (one finding per lookalike cluster; a two-domain cluster keeps the original wording), each beside a positive control |
| `combine-06-april-regression.test.mjs` | 31 | **The Combine 06 April 2026 run** (§12.17): the late secondary-source pass (lead only when every page is secondary; a record page keeps full weight), OCR pages from the `[OCR]` prefix, rule (a) page by page, per-instrument dates and one-document comparisons (D03, D04), scanned pages OCR could barely read (D17 CT54 hand-over, with D08A CT54 preserved), person and company registration fields (D11), two properties, OCR re-reads and longer terms (D30), conditional ownership (D38), one agreement per trap (D39), each beside a positive control |
| `rule-package.test.mjs` | 142 | **Signed rule packages on the website** (§12.7): canonical JSON byte-equal to the Worker's, the pinned key equals `worker/public-key.der.b64`, sign/verify with every refusal reason, compilation skips the engine's own vocabulary, additive page-local application with withholding and caps, the engine inert without a package, the page's fetch/cache/await/report wiring, and the hybrid fixes (verdict shape, anchored AI candidates, feedback). |
| `crop-normalize.test.mjs` | 203 | CropBox normalisation, **seal band geometry** (pages extended, not overlaid), **share ordering**, ZIP validity/determinism, the **seal-certificate privacy boundary** (§12.6), and the **voice-note path** (§12.6a): as-is sealing, manifest parsing, report hard rules, transcription consent (follows the sealing mode since 2026-09-07), ordering and honesty |
| `inline-scripts.test.mjs` | 51 | Inline copies byte-identical to source |
| `seal-guard.test.mjs` / `ots-proof.test.js` | 52 / 16 | "The only genuine Verum output is a sealed output" · OpenTimestamps proof handling |
| `ots-chain-confirmation.test.mjs` | 206 | Synthetic receipt paths, two-explorer agreement, calendar fallback and verification status handling |
| `ots-upgrade-receipt.test.mjs` | 23 | An uploaded pending `.ots` is upgraded at the commitment its own calendar operations reach, not the bare file digest; the answer is grafted after the pending attestation; `verify.html`'s `connect-src` allows the calendars real receipts name |
| `digital-forensics.test.mjs` | 28 | PDF structure and digital-forensics measurements; CT30 revision history read from the file's structure (§12.46) |
| `engine-parts.test.mjs` | 17 | Engine parts (§12.50): `forensic-engine-page.js` equals the byte-for-byte join of the `src/engine/` parts in manifest order; every part listed once, none empty, none split mid-line, none over 64 KB; every registered detector defined in exactly one detector part; parts not served |
| `mode-disclosure.test.mjs` | 30 | Sealing modes (§12.51): the cards are named On this device and Cloud-assisted; every size the forensic-report panel discloses equals the page constant that enforces it and agrees with the Worker caps; providers named; GPS, device and sealer identity never sent; no switch on the cards |
| `sentence-split.test.mjs` | 25 | Abbreviation-aware sentence splitting (§12.49): titles, initials, e.g./v./Pty, reference abbreviations before a number and lower-case continuations stay inside one sentence; text without them splits exactly as before; a D42 quote keeps "Dear Mr. Smith" |
| `font-subsets.test.mjs` | 33 | Font-subset tracking (§12.48): a page drawing text in two tagged subsets of one font is disclosed per page as a context note, never a finding and never CT25; untagged, listed-but-unused and sequentially tagged split fonts do not count |
| `covered-text.test.mjs` | 62 | Covered text (§12.47): text under a dark box painted after it is disclosed per page as a context note, never a finding and never repeated; backgrounds, rules, outlines, clips, translucent and non-dark fills, invisible OCR layers and partial overlaps do not count |
| `pdf-graph.test.mjs` | 28 | QPDF-WASM active graph: pinned assets, 256-MiB Wasm cap, pre-hash input limit and sentinel, input/output/object limits, worker opt-in, observations-only envelope and findings parity |
| `narrate-excerpt.test.mjs` | 16 | AI excerpt building |
| `findings-json.test.mjs` | 100 | Production Findings JSON v1.15.0 incl. the Phase 1 `extraction_gaps` (§12.45: kind order, unread-page dedupe, ambiguous dates, determinism, engine end to end, printed human-review section, never a finding) and the `constitution` block (instrument, charter, binding rules), unchanged finding shape and legacy `independent_verifiers` semantics, no verifier fields or `analysis_extensions`; cross-document observations, candidate law and structured conduct payloads |
| `franchise-lease.test.mjs` | 17 | D38/D39 (CT44/CT45) |
| `wrangler-config.test.mjs` | 40 | **Deploy config drift**: top-level and `[env.production]` bindings match, including the verifier usage Durable Object and SQLite migration; exactly two zone routes, `verumglobal.foundation/*` and `www.verumglobal.foundation/*`, in both environments, zone named, no `custom_domain` |
| `role-capacity.test.mjs` | 13 | D40/CT46, no hardcoded parties |
| `ai-assess-batch.test.mjs` | 20 | Client batching under the worker's body limit; **the AI review never removes or changes a finding** (notes only, original evidence returned, an unreviewed batch adds nothing; §12.16) |
| `finding-verification.test.mjs` | 469 | DeepSeek/Mistral advisory verdicts, strict bounded packets, status mapping, stream and hourly quotas, connect-only retry, injection confinement, duplicate-lane normalization, narrative isolation, Section 4 placement, report provenance and G3-candidate retention |
| `encrypt-detect.test.mjs` / `rule-classify.test.mjs` | 9 each | Encryption detection · deterministic classify fallback |
| `find-seal.test.mjs` / `pdf-encrypt.test.mjs` | 8 each | Seal discovery · real password protection |
| `contradiction-learning.test.mjs` | 89 | Feedback allow-list, weekly pack and its public endpoint (§13.13): nothing written by a public request, free text never stored |
| `later-anchor.test.mjs` | 124 | A file sealed offline is anchored when it is checked (§13.13): digest only, SUBMITTED only with a receipt, the sealing time never proved by it |
| `quick-share-files.test.mjs` | 201 | Verify page sharing (§13.13): the exact sealed bytes, one-file phones, the verify link, Drive consent, the policy pages |
| `seal-share-zip.test.mjs` | 114 | The seal page's ZIP (§13.13): its contents, never the PRIVATE certificate, AES-256 with a password. 117 where 7-Zip is installed |
| `scan-awake.test.mjs` | 29 | A scan on a phone that sleeps (§13.14): limits count time on screen, a call the pause cut off is made again, a dead service is still reported |
| `word-pieces.test.mjs` | 14 | A word drawn in pieces is one word (§13.14), measured by the widths the file gives; a real gap stays a gap |
| `seal-verify-audit.test.mjs` | 51 | The seal and verify audit (§13.15), and long recordings (§13.19): position and device never sent to an AI, voice notes locked with the password, no invented transcript, readable page codes, a changed file never called harmless |
| `verify-first-timer.test.mjs` | 24 | First-time recipient guidance and QR-payload entry points |
| `verify-gps-visibility.test.mjs` | 6 | GPS opt-in placement, default checkbox markup and disclosure |
| `verify-receipt-label.test.mjs` | 8 | Verification receipt naming and included receipt details |
| `voice-crypto.test.mjs` | 7 | `.voice` cross-page encryption |
| `forensic-narrative.test.mjs` | 46 | Deterministic and AI narrative routing, source-verified standalone fallback, per-part backfill, provenance and overclaim controls |
| `event-date-conflict.test.mjs` | 16 | Event/date binding and cross-page conflict controls |
| `term-arithmetic.test.mjs` | 12 | Term arithmetic and date-period reconciliation |
| `batch3-detectors.test.mjs` | 23 | Invoice identity, payment-proof mismatch and document-predates-content detectors |
| `batch4-detectors.test.mjs` | 24 | Theft/scam, direct denial/admission, meeting-account and ownership-attribution controls |
| `batch5-detectors.test.mjs` | 72 | Billing, role, authority, coordination and process-noun detectors with positive controls |
| `batch5f-gate-trace.test.mjs` | 44 | Well-formedness gate, serial-stage trace and engine version contract |
| `batch6-finding-classes.test.mjs` | 34 | Finding classes, demotion gates, clause anchors and OCR reconciliation |
| `batch7-conduct-ledger.test.mjs` | 69 | Conduct-ledger extraction, CT59/60/61/62 dispatch, thresholds and structured payloads |
| `batch7b-greensky-corrections.test.mjs` | 42 | Greensky output corrections (§4.19): calendar validity, completed-payment/payee semantics, direct-source discipline, tensions, boilerplate, behavioural deduplication, quotation boundaries and per-candidate legal-lane declarations |
| `batch7c-court-corrections.test.mjs` | 41 | Court-bundle corrections (§4.20): whole-word admissions, date/reference discipline, legal-act nouns, actual billing, factive denial scope, existing burdens, entity status, registry fields, prior-analysis exclusion, behavioural source quality and ownership context |
| `batch7d-ots-delivered-bytes.test.mjs` | 43 | Delivered-file OpenTimestamps receipts (§12.25): real detached-receipt digest bytes, post-seal/encrypted ordering, QR and Subject scheme markers, direct PDF+receipt compatibility, and legacy QR/metadata/ORIG resolution |
| `engine-perf.test.mjs` | 5 | Per-page extraction does not re-parse the whole PDF |
| `evaluation-metrics.test.mjs` | 116 | B9 development-only hand-calculated detection/localization metrics, full direct-call validation, bounded identifiers/diagnostics and early resource rejection, minimum-cost and scope-aware matching, distinct evidence locations, one-to-one evidence credit, explicit UTF-16 normalization, incomplete-pair exclusion, pair/evidence/page/scope separation, failures/exclusions, versioned canonical and atomic reports, strict UTF-8 and canonical-directory/symlink-safe CLI handling, and fully normalized encoded-path production isolation |
| `evaluation-contractnli.test.mjs` | 92 | B9 development-only ContractNLI adapter: pinned release/hash verification, code-point/UTF-16 span conversion, conservative hypothesis mapping, negative-corpus adaptation, provenance and input safety, annotations, collision-free identifiers, bounded shards and generation publication, exclusion visibility, zip integrity and the CLI pipeline on synthetic fixtures |
| `evaluation-contradoc.test.mjs` | 101 | B9 development-only ContraDoc adapter and dual metrics: verbatim evidence/ref anchoring, mapped scopes, incomplete-pair exclusion, verum_exact anchor metrics with per-document ContraDoc-Neg false positives, published_comparable Judge-then-Find/top-k/0.98-threshold reproduction, bounded external inputs, generation publication, and CLI workflow on synthetic fixtures |
| `evaluation-eyecite.test.mjs` | 60 | B9 development-only Eyecite conformance spike: bounded corpus/span validation, exact bidirectional group and numeric cluster comparison, fixed adapter allowlist, package-pin and resolution-state handling, optional extraction only for exact pinned installs, portable paths, atomic-generator guard, and CLI |
| `legal-citations.test.mjs` | 78 | Neutral citation occurrence core and pack registry: exact spans, pack-qualified IDs, object-identity deduplication, helper-aware implementation digest, short-form resolution, empty selection, envelope validity, immutable disclosed load failures with exact input identity and failed-page coverage, OCR/fallback provenance, flag-off findings parity, and static guards |
| `legal-citations-za.test.mjs` | 98 | South African pack fixtures: neutral and boundary-checked reported citations, multiword Id./supra resolution, CCT dockets, case-insensitive punctuation-safe SAFLII URLs with normalized host metadata, negative fixtures, exact spans, and deterministic replay |
| `redaction-fixtures.test.mjs` | 54 | Phase 3 fixture-only corpus: synthetic contact fields, exact UTF-16 spans, protected verbatim evidence quotes, explicitly preserved references, and redaction-module flag remains disabled |

---

## 11. Where the engine deliberately stops

The deterministic engine has a real ceiling on scanned/OCR'd documents (fuzzy party names,
paraphrased clauses). That ceiling is **by design** the boundary where the hybrid LLM layer
takes over — on the apps, and on the website through the advisory AI review's candidates (§4.10)
and Brain 9's recommendations (§12.8): the model reads difficult documents and raises **candidates**, always
labelled as candidates pending verification, never counted as findings (§4.10).

**Rejected detector requests, recorded so they are not re-litigated:**
- **"Executed before effective date" (CT03/CT04).** Signing before the effective date is the
  ordinary order of commercial practice; a detector firing on it floods real documents with
  false statements of fact. A recall test PINS the silence.
- **A deliverable completed before an "as of" status date.** Status lists report past work;
  nothing is contradicted.
- **Parsing the document's own "(CONTRADICTION)" annotations as findings.** Real evidence does
  not annotate its own contradictions — that pattern exists only in test fixtures, and matching
  it would overfit the engine to its own test data.

When in doubt on this engine: **prefer precision.** Let the hybrid layer chase recall.

---

## 12. The host page (`seal-document.html`) — hard-won behaviours

The engine is only as good as the page that runs it. Most of the following were field failures
reported by the founder; §12.7–§12.9 record his directions of 2026-09-07 (§12.9 runs in the
Worker); §12.10–§12.17 record sealed runs and what their reviews found (§12.16 also the founder's rulings of 5 October 2026). None of them is
decoration.

### 12.1 OCR must never hang

Symptom: "it gets to page three, page four, and it's just staying there forever." Cause: a
Tesseract worker killed by the OS OOM killer leaves `recognize()` as a promise that **never
settles**, so the progress bar stops and nothing times out.

| Guard | Value / behaviour |
|---|---|
| `voOcrDeadline(work, ms, label)` | `Promise.race` against a timer that is **cleared on settle** (an uncleared timer keeps the tab awake). On the page the limit counts time on screen only (`scan-awake.js`, §13.14) |
| `VO_OCR_WORKER_INIT_MS` | 45 000 |
| `VO_OCR_RENDER_MS` | 30 000 |
| `VO_OCR_RECOGNIZE_MS` | 60 000 |
| Worker retirement | a worker that misses a deadline goes into `deadWorkers`, is terminated and removed from the pool |
| Empty-pool exit | when every worker has been retired, OCR stops cleanly instead of looping |
| Raster cap | `Math.min(2.0, 2200 / max(vp.width, vp.height))`, floored at 0.5 — a full-scale bitmap of an A0 page kills the tab before OCR starts |
| Low-memory pool | `navigator.deviceMemory <= 4` → `POOL = min(POOL, 2)` |

Timed-out pages land in the `timedOut` bucket of `_voUnreadPages` (alongside `capped`,
`noText`, `renderFailed`) and are **named in the report** by `secUnreadPages`. A page the
engine could not read is disclosed, never silently dropped.

`setTimeout` here is a deadline, not a clock reading, and does not breach the determinism rule
(AGENTS.md). It is disclosed in the methodology section.

### 12.2 The seal extends pages — it does not overlay them

Symptom: the seal footer and QR panel were printing **over signatures**. Fix: each page is
grown rather than stamped —

```js
pg.setMediaBox(mbox.x, mbox.y - footH, mbox.width, mbox.height + footH + headH);
```

plus a matching `setCropBox`; the footer draws at `footY` and the QR panel at `headY`, both in
the new margin. Never move seal furniture back inside the original media box: that is evidence
under the ink.

### 12.3 Share always saves, and saves exactly once

Two separate field failures, two separate fixes — both easy to undo by accident:

1. **Saves are queued BEFORE `navigator.share(data)`.** Calling them after raced the native
   sheet; on Samsung Internet the download UI dismissed the sheet entirely ("downloads but no
   share sheet"). The share sheet hands copies to another app and some browsers attach only
   part of a multi-file bundle after `canShare()` approved it — with no way to detect what the
   target actually received — so **every share also saves the full bundle for the user's
   record**.
2. **Multiple files save as ONE store-only ZIP** (`voZipBundle` + `voCrc32`, fixed DOS date
   0/33 so the bytes are deterministic). Several simultaneous downloads trip the browser's
   multiple-download prompt, which never persists in incognito ("it asks do you want to
   download").

`fileObj.voBytes` carries the raw bytes synchronously so the ZIP can be built inside the tap
handler — an `await` there loses the user-gesture context.
**Tests:** `crop-normalize.test.mjs` covers the seal bands, the share ordering, and ZIP
validity and determinism.

### 12.4 Anonymous pattern sharing

`shareAnonymousPatterns(fraudResult)` posts pattern metadata — detector ids, contradiction
types, severities and page counts; never document text, names or quotes — to the worker so
the engine's coverage improves as the site is used. Since 2026-09-07 it runs **automatically
in "Seal document with forensic report"** and never in "Seal document" (founder direction:
contradictions, offences and criminals' tactics are not personal information; the disclosure
box says so), to `POST /api/v1/feedback/patterns`. Engine findings travel as their type; a signed-package hit as
`SIGNED_RULE_<id>`; an AI candidate as `AI_IDENTIFIED` (or `_UNANCHORED`) with its type — CT
codes included, because "the engine missed a CT01 here" is the loop's most useful signal (the
old CT01–CT46 exclusion is gone); an eligible Brain 9 recommendation as `B9_EVIDENTIARY_RECOMMENDATION`. A clean scan
sends one `CLEAN_SCAN` marker, a failed scan sends nothing, a SERIAL finding travels under its
serial-pattern name, and one submission carries at most 200 patterns, engine findings first.
`tests/worker.test.mjs` holds both ends of the contract to the four anonymous fields.

### 12.5 Options the host page must pass to the report

`build` and `buildHumanReport` both need `unreadPages`, `ocrPages`, `ocrConfidence` and `gps`
(with `extractionNotes`, `rulePackage`, `rulePackageStatus`, `aiReview`, `classification`,
`serialLabels` and `ots`). `build` also takes `aiNarrative` and `aiNarrativeSource`.
`buildHumanReport` sets both to null itself, because its prose arrives per section
(`humanSections`). Passing them to only one produces a sealed PDF that quietly omits the
unread-page disclosure and the GPS home jurisdiction. `buildNarrative` takes the same options but
has not been called by the seal page since 2026-09-07; it stays in `forensic-report.js` for the
annex path and its tests.

### 12.6 The Seal Certificate never carries identity by default

The Seal Certificate (one page of seal record, plus one or more CONSTITUTIONAL GOVERNANCE pages
since §12.31) once printed the sealer's name, ID number, residential address,
email, device fingerprint and a GPS fix to six decimal places. It was designed as the user's
private copy — but **certificates travel**: they get filed in shared evidence folders next to
the sealed document, and in a live matter every recipient of a distributed folder could read
the block while the sealer was in hiding from some of them.

Now two variants exist. The **default (shareable) certificate carries no identity, no GPS, no
device** — in their place a note that sender identity was recorded and is held privately by the
sealer. A **PRIVATE variant** carries the full block and downloads as
`*-seal-certificate-PRIVATE-do-not-share.pdf`. Two independent latches enforce it: the
shareable build passes no identity options at all, **and** `buildSealCertificate` renders the
block only when `opts.includePrivate` is true — so one future call-site mistake cannot leak an
address into a distributed certificate. The share bundle (`_voShareFiles`) never includes either
certificate. The QR payload was always identity-free by default; the forensic report reduces GPS
to a country-level jurisdiction and never prints coordinates.

A failed PRIVATE build is retried once; if it still fails, the pipeline step reads "private
record failed, see downloads" and the download area shows a visible warning — the private
certificate is the sealer's only custody record of the identity block (#174). The anchor
certificate (`buildAnchorCertificate`, §12.14) takes no identity, GPS or device options at all.
**Tests:** `crop-normalize.test.mjs` (thirteen assertions).

### 12.6a Voice notes and audio are sealed AS-IS, individually

WhatsApp voice notes (`.opus`; older exports `.m4a`/`.amr`/`.3gp`) and other audio evidence
cannot be merged into a PDF or stamped, so audio takes its own batch path (`voSealAudioBatch`,
up to 25 files — raised from 10 on 2026-09-06 when whole chat exports became an input): each file gets SHA-512 + SHA-256, a seal ID, an OpenTimestamps submission, a
QR payload and a shareable Seal Certificate — **the audio bytes are never modified**. The
original file IS the evidence; the certificate and `.ots` receipt carry the seal record.
Mixing audio and PDFs in one seal is refused with an explanation (a PDF bundle merges into ONE
document; audio seals as N individual files). The certificate privacy latch (§12.6) carries
over: identity/GPS/device appear only in PRIVATE certificates, delivered in a separate ZIP
named `-do-not-share`. The UI states the evidentiary rule in terms: *a transcript is not
evidence — the sealed audio is*.

A batch may carry companions: **one WhatsApp chat export (.txt)** and up to twenty-five **images**
(.png/.jpg — screen grabs of the notes, or the export's own photos).

**Chat exports arrive as a .zip and are unpacked on the device (2026-09-06).** Saving voice
notes one by one from WhatsApp defeated most users; *Export chat → Include media* is two taps
and produces a `.zip` holding the chat `.txt` plus every attachment (`PTT-*.opus`, `IMG-*.jpg`,
`VID-*.mp4`, `DOC-*.pdf`, `STK-*.webp`). `voAddFiles` now expands any archive first
(`voExpandZips` → `voUnzip`: central-directory reader, stored and deflated entries, deflate
through the browser's `DecompressionStream('deflate-raw')`; folders, `__MACOSX` and dotfiles
skipped silently; encrypted, over-200-MB, damaged, truncated and unsupported-compression entries
skipped with the reason named in the panel note; a ZIP64 archive or one of more than 2,000
entries refused whole) and hands the resulting `File` objects to the
unchanged intake (`voAddFilesNow`), so a note unpacked from an export is sealed exactly like a
note picked by hand and the single-note path — one recording plus a screen grab of it, the
recording's date verified from its own name and the chat line — is untouched. Only evidence
types are admitted (`VO_ZIP_KEEP_RE`; stickers and contact cards are named in the panel note,
never added); documents inside an export that also holds recordings are listed for a separate
seal rather than silently mixed. Nothing leaves the device: unpacking is local, and the panel
note says so. `tests/zip-intake.test.mjs` builds real archives (stored, deflated, data-descriptor,
folder, macOS cruft, encrypted) and runs the reader headless. They feed the **Voice-Note Evidence Report** (`buildVoiceNoteReport`) — one PDF,
sealed through `VerumReport.seal`, recording per note the fingerprint, seal ID, device-reported
file details, best-effort duration ("not determined on this device" when the browser cannot
decode the codec), and the chat-export line referencing the file, **quoted verbatim**
(`voManifestLineFor` / `voParseWaLine` handle Android and iOS export formats). Hard rules the
report states in its own text, all test-pinned: **no transcription unless the sealer chose
"Seal document with forensic report" (below); nothing identifies who is speaking** (voice attribution is for a witness or the
court); **sender labels come from the chat export, never the audio** (an audio file carries no
sender identity); a recording the export never mentions is disclosed as unreferenced, not
attributed; screenshots are exhibits whose pairing with any recording is left to the reader.

**Transcription is the audio analogue of OCR** (the PD6 provenance discipline that OCR pages
follow, §12.10 item 3) and is the
ONE step where audio leaves the device. Since 2026-09-07 it follows the sealing mode — on in
"Seal document with forensic report", never in "Seal document" — and the voice-note panel says
which, with the words "the audio leaves this device for that step" (the earlier opt-in checkbox is
gone; founder direction item 12). The pass runs **after every recording is
sealed** and indexes `reportItems[ti].file` — never the raw selection, because `reportItems`
only holds files that sealed, and indexing the selection shifts every transcript after a
failed seal onto the wrong recording. The Worker endpoint `/api/v1/ai/transcribe`
(`handleAiTranscribe`, Workers AI Whisper, 8 MB base64 cap, nothing stored) answers with
`machineGenerated:true`, the model name and a reading-aid disclaimer on every success — the
client accepts a transcript **only** when `machineGenerated === true`. In the report each
transcript renders under a **"MACHINE TRANSCRIPT — reading aid, not evidence"** banner with
the verify-against-the-sealed-audio disclaimer; the intro is conditional and honest: with
transcripts it **discloses** them ("At the sealer's explicit request…"), without them the
no-transcription sentence stands. A long recording is sent in pieces (§13.19). Every failure (over the limits, service down, model error) writes a
per-note "the sealed audio is unaffected" line and **never blocks sealing or the report**.

Layout rules (founder spec): within each recording's block the transcript renders FIRST and
the **sending metadata closes the block** — the verbatim chat-export line plus the labelled
sent-by/sent-at. When no export references a file, `voNameDate` reads the WhatsApp naming
pattern (`PTT-YYYYMMDD-WAnnnn`) and the report states the date **as a device-assigned file
name, never as proof of sending time**, and points the reader to the chat export. The
uploader's `accept` list must keep `.txt`, `.png`, `.jpg`, `.jpeg` — mobile pickers filter on
it, and before this a phone user could not select the chat export or screenshots at all.

**Video evidence** (`VO_VIDEO_RE`: .mp4/.mov/.m4v/.webm/.mkv/.avi, or a `video/*` MIME type)
joins the same as-is batch: hashed, sealed, certified and fingerprinted into the report like
audio, never modified — and **never sent for transcription** (the per-note line says so). A
file over 200 MB is refused with an explanation (the ZIP bundle is built in phone memory).
Every report page draws the **globe watermark** at 0.15 opacity via `voEnsureWatermark`
(its absence reads as an unofficial document; a failed fetch never blocks the report). All
report times print **device-local with the IANA zone name plus UTC** (`voDualStamp`) — the
zone is country-level, so it serves court admissibility without disclosing the sealer's
position; GPS coordinates never appear in the report.
**Tests:** `crop-normalize.test.mjs`, `zip-intake.test.mjs`, `worker.test.mjs`.

**Production routing note (2026-08-23, widened 2026-08-30, re-declared 2026-09-07, resolved
2026-09-27):** the
transcribe endpoint once returned `not_found` in production while the code was live in the
`webdocsol` Worker, because a stale dashboard-managed route still pointed API traffic at
the old `verum-rules` Worker (last deployed 2026-07-20). `wrangler.toml` reclaimed first
the transcribe path, then the AI subtree `/api/v1/ai/*`, via the most-specific-route rule.
On 2026-09-06 the retired `verum-rules` and `verumglobal-static` Workers were deleted in
the dashboard and their routes — including the site's — vanished with them, briefly
orphaning the domain. The zone routes declared after that did not take effect at the time
(the probe then read the apex as a mock-up Worker's Custom Domain and www as a Pages custom
domain), so on 2026-09-07 `wrangler.toml` declared the two hostnames as Custom Domains; that
declaration never bound (every deploy's triggers step failed on the existing DNS records).
*Superseded 2026-09-27 (#210):* the outside probe showed the apex was held by the zone route
`verumglobal.foundation/*` on the July Worker `verum-omnis-verify-production`, never a Custom
Domain. The founder re-pointed it to `webdocsol` and added `www.verumglobal.foundation/*` in the
zone's Workers Routes page, with no DNS change. `wrangler.toml` now declares exactly those two
zone routes (zone `verumglobal.foundation`) in both environments, `workers_dev = true` keeps the
workers.dev address on, and `wrangler-config.test.mjs` pins the routes and forbids
`custom_domain`. `webdocsol` serves everything on both hosts (the `/api/*` router plus the
serving chain); the Pages bridge is a dormant fallback (DEPLOYMENT.md "Resolved (2026-09-27)").
Routing was last confirmed from outside on 2026-09-27 (commit 5dfa007); the live dashboard
cannot be checked from the repository. The standing check after any routing change:
confirm `/api/v1/rules/manifest` still answers — the Android app and the fraud-firewall
rule updater hard-code it.

### 12.7 Signed rule packages — the engine-update loop closes on the website too (2026-09-07)

The platform's "self-learning" is a supervised, signed loop, not an engine that rewrites
itself: the seal and verify pages send **anonymised pattern metadata** (§12.4) →
`POST /api/v1/ai/curate` (admin) drafts rule candidates from the aggregate, *draft only* →
a human publishes a package with `POST /api/v1/admin/publish`, which the Worker signs
(RSASSA-PKCS1-v1_5 / SHA-512 over canonical JSON, key `vo-master-1`) and serves at
`GET /api/v1/rules/manifest` → every client verifies the signature against the pinned
public key and applies the package **additively**. The Android app (`RuleUpdateClient`,
`detectDownloadedFraudPairs`) and the fraud-firewall (`ruleUpdate.ts`) did this; the website
sent feedback but never fetched a package. It now does, and what it applies is deliberately
the same thing the app applies:

- **Fetch, verify, cache** (`seal-document.html`, `voLoadRulePackage`): the manifest is fetched
  from the relative path (works on the domain and on the Worker's `workers.dev` address),
  verified with WebCrypto against `VO_RULES_PUBLIC_KEY_DER_B64` (= `worker/public-key.der.b64`,
  test-locked, the same bytes the Android app and the firewall pin), compiled, and the last
  **verified** manifest is kept in `localStorage` and re-verified on every load, so a phone
  that is offline or on a host without the API still applies the newest package it has seen.
  A newer verified package on the device is never downgraded (the Android version gate).
  The scan awaits the decision (bounded, 8.5 s) so the report names exactly what applied.
- **Compile** (`voCompileRulePackage`, mirrors `RuleProvider.kt`): opposing-phrase pairs from
  `fraud_keywords[].pairs`; flat strings from `[].terms`; `behavioral_markers[].keywords`;
  everything else counted. The seed's twelve groups (`VO_ENGINE_OWN_RULE_GROUPS`, FK01–FK12,
  each with a built-in `source_detector`) are **skipped**: the seed package is the engine's
  vocabulary exported for the apps, and applying it again would be a looser second copy of D01
  without its subject alignment (§4.12). Every other group is applied — including a curated
  group that merely labels a built-in detector (v1.1.0's FK13/FK14 say `D37` because they
  *produce* CT43, not because they came from it). The package adds what the engine does not
  know.
- **Apply** (`voRunPackageRules`, after every built-in detector and the serial patterns): a pair
  fires once per page where both phrases sit inside one 80-character passage (D01's window;
  a phrase that only occurs inside its opposite, "paid" in "not paid", does not count) and no
  built-in finding of the same type already reports that page (withheld, and counted). Type =
  the rule's `produces` when it is a known CT id, else CT43; severity ≤ 3 and weight 0.5
  (Android: MODERATE); at most 25 per scan; then the normal dedupe, page anchoring, anchor
  rule and scoring apply. **Co-occurrence groups** (`fraud_keywords[].groups`, the shape the
  curated v1.1.0 rules use): a set of phrases, each benign alone, fires once when at least
  `min` distinct phrases co-occur inside the serial detector's 3-page window — `min` from an
  explicit `min_cooccur`, else the description's ">= N", else half the phrases and never
  below 2 — anchored to the pages the phrases sit on ("Page 3" / "Pages 1-3") with every
  matched phrase and its page quoted; hyphenated spellings and individual whitespace characters
  meet a space ("risk-free" = "risk free"). OCR substitutions are not guessed. Terms are
  not executed; seed markers are skipped, while curated markers use their keyword threshold.
- **Provenance**: the engine result carries `rulePackage` (version, key id, canonical SHA-512,
  counts, applied/withheld) or `null`; the extraction note says what applied; the report
  prints one line on the cover, in Methodology and in the court-ready narrative's provenance
  record ("Signed rule package: v1.1.0 (key vo-master-1, …) — N rules applied…" or "none
  applied — built-in rules only (reason)"); the findings JSON carries `rule_package` and names
  the rule on each package finding; feedback sends a package hit as `SIGNED_RULE_<id>`, never
  as the detector whose type it borrows.
- **Determinism**: the engine reads only `globalThis.voRulePackage`; the Node harness never
  sets it, so every regression suite runs the built-in engine byte for byte. No
  `Date.now`, no `Math.random`, no lookbehind in the package code (`tests/rule-package`).

Last verified on 2026-09-07 (the trainer may have published patch versions since; read
`GET /api/v1/status` or `GET /api/v1/rules/changelog` for the current one): the Worker served
package **v1.1.0** (published 2026-07-19; 43/14/10/17/0 rules). Its first twelve `fraud_keywords` groups are the engine's own (skipped); the two
curated groups — FK13 `ml_staging_cooccurrence` (five terms, threshold 3) and FK14
`guaranteed_return_language` (five phrases, threshold 2), both producing CT43 — are
co-occurrence groups, and the website is the first client that executes them: the Android
app applies `pairs` only, so v1.1.0 changes nothing on the app until it learns `groups`. The Worker now refuses a version that is not
strictly newer than the published one (`409 version_not_newer`) and rejects leading-zero
versions, because every client applies only a strictly newer semver.

### 12.8 Brain 9 reads the sealed text: recommendations, verified verbatim, never sealed findings (2026-09-07)

Founder direction: the AI must read the sealed files so nothing is missed, state what it
finds, and the self-learning loop must let the engine catch it next time; Brain 9, the
research-and-development brain, verifies that what the model says is real and in the text.
Constitution v8 §2.10 fixes the shape of that: B9 "cannot issue findings, verdicts, or
conclusions"; when it detects that another brain missed evidence it "logs a recommendation —
not a finding"; recommendations "must be anchored"; "all B9 output is internal, not part of
sealed reports". The website has no chat: this runs inside the seal pipeline.

- **What is read.** The sealed page text — the text layer the engine analysed, OCR rescues
  included — never a raw evidence file. Pages under `VO_NEAR_EMPTY_CHARS` of content are not
  read (there is nothing to read; they are already disclosed as unread pages). The engine's
  package-rule quarantine pages are excluded by default. An explicit caller option can include
  them, but recommendations from those pages are labelled and never sent to the trainer.
- **How** (`seal-document.html`, `aiBrain9Sweep`): after the eight deterministic brains and the
  assess step, pages the engine flagged nothing on come first (a miss can only be there), then
  flagged pages; consecutive pages are grouped into windows under 11,000 characters and 8
  pages; at most 16 windows and three minutes; each window goes to `POST /api/v1/ai/sweep`
  with the engine's `known` types for those pages. The model (Llama 3.3 70B, 8B fallback,
  temperature 0) is told it is Brain 9, cannot issue verdicts, and must quote every item
  verbatim.
- **The anti-hallucination gate, twice.** The Worker (`verifySweepItem`) accepts an item only if
  its quote (≥ 12 characters; case, whitespace, non-breaking spaces and curly quotes
  normalised, nothing else) is a substring of the page text it was given — the page is corrected to where
  the quote actually is — and discards and counts the rest. Bare locators, section references,
  filenames and hashes are separately discarded as `non-evidentiary`; this bounded shape filter
  does not establish that an accepted quote proves a contradiction. The seal page repeats the check
  against the worker-identified page (`voAnchorSweepQuote`), drops a recommendation that
  duplicates an engine finding of the same type on the same page, and deduplicates.
- **What happens to a recommendation.** It is stated on the results panel (type, severity,
  page, the verbatim quote, the rationale) and offered as a separate, unsealed
  `…-brain9-recommendations.json`; in "Seal document with forensic report" it goes to the loop
  automatically (§12.4) as
  `B9_EVIDENTIARY_RECOMMENDATION` / its type (the four anonymous fields only), so a recurring miss can be
  curated into a signed rule the deterministic engine then applies (§12.7). Raw B9 rationale is
  never adopted as an engine finding.
- **Handoff and sealed disclosure (2026-12-15).** The exact pretty-printed advisory JSON bytes
  are hashed once with SHA-512, shared with the output set and named in the findings JSON's
  `advisory_layer_disclosure`, together with generation time, pages read, candidate counts and
  the current rule-package identity. Every gate-passing candidate then enters
  `voEvaluateB9Candidates`: `PROMOTED` only where the deterministic engine reproduces the
  finding, `SINGLE_INSTANCE` where provenance exists but the required counter-statement does
  not, and `DECLINED` with a reason where the deterministic full-record test does not confirm
  it. The sealed `b9_candidates_evaluated` schedule and technical report carry the source
  quotes, outcome, reason and Thesis/Antithesis/Synthesis result. CT59 is re-run through D61;
  an invoice or shipment does not disprove rejection of a distinct civil-compensation claim.
  A single example never increments the signed package: the existing validated feedback and
  signing route governs publication.
- **Communication provenance.** A dated, attributed email or WhatsApp message in the sealed
  text anchors what that page says without requiring a second page. This is source provenance,
  not proof of authorship, truth or a complete contradiction. `secondAnchorMissing` therefore
  stays clear for that communication, while `counterStatementMissing` and
  `unanchoredObservation` still prevent a one-sided two-statement candidate from passing the
  evidentiary gate. The sealed report continues to state coverage and counts through
  `brain9SweepLine`, now followed by the disclosure and deterministic outcome schedule.
- **Consent.** Part of "Seal document with forensic report" (no switch since 2026-09-07); the
  disclosure box says the sealed page text is sent in windows and that every suggestion must
  quote the text or is discarded. Privileged matters use "Seal document": nothing leaves the
  device.

### 12.9 The trainer run — the engine improves itself on a schedule (2026-09-07)

Founder direction: improving the engine is automated (there are no servers), and contradictions,
offences and criminals' tactics are not personal information. The Worker runs Brain 9's trainer
role (Constitution v8 §2.10: "train and calibrate all other 8 brains… suggest additional
checks") on a schedule (`wrangler.toml [triggers]`, weekly, Monday 03:00 UTC) or on demand
(`POST /api/v1/admin/curate-publish`, admin token). `runAutoCuration`:

1. **Aggregate** the anonymous feedback of the last 7 days per `(detectorId, type)` with support
   and distinct days (`aggregateFeedback`; the four fields only, never content).
2. **Select learning signals** (`selectLearningSignals`): types reported under the detector ids
   `AI_IDENTIFIED` and `B9_EVIDENTIARY_RECOMMENDATION`, merged per type across both reporters
   (`AI_IDENTIFIED_UNANCHORED` is not a signal) — "the AI review found this and the engine missed it" — with
   support ≥ 3 over ≥ 2 distinct days, not already covered by a curated rule
   (`curated_from.type`), never SERIAL / CLEAN_SCAN / verification outcomes; at most 6.
   Old `B9_RECOMMENDATION` records lack gate provenance and do not count. This anonymous
   feedback is not authenticated proof of provenance; the eligibility marker is client-reported.
3. **Draft**: the model (Llama 3.3 70B, temperature 0) drafts ONE co-occurrence group per
   signal — 4–8 generic lowercase phrases, benign alone, plus `min_cooccur` — from the type
   and its support only; no document content exists to draw on.
4. **Validate deterministically** (`validateAutoRule`): each phrase `^[a-z][a-z' -]{1,38}[a-z]$`,
   1–4 words, not a stop phrase, not already in the package (`packagePhraseSet`); 4–8 phrases;
   `min_cooccur` clamped to 2…n−1; `produces` the signal's CT id, else a known CT id, else CT43
   at apply time; rationale ≤ 200 characters with no digits, no `@`, no name-like pair.
5. **Publish additively**: at most 3 rules appended to the current package as `fraud_keywords`
   entries (`source_detector: "B9"`, `curated_from`, `min_cooccur`, `groups`), existing rules
   byte-untouched, constitution check, patch version bumped, signed with the master key, stored
   as current; the previous record kept under `rules:history:<version>`; an entry written to
   `rules:changelog`, public at `GET /api/v1/rules/changelog` (current version, trainer
   settings, last run with its reason, entries with the phrases added and the signal behind each).
   The changelog is part of the publish transaction: it is read **before** anything is stored
   (a KV read failure aborts the run with nothing published, and a transient read failure can
   never overwrite the log with a single entry) and written **after** the package is current,
   with one retry. If that write still fails the run is still recorded as `published` with
   `changelog: "not_written"` and the reason — the manifest is the truth, the changelog the log
   — never as a failure that claims nothing changed. Any unexpected throw anywhere in the run
   is a recorded outcome (`failed`, `unexpected: …`), never an exception the cron swallows.

Every client then applies the new rule at candidate tier (§12.7: severity ≤ 3, weight 0.5 on
the website) — Brain 9 recommends, it never issues verdicts. Safety valves: `AUTO_CURATE =
"off"` disables the run; an admin publish of a higher version supersedes anything the trainer
did; a run that cannot sign, read feedback or validate a draft records its reason under
`rules:auto-curate:last-run` and changes nothing.

### 12.10 The annexure EB run — precision, provenance and honesty (2026-09-11)

The founder sealed the 528-page "annexure EB" bundle with a forensic report and had the three
outputs (technical report, court-ready narrative, findings JSON) reviewed by an outside model.
The review's headline held — the goodwill, lessee/owner and countersignature findings are real;
most of the rest was noise — and two defects it did not name were the worst. Everything below
is pinned by `tests/annexure-eb-regression.test.mjs`, built from that run's findings JSON.

1. **The engine misquoted the record.** `extractPageText` dropped every token with no letter
   or digit before re-joining letter-spaced glyphs, so a PDF that draws each glyph with its own
   operator lost its full stops, slashes, brackets and ampersands: the cover's "Confirmed
   Losses: R231.3 Million" was sealed as "R2313 Million" on 28 pages, "t/a" became "ta",
   "(Pty)" became "Pty", and a registration number lost its slashes and was then called fake.
   `_voGlyphTokens` now keeps every visible glyph and `_voMergeGlyphRuns` merges glyph runs
   (single characters with nothing between them; a punctuation glyph attaches to the word
   before it; a run ending in punctuation attaches to the word after it) while two kerned
   words drawn as separate strings keep their space. A quote is the record's own characters.
2. **Context-blind detectors, made context-aware** (none of these loosens a gate; each keeps
   a positive control in the suite):
   - CT01 (D01): the negator must attach to the claim phrase — up to five words between them
     of which at most one may be a content word ("denied that the resolution was approved"
     still fires; "without notice claim immediate payment" no longer negates "payment") —
     and the affirmed and negated occurrences must share their object when both name one
     ("entitled to effect repairs" vs "not entitled to any compensation" is two propositions).
   - CT09 (D06): the 13-digit identity pattern is 13 digits (it was 12) led by a plausible
     YYMMDD; a currency prefix (R103509 is a rental) never counts; a lettered code counts only
     when the record labels it (ID, identity, passport) in the same passage.
   - CT20 (D11): "VAT REGISTRATION NUMBER" is a VAT number (D10's job); `CKYYYY/NNNNNN/NN` is
     a valid close corporation; a 13-digit YYMMDD-led value under a registration label is a
     natural person's identity number (Low, "confirm which the record means"); a middle group
     of 5 or 7 digits is "one digit off" (Low, verify against CIPC); OCR debris around the cue
     is skipped (`voLooksGarbled`). Only a labelled number in no known format stays High.
   - CT23 (D32): "signed on behalf of" is how every company executes a contract and is gone;
     "/s/" must stand alone (it matched inside "All Fue/s/Caltex"). (Later, §12.14 item 3: the
     plural "unsigned agreements" names a category and is skipped, and the quote is snapped to
     whole words.)
   - CT33 (D22): a year (1900–2100) after "Section … of" is a date, not a section
     ("Section 1987 of Illinois" is the Franchise Disclosure Act of 1987).
   - CT08 (D30): definitions are compared within ONE document only (`voDetectDocuments`);
     a defined term must be Capitalised where it is defined ("by other means" defines
     nothing); OCR debris is never a definition.
   - CT18 (D12): accounts conflict only when the record attributes both to the same party
     (nearest capitalised name or holder cue, bank names excluded) or, holder unknown, when
     they sit in the same document / page / payment instruction. Three parties' three
     accounts are not a mismatch; a changed-payment-details instruction still is.
3. **OCR provenance has a consequence.** `voCapOcrFormatFindings`: a character-sensitive
   finding (CT02, CT03, CT08, CT09, CT13, CT18, CT19, CT20, CT23, CT33) whose every cited
   page was OCR-recovered is held at severity 2 with the reason on the finding (`ocrCapped`;
   the printed words are "weight reduced", never a band name).
   `voOcrRescuePages` now returns `ocrPages` and per-page recogniser `ocrConfidence`; the
   engine result carries both; the confidence travels in the findings JSON only (PD1: no
   percentages in anything a reader sees). `voExcludeFooterOnlyPages`: a page whose only text is a seal footer is
   replaced by a placeholder before scanning (like template pages), so no finding can be
   anchored to a footer; a page counts as footer-only only when it carries the seal-footer
   signature (`VO_SEAL_FOOTER_SIGNATURE`) and nothing of three letters or three digits remains
   once the footer is stripped (`voIsFooterOnlyPage`, placeholder `VO_FOOTER_PLACEHOLDER`), so a
   short signature line is never treated as a footer. (Later state, §12.13: CT15 and CT22 joined
   the cap list (`VO_OCR_FORMAT_TYPES`); a finding of any other type anchored only on OCR pages
   is held at severity 3 (`ocrHeld`, findings JSON 1.5.0 `ocr_held`); a signed-package phrase
   rule is marked `ocrAnchored` and never capped.)
4. **The report tells the truth about review.** The Triple Verification review leg reads
   `NOT REVIEWED` (never `ENGINE-VERIFIED`) when the advisory AI review did not run; the
   plain lead and section 5 say "N engine findings (deterministic rules; AI review not run on
   this report)" and reserve "verified findings" for a reviewed report; the cover carries
   `INCOMPLETE READ: N pages not read` when any page went unread, and `AI REVIEW NOT RUN` when
   the report has findings and the advisory review did not run.
   Findings JSON v1.3.0 adds `review_status` (`unreviewed` / `ai_reviewed` /
   `ai_raised_candidate`), `ocr_provenance` (true / 'partial' / false), `ocr_confidence` and
   `severity_capped_for_ocr` — additive; `verification_status` is unchanged for the contract.
   Findings JSON v1.4.0 (evidence-bundle-4 critique) adds `secondary_capped` and `ocr_anchored`, so
   the reduced-weight flags travel with the finding and a consumer need not depend on the
   evidence-string tags.
5. **Forensic mode pre-flights the service.** `voPreflightForensicService` fetches
   `/api/v1/site/health`; anything but JSON `{ok:true}` means the address has no forensic
   service (the annexure EB run was made on the old Pages host, which answers every POST
   with 405), and "Seal document with forensic report" stops before sealing with the reason and
   the Worker address. Seal document never pre-flights. The pre-flight is run headless in
   `tests/annexure-eb-regression.test.mjs` §12: an HTML answer, a 405 and `{ok:false}` block;
   JSON `{ok:true}` clears; a dropped connection is retried once, then reported as unreachable.
   (The session's one-off check script was never committed.)
6. **The OCR cap asks.** When a bundle has more scanned pages than `VO_OCR_MAX_PAGES`, the
   person sealing is asked once (with a time estimate) whether to read them all;
   `window.voOcrContinueAll` overrides the prompt for headless runs. Anything still unread is
   named on the cover and in "Pages the engine could not read".

An adversarial review of the release (four lenses, each finding refuted or reproduced with a
runnable check) added, before merge: TJ-array kerning spaces (`VO_TJ_SPACE_KERN`: a word space
drawn as a large negative adjustment between two multi-character chunks, the pdfTeX pattern,
is a space; letter-spaced single-glyph headings stay one word); C0/C1 control bytes dropped;
the merge rules refined so a line-end full stop drawn in another font never glues the next
line's first letter or clause number onto the word, openers carry forward and joiners pull the
next word on; `voLooksGarbled` treats bullets, pipes, dashes, ordinals, amounts and consonant
clusters as ordinary typed text; CT20 validates the first whitespace-delimited token (a valid
number followed by a street number or a year stays valid); CT09 fires only when the SAME
person carries two identity numbers (a lease naming two people with theirs is ordinary) and
every pattern needs an identity label; CT18 reads "payable to the Franchisor" as the party,
never a field label, normalises spellings (`ABC Properties (Pty) Ltd` = `ABC Properties Pty
Ltd`) and always reports a changed-banking-details instruction; CT08 keeps each document's
own first definition; CT01 uses the negator nearest the claim word and frees its modifier
("never made any royalty payment"); footer-only pages are gated on the actual seal-footer
signature and keep any three-letter word or three-digit run as evidence, and the placeholder's
mass stays under `VO_NEAR_EMPTY_CHARS` so CT26 still names an unread scanned page; the cap
note and the report print no band word and no percentage (§15.2, PD1); the pre-flight runs
before the pipeline starts, times out at eight seconds, retries a dropped connection once,
names the real reason (no service / unreachable / unhealthy), also guards voice-note batches,
and shows an on-page notice as well as the alert; `review_status` is `ai_reviewed` only for a
finding a batch actually answered (a failed batch and anything past the 200-finding cap stay
`unreviewed`); one range-aware page parser serves the cap, the JSON and the report.

Not adopted from the outside review, and why: a bounding-box `PageMap`, per-word OCR
confidence gating, CLI flags (`--strict-anchor`, `--trace`, `--resume`) and a module refactor
— the engine is one browser file by design (§12, inlined into the seal page), the anchor
rule already moves unanchorable findings out (`voEnforceAnchorRule`), and per-page confidence
is recorded rather than gated until a run shows the threshold. Page anchors themselves
(316, 249 vs 386) could not be checked from the sealed outputs alone: the bundle prints
"Clean Bundle Page N of 528" on every page and the engine's numbers are that series, and
documents 7 and 9 of the bundle are two scanned copies of the same sealed material, so a
clause found on one page can exist on the other. If a finding is ever cited to a footer-only
page again, item 3 above is the guard that failed.

### 12.11 The re-run — the engine must not read its own report; one count; no template in AI's clothes (2026-09-13)

The founder re-ran annexure EB on the Worker address (319 pages OCR'd, 15 engine findings
retained by the AI review, 3 AI candidates, 23 Brain 9 recommendations, the cover quote now
"Confirmed Losses: R231.3 Milli…") and had the outputs reviewed again. What that review found,
and what changed — every item pinned by `tests/annexure-eb-regression.test.mjs` §13–14:

1. **The engine read its own earlier report as evidence.** The bundle opens with a 26-page
   Verum Omnis supplementary report (masthead "VERUM OMNIS FORENSIC REPORT … Report Reference:
   VO-AF-2026-0523-SUPP"), and the engine sealed that report's own heading "GOODWILL
   FORFEITURE CONTRADICTION" as a CT45 finding (p.2 vs 3) and its running title "…Unsigned
   Agreements…" on 40 pages as a CT23 signature finding. `voExcludeSecondaryReportPages` now
   replaces, in place, every page carrying a Verum Omnis report masthead (`Report Reference:
   VO-`, or the brand with FORENSIC REPORT / SEALED DOCUMENT / the seal line) and every page
   carrying that report's own running title, closing one- or two-page gaps inside the run
   (an OCR miss on the title) and never a wider one. **Superseded by §12.29:** gaps without
   an analysis signal are no longer excluded. The exclusion is disclosed in the
   extraction notes like template pages (§12.10 item 3, PD6). A Verum Omnis report is
   analysis, never evidence; sealing one with a forensic report says "nothing in this file
   was examined as evidence".
2. **CT44 aligned the wrong parties.** "The Franchisee is not the owner of the Premises"
   (p.28) was set against "All Fuels … the Owner/Lessor of the site" (p.112): two parties.
   D38 now reads the side each phrase is about from the nearest role word (grantee: lessee,
   tenant, franchisee, licensee; grantor: lessor, landlord, franchisor, licensor,
   owner/lessor) and pairs a lessee clause only with an ownership line about the same side
   or one that names no side; "is not the owner" is never itself an ownership line. The
   franchise-lease fixture ("the FRANCHISOR is not the owner …" vs "Bright Idea Projects …
   became the registered owner") still fires.
3. **CT08 read 'Accommodation Rental' and 'All Fuels Computer System Rental' as two
   definitions of "rental"** (five such rows). `definitionRe` now captures the whole quoted
   phrase — straight and curly, double and single, an apostrophe inside a word is not a
   quote — and a run of Capitalised words as one term.
4. **CT04 linked an expiry to an invoice from another exhibit** (p.326 vs p.412). The
   invoice must be billing under the expired instrument: the two pages must lie in the same
   stated document where the bundle states its own boundaries, and the company names printed
   on the two pages must overlap when both print any. `voDetectDocuments` now ignores the
   bundle's own running numbering ("Clean Bundle Page 326 of 528" on every page), which had
   made the whole bundle one document. A page that names no company cannot be excluded on
   that ground, and the finding still tells the reader to verify the instrument.
5. **"Agreements &The"**: `&` was a joiner glyph. It is a word of its own.
6. **The report's lead was the Worker's template, labelled as the AI narrator's.** When the
   model fails, `/api/v1/ai/narrate` answers with a deterministic template (`model:
   'template-fallback'`); the template wrote "an integrity score of 41 with a confidence
   rating of MODERATE" and the client marked any returned text `'ai'`, so the sentence led
   the report under "Written by the AI narrator". Now: the template prints no score and no
   band and counts engine-verified findings apart from AI-raised candidates; the client
   labels template text `'local'` (it goes to the annex, never the lead); the render-time
   §15.2 gate (`VO_BANNED_SENTENCE_RE`) drops any sentence carrying "integrity/fraud/risk/
   overall score", "score of N", "confidence rating/band/level" or "high/moderate/low
   confidence" whoever wrote it.
7. **One count.** The narrative said "18 substantive contradictions, 7 serious" (it counted
   the 3 AI candidates), the lead said "16 contradictions established" (the summary was
   computed on the pre-review list) and the cover said 15. `secNarrative` counts
   engine-verified findings only and tells AI candidates apart in a separate sentence; the
   host recomputes `summary` on the retained engine findings after the review.
8. **Narrator provenance.** Every court-ready section was asked for and every draft was
   discarded by the server gate, yet the provenance line read "AI narrator: not run". The
   host passes `sectionsAttempted`; the line now reads "asked for N sections; no draft
   passed the server's anchor and language gate, so nothing AI-written is printed".
9. **Brain 9 language.** Recommendations such as "Criminal contradiction" are verdicts, not
   pointers. `SWEEP_SYSTEM` states the neutral-language rule and `verifySweepItem` discards
   any item whose type or rationale carries a verdict word (`SWEEP_VERDICT_RE`).
10. **File size, stated.** The results panel prints "Original N → Sealed M (+Δ for the
    watermark, QR and footer on every page)". The seal adds 1–4 % to a native PDF and about
    1 % to a scanned one (measured on the pdf-lib path); an 88 MB output from annexure EB is
    the size of its OCR-rendered input, not the seal's doing.

**The same night, from the first document sealed after the deploy** (`AllFuels_Timeline_
Report_Des_to_Current.PDF`, 17 native-text pages printed from Chrome; pinned by §15 of the
same suite):

11. **A PDF printed from Chrome or Edge read as seventeen empty pages.** Chromium/Skia draws
    text with Type3 fonts, ONE-BYTE character codes (`<39> Tj`) and a ToUnicode map whose
    codespacerange is `<00> <FF>`. `_voDecodeHexString` assumed two-byte codes for every
    mapped font, read `<39>` as nothing, and the whole file fell to OCR. `_voParseToUnicode`
    now records the code width from the codespacerange (or from the mapped keys' length),
    `_voDecodeHexString` decodes at that width, and `_voMapLiteral` passes literal strings
    drawn with a one-byte-mapped font through the map (pdfTeX ligatures, custom encodings)
    keeping any byte the map does not name. Two-byte (Identity-H) fonts are unchanged.
12. **A font name with a hyphen, underscore or plus was never selected.** The font-select
    pattern accepted `[A-Za-z0-9]+` only, so `/C2_0 12 Tf` (Acrobat) or `/Helvetica-7098 Tf`
    (pdf-lib) left the previous font's map in force. Any PDF name is now accepted.
13. **A line end glued words** ("side ofthe same document"): a producer that positions every
    glyph itself draws no space at a line end. A text matrix whose vertical position changes,
    a `Td`/`TD` with a vertical component, `T*`, `'` and `"` now yield a word boundary, as
    pdf.js does. Hyphenated words split across lines read "Kwa- Zulu"; accepted.
14. **"CAS 96/6/2026" is a SAPS case number, not an impossible date** (it was sealed at
    severity 5). D03 skips a date-shaped value whose preceding words are a case, docket,
    reference, file or matter cue.
15. **A valid registration number was cut by a 40-character window** ("CIPC company-history
    search on 2002/059909/23" became `2002/059909/2`, "not a valid SA format"). D11 requires
    the number to START within 40 characters of the cue but reads it whole, and quotes it
    whole.
16. **An AI-compiled summary is disclosed, never excluded.** A file whose first two pages say
    "Compiled by: Claude" (or another assistant, or "I'm Claude") is analysis of other
    documents. `voNoteAiCompiledSummary` adds one sentence to the extraction notes: every
    finding on it describes what the summary says and must be verified against the primary
    documents it cites. Only Verum Omnis's own reports and the analysis template are excluded.

Not adopted, with reasons: a bundle-wide page/quote resolver ("AnchorResolver") — every
finding already carries the page the quote was read from, and `voRulePagesOf` reads ranges;
excluding every page more than N pages from a finding's partner — distance is not evidence;
dropping CT45 p.73 vs 249 — the two clauses are on the record and the finding says what
each states.

### 12.12 The evidence-bundle-2-docs run — sealed exhibits are evidence; the engine reads its own footers (2026-09-27)

The founder sealed a 68-page bundle of previously sealed exhibits (a customer's email chain
to a bank's fraud department, card-statement screenshots, voice-note transcripts, an
affidavit, two banks' outcome letters) with the forensic report and the court-ready
narrative, and had the three PDFs reviewed. The review found three false findings and a
narrative that repeated them; the engine run in Node on the same file found the causes
underneath. Every item is pinned by `tests/annexure-eb-regression.test.mjs` §16 with the
bundle's own text.

1. **The engine excluded the first 38 pages as a "prior Verum Omnis report".** §12.11 item 1
   taught `voExcludeSecondaryReportPages` to recognise the brand beside FORENSIC REPORT — and
   also beside "SEALED DOCUMENT" and "SEAL |". Those two are the footers this platform prints
   on the EVIDENCE it seals ("Verum Omnis Sealed Document | Source: … | Page 1 of 4", "VERUM
   OMNIS SEAL | seal-…"), so every previously sealed exhibit was excluded, the report said
   "Every page of this bundle was read", and the reviewer noted that the engine "missed the
   actual fraud evidence" — it had never scanned it. Only a report masthead excludes now:
   the brand beside FORENSIC (EVIDENCE) REPORT, COURT-READY NARRATIVE or NARRATIVE REPORT, or
   `Report Reference: VO-`. When pages ARE excluded, the unread-pages section prints the
   exclusion sentence and never "every page was read".
2. **Every seal footer read as CJK.** pdf-lib's standard Helvetica (Type1, WinAnsi, no
   ToUnicode) draws hex strings, and `_voDecodeHexString` guessed UTF-16 for any even-length
   one, so "VERUM OMNIS SEALED ORIGINAL | Seal: VO-… | … | 39/61" became 噅剕䴠位义匠… on
   every sealed page (the odd-length "PRIVATE SEAL -- FREE TIER" decoded). The extractor now
   passes each font's Subtype: a simple font (Type1, TrueType, Type3, MMType1) draws ONE byte
   per glyph, read as WinAnsi (curly quotes, dashes and the ellipsis included); only Type0
   fonts take the CMap's width. `voIsFooterOnlyPage` and `VO_SEAL_BOILERPLATE_RE` strip the
   footer's slash date and time, "Chain: N prev" and the "scan the code or verify at …" line,
   so a footer-only page is still one.
3. **CT02 "amount is stated as R116 and as R 8000 (variance: 194%)".** Two defects: "R116
   124.00" (space-grouped thousands) was read as R116, and "an amount of R116 124.00" in one
   customer's outcome letter (p.45) was paired with the column header "Amount Merchant" above
   another customer's disputed-transaction table (p.64). D02 now reads space-grouped
   thousands (currency symbol required), pairs a label only with an amount joined to it by a
   short connector ("of", ":", "(excl. VAT)"), and never compares entries from different
   stated documents. `voDetectDocuments` now reads this platform's own seal footer ("Seal:
   VO-… | … | 45/61") as a document boundary — a bundle of sealed exhibits states its
   boundaries even when the exhibits print no "Page x of y" — and, where one page carries
   nested numberings, takes the smallest stated total as the exhibit.
4. **CT18 "4 different bank account numbers … 022355359, 1099145183, 638230461".** The first
   was an OCR fragment, the second the tail of "Case Ref: 2026-1099145183", the third a
   "Mobile +27 638230461"; the count said four and the list three. D12 skips a run joined by
   `-`, `/` or `.` to other characters and a run preceded by a telephone cue or a country
   code, and lists every number it counts.
5. **CT37 "Multiple email domains: standardbank.co.za, gmail.com, verumglobal.foundation…".**
   A correspondence bundle always carries many domains, and the seal footer's own was among
   them. D25 now reports one thing: a LOOKALIKE domain — one or two characters from another
   in the record ("standandbank.co.za" beside "standardbank.co.za", the shape of an
   impersonation address) — with both domains' pages. Both must be read from text pages (OCR
   manufactures lookalikes), a domain that prefixes another is a truncated read of it, and
   seal boilerplate is stripped first. On this bundle that is the one finding that survives,
   and it is real: p.48 prints `Kerusha.moonsamy@standandbank.co.za`. (Later, §12.14 item 2: two
   domains both under a listed restricted government suffix — "dmre.gov.za" and "dmpr.gov.za" —
   are never a lookalike; a commercial lookalike, and a lookalike of a government domain, still
   fire.)
6. **One count, again.** The one AI candidate (DOMAIN_TYPO) was a Triple Verification row
   ("Detected: PASS", "ACCEPTED"), a "top liability", a B1 Contradiction Brain finding, a row
   in Statutory Anchoring and Findings in Detail, and a count in the offence and dishonesty
   matrices, while the cover said three verified findings. `isEngineFinding` (not demoted,
   not SERIAL, not `source === 'ai'`) filters every table that counts, ranks or maps findings
   to law; where a candidate is listed beside findings (the type summary, the evidence
   appendix, the evidence map) it is labelled "AI candidate".
7. **"Every documentary element of common-law fraud is evidenced in the record."** The
   offence-elements block maps finding TYPES to elements; that a finding of a matching type
   exists is a fact, that it evidences the element is an assessment. The block now says
   "matched by at least one anchored finding of a type that can evidence it. Whether those
   findings establish the element is for counsel to assess".
8. **Parties: "HOLL YWoODBETS", "Hot YooDRETS", "Banas TT JT ETE", "PAYMENT TO
   HOLLYWOODBETS".** OCR garbage from a scanned statement, bound as parties by recurrence.
   `voLooksLikePerson` rejects a case flip inside a word, a vowel-less word of four or more
   letters and more than one bare initials group; "payment", "debit", "credit", "fee" and
   "to" are not name tokens; and `voBuildNameRoster` requires a roster name to be printed on
   at least one text page when the bundle has any (a wholly scanned bundle keeps its
   OCR-read names).
9. **The narrative printed "standardbank. co. za".** The Worker's template wraps a finding's
   evidence in quotes, and a CT02 evidence begins with a quoted word (`"amount" is stated
   as …`), so the nested straight quotes desynchronised `splitSentences`' quote masking and
   every dot in the next finding's domain list became a sentence end. A dot followed directly
   by a letter, digit, `@`, `_` or `-` is now inside a token whatever the quote pairing, and
   the template wraps evidence in typographic quotes.
10. **"Per-finding severity is moderate"** in the annex summary is a band word in a
    sentence; `generateSummary` states the count and no band.
11. **The narrative's last page carried "PAGES READ THROUGH OCR" twice** (the unread-pages
    section prints the block and the annex called it again). `secOcrProvenance` prints once
    per document.

What the deterministic engine still does not do, stated plainly for the founder: it does not
read that "we will not be in a position to reimburse you" and a later goodwill settlement
offer are in tension, that an OTP was used to provision Apple Pay, or that a customer's
R632,000 claim sits against the bank's "authorised eCommerce" position. Those are semantic
readings across documents; Brain 9 may raise them as recommendations, and the rule loop can
turn a recurring one into a phrase-pair rule. The engine's contribution on this bundle is
the lookalike domain and a clean, disclosed read of all 68 pages — not the three findings it
sealed on 27 September.

Not adopted: a "same local part at two domains" finding (people keep several addresses);
excluding OCR pages from every detector (the OCR cap, §12.10, already holds format findings
on them at severity 2); a semantic "settlement offer contradicts refusal" detector (a phrase
pair the rule loop can carry once it recurs, not a built-in).

### 12.13 The evidence-bundle-4-docs run — the engine's own seal is not evidence; precision on a 651-page bundle (2026-10-01)

The founder sealed a 651-page bundle of previously sealed exhibits (franchise agreements, an
MOU, affidavits, a consumer complaint, extracts prepared on the seal date) with the forensic
report and the court-ready narrative, and an outside review could support one of the 44
findings. The bundle's text layer (284 pages) and the report's own quotes gave the causes;
`tests/annexure-eb-regression.test.mjs` §17 pins each with the bundle's text. The run was
sealed four days after §12.12 shipped, so everything there held; what follows is new.

1. **The seal stamp read as a stated date, 25 times.** Every page of a previously sealed
   exhibit prints this platform's footer with the seal's date and time ("30/09/2026 15:41:47
   Africa/Johannesburg"); OCR read the stamp as "0/09/2026" on 25 scanned pages and D03
   sealed each as an impossible date, while the timeline pinned other findings to the seal
   date. `voStripSealFurniture` now removes the platform's own footers from every block (text
   layer and OCR, the `[OCR]` prefix kept) before any detector runs. Document boundaries are
   cached from the source text before report/template placeholders or furniture are removed.
   Backstops for a mangled footer:
   the brand line as OCR renders it (E as 3, I as 1 or l) is stripped through to the page
   marker; a date followed by a clock time is a stamp only in the company of the footer's other
   words (hash, seal id, zone name, page marker — `voIsStampContext`), so a bank line, an email
   header or a till slip keeps its own timestamp and D03/D04 still read it; and a date with a
   zero day or month ("0/09/2026") is a digit OCR lost, never an impossible date — not a claim
   of the record.
   The same bounded removal recognises platform-output evidence manifests by the combined
   "EVIDENCE MANIFEST & CHAIN OF CUSTODY", "Primary Artifact" and "Artifact SHA-512" labels.
   It leaves adjacent party-authored custody statements intact, names every affected page in
   the extraction note, and runs before `voExtractConductLedger`, so platform furniture cannot
   enter a ledger snippet.
2. **Nine registration numbers were OCR readings of three clean ones** ("20121226353/07" for
   2012/226353/07, "1811100115407" for 1911/001154/07, "200205930923" for 2002/059909/23),
   plus "ID/Registration number of complainant 510209 5091087" — a person's identity number
   in a form field that takes either, cut short by OCR. On an OCR page D11 now compares a
   malformed token with every clean SA number printed anywhere in the bundle and treats one
   within two edits (digits only) as a reading of it, and any other malformed token as
   unreadable — both disclosed in notes, never findings (founder direction 14). On a
   native-text page the record printed exactly those characters, so "1911/0001154/07" beside
   "1911/001154/07" in the same pleading remains the Low "one digit off" check of §12.10. A
   value under an "ID/Registration" cue that starts with a plausible date of birth is an
   identity number at any length OCR left it, and is never "repaired" into a company number;
   clean twins are harvested from text pages first and the nearest wins. Every finding
   anchored only on OCR pages is marked `ocrAnchored`, whatever its type or severity, so the
   report's split count sees it.
3. **Two definitions of "motor fuel'".** The agreement opens a term with `"` and closes it
   with `'` (`"Astron Motor Fuel' means …`, `" Motor Fuel' means …`); the quoted branch of D30
   could not read the pair, the unquoted branch read the inner words, and two different terms
   became one term defined twice (likewise "franchised business" from inside "Market Value of
   the Franchised Business'"). The quoted branch now reads a matched double-quote pair first,
   whatever it holds ("Shareholders' Agreement" — a plural possessive is not a closer), then any
   opener with any closer; the key drops quotes and inner spaces; an unquoted run inside a
   quoted phrase whose closer OCR dropped is never a term of its own (`voInsideOpenQuote`);
   and a definition a page cites from another instrument ("In terms of clause 1.36 of the
   Franchise Agreement, "Goodwill" means …" in a pleading) is not the document's own
   (`CITED_DEFINITION_RE`).
4. **"Owner of certain Intellectual Property" paired with a lessee clause.** D38's ownership
   half must concern immovable property, and the FIRST object the ownership sentence names
   decides, read to the end of the sentence: premises, property, site, land, erf, building, a
   deed of transfer or title deed; never intellectual property (OCR's "lntellectual |
   Property" included), trade marks, goodwill, shares, equipment or "the business" ("business
   premises" are premises). "Owns the premises, the equipment and the stock" and "the owner of
   property on which the business was operated" (p.78) are ownership of premises; "the owner
   of all right, title and interest in and to the Intellectual Property" is not, however far
   out the words sit. The side is read from the phrase's whole sentence (a recital names "THE
   FRANCHISOR/OWNER" 120 characters before "the owner of the immovable property"). Pairing:
   a half on the clause's own side pairs wherever it sits in the record — the proof that the
   clause's party owns the premises lives in another instrument — one step down and tagged
   "verify" when the halves sit in different stated documents; a half naming no side pairs
   only within the same stated document and within twenty pages, otherwise it is an engine
   note naming both pages. Where no document boundaries could be read, a far same-side pair
   is tagged and a far side-less half is a note (`VO_D38_NEAR`).
5. **"I admit the contents of this paragraph" as a contradiction.** A pleading admits
   paragraphs, not facts: D01's admission branch skips a cue whose own sentence is in the
   answering-affidavit grammar ("admit the contents/allegations/averments/correctness … of
   this/the said/sub-paragraph 13.2", "admit the contents hereof", "admit paragraph 13",
   "admit only the first sentence of this paragraph"). An "AD PARAGRAPH" heading on its own
   suppresses nothing — "AD PARAGRAPH 7: I admit that I signed the deed of suretyship" is an
   admission of fact — and every occurrence of a cue on a page is read, so a form sentence
   never hides a later sentence of fact (the sentence of fact is the one quoted).
6. **"subtotal R1161950 + VAT R1 = R1161951 but stated R1.08" led the report.** D13 combined
   the first subtotal, VAT and total found ANYWHERE in the bundle; it now works one page at a
   time, reads figures as this country's documents print them (space- or comma-grouped
   thousands, comma decimals, a rate written before the amount is a rate, "Tax Invoice No.
   1234" is no amount), and only on figures that could be an invoice (VAT zero or within a
   tenth to a quarter of the subtotal, a total within half to twice it) — otherwise a note
   that the page's figures do not read as one invoice, which blames OCR only on an OCR page.
   Both standard rates since 2018 are accepted, a zero VAT line is zero-rated, and a
   discount, delivery or credit line between the subtotal and the total leaves the page
   unchecked. The trade-off is stated: a VAT line below a tenth of the subtotal is a note,
   not a finding. The printed words carry no percentage (PD1), and the note states the
   recognised figures as a fact ("Figures recognised on page 397 do not read as one invoice
   (…): read the page image before relying on any of them"), never a guess about why.
   CT15/CT22 join the OCR cap (§12.10); a signed-package phrase rule is never capped — it
   matched words, not characters — but is still counted apart (`ocrAnchored`).
7. **An extract prepared on the seal date read as the record.** A stated document whose title
   or first page says it is an extract, summary, synopsis, commentary, chronology or digest
   prepared, compiled, drafted, reproduced or annotated after the fact, or "pages reproduced"
   (`VO_SECONDARY_TITLE_RE`), is secondary: a finding whose every cited page sits in it moves
   to the engine notes as a lead to verify against the primary record; one with some pages
   there is held at severity 2 and tagged. The "uncountersigned" line and the "Goodwill: N/A"
   half on p.557 were such leads. The primary record describes itself in the same words and
   is never secondary: a tax invoice or quotation "prepared for … on 12 March 2024", financial
   statements "prepared on the historical cost basis", a valuation report "prepared by";
   "prepared by/on/for + a date" on its own is not a title, "notes" and "analysis" count only
   as "notes on" and "analysis of", and a secondary noun that follows the name of a primary
   record ("Summary of significant accounting policies … prepared") is a heading inside that
   record (`VO_PRIMARY_RECORD_RE`, read from the secondary noun to a little past the verb — a
   primary noun BEFORE the noun names the extract's source: "Franchise Agreement — Extract
   prepared …" is secondary; an auxiliary before the verb, "the financial statements have been
   prepared", is the record; `voIsSecondaryHead`). The gap between noun and verb tolerates an
   abbreviation period ("Extract from Mr. Bentz's affidavit, prepared"); a participle needs no
   verb ("Extracted pages", "Summarised by counsel", "Commentary on the MOU"). A quotation note
   ("Here is the exact wording of the relevant portions of the Franchise Agreement", p.444) and a
   page compiled by an AI assistant are accounts of the record too (`VO_QUOTATION_NOTE_RE`,
   `VO_AI_COMPILED_RE` on every document head). Pages no stated document covers — a
   one-document file, a run shorter than three pages, an orphan page between two documents —
   are tested by their own head, so an extract sealed on its own is secondary from its first
   page to its last. A finding of two halves ("Page 12 vs Page 557") with either half on a
   secondary page is a contradiction between the record and an account of the record, not of
   the record: a lead, never a reduced-weight finding; only a list finding with some pages
   there is held at severity 2. "… and 3 more" and "(clause 7)" in a location are not pages
   (`voRulePagesOf`); a finding that lists more than eight pages carries them all in `f.pages`
   and every page test reads it (`voFindingPages`), so a ten-page finding wholly on an extract
   is a lead and never counts as native text. The reach on the sealed bundle is stated and
   pinned: three consecutive stated documents headed "Extract prepared 30 Sept 2026 - pages
   reproduced…" (p.450–575) are secondary — the signature lead on p.557 and the two goodwill
   pairs are leads, the eight-page admission is held at reduced weight. The demotion runs before
   the signed rule package and the per-type cap, so a lead neither blocks a package rule nor
   consumes a type's budget, and before the OCR cap, so a lead carries no cap tag; each lead goes
   to the engine notes with its page, where both reports print it (§12.13 item 11). The engine
   note names each secondary document and its page range (`voSecondaryWhere`), so a reader can
   see which pages the leads sit on.
8. **Findings dated from unrelated lines.** `voAnchorEnrich` took up to two dates from
   anywhere on the cited page, so a registration-number finding was dated "1 October 2005".
   WHEN now comes from the finding's own words or, failing that, one date from the sentence on
   the page that holds the quote (`voSentenceAround`).
   A quote that D01, D09 or D27 wrap in ellipses ("…tive attorneys, provides that…") is keyed
   on its own words, so its sentence still dates it. A dotted triple is a date only with a
   four-digit year ("1.1.50" is a clause), a numeric token after a clause, paragraph, section or
   item cue is a reference, and only a date the timeline can order reaches `anchor.when`, so a
   clause number never blocks the sentence fallback. On a form or OCR page with no sentence
   boundary the window closes to 160 characters each side, so a letterhead date never dates
   the quote. The stamp's clock is read as OCR leaves it ("1S:41:47", "15 41 47", "| 15:41:47",
   `VO_CLOCK_AFTER_RE`) and a date within forty characters before the footer's "Johannesburg"
   is the stamp whatever the clock looks like. A term in single quotes ('Astron Motor Fuel'
   means …) is a quote too, so a definition finding is dated by its sentence; the anchor reads
   the full page array of a finding whose location prints "… and N more".
9. **Parties "Supreme Court", "Service Station", "Timol de", "Auditors Name Postal
   Address".** Court, trade and form-label tokens join `VO_NON_PERSON_TOK`; a name ending on a
   surname particle is cut short and rejected.
   A final particle rejects a name only when written lowercase ("Timol de") or when it never
   stands alone (Van, Der, Den, Von, De, Al): "Thanh Le", "Li Bin" and "Margaret Court" are
   people, so "court" is a stop phrase ("Supreme Court", "High Court", "Court Order"), never a
   stop token; a Title-Case four-token name ("Johan Van Der Merwe") is read whole. The sealed
   report's other false parties are stopped too: the detector's own label ("Registration
   Number"), form and address words (tel, street, road, city, office), headings ("AD
   PARAGRAPH", "AS WITNESSES"), the franchise agreement's defined terms ("Franchise Interest",
   "Approved Supplier", "RAS Retail Margin"), a case title's "v" and an invoice column ("ADD
   DISBURSEMENTS I R": a single letter after the first token, unless an initial with its
   period), an OCR variant of a stop word ("Audifors", "Statlon": six letters or more within
   one edit), a name spanning a line break ("Associates Tel") and one cut by a slash ("All
   Fue/s"). A run that carries a stop word is trimmed to the name before it, never dropped
   whole (`voTrimPersonName`): "Name: Zeyd Timol Postal Address" binds "Zeyd Timol", "Zeyd
   Timol de" at a line end binds "Zeyd Timol", a lone surname binds nothing; "high" and
   "station" are phrases ("High Court", "Service Station"), since "Jennifer High" is a person.
10. **The report.** `FRANCHISE_LEASE` was missing from `CATEGORY_ORDER`, so CT44/CT45 were
    absent from the findings matrix (41 of 44 listed); the CONTRACT subject now has a label
    ("Contract, Lease & Franchise") and key points, and the dishonesty matrix reads the subject
    through `subjectOf`, so a CT44 sits under one subject in every table. Candidate law: the
    Rental Housing Act (residential tenancies) and the POCA "pattern of racketeering" entry
    leave the CONTRACT list; an arithmetic finding (CT15/CT22, the D13/D14 output — never CT13
    or CT14, which are title and entity-status findings) carries no money-laundering, FICA or
    corruption provision; a registration-number finding (CT20) and any Low finding carry no
    corruption, consumer or commercial-fraud statute, common-law misrepresentation at most
    (`statutesForFinding`). "They cannot be changed, altered, or deleted" became "any change
    to them is detectable" — a hash proves tampering, it does not prevent it — and so did the
    legal-elements seal paragraph ("no party can alter it afterwards", "forever"), the section
    title ("HOW ANY CHANGE TO THIS RECORD IS DETECTED") and the Constitution line ("a sealed
    instrument whose fingerprint is anchored"). Every count of findings goes through
    `voCountPhrase` — the cover, the executive summary, the summary trailer and the narrative
    opener — which tells apart findings anchored only on OCR-recovered pages or on a secondary
    source and says what the engine did: their quoted wording is to be verified, and only
    those whose severity the engine lowered are "held at reduced weight" (an uncapped CT01 or
    CT44 on a scanned page keeps its severity, and the report never says otherwise). The
    Triple Verification table says how many findings the review dropped. The narrative's
    provenance prints both gate counters and, apart from them, the rebuttal sentences dropped
    with a claim the gate removed; a rebuttal is recognised in the narrator's own vocabulary
    ("The record at p. N states …", "Assessment: contradicted …", with a bullet or emphasis
    marker), and a heading-shaped line between a claim and its rebuttal keeps the claim's
    standing; the scrub keeps the server's paragraphing (blank lines between blocks, which the
    renderer splits on), and a trailing page cite "(p. 20)" is not a sentence of its own, so a
    removed claim leaves no stray cite that would keep its rebuttal alive (`scrubRebuttals`,
    module-level, exported as `_scrubRebuttals`). The on-device fallback narrative
    (`buildLocalNarrative` in `seal-document.html`) carries `FRANCHISE_LEASE` in its own
    category tables, and `tests/inline-scripts.test.mjs` now compares `CATLAB`/`CATORD` with
    `CATEGORY_LABEL`/`CATEGORY_ORDER` so a category added to the renderer cannot be missed again.

11. **Engine notes misfiled.** A detector's `contextOnly` note (figures that do not read as one
    invoice, registration numbers OCR could not read, an ownership line not paired) was
    appended to the extraction notes as unlabelled text, so the technical report filed it
    under "items it could not pin to a specific page" and the court-ready narrative dropped
    it. The engine now returns them structurally (`contextNotes: [{type, location, text}]`)
    and under a labelled "Engine notes (n):" segment; both reports print them under their own
    heading with their page (`engineNotes`, `secEngineNotes`), never as a finding.
12. **The gaps pass.** The critique's last agent read the whole sealed output against the plan and
    found what no rule covered. Adopted: review-dropped findings no longer feed the timeline, the
    person index or the type count (the page recomputes them on the retained findings, so
    "Contradiction types triggered" and "distinct patterns" agree); every contradiction anchored
    only on OCR-recovered pages is held below serious (severity 3, `ocrHeld`) until a person has
    read the page image, with the format checks still at Low; an invoice's figures read by OCR
    below a recogniser confidence of 60 are a note (`VO_OCR_FIGURE_MIN_CONFIDENCE`); the report
    says "anchored to the Bitcoin blockchain" only when the OpenTimestamps proof is confirmed —
    at sealing it is submitted and the confirmation pending, and the report says so
    (`anchorPhrase`, `timestampClause`); the "verbatim" columns ("Quoted record", "What the
    document says", the evidence appendix, the monetary figures) print the passage the finding
    quotes (`anchorQuote`) and mark an engine computation as the engine's observation, never as
    the record's words; "Party implicated" is said only of a party the case declared and never on
    a format check, a name the engine found on the page is stated descriptively; a finding held at
    reduced weight satisfies no offence element; an AI candidate with no page stays out of the
    evidence appendix, the evidence map and the type summary; the CT15/CT22 plain-language lines
    describe arithmetic, not two statements of one amount; CT45 has its own next step; the
    "pages the engine could not read" section lists footer-only pages; the document map names
    pages no stated document covers and never prints OCR debris as a title; the person index
    counts findings and merges name variants (narrowed by the second pass below to spelling,
    spacing and suffix variants); the contents page scales to
    fit and the section counter continues after the constitutional block; the narrative edition
    is not printed piecemeal when fewer than half the narrator's sections pass the gates; D38's
    termination language must sit on the clause's own page; quote windows snap to word
    boundaries; the close-corporation short form CK YY/NNNNN/NN is valid and its OCR readings
    are repaired through the window's digits; pleading roles, "manual" and a Title-case
    three-letter token with no vowel are not names; the breadth note states its basis; the
    methodology no longer claims per-severity totals it does not print, and the review is a
    single model. Deferred, with reasons: collapsing identical findings into one row (each page
    is a separate anchor by design, and the engine's dedup already collapses exact duplicates);
    the narrator's selection of the findings it quotes (server-side); a dictionary for OCR-debris
    names; a context-keyed redesign of the statute lists; tuning the advisory review leg.
    A second verification pass (three adversarial lenses over the commit) then corrected it:
    `anchorQuotes` returns every passage the record states (both halves of a contradiction)
    and never a label ('"purchase price" is stated as …') or the engine's cue
    ('("i acknowledge that")'); a numerical, currency or banking discrepancy returns its stated
    figures minus the computed variance, and the two-sided executive-summary lines say "the
    engine observed" when a side carries no quote; D38 tests the termination language per lessee
    hit on its page or the next, so a recital before the clause never shadows it and a clause
    split by a page break still fires; `docTitle` scores debris (a vowel-less token that is not
    an acronym or a company suffix, a letterless token, a stray symbol) rather than grammar, and
    says "in the OCR text" only of an OCR page; the party line decides "declared" on the
    normalised party list and lists each name once; the person index merges spelling, spacing
    and suffix variants only (`sameNameVariant`), never two different people, and counts a
    finding once however many spellings name the party; two further "anchored via
    OpenTimestamps" sentences go through `anchorPhrase`; footer-only pages are listed once; a
    sanctioned one-line narrator answer counts as passing and the suppression note prints once;
    the OCR-provenance note counts format checks held at Low apart from contradictions held
    below serious; findings JSON v1.5.0 adds `ocr_held`.

Not adopted, with reasons: renaming CT20 "Registration Number Fake" — the name is the
Constitution's taxonomy (v8.0 FINAL, test-locked) and the "What it means" line is already
neutral; reserving "verified" for human-confirmed items — the Constitution states findings as
fact, and the split count now says which ones rest on OCR or a secondary source; a build that
fails when the advisory review retains a known artefact — the suites pin the artefacts at the
detector level, where they are removed, and the review is advisory.

### 12.14 The Public Protector submission run — a party's own submission is not the record; what the seal and its certificate can say (2026-10-02)

The founder sealed his own 20-page submission, "Response to Public Protector Referral &
Recommendations for Industry Reform" (Public Protector reference CMS-88490/2026, to the DMPR's Director-General and the NDPP; an
earlier draft of this section also gave CMS-88494/2026, which appears nowhere else in the
repository and is open with the founder), with the forensic report, the court-ready narrative and the
anchor certificate. It is advocacy about other sealed records, not an evidence bundle. The
sealed report carried three findings and all three were false; a three-lens review of the run
(engine, reports, certificate and honesty contracts) found the rest.
`tests/annexure-eb-regression.test.mjs` §18 pins each item with the submission's own text,
`tests/worker.test.mjs` the narrator gate and `tests/human-report.test.mjs` the pillar map.
On the fixed engine the submission yields no finding; were any detector to fire on it, the
finding would be a secondary-source lead (item 6).

1. **CT14 paired "non-compliant" with itself.** D09's `\bcompliant\b` matches at the hyphen of
   "non-compliant", so one passage on p.13 ("AllFuels' position: The operator is "errant" and
   non-compliant") was read as two status claims. A status word preceded by "non-"/"non " is the
   negation, and two status words at one place in the text are one claim; each passage is
   snapped to whole words. A company called compliant on one page and non-compliant on another
   still fires.
2. **CT37 read one renamed department as a lookalike.** "dmre.gov.za" and "dmpr.gov.za" are two
   genuine domains listed for one mailbox. Two domains that both sit under a listed restricted
   government suffix (the bare `.gov` and `.mil` top-level domains and 28 country suffixes such as
   gov.za, mil.za, gov.uk, gc.ca, govt.nz, gouv.fr, gob.mx and go.ke — `VO_GOV_SUFFIX` in D25; not
   any "gov.xx") are never a fraudster's lookalike, because registration
   there is restricted; a commercial lookalike, and a lookalike OF a government domain
   ("sars.gev.za"), still fire.
3. **CT23 fired on a category.** "a common scheme involving unsigned agreements" is the author's
   allegation about documents in general; the "unsigned agreement / MOU / lease / contract" cues now skip a category plural (a plural
   with a determiner or count before it, or a date, annexure or "signed on" after it, still
   counts; see the verification pass). The
   quote is snapped to whole words ("nd Smith" was printed for "Desmond Smith") and names the page
   it is quoted from when the location lists several. In the report, D32's two CT23 shapes are told
   apart (`isUnsignedStatement`): an unsigned agreement is a contract question (common law of
   contract only, no Cybercrimes Act, no forgery), filed under Selective Omissions, with "establish
   whether a signed original exists and, if so, obtain it" as its next step (worded so on
   2026-10-03; the record may hold none) and no claim of enforcement unless the record bills under
   it; the "/s/" shape keeps the forgery provisions and its own "what this establishes".
4. **The author's words were attributed to a company named on the page.** "It concerns Sanarth
   Fuels", the Statutory Anchoring party column and the counter-narrative fallback ("Sanarth Fuels
   — the record states:") all took a name the engine found on the page as the party a finding
   concerns. A finding now concerns a party only when the case details declare it
   (`declaredPartyFor`) and the finding's own words name it (`partyStronglyNamed`; see the
   verification pass); otherwise the names on its cited pages are stated descriptively ("Named on
   the cited page (descriptive, not an attribution)"); a counter-narrative quotes a party's own
   statement only when that party is declared and named in the quoted side. Two engine paths fed
   the name: `VO_PERSON_MARKER_RE` read prose prepositions as headers ("issued to Sanarth Fuels")
   — from/to/cc/bcc without a colon now bind only when an email header follows (an address,
   "Sent", "Subject": `VO_HEADER_COMPANY_RE`), and "per" only with its colon or after a
   valediction or firm word ("Yours faithfully … Per J Smith") — and the name roster.
5. **False parties.** A courtesy title before a full name is dropped ("Mr Jacob Mbele" is "Jacob
   Mbele"; "Mrs Smith" keeps it; "Justice", also a first name, is never stripped); an address
   opening "Corner …" is not a party; titles, a running page header ("Systemic Unfair Practices"),
   headings bound as names ("Trevenna Campus", "Personal Assistant", "Critical Point") and the
   product's own heading ("Forensic Platform") are stopped.
6. **A submission about other sealed records is secondary.** A first page titled as a party's
   submission ("Response to …", "Submission on …", "Representations …", "Heads of argument …") AND
   a body that cites another Verum seal ("Seal ID: VO-…", "sealed as VO-…", "Quote from Sealed
   Evidence") make the document secondary from its first page to its last
   (`voSubmissionSpan`): its author's characterisations go to the engine notes as leads, never
   to the findings (the §12.13 item 7 rule: a finding wholly on its pages, or with one half of a
   two-sided finding there, is a lead; a list finding with only some pages there is held at
   severity 2 and tagged). (The span ends before the first page that opens a new record; see the
   verification pass below.) Both cues are required; the document's own seal footer is stripped first and
   reads "Seal:", never "Seal ID:".
7. **Quotes, dates and provisions read the record as written.** The record's own quotation marks
   inside a quoted passage ('The operator is "errant" and non-compliant') closed the engine's quote
   at the inner mark, so every verbatim column printed "The operator is … and non-compliant";
   `voExtractQuotes` (engine) and `voQuoteSpans` (report) now read quotes nesting-aware, and the
   anchor quote lists each passage once. A quote that starts mid-word ("…ication. The
   contradiction…") was keyed in the previous sentence, which dated the finding by an attorneys'
   letter: `voSentenceAround` keys it on its own sentence. "Provision cited in the document" took
   every provision on the cited page (the Public Protector Notice's "paragraph 3.3" on an
   email-domain finding): provisions now come from the finding's own words or the quote's own
   sentence, the same discipline as WHEN.
8. **A document dated after its analysis.** The submission is dated 3 October and was sealed at
   22:11 on 2 October. `runForensicEngine(pdfBytes, pdfDoc, onProgress, opts)` takes
   `opts.referenceTime` from the seal page (the engine never reads the clock); a labelled
   "Date: …" later than that instant's Africa/Johannesburg day is an engine note, recorded and not
   scored (a letter dated for its delivery day is ordinary); the instant is returned as
   `referenceTime` and recorded in findings JSON v1.6.0 as `analysis_reference_utc`, so a re-run
   reproduces the note. The timeline's "no date
   inconsistencies were detected" no longer reads as an assurance.
9. **The reports.** A per-side length cap in `contradictionSides` (the whole-evidence cap cut the
   second side off); every display cap cuts at a word and closes a quote it cut (`capText`); no
   classification confidence band; no severity column for AI candidates and no empty "Highest
   severity" column; a narrator's `**markdown**` is not printed; the Nine-Brain blocks keep the §15.4 template's
   own headers ("TAMPER FOUND", "COMMUNICATION GAP FOUND"; PD19, no deviation — the "INTEGRITY
   SIGNAL FOUND" / "CONTACT CONFLICT FOUND" headers first written in this run were reverted on
   2026-10-03, §18j), but B2 takes only the file and page measurements (CT24–CT28, CT30, CT41,
   CT42) and every block entry carries a "Finding:" line stating what the record establishes
   (`establishesOf`), so "TAMPER FOUND" never asserts alteration the file structure does not
   prove (§2.3); a text cue (CT23), a legal-reference check (CT33), a procedure check (CT35) and a
   lookalike domain (CT37) have no block in the template and are listed by name under "Not
   rendered under a brain" (`VO_BRAIN_OF_CT` 'NONE'; CT39 joined them in the Greensky re-run,
   §12.15), and conflicting addresses or a party in two places (CT36, CT38) sit under B1, since
   §2.4's gap block is a message thread's; in the dishonesty matrix a contact conflict is a
   contradiction, not evasion, an unsigned-agreement statement is a Selective Omission, and the
   rows are ordered by their most serious finding; "Parties named on the pages carrying findings" and "Most serious
   findings" replace "Behavioural Scorecard" and "Top liabilities"; the methodology names the
   section actually printed, and the worker's template fallback is headed "ENGINE SUMMARY" and
   described as a fixed template; the platform role says the engine produces the findings; the
   cover banner is "CONFIDENTIAL" (no law-enforcement origin implied); "SHA-512 anchored",
   "permanent" and "fixes the moment it existed" are gone (OpenTimestamps fixes the latest time by
   which a file existed); "the documents cannot all be true at once" prints only when a finding has
   two sides; the provenance record counts drafts the server's gate discarded whole, and "no
   language-model verification" says what the advisory review is when it ran. The narrator's [F#]
   numbering is the court-ready narrative's (engine findings by severity), so F2 is one finding in
   every section; the worker template prints no severity number and names no section that does not
   exist.
10. **The narrator gate.** Four pillars: a sentence may cite under a pillar only a finding whose
    type evidences it — misrepresentation and loss take exactly the elements table's types
    (`OFFENCE_ELEMENTS`, pinned equal), knowledge and inducement or reliance take none — so "The
    record evidences inducement or reliance [F2]" for an unsigned-agreement finding is dropped and
    counted (`gate.pillar`). Court-recognition paraphrases are banned language ("court-accepted",
    "recognised by the … Court", "the Court has already recognised", "admissible" said of the
    seal, the platform, a report, the bundle or the sealed record, and "admissible … in court";
    statutory "admissible" and "court-appointed" stay); tightened, never loosened.
11. **The anchor certificate and verify.html.** The certificate said the fingerprint "is anchored
    to the Bitcoin blockchain … a public ledger that no one can edit or delete … not even Verum
    Omnis" under its own "PENDING CONFIRMATION" header, called the hash a signature that "cannot be
    forged", labelled the original upload's hash "DOCUMENT SHA-512" and said it was "computed from
    these exact bytes", and sent the reader to a trust-free check against the blockchain. It now
    labels each fingerprint by the bytes it belongs to (original upload; the sealed file as
    delivered, newly printed; the then-current legacy OTS digest as SHA-256 of the original
    SHA-512 hex text — superseded for new seals by §12.25's delivered-file digest), says the
    Bitcoin block proves existence no later than its time and not the device clock, and says which
    file to upload for which check — the sealed PDF (the unprotected copy, opened with its password
    first, when a protected copy was sent) for the integrity check, the certificate itself for the
    anchor status of its digest (verify.html asks the OpenTimestamps calendars for the confirmed
    proof) — and to run an OpenTimestamps client (`ots verify`) against a Bitcoin node to check the
    block independently. verify.html recognises the
    certificate (`ANCHOR-CERT|`) and checks its digest instead of showing "No Seal Found"; it no
    longer says "court-ready and admissible", "OpenTimestamps verified" or "OTS-anchored" before
    Bitcoin confirms, and its VO-SEAL2 match says what the self-integrity check cannot show.

**The verification pass.** Five adversarial lenses (engine recall, report rendering, the
worker gate, verify page and certificate, honesty and completeness) re-ran the change set
against counterexamples; §18i pins each confirmed defect with the reviewer's reproduction.
Engine: a submission is secondary only up to the first page that opens a new record (an
annexure, an email header, a tax invoice, a fresh "Page 1 of"), so a cover submission no longer
demotes its annexures, and a pleading (a court caption, a "Reply") is never a submission; the
dated-after note reads only a document's first page and skips a qualified label
("Commencement Date", "Due Date", "Hearing Date"); a whole-word lowercase cue ("never
countersigned") is keyed as it stands, and an abbreviation ("Mr.", "no.") is not a sentence
end; a plural that names specific instruments ("the unsigned agreements dated …") still fires;
only two domains under listed restricted government suffixes are exempt, so "sars.go.za",
"sars.gov.io" or "nta.go.to" beside a real one still fires; the submission's headings are
stopped as phrases ("Maria Campos", "Texas Instruments", "Pan African Resources" survive);
"Director General" is a role and a cut window binds nothing; colon-free email headers and an
attorney's "Per J Smith" still bind; a Word-made "non‑compliant" is the negation; a quotation
the window cut open never swallows the engine's own words, and a parenthesised defined term
("the Lessor") stays inside its passage (engine and report share `voQuoteClose`). Report: a
counter-narrative quotes a party's words only when the party is the speaker (`speakerOf`), and
a declared party is the party a finding concerns only when the finding's own words name it,
never by a generic word such as "bank" (`partyStronglyNamed`); one numbering predicate
(`humanNumberable`, used by the seal page too) gives F# to engine findings with a page and P#
to the rest; every discarded draft is counted whatever the section's final reason; the CONTRACT
row describes an unsigned agreement as such; the unsigned shape is named "Unsigned Agreement
Stated"; every display cap uses `capText`, which closes only a mark the cut opened; a restated
figure counts as two statements; the AI annex uses the story's pass rule. Worker: in four
pillars, knowledge and inducement or reliance are never evidenced (only INSUFFICIENT is
written), misrepresentation and loss need a cited engine finding of a matching type (a page or
a quotation alone is not enough), a held finding evidences nothing, headings are recognised in
any dress, an inline label opens its pillar for its paragraph only, and outside four pillars a
sentence claiming a pillar is evidenced is held to the same types; the court-language ban
covers "the court noted / held / found / never questioned / is currently considering",
"admitted into evidence", "court-approved", "judicially recognised" and Word dashes, while
statutory "admissible" and "court-appointed" stay; the template quotes engine findings only,
prints no engine code and no candidate. Verify page and certificate: the certificate prints the
delivered file's real SHA-512 (as `sha512sum` computes it; the password-protected copy when one
was sent), never the VO-SEAL2 self-check value, says which file to upload for which check, and
keeps its Info dictionary readable; a certificate Subject never overrides a seal the raw scan
found; an OTS-format footer is "Seal Present", never verified, and its digest is resolved; the
password request is reachable from its button and says when the receipt was not submitted; the
share texts say "submitted", never "anchored" or "permanent".

**The last verification items (2026-10-03).** `tests/annexure-eb-regression.test.mjs` §18j pins
each. The Nine-Brain headers of item 9 went back to the template's own. A declared person is the
party a finding concerns only by the whole name or an initial and the surname ("L. Highcock");
another person who shares the surname ("Gary Highcock" for a declared "Liam Highcock") is not
(`partyStronglyNamed`). Header words (dear, to, from, date, regards, sincerely, cc, bcc,
subject, sent) are stop tokens, so on one-line page text (production text carries no line
breaks) a header value ends at the next header word. The extraction note says which cue made a
document secondary: a party's submission "cites other sealed records (its characterisations of
those records are not the records themselves)", never that it calls itself an extract. The
unsigned-agreement next step reads "Establish whether a signed original … exists and, if so,
obtain it", and its plain meaning is "the record states that an agreement it refers to is
unsigned". The Statutory Anchoring footnote says a declared party is listed where the finding's
own words name it, and otherwise the names on its pages are listed and marked "(named on the
cited pages)". The seal explainer says an altered word means "the file would no longer match
its seal hash"; to rule out a deliberate re-seal, it says to compare the delivered file's
SHA-512 with the one printed on the anchor certificate (open item (a)). When no AI-written
section passes the gates, the narrative's cover lines, Certification and provenance paragraph
say it is the deterministic record. The chronology's event text is cut with `capText`.
verify.html's confirmed badge reads "ANCHORED — Bitcoin attestation reported by the
OpenTimestamps calendar", because the page does not check the block itself.

**Open, with the founder (not fixed here):** (a) the VO-SEAL2 hash is self-referential — anyone
can alter a sealed copy and re-seal it with its own hash, keeping the seal ID and ORIG, and
verify.html shows a match; the fix is architectural (anchor the sealed-file hash too, or sign it)
and touches the verify contract, so verify.html and the report (its seal explainer until 5
October 2026, section 7 CERTIFICATION since, §12.16) now say what the check cannot show and tell the reader to compare the delivered file's SHA-512 with the one
the sender recorded (the reports add that it is printed on the anchor certificate) — a check
that is only as good as the sender's own record; (b) the reports
called engine findings "verified" when the single-model advisory review retained them — a
vocabulary decision for the founder, **resolved on 5 October 2026: the word is dropped (§12.16)**; (c) the repository
disagrees with itself on "in good faith and in the interest of justice" in H208/25: AGENTS.md says
it records the respondent's own affidavit, `constitution.json` and `llms.txt` say the Court found
the conduct good-faith — the founder holds the judgment; (d) D16 (font anomaly) measures
line-length variance and never fires on production blocks, which carry no line breaks — it must
not be revived by restoring newlines; (e) a single-token trading name ("AllFuels", "Bright Idea
Projects 66 (Pty) Ltd t/a AllFuels") can never be a party, and one person tied to two different
sites (Wayne Nel at Thongasi throughout, "Southbroom Service Station" in Recommendation 1) has no
detector; both are candidate rules, not shipped on one example.

### 12.15 The Greensky re-run — a commodity code is not a date; a commentator's label is not an admission; this platform's own seal is not tampering (2026-10-03)

The founder sealed the 451-page Greensky bundle again on the live site (report
VO-WEB-20261003-0222): 19 findings, of which at least 17 were wrong. Each item below is pinned
by `tests/greensky-regression.test.js` §9 (9.1–9.9) with the bundle's own text; the fix ships in
the same pull request as §12.14 (commits cd23c26 and 179e45c).

1. **Fourteen "Impossible date: 15.20.9094" findings** were commodity-code tokens on the
   transport invoice pages. D03 now reads a date-shaped token as a date only when its year field
   lies within 1200–2200; an impossible day or month with a plausible year (31/02/2021) still
   fires, and identical impossible tokens are one finding naming every page.
2. **An AI case summary bound into the bundle was sealed as the record's own admission**
   ("Forensic Finding:** This is an explicit admission of guilt…"). D01's admission branch skips
   the noun cue "admission of guilt" when the words just before it call something an admission
   (an equative verb reaching the cue: "is an explicit…", "constitutes a clear…", "treated as
   an…"; `VO_ADM_CHARACTERISATION_RE`); a first-person "I admit…" is never skipped. Pages carrying
   chat-style markdown read as a rendered AI or chat analysis and are secondary wherever they sit
   (`voMarkdownAnalysisPages`: two or more signals among bold runs that wrap words, `**…**`, and
   `##` headings, or a `Label:**` followed by text), so findings resting only on them become
   leads; the extraction notes name the pages.
3. **The bundle's own Verum seal read as tampering.** A file wearing this platform's seal
   footers has been through this sealer even when the producer is pdf-lib's default. When the
   branded footer (`VERUM OMNIS SEALED ORIGINAL` / `DOCUMENT` or a `VO-…` seal id) is on more
   than half the pages, judged before the furniture is stripped, `voDigitalForensicsScan` is told
   so (`sealedByThisPlatform`) and suppresses the XMP-against-Info comparisons, and the
   suppression is disclosed. One embedded sealed exhibit, or brand-free furniture such as a bare
   timestamp, does not set it.
4. **Parties.** "Forensic Finding" (the stop tokens finding, findings, forensic) and role
   phrases such as "General Manager", "Managing Director" and "Chief Executive" are never
   parties. A name the roster finds only on secondary pages (like one found only on OCR pages)
   does not clear the recurrence bar by itself (`voBuildNameRoster`).
5. **The report.** An impossible date has its own "what this establishes" line; CT39, CT29 and
   CT24 no longer fall through to "The record states both positions", and CT39 is listed under
   "Not rendered under a brain", never as a B1 contradiction. SEALED FINDINGS (technical report
   and court-ready narrative) states the engine findings that are not in its page-anchored list
   — those with no page to cite (file level: PDF metadata or structure) and those with no
   renderable passage — so its count agrees with the cover, and a record whose only findings are
   file-level no longer prints "none triggered". The one-page summary and THE SHORT VERSION
   collapse identical plain-words lines into one bullet naming every page, with the count.
6. **The second round (179e45c, §9.8a).** An adversarial review of the first fix set confirmed
   fourteen defects, each fixed and pinned: among them, a grouped location's "and 2 more" was
   read as page 2 (`pageAnchor` now strips the count), and OCR provenance is judged on a
   finding's full `pages` list, not its truncated location string (`ocrTouched`). Items 2–5
   above describe the state after this round.

### 12.16 The evidence-bundle-7-docs run — the AI review never removes a finding; the template leads; no "verified" (2026-10-05)

The founder sealed a 65-page bundle with the forensic report and the court-ready narrative: his
email to the Public Protector, the Protector's referral letters, a 49-page sealed exhibit of his
own Verum Omnis analysis (VO-553451FF1282, pp. 9–57: a "Verum Omnis Forensic Narrative", a
30-page report and a Google Drive index), printed emails and a sealed timeline. He had DeepSeek
review the three PDFs against Constitution v8.0 ("Constitutional Compliance Review — Verum Omnis
Forensic Engine v5.3.5-web"). Pinned by `tests/evidence-bundle-7-regression.test.mjs` (31
assertions: the real engine on a synthetic bundle of the same shape built from the bundle's own
strings, and the technical report rendered and read back; no real matter document is committed)
and by updated assertions in the existing suites.

**What was sealed.** Four engine findings, one of them real: the lookalike domain (CT37) —
the founder's email went to `protect.org` (p. 1) while the Protector's investigator writes from
`pprotect.org` (pp. 5, 7), one character apart. The other three rested on the founder's own
analysis pages: a CIPC enterprise number in the portal's own form (K2016392549) sealed as "not a
valid SA registration format" (CT20); a reference to his affidavit "recording … the chain of
custody (VO-0D93BB2C1B46)" sealed as a custody gap (CT39); and his sentence "The MOU was never
countersigned" sealed as a signature finding (CT23). The advisory AI review had removed two more
engine findings from the report, and the report's wording still called findings "verified" and
described their order in severity words.

**The founder's rulings (5 October 2026), binding:**
1. The AI review never deletes or changes an engine finding. In his words: "The ai cannot delete
   findings from the engine it can read the json the sealed evidence and the sealed forensic
   report it cannot alter this. The ai must do a forensic report based on the findings of the
   engine and it must report missed contradictions and improve the engine".
2. The word "verified" is dropped from the reports (PD13's three independent verifiers do not
   exist on this platform).
3. Template first: the §15.4 sections 1–7 lead; the plain-language pages become annexes; the
   "How any change is detected" page goes.

**What changed.**
1. **The AI review notes, it never removes (§4.10).** `aiAssessFindings` returns copies of the
   original findings, never the model's 300-character excerpt (the excerpt had truncated an
   evidence string to "verify execution agai"); an UNSUPPORTED verdict becomes `aiReviewNote`;
   a batch the Worker did not review (`reviewed: false`) adds nothing; a candidate that quotes an
   engine finding on the same page is a counted duplicate. UNSUPPORTED notes go to the feedback
   loop as `AI_REVIEW_UNSUPPORTED`. The Worker's `ASSESS_SYSTEM` asks for SUPPORTED or UNSUPPORTED
   and says the reviewer cannot remove, change or overrule a finding; legacy keep/drop verdicts are
   mapped onto it. The report prints the notes in the matrix ("AI Review Notes on Engine Findings"),
   section 7 says the review removed and changed nothing, and the AI section's trailer counts what
   it did ("AI review read N engine findings; it removed and changed none …"); the narrate template no
   longer prints a pruned count.
2. **No "verified".** `voCountPhrase` says "N findings" (§6); the Triple Verification Summary is
   a Thesis / Antithesis / Synthesis / Status table that states PD13 is not met (§7). The findings
   JSON keeps `verification_status: "ENGINE-VERIFIED"` because the shared 1verum schema's enum
   requires it (open, cross-repository, below).
3. **Template first (§7).** Cover, contents, sections 1–7, the annex divider, then the
   plain-language pages as numbered annexes. `secSealExplainer` is deleted (from `build`,
   `buildNarrative` and `buildHumanReport`); what the seal shows and cannot show is in section 7
   and in the closing sentence of SEALED FINDINGS. The cover carries the template's header fields
   (Timestamp ISO, Jurisdiction(s), Case Reference, Report Type) and no "AI REVIEW NOT RUN" banner.
4. **No severity, score or band words in print (PD1).** Gone: "most serious first", "by
   severity", "serious"/"minor", "scoring weight", "N / 46", "ordinal confidence", the severity
   column of the serial table, and the engine's score-dependent summary sentence: it had printed
   "4 minor contradictions established. The document is largely consistent" on this bundle, could
   print "The documents evidence systematic fraud" above a score of 80, and printed "No
   contradictions were detected" over more than three low-ranked findings (`generateSummary` now
   states the count and says to read each finding against the page). The
   order note (`VO_ORDER_NOTE`) says only that findings are in the engine's fixed order.
5. **Every finding under one brain.** `VO_BRAIN_OF_CT` places CT23 and CT39 in B2, CT37 in B3,
   CT33 and CT35 in B7; kinds no template header describes print as FINDING RECORDED. CT39's
   candidate law excludes perjury and obstruction (a missing custody step is not false
   testimony), its dishonesty category is OMISSIONS, and the offence matrix lists the union of
   each finding's own provisions. Two display names are measured (`VO_DISPLAY_NAME`, §7).
6. **The overclaim gate (§6).** The narrative had sealed "The core pattern the record
   establishes is …" over the author's own email, "… constitute coercion" and "… contradicting the
   company's own documents" without an [F#]. `voSentenceOverclaims` (render time) and
   `humanOverclaim` (Worker) now drop them; `HUMAN_SYSTEM` states the rule.
7. **Engine precision.** D11: the CIPC K-form (`K2016392549`, `K2016/392549/07`) is valid; a bare
   "CIPC" cue checks only a number that follows within 12 characters; tokens inside a VO seal id
   and YYYYMMDD dates are skipped. D27: a mention of another document that records or sets out the
   custody (an affidavit, certificate, annexure … before it; a seal id, annexure or exhibit
   reference after it) is not a custody gap. D17: pages the engine set aside (prior report,
   template) are neither near-empty nor in the average (the run would have sealed "35 near-empty
   pages" over the report pages it excluded). `voDetectDocuments`: an unmarked page inherits a
   document only while that document has not reached its stated last page (three emails after
   "49/49" were counted into the exhibit); a set-aside first page is titled "Verum Omnis analysis
   (set aside from scanning)", never by its placeholder. `voSecondarySegments`: (a) the pages of
   a stated document whose first page was set aside as a Verum Omnis report are secondary up to
   the first page that opens a new record; (b) a page whose running title names a Verum Omnis
   analysis document ("Verum Omnis — … Index • Page N of M", `voIsVerumAnalysisPage`) is
   secondary wherever it sits; the extraction note names the kind. Names: header labels, defined
   terms and headings ("E-mail", "MOU", "National", "Part") no longer join a name, and a possessive
   is stripped. On the real bundle the engine now seals one finding, the CT37 lookalike, and
   records CT23 as a secondary-source lead.
8. **The prompts say tamper-evident, and ask for nothing the gates drop (§6).** `NARRATE_SYSTEM`, `ASSESS_SYSTEM` and `SWEEP_SYSTEM`
   no longer call the record unalterable or anchored to Bitcoin; the executive-summary rules ask
   for "the core pattern the findings set out" and a heading WHAT THE FINDINGS ESTABLISH, never
   "the record establishes", and nothing is ordered "most serious first".
9. **Findings JSON 1.7.0 (additive).** `display_name`, `brain`, `triple_verification` and
   `ai_review_note` per finding; an AI candidate's severity and confidence are the schema's
   `INSUFFICIENT`, never a band word.
10. **The review round.** Two independent reviews of this change (engine and AI layer; report
   builder) found five blocking and seventeen minor defects; each confirmed one is fixed with the
   reviewer's reproduction as a test (`tests/evidence-bundle-7-regression.test.mjs` §6b, §8 and
   additions to §1–§3b; `tests/worker.test.mjs`; `tests/ai-assess-batch.test.mjs`). Blocking: the
   duplicate filter discarded nearly every anchored AI candidate (the prompt makes every candidate
   quote an engine finding), so a candidate is a duplicate only when it is the same kind or quotes
   most of the evidence; pages no stated document covers shared one "-1" document, pairing an
   annexure after one agreement with a schedule after another (D30, D04), so each unnumbered run
   is its own document (`voDocKeyOf`); rule (a) turned a chat, a letter and a bank statement
   sealed after a report page into analysis, so a continuation page needs its own analysis mark
   (`VO_ANALYSIS_SIGNAL_RE`: "Verum Omnis", a cited seal id, a CB exhibit label, a bundle-page
   citation; the real bundle's pages 10–18 each carry one); the founding-date exception read any
   word as a month under `/i`, letting "the record establishes on page 2 that …" through; and
   CT33 and CT35 printed the two-positions sentence under their brain. Minor: the D27 and D11
   skips are narrowed with positive controls ("This affidavit records the chain of custody …",
   "CIPC enterprise number: …", an eight-digit value under a registration label); the overclaim
   rules as in §6; AI notes pass the language rule before they print and the table agrees with
   the count; a clean report keeps sections 1–7; the story groups by printed name; the cover's
   jurisdiction basis; ranking words; the on-device summary (an AI candidate once led it, and the
   gate dropped five of its sentences, among them "a determination of guilt" and "the engine
   could read"). Not adopted: a reference to an investigating officer's report that "deals with
   the evidence bag" stays a reference to another document (D27); the technical narrator's
   constitutional instruction that "the documents evidence fraud" (event-level determination,
   v6.1 PD16) is the founder's to change (Open, below).

**The DeepSeek review, point by point** (for the record; the founder's rulings decide where it
asked for a choice). Confirmed and fixed: band, score and severity language (2.1), the AI
review's removals (2.2), "verified" without three verifiers (2.3), findings outside the brains
(2.4), the narrative's overreach (2.7), and the template order and explainer page (2.10).
Partly adopted: measured display names, with the taxonomy names kept in the JSON (2.6); candidate
band words removed, while candidates stay in the JSON's `contradictions` array because the shared
schema puts them there (2.8). Not adopted: that single-source signals are not contradictions (2.5
— v8.0 §0 defines a contradiction to include integrity and custody signals; the false CT20, CT39
and CT23 findings it cites were fixed in the engine instead, item 7), and the OpenTimestamps
wording (2.9 — the reports already say "submitted for anchoring" while the proof is pending and
"anchored" only once it is confirmed, `anchorPhrase`). On 2.11 (several reports that disagree):
the "Verum Omnis Forensic Report — CCT 19/20 Rescission Application (Ninth Edition)" with
findings F1–F11 is an analysis bound into the bundle as part of the founder's exhibit, not engine
output; advice recorded for the founder: an analysis written by a person or an
AI about a sealed record should not be titled "Verum Omnis Forensic Report", which names the
engine's sealed output. The review missed that the one real finding, the lookalike domain, is
actionable: the email may not have reached the Protector's investigator.

**Open, with the founder:** the technical narrator's prompt (`NARRATE_SYSTEM`, from the v6.1
instrument's EVENT-LEVEL DETERMINATION rule) still tells the model it may write that "the documents
evidence fraud" when events are corroborated; the gates pass it because it names no person and no
"constitute". Whether that event-level sentence survives the 5 October rulings is a constitutional
question for the founder, not a gate change.

**Open, cross-repository (founder):** the shared findings-JSON schema (1verum
`FINDINGS_JSON_SCHEMA` v1.0.0) requires `verification_status: "ENGINE-VERIFIED"`, band-word
severity and confidence enums, and AI candidates inside `contradictions`. A schema v2 (a
neutral status such as `ENGINE-FINDING`, a separate `ai_candidates` array) must change in this
repository, `Liamhigh/1verum` and `Liamhigh/firebase` together; this repository does not change
the contract alone.

### 12.17 The Combine 06 April 2026 run — what a page is found to be after it is found; dates per instrument; offence words in the narrator's voice (2026-10-05)

The founder sealed a 684-page bundle ("Combine 06 April 2026.PDF(1)(2).PDF") on the live site
the evening PR #216 went live (findings JSON 1.7.0; analysis instant 22:01 UTC) and had two AI
reviews written from the findings JSON ("Forensic Engine Performance Report" and "Engine
Compliance Report"). The source bundle was not supplied; the sealed reports and the JSON were.
Read against the engine, 19 engine findings and 2 candidates showed these defects, each pinned
by `tests/combine-06-april-regression.test.mjs` (synthetic pages in the bundle's own words, a
positive control beside every guard) or by the suites named:

1. **The secondary-source rule ran before some findings had a page.** CT01, CT44 and CT45 name
   "Same passage" or "Full document" and are pinned to a page only by `voBackfillPageAnchors`,
   after `voDemoteSecondarySource`. A CT01 on a markdown analysis page (p. 192, listed as such
   in the same report) and a CT45 inside the Verum Omnis analysis (pp. 9–32) were sealed as
   findings. Findings with no page at the first pass are now held and passed through the rule
   again once they have one; the late pass is disclosed ("Located later: …").
2. **No finding on the 203 OCR-recovered pages was held** (`ocr_anchored` false on every record;
   no "OCR provenance:" engine note), while the report, reading the page's own list, counted
   seven OCR-anchored findings. The cause could not be reproduced without the bundle: in Node the
   same flow holds them. The engine now also derives the OCR pages from the text's own `[OCR] `
   prefix, so the hold never depends on the host's list alone. Open: confirm on the next live run.
3. **Rule (a) stopped at the first unmarked page** of a set-aside Verum Omnis analysis, so pages
   after it were scanned as the record. Each continuation page is now judged on its own mark, up
   to the first page that opens a new record.
4. **Dates per instrument (D03).** "Invoice date" on two invoices (p. 49 vs p. 680) was "stated
   as 2026-01-20 and as 2026-03-31"; invoice, due, notice and meeting dates and a date of birth
   are now per-instrument labels (same page only), and an event label ("termination date") and
   the mixed-convention note are compared only within one stated document.
5. **An unnumbered run is not one document by default (D04).** An expiry in a page of notes
   ("lease expires – never renewed 11 Dec 2018", p. 97) was linked to an invoice on p. 49;
   pages in an unnumbered run now link only when both name a shared company.
6. **A scanned page OCR could barely read is a reading limit, not a format anomaly (D17).**
   pp. 664 (30 characters, recogniser confidence 39) and 676 (no legible text) were CT26
   findings, one asking "whether a page was inserted or removed". When an OCR pass ran, a
   near-empty finding on pages with no text layer of their own becomes an engine note
   (`voImageOnlyCt26ToNotes`); a native file keeps the check.
7. **An identity number in a person's field (D11).** "Registration number of complainant
   510209 …" (pp. 400, 425; OCR had dropped the form's "ID/") was a Low finding; an identity
   number in a person's ID/registration field is now an engine note. An identity-shaped number
   under a company's registration label stays the Low check. (This supersedes the 13 September
   behaviour pinned in `tests/annexure-eb-regression.test.mjs` §17b and F005, updated there.)
8. **Definitions (D30).** "The Premises" of two sites (Lot 967 Port Edward, Lot 26 Bluff;
   pp. 641, 644), one definition of "personal data" read twice by OCR (pp. 649, 652) and the
   tail of 'Value of the "Franchised Business"' (p. 317) were "defined differently". Different
   property identifiers mean two agreements; on OCR pages the opening forty letters are compared
   with room for the recogniser's errors; a term preceded by "of the" is part of a longer term.
9. **A condition is not a record (D38).** "In the event that the Franchisee is the owner of the
   Premises and at any time during the Term …" (p. 327) was read as ownership against the lessee
   clause (p. 285). A conditional before the ownership phrase now excludes it.
10. **One agreement per trap (D39 path B).** A no-compensation clause (p. 246) and a purchase
    right (p. 422) are paired only inside one stated document, or within twenty pages where none
    is stated. In this bundle both pages sit in one 302-page stated run (pp. 124–425), so this
    pair may still fire; whether that run is one agreement is for the founder to read.
11. **AI candidates without a quote.** "Lessee vs owner contradiction" and "Contradictory value
    recognition" (F020, F021: no quote, page 0) restated the engine's CT44 and CT45. An
    unanchored candidate sharing two distinctive word stems with an engine finding's kind name,
    or carrying its CT type, is now a counted duplicate (`tests/ai-assess-batch.test.mjs`).
12. **Offence words in the narrator's voice.** The court-ready narrative printed "… a coordinated
    scheme of fraud and unlawful enrichment conducted by the directors of All Fuels (Pty) Ltd
    [F1]" and "The findings establish a pattern of systemic commercial fraud and theft of
    goodwill …": the offence rule matched only "constitute/is/committed … fraud". Both gates now
    drop an offence noun in the narrator's voice unless the sentence is candidate law, names a
    section or element ("Four Pillars of Fraud"), a body or case ("fraud case"), or reports an
    allegation (`tests/worker.test.mjs`).
13. **Findings JSON 1.9.0.** `cross_document_observations` (Sourcery #5) carry each conflict's two
    pages with both the display quote and the byte-faithful `quote_verbatim`, no severity or verdict.
    `candidate_law` (1.8.0) per engine record: the report's own candidate law
    by jurisdiction, the first three provisions as the report prints them ("for counsel to
    confirm"). `legal_hypothesis` stays null: the engine states no legal conclusion.
14. **The review of these fixes** found two blocking and eight minor defects, each fixed and
    pinned with the reviewer's reproduction. Blocking: the late secondary pass weakened a record
    page's finding whenever an analysis page quoted it, so a finding found late is a lead only
    when every page is secondary, and is otherwise re-anchored to its record pages at full weight
    (and the pass now runs before the per-type cap); and the CT26 hand-over took any thin page,
    so only a page the OCR pass rendered (returned with "[OCR]" text, or named by the host's new
    `noTextPages`) counts, and the note no longer calls it an image. Minor: one unnumbered run
    within twenty pages (D03) or five (D04) is one document; a file that states no boundaries is
    one agreement for D39, and different stated documents never pair; a person's field and a
    company's field are kept apart in D11; two properties under one term are a note, never
    dropped; the OCR allowance in D30 applies only when the opening itself carries errors; the
    offence rule keeps a named pattern ("the duress pattern"), a stated record ("opened for
    theft", "states … under duress") and the on-device summary's own wording; and an unanchored
    AI candidate is a duplicate only by CT type or a kind's signature words, never by shared
    ordinary words.

**The two AI reviews, for the record.** The performance review called F016–F018, F004, F003 and
F005 the "strongest findings": four of those six were false (F016 a condition, item 9; F017 an
analysis page, items 1 and 3; F004 an unlinked invoice, item 5; F003 two invoices, item 4), F005
should have been held below serious (item 2), and F018 is item 10. The reviews missed most of this
section; the performance review did note that F001 sits on a markdown analysis page.
The compliance review's points: (1) bands and percentages in the JSON — the severity and
confidence enums are the shared schema's (open, cross-repository, §12.16) and `ocr_confidence` is
the recogniser's own measurement of a page, not a confidence in a finding; not changed. (2)
Three independent verifiers — not met, and the report says so (§12.16). (3) Pending candidates —
candidates are advisory by design and never verified; these two were duplicates (item 11). (4)
"Instructions" in findings — telling the reader to read the original is failure-mode disclosure
(PD6) and stays; the insertion speculation went with item 6. (5) B7 output — `legal_hypothesis`
is null by design; `candidate_law` added (item 13); B3 and B4 produced nothing because no
detector of theirs fired. (6) §15.4 template — the sealed report follows it since PR #216; the
review read only the JSON. (7) OpenTimestamps — the sealed PDFs carry the OTS receipt and the
anchor certificate; the JSON is not a sealed output. Its point that the Constitution's own
verification section reads "SHA-512: [To be generated upon sealing]" is correct
(`constitution.html`, `CONSTITUTION-v8.md`): a locked instrument, for the founder. (8) Two
timestamps — `analysis_reference_utc` is the instant passed in, `generated_utc` is when the JSON
was written; determinism is tested.

### 12.18 Photos sealed as documents (2026-10-06)

**What happened.** The founder picked a photo on the live seal page from a phone and got
"Chat exports (.txt) and screenshots accompany a voice-note batch — add the voice notes first."
`voAddFilesNow` admitted a PNG or JPEG only as a screen grab in a voice-note batch (§12.6a); a
photo on its own had no path to a seal.

**The change (`seal-document.html`).** `voAddFiles` now, when the selection (after any `.zip` is
unpacked) holds no voice note or video and none is already chosen, passes it through
`voPhotosToPdfs`: each PNG/JPEG becomes a one-page PDF (`voPhotoToPdf`) named
`<name>.photo.pdf`, and the intake treats it as any other PDF (merge, seal, forensic scan; the
picture has no text layer, so on-device OCR reads it). On the page:
- the JPEG is embedded by pdf-lib unchanged (its bytes sit verbatim in the PDF); a PNG is
  re-compressed losslessly;
- EXIF orientation (`voJpegOrientation`: a JPEG's APP1 or a PNG's eXIf chunk, both byte
  orders) is applied exactly, mirror images included, through one placement matrix
  (`voOrientMatrix`), so a phone photo stands as the camera meant it;
- the file name, byte count and the **SHA-512 of the original photo file** are printed under the
  picture and set as the PDF subject, so the sealed page names the file it carries.

The seal covers the PDF, not the photo file: the printed SHA-512 is what ties the page to the
original, and anyone holding the original can recompute it. The photo's own EXIF (camera, date,
GPS) is not read into findings by this change. A voice-note batch keeps its screenshots as-is;
a chat `.txt` without voice notes is still refused, now with a way forward (save it as a PDF).
Selections are copied at once and queued (`voIntakeQueue`), so a later pick never lands
before an earlier one still unpacking or converting.
Pinned in `tests/photo-intake.test.mjs`; checked in Chromium at phone width (two photos → two
pages, Seal enabled, merged bundle of two pages), and every orientation case rendered with
pdf.js in Chromium and its corners read back (orientations 1, 3, 4, 6, 8).

### 12.19 The Louw v Naidoo run — one identity typed two ways, a right number is not an identity, one email cluster is one finding (2026-10-06)

The founder sealed `evidence-bundle-6-docs` (158 pages, the Louw v Naidoo matter,
Case 341/2025) and a third-party AI review graded the deterministic engine a C-.
Most of that review mistook the anomaly engine for the **human forensic
narrative** (the sealed "Louw v Naidoo — Narrative and SA Law Advice", a separate
instrument that already carries the ownership chain, the swap-then-sale, the
charter breach, the SAMSA prohibition and the attorney conflict). Two of its
points, though, were real engine-precision defects, fixed here. The review's
calls to add severity tiers or make the engine "detect fraud" are **rejected**:
they would breach Prime Directive 1 (§15.2, no score/severity) and Verdict
Reservation.

1. **D06 / CT09 over-grouped identifiers.** The finding read "4 different
   identity numbers are attributed to one labelled subject: 4805175068087,
   LF210223, 980123 5120 08 8, 480517 5068 08 7". In fact `4805175068087` and
   `480517 5068 08 7` are Louw's one SA ID typed solid and spaced; `LF210223`
   is a DFFE Commercial Traditional Linefish Right, not an identity; and
   `9801235120088` is Naidoo's ID — a *different* person. D06 now classifies the
   identifier type before comparing (`idClass`): `said` = a 13-digit SA ID led by
   a plausible YYMMDD; `alpha` = a labelled passport/lettered code; fishing and
   sardine rights (`LF…`, `KSBS…`), vessel registrations (`DTD…`) and company
   registrations (`NNNN/NNNNNN/NN`, `CK…`) are excluded. Values are compared only
   within one type; the canonical (whitespace-stripped) form dedupes the
   solid/spaced pair; and two full SA IDs with no name between them (the ordinary
   lessor/lessee shape) no longer group on the no-name branch — a `said` pair
   fires only when the SAME resolved person carries two different IDs. The
   annexure-EB contracts (same person → fires; two people → silent) are kept.

2. **D25 / CT37 fanned out one email cluster into six findings.** The bundle's
   `gmail.com`, `gmall.com`, `ymail.com` and `ymail.coi` are within one or two
   characters of each other; the engine emitted every pairwise edge (six
   findings), which then repeated across every name on their pages. D25 now
   groups the qualifying lookalike edges into connected clusters and emits ONE
   finding per cluster. A two-domain cluster keeps the original
   "A beside B — N characters apart" wording (the record and every prior CT37
   regression are unchanged); a cluster of three or more names its members once.

Pinned in `tests/louw-naidoo-regression.test.mjs` (14 assertions, each beside a
positive control). Not changed here: the empty timeline (no dated events
extracted — its own PR) and cross-document contradiction recall (duplicate
21/06/2024 ownership notices, swap-vs-sale), which is a design note awaiting the
founder's steer because it sits near the verdict line.

### 12.20 The empty timeline — dates the record states, not only dates a finding carries (2026-10-06)

The Louw v Naidoo report's §25 read "The engine emitted no dated events for
this document" although the pages named 22 May 2024, 21 June 2024, 15 July
2024, 13 September 2024 and 16 January 2026. Root cause: `voBuildTimeline` built
events ONLY from `finding.anchor.when`, and that bundle's findings were
ID/email/registration — dateless. The engine could read dates (`voExtractDates`)
but never scanned the document text for the chronology.

`voBuildTimeline(findings, textBlocks)` now takes the per-page text (passed at
the call site) and, after the finding-derived events, scans each page for the
dates it states — text layer and OCR-recovered pages alike — and adds them as
page-anchored events (`source: 'document'`), each quoting the line the date sits
on. Guards, all within the Constitution: an impossible date (`voDateSortKey`
returns null, e.g. 25/13/2024) is never ordered and never guessed — it stays its
CT03 finding; a finding date and the same calendar date in the text on one page
are one event (the finding wins); no date is inferred; the per-document scan is
capped. Called without page text the function is finding-only, so every prior
timeline contract is unchanged. §25 of the report now says the dates are read
from the record (findings and page text). Pinned in `tests/timeline-dates.test.mjs`.

### 12.21 Cross-document reading, stage A — a descriptive document fact index (2026-10-06)

The founder approved building the cross-document design (§221 /
`CROSS-DOC-CONTRADICTION-DESIGN.md`) in three sequenced PRs: A a descriptive
fact index (safe), B conflict detection (held behind a wording sign-off), C the
sign-off gate between them. This is stage A only — it asserts no contradiction
and reaches no conclusion.

`voClassifyPage(text, isSecondary)` labels each page (ownership-notice, sale,
swap, lease, permit, certificate, correspondence, analysis-secondary, other);
`voExtractPageFacts(text)` pulls a small fact record — vessel (DTD…, normalised),
parties with the owner direction (previous→new / from→to), date (the
instrument's, never a two-digit-year guess), amount, fishing right (LF…/KSBS…),
company registration — each anchored to a verbatim quote, nothing inferred;
`voBuildFactIndex(textBlocks, secondaryPages)` builds one record per RECORD page
that states a fact and lists secondary/analysis pages separately, so an account
OF the record never enters the record set (the same guard as the timeline). The
result carries `factIndex`; the report prints a descriptive "DOCUMENT FACT INDEX"
section that draws no comparison. Pinned in `tests/doc-fact-index.test.mjs`.
Stage B (conflict detection) and stage C (the wording gate) are not in this
change.

### 12.22 Cross-document reading, stage B — conflict detection, classified by shape (2026-10-06; wording signed off 2026-10-09)

Stage B of the cross-document build (§12.21). `voCrossDocConflicts` reads the
stage-A fact index (RECORD pages only) and reports where the record cannot
reconcile two pages about the same vessel. The founder's wording review made the
durable rule explicit: **the engine classifies the conflict SHAPE before it
writes a sentence** — two pages merely naming the same vessel is not a conflict.
A conflict needs the SAME previous owner (transferor) transferring the vessel to
two DIFFERENT people:

- **Type A — same date.** Both new owners are named inline, symmetric with
  type B: "Page X states [transferor] transferred [vessel] to [A] on [date].
  Page Y states [transferor] transferred the same vessel to [B] on the same
  date, [date]. The record states two transfers of the same vessel by the same
  previous owner on the same day to two different people; both cannot be the
  sole transfer." (At the sign-off the founder chose to name both parties so a
  reader sees at a glance which two are in conflict; both names are facts of the
  record, naming is symmetric, and it neither favours a side nor draws a
  conclusion.)
- **Type B — different dates (chain-of-title gap).** "Page X states [transferor]
  transferred [vessel] to [A] on [date A]. Page Y states [transferor]
  transferred the same vessel to [B] on [date B]. The record states two
  transfers of the same vessel by the same previous owner to two different
  people, and does not explain how the previous owner retained the vessel to
  make the second transfer after the first."

Successive owners on different dates with DIFFERENT transferors (a legitimate
A→B→C chain) raise nothing. Safeguards: `voSameParty` (titles and a mis-parsed
trailing "REQUEST" dropped; core-substring or shared surname) keeps "R. Louw",
"Ritzema Louw" and "Ritzema Louw REQUEST" as one party; the vessel key is
whitespace/case-normalised; an analysis/secondary page is not in the fact index
so it can never raise or join a conflict; and every generated statement passes a
forbidden-words guard (no offence word, no owner determination, no verdict, no
"therefore"/"consequently"/"valid"/"void"/"title"…). The result carries
`crossDocConflicts` and a "CROSS-DOCUMENT OBSERVATIONS" section ("both pages are
quoted verbatim; the engine does not select between them"). Pinned in
`tests/cross-doc-conflicts.test.mjs`.

**The forbidden-words guard is a labelled channel (founder merge condition,
2026-10-09).** It filters the engine's GENERATED STATEMENT only — never the
verbatim QUOTES. A quote is evidence; the engine never edits the record, so a
quote may legitimately contain a word the guard blocks in engine prose. Two
regression assertions lock both directions: a conflict whose quote contains
"valid title" still emits with that quote intact, and a conflict whose generated
statement *would* contain "void" (via a new-owner name) is suppressed, while the
same shape with a clean name fires. The principle generalises: any future
engine-side filter (PII redaction, summarisation, de-duplication) is scoped to
the engine's description of the record, never to the record itself.

**Lesson logged:** the engine must not infer the shape of a conflict from the
fact that two pages mention the same subject. Conflict shape is derived from the
relationship between the two claims (same transferor + same date = type A; same
transferor + different dates = type B); the detector classifies before it writes.

### 12.23 Shape-correctness hardening — negation gate + transfer-local date (2026-10-09)

Two reviews of the `evidence-bundle-19` run — a third-party AI performance report
(`ENGINE-QA-BUNDLE-19.md`) and Sourcery on PR #224 — independently found the same
defect: a detector reading a NEGATED clause as a positive assertion. The real p.8
text, "…the respondent's document, on its face, **was never signed by or on
behalf of** the respondent," is the *absence* of a signature, yet D08 (CT11)
raised "Potential authority exceeded." The owner-direction extractor had the
same hole ("…was never transferred from X to Y" could become a positive transfer
claim and a false cross-document conflict).

**One shared matcher, both detectors.** `voNegatedBefore(text, idx)` answers a
single question — does the phrase at `idx` sit inside a negated clause? — and
both D08's authority patterns and `voExtractPageFacts`'s owner-direction /
acquirer patterns consult it. The negator must be the operative token governing
the phrase (end-anchored in the clause, a couple of adverbial fillers allowed),
so a distant noun-negation ("there is no dispute that X transferred…") does **not**
suppress a real claim. No regex lookbehind (Safari < 16.4): the preceding clause
is sliced out and tested forward.

**Transfer-local date (shape correctness, not precision).** The conflict shape is
Type A (same day) vs Type B (chain-of-title gap); a wrong date flips it and
writes the wrong sentence. `voExtractPageFacts` now records `ownerDate` — the date
read from the transfer's own clause (`voTransferDate`), not the first date on the
page — and `voCrossDocConflicts` classifies on `ownerDate`. An unrelated earlier
page date can no longer flip A→B.

Pinned in `tests/detector-recall.test.mjs` (CT11 does not fire on the negated
p.8 text; still fires on a positive match even when a negated one is also present)
and `tests/cross-doc-conflicts.test.mjs` (the shared `voNegatedBefore` against
both detectors' real text; a negated transfer raises no conflict; an unrelated
earlier date does not flip the same-day shape).

**Precision hardening (same PR, after the founder's sign-off of the shape pair):**
- **Shared surname alone no longer merges two people** (Sourcery #1). `voSameParty`
  now requires a shared surname AND compatible given names (`voNameFirstCompatible`:
  an initial against a name starting with that letter, equal names, or one a prefix
  of the other). "R. Louw" ≈ "Ritzema Louw" still holds; "John Smith" and "Jane
  Smith" are kept apart. An unreadable (all-stopword) name no longer matches by
  default.
- **A transfer is bound to its own vessel** (Sourcery #2). `voExtractPageFacts`
  records `ownerVessel` (the vessel named in the transfer passage); on a page that
  lists more than one vessel, `voCrossDocConflicts` groups the transfer under that
  vessel, else the sole vessel, else none — never under every vessel on the page.
- **A transfer stated in the title sentence is not stripped** (Sourcery #4). The
  leading-title strip is skipped when the opening sentence itself states a transfer
  (`voHasOwnerDir`), so "Deed: X sells DTD910Z to Y." keeps its transfer.
- **Quote fidelity** (Sourcery #7). The record now stores a **byte-faithful** quote
  (`ownerQuoteFull` via `voFactSnippetRaw` — exact whitespace, no normalisation, no
  cap) alongside the normalised display `ownerQuote`, and the conflict carries both
  (`a.quoteFull` / `a.quote`). The CROSS-DOCUMENT OBSERVATIONS section no longer
  claims "quoted verbatim": it says the quotes are "shown from the page", notes that
  display may collapse whitespace, shows the passage whole where it fits, marks an
  excerpt "(excerpted)", and keeps the 180-char cap on the body excerpt only — the
  byte-faithful passage stays in the findings record and at the cited page. (Not
  done here, deliberately, to keep the PR narrow: adding the cross-document passages
  to the printed §26 EVIDENCE APPENDIX — a separate, optional follow-on.)

Pinned in `tests/cross-doc-conflicts.test.mjs`. The O(n²) pairwise note
(Sourcery #6) is deferred.

### 12.24 Sourcery review round on #225 (2026-10-10)

Sourcery's review of the hardening PR found real defects in the new code; each was
fixed test-first (the #2 case was pinned red, then made green):

- **Negation "no"** (Sourcery #1). `voNegatedBefore` now recognises bare `no`
  ("no transfer from X to Y"). The end-anchored filler rule still keeps a distant
  noun-negation ("there is no dispute that X transferred…") from suppressing a real
  claim — both directions pinned.
- **Byte-faithful quote from pristine text** (Sourcery #3/#4). The seal-boilerplate
  blanking in `voExtractPageFacts` is now **length-preserving** (equal-length
  spaces), so an index in `raw` is the same index in the pristine `orig`.
  `ownerQuoteFull` is read from `orig` (not the blanked `raw`) and is the **full
  transfer sentence** (`voFullQuote`/`voSentenceBounds`), not a ±90 window — so
  "quoted from the page" is literally true and the stored quote is the exact source
  slice. `voSentenceBounds` masks initials ("T.F.", "R.") so their dots are not read
  as sentence ends, and keys off the match START (never the owner-name regex's
  greedy length).
- **Vessel binding** (Sourcery #2). `voOwnerVessel` binds a transfer to the vessel
  in its OWN sentence, else the immediately-preceding sentence **only when that
  sentence names exactly one vessel** — so a "Vessel DTD200A." subject line before
  the transfer is caught, while a multi-vessel listing ("Vessels A and B.") is
  ambiguous and binds nothing (no false conflict). Both the catch and the
  ambiguous-no-bind are pinned, plus a paired control (Sourcery #6) proving the
  multi-vessel transfer is retained and isolated.
- **JSON export** (Sourcery #5). The findings JSON omitted the cross-document
  observations; it now carries `cross_document_observations` (schema v1.9.0), each
  with the display quote AND the byte-faithful `quote_verbatim`. (The earlier claim
  that the byte-faithful text was "in the findings JSON" was not true until this.)

The test runner (`tests/run-all.js`) now prints its OWN authoritative PASS/FAIL per
suite from the process exit code (and signal), so a suite's self-printed banner is
never what pass/fail is read from.

### 12.25 Delivered-file OpenTimestamps receipts (2026-11-06)

**The interoperability defect.** Legacy PDF seals submitted
`SHA-256(UTF-8(original SHA-512 lowercase hex text))`. The detached receipt was
internally consistent with that formula, but opentimestamps.org quite correctly
reported `File does not match original` when given the sealed PDF: direct
OpenTimestamps verification expects `SHA-256(exact uploaded file bytes)`. This
was a verification-method mismatch, not evidence that the historical PDF had
changed. Existing sealed PDFs, certificates and receipts remain immutable and
legacy verification remains supported.

**The forward correction.** New document and report seals call
`voSubmitDeliveredFileOTS` only after their final bytes exist. For the main
document that means after VO-SEAL2 and after optional encryption, using the
encrypted bytes when those are what the user receives. The technical report,
court-ready narrative and standalone forensic narrative follow the same rule
after their own sealing. A final PDF cannot contain its own final raw-file
hash, so its pre-seal QR carries `otsDigestScheme: delivered-file-sha256` and
its Subject carries `OTS:DELIVERED-FILE-SHA256`, not the digest. The digest is
computed afterwards, recorded in the anchor certificate and receipt, and
recomputed by `verify.html` from the uploaded delivered bytes. For `.voice`,
seal inspection uses the decrypted PDF while OTS verification hashes the
original encrypted container. A standard encrypted PDF cannot expose its seal
Subject without the password; the verifier requires pdf.js to confirm that a
password is needed, reports that seal inspection is locked rather than claiming
no seal or tampering, and tries the new raw-encrypted-byte digest only as a
candidate. Older encrypted deliveries may require the explicit legacy digest on
their anchor certificate. The anchor certificate labels the digest
`SHA-256 OF THE EXACT DELIVERED FILE BYTES`; a new PDF plus its `.ots` receipt
can therefore be uploaded directly to opentimestamps.org.

**Compatibility boundary.** The explicit new marker takes precedence and never
silently falls back to the legacy formula when delivered bytes are unavailable.
Without that marker, matching-QR and embedded legacy digests retain precedence,
then the old ORIG/embedded SHA-512 derivation runs exactly as before. Anchor
certificates remain detached records carrying their explicit digest, which takes
precedence over any matching document QR. New Seal Certificates also carry the
actual submitted digest in an optional `OTS:` Subject field; historical three-field
certificates retain legacy resolution. A calendar 404 is presented as no confirmed
proof found—pending or not submitted—rather than proof of submission, so an
unprotected sender copy cannot create a false perpetual-pending claim. Voice
notes were already timestamped as unchanged raw bytes and are unchanged by this
correction. The older `seal-module/web/` pages are non-live snapshots and were
not rewritten. `tests/batch7d-ots-delivered-bytes.test.mjs` pins real receipt
bytes, all four post-seal pipelines, password delivery, both metadata markers,
and every legacy resolution path.

### 12.26 Standalone narrative deterministic fallback (2026-11-08)

**The missing output.** The 7 November Greensky seal set contained the technical report and
court-ready narrative but no `forensic-narrative-sealed.pdf`. Its technical report recorded 22
findings and dated events; its court-ready provenance recorded that no AI-written section passed
the gates. The standalone builder accepted only AI-provenance parts, so when no compliant
standalone AI part was available it returned no bytes. Several causes—no dates, no eligible
findings, narrator failure, gate rejection and rendering—collapsed into one generic status.

**The correction.** `voDeterministicForensicNarrativeParts` gives the standalone product the same
deterministic safety net already required for narratives by `DEPLOYMENT.md`. Document chronology
entries must verify verbatim, after whitespace normalisation, against the current run's sealed
page text. Dated findings must pass the same `humanNumberable` eligibility predicate and use
their own `anchor.where` page. AI candidates and Brain 9 recommendations are excluded. Each
fallback part is marked `provenance: 'engine'`; `buildForensicNarrative` applies the unchanged
render-time §15.2 and overclaim gate to it just as to an AI part. If no part passes, no PDF is
produced. The renderer returns failed part indexes so a render-rejected AI part is backfilled
individually without discarding compliant AI siblings. The cover and certification distinguish
deterministic, AI and mixed output, and the results panel discloses fallback use. Empty dates,
missing findings, narrator gate failure,
unavailability, timeout, rendering, sealing and timestamping now have distinct diagnoses.

**Boundaries.** This does not rewrite the historical Greensky seal set and does not make a
semantic finding true by sealing it. A corrected report requires a fresh run and fresh seals.
`tests/forensic-narrative.test.mjs` reproduces the gate-failure shape, checks exact source-text
verification, excludes AI-only material, pins multi-page date anchors, and proves that an
engine-provenance overclaim still fails the gate.

### 12.27 The 368-page scan review — genuine pairs, annexure context and extraction limits (2026-11-14)

**The review boundary.** The uploaded sealed evidence bundle, reports, narratives, certificate and
receipt are immutable historical records. Their seals establish byte integrity, not that every
semantic finding was correct. This correction changes future engine and narrator runs only; it
does not rewrite or reseal those artifacts.

**Claim/counter-claim discipline.** D03B now pairs event-date statements only inside one stated
document or one local unnumbered run, so one matter's franchise expiry cannot be compared with
another matter's expiry. The genuine same-event 2018/2019 pair remains. D06B excludes authority,
capacity and mandate from ownable assets. D10B requires an express denial/repudiation or direct
finite-verb negation, raises proposition overlap to 75%, and deduplicates by the committed
proposition rather than emitting one finding for every repeated denial. Conditional confidentiality
clauses are not their own counter-claims.

**Contract form and annexure context.** D09A excludes standard-form numbered contract wording and
requires 80% shared eight-word-shingle containment in addition to vocabulary overlap and different
closing blocks. Near-identical substantive letters under different hands remain reviewable, but the
output says direct human comparison is required and similarity alone does not establish coordinated
drafting or collusion. D21 resolves Annexure I/1 where the record expressly identifies the Base
Schedule as Annexure 1 and substantive fee/rate content is present. It also resolves an
initial-director Annexure A reference when the next page carries `INITIAL DIRECTOR DETAILS` and
`Full Name`; genuinely unresolved references remain findings.

**Goodwill and independence.** D39 no longer treats structural-improvement compensation plus a
property purchase right as goodwill recognition and denial. A sale of the remaining term before
expiry is compatible with goodwill ending at expiry; Path C is confined to pricing after extinction
or beyond the term. Express goodwill recognition/denial and genuine post-extinction pricing controls
remain. D41 does not treat a complaint's abstract coercion allegation and an institution's summary of
that complaint as independent coercive-conduct evidence; direct coercion and ultimatum language stay
available.

**OCR and unreadable pages.** Documentary chronology years use fixed deterministic bounds (1900
through 2200), and garbled local date context is quarantined from `voBuildTimeline`. Thus OCR debris such as
`2/2/1313` cannot become a historical event. D17 near-empty output is CT54, severity 2, classified
as `EXTRACTION`: an examination-coverage limit, never automatic insertion, removal, alteration,
forgery, perjury, tampering or fraud evidence. The legal renderer maps CT54 to no candidate offence
statutes. `tests/scan11-findings-repair.test.mjs` pins every negative and positive control; the older
D17/D39 expectations that had pinned the reviewed false readings were corrected with their reasons.

### 12.28 Focused narrator repair after live gate rejection (2026-11-15)

The merged §12.27 deployment passed its unit and asset-integrity checks, but a fresh production
scan still returned `gate_failed` for the AI narrative sections and correctly used the labelled
deterministic fallback. A bounded 368-page synthetic narrator call with seven supplied pages and
361 expressly omitted pages passed; a separate all-368-pages-supplied stress call was withheld
when its draft failed the gate. These are different outcomes and must not be reported as one
blanket live pass.

The gate-rewrite path repeated the full sealed bundle, findings JSON and technical report and
retained the original long-form word pressure. On a short record that encouraged padding and gave
the rewrite another large, slow prompt. A gate repair now receives only the focused excerpt and
findings, explicitly puts accuracy before length, forbids narrative additions and repetition, and
uses at most 1,400 output tokens. Expansion repairs retain the full record context and full
section token budget so they can add grounded facts outside the focused excerpt. The initial call,
record-coverage disclosure, model, shared deadline, anchor/language/quotation/pillar/overclaim
gates and deterministic fallback are unchanged. No gate threshold is loosened.
`tests/worker.test.mjs` pins the smaller gate-repair prompt, exclusion of all three repeated record
blocks, concise token budget, anti-padding instruction and a compliant rewrite passing the same
gate. A separate expansion control pins the retained record blocks and section token budget. Live
acceptance remains a post-deployment check, not a unit-test claim.

### 12.29 PR #327 review corrections — evidence boundaries

Report exclusions require analysis-page signals; plaintext seal sequences, including a
bundle-wide outer sequence, do not exclude pages. Unrecognised gaps remain eligible for
scanning even if they may be report continuations; the exclusion note still names the
pages set aside. Signed rules receive empty slots for excluded pages, retaining page
numbers without matching placeholder text. WF7 and metadata suppression count seal
signals only on remaining evidence pages; when none remain, WF7 says status is
undetermined.

Document boundaries are cached by the run's page array, not shared across concurrent
scans. D07A restricts an authority-instrument search to the identified affidavit or,
where boundaries are unavailable, a bounded nearby window that is identified as such.
An unrelated "no dispute" clause does not negate an attached resolution; absence and
negated attachment/production claims are checked only in the instrument's own clause.
Report exclusion does not follow from letter-spaced "FORENSIC REPORT" wording or a
seal footer alone. AI-compiled summary pages identified on the first two pages are
also omitted from signed-rule matching, while remaining in the disclosed analysis.
D02C associates a captured-entry amount with its own clause instead of the nearest
unrelated invoice amount. Routine service admissions (including document-description
interludes and receipt details) do not hide a separate substantive admission. The
standalone narrative cover derives a reference from the source seal when the production
caller supplies no case reference; that reference is not the separately sealed
narrative's hash.

`tests/pr327-review.test.mjs` exercises synthetic outer and forged seals, exclusion
disclosures, signed-package matching, embedded-seal metadata, affidavit boundaries,
negation, admissions, captured amounts and overlapping scans. `tests/forensic-narrative.test.mjs`
checks the cover reference. `tests/annexure-eb-regression.test.mjs` now has 515 assertions.

### 12.30 Embedded platform output, CT55 anchors and verifier status (2026-12-07)

Prior VO output pages are quarantined only on strong structural signatures: the generated-under-
protocol certification sentence, a VO seal-manifest heading, or a branded Fraud Liability Trigger
Memo. A primary-record heading wins over quoted certification wording; a seal footer or a bare
mention of Verum Omnis is not enough. Each excluded page is disclosed, and WF3 fails only when
the union of excluded report and rendered-analysis pages leaves no record page to examine. WF7
uses the same excluded-page count for its disclosure.

D09A/CT55 requires two verbatim source excerpts, keeps both quote anchors even when their text is
identical, skips pages in the same known document segment and pairs with the same explicit
sender/signatory, and collapses connected duplicate-page pairs into one finding listing every
page. Unknown authorship is not guessed. The printed §15.4 table labels its one-engine result
`SINGLE-VERIFIER DETERMINISTIC — awaiting Triple Verification corroboration`; an unavailable
counter-check is `NOT-RUN`, not `PASS`. The findings JSON's existing status contract is unchanged.
OCR-tolerated narrator anchors carry `ocrVerified: false` and disclose that they were not checked
against the page image. The Worker already has one bounded format retry for malformed narrator
output; its presence in source and tests does not establish that a particular deployed build
contains it.

The report party list and person-mention index reject organization/title-shaped labels and
leading text fragments while retaining legal-role entries and names explicitly identified as
people. Synthetic regressions in `tests/batch5f-gate-trace.test.mjs`, `tests/batch5-detectors.test.mjs`,
`tests/finding-verification.test.mjs` and `tests/batch7d-anchor-tolerance.test.mjs` pin these
boundaries.

### Prior framework-analysis pages and seal furniture

Prior analysis written against the Verum Omnis framework can be produced by another tool.
Independently recognisable report, contradiction-ledger, brain-output and declaration pages are
excluded in place, each disclosed in extraction notes; neighbouring primary evidence stays in the
scan. WF3 reports excluded analysis instead of claiming none was found. Recognisable sealed-evidence
source footers are stripped before conduct-ledger extraction; their text is not an event.
An inner sealed-bundle source and page marker remain record content. A declarative quoted
instrument clause is kept apart from a following flattened table or question; conditional
glosses are not denials. A uniquely identified, segmented instrument continuation may supply
the original clause; ambiguous sources remain identified as narrative.
Contradiction classification requires distinct quoted statements; questions and definitions cannot
serve as denial horns in the guarded detectors. An unsigned claim sharing a sentence with an
unanchored procedural observation is withheld or narrowed. Severity is capped for narrative-only
and single-page examination-limit findings; the highest rank requires independently sourced
documentary statements attributed to one party. Overlapping CT54 coverage findings are combined.
Findings JSON actor fields are bound to nearby names in the quoted passages or say "unattributed".
The court-ready narrative omits GPS coordinates while retaining the location-derived jurisdiction;
seal metadata is unchanged. `tests/detection-credibility.test.mjs` and
`tests/findings-json.test.mjs` cover these boundaries with synthetic records.

### 12.31 The Constitution travels inside sealed output (2026-12-08)

Founder instruction: a citizen should be able to take a sealed file to their own AI and
get findings and advice, so the governing rules must be **in** the file, not behind a URL.
Until this change the report's `CONSTITUTION & AI GOVERNANCE` section named both instruments
and printed their seals, and its machine-reader box gave the canonical/JSON/`llms.txt` URLs;
the Seal Certificate carried nothing constitutional at all.

`CONSTITUTION.binding` in `forensic-report.js` now holds the sixteen Prime Directives plus
Article X, **copied verbatim from the block the narrator operates under**
(`worker/verum-rules.js` `VO_CONSTITUTION_V6`). `secConstitution` prints every entry under
`Binding rules carried in this sealed document`, and `buildSealCertificate` gains a
`CONSTITUTIONAL GOVERNANCE` page (one per certificate, shareable and PRIVATE alike) that reads
the same list through `VerumReport._constitutionBinding()` — one source, so the page cannot
drift from the report. The certificate's version prints pages as `CONY < 64` demands a
continuation page rather than running off the sheet.

Three boundaries are deliberate. First, **the internal severity weights are not printed**:
that block carries `CONSTITUTIONAL SEVERITY ... NEVER printed`, so the list is the directives and
Article X only, and a test fails if a weight string reaches it. Second, **directive 16 is quoted
only to its first clause** ("Findings are stated as fact; verdicts belong to the court"): the
instrument then calls an established finding "verified", and no report here may (the wording rule
behind the two regression guards). Section and page both state that departure, so a reader is
never told the list is the whole paragraph when it is not. The two guards themselves are
**untouched** — both still ban "verified findings", "might", "possibly" and "appears to" outright
anywhere in the rendered report. Third, **Findings JSON carries the same block** (founder ruling
the same day): 1.12.0 adds a `constitution` object - version, seal, full SHA-512, sealed-at,
anchor, court status, canonical and JSON URLs, the v8.0 governance charter, the adoption pointer
and the same `binding_rules` array, read from `VerumReport._constitutionBinding()` rather than
re-typed. It sits beside the findings, never inside a finding record, so no finding's shape or
meaning moved.

The Court-Ready Narrative carries the rules too: it is the document a citizen hands to their own
AI for advice, and a sealed advice report without its governing rules would be the one gap in the
guarantee. Each certificate page also prints the seal id, the document's SHA-512 and its page of
total, so a page separated from the certificate stays tied to its seal.

`tests/constitution-in-seal.test.mjs` (28 assertions) asserts the **content**, not the source
text: it reads the exported line lists (`_constitutionSectionLines`, `_constitutionPageLines`)
that the section and the page draw, so a loop that emits nothing cannot pass, and it requires
exact equality with the narrator's directives rather than substring containment, so a truncated
rule cannot pass either.

### 12.32 Every sealed bundle opens with a scannable front cover (2026-12-08)

Founder instruction: a bundle that goes to court is printed, and the judge should be able
to take a phone, scan the front page and see **on the phone's screen** what was sealed,
when, and its fingerprint. `buildSealedPDF` inserts a cover as **page 1** before the
stamping loop:

- navy page, gold rules, the Verum logo (falling back to the wordmark when the image cannot
  be fetched), `SEALED BUNDLE`, and the bundle or client name;
- a **large QR** (up to 66% of the page width, and as large as the printed record leaves
  room for) carrying **the seal record itself as plain text**, built by `voCoverQrText`:
  seal id, the sealing timestamp with its zone, the total page count, the **full 128-hex
  SHA-512 in two 64-character lines**, the seal type, the opted-in identity/GPS/device rows,
  a `Verify online:` link to `verify.html?h=<first 32 hex>` and the line "Seals prove
  integrity and time of sealing only." A camera therefore displays the details with no
  network round-trip and no dependency on this site still answering - which is the point,
  because the code is printed **inside** the sealed bytes and cannot be added to the paper
  afterwards without changing the SHA-512. The per-page header band keeps the short
  `verify.html?h=…&m=…` link: a ~500-1000 byte record at 31 pt would be an unreadable smear;
- drawn with a **quiet white margin and no frame**: a drawn box around a QR makes a phone
  camera hunt for the finder pattern on a printed page;
- the seal record printed below it in the order a reader checks it - seal id, sealed
  timestamp, the SHA-512 **labelled "file as uploaded"** (a delivered file cannot contain
  its own final hash, §12.6), total pages with "this cover is page 1", seal type, and the
  opted-in GPS/device/sealer/ID/email rows;
- a caption that says the seal details are inside the code (it drops that claim, and falls
  back to the short link code, if the record code could not be drawn), plus the Hub address;
- when the sealer has not opted in, one italic line saying the rows are absent rather than
  silently omitting them.

**Layout arithmetic.** The record is measured *before* the QR is sized (`rowsH`, `noteH`),
and the QR takes `min(66% of width, 40% of height, the space left)`. The first version drew
a fixed 66% and then dropped any row that did not fit, so a sealer who ticked "include my
details" could lose the email row without any message.

**Page geometry.** The cover carries no header band, so its media box grows downward for the
footer only (`bandH = isCoverPage ? 0 : headH`); extending it upward left a white strip above
the navy and floated the top gold rule into the middle of the page.

The cover is page 1 of `n`, so the per-page footer counts it ("1/n"), and the watermark and
the small header QR panel are skipped on it. If cover drawing throws for any reason the seal
continues without it - the same rule as the QR itself: nothing in the cover path may abort a
seal.

**Capacity.** The record is generated at error-correction **H** and retried at **M** on the
same text if it overruns; the hash is never shortened to make it fit. Worst case with every
opted-in row and a long commercial name is about 1000 bytes, inside H's 1273-byte maximum.
If the measured space could not hold a readable code (under 40 pt) the cover prints the record
alone and says the code is absent - the record is the permanent part, so it is never the thing
that gets clipped.

**One timestamp, one page count.** The cover, the per-page footers and the Seal Certificate all
use the sealing time the pipeline captured (`sealMeta.t`), not the later clock reading inside
`buildSealedPDF`: one seal, one recorded time. Two page-count traps are handled explicitly -
a password-protected run inserts its `DOCUMENT PROTECTED` notice **behind** the cover (index 1,
so the cover stays page 1) and that page is counted in the printed total and in the footer
numbering (1/3, 2/3, 3/3), and a multi-document bundle labels the digest `SHA-512 (ASSEMBLED
BUNDLE)` because the sealed bytes are the merged set, not any single file the sealer uploaded.

**Failure containment.** If cover drawing throws, the inserted page is removed rather than
shipped as a blank sheet the stamping loop would treat as document content. The logo request is
bounded by an `AbortController` and a five-second timer (not `AbortSignal.timeout`, which
Safari before 16.4 lacks), so a stalled image cannot hold a seal open. The opt-in and the bundle
name are read once, in `collectSealMetadata`, and the cover uses those snapshots: re-reading the
live checkbox after the QR had already been built could have printed details the public QR
omitted, and re-reading the live file selection could have labelled a sealed bundle with a file
the sealer picked after the run had already read this one.

**The contract exception, stated.** `REFERENCE.md` says every seal QR points at
`verify.html` and that the link never moves - the Android app and the fraud firewall parse it.
The **cover** code is the one deliberate exception, because the founder's requirement is that a
judge's phone show the details with no network at all. Every other code on the bundle - the
per-page header band, the Seal Certificate, the Anchor Certificate, the results panel - still
carries `verify.html?h=<first 32 hex>&m=<metadata>`, and the cover record itself ends with a
`Verify online:` line carrying `verify.html?h=<first 32 hex>`, so a reader who does want the Hub
is one tap or one paste away.

**Privacy is unchanged.** Identity, GPS and device rows are printed only when the sealer ticks
"include my details in the QR" - the same `#includeIdentityInQr` latch `buildQrPayload` reads
- so a cover handed to a judge or filed cannot print more than the public QR would (§12.6).
The row labels say "as entered by the sealer" / "sealer-reported", because the coordinate and
device are what the sealing device reported, not a measurement of where the document was made.

`tests/seal-cover.test.mjs` (54 assertions) executes `voCoverQrText` and asserts what a phone
will display - the full hash, the timestamp, the page total, the verify line, the opt-in
boundary and the capacity headroom - plus the wiring (record code on the cover, short link in
the per-page band, measured-before-sized layout, no frame). `tests/browser/seal-verify.spec.mjs`
seals a synthetic one-page PDF in Chromium, Firefox and WebKit and expects **two** pages
(cover + document), so a cover that fails to insert or a pipeline that silently drops it fails
the browser suite.
### 12.33 The 30-document run: six defects, each measured (2026-12-09)

The founder sealed `evidence-bundle-30-docs.pdf` (382 pages, 34 document segments, 380 of them
image pages recovered by OCR) and asked what the engine got wrong. Six things, all in the sealed
artefacts:

1. **Eleven "Impossible date" findings that were not dates.** D03 sealed `05/45/2000`,
   `10/54/2073`, `41/1/2001`, `17/31/2013` and seven more at the top of the report, all from two
   OCR-rescued bank-statement pages (pp. 273, 274, 288). The year horizon could not see them: their
   years are ordinary. **Guard:** a token is date-shaped only when one field can be a day (1-31) and
   the other a month (1-12) under at least one reading. A row of table cells is not a fortnight of
   fabricated dates. `31/02/2021` still fires - the month reads in both conventions, only the
   calendar refuses it - and `15.20.2025`, a commodity code the year horizon also missed, now
   correctly does not. The pages stay disclosed: the OCR provenance names them for a person to read.
2. **The JSON contradicted the report on OCR weight.** The report said "33 findings: 1 at full
   weight, and 32 anchored only on OCR-recovered pages"; the JSON said `ocr_anchored: false` on all
   36 while `ocr_provenance: true` on 35. It was a self-contradiction *inside* the JSON. `ocr_anchored`
   read a flag only a later pass sets, and the page parser the JSON emitter used returned pages as
   **strings** while every engine page array is numeric, so its comparisons matched nothing. The
   emitter now carries its own range-aware numeric parser (it lives in a separate `<script>` tag) and
   computes one value: `ocr_provenance` and `ocr_anchored` are two fields over one measurement, so they
   cannot disagree again.
3. **AI candidates printed invented finding types.** `INCONSISTENT_ID` and `GOODWILL_CONFLICT` were
   sealed as if they were taxonomy types, with `ct_name: null`, no definition, and both advisors
   UNSURE. The assess prompt had invited exactly that ("otherwise a short descriptive UPPER_SNAKE
   type"). **Guard:** the prompt allows only a CT01-CT62 code; the client asserts it, so an invented
   label is recorded as an AI-identified candidate with no engine type; the JSON says
   `ct_name: 'AI-identified candidate'`, `ct_category: 'AI_CANDIDATE'`; the report prints "no engine
   type" instead of the label. Brain 9 already worked this way.
4. **Every record named the bundle as its source, and the documents inside it had no names.** All 36
   `source_document` values were the file name, `cross_document_observations` was empty, and WF6
   titled segment after segment after the footer the bundle's own inner seals print on every page
   ("OCR GH2 i Verum Omnis Sealed Document Source"). **Guard:** a head that carries the platform's
   seal furniture names nothing, so the segment keeps its page range and no title; a new
   `source_segment` field names the document the cited page falls in (`Franchise Agreement (p. 1-10)`),
   in the finding and in `detected_fact`, while `source_document` keeps its documented meaning (the
   uploaded file) so no consumer that resolves a file by it breaks; and the evidence statistics say
   "1 file, 34 document segments" instead of "Documents analysed 1" beside a list of 34.
5. **The same two provisions on 31 of 36 rows.** A TENSION is, in the engine's own class note,
   "recorded for review, not as a contradiction", yet it carried common-law fraud and Companies Act
   s76/s214/s215. Naming an offence beside a finding the engine has not established is the engine
   asserting it. **Guard:** `statutesForFinding` gives a tension the evidentiary line only
   ("corroborate against independent records - no specific statute asserted"), checked through
   `voFindingClassOf` so a record without the class stamp gets the same treatment; an established
   contradiction keeps its candidate law, and an unsigned agreement or a contract finding keeps the
   subject its own rule gives it.
6. **Brain 9 read the wrong 65 pages.** "read pages 4-5, 7-12, 14-16, 19-25, 27-34, 36-65 of 382
   (16 windows); 0 anchored recommendations" - every finding sat at pages 245-376. Unflagged pages
   were queued **first** and flagged pages last, so the 16-window cap spent its whole budget before
   reaching the evidence. **Guard:** flagged pages are read first, and `voSweepBudget` keeps a
   quarter of the capped budget for the rest of the bundle, so neither half can starve the other.

What did **not** change: every gate, every taxonomy name, the report's structure, and the rule that
an AI review removes and changes nothing.

### 12.34 The evidence-bundle-3 run: seven precision defects and a narrator that never spoke (2026-12-09)

The founder sealed `evidence-bundle-3-docs.pdf` (102 pages) from the Drive folder of 9 December 2026.
The AI narrator wrote **nothing**: all three parts returned `no_json` at 17,118 / 16,340 / 20,991 ms
with HTTP 200, so the narrative fell back wholly to the deterministic chronology. The report carried
eight findings; five were artefacts of the same kind — a cue matched as a fragment of a word that
means something else.

1. **The chronology opened on a licence file number.** `E/2025/11/06/0003` (bundle p. 6) contains the
   run `11/06/0003`; `VO_DATE_TOKEN_RE` read it as a date, and the narrative planner's `y < 100`
   widening turned the year `0003` into **2003**, so it sorted first, bounded Part I, and forced the
   three-part split. **Guard:** a date token immediately preceded or followed by `/` or `-` inside a
   longer alphanumeric run is a reference, not a date (`voDateInsideReference`), and a four-digit year
   with a leading zero is not a year (the planner returns null). `31/02/2021` still fires.
2. **"i admit" matched inside "i Admitted Attorney".** The commissioner-of-oaths block
   "HAROUN TIMOL | i Commissioner of Oaths i i Admitted Attorney (RSA)" (p. 60) was sealed as
   **CT01 Conduct Admission** — the four characters `i i ` before `Admitted` supplied the cue.
   **Guard:** every admission cue is matched as whole words with a non-alphanumeric boundary
   (`voCueAt`), so `i admit` can never be a prefix of `admitted`.
3. **A conditional was sealed as an unsigned agreement.** "If the files produce a surrender document
   the incumbent never signed, or the original certificate he lost, …" (p. 10) became **CT23**.
   **Guard:** a signature stated as missing inside a conditional head (`if`, `unless`, `whether`,
   `in the event`, `provided that`, `assuming`) within the same sentence is the writer's hypothesis,
   not the record's statement (`voHypotheticalAt`).
4. **A qualification was sealed as a factive commitment.** **CT57** paired the oath letterhead
   "Admitted Attorney (RSA) Unit 13, Lakeside Office Park …" (p. 16) with a memorandum clause on
   shareholders' meetings (p. 19); a second pair used the licence-condition noun "declaration by the
   licensed wholesaler …" (p. 31 vs 39). **Guard:** `admit*` before an occupation
   (attorney/advocate/notary/conveyancer/practitioner) is an admission *to practice*, and
   `declaration by/of …` is a document, not the author behind a proposition.
5. **Two copies of one form were sealed as coordinated drafting.** Pages 22 and 67 are both
   "MOTIVATION FOR RETAIL LICENCE APPLICATION 10 February 2026", 91% shared vocabulary because they
   are the same instrument printed twice; OCR noise at each page's end satisfied the "different
   closing blocks" test. **Guard:** the same form heading **and** the same date at the two page heads
   (`formSignature`) identify one instrument, so the pair stays silent; two different letters on one
   letterhead, or the same words under different hands on different dates, still fire.
6. **The narrator's answer was there; its JSON was not closed.** All three parts ended in `no_json`
   because the model reached the token ceiling inside the `text` field, so no closing brace existed
   and `extractJsonObject` returned null; the section then fell back to the fixed template.
   **Guard:** `humanSalvageTruncatedText` recovers the text that did arrive, cuts at the last whole
   sentence, and hands it to the evidence gate — which still drops every unanchored sentence, so a
   truncated draft can lose sentences but cannot invent them.

7. **The engine read the founder's own narrative back as evidence.** Pages 1-11 of the bundle are
   his Third Edition account; the engine used its conditionals ("If the files produce a surrender
   document the incumbent never signed", p. 10) and its analysis ("Each hat is a different lever
   against an incumbent", p. 4) as the record's own statements. Text classification cannot separate
   "our analysis, bound into the bundle" from "a court document that quotes analysis", and guessing
   would hide real findings. **Guard:** the intake already knows which source file each page came
   from, so `voMergeBundle` records the page ranges of files this platform produced (sealed report,
   narrative, court-ready narrative, findings record, anchor certificate; not the sealed bundle,
   which is the record) and `runForensicEngine` takes them as `opts.selfAuthoredPages`. Those pages
   are excluded from detection exactly as a prior Verum report is, and the extraction note says so
   by name: "The platform's own output: page(s) 1-11 came from a file this engine produced".

Two things this run did **not** have, both already built and unmerged at the time: the seal front
cover with the QR record (#415) and the `[AI]` observations, one-sentence sections and narrowed
narrator rulebook (#416). Neither is a defect of the engine at `222f401`; both are work waiting on a
merge. What the run did prove: the Constitution block was in the report (§28, 16 binding rules and
Article X) and in the findings JSON (`constitution.binding_rules`), and Brain 9 read the flagged pages
first — "1-2, 4-6, 8-11, 16, 19, 22, 31, 39, 46, 60, 67" of 102 — and issued three anchored/unanchored
recommendations, exactly the R&D loop the founder specified.

### 12.35 The 10 December 2026 run: the narrative finally speaks, and six defects it exposed

Source seal `VO-84F6E77D372C` (104 pages, three documents), report seal `VO-A212BC856327` (55 pages),
narrative seal `VO-A4B2350BF67D` (9 pages), generated 2026-12-10T07:34:48Z. Nine findings, and the
findings JSON and the report **agree** (`contradictions: 9`, `engine_verified_count: 9`): the emitter
contract held.

What worked. Parts II and III of the narrative carry `[AI]` prose, three of three parts passed the
render-time gates, and the deterministic anchor sentence sits beside each observation - the hybrid the
founder specified. Section 28 of the report carries the Constitution (16 numbered rules, Article X, and
a machine-reader guidance block), and the findings JSON carries all 17 `binding_rules`. DeepSeek and
Mistral both ran independently (`deepseek-flash`, `mistral-medium-latest`, both `ok`).

What failed, and what is now fixed:

1. **A dotted host was four sentences.** `humanSplitSentences` masked decimals, `p.`, initials and
   abbreviations but not domains, so `www.jozini.gov.za` became `www.` / `jozini.` / `gov.` / `za.`
   and each fragment collected its own `[AI]` label. `DOMAIN_DOTS` now masks every dot inside a
   dot-chain of two or more labels, or inside a scheme-prefixed URL, and leaves a trailing full stop
   alone so the sentence still ends where the prose ends.
2. **An observation that is not a sentence.** A truncated tail (`[AI] On 19 June 2026, the status`) and
   a leaked JSON key (`[AI] plainTerms`) both printed inside a sealed record. `humanIncompleteFragment`
   now requires terminal punctuation and rejects a JSON-envelope shape before the `[AI]` label is
   applied, and counts what it drops in `stats.fragment`.
3. **A printed form is not a hand.** CT55 reported the DMRE "DOCUMENTS TO BE ATTACHED" checklist
   (pp. 24 vs 67, 27 vs 70) and the CIPC COR39 field block (pp. 37 vs 88) as coordinated drafting at
   87-94% shared vocabulary. `FORM_INSTRUCTION_RE` refuses a form's own instructions as the shared
   sequence that proves coordination.
4. **The chronology opened on a threshold and closed in the future.** The header read "From 31 March
   2006 to 28 May 2028". 31 March 2006 is a form instruction ("...existed before the 31 March 2006",
   pp. 23 and 66); 28 May 2028 is a rates resolution for the 2026/2027 financial year, read as an
   event two years after the seal. `voNarrativeDateIsThreshold` refuses a date introduced by a relative
   marker, and the plan refuses any event later than the run's own `referenceTime`.
5. **A JSON envelope reached the page.** Section 12 of the report printed
   `SUMMARY{"summary":"This investigation report concerns...` - the model's whole object returned in one
   field - and the closing paragraph seven times over. `voPlainNarrativeText` unwraps a section that is
   wholly a JSON object, the repair is recorded as failure mode `format` (Constitution rule 6, which the
   report now states instead of claiming a fallback that did not happen), and `narrativeBlocks` prints a
   repeated sentence once.
6. **Part I is still the template, because the narrator timed out.** `part 1: timeout, HTTP 200,
   25269 ms` on `@cf/meta/llama-3.1-8b-instruct-fp8-fast` - the 8B fallback, not the 70B primary. That
   is a budget and model-selection question, not a rules question, and it is **not** fixed here.

Two structural findings stand open and are not fixed by this change. WF6 failed - "no document
structure could be distinguished" - so on a three-document bundle every finding's `source_segment`
degenerates to the bundle file name and the engine cannot say which document a finding came from.
And the AI review reported that it "raised 1 further item it could not anchor to a quote in the sealed
text, which is not recorded", while Brain 9 read 16 windows of 104 pages and issued no anchored
recommendation: the discovery loop is still producing nothing that reaches the sealed report.

### 12.36 The 11 December 2026 case-file run: our own house style reported as coordination

Source seal `VO-6C263A308CB7` (597 pages, an email archive), report seal `VO-E7F9F71AC6F1`,
court-ready narrative `VO-9DC9DFB8C756`, forensic narrative `VO-34D773FE7BA6`. Nine findings, of which
**six were artefacts of the platform's own furniture**, not of the record.

The evidence. Every one of the 598 pages carries the identical seal footer. Pages 140 and 218 are
word-for-word identical - Jaccard similarity 1.000 - and 95.5% of their vocabulary is that footer. The
engine reported them as "98% shared vocabulary" under different closing blocks. The remaining clusters
quoted a Drive-folder signature line, a DKIM `bh=`/`b=` value (p. 149), an Outlook `Received` chain
(p. 154) and `=?us-ascii?Q?...?=` encoded words (p. 157) as proof that a person drafted documents in
coordination. CT06 read the adjective in "my forensic file" as an asset claimed both as personal
property and as an entity's.

Four guards, all in `forensic-engine-page.js`:

1. **Transport is stripped by content as well as by line.** The previous pass blanked the line carrying
   a header name and left every continuation line behind, so a `Received` chain routed through one mail
   tenant handed two unrelated messages the same machine names. `voStripEmailTransport` (lifted to
   module scope so it can be tested) now cuts the whole header block, then the SMTP handshake and
   authentication lines, IP literals, hostname chains, DKIM parameters, MIME encoded words, Exchange
   container labels and bare URLs.
2. **A page must carry drafting before it may be paired.** `voCoordinationDraftingWords` counts distinct
   words that are neither transport vocabulary nor calendar abbreviations; below
   `VO_COORDINATION_MIN_DRAFTING_WORDS` the page is not compared at all. This is the guard the earlier
   mass floor could not provide: stripping the furniture made the six pages *more* alike, collapsing them
   to one identical residue, and the pair then scored 100%.
3. **A furniture sequence is never the proof.** `VO_TRANSPORT_FURNITURE_RE` joins `FORM_INSTRUCTION_RE`
   in refusing a shared eight-word sequence that is itself a footer, a signature or a header.
4. **A file is not an asset.** CT06's co-reference guard only fired when both sides carried a head noun.
   `VO_CT06_CONTAINER_HEAD` now suppresses the pair when either head noun names a container or format
   ("file", "document", "format"), because two documents are not one asset.

What this run also showed, and what is **not** fixed here: the narrator finally ran on the 70B primary
(`@cf/meta/llama-3.3-70b-instruct-fp8-fast`), but delivered a three-page, six-sentence narrative for a
597-page bundle because only eighteen dates parse from it; it printed the record's own advocacy as fact
("USD 45.9 billion per day", "approximately USD 8.35 trillion in compounded liability") and repeated the
claim that sealing "guarantees authenticity", which contradicts rule 1; WF6 failed again, so
`source_segment` cannot say which document a finding came from; and Brain 9 read roughly 35 of 597 pages
and issued one unanchored recommendation, having spent its windows on the CT55 noise.

### 12.37 The record's own claims are not the engine's (11 December 2026)

The forensic narrative of the case-file run carried six sentences. Three of them adopted the sealed
file's advocacy as fact, each with a page citation that made them look anchored:

> "the UAE government's silence in the face of certified fraud evidence **accrued liability at USD 45.9
> billion per day**, as stated on page 15"
> "this equals **approximately USD 8.35 trillion** in **compounded liability**, as stated on page 15"
> "sealed with SHA-512 hashes, watermarks, and QR codes, **guaranteeing authenticity and chain of
> custody**, as stated on page 16"

Each is a different failure, and none of them is cured by the citation. The first is a conclusion of law
and accounting that belongs to the party making it. The second is a hedge on a figure, which rule 1
forbids outright - state the record's figure or say INSUFFICIENT. The third contradicts section 30 of the
same report: the seal verifies the exact state of the document, never its truth, authorship or legal
effect, so the platform may not describe its own seal as guaranteeing authenticity.

Three patterns join `HUMAN_BANNED_RES` in `worker/verum-rules.js`:

- `accrued|accruing|compounded|compounding|accumulated` + `liability|damages|interest|exposure`
- `guarantee(s|d|ing)?|ensure(s|ed|ing)` within 60 characters of `authenticity|chain of custody|
  tamper-proof|immutab*`
- `approximately|approx.|roughly|circa` before a figure, with or without a currency marker

The guard sits in the language gate, so it runs before the overclaim test and is **not** bypassed by an
anchor: `humanOverclaim` returns early for any sentence that is anchor-free, which is exactly how these
three survived a page citation. Verified quotations are masked upstream in `humanGate`, so the record's
own words still print inside quotation marks - the guard is on adoption, not on the record.

The suite asserts both directions: the three sentences are dropped, and a plain dated event, an unhedged
figure and a truthful description of what the seal does all still print.

### 12.38 A human certificate for the person holding the document (11 December 2026)

The verify page could always tell a machine what it found: a JSON custody
receipt, plus the `.ots` proof. It told the person nothing they could keep. A
client who had just been shown *"fingerprint matches"* had no printable page to
file, and a case manager who had waited two hours for Bitcoin to confirm had no
way to bring the upgraded receipt back and have the page name the block.

Two additions, both measured against what the check actually established.

**The certificate.** `verify-certificate.js` exports `VoVerifyCert.buildModel`
(pure) and `VoVerifyCert.render(pdfLib, opts)`. One A4 page in the same navy and
gold as the seal certificate, carrying the full 128-character SHA-512 as two
64-character lines, the seal id, the document name and size, the check time and,
when it was captured, the device-reported location with its accuracy. pdf-lib is
fetched **only when the certificate is asked for**, so a visitor who wants a
verdict pays nothing for it.

It states exactly one of three things, because those are the only three things
the page can establish:

- `MATCH` - *"The file supplied is the file that was sealed."*
- `TAMPERED` - *"The file supplied is not the file that was sealed, or it changed
  after sealing."*
- anything else (`SEAL_PRESENT`, `LEGACY`, `CERTIFICATE`, `NO_SEAL`) - *"No
  byte-for-byte comparison was made."* The old binary match/mismatch framing
  would have printed "does not match" for a file that was never compared, which
  is a false accusation dressed as a verdict.

The canonical sentence closes every certificate, verbatim and unchanged from the
seal certificate: the seal verifies exact state and makes later alteration
detectable; it does not verify truth, authorship or legal effect, and the Court
remains the arbiter. The suite asserts both documents carry the same sentence,
so the two certificates cannot drift apart.

**The block time.** An OpenTimestamps Bitcoin attestation carries a block height,
not a time. `fetchChainConfirmation` now returns `time` as well - but only as an
ISO string when **both** independent explorers report the same `timestamp`;
otherwise the height is still confirmed and no time is claimed. The certificate
prints the block time only when it has one, and prints *"This fingerprint existed
no later than the time of Bitcoin block #N"* rather than anything stronger.

**The upgraded receipt.** Bitcoin confirmation arrives after sealing, typically
in one to two hours. A person who upgraded the receipt at opentimestamps.org
holds the bigger `.ots` that contains the block attestation, so the page now
accepts it: parse, refuse unless it is a valid receipt **for this exact document**
(digest must equal the digest the page resolved), refuse while it is still
pending, then re-check the block path and re-render the anchor with the block.
Nothing is taken on trust from the uploaded file.

**The page does the upgrade itself.** Sending the person to opentimestamps.org to
fetch a bigger file was work the browser should have been doing. `fetchUpgraded`
already polled `<calendar>/timestamp/<digest>` and refused to call anything
confirmed until the returned proof carried a real block attestation; it is now
wired into the upload path as well. A valid pending receipt for this exact file
is upgraded in place: the calendars the receipt itself names are asked first, then
the three the platform knows. If Bitcoin has confirmed it, the upgraded bytes
replace the pending ones — so the download button hands back the bigger receipt
— the block is re-checked against two explorers, and the certificate rebuilds
with the block in it. If the calendars answer *"not ready"*, the page says so and
tells the person the receipt never expires; if they cannot be reached, it says
that instead. Every outcome is news, never a dead end.

**The two things the person came for were gated behind an unrelated call.** The
certificate button and the `.ots` upload sat inside `#custodyBox`, the
verification-event custody block, which is only un-hidden after that event's own
digest has been submitted to OpenTimestamps. On a phone with a weak signal the
submission throws, the catch hides the block, and the certificate button and the
receipt upload disappear with it — after a verdict that said the fingerprint
matched. They now live in their own `#humanActionsBox`, shown from
`renderOtsAnchorBlock` on every check, before any network call is made. The
custody rows keep their own block and their own honest silence when the anchor
fails.

The upload also stopped asking for the wrong file. It said *"Already confirmed on
Bitcoin? Upload the upgraded `.ots` receipt you downloaded"* — but the receipt a
recipient actually holds is the small pending one, so the caption told them their
file was not wanted. It now asks for the receipt, either version, and says the
upgrade happens here.

**Three facts the first certificate left out.** A certificate that names a block
but not the block itself is only half a proof: anyone can check a block hash
against a public explorer without trusting this page. So the anchor block now
prints a **BITCOIN BLOCK HASH** row, in the same monospace as the fingerprints,
alongside the block height and (when two explorers agree) the block time. The
hash is whatever the chain check returned; when there is no hash there is no row.
Two extra rows cost the fully anchored certificate its single sheet, so the row
rhythm was tightened (label gap 12 → 10.5, inter-row gap 5 → 3) until a
fully anchored check — twelve rows, four proof bullets and the signature —
prints on one page again. `verify-certificate.test.mjs` asserts the page count,
so a future row cannot silently spill two lines onto a second sheet.

Two runs produce different evidence, and the certificate now says which it was
looking at. If this device re-checked the chain, the block time and hash are
printed. If the person attached the upgraded `.ots` themselves, the moment of
that upload is a separate, checkable fact and is printed as **ANCHOR RECEIPT
ACCEPTED (UTC)**. That row appears only when a receipt really was attached in
this session; the automatic re-check never sets it, because a check time is not
an acceptance time.

**The offline row stopped at the failure.** It read *"unknown — the
OpenTimestamps calendars could not be reached"*, which tells a person what the
machine could not do and leaves them there. It now reads *"unknown —
the calendars could not be reached from this device; upload the .ots receipt if
you have it"*: which device, and the one action available.

**A match with no block is no longer a dead end.** `MATCH` with no Bitcoin block
used to print no next-steps block at all, so the reader was told their file was
the sealed file and then handed nothing to do with that fact. It now prints one
step: the `.ots` receipt that came with the file is already in their folder, and
uploading it fixes the latest time the file is known to have existed. The step
appears only when there is genuinely no block; a receipt-attested block needs
nothing further.

### 12.39 A verified finding has a quotation (12 December 2026)

A 298-page case file was sealed with a 77-page report and a 34-page narrative.
Nine findings were recorded, every one of them `ENGINE-VERIFIED` with triple
verification at `ACCEPTED`. I checked all fourteen quoted passages against the
pages their findings named, with an independent text extraction of all 299
pages (pdf.js, not the engine's own reader).

**Every quote was on its page.** Fourteen of fourteen. The anchoring was sound.
The reasoning was not: six of the nine did not survive being read against the
page they cited.

- **CT01 Direct Statement Contradiction** paired `Camera theft` with
  `Witness statement ... confirms scam against complainant` — two
  adjacent cells of a table describing two different events `— and
  captured **no quotation at all**. The thesis leg still read *"quoted text on
  p. 19, 188, 192, 193, 278"*.
- **CT06 Logical Impossibility** took the word `forensic` from *"my forensic AI
  platform"* as an "asset", and paired two sentences that both say Verum Omnis
  is a forensic system.
- **CT57** fired three times: on the complainant's own summary of the dispute
  (*"acknowledgment ... followed by later contradiction and denial"*), on an
  email **Subject:** line against a forwarded-message header, and on the same
  sentence in two drafts of one letter (*"as my ally"* / *"as my attorneys"*).
- **CT39 Chain of Custody Break** anchored on *"court-ready records are
  immutable, with a verifiable chain of custody ..."* — a positive claim
  of custody, in a passage about Verum Omnis itself.
- **CT48 Gaslighting** quoted the client's own analysis of the evidence as the
  evidence.

`ENGINE-VERIFIED` was being read as a quality mark. It is a provenance mark.
That is the whole finding of this run, and it is fixed in two places.

**No verbatim passage, no thesis.** `tripleVerificationOf` now reads
`f.anchor.quote` and fails the thesis leg when it is empty:
*"no verbatim passage was captured for p. 19, 188, 192, 193, 278, so the page is
cited but not evidenced"*, with the status `UNANCHORED — cited without a
verbatim passage` in both report and JSON mode. A page number is a location, not
evidence.

**A finding in that state is not `ENGINE-VERIFIED`.** The record now carries
`ENGINE-OBSERVED - NO VERBATIM ANCHOR`, and `engine_unanchored_count` names how
many records are in it. It is subtracted from `engine_verified_count` and is not
counted as a candidate either: `g3_candidate_count` means AI-raised, and is now
counted from that flag rather than from `verification_status !== 'ENGINE-VERIFIED'`.

**An examination limit's anchor is the pages it names.** The CT54 record carried
274 anchor pages (21..294) for a three-page problem, printed as
*"p. 21, 22, 23, 24, 25, 26 and 268 more"*, and because parties are drawn from
the cited pages it listed ten unrelated names as *"named on the cited page(s)"*.
`voAnchorEnrich` now takes a CT54's pages from its own statement
(`voCoveragePagesOf`), and normalises `location` to the same list. Only numbers
that follow the word Page/Pages count, so *"fewer than 40 legible characters"*
cannot become page 40.

**An 800-character statement ends on a sentence.** The same record was cut
mid-word (*"... not a defec"*). `voClampSentence` cuts at the last sentence end
and marks the elision `[…]`. The actor-attribution comparison uses the raw text,
so a clamped statement is never mistaken for an unclamped one.

**The narrative says an empty section once.** Section 7 printed
`— No account on record.` **239 times across seven pages**, because that
instruction is answered per placeholder row and the duplicate guard only
considered sentences of 40 characters or more. The normalised key is 20. The
threshold is now 12: a sentence already made is not made again by saying it
twice.

**An examination limit is not evidence of anything.** The narrative told the
court that *"The unreadable pages [F8] ... further support the pattern of
misconduct"* `— the engine's own disclosure that eight pages could not be
read, used as support for the allegation. A language rule now drops a sentence
that sets an unread/OCR/image-only limit beside a support or establish verb. The
report's own §13 says the opposite in terms, and it is right.

**One count for unread pages.** WF2 reported 5 unread pages while the extraction
note, §13 and the report cover all said 8. Pages the OCR host rendered with no
legible text never entered `_nativeThin` (they clear the 50-character floor), so
the image-only set could not see them. The host's `noTextPages` is now added to
it directly.

`tests/southbridge-regression.test.mjs` (22 assertions) pins each case above
with the run's own text. Registered suite count **80 -> 81**.

### 12.40 Six detectors that read the page and missed the meaning (12 December 2026)

The Southbridge run (§12.39) recorded nine findings. Six were false positives
that the label change could not fix, because the detectors themselves had fired.
Each is now reproduced from that run's own text and silenced, with a genuine case
of the same detector beside it that must still fire — a guard that silences a
detector everywhere is not a fix, and `tests/detector-recall.test.mjs` holds both
halves of every pair.

**CT06 (D06B) — a premodifier is not an asset.** The pair was *"my forensic AI
platform"* against *"the Verum Omnis forensic system"*, asset `forensic`. The
co-reference guard existed and was right; it never ran, because it read the word
after the asset with a pattern that demanded three characters and the word is
`AI`. Two-character heads now count, and a function word after the asset
(`is`, `of`, `the`) is no head at all. Heads `ai` against `system` differ, so the
pair is suppressed.

**CT57 (D10B) — three ways of not being a denial.** The detector fired three
times in one bundle:

- on the complainant's own summary, *"acknowledgment of the Verum Omnis forensic
  system, followed by later contradiction and denial"* — the noun `denial`
  describing what the other side did. A denial is a verb or an express
  repudiation; the noun is now out of the pattern.
- on an email **Subject:** line against a `---------- Forwarded message ---------`
  header. The detector read the page with the seal furniture stripped but not the
  mail transport; it now strips both, as the report already did.
- on *"fraud has been proven beyond dispute"* — `disput\w+` matched inside an
  idiom that affirms. `beyond / without / in / no / any dispute` is masked before
  the denial test.

**CT39 (D27) — a guarantee of custody is not a record of custody.** The finding
quoted *"international standards for forensic chain of custody and legal
admissibility issues"* — product conformance prose — and then counted
`received by / handed to / transferred to` across all 298 pages. A custody claim
now has to be this document pointing at its own record (`This affidavit records
…`, `In this statement I set out …`, `… is recorded below`, or a
register/log/ledger), and conformance/guarantee wording is skipped outright.

**CT47 (D41) — protection is not coercion.** The platform's own privacy
paragraph, *"users cannot be profiled or tracked even under duress"*, counted as
coercive conduct. `under duress` in a sentence that also carries a protective
verb (`cannot`, `protect`, `safeguard`, `ensure that`) is now skipped, unless the
same sentence also carries an advice-shaped ultimatum. On the full bundle the
detector then reported only pages 220 and 270 — the two letters that really do
threaten a step without notice, which is the finding it should have made.

**CT48 (D42) — a quoted denial is reported, not made.** The passage was the
client's own analysis: *"… which directly contradicts statements made by his
attorney that "no such agreement existed."* The cue matched inside the
quotation marks. A cue that appears only inside quotes is a denial the author is
reporting; the sentence is tested again with quoted spans masked.

**CT01 (D01B) — a table cell is not a characterisation.** Two mentions were
drawn from unrelated places: *"Revenue theft of over $11,000 USD"* in a letter to
the Ministry of Interior and *"Camera theft | Witness statement … confirms scam
against complainant"* in a comparison table. Two changes: a characterisation must
be a sentence (the sentence is now recovered from a wider needle, because a
five-letter cue was below `voSentenceAround`'s twelve-character floor and fell
back to the bare word), and the two passages must share a concrete token in the
statements themselves — not merely in the pages around them, where a 298-page
case file repeats the company name on every second page.

Re-run over the whole 298-page bundle with these guards, the six findings are
gone: CT01, CT06, CT39 and CT48 silent, CT57 silent, and CT47 down from three
pages to the two that are genuine. `detector-recall.test.mjs` 110 -> 124
assertions.

### 12.41 The affidavit that carried its own seal into the record (13 December 2026)

A real 8-page sworn affidavit (deponent Liam Highcock, Port Shepstone, 2 July
2026), sealed twice, was read by the engine exactly as a user would read it. Two
defects came out, both against real evidence.

**The current build's seal footer was not stripped at all.** Every page carried:

```
✔ Patent Pending – Verum Omnis | SHA-512 (source): 247974a4…
Verum Omnis Sealed Document
Source: Scanned_Affidavit_Sealed(1)(1).PDF Page 1 of 8
VERUM OMNIS SEAL | seal-99d362ac9b6ac4697279784b | … | 99d362ac 1/8
VERIFY SEAL
```

The block pattern in `VO_SEAL_FURNITURE_RES` expects the line to end
`| Constitution | n`, so on a document sealed by this build it matched nothing:
2,190 characters went in and 2,178 came out. The platform's own seal id, hash and
page marker became "the record's words" — the same defect as the footer fixed
in §12.4, one generation on. A second generation of the header
(`✔ Patent Pending – Verum Omnis`, and the
`SHA-512 Hash of Source Document:` line on the certificate page) was also
unrecognised. Both are now stripped, and the strip is measured on the real pages:
306 characters of furniture gone from page 1, 400 from page 8, and the affidavit's
own text intact on all eight.

**CT36 was counting addresses, not parties.** It collected every distinct street
address in the document and reported "2 different addresses found". On this
affidavit those two are `2005 Paul Road` (Kevin Keith Lapperman, the *applicant*)
and `19 Wingate Avenue` (Liam Anthony Highcock, the *respondent*), both from the
magistrate's own judgment. The worker's definition of CT36 is *"the same party is
given conflicting addresses"*; the detector never bound an address to anybody.
Each address is now bound to the nearest named person before it, and only a person
with two addresses produces a finding.

Left alone, and reported rather than changed: **CT25 / D16 does not measure
fonts.** It computes the variance of line lengths on a page and fires when it
exceeds 500 — so any page of prose with a heading or an indented quotation is
reported as a "font inconsistency", and it flags pages 1, 2 and 4 of this
affidavit. It cannot be corrected without the PDF's own font data, which the
detector is never passed (`pdfDoc` is an unused parameter). Silencing a finding
type is a decision for the founder, not a side effect of this fix.

`detector-recall.test.mjs` 124 -> 128 assertions.

## 13. The court-ready narrative (the "human report")

> Since 21 December 2026 this document prints as the **Preliminary Forensic Documentary Review**
> (§13.8, AGENTS.md founder ruling 22): sections 0–13 and Appendices A–G, a [D]-only contradiction
> register checked against the sealed page text, and no Four Pillars or Offence Matrix. The section
> contract, the worker endpoint and the gates described below are unchanged.

**What it is.** A sealed companion PDF written by an AI narrator *from* the sealed technical
report and its findings JSON — the Statement-of-Case-class covering document that AGENTS.md
founder ruling 9 sanctions (the "Founder rulings" list; recorded in #164). It adds no findings, it is advisory, it is never titled "Forensic Report",
and the sealed technical report remains the evidentiary record.

**One contract, three copies.** Fifteen sections in a fixed order — `HUMAN_SECTIONS` in
`worker/verum-rules.js` = `HUMAN_REPORT_SECTIONS` in `forensic-report.js` = `VO_HUMAN_SECTIONS`
in `seal-document.html`; `tests/human-report.test.mjs` pins all three: Executive Summary ·
Evidence Index · Chronology & Pattern of Conduct · Four Pillars of Fraud · Contradictions
Matrix · Critical Evidence Analysis · Counter-Narratives & Rebuttals · Sworn Statements &
Candidate Law · Coercive Conduct · Legal Framework · Offence Matrix · Recommendations ·
Court-Ready Declaration · Authentication & Provenance · Annexures. The list reconciles the
founder's Greensky reference and the platform's 19-section GHRP specification
(`REPORT_FORMAT_SPECIFICATION.md` in the separate `Liamhigh/firebase` repository — not in this
one) against Constitution v8: "How to Use This Report"
is prohibited by §15.2 and absent; "Perjury Analysis" became *Sworn Statements & Candidate Law*
(the word "perjury" only inside candidate-law lines, AGENTS.md); Counter-Narratives & Rebuttals (GHRP section 10) was kept
for fairness; an empty section states its emptiness ("No account on record", "None
identified") instead of disappearing (PD6).

**Division of labour (the GHRP rule: the writer originates nothing).** The engine renders
every table, page, quotation and number — Evidence Index, Contradictions Matrix, Offence
Matrix, Statutory Anchoring, Recommended Actions, the Sealed Findings list, Annexures. The
model writes prose only, for the nine writer sections, **one section per call** to
`POST /api/v1/ai/human-report` (Critical Evidence in batches of eight findings):
`{section, documentName, pageCount, findings[F#], candidates[C#], caseContext, excerpt,
timeline, unreadPages, priorSummary}` → `{ok, contract:'human-v1', section, generated,
machineGenerated, model, temperature, text, plainTerms, gate, disclaimer}` (or
`generated:false` with a `reason`). F# goes to the findings `humanNumberable` admits — an engine
finding with a quotable passage and a page, most serious first, the predicate Findings in Detail
uses; page-less engine findings are P# in the technical report and are not sent; AI candidates
are C#. Each finding carries an explicit `page`/`pages`, its evidence text (up to 800
characters), its quoted passage (up to 400) and the engine's own plain-terms sentence; GPS, device and sealer identity are not fields, so they
cannot reach the model.

**The gate is the guarantee; the prompt is a request.** Server side (`humanGate`): every
sentence must **carry** an anchor — a `[F#]`/`(F#)`/"finding F#" id in the inputs, a page in
the inputs (`p. 7`, `pp. 2-5` with the range expanded, `page 7`, `pg 7`, `p7`; a page spelled
in words is refused; no page beyond `pageCount`), or a quotation of twelve characters or more
(`"…"`, `“…”`, `‘…’`, `'…'`) found in the inputs word for word (compared after `humanNorm`:
case, quote style and punctuation folded) — and a sentence with none is dropped
(PD2 — "if a sentence cannot cite anchors, it cannot exist"). The only anchor-free lines are
the sanctioned ones: the four exact answers the section rules dictate ("None identified.",
"No account on record.", …), the verdict reservation, and a stated gap (`INSUFFICIENT`).
§15.2 language is dropped (hedges including could/would/appears that/indicates/consistent
with, indicator/red flag/anomaly, credibility/guilt/defrauded/dishonest, scores and
percentages in any dress, severity labels, "how to read this report", person-level offence
findings, overstated court history — any court adopted, endorsed, validated, accepted,
recognised, found, held, ruled or determined; any mention of a "High Court"; and, since
2026-10-02, the paraphrases ("court-accepted", "court-approved", "judicially recognised",
"admitted into evidence", "recognised by the … Court", "the Court has already recognised /
noted / never questioned / is currently considering", "admissible" said of the seal, platform,
report or record; Word dashes read as hyphens), while statutory "admissible" and
"court-appointed" stay — and "perjury" outside candidate law; "3 May 2026" is a date, not a
hedge). The four-pillars rule is part of the gate (§12.14 item 10 and the verification pass):
knowledge and inducement or reliance are only ever written as INSUFFICIENT; a sentence under a
misrepresentation or loss pillar (a heading in any dress, or an inline label for its paragraph)
must cite an engine finding [F#] of a type in `HUMAN_PILLAR_TYPES` — the misrepresentation and
prejudice rows of the report's `OFFENCE_ELEMENTS`, pinned equal by
`tests/human-report.test.mjs` — a page or a quotation alone is not enough, and a finding held at
reduced weight (OCR-only or secondary source) evidences nothing; outside four pillars a sentence
that claims a pillar is evidenced is held to the same types. Dropped pillar sentences are counted
in `gate.pillar`. The overclaim rule is part of the gate too (since 5 October 2026, §6 and §12.16
item 6; `humanOverclaim`, counted in `gate.overclaim`): a sentence that does not cite an [F#] may
not say the record establishes, proves, reveals, shows or confirms anything, may not call two
things contradictory (a rebuttal frame excepted), and no sentence may say conduct constitutes
fraud, coercion or an offence outside "may constitute" candidate law. Headings are gated too:
"GUILTY OF FRAUD" in capitals is a verdict, not a section name. A section keeps at least one printable sentence
(the anchored sentences plus the grounded `[AI]` observations that print) and at least as many as it lost — or it answers
`generated:false, reason:'gate_failed'` with **no text** — never a template dressed as AI.
Client side, `buildHumanReport` re-runs the render-time §15.2 language gate (`scrubNarrative`,
or `scrubRebuttals` for Counter-Narratives, which also drops a rebuttal orphaned by a removed
claim; then `voGatePasses`) on every AI section, headings included — hedges, characterisation
nouns, scores and bands, person-level judgment, and the overclaim rule; the anchor, quotation,
pillar and court-language checks run on the server only — prints the removed-sentence count under it, prints no AI section
at all when fewer than half of two or more drafted sections pass, and renders the deterministic
twin — labelled "nothing here is machine-written" — for any section that did
not survive. Never loosen either gate.

**Shape (2026-09-07).** The narrative opens with a contents page drawn last with real page
numbers, like the forensic report; a section the narrator could not write names the reason in
plain words (the address had no API, the service could not be reached, it timed out, the server
gate discarded the draft, the five-minute budget passed) — never a bare code. Section budgets
follow the reference document's depth: the executive summary (350–650 words) opens with the
core pattern, then KEY FINDINGS one paragraph per finding, then WHAT THE RECORD ESTABLISHES;
Critical Evidence gives each finding a heading line and three to six anchored sentences.

**Model.** Keyless Workers AI defaults to
`@cf/meta/llama-3.3-70b-instruct-fp8-fast`; `wrangler.toml` deliberately carries no
`HUMAN_REPORT_MODEL` override, because the former Scout override reintroduced the model already
known to fail the anchor/language gates. The fast 8B model remains the fallback; temperature is
0 (PD4). The primary timeout is 28 s and the fallback timeout is 25 s, with a shorter excerpt for
its smaller window. One optional external OpenAI-compatible provider attempt receives at most
14 s, then falls through to Workers AI. Every external, primary, fallback and repair call is
bounded by one 48 s endpoint deadline; neither fallback nor repair starts with less than 8 s
left. The client waits 52 s per call and stops asking after five minutes in total, marking the
rest `time_budget`. Constitution v6.1 is prepended server-side to every call. Sections nothing in
the record engages (no sworn finding, no coercive statement) are not requested at all
(`not_applicable`). An operator may point the narrator at an OpenAI-compatible
chat-completions provider with three secrets — `LLM_API_BASE`, `LLM_API_KEY`, `LLM_MODEL`
(`wrangler secret put`, never in the repo); a successful reply names the model as
`external:<model>`. The seal page's mode card and disclosure box name only Cloudflare Workers AI
as the destination (the "or the AI provider configured for this site" clause left with the tick
boxes in #200), so setting the `LLM_*` secrets without changing that copy would make the
disclosure untrue. Nothing is stored server-side. `tests/human-report.test.mjs`,
`tests/worker.test.mjs` and `tests/wrangler-config.test.mjs` pin the timing and model drift locks;
large-bundle live acceptance remains a deployment check, not a claim made by unit tests.

**Consent (2026-09-07, two modes).** There is no separate switch: the narrative is part of
"Seal document with forensic report" and is produced with the technical report whenever that
mode is chosen (founder direction item 12, reversing the earlier default-OFF opt-in). The mode
card and the disclosure box name what leaves the device — findings, the page excerpts the
sections cite, never GPS, device or sealer identity — and point privileged matters to "Seal
document", where nothing leaves the device. Reports still say the prose is machine-written
and advisory.

**Provenance and seal.** Cover title COURT-READY NARRATIVE REPORT, every body page headed
"Verum Omnis Court-Ready Narrative" (`makeCtx` takes a `headerTitle`; the forensic report
keeps its default), exactly the fifteen numbered contract sections (engine sub-sections such
as Recommended Actions render under their contract heading through `engineUnder`), with
inverted provenance lines (this document *is* machine-written; the findings it narrates are
not) whenever at least one AI-written section prints — otherwise the cover, the Certification
box and the provenance paragraph say it is the deterministic record and that nothing in it is
machine-written prose (2026-10-03); Authentication & Provenance prints the narrative reference,
the source document's SHA-512, the technical report's seal id and SHA-512, the findings JSON
version and SHA-512, the narrator model (or why none printed), contract and temperature 0,
sections written by the narrator and printed out of all, sentences removed by the server gate
and by the render-time gate, drafts the server's gate discarded whole and rebuttal sentences
dropped with a removed claim (each when non-zero), the engine version, the rule-package and
Brain 9 lines and how to verify, then "No language-model verification of the findings is
claimed" — followed, when the advisory AI review ran, by "beyond the advisory AI review recorded
in the technical report, which retains or drops engine findings and adds no facts"
(`aiReviewQualifier`). Sealed through `VerumReport.seal`
with `tag: 'NARRATIVE REPORT'` in the footer and the VO-SEAL2 subject; offered only behind
`VoSealGuard.isSealed`; added to the share bundle (the share sheet's files, or `<name>-verum-omnis-bundle.zip` when the
bundle is saved) and offered as its own download, as `<name>-court-ready-narrative-sealed.pdf`.

### 13.6 Observations the engine missed (founder ruling, 9 December 2026)

The narrator may put on the record a contradiction the engine did not detect. It was found in the
sealed document, and the sealed bundle does not leave the device - an observation the engine missed
is evidence of a gap in the ENGINE, not a defect in the draft. `humanGate` (`worker/verum-rules.js`)
now separates three outcomes where it used to have two:

- **no anchor at all** (`bad === "unanchored"`) - the sentence is KEPT, prefixed `[AI]`, counted in
  `stats.labelled`, and returned to the client as `aiObservations`. It is never an engine finding
  and never prints without the mark. It must also pass `humanObservationGrounded`: every date,
  amount or number it carries must appear in the sealed text (`humanDigitProjection` compares
  4,000,000 / 4 000 000 / 4000000 as one run). "R4,000,000 to Panama" is deleted as an invention;
  "clause 4.5.2 and clause 11.1.2 cannot both stand" is kept, because both numbers are in the
  record;
- **an anchor that does not exist** (unknown page, unknown `[F#]`, a page-word reference) - still
  DELETED: an invented anchor is a fabrication, not an observation;
- **verdict, offence, score, hedge, unverified quotation, pillar or overclaim** - still DELETED.
  Those hard lines are what make the label safe.

**Section admission changed with it.** `humanGatePasses` used to require two surviving sentences
*and* survivors to outnumber removals, so one unanchored sentence could throw away a whole section.
The live 9 December 2026 run lost **3 of 3 narrative parts and 5 of 8 sections** that way and
printed a fixed template - the reason a citizen could not get a readable narrative. The rule is now:
**one printable sentence is a section; a section that prints nothing still fails**, and what prints
includes a grounded `[AI]` observation: a part whose only content is a contradiction the engine
missed is a part (second founder ruling, 9 December 2026, because Constitution rule 3 sets no
per-section quota). The render-side
twin (`voGatePasses` in `forensic-report.js`, inlined into `seal-document.html`) was aligned with
it, and the printed note under each AI section states how many `[AI]` sentences it contains ("they
are AI observations the engine did not list, printed inside the sealed record as leads for review,
and they are not findings").

`tests/worker.test.mjs` pins the new behaviour: an observation with no anchor is printed and counted;
a figure absent from the sealed text is deleted; an invented page number is deleted, never labelled;
and a one-line answer survives beside a sentence the language gate killed.

### 13.7 The narrator's rulebook is the Constitution (founder ruling, 9 December 2026)

`HUMAN_SYSTEM` used to carry about thirty prohibitions of its own: a banned-word list, a score ban, a
court-history ban, an intent-and-credibility ban, three banned-word rewrite examples and a reply
schema. The founder's diagnosis was that the rules themselves were the problem - *"all those rules,
it's causing problems. It's the Constitution in the JSON that's important. They see it every time."*
The Constitution is injected ahead of every section (`CONSTITUTION (binding - read before writing)`),
so a rule that already lives there does not need a second home in the prompt, where it competes with
the section contract for the model's attention.

The prompt now states, in order: the Constitution governs and wins a conflict; how to write the one
section; that a contradiction the engine did not list is put on the record as an `[AI]` observation,
with every date, amount and number present in the sealed text; anchor and state flatly (the gate's one
unavoidable compliance line - it names the hedge and score triggers because a deleted sentence cannot
be repaired after sealing); verbatim quotation with candidates kept separate; candidate law only, with
no person-level verdict and no intent, motive or credibility; no court endorsement; headings that
assert nothing; INSUFFICIENT for gaps; and the JSON reply shape.

The prompt also stopped telling the model something that is no longer true. It said *"a sentence
without [an anchor] is deleted before publication"*, which contradicted §13.6 and taught the narrator
to withhold exactly the observations the ruling admits.

What left the prompt: the score, percentage and confidence-band rule (Prime Directive 1 states it),
the separate "red flag" / "indicator" / "anomaly" paragraph (folded into the hedge line), the three
rewrite examples, the person-level-guilt paragraph and the never-speculate paragraph (both stated by
Directive 16 and Article X). Net: 30 lines and 3,929 characters became 11 lines and 2,434 characters,
against the same gate. `tests/worker.test.mjs` pins the deferral (`Constitution above is your
rulebook`), that the score ban still reaches the model through the injected Constitution, that the
court-history ban and the `[AI]` observation line are present, and that the prompt no longer announces
an unanchored sentence as deleted.

### 13.8 The Preliminary Forensic Documentary Review (founder ruling, 21 December 2026)

**What changed.** The document `buildHumanReport` produces is now titled *Verum Omnis —
Preliminary Forensic Documentary Review*, with the Greensky Preliminary Forensic Report as the
founder's template and the AI Paralegal Protocol companion as doctrine: the human seals the
documents, the AI paralegal explains them, the engine checks the AI, the human takes
responsibility, and the court reserves the verdict. The worker contract, the writer calls and both
gates are unchanged. The printed layout and the register in front of the prose are new.

**Layout (sections 0–13, Appendices A–G).** 0 Document status and use (controlling qualification;
controls table: Source SHA-512 PASS for the uploaded compilation only, findings by tag,
source/context check, Independence PENDING, peer/legal review NOT PERFORMED, OpenTimestamps state,
detached manifest, final submission gate CLOSED) · 1 Reading convention ("PDF 60", quotations,
order is documentary materiality, [D]/[I]/[E], presence PASS is not truth) · 2 Contents · 3
Executive summary (principal conclusion, the `executive_summary` draft, principal findings table of
[D] entries only, financial and digital position, what is not established, required next steps) · 4
Scope, source identity (filename, pages, bytes, SHA-512, SHA-256, Source Seal ID) and limitations · 5
Methodology and corpus control (Ingest → Scan → Classify → Verify → Report → Seal; ingest record;
verification interpretation; the AI as paralegal and the engine as check; severity approach: no
band) · 6 Provisional contradiction register (per entry: ID, status PROVISIONAL, rules triggered,
Claim A and Counter-material B with PDF page and Source Seal, analysis with the gated plain-terms
sentence, "no legal breach is inferred", required resolution from `hintFor`, severity justification,
and a Source / Presence / Context / Independence / Overall row; then the `critical_evidence` draft) ·
7 Not-found and extraction register (AI-raised and engine quotations not relocated: closest page,
share of the quotation's words in the closest window, a proposed quotation in normalised text, and
"likely an OCR or paraphrase difference" at 70% or more, else "not present in the sealed bundle";
examination limits; extraction gaps; unread and OCR pages) · 8 Financial / numerical reconciliation
(reconciled: none; financial entries; monetary figures) · 9 Chronology · 10 Missing documents
register (COMPLETENESS entries) · 11 Matters resolved, limited or not established (B9 candidates
DECLINED on the full record; the `counter_narratives` draft) · 12 Preservation and further
examination · 13 Conclusion ("The record contains D-01: PDF a against PDF b … The explanation for
each belongs to the court."; verdict reservation). Appendix A corpus map and duplicate control
(documents in the bundle, evidence index, verbatim quotations) · B rule coverage and the triple-
verification log per entry · C legal references (the `legal_framework` draft, law-lane result, the
disclaimer, Statutory Anchoring; UNCHECKED when the lanes did not run) · D QA exceptions and the
certification gate (each contradiction moved out of the register with its reason; certification) ·
E glossary · F detached SHA-512 manifest and the provenance record · G inference register:
each [I] entry as a question for the court, then sworn-context and coercion-pattern statements with
their drafts.

**The register (`voPreliminaryRegister`).** Engine findings only (`isEngineFinding`); AI candidates
never enter it. COMPLETENESS and EXAMINATION_LIMIT are [E]. A CONTRADICTION is [D] only when every
hard rule holds: both sides quoted (the evidence split, else two anchor quotes); quote A ≠ quote B and
neither contains the other (no self-comparison); both relocated in the sealed page text
(`voPrelimLocate`, normalised, ten characters minimum); a page for side A and a different page for
side B; not OCR- or secondary-weighted (`isReducedWeight`); a non-blank contradiction field
(`narrativeMeaning`). Otherwise it is a contextual contradiction, [I], with each failed rule as its
reason, and it is listed in Appendix D. TENSION and BEHAVIORAL are [I]. Two findings that quote the
same pair of passages are one entry (duplicate control). Without the sealed page text nothing can be
relocated, so the register is empty and says why. `tests/preliminary-review.test.mjs` pins each rule
and reads the rendered review back.

**Counting.** The certification gate (Appendix D) and the provenance record (Appendix F) print
before the inference appendix renders the `sworn_statements` and `coercive_conduct` drafts, so those
two are counted first with drawing muted and then drawn without being counted again; the totals are
the same as when every section printed in order.

**What did not change.** The sealed technical report and its §15.4 template; the worker's sections,
prompt and gates (`four_pillars` is still served with the pillar gate; the page no longer asks for
it, so eight writer sections are certified); no severity band; "perjury" only in candidate law; no
finding called verified. The engine's masthead pattern (`VO_SECONDARY_REPORT_MASTHEAD_RE`) gained
`PRELIMINARY (FORENSIC) DOCUMENTARY REVIEW` and the page's own-output name pattern gained
`preliminary-review`, so a review uploaded inside a later bundle is excluded as this platform's own
output, never read as evidence.

**The first live run (21 December 2026, the 451-page Greensky bundle).** The engine recorded eight
findings and no contradiction: three tensions, an address, an image, a currency mix, a coercion
pattern and an unreadable page, so the register was rightly empty. The review around it had seven
faults, each now fixed and pinned in `tests/preliminary-review.test.mjs`:
1. With no contradiction recorded, Sections 3 and 6 pointed to "Appendix D says which rule each one
   failed" while Appendix D said every contradiction had met the rules. Both now say the engine
   recorded no contradiction (`nX`, the count of contradictions moved out, decides which text prints),
   and the cover says the register is empty.
2. The certification gate printed "PASS for every register entry" over an empty register, and the
   Section 0 controls table "Every quotation in the register was relocated"; the gate now prints NOT
   APPLICABLE and the controls table says no quotation needed relocating.
3. Appendix G printed a three-word quote as Passage A and the sentence that holds it as Passage B. A side
   that contains the other is one passage (`samePassage`); it prints once, and for a contradiction it
   is still the self-comparison it always was.
4. A record-figure finding (CT16) had its own description printed as a quotation, "Passage A (not
   relocated)". `voPrelimSides` no longer reads a `VO_RECORD_FIGURE_TYPES` description as a quote.
5. A one-passage entry under a two-place rule (CT01: "one thing in one place and the opposite in
   another") now says only one passage is quoted, and the question is about "the passage".
6. The model's own section titles ("CRITICAL EVIDENCE ANALYSIS.", "COERCIVE CONDUCT.") printed as
   [AI] observations, and one section held nothing else. A sentence of two to eight words in capitals
   with no lower-case letter is a title: the Worker's `humanTitleOnly` refuses it the [AI] label
   (`humanIncompleteFragment`), and the render-time `voTitleOnlySentence` sets it aside in
   `scrubNarrative` without counting it as prose the gate refused. INSUFFICIENT and INDETERMINATE
   still print. A section that held only its title says so and prints the deterministic record.
7. The "fi" ligature (U+FB01) printed as "?" ("? nancial") in every report: `san` now maps
   U+FB00–FB06 to their letters.

Two engine observations from the same run are recorded for the founder and not changed here: F2 read
a sentence predicting what another person would later think ("... I was wrong ...") as an explicit
admission, and F6 read a complaint letter's description of a regulator's areas of concern as
coercive conduct.

**Founder ruling 23: a finding does not require a contradiction (21 December 2026).** The master
implementation prompt v2 (`MASTER-IMPLEMENTATION-PROMPT.md`, verbatim, with a clause-by-clause
status map) amends the register rule above.

- **The register (`voPreliminaryRegister`).**
  - A verbatim passage located in the sealed page text at its page is a [D] *documented
    statement*. It needs no second document.
  - A [D] *documented contradiction* keeps every rule above.
  - A contradiction that fails a rule keeps its located passages as a documented statement, and
    its rejected reading is kept (`exceptions`, `rejected`) with the reason.
  - Only an entry with no located passage, or with no verbatim passage at all, is [I].
  - The passages an entry rests on are `voPrelimPassages`: a side that is the engine's own
    description is not a passage, and one side inside the other is one passage.
  - `voPrelimSides` keeps a finding's single anchored quotation. It reads the evidence text only
    when that offers more quotations. On the Greensky rerun, the coercion finding's example
    passage, cut by the engine with "...", had been discarded for the evidence's unclosed quote
    and filed as [I]. A single anchor that is a short cue without a digit ("cropped") is the
    engine's label, not a passage, by `anchorQuotes`' own rule. A quotation under ten characters
    that is not located is reported as too short to locate, never as a near miss.
  - `factCheck` counts every submitted passage and every located one. The review adds the
    AI-raised candidates' quotations.
  - A repeat is logged with the entry it repeats (`duplicateLog`, printed in Appendix A).
  - Contradictions print before statements, each group in the engine's fixed order.
- **The review (`buildHumanReport`).**
  - Section 0 prints the founder's one line ("The AI reads and writes; the engine verifies and
    seals; identifiable humans review; the court decides") and what the seal fixes, in the
    founder's words.
  - Its controls add the fact check ("fact check: all N submitted factual statements located in
    the sealed bundle", or "L of N" with the rest in Section 7), the rejected readings, the
    governing Constitution seals and hashes (v8.0 governs; v6.1 is the engine instrument, and
    the narrator was given its compacted directives), and the narrator model with where it ran
    (`voNarratorWhere`) and how many sealed-bundle pages were sent to it.
  - Section 6 is "DOCUMENTED FINDINGS — PRESENCE IN SEALED BUNDLE VERIFIED". Each statement
    prints its exact passage, page and source seal, then the engine's reading marked [I].
    "Verified" is said of presence only, never of a finding (ruling 17 stands).
  - Section 7 is "NOT FOUND, REJECTED, OR NOT READ IN THE SEALED BUNDLE". It keeps every
    passage that was not located, whether from a [D] or an [I] entry, with its proposed text,
    the stage and the closest match; every rejected contradiction reading with its rule; and
    the unread pages. Its caps print a count of what is left out.
  - Section 8 shows a [D] entry's located passages only, so a figure from a passage that was not
    located never prints as one the record states.
  - Section 1 keeps an account name to "the account identified as" that name.
- **On the Greensky reruns (same day, live Worker)** the review printed four documented statements
  in place of an empty register (two conduct passages, a two-passage tension and the coercion
  finding's passage), and "fact check: all 5 submitted factual statements located in the sealed
  bundle". The first rerun had three, before the single-anchor fix.
- **Not done here.** The rest of the prompt (the AI reading the whole bundle and proposing
  findings, the engine checking every name, date and amount, per-page text hashes, email and
  chat metadata, human-review history, STRUCTURAL INSPECTION UNAVAILABLE) and four conflicts with
  older rules are recorded in that file's map, not changed.

### 13.9 The AI reads, the engine confirms (founder ruling 24, 23 December 2026)

The Hybrid Protocol v1 (`AGENTS.md`, ruling 24): the AI under the Constitution is the primary
instrument and does the contradiction work; the engine confirms that what the AI said is in the
sealed bundle. This section is how the page does it.

**The AI's part (`POST /api/v1/ai/read`, `aiParalegalRead` in `seal-document.html`).** Four modes
(`missing`, the fourth, is in §13.26), all proposals, none checked or trusted in the Worker:
- `read`: a window of page-tagged sealed text (24,000 characters, up to 48 windows). The model names
  only a few statements a call however much text it is given: in the live trial of 24 December 2026
  one window of five pages gave 6 and missed "received R12,000"; the same pages one by one gave 17.
  A bundle is therefore spread over up to 12 calls, or one for every 6 pages up to 36, and fills
  whole windows only when it needs more. The model
  returns single statements: quotation, page, speaker, date, amount, why it matters.
- `compare`: located statements only, with the person the page gives for each, in at most four
  groups so that every two meet in one call (six calls); more groups only above 240 statements. The
  model returns pairs it says conflict.
- `antithesis`: each confirmed pair goes back with the instruction to explain the conflict away, in
  words copied from the record (`support`).

It runs before the findings review and whether or not a detector recorded anything. A budget of 360
seconds or more (§13.26), the window limits and the hourly caps (160 calls per caller, 640 in all) can leave pages
unread or pairs untested; the review names them.

**The engine's part (`src/engine/32-ai-confirmation.js`).** Pure functions, no clock, no network:
- `voConfirmAiStatements`: gate (a). A quotation must be located in the sealed page text; if it is on
  another page the page is corrected and the correction recorded. A speaker
  is confirmed only where the page labels the passage with the name ("Name: words"); a name that
  merely stands near prints as the AI's attribution, NOT CONFIRMED, and any other is left off; a reading that states a
  figure, or puts words in quotation marks, that the page does not carry is withheld and kept on the record, while the located quotation stands. A statement about forgery is an `integritySignal`,
  gate (b): never a finding of tampering.
- `voConfirmAiPairs`: both sides located, two separate passages, on one page or on two (ruling 28, §13.21).
- `voApplyAntithesis`: REMAINS, EXPLAINED, UNCLEAR or NOT_RUN. EXPLAINED needs `support` located on
  one of the two pages; an explanation without it is a guess ("a misunderstanding") and is UNCLEAR. An explanation that quotes the bundle
  is itself located first. EXPLAINED needs an explanation the engine and the language gate both
  accept; without one the pair is UNCLEAR and stays listed as not tested, never set aside.

**What the gate does not do.** It relocates text; it does not judge meaning. Two genuine
quotations wrongly paired pass it. That is what the antithesis pass and the human review are for.
The printed state is `ENGINE-ACCEPTED — CONSTITUTIONAL REVIEW PENDING`, never "fully verified":
engine-accepted, constitutionally verified and legally material are three states, never merged.

**Where it prints.** The Preliminary Review only: Sections 0, 3, 5, 6 and 7, the certification gate
and Appendix H, the AI reading record. AI sentences pass the existing §15.2 scrub. AI statements never enter
the `findings` array, the Findings JSON or the sealed technical report, and the detectors' findings
print after the AI's, headed as the engine's own.

**Corrected after the PR #462 review (23 December 2026).** The first version set a contradiction
aside on an empty or withheld explanation, took a name anywhere on the page as the speaker, printed
words in quotation marks inside a reading without locating them, repeated ids past 999 statements or
99 pairs, and produced no review when every proposal was rejected. Each is fixed and pinned.
After the PR #463 review: quoted words inside a reading are also checked in guillemets, around an
apostrophe, when left open, and page by page; "could have been changed" is a signal, and "may be
altered by agreement" is not; and the review is built when any page was unread, partly read or without
text, even with the AI service down and no finding (`voReviewHasContent`). A list of document words to
tell a document from a contract term was tried and removed: it missed "It could be altered", and
ruling 23 forbids adding keyword lists. A term flagged by mistake only withholds the AI's comment.

**Not done.** An exportable human-review record; a structural check that can upgrade a forgery
signal; a check of scanned pictures (only their OCR text is read); no run against a live model is
recorded yet. Tests: `tests/ai-reading.test.mjs`.

### 13.10 The Report and the Ledger (founder ruling 25, 24 December 2026)

Hybrid Protocol **v3-4** (seal `VO-33126E9986AC`, 24 December 2026 02:19:44 SAST) governs and replaces
v1 to v3-3. Each run makes two documents, each with its own seal, apart from the source seal.

**The Report** (`buildRecordReport`, `-record-report-sealed.pdf`) keeps the fixed order of protocol
section 11: status line; source and status; reading convention; opening synthesis; part 1 what
happened; part 2 what the documents say; part 3 where the record contradicts itself; part 4 what the
record does not show, with the not-found register; the verdict line; schedules; release metadata; the
verdict line again.

**The Ledger** (`buildHumanReport`) is the former Preliminary Documentary Review: every entry whatever
its tier. No "preliminary", "pending" or "provisional" label stands in front of an entry in either.
Independence and the closed gate are in the release metadata at the end (`voReleaseMetadata`).

| Protocol rule | Where |
|---|---|
| IDs: F- a documentary finding, R- a contradiction, [I] context, [E] the bundle itself | `voAiId`, reading convention |
| [D] only with "These cannot both be true because ...", two separate passages, antithesis REMAINS | `voAiPairTier` |
| Detector pairs carry no such reason, so they print as [I] | part 3, lower register |
| Anchors: a field to a line, names whole, missing fields named, titles unbroken | `voAnchorLines`, `ctx.titleLine`, `voAiDocumentOn` |
| Count in equals count out; a difference prints as a defect | "Findings reconciliation" |
| Material or background clause (section 16) | `voClassifyClauses`, below |
| The same three-line footer band on every page | `seal()` |
| Prepared and Sealed, both in SAST, on both covers | `drawCover`, `seal({ sealedLine })` |
| Layout check on the text of every finished page | `voLayoutProblems`, `voLayoutCheck` in the page |
| Sealed bytes are never sealed again | `seal()` throws |

**Section 16 as a fixed rule.** The AI says only that a passage is a clause. `voClassifyClauses` decides
whether it is material. A clause's subjects are its pairs of neighbouring content words, less grammar
words and the names in the bundle's anchors. A pair standing in three or more clauses and in over a third of them is common
wording and is dropped. A dispute document is a page that carries no clause and a located statement
by a person the page itself gives as author, sender or speaker; a name marked NOT CONFIRMED does not count. The clause is material when both words of a pair stand within four words of each
other on such a page. The rule compares words, not meaning: the same subject in other words is
missed, the clause goes to the schedule, and the Report says so. It deletes nothing. Its only list is
grammar words, so it adds no subject vocabulary (ruling 23).

The layout check reports and withholds nothing; a problem shows on the download button.

**Not done.**
- A quotation that runs across a page break is not located, so no continuation note is ever printed. It
  goes to the not-found register.
- The protocol gives GreenSky F-01 to F-03 reasons of their own (shareholding, appointment, signing
  authority). There is no general rule for these, so none is coded.
- The sealed technical report still prints severity bands. Section 13 ("no finding is rated Critical
  while independence is pending") is applied to the Report and the Ledger only.
- The financial table lists stated figures; no account is reconciled.
- Passages picked out by the engine's own detectors keep their Ledger number (D-), not an F- number. The
  reading convention says so.
- Master Prompt v3, which the protocol cites, is not in this repository.
- No run against a live model, or on a real bundle, is recorded yet.

### 13.11 The founder's report instructions (AI Rules v5.2.7, v3-4 aligned, 24 December 2026)

The founder supplied an instruction set for the website and Android (sealed in the bundle
`VO-6AE3D1034652`). v3-4 still sets the order of the Report; the instructions add to it:

- **Record integrity** (`src/engine/05-record-integrity.js`, result key `recordIntegrity`). Every
  seal footer on every page, as runs, so a sealed document inside a sealed bundle reads as two
  complete runs; the seal the file names, recomputed as `verify.html` does it; a weekday that is
  not the weekday of its written date; a timestamp printed twice in a row; the media a chat
  export names or leaves out. `voAnalyseBundleSealIntegrity` reads one seal per page and compares
  the seal's hash with the plain hash of the file, so it calls a sound nested bundle broken. It is
  kept for parity with the firewall and is not printed.
- **Report.** Source file and SHA-512; "Who was told what, and when" as [I]; a verification table
  with source, pages, person and date, second source and quorum; integrity indicators [E], each
  ending in "Recommended examination:"; a seal audit; the seal wording.
- **A missing record (founder ruling 26, 24 December 2026).** The Report and the Ledger print
  "INDETERMINATE DUE TO CONCEALMENT" and then what is missing, the same as the Fraud Firewall. It
  marks a document the record cites and the engine did not find (CT31) and media a chat export names
  or leaves out. A source cited once (CT32) may still be in the bundle under other words, and a blank
  signature, a high section number and an open question are not missing records: none carries it. The Constitution v8.0 says the engine never asserts
  concealment from silence alone, so one fixed sentence stands with the phrase: it describes the
  record and does not say that any person hid anything.
- **Hidden text and damaged data (ruling 26).** `voFileStreams` walks what each page uses: content,
  fonts, pictures and the forms inside it. Text drawn invisibly (rendering mode 3), however
  short, is an indicator, with the note that OCR programs add such a layer as a matter of course. A
  stream is damaged when it does not unpack or fails its own Adler-32 checksum. The checksum is
  needed: in a trial, pdf-lib unpacked 197 of 200 damaged streams without an error. A stream that
  ends in a sync flush carries no checksum and is not called damaged; Adobe Fill & Sign writes
  signatures that way (`constitution-v8.pdf` has four). A part that carries no checksum (a JPEG, fax
  or JPEG 2000 picture, a filter chain, unpacked data) is counted, and the Report says that damage
  there may not show. Unpacking stops at 200 MB for the run, as the data grows, so a small file that
  unpacks without end cannot exhaust the browser; what was stopped is counted. A protected file is
  reported as not checked.
- **Author, sender and recipient.** A name the AI gives must stand on the page, and the page must give
  it in that place: after "From:" or "To:", before "wrote:", after a sign-off, after "I,", or as the
  label of the passage. Otherwise the Report prints the name with NOT CONFIRMED. On a page that holds
  several messages, a name from another message can still pass.
- **A detail that is not on the page.** The AI gives a date, a speaker and the source's details beside each
  passage. One the page does not carry is not used, and is kept in `detailsNotFound` with the reason.
  The Report's not-found register lists every such date and counts the rest; Ledger section 7 lists
  them all, and so does the Report when no Ledger was made.
- **Every run makes a Report.** It is built after the Ledger on a path of its own. When the Ledger
  fails, or there is nothing to list in one, the Report says so and still prints the integrity
  indicators and the seal audit. A Report that fails is announced on the page. The files and the
  seal label of a run cannot change while it runs.
- **Law.** Three UAE provisions had been replaced. Each entry names the law in force and the one
  before it, with the date, because conduct is usually judged by the law of its time.

- **The seal sentence is settled (founder, 24 December 2026).** The Report says "A seal proves the
  truth of the record: the sealed file is an exact, byte-for-byte copy of the evidence as it stood
  when it was sealed." The founder kept it: only exactly the same document can give the same seal, so
  the seal proves what was in that document at that moment. It says nothing about whether a statement
  inside is true, and the cover says the verdict is for the court. Do not reopen it in a review.

**Corrected after the first live scan (24 December 2026).** An invented bundle of five pages was
scanned on the live service. What was wrong, and what holds now:

- *Missed evidence.* The admission "Thank you, received R12,000" was not found. The AI now reads fewer
  pages in each call and compares in small groups (§13.9). It can still miss a passage.
- *Guesses set contradictions aside.* "A misunderstanding" explained away "I paid" against "we never
  received any deposit". An explanation now needs words of the record, located on the page.
- *A quotation cut inside a word* turned "never received" into "ever received" in the timeline.
  `voDatedPassage` prints the whole sentence, and a cut falls between words and is marked "…".
- *Missing annexures.* D21 now reads "attached as Annexure C", "annexed hereto marked" and "enclosed".
- *Dates.* `2025/03/04` is read as year, month, day. A date the AI writes in another form is kept in the
  page's form. A chat message takes its name and date from its own line (`voAiChatLine`).
- *Names.* A person the page gives as sender or author is no longer also printed as unconfirmed.
- *Who did it.* Writing a page is not doing what it describes. An event the engine read on a page prints
  "not stated in document; the page is from X", never X as the person of the event (review of PR #465).
- *The timeline.* A clause is an event only when its own words hold a date; the heading of a message is
  not listed beside the message; one day keeps the order of the page.
- *Layout.* A part follows the one before it while a third of the page is left. The short summary lists
  the contradictions of part 3 and what part 4 finds missing. The narrator's text, which sees only the
  engine's findings, is used when part 3 has none, without the sentences that repeat it
  (`voNewSentences`); the Ledger always prints it.

Not adopted, and open with the founder:

- **"Validated History" in the two prompts.** It says that police, a registry and a court validated
  or accepted AI evidence, and names a blockchain transaction. v3-4 section 15 and the
  institutional-honesty rule forbid that. The prompt files (`services/aiService.ts`,
  `services/geminiService.ts`) are not in this repository; its own prompts carry no such text.
- **"Preliminary" on the face of the report** (04, T7). v3-4 section 13 forbids it before the findings.
- **"Not stated on PDF page: N"** (05). v3-4 section 17 keeps "PDF page: N" on a line of its own, so
  the anchor says "not stated in document".

Not built: whether the hidden words agree with the picture is not compared, and text hidden by other
means (white on white, off the page) is not reported.

### 13.12 Sealed documents put back in (founder ruling 27, 24 December 2026)

The founder: "whenever they've got the original pile of documents, it gets sealed ... if they want to
update the forensic report, they can put the sealed document in with the new documents." The page used
to warn that the document was already sealed, ask for a tick, scan again and stack a second seal on it.

- **The check.** `VoSealGuard.checkSeal` (`seal-guard.js`) reads the seal the file names, writes zeros in
  the place of the hash and hashes the file, as `verify.html` does. `MATCHES`: the file is what was
  sealed. `DIFFERS`: it was changed, or saved again, since. `NO_FILE_HASH`: an older `VO-SEAL` seal does
  not hold the hash of the sealed file; the file is left alone, and the page and the Report say that the
  match could not be checked.
- **What it does not show.** That a copy was not altered and sealed again with its own hash (§12.14 (a)).
  The Report says so in one line and names what does show it: the SHA-512 recorded on the day, or
  the OpenTimestamps receipt.
- **The run** (`voReadIntake`, `voPrepareIntake`). A file that matches is never stamped, sealed or
  submitted for a timestamp again; it is handed back byte for byte. The new documents are sealed as a
  bundle of their own. In forensic mode the sealed and the new pages are read together, once, in a copy
  made in memory that is never delivered. The oldest seal comes first, so the pages of the original bundle
  keep their numbers. An earlier sealed report of ours comes last, and its pages are not evidence.
- **The reports** (`opts.sources`). The Report shows which file each page is in, and closes with
  "THE SEALED FILES THIS REPORT RESTS ON": the seal, SHA-512, sealing time, pages and check of every file,
  the original bundle first. The Ledger, the technical report and the narrative name them too, and the
  Findings JSON has `source_files` (1.15.0). The sealing time is the clock of the device that sealed it.
  The AI writers get the Findings JSON without `source_files` (`voFindingsJsonForAi`).
- **A locked copy** (`…-sealed-protected.pdf`) hides its seal and its pages, so the run stops and asks for the
  sealed copy without the password. A locked file under another name cannot be told apart from any other
  locked PDF; the note shown when it is chosen says the same.
- **Page numbers.** A report on a new document counts its pages as uploaded; the sealed copy opens
  with a seal page, so page 1 there is page 2 in the file. The reports now say so. A sealed file put back
  in is counted as it stands, with its seal page, so its numbers can be one higher than in the first report.
- **A file that no longer matches** stops the run before the scan. The person can pick the
  original, or confirm that the copy is to be sealed as a new document. The Report then lists it under
  integrity indicators [E] as a file that does not match the seal it names, for a forensic examiner. It
  does not say that anyone tampered with it.
- **Before this.** PR #457 (23 December 2026) built this on another branch and was never merged. This is a
  new build; that review's points (page order, pages of our own outputs, a merge that fails
  silently, a match that says too much) are covered by `tests/seal-guard.test.mjs`.

Not changed: the engine reads the seal page of an earlier bundle as a page of the file, as it always has.

### 13.13 Checking and sharing: the verify page, the ZIP, the policy pages (24 December 2026)

The founder, with a sealed file, its receipt and a phone: "none of the verification ways to check your
documents, like quick share ... is working. I'm pretty sure it was working earlier." It was. Six pull
requests of 21 to 23 December (#455, #456, #458 to #461) were live as branch builds and never merged, so
the next build without them took the buttons away (`DEPLOYMENT.md`, "A branch build deploys to the live site"). They are in the main site
now, corrected where the reviews and a run of every route on an emulated phone found faults.

- **Sharing from the verify page** (`verify-share.js`). Quick Share hands over the sealed file itself, the
  verification certificate and the `.ots`. Files are saved first, then shared, so a refused share loses
  nothing. Where a phone shares one file at a time, the sealed PDF goes. The recipient can send their own
  check back. "Download all" is one ZIP. "Upload to my Google Drive" asks Google for nothing before the tap;
  a link anyone can open is made only after a second yes.
- **One link.** The share link and the QR code are both `verify.html?h=...&m=...` (`buildVerifyLink`). Opening
  one names the seal, scrolls to the file box, and compares the file with the fingerprint in the link.
  Links of the older form `?seal=...&hash=...` are still read.
- **A phone without a PDF viewer** drew an empty box; the page now draws the first page itself.
- **Later anchoring** (`later-anchor.js`). A file sealed with no connection was never timestamped. The
  verify page sends its SHA-256, never the file, and says so before a file is chosen. SUBMITTED is
  printed only when a calendar returned a receipt; no reply is OFFLINE. A later anchor shows that the
  file existed by its Bitcoin block. It never proves the earlier sealing time.
  On the certificate (25 December 2026): a check made before the page finds the block sends the fingerprint
  again. The founder's certificate then printed that second time as "ANCHOR SUBMITTED", 82 minutes after the
  block that confirms the first. Beside a block the row is now "FINGERPRINT SENT WHEN CHECKED", after the block,
  and explains a clearly older block, on the condition that the device's clock was right. The time of the submission made at
  sealing is in no `.ots` receipt, so the certificate says that it is not recorded and does not guess it.
- **One ZIP from the seal page** (`seal-share-bundle.js`, `vendor/zipjs/`). The sealed PDF, the sealed
  reports of the run, the files that came in sealed, the shareable certificate, the receipt and a README.
  The PRIVATE certificate is never in it. With a password, the ZIP is locked with AES-256 and the same
  password, and no loose file is offered.
- **Contradiction learning** (`worker/contradiction-learning.js`). Feedback keeps only codes the engine and
  the pages emit. A weekly pack counts them (`GET /api/v1/rules/contradiction-learning`). Nothing reads the
  pack yet: the engine's rules still come from the signed rule package only.
- **`privacy.html`, `terms.html`.** They say what each page sends, and where. A lawyer has not read them.

Not tested from here: a real Google sign-in (the client ID must list both site addresses as origins), and
`verify-data.html`'s form, which posts to a Worker outside this repository.

### 13.14 A scan on a phone that sleeps, and evidence behind an earlier report (24 December 2026)

The founder scanned a sealed bundle of 200 pages on a phone. The AI had read 5 pages, 49 scanned pages were
given up, names came out broken, and 16 pages of evidence were missing from the timeline. Three faults.

- **The phone slept.** A phone that turns its screen off, or shows another app, stops the page: its timers
  freeze and its connections are cut. One AI call that should have ended at 52 seconds ran for 150, the next
  failed at once, and that failure ended the reading. The picture readers had all passed their limit in the
  pause and were retired. `scan-awake.js` asks the phone to keep the screen on while a run is going, counts
  every limit and budget in time on screen, and makes a call again once the page is back and online. An
  answer from the service stands, even an error. A service that cannot be reached is tried four times, then
  reported, and the calls after it do not wait again. The Worker may have counted a call that was cut off,
  so each repeat is taken off the comparisons: the hourly limit of 60 stands, and the pages and the antithesis
  pass come first. A page whose reader stopped is tried once more with a
  fresh reader; only a page that fails twice is named as unread (`voOcrRescuePages`). The page tells the
  person to keep it open.
- **An earlier report swallowed the evidence behind it.** `voExcludeSecondaryReportPages` carries a report
  through its numbered pages. The seal numbers every page of a bundle ("page 14/200"), so that count carried
  a working report on pp. 2-12 through an affidavit, pleadings and a Constitutional Court order on pp. 13-28.
  Their headings were looked for in the first 300 characters, which the seal's own line had filled. Heads are
  now read without the seal line. The cover of another sealed file, or a page that carries another file's
  seal as well, also ends the report. In the other direction, a report that numbers its own pages
  ("Private & Confidential, Page 9") is not ended by a court named in a section title: pp. 183-192 and 200
  of an earlier report had been read as evidence. One case stays open: an unsealed document with no
  recognised heading, behind a report in a sealed bundle, is still taken for the report. The Report lists
  every excluded page.
- **Words drawn in pieces.** Chromium and Word break a word at each kerned pair, and the reader put a space
  at every break: "W atkins", "T omlin", "R456, 789.10". The pattern for the move between pieces never matched
  `Td`. The pen is now followed (`BT`, `Td`, `TD`, `Tm`, `cm`, `q`, `Q`) and two pieces that touch, by the
  widths the file's own font gives, are one word. Without widths, or with letter spacing, nothing is joined.
  On that bundle the words not found whole fell from 456 to 206, against a second reader.

Checked with the founder's file in a phone-sized Chromium that was put to sleep twice, for 70 seconds in the
picture reading and 20 in the AI reading. Before: 20 pages read. After: all 164 pages of evidence.

### 13.15 Every seal and verify claim, tried on the live site (24 December 2026)

The founder asked for a full audit: seal in every mode, verify, tamper, and compare each result with what the
pages say. Invented documents only. Sound: the hashes, the `.ots` digest, the cover, the password copy, the
private certificate, merging, sealing with no connection, ruling 27, and the forensic run. These were not.

- **A changed amount was "not a tamper finding".** A sealed PDF opened and saved by another program loses the
  one place where VO-SEAL2 is written, and `verify.html` called that "Check Not Applicable". An altered R50,000
  or a removed page looks exactly like that. It is now `TAMPERED`, "Not the Sealed File", and the text says that
  a plain re-save looks the same, that the file does not show which it was, and to ask for the original.
- **A file sealed as it is could not be checked.** Voice notes, videos and PDFs that arrive locked hold no seal;
  their certificate sent people to a page that refused them. The page now takes any file and compares it with its
  Seal Certificate (SHA-512) or Anchor Certificate (the timestamped SHA-256): `CERT_MATCH`, `CERT_DIFFERS`.
- **The sealer's position went to the AI.** The page says it is never sent. It was in the narrate request, with
  the device details, and in the report text given to the section writer. `voAiBody`, the one exit of every AI
  call, takes the position out, and the Worker passes neither on. The country it lies in may be sent, for the
  law, and the page now says so. The sealed report still prints the position for the person who shared it.
- **A password on voice notes was ignored** and the ZIP came out open. It is now locked (AES-256), or no ZIP is
  offered (`voLockedZip`).
- **A transcript nobody spoke.** A recording with no speech came back from the model as "I'm sorry" about a
  hundred times, and the sealed report printed it. A phrase said ten times or more in a row, filling half the
  text, is not printed (`voTranscriptLoops`).
- **The code on every page could not be scanned.** It held the whole record in 26 points. It is now a short link,
  still `h=` and `m=` with the seal id alone in `m=`, on a panel of 46 points (`voPageCode`). A wide cover
  carries its code beside the record. The whole record stays in the cover code and on the Seal Certificate.
- **The tick that did nothing.** On www, the anonymous outcome was posted to the bare domain, which the page's own
  policy blocks. It now goes to the page's own address, only when the box is ticked.
- **Files that are not PDFs.** Their fingerprint is looked up at the calendars only once a certificate names them,
  and they are only hashed, never also turned into text, so a long video does not run a phone out of memory.
- **Download all failed on a phone (the founder, 24 December 2026).** Quick Share saves a ZIP; Download all then saved
  one of the same name, and the page took each file away after ten seconds (the `.ots` after a tenth of one). A download
  held back longer than that failed; this was reproduced in an emulated phone. A waiting file now stays, a second copy
  gets its own name, and the files are offered one at a time below the button.
- **Words.** "Nothing leaves this device" is now "your document is never sent": the fingerprint does go to
  OpenTimestamps. A locked PDF no longer shows "Sealing failed". Damaged and empty files are named as that. The
  licence button showed setup notes for a programmer. The privacy page names the scripts Cloudflare adds.
- **A saved page.** `seal-document.html` carried two copies of Cloudflare's injected script, committed with a page
  saved from the live site (#375). Removed, and guarded: never commit a page saved from the live site.

The footer on every page said "Anchoring: not performed" even when a receipt exists. The founder changed it on 25
December 2026: "if it's sealed and there's an OTS obtained, then it has happened. You're just waiting for Bitcoin to
confirm." The receipt is for the finished file, so it is asked for after the footer is drawn and the footer cannot know
the outcome. It now reads "Anchored once its .ots receipt is issued (Bitcoin normally confirms within a couple of hours of sealing)",
which is true with a receipt and claims none when the calendars could not be reached ("by its .ots receipt", the first
wording, did: review of PR #473). The founder added the same day: "It really shouldn't say pending
because it makes it feel like it's not finished", with a short note on how long Bitcoin takes. So wherever a receipt is
in hand (the seal page, both certificates, the reports, the password request) the words are "anchored through
OpenTimestamps" and that note, never "pending". Two things did not move: a Bitcoin block is named only once it is read,
and where the calendars show nothing and no receipt is in hand the verify page says "no block found yet" and claims no
anchor. The status line inside a report still says "Anchoring: not performed" when there is no receipt (protocol,
section 14). The engine strips the old footers and the new one. Tests: `seal-verify-audit.test.mjs`, and a browser test that seals, changes and
checks a PDF, a locked PDF and a voice note.

### 13.16 A QR page for a file on Google Drive (24 December 2026)

The founder asked: "Is there a way of putting a Google drive link into the app and it prints a pdf with a qr code for
someone you send it to too download". `drive-qr.js`, in a panel of the verify page (`#driveQrBox`), linked from the seal
page's results.

- The person pastes the link. Only a link to one Google Drive or Docs file, or a folder, is accepted. It is written again
  from its parts, so tracking parameters go and the code cannot open another site. A `resourcekey` is kept: older files need it.
- The result is one page: a large code, the link in text, three steps. The codes can also be tapped.
- When a document was verified on the page, the PDF can name it: file, seal ID, SHA-512, the outcome, and a small code
  that opens the check. A file that did not match its seal is never called sealed. The link is cleared when another
  document is loaded, so an old link is not joined to a new file.
- The page cannot look into a Drive, so it does not claim to know what the link opens. The PDF says that the sender
  chose the link and that Verum Omnis has not opened it, and it is not a sealed document.
- Nothing is sent anywhere, and no Google sign-in is used. The file must be shared with "Anyone with the link".

Tests: `quick-share-files.test.mjs`, and the browser test that shares from the verify page.

### 13.17 Asking the sender for the password of a locked file (25 December 2026)

The founder asked that a recipient who cannot open a locked file be sent to the website, "press ask the sender for the
password which prints a pdf and anchors the request", with their name, company, the sealing time and the seal number in
the QR code. `password-request.js`, used by both pages.

- **A page beside the file, not in it.** A reader shows only its own password box for a locked PDF, so no instruction can
  be put there. The seal page makes an unlocked one-page PDF (`Open-this-first-<seal>.pdf`) with a button, and offers the
  same link as a message.
- **Not only the button.** On the founder's phone the button did nothing, and the request, made without it, said "seal number:
  not stated". The copy that was sent back had been saved again by the phone's print function, which removes every link;
  whether the phone's reader also ignored the link in the original file is not known. So the page prints the address in
  words, the link can be sent as a message, and the locked file names its seal without the password: one comment line,
  `%VO-LOCKED|<seal>|<time>`, before its last `startxref`. It is written before the file is fingerprinted. The seal page sends the file and the link in
  two steps: Samsung's browser says that it can share two files and then refuses. The page has no
  QR code (the founder: it needs a second device, and the file is not on that one). The request keeps its code.
- **The link** is `verify.html?ask=<seal number>.<sealing time, UTC>.<first 32 hex of the locked file's SHA-512>`. It is new
  and separate from the `h=` / `m=` contract, which did not move. It holds no name and no file name. A browser cannot be
  told to pick a file, so the recipient chooses it.
- **The full fingerprint is not on that page.** The website takes it from the file, so a request that states it came from someone
  who had the file or its fingerprint. A different file is said to be different, on the page and in the request.
- **What is timestamped** is a short text record: name, company, seal, sealing time, file, fingerprint, request time. A PDF
  cannot hold a timestamp of itself. The record and its `.ots` are attached inside the request PDF, and the receipt is
  printed on it. The request is not sealed (the founder: "it doesn't need sealing").
- **The verify page reads a request** that comes back: it shows the record that was timestamped, not the printed words,
  asks the calendars, and names a Bitcoin block only when the block was checked again. It then offers the PDF with the block.
- **What it does not say.** The name and company are only what someone typed. The request time is the device's own clock; the
  Bitcoin block is the independent bound. A court decides whether a request is proof of service. With no connection the
  request says NOT timestamped.
- The form shows only for a locked PDF. Before, the button stood under every verified file and sent a text message.
- The QR code holds the name in any alphabet. On the page a name in letters the PDF fonts lack is drawn as a picture.

Tests: `quick-share-files.test.mjs`, and `tests/browser/password-request.spec.mjs`, which goes the whole way.

### 13.18 Words the reader lost, and pictures it never read (25 December 2026)

The founder said that things the report called missing were in the file. He was right. On a 451-page bundle 139 pages of
typed text lost words, some of them nine tenths of the page, and no picture on a typed page was read at all.

**Typed text** (`src/engine/31-page-extraction.js`):

- A string that the file breaks over two lines with a backslash, or that holds brackets inside brackets, was dropped whole.
- A content stream was decoded as UTF-8. It is bytes (`_voContentText`): an accented letter or a curly quote stored as one
  byte became an unknown-character sign. Codes 0x80 to 0x9F of a WinAnsi font without a map are now the quotes and dashes
  they stand for.
- The escapes `\b` and `\f` were thrown away, and with them a font's apostrophe ("dont"). Ligatures are read as their letters.
- Text inside a form drawn on the page, such as an electronic signature's stamp, is read where it is drawn, and only when
  it is drawn (at most five deep and 200 a page).
- A font of two-byte codes may draw literal strings; they are read through its map.

After the change no page of that bundle loses more than four words against a second reader.

**Pictures** (`voOcrPictures`, `seal-document.html`). OCR ran only on pages with almost no text, and read a page as it
prints, so a phone screenshot taller than the page was read as far as the edge. Now the engine names the pictures each page
draws (`voEvidencePictures`: at least 100 by 100 and 20,000 pixels, not a logo that repeats), and the seal page reads each
one from the file, whole, turned the right way and enlarged when small. A one-bit mask, as some scanners write print, is read too. Pages with no text come first; the same 200-page
limit and the same time limits hold.

- **A guess is not a reading.** Tiny chat pictures come back as letters that look like words. A picture counts as read only
  when at least five words of three letters or more, and six in ten of them, are read with confidence 60 or more. Otherwise
  its page is named: `UNREAD_PICTURE` in the extraction gaps, a line on the cover, PICTURES ON PAGES OF TYPED TEXT in the
  report. A person must look at it.
- **The words are known as OCR.** They follow the typed text after `VO_PICTURE_MARK`. A finding that quotes words standing
  only in the picture is held like any other OCR finding (`voRestsOnPicture`) and says where the wording came from
  (`picturePages`). A finding on the typed words of the same page keeps its weight, and the page is not an OCR page.

The findings JSON schema is unchanged: `extraction_gaps` was already a list of kinds. Tests: `tests/reading-faults.test.mjs`.

### 13.19 A long recording is transcribed, and all of it is printed (26 December 2026)

The founder sealed a recording of 7 minutes 50 seconds with a forensic report. It was 7.2 MB, over the 6 MB of one
request, so it was not transcribed; the panel had said "Transcription: on" and the report said so in one grey line.

- **Pieces.** The seal page decodes a recording of more than about a minute (16 kHz, one channel), cuts it at the quietest
  moment in the last ten seconds of each piece (`voTcCuts`) and sends the pieces one after another as WAV
  (`voTranscribe`). The report gives each piece its times. The sealed file is never touched. The recording that failed was
  read in nine pieces, with the same words as when it was sent whole.
- **The hour.** The service allows one address 20 requests an hour, and that did not change. Pieces are 60 seconds, 120 or
  170, whichever makes the batch fit (`voTcPlan`); if none does, recordings under 6 MB go whole, as before.
- **Thirty minutes.** A decoded recording lives in the phone's memory, and a tab that dies takes the seals with it. A
  recording over 30 minutes and 6 MB is sealed, not transcribed, and the panel says so before sealing.
- **A piece that fails** is tried once more, then named with its times. The others are kept.
- **All of it is printed.** The report stopped after 4,000 characters of a transcript. It prints everything the service
  returns; at the service's own limit of 20,000 characters in one answer it says that the rest is missing.
- **The fingerprint** ran off the right edge after 112 characters. It stands in two lines of 64. A long file name breaks.
- **The page code** covered the ends of the first lines from page 2 on, here and in the forensic narrative (7 of 12 pages
  of one). The words now start below it in both.
- **Letters the typeface lacks** stopped the whole report, such as the invisible mark in a chat export's line. Invisible
  marks are left out; any other such letter is printed as "?", and the transcript or the quoted chat line says so
  (`voReportText`). The chat export in the bundle holds the exact line.

Tests: `tests/seal-verify-audit.test.mjs`, and a browser test that seals an 8.9 MB recording.

### 13.20 Anchored by its receipt, and links that open (30 December 2026)

The founder sealed a document and wrote: "If the user sends the ots file to the recipient the document will be anchored to
the blockchain there is no pending it just needs confirmation and links need to still work".

- **The words.** With a receipt in hand, the certificates, the reports, the ZIP's README, the share message and the verify
  page say "anchored to the Bitcoin blockchain by its .ots receipt", that confirmation normally follows within a couple of
  hours, and to send the two together. This replaces the older rule that the words "anchored to the Bitcoin blockchain"
  wait for the confirmed proof. What did not move: a Bitcoin block is named only once it is read, it proves that the file
  existed no later than that block, and without a receipt no anchor is claimed.
- **The footer** is drawn before the receipt is asked for, so it states the condition: "With its .ots receipt, anchored to
  the Bitcoin blockchain (confirmation normally takes a couple of hours)". The engine strips this footer and all older ones.
- **Links.** Sealing keeps the links a PDF has; a browser test now holds that. The file the founder sealed had already lost
  its links when a phone app saved it again. Nothing the seal itself printed could be clicked: the check address and the
  code on the cover, on every page, in the reports and on the certificates now open the check of that seal
  (`voVerifyLink`). The link is laid over the print; the document's own words are untouched. The `?h=...&m=...` form is unchanged.
- **"The calendars could not be reached."** The verify page said this about a good receipt while the device was online. A
  calendar's "not yet" reply has no CORS header, so a browser cannot read it and reports the same error as for no
  connection. `VoOts.upgradeReceipt` now asks a second time only whether the calendar answers at all, and if so the page
  says that the receipt anchors the file and that confirmation follows.
- **The transcript report.** Each recording got an .ots receipt, but the Voice-Note Evidence Report, which holds the
  transcript, was sealed and never timestamped (founder, the same day: "shouldn't it come with a ots file too"). It now
  gets its own receipt for the exact file delivered, in the ZIP and as a download beside the report.

Tests: `tests/transport-furniture.test.mjs`, `tests/ots-upgrade-receipt.test.mjs`, `tests/seal-share-zip.test.mjs`, and
the browser test that seals a PDF holding a link.

### 13.21 Same-page contradictions, and a scan of one schedule (ruling 28, 31 December 2026)

A schedule that sets out contradictions side by side, eight typed pages, was sealed and scanned by itself on 30 December
2026. The founder was shown the faults of the result and ruled: "yes, fix all the faults including the same-page rule".

- **The same-page rule.** A pair the AI raised was held as [I] when both passages stood on one page, so a schedule, a
  letter or an affidavit that sets both sides out together could never yield a [D] contradiction. Two **separate** passages
  of one page now count like passages of two pages (`voAiPairTier`). What did not move: both passages located, the reason
  why both cannot be true, and an antithesis pass that ended in REMAINS. Passages that overlap are one passage
  (`voConfirmAiPairs`). The verification table says that both stand on one page and that the page must be read as a whole.
  The engine's own fixed rules, which write no reason, still need two pages (`voPreliminaryRegister`).
- **Three pages were not read.** Pages 1, 5 and 8 spoke of contradictions and were set aside as an earlier analysis.
  `voIsOneContinuousDocument`: a file that opens on such a page, is one document that goes on from page to page (mid-sentence,
  or by its entry numbers), and has no platform masthead, report reference, finding table or brain ledger, is read on every
  page, and the extraction note says so. An analysis bound in front of exhibits stays excluded.
- **WF7 called the upload an earlier sealed file** because it cites the seal IDs of other documents. A page now counts only
  with the seal's own line, or one same ID on at least two pages and a third of the document.
- **CT61 read "was never cancelled" as cancelled.** A sentence that denies the end of a licence is no assertion of it.
  Quotations are cut at whole words, and CT47 shows the words that matched.
- **A true quotation was refused** because the AI left out a quotation mark. The words must still all match; the page's
  own characters print.
- **The narrative** gave one false sentence 21 times ("the signature pages are blank": the engine's own advice, "verify
  against the signature pages", turned round), repeated one block of events four times, stopped in the middle of a word,
  and told nothing of the last two months. Now: a sentence prints once, also across parts; a sentence that denies words
  standing on its cited page is removed (`humanDeniesPage`, a comparison of words, no word list); the engine's advice is
  not sent to the narrator; text is cut at whole words; each part is sent the dated entries of its own period (all parts
  had been sent the first forty); and each dated entry the AI leaves out is printed in the record's own words, at its
  page. The provenance page counts all of it.
- **The duplicate-page map** compared the engine's own placeholder text on pages it had set aside. It skips them.

Tests: `tests/schedule-scan.test.mjs`, `tests/ai-reading.test.mjs`.

### 13.22 The case-law citation check (31 December 2026)

The founder gave a citation check made by hand as the model and asked for it in the scan: "the citation check should be added
for the ai it's something a paralegal would do", "must be global the GPS coordinates tell the ai what jurisdiction", and
"perhaps deepseek and mistral could do this two ai so they can check each other's findings".

- **The engine reads the citations** (`src/engine/32-case-citations.js`, `voCaseRegister`): neutral citations and the common
  law reports of South Africa, the United Kingdom, Ireland, Australia, New Zealand, Canada, India, Singapore, Hong Kong, the
  DIFC and ADGM, the United States, the European courts and other African courts. References that follow each other are one
  case, listed once with every page and paragraph cited. A court code it does not know is said to be unknown.
  Two decisions between the same parties stay two cases, and the reader is asked to look.
- **Two AIs read apart and check each other** (`POST /api/v1/ai/citations`, `aiCaseCitations` in `seal-document.html`).
  DeepSeek (`LLM3_*`) and Mistral (`LLM2_*`) get the same pages and give, for each case, the page's words for the citation,
  the court and what it is cited for. The engine locates every word; a reference that is not on a page is refused and
  listed. Each AI is then shown only what the other said and answers whether the passage supports it. A reference in a form
  the engine has no rule for, in any language, is listed as the page writes it. Neither may answer from memory.
- **What is compared:** the court the page names against the court the citation shows; two citations or two courts for one
  case; a judgment date or a report year that does not fit the year of the citation.
- **The country** comes from the GPS position, worked out on the device from `vendor/countries-50m.json` (`country-lookup.js`),
  or from the case details. Only the country's name goes to the AIs, never the position (§13.15). It helps read a short
  reference; the citation itself decides the court. The Report's starting jurisdiction names that country too. The candidate
  statutes in the Ledger still cover only South Africa, the UAE, the United Kingdom and the United States.
- **What it does not do.** It opens no judgment. The Report's schedule says so, gives the address where it follows from the
  citation and the site to search where it does not, and tells the reader to open each case before filing. Nothing is added
  to the findings or to the findings JSON.
- **Limits:** 8 readings and 3 cross-checks a scan, 33 calls an hour for one caller. The AIs are sent the pages that show a
  citation, two names set against each other, a case number or a year in brackets, in any script. The Report names those
  pages, the ones not read, and how many cases were cross-checked, from the answers that came back (`voCaseLawMethod`).

Tests: `tests/case-citations.test.mjs` (invented cases).

### 13.23 A sealed document put in to be scanned is read behind its seal page (31 December 2026)

A five-page document of the founder's, sealed before, was scanned. Pages 2 to 5 were set aside as an earlier analysis, the
Report came back empty, and the technical report said the file had "effectively no text layer".

- **The seal page stood in front.** `voIsOneContinuousDocument` (§13.21) asks for a file that opens on a page of analysis;
  a sealed file opens on its seal page. That page is now left out of the question, and so is the seal's own page count
  ("page 3/9"), which had made every page look like more of the same analysis.
- **A document that heads every page with its own title** is one document (`voRepeatedTitle`: the words every later page
  opens with, three of them in a row also at the top of the first). It is read on every page.
- **What stays set aside:** a report, narrative or Ledger of this platform, known by the masthead at the top of its pages,
  its report reference, its finding table or its brain ledger; and an analysis bound into a bundle, whose other papers open
  as records of their own. A document that only cites an earlier report by name is not that report.
- **Set aside is not unreadable.** The text layer is measured on the pages as they were read. When the pages left hold too
  little to scan, the result is still never clean, and it says that pages were set aside (`pagesSetAside`), not that
  the file has no text.
- **Two false findings the newly read pages showed.** Termination letters sent to several people are not one event at two
  dates (CT03), and amounts stated to two named people are not one amount restated (CT02). The same person told two
  amounts is still a finding.

Checked by comparing the engine before and after on 28 sealed files: every earlier report stayed set aside.

Tests: `tests/schedule-scan.test.mjs`.

### 13.24 The first real run of the citation check, and four repairs (31 December 2026)

The founder scanned a sealed legal analysis of twenty pages. The case-law check ran on real answers for the first time:
DeepSeek and Mistral each checked all the other's cases, and both pointed at the same two cases that a page calls
appeal-court authority and whose citations are of provincial divisions. The engine had marked the same two by itself.

- **Short names were listed as new cases.** A page that names cases already cited in full by one party's name gave three
  extra entries with "citation incomplete". A name without a number that stands in the name of exactly one cited case
  now adds a page to that case (`voCaseRegister`). A name that fits two, or none, stays on its own.
- **The date in the foot of every page was listed as an event.** `voRunningEnds` finds the words a page opens and closes
  with that stand on two pages near it, page numbers apart, and `voBuildTimeline` reads what is between them.
- **3 of 9 pairs had been argued against.** The AI's reply left the others out and they stayed [I]. The pairs left out are
  asked for once more, in lists of four, within the same limit of calls. A pair still unanswered stays [I], as before.
- **The narrator said that a date was "not specified"** where the page prints it directly behind the name of the document.
  `humanDeniesDate` compares the words and removes that sentence. A true gap stays.

What the gates cannot catch: the narrator gave one email two recipients where the page names one. Every word was on the
page. The Report quotes the page; the narrative is the AI's account and must be read against it.

Tests: `tests/schedule-scan.test.mjs`, `tests/case-citations.test.mjs`, `tests/ai-reading.test.mjs`.

### 13.25 One place for a receipt on the verify page (31 December 2026)

Founder: a lost `.ots` can be made again from the PDF, but the page says so too many times. After one
check it offered three receipt downloads, two `.ots` uploads and the certificate.

- **One upload button.** `handleOtsReceiptUpload` reads which record a receipt is for: the document, or this
  check (handed to `handleCustodyOtsUpload`). A `vo-verification-` receipt of an earlier check is named as one.
- **The files for machines are folded away** (the JSON receipt and the check's own `.ots`), with the wording
  `verify-receipt-label.test.mjs` pins. "Download all" still carries what a person keeps.
- **A new receipt never replaces the first.** The page says that the new one carries the later time. The
  blockchain holds one combined fingerprint for many files, and a calendar files its answer under the receipt's
  own commitment, so neither can be searched by a document's SHA-512 or SHA-256: the receipt finds the block.
- On a phone a long label pushed its value off the screen; the value now goes under the label.

### 13.26 Two AIs on every contradiction, and quotations that were there (31 December 2026)

A 298-page file came back with five contradictions marked [D]; four were two things that can both be true (a demand and
the answer to it, two steps of one timeline). Most of the quotations it listed as "not in the bundle" were in it.
Founder: "yes, fix all of these and put them live".

- **A contradiction needs both AIs.** A pair the antithesis pass leaves standing goes to `POST /api/v1/ai/agree`:
  DeepSeek and Mistral are each asked on their own if both passages can be true, without the reason it was put forward and
  without the other's answer. `voApplyAgreement` records the answers; `voAiPairTier` gives [D] only when both say no. One
  "yes", a missing answer, two answers of one AI that differ, or two lanes set to one model leave the pair at [I], with the
  reason printed. This adds a condition for [D] and removes none. The engine still does not judge the pair (ruling 23).
- **Quotations are found when the words are there.** After the exact look, `voConfirmAiStatements` tries again without
  regard to capitals, a hyphen at a line end, "9 th", marks of writing direction, or a footnote number on the last word, and then
  across the foot of one page and the top of the next (`runsTo`). Every word and figure must still match, and the source's
  own characters are what prints. A quotation still not found is "not located in these words", not "not in the bundle".
- **Missing documents are looked for.** The reading also returns the documents a page refers to. The engine confirms the
  words (`voConfirmReferences`), the AI is shown how every page opens (mode `missing`), and one it does not find is in part 4
  with ruling 26's phrase. "Found" needs words located on another page; anything unsettled is listed apart, without the phrase.
- **A repeated page is read once** (`voRepeatedPages`): cited at its first page, with "the same words stand again at" the
  others, in the findings, the chronology and the narrative. Only the text is compared: two photographs under one stamp have the
  same text, so the report never says that the pages are the same.
- **A big file gets more time.** The budget is 20 seconds a window, six minutes at least; one run may use 110 calls, the
  hourly caps are 160 a caller and 640 in all, and a call that failed or came back empty is made once more.
- **Long screenshots are read in parts.** A picture over 2.2 times as tall as it is wide is read from the file's own pixels
  in overlapping parts (`voPicParts`), each word kept once, each part judged by the same reliability rule. One drawn small on
  its page is found too. On an invented screenshot the reader went from 1 word in 672 to 629.
- **The narrative.** A dot inside a mail address or file name no longer ends a sentence, the prompt's own labels and
  instructions are dropped, a summary cut off in transit is read as text, and dates whose words the language gate refuses are
  one sentence instead of a line each. Every date stays (ruling 28).
- **The progress line** of the seal page shows its whole message and counter on a phone and on a wide screen.

What is not proved: the new questions were tested with invented replies, not yet with the live AIs on a real file. Two AIs
that agree can both be wrong; the Report says who was asked and what each answered, and a person decides.

Tests: `tests/ai-reading.test.mjs`, `tests/reading-faults.test.mjs`, `tests/schedule-scan.test.mjs`.

### 12.42 The homepage promised four things the code never did (13 December 2026)

The seal maths and the verify page came out of the review clean: no way to fake a Bitcoin
confirmation, no secrets in the client, no case documents stored on the server. The exposure was
the public website, which is the part an opposing expert reads first and quotes.

The standards section claimed **"the triple-hash seal (content hash + metadata hash + constitutional
HMAC)"**. There is no HMAC anywhere in the codebase. The seal is a SHA-512 fingerprint of the file,
with a seal ID and a page marker, anchored through OpenTimestamps.

It claimed **PDF/A-3B export "with embedded metadata"** for every report. There is no PDF/A writer.
Reports are ordinary pdf-lib PDFs carrying the seal, a watermark and a QR code, and a PDF/A validator
will reject them.

It advertised **a "Silence Ledger"** that logs ignored findings and marks them as unacted risk in
future reports. No ledger, no cross-matter state, and no server-side retention exist.

Worst of the four, it said **"Verum Omnis satisfies all four Daubert criteria"**, listing
"quantifiable confidence levels (known error rates)" among the reasons. That sentence sat three
cards away from a card already softened to say the platform *does not claim automatic Daubert
compliance, judicial acceptance, known error rates, or court-admissible results*. Two cards on one
page contradicting each other is the shape of claim that discredits everything else on it. The
"quantifiable confidence levels" phrase also contradicted Prime Directive 16, which bans scores and
confidence bands outright.

`tests/crop-normalize.test.mjs` had guarded against this class of claim for years — but it matched
the wording *"complies at all four Daubert criteria"*, and the page had since been reworded to
*"satisfies"*. The guard was watching for a sentence that no longer existed. It is now extended, and
the new `tests/public-claims.test.mjs` guards the whole set.

**The tick.** The homepage described the verifier as giving a "green tick if genuine, red tick if
altered". A tick does not mean a document is genuine. The seal travels inside the file, so anyone who
alters a file and re-seals it gets a fresh tick over altered content. What a tick proves is that the
bytes in front of you are the bytes that were sealed — and what fixes *when* is the Bitcoin receipt.
The page now says exactly that, and says the receipt is where the date comes from.

**The label that named the wrong cipher.** The seal page offered "optional AES-256 password
protection" for the delivered PDF. That path is `pdf-encrypt.js`, which is RC4-128 revision 3.
AES-256-GCM is real in this platform, but it is the `.voice` container, not the PDF; the docs
(`README.md`, `seal-module/android/README.md`) already said so, and only the marketing label and one
code comment disagreed. RC4 is retained deliberately for reader compatibility, so the label was
corrected to the cipher rather than the cipher to the label.

**Two structural gaps closed.** The verify page had no Content-Security-Policy at all, and it wrote
one pdf.js error string into `innerHTML` unescaped (every other path already went through `esc()`).
It now carries a policy that still allows the Google font, the two Bitcoin explorers and the
OpenTimestamps calendar pools it genuinely uses, while closing `<object>`/`<embed>` and `<base>`
injection. Its "share anonymous verification metadata" box was **pre-ticked**, against a homepage
that says nothing leaves the device; consent is now required rather than assumed.

**Nine AI endpoints had no usage cap.** Only `/api/v1/ai/verify-findings` reserved units before
calling a provider. `gatekeep`, `classify`, `transcribe`, `assess`, `sweep`, `narrate`,
`human-report` and `verify-law` could be looped by anyone with a script until the provider bill
arrived. They now share the same Durable Object counter, one unit per request, namespaced per
endpoint so a loud endpoint cannot starve a quiet one. The reservation fails open when the limiter
binding is absent, so local development and unit tests still run; production binds it in
`wrangler.toml` for both environments, so production always limits.

What the Port Shepstone pages say about H208/25 was also settled down: the homepage now states only
that a sealed file was before the court and that the final protection order was refused, and adds the
Constitution's own disclaimer that no court has verified, accepted or endorsed the sealed evidence.
The Constitution's paragraph remains the authoritative account.

### 12.43 The Nine-Brain page described nine models that do not exist (13 December 2026)

With the four standards claims corrected, the section above them was still describing a
different machine.

It read: *"Verum Omnis employs a Nine-Brain Consensus Engine where nine specialized AI modules
analyze evidence simultaneously. No single model's output is accepted without corroboration.
This eliminates hallucination and ensures every finding is supported by multiple independent
analytical perspectives."*

None of that is what runs. The founder ruling in `AGENTS.md` is that **the 64-entry detector
registry IS the Nine-Brain architecture** — "the spec and the code describe the same machine" —
and the report says so in as many words: "every detector belongs to exactly one brain"
(Constitution v8.0 §2). The detectors are deterministic. There are no nine AI models voting, no
consensus between models, and nothing that could "eliminate hallucination" because no model is
producing the findings in the first place. AI enters beside the engine as two named advisory
verifiers and the Brain 9 sweep, and those may raise a candidate but can never create, promote
or alter a finding.

The section now states the registry it has (64 detectors, 62 contradiction types, one brain per
detector), states that the AI cannot change a finding, and leaves the verdict to the court.

Three smaller claims in the same pass, each checked against code rather than judged:

- **B8 "Authenticates recordings."** The engine's own prompt says B8 runs *on-device only*, that
  a measured anomaly (splice, sample-rate change, post-recording metadata edit) is the fact, and
  that voiceprint and voice-stress results are signals "never established identity or state of
  mind". No recording is authenticated. The card now says that.
- **ISO/IEC 27037 "complies at every stage".** There is no certification, no audit and no
  implementation of the standard beyond handling principles. The Worker's own institutional
  prompt already instructs the model that these standards are "addressed by a Legal Expert
  Report … no tribunal has found them met". The card contradicted that instruction.
- **"Embedded in every Verum-enabled device, part of the Windows enterprise application."** The
  apps on the same page read "Coming Soon". The firewall is specified, not shipped, and the
  website does not run it. A sealed record is protected by its seal, not by a firewall that is
  not deployed.

The heading "Nine Brains. One Truth." became "Nine Brains, One Record.", which is both true and
consistent with the two other headings corrected in §12.42.

### One contradiction this pass could not resolve

`worker/verum-rules.js` instructs the AI that in H208/25 *"the phrase 'in good faith and in the
interest of justice' in that judgment records the RESPONDENT'S OWN affidavit, not a finding by
the Court."* `constitution.html` states the opposite: *"after oral evidence the Court found the
applicant's dissemination of the file and pursuit of a criminal complaint to be good-faith
conduct in the interest of justice."* One of those is wrong, and it is a public constitutional
document. The homepage follows the cautious reading and states only that the final protection
order was refused and that no court has verified, accepted or endorsed the sealed evidence. The
Constitution's paragraph has deliberately been left untouched: it is a founder decision which
account is authoritative, and no court finding should be asserted without the judgment in hand.

### 12.44 CT62 common control, and the name that ran off the line (14 December 2026)

D64 measures one thing: **one natural person named in a signing or representative capacity for two
entities the record presents as separate parties.** It is the question a court asks about a group of
companies trading as if they were strangers to each other. It is registered as CT62 — *Common
Control Indicator* — in the `IDENTITY` category, class `TENSION`, severity 3, mapping to
brain **B4**, and it prints under *FINDING RECORDED*, never under a "CONTRADICTION FOUND" header.

The wording stops deliberately short:

> *"[person] is named in a representative or signing capacity for two entities presented as
> separate parties: \"…\" (p. N) and \"…\" (p. M). This is a measurement of shared control; whether
> it defeats the separation is for the court."*

A group director signing for two subsidiaries, a trustee signing for two trusts and a company
secretary serving a holding and its subsidiary are **indistinguishable from the text alone**. The
finding therefore asserts only what was measured, and names no conduct. One finding per document is
emitted (the first qualifying person); that is a cap for readability, not a claim of completeness.

**Registering a type is ten edits, not one.** CT62 now appears in `CONTRADICTION_TYPES` and
`VO_FINDING_CLASS` (engine), `CT_NAMES`, `CT_CATEGORY`, `NARRATIVE_MEANING`, `CT_DETECTOR`,
`VO_BRAIN_OF_CT` and `VO_NEUTRAL_BLOCK_CT` (report), and `SWEEP_CT_NAMES` / `SWEEP_CT_DEFINITIONS`
(Worker). The counts that move with it are `DETECTOR_COUNT`/`CT_COUNT` (62), the run-list (62
entries), the registry (64 entries), and the registry's shape (47 numeric prefixes, 46 unsuffixed
entries, 18 suffixed). Every document that states those numbers was brought back into step:
`README.md`, `REFERENCE.md`, `ARCHITECTURE.md`, `AGENTS.md`, `NB01-BUILD.md`,
`worker/rule-format.md` and `.github/copilot-instructions.md`, with
`tests/documentation-consistency.test.mjs` asserting the new totals rather than restating them.
The Worker's prompts were also widened from "CT01-CT61" to "CT01-CT62": they already listed CT62
by name in `SWEEP_CT_NAMES` while telling the model that only CT01–CT61 were allowed, so a valid
CT62 candidate would have been discarded by the prompt's own rule.

**The defect this exposed.** D64 found nothing at first, and the cause was in the extractor, not
the idea. A person's name was captured with `\s+`, and `\s` matches a newline — so the ordinary
signature layout

```
Name: Thabo Mthembu
Signed on behalf of Kestrel Trading (Pty) Ltd
```

captured **`Thabo Mthembu\nSigned`**. The capture then failed `plausiblePerson()` (which rejects a
token like `Signed` as a role word), and the finding was discarded with no trace. On a page whose
next line began with a non-role word the same defect produced the opposite failure: a *contaminated*
person name that would not match the person on any other page, so the pair was never formed. Both
the `Name:` label and the capacity-cue fallback now capture with horizontal space only (`[ \t]`),
which is where a name lives. `tests/batch7-conduct-ledger.test.mjs` pins the positive case, the
four negatives (same entity twice, one entity, a role caption, a trading name with no legal-entity
suffix), the two-page anchoring, the verbatim-from-source check on **both** quotations, the absence
of any conduct word, and the horizontal-space capture itself.

This is the improvement loop working as intended: the engine was handed a shape it could not read,
the failure was traced to a regex, and the regex is now locked against regression.

### 12.45 Phase 1: no silent extraction drops (16 December 2026)

Source: the outside contradiction-extraction audit of December 2026, bottleneck 1 ("silent
false-negative traps"). Constitution Directive 6 requires failure modes to be disclosed; several
extraction limits reached the reader only as free text in the extraction notes, and an OCR-read
invoice figure below the confidence floor was removed from the findings with only a context note.

`voBuildExtractionGaps` (engine) now records every extraction limit of a run as a structured,
page-anchored diagnostic, in a fixed kind order:

| Kind | Source |
|---|---|
| `RAW_TEXT_FALLBACK` | per-page extraction failed; the whole document was scanned as one raw stream |
| `OCR_FAILED` | the OCR rescue threw; the thin pages it would have read are named |
| `UNREAD_PAGE` | the host's unread groups (OCR cap, time limit, render failure, no legible text) and footer-only pages; each page once, first reason wins |
| `UNREAD_PICTURE` | a picture on a page of typed text that OCR could not read reliably; the typed text was examined (§13.18) |
| `LOW_CONFIDENCE_OCR` | OCR pages below `VO_OCR_FIGURE_MIN_CONFIDENCE` that are not already unread |
| `OCR_CANDIDATE_WITHHELD` | a CT15/CT22 figure check removed from the findings for OCR confidence |
| `UNRESOLVED_ANCHOR` | an observation the anchor rule could not pin to a page |
| `AMBIGUOUS_DATE` | numeric dates such as 06/04/2026 whose day/month order the bundle does not fix (no other numeric date in the bundle is unambiguously day-first or month-first, or both conventions appear); secondary and template pages are skipped; at most five tokens per page are named |

Each gap carries `gap_id` (`EG1`…), `kind`, `reason_code`, `pages`, a plain `description`,
`finding: false` and `human_review_required: true`. **A gap is never a finding**: it changes no
finding, no count, no severity and no reading of any date; the engine chooses no date convention.
The result carries `extractionGaps`; Findings JSON **1.14.0** exports `extraction_gaps` and
`extraction_gap_count`; the technical report prints EXTRACTION GAPS — HUMAN REVIEW REQUIRED after
the unread-pages annex, grouped by kind, with no OCR confidence number (PD1). The seal page's OCR
host now returns its unread groups (`unreadPages`) to the engine so the engine's list and the
report's unread-pages annex name the same pages. Deterministic: built from the run's own inputs,
sorted pages, stable order; no clock, no randomness, no lookbehind.

Also in Phase 1: the Pages bridge (`functions/[[path]].js`) answers 404 when a path with a
non-HTML extension (script, Wasm, image, JSON, `.gz`) comes back from the static host as HTML,
instead of the home page under 200. The Worker's own Pages tier already refused that answer
(`serveStatic`, 503). The two large logos, `images/logo-full.png` (served) and
`brand/company-logo-2.png` (repository only), were re-encoded losslessly: only the compressed
image data changed (re-filtered, zlib level 9); size, colour type, decoded pixels, every other
chunk (`sRGB`, `gAMA`, `pHYs`, `eXIf`, `sBIT`) and the brand file's bytes after `IEND` are
identical, verified by decoding both copies. 1,275,454 → 893,900 and 2,340,917 → 2,198,764 bytes.
The embedded fallback copy in `worker/site-assets.js` is a separate downsized image of the same
artwork and is unchanged. Tests: `tests/findings-json.test.mjs` (Phase 1 block), `tests/pages-bridge.test.mjs` §5a,
and the Findings JSON version assertions.

### 12.46 Revision history is read from the file's structure, not a %%EOF count (16 December 2026)

Source: the December 2026 contradiction-extraction audit, Phase 1 ("naive %%EOF counting
triggers false tampering alerts"). The CT30 "embedded revision snapshots" check counted the
string `%%EOF` anywhere in the file and reported three or more. That count misreads ordinary
files: a linearized ("fast web view") file closes its first-page section with its own
`startxref`/`%%EOF`, so one later edit already makes three; a save that appends only an xref
section, an Info dictionary or an XMP stream changes nothing a reader sees; and `%%EOF` can be
text inside a stream.

`voPdfRevisions` (engine) now reads the structure:

- A **file ending** is a `%%EOF` preceded by `startxref <offset>`. A `%%EOF` with no `startxref`
  before it is text, not an ending (a file in which no ending carries `startxref` keeps the
  plain count, so a damaged file is never read as one clean save).
- The first ending closes the original save; for a **linearized** file (`/Linearized` in the
  first 1,024 bytes) the second does.
- Each later ending closes one **incremental update**, classified by the objects it adds. An
  update that adds no objects, or only an xref stream, an XMP `/Metadata` stream or an Info-style
  dictionary, is **benign**. Any other object makes it a **content update**, named by what it
  touches: pages, content streams, fonts, annotations, form fields, images or form objects, a
  signature, the catalog, compressed objects (an object stream is not inflated, so it counts as a
  content update), other objects. An update larger than 4 MB is not parsed and counts as a content
  update.

CT30 fires on **two or more content updates**, the threshold the former rule applied to a
non-linearized file, so the change only removes findings; it never raises one the former rule
would not. The evidence names what the updates touched and what was not counted. When the former
rule would have fired and this one does not, the reason is disclosed as an engine note
(`voRevisionNote`, printed with the other engine notes, never a finding). The post-signature
check (CT41) uses the same file endings, so a `%%EOF` inside a stream no longer counts there
either; its rule is otherwise unchanged.

Not claimed: no producer-specific structure (for example a Microsoft Office export) is recognised
by name. Such a file is read by the same generic rules above. Deterministic; no lookbehind.
Tests: `tests/digital-forensics.test.mjs`.

### 12.47 Covered text: text under a dark box is disclosed, never repeated (16 December 2026)

Source: the December 2026 contradiction-extraction audit, Phase 1 ("x-ray" check for redactions
applied as a black box over live text). Such text is invisible on the rendered page and still in
the file: anyone who copies the page's text reads it. The engine read it with the rest of the
page and said nothing, so a finding could rest on words the reader of the page cannot see.

`voCoveredTextScan` (engine) walks each page's content streams, joined in order, with the
graphics state the check needs: the CTM (`q`/`Q`, `cm`), the fill colour (`g`, `rg`, `k`,
`cs`/`sc`/`scn`; the initial colour is black), the fill alpha (`gs`, read from the page's
`ExtGState` `/ca`), the text state (`Tf`, `Tm`, `Td`, `TD`, `T*`, `TL`, `Tc`, `Tw`, `Tz`, `Ts`,
`Tr`) and filled boxes: `re`, or a closed four-corner axis-aligned path (pdf-lib and many
producers draw boxes as `m l l l h`), painted with `f`, `F`, `f*`, `B`, `B*`, `b` or `b*`.

- A **dark** fill is grey at most 0.2, RGB with every channel at most 0.2, or CMYK whose RGB
  equivalent is that dark. A pattern fill, or a one-component colour in a named space (a
  Separation tint), is not known to be dark and does not count. A fill alpha below 0.95 does not
  count.
- A text run's box is estimated from its glyph count (half an em per glyph; no font metrics are
  read), so the test is deliberately coarse: a run counts as **covered** only when one dark box
  painted **after** it overlaps at least 80 % of its box. A background painted first, an underline,
  a strike-through, an outline (`S`), a clip (`W n`) or a box over part of a line does not count.
  Invisible text (`Tr` 3 or 7, an OCR layer) is not checked. A run of spaces is not text.
- Boxes inside form XObjects, non-rectangular paths, images and annotations are not examined.
  A page is stopped after 20 million box-against-line comparisons (or 2 million operators, or
  8 million characters) and reports what it found up to there.

Each page that carries covered text becomes one `COVERED_TEXT` engine note (`voCoveredTextNotes`;
at most 50 pages plus one summary line), printed with the other engine notes. The note states how
many lines and about how many characters are covered, that the engine read them, and that a
person should compare the rendered page with its extracted text. It names no cause (a redaction
and a design element drawn over text look the same here), is never a finding and is never
counted. **The covered text itself is not repeated** in the note or anywhere else in the report:
if it was meant to be hidden, the seal does not publish it.

Not claimed: the Findings JSON schema is unchanged (1.14.0); the note travels with the engine
notes, not as an `extraction_gaps` record. Deterministic; no lookbehind.
Tests: `tests/covered-text.test.mjs`.

### 12.48 Font-subset tracking: a second subset of one font on a page is disclosed (16 December 2026)

Source: the December 2026 contradiction-extraction audit, Phase 1 (font-subset tag tracking). An
embedded subset font carries a six-letter tag before its name (`ABCDEF+Calibri`). A file normally
embeds one subset of each font it uses. A PDF editor that adds or changes text draws it in a new
subset of the same font, so the edited page selects `ABCDEF+Calibri` and `GHIJKL+Calibri`, often
with a different font type (a `TrueType` original beside a `Type0`/`CIDFontType2` addition). The
engine read the fonts' ToUnicode maps and never looked at their names.

`extractPageText` now records each font resource's `BaseFont` and type (for `Type0`, with its
descendant's subtype) and the resource names the page's content selects with `Tf`.
`voFontSubsetGroups` groups the selected fonts by name after the tag:

- Only fonts the content **selects** count, not every font the page's resources list.
- Only **tagged** fonts count: an untagged font never pairs with anything, so this platform's seal
  footer (standard Helvetica) cannot raise a note on a re-sealed page.
- A group whose tags are all of the sequential form some producers give the parts of one split
  font (`AAAAAA`, `BAAAAA`, `CAAAAA`) is not reported. A bold or italic face is a different font.

Each page with a group becomes one `FONT_SUBSET` engine note (`voFontSubsetNotes`; at most 50 pages
plus one summary line) naming the font, its tags and, when they differ, its font types. The note
states the ordinary causes as well (pages combined from separately produced files onto one page; a
producer that splits a large font), is never a finding and is never counted. It does not feed CT25
or D16, which stay as §12.14 (d) left them.

Not claimed: the check is per page; a subset used on one page and a different subset of the same
font on another page are not compared (a combined bundle does that by design). No Acrobat-specific
structure is recognised by name. The Findings JSON schema is unchanged (1.14.0). Deterministic; no
lookbehind. Tests: `tests/font-subsets.test.mjs`.

### 12.49 Sentence splitting knows the record's abbreviations (17 December 2026)

Source: the December 2026 contradiction-extraction audit, Phase 1 (sentence splitting; the audit
proposed wink-nlp). Five passes cut a page into sentences on `/[.!?]+\s+/`: D03B (event-date
conflict), D01's conditional-justification pass, D41 (coercion), D42 (reality denial) and D43 (blame
reversal). Every full stop ended a sentence, so "Mr. Nortje", "clause no. 4", "Pty. Ltd" and "e.g.
the" became fragments, each judged on its own, and a quoted example began mid-sentence
("Smith, your recollection is wrong…").

`voSplitSentences` (engine) is the same split with the abbreviations a legal record is full of:

- After a title (Mr, Mrs, Ms, Dr, Adv, Prof, St), e.g., i.e., cf., v., vs., Pty, or a single
  letter (an initial), a full stop never ends a sentence.
- After a reference abbreviation (No, Nos, p, pp, para, paras, cl, s, ss, sec, art, reg, ch, vol,
  fig), it ends one only when no number or bracket follows: "clause no. 4" stays whole, "The answer
  was no. Then…" still splits.
- Any other full stop followed by a lower-case letter is not a boundary ("(Pty) Ltd. and the
  lessee").
- `?`, `!`, ellipses and decimals behave as before, and text without any of these cases splits
  into exactly the pieces the old pattern gave.

All 84 suites, the real-bundle regressions included, passed unchanged with the new splitter: no
pinned finding moved. No outside library was added (the inlined engine stays dependency-free and
deterministic). Negation scope was not changed: each detector already scopes its negators against
the evidence bundle that required it (D01's nearest-negator rule, D10B's ambiguous-scope guard, D07A's
negated-instrument guard and D01's requirement-clause guard), and a general negation model would move those pinned
results. No lookbehind. Tests: `tests/sentence-split.test.mjs`.

### 12.50 The engine is edited as parts and assembled byte for byte (17 December 2026)

Source: Phase 2 of the December 2026 contradiction-extraction audit ("monolith decomposition and
parity"). `forensic-engine-page.js` had grown to 777,792 bytes in one file. The audit proposed
modular ES modules built from one source; the repository's rule (`ENHANCEMENT-IMPLEMENTATION-PLAN.md`
A.1) forbids a build-system change unless the founder approves one. **The founder approved, on
17 December 2026, the "parts assembled" method, and only it**: no bundler, no transform, no build
step on Cloudflare.

- The engine's source is the files listed in `src/engine/parts.json`: the header, the
  taxonomy, document boundaries, oath context, ten detector groups (`10-detectors-d01.js` …
  `19-detectors-d40-d64.js`, each split between two detectors, so a detector's comments stay with
  it), then one part per engine section (serial patterns, digital forensics, page-anchor back-fill,
  seal furniture, secondary sources, extraction gaps, anchored statements, conduct ledger, finding
  classes, fact index, cross-document conflicts, page extraction, the well-formedness gate, the
  main engine, exports and signed rule packages). The largest part is 55 KB.
- `scripts/build-engine.mjs` (`npm run build:engine`) joins the parts in manifest order, byte for
  byte, into the committed `forensic-engine-page.js`; `--check` exits 1 if the committed file
  differs. `npm run check` (run by CI) ends with that check. Nothing is minified, wrapped or
  stamped, so the assembled file is the file that shipped before the split, byte for byte, and
  the inline copy in `seal-document.html` is re-spliced from it as before (§9).
- A part is a slice of one classic script, not a module: the detector parts are pieces of one
  object literal and are valid JavaScript only once joined. The engine's globals, its CommonJS
  test exports and the inline-copy rule are unchanged, so no detector, gate or contract moved;
  bit-for-bit parity is by construction, which is the audit's Phase 2 gate.
- `src/` is repository material, kept off the site in `.assetsignore` and the Worker's
  `SITE_DENY_RE` (`tests/site-serving.test.mjs` keeps the two in step).

Workflow: edit the part, run `npm run build:engine`, re-splice (§9), run the gates. Editing
`forensic-engine-page.js` directly is overwritten by the next assembly, and `npm run check` fails
until the part carries the change.

Not done in this step (later Phase 2 work): `forensic-report.js` and `worker/verum-rules.js` are
still single files, and the engine's rules are not yet shared with the Worker or the Nine-Brain
development runtime. The audit's kid-indexed key ring waits on the key rotation the founder
deferred on 5 October 2026 (`AGENTS.md`, Open today). Tests: `tests/engine-parts.test.mjs`.

### 12.51 The two sealing modes are named, and the disclosure is locked to the code (17 December 2026)

Phase 2 of the December 2026 contradiction-extraction audit asked for the Air-Gapped and
Cloud-Assisted modes to be split. The founder kept the 7 September ruling (two modes, no
switches; the mode card is the disclosure) and chose to name the modes rather than add a step
(17 December 2026). On `seal-document.html`:

- The Seal document card is headed **Air-gapped · nothing leaves this device**; the Seal
  document with forensic report card is headed **Cloud-assisted · bounded text goes to AI
  services**. The panel under it opens "Cloud-assisted mode: what … does", and its closing line
  points sensitive matters to Seal document, now marked "(air-gapped)". The button names used across the
  site and the help pages are unchanged.
- **Disclosure correction.** The panel said the narrative pass sends "up to 64,000 characters of
  page-tagged sealed bundle text". The page sends up to `VO_HUMAN_RECORD_CHARS` = 196,000
  (raised for long bundles; the Worker accepts `MAX_HUMAN_RECORD` = 200,000). The card
  understated what leaves the device by about three times; it now says 196,000. The white
  paper (v21) repeats the stale 64,000 figure and needs the same correction.
- `tests/mode-disclosure.test.mjs` reads every size the panel states from the constant that
  enforces it (the classification slice, `VO_HUMAN_EXCERPT_CHARS`, `VO_HUMAN_RECORD_CHARS`,
  `VO_HUMAN_FINDINGS_JSON_CHARS`, `VO_HUMAN_TECH_REPORT_CHARS`, `AI_SWEEP_WINDOW_CHARS`,
  `AI_SWEEP_MAX_WINDOWS`), checks the page and Worker caps agree, and checks the providers
  (DeepSeek, Mistral, Cloudflare Workers AI), the "never sent" line and the absence of any
  switch. Changing a limit without changing the card now fails the suite.

No engine, report or Worker code changed. The audit's kid-indexed public key ring was
reconsidered on the same day and stays deferred: it is useful only with a second key, and the
key rotation waits on the founder (5 October 2026 ruling, `AGENTS.md`, Open today).

### 12.52 An uploaded pending `.ots` is upgraded at its commitment, and the page may reach its calendar (21 December 2026)

The founder uploaded the small (272-byte, pending) receipt of seal `VO-880FA81F9129` on
`verify.html` and was told "still pending and the OpenTimestamps calendars could not be reached
from this device", while opentimestamps.org upgraded the same receipt to Bitcoin block 980996.
Two defects, both in the page, neither in the seal:

- **The page could not reach the calendar.** The receipt's pending attestation names
  `https://alice.btc.calendar.opentimestamps.org` (the `a.pool` aggregator hands submissions to
  it), but `verify.html`'s `connect-src` listed only the pool aggregators, so the browser
  blocked every request and the page fell into its "offline" branch. `connect-src` now also
  lists the four public calendars (`alice`/`bob.btc.calendar.opentimestamps.org`,
  `finney.calendar.eternitywall.com`, `btc.calendar.catallaxy.com`).
- **It asked about the wrong message.** A calendar receipt's pending attestation sits after the
  calendar's own operations (nonce append, sha256, merkle joins); the calendar files the
  upgraded proof under the commitment reached there. `fetchUpgraded` asked about the bare file
  digest and spliced the answer directly after it. `VoOts.upgradeReceipt` (in `ots-proof.js`,
  re-spliced into `seal-document.html`) replays the receipt's operations, asks each pending
  attestation's own calendar for its commitment, and grafts the answer after that attestation,
  as the reference clients do. Replayed on the founder's two receipts with the calendar's answer
  taken from the opentimestamps.org file, the result is byte-identical to that file. The
  two-explorer chain check (`fetchChainConfirmation`) is unchanged and still decides
  "confirmed".

Not changed: the automatic anchor check when a sealed PDF is loaded still asks the pool
aggregators about the delivered-file digest (it has no receipt to replay); whether that path can
ever return an upgraded proof was not checked here and stays open. Pinned in
`tests/ots-upgrade-receipt.test.mjs` (synthetic receipt, no matter data).
