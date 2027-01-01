// The seal and verify audit of 24 December 2026: every page claim was tried on the
// live site. Each check below names what was wrong. The two-page flow itself (a changed
// copy, a voice note and its certificate) runs in tests/browser/seal-verify.spec.mjs.
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';

const read = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL: ' + m); } };
const html = read('seal-document.html'), verify = read('verify.html'), worker = read('worker/verum-rules.js');
const cut = (src, a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); if (i < 0 || j < 0) throw new Error('missing: ' + a); return src.slice(i, j); };
const run = (code, names, ctx) => { vm.createContext(ctx); vm.runInContext(code + '\nthis.out = {' + names + '};', ctx); return ctx.out; };

// 1. The page says the position and the device are never sent. They were.
{
  const src = cut(html, 'function voAiBody(', 'async function aiApiPost(');
  const { voAiBody } = run(src, 'voAiBody', { JSON, gpsCoords: { lat: '-29.123400', lng: '30.654321', accuracy: 12 } });
  const line = 'Sealing location (GPS): -29.123400, 30.654321 ± 12 m \u2014 captured on the sealing device at seal time and recorded in the seal metadata.';
  const sent = voAiBody({ metadata: { gps: '-29.123400,30.654321', lat: -29.1234 }, technicalReport: 'Before. ' + line + ' After.', json: '{"gps":"-29.1234,30.654321"}', amount: 'R30,654.32', list: ['30.6543'] });
  ok(!/29\.1234|30\.6543/.test(sent), 'no form of the position is left in an AI request: ' + sent);
  ok(!/captured on the sealing device|± 12 m/.test(sent) && /Before\. {1,2}After\./.test(sent), 'the report\'s location sentence is taken out whole and the text around it stays');
  ok(sent.includes('R30,654.32'), 'an amount that looks a little like it is not touched');
  const none = run(src, 'voAiBody', { JSON, gpsCoords: null }).voAiBody;
  const payload = { a: 'Sealing location (GPS): as the document says', n: 30.654321, z: null };
  ok(none(payload) === JSON.stringify(payload), 'with no position given, the request is exactly what it was');
  ok(/body: body,\s*\n\s*signal: ctrl\.signal/.test(cut(html, 'async function aiApiPost(', '// Gatekeep advisory:')), 'every AI call goes out through that one exit');
  const narrate = cut(html, 'async function aiNarrateReport', "aiApiPost('/api/v1/ai/narrate'");
  ok(!/metadata\.(gps|gpsAccuracy|device)\b/.test(narrate), 'the narrator is not given the position or the device');
  ok(!/data\.(gps|gpsAccuracy|device)\b/.test(worker) && !/GPS, device, verification/.test(worker), 'the Worker passes neither to a model, whatever a client sends');
}

