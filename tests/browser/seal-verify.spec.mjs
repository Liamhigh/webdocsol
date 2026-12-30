import { test, expect } from '@playwright/test';
import { createHash } from 'node:crypto';
import { installOfflineGuard, expectNoDocumentEgress, makeSyntheticPdf } from './helpers.mjs';

const SYNTHETIC_TEXT = 'Synthetic sealing record total R250.00 dated 2 January 2026.';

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
  await expect(page.locator('#otsAnchorBox')).not.toContainText(/CONFIRMED|NO BLOCK FOUND|ANCHORED T|CALENDAR ATTESTATION/);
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
  await expect(page.locator('#otsAnchorBox')).not.toContainText(/CONFIRMED|NO BLOCK FOUND|ANCHORED T|CALENDAR ATTESTATION/);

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
  const pdf = await makeSyntheticPdf(page, SYNTHETIC_TEXT, 'https://example.org/judgment');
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
    const links = doc.getPages().map((p) => {
      const annots = p.node.lookup(PDFLib.PDFName.of('Annots'));
      return (annots ? annots.asArray() : []).map((ref) => doc.context.lookup(ref).lookup(PDFLib.PDFName.of('A')).lookup(PDFLib.PDFName.of('URI')).decodeText());
    });
    return { subject: doc.getSubject() || '', producer: doc.getProducer() || '', pages: doc.getPageCount(), links };
  }, sealedPdf.toString('base64'));
  expect(sealedMetadata.subject).toContain('VO-SEAL2|');
  expect(sealedMetadata.subject).toContain('|ORIG:');
  expect(sealedMetadata.producer.length).toBeGreaterThan(0);
  // Since 2026-12-08 every sealed bundle opens with a front cover page, so a
  // one-page source seals as two pages: the cover, then the document.
  expect(sealedMetadata.pages).toBe(2);
  // The document's own link survives sealing, and the addresses the seal prints open this seal's check.
  const checkLink = `https://verumglobal.foundation/verify.html?h=${expectedOriginalSha512.slice(0, 32)}&m=`;
  expect(sealedMetadata.links[1]).toContain('https://example.org/judgment');
  for (const pageLinks of sealedMetadata.links) expect(pageLinks.filter((url) => url.startsWith(checkLink)).length).toBeGreaterThan(1);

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

test('a sealed PDF put back in is recognised and not sealed again; only the new document is', async ({ page }) => {
  await installOfflineGuard(page);
  await page.addInitScript(() => {
    const nativeFetch = window.fetch.bind(window);
    window.fetch = (input, init) => (/opentimestamps\.org|eternitywall\.com/.test(typeof input === 'string' ? input : input.url)
      ? Promise.reject(new TypeError('Offline test: no timestamping')) : nativeFetch(input, init));
  });
  const file = (name, buffer) => ({ name, mimeType: 'application/pdf', buffer });
  const seal = async (files) => {
    await page.goto('/seal-document.html');
    await page.locator('#fileInput').setInputFiles(files);
    await expect(page.locator('#sealBtn')).toBeEnabled();
    await page.locator('#sealBtn').click();
    await expect(page.locator('#results')).toHaveClass(/visible/, { timeout: 90000 });
    await expect(page.locator('#resealGuard')).not.toHaveClass(/visible/);
    const event = page.waitForEvent('download');
    await page.locator('#downloadSealedPdf').click();
    const chunks = [];
    for await (const chunk of await (await event).createReadStream()) chunks.push(chunk);
    return { bytes: Buffer.concat(chunks), id: await page.locator('#sealIdDisplay').textContent() };
  };
  await page.goto('/seal-document.html');
  const first = await seal([file('original.pdf', await makeSyntheticPdf(page, SYNTHETIC_TEXT))]);

  const back = await seal([file('original-sealed.pdf', first.bytes)]);
  await expect(page.locator('#keptSealNote')).toContainText('matches that seal');
  expect(back.id).toBe(first.id);
  expect(back.bytes.equals(first.bytes), 'the sealed file comes back byte for byte').toBeTruthy();

  const later = await seal([file('original-sealed.pdf', first.bytes), file('later.pdf', await makeSyntheticPdf(page, 'Synthetic later record dated 9 January 2026.'))]);
  await expect(page.locator('#keptSealNote')).toContainText(first.id);
  await expect(page.locator('#downloadSealedPdf')).toHaveAttribute('download', 'later-sealed.pdf');
  expect(later.id).not.toBe(first.id);
  const pages = await page.evaluate(async (b64) => (await PDFLib.PDFDocument.load(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)))).getPageCount(), later.bytes.toString('base64'));
  expect(pages, 'the new seal covers its cover and the one new page').toBe(2);

  // The password-protected copy hides its seal: the run stops and names the copy to use.
  const locked = await page.evaluate((b64) => Array.from(window.VOEncryptPDF(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)), 'synthetic-pass', null, 'deadbeef00112233445566778899aabb')), first.bytes.toString('base64'));
  await page.goto('/seal-document.html');
  await page.locator('#fileInput').setInputFiles([file('original-sealed-protected.pdf', Buffer.from(locked))]);
  const [said] = await Promise.all([page.waitForEvent('dialog').then(async (d) => { const m = d.message(); await d.accept(); return m; }), page.locator('#sealBtn').click()]);
  expect(said).toContain('sealed copy without the password');
  await expect(page.locator('#results')).not.toHaveClass(/visible/);
});

