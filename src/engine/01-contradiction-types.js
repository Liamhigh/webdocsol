// ===================== 62 CONTRADICTION TYPES =====================
// Organized by forensic category. Each type has a detector function,
// severity weight, and evidentiary classification.

var CONTRADICTION_TYPES = {
  // === CATEGORY 1: STATEMENTAL CONTRADICTIONS (1-8) ===
  // Direct conflicts between statements, claims, or assertions

  CT01_DIRECT_STATEMENT: {
    id: 'CT01', name: 'Direct Statement Contradiction',
    desc: 'Two statements in the document directly oppose each other',
    severity: 5, category: 'STATEMENTAL', scope: ['self', 'pair'],
    example: '"Payment was made on 15 March" vs "No payment was ever made"'
  },
  CT02_NUMERICAL_DISCREPANCY: {
    id: 'CT02', name: 'Numerical Discrepancy',
    desc: 'Numbers, amounts, or quantities do not match across the document',
    severity: 4, category: 'STATEMENTAL', scope: ['self', 'pair'],
    example: 'Invoice total R50,000 but supporting docs show R45,000'
  },
  CT03_DATE_INCONSISTENCY: {
    id: 'CT03', name: 'Date Inconsistency',
    desc: 'Dates, timestamps, or chronological references conflict',
    severity: 5, category: 'STATEMENTAL', scope: ['self', 'pair'],
    example: 'Contract dated 2024-01-15 references an event from 2024-03-20'
  },
  CT04_TEMPORAL_SEQUENCE_BREAK: {
    id: 'CT04', name: 'Temporal Sequence Break',
    desc: 'Events are described in an impossible chronological order',
    severity: 4, category: 'STATEMENTAL', scope: ['self'],
    example: 'Document claims discovery happened before the incident occurred'
  },
  CT05_CAUSAL_IMPOSSIBILITY: {
    id: 'CT05', name: 'Causal Impossibility',
    desc: 'A claimed cause could not have produced the stated effect',
    severity: 3, category: 'STATEMENTAL', scope: ['self'],
    example: 'Email claims response was sent before the original was received'
  },
  CT06_LOGICAL_IMPOSSIBILITY: {
    id: 'CT06', name: 'Logical Impossibility',
    desc: 'The document asserts something that is logically impossible',
    severity: 5, category: 'STATEMENTAL', scope: ['self'],
    example: 'Entity claims to be both registered and deregistered simultaneously'
  },
  CT07_SCOPE_CREEP: {
    id: 'CT07', name: 'Scope Creep Indicator',
    desc: 'Document scope expands beyond original stated boundaries',
    severity: 2, category: 'STATEMENTAL', scope: ['pair'],
    example: 'Quote for kitchen renovation includes pool construction'
  },
  CT08_TERM_DEFINITION_CONFLICT: {
    id: 'CT08', name: 'Term Definition Contradiction',
    desc: 'Key terms are defined differently in different sections',
    severity: 3, category: 'STATEMENTAL', scope: ['self'],
    example: '"Net profit" defined one way in section 2, another in section 8'
  },

  // === CATEGORY 2: IDENTITY CONTRADICTIONS (9-14) ===
  // Conflicts involving people, entities, roles, or identities

  CT09_IDENTITY_CONTRADICTION: {
    id: 'CT09', name: 'Identity Contradiction',
    desc: 'The same person/entity is described with conflicting attributes',
    severity: 5, category: 'IDENTITY', scope: ['self', 'pair'],
    example: 'Director listed as John Smith (ID 760101) and John Smit (ID 850202)'
  },
  CT10_ROLE_CONTRADICTION: {
    id: 'CT10', name: 'Role Contradiction',
    desc: 'Person acts in a capacity they do not hold',
    severity: 4, category: 'IDENTITY', scope: ['self', 'pair'],
    example: 'Person signs as "Managing Director" but company records show different MD'
  },
  CT11_AUTHORITY_CONTRADICTION: {
    id: 'CT11', name: 'Authority Contradiction',
    desc: 'Action taken exceeds stated authority or delegation',
    severity: 5, category: 'IDENTITY', scope: ['self', 'pair'],
    example: 'Junior employee approves R5 million expenditure without authorization'
  },
  CT12_NAME_SPELLING_VARIATION: {
    id: 'CT12', name: 'Name Spelling Variation',
    desc: 'Same entity/person spelled differently across document',
    severity: 2, category: 'IDENTITY', scope: ['self', 'pair'],
    example: '"Johannes van der Merwe" vs "Johannes van der Merve"'
  },
  CT13_TITLE_INCONSISTENCY: {
    id: 'CT13', name: 'Title Inconsistency',
    desc: 'Professional titles, ranks, or designations do not match',
    severity: 2, category: 'IDENTITY', scope: ['self', 'pair'],
    example: 'Signatory titled "Dr" in one section, "Mr" in another'
  },
  CT14_ENTITY_STATUS_CONFLICT: {
    id: 'CT14', name: 'Entity Status Contradiction',
    desc: 'Organization claimed status does not match reality',
    severity: 5, category: 'IDENTITY', scope: ['self', 'pair'],
    example: 'Company claims "registered and active" but CIPC shows deregistered'
  },

  // === CATEGORY 3: FINANCIAL CONTRADICTIONS (15-22) ===
  // Monetary, accounting, and financial inconsistencies

  CT15_AMOUNT_DISCREPANCY: {
    id: 'CT15', name: 'Amount Discrepancy',
    desc: 'Financial amounts do not reconcile across the document',
    severity: 5, category: 'FINANCIAL', scope: ['self', 'pair'],
    example: 'Subtotal R100,000 + VAT R15,000 = Total R120,000 (should be R115,000)'
  },
  CT16_CURRENCY_MISMATCH: {
    id: 'CT16', name: 'Currency Mismatch',
    desc: 'Currency conversions or references are inconsistent',
    severity: 4, category: 'FINANCIAL', scope: ['self', 'pair'],
    example: 'Contract in USD but invoice in ZAR without conversion rate'
  },
  CT17_ACCOUNT_NUMBER_INVALID: {
    id: 'CT17', name: 'Account Number Invalidity',
    desc: 'Bank account numbers fail validation or are inconsistent',
    severity: 5, category: 'FINANCIAL', scope: ['self'],
    example: 'Bank account number changes between pages of same document'
  },
  CT18_BANK_DETAIL_MISMATCH: {
    id: 'CT18', name: 'Bank Detail Mismatch',
    desc: 'Banking details conflict with known or stated information',
    severity: 5, category: 'FINANCIAL', scope: ['pair'],
    example: 'Payment instruction to Bank A but company normally uses Bank B'
  },
  CT19_VAT_NUMBER_INVALID: {
    id: 'CT19', name: 'VAT Number Invalid',
    desc: 'VAT number is not in the valid South African form or is inconsistent',
    severity: 4, category: 'FINANCIAL', scope: ['self'],
    example: 'a stated VAT number is not a 10-digit number beginning with 4'
  },
  CT20_REGISTRATION_NUMBER_FAKE: {
    id: 'CT20', name: 'Registration Number Fake',
    desc: 'Company or entity registration number is invalid or fabricated',
    severity: 5, category: 'FINANCIAL', scope: ['self'],
    example: 'CIPC registration number does not match entity name'
  },
  CT21_QUOTATION_MISMATCH: {
    id: 'CT21', name: 'Quotation Mismatch',
    desc: 'Quoted terms, prices, or conditions differ from final document',
    severity: 3, category: 'FINANCIAL', scope: ['pair'],
    example: 'Quote states 30-day payment but invoice demands immediate payment'
  },
  CT22_FINANCIAL_CALCULATION_ERROR: {
    id: 'CT22', name: 'Financial Calculation Error',
    desc: 'Mathematical calculations in financial sections are incorrect',
    severity: 4, category: 'FINANCIAL', scope: ['self'],
    example: 'VAT calculated at 20% when standard rate is 15%'
  },

  // === CATEGORY 4: DOCUMENT INTEGRITY CONTRADICTIONS (23-30) ===
  // Physical and digital document manipulation indicators

  CT23_SIGNATURE_MISMATCH: {
    id: 'CT23', name: 'Signature Mismatch',
    desc: 'Signature does not match known specimen or appears forged',
    severity: 5, category: 'INTEGRITY', scope: ['self'],
    example: 'Signature on page 1 visibly different from signature on page 5'
  },
  CT24_METADATA_CONTRADICTION: {
    id: 'CT24', name: 'Metadata Contradiction',
    desc: 'PDF metadata conflicts with document content or claims',
    severity: 4, category: 'INTEGRITY', scope: ['self'],
    example: 'Document claims created 2024-01-01 but metadata shows 2024-06-15'
  },
  CT25_FONT_INCONSISTENCY: {
    id: 'CT25', name: 'Font Inconsistency',
    desc: 'Different fonts used where consistency is expected',
    severity: 3, category: 'INTEGRITY', scope: ['self'],
    example: 'Body text uses Arial on some pages, Times New Roman on others'
  },
  CT26_FORMAT_ANOMALY: {
    id: 'CT26', name: 'Format Anomaly',
    desc: 'Document formatting shows signs of editing or manipulation',
    severity: 3, category: 'INTEGRITY', scope: ['self'],
    example: 'Margins, headers, or page numbering change mid-document'
  },
  CT27_LAYOUT_MANIPULATION: {
    id: 'CT27', name: 'Layout Manipulation',
    desc: 'Page layout shows content was added, removed, or rearranged',
    severity: 4, category: 'INTEGRITY', scope: ['self'],
    example: 'Page 3 has different header/footer suggesting inserted page'
  },
  CT28_IMAGE_INTEGRITY_FAILURE: {
    id: 'CT28', name: 'Image Integrity Failure',
    desc: 'Embedded images show signs of manipulation or replacement',
    severity: 4, category: 'INTEGRITY', scope: ['self'],
    example: 'Logo image has different compression than surrounding content'
  },
  CT29_TIMESTAMP_MANIPULATION: {
    id: 'CT29', name: 'Timestamp Manipulation',
    desc: 'Document timestamps are inconsistent or impossible',
    severity: 5, category: 'INTEGRITY', scope: ['self'],
    example: 'Document modification time precedes creation time'
  },
  CT30_VERSION_CONTROL_ANOMALY: {
    id: 'CT30', name: 'Version Control Anomaly',
    desc: 'Document version tracking is inconsistent or absent',
    severity: 2, category: 'INTEGRITY', scope: ['self', 'pair'],
    example: 'Page footer says "Version 3" but header says "Version 1"'
  },

  // === CATEGORY 5: CROSS-REFERENCE CONTRADICTIONS (31-35) ===
  // Failures in internal and external document references

  CT31_CROSS_REFERENCE_FAILURE: {
    id: 'CT31', name: 'Cross-Reference Failure',
    desc: 'Referenced sections, clauses, or documents do not exist or conflict',
    severity: 3, category: 'CROSS_REF', scope: ['self', 'pair'],
    example: '"See Appendix A" but no Appendix A exists in document'
  },
  CT32_SOURCE_ATTRIBUTION_FAILURE: {
    id: 'CT32', name: 'Source Attribution Failure',
    desc: 'Cited sources cannot be verified or do not support claims',
    severity: 4, category: 'CROSS_REF', scope: ['self', 'pair'],
    example: 'Cites "Case 123/2024" but court records show no such case'
  },
  CT33_LEGAL_REFERENCE_INVALID: {
    id: 'CT33', name: 'Legal Reference Invalid',
    desc: 'Referenced legislation, cases, or regulations are incorrect',
    severity: 4, category: 'CROSS_REF', scope: ['self'],
    example: 'References "Section 42 of the Companies Act" but Act has no Section 42'
  },
  CT34_PRECEDENT_VIOLATION: {
    id: 'CT34', name: 'Precedent Violation',
    desc: 'Document contradicts established legal or procedural precedent',
    severity: 3, category: 'CROSS_REF', scope: ['conditional'],
    example: 'Court order format deviates from standard High Court requirements'
  },
  CT35_PROCEDURE_BREACH: {
    id: 'CT35', name: 'Procedure Breach',
    desc: 'Required procedural steps were skipped or incorrectly followed',
    severity: 4, category: 'CROSS_REF', scope: ['conditional'],
    example: 'Contract signed without required witness signatures'
  },

  // === CATEGORY 6: CONTACT & LOCATION CONTRADICTIONS (36-38) ===
  // Physical address, contact details, and jurisdictional issues

  CT36_ADDRESS_CONTRADICTION: {
    id: 'CT36', name: 'Address Contradiction',
    desc: 'Physical addresses are inconsistent or non-existent',
    severity: 3, category: 'CONTACT', scope: ['self', 'pair'],
    example: 'Registered address on page 1 differs from address on page 10'
  },
  CT37_CONTACT_DETAIL_MISMATCH: {
    id: 'CT37', name: 'Contact Detail Mismatch',
    desc: 'Phone numbers, emails, or other contacts are inconsistent',
    severity: 2, category: 'CONTACT', scope: ['self', 'pair'],
    example: 'Email domain changes from @company.co.za to @company-gmail.com'
  },
  CT38_JURISDICTIONAL_IMPOSSIBILITY: {
    id: 'CT38', name: 'Jurisdictional Impossibility',
    desc: 'Legal jurisdiction claims are impossible or contradictory',
    severity: 4, category: 'CONTACT', scope: ['conditional'],
    example: 'South African court order claims jurisdiction over Dubai entity'
  },

  // === CATEGORY 7: EVIDENCE & WITNESS CONTRADICTIONS (39-41) ===
  // Issues with evidence handling and witness statements

  CT39_CHAIN_OF_CUSTODY_BREAK: {
    id: 'CT39', name: 'Chain of Custody Break',
    desc: 'Evidence handling chain has gaps or inconsistencies',
    severity: 5, category: 'EVIDENCE', scope: ['pair'],
    example: 'Evidence receipt shows transfer to Person A but next record shows Person B'
  },
  CT40_WITNESS_STATEMENT_CONFLICT: {
    id: 'CT40', name: 'Witness Statement Conflict',
    desc: 'Witness accounts contradict each other or physical evidence',
    severity: 4, category: 'EVIDENCE', scope: ['pair'],
    example: 'Two witness statements describe mutually exclusive events'
  },
  CT41_EVIDENCE_TAMPERING_INDICATOR: {
    id: 'CT41', name: 'Evidence Tampering Indicator',
    desc: 'Evidence shows signs of alteration, substitution, or manipulation',
    severity: 5, category: 'EVIDENCE', scope: ['self'],
    example: 'Page numbers are non-sequential suggesting page removal'
  },

  // === CATEGORY 8: DIGITAL FORENSIC CONTRADICTIONS (42-43) ===
  // Digital artifacts and technical inconsistencies

  CT42_DIGITAL_FOOTPRINT_MISMATCH: {
    id: 'CT42', name: 'Digital Footprint Mismatch',
    desc: 'Digital traces (hashes, creation tools) conflict with claims',
    severity: 4, category: 'DIGITAL', scope: ['pair'],
    example: 'Document claims scanned original but metadata shows created in Word'
  },
  CT43_DOCUMENT_INTERNAL_CONFLICT: {
    id: 'CT43', name: 'Document Internal Conflict',
    desc: 'Catch-all: any other internal contradiction not covered above',
    severity: 3, category: 'DIGITAL', scope: ['self'],
    example: 'Multiple anomalies detected that suggest systematic document fraud'
  },

  // === CATEGORY 9: FRANCHISE / LEASE CONTRADICTIONS (44-45) ===
  // Conditional-right and asset-value contradictions surfaced by the AllFuels
  // case, where the lease agreement had to be read against the ownership record.

  CT44_CONDITIONAL_CLAUSE_MISINVOKED: {
    id: 'CT44', name: 'Conditional Clause Misinvoked (Lessee/Owner Trap)',
    desc: 'A termination or expiry rests on a clause conditioned on the party being the lessee (not the owner) under a head lease, but the record shows that party had become the owner of the premises — the triggering event never occurred; whether the termination is void is for the court.',
    severity: 5, category: 'FRANCHISE_LEASE', scope: ['conditional'],
    example: 'Franchise deemed "expired by effluxion" under cl. 3.2.3 (lessee-only), but the franchisor had purchased the site and was the registered owner.'
  },
  CT45_ASSET_VALUE_DENIAL: {
    id: 'CT45', name: 'Asset Value Recognised Then Denied (Goodwill)',
    desc: 'Goodwill or value of the business is recognised or quantified in one document but denied or said to have no compensable value in another — a forfeiture or clawback is itself an admission that the asset exists.',
    severity: 5, category: 'FRANCHISE_LEASE', scope: ['self', 'pair'],
    example: 'The clawback table quantifies the Value of the Business, yet a later submission argues "goodwill has no compensable value".'
  },

  // === CATEGORY 10: ROLE / CAPACITY CONTRADICTION (46) ===
  // An actor asserts one capacity but the record shows conduct that capacity
  // cannot hold — surfaced by the Ritz/Moolla matter, where a corporate capacity
  // was claimed while money moved through a personal account.
  CT46_ROLE_CAPACITY_CONFLICT: {
    id: 'CT46', name: 'Role / Capacity Contradiction',
    desc: 'An actor asserts they act in a corporate or restricted capacity (e.g. on behalf of a company, or a role barred from certain dealings) but the same record shows conduct inconsistent with that capacity — money routed to a personal account, or a briefing accepted that the stated capacity prohibits.',
    severity: 4, category: 'IDENTITY', scope: ['self', 'pair'],
    example: 'A party states they act "on behalf of X (Pty) Ltd" yet directs payment to their personal trust account; or states they "may not accept briefs from the public" yet accepted one.'
  },

  // === CATEGORY 11: CONDUCT INDICATORS (47) ===
  // Coercion is conduct, not a contradiction — the contradiction detectors
  // are silent on it. CT47 surfaces the passages where threat, ultimatum or
  // pressure language appears, as indicators for human review; it never
  // determines that coercion occurred (a legal conclusion, for the court).
  CT47_COERCIVE_CONDUCT: {
    id: 'CT47', name: 'Coercive Conduct Indicators',
    desc: 'Passages carrying threat, ultimatum or pressure language (consequences for refusal, supply or access cut off, lockout, "under protest/under duress" accounts) — indicators for human review, not a determination that coercion occurred.',
    severity: 3, category: 'BEHAVIOUR', scope: ['self', 'pair'],
    example: '"Should you fail to sign the addendum, we will have no option but to stop all fuel deliveries."'
  },

  // Gaslighting is conduct, not a contradiction: a party denies a documented
  // reality or attacks the other's recollection of it. CT48 surfaces the
  // passages as indicators for human review; it never determines that
  // gaslighting occurred (a psychological conclusion, not the engine's).
  CT48_REALITY_DENIAL: {
    id: 'CT48', name: 'Gaslighting / Reality-Denial Indicators',
    desc: 'Passages denying a documented event or record, or attacking the other party\'s recollection ("that never happened", "we have no record of", "your recollection is wrong", "fabrication") — indicators for human review, not a determination of gaslighting.',
    severity: 3, category: 'BEHAVIOUR', scope: ['pair'],
    example: '"No such agreement was ever concluded; your recollection of events is simply wrong."'
  },

  // DARVO — Deny, Attack, Reverse Victim and Offender: a party accused of
  // wrongdoing responds by attacking the complainant and casting itself as
  // the victim. CT49 surfaces the passages as indicators for human review;
  // it never determines intent (for the court).
  CT49_BLAME_REVERSAL: {
    id: 'CT49', name: 'Blame-Reversal / DARVO Indicators',
    desc: 'Passages where a party, facing a claim, attacks the claimant or casts itself as the injured party ("we are the injured party", "if anyone has been defrauded", "your harassment of our staff", "vexatious", threats of defamation or counterclaim) — indicators for human review, not a determination of intent.',
    severity: 3, category: 'BEHAVIOUR', scope: ['pair'],
    example: '"Your client\'s harassment of our staff leaves us no option; if anyone has been defrauded here, it is us."'
  },

  // The signed-rule learning loop's behavioural entry point: a curated
  // behavioral_markers rule (keyword set) the package teaches the engine
  // between releases. CT50 is the generic label; a rule may name a more
  // specific behavioural type via `produces` (CT47/CT48/CT49).
  CT50_SIGNED_BEHAVIOURAL_MARKER: {
    id: 'CT50', name: 'Behavioural Pattern Indicator (Signed Rule)',
    desc: 'A behavioural keyword set from the signed rule package matched the record — an indicator for human review, not a determination.',
    severity: 3, category: 'BEHAVIOUR', scope: ['pair'],
    example: 'A curated marker {stonewalling: "we are unable to comment", "your query is noted", "in due course"} matches two or more of its keywords on one page.'
  },

  // === BATCH 5 (defamation-record patterns, case 2026-179949, Oct 2026) ===

  CT51_BILLING_AFTER_CLAIMED_END: {
    id: 'CT51', name: 'Billing After Claimed End',
    desc: 'A charge is raised for a period after the record says the relationship ended',
    severity: 4, category: 'STATEMENTAL', scope: ['pair'],
    example: 'Lease pleaded to have ended 31 July, yet an invoice charges rent for October'
  },
  CT52_UNEVIDENCED_AUTHORITY_CLAIM: {
    id: 'CT52', name: 'Unevidenced Authority Claim',
    desc: 'Authority to depose or litigate is claimed but no supporting instrument appears anywhere in the record',
    severity: 3, category: 'IDENTITY', scope: ['self'],
    example: '"I am duly authorised to depose" with no resolution cited or annexed anywhere in the filing'
  },
  CT53_BLANK_EXECUTION_BLOCK: {
    id: 'CT53', name: 'Blank Execution Block',
    desc: 'An instrument the record treats as operative carries unsigned signature blocks',
    severity: 3, category: 'INTEGRITY', scope: ['self'],
    example: 'Tripartite agreement with all three "SIGNED at ___" blocks blank while payment moved under it'
  },
  CT54_UNREADABLE_PAGE: {
    id: 'CT54', name: 'Unreadable Page',
    desc: 'Pages carry no machine-readable text and so went unchecked — a limit of the examination, not a defect found',
    severity: 2, category: 'INTEGRITY', scope: ['self'],
    example: 'Pages 340-360 are image-only scans inside an otherwise text-bearing bundle'
  },
  CT55_COORDINATED_DRAFTING_INDICATOR: {
    id: 'CT55', name: 'Coordinated Drafting Indicator',
    desc: 'Near-identical texts under different closing blocks — an indicator for human review, never a determination of collusion',
    severity: 3, category: 'EVIDENCE', scope: ['pair'],
    example: 'Two firms\u2019 letters two days apart are word-for-word identical bar the letterhead and signature'
  },
  // CT56 is RETAINED in the taxonomy (old sealed runs cite it) but no longer
  // dispatched: v6.1 §1 merges it into CT61 (horns-of-dilemma), implemented by
  // D63. CT56 and CT61 never both run.
  CT56_S12B_LICENCE_PREDICATE_CONFLICT: {
    id: 'CT56', name: 'Section 12B Predicate Conflict Indicator',
    desc: 'A party staffs the s 12B statutory arbitration track while asserting the counterparty’s licence is terminated/expired/inoperative — s 12B exists between licensed participants; an indicator for legal review, never a determination',
    severity: 3, category: 'EVIDENCE', scope: ['conditional'],
    example: 'Same letter nominates three arbitrators "strictly in compliance with section 12B" and asserts the retailer’s licence "has terminated and/or expired"'
  },
  CT57_FACTIVE_COMMITMENT_DENIAL: {
    id: 'CT57', name: 'Factive Commitment vs Denial Indicator',
    desc: 'A factive verb (confirmed/admitted/acknowledged/certified/declared) commits the author to the truth of a proposition which the record elsewhere denies — an indicator for legal review, never a determination',
    severity: 3, category: 'EVIDENCE', scope: ['self', 'pair'],
    example: 'p.3 "the Controller confirmed that the account held cleared funds" vs p.9 "the account never held sufficient funds"'
  },
  CT58_FRAME_POLARITY_CONFLICT: {
    id: 'CT58', name: 'Same-Statement Polarity Conflict',
    desc: 'Two statements share an identical frame of six or more content words and differ only in polarity (a negation particle or an antonym pole) — an indicator for legal review, never a determination',
    severity: 4, category: 'EVIDENCE', scope: ['self', 'pair'],
    example: '"the defendant is liable for the loss" vs "the defendant is not liable for the loss"'
  },
  // Batch 7a (engine instrument v6.1 §1): the conduct detectors. A pleading's
  // word against the record's own dated conduct (CT59), a benefit taken while
  // its burden is denied (CT60), and a statutory mechanism invoked across the
  // death of its own predicate (CT61).
  CT59_CONDUCT_VS_PLEADING: {
    id: 'CT59', name: 'Conduct vs Pleading Contradiction',
    desc: 'The record pleads that a performance never happened (no rental paid, no agreement existed, nothing owing) while the record’s own sealed conduct ledger — dated invoices, receipts, payments — records that performance sustained (six or more dated events, or a span of 24 months or more): the assertion and the conduct cannot both stand',
    severity: 4, category: 'STATEMENTAL', scope: ['pair'],
    example: 'p.4 "no rental was ever paid for the premises" vs the ledger: 14 dated rental invoices and payments, March 2023 to March 2026 (pp. 87-214)'
  },
  CT60_BENEFIT_BURDEN_ASYMMETRY: {
    id: 'CT60', name: 'Benefit Taken / Burden Denied Indicator',
    desc: 'A party accepts a benefit under an instrument (occupies the premises, retains the deposit, trades under the licence) while denying the burden of the same instrument (the rental, the agreement’s binding force) — approbate and reprobate, named as candidate law only: an indicator for legal review, never a determination',
    severity: 3, category: 'FRANCHISE_LEASE', scope: ['pair'],
    example: 'Occupies and trades from the premises under the lease (p. 12) while denying any obligation to pay rental under that lease (p. 40)'
  },
  // CT62 -- common control. A measurement, not an allegation: one natural
  // person is named in a representative or signing capacity for two different
  // legal entities that the record presents as separate parties. A group
  // director signing for two subsidiaries produces the same measurement, so
  // the finding states what was measured and leaves the inference to the
  // reader. Never "sham", never "veil", never "fraud": those are verdicts.
  CT62_COMMON_CONTROL: {
    id: 'CT62', name: 'Common Control Indicator',
    desc: 'One natural person is named in a representative or signing capacity for two different legal entities that the record presents as separate parties',
    severity: 3, category: 'IDENTITY', scope: ['pair'],
    example: 'Signed for Alpha Trading (Pty) Ltd as director (p. 12) and for Beta Holdings (Pty) Ltd as director (p. 40)'
  },
  CT61_HORNS_OF_DILEMMA: {
    id: 'CT61', name: 'Horns-of-Dilemma Indicator',
    desc: 'A statutory mechanism operates only while a relationship exists; the record invokes the mechanism while asserting the relationship is dead — if the relationship lives the assertion fails, if it is dead the mechanism has no subject: either horn is adverse to the party advancing both. An indicator for legal review, never a determination',
    severity: 3, category: 'EVIDENCE', scope: ['conditional'],
    example: 'The letter nominates arbitrators "strictly in compliance with section 12B" (a track between licensed participants) and asserts the retailer’s licence "has terminated and/or expired" (subsumes CT56)'
  }
};

