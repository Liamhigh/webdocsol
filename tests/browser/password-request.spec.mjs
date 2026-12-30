import { test, expect } from '@playwright/test';
import { createHash } from 'node:crypto';
import { installOfflineGuard, makeSyntheticPdf } from './helpers.mjs';

// The whole way: seal with a password -> the page sent with the locked file -> the link on it ->
// the request with a name and a company -> the request opened by the sender. The calendars and the
// Bitcoin explorers are stood in for; no request leaves the machine.
const CALENDAR = 'https://alice.btc.calendar.opentimestamps.org';
const pending = () => { const u = Buffer.from(CALENDAR); return Buffer.concat([Buffer.from('0083dfe30d2ef90c8e', 'hex'), Buffer.from([u.length + 1, u.length]), u]); };
const HEIGHT = 899000;
const mined = Buffer.from('000588960d73d71901' + '03' + 'b8ef36', 'hex'); // a Bitcoin attestation for that block

async function standIns(page, state) {
  await installOfflineGuard(page);
  const cors = { 'access-control-allow-origin': '*' };
  await page.route(/opentimestamps\.org\/digest$/, async (route) => {
    if (state.offline) return route.abort('failed');
    state.digests.push(route.request().postDataBuffer().toString('hex'));
    return route.fulfill({ status: 200, headers: cors, body: pending() });
  });
  await page.route(/opentimestamps\.org\/timestamp\//, (route) => state.mined ? route.fulfill({ status: 200, headers: cors, body: mined }) : route.abort('failed'));
  await page.route(/^https:\/\/(blockstream\.info|mempool\.space)\/api\//, (route) => {
    const url = route.request().url(), id = '0'.repeat(63) + '1';
    if (/block-height\//.test(url)) return route.fulfill({ status: 200, headers: cors, body: id });
    return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ id, height: HEIGHT, timestamp: 1767000000, merkle_root: state.root }) });
  });
}
const pdf = (name, buffer) => ({ name, mimeType: 'application/pdf', buffer });
async function download(page, button) {
  const event = page.waitForEvent('download');
  await button.click();
  const file = await event, chunks = [];
  for await (const c of await file.createReadStream()) chunks.push(c);
  return { name: file.suggestedFilename(), bytes: Buffer.concat(chunks) };
}
const words = (page, bytes) => page.evaluate(async (b) => {
  const doc = await pdfjsLib.getDocument({ data: Uint8Array.from(b) }).promise, first = await doc.getPage(1);
  return { pages: doc.numPages, text: (await first.getTextContent()).items.map((i) => i.str).join(' '), links: (await first.getAnnotations()).map((a) => a.url || a.unsafeUrl), files: Object.keys(await doc.getAttachments() || {}), record: Array.from((await doc.getAttachments() || {})['password-request.txt']?.content || []) };
}, Array.from(bytes));

