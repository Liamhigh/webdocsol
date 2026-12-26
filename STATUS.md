# Current status

Reconciled 14 December 2026 against production source and test registries. This is the
current-state entry point; source remains authoritative if it changes. Dated plans, reviews and
build records describe their own baselines, not current live state.

## Production and gates

- Site package `1.2.5`; engine `5.7.6-web`; report builder `1.3.1`; production Findings JSON
  `1.15.0`; sealing standard `VO-DSS-1.2`.
- Taxonomy CT01–CT62; 64 registered detector entries: 47 numeric prefixes, 46 unsuffixed entries
  and 18 suffixed entries. The main run-list has 62 entries; D37 runs separately and D10A
  remains registered but inactive. Serial patterns: 17.
- Node: 100 production/baseline suites and 5 separately gated development suites. Browser:
  51 Playwright tests across Chromium, Firefox and WebKit. See [`tests/README.md`](./tests/README.md).
- The `analysis_extensions` proposal remains unapproved and does not authorise a further
  Findings JSON schema change.

## Roadmap and evidence

Founder-merged #431 added public-asset exposure controls; #433 removed Safari-incompatible regex
lookbehinds and added a static guard; #435 isolated per-endpoint AI limiters and made production
fail closed. On the exact head of #435, `npm run check`, 82 production suites, five development
suites, 33 browser tests and `git diff --check` passed. After the founder merge on 14 December
2026 the live home page and `/api/v1/site/health` were healthy. These are dated observations,
not a guarantee of current live availability.

Next code investigation: **#412**, reproduce the Seal Certificate byte-check concern before
attempting a fix. Later work includes consolidating #350/#393/#402, generated `build:page`, and
separately gated or founder-decision enhancement work. Older open issues have not all been
revalidated; an open issue alone does not establish priority.

[`ENHANCEMENT-PLAN.md`](./ENHANCEMENT-PLAN.md) records enhancement status and
[`ENHANCEMENT-IMPLEMENTATION-PLAN.md`](./ENHANCEMENT-IMPLEMENTATION-PLAN.md) preserves the
reviewed historical design. [`AGENTS.md`](./AGENTS.md) retains operational guidance, founder
decisions and dated history; its older open-item list must not be assumed resolved or current
without evidence.

Only the founder marks a PR ready and merges it. Merge to `main` deploys the live site; an agent
must not merge or deploy.
