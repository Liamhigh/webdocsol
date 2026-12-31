// ---- The case-law citation check (founder, 31 December 2026; ENGINE.md §13.22) ----
// What a paralegal does with a list of authorities, for any country: every decided
// case the pages name, with its page; the court the citation itself gives against the
// court the page says decided it; the same case cited two ways. Two AIs (DeepSeek and
// Mistral) read the pages separately and then check each other. The engine locates
// every word they give and compares the citations. It never says that a case exists or
// what it decided: that is on the court's own copy, which a person must open.

// Courts by the code of their neutral citation: code -> [country, court, level].
// Level C constitutional or final, A appeal, H high or trial, S special.
var VO_CASE_COURTS = {};
(function () {
  function add(country, list) { list.forEach(function (x) { VO_CASE_COURTS[x[0]] = [country, x[1], x[2]]; }); }
  add('South Africa', [['ZACC', 'Constitutional Court', 'C'], ['ZASCA', 'Supreme Court of Appeal', 'A'], ['ZAGPJHC', 'Gauteng Local Division, Johannesburg', 'H'], ['ZAGPPHC', 'Gauteng Division, Pretoria', 'H'], ['ZAKZDHC', 'KwaZulu-Natal Local Division, Durban', 'H'],
    ['ZAKZPHC', 'KwaZulu-Natal Division, Pietermaritzburg', 'H'], ['ZAWCHC', 'Western Cape Division', 'H'], ['ZAECELLC', 'Eastern Cape Local Division, East London', 'H'], ['ZAECGHC', 'Eastern Cape Division, Grahamstown', 'H'], ['ZAECMKHC', 'Eastern Cape Division, Makhanda', 'H'],
    ['ZAECMHC', 'Eastern Cape Local Division, Mthatha', 'H'], ['ZAECPEHC', 'Eastern Cape Local Division, Port Elizabeth', 'H'], ['ZAECQBHC', 'Eastern Cape Local Division, Gqeberha', 'H'], ['ZAFSHC', 'Free State Division', 'H'], ['ZALMPPHC', 'Limpopo Division', 'H'],
    ['ZAMPMBHC', 'Mpumalanga Division', 'H'], ['ZANWHC', 'North West Division', 'H'], ['ZANCHC', 'Northern Cape Division', 'H'], ['ZALAC', 'Labour Appeal Court', 'S'], ['ZALC', 'Labour Court', 'S'], ['ZALCJHB', 'Labour Court, Johannesburg', 'S'], ['ZALCCT', 'Labour Court, Cape Town', 'S'],
    ['ZALCD', 'Labour Court, Durban', 'S'], ['ZALCC', 'Land Claims Court', 'S'], ['ZACAC', 'Competition Appeal Court', 'S'], ['ZACT', 'Competition Tribunal', 'S'], ['ZAEQC', 'Equality Court', 'S'], ['ZATC', 'Tax Court', 'S']]);
  add('United Kingdom', [['UKSC', 'Supreme Court of the United Kingdom', 'C'], ['UKHL', 'House of Lords', 'C'], ['UKPC', 'Judicial Committee of the Privy Council', 'C'], ['EWCA Civ', 'Court of Appeal of England and Wales, Civil Division', 'A'], ['EWCA Crim', 'Court of Appeal of England and Wales, Criminal Division', 'A'],
    ['EWHC', 'High Court of England and Wales', 'H'], ['EWFC', 'Family Court', 'S'], ['EWCOP', 'Court of Protection', 'S'], ['UKUT', 'Upper Tribunal', 'S'], ['UKFTT', 'First-tier Tribunal', 'S'], ['UKEAT', 'Employment Appeal Tribunal', 'S'], ['EAT', 'Employment Appeal Tribunal', 'S'],
    ['CSIH', 'Court of Session, Inner House', 'A'], ['CSOH', 'Court of Session, Outer House', 'H'], ['HCJAC', 'High Court of Justiciary, Appeal Court', 'A'], ['NICA', 'Court of Appeal in Northern Ireland', 'A'], ['NIKB', 'High Court of Northern Ireland', 'H'], ['NIQB', 'High Court of Northern Ireland', 'H'], ['NICh', 'High Court of Northern Ireland', 'H']]);
  add('Ireland', [['IESC', 'Supreme Court of Ireland', 'C'], ['IECA', 'Court of Appeal of Ireland', 'A'], ['IEHC', 'High Court of Ireland', 'H']]);
  add('Australia', [['HCA', 'High Court of Australia', 'C'], ['FCAFC', 'Full Court of the Federal Court of Australia', 'A'], ['FCA', 'Federal Court of Australia', 'H'], ['NSWCA', 'Court of Appeal of New South Wales', 'A'], ['NSWCCA', 'Court of Criminal Appeal of New South Wales', 'A'], ['NSWSC', 'Supreme Court of New South Wales', 'H'],
    ['VSCA', 'Court of Appeal of Victoria', 'A'], ['VSC', 'Supreme Court of Victoria', 'H'], ['QCA', 'Court of Appeal of Queensland', 'A'], ['QSC', 'Supreme Court of Queensland', 'H'], ['WASCA', 'Court of Appeal of Western Australia', 'A'], ['WASC', 'Supreme Court of Western Australia', 'H'],
    ['SASCA', 'Court of Appeal of South Australia', 'A'], ['SASCFC', 'Full Court of the Supreme Court of South Australia', 'A'], ['SASC', 'Supreme Court of South Australia', 'H'], ['TASSC', 'Supreme Court of Tasmania', 'H'], ['ACTCA', 'Court of Appeal of the Australian Capital Territory', 'A'], ['ACTSC', 'Supreme Court of the Australian Capital Territory', 'H'], ['NTSC', 'Supreme Court of the Northern Territory', 'H']]);
  add('New Zealand', [['NZSC', 'Supreme Court of New Zealand', 'C'], ['NZCA', 'Court of Appeal of New Zealand', 'A'], ['NZHC', 'High Court of New Zealand', 'H'], ['NZDC', 'District Court of New Zealand', 'S']]);
  add('Singapore', [['SGCA', 'Court of Appeal of Singapore', 'C'], ['SGHC', 'High Court of Singapore', 'H'], ['SGHC(A)', 'Appellate Division of the High Court of Singapore', 'A'], ['SGHC(I)', 'Singapore International Commercial Court', 'H'], ['SGDC', 'District Court of Singapore', 'S']]);
  add('Hong Kong', [['HKCFA', 'Court of Final Appeal of Hong Kong', 'C'], ['HKCA', 'Court of Appeal of Hong Kong', 'A'], ['HKCFI', 'Court of First Instance of Hong Kong', 'H'], ['HKDC', 'District Court of Hong Kong', 'S']]);
  add('Kenya', [['KESC', 'Supreme Court of Kenya', 'C'], ['KECA', 'Court of Appeal of Kenya', 'A'], ['KEHC', 'High Court of Kenya', 'H'], ['KEELC', 'Environment and Land Court of Kenya', 'S'], ['KEELRC', 'Employment and Labour Relations Court of Kenya', 'S']]);
  add('Uganda', [['UGSC', 'Supreme Court of Uganda', 'C'], ['UGCC', 'Constitutional Court of Uganda', 'C'], ['UGCA', 'Court of Appeal of Uganda', 'A'], ['UGHC', 'High Court of Uganda', 'H']]);
  add('Tanzania', [['TZCA', 'Court of Appeal of Tanzania', 'C'], ['TZHC', 'High Court of Tanzania', 'H']]);
  add('Ghana', [['GHASC', 'Supreme Court of Ghana', 'C'], ['GHACA', 'Court of Appeal of Ghana', 'A'], ['GHAHC', 'High Court of Ghana', 'H']]);
  add('Nigeria', [['NGSC', 'Supreme Court of Nigeria', 'C'], ['NGCA', 'Court of Appeal of Nigeria', 'A']]);
  add('Namibia', [['NASC', 'Supreme Court of Namibia', 'C'], ['NAHC', 'High Court of Namibia', 'H'], ['NAHCMD', 'High Court of Namibia, Main Division', 'H']]);
  add('Zimbabwe', [['ZWCC', 'Constitutional Court of Zimbabwe', 'C'], ['ZWSC', 'Supreme Court of Zimbabwe', 'A'], ['ZWHHC', 'High Court of Zimbabwe, Harare', 'H'], ['ZWBHC', 'High Court of Zimbabwe, Bulawayo', 'H']]);
  add('Zambia', [['ZMSC', 'Supreme Court of Zambia', 'C'], ['ZMCC', 'Constitutional Court of Zambia', 'C'], ['ZMCA', 'Court of Appeal of Zambia', 'A'], ['ZMHC', 'High Court of Zambia', 'H']]);
  add('Botswana', [['BWCA', 'Court of Appeal of Botswana', 'C'], ['BWHC', 'High Court of Botswana', 'H']]);
  add('Lesotho', [['LSCA', 'Court of Appeal of Lesotho', 'C'], ['LSHC', 'High Court of Lesotho', 'H']]);
  add('eSwatini', [['SZSC', 'Supreme Court of Eswatini', 'C'], ['SZHC', 'High Court of Eswatini', 'H']]);
  add('Malawi', [['MWSC', 'Supreme Court of Appeal of Malawi', 'C'], ['MWHC', 'High Court of Malawi', 'H']]);
  add('India', [['INSC', 'Supreme Court of India', 'C']]);
  add('United Arab Emirates', [['DIFC CA', 'DIFC Court of Appeal', 'A'], ['DIFC CFI', 'DIFC Court of First Instance', 'H'], ['DIFC SCT', 'DIFC Small Claims Tribunal', 'S'], ['ADGMCA', 'ADGM Court of Appeal', 'A'], ['ADGMCFI', 'ADGM Court of First Instance', 'H']]);
})();
// Canadian neutral citations carry no brackets (2020 SCC 5).
var VO_CASE_COURTS_CA = { SCC: ['Supreme Court of Canada', 'C'], FCA: ['Federal Court of Appeal', 'A'], FC: ['Federal Court', 'H'], ONCA: ['Court of Appeal for Ontario', 'A'], ONSC: ['Superior Court of Justice of Ontario', 'H'], BCCA: ['Court of Appeal for British Columbia', 'A'], BCSC: ['Supreme Court of British Columbia', 'H'],
  ABCA: ['Court of Appeal of Alberta', 'A'], ABQB: ["Court of Queen's Bench of Alberta", 'H'], ABKB: ["Court of King's Bench of Alberta", 'H'], QCCA: ['Court of Appeal of Quebec', 'A'], QCCS: ['Superior Court of Quebec', 'H'], MBCA: ['Court of Appeal of Manitoba', 'A'], SKCA: ['Court of Appeal for Saskatchewan', 'A'], NSCA: ['Court of Appeal of Nova Scotia', 'A'], NSSC: ['Supreme Court of Nova Scotia', 'H'], NBCA: ['Court of Appeal of New Brunswick', 'A'] };