// 2. A password on voice notes was ignored: the ZIP came out unlocked.
{
  const zip = createRequire(import.meta.url)('../seal-share-bundle.js');
  const box = { passwordToggle: { checked: true }, docPassword: { value: 'long enough' }, docPasswordConfirm: { value: 'long enough' } };
  const ctx = { document: { getElementById: (id) => box[id] }, window: { VoSealShareBundle: { inspectZip: zip.inspectZip } }, Blob, console };
  const { voChosenPassword, voLockedZip } = run(cut(html, 'async function voLockedZip(', 'async function voSealAudioBatch('), 'voChosenPassword, voLockedZip', ctx);
  ok(voChosenPassword() === 'long enough', 'the password in both boxes is the password used');
  for (const [a, b, why] of [['', '', 'empty'], ['short', 'short', 'too short'], ['long enough', 'long enougH', 'do not match']]) {
    box.docPassword.value = a; box.docPasswordConfirm.value = b;
    let said = ''; try { voChosenPassword(); } catch (e) { said = e.message; }
    ok(said.includes(why), 'a password that cannot be used stops the run (' + why + ')');
  }
  box.passwordToggle.checked = false;
  ok(voChosenPassword() === null, 'protection that is off asks for nothing');
  const entries = [{ name: 'note.opus', bytes: new Uint8Array([1, 2, 3]) }];
  ctx.window.VoSealShareBundle.buildBundle = async (e) => zip.buildBundle(e, null);
  ok(await voLockedZip(entries, 'long enough') === null, 'a ZIP that did not come out locked is not handed over');
  const batch = cut(html, 'async function voSealAudioBatch(', '\nfunction ');
  ok(batch.indexOf('zipPassword = voChosenPassword()') > 0 && batch.indexOf('zipPassword = voChosenPassword()') < batch.indexOf('computeSHA512'), 'the password is checked before any recording is sealed');
  ok(/await voBuildRecordingsZip\(shareEntries, zipPassword\)/.test(batch)
    && /return password \? await voLockedZip\(entries, password\) : voZipBundle\(entries\);/.test(html), 'the ZIP to send is locked when a password is set');
  ok(batch.indexOf('shareEntries.push({ name: reportFileName') < batch.indexOf('await voBuildRecordingsZip(shareEntries, zipPassword)'),
    'the recordings ZIP is built only after the sealed report is added to it');
  ok(/voZipHolds\(shareZip, wanted\[wi\]/.test(batch), 'the ZIP is checked to hold the report before it is offered');
}

// 3. A recording with no speech in it got "I'm sorry" about a hundred times as its transcript.
{
  const { voTranscriptLoops: loops } = run(cut(html, 'function voTranscriptLoops(', '// The voice-note files as one ZIP'), 'voTranscriptLoops', {});
  ok(loops("I'm sorry, ".repeat(40)) && loops('Thank you. ' + 'you '.repeat(60)), 'one phrase over and over is not a transcript');
  ok(!loops('No, no, no, no, no. I told you on Monday that the deposit was paid and you said you would send the receipt.'), 'a person who repeats a word keeps their transcript');
  ok(!loops('The deposit was paid on Monday. ' .repeat(3)) && !loops('') && !loops(null), 'three repeats, or no text, are left alone');
}

// 4. The code on every page was too fine to scan, and a wide cover had none.
{
  const link = run(cut(html, 'function voPageCodeLink(', 'function buildQrPayload('), 'voPageCodeLink', { utf8ToBase64: (t) => Buffer.from(t).toString('base64') }).voPageCodeLink('ab'.repeat(64), 'VO-ABCDEF123456');
  ok(link.startsWith('https://verumglobal.foundation/verify.html?h=' + 'ab'.repeat(16) + '&m=') && link.length < 140, 'the code on every page is a short link in the h= and m= form: ' + link.length + ' characters');
  ok(JSON.parse(Buffer.from(decodeURIComponent(link.split('&m=')[1]), 'base64')).sealId === 'VO-ABCDEF123456', 'it names the seal');
  ok((html.match(/await voPageCode\(/g) || []).length === 6, 'the document, the voice report and the four sealed reports all print it');
  ok(/pageH\) \* 0\.082, 46\)/.test(html), 'and the panel is large enough for a phone');
  ok(/var sideQr = cW > cH \?/.test(html) && /if \(coverQrImg && sideQr\)/.test(html), 'a wide cover carries its code beside the record');
}

// 5. A sealed PDF with a changed amount was called "not a tamper finding".
{
  ok(!/not a tamper finding/i.test(cut(verify, 'function showRewritten(', 'function sealHashCards(')), 'the page never says that about a changed file');
  ok(/hits\.length !== 1\) return \{ feasible: false, rewritten: true \}/.test(verify), 'a seal record that is not in its one place means the file was written again');
  ok(/v2\.rewritten\) \{[\s\S]{0,420}?verdict = 'TAMPERED';\s*showRewritten/.test(verify), 'and that is a changed file');
  const names = run(cut(verify, 'function asIsCertNames(', '// ===== .voice decryption'), 'asIsCertNames', {}).asIsCertNames;
  const cert = { sealId: 'VO-1', sha512: 'a'.repeat(128), otsDigest: 'b'.repeat(64) };
  ok(names(cert, 'a'.repeat(128), null) && names(cert, 'c'.repeat(128), 'b'.repeat(64)), 'a certificate names its file by SHA-512, or by the timestamped SHA-256 of a protected copy');
  ok(!names(cert, 'c'.repeat(128), 'd'.repeat(64)) && !names({ sealId: 'VO-1' }, 'c'.repeat(128), null) && !names(null, 'a'.repeat(128), null), 'and names no other');
}

// 5a. From the review of the pull request.
ok(/if \(asIs\.notPdf \? verdict === 'CERT_MATCH' : \(verdict !== 'NO_SEAL' \|\| sealIsOnCertificate\)\)/.test(verify), 'the fingerprint of a file that is not a PDF is looked up only once a certificate names it');
ok(/var text = asIs\.notPdf \? '' : new TextDecoder\('latin1'\)/.test(verify), 'and a long video is not also turned into text');

// 5b. With the box ticked, the anonymous outcome never left a page opened at www.
ok(/var FEEDBACK_PATTERNS_URL = '\/api\/v1\/feedback\/patterns';/.test(verify), 'the outcome goes to the page\'s own address, which its policy allows');
ok(/currentCustodyReceipt\.sealId !== 'NONE'/.test(verify), 'a file with no seal is not shared as "Document NONE"');

