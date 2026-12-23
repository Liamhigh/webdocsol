/**
 * Chain of Custody Transfer: QUICK SHARE PDF shares the sealed PDF itself,
 * with the verification certificate and the verification .ots; the recipient
 * can send their own certificate and .ots back; link previews carry og tags.
 *
 * navigator.share / navigator.canShare are mocked. The Chromium mock refuses
 * any file whose extension is not on Chromium's permitted list (.ots is not),
 * as Chrome on Android does.
 */
import { readFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';
import { createHash } from 'node:crypto';

let pass = 0, fail = 0;
const ok = (c, n) => { if (c) pass++; else { fail++; console.error('  FAIL: ' + n); } };
const read = (p) => readFileSync(p, 'utf8');

console.log('======================================================');
console.log('RUN  quick-share-files.test.mjs');
console.log('======================================================\n');

const verify = read('verify.html');
const seal = read('seal-document.html');

// ---- module ---------------------------------------------------------------
const ctx = { console, File, Blob, Uint8Array };
ctx.window = ctx;
vm.createContext(ctx);
vm.runInContext(read('verify-share.js'), ctx);
const S = ctx.VoVerifyShare;
ok(S && typeof S.planShare === 'function', 'VoVerifyShare.planShare is exported');

const PERMITTED_EXT = new Set(['pdf', 'txt', 'png', 'jpg', 'jpeg', 'html', 'csv', 'gif', 'webp']);
const PERMITTED_MIME = new Set(['application/pdf', 'text/plain', 'image/png', 'image/jpeg']);
function chromiumNav(opts = {}) {
  const calls = [];
  const nav = {
    calls,
    canShare(data) {
      if (opts.noFiles) return false;
      if (!data || !data.files) return true;
      return data.files.every(f => {
        const ext = f.name.slice(f.name.lastIndexOf('.') + 1).toLowerCase();
        return PERMITTED_EXT.has(ext) && PERMITTED_MIME.has(f.type);
      });
    },
    share(data) { calls.push(data); return opts.reject ? Promise.reject(opts.reject) : Promise.resolve(); }
  };
  if (opts.noShare) { delete nav.share; delete nav.canShare; }
  return nav;
}

const pdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 1, 2, 3, 250, 0, 9]);
const certBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x63, 0x65, 0x72, 0x74]);
const otsBytes = new Uint8Array([0x00, 0x4f, 0x70, 0x65, 0x6e, 0x54, 0x69, 0x6d, 0x65, 0x73, 0x74, 0x61, 0x6d, 0x70, 0x73, 0x00, 0x50, 0x72, 0x6f, 0x6f, 0x66]);
const sha = (b) => createHash('sha256').update(Buffer.from(b)).digest('hex');
const parts = () => ({
  pdf: S.makeFile(pdfBytes, S.sealedPdfName('WhatsApp Scan 07 October 2026.pdf', 'VO-7F2C6814F2AE'), 'application/pdf'),
  certificate: S.makeFile(certBytes, S.certificateName('VO-7F2C6814F2AE', 'sender'), 'application/pdf'),
  ots: S.makeFile(otsBytes, 'vo-verification-abc123def456.ots', 'application/octet-stream')
});

// ---- names ----------------------------------------------------------------
ok(S.sealedPdfName('WhatsApp Scan 07 October 2026.pdf', 'VO-1') === 'WhatsApp Scan 07 October 2026.pdf', 'original PDF file name kept');
ok(S.sealedPdfName('bundle.voice', 'VO-1') === 'bundle.pdf', 'decrypted .voice shared under its .pdf name');
ok(S.sealedPdfName('', 'VO-1') === 'VO-1.pdf', 'missing name falls back to the seal ID');
ok(S.certificateName('VO-7F2C6814F2AE', 'sender') === 'VO-7F2C6814F2AE-verification-certificate.pdf', 'sender certificate name matches the download name');
ok(S.certificateName('VO-7F2C6814F2AE', 'recipient') === 'VO-7F2C6814F2AE-recipient-verification-certificate.pdf', 'recipient certificate has its own name');

