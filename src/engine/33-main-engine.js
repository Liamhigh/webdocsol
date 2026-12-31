// ===================== MAIN FORENSIC ENGINE =====================

var VOAnalysisConfig = (typeof globalThis !== 'undefined' && globalThis.VOAnalysisConfig)
  ? globalThis.VOAnalysisConfig
  : (typeof require === 'function' ? require('./analysis-config.js') : null);

async function voCitationInputSha512(pages) {
  var normalized = pages.map(function (page, index) {
    return {
      extraction: { kind: page.extraction.kind },
      page: index + 1,
      text: page.text
    };
  });
  var serialized = JSON.stringify(normalized);
  var bytes = new TextEncoder().encode(serialized);
  var cryptoApi = typeof globalThis !== 'undefined' ? globalThis.crypto : null;
  if (cryptoApi && cryptoApi.subtle) {
    var digest = await cryptoApi.subtle.digest('SHA-512', bytes);
    var cryptoHash = Array.prototype.map.call(new Uint8Array(digest), function (byte) {
      return byte.toString(16).padStart(2, '0');
    }).join('');
    if (/^[0-9a-f]{128}$/.test(cryptoHash) && cryptoHash !== '0'.repeat(128)) return cryptoHash;
  }
  if (typeof require === 'function') {
    var nodeHash = require('crypto').createHash('sha512').update(bytes).digest('hex');
    if (/^[0-9a-f]{128}$/.test(nodeHash) && nodeHash !== '0'.repeat(128)) return nodeHash;
  }
  var contracts = typeof globalThis !== 'undefined' ? globalThis.VOAnalysisContracts : null;
  if (contracts && typeof contracts.sha512Hex === 'function') {
    var contractHash = contracts.sha512Hex(serialized);
    if (/^[0-9a-f]{128}$/.test(contractHash) && contractHash !== '0'.repeat(128)) return contractHash;
  }
  throw new Error('SHA-512 is unavailable for citation module input identity');
}

