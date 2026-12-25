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
const ctx = { console, File, Blob, Uint8Array, TextEncoder, DataView, Uint32Array, setTimeout, clearTimeout, AbortController };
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
  ok(/voMakeFile\(voCurrentPdfBytes, name, currentPdfBlob\.type \|\| 'application\/pdf'\)/.test(verify), 'shared PDF is built from the uploaded bytes');
  ok(verify.includes('<script src="/verify-share.js?v=1.0.0-20261224"><\/script>'), 'verify page loads verify-share.js');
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
  ok(/function voCustodyReady\(\) \{\s*return !!voCustodySettled;/.test(verify), 'bundle actions wait until the custody attempt has finished');
  ok(/if \(!voCustodyReady\(\)\) \{\s*voChainNote\('Your verification record is still being prepared/.test(verify), 'share, download and Drive actions are blocked while the custody record is not settled');
}

// ---- link previews ---------------------------------------------------------------
for (const [name, html, path] of [['verify', verify, '/verify'], ['seal', seal, '/seal-document']]) {
  const head = html.slice(0, html.indexOf('<style'));
  for (const tag of ['name="description"', 'property="og:title"', 'property="og:description"', 'property="og:image"', 'property="og:url"']) {
    ok(head.includes(tag), name + ' page: ' + tag + ' is in the head before the style block');
  }
  ok(head.includes('property="og:url" content="https://verumglobal.foundation' + path + '.html"'), name + ' page: og:url');
  ok(head.includes('property="og:image" content="https://verumglobal.foundation/images/logo-full.png"'), name + ' page: og:image uses the existing logo');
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
  ok(/download the original file/.test(n) && /verify it on this site/.test(n), 'large note tells the recipient to download the original and verify it');
  ok(n.includes('25.0 MB'), 'large note states the total size');
  ok(verify.includes('id="largeBundleNote"') && verify.includes('voUpdateLargeBundleNote()'), 'verify page has the large-bundle note and updates it');
  ok(verify.includes('id="downloadAllBtn"') && verify.includes('onclick="downloadAllBundle()"') && /Download all<\/button>/.test(verify), 'Download all button present');
  const dl = verify.slice(verify.indexOf('function downloadAllBundle()'), verify.indexOf('window.downloadAllBundle'));
  ok(/var bundle = \[parts\.pdf, parts\.certificate, parts\.ots\]\.filter\(Boolean\)/.test(dl) && /voSaveBundle\(bundle, 'sender'\)/.test(dl), 'Download all saves the PDF, the certificate and the .ots');
  ok(!/client_secret/i.test(verify + read('verify-share.js')), 'no client secret anywhere (browser token client only)');
}

// ---- Upload to my Google Drive (mocked Google) ---------------------------------
{
  ok(S.VO_GOOGLE_CLIENT_ID === '715952346786-v3ip0s8jlomvdpemi70ntu6mu78035mm.apps.googleusercontent.com', 'VO_GOOGLE_CLIENT_ID is the verumglobal.foundation web client ID');
  ok(S.driveEnabled(S.VO_GOOGLE_CLIENT_ID) === true, 'with the client ID set, the Drive button is enabled and shown after verification');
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
  const res = await S.uploadBundleToDrive({ token: 'tok', files: [p.pdf, p.certificate, p.ots], folderName: 'Verum Omnis sealed VO-7F2C6814F2AE', shareWithLink: true, fetch: mockFetch });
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
  ok(/^Sealed document VO-0123456789AB\. Download the original file from Drive and check it at verumglobal\.foundation\/verify\.html\n/.test(S.driveLinkText('L', 'VO-0123456789AB', 'MATCH')) && lt.includes(res.folderLink), 'Drive link text names the document and where to check it, plus the link');

  let failed = false;
  try { await S.uploadBundleToDrive({ token: 'tok', files: [p.pdf], fetch: async () => ({ ok: false, status: 403, headers: { get: () => null }, text: async () => 'denied' }) }); } catch (e) { failed = /403/.test(e.message); }
  ok(failed, 'a Drive error is reported');
  let noTok = false;
  try { await S.uploadBundleToDrive({ files: [p.pdf], fetch: mockFetch }); } catch (e) { noTok = true; }
  ok(noTok, 'no token: refuses to upload');
}


// ---- review fixes (PR #458) ---------------------------------------------------------
const shareSrc = read('verify-share.js');

// 1. Drive link permission only with consent
{
  const mk = (calls, failAt) => async (url, opts = {}) => {
    calls.push({ url, method: opts.method, body: opts.body });
    const json = (o, headers = {}) => ({ ok: true, status: 200, headers: { get: (k) => headers[k] ?? null }, json: async () => o, text: async () => JSON.stringify(o) });
    if (failAt && failAt(url, opts, calls)) return { ok: false, status: 500, headers: { get: () => null }, text: async () => 'boom' };
    if (url.startsWith('https://www.googleapis.com/drive/v3/files?fields=')) return json({ id: 'FOLDER1', webViewLink: 'https://drive.google.com/drive/folders/FOLDER1' });
    if (url.startsWith('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable')) return json({}, { Location: 'https://www.googleapis.com/upload/session/' + calls.length });
    if (url.startsWith('https://www.googleapis.com/upload/session/')) return json({ id: 'F', webViewLink: 'v', webContentLink: 'd' });
    if (/\/permissions$/.test(url)) return json({ id: 'anyoneWithLink' });
    if (opts.method === 'DELETE') return { ok: true, status: 204, headers: { get: () => null }, json: async () => ({}), text: async () => '' };
    return { ok: false, status: 404, headers: { get: () => null }, text: async () => 'unexpected ' + url };
  };
  const p = parts();
  let calls = [];
  const priv = await S.uploadBundleToDrive({ token: 'tok', files: [p.pdf, p.certificate], fetch: mk(calls) });
  ok(!calls.some(c => /\/permissions$/.test(c.url)), 'without consent no anyone-with-the-link permission is created');
  ok(priv.sharedWithLink === false && priv.pdfWebContentLink === null, 'without consent the upload is reported private');
  calls = [];
  const pub = await S.uploadBundleToDrive({ token: 'tok', files: [p.pdf], shareWithLink: true, fetch: mk(calls) });
  ok(calls.some(c => /\/permissions$/.test(c.url)) && pub.sharedWithLink === true, 'with consent the anyone-with-the-link permission is created');
  const up = verify.slice(verify.indexOf('async function uploadToMyDrive()'), verify.indexOf('window.uploadToMyDrive'));
  ok(/var shareWithLink = window\.confirm\(VO_DRIVE_LINK_CONSENT\) === true;/.test(up), 'the page asks the user before uploading');
  ok(up.indexOf('window.confirm(') < up.indexOf('voDriveAccessToken()') && /shareWithLink: shareWithLink/.test(up), 'consent is asked before sign-in and upload, and passed to the upload');
  ok(/ANYONE WITH THE LINK can view and download/.test(verify) && /keep the files private/.test(verify), 'the consent text says anyone with the link can view and download, and offers to keep the files private');
  ok(/if \(!shareWithLink \|\| !res\.sharedWithLink\)/.test(up) && /The files are private/.test(up), 'when the user declines, the page says the files are private');

  // 9. failed upload removes the partial folder
  calls = [];
  let putCount = 0;
  let err = null;
  try {
    await S.uploadBundleToDrive({ token: 'tok', files: [p.pdf, p.certificate, p.ots], shareWithLink: true,
      fetch: mk(calls, (url, opts) => opts.method === 'PUT' && ++putCount === 2) });
  } catch (e) { err = e; }
  ok(err && /500/.test(err.message), 'a failed file upload is reported');
  ok(calls.some(c => c.method === 'DELETE' && /\/files\/FOLDER1$/.test(c.url)), 'a failed upload deletes the folder created by that attempt');
  ok(err && /removed from your Drive/.test(err.message), 'the error says the incomplete folder was removed');

  // 14. a hanging Drive request times out
  ok(typeof S.DRIVE_TIMEOUT_MS === 'number' && S.DRIVE_TIMEOUT_MS > 0, 'Drive requests have a timeout');
  ok(/signal = ctrl\.signal/.test(shareSrc) && /timed out after/.test(shareSrc), 'a hanging Drive request is aborted and reported');
}

// 2. stale async results from an earlier document are ignored
{
  ok(/var runGen = \(typeof docGen === 'number'\) \? docGen : voShareGen;/.test(verify.slice(verify.indexOf('async function verifyPdf('))), 'verifyPdf is bound to its document generation');
  const vp = verify.slice(verify.indexOf('async function verifyPdf('), verify.indexOf('function showVerified('));
  ok((vp.match(/if \(stale\(\)\) return;/g) || []).length >= 5, 'verifyPdf drops its result after every await when a newer document was loaded');
  const av = verify.slice(verify.indexOf('async function anchorVerificationEvent('), verify.indexOf('function renderCustodyBlock('));
  ok(/function stale\(\) \{ return runGen !== voShareGen; \}/.test(av), 'anchorVerificationEvent is bound to its document generation');
  ok(av.indexOf('if (stale()) return; // a newer document owns') > av.indexOf('await submitCustodyToOTS') && av.indexOf('if (stale()) return; // a newer document owns') < av.indexOf('voCustodyOts = null;'), 'a stale custody completion does not write the receipt or .ots');
  ok(/\.then\(function \(\) \{\s*if \(stale\(\)\) return;[\s\S]{0,200}?voCustodySettled = true;/.test(verify), 'a stale custody completion does not mark the current document settled');
  ok(/await verifyPdf\(buf, file\.name, undefined, runGen, \{/.test(verify), 'handleFile passes its own generation to verifyPdf');
}

// 3 + 7. unsettled certificate, stale certificate render
{
  ok(/function voSettledCert\(\)/.test(verify) && /if \(!voShareCert \|\| voShareCert\.gen !== voShareGen \|\| !voShareCert\.settled \|\| !voShareCert\.file\) return null;/.test(verify), 'a certificate is used only when built after the custody record');
  for (const fn of ['function voShareBundle(role)', 'function downloadAllBundle()', 'async function uploadToMyDrive()']) {
    const start = verify.indexOf(fn);
    const body = verify.slice(start, start + 1400);
    ok(/voBundleReady\(|voCustodyReady\(\)/.test(body), fn + ' checks that the custody record is settled');
  }
  ok(/if \(seq < voCertAppliedSeq\) return/.test(verify), 'an earlier certificate render cannot replace a later one');
  ok(/var settled = settledAtStart && receiptUsed === receiptAtStart/.test(verify), 'settlement is decided from the custody record used for that render');
}

// 4. location not repeated in the message text
{
  const sb = verify.slice(verify.indexOf('function voShareBundle(role)'), verify.indexOf('function voUpdateLargeBundleNote('));
  ok(!/info\.location\s*=/.test(sb), 'Send my verification back does not add the location to the message text');
}

// 5. share text follows the verdict
{
  ok(/no Verum Omnis seal found/.test(S.senderText('VO-1', 'u', { verdict: 'NO_SEAL' })) && !/^Sealed document/.test(S.senderText('VO-1', 'u', { verdict: 'NO_SEAL' })), 'an unsealed PDF is not described as a sealed document');
  ok(/did not match/.test(S.senderText('VO-1', 'u', { verdict: 'TAMPERED' })), 'a PDF whose seal check did not match is described that way');
  ok(/^Sealed document VO-1 /.test(S.senderText('VO-1', 'u', { verdict: 'MATCH' })), 'a matching seal keeps the sealed-document wording');
  ok(/verdict: lastVerifyVerdict/.test(verify), 'the page passes its verdict to the share text');
}

// 6. opted-in location reaches the certificate
{
  const facts = verify.slice(verify.indexOf('function voCertificateFacts()'), verify.indexOf('async function downloadVerifyCertificate()'));
  ok(/r\.location\.gps\.split\(','\)/.test(facts), 'certificate facts read the captured fix from r.location.gps');
}

// 8. settled without a receipt is reported
{
  const plan = S.planShare({ share() {}, canShare() { return true; } }, { pdf: new File(['a'], 'a.pdf'), certificate: new File(['b'], 'b.pdf'), ots: null, otsPending: false, otsUnavailable: true }, 'sender');
  ok(plan.ots === 'unavailable', 'settled with no .ots: plan says unavailable, got ' + plan.ots);
  ok(/No verification \.ots was produced/.test(S.describePlan(plan, 'sender')), 'the note says no verification .ots was produced');
  ok(/otsUnavailable: !ots && !!voCustodySettled/.test(verify), 'the page marks a settled attempt without a receipt as unavailable');
}

// 10 + 20. save the bundle first, as one ZIP
{
  const sb = verify.slice(verify.indexOf('function voShareBundle(role)'), verify.indexOf('function voUpdateLargeBundleNote('));
  ok(sb.indexOf('voSaveBundle(bundleFiles, role)') > 0 && sb.indexOf('voSaveBundle(bundleFiles, role)') < sb.indexOf('navigator.share(data)'), 'the bundle is saved before navigator.share');
  const entries = [{ name: 'sealed.pdf', bytes: new Uint8Array([1, 2, 3]) }, { name: 'cert.pdf', bytes: new Uint8Array([4, 5]) }, { name: 'v.ots', bytes: new Uint8Array([6]) }];
  const zip = Buffer.from(await S.zipBundle(entries).arrayBuffer());
  const { execFileSync } = await import('node:child_process');
  const { writeFileSync, mkdtempSync } = await import('node:fs');
  const dir = mkdtempSync('/tmp/vo-zip-');
  writeFileSync(dir + '/b.zip', zip);
  let listing = '';
  try { listing = execFileSync('unzip', ['-l', dir + '/b.zip'], { encoding: 'utf8' }); execFileSync('unzip', ['-t', dir + '/b.zip']); } catch (e) { listing = 'unzip failed: ' + e.message; }
  ok(/sealed\.pdf/.test(listing) && /cert\.pdf/.test(listing) && /v\.ots/.test(listing) && !/failed/.test(listing), 'zipBundle writes a valid ZIP holding every file');
  ok(/bundleZipName/.test(verify), 'several files are saved as one ZIP');
}

// 11 + 22. clipboard rejection falls back
{
  const cp = verify.slice(verify.indexOf('function voCopyLink(text)'), verify.indexOf('function voCopiedNote('));
  ok(/then\(function \(\) \{ return true; \}, function \(\) \{ return voTextareaCopy\(text\); \}\)/.test(cp), 'a rejected clipboard write falls back to the textarea copy');
  ok(/function fallbackShare\(url\) \{\s*voCopyLink\(url\)\.then\(function \(ok\) \{ alert\(\(ok \? 'Link copied/.test(verify), 'the fallback says the link was copied only when it was');
}

// 12. Drive refuses to upload without the certificate
{
  const up = verify.slice(verify.indexOf('async function uploadToMyDrive()'), verify.indexOf('window.uploadToMyDrive'));
  ok(/if \(!voBundleReady\('Upload to my Google Drive'\)\) return;/.test(up) && /var cert = voSettledCert\(\);/.test(up), 'Drive upload waits for the settled certificate');
}

// 13. calendar body read stays under the timeout
{
  const sub = verify.slice(verify.indexOf('async function submitCustodyToOTS('), verify.indexOf('async function submitCustodyToOTS(') + 2200);
  ok(sub.indexOf('await res.arrayBuffer()') < sub.indexOf('clearTimeout(to)'), 'the calendar timeout stays active until the response body is read');
}

// 15. failed certificate preparation is retried
{
  ok(/failed \? 'The verification certificate could not be built last time; trying again\. '/.test(verify), 'a failed certificate is built again on the next action');
}

// 16. Drive message uses the captured .ots state
{
  const up = verify.slice(verify.indexOf('async function uploadToMyDrive()'), verify.indexOf('window.uploadToMyDrive'));
  ok(/var otsIncluded = !!otsFile;/.test(up) && !/voShareOtsFile\(\) \? ''/.test(up), 'the Drive completion message uses the .ots captured for that upload');
}

// 17. repeated Download all taps
{
  const dl = verify.slice(verify.indexOf('function downloadAllBundle()'), verify.indexOf('window.downloadAllBundle'));
  ok((dl.match(/if \(!voDownloadAllWaiting\)/g) || []).length === 2, 'only one waiting Download all starts the download');
}

// 21. Drive link shared from a fresh tap
{
  const up = verify.slice(verify.indexOf('async function uploadToMyDrive()'), verify.indexOf('window.uploadToMyDrive'));
  ok(!/navigator\.share/.test(up), 'the upload does not call navigator.share after waiting');
  ok(/function shareDriveLink\(\)/.test(verify) && verify.includes('id="driveShareLinkBtn"'), 'a separate Share the Drive link button shares the link');
}

// privacy and terms pages
{
  for (const f of ['privacy.html', 'terms.html']) {
    ok(existsSync(f), f + ' exists');
    if (!existsSync(f)) continue;
    const h = read(f);
    ok(/drive\.file/.test(h), f + ' mentions drive.file');
    ok(!/does not (?:prove|verify) (?:the )?(?:truth|authenticity)|not a truth oracle/i.test(h), f + ' never says a seal does not prove truth or authenticity');
  }
  if (existsSync('privacy.html')) {
    const h = read('privacy.html');
    ok(/Limited Use/.test(h) && /Google API Services User Data Policy/.test(h), 'privacy page has the Google API Services User Data Policy / Limited Use statement');
    ok(/myaccount\.google\.com\/permissions/.test(h), 'privacy page explains how to revoke Drive access');
    ok(/liam@verumglobal\.foundation/.test(h), 'privacy page gives the contact address');
  }
  if (existsSync('terms.html')) {
    const t = read('terms.html');
    ok(/South Africa/.test(t) && /never accuses/.test(t), 'terms name South African law and say Verum Omnis never accuses');
    ok(/byte-for-byte/.test(t), 'terms state that a seal proves the record is an exact byte-for-byte copy');
  }
}

// ---- wording -----------------------------------------------------------------------
for (const f of ['verify.html', 'verify-share.js']) {
  ok(!/does not (?:prove|verify) (?:the )?(?:truth|authenticity)|not a truth oracle/i.test(read(f)), f + ': seal wording rule kept');
}

// ---- Review of PR #459: the page's own share code, run with a stub page -------
{
  const code = verify.slice(verify.indexOf('  var voShareCert = null;'), verify.indexOf('  window.sendVerificationBack = sendVerificationBack;'));
  const page = async (over = {}) => {
    const log = [], notes = [], els = {};
    const el = () => ({ style: {}, setAttribute() {}, select() {}, set textContent(v) { if (v) notes.push(v); } });
    const c = { console: { warn() {} }, File, Blob, TextEncoder, setTimeout, clearTimeout, Promise, Date, URL: { createObjectURL: (f) => { log.push(['save', f]); return 'blob:x'; }, revokeObjectURL() {} },
      document: { getElementById: (id) => els[id] || (els[id] = el()), createElement: () => Object.assign(el(), { click() { log.push(['click']); } }), body: { appendChild() {}, removeChild() {} }, execCommand: () => true },
      navigator: { canShare: ({ files }) => !files.some((f) => /\.ots/.test(f.name)), share: (d) => { log.push(['share', d]); return Promise.resolve(); } }, confirm: () => true, canShare: () => true, renders: 0,
      parsedMeta: { sealId: 'VO-0123456789AB' }, currentPdfBlob: new Blob(['pdf']), voLastFile: { name: 'a-sealed.pdf' }, currentVerifyUrl: 'https://verumglobal.foundation/verify.html', lastVerifyVerdict: 'MATCH',
      currentCustodyReceipt: { sealId: 'VO-0123456789AB' }, voCustodyOts: { bytes: new Uint8Array([9, 9]), filename: 'v.ots' }, voLoadPdfLib: async () => ({}), voCertificateFacts: () => ({ sealId: 'VO-0123456789AB' }) };
    Object.assign(c, over); c.window = c; vm.createContext(c);
    vm.runInContext(read('verify-share.js'), c);
    c.VoVerifyCert = { render: async () => { c.renders++; if (c.fail) throw new Error('no certificate'); return new Uint8Array([7, 7, 7]); } };
    vm.runInContext(code + "\nvoCurrentPdfBytes = new Uint8Array([1, 2, 3, 4]); voCustodySettled = true; window.t = { cert: voPrepareShareCertificate, all: downloadAllBundle, share: voShareBundle, drive: uploadToMyDrive, link: shareDriveLink, next: () => { voShareGen++; }, token: (x) => { voDriveToken = { token: x, expiresAt: Date.now() + 1e7 }; } };", c);
    return { c, log, notes };
  };
  const settle = () => new Promise((r) => setTimeout(r, 30));
  const zipNames = async (f) => { const t = Buffer.from(await f.arrayBuffer()).toString('latin1'); return ['a-sealed.pdf', 'VO-0123456789AB-verification-certificate.pdf', 'v.ots'].filter((n) => t.includes(n)).length; };

  let p = await page();
  p.c.navigator.canShare = ({ files }) => files.length === 1 && /pdf$/.test(files[0].name);
  await p.c.t.cert(); p.c.t.share('sender');
  ok(p.log.at(-1)[0] === 'share' && p.log.at(-1)[1].files[0].name === 'a-sealed.pdf' && !/certificate/.test(p.log.at(-1)[1].text.split('Please')[0]) && await zipNames(p.log[0][1]) === 3, 'a share sheet that takes one file gets the document, and the text does not promise more');
  p = await page();
  await p.c.t.cert();
  p.c.t.share('sender');
  ok(p.log.map((x) => x[0]).join() === 'save,click,share', 'the copy starts to save before the share sheet opens, in the same tap (' + p.log.map((x) => x[0]) + ')');
  ok(await zipNames(p.log[0][1]) === 3 && p.log[2][1].files.length === 2, 'the saved copy holds the .ots even when the share sheet refuses it');
  p = await page();
  await p.c.t.cert(); p.c.t.all();
  ok(await zipNames(p.log[0][1]) === 3 && Buffer.from(await p.log[0][1].arrayBuffer()).includes(Buffer.from([1, 2, 3, 4])), 'Download all writes the PDF bytes, the certificate and the .ots into one ZIP');
  { // A phone that asks "download again?" was left with a file already taken away (24 December 2026).
    const saved = [], gone = [];
    p = await page();
    p.c.URL.revokeObjectURL = (u) => gone.push(u);
    const make = p.c.document.createElement;
    p.c.document.createElement = (t) => { const a = make(t), c = a.click; a.click = () => { saved.push(a.download); c(); }; return a; };
    await p.c.t.cert(); p.c.t.share('sender'); p.c.t.all(); p.c.t.all();
    ok(saved.join() === 'VO-0123456789AB-sealed-bundle.zip,VO-0123456789AB-sealed-bundle-2.zip,VO-0123456789AB-sealed-bundle-3.zip', 'a second copy gets its own name, so the phone has nothing to ask (' + saved + ')');
    ok(/sealed-bundle-3\.zip/.test(p.notes.at(-1)), 'and the page names the copy it saved');
    for (let i = 0; i < 5; i++) p.c.t.all();
    ok(gone.length === 2 && !/setTimeout\([^\n]*revokeObjectURL/.test(verify), 'no timer takes a waiting download away; only the oldest of more than six is let go');
    ok(!/revokeObjectURL\(url\);\s*\}, \d{1,5}\)/.test(read('ots-proof.js')), 'nor the .ots receipt');
  }
  p = await page({ fail: true });
  p.c.t.all(); await settle();
  ok(p.c.renders === 1 && !p.log.length && /Tap Download all to try again/.test(p.notes.at(-1)), 'a certificate that cannot be built is not tried again by itself (' + p.c.renders + ')');
  p.c.fail = false; p.c.t.all(); await settle();
  ok(p.c.renders === 2 && p.log.length === 2, 'the next tap tries again and saves');
  p = await page({ currentCustodyReceipt: null, voCustodyOts: null });
  await p.c.t.cert(); p.c.t.all();
  ok(p.log.length === 2 && /No verification \.ots was produced/.test(p.notes.at(-1)), 'a verification record that could not be made does not block the bundle');

  const drive = async (during) => {
    const d = await page({ lastVerifyVerdict: 'NO_SEAL', parsedMeta: {} });
    d.c.fetch = async (url) => { if (/uploadType|upload-here/.test(url)) during(d); return { ok: true, status: 200, headers: { get: () => 'https://upload-here' }, json: async () => ({ id: 'F1', webViewLink: 'https://drive.google.com/x' }) }; };
    d.c.t.token('tok'); await d.c.t.cert(); await d.c.t.drive(); d.c.t.link(); await settle();
    return d;
  };
  let d = await drive(() => {});
  ok(d.log.length === 1 && !/^Sealed/.test(d.log[0][1].title + '') && /^File with no Verum Omnis seal found/.test(d.log[0][1].text), 'the Drive link of an unsealed PDF does not call it sealed');
  d = await drive((x) => x.c.t.next());
  ok(!d.log.length && /Upload to my Google Drive first/.test(d.notes.at(-1)), 'the Drive link of an earlier document is never offered for the one on the page');
  ok(/driveFetch\(fetchImpl, location, \{[\s\S]{0,220}DRIVE_UPLOAD_TIMEOUT_MS, true\)/.test(read('verify-share.js')) && /json \? await Promise\.race\(\[res\.json\(\), timeout\]\)/.test(read('verify-share.js')), 'a Drive reply that stalls while it is read times out');
  ok(!/voLoadGis\(\)/.test(verify.slice(verify.indexOf('function voInitDriveButton()'), verify.indexOf('function voShowDriveLinkButton('))), 'nothing is loaded from Google until the Drive button is tapped');
}

// ---- A QR page for a file on the person's own Google Drive (24 December 2026) ----
{
  const c = { URL }; c.window = c; vm.createContext(c); vm.runInContext(read('drive-qr.js'), c);
  const D = c.VoDriveQr, id = '1AbCdEfGhIjKlMnOpQrStUv', file = 'https://drive.google.com/file/d/' + id + '/view';
  const good = [
    [file + '?usp=sharing', file], ['http://drive.google.com/file/d/' + id + '/edit', file], ['drive.google.com/file/u/0/d/' + id, file],
    ['Here is the file: ' + file + '?usp=drive_link Thanks', file], ['https://drive.google.com/uc?export=download&id=' + id, file],
    ['https://drive.google.com/open?id=' + id, 'https://drive.google.com/open?id=' + id],
    [file + '?usp=sharing&resourcekey=0-aB_c', file + '?resourcekey=0-aB_c'], ['It is here (' + file + '?resourcekey=0-aB_c).', file + '?resourcekey=0-aB_c'],
    ['https://drive.google.com/drive/u/1/folders/' + id + '?usp=sharing', 'https://drive.google.com/drive/folders/' + id],
    ['https://docs.google.com/document/d/' + id + '/edit#heading=h.1', 'https://docs.google.com/document/d/' + id + '/view']
  ];
  const wrong = good.filter(([a, b]) => D.parseDriveLink(a).url !== b);
  ok(!wrong.length, 'every form of a Google Drive link is read and written again from its parts: ' + JSON.stringify(wrong));
  ok(D.parseDriveLink(good[8][0]).kind === 'folder' && D.parseDriveLink(file).kind === 'file', 'a folder is told from a file');
  const bad = ['', null, 'https://example.com/file/d/' + id, 'https://evil-drive.google.com/file/d/' + id, 'https://drive.google.com.example.com/file/d/' + id, 'https://example.com/drive.google.com/file/d/' + id,
    'https://example.com?u=' + file, 'https://drive.google.com@example.com/file/d/' + id, 'https://x@drive.google.com/file/d/' + id, 'javascript:alert(1)//drive.google.com/file/d/' + id,
    'https://drive.google.com/drive/my-drive', 'https://drive.google.com/', 'https://docs.google.com/forms/d/' + id, 'https://drive.google.com/file/d/short/view'];
  const let_in = bad.filter((b) => D.parseDriveLink(b).ok || !D.parseDriveLink(b).error);
  ok(!let_in.length, 'nothing else is accepted, and each refusal says why: ' + JSON.stringify(let_in));

  const text = (o) => JSON.stringify(D.buildModel(o));
  const facts = { verdict: 'MATCH', sealId: 'VO-0123456789AB', sha512: 'AB'.repeat(64), fileName: 'a-sealed.pdf', fileSize: 2048, verifyUrl: 'https://verumglobal.foundation/verify.html?h=x' };
  const m = text({ link: file, kind: 'file', facts });
  ok(m.includes('Scan to download the sealed file') && m.includes('VO-0123456789AB') && m.includes('ab'.repeat(64)) && m.includes('the file matches its seal'), 'a verified file is named with its seal and fingerprint');
  for (const verdict of ['TAMPERED', 'CERT_DIFFERS', 'NO_SEAL', 'LEGACY']) ok(!/sealed file|file matches/.test(text({ link: file, kind: 'file', facts: { ...facts, verdict } })), verdict + ': the page does not call the file sealed');
  ok(!/SEAL ID|SHA-512/.test(text({ link: file, kind: 'file' })) && /has not opened the link and does not hold the file/.test(m) && /not a sealed document/.test(m), 'with no file checked nothing is said of a seal, and the page says who chose the link');
  ok(D.pdfName(null) === 'google-drive-download-page.pdf' && D.pdfName(facts) === 'VO-0123456789AB-download-page.pdf', 'the PDF is named after the seal when there is one');
  ok(!/fetch\(|XMLHttpRequest|sendBeacon/.test(read('drive-qr.js')), 'the link is sent nowhere');
}

// ---- Asking the sender for the password of a locked file (25 December 2026) ----
{
  const c = { URL, TextEncoder, TextDecoder, crypto: globalThis.crypto, btoa }; c.window = c; vm.createContext(c); vm.runInContext(read('password-request.js'), c);
  const P = c.VoPasswordRequest, sha = 'ab'.repeat(64), t = Date.UTC(2026, 11, 25, 3, 40, 54, 321);
  const link = P.askLink({ sealId: 'VO-0123456789AB', sealedAt: t, sha512: sha.toUpperCase() });
  ok(link === 'https://verumglobal.foundation/verify.html?ask=VO-0123456789AB.20261225T034054Z.' + 'ab'.repeat(16), 'the link names the seal, its time and the start of the locked file\'s fingerprint, and nothing else');
  ok(P.askLink({ sealId: 'x', sealedAt: t, sha512: sha }) === null && P.askLink({ sealId: 'VO-0123456789AB', sealedAt: undefined, sha512: sha }) === null && P.askLink({ sealId: 'VO-0123456789AB', sealedAt: t, sha512: null }) === null, 'a link is not made from missing facts');
  const ask = P.parseAsk(new URL(link).searchParams.get('ask'));
  ok(ask.sealId === 'VO-0123456789AB' && ask.sealedAt === '2026-12-25T03:40:54Z' && ask.prefix === 'ab'.repeat(16), 'the link is read back');
  const bad = [null, '', 'VO-0123456789AB', 'VO-0123456789AB.20261325T034054Z.' + 'ab'.repeat(16), 'VO-0123456789AB.20260230T034054Z.' + 'ab'.repeat(16), 'VO-0123456789AB.20261225T034054Z.<b>', 'VO-0123456789AB.20261225T034054Z.' + 'ab'.repeat(16) + '.x'];
  ok(bad.every((b) => P.parseAsk(b) === null), 'a link in any other form is ignored');

  const facts = { name: '  Zanele\n Dube ', company: '', ask, fileName: 'a-sealed-protected.pdf', sha512: sha, requestedAt: '2026-12-25T07:00:00Z' };
  const rec = P.buildRecord(facts), text = P.recordText(rec);
  ok(rec.name === 'Zanele Dube' && rec.company === 'not stated' && rec.sameFile === 'yes' && rec.location === 'not stated', 'what was typed is one line, and what was not given is called not stated');
  ok(P.buildRecord({ ...facts, sha512: 'cd'.repeat(64) }).sameFile === 'NO', 'another file is called another file');
  const noLink = P.buildRecord({ ...facts, ask: null });
  ok(noLink.sealId === 'not stated' && noLink.sameFile === 'not compared', 'with no seal number in the file or the link, none is claimed');
  const enc = new TextEncoder(), lockedPdf = enc.encode('%PDF-1.7\nx\ntrailer\n<< >>\nstartxref\n11\n%%EOF\n'), marked = P.markLocked(lockedPdf, { sealId: 'VO-0123456789AB', sealedAt: t });
  const inside = P.readLocked(marked);
  ok(inside.sealId === 'VO-0123456789AB' && inside.sealedAt === '2026-12-25T03:40:54Z' && new TextDecoder().decode(marked).replace(/%VO-LOCKED.*\n/, '') === new TextDecoder().decode(lockedPdf), 'the locked file names its seal without the password, and nothing else in it changes');
  ok(P.readLocked(lockedPdf) === null && P.readLocked(enc.encode('%VO-LOCKED|VO-0123456789AB|2026-12-25T03:40:54Z\nhello')) === null && P.markLocked(enc.encode('no pdf'), { sealId: 'VO-0123456789AB', sealedAt: t }).length === 6, 'the line is read only where the seal page writes it');
  const other = P.buildRecord({ ...facts, ask: null, inside });
  ok(other.sealId === 'VO-0123456789AB' && other.sealedAt === '2026-12-25T03:40:54Z', 'without the link the request still names the seal and its time');
  const thrown = (f) => { try { P.buildRecord(f); return ''; } catch (e) { return e.message; } };
  ok(/name/.test(thrown({ ...facts, name: ' \u200f ' })) && /locked file/.test(thrown({ ...facts, sha512: '' })), 'no request without a name or without the file');
  ok(P.recordText(P.parseRecord(text)) === text && !P.parseRecord(text + 'Seal number: x\n') && !P.parseRecord(text.replace('Seal number', 'Seal no')) && !P.parseRecord('hello'), 'only a record in its exact form is read as one');
  const forged = P.buildRecord({ ...facts, name: 'A\nSeal number: VO-FFFFFFFFFFFF' });
  ok(P.parseRecord(P.recordText(forged)).sealId === 'VO-0123456789AB', 'a typed name cannot write another line of the record');

  const digest = await P.digestHex(new TextEncoder().encode(text)), qr = P.qrText(rec, digest);
  ok(['Zanele Dube', 'not stated', 'VO-0123456789AB', '2026-12-25 03:40:54', '2026-12-25 07:00:00', sha, digest].every((x) => qr.includes(x)), 'the code holds the name, company, seal, sealing time, request time and fingerprints');
  ok(/^Confirmed in Bitcoin block 899000/.test(P.timestampLine({ state: 'confirmed', block: 899000 })) && !/onfirmed in/.test(P.timestampLine({ state: 'confirmed' }) + P.timestampLine({ state: 'pending' })) && /^NOT timestamped/.test(P.timestampLine(null)), 'a Bitcoin block is named only when there is one');
  const raw = new TextEncoder().encode(text), got = await P.readRequest({ a: { filename: 'password-request.txt', content: raw }, b: { filename: 'password-request.ots', content: Uint8Array.of(1) } });
  ok(got.digest === digest && got.receipt.length === 1, 'the record and its receipt are read from the PDF');
  ok(await P.readRequest({}) === null && await P.readRequest(null) === null && await P.readRequest({ a: { filename: 'password-request.txt', content: raw }, b: { filename: 'password-request.txt', content: raw } }) === null, 'a PDF with no record, or with two, is no request');
  ok(!/fetch\(|XMLHttpRequest|sendBeacon/.test(read('password-request.js')), 'the module sends nothing');

  const seal = read('seal-document.html'), box = verify.slice(verify.indexOf('id="pwReqBox"'), verify.indexOf('id="pwReadBox"'));
  ok(/nobody checked them/.test(read('password-request.js')) && /A court decides whether this is proof of service/.test(read('password-request.js')), 'the request says that the name was only typed and that a court decides');
  ok(/if \(lockedPdf\) voOfferPasswordRequest\(hashHex, arrayBuffer\)/.test(verify) && /never your name/.test(box), 'the form is offered for a locked PDF only, and says what is sent');
  ok(/submitCustodyToOTS\(digest\)/.test(verify) && !/requestPwdNote|mailto:\?subject=/.test(verify), 'only the digest goes to the calendars, and the old text message is gone');
  ok(/if \(isPdfEnc && askLink\) voPasswordNotice\(/.test(seal) && !/renderNotice\([^)]*password/.test(seal), 'the seal page makes the page for a locked PDF, and never puts the password in it');
}

console.log('\nRESULT  quick-share-files: ' + pass + ' passed, ' + fail + ' failed');
if (fail) { console.log('QUICK SHARE FILES: FAIL'); process.exit(1); }
console.log('QUICK SHARE FILES: ALL GREEN');