// ---- sender plan on Android Chrome ------------------------------------------
{
  const nav = chromiumNav();
  const p = parts();
  const plan = S.planShare(nav, p, 'sender');
  ok(plan.mode === 'files', 'Android Chrome: files can be shared');
  ok(plan.files[0] === p.pdf, 'the sealed PDF is the first shared file, the same File object');
  ok(plan.files.some(f => f === p.certificate), 'the verification certificate PDF is shared');
  ok(plan.ots === 'txt', 'Chromium refuses .ots, so the .ots travels as .ots.txt');
  const carried = plan.files.find(f => /\.ots\.txt$/.test(f.name));
  ok(carried && carried.name === 'vo-verification-abc123def456.ots.txt', 'carried receipt keeps the .ots name plus .txt');
  const got = new Uint8Array(await carried.arrayBuffer());
  ok(sha(got) === sha(otsBytes), 'carried receipt bytes are identical to the verification .ots');
  const pdfGot = new Uint8Array(await plan.files[0].arrayBuffer());
  ok(sha(pdfGot) === sha(pdfBytes) && plan.files[0].type === 'application/pdf', 'sealed PDF bytes unchanged, type application/pdf');
  const note = S.describePlan(plan, 'sender');
  ok(/\.ots\.txt/.test(note) && /rename/i.test(note), 'note tells the user about the .ots.txt copy');
}

// ---- a browser that accepts .ots shares it natively --------------------------
{
  const nav = { share() {}, canShare() { return true; } };
  const plan = S.planShare(nav, parts(), 'sender');
  ok(plan.ots === 'native' && plan.files.length === 3 && /\.ots$/.test(plan.files[2].name), 'browser accepting .ots: PDF + certificate + .ots');
}

// ---- .ots not ready -----------------------------------------------------------
{
  const nav = chromiumNav();
  const p = parts(); p.ots = null; p.otsPending = true;
  const plan = S.planShare(nav, p, 'sender');
  ok(plan.mode === 'files' && plan.files.length === 2 && plan.ots === 'missing', 'pending .ots: shares PDF + certificate without it');
  ok(/not ready yet/.test(S.describePlan(plan, 'sender')), 'pending .ots: the page says so');
}

// ---- recipient ------------------------------------------------------------------
{
  const nav = chromiumNav();
  const p = parts();
  p.certificate = S.makeFile(certBytes, S.certificateName('VO-7F2C6814F2AE', 'recipient'), 'application/pdf');
  const plan = S.planShare(nav, p, 'recipient');
  ok(plan.mode === 'files' && !plan.files.some(f => f === p.pdf), 'recipient sends certificate and .ots, not the sealed PDF');
  ok(plan.files[0].name === 'VO-7F2C6814F2AE-recipient-verification-certificate.pdf', 'recipient certificate first');
  const text = S.recipientText('VO-7F2C6814F2AE', 'https://www.verumglobal.foundation/verify.html?seal=VO-7F2C6814F2AE', { verifiedAtUtc: '2026-12-23T14:00:00.000Z', location: '-30.800000, 30.370000', ots: 'txt', otsName: 'x.ots.txt' });
  ok(text.includes('VO-7F2C6814F2AE') && text.includes('2026-12-23T14:00:00.000Z') && text.includes('-30.800000, 30.370000') && text.includes('https://www.verumglobal.foundation/verify.html'), 'recipient text names seal, verification time, opted-in location and link');
}

// ---- desktop / no file sharing ------------------------------------------------
{
  for (const nav of [chromiumNav({ noFiles: true }), chromiumNav({ noShare: true }), {}]) {
    const plan = S.planShare(nav, parts(), 'sender');
    ok(plan.mode === 'download' && plan.files.length === 3 && /\.ots$/.test(plan.files[2].name), 'no file sharing: download PDF, certificate and the real .ots');
  }
  const plan = S.planShare({}, parts(), 'sender');
  ok(/downloaded/.test(S.describePlan(plan, 'sender')) && /link was copied/.test(S.describePlan(plan, 'sender')), 'download fallback message is clear');
}

