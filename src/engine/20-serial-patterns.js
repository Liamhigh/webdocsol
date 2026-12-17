// ===================== 17 SERIAL PATTERNS =====================
// Multi-step fraud schemes that unfold across a document or document set.
// Each pattern is a sequence of stages that, when detected together,
// indicate a sophisticated fraud operation.

var SERIAL_PATTERNS = {

  SP01_ADVANCE_FEE_FRAUD: {
    name: 'Advance Fee Fraud (419 Scam)',
    stages: [
      { indicator: 'Unsolicited contact', keywords: ['dear beneficiary','dear friend','confidential proposal'] },
      { indicator: 'Large sum promised', keywords: ['million dollars','inheritance','unclaimed funds','compensation'] },
      { indicator: 'Upfront fee requested', keywords: ['processing fee','transfer fee','legal fee','release fee'] },
      { indicator: 'Urgency pressure', keywords: ['urgent','time sensitive','act now','expires'] },
      { indicator: 'Secrecy demanded', keywords: ['confidential','do not disclose','keep secret','private matter'] }
    ],
    severity: 5, category: 'FINANCIAL_FRAUD'
  },

  SP02_GHOST_EMPLOYEE_SCHEME: {
    name: 'Ghost Employee Scheme',
    stages: [
      { indicator: 'Fictitious staff', keywords: ['ghost employee','fictitious employee','phantom worker'] },
      { indicator: 'Payroll manipulation', keywords: ['payroll','salary','wages','direct deposit'] },
      { indicator: 'Identity fabrication', keywords: ['id number','bank account','fake identity'] },
      { indicator: 'Supervisor collusion', keywords: ['approved by','authorized by','manager sign off'] }
    ],
    severity: 5, category: 'PAYROLL_FRAUD'
  },

  SP03_SHELL_COMPANY_FRAUD: {
    name: 'Shell Company Fraud',
    stages: [
      { indicator: 'New entity creation', keywords: ['new company','new registration','recently formed'] },
      { indicator: 'No physical presence', keywords: ['virtual office','mailing address','no premises'] },
      { indicator: 'Round-trip invoicing', keywords: ['invoice','payment','supplier','vendor'] },
      { indicator: 'Beneficial owner hidden', keywords: ['nominee director','trust arrangement','beneficial owner'] }
    ],
    severity: 5, category: 'CORPORATE_FRAUD'
  },

  SP04_INVOICE_FRAUD: {
    name: 'Invoice Fraud',
    stages: [
      { indicator: 'Duplicate invoice', keywords: ['duplicate invoice','copy invoice','reissued'] },
      { indicator: 'Altered details', keywords: ['amended','corrected','revised','updated'] },
      { indicator: 'Bank detail change', keywords: ['new bank details','updated banking','account change'] },
      { indicator: 'Pressure to pay', keywords: ['urgent payment','overdue','final demand','immediate'] }
    ],
    severity: 4, category: 'FINANCIAL_FRAUD'
  },

  SP05_VAT_CAROUSEL: {
    name: 'VAT Carousel Fraud',
    stages: [
      { indicator: 'Cross-border trade', keywords: ['import','export','cross-border','eu member'] },
      { indicator: 'Missing trader', keywords: ['missing trader','disappeared','cannot locate'] },
      { indicator: 'Circular transactions', keywords: ['supplier','customer','broker','agent'] },
      { indicator: 'VAT reclaim', keywords: ['vat refund','input tax','zero-rated','export vat'] }
    ],
    severity: 5, category: 'TAX_FRAUD'
  },

  SP06_DOCUMENT_FORGERY_CHAIN: {
    name: 'Document Forgery Chain',
    stages: [
      { indicator: 'Template acquisition', keywords: ['template','original document','scanned copy'] },
      { indicator: 'Content manipulation', keywords: ['edited','modified','changed','updated'] },
      { indicator: 'Signature fabrication', keywords: ['scanned signature','pasted','copied signature'] },
      { indicator: 'Metadata cleaning', keywords: ['properties removed','metadata cleared','anonymized'] }
    ],
    severity: 5, category: 'DOCUMENT_FRAUD'
  },

  SP07_IDENTITY_THEFT_CHAIN: {
    name: 'Identity Theft Document Chain',
    stages: [
      { indicator: 'ID document theft', keywords: ['stolen id','lost passport','compromised identity'] },
      { indicator: 'Account takeover', keywords: ['account access','password reset','unauthorized access'] },
      { indicator: 'Fraudulent application', keywords: ['new account','credit application','loan application'] },
      { indicator: 'Financial exploitation', keywords: ['unauthorized transaction','fraudulent withdrawal','false claim'] }
    ],
    severity: 5, category: 'IDENTITY_FRAUD'
  },

  SP08_BRIBERY_SCHEME: {
    name: 'Bribery and Corruption Scheme',
    stages: [
      { indicator: 'Approach', keywords: ['gift','hospitality','facilitation payment','consulting fee'] },
      { indicator: 'Agreement', keywords: ['arrangement','understanding','mutual benefit','quid pro quo'] },
      { indicator: 'Payment', keywords: ['cash','offshore','shell company','third party'] },
      { indicator: 'Action', keywords: ['favorable decision','contract award','exemption','waiver'] }
    ],
    severity: 5, category: 'CORRUPTION'
  },

  SP09_LOAN_FRAUD: {
    name: 'Loan Application Fraud',
    stages: [
      { indicator: 'Income inflation', keywords: ['salary','income','revenue','turnover'] },
      { indicator: 'Asset overstatement', keywords: ['property value','asset','collateral','security'] },
      { indicator: 'Liability concealment', keywords: ['existing loan','debt','obligation','commitment'] },
      { indicator: 'Identity fabrication', keywords: ['employment letter','payslip','bank statement'] }
    ],
    severity: 4, category: 'FINANCIAL_FRAUD'
  },

  SP10_INSURANCE_FRAUD: {
    name: 'Insurance Claim Fraud',
    stages: [
      { indicator: 'Staged event', keywords: ['accident','incident','loss','damage'] },
      { indicator: 'Exaggerated claim', keywords: ['total loss','beyond repair','irreparable'] },
      { indicator: 'False documentation', keywords: ['repair quote','assessment','valuation','medical report'] },
      { indicator: 'Previous claims', keywords: ['prior claim','previous loss','another incident'] }
    ],
    severity: 4, category: 'INSURANCE_FRAUD'
  },

  SP11_TENDER_MANIPULATION: {
    name: 'Tender/RFP Manipulation',
    stages: [
      { indicator: 'Specification rigging', keywords: ['exclusive requirement','unique specification','only supplier'] },
      { indicator: 'Bid collusion', keywords: ['agreed price','coordinated bid','market allocation'] },
      { indicator: 'Evaluation bias', keywords: ['preferred bidder','pre-selected','favored'] },
      { indicator: 'Award irregularity', keywords: ['deviation','waiver','exception','urgent award'] }
    ],
    severity: 5, category: 'PROCUREMENT_FRAUD'
  },

  SP12_MONEY_LAUNDERING: {
    name: 'Money Laundering Documentation',
    stages: [
      { indicator: 'Layering', keywords: ['multiple transfers','intermediary','broker','agent'] },
      { indicator: 'Integration', keywords: ['investment','property purchase','business acquisition'] },
      { indicator: 'Source concealment', keywords: ['consulting fee','commission','referral','introduction'] },
      { indicator: 'Offshore routing', keywords: ['offshore account','tax haven','shell company','trust'] }
    ],
    severity: 5, category: 'MONEY_LAUNDERING'
  },

  SP13_DIGITAL_SIGNATURE_FRAUD: {
    name: 'Digital Signature Forgery',
    stages: [
      { indicator: 'Signature theft', keywords: ['scanned signature','signature file','image of signature'] },
      { indicator: 'Document preparation', keywords: ['template','blank form','pre-filled'] },
      { indicator: 'Signature application', keywords: ['pasted','inserted','placed','applied'] },
      { indicator: 'Distribution', keywords: ['email','fax','scanned copy','pdf'] }
    ],
    severity: 4, category: 'DIGITAL_FRAUD'
  },

  SP14_CONTRACT_FRUAD: {
    name: 'Contract Fraud',
    stages: [
      { indicator: 'Bait terms', keywords: ['introductory rate','special offer','limited period'] },
      { indicator: 'Hidden clauses', keywords: ['fine print','schedule','annex','appendix'] },
      { indicator: 'Unilateral change', keywords: ['reserves the right','may change','at our discretion'] },
      { indicator: 'Enforcement barrier', keywords: ['arbitration','foreign jurisdiction','governing law'] }
    ],
    severity: 3, category: 'CONTRACT_FRAUD'
  },

  SP15_WITNESS_TAMPERING: {
    name: 'Witness Statement Tampering',
    stages: [
      { indicator: 'Statement acquisition', keywords: ['witness statement','affidavit','deposition'] },
      { indicator: 'Content alteration', keywords: ['amended','corrected','clarified','revised'] },
      { indicator: 'Coercion indicators', keywords: ['persuaded','convinced','advised','suggested'] },
      { indicator: 'Submission fraud', keywords: ['signed','certified','true copy','original'] }
    ],
    severity: 5, category: 'EVIDENCE_TAMPERING'
  },

  SP16_PERJURY_CHAIN: {
    name: 'Perjury Documentation Chain',
    stages: [
      { indicator: 'False oath', keywords: ['sworn','affirm','solemnly declare','under oath'] },
      { indicator: 'False statement', keywords: ['i swear','i affirm','to the best of my knowledge'] },
      { indicator: 'Material falsity', keywords: ['specifically','exactly','precisely','definitely'] },
      { indicator: 'Corroboration failure', keywords: ['i recall','i remember','as far as i know'] }
    ],
    severity: 5, category: 'PERJURY'
  },

  SP17_SYSTEMIC_FRAUD: {
    name: 'Systemic Institutional Fraud',
    stages: [
      { indicator: 'Pattern of victims', keywords: ['multiple complaints','class action','group claim'] },
      { indicator: 'Institutional cover-up', keywords: ['internal investigation','confidential settlement','non-disclosure'] },
      { indicator: 'Regulatory evasion', keywords: ['exemption','waiver','special permission','temporary relief'] },
      { indicator: 'Continued operation', keywords: ['ongoing','continues to','still operating','business as usual'] }
    ],
    severity: 5, category: 'SYSTEMIC_FRAUD'
  }
};