test('a locked document: the page sent with it, the request, and the request opened by the sender', async ({ page }) => {
  const state = { digests: [], offline: false, mined: false, root: '' };
  await standIns(page, state);
  await page.addInitScript(() => {
    if (!location.pathname.startsWith('/seal-document')) return;
    const own = (k, value) => Object.defineProperty(navigator, k, { configurable: true, value });
    own('canShare', () => true);
    own('share', async (d) => { window.sent = d; if (d.files) throw new DOMException('refused', 'NotAllowedError'); });
  });
  await page.goto('/seal-document.html');
  await page.setViewportSize({ width: 390, height: 900 });
  await page.locator('#fileInput').setInputFiles(pdf('letter.pdf', await makeSyntheticPdf(page, 'Synthetic letter for the password request.')));
  await page.locator('#passwordToggle').check();
  await page.locator('#docPassword').fill('correct horse');
  await page.locator('#docPasswordConfirm').fill('correct horse');
  await expect(page.locator('#sealBtn')).toBeEnabled();
  await page.locator('#sealBtn').click();
  await expect(page.locator('#downloadPwNotice')).toBeVisible({ timeout: 90000 });
  const sealId = await page.locator('#sealIdDisplay').textContent();
  const locked = await download(page, page.getByRole('link', { name: 'Download Password-Protected PDF' }));
  await page.locator('#sendPwLink').click();
  expect(await page.evaluate(() => Object.keys(window.sent).join() + ' ' + window.sent.text)).toContain('text I sent you a locked document');
  // Samsung's browser says that it can share and then refuses: the file is saved instead.
  const saved = await download(page, page.locator('#sendLocked'));
  expect(saved.bytes.equals(locked.bytes) && saved.name === locked.name, 'step 1 gives the locked file itself').toBeTruthy();
  await expect(page.locator('#pwNoticeBox')).toContainText('then do step 2');
  const notice = await download(page, page.locator('#downloadPwNotice'));
  const sha = createHash('sha512').update(locked.bytes).digest('hex');
  expect(await page.evaluate(() => window._voShareText)).toContain('verify.html?ask=' + sealId + '.');

  // The page that travels with it opens without a password, holds no word of the letter, and links to the verify page.
  await page.goto('/verify.html');
  const seen = await words(page, notice.bytes);
  expect(seen.pages).toBe(1);
  expect(seen.text).toContain('ASK FOR THE PASSWORD');
  expect(seen.text).toContain(sealId);
  expect(seen.text).not.toContain('Synthetic letter');
  expect(seen.text, 'the full fingerprint comes from the file only').not.toContain(sha);
  expect(seen.text, 'an address in plain words stays when the page is printed').toContain('https://verumglobal.foundation/verify.html');
  expect(notice.bytes.includes('/URI (https://verumglobal.foundation/verify.html?ask='), 'the link is in plain objects').toBeTruthy();
  const link = new URL(seen.links[0]);
  expect(link.origin + link.pathname).toBe('https://verumglobal.foundation/verify.html');
  expect(link.search).toMatch(new RegExp('^\\?ask=' + sealId + '\\.\\d{8}T\\d{6}Z\\.' + sha.slice(0, 32) + '$'));

  // The recipient presses it, chooses the file, and types who they are.
  await page.goto('/verify.html' + link.search);
  await expect(page.locator('#linkSealNote')).toContainText(sealId);
  await page.locator('#fileInput').setInputFiles(pdf(locked.name, locked.bytes));
  await expect(page.locator('#pwReqBox')).toBeVisible({ timeout: 30000 });
  await expect(page.locator('#pwReqFile')).toContainText('This is the locked file');
  await page.locator('#pwReqBtn').click();
  await expect(page.locator('#pwReqError')).toContainText('type your name first');
  await page.locator('#pwReqName').fill('Zanele Dube');
  await page.locator('#pwReqCompany').fill('Dube & Partners');
  const request = await download(page, page.locator('#pwReqBtn'));
  expect(request.name).toBe('Password-request-' + sealId + '.pdf');
  await expect(page.locator('#pwReqNote')).toContainText('anchored to the Bitcoin blockchain by its .ots receipt, which is inside the PDF. Confirmation normally follows within a couple of hours');
  const printed = await words(page, request.bytes);
  expect(printed.text).toContain('Zanele Dube');
  expect(printed.text).toContain('Dube & Partners');
  expect(printed.files.sort()).toEqual(['password-request.ots', 'password-request.txt']);
  const digest = createHash('sha256').update(Buffer.from(printed.record)).digest('hex');
  expect(state.digests).toContain(digest);
  expect(printed.text.replace(/\s/g, '')).toContain(digest);

  // Someone who opens the website without the link still gets the seal number and its time.
  await page.goto('/verify.html');
  await page.locator('#fileInput').setInputFiles(pdf(locked.name, locked.bytes));
  await expect(page.locator('#pwReqFile')).toContainText('it is seal ' + sealId, { timeout: 30000 });
  await page.locator('#pwReqName').fill('Zanele Dube');
  const direct = await words(page, (await download(page, page.locator('#pwReqBtn'))).bytes);
  expect(direct.text).toContain(sealId);
  expect(direct.text).toMatch(/SEALED \(UTC\)\s+\d{4}-\d\d-\d\d \d\d:\d\d:\d\d/);

  // The sender opens it: first Bitcoin has not confirmed it, then it has.
  await page.goto('/verify.html');
  await page.locator('#fileInput').setInputFiles(pdf(request.name, request.bytes));
  await expect(page.locator('#statusTitle')).toHaveText('Password request', { timeout: 30000 });
  await expect(page.locator('#pwReadRows')).toContainText(sha);
  await expect(page.locator('#pwReadRows')).toContainText('Yes, the same fingerprint');
  await expect(page.locator('#pwReadStamp')).toContainText('No Bitcoin block could be read yet');
  state.mined = true;
  state.root = Buffer.from(digest, 'hex').reverse().toString('hex');
  await page.locator('#fileInput').setInputFiles(pdf(request.name, request.bytes));
  await expect(page.locator('#pwReadStamp')).toContainText('Confirmed in Bitcoin block ' + HEIGHT, { timeout: 30000 });
  const confirmed = await download(page, page.locator('#pwReadSaveBtn'));
  expect((await words(page, confirmed.bytes)).text).toContain('Confirmed in Bitcoin block ' + HEIGHT);
});

test('another file, no connection, and a name in Arabic letters are all said as they are', async ({ page }) => {
  const state = { digests: [], offline: true, mined: false, root: '' };
  await standIns(page, state);
  await page.goto('/seal-document.html');
  const plain = await makeSyntheticPdf(page, 'Synthetic page.');
  const locked = Buffer.from(await page.evaluate(async (b) => {
    const doc = await PDFLib.PDFDocument.load(Uint8Array.from(b));
    return Array.from(window.VOEncryptPDF(await doc.save({ useObjectStreams: false }), 'secret word', null, 'ab'.repeat(64)));
  }, Array.from(plain)));
  await page.goto('/verify.html?ask=VO-ABCDEF012345.20261225T034054Z.' + '0'.repeat(32));
  await page.locator('#fileInput').setInputFiles(pdf('other.pdf', locked));
  await expect(page.locator('#pwReqFile')).toContainText('not the file', { timeout: 30000 });
  await page.locator('#pwReqName').fill('\u0641\u0627\u0637\u0645\u0629 \u0627\u0644\u0632\u0647\u0631\u0627\u0621');
  const request = await download(page, page.locator('#pwReqBtn'));
  await expect(page.locator('#pwReqNote')).toContainText('could not be reached, so it was not submitted for anchoring');
  const printed = await words(page, request.bytes);
  expect(printed.text).toContain('This is NOT the file');
  expect(printed.text).toContain('NOT timestamped');
  expect(printed.text).not.toContain('????');
  await page.locator('#fileInput').setInputFiles(pdf('request.pdf', request.bytes));
  await expect(page.locator('#statusMessage')).toContainText('\u0641\u0627\u0637\u0645\u0629', { timeout: 30000 });
  await expect(page.locator('#pwReadStamp')).toContainText('no timestamp');
  await expect(page.locator('#pwReadRows')).toContainText('NO: they hold a different file');
  // An ordinary PDF without a seal is still only that.
  await page.locator('#fileInput').setInputFiles(pdf('plain.pdf', plain));
  await expect(page.locator('#statusTitle')).toHaveText('No Seal Found', { timeout: 30000 });
  await expect(page.locator('#pwReadBox')).not.toBeVisible();
  await expect(page.locator('#pwReqBox')).not.toBeVisible();
});
