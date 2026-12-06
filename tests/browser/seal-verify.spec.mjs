import { test, expect } from '@playwright/test';
import { createHash } from 'node:crypto';
import { installOfflineGuard, expectNoDocumentEgress, makeSyntheticPdf } from './helpers.mjs';

const SYNTHETIC_TEXT = 'Synthetic sealing record total R250.00 dated 2 January 2026.';

async function makePdfWithSubject(page, subject) {
  const base64 = await page.evaluate(async (subjectValue) => {
    const doc = await PDFLib.PDFDocument.create();
    const page = doc.addPage([595.28, 841.89]);
    page.drawText('Synthetic Verum seal fixture');
    doc.setSubject(subjectValue);
    return await doc.save({ useObjectStreams: false }).then((bytes) => btoa(String.fromCharCode(...bytes)));
  }, subject);
  return Buffer.from(base64, 'base64');
}

test('recognized sealed fixture is honoured without resealing', async ({ page }) => {
  await installOfflineGuard(page);
  await page.goto('/seal-document.html');
  const sealed = await makePdfWithSubject(page, `VO-SEAL2|${'a'.repeat(128)}|VO-ABC123DEF456`);
  await page.locator('#fileInput').setInputFiles({ name: 'already-sealed.pdf', mimeType: 'application/pdf', buffer: sealed });
  await page.locator('#sealBtn').click();
  await expect(page.locator('#sealRecognitionStatus')).toContainText('Recognized as sealed Verum Omnis artifact VO-ABC123DEF456');
  await expect(page.locator('#sealRecognitionStatus')).toContainText('original seal honoured, not re-sealed');
  await expect(page.locator('#downloadGrid')).not.toBeVisible();
});

test('matching anchor certificate verifies recognized fixture intact', async ({ page }) => {
  await installOfflineGuard(page);
  await page.goto('/seal-document.html');
  const sealed = await makePdfWithSubject(page, `VO-SEAL2|${'a'.repeat(128)}|VO-ABC123DEF456`);
  const deliveredHash = createHash('sha512').update(sealed).digest('hex');
  const certificate = await makePdfWithSubject(page, `ANCHOR-CERT||VO-ABC123DEF456|${deliveredHash}`);
  await page.locator('#fileInput').setInputFiles([
    { name: 'already-sealed.pdf', mimeType: 'application/pdf', buffer: sealed },
    { name: 'anchor-certificate.pdf', mimeType: 'application/pdf', buffer: certificate }
  ]);
  await page.locator('#sealBtn').click();
  await expect(page.locator('#sealRecognitionStatus')).toContainText('verified intact against its anchor certificate');
  await expect(page.locator('#downloadGrid')).not.toBeVisible();
});

test('malformed seal and certificate mismatch are not resealed', async ({ page }) => {
  await installOfflineGuard(page);
  await page.goto('/seal-document.html');
  const malformed = await makePdfWithSubject(page, 'VO-SEAL2|bad|VO-bad');
  await page.locator('#fileInput').setInputFiles({ name: 'corrupt-seal.pdf', mimeType: 'application/pdf', buffer: malformed });
  await page.locator('#sealBtn').click();
  await expect(page.locator('#sealRecognitionStatus')).toContainText('TAMPER INDICATOR');
  await expect(page.locator('#sealRecognitionStatus')).toContainText('This artifact was not re-sealed');
  await expect(page.locator('#downloadGrid')).not.toBeVisible();

  await page.goto('/seal-document.html');
  const sealed = await makePdfWithSubject(page, `VO-SEAL2|${'b'.repeat(128)}|VO-ABC123DEF456`);
  const mismatched = await makePdfWithSubject(page, `ANCHOR-CERT||VO-ABC123DEF456|${'f'.repeat(128)}`);
  await page.locator('#fileInput').setInputFiles([
    { name: 'already-sealed.pdf', mimeType: 'application/pdf', buffer: sealed },
    { name: 'anchor-certificate.pdf', mimeType: 'application/pdf', buffer: mismatched }
  ]);
  await page.locator('#sealBtn').click();
  await expect(page.locator('#sealRecognitionStatus')).toContainText('TAMPER INDICATOR');
  await expect(page.locator('#sealRecognitionStatus')).toContainText('delivered-file hash does not match');
  await expect(page.locator('#downloadGrid')).not.toBeVisible();
});