// ===================== SERIAL PATTERN DETECTOR =====================

// Serial patterns are multi-stage fraud schemes (e.g. a 419 letter: big sum
// promised -> upfront fee -> urgency -> secrecy). A real scheme has those
// stages TOGETHER in one short document. The old detector joined every page
// into one string and asked whether each stage's keyword appeared ANYWHERE --
// so a 528-page legal bundle "matched" 419 Scam, Money Laundering, Bribery and
// more purely because those common words each occur somewhere across 500 pages.
// That is a false-positive machine that put fabricated fraud-scheme headlines
// on top of the report.
//
// Co-location fix: a pattern is only detected when its stages cluster within a
// sliding window of consecutive pages (WINDOW). A genuine scam email (1-3 pages)
// still matches; scattered vocabulary across a large bundle does not. The
// detected location becomes the real page range of the cluster, not
// "Full document". textBlocks are per-page (see extractPageText); a single
// collapsed block (short doc / OCR fallback) is treated as one window.
var SERIAL_WINDOW_PAGES = 3;

// A stage may only be satisfied by a DISTINCTIVE keyword: a multi-word phrase,
// or one of these strong single words. Generic single words (pdf, signed,
// income, urgent, compensation, confidential, amended, advised, placed,
// template, security, obligation, …) appear innocently all over legal bundles,
// so on their own they matched fraud "stages" and produced scary false labels
// (Digital Signature Forgery on "pdf"; Witness Tampering on "signed"). Those
// words still exist in the pattern definitions but no longer, alone, satisfy a
// stage. All matching is word-boundary (so "signed" ≠ "designed"/"assigned").
var SERIAL_DISTINCTIVE_SINGLE = {
  racketeering: 1, embezzlement: 1, kickback: 1, laundering: 1, forgery: 1,
  ponzi: 1, bribery: 1, affidavit: 1, deposition: 1, perjury: 1, collusion: 1
};
function voSerialStageStrong(kw) {
  return kw.indexOf(' ') !== -1 || SERIAL_DISTINCTIVE_SINGLE[kw] === 1;
}
function voSerialKeywordHit(windowText, kw) {
  var re = new RegExp('\\b' + kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b');
  return re.test(windowText);
}