// ---- share text ---------------------------------------------------------------
{
  const t = S.senderText('VO-7F2C6814F2AE', 'https://www.verumglobal.foundation/verify.html?seal=VO-7F2C6814F2AE&hash=fc50', { ots: 'txt', otsName: 'a.ots.txt' });
  ok(t.includes('VO-7F2C6814F2AE') && t.includes('https://www.verumglobal.foundation/verify.html?seal=VO-7F2C6814F2AE'), 'sender text names the seal ID and the verify link');
  ok(/sealed PDF/.test(t) && /certificate/.test(t), 'sender text says the sealed PDF and certificate are attached');
}

// ---- page wiring ----------------------------------------------------------------
{
  const shareFn = verify.slice(verify.indexOf('function voShareBundle(role)'), verify.indexOf('function voDownloadAll('));
  ok(shareFn.length > 100, 'voShareBundle present');
  ok(!/\bawait\b/.test(shareFn.slice(0, shareFn.indexOf('navigator.share(data)'))), 'nothing is awaited before navigator.share (tap stays fresh)');
  ok(/function quickSharePdf\(\) \{ voShareBundle\('sender'\); \}/.test(verify), 'QUICK SHARE PDF shares the files');
  ok(/function sendVerificationBack\(\) \{ voShareBundle\('recipient'\); \}/.test(verify), 'Send my verification back shares the recipient files');
  ok(verify.includes('id="sendBackBtn"') && verify.includes('Send my verification back'), 'recipient button is in the page');
  ok(/new File\(\[currentPdfBlob\], name, \{ type: 'application\/pdf' \}\)/.test(verify), 'shared PDF is built from the uploaded bytes');
  ok(verify.includes('<script src="/verify-share.js?v=1.0.0-20261223"><\/script>'), 'verify page loads verify-share.js');
  ok(existsSync('verify-share.js'), 'verify-share.js exists');
  const box = verify.slice(verify.indexOf('id="chainBox"'), verify.indexOf('id="chainShareNote"'));
  const steps = [...box.matchAll(/<div class="step-val">([^<]+)<\/div>/g)].map(m => m[1]);
  ok(JSON.stringify(steps) === JSON.stringify(['Verify', 'Share the sealed PDF and certificate', 'Recipient verifies', 'Recipient sends their certificate back']), 'step labels: ' + steps.join(' | '));
  ok(!/Quick Share \/ Nearby|Same Sealed PDF/.test(box), 'old step labels removed');
}

// ---- certificate records verification time and opted-in location ---------------
{
  const facts = verify.slice(verify.indexOf('function voCertificateFacts()'), verify.indexOf('async function downloadVerifyCertificate()'));
  ok(/checkedAtUtc: r\.verifiedAtUtc/.test(facts), 'certificate carries the verification time');
  ok(/r\.location && r\.location\.captured/.test(facts), 'certificate carries the location only when opted in and captured');
  ok(/gpsWanted/.test(verify), 'share waits for the custody record when location was opted in');
}

// ---- link previews ---------------------------------------------------------------
for (const [name, html, path] of [['verify', verify, '/verify'], ['seal', seal, '/seal-document']]) {
  const head = html.slice(0, html.indexOf('<style'));
  for (const tag of ['name="description"', 'property="og:title"', 'property="og:description"', 'property="og:image"', 'property="og:url"']) {
    ok(head.includes(tag), name + ' page: ' + tag + ' is in the head before the style block');
  }
  ok(head.includes('property="og:url" content="https://www.verumglobal.foundation' + path + '"'), name + ' page: og:url');
  ok(head.includes('property="og:image" content="https://www.verumglobal.foundation/images/logo-full.png"'), name + ' page: og:image uses the existing logo');
  const d = /property="og:description" content="([^"]+)"/.exec(head);
  ok(d && !/[{};]/.test(d[1]) && d[1].length > 40, name + ' page: og:description is prose, not CSS');
}
ok(existsSync('images/logo-full.png'), 'og:image asset exists');