// The court in brackets after a South African report, and the old provincial reports.
var VO_CASE_ZA = { CC: ['Constitutional Court', 'C'], SCA: ['Supreme Court of Appeal', 'A'], A: ['Appellate Division', 'A'], AD: ['Appellate Division', 'A'], E: ['Eastern Cape Division', 'H'], ECD: ['Eastern Cape Division', 'H'], EDL: ['Eastern Districts Local Division', 'H'], SE: ['South Eastern Cape Local Division', 'H'], ECG: ['Eastern Cape Division, Grahamstown', 'H'], ECP: ['Eastern Cape Local Division, Port Elizabeth', 'H'], ECM: ['Eastern Cape Local Division, Mthatha', 'H'],
  W: ['Witwatersrand Local Division', 'H'], WLD: ['Witwatersrand Local Division', 'H'], T: ['Transvaal Provincial Division', 'H'], TPD: ['Transvaal Provincial Division', 'H'], C: ['Cape Provincial Division', 'H'], CPD: ['Cape Provincial Division', 'H'], WCC: ['Western Cape Division', 'H'], N: ['Natal Provincial Division', 'H'], NPD: ['Natal Provincial Division', 'H'], D: ['Durban and Coast Local Division', 'H'],
  O: ['Orange Free State Provincial Division', 'H'], OPD: ['Orange Free State Provincial Division', 'H'], FB: ['Free State Division', 'H'], NC: ['Northern Cape Division', 'H'], NCD: ['Northern Cape Division', 'H'], NCK: ['Northern Cape Division', 'H'], NWM: ['North West Division', 'H'], B: ['Bophuthatswana Division', 'H'], GNP: ['North Gauteng High Court, Pretoria', 'H'], GSJ: ['South Gauteng High Court, Johannesburg', 'H'], GP: ['Gauteng Division, Pretoria', 'H'], GJ: ['Gauteng Local Division, Johannesburg', 'H'],
  KZP: ['KwaZulu-Natal Division, Pietermaritzburg', 'H'], KZD: ['KwaZulu-Natal Local Division, Durban', 'H'], LP: ['Limpopo Division', 'H'], LAC: ['Labour Appeal Court', 'S'], LC: ['Labour Court', 'S'], LCC: ['Land Claims Court', 'S'], CAC: ['Competition Appeal Court', 'S'], CT: ['Competition Tribunal', 'S'] };