test('the verify page shares the document itself, and its link opens the check it names', async ({ page }) => {
  await installOfflineGuard(page);
  await page.addInitScript(() => {
    const nativeFetch = window.fetch.bind(window);
    window.fetch = (input, init) => (/opentimestamps\.org|eternitywall\.com/.test(typeof input === 'string' ? input : input.url)
      ? Promise.reject(new TypeError('Offline test: no timestamping')) : nativeFetch(input, init));
    window.shares = [];
    Object.defineProperty(navigator, 'pdfViewerEnabled', { configurable: true, get: () => false }); // a phone
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: (d) => !(d.files || []).some((f) => !/\.pdf$/.test(f.name)) });
    Object.defineProperty(navigator, 'share', { configurable: true, value: async (d) => {
      window.shares.push({ url: d.url, files: await Promise.all((d.files || []).map(async (f) => ({ name: f.name, bytes: Array.from(new Uint8Array(await f.arrayBuffer())) }))) });
    } });
  });
  const download = async (button) => {
    const event = page.waitForEvent('download');
    await button.click();
    const chunks = [];
    for await (const chunk of await (await event).createReadStream()) chunks.push(chunk);
    return Buffer.concat(chunks);
  };
  await page.goto('/seal-document.html');
  await page.locator('#fileInput').setInputFiles({ name: 'record.pdf', mimeType: 'application/pdf', buffer: await makeSyntheticPdf(page, SYNTHETIC_TEXT) });
  await expect(page.locator('#sealBtn')).toBeEnabled();
  await page.locator('#sealBtn').click();
  await expect(page.locator('#results')).toHaveClass(/visible/, { timeout: 90000 });
  const sealId = await page.locator('#sealIdDisplay').textContent();
  const sealed = await download(page.locator('#downloadSealedPdf'));
  await expect(page.locator('#shareHint')).toContainText('ONE ZIP');
  expect((await download(page.locator('#downloadShareBundle'))).includes(sealed), 'the ZIP holds the sealed file byte for byte').toBeTruthy();

  const file = { name: 'record-sealed.pdf', mimeType: 'application/pdf', buffer: sealed };
  await page.goto('/verify.html');
  await page.locator('#fileInput').setInputFiles(file);
  await expect(page.locator('#previewBox canvas'), 'a phone shows the first page, not an empty box').toBeVisible({ timeout: 30000 });
  await expect(async () => {
    await page.locator('#quickShareBtn').click();
    expect(await page.evaluate(() => window.shares.length)).toBeGreaterThan(0);
  }).toPass({ timeout: 30000 });
  const [first] = await page.evaluate(() => window.shares);
  expect(first.files.map((f) => f.name)).toEqual(['record-sealed.pdf', `${sealId}-verification-certificate.pdf`]);
  expect(Buffer.from(first.files[0].bytes).equals(sealed), 'the shared document is the verified file').toBeTruthy();

  // Quick Share saved the ZIP already: Download all saves its own copy, and each file can be saved alone.
  const again = page.waitForEvent('download');
  await page.locator('#downloadAllBtn').click();
  expect((await again).suggestedFilename()).toMatch(/-sealed-bundle-\d+\.zip$/);
  expect((await download(page.locator('#saveEachBox button', { hasText: 'record-sealed.pdf' }))).equals(sealed), 'the file saved alone is the verified file').toBeTruthy();

  // A link of a file on Google Drive becomes a PDF with its QR code, naming the verified file.
  await page.locator('#driveQrLink').fill('https://example.com/file/d/1AbCdEfGhIjKlMnOpQrStUv/view');
  await page.locator('#driveQrMakeBtn').click();
  await expect(page.locator('#driveQrError')).toContainText('not a Google Drive link');
  await page.locator('#driveQrLink').fill('https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUv/view?usp=sharing');
  const qrPage = await download(page.locator('#driveQrMakeBtn'));
  expect(qrPage.includes('(https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUv/view)'), 'the code can also be tapped').toBeTruthy();
  const qrText = await page.evaluate(async (bytes) => {
    const pdf = await pdfjsLib.getDocument({ data: Uint8Array.from(bytes) }).promise;
    return pdf.numPages + ' ' + (await (await pdf.getPage(1)).getTextContent()).items.map((i) => i.str).join(' ');
  }, Array.from(qrPage));
  expect(qrText).toMatch(new RegExp(`^1 .*Scan to download the sealed file.*record-sealed\\.pdf.*${sealId}`));

  await page.getByRole('button', { name: 'Share Link Only' }).click();
  const link = await page.evaluate(() => window.shares.at(-1).url);
  expect(link).toMatch(/^https:\/\/verumglobal\.foundation\/verify\.html\?h=[0-9a-f]{32}&m=/);
  const hash = createHash('sha512').update(sealed).digest('hex').slice(0, 32);
  for (const query of [new URL(link).search, `?seal=${sealId}&hash=${hash}`]) { // the link as it is now, and as it was
    await page.goto(`/verify.html${query}`);
    await expect(page.locator('#linkSealNote')).toContainText(sealId);
    await page.locator('#fileInput').setInputFiles(file);
    await expect(page.locator('#qrCrossBlocks')).toContainText('QR hash matches the SHA-512 of the uploaded sealed file', { timeout: 30000 });
    await expect(page.locator('#qrCrossBlocks')).not.toContainText(/mismatch/i);
  }
});