async function runForensicEngine(pdfBytes, pdfDoc, onProgress, opts) {
  if (!VOAnalysisConfig) throw new Error('analysis-config.js must load before the forensic engine');
  opts = VOAnalysisConfig.withAnalysisDefaults(opts);
  var allFindings = [];

  // Extract text blocks (one per page)
  var textBlocks = [];
  var extractionNote = 'Per-page PDF content-stream decoding with ToUnicode CMaps.';
  var _ocrPages = [], _ocrConfidence = null, _imageOnlyPages = [], _ocrRan = false;
  var _wholeDocumentFallback = false;
  // Phase 1 extraction gaps: what the host could not read, and whether OCR failed.
  var _hostUnreadPages = null, _ocrFailed = false, _ocrFailedReason = null, _ocrFailedPages = [];
  // Pages whose text layer carries text painted over by a dark rectangle.
  var _voCoveredPages = [];
  // Characters a page draws invisibly (text rendering mode 3), by page.
  var _voHiddenChars = {};
  // Pages that draw text in more than one subset of the same font.
  var _voFontSubsetPages = [];
  // Pictures each page draws, and the words OCR read in those on a page of typed text.
  var _voDrawnPictures = {}, _voPictureText = null;
  try {
    var pages = pdfDoc.getPages();
    for (var i = 0; i < pages.length; i++) {
      var texts = await extractPageText(pdfBytes, i, pdfDoc);
      if (texts.voFontSubsets) _voFontSubsetPages.push({ page: i + 1, groups: texts.voFontSubsets });
      if (texts.voHiddenChars) _voHiddenChars[i + 1] = texts.voHiddenChars;
      // A picture with its own invisible text layer has been read already.
      if (texts.voPictures && !(texts.voHiddenChars > 40)) _voDrawnPictures[i + 1] = texts.voPictures;
      if (texts.voCovered) _voCoveredPages.push({ page: i + 1, runs: texts.voCovered.coveredRuns, chars: texts.voCovered.coveredChars });
      textBlocks.push(texts.join(' '));
      // Hand the main thread back periodically. `await` on an already-resolved
      // value only drains microtasks, so without this the browser never
      // repaints during a long scan and the page appears hung.
      if ((i & 7) === 7) {
        if (onProgress) onProgress(i + 1, pages.length);
        await _voYield();
      }
    }
    // OCR rescue hook (optional). A page whose text layer is empty is
    // invisible to every detector -- exactly where scanned exhibits hide.
    // When the hosting page provides window.voOcrRescuePages (on-device
    // tesseract.js, vendored), it may recover text for image-only pages.
    // Runs BEFORE the too-little-text check so a fully scanned document can
    // be rescued rather than falling through to the raw-stream fallback.
    // Inert when absent; a failure is disclosed, never fatal (PD6).
    // Pages with (almost) no text layer of their own; only those the OCR
    // pass then rendered count for the D17 hand-over below.
    var _nativeThin = [];
    for (var nti = 0; nti < textBlocks.length; nti++) if (String(textBlocks[nti] || '').replace(/\s+/g, '').length < 50) _nativeThin.push(nti + 1);
    try {
      var _g = (typeof window !== 'undefined') ? window : (typeof globalThis !== 'undefined' ? globalThis : null);
      if (_g && typeof _g.voOcrRescuePages === 'function' && textBlocks.length > 1) {
        var _ocr = await _g.voOcrRescuePages(pdfBytes, textBlocks, onProgress, { pictures: voEvidencePictures(_voDrawnPictures, textBlocks.length) });
        if (_ocr && Array.isArray(_ocr.textBlocks) && _ocr.textBlocks.length === textBlocks.length) {
          if (!_ocr.picturesOnly) _ocrRan = true;
          textBlocks = _ocr.textBlocks;
          // A thin page the OCR pass rendered: it returned text ("[OCR] …"),
          // or the host names it as rendered with no legible text.
          var _noTextHost = Array.isArray(_ocr.noTextPages) ? _ocr.noTextPages : [];
          for (var nt2 = 0; nt2 < _nativeThin.length; nt2++) {
            var ntp = _nativeThin[nt2];
            if (/^\s*\[OCR\]/.test(String(textBlocks[ntp - 1] || '')) || _noTextHost.indexOf(ntp) !== -1) _imageOnlyPages.push(ntp);
          }
          // The host also renders pages whose native layer carries a little
          // text -- a capture-written layer, mis-read at a high rate -- and
          // finds nothing legible on them. Those pages never entered
          // _nativeThin (they clear the 50-character floor), so the loop above
          // could not see them and WF2 reported 5 unread pages on the
          // Southbridge bundle while the extraction note and the report cover
          // both said 8. The host is the authority on what it rendered.
          for (var nh = 0; nh < _noTextHost.length; nh++) {
            var nnp = parseInt(_noTextHost[nh], 10);
            if (nnp > 0 && _imageOnlyPages.indexOf(nnp) === -1) _imageOnlyPages.push(nnp);
          }
          if (_ocr.note) extractionNote += ' ' + _ocr.note;
          // OCR provenance travels with the result: which pages (1-based)
          // were machine-recovered and, per page, how sure the recogniser was.
          if (Array.isArray(_ocr.ocrPages)) _ocrPages = _ocr.ocrPages.slice();
          // The text itself carries its provenance ("[OCR] "), so the page set
          // never depends on the host's list alone (Combine 06 April 2026: 203
          // pages were OCR-recovered and no finding on them was held).
          for (var opx = 0; opx < textBlocks.length; opx++) if (/^\s*\[OCR\]/.test(String(textBlocks[opx] || '')) && _ocrPages.indexOf(opx + 1) === -1) _ocrPages.push(opx + 1);
          _ocrPages.sort(function (a, b) { return a - b; });
          if (_ocr.pictureText && typeof _ocr.pictureText === 'object') {
            _voPictureText = _ocr.pictureText;
            for (var ptx in _voPictureText) if (textBlocks[ptx - 1] !== undefined && _voPictureText[ptx]) textBlocks[ptx - 1] += VO_PICTURE_MARK + _voPictureText[ptx];
          }
          if (_ocr.ocrConfidence && typeof _ocr.ocrConfidence === 'object') _ocrConfidence = _ocr.ocrConfidence;
          if (_ocr.unreadPages && typeof _ocr.unreadPages === 'object') _hostUnreadPages = _ocr.unreadPages;
        }
      }
    } catch (ocrErr) {
      extractionNote += ' OCR rescue attempted but failed (' + (ocrErr && ocrErr.message ? ocrErr.message : 'unknown') + '); image-only pages remain unread.';
      _ocrFailed = true;
      _ocrFailedReason = (ocrErr && ocrErr.message) ? String(ocrErr.message) : 'unknown';
      _ocrFailedPages = _nativeThin.slice();
    }
    // If per-page extraction yielded almost nothing (image-only PDF or parse
    // failure), disclose it and use the whole-document raw scan instead.
    if (textBlocks.join(' ').replace(/\s+/g, '').length < 20) {
      throw new Error('per-page extraction yielded too little text');
    }
  } catch(e) {
    // Fallback: treat entire document as one block
    _wholeDocumentFallback = true;
    extractionNote = 'FALLBACK: per-page text extraction failed (' + (e && e.message ? e.message : 'unknown error') + '); whole-document raw stream scan used. Page anchors may be degraded.';
    var allTexts = await extractPdfText(pdfBytes);
    textBlocks = [allTexts.join(' ')];
  }

  var _sweepOriginalPages = textBlocks.slice();
  // Capture footer signals before exclusions replace page text.
  // A seal prints its line, or one and the same ID, on page after page. A page that
  // only names the seals of other documents was not sealed by this platform (an
  // unsealed schedule of 30 December 2026 cited nine of them).
  var _voSealLineRe = /VERUM\s+OMNIS\s+SEALED\s+(?:ORIGINAL|DOCUMENT)/i, _voIdPages = {};
  var _voPageIds = textBlocks.map(function (t) {
    var ids = (String(t || '').match(/\bVO-[0-9A-F]{6,}\b/gi) || []).map(function (s) { return s.toUpperCase(); });
    ids = ids.filter(function (s, n) { return ids.indexOf(s) === n; });
    ids.forEach(function (s) { _voIdPages[s] = (_voIdPages[s] || 0) + 1; });
    return ids;
  });
  var _voBrandPages = textBlocks.map(function (t, n) {
    return _voSealLineRe.test(String(t || '')) || _voPageIds[n].some(function (s) { return _voIdPages[s] >= 2 && _voIdPages[s] * 3 >= textBlocks.length; });
  });

  // Cache source document boundaries before any analysis/template page is
  // replaced by a placeholder; the later detectors use this original map.
  var _docSegs = voCacheDocSegs(textBlocks);

  // Template/boilerplate suppression (see voExcludeTemplatePages).
  var _templatePages = [];
  for (var tpi = 0; tpi < textBlocks.length; tpi++) {
    if (textBlocks.length > 1 && VO_TEMPLATE_PAGE_RE.test(String(textBlocks[tpi] || ''))) _templatePages.push(tpi + 1);
  }
  var templateNote = voExcludeTemplatePages(textBlocks);
  if (templateNote) extractionNote += ' ' + templateNote;
  var _secondary = voExcludeSecondaryReportPages(textBlocks, opts.selfAuthoredPages);
  if (_secondary && _secondary.note) extractionNote += ' ' + _secondary.note;
  for (var sdi = 0; sdi < _docSegs.length; sdi++) {
    var segmentHead = String(textBlocks[_docSegs[sdi].start - 1] || '');
    if (VO_REPORT_PLACEHOLDER_HEAD_RE.test(segmentHead)) _docSegs[sdi].title = 'Verum Omnis analysis (set aside from scanning)';
    else if (VO_GENERIC_REPORT_PLACEHOLDER_HEAD_RE.test(segmentHead) ||
        VO_GENERIC_ANALYSIS_PLACEHOLDER_HEAD_RE.test(segmentHead)) _docSegs[sdi].title = 'Prior analysis (set aside from scanning)';
  }
  var _aiCompiledPages = [];
  for (var acp = 0; acp < Math.min(2, textBlocks.length); acp++) {
    if (VO_AI_COMPILED_RE.test(String(textBlocks[acp] || ''))) _aiCompiledPages.push(acp + 1);
  }
  var _aiCompiled = voNoteAiCompiledSummary(textBlocks);
  if (_aiCompiled) extractionNote += ' ' + _aiCompiled;
  var _footer = voExcludeFooterOnlyPages(textBlocks);
  if (_footer.note) extractionNote += ' ' + _footer.note;
  var _furniturePages = [];
  var _furniture = voStripSealFurnitureBlocks(textBlocks, _furniturePages);
  if (_furniture) extractionNote += ' Platform output: this platform\'s own seal footers and evidence-manifest blocks (manifest heading, primary-artifact label and artifact SHA-512 label) were removed before detection. ' +
    _furniturePages.map(function (p) { return 'Platform output excluded from page ' + p + '.'; }).join(' ') +
    ' A platform seal or manifest is not a statement in the record.';
  // Capture-OCR text layers (Brief R, R2): a page whose embedded text was
  // written by a phone/scanner capture pass carries a steady scatter of
  // misread tokens. Mark it exactly as an engine-OCR page — "[OCR] " prefix
  // and the ocrPages registry — so the registration-twin repair, the
  // lookalike-domain text requirement and the OCR severity cap all engage.
  // Runs after the platform-furniture strip so a seal footer's hash is never
  // read as debris. The mark is disclosed; nothing is removed.
  var _captureOcrPages = voDetectCaptureOcrPages(_voPictureText ? textBlocks.map(function (t) { return String(t || '').split(VO_PICTURE_MARK)[0]; }) : textBlocks);
  if (_captureOcrPages.length) {
    for (var cpi = 0; cpi < _captureOcrPages.length; cpi++) {
      var cp = _captureOcrPages[cpi];
      textBlocks[cp - 1] = '[OCR] ' + String(textBlocks[cp - 1] || '');
      if (_ocrPages.indexOf(cp) === -1) _ocrPages.push(cp);
    }
    _ocrPages.sort(function (a, b) { return a - b; });
    var _capList = _captureOcrPages.length > 12 ? _captureOcrPages.slice(0, 12).join(', ') + ', … (' + _captureOcrPages.length + ' in total)' : _captureOcrPages.join(', ');
    extractionNote += ' Capture-OCR text layer: ' + _captureOcrPages.length + ' page(s) (p. ' + _capList + ') carry an embedded text layer with a high misread-token rate (capture-quality OCR written into the file, not this engine\'s rescue). They are treated as OCR-recovered pages: findings resting on them carry reduced weight until the quoted characters are verified against the page image.';
  }
  // Quarantine register: every page whose text is OCR-recovered (this engine's
  // rescue or a capture-quality layer) is listed here so a reviewer can see
  // exactly which pages rest on machine-read text.
  var _ocrQuarantined = _ocrPages.slice();
  var _secondarySegs = voSecondarySegments(_docSegs, textBlocks);
  var _secondaryPages = voSecondaryPages(_docSegs, textBlocks);
  // Markdown-formatted analysis pages (a pasted AI transcript or compiled
  // commentary) are secondary wherever they sit — they need no heading and
  // recur scattered through a bundle (Greensky, 3 October 2026: pp. 5, 63,
  // 143, 272 carried the same AI case summary).
  var _mdPages = voMarkdownAnalysisPages(textBlocks);
  var _secondaryAllPages = _secondaryPages.slice();
  if (_secondary && Array.isArray(_secondary.pages)) for (var exp = 0; exp < _secondary.pages.length; exp++) if (_secondaryAllPages.indexOf(_secondary.pages[exp]) === -1) _secondaryAllPages.push(_secondary.pages[exp]);
  for (var mdp = 0; mdp < _mdPages.length; mdp++) if (_secondaryAllPages.indexOf(_mdPages[mdp]) === -1) _secondaryAllPages.push(_mdPages[mdp]);
  _secondaryAllPages.sort(function (a, b) { return a - b; });
  var _packageExcludedPages = _secondaryAllPages.concat(_templatePages, _footer.pages, _aiCompiledPages);
  var _voEvidenceCount = 0, _voEvidenceBrandCount = 0;
  for (var eb = 0; eb < _voBrandPages.length; eb++) {
    if (_packageExcludedPages.indexOf(eb + 1) !== -1) continue;
    _voEvidenceCount++;
    if (_voBrandPages[eb]) _voEvidenceBrandCount++;
  }
  var _voSelfSealed = textBlocks.length > 1 && _voEvidenceCount > 0 && _voEvidenceBrandCount * 2 > _voEvidenceCount;
  if (_mdPages.length) {
    var _mdList = _mdPages.length > 12 ? _mdPages.slice(0, 12).join(', ') + ', … (' + _mdPages.length + ' in total)' : _mdPages.join(', ');
    extractionNote += ' Markdown-formatted analysis: ' + _mdPages.length + ' page(s) (' + _mdList + ') carry chat-style markdown markup ("**" bold marks) and read as a rendered AI or chat analysis, not the record; their claims are treated as a secondary source and any observation resting only on them is a lead, never a finding.';
  }

  // Phase 2 (B7 legal mapping): the citations module. When the caller enables
  // the flag, the neutral occurrence core (legal-citations.js) runs over the
  // final page texts — after any OCR rescue, so each anchor carries the page's
  // extraction provenance — behind the explicit jurisdiction packs the caller
  // selected (never inferred from IP, device region or locale). Extraction is
  // an observation, never a contradiction: the envelope's findings array is
  // always empty and nothing here feeds the detector pipeline. A module
  // failure is disclosed in its envelope and never stops detection.
  var _citationModule = null;
  if (opts.modules.citations === true) {
    var _LC = null, _LP = null, _LCt = null;
    var _citPages = [];
    for (var cp = 0; cp < textBlocks.length; cp++) {
      _citPages.push({
        text: String(textBlocks[cp] || ''),
        extraction: { kind: !_wholeDocumentFallback && _ocrPages.indexOf(cp + 1) !== -1 ? 'ocr' : 'pdf_text' }
      });
    }
    var _citSpec = {
      module_id: 'legal-citations',
      module_version: '1.0.0',
      implementation_digest: '0'.repeat(128),
      status: 'failed',
      input_sha512: null,
      reference_time: opts.referenceTime || null,
      configuration: { jurisdiction_packs: Array.isArray(opts.jurisdictionPacks) ? opts.jurisdictionPacks.slice() : [] },
      dependencies: [],
      coverage: {
        units_total: textBlocks.length,
        units_processed: 0,
        units_skipped: [],
        units_failed: textBlocks.map(function (_page, index) { return index + 1; })
      }
    };
    try {
      _citSpec.input_sha512 = await voCitationInputSha512(_citPages);
      _LC = (typeof globalThis !== 'undefined' && globalThis.VOLegalCitations)
        ? globalThis.VOLegalCitations
        : (typeof require === 'function' ? require('./legal-citations.js') : null);
      _LP = (typeof globalThis !== 'undefined' && globalThis.VOLegalPacks)
        ? globalThis.VOLegalPacks
        : (typeof require === 'function' ? require('./legal-packs.js') : null);
      _LCt = (typeof globalThis !== 'undefined' && globalThis.VOAnalysisContracts)
        ? globalThis.VOAnalysisContracts
        : (typeof require === 'function' ? require('./analysis-contracts.js') : null);
      if (!_LC || !_LP || !_LCt) throw new Error('legal-citations.js, legal-packs.js and analysis-contracts.js must load before the citations module runs');
      _citSpec.module_version = _LC.MODULE_VERSION;
      _citSpec.input_sha512 = _LCt.sha512Hex(_LCt.stableStringify(_LC.normalizePages(_citPages)));
      if (typeof require === 'function' && !_LP.has('za')) require('./legal-packs/za.js');
      _citationModule = _LC.runCitationModule(_citPages, {
        packs: _LP.resolvePacks(opts.jurisdictionPacks.slice()),
        referenceTime: opts.referenceTime || null
      });
    } catch (_citError) {
      if (!/^[0-9a-f]{128}$/.test(_citSpec.input_sha512) || _citSpec.input_sha512 === '0'.repeat(128)) {
        throw new Error('Citation module input identity could not be established');
      }
      var _citMessage = 'The citations module could not run: ' + String(_citError && _citError.message).slice(0, 200);
      var _citFailure = _LCt
        ? _LCt.createFailure('citation_module_error', _citMessage)
        : { code: 'citation_module_error', message: _citMessage };
      _citationModule = _LCt
        ? _LCt.createFailureEnvelope(_citSpec, _citFailure)
        : Object.freeze({
          module_id: _citSpec.module_id,
          module_version: _citSpec.module_version,
          implementation_digest: _citSpec.implementation_digest,
          status: 'failed',
          input_sha512: _citSpec.input_sha512,
          reference_time: _citSpec.reference_time,
          configuration: Object.freeze({
            jurisdiction_packs: Object.freeze(_citSpec.configuration.jurisdiction_packs.slice())
          }),
          dependencies: Object.freeze([]),
          coverage: Object.freeze({
            units_total: _citSpec.coverage.units_total,
            units_processed: 0,
            units_skipped: Object.freeze([]),
            units_failed: Object.freeze(_citSpec.coverage.units_failed.slice())
          }),
          observations: Object.freeze([]),
          findings: Object.freeze([]),
          warnings: Object.freeze([]),
          failure: Object.freeze(_citFailure)
        });
    }
  }

  var _pdfGraphModule = null;
  if (opts.modules.pdfGraph === true) {
    var _pdfGraph = (typeof globalThis !== 'undefined' && globalThis.VOPdfGraph)
      ? globalThis.VOPdfGraph
      : (typeof require === 'function' ? require('./pdf-graph.js') : null);
    if (!_pdfGraph || typeof _pdfGraph.run !== 'function') {
      throw new Error('pdf-graph.js must load before the active-graph module runs');
    }
    _pdfGraphModule = await _pdfGraph.run(pdfBytes);
  }

  // Batch 7a: the conduct ledger is extracted once over the final page texts
  // (after any OCR rescue) and handed to the detectors that measure pleadings
  // against it (D61). It is sealed with the bundle — it travels inside the
  // findings JSON, SHA-512'd as findingsJsonSha512 — because an unsealed
  // ledger cannot found a finding.
  var _conductLedger = voExtractConductLedger(textBlocks);

  // Run every detector (61 -- keep DETECTOR_COUNT in forensic-report.js in sync)
  var detectors = [
    DETECTORS.D01_DETECT_DIRECT_CONTRADICTION,
    DETECTORS.D02_DETECT_NUMERICAL_DISCREPANCY,
    DETECTORS.D03_DETECT_DATE_INCONSISTENCY,
    DETECTORS.D03B_DETECT_EVENT_DATE_CONFLICT,
    DETECTORS.D03C_DETECT_TERM_ARITHMETIC,
    DETECTORS.D02B_DETECT_INVOICE_IDENTITY_CONFLICT,
    DETECTORS.D02C_DETECT_PAYMENT_PROOF_MISMATCH,
    DETECTORS.D04B_DETECT_DOCUMENT_PREDATES_CONTENT,
    DETECTORS.D01B_DETECT_THEFT_VS_SCAM_CHARACTERISATION,
    DETECTORS.D01C_DETECT_DENIAL_ADMISSION_PAIR,
    DETECTORS.D04C_DETECT_MEETING_REQUEST_REFUSAL_REVERSAL,
    DETECTORS.D06B_DETECT_OWNERSHIP_ATTRIBUTION_CONFLICT,
    DETECTORS.D02D_DETECT_BILLING_AFTER_CLAIMED_END,
    DETECTORS.D01D_DETECT_RELABELLING_PAIR,
    DETECTORS.D07A_DETECT_UNEVIDENCED_AUTHORITY,
    DETECTORS.D07B_DETECT_BLANK_SIGNATURE_BLOCKS,
    DETECTORS.D08A_DETECT_SCAN_ONLY_PAGE,
    DETECTORS.D09A_DETECT_COORDINATION_NEAR_DUP,
    // D10A is retained (exported, directly testable) but no longer runs in
    // the pipeline: v6.1 §1 merges CT56 into CT61 (D63). CT56 and CT61 never
    // both run.
    DETECTORS.D10B_DETECT_FACTIVE_COMMITMENT_DENIAL,
    DETECTORS.D10C_DETECT_FRAME_POLARITY_CONFLICT,
    DETECTORS.D61_DETECT_CONDUCT_VS_PLEADING,
    DETECTORS.D62_DETECT_BENEFIT_BURDEN_ASYMMETRY,
    DETECTORS.D63_DETECT_HORNS_OF_DILEMMA,
    DETECTORS.D04_DETECT_TEMPORAL_IMPOSSIBILITY,
    DETECTORS.D05_DETECT_LOGICAL_IMPOSSIBILITY,
    DETECTORS.D06_DETECT_IDENTITY_CONFLICT,
    DETECTORS.D07_DETECT_ROLE_CONTRADICTION,
    DETECTORS.D08_DETECT_AUTHORITY_EXCEEDED,
    DETECTORS.D09_DETECT_ENTITY_STATUS_FAKE,
    DETECTORS.D11_DETECT_REGISTRATION_FAKE,
    DETECTORS.D12_DETECT_BANK_DETAIL_MISMATCH,
    DETECTORS.D13_DETECT_CALCULATION_ERROR,
    DETECTORS.D14_DETECT_AMOUNT_ROUNDING_ANOMALY,
    DETECTORS.D15_DETECT_METADATA_FRAUD,
    DETECTORS.D16_DETECT_FONT_ANOMALY,
    DETECTORS.D17_DETECT_FORMAT_ANOMALY,
    DETECTORS.D18_DETECT_PAGE_MANIPULATION,
    DETECTORS.D19_DETECT_EVIDENCE_TAMPERING,
    DETECTORS.D20_DETECT_DIGITAL_FOOTPRINT_MISMATCH,
    DETECTORS.D21_DETECT_MISSING_APPENDIX,
    DETECTORS.D22_DETECT_INVALID_LEGAL_REF,
    DETECTORS.D23_DETECT_PROCEDURE_BREACH,
    DETECTORS.D24_DETECT_ADDRESS_CONFLICT,
    DETECTORS.D25_DETECT_CONTACT_MISMATCH,
    DETECTORS.D26_DETECT_JURISDICTIONAL_ISSUE,
    DETECTORS.D27_DETECT_CUSTODY_GAP,
    DETECTORS.D28_DETECT_WITNESS_CONFLICT,
    DETECTORS.D29_DETECT_SCOPE_CREEP,
    DETECTORS.D30_DETECT_TERM_DEFINITION_CONFLICT,
    DETECTORS.D31_DETECT_CAUSAL_IMPOSSIBILITY,
    DETECTORS.D32_DETECT_SIGNATURE_ANOMALY,
    DETECTORS.D33_DETECT_IMAGE_MANIPULATION,
    DETECTORS.D34_DETECT_CURRENCY_FRAUD,
    DETECTORS.D35_DETECT_VERSION_ANOMALY,
    DETECTORS.D36_DETECT_SOURCE_FAILURE,
    DETECTORS.D38_DETECT_CONDITIONAL_CLAUSE_MISINVOKED,
    DETECTORS.D39_DETECT_ASSET_VALUE_DENIAL,
    DETECTORS.D40_DETECT_ROLE_CAPACITY_CONFLICT,
    DETECTORS.D41_DETECT_COERCIVE_CONDUCT,
    DETECTORS.D42_DETECT_REALITY_DENIAL,
    DETECTORS.D43_DETECT_BLAME_REVERSAL,
    DETECTORS.D64_DETECT_COMMON_CONTROL
  ];

  for (var d = 0; d < detectors.length; d++) {
    try {
      var detectorFindings;
      if (detectors[d] === DETECTORS.D15_DETECT_METADATA_FRAUD ||
          detectors[d] === DETECTORS.D20_DETECT_DIGITAL_FOOTPRINT_MISMATCH) {
        detectorFindings = detectors[d](pdfDoc);
      } else if (detectors[d] === DETECTORS.D16_DETECT_FONT_ANOMALY) {
        detectorFindings = detectors[d](textBlocks, pdfDoc);
      } else if (detectors[d] === DETECTORS.D08A_DETECT_SCAN_ONLY_PAGE) {
        // Batch 6: the scan-only detector reconciles with the OCR rescue —
        // a page OCR rendered but could not read is an OCR-attempted limit,
        // not a page that "went unchecked" (WF2 counts it as examined).
        detectorFindings = detectors[d](textBlocks, { ocrRan: _ocrRan, ocrPages: _ocrPages });
      } else if (detectors[d] === DETECTORS.D09A_DETECT_COORDINATION_NEAR_DUP) {
        detectorFindings = detectors[d](textBlocks, { docSegs: _docSegs });
      } else if (detectors[d] === DETECTORS.D61_DETECT_CONDUCT_VS_PLEADING) {
        // Batch 7a: the pleading is measured against the sealed conduct
        // ledger extracted above — never against a re-read of the pages.
        detectorFindings = detectors[d](textBlocks, _conductLedger);
      } else {
        detectorFindings = detectors[d](textBlocks);
      }
      allFindings = allFindings.concat(detectorFindings);
    } catch(e) {
      console.warn('Detector ' + (d+1) + ' failed:', e.message);
    }
  }

  // Route contextOnly output (CT38 multi-jurisdiction note, CT43 breadth note)
  // into the extraction notes: context is disclosed, but it is never scored,
  // never counted in totalFindings, and never rendered as a contradiction.
  // Each note keeps its type and page (structured: result.contextNotes), so
  // the reports print it under its own heading with its page — never as an
  // item "that could not be pinned to a page" (evidence-bundle-4 critique).
  var _voContextNotes = [];
  var _voSplitContext = function (list) {
    var kept = [];
    for (var cn = 0; cn < list.length; cn++) {
      if (list[cn] && list[cn].contextOnly) _voContextNotes.push({ type: list[cn].type || '', location: list[cn].location || '', text: String(list[cn].evidence || '') });
      else kept.push(list[cn]);
    }
    return kept;
  };
  allFindings = _voSplitContext(allFindings);
  // A document dated after the day it was analysed for sealing: recorded as a
  // note, never scored (a letter dated for its delivery day is ordinary).
  var _voFirstPages = [1];
  for (var dsx = 0; dsx < (_docSegs || []).length; dsx++) if (_docSegs[dsx] && _voFirstPages.indexOf(_docSegs[dsx].start) === -1) _voFirstPages.push(_docSegs[dsx].start);
  var _voDatedAfter = voDatedAfterReference(textBlocks, opts && opts.referenceTime, _voFirstPages);
  for (var dan = 0; dan < _voDatedAfter.length; dan++) _voContextNotes.push(_voDatedAfter[dan]);
  var _voCoveredNotes = voCoveredTextNotes(_voCoveredPages);
  for (var cvn = 0; cvn < _voCoveredNotes.length; cvn++) _voContextNotes.push(_voCoveredNotes[cvn]);
  var _voFontSubsetNotes = voFontSubsetNotes(_voFontSubsetPages);
  for (var fsn = 0; fsn < _voFontSubsetNotes.length; fsn++) _voContextNotes.push(_voFontSubsetNotes[fsn]);

  // Run catch-all detector (needs other findings)
  try {
    var catchallFindings = _voSplitContext(DETECTORS.D37_DETECT_INTERNAL_CONFLICT_CATCHALL(textBlocks, allFindings));
    allFindings = allFindings.concat(catchallFindings);
  } catch(e) {}

  // Run serial pattern detection
  try {
    var serialFindings = detectSerialPatterns(textBlocks);
    allFindings = allFindings.concat(serialFindings);
  } catch(e) {}

  // A secondary document (an extract or commentary prepared after the fact)
  // is an account of the record, not the record (see voDemoteSecondarySource).
  // Runs before the signed rule package and the per-type cap, so a lead
  // neither blocks a package rule nor consumes a type's budget, and before
  // the OCR cap, so a lead carries no cap tag. Each lead goes to the engine
  // notes with its page, where both reports print it.
  // A near-empty page that has no text layer of its own is a scanned page
  // OCR could barely read: a reading limit, disclosed with the unread and
  // OCR pages, not a format anomaly of the record (Combine 06 April 2026:
  // p. 664, 30 characters at OCR confidence 39, and p. 676, no legible text,
  // were sealed as CT26 findings, one "for the investigator" to say whether
  // a page was inserted or removed).
  if (_ocrRan && _imageOnlyPages.length) {
    var _io = voImageOnlyCt26ToNotes(allFindings, _imageOnlyPages);
    allFindings = _io.kept;
    for (var ion = 0; ion < _io.notes.length; ion++) _voContextNotes.push(_io.notes[ion]);
  }
  var _sec = voDemoteSecondarySource(allFindings, _secondaryAllPages);
  allFindings = _sec.kept;
  // A finding whose detector names no page ("Same passage", "Full document")
  // is pinned to its page only later (voBackfillPageAnchors), so this pass
  // cannot see it. They are held here and passed through the same rule once
  // they have a page (Combine 06 April 2026, 5 October: a CT01 on a markdown
  // analysis page, p. 192, and a CT45 inside a Verum Omnis analysis, p. 12,
  // were sealed as findings that way).
  var _secPending = [];
  for (var spn = 0; spn < allFindings.length; spn++) if (allFindings[spn] && !voFindingPages(allFindings[spn]).length) _secPending.push(allFindings[spn]);
  // Their pages are found now (the backfill below leaves an anchored finding
  // alone), before the per-type cap, so a late lead takes no slot of its
  // type's budget. A finding whose pages are ALL secondary is a lead; one
  // with a page of the record is re-anchored to its record pages at full
  // weight — a bound-in analysis quoting the record does not weaken the
  // record's own finding (the review of this rule, 5 October 2026).
  if (_secPending.length && _secondaryAllPages.length) {
    voBackfillPageAnchors(_secPending, textBlocks);
    var _lateLeads = [];
    for (var lpi = 0; lpi < _secPending.length; lpi++) {
      var lf0 = _secPending[lpi], lpg = voFindingPages(lf0);
      if (!lpg.length) continue;
      var lprim = lpg.filter(function (pg) { return _secondaryAllPages.indexOf(pg) === -1; });
      if (!lprim.length) { lf0.secondaryLead = true; _lateLeads.push(lf0); continue; }
      if (lprim.length < lpg.length) lf0.location = (lprim.length === 1 ? 'Page ' : 'Pages ') + lprim.join(', ');
    }
    if (_lateLeads.length) {
      allFindings = allFindings.filter(function (f) { return _lateLeads.indexOf(f) === -1; });
      for (var sl2 = 0; sl2 < _lateLeads.length; sl2++) {
        var _ld2 = _lateLeads[sl2];
        _voContextNotes.push({ type: _ld2.type || '', location: _ld2.location || '',
          text: 'Secondary-source lead, not a finding: ' + String(_ld2.evidence || '').replace(/\s+/g, ' ').trim() + ' — verify against the primary record' });
      }
      extractionNote += ' Located later: ' + _lateLeads.length + ' further observation(s) whose page was found after the first pass sit entirely on secondary or analysis pages and are recorded under the engine notes as leads, NOT as findings.';
    }
  }
  if (_sec.leads.length || _sec.capped) {
    for (var sl = 0; sl < _sec.leads.length; sl++) {
      var _ld = _sec.leads[sl];
      _voContextNotes.push({ type: _ld.type || '', location: _ld.location || '',
        text: 'Secondary-source lead, not a finding: ' + String(_ld.evidence || '').replace(/\s*\[secondary source on p\.[^\]]*\]/g, '').replace(/\s*\[OCR page: weight reduced[^\]]*\]/g, '').replace(/\s+/g, ' ').trim() + ' — verify against the primary record' });
    }
    // Say which cue made each document secondary: a party's submission does
    // not describe itself as an extract, and a markdown analysis page carries
    // neither heading (its own note above names its pages).
    var _subOnly = _secondarySegs.length && _secondarySegs.every(function (g) { return g.submission; });
    var _subSome = _secondarySegs.some(function (g) { return g.submission; });
    var _anaOnly = _secondarySegs.length && _secondarySegs.every(function (g) { return g.analysis; });
    var _anaSome = _secondarySegs.some(function (g) { return g.analysis; });
    var _kinds = [];
    if (_secondarySegs.some(function (g) { return !g.submission && !g.analysis; })) _kinds.push('a document that describes itself as an extract, summary or commentary prepared after the fact');
    if (_subSome) _kinds.push(_subOnly ? 'a party\'s submission that cites other sealed records (its characterisations of those records are not the records themselves)' : 'a party\'s submission that cites other sealed records');
    if (_anaSome) _kinds.push('a Verum Omnis analysis (a narrative, report or index written about the record, set aside in part by its masthead or named by its own running title)' + (_anaOnly ? '; an analysis of the record is not the record' : ''));
    var _srcDesc = _secondaryPages.length ? (_secondaryPages.length) + ' page(s) belong to ' + (_kinds.join(', or to ') || 'a secondary document') + voSecondaryWhere(_secondarySegs) : '';
    if (_mdPages.length) _srcDesc += (_srcDesc ? ', and ' : '') + _mdPages.length + ' page(s) carry chat-style markdown analysis markup (listed above)';
    extractionNote += ' Secondary sources: ' + _srcDesc + '; ' +
      (_sec.leads.length ? _sec.leads.length + ' observation(s) sit entirely on those pages and are recorded under the engine notes as leads to verify against the primary record, NOT as findings' : '') +
      (_sec.leads.length && _sec.capped ? '; ' : '') +
      (_sec.capped ? _sec.capped + ' finding(s) with one half on those pages held at reduced weight' : '') + '.';
  }

  // Signed rule package (the engine-update loop; see SIGNED RULE PACKAGES).
  // The hosting page verifies the manifest's signature and hands the compiled
  // package over as globalThis.voRulePackage; the engine applies it
  // additively after every built-in detector has spoken, so a package rule
  // can only add a finding where the engine reported nothing on that page.
  // Inert -- byte-identical results -- when no package was handed over.
  var _rulePkgInfo = null;
  try {
    var _gp = (typeof window !== 'undefined') ? window : (typeof globalThis !== 'undefined' ? globalThis : null);
    var _pkg = _gp && _gp.voRulePackage;
    if (_pkg && typeof _pkg === 'object' && _pkg.version && (Array.isArray(_pkg.pairs) || Array.isArray(_pkg.groups) || Array.isArray(_pkg.markers))) {
      var _pr = voRunPackageRules(_pkg, voPackageEvidenceBlocks(textBlocks, _packageExcludedPages), allFindings);
      allFindings = allFindings.concat(_pr.findings);
      _rulePkgInfo = {
        version: _pkg.version,
        publishedAt: _pkg.publishedAt || null,
        keyId: _pkg.keyId || VO_RULES_PUBLIC_KEY_ID,
        sha512: _pkg.sha512 || null,
        counts: _pkg.counts || null,
        pairRules: _pkg.pairs.length,
        groupRules: Array.isArray(_pkg.groups) ? _pkg.groups.length : 0,
        builtInGroupsSkipped: Array.isArray(_pkg.builtInGroupsSkipped) ? _pkg.builtInGroupsSkipped.length : 0,
        applied: _pr.findings.length,
        withheld: _pr.withheld
      };
      extractionNote += ' Signed rule package v' + _pkg.version + ' (key ' + _rulePkgInfo.keyId +
        (_pkg.sha512 ? ', SHA-512 ' + String(_pkg.sha512).slice(0, 16) + '...' : '') + ') applied additively: ' +
        _pkg.pairs.length + ' phrase-pair rule(s) and ' + (Array.isArray(_pkg.groups) ? _pkg.groups.length : 0) + ' co-occurrence group(s) beyond the built-in detectors, ' + _pr.findings.length +
        ' candidate finding(s) raised, ' + _pr.withheld + ' withheld where a built-in detector had already reported the page' +
        (_rulePkgInfo.builtInGroupsSkipped ? '; ' + _rulePkgInfo.builtInGroupsSkipped + ' package group(s) skipped as this engine\'s own vocabulary' : '') + '.';
    }
  } catch(e) {}

  // Digital forensics on the raw PDF structure (revisions, post-signature
  // saves, active content, XMP vs Info disagreement).
  try {
    // A file most of whose pages carry this platform's branded seal footer
    // has been through this sealer, so its Info dictionary describes the
    // seal pass, not the source document (computed above, before stripping).
    var _dfFindings = voDigitalForensicsScan(pdfBytes, pdfDoc, { sealedByThisPlatform: _voSelfSealed });
    // Disclose any self-seal metadata suppression (Prime Directive 6).
    if (_dfFindings && _dfFindings.voSelfSealNote) _voContextNotes.push({ type: 'SEAL', location: 'PDF metadata', text: String(_dfFindings.voSelfSealNote) });
    if (_dfFindings && _dfFindings.voRevisionNote) _voContextNotes.push({ type: 'CT30', location: 'PDF structure', text: String(_dfFindings.voRevisionNote) });
    allFindings = allFindings.concat(_dfFindings);
  } catch(e) {}

  allFindings = voMergeCoverageFindings(allFindings, textBlocks.length);

  // Drop findings that repeat an earlier one verbatim, and bound how many any
  // single contradiction type may contribute. A detector that misfires
  // otherwise buries the real findings -- D02 alone once produced 739 of 742.
  // Suppression is reported rather than silent: a report that quietly dropped
  // evidence would be worse than a noisy one.
  var MAX_PER_TYPE = 25;
  var deduped = [];
  var seenEvidence = {};
  var countPerType = {};
  var suppressed = {};
  for (var g = 0; g < allFindings.length; g++) {
    var cand = allFindings[g];
    var sig = cand.type + '|' + (cand.evidence || '') + '|' + (cand.location || '');
    if (seenEvidence[sig]) { suppressed[cand.type] = (suppressed[cand.type] || 0) + 1; continue; }
    seenEvidence[sig] = true;
    countPerType[cand.type] = (countPerType[cand.type] || 0) + 1;
    if (countPerType[cand.type] > MAX_PER_TYPE) {
      suppressed[cand.type] = (suppressed[cand.type] || 0) + 1;
      continue;
    }
    deduped.push(cand);
  }
  var suppressedTypes = Object.keys(suppressed);
  if (suppressedTypes.length) {
    var parts = [];
    for (var s = 0; s < suppressedTypes.length; s++) {
      parts.push(suppressedTypes[s] + ': ' + suppressed[suppressedTypes[s]]);
    }
    extractionNote += ' Duplicate/over-cap findings withheld (max ' + MAX_PER_TYPE +
      ' per contradiction type) -- ' + parts.join(', ') + '.';
  }
  allFindings = deduped;

  // Pin findings to a real page where their evidence resolves to exactly one.
  allFindings = voBackfillPageAnchors(allFindings, textBlocks);


  // OCR provenance has a consequence, not just a footnote (annexure EB): a
  // FORMAT check whose every cited page came through OCR is held at Low until
  // a person has read the characters on the page image.
  // An invoice's arithmetic read by OCR at low confidence is a note, not a
  // finding: the recogniser's own per-page confidence is in hand
  // (evidence-bundle-4 critique, item 8b).
  var _withheldOcr = [], _unanchoredGaps = [];
  if (_ocrConfidence && typeof _ocrConfidence === 'object') {
    var _lowConf = [];
    _withheldOcr = [];
    for (var lc = 0; lc < allFindings.length; lc++) {
      var lf = allFindings[lc];
      if (!lf || (lf.type !== 'CT15' && lf.type !== 'CT22') || lf.contextOnly) continue;
      var lps = voFindingPages(lf), lowest = null;
      for (var lp = 0; lp < lps.length; lp++) { var c = _ocrConfidence[lps[lp]]; if (typeof c === 'number' && (lowest === null || c < lowest)) lowest = c; }
      if (lowest !== null && lowest < VO_OCR_FIGURE_MIN_CONFIDENCE) {
        _voContextNotes.push({ type: lf.type, location: lf.location || '', text: 'Figures on ' + (lf.location || 'the cited page') + ' were read by OCR below the engine\'s confidence threshold and are not reported as a finding until a person has read the page image: ' + String(lf.evidence || '').replace(/\s+/g, ' ').slice(0, 200) });
        _lowConf.push(lc);
        _withheldOcr.push({ type: lf.type, location: lf.location || '', pages: lps });
      }
    }
    for (var li = _lowConf.length - 1; li >= 0; li--) allFindings.splice(_lowConf[li], 1);
  }
  var _ocrCap = voCapOcrFormatFindings(allFindings, _ocrPages, _voPictureText, _sweepOriginalPages);
  if (_ocrCap.capped || _ocrCap.held) {
    extractionNote += ' OCR provenance: ' + (_ocrCap.capped ? _ocrCap.capped + ' format-check finding(s) anchored only to OCR-recovered pages held at Low pending verification against the page image (' + _ocrCap.types.join(', ') + ')' : '') +
      (_ocrCap.capped && _ocrCap.held ? '; ' : '') +
      (_ocrCap.held ? _ocrCap.held + ' contradiction(s) anchored only on OCR-recovered pages held below serious until the page image is read (' + _ocrCap.heldTypes.join(', ') + ')' : '') + '.';
  }

  // The anchor rule (see voEnforceAnchorRule): unanchorable content findings
  // move out of the findings into the disclosed engine notes. Skipped when
  // the whole document is one raw-fallback block: page anchors are impossible
  // there and that degradation is already disclosed above.
  if (textBlocks.length > 1) {
    var anchored = voEnforceAnchorRule(allFindings);
    allFindings = anchored.kept;
    _unanchoredGaps = anchored.unanchored.map(function (uf) { return { type: uf.type, evidence: uf.evidence }; });
    if (anchored.unanchored.length) {
      var uaTexts = [];
      var unanchoredProcedures = [];
      for (var un = 0; un < anchored.unanchored.length; un++) {
        var uif = anchored.unanchored[un];
        uaTexts.push('[' + uif.type + '] ' + (uif.evidence || ''));
        if (uif.type === 'CT35') {
          for (var ub = 0; ub < VO_PROCEDURE_BREACHES.length; ub++) {
            if (VO_PROCEDURE_BREACHES[ub].msg !== uif.evidence || !uif.procedureOccurrence) continue;
            var procedureBase = 0, procedureOffset = uif.procedureOccurrence.offset;
            for (var procedurePage = 0; procedurePage < textBlocks.length; procedurePage++) {
              var procedurePageLength = String(textBlocks[procedurePage] || '').toLowerCase().length;
              if (procedureOffset >= procedureBase && procedureOffset < procedureBase + procedurePageLength) {
                unanchoredProcedures.push({
                  re: VO_PROCEDURE_BREACHES[ub].re,
                  page: procedurePage + 1,
                  index: procedureOffset - procedureBase
                });
                break;
              }
              procedureBase += procedurePageLength + 1;
            }
          }
        }
      }
      extractionNote += ' Anchor rule: ' + anchored.unanchored.length +
        ' observation(s) could not be pinned to a page and are recorded here as unanchored observations, NOT as findings' +
        ' (no anchor, no sentence): ' + uaTexts.join(' | ');
      if (unanchoredProcedures.length) {
        var _retained = [], _suppressed = [];
        var _remainingSignature = DETECTORS.D32_DETECT_SIGNATURE_ANOMALY(textBlocks, unanchoredProcedures).filter(function (f) {
          return /^The record states a signature is missing /.test(String(f.evidence || ''));
        });
        voCapOcrFormatFindings(_remainingSignature, _ocrPages, _voPictureText, _sweepOriginalPages);
        for (var ui = 0; ui < allFindings.length; ui++) {
          var candidate = allFindings[ui];
          if (candidate.type === 'CT23' && candidate.severity >= 3 &&
              /^The record states a signature is missing /.test(String(candidate.evidence || ''))) {
            var replacement = _remainingSignature.shift();
            if (!replacement || replacement.evidence !== candidate.evidence || replacement.location !== candidate.location) {
              _suppressed.push(candidate.location);
            }
            if (replacement) {
              replacement.severity = Math.min(candidate.severity, replacement.severity);
              _retained.push(replacement);
            }
          } else _retained.push(candidate);
        }
        allFindings = _retained;
        if (_suppressed.length) extractionNote += ' CT23 candidate(s) at ' + _suppressed.join(', ') + ' suppressed or narrowed: the same statement was also recorded as an unanchored CT35 observation.';
      }
    }
  }

  // Bind each surviving finding to its anchors (who/where/quote/when/law) so
  // every finding names WHO, WHERE, WHAT and — where the document itself cites
  // one — WHICH provision. Runs on the kept, page-anchored findings only.
  voAnchorEnrich(allFindings, textBlocks, _secondaryAllPages);

  // Batch 6: bind each finding's epistemic class (CONTRADICTION / TENSION /
  // COMPLETENESS / EXAMINATION_LIMIT / BEHAVIORAL). Runs here because both
  // demotion gates read the anchors voAnchorEnrich just bound.
  voApplyFindingClasses(allFindings, textBlocks);
  voCalibrateFindingSeverity(allFindings, textBlocks);

  // Oath-context tagging: where a finding's anchor page carries the language
  // of a sworn instrument, record that FACT on the finding. The tag drives a
  // context line and candidate-law entry in the report; it asserts nothing
  // about the truth or falsity of anything sworn.
  var swornPages = voDetectSwornPages(textBlocks);
  if (swornPages.length) {
    var swornSet = {};
    for (var spx = 0; spx < swornPages.length; spx++) swornSet[swornPages[spx]] = true;
    for (var sfx = 0; sfx < allFindings.length; sfx++) {
      var sfw = (allFindings[sfx].anchor && allFindings[sfx].anchor.where) || [];
      for (var sww = 0; sww < sfw.length; sww++) {
        if (swornSet[sfw[sww]]) { allFindings[sfx].swornContext = true; break; }
      }
    }
  }

  // Disclose the context notes gathered earlier. A cross-border "Context:"
  // note keeps its own segment; every other note (a page whose figures or
  // numbers could not be read, an ownership line not paired, the self-seal
  // disclosure) goes under a labelled "Engine notes" segment with its page,
  // and travels structurally as result.contextNotes.
  if (_voContextNotes.length) {
    var _ctxSeg = [], _noteSeg = [];
    for (var cni = 0; cni < _voContextNotes.length; cni++) {
      var _cn = _voContextNotes[cni];
      if (/^\s*Context:/.test(_cn.text)) _ctxSeg.push(_cn.text);
      else _noteSeg.push((_cn.location ? _cn.location + ': ' : '') + _cn.text);
    }
    if (_ctxSeg.length) extractionNote += ' ' + _ctxSeg.join(' ');
    if (_noteSeg.length) extractionNote += ' Engine notes (' + _noteSeg.length + '): ' + _noteSeg.join(' • ');
  }

  // Calculate overall score — confidence-weighted per indicator type
  // (v5.2.9 lineage: per-detector calibration). A written figure restated at
  // two values (CT02) and a fuzzy image-manipulation keyword hit (CT28) are
  // not equally reliable, and scoring them equally is how "multiple
  // jurisdictions referenced" once outweighed real contradictions. Weights
  // reflect each detector's observed false-positive propensity across the
  // AllFuels, Louw v Moolla and Greensky runs; unlisted types get 0.75.
  // Each finding carries its weight (confidence) so reports can show it.
  var VO_DETECTOR_CONFIDENCE = {
    CT01: 0.85, CT02: 0.9, CT03: 0.9, CT06: 0.9, CT07: 0.85, CT09: 0.85,
    CT10: 0.8, CT13: 0.9, CT14: 0.85, CT24: 0.9, CT29: 0.9, CT42: 0.9,
    CT35: 0.8, CT04: 0.5, CT08: 0.7, CT26: 0.7, CT27: 0.6, CT28: 0.6,
    CT05: 0.6, CT31: 0.6, CT36: 0.6, CT39: 0.6, SERIAL: 0.7,
    CT51: 0.85, CT52: 0.8, CT53: 0.8, CT54: 0.9, CT55: 0.6, CT56: 0.6, CT57: 0.6, CT58: 0.7
  };
  var totalScore = 0;
  var maxScore = 0;
  var findingsByType = {};
  var findingsByCategory = {};

  for (var f = 0; f < allFindings.length; f++) {
    var finding = allFindings[f];
    var cw = VO_DETECTOR_CONFIDENCE[finding.type];
    if (cw === undefined) cw = 0.75;
    // A signed-package rule is a candidate signal (Android: MODERATE, 0.5),
    // never weighted like the detector whose type it borrows.
    if (finding.packageRule) cw = Math.min(cw, VO_PACKAGE_RULE_CONFIDENCE);
    finding.confidence = cw;
    totalScore += finding.severity * cw;
    maxScore += 5; // max severity per finding at full confidence

    if (!findingsByType[finding.type]) findingsByType[finding.type] = [];
    findingsByType[finding.type].push(finding);

    // Look up by the type's id (CT01), not the map key (CT01_DIRECT_...): the
    // old key lookup NEVER matched, so every finding fell into "UNKNOWN" and the
    // results panel showed "UNKNOWN: 13 findings" instead of real categories.
    var ct = null;
    for (var ck in CONTRADICTION_TYPES) {
      if (CONTRADICTION_TYPES[ck].id === finding.type) { ct = CONTRADICTION_TYPES[ck]; break; }
    }
    var cat = ct ? ct.category : (finding.category || 'UNCATEGORISED');
    if (!findingsByCategory[cat]) findingsByCategory[cat] = [];
    findingsByCategory[cat].push(finding);
  }
  if (allFindings.length) {
    // The calibration weights only the internal ordering; a report never
    // prints it (PD1: "Score calibration" in the methodology read as a score,
    // evidence-bundle-7-docs review, 5 October 2026).
  }

  var overallScore = maxScore > 0 ? Math.round((totalScore / maxScore) * 100) : 0;
  var confidence = overallScore >= 80 ? 'VERY_HIGH' : overallScore >= 60 ? 'HIGH' :
                   overallScore >= 40 ? 'MODERATE' : overallScore >= 20 ? 'LOW' : 'CLEAN';

  // False-clean guard (Prime Directive 6). A scanned document that was sealed
  // before carries ~130 chars of seal-footer text per page, which passed the
  // "some text exists" check while the page CONTENT stayed unread -- and a
  // 187-page image bundle then reported "CLEAN: internally consistent". If
  // zero findings came out of a multi-page document averaging under 200
  // non-space chars per page, the honest verdict is UNREADABLE, not clean.
  var _contentChars = 0;
  for (var _tb = 0; _tb < textBlocks.length; _tb++) _contentChars += voContentMass(textBlocks[_tb]);
  var unreadable = allFindings.length === 0 && textBlocks.length >= 3 &&
                   (_contentChars / textBlocks.length) < 200;
  // A page set aside as an earlier analysis or a template has its text; it was not
  // scanned. On 31 December 2026 four typed pages of five were set aside and the
  // report said the file had "effectively no text layer". The text layer is measured
  // on the pages as they were read, and the two reasons are told apart.
  var _layerChars = 0;
  for (var _lb = 0; _lb < textBlocks.length; _lb++) {
    _layerChars += voContentMass(_packageExcludedPages.indexOf(_lb + 1) === -1 ? textBlocks[_lb] : voStripSealFurniture(_sweepOriginalPages[_lb]));
  }
  var _setAsidePages = _packageExcludedPages.filter(function (p, i, a) { return a.indexOf(p) === i; }).length;
  var _notScanned = unreadable && _setAsidePages > 0 && (_layerChars / textBlocks.length) >= 200;
  if (_notScanned) {
    confidence = 'INSUFFICIENT';
    extractionNote += ' NOT EXAMINED: the document has readable text, but ' + _setAsidePages + ' of its ' + textBlocks.length +
      ' pages were set aside before scanning and the rest hold too little text to scan. Zero findings here means the content was NOT examined, not that it is consistent.';
  } else if (unreadable) {
    confidence = 'INSUFFICIENT';
    extractionNote += ' UNREADABLE: the document averages under 200 machine-readable characters per page (' +
      Math.round(_contentChars / textBlocks.length) + ' chars/page over ' + textBlocks.length +
      ' pages) -- effectively no text layer. Zero findings here means the content was NOT examined, not that it is consistent.';
  }

  var _factIndex = voBuildFactIndex(textBlocks, _secondaryAllPages);
  var _timeline = voBuildTimeline(allFindings, textBlocks, _secondaryAllPages);
  var _personIndex = voBuildPersonIndex(allFindings);
  // Batch 5f: the well-formedness gate — container checks disclosed ahead of
  // the contents' findings (see voWellFormedness). Parties and dates are
  // extracted once over the full record for the gate; both extractors
  // already skip seal-stamp text.
  var _wfText = textBlocks.join('\n');
  var _wellFormed = voWellFormedness({
    textBlocks: textBlocks,
    contentChars: _layerChars,
    imageOnlyPages: _imageOnlyPages,
    ocrRan: _ocrRan,
    ocrPages: _ocrPages,
    ocrQuarantinedPages: _ocrQuarantined,
    markdownPages: _mdPages,
    reportPages: _secondary ? _secondary.pages : [],
    docSegs: _docSegs || [],
    footerOnlyPages: _footer.pages,
    selfSealed: _voSelfSealed,
    selfSealUndetermined: _voEvidenceCount === 0,
    reportPagesExcluded: _secondary && _secondary.pages ? _secondary.pages.length : 0,
    parties: voExtractParties(_wfText),
    dates: voExtractDates(_wfText)
  });

  // Phase 1 (Directive 6): every extraction limit of this run as a structured,
  // page-anchored diagnostic. Never a finding; never counted with the findings.
  var _extractionGaps = voBuildExtractionGaps({
    wholeDocumentFallback: _wholeDocumentFallback,
    ocrFailed: _ocrFailed, ocrFailedReason: _ocrFailedReason, ocrFailedPages: _ocrFailedPages,
    unreadPages: _hostUnreadPages,
    footerOnlyPages: _footer.pages,
    ocrConfidence: _ocrConfidence,
    withheldOcrCandidates: _withheldOcr,
    unanchored: _unanchoredGaps,
    textBlocks: textBlocks,
    skipDatePages: _secondaryAllPages.concat(_templatePages)
  });
  // Firewall 15.0.6 parity signals & integrity observations (neutral review
  // signals; never promoted to contradictions; Verum Omnis never accuses or issues verdicts).
  var _paritySubject = '';
  var _parityCreation = '';
  var _parityModified = '';
  try {
    if (pdfDoc && typeof pdfDoc.getSubject === 'function') _paritySubject = pdfDoc.getSubject() || '';
    if (pdfDoc && typeof pdfDoc.getCreationDate === 'function') {
      var _cd = pdfDoc.getCreationDate();
      if (_cd && !isNaN(_cd.getTime())) _parityCreation = _cd.toISOString();
    }
    if (pdfDoc && typeof pdfDoc.getModificationDate === 'function') {
      var _md = pdfDoc.getModificationDate();
      if (_md && !isNaN(_md.getTime())) _parityModified = _md.toISOString();
    }
  } catch (_metaErr) { /* ignore malformed PDF metadata dates */ }
  var _actualFileSha512 = null;
  try {
    if (pdfBytes && pdfBytes.length) {
      if (typeof require === 'function') {
        _actualFileSha512 = require('crypto').createHash('sha512').update(Buffer.from(pdfBytes)).digest('hex');
      } else if (typeof globalThis !== 'undefined' && globalThis.crypto && globalThis.crypto.subtle) {
        var _fd = await globalThis.crypto.subtle.digest('SHA-512', pdfBytes);
        _actualFileSha512 = Array.prototype.map.call(new Uint8Array(_fd), function (b) { return b.toString(16).padStart(2, '0'); }).join('');
      }
    }
  } catch (_hashErr) { /* ignore if SHA-512 unavailable */ }
  var _recordIntegrity = await voRecordIntegrity(_sweepOriginalPages, textBlocks, pdfBytes, _paritySubject, pdfDoc, _voHiddenChars);
  var _selectiveQuotationSignals = voDetectSelectiveQuotations(textBlocks);
  var _bundleSealIntegrity = voAnalyseBundleSealIntegrity(_sweepOriginalPages, {
    metadataSubject: _paritySubject,
    actualFileSha512: _actualFileSha512
  });
  var _temporalNormalisation = voAnalyseTemporalNormalisation(_sweepOriginalPages, {
    creationDate: _parityCreation,
    modifiedDate: _parityModified
  });

  var _result = {
    engineVersion: VO_ENGINE_VERSION,
    // The signed rule package this scan applied (version, key, canonical
    // SHA-512, counts) or null: built-in rules only.
    rulePackage: _rulePkgInfo,
    clean: unreadable ? false : overallScore < 20,
    unreadable: unreadable,
    pagesSetAside: _notScanned ? _setAsidePages : 0,
    overallScore: overallScore,
    maxPossibleScore: 100,
    confidence: confidence,
    totalFindings: allFindings.length,
    findings: allFindings,
    // Batch 7a (v6.1 §6): the dated conduct ledger the findings were measured
    // against — invoices, receipts, payments, statements. Sealed with the
    // bundle (it is exported inside the findings JSON, SHA-512'd as
    // findingsJsonSha512): an unsealed ledger cannot found a finding.
    conductLedger: _conductLedger,
    // Per-page extracted text, in page order (index 0 = page 1). Exposed so the
    // caller can build an AI-narrator excerpt centred on the pages the findings
    // actually anchor to, rather than the first N characters of the bundle. It
    // is deliberately NOT part of the findings JSON export (buildFindingsJson
    // whitelists fields) and is dropped after the narrate call.
    pageTexts: textBlocks,
    sweepExcludedPages: _packageExcludedPages.filter(function (p, i, a) { return a.indexOf(p) === i; }).sort(function (a, b) { return a - b; }),
    sweepPageTexts: textBlocks.map(function (text, i) { return _packageExcludedPages.indexOf(i + 1) !== -1 ? _sweepOriginalPages[i] : text; }),
    documentMap: voDetectDocuments(textBlocks),
    factIndex: _factIndex,
    crossDocConflicts: voCrossDocConflicts(_factIndex),
    swornPages: swornPages,
    timeline: _timeline,
    personIndex: _personIndex,
    wellFormedness: _wellFormed,
    findingsByType: findingsByType,
    findingsByCategory: findingsByCategory,
    contradictionTypesUsed: Object.keys(findingsByType).length,
    serialPatternsDetected: allFindings.filter(function(f){return f.type==='SERIAL';}).length,
    extractionNotes: extractionNote,
    contextNotes: _voContextNotes,
    // The analysis instant the caller passed (null when none): recorded so the
    // dated-after note is reproducible from the findings JSON.
    referenceTime: (opts && opts.referenceTime) ? String(opts.referenceTime) : null,
    // Complete replay input. Every enhancement flag defaults to false in Phase 0;
    // this additive result field does not alter findings or the findings JSON shape.
    analysisConfiguration: VOAnalysisConfig.selectedConfiguration(opts),
    ocrPages: _ocrPages,
    // Capture-quality embedded text layers (Brief R, R2): the pages marked
    // "[OCR] " above whose text a phone/scanner capture pass wrote before
    // filing, so the report can tell them apart from the pages this engine's
    // own OCR rescued. Additive result field: does not alter findings or
    // the findings JSON shape.
    captureOcrPages: _captureOcrPages,
    ocrConfidence: _ocrConfidence,
    footerOnlyPages: _footer.pages,
    // Phase 1: Findings JSON 1.14.0 exports these as extraction_gaps.
    extractionGaps: _extractionGaps,
    // Firewall 15.0.6 parity review signals & integrity observations.
    selectiveQuotationSignals: _selectiveQuotationSignals,
    bundleSealIntegrity: _bundleSealIntegrity,
    temporalNormalisation: _temporalNormalisation,
    recordIntegrity: _recordIntegrity,
    summary: _notScanned
      ? 'NOT EXAMINED: ' + _setAsidePages + ' of ' + textBlocks.length + ' pages were set aside before scanning (an earlier analysis, a template or a seal page). ' +
        'No contradiction analysis was performed. This is NOT a clean result.'
      : unreadable
      ? 'UNREADABLE: the document has no usable machine-readable text (scanned or image-only PDF). ' +
        'No contradiction analysis was performed. This is NOT a clean result -- it is an unread document. ' +
        'Re-submit a text-layer copy, or rely on the OCR-rescued pages disclosed in the extraction notes.'
      : generateSummary(allFindings, overallScore)
  };
  // Enhancement module envelopes are present only when a caller enables them;
  // with every flag off the result is byte-identical to the pre-module output.
  if (_citationModule || _pdfGraphModule) {
    _result.moduleResults = {};
    if (_citationModule) _result.moduleResults.citations = _citationModule;
    if (_pdfGraphModule) _result.moduleResults.pdfGraph = _pdfGraphModule;
  }
  return _result;
}

function generateSummary(findings, score) {
  // PD1 and §15.2: the summary states the count and nothing graded. It once
  // let the internal score choose the sentence — "4 minor contradictions
  // established. The document is largely consistent" (evidence-bundle-7-docs,
  // 5 October 2026) and, above 80, "The documents evidence systematic fraud",
  // a characterisation the court reserves — and a document with more than
  // three low-ranked findings read "No contradictions were detected".
  // `score` is accepted for callers and not used.
  var n = Array.isArray(findings) ? findings.length : 0;
  if (!n) return 'No contradictions were detected. Every detector ran; none triggered.';
  return n + ' finding' + (n === 1 ? '' : 's') + ' established, each set out with its page or file-level location. ' +
    'Read each finding against the original at the cited page.';
}

