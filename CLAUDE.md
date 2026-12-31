# webdocsol — current status first

This repository is the Verum Omnis website, the forensic engine that runs in the visitor's
browser (the reference implementation for every Verum Omnis surface), and the Cloudflare Worker
`webdocsol` that serves the site and the `/api/v1/*` API. The repository is public. The
Worker's static assets are the whole repository (`wrangler.toml` `[assets] directory = "./"`),
so every file that `.assetsignore` does not exclude is published on the site.

Start with **[`STATUS.md`](./STATUS.md)** for the authoritative current status and next
investigation. Then read **[`AGENTS.md`](./AGENTS.md)** for contributor rules, operational context,
founder rulings and dated history. Then, by area:

- The founder's master implementation prompt v2 (ruling 23, 21 December 2026: the AI is the filter,
  the engine is the checker, identifiable humans review, the court decides; a finding does not
  require a contradiction) → `MASTER-IMPLEMENTATION-PROMPT.md`, verbatim, with a clause-by-clause
  map of what this repository does and does not do yet, and the conflicts with older rules
- How the AI and the engine divide the work (ruling 24, 23 December 2026: the AI reads and raises
  contradictions, the engine confirms every passage before it prints) → `ENGINE.md` §13.9
- What the report is for, and the Report and Ledger split (ruling 25, 24 December 2026) → `ENGINE.md` §13.10; the report
  instructions added to it, and the missing-record phrase (ruling 26), and the three points open with the founder → §13.11;
  a sealed document put back in is read, never sealed again (ruling 27) → §13.12; checking and sharing on the
  verify page, the seal page's ZIP, later anchoring → §13.13; a scan on a phone that sleeps, evidence behind an earlier
  report, words drawn in pieces → §13.14; the seal and verify audit → §13.15;
  the QR page for a Google Drive file → §13.16; asking for the password of a locked file → §13.17;
  words the reader lost and pictures it never read → §13.18; long recordings → §13.19;
  anchored by its receipt, and links that open → §13.20; same-page contradictions, and a narrative that
  neither loops nor leaves dates out (ruling 28) → §13.21;
  the case-law citation check, by two AIs that check each other → §13.22;
  a sealed document read behind its seal page → §13.23; the citation check's first real run → §13.24;
  one place for a receipt on the verify page → §13.25; two AIs on every contradiction, missing documents,
  long screenshots → §13.26
- Engine or report code → `ENGINE.md` (the bible; every guard has the evidence bundle that caused it)
- Shipping, routing, static assets, the serving chain → `DEPLOYMENT.md`
- Every file, page and endpoint → `REFERENCE.md`
- Diagnosing a failed seal or a missing narrative → `FORENSIC-DEBUG.md`
- Forensic enhancement work → `ENHANCEMENT-IMPLEMENTATION-PLAN.md` (the complete implementation design) **and** `ENHANCEMENT-PLAN.md` (the living status record); never treat a designed option as shipped without checking both
- Court filings, public-record language and legal-status limits → `LEGAL-VALIDATION.md`; filing or procedural history is not judicial endorsement
- Where this repository sits among the surfaces, and the system's hard constraints → `ARCHITECTURE.md`
- The look of any page → `VERUM_UI_TOKENS.md` (binding) and `DESIGN_LOCK.md`
- The signed rule-package manifest, a contract (6 below) → `worker/rule-format.md`
- The constitutional rules the prompts and gates enforce → `CONSTITUTION-v8.md` (the v8.0
  governance charter; the engine's operating instrument is v6.1, compacted in
  `worker/verum-rules.js` as `VO_CONSTITUTION_V6`) and `VERUM_OMNIS_SYSTEM_PROMPT.md` (how the
  surfaces fit together). Never edit the Constitution: it is a sealed instrument whose site
  copies (`constitution.json`, `constitution.html`) `tests/constitution-lock.test.mjs` locks.
  Never edit the system prompt here without mirroring the change in `Liamhigh/1verum` and
  `Liamhigh/firebase`: it is meant to be identical in all three repositories (today it is not;
  see the historical open-item snapshot in `AGENTS.md`).

Current status and the next investigation: [`STATUS.md`](./STATUS.md). The historical open-item
snapshot in `AGENTS.md` carries the founder's items from `ENGINE.md` §12.14; do not assume
those items resolved or their status revalidated.
What changed last: the last entry of that section's "History, oldest first", and the last
`ENGINE.md` §12 entries (newest last).

Non-negotiables, in one place:

1. `node tests/run-all.js` green and `npm run check` clean before any push. The GitHub test
   workflow runs syntax, Node and browser checks; Workers Builds configuration is dashboard state.
   Run the applicable gates locally as well.
   A test file runs only once it is listed in `tests/run-all.js`. Suite counts: `ENGINE.md` §10.