test('QR query and fragment payloads prefill and show document-free anchor guidance', async ({ page }) => {
  await installOfflineGuard(page);
  const digest = 'a'.repeat(64);
  const originalHash = 'b'.repeat(128);
  const newMeta = Buffer.from(JSON.stringify({
    sealId: 'VO-AAAAAAAAAAAA',
    otsDigestScheme: 'delivered-file-sha256'
  })).toString('base64url');
  const query = `?h=${originalHash.slice(0, 32)}&m=${newMeta}`;
  await page.goto(`/verify.html${query}`);
  await expect(page.locator('#qrPasteInput')).toHaveValue(query);
  await expect(page.locator('#qrParamBox')).toBeVisible();
  await expect(page.locator('#otsAnchorBox')).toBeVisible();
  await expect(page.locator('#otsAnchorBox')).toContainText('drop the sealed PDF to check it');
  await expect(page.locator('#otsAnchorBox')).not.toContainText(/CONFIRMED|PENDING|CALENDAR ATTESTATION/);
  await expect(page.locator('#resultBox')).not.toBeVisible();

  const linkMeta = Buffer.from(JSON.stringify({
    sealId: 'VO-AAAAAAAAAAAA',
    otsDigest: digest
  })).toString('base64url');
  const link = `https://verumglobal.foundation/verify.html?h=${originalHash.slice(0, 32)}&m=${linkMeta}`;
  await page.goto(`/verify.html#${encodeURIComponent(link)}`);
  await expect(page.locator('#qrPasteInput')).toHaveValue(link);
  await expect(page.locator('#qrParamBox')).toBeVisible();
  await expect(page.locator('#otsAnchorBox')).toBeVisible();
  await expect(page.locator('#otsAnchorBox')).toContainText(digest);
  await expect(page.locator('#resultBox')).not.toBeVisible();

  const bareMeta = Buffer.from(JSON.stringify({
    sealId: 'VO-AAAAAAAAAAAA',
    otsDigestScheme: 'delivered-file-sha256'
  })).toString('base64url');
  await page.goto('/index.html');
  await page.goto(`/verify.html#${encodeURIComponent(`m=${bareMeta}`)}`);
  await expect(page.locator('#qrPasteInput')).toHaveValue(`m=${bareMeta}`);
  await expect(page.locator('#otsAnchorBox')).toBeVisible();
  await expect(page.locator('#otsAnchorBox')).toContainText('drop the sealed PDF to check it');
  await expect(page.locator('#otsAnchorBox')).not.toContainText(/CONFIRMED|PENDING|CALENDAR ATTESTATION/);

  const legacy = JSON.stringify({
    scheme: 'verum-omnis-seal',
    sha512: originalHash,
    sealId: 'seal-synthetic',
    otsDigest: digest
  });
  await page.goto('/index.html');
  await page.goto(`/verify.html#${encodeURIComponent(legacy)}`);
  await expect(page.locator('#qrPasteInput')).toHaveValue(legacy);
  await expect(page.locator('#otsAnchorBox')).toContainText(digest);
  await expect(page.locator('#resultBox')).not.toBeVisible();
});