test('a changed copy, a voice note and a locked PDF each get the verdict the file earns', async ({ page }) => {
  await installOfflineGuard(page);
  await page.addInitScript(() => {
    const nativeFetch = window.fetch.bind(window);
    window.__calendarUrls = [];
    window.fetch = (input, init) => {
      const url = typeof input === 'string' ? input : input.url;
      if (!/opentimestamps\.org|eternitywall\.com/.test(url)) return nativeFetch(input, init);
      window.__calendarUrls.push(url);
      return Promise.reject(new TypeError('Offline test: no timestamping'));
    };
  });
  const pdf = (name, buffer) => ({ name, mimeType: 'application/pdf', buffer });
  const save = async (locator) => {
    const event = page.waitForEvent('download');
    await locator.click();
    const chunks = [];
    for await (const chunk of await (await event).createReadStream()) chunks.push(chunk);
    return Buffer.concat(chunks);
  };
  await page.goto('/seal-document.html');
  const source = await makeSyntheticPdf(page, SYNTHETIC_TEXT);
  await page.locator('#fileInput').setInputFiles(pdf('record.pdf', source));
  await expect(page.locator('#sealBtn')).toBeEnabled();
  await page.locator('#sealBtn').click();
  await expect(page.locator('#results')).toHaveClass(/visible/, { timeout: 90000 });
  const sealed = await save(page.locator('#downloadSealedPdf'));
  // The amount is changed and the file saved by another program: the seal record goes with it.
  const changed = Buffer.from(await page.evaluate(async (b64) => {
    const doc = await PDFLib.PDFDocument.load(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)), { updateMetadata: false });
    doc.getPage(1).drawText('R90,000', { x: 60, y: 700, size: 11 });
    return Array.from(await doc.save());
  }, sealed.toString('base64')));
  // The PDF arrives locked: it is sealed exactly as it is, and its seal is on the certificate.
  const locked = Buffer.from(await page.evaluate((b64) => Array.from(window.VOEncryptPDF(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)), 'synthetic-pass', null, 'deadbeef00112233445566778899aabb')), source.toString('base64')));
  await page.goto('/seal-document.html');
  await page.locator('#fileInput').setInputFiles(pdf('locked.pdf', locked));
  await expect(page.locator('#sealBtn')).toBeEnabled();
  await page.locator('#sealBtn').click();
  await expect(page.locator('#results')).toHaveClass(/visible/, { timeout: 90000 });
  await expect(page.locator('#downloadSealedPdf')).toContainText('Keep your own file');
  await expect(page.locator('#results')).not.toContainText('Sealing failed');
  await expect(page.locator('#results .preview-section'), 'a locked file has no stamped pages to describe').toBeHidden();
  const lockedCert = await save(page.locator('#downloadGrid a', { hasText: 'Seal Certificate (shareable)' }));
  // A voice note, sealed with a password: the ZIP is locked and the certificate names the audio.
  const note = Buffer.from('OggS synthetic voice note bytes');
  await page.goto('/seal-document.html');
  await page.locator('#fileInput').setInputFiles({ name: 'PTT-20260109-WA0001.opus', mimeType: 'audio/ogg', buffer: note });
  await page.locator('#passwordToggle').check();
  await page.locator('#docPassword').fill('synthetic-pass');
  await page.locator('#docPasswordConfirm').fill('synthetic-pass');
  await page.locator('#sealBtn').click();
  const zipLink = page.locator('#audioSealStatus a[download="voice-notes-sealed.zip"]');
  await expect(zipLink).toContainText('password-locked', { timeout: 90000 });
  expect((await save(zipLink)).includes(note), 'the audio is not readable in the locked ZIP').toBeFalsy();
  const noteCert = Buffer.from(await page.evaluate(async (bytes) => {
    const sha512 = await computeSHA512(Uint8Array.from(bytes));
    return Array.from(await buildSealCertificate({ fileName: 'PTT-20260109-WA0001.opus', sha512, sealId: 'VO-' + sha512.slice(0, 12).toUpperCase(),
      timestampISO: '2026-01-09T10:00:00.000Z', pageCount: null, otsSubmitted: false, otsCalendar: null, otsDigest: null, qrDataURL: null }));
  }, Array.from(note)));

  const title = page.locator('#statusTitle');
  await page.goto('/verify.html');
  await page.locator('#fileInput').setInputFiles(pdf('record-sealed.pdf', changed));
  await expect(title).toHaveText('Not the Sealed File — Changed After Sealing', { timeout: 30000 });
  for (const [file, cert] of [[pdf('locked.pdf', locked), lockedCert], [{ name: 'PTT-20260109-WA0001.opus', mimeType: 'audio/ogg', buffer: note }, noteCert]]) {
    await page.goto('/verify.html');
    await page.locator('#fileInput').setInputFiles(file);
    await expect(page.locator('#asIsCertBox')).toBeVisible({ timeout: 30000 });
    const fingerprint = createHash('sha256').update(file.buffer).digest('hex');
    const lookups = () => page.evaluate((hex) => window.__calendarUrls.filter((u) => u.includes(hex)).length, fingerprint);
    await page.locator('#asIsCertInput').setInputFiles(pdf('record-sealed.pdf', sealed));
    await expect(page.locator('#asIsCertNote')).toContainText('is not a Verum Omnis Seal Certificate');
    if (cert === noteCert) expect(await lookups(), 'a file no certificate names yet is not looked up anywhere').toBe(0);
    await expect(page.locator('#otsUploadBtn'), 'a person with only the receipt can still use it').toBeVisible();
    await page.locator('#asIsCertInput').setInputFiles(pdf('other.pdf', cert === noteCert ? lockedCert : noteCert));
    await expect(title).toHaveText('Not the File on This Certificate', { timeout: 30000 });
    await page.locator('#asIsCertInput').setInputFiles(pdf('certificate.pdf', cert));
    await expect(title).toHaveText('File Matches Its Certificate', { timeout: 30000 });
    await expect(page.locator('#asIsCertBox')).toBeHidden();
    if (cert === noteCert) {
      await expect.poll(lookups, 'the certificate names the note, so its timestamp is looked up').toBeGreaterThan(0);
    }
    await page.locator('#fileInput').setInputFiles({ ...file, buffer: Buffer.concat([file.buffer, Buffer.from(' ')]) });
    await expect(title, 'one added byte is no longer that file').not.toHaveText('File Matches Its Certificate', { timeout: 30000 });
  }
});