2. The five forensic scripts (`forensic-engine-page.js`, `forensic-report.js`, `seal-guard.js`,
   `ots-proof.js`, `pdf-encrypt.js`) are inlined into `seal-document.html` between
   `/* VO-INLINE:<file>:START/END */` markers: edit the root source file, then re-splice the
   inline copy (snippet in `ENGINE.md` §9; `tests/inline-scripts.test.mjs` byte-compares them).
   `forensic-engine-page.js` is itself assembled from the parts in `src/engine/` (listed in
   `src/engine/parts.json`): edit the part, run `npm run build:engine`, then re-splice. The
   assembler joins the parts byte for byte and nothing runs at deploy; `npm run check` and
   `tests/engine-parts.test.mjs` fail if the committed file and the parts differ (`ENGINE.md` §12.50).
   The same test compares the page's hand-kept `CTNAME`, `CTCAT`, `CATLAB` and `CATORD` with
   `CT_NAMES`, `CT_CATEGORY`, `CATEGORY_LABEL` and `CATEGORY_ORDER` in `forensic-report.js`:
   change both by hand. The inlined scripts are closures, so page code calls page helpers only.
   `seal-module/` (the portable sealing spec) is not served, and `seal-module/web/` holds older
   page snapshots that do not match the live pages; a change made only there ships nothing.
3. Never loosen a gate to get better prose: the §15.2 language gate (in the Worker and at render
   time), PD2 anchoring, the four-pillars gate, the court-language ban, the seal guard.
   The one sanctioned exception is founder ruling 19 (9 December 2026, `AGENTS.md`, `ENGINE.md`
   §13.6): a sentence that cites no page and no finding is printed **inside the sealed narrative,
   marked `[AI]`**, counted apart, and is never an engine finding; an invented page, `[F#]` or
   figure still deletes it, one printable sentence is a section, and a grounded observation may be
   that only sentence. Nothing else in the gate moved,
   and what the report calls a finding is untouched. Founder ruling 23 (master prompt v2)
   forbids *adding* keyword lists, vocabulary policing or semantic contradiction gates; whether
   the existing gates are removed is open with the founder (`MASTER-IMPLEMENTATION-PROMPT.md`,
   "Conflicts disclosed"), so until the founder rules they stand as written here.
4. Never commit a secret or a real matter's documents. `ADMIN_TOKEN`, `RULE_PRIVATE_KEY` and the
   optional `LLM_API_BASE` / `LLM_API_KEY` / `LLM_MODEL` are set on the Worker in the Cloudflare
   dashboard only.
5. Determinism: the engine never reads the clock or a random source. No `Date.now()`,
   argument-less `new Date()` or `Math.random()` in an analysis path; the analysis instant is
   passed in (`referenceTime`, recorded as `analysis_reference_utc`). No regex lookbehind in new
   code: Safari before 16.4 cannot parse it and the scan dies. PR #433 removed the three older
   lookbehinds and added a static guard (`ENGINE.md` §4.16).
6. `/api/v1/rules/manifest` (with its shape, `worker/rule-format.md`, and the key id
   `vo-master-1`) and `https://verumglobal.foundation/verify.html?h=<first 32 hex of the
   SHA-512>&m=<metadata>` are contracts with the Android app (`Liamhigh/1verum`) and the
   fraud-firewall (`Liamhigh/firebase`); they never move.
7. Merge to `main` is the deploy: Cloudflare Workers Builds builds the merge commit. The Workers
   Builds build of a pull-request branch **also reaches the live site** (proved 24 December 2026,
   `DEPLOYMENT.md`), so push to a branch only what may go live. The check failed on every build, branch and
   merge commit alike, until #209, and has passed on every PR head and merge commit since #210
   (27 September 2026; last checked through the GitHub API on 3 October 2026), so a red check
   is now a real signal. Confirm a deploy with the Workers Builds check on the merge commit and
   with `/api/v1/site/health`. Attempt the health check; if the environment cannot connect, use
   the manually dispatched `live-site-probe` workflow or ask the founder. The Cloudflare connector's
   `webdocsol` `modified_on` is not proof on its own: a branch build moves it too (`AGENTS.md`,
   "How a change ships").
8. Institutional honesty: the H208/25 record supports submission and reliance on a Verum
   Omnis-prepared case file as evidence, but no court has adopted, endorsed, validated,
   recognised or ruled on the merits of Verum Omnis, its engine or its methodology, and no
   separate admissibility or scientific-reliability ruling is established; write it that way
   (`AGENTS.md`, "How the Constitution's standing may be described"). A seal is tamper-evident,
   never immutable, and the VO-SEAL2 check alone cannot show that a copy was not altered and
   re-sealed with its own hash (open with the founder, `ENGINE.md` §12.14 (a)). An
   OpenTimestamps anchor proves the hash existed no later than the confirming Bitcoin block.
   The Constitution's own text is quoted as it stands, never edited.
