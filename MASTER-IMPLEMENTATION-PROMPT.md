# Verum Omnis — Master Implementation Prompt, Version 2 (founder ruling 23)

The founder's master implementation prompt, version 2 (21 December 2026), recorded verbatim as
founder ruling 23 (`AGENTS.md`). It applies to the website, the Android app, the Fraud Firewall,
the forensic reports and every coding assistant working on Verum Omnis. It replaces version 1 of
the same day (the "core design rule"), whose point 2 said that a sealed copy "can never be
changed afterwards". Version 2 §2 says instead that any later alteration produces a different
fingerprint and fails verification. That wording is accurate, and it agrees with `CLAUDE.md`
non-negotiable 8.

`*.md` files are excluded from the served site (`.assetsignore`), so this file is repository
material, not a public page.

Two sections follow the text:

- **Where this repository stands**: one line per clause, saying what the website does today and
  what it does not.
- **Conflicts disclosed**: the older rules that this prompt conflicts with. It directs that each
  conflict be disclosed, not that legacy documents be silently rewritten.

Do not treat a clause marked *Not yet* or *Partly* as shipped.

---

## The founder's text

```
VERUM OMNIS — MASTER IMPLEMENTATION PROMPT
Liam Highcock — 21 December 2026
Version 2 — Findings, Communications and Evidence Anchoring

Applies to the website, Android app, Fraud Firewall, forensic reports
and every coding assistant working on Verum Omnis.

THE MISSION

Verum Omnis helps ordinary people preserve their evidence, organise it
and communicate their story clearly enough for investigators, lawyers
and courts to understand, investigate and act upon.

Verum Omnis does not have to win the case. Its purpose is to make the
evidence accessible enough for justice to be considered.

THE PRINCIPLE

THE AI IS THE FILTER. THE ENGINE IS THE CHECKER.
IDENTIFIABLE HUMANS REVIEW. THE COURT DECIDES.

1. HUMANS SUPPLY THE EVIDENCE

Evidence includes, without limitation:
- emails and email attachments;
- contracts, leases, MOUs and annexures;
- affidavits and sworn statements;
- WhatsApp, SMS and other chat exports;
- letters and correspondence;
- invoices, receipts, bank records and financial schedules;
- court papers and judgments;
- licences, CIPC records and regulatory records;
- photographs, scans, audio, video and other originals.

Verum Omnis does not originate the evidence or decide whether its
contents are true.

2. THE ENGINE PRESERVES AND SEALS

Preserve the original bytes and record the genuine Verum seal and
cryptographic fingerprints.

SEALED MEANS FIXED IN EVIDENCE.

A seal fixes the exact document in the forensic record—every statement,
name, date, amount and page. Subsequent alteration produces a different
fingerprint and fails verification against the sealed original.

If somebody seals a false statement, they seal that statement into the
evidence. The seal preserves exactly what was submitted so it can be
compared, challenged and judged.

The existence of a sealed statement is a documentary fact. Its legal
significance is for the Court.

Fingerprint roles:
- SHA-512 identifies the original file as uploaded;
- SHA-256 identifies the exact delivered sealed PDF and is used for
  its OpenTimestamps proof.

QR codes and watermarks make the seal visible and usable. They are not
substitutes for fingerprint and proof verification.

Never claim Bitcoin/OpenTimestamps anchoring unless it actually
happened. Keep submission, pending attestation and confirmed blockchain
inclusion distinct. Never invent seal IDs: use the genuine seal or
state UNSEALED.

3. THE AI READS THE CONSTITUTION FIRST

The AI reads the authenticated Constitution before reading evidence.
It then reads the whole authenticated sealed bundle under the Fifth
Edition hybrid protocol.

Do not alter sealed Constitution v8.0, VO-9A4F3C5E825C. Changes require
an append-only successor, never retrospective editing.

Record the governing Constitution version and hash for each subsystem
and resulting artifact. Legacy seals must remain verifiable.

Apply Liam's explicit Fifth Edition clarification: no keyword lists,
vocabulary policing or deterministic semantic gates deciding what
counts as a contradiction. Disclose any conflict with legacy documents
rather than silently rewriting the sealed instrument.

4. A FINDING DOES NOT REQUIRE A CONTRADICTION

A finding is any material, source-anchored fact or statement located in
the sealed bundle.

A single statement can be a finding. It does not need a second document
or an opposing statement.

Examples include:
- what a person said, admitted, denied, promised or requested;
- who sent or received a communication;
- when a message was sent;
- what a contract clause provides;
- what amount was charged, paid, withheld or claimed;
- what licence, role or relationship a document records;
- what procedural step occurred;
- what chronology the documents establish;
- what a person failed to answer, where omission itself is material;
- what remains uncertain or requires investigation.

Contradictions are a separate category in which two or more anchored
statements cannot comfortably stand together or directly conflict.

Do not discard a material statement merely because it contradicts
nothing.

5. ANCHOR EVERY FINDING TO ITS ORIGIN

Every finding must identify:
- the person or entity as identified in the source;
- the exact statement or documentary content;
- the originating sealed document;
- the sealed page number;
- the relevant timestamp, message, paragraph or clause where available;
- its classification: [D], [I] or [E].

Use:
[D] DOCUMENTARY — directly stated or recorded in the source.
[I] INFERENCE — an interpretation drawn from documentary facts.
[E] EXTRACTION/INTEGRITY OBSERVATION — OCR, metadata, missing-page,
scan, hash or file-condition information.

Keep these labels visible.

Do not turn an account name into an assumed real-world identity. Say
"the account identified as X" unless identity is otherwise established.

For emails, preserve where available:
sender, recipients, subject, timestamp, message ID, thread, attachments
and sealed page.

For WhatsApp and chats, preserve where available:
participant name or number as exported, message timestamp, message
order or ID, original export filename, sealed page and message/line
anchor. Record edited or deleted-message indicators exactly as exported.

For contracts, preserve:
parties, clause, schedule or annexure, page and execution status.

For affidavits, preserve:
deponent, paragraph, page and commissioning details. The affidavit
records what the deponent swore; it does not automatically establish
that the underlying assertion was true.

6. THE AI ACTS AS A PARALEGAL

The AI:
- reads, organises, compares and explains the sealed material;
- extracts material findings even when no contradiction exists;
- identifies duplicates, repeated reports and noise;
- may omit repetition from the narrative, but records every omission
  and reason in an auditable coverage ledger;
- builds chronologies, evidence schedules, financial reconciliations
  and contradiction matrices;
- writes a clear, guided narrative that walks the reader through the
  evidence;
- distinguishes statements, inference, extraction observations,
  allegations and uncertainty;
- states direct documentary facts plainly;
- never declares anyone guilty, determines fraud or issues a verdict.

Do not pre-filter or deduplicate the bundle before AI coverage has been
accounted for. No document, attachment, message, page, comparison,
rejection or extraction gap may disappear silently.

7. THE ENGINE CHECKS THE AI

The engine does not invent findings or decide what counts as a
contradiction.

It deterministically verifies that every submitted quotation, page,
speaker, account, name, date, amount and other source-bound factual
assertion exists in the authenticated sealed bundle at its recorded
location.

A single-source finding requires one valid source anchor and a context
check.

A contradiction finding requires the applicable anchors for every side
and a two-sided antithesis using bounded authenticated context.

Anything that cannot be located:
- is excluded from released documentary findings;
- is individually retained under "Not found, rejected, or not read in
  the sealed bundle";
- retains its proposed text, location, rejection stage and reason.

Never rewrite a verified quotation. Publish the exact source text.

The AI cannot authenticate its own evidence, grant itself structural
proof or verify its own legal references. If independent structural
inspection did not run, disclose STRUCTURAL INSPECTION UNAVAILABLE.

8. LARGE BUNDLES AND COMPLETE COVERAGE

Use durable comparison scheduling, progress accounting and recovery.

Interrupted work must leave explicit outstanding items. Never report
that the whole bundle or every comparison was examined when processing
was incomplete.

Every omission, duplicate exclusion, unread page and failed comparison
must remain auditable.

9. LEGAL REFERENCES AND JURISDICTION

Anchor each applicable legal reference to the relevant finding.
Legal references require identifiable human verification against an
authoritative source.

GPS at upload records an upload-location observation; it does not
conclusively determine governing law. Automatic local-law mapping
requires a permitted location or explicitly confirmed venue. Without
either, do not tie the report to local laws.

10. THE ENGINE SEALS THE REPORT

Record:
- governing Constitution versions and hashes;
- every source document and page-text hash;
- the bundle's genuine seal and corpus hash;
- the model and processing location that actually ran;
- extraction coverage, exclusions, rejections and failed checks;
- the independently exportable human-review history;
- the report's genuine seal and hash; and
- "fact check: all N submitted factual statements located in the
  sealed bundle", where N counts only statements actually checked.

Use:

DOCUMENTED FINDINGS — PRESENCE IN SEALED BUNDLE VERIFIED.

The report remains preliminary. The submission gate stays closed until
the required identifiable human or legal review is complete.

11. MODEL AND PROCESSING INTEGRITY

Every model-load path must authenticate the exact approved artifact.
Filename-based or unverified side-loading is prohibited.

LFM3 is the technical default where its licence is accepted.
MiniCPM5 is the explicitly selectable Apache-2.0 alternative.
Below 4 GB physical RAM, disclose deterministic-only operation.

Never use cloud AI silently. Identify the model and processing location.
Never send evidence off-device without disclosure.

12. FREE ACCESS IS CONSTITUTIONAL

Private citizens worldwide: free permanently.
SAPS and INTERPOL: free permanently.
All national and regional police forces: free permanently.
All law-enforcement and investigative bodies globally: free permanently.

No document-sealing fees, subscriptions or usage fees for those users.
Institutional commercial use follows the constitutional revenue rules.
Justice is not paywalled.

DO NOT:
- require a contradiction before recognising a finding;
- silently drop evidence, messages, attachments or failures;
- add semantic contradiction gates or vocabulary policing;
- allow unsealed evidence into constitutional AI processing;
- allow unverified models into forensic processing;
- fabricate findings, seals, timestamps, citations or reviews;
- claim court filing means judicial endorsement;
- declare fraud, guilt, liability or any verdict;
- add features that obscure the central mission.

IN ONE LINE

The AI reads and writes; the engine verifies and seals; identifiable
humans review; the Court decides.

THE MEASURE OF SUCCESS

People receive the files, understand the evidence, investigate and act.
Every material statement remains traceable to its person, source and
page. That is what Verum Omnis is for.
```

