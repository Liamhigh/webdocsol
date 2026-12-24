/**
 * The two sealing modes and what the cloud-assisted one discloses (Phase 2 of
 * the December 2026 contradiction-extraction audit; ENGINE.md §12.51). The
 * founder's 7 September ruling stands: two modes, no switches, and the mode
 * card is the disclosure. So the disclosure must be true. Every size the
 * forensic-report panel states is read here from the constant that enforces
 * it, so the text cannot drift from the code again: the panel said "up to
 * 64,000 characters of page-tagged sealed bundle text" while the page sent up
 * to 196,000 (VO_HUMAN_RECORD_CHARS, raised after the Greensky 332-page re-run).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

let pass = 0, fail = 0;
const ok = (c, n) => { if (c) pass++; else { fail++; console.error('  FAIL: ' + n); } };

console.log('======================================================');
console.log('RUN  mode-disclosure.test.mjs');
console.log('======================================================\n');

const html = fs.readFileSync(path.join(root, 'seal-document.html'), 'utf8');
const worker = fs.readFileSync(path.join(root, 'worker', 'verum-rules.js'), 'utf8');
// Page code only: the inlined engine and report carry unrelated numbers.
const pageOnly = html.replace(/\/\* VO-INLINE:([a-z.-]+):START \*\/[\s\S]*?\/\* VO-INLINE:\1:END \*\//g, '');
const plain = (s) => s.replace(/<[^>]+>/g, '').replace(/&middot;/g, '\u00b7').replace(/\s+/g, ' ');
const num = (name, src = pageOnly) => {
  const m = new RegExp('var ' + name + ' = ([0-9.e]+)(?: \\* 1024)?;').exec(src);
  return m ? Number(m[1]) : NaN;
};
const fmt = (n) => n.toLocaleString('en-US');

// 1. The two cards name the modes.
const sealOnly = /<button[^>]*id="modeSealOnly"[^>]*>([\s\S]*?)<\/button>/.exec(html);
const forensic = /<button[^>]*id="modeForensic"[^>]*>([\s\S]*?)<\/button>/.exec(html);
ok(sealOnly && forensic, 'both mode cards are on the page');
const so = sealOnly ? plain(sealOnly[1]) : '', fo = forensic ? plain(forensic[1]) : '';
ok(/On this device \u00b7 your document is never sent/.test(so), 'the Seal document card says the document is never sent: ' + so.slice(0, 80));
ok(/Cloud-assisted \u00b7 bounded text goes to AI services/.test(fo), 'the forensic-report card is named cloud-assisted: ' + fo.slice(0, 80));
ok(/Seal document \(default\)/.test(so) && /Seal document with forensic report/.test(fo), 'the button names the rest of the site uses are unchanged');
// The fingerprint does leave, for the timestamp, so "nothing leaves this device" was not true.
ok(/only its fingerprint \(SHA-256\) is sent to the public OpenTimestamps servers/.test(so) && !/air-gapped|nothing leaves/i.test(plain(html.replace(/<script[\s\S]*?<\/script>/g, ' '))), 'the card names the one thing that is sent, and no line of the page says nothing is');
ok(/DeepSeek/.test(fo) && /Mistral/.test(fo) && /Cloudflare Workers AI/.test(fo), 'the cloud-assisted card names every provider (DeepSeek, Mistral, Cloudflare Workers AI)');
ok(!/<input[^>]+type="checkbox"[^>]*>/.test((sealOnly || [''])[0] + (forensic || [''])[0]), 'no switch on the cards (7 September ruling: the card is the disclosure)');

// 2. The panel's figures are the enforcing constants.
const panelM = /<div id="aiReviewSection"[^>]*>([\s\S]*?)<label/.exec(html);
const panel = panelM ? plain(panelM[1]) : '';
ok(/^\s*\S*\s*Cloud-assisted mode: what "Seal document with forensic report" does\./.test(panel), 'the panel opens by naming the cloud-assisted mode');
{
  const classify = /fullSample\.slice\(0, (\d+)\);\s*\n\s*if \(!sample\)/.exec(pageOnly) || /var sample = fullSample\.slice\(0, (\d+)\)/.exec(pageOnly);
  const c = classify ? Number(classify[1]) : NaN;
  ok(c === 4000, 'classification sends the first ' + c + ' characters');
  ok(panel.includes('up to ' + fmt(c) + ' characters from the first pages for classification'), 'panel states the classification limit (' + fmt(c) + ')');
}
const checks = [
  ['VO_HUMAN_EXCERPT_CHARS', (n) => 'up to ' + fmt(n) + ' characters around each narrative section\'s findings'],
  ['VO_HUMAN_RECORD_CHARS', (n) => 'up to ' + fmt(n) + ' characters of page-tagged sealed bundle text'],
  ['VO_HUMAN_FINDINGS_JSON_CHARS', (n) => 'the findings JSON up to ' + fmt(n) + ' characters'],
  ['VO_HUMAN_TECH_REPORT_CHARS', (n) => 'the technical report text up to ' + fmt(n) + ' characters'],
  ['AI_SWEEP_WINDOW_CHARS', (n) => 'windows of about ' + fmt(n) + ' characters for the Brain 9 sweep'],
  ['AI_SWEEP_MAX_WINDOWS', (n) => 'at most ' + n + ' windows'],
];
for (const [name, text] of checks) {
  const n = num(name);
  ok(Number.isFinite(n) && n > 0, name + ' is defined in the page (' + n + ')');
  ok(Number.isFinite(n) && panel.includes(text(n)), 'panel states ' + name + ' as "' + (Number.isFinite(n) ? text(n) : '?') + '"');
}
ok(!/64,000/.test(panel), 'the stale "64,000" bundle-text figure is gone');
ok(/about 11,000 characters, at most 16 windows/.test(panel), 'the Brain 9 summary line agrees with the sweep constants');

// 3. What the page sends is what the Worker accepts (the panel states the page's figure).
const wnum = (name) => { const m = new RegExp('var ' + name + ' = ([0-9.]+)e3;').exec(worker); return m ? Number(m[1]) * 1000 : NaN; };
ok(wnum('MAX_HUMAN_RECORD') >= num('VO_HUMAN_RECORD_CHARS'), 'the Worker accepts the full bundle text the page sends (' + wnum('MAX_HUMAN_RECORD') + ' >= ' + num('VO_HUMAN_RECORD_CHARS') + ')');
ok(wnum('MAX_HUMAN_EXCERPT') === num('VO_HUMAN_EXCERPT_CHARS'), 'excerpt cap agrees between page and Worker');
ok(wnum('MAX_HUMAN_FINDINGS_JSON') === num('VO_HUMAN_FINDINGS_JSON_CHARS'), 'findings-JSON cap agrees between page and Worker');
ok(wnum('MAX_HUMAN_TECH_REPORT') === num('VO_HUMAN_TECH_REPORT_CHARS'), 'technical-report cap agrees between page and Worker');

// 4. The privacy lines stay.
ok(/GPS position, device and sealer identity are never sent; the country the position lies in may be/.test(panel), 'the panel says GPS position, device and sealer identity are never sent, and that the country may be');
ok(/choose Seal document instead: the document never leaves the device/.test(panel), 'the panel points sensitive matters to the mode that keeps the document on the device');

console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
