/**
 * verumuaecasefile regression guard (11 December 2026).
 *
 * A 597-page bundle of correspondence produced nine findings. Six were
 * artefacts of the platform's own house style, not of the record:
 *
 *  - CT55 "Coordinated Drafting" x5 paired pages whose entire surviving content
 *    was mail transport or seal furniture. Pages 140 and 218 are word-for-word
 *    identical — Jaccard 1.000 — and 95.5% of their vocabulary is the seal
 *    footer, which sits on all 598 pages. The "shared sequences" the report
 *    quoted were a Drive-folder signature line, a DKIM bh=/b= value (p. 149),
 *    an Outlook Received chain (p. 154) and =?us-ascii?Q?...?= encoded words
 *    (p. 157).
 *  - CT06 "Logical Impossibility" read the adjective in "my forensic file" as
 *    an asset claimed both as personal property and as an entity's.
 *
 * The fixtures below are that run's own text.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const E = require('../forensic-engine-page.js');
const D = E.DETECTORS;

let pass = 0, fail = 0;
const ok = (c, n) => { if (c) pass++; else { fail++; console.error('  FAIL: ' + n); } };
const of = (fn, blocks, type) => (fn(blocks) || []).filter(f => f.type === type);

console.log('======================================================');
console.log('RUN  transport-furniture.test.mjs');
console.log('======================================================\n');

// ---- §1 Mail transport is not drafted substance ----------------------------
// The body of p. 154 is an SMTP Received chain; p. 149 is a DKIM signature;
// p. 157 is a run of MIME encoded words.
const receivedChain = [
  'Received: from AS4P190CA0010.EURP190.PROD.OUTLOOK.COM (2603:10a6:20b:5de::20)',
  ' by DU0PR08MB7590.eurprd08.prod.outlook.com (2603:10a6:10:317::14) with',
  'Microsoft SMTP Server (version=TLS1_2,',
  'cipher=TLS_ECDHE_RSA_WITH_AES_256_GCM_SHA384) id 15.20.9203.10; Sat, 11',
  'Oct 2025 16:23:00 +0000',
  'smtp.mailfrom=gmail.com; dkim=pass (signature was verified)',
  'header.d=gmail.com;dmarc=pass action=none header.from=gmail.com;',
  'compauth=pass reason=100',
  'client-ip=2a00:1450:4864:20::22b; helo=mail-lj1-x22b.google.com; pr=C',
].join('\n');
const dkimValue = [
  'DKIM-Signature: v=1; a=rsa-sha256; c=relaxed/relaxed; d=outlook.com;',
  ' bh=WFWjIkuqtn+NBb5PPFP8Ex1/EoclcCgUdYvU+pKp3zc=;',
  ' b=W6AyG5HCkKkIv4x1pPz5I4gQBKI+8O3/+Gg/kVeGlRZCYdQXQwTfPlLqkPqXzWqk',
].join('\n');
const encodedWords = '=?us-ascii?Q?68BE2ZDQyCOJOMepw/EdcAqxsRlXX52DGVWrfBh5FzH/UyAaHCduNqpjtj3n?=';
const container = '[Stage: CreateMessage] [DiagnosticData] Original message length 48213 bytes';
const sealFooter = 'VERUM OMNIS SEALED ORIGINAL  |  Seal: VO-6C263A308CB7  |  SHA-512: 6c263a308cb7ede6...  |  140/598';

{
  const transport = [receivedChain, dkimValue, encodedWords, container, sealFooter].join('\n');
  const stripped = E.voStripEmailTransport(transport);

  ok(!/AS4P190CA0010|eurprd08|outlook/i.test(stripped),
    'a Received chain does not survive the transport strip');
  ok(!/Microsoft SMTP Server|cipher=|TLS_ECDHE/i.test(stripped),
    'the SMTP handshake does not survive the transport strip');
  ok(!/bh=|WFWjIkuqtn/.test(stripped), 'a DKIM bh= value does not survive');
  ok(!/W6AyG5HCkKk/.test(stripped), 'a DKIM b= value does not survive');
  ok(!/us-ascii\?Q\?|68BE2ZDQyCOJ/.test(stripped), 'a MIME encoded word does not survive');
  ok(!/DiagnosticData|CreateMessage/.test(stripped), 'an Exchange container label does not survive');
  ok(!/verumglobal\.foundation|SEALED ORIGINAL/i.test(E.voStripSealFurniture(transport)),
    'the seal footer does not survive the furniture strip');

  // Prose that shares the same page must be preserved, not thrown away with it.
  const mixed = receivedChain + '\nThe attorney confirmed that the certificate was signed on 22 July 2026 and that no other matter was pending.\n' + sealFooter;
  const kept = E.voStripEmailTransport(E.voStripSealFurniture(mixed));
  ok(/certificate was signed on 22 July 2026/.test(kept), 'the drafted sentence beside the headers survives intact');
  ok(!/Outlook|SMTP Server/i.test(kept), 'and the headers beside it do not');
}

// ---- §2 A page must carry drafting before it can be paired ----------------
{
  const pages = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'tests', 'fixtures', 'transport-pages.json'), 'utf8'));
  for (const p of Object.keys(pages)) {
    const stripped = E.voStripEmailTransport(E.voStripSealFurniture(pages[p]));
    const drafting = E.voCoordinationDraftingWords(stripped);
    ok(drafting < E.VO_COORDINATION_MIN_DRAFTING_WORDS,
      `page ${p} carries no drafting to compare (${drafting} < ${E.VO_COORDINATION_MIN_DRAFTING_WORDS})`);
  }
  const drafted = 'The landlord issued the notice to vacate the premises on 2 February 2026 and the wholesaler then cut the fuel supply to the site during the following week, leaving the retailer unable to trade while the licence application remained pending before the department. The tenant had occupied the site since March 2003 and had invested in the forecourt, the pumps and the convenience store, and the record says nothing further about it.';
  ok(E.voCoordinationDraftingWords(drafted) >= E.VO_COORDINATION_MIN_DRAFTING_WORDS,
    'genuine drafted prose clears the same floor and stays comparable');

  // A DKIM / Message-ID block leaves alphabetic fragments behind ("momeq",
  // "llewgf"). They clear a vowel test but they are not words a person wrote,
  // so they must not lift a page over the drafting floor.
  const messageIds = [
    'mOmeQ LLE4w2GF1v aQ0v8WJB 4qYw=X-Forwarded-Encrypted:',
    '<CAC6NxsHdc1QYJg_qfu_dKg@mail.gmail.com> QIwZbVcKXQCl tqo6FdsuULYJjutu2i',
    'SuYBQLwKYiRou98 9bcX9ml -Google-Smtp-Source: @ alarabiya.net',
  ].join('\n');
  ok(E.voCoordinationDraftingWords(messageIds) === 0,
    'base64 and Message-ID fragments are not drafting words');
  ok(E.voCoordinationDraftingWords(pages['149']) < E.VO_COORDINATION_MIN_DRAFTING_WORDS,
    'the DKIM page (p. 149) carries no drafting to compare');

  const pair = [pages['148'], pages['226']];
  ok(of(D.D09A_DETECT_COORDINATION_NEAR_DUP, pair, 'CT55').length === 0,
    'CT55 silent: two email pages sharing only header furniture (pp. 148/226) are not coordinated drafting');
}

// ---- §3 A furniture sequence is never the proof of coordination -----------
{
  const re = E.VO_TRANSPORT_FURNITURE_RE;
  ok(re.test('received from as4p190ca0010 eurp190 prod outlook'),
    'a Received-chain shingle is furniture');
  ok(re.test('dkim signature bh value verified'), 'a DKIM shingle is furniture');
  ok(re.test('drive folder sealed files https'), 'a signature-block shingle is furniture');
  ok(re.test('verum omnis sealed original seal sha'), 'a seal-footer shingle is furniture');
  ok(!re.test('the landlord issued the notice to vacate the premises'),
    'drafted prose is not furniture');
}

// ---- §4 A file is not an asset (CT06) -------------------------------------
{
  // The run's own pair: "my forensic file" (p. 22) against the entity's
  // "forensic format" (p. 23).
  const fp = of(D.D06B_DETECT_OWNERSHIP_ATTRIBUTION_CONFLICT, [
    'Southbridge Legal first admitted the validity of my forensic file, then abandoned their mandate and suppressed the filings.',
    'All exhibits were produced in the Verum Omnis forensic format prescribed by the platform for sealed bundles.',
  ], 'CT06');
  ok(fp.length === 0, 'CT06 silent: "my forensic file" against "the forensic format" is two documents, not one asset');

  ok(E.VO_CT06_CONTAINER_HEAD['file'] === 1 && E.VO_CT06_CONTAINER_HEAD['document'] === 1,
    'container head nouns are recognised');
  ok(!E.VO_CT06_CONTAINER_HEAD['camera'], 'a concrete asset is not a container');

  const real = of(D.D06B_DETECT_OWNERSHIP_ATTRIBUTION_CONFLICT, [
    'He stated in his message that it was my camera, valued at approximately R7,000.',
    'The Sunbird Packaging camera was recorded as company property in the asset register kept at the office.',
  ], 'CT06');
  ok(real.some(f => f.severity >= 3), 'CT06 control: the genuine same-asset conflict is still kept');
}


// ---- Seal footer verify pointer (23 Dec 2026, PR #460) --------------------------
// The footer points the reader to the verify page. Since protocol v3-4 (24 December
// 2026) it holds "verumglobal.foundation/verify.html", the timestamp and "Patent Pending".
// The timestamp part said "Anchoring: not performed" until 25 December 2026, which was
// wrong for a file that had its .ots receipt. Files sealed before carry that, "OpenTimestamps"
// or, for a day, "OpenTimestamps: verify at /verify": the stripper knows all four.
{
  const sealHtml = fs.readFileSync(new URL('../seal-document.html', import.meta.url),'utf8');
  const report = fs.readFileSync(new URL('../forensic-report.js', import.meta.url),'utf8');
  const NOW = 'verumglobal.foundation/verify.html  |  With its .ots receipt, anchored to the Bitcoin blockchain (confirmation normally takes a couple of hours)  |  Patent Pending', DEC25 = 'verumglobal.foundation/verify.html  |  Anchored once its .ots receipt is issued (Bitcoin normally confirms within a couple of hours of sealing)  |  Patent Pending', BEFORE = 'verumglobal.foundation/verify.html  |  Anchoring: not performed  |  Patent Pending';
  ok(sealHtml.includes("var siteTxt = '" + NOW + "';") && report.includes("['" + NOW + "'"), 'the document footer and the report footer both point to the verify page');
  ok(!sealHtml.includes("'" + BEFORE + "'") && !report.includes("'" + BEFORE + "'"), 'no footer says that anchoring was not performed: the receipt is asked for after the footer is drawn');
  const E = require('../forensic-engine-page.js');
  for (const line of [NOW, DEC25, DEC25.replace('once its .ots receipt is issued', 'by its .ots receipt'), BEFORE, 'verumglobal.foundation  |  OpenTimestamps  |  Patent Pending', 'verumglobal.foundation  |  OpenTimestamps: verify at /verify  |  Patent Pending']) {
    const s = E.voStripSealFurniture('Clause 3 applies. PRIVATE SEAL — FREE TIER ' + line + ' Clause 4 applies.');
    ok(!/verumglobal\.foundation|OpenTimestamps|verify at|Anchoring|Anchored|receipt|Bitcoin|Patent\s+Pending/i.test(s), 'the footer line is stripped as seal furniture: ' + JSON.stringify(s));
    ok(/Clause 3 applies\./.test(s) && /Clause 4 applies\./.test(s), 'the text around the footer line is kept');
  }
  ok(/verify at \/verify/.test(E.voStripSealFurniture('Please verify at /verify before relying on the copy.')), 'the words "verify at /verify" outside a footer are not stripped');
  ok(/Anchored once its \.ots receipt is issued/.test(E.voStripSealFurniture('The letter was Anchored once its .ots receipt is issued (Bitcoin normally confirms within a couple of hours of sealing), says the witness.')), 'the same words in a witness statement are not stripped');
  const band = (site) => 'PRIVATE SEAL — FREE TIER ' + site + ' VERUM OMNIS SEALED ORIGINAL | Seal: VO-EFEFEFEFEFEF | SHA-512: cdcdcdcdcdcdcdcd... | 23/12/2026 12:00:05 Africa/Johannesburg | 2/9';
  ok(E.voIsFooterOnlyPage(band('verumglobal.foundation  |  OpenTimestamps: verify at /verify  |  Patent Pending')), 'a page that holds only that footer is still a footer-only page (review of PR #460)');
  ok(E.voIsFooterOnlyPage(band(NOW)) && E.voIsFooterOnlyPage(band(DEC25)) && E.voIsFooterOnlyPage(band(BEFORE)), 'and so is one with the present footer or an earlier one');
}

console.log('\n[transport-furniture] PASS=' + pass + ' FAIL=' + fail);
if (fail) process.exit(1);
console.log('[transport-furniture] ALL GREEN');
