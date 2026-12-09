# Copilot Instructions — Verum Omnis Engine (B9 recommendation mode + gates)

These directives govern all engine work in this repository. They were written after the 7 Dec 2026 ritzadvocat run (148 pp, engine 5.7.4-web, rule package 1.1.0) and the Sourcery/Codex review of PR #395. Follow them in addition to AGENTS.md.

## 0. You never merge, never deploy

Your work ends at a pull request. Never merge a pull request, never enable auto-merge, never mark
a draft ready for review, never approve your own change, never push to `main`, and never ask
another automated reviewer to do any of those things on your behalf. The merge to `main` **is** the
deploy of verumglobal.foundation, so that click belongs to the founder alone (founder ruling,
8 December 2026). If a change is complete and green, say so in the pull request and stop there.
The same rule is stated in `AGENTS.md` under "How a change ships".

## 1. B9 taxonomy discipline

- Every recommendation must use a type from the fixed CT01-CT61 taxonomy, and the type's definition must match the rationale. If nothing fits, emit CT43 (Document Internal Conflict) or a typed indicator — never an invented hybrid label (no `INCONSISTENT_STATEMENT`, no `CT14_INCONSISTENT_ADDRESS`).
- Address conflicts are always CT36. Never reuse CT14/CT17/CT18/CT23/CT26 for categories their definitions do not cover (CT14 = Entity Status Contradiction, CT17 = Account Number Invalidity, CT18 = Bank Detail Mismatch, CT23 = Signature Mismatch, CT26 = Format Anomaly).
- A recommendation whose type definition requires two statements must cite BOTH anchors (Source A and Source B, each with page number), mirroring the B1 output format in Constitution v8 §2.2. A single quote with an implied counterpart is an observation, not a recommendation: mark it `anchored: false, unanchoredObservation: true`.
- Severity caps for keyword-adjacent matches:
  - Casing/orthographic variants of the same entity name: severity never above 1.
  - Standard signoffs ("Yours faithfully", "Regards") are not findings at all.
  - The record author's own rhetorical questions in their correspondence are first-party narrative, never counterparty contradictions.

## 2. OCR-garble guard

Before quoting, screen each quote through an OCR-confidence check. If the quote contains character-salad patterns (mixed alphanumerics inside words such as `ATW/SC/IZ`, stray slashes or backslashes) or comes from a page flagged `capture-ocr`, the recommendation must either (a) verify the quoted characters against the page image, or (b) carry `ocrVerified: false` and be capped at severity 2. Never quote the garbled rendering as if it were the document's text.

## 3. Second-anchor resolution (feature work)

When a recommendation detects a likely contradiction but has only one anchor, run a bounded corpus search for the polar opposite claim (date shifts of +/-1 year, negation of the key verb, address variants, alternate name spellings) within +/-5 pages and across the whole sealed bundle. If found, attach it as Source B. If not found, emit as an observation with `secondAnchorMissing: true`. Reference cases from the 7 Dec 2026 run: Somalia travel history (p. 26), summons service date (p. 68), payment ultimatum (p. 69).

## 4. Sequence-aware contradiction suppression

Administrative chains (application -> exemption -> appeal -> grant; e.g., a DAFF s. 81 exemption letter followed by the Minister's s. 80 appeal decision in the same direction) are progressive steps, not "different outcomes". Suppress contradiction recommendations where the two documents are same-direction steps in one statutory process (identifiable by statute sections cited and the party's continued success). Emit at most an observation noting the sequence.

## 5. Provenance carry-through (from the Sourcery/Codex review of PR #395)

- Copy `res.formatRetry` into the section result and preserve it in report provenance.
- Preserve and sum the actual model attempt count without clamping each section to 2.
- Record `fr.model` immediately after the retry call returns, before checking whether its response parses.
- Surface `failureSummary` in every renderer (buildHumanReport, aiBlock, seal-document.html), not just the worker response.
- Apply verified-quote masking in the client-side language gate and scrubNarrative so the worker exemption survives render time (K2 finding).
- Verify quotes within individual corpus spans, not across joined corpus parts (joined-text forgery finding).
- Extend verified-quote masking to the short all-caps line path.
- Tests: assert failureSummary names the fired gate and its count; assert worker-log records contain only approved metadata fields (check ALL fixture text absent, not three literals).

## 6. Verification-first behavior

Never state a recommendation rationale as an established fact. Every rationale line must be phrased "candidate X for human review", per the CT47-CT61 indicator style already used in the signed rule package.