---

## Where this repository stands (21 December 2026)

This map covers the website, the forensic engine and the Worker in this repository. The Android
app (`Liamhigh/1verum`) and the Fraud Firewall (`Liamhigh/firebase`) keep their own records.

Status values:

- **Shipped**: true of the deployed site, or true once PR #453 merges.
- **Partly**: some of the clause holds; the rest is described.
- **Not yet**: the site does not do it.
- **Not this repository**: the clause belongs to another surface.

| Clause | Status | What is true here |
|---|---|---|
| 1. Humans supply the evidence | Shipped | The visitor uploads the file. The engine originates nothing; every finding quotes the uploaded text. |
| 2. Seal: original bytes, Verum seal, SHA-512 | Shipped | The seal record carries the SHA-512 of the original file and the VO seal ID. |
| 2. SHA-256 for the OpenTimestamps proof | Shipped | `ots-proof.js` stamps a SHA-256 digest (`file_hash_op 0x08`). |
| 2. OpenTimestamps states kept distinct; no invented seal IDs | Shipped | The review prints NOT PERFORMED, SUBMITTED or ANCHORED. A missing seal prints as "not recorded". |
| 2. What the seal fixes | Shipped (PR #453) | Section 0 of the review states it in the founder's words. |
| 3. The AI reads the Constitution first | Partly | The narrator's prompt opens with the Constitution, but with the compacted v6.1 directives (`VO_CONSTITUTION_V6`), not the v8.0 text. The review discloses this in Section 0 (PR #453). |
| 3. The AI reads the whole sealed bundle | Partly (ruling 24) | The AI reading takes every readable page in windows, up to 48 windows (about 1.1 million characters) and a time budget, and the review names any page it did not reach. The narrator, a separate call, is sent up to about 196,000 characters of page-tagged text (`MAX_HUMAN_RECORD`). On the 451-page Greensky bundle that was 9 pages. The review says how many pages were sent. |
| 3. Do not alter Constitution v8.0 | Shipped | `tests/constitution-lock.test.mjs` locks the site copies. |
| 3. Record the governing Constitution version and hash | Partly | The review records the v8.0 and v6.1 seals and hashes (PR #453), and the findings JSON carries a `constitution` block. Other artifacts are not checked here. |
| 3. No keyword lists, vocabulary policing or semantic gates deciding contradictions | Partly (ruling 24); conflict disclosed below | The AI now raises contradictions and the engine confirms the passages. The engine's detectors still run and print apart, and the language gates police vocabulary. |
| 4. A finding does not require a contradiction | Partly (PR #453) | In the review, a verbatim passage located at its page is a [D] documented statement. Only an entry with no located passage is [I]. Since ruling 24 the AI extracts single statements itself, and each prints only once the engine has located it. |
| 5. Exact statement, sealed page, [D]/[I]/[E] labels | Shipped (PR #453) | Each [D] entry prints the exact passage, its PDF page and the source seal. The engine's reading of a statement prints apart from it, marked [I]. |
| 5. Person or entity, originating document within a compilation, email and chat metadata, affidavit details | Not yet | The review names compilation pages ("PDF N"), not the original exhibit. It does not print the speaker, sender, recipients, message ID, timestamp or the paragraph sworn. |
| 5. "The account identified as X" | Shipped (PR #453) | Stated in Section 1, the reading convention. |
| 6. Duplicates recorded, not silently dropped | Shipped (PR #453) | A finding that quotes the same pair of passages is listed in Appendix A, with the entry it repeats. |
| 6. No pre-filtering before AI coverage is accounted for | Not yet | The page picks which pages to send to the narrator. It discloses the count but keeps no per-page ledger of what was left out and why. |
| 7. The engine checks quotations and pages | Shipped | The Worker's anchor gate checks the narrator's citations. The review locates every register quotation in the sealed page text. |
| 7. The engine checks speaker, account, name, date and amount | Partly | A date, amount or number in an `[AI]` sentence that the sealed text does not contain deletes the sentence (ruling 19). In the AI reading (ruling 24) a speaker is confirmed only where the page labels the passage with the name, and otherwise prints as not confirmed or is left off, and a reading with a figure the page does not carry is withheld. In narrative prose, names, speakers and accounts are not checked. |
| 7. "Not found, rejected, or not read" ledger | Partly (PR #453) | Section 7 now carries that title. It keeps each quotation that was not located (with its proposed text, the stage and the closest match), each rejected contradiction reading with its rule, and the unread pages. Narrative sentences the gates removed are counted, not kept with their text. |
| 7. Never rewrite a verified quotation | Partly | Quotations print verbatim. A long one is shortened with an ellipsis at 360 characters, and Section 1 says so. |
| 7. STRUCTURAL INSPECTION UNAVAILABLE | Not yet | The review does not yet print it. The revision-chain scanner is designed, not shipped (`ENHANCEMENT-PLAN.md`). |
| 8. Durable scheduling, progress and recovery for large bundles | Not yet | The analysis runs in one browser session. Unread pages and the narrator's coverage are disclosed; interrupted work is not resumed. |
| 9. Legal references need identifiable human verification | Partly | Appendix C is UNCHECKED unless the law lanes ran. The law lanes are models, not an identifiable human. |
| 9. GPS observes the upload location; it does not by itself fix the law | Partly | When the visitor shares GPS, it fixes the home jurisdiction (a permitted location). The engine also reads jurisdiction from the entered field, the findings and the parties' text. Under §9, anything but the entered field would need a confirmed venue. |
| 10. Constitution, bundle seal, corpus hash, model and processing location in the report | Shipped (PR #453) | Section 0 and Appendix F of the review. |
| 10. Every page-text hash | Not yet | No per-page text hash is recorded. |
| 10. Exportable human-review history | Not yet | Independence prints PENDING. No review history is kept. |
| 10. "fact check: all N submitted factual statements located" | Shipped (PR #453) | Printed in Section 0, the certification gate and on the cover. N counts each verbatim quotation an engine finding or an AI-raised candidate put forward. When some fail, it prints "L of N" and Section 7 lists the rest. |
| 10. DOCUMENTED FINDINGS — PRESENCE IN SEALED BUNDLE VERIFIED | Shipped (PR #453) | Section 6's title. "Verified" is said of presence only, never of a finding (ruling 17). |
| 10. Preliminary; submission gate closed | Shipped | Independence PENDING; final submission gate CLOSED. |
| 11. Model authentication, LFM3, MiniCPM5, the 4 GB rule | Not this repository | Android app. |
| 11. Never use cloud AI silently; name the model and processing location | Shipped (PR #453) | The review names the model and where it ran (for example, Cloudflare Workers AI called by the Verum Omnis server), and how many sealed-bundle pages were sent to it. |
| 12. Free access | Shipped | The site charges citizens and law enforcement nothing. Constitution v8.0 principles 9 and 10, and §7.3. |

---

## Conflicts disclosed

The prompt directs that conflicts with legacy documents be disclosed, not that the sealed
instrument be silently rewritten. These are the conflicts in this repository. Conflict 1 was
answered by founder ruling 24; each of the others needs a founder decision before code changes.

1. **The engine decides what counts as a contradiction.**
   - Founder ruling 3 (14 August 2026) holds that the 62 contradiction types across the
     64-entry detector registry are the Nine-Brain architecture.
   - Ruling 16 has a wrong finding fixed by a detector guard.
   - §7 of this prompt says the engine does not invent findings or decide what counts as a
     contradiction: the AI proposes and the engine checks.
   - On 21 December the detectors proposed and the AI explained. Reversing that rebuilds the analysis
     pipeline.
   - **Answered on 23 December 2026 (founder ruling 24, `AGENTS.md`):** the AI is the
     contradiction engine and the forensic engine confirms. The review now works that way
     (`ENGINE.md` §13.9). Whether the detectors, which still run and print apart, are retired
     is open: rulings 3 and 16 stand until the founder says otherwise.

2. **Vocabulary gates.** `CLAUDE.md` non-negotiable 3 forbids loosening the §15.2 language
   gate, the court-language ban, PD2 anchoring, the four-pillars gate and the seal guard. §3 of
   this prompt directs no keyword lists or vocabulary policing. Its DO NOT list forbids *adding*
   semantic contradiction gates or vocabulary policing.
   - Nothing was removed in PR #453, and nothing new of the kind was added.
   - Removing the existing gates is open with the founder. Today they are what stops AI prose
     declaring fraud in a sealed report, which this prompt also forbids.

3. **The Constitution the narrator reads.** §3 has the AI read the authenticated Constitution
   first. The narrator is given the compacted v6.1 directives, the engine's operating
   instrument, not the v8.0 text. The review now says so.

4. **Ruling 22's register rule.** Ruling 22 (earlier the same day) admitted only two-passage
   contradictions to [D]. This prompt's §4 supersedes it. Ruling 23 records the change, and the
   test locks in `tests/preliminary-review.test.mjs` now pin the new rule.