var VO_CASE_ZA_CODES = Object.keys(VO_CASE_ZA).sort(function (a, b) { return b.length - a.length; }).join('|');
// Law reports published by year in square brackets, which look like a neutral citation.
var VO_CASE_REPORTS = /^(?:AC|QB|KB|Ch|P|Fam|WLR|All ER(?: \(Comm\))?|Lloyd'?s Rep|BCLC|BCC|ICR|IRLR|Cr App R|RPC|FSR|All SA|BLLR|BCLR|ZACC Rep|SLR|SLR\(R\)|HKLRD|HKCFAR|NZLR|EA|KLR|eKLR|NWLR|MLJ|CLJ|IR|ILRM|SCR|SCC|Imm AR|ECR)$/;
var VO_CASE_FORMS = [
  // [2020] EWHC 5 (Ch), [2021] DIFC CA 001, [1932] AC 562, [2013] 1 All SA 393 (SCA)
  { re: /\[(\d{4})\]\s+(?:(\d{1,2})\s+)?(DIFC (?:CA|CFI|SCT)|EWCA (?:Civ|Crim)|All (?:ER|SA)(?: \(Comm\))?|SGHC\([AI]\)|SLR\(R\)|Lloyd'?s Rep|Cr App R|Imm AR|[A-Z][A-Za-z]{0,9})\s+(\d{1,5})(?![\d/])(?:\s+\((Ch|QB|KB|Comm|Admin|TCC|Fam|Pat|IPEC|SCCO|CC|SCA|[A-Z]{1,3})\))?/g,
    read: function (m) {
      var code = m[3], court = !m[2] && VO_CASE_COURTS[code], paren = m[5] || '';
      if (court) return { key: m[1] + ' ' + code + ' ' + Number(m[4]) + (code === 'EWHC' && paren ? ' ' + paren : ''), year: +m[1], neutral: true, code: code, country: court[0], court: court[1], level: court[2] };
      if (code === 'eKLR') return null;
      var za = /^(?:All SA|BLLR|BCLR)$/.test(code) ? VO_CASE_ZA[paren] : null;
      return { key: m[1] + ' ' + (m[2] || '') + ' ' + code + ' ' + m[4], year: +m[1], report: VO_CASE_REPORTS.test(code), unknown: !VO_CASE_REPORTS.test(code), series: code, country: za || /^All SA$/.test(code) ? 'South Africa' : '', court: za ? za[0] : '', level: za ? za[1] : '' };
    } },
  // 2001 (1) SA 673 (E) at 675, 2021 (11) BCLR 1203 (CC)
  { re: new RegExp('\\b(\\d{4})\\s+\\((\\d{1,2})\\)\\s+(SA|SACR|BCLR|SALR|ILJ)\\s+(\\d{1,5})(?:\\s+\\((' + VO_CASE_ZA_CODES + ')\\))?', 'g'),
    read: function (m) { var c = VO_CASE_ZA[m[5]]; return { key: m[1] + ' ' + m[2] + ' ' + m[3] + ' ' + m[4], year: +m[1], report: true, series: m[3], country: 'South Africa', court: c ? c[0] : '', level: c ? c[1] : '', code: m[5] || '' }; } },
  // 1924 OPD 163
  { re: /\b(1[89]\d{2})\s+(AD|TPD|WLD|CPD|NPD|OPD|EDL|GWL|SWA)\s+(\d{1,4})\b/g,
    read: function (m) { var c = VO_CASE_ZA[m[2]]; return { key: m[1] + ' ' + m[2] + ' ' + m[3], year: +m[1], report: true, series: m[2], country: 'South Africa', court: c ? c[0] : '', level: c ? c[1] : '', code: m[2] }; } },
  // 2020 SCC 5
  { re: new RegExp('\\b(\\d{4})\\s+(' + Object.keys(VO_CASE_COURTS_CA).join('|') + ')\\s+(\\d{1,5})\\b', 'g'),
    read: function (m) { var c = VO_CASE_COURTS_CA[m[2]]; return { key: m[1] + ' ' + m[2] + ' CA ' + m[3], year: +m[1], neutral: true, code: m[2], country: 'Canada', court: c[0], level: c[1] }; } },
  // 2023 INSC 104, (2020) 5 SCC 1, AIR 1973 SC 1461
  { re: /\b(\d{4})\s+INSC\s+(\d{1,5})\b/g, read: function (m) { return { key: m[1] + ' INSC ' + m[2], year: +m[1], neutral: true, code: 'INSC', country: 'India', court: 'Supreme Court of India', level: 'C' }; } },
  { re: /\((\d{4})\)\s+(\d{1,2})\s+SCC\s+(\d{1,5})\b/g, read: function (m) { return { key: m[1] + ' ' + m[2] + ' SCC ' + m[3], year: +m[1], report: true, series: 'SCC', country: 'India', court: 'Supreme Court of India', level: 'C' }; } },
  { re: /\bAIR\s+(\d{4})\s+(SC|[A-Z][a-z]{2,9})\s+(\d{1,5})\b/g, read: function (m) { return { key: 'AIR ' + m[1] + ' ' + m[2] + ' ' + m[3], year: +m[1], report: true, series: 'AIR', country: 'India', court: m[2] === 'SC' ? 'Supreme Court of India' : '', level: m[2] === 'SC' ? 'C' : 'H' }; } },
  // [2017] eKLR
  { re: /\[(\d{4})\]\s+eKLR\b/g, read: function (m) { return { key: '', year: +m[1], report: true, series: 'eKLR', country: 'Kenya', court: '', level: '' }; } },
  // (1992) 175 CLR 1
  { re: /\((\d{4})\)\s+(\d{1,3})\s+(CLR|ALR|FCR|ALJR|NSWLR|VR|SASR)\s+(\d{1,5})\b/g, read: function (m) { return { key: m[1] + ' ' + m[2] + ' ' + m[3] + ' ' + m[4], year: +m[1], report: true, series: m[3], country: 'Australia', court: m[3] === 'CLR' ? 'High Court of Australia' : '', level: m[3] === 'CLR' ? 'C' : '' }; } },
  // 410 U.S. 113 (1973), 347 F.3d 1024 (7th Cir. 2003), 95 F. Supp. 2d 12
  { re: /\b(\d{1,4})\s+(U\.\s?S\.|S\.\s?Ct\.|L\.\s?Ed\.(?:\s?2d)?|F\.(?:\s?2d|\s?3d|\s?4th)?|F\.\s?Supp\.(?:\s?[23]d)?)\s+(\d{1,5})(?:,\s*\d{1,5})?(?:\s+\(([^)]{0,30}?)(\d{4})\))?/g,
    read: function (m) { var s = m[2].replace(/\s/g, ''), top = /^(?:U\.S\.|S\.Ct\.|L\.Ed)/.test(s); return { key: m[1] + ' ' + s + ' ' + m[3], year: m[5] ? +m[5] : 0, report: true, series: s, country: 'United States of America', court: top ? 'Supreme Court of the United States' : /Supp/.test(s) ? 'a United States District Court' : 'a United States Court of Appeals', level: top ? 'C' : /Supp/.test(s) ? 'H' : 'A' }; } },
  // ECLI:EU:C:2014:317, ECLI:NL:HR:2019:2006
  { re: /\bECLI:([A-Z]{2}):([A-Z0-9]{1,7}):(\d{4}):([A-Z0-9.]{0,24}[A-Z0-9])/g,
    read: function (m) { var eu = m[1] === 'EU', ce = m[1] === 'CE'; return { key: m[0], year: +m[3], neutral: true, code: 'ECLI', country: eu ? 'European Union' : ce ? 'Council of Europe' : '', court: eu ? ({ C: 'Court of Justice of the European Union', T: 'General Court of the European Union' }[m[2]] || '') : ce ? 'European Court of Human Rights' : '', level: eu && m[2] === 'C' || ce ? 'C' : '' }; } }
];
// Where the court's own copy, or the nearest public one, is found.
var VO_CASE_SOURCES = { 'South Africa': 'saflii.org', 'United Kingdom': 'caselaw.nationalarchives.gov.uk', Ireland: 'courts.ie', Australia: 'austlii.edu.au', 'New Zealand': 'nzlii.org', Canada: 'canlii.org', Singapore: 'elitigation.sg', 'Hong Kong': 'hklii.hk', Kenya: 'new.kenyalaw.org', India: 'sci.gov.in',
  'United States of America': 'courtlistener.com', 'European Union': 'curia.europa.eu', 'Council of Europe': 'hudoc.echr.coe.int', Uganda: 'ulii.org', Tanzania: 'tanzlii.org', Ghana: 'ghalii.org', Nigeria: 'nigerialii.org', Namibia: 'namiblii.org', Zimbabwe: 'zimlii.org', Zambia: 'zambialii.org', Malawi: 'malawilii.org', Lesotho: 'lesotholii.org', eSwatini: 'eswatinilii.org' };

function voCaseFlat(text) { return String(text || '').replace(/[\u00a0\s]+/g, ' '); }
// The name before the citation: "X v Y", walked back over capitals and small joining words.
var VO_CASE_JOIN = /^(?:of|the|and|for|on|de|van|von|der|den|du|la|le|del|di|al|bin|t\/a|ex|parte|re|obo|no|n\.?o\.?|qq|plc|llp|bv|nv|&|et|others?|another)$/i;
var VO_CASE_LEAD = /^(?:(?:[\d\u2013\[\]-]+(?=\s+and\s)|in|under|see|also|and|but|cf\.?|per|as|from|finally|both|compare|citing|following|with|by|of|the|on|for|where|while|although|because|since|that|or|e\.g\.)[,:;]?\s+)+/i;
function voCaseName(before) {
  var s = voCaseFlat(before).replace(/(?:\s*\([^()]{0,60}\))*[\s,;:]*$/, function (m) { return /\((?:Pty|Pvt|Ltd|RF|Edms|Bpk|NPC|[A-Z][a-z]+ (?:Division|Region|Branch))\)?[^()]*$/.test(m) ? m : ''; }).trim();
  var at = -1, m, re = /\s(?:v|vs|versus)\.?\s/gi;
  while ((m = re.exec(s))) at = m.index;
  if (at < 0 || s.length - at > 260) return '';
  var right = s.slice(at).trim();
  if (/[\]]|\d{4}\s*\(|[;!?]|\.\s+[A-Z][a-z]+\s+[a-z]/.test(right.replace(/^vs?\./, ''))) return '';
  var words = s.slice(0, at).split(' '), left = [];
  for (var i = words.length - 1; i >= 0 && left.length < 24; i--) {
    var w = words[i], bare = w.replace(/^[("'\u2018\u201c]+|[)"'\u2019\u201d,]+$/g, '');
    if (/[;:!?\]]$/.test(w) || (/\.$/.test(w) && !/^(?:[A-Z]\.)+$|^(?:Ltd|Inc|Co|Corp|No|St|Mr|Mrs|Dr|Bros)\.$/.test(w)) || (/,$/.test(w) && !/^(?:Ltd|Inc|Pty|LLC)/.test(words[i + 1] || ''))) break;
    if (!/^[A-Z0-9]/.test(bare) && !VO_CASE_JOIN.test(bare) && !/^\((?:Pty|Pvt|Edms|RF)\)/i.test(w)) break;
    left.unshift(w);
  }
  var name = (left.join(' ').replace(/^[("'\u2018\u201c]+/, '').replace(VO_CASE_LEAD, function (x) { return /^(?:in )?(?:re|ex parte)\s/i.test(x) ? x : ''; }) + ' ' + right).trim();
  return left.length && /^[A-Z0-9]/.test(name) ? name : '';
}
function voCaseNameKey(name) {
  return String(name || '').toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/\b(?:and|&)\s+(?:others|another)\b.*$/, '').replace(/\b(?:the|pty|ltd|limited|cc|inc|plc|llc|co|company)\b/g, ' ').replace(/\bvs?\b\.?/g, ' v ').replace(/[^a-z0-9]+/g, ' ').trim();
}
// Every citation on one page, longest form first where two overlap, in page order.
function voCitationsOn(text) {
  var found = [];
  VO_CASE_FORMS.forEach(function (f) {
    var m; f.re.lastIndex = 0;
    while ((m = f.re.exec(text))) {
      var r = f.read(m);
      if (r) { r.raw = m[0]; r.at = m.index; r.to = m.index + m[0].length; found.push(r); }
    }
  });
  found.sort(function (a, b) { return a.at - b.at || b.to - a.to; });
  return found.filter(function (r, i) { return !found.slice(0, i).some(function (q) { return q.to > r.at; }); });
}
// The one court that words on the page name: { level, country }, or null when they name
// none or courts of two levels. Inside the country of the citation the short name also
// counts ("the Court of Appeal"), unless that country uses it for two levels.
function voCourtInWords(words, country) {
  var t = ' ' + voCaseFlat(words).toLowerCase().replace(/[^a-z0-9' -]+/g, ' ').replace(/\s+/g, ' ') + ' ', names = {};
  function add(name, level, where) {
    if (country && where !== country) return;
    function put(n) { n = n.toLowerCase().replace(/[^a-z0-9' -]+/g, ' ').replace(/\s+/g, ' ').trim(); names[n] = names[n] && names[n].level !== level ? { level: '' } : { level: level, country: where }; }
    put(name);
    if (country && / of (?!appeal|justice|protection|first|session|final|criminal|queen|king)/i.test(name)) put(name.replace(/ of (?!Appeal|Justice|Protection|First|Session|Final|Criminal|Queen|King).*$/, ''));
  }
  Object.keys(VO_CASE_COURTS).forEach(function (c) { var x = VO_CASE_COURTS[c]; add(x[1], x[2], x[0]); });
  Object.keys(VO_CASE_COURTS_CA).forEach(function (c) { add(VO_CASE_COURTS_CA[c][0], VO_CASE_COURTS_CA[c][1], 'Canada'); });
  Object.keys(VO_CASE_ZA).forEach(function (c) { add(VO_CASE_ZA[c][0], VO_CASE_ZA[c][1], 'South Africa'); });
  if (country === 'South Africa') add('High Court', 'H', country);
  var hits = Object.keys(names).filter(function (n) { return t.indexOf(' ' + n + ' ') >= 0; });
  hits = hits.filter(function (n) { return !hits.some(function (o) { return o !== n && o.indexOf(n) >= 0; }); });
  if (!hits.length || hits.some(function (n) { return !names[n].level || names[n].level !== names[hits[0]].level || names[n].country !== names[hits[0]].country; })) return null;
  return names[hits[0]];
}
// The sentence or list the citation stands in, for the reader and for the two AIs.
function voCasePassage(text, at, to) {
  var from = Math.max(0, at - 420), end = Math.min(text.length, to + 260);
  while (from > 0 && /\S/.test(text[from - 1])) from++;
  while (end < text.length && /\S/.test(text[end])) end--;
  return (from > 0 ? '\u2026 ' : '') + text.slice(from, end).trim() + (end < text.length ? ' \u2026' : '');
}

// The register of cases. aiItems: what the AIs said, each { page, citation, court,
// cited_for, point, problem, reader }, every one located here or refused with its reason.
function voCaseRegister(pageTexts, aiItems) {
  var pages = (pageTexts || []).map(voCaseFlat), runs = [], refused = [];
  pages.forEach(function (text, p) {
    var run = null;
    voCitationsOn(text).forEach(function (c) {
      // References that follow each other with nothing but brackets and dates between are one case.
      var gap = run ? text.slice(run.to, c.at) : '';
      // Two of the same kind (two neutral citations, two of one report) are two cases.
      var kind = function (x) { return x.neutral ? 'neutral' : x.series; }, twice = run && run.cites.some(function (x) { return kind(x) === kind(c); });
      if (run && !twice && gap.length < 90 && /^[\s,;=]*(?:(?:at\s+)?(?:paras?|paragraphs?|pp?)?\.?\s*\[?[\d\u2013,\s-]*\]?|\([^()]{0,45}\)|[\s,;])*$/.test(gap) && !/\band\b/.test(gap)) { run.cites.push(c); run.to = c.to; return; }
      run = { page: p + 1, at: c.at, to: c.to, cites: [c], prev: run ? run.to : 0 };
      runs.push(run);
    });
  });
  runs.forEach(function (r) {
    var text = pages[r.page - 1];
    r.name = voCaseName(text.slice(Math.max(r.prev, r.at - 420), r.at));
    var tail = /^(?:\s*,?\s*\((?:\d{1,2} )?[A-Z][a-z]+ \d{4}\))?\s*,?\s*(?:at\s+)?((?:paras?|paragraphs?|pp?)\.?\s*\[?\d+\]?(?:\s*(?:[-\u2013,]|and|to)\s*\[?\d+\]?)*|(?:at)\s+\d+[A-J]?(?:\s*[-\u2013]\s*\d*[A-J]?)?)/i.exec(text.slice(r.to, r.to + 90));
    r.point = tail ? tail[1].trim() : '';
    var d = /^\s*,?\s*\((\d{1,2} [A-Z][a-z]+ (\d{4}))\)/.exec(text.slice(r.to, r.to + 40));
    r.dated = d ? { text: d[1], year: +d[2] } : null;
    r.passage = voCasePassage(text, Math.max(r.prev, r.at - (r.name ? r.name.length + 2 : 0)), r.to);
  });
  // One case is every run that shares a citation. The same two parties can have had two
  // decisions, so a name joins runs only when nothing in the citations speaks against it.
  var cases = [], byKey = {}, byName = {};
  function fits(c, run) {
    return !run.cites.some(function (x) { return c.cites.some(function (y) {
      return (x.neutral ? 'neutral' : x.series) === (y.neutral ? 'neutral' : y.series) || (x.level && y.level && x.level !== y.level) || (x.country && y.country && x.country !== y.country) || (x.year && y.year && Math.abs(x.year - y.year) > 2);
    }); });
  }
  function join(run) {
    var nk = voCaseNameKey(run.name), c = null;
    run.cites.some(function (x) { return (c = x.key && byKey[x.key]) || false; });
    var named = (nk.length > 6 && byName[nk]) || [];
    c = c || named.filter(function (k) { return fits(k, run); })[0] || null;
    if (!c) { c = { twin: named[0] || null, name: '', cites: [], mentions: [], readers: [], notes: [] }; cases.push(c); }
    if (run.name && (!c.name || run.name.length > c.name.length)) c.name = run.name;
    run.cites.forEach(function (x) { if (x.key) byKey[x.key] = c; if (!c.cites.some(function (y) { return y.key === x.key && x.key; })) c.cites.push(x); });
    if (nk.length > 6 && named.indexOf(c) < 0) byName[nk] = named.concat(c);
    c.mentions.push({ page: run.page, at: run.at, to: run.to, raw: pages[run.page - 1].slice(run.at, run.to), point: run.point, dated: run.dated, neutral: run.cites.filter(function (x) { return x.neutral; })[0] || null, passage: run.passage });
    return c;
  }
  runs.forEach(join);
  // What the AIs add. A quotation that is not on the page is refused, never repaired.
  var folded = pages.map(voAiFold);
  function onPage(page, words) { var w = voAiFold(String(words || '')).text.trim(); return w && folded[page - 1] ? voAiLocateOn(folded[page - 1], w) : null; }
  (Array.isArray(aiItems) ? aiItems : []).forEach(function (raw) {
    var x = raw && typeof raw === 'object' ? raw : {}, given = voAiClean(x.citation, 700), reader = String(x.reader || '');
    function refuse(why) { refused.push({ reader: reader, page: Number(x.page) || 0, citation: given, reason: why }); }
    if (given.length < 3) return refuse('no citation was given');
    // "Botha, Khumalo and Mokoena were read": a short name of a case the pages cite in full. It
    // is one more page of that case, and a short name is no fault in the citation.
    var brief = /^[^\d]{3,60}$/.test(given) && !/\sv(?:s?\.?|ersus)\s/i.test(given) && voCaseFlat(given).trim(), whole = null;
    if (brief) {
      var same = cases.filter(function (k) { return k.cites.length && (' ' + k.name.replace(/[^\p{L}\p{M}]+/gu, ' ') + ' ').indexOf(' ' + brief.replace(/[^\p{L}\p{M}]+/gu, ' ').trim() + ' ') >= 0; });
      if (same.length === 1) whole = same[0];
    }
    if (given.length < 6 && !whole) return refuse('no citation was given');
    var page = Number(x.page) || 0, hit = onPage(page, given);
    if (!hit || hit.cut) { hit = null; for (var p = 1; p <= pages.length && !hit; p++) { var h = onPage(p, given); if (h && !h.cut) { hit = h; page = p; } } }
    if (!hit) return refuse('these words are not on any page');
    if (whole) {
      if (!whole.mentions.some(function (m) { return m.page === page; })) whole.mentions.push({ page: page, at: hit.start, to: hit.end, raw: hit.quote, point: '', dated: null, passage: voCasePassage(pages[page - 1], hit.start, hit.end) });
      if (reader && whole.readers.indexOf(reader) < 0) whole.readers.push(reader);
      return;
    }
    var c = null;
    cases.some(function (k) { return k.mentions.some(function (m) { return m.page === page && m.at < hit.end && hit.start < m.to ? ((c = k), true) : false; }); });
    if (!c) {
      // A case in a form the engine has no rule for. It is listed as the page writes it.
      var nm = /\sv(?:s?\.?|ersus)\s/i.test(hit.quote) ? hit.quote : '', nk2 = voCaseNameKey(nm);
      c = (nk2.length > 6 && byName[nk2] && byName[nk2][0]) || null;
      if (!c) { c = { name: nm, cites: [], mentions: [], readers: [], notes: [], asWritten: hit.quote }; cases.push(c); if (nk2.length > 6) byName[nk2] = [c]; }
      c.mentions.push({ page: page, at: hit.start, to: hit.end, raw: hit.quote, point: '', dated: null, passage: voCasePassage(pages[page - 1], hit.start, hit.end) });
    }
    if (reader && c.readers.indexOf(reader) < 0) c.readers.push(reader);
    var note = { reader: reader, page: page, court: '', citedFor: '', problem: '' };
    var court = onPage(page, voAiClean(x.court, 160)), use = onPage(page, voAiClean(x.cited_for, 340));
    if (court && !court.cut && Math.min(Math.abs(court.start - hit.start), Math.abs(court.start - hit.end)) < 900) note.court = court.quote;
    if (use && !use.cut) note.citedFor = use.quote;
    if (x.problem) { var said = voAiReading(voAiClean(x.problem, 300), [pages[page - 1]], [page]); note.problem = said.text; note.problemWithheld = said.withheld || ''; }
    c.notes.push(note);
  });
  cases.forEach(function (c) {
    c.mentions.sort(function (a, b) { return a.page - b.page || a.at - b.at; });
    var main = c.cites.filter(function (x) { return x.court && x.neutral; })[0] || c.cites.filter(function (x) { return x.court; })[0] || null;
    c.court = main ? main.court : ''; c.level = main ? main.level : ''; c.country = (main || c.cites.filter(function (x) { return x.country; })[0] || {}).country || '';
    c.checks = voCaseChecks(c, main);
    c.source = VO_CASE_SOURCES[c.country] || '';
    var za = c.cites.filter(function (x) { return x.neutral && x.country === 'South Africa'; })[0];
    c.link = za ? 'https://www.saflii.org/za/cases/' + za.code + '/' + za.year + '/' + Number(za.key.split(' ')[2]) + '.html' : '';
  });
  cases.sort(function (a, b) { return a.mentions[0].page - b.mentions[0].page || a.mentions[0].at - b.mentions[0].at; });
  cases.forEach(function (c, n) { c.id = voAiId('C-', n + 1, 2); });
  cases.forEach(function (c) {
    if (c.twin) c.checks.push('It names the same parties as ' + c.twin.id + ' under another citation. Look whether these are two decisions or one case cited in two ways.');
    delete c.twin;
  });
  return { cases: cases, refused: refused, pagesRead: pages.filter(function (t) { return t.trim(); }).length };
}
// What the pages themselves show to be wrong or unclear. Each is a sentence a person can check.
function voCaseChecks(c, main) {
  var out = [], seen = {};
  function say(t) { if (!seen[t]) { seen[t] = true; out.push(t); } return true; }
  var bySeries = {};
  c.cites.forEach(function (x) {
    if (main && x.court && x !== main && (x.level !== main.level || x.country !== main.country)) say('"' + main.raw + '" is a citation of the ' + main.court + ' and "' + x.raw + '" of the ' + x.court + '.');
    if (main && main.neutral && x.report && x.year && x.year < main.year) say('"' + x.raw + '" was reported in a year before the year of the judgment, "' + main.raw + '".');
    if (x.unknown) say('The engine does not know the court or law report "' + x.series + '" in "' + x.raw + '".');
    var s = x.neutral ? 'neutral' : x.series;
    if (x.key && bySeries[s] && bySeries[s].key !== x.key && s) say('The pages give this case two different citations: "' + bySeries[s].raw + '" and "' + x.raw + '".');
    bySeries[s] = bySeries[s] || x;
  });
  c.mentions.forEach(function (m) {
    if (m.neutral && m.dated && m.dated.year !== m.neutral.year) say('The page dates the judgment ' + m.dated.text + ', but its citation is "' + m.neutral.raw + '" (PDF p. ' + m.page + ').');
  });
  if (main) c.notes.forEach(function (n) {
    var named = n.court && (voCourtInWords(n.court, main.country) || voCourtInWords(n.court, ''));
    if (named && (named.level !== main.level || named.country !== main.country)) n.courtDiffers = say('The page says "' + n.court + '" (PDF p. ' + n.page + '). The citation "' + main.raw + '" is of the ' + main.court + '.');
  });
  return out;
}
// Each AI checks what the other said. replies: [{ reader, id, agree, reason }].
function voApplyCaseReview(register, replies) {
  var byId = {};
  register.cases.forEach(function (c) { byId[c.id] = c; c.reviews = []; });
  (Array.isArray(replies) ? replies : []).forEach(function (r) {
    var c = r && byId[r.id], reader = String((r && r.reader) || '');
    if (!c || !reader || (r.agree !== true && r.agree !== false) || c.reviews.some(function (x) { return x.reader === reader; })) return;
    var pp = c.mentions.map(function (m) { return m.page; }), said = voAiReading(voAiClean(r.reason, 300), [c.mentions.map(function (m) { return m.passage; }).join(' ')], pp);
    c.reviews.push({ reader: reader, agree: r.agree, reason: said.text, reasonWithheld: said.withheld || '' });
  });
  return register;
}