// A recording over 6 MB was sealed and left without a transcript. It is now cut into pieces in
// the browser. The sound is a tone with silences in it; the service's answers are made up.
test('a long recording is transcribed in pieces and its report prints every word and the whole fingerprint', async ({ page }) => {
  await installOfflineGuard(page);
  await page.addInitScript(() => {
    const nativeFetch = window.fetch.bind(window);
    window.__pieces = [];
    window.fetch = async (input, init) => {
      const url = typeof input === 'string' ? input : input.url;
      if (/opentimestamps\.org|eternitywall\.com/.test(url)) { // a calendar that accepts every digest
        const uri = new TextEncoder().encode('https://alice.btc.calendar.opentimestamps.org');
        return new Response(new Uint8Array([0, 0x83, 0xdf, 0xe3, 0x0d, 0x2e, 0xf9, 0x0c, 0x8e, uri.length + 1, uri.length, ...uri]));
      }
      if (/\/api\/v1\/site\/health$/.test(url)) return Response.json({ ok: true });
      if (!/\/api\/v1\/ai\/transcribe$/.test(url)) return nativeFetch(input, init);
      const wav = Uint8Array.from(atob(JSON.parse(init.body).audio), (c) => c.charCodeAt(0));
      window.__pieces.push({ head: String.fromCharCode(...wav.subarray(0, 4)), seconds: (wav.length - 44) / 32000 });
      const n = window.__pieces.length;
      if (n === 2) return Response.json({ ok: false, error: 'transcription_failed' }, { status: 502 });
      if (n === 4) return Response.json({ ok: false, error: 'empty_transcript' }, { status: 502 });
      return Response.json({ ok: true, machineGenerated: true, text: Array.from({ length: 250 }, (_, i) => 'p' + n + 'w' + i).join(' ') + ' \u200e\u{1F600} end' + n });
    };
    // The report is kept before it is sealed, so its words can be read back.
    window.addEventListener('DOMContentLoaded', () => {
      const build = window.buildVoiceNoteReport;
      window.buildVoiceNoteReport = async (...a) => { const b = await build(...a); window.__report = Array.from(b); return b; };
    });
  });
  // 185 seconds, 24 kHz, 16 bit: 8.9 MB. Silent for one second at 55 s and at 111 s.
  const rate = 24000, seconds = 185, data = Buffer.alloc(rate * seconds * 2), head = Buffer.alloc(44);
  for (let i = 0; i < rate * seconds; i++) {
    const s = Math.floor(i / rate);
    data.writeInt16LE(s === 55 || s === 111 ? 0 : Math.round(9000 * Math.sin(i / 9)), i * 2);
  }
  head.write('RIFF', 0); head.writeUInt32LE(36 + data.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22); head.writeUInt32LE(rate, 24); head.writeUInt32LE(rate * 2, 28);
  head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(data.length, 40);
  const wav = Buffer.concat([head, data]);
  await page.goto('/seal-document.html');
  await page.evaluate(() => { setSealMode('forensic'); });
  await page.locator('#fileInput').setInputFiles({ name: 'AUD-20260109-WA0001.wav', mimeType: 'audio/wav', buffer: wav });
  await page.locator('#fileInput').setInputFiles({ name: 'chat.txt', mimeType: 'text/plain', buffer: Buffer.from('2026/01/09, 10:00 - A Sender: \u200eAUD-20260109-WA0001.wav \u{1F600} (file attached)') });
  await expect(page.locator('#voTranscribeNote')).toContainText('Transcription: on');
  await page.locator('#sealBtn').click();
  await expect(page.locator('#audioSealStatus a[download="voice-note-evidence-report-sealed.pdf"]')).toBeVisible({ timeout: 90000 });
  await expect(page.locator('#audioSealStatus')).toContainText('transcribed, see the Evidence Report (1 of 3 pieces could not be)');
  // The report holds the transcript, so it has its own receipt, beside it and in the ZIP.
  const files = await page.evaluate(async () => {
    const read = async (a) => {
      const blob = await (await fetch(a.href)).blob();
      const url = await new Promise((done) => { const r = new FileReader(); r.onload = () => done(r.result); r.readAsDataURL(blob); });
      return { name: a.download, base64: url.slice(url.indexOf(',') + 1) };
    };
    return Promise.all(Array.from(document.querySelectorAll('#audioSealStatus a[download]'), read));
  });
  const file = (pattern) => Buffer.from(files.find((f) => pattern.test(f.name)).base64, 'base64');
  const receipt = file(/^voice-note-evidence-report-VO-[0-9A-F]{12}\.ots$/), sealedReport = file(/^voice-note-evidence-report-sealed\.pdf$/), zip = file(/^voice-notes-sealed\.zip$/);
  expect(receipt.includes(createHash('sha256').update(sealedReport).digest()), 'the receipt is for the report as delivered').toBeTruthy();
  expect(zip.includes(receipt) && zip.includes(sealedReport), 'the ZIP holds both').toBeTruthy();
  await expect(page.locator('#audioSealStatus')).not.toContainText('did not reach a calendar');
  const pieces = await page.evaluate(() => window.__pieces);
  expect(pieces.map((x) => x.head), 'three pieces, the failed one sent twice').toEqual(['RIFF', 'RIFF', 'RIFF', 'RIFF']);
  expect(pieces[0].seconds).toBeGreaterThan(55); expect(pieces[0].seconds).toBeLessThan(56);
  expect(pieces[1].seconds).toBe(pieces[2].seconds);
  expect(pieces[0].seconds + pieces[1].seconds + pieces[3].seconds).toBeCloseTo(seconds, 1);
  const printed = await page.evaluate(async () => {
    await voLoadPdfReader();
    const doc = await pdfjsLib.getDocument({ data: Uint8Array.from(window.__report) }).promise;
    let text = '', right = 0, top = 0;
    for (let p = 1; p <= doc.numPages; p++) for (const i of (await (await doc.getPage(p)).getTextContent()).items) { text += i.str + ' '; right = Math.max(right, i.transform[4] + i.width); if (p > 1) top = Math.max(top, i.transform[5]); }
    return { text: text.replace(/\s+/g, ' '), right, top };
  });
  for (const w of ['p1w0 ', 'p1w249 ? end1', 'p3w0 ', 'p3w249 ? end3']) expect(printed.text).toContain(w);
  expect(printed.text).toMatch(/0:00 to 0:55.*0:55 to 1:51.*1:51 to 3:05 \[transcription unavailable \(empty_transcript\)/);
  expect(printed.text, 'a letter replaced in a quoted chat line is disclosed').toMatch(/AUD-20260109-WA0001\.wav \? \(file attached\)" A sign this report cannot print is shown as "\?"\. The chat export in the bundle holds the line exactly\./);
  const sha = createHash('sha512').update(wav).digest('hex');
  expect(printed.text, 'the whole fingerprint is on the page').toContain(sha.slice(0, 64) + ' ' + sha.slice(64));
  expect(printed.right, 'nothing runs past the right margin').toBeLessThan(537);
  expect(printed.top, 'after the first page the words start below the page code').toBeLessThan(740);
  expect(printed.top).toBeGreaterThan(0);
});