// ---- large bundles: sender's own cloud storage, no server ----------------------
{
  const MB = 1024 * 1024;
  ok(S.LARGE_BUNDLE_BYTES === 20 * MB, 'large-bundle threshold is 20 MB');
  ok(S.isLargeBundle([{ size: 20 * MB }]) === false, 'exactly 20 MB is not large');
  ok(S.isLargeBundle([{ size: 20 * MB + 1 }]) === true, 'just over 20 MB is large');
  ok(S.isLargeBundle([{ size: 19 * MB }, { size: 0.9 * MB }, { size: 0.2 * MB }]) === true, 'sealed PDF + certificate + .ots are added together');
  ok(S.isLargeBundle([{ size: 5 * MB }, null, undefined]) === false, 'small bundle is not large; missing parts ignored');
  ok(S.largeBundleNote([{ size: 5 * MB }]) === '', 'small bundle: no large note');
  const n = S.largeBundleNote([{ size: 24 * MB }, { size: 1 * MB }]);
  ok(n.includes('Too big for email? Choose Drive (or any cloud app) in the share sheet, then send the recipient the Drive link.'), 'large note has the requested wording');
  ok(/download the original file/.test(n) && /verify it on this site/.test(n) && /bytes unchanged/.test(n), 'large note tells the recipient to download the original and verify it');
  ok(n.includes('25.0 MB'), 'large note states the total size');
  ok(verify.includes('id="largeBundleNote"') && verify.includes('voUpdateLargeBundleNote()'), 'verify page has the large-bundle note and updates it');
  ok(verify.includes('id="downloadAllBtn"') && verify.includes('onclick="downloadAllBundle()"') && /Download all<\/button>/.test(verify), 'Download all button present');
  const dl = verify.slice(verify.indexOf('function downloadAllBundle()'), verify.indexOf('window.downloadAllBundle'));
  ok(/voSharePdfFile\(\)/.test(dl) && /voDownloadFile/.test(dl), 'Download all saves the uploaded sealed PDF bytes');
  ok(!/client_secret/i.test(verify + read('verify-share.js')), 'no client secret anywhere (browser token client only)');
}

