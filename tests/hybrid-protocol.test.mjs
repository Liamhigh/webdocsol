/**
 * Hybrid Protocol / AI Paralegal Protocol (20 December 2026).
 * The canonical five-step text and the one-sentence version are present
 * verbatim on the new page, the homepage methodology section and the report
 * methodology; the page is linked from the homepage navigation.
 */
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { ok, done } = require('./_assert.js');

const decode = (s) => s
  .replace(/<[^>]+>/g, '')
  .replace(/&amp;/g, '&').replace(/&mdash;/g, '—').replace(/&rarr;/g, '→').replace(/&rsquo;/g, '’')
  .replace(/\s+/g, ' ');

const STEPS = [
  'The human collects and seals the documents. The seal (SHA-512, anchored to the Bitcoin blockchain via OpenTimestamps when an OpenTimestamps (.ots) receipt exists; otherwise the record states "Anchoring: not performed") carries integrity and time. Authenticity never rests on the AI.',
  'The AI reads under the Constitution and does the paralegal work: extraction, chronologies, contradiction mapping, statute mapping. Every statement anchored to quoted text and page. No narrative without evidence (Prime Directive 2).',
  "The deterministic engine double-checks the AI's work. Two gates, both mandatory. (a) The anti-hallucination gate: every quotation, date, figure and page reference the AI produced is relocated in the sealed source and verified against it; anything the AI states that cannot be relocated in the sealed record never enters the report. This is Prime Directive 2 enforced mechanically — no anchor, no sentence. Where a line cannot be relocated, it is moved to the not-found register with its reason; it is never removed from the record. The finding it belongs to is kept and re-tiered or flagged. (b) The forgery-claim gate: when the AI suggests a document may be forged, altered, or suspicious, that suggestion remains a signal until the engine verifies it at the source — metadata, internal file structure, and visual forensics on the document itself. Tampering is stated as established fact only when the file's own structure proves alteration; otherwise the output records the integrity signal and directs examination of the original. The engine is the calibration, not the test.",
  'The human reviews and takes responsibility. The human is the investigator of record; the AI is the instrument.',
  'The court receives findings and reserves the verdict (Prime Directive 16). Findings are stated as fact; the verdict on any named person belongs to the court.',
];
const ONE = 'Human-fed, sealed inputs; AI as paralegal under the Constitution; the engine as verifier; findings as fact; verdicts to the court.';
const ROLE_AI = 'AI intelligence under the Constitution is the primary forensic instrument.';
const ROLE_ENGINE = 'The deterministic contradiction engine is the verification layer — the double-check.';
const DOCTRINE = 'The seal proves the documents are what they were when sealed; the AI explains what they mean; the court decides what they prove.';

console.log('RUN  hybrid-protocol.test.mjs');

const page = readFileSync('hybrid-protocol.html', 'utf8');
const pageText = decode(page);
ok(/<title>Hybrid Protocol — AI Paralegal Protocol — Verum Omnis<\/title>/.test(page), 'the Hybrid Protocol page has its title');
for (const s of STEPS) ok(pageText.includes(s), 'page carries verbatim step: ' + s.slice(0, 40));
ok(pageText.includes(ONE), 'page carries the one-sentence version');
ok(pageText.includes(ROLE_AI) && pageText.includes(ROLE_ENGINE), 'page carries both role statements');
ok(pageText.includes(DOCTRINE), 'page carries the companion doctrine statement');
ok(pageText.includes('Verum Omnis never accuses or issues verdicts.'), 'page states the neutrality line');
ok(!/does not (prove|verify) (the )?truth/i.test(pageText), 'page makes no negative seal-truth statement');
ok(!/court (endorsed|validated|approved)|judicially (validated|endorsed)/i.test(pageText), 'page implies no court endorsement');

const home = readFileSync('index.html', 'utf8');
const start = home.indexOf('id="hybrid-protocol"');
const end = home.indexOf('3.9 CRYPTOGRAPHICSEALING');
const section = decode(home.slice(start, end));
ok(start > 0 && end > start, 'homepage has the Hybrid Protocol section in the methodology area');
for (const s of STEPS) ok(section.includes(s), 'homepage section carries verbatim step: ' + s.slice(0, 40));
ok(section.includes(ONE) && section.includes(ROLE_AI) && section.includes(ROLE_ENGINE), 'homepage section carries the summary and roles');
ok((home.match(/href="\/hybrid-protocol\.html"/g) || []).length >= 3, 'homepage links the Hybrid Protocol page from navigation, section and footer');

const report = readFileSync('forensic-report.js', 'utf8');
const html = readFileSync('seal-document.html', 'utf8');
for (const s of STEPS) {
  const lit = s.replace(/'/g, "\\'");
  ok(report.includes(lit), 'report methodology carries verbatim step: ' + s.slice(0, 40));
}
ok(report.includes(ONE) && report.includes('verification layer'), 'report carries the one-sentence version and labels the engine as verification layer');
ok(html.includes('The Hybrid Protocol (AI Paralegal Protocol)'), 'the inline report copy in seal-document.html carries the Hybrid Protocol heading');

ok(readFileSync('sitemap.xml', 'utf8').includes('hybrid-protocol.html'), 'sitemap lists the Hybrid Protocol page');

// "Why the seal matters" (31 December 2026): linked from home, and within what a seal shows.
const why = decode(readFileSync('why-the-seal-matters.html', 'utf8'));
ok((home.match(/href="\/why-the-seal-matters\.html"/g) || []).length === 4 && readFileSync('sitemap.xml', 'utf8').includes('why-the-seal-matters.html'), 'homepage links "Why the seal matters" from the hero, the sealing section, the menu and the footer, and the sitemap lists it');
ok(/The seal does not say who is guilty or whether a statement is true/.test(why) && /The blockchain holds the fingerprint, not the document/.test(why) && /Once it is confirmed there, no one can change that record/.test(why), 'the page says what a seal does not decide, what the blockchain holds, and when the record is fixed');
ok(!/immutable|court[- ]?(?:approved|endorsed|validated)|proves (?:guilt|fraud)/i.test(why), 'the page claims no immutable file, court approval or proof of guilt');

// The founder's sealed Standard v2.0 is offered there with its receipt: both files must stay byte for byte as sealed.
const sealedPdf = readFileSync('Verum-Omnis-Standard-v2.0-sealed-VO-98209308AC65.pdf'), sealedOts = readFileSync('Verum-Omnis-Standard-v2.0-sealed-VO-98209308AC65.pdf.ots');
const sealedSha = createHash('sha256').update(sealedPdf).digest('hex');
ok(sealedSha === '3fedd819d2623609bbb8980c54269fabcc005f2e2a60ee91a06d3666702d8834' && sealedOts.includes(Buffer.from(sealedSha, 'hex')), 'the sealed Standard is unchanged, and its .ots receipt covers this exact file');
const whyHtml = readFileSync('why-the-seal-matters.html', 'utf8');
ok(whyHtml.includes('href="/Verum-Omnis-Standard-v2.0-sealed-VO-98209308AC65.pdf" download') && whyHtml.includes('href="/Verum-Omnis-Standard-v2.0-sealed-VO-98209308AC65.pdf.ots" download'), 'the page offers the sealed PDF and its .ots together');

ok(/Lost the \.ots\? Put the sealed PDF into the verify page and it makes a new one\. The new one carries the later date, so keep the first\./.test(why), 'a lost .ots can be made again, with the later date');

done('hybrid-protocol');