// 6. Words that were not true.
{
  ok(!/Stripe payment links not yet configured|Update STRIPE_LINKS in the code/.test(html), 'a customer is not shown instructions for a programmer');
  ok(!/monospace;">' \+ password \+ '/.test(html), 'the password is shown as text, never as markup');
  ok(!/it has no analytics scripts/.test(read('privacy.html')) && /Cloudflare, which serves the website, may add its own/.test(read('privacy.html')), 'the privacy page names the scripts Cloudflare adds');
  // The seal page once held a copy of the script Cloudflare adds to a live page, so it ran
  // whatever the Cloudflare settings were. A page saved from the live site is never committed.
  const pages = readdirSync(new URL('../', import.meta.url)).filter((f) => /\.html$/.test(f));
  ok(pages.length > 10 && !pages.some((f) => /cdn-cgi\/challenge-platform|cloudflareinsights|__CF\$cv/.test(read(f))), 'no page of ours carries a script Cloudflare injected');
  for (const f of ['index.html', 'seal-document.html', 'documents-resources.html']) ok(!/nothing leaves (?:your|this|the) device/i.test(read(f).replace(/<script[\s\S]*?<\/script>/g, ' ')), f + ' does not say nothing leaves the device');
}

// 10. A recording of 7 minutes 50 seconds was not transcribed because it was over 6 MB, a long
// transcript was printed only to its 4,000th character, and the fingerprint ran off the page
// (founder's report of 26 December 2026).
{
  const code = cut(html, 'var VO_TC_RATE', '// The recording as 16 kHz mono samples');
  const { plan, cuts, wav, clock } = run(code, 'plan: voTcPlan, cuts: voTcCuts, wav: voTcWav, clock: voTcClock', { Math, DataView, ArrayBuffer, Uint8Array, String });
  const MB = 1024 * 1024, one = (size, duration, isVideo) => plan([{ size, duration, isVideo }])[0];
  ok(one(7.2 * MB, 470).seconds === 60 && one(2 * MB, 470).seconds === 60, 'a long recording is read in pieces, whatever its size');
  ok(one(0.1 * MB, 40).seconds === 0 && one(2 * MB, null).seconds === 0, 'a short one, or a small one of unknown length, is sent as it is');
  ok(one(9 * MB, 1500).seconds > 60 && /30 minutes/.test(one(30 * MB, 1900).why), 'a longer one gets longer pieces; one over 30 minutes is not opened in the phone\'s memory');
  ok(/could not open/.test(one(9 * MB, null).why), 'what cannot be cut says why');
  ok(one(1 * MB, 30, true).video === true && !one(1 * MB, 30, true).why && /30 minutes/.test(one(30 * MB, 1900, true).why),
    'a video is planned for transcription from its sound; one over 30 minutes says why');
  const batch = Array.from({ length: 15 }, () => ({ size: 2 * MB, duration: 180 }));
  ok(plan(batch).every((p) => p.seconds === 0), 'a batch that would use up the hour in pieces is sent whole, as before');
  // 200 seconds of sound with a silence at 55 s and at 112 s.
  const pcm = new Float32Array(200 * 16000).fill(0.4);
  for (const t of [55, 112]) pcm.fill(0, t * 16000, (t + 1) * 16000);
  const c = cuts(pcm, 60);
  ok(c[0][0] === 0 && c[c.length - 1][1] === pcm.length && c.every((x, i) => i === 0 || x[0] === c[i - 1][1]), 'the pieces cover the recording without a gap or an overlap');
  ok([55, 112].every((t, i) => c[i][1] >= t * 16000 && c[i][1] <= (t + 1) * 16000), 'each cut falls in the silence');
  const w = wav(new Float32Array([0, 1, -1, 2]), 0, 4), v = new DataView(w.buffer);
  ok(w.length === 52 && v.getUint32(24, true) === 16000 && v.getInt16(46, true) === 32767 && v.getInt16(50, true) === 32767, 'a piece is a valid 16 kHz WAV and loud sound does not wrap round');
  ok(cuts(new Float32Array(1800 * 16000), 170).every((x) => (44 + (x[1] - x[0]) * 2) * 4 / 3 + 200 < 8 * MB), 'the longest piece fits in one request');
  ok(clock(0) === '0:00' && clock(119.9) === '1:59' && clock(3725) === '1:02:05', 'times read as minutes and seconds');
  const { text } = run(cut(html, 'function voReportText(', 'async function buildVoiceNoteReport'), 'text: voReportText', { String });
  ok(text('\u200ePTT-1.opus \u{1F600} R5\u202f000 caf\u00e9 \u2013 \u20ac5') === 'PTT-1.opus ? R5 000 caf\u00e9 \u2013 \u20ac5', 'invisible marks go, a picture sign becomes one ?, printable letters stay');
  const report = cut(html, 'async function buildVoiceNoteReport', '// True when a transcript is mostly');
  ok(!/substring\(0, 4000\)/.test(report) && !/mono\('SHA-512: ' \+/.test(report), 'no transcript is cut short and no fingerprint is drawn as one line');
}

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