// ---- Upload to my Google Drive (mocked Google) ---------------------------------
{
  ok(S.VO_GOOGLE_CLIENT_ID === '', 'VO_GOOGLE_CLIENT_ID is present and empty for now');
  ok(S.driveEnabled('') === false && S.driveEnabled('   ') === false && S.driveEnabled(undefined) === false, 'empty client ID: Drive button disabled');
  ok(S.driveEnabled('123-abc.apps.googleusercontent.com') === true, 'client ID set: Drive enabled');
  ok(S.DRIVE_SCOPE === 'https://www.googleapis.com/auth/drive.file', 'scope is drive.file only');
  ok(verify.includes('id="driveUploadBtn" style="display:none"'), 'Drive button is hidden in the markup until a client ID is set');
  ok(/b\.style\.display = voDriveClientId\(\) \? '' : 'none'/.test(verify), 'Drive button shown only when the client ID is set');
  ok(verify.includes("scope: window.VoVerifyShare.DRIVE_SCOPE") && verify.includes('initTokenClient'), 'page uses the GIS token client with the drive.file scope');
  ok(verify.includes("'https://accounts.google.com/gsi/client'") && !/<script[^>]+accounts\.google\.com/.test(verify), 'Google script loaded on demand only');
  const csp = (/Content-Security-Policy" content="([^"]+)"/.exec(verify) || [])[1] || '';
  ok(/script-src[^;]*https:\/\/accounts\.google\.com\/gsi\/client/.test(csp), 'CSP script-src allows Google Identity Services');
  ok(/connect-src[^;]*https:\/\/www\.googleapis\.com/.test(csp) && /connect-src[^;]*https:\/\/accounts\.google\.com/.test(csp), 'CSP connect-src allows Drive API and Google sign-in');
  ok(/frame-src[^;]*https:\/\/accounts\.google\.com\/gsi\//.test(csp), 'CSP frame-src allows Google sign-in');

  const calls = [];
  let n = 0;
  const mockFetch = async (url, opts = {}) => {
    calls.push({ url, method: opts.method, headers: opts.headers || {}, body: opts.body });
    const json = (o, headers = {}) => ({ ok: true, status: 200, headers: { get: (k) => headers[k] ?? null }, json: async () => o, text: async () => JSON.stringify(o) });
    if (url.startsWith('https://www.googleapis.com/drive/v3/files?fields=')) return json({ id: 'FOLDER1', webViewLink: 'https://drive.google.com/drive/folders/FOLDER1' });
    if (url.startsWith('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable')) { n++; return json({}, { Location: 'https://www.googleapis.com/upload/session/' + n }); }
    if (url.startsWith('https://www.googleapis.com/upload/session/')) {
      const k = url.split('/').pop();
      return json({ id: 'FILE' + k, name: 'f' + k, webViewLink: 'https://drive.google.com/file/d/FILE' + k + '/view', webContentLink: 'https://drive.google.com/uc?id=FILE' + k + '&export=download' });
    }
    if (/\/permissions$/.test(url)) return json({ id: 'anyoneWithLink' });
    return { ok: false, status: 404, headers: { get: () => null }, text: async () => 'unexpected ' + url };
  };
  const p = parts();
  const res = await S.uploadBundleToDrive({ token: 'tok', files: [p.pdf, p.certificate, p.ots], folderName: 'Verum Omnis sealed VO-7F2C6814F2AE', fetch: mockFetch });
  ok(calls.length === 8, 'folder + 3 resumable starts + 3 uploads + permission = 8 calls, got ' + calls.length);
  ok(calls.every(c => c.headers.Authorization === 'Bearer tok' || /upload\/session/.test(c.url)), 'every Drive call carries the user token');
  const folderBody = JSON.parse(calls[0].body);
  ok(folderBody.mimeType === 'application/vnd.google-apps.folder' && folderBody.name === 'Verum Omnis sealed VO-7F2C6814F2AE', 'a folder is created in the user\'s Drive');
  const puts = calls.filter(c => c.method === 'PUT');
  ok(puts.length === 3 && puts[0].body === p.pdf, 'sealed PDF uploaded as the same File (exact bytes)');
  ok(sha(new Uint8Array(await puts[0].body.arrayBuffer())) === sha(pdfBytes), 'uploaded sealed PDF bytes unchanged');
  ok(puts[2].body === p.ots && /\.ots$/.test(puts[2].body.name), 'the real .ots (not the .txt copy) goes to Drive');
  const starts = calls.filter(c => /uploadType=resumable/.test(c.url)).map(c => JSON.parse(c.body));
  ok(starts.every(b => b.parents[0] === 'FOLDER1'), 'files are placed in the folder');
  const perm = calls.find(c => /\/permissions$/.test(c.url));
  ok(/files\/FOLDER1\/permissions$/.test(perm.url) && JSON.stringify(JSON.parse(perm.body)) === JSON.stringify({ role: 'reader', type: 'anyone' }), 'folder gets anyone-with-the-link view permission');
  ok(res.folderLink === 'https://drive.google.com/drive/folders/FOLDER1', 'folder share link returned');
  ok(res.pdfWebContentLink === 'https://drive.google.com/uc?id=FILE1&export=download', 'sealed PDF webContentLink returned');
  const lt = S.driveLinkText(res.folderLink, 'VO-7F2C6814F2AE');
  ok(lt.startsWith('Download the original sealed file from Drive and verify it at verumglobal.foundation/verify') && lt.includes(res.folderLink), 'Drive link text is the requested wording plus the link');

  let failed = false;
  try { await S.uploadBundleToDrive({ token: 'tok', files: [p.pdf], fetch: async () => ({ ok: false, status: 403, headers: { get: () => null }, text: async () => 'denied' }) }); } catch (e) { failed = /403/.test(e.message); }
  ok(failed, 'a Drive error is reported');
  let noTok = false;
  try { await S.uploadBundleToDrive({ files: [p.pdf], fetch: mockFetch }); } catch (e) { noTok = true; }
  ok(noTok, 'no token: refuses to upload');
}

// ---- wording -----------------------------------------------------------------------
for (const f of ['verify.html', 'verify-share.js']) {
  ok(!/does not (?:prove|verify) (?:the )?(?:truth|authenticity)|not a truth oracle/i.test(read(f)), f + ': seal wording rule kept');
}

console.log('\nRESULT  quick-share-files: ' + pass + ' passed, ' + fail + ' failed');
if (fail) { console.log('QUICK SHARE FILES: FAIL'); process.exit(1); }
console.log('QUICK SHARE FILES: ALL GREEN');