test('synthetic PDF seals with QR and manifest metadata, then verifies at root verify.html', async ({ page, browserName }) => {
  const external = await installOfflineGuard(page);
  // Exercise one real, guarded delivered-file digest submission. Stop calendar
  // fallback, upgrade polling and verification-custody timestamping before they
  // become additional browser requests; this test covers sealing/verification,
  // not either remote calendar workflow.
  await page.addInitScript(() => {
    const nativeFetch = window.fetch.bind(window);
    window.fetch = (input, init) => {
      const url = typeof input === 'string' ? input : input.url;
      if (window.location.pathname === '/verify.html' &&
          /^https:\/\/[a-z]\.pool\.(?:opentimestamps\.org|eternitywall\.com)\/digest$/.test(url)) {
        return Promise.reject(new TypeError('Offline test: verification-custody timestamp disabled'));
      }
      if (/^https:\/\/[a-z]\.pool\.(?:opentimestamps\.org|eternitywall\.com)\//.test(url) &&
          url !== 'https://a.pool.opentimestamps.org/digest') {
        return Promise.reject(new TypeError('Offline test: timestamp fallback and polling disabled'));
      }
      return nativeFetch(input, init);
    };
  });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.stack || error.message));
  await page.goto('/seal-document.html');
  const pdf = await makeSyntheticPdf(page, SYNTHETIC_TEXT);
  await page.locator('#fileInput').setInputFiles({ name: 'synthetic-browser-fixture.pdf', mimeType: 'application/pdf', buffer: pdf });
  await expect(page.locator('#sealBtn')).toBeEnabled();
  await page.locator('#sealBtn').click();
  await expect(page.locator('#results')).toHaveClass(/visible/, { timeout: 90000 });
  await expect(page.locator('#downloadSealedPdf')).toHaveAttribute('href', /^blob:/);
  await expect(page.locator('#downloadSealedPdf')).toHaveAttribute('download', 'synthetic-browser-fixture-sealed.pdf');
  await expect(page.locator('#sealIdDisplay')).toHaveText(/^VO-[0-9A-F]{12}$/);
  await expect(page.locator('#sha512Display')).toHaveText(/^[0-9a-f]{128}$/);
  const expectedOriginalSha512 = createHash('sha512').update(pdf).digest('hex');
  await expect(page.locator('#sha512Display')).toHaveText(expectedOriginalSha512);
  const qr = await page.locator('#qrPreview').evaluate((canvas) => canvas.toDataURL());
  expect(qr.length).toBeGreaterThan(1000);
  const verifyHref = await page.locator('#verifyLink').getAttribute('href');
  expect(verifyHref).toContain('/verify.html?h=');
  expect(verifyHref).toContain('&m=');

  const downloadEvent = page.waitForEvent('download');
  await page.locator('#downloadSealedPdf').click();
  const download = await downloadEvent;
  const sealedStream = await download.createReadStream();
  const sealedChunks = [];
  for await (const chunk of sealedStream) sealedChunks.push(chunk);
  const sealedPdf = Buffer.concat(sealedChunks);
  expect(sealedPdf.length).toBeGreaterThan(1000);
  const expectedOtsDigest = createHash('sha256').update(sealedPdf).digest();
  const timestampRequests = external.filter((request) => request.timestampDigestCandidate);
  expect(timestampRequests).toHaveLength(1);
  expect(timestampRequests[0].bodyBase64).toBe(expectedOtsDigest.toString('base64'));

  const sealedMetadata = await page.evaluate(async (base64) => {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const doc = await PDFLib.PDFDocument.load(bytes);
    return { subject: doc.getSubject() || '', producer: doc.getProducer() || '', pages: doc.getPageCount() };
  }, sealedPdf.toString('base64'));
  expect(sealedMetadata.subject).toContain('VO-SEAL2|');
  expect(sealedMetadata.subject).toContain('|ORIG:');
  expect(sealedMetadata.producer.length).toBeGreaterThan(0);
  expect(sealedMetadata.pages).toBe(1);

  await page.goto('/verify.html');
  const shareMetadata = page.locator('#shareMetaOptIn');
  if (await shareMetadata.count()) await shareMetadata.uncheck();
  await page.locator('#fileInput').setInputFiles({ name: 'synthetic-browser-fixture-sealed.pdf', mimeType: 'application/pdf', buffer: sealedPdf });
  await expect(page.locator('#resultBox')).toHaveClass(/visible/, { timeout: 60000 });
  await expect(page.locator('#statusTitle')).toHaveText(/Verified|Seal Verified|Integrity Verified/i);
  await expect(page.locator('#statusMessage')).toContainText(/match|integrity|authentic/i);
  await expect(page.locator('#errorBox')).not.toHaveClass(/visible/);
  const verificationQr = await page.locator('#qrCanvas').evaluate((canvas) => canvas.toDataURL());
  expect(verificationQr.length).toBeGreaterThan(1000);
  // PDF.js 3.11.174 can emit recovered rendering diagnostics for the encrypted
  // fixture. The wording differs by browser engine, but the integrity and QR
  // assertions above remain mandatory; every other page/worker exception is fatal.
  const unexpectedErrors = errors.filter((message) => {
    if (/(?:The compressed data was not valid|The input data is corrupted): invalid stored block lengths/.test(message)) return false;
    if (browserName === 'webkit' && message.includes('TypeError: Failed to Decode Data.')) return false;
    return true;
  });
  expect(unexpectedErrors).toEqual([]);
  const wrongOtsDigest = Buffer.from(expectedOtsDigest);
  wrongOtsDigest[0] ^= 0xff;
  let wrongDigestRejected = false;
  try { expectNoDocumentEgress(expect, external, SYNTHETIC_TEXT, wrongOtsDigest); } catch { wrongDigestRejected = true; }
  expect(wrongDigestRejected, 'a different 32-byte payload cannot satisfy the OTS digest gate').toBeTruthy();
  expectNoDocumentEgress(expect, external, SYNTHETIC_TEXT, expectedOtsDigest);
});
