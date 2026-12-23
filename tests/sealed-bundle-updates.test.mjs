/**
 * Already-sealed bundles: password protection and investigation updates
 * (founder request, Liam Highcock, 23 December 2026). Pins:
 *   1. a sealed VO-SEAL2 PDF is detected by its SHA-512 self-check (MATCH);
 *   2. the password wrap (.vopw) leaves the sealed bytes unchanged: unlocking
 *      returns the byte-identical file, which still verifies; a wrong password
 *      or a changed header fails; an unsealed file is refused;
 *   3. an investigation update leaves the previous bundle byte-identical and
 *      adds no second watermark to it; only the new evidence is sealed;
 *   4. the chain metadata (attachment + PREVCHAIN keyword) holds the previous
 *      seal ID, sealed-file SHA-512 and seal time, and survives sealing;
 *   5. the seal page and verify page are wired to the module.
 */
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const PDFLib = require('pdf-lib');
globalThis.PDFLib = PDFLib;
const SB = require('../sealed-bundle-updates.js');

let pass = 0, fail = 0;
const ok = (c, n) => { if (c) pass++; else { fail++; console.error('  FAIL: ' + n); } };
const read = (p) => readFileSync(p, 'utf8');
const sha512 = (b) => createHash('sha512').update(b).digest('hex');
const u16 = (s) => [...s].map(c => c.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0')).join('');
const eq = (a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)) === 0;
const latin1 = (b) => Buffer.from(b).toString('latin1');
const count = (hay, needle) => latin1(hay).split(needle).length - 1;

console.log('======================================================');
console.log('RUN  sealed-bundle-updates.test.mjs');
console.log('======================================================\n');

const PH = '0'.repeat(128);
// Seal a PDF the way the seal page does: cover page, watermark text, VO-SEAL2
// Subject with the placeholder patched to the sealed-file hash after saving.
async function sealLike(bytes, label) {
  const doc = await PDFLib.PDFDocument.load(bytes);
  const cover = doc.insertPage(0, [595, 842]);
  cover.drawText('SEALED BUNDLE cover ' + label, { x: 50, y: 780, size: 14 });
  for (const p of doc.getPages()) p.drawText('VERUM OMNIS SEALED ORIGINAL watermark', { x: 30, y: 20, size: 8 });
  const orig = sha512(bytes);
  doc.setSubject('VO-SEAL2|' + PH + '|VO-' + orig.slice(0, 12).toUpperCase() + '|ORIG:' + orig + '|OTS:DELIVERED-FILE-SHA256');
  doc.setTitle(label);
  doc.setCreationDate(new Date('2026-12-18T07:52:59Z'));
  const saved = Buffer.from(await doc.save({ useObjectStreams: false }));
  const at = saved.indexOf(Buffer.from(u16('VO-SEAL2|' + PH), 'latin1'));
  if (at < 0) throw new Error('placeholder missing');
  saved.write(u16(sha512(saved)), at + u16('VO-SEAL2|').length, 'latin1');
  return new Uint8Array(saved);
}
async function plainPdf(text) {
  const d = await PDFLib.PDFDocument.create();
  d.addPage([595, 842]).drawText(text, { x: 50, y: 780, size: 12 });
  return new Uint8Array(await d.save({ useObjectStreams: false }));
}

const prior = await sealLike(await plainPdf('Previously sealed bundle: founding affidavit'), 'prior-bundle.pdf');
const priorCopy = new Uint8Array(prior);

// ---- 1. detection -------------------------------------------------------------
{
  const info = await SB.inspectSealedBundle(prior, 'prior-bundle.pdf');
  ok(info.sealed === true && info.scheme === 'v2', 'sealed VO-SEAL2 PDF recognised as sealed');
  ok(info.selfCheck === 'MATCH', 'VO-SEAL2 SHA-512 self-check is MATCH');
  ok(info.alreadySealed === true, 'alreadySealed true only when the self-check matches');
  ok(/^VO-[0-9A-F]{12}$/.test(info.sealId || ''), 'seal ID read: ' + info.sealId);
  ok(info.sealedFileSha512 === sha512(prior), 'sealed-file SHA-512 is the plain SHA-512 of the delivered bytes');
  ok(info.sealTimeText === '18/12/2026 09:52:59 Africa/Johannesburg', 'seal time read from the sealed file: ' + info.sealTimeText);
  ok(info.pageCount === 2, 'page count read (cover + document)');
  const unsealed = await SB.inspectSealedBundle(await plainPdf('ordinary letter'), 'letter.pdf');
  ok(unsealed.alreadySealed === false && unsealed.sealed === false, 'unsealed PDF is not detected as already sealed');
  const tampered = new Uint8Array(prior); tampered[tampered.length - 20] ^= 1;
  const t = await SB.inspectSealedBundle(tampered, 'prior-bundle.pdf');
  ok(t.alreadySealed === false, 'a sealed file whose bytes changed no longer passes the self-check');
}

// ---- 2. password wrap -----------------------------------------------------------
let wrapped = null;
{
  wrapped = await SB.wrapSealedPdf(prior, 'correct horse battery', { fileName: 'prior-bundle.pdf' });
  ok(SB.isWrappedSealedContainer(wrapped.bytes), 'output is a VO sealed wrap container');
  ok(/\.vopw$/.test(wrapped.fileName), 'download name ends in .vopw: ' + wrapped.fileName);
  ok(wrapped.header.innerSealId === SB.readSealRecord(prior).sealId, 'container header records the inner seal ID');
  ok(wrapped.header.innerSealedFileSha512 === sha512(prior), 'container header records the inner sealed-file SHA-512');
  ok(wrapped.header.innerSealTime === '18/12/2026 09:52:59 Africa/Johannesburg', 'container header records the inner seal time');
  ok(latin1(wrapped.bytes).indexOf('VO-SEAL2|') < 0 && latin1(wrapped.bytes).indexOf(u16('VO-SEAL2|')) < 0, 'sealed content is encrypted inside the container');
  ok(eq(prior, priorCopy), 'wrapping did not change the sealed original');
  const u = await SB.unwrapSealedPdf(wrapped.bytes, 'correct horse battery');
  ok(eq(u.bytes, prior), 'unlocking returns the byte-identical sealed original');
  ok(u.matchesRecordedSha512 === true, 'unlocked bytes match the SHA-512 recorded in the container');
  ok(u.sealSelfCheck === 'MATCH', 'the inner file still verifies after unlocking');
  ok((await SB.inspectSealedBundle(u.bytes, 'x.pdf')).selfCheck === 'MATCH', 'verify-page self-check on the unlocked file is MATCH');
  let wrong = null;
  try { await SB.unwrapSealedPdf(wrapped.bytes, 'wrong password'); } catch (e) { wrong = e.message; }
  ok(wrong && /wrong password|modified/.test(wrong), 'wrong password fails to unlock');
  const tam = new Uint8Array(wrapped.bytes);
  const idAt = latin1(tam).indexOf(wrapped.header.innerSealId);
  tam[idAt + 4] ^= 1;
  let tamErr = null;
  try { await SB.unwrapSealedPdf(tam, 'correct horse battery'); } catch (e) { tamErr = e.message; }
  ok(tamErr !== null, 'a changed container header fails to unlock (header is authenticated)');
  let refused = null;
  try { await SB.wrapSealedPdf(await plainPdf('not sealed'), 'correct horse battery', { fileName: 'n.pdf' }); } catch (e) { refused = e.message; }
  ok(refused !== null, 'an unsealed file is refused by the wrap (it goes through normal sealing instead)');
}

// ---- 3 + 4. investigation update ------------------------------------------------
{
  const info = await SB.inspectSealedBundle(prior, 'prior-bundle.pdf');
  const newDoc = await plainPdf('New evidence: letter dated 3 March 2026');
  const findings = { fileName: 'previous-forensic-report.pdf', sha512: 'c3'.repeat(64) };
  const record = SB.buildChainRecord(info, { priorBytes: prior.length, previousFindings: findings, newEvidence: [{ fileName: 'new-evidence.pdf', sha512: sha512(newDoc) }] });
  ok(record.previousSeals.length === 1 && record.previousSeals[0].sealId === info.sealId, 'chain record names the previous seal ID');
  ok(record.previousSeals[0].sealedFileSha512 === sha512(prior), 'chain record holds the previous sealed-file SHA-512');
  ok(record.previousSeals[0].sealedAt === info.sealTimeText, 'chain record holds the previous seal time');
  ok(record.previousSeals[0].document && record.previousSeals[0].document.fileName === 'prior-bundle.pdf', 'chain record holds the previous document information');
  const chainedInput = await SB.embedChainRecord(newDoc, record);
  const kw = SB.readPrevChainKeyword(chainedInput);
  ok(kw.length === 1 && kw[0].sealId === info.sealId && sha512(prior).startsWith(kw[0].sha512Prefix), 'PREVCHAIN keyword on the new evidence carries the previous seal ID and hash prefix');
  const sealedNew = await sealLike(chainedInput, 'new-evidence.pdf');
  const newInfo = await SB.inspectSealedBundle(sealedNew, 'new-evidence-sealed.pdf');
  ok(newInfo.selfCheck === 'MATCH', 'the sealed new evidence verifies (VO-SEAL2 MATCH)');
  const att = await SB.readChainAttachment(sealedNew);
  ok(att && att.previousSeals && att.previousSeals[0].sealId === info.sealId, 'sealed new evidence carries the chain attachment with the previous seal ID');
  ok(att && att.previousSeals[0].sealedFileSha512 === sha512(prior), 'chain attachment in the sealed new evidence holds the previous SHA-512');
  ok(att && att.previousFindings && att.previousFindings.included === true, 'chain attachment records that the previous findings were included');
  ok(eq(prior, priorCopy), 'the previous bundle is byte-identical after the investigation update');
  ok((await SB.inspectSealedBundle(prior, 'prior-bundle.pdf')).selfCheck === 'MATCH', 'the previous bundle still verifies after the update');
  const wmBefore = count(priorCopy, 'VERUM OMNIS SEALED ORIGINAL watermark');
  ok(count(prior, 'VERUM OMNIS SEALED ORIGINAL watermark') === wmBefore, 'no second watermark was added to the previous bundle');
  ok(count(prior, 'SEALED BUNDLE cover') === count(priorCopy, 'SEALED BUNDLE cover'), 'no second cover was added to the previous bundle');
  ok(SB.readSealRecord(prior).chainIds.length === 0 && SB.readSealRecord(prior).sealId === info.sealId, 'the previous bundle still carries only its own seal');

  // The sealed forensic report of the update is chained the same way.
  const report = await plainPdf('Forensic report of the investigation update');
  const chainedReport = await SB.embedChainRecord(report, record);
  const sealedReport = await sealLike(chainedReport, 'forensic-report');
  const rAtt = await SB.readChainAttachment(sealedReport);
  ok((await SB.inspectSealedBundle(sealedReport)).selfCheck === 'MATCH', 'the sealed forensic report verifies');
  ok(rAtt && rAtt.previousSeals[0].sealId === info.sealId && rAtt.previousSeals[0].sealedFileSha512 === sha512(prior), 'sealed forensic report carries the chain record with the previous seal ID and SHA-512');

  // A second update chains through the earlier record.
  const second = await SB.inspectSealedBundle(sealedNew, 'new-evidence-sealed.pdf');
  const rec2 = SB.buildChainRecord(second, {});
  ok(rec2.previousSeals.length === 2 && rec2.previousSeals[0].sealId === info.sealId && rec2.previousSeals[1].sealId === second.sealId, 'a later update keeps the earlier chain: previous seals in order');

  const req = SB.buildScanRequest(info, [{ fileName: 'new-evidence.pdf', sha512: sha512(newDoc) }], { includePreviousFindings: true, previousFindings: findings });
  const roles = req.sources.map(s => s.role).join(',');
  ok(roles === 'previous-sealed-bundle,previous-findings,new-evidence', 'scan request lists previous bundle, previous findings, new evidence: ' + roles);
  ok(req.sources[0].resealed === false && req.sources[0].sealSelfCheck === 'MATCH', 'scan request marks the previous bundle verified and not resealed');
  const req2 = SB.buildScanRequest(info, [{ fileName: 'new-evidence.pdf' }], { includePreviousFindings: false, previousFindings: findings });
  ok(!req2.sources.some(s => s.role === 'previous-findings'), 'previous findings left out of the scan when not chosen');
}

// ---- 5. wiring --------------------------------------------------------------------
{
  const s = read('seal-document.html');
  ok(/<script src="\/sealed-bundle-updates\.js/.test(s), 'seal page loads sealed-bundle-updates.js');
  ok(/offerSealedBundleOptions\(fileBytes/.test(s), 're-seal guard offers the already-sealed options');
  ok(s.includes('Password-protect this sealed document'), 'guard has "Password-protect this sealed document"');
  ok(s.includes('Update this investigation with new documents'), 'guard has "Update this investigation with new documents"');
  ok(/if \(await voSbuInterceptMultiSelection\(\)\) return;/.test(s), 'a sealed bundle picked with new documents is not merged');
  ok(/voSbuScanCorpus\(fileBytes\)/.test(s) && /runForensicEngine\(fileBytes, pdfDocForForensics/.test(s) && /fileBytes = voSealedInputBytes;/.test(s), 'forensic scan of an update reads the update corpus and restores the new evidence bytes');
  ok(/window\._voReportPack && window\._voReportPack\.bytes && u\.reportChained/.test(s), 'update note only claims the forensic report carries the chain record when the report was produced and chained');
  ok(/function voSbuReportDocuments\(fallback\)[\s\S]{0,600}investigation update linked to/.test(s), 'update report lists the new evidence / investigation update first so the cover title names it');
  ok(/reportBytes = await voSbuChainReport\(reportBytes\);\n\s*var rSha512 = await computeSHA512\(reportBytes\);/.test(s), 'report is chained before its hash and seal');
  const v = read('verify.html');
  ok(/<script src="\/sealed-bundle-updates\.js/.test(v), 'verify page loads sealed-bundle-updates.js');
  ok(/handleWrappedSealedFile\(file\)/.test(v) && /unwrapSealedPdf\(buf, pwd\)/.test(v), 'verify page unlocks .vopw containers');
  ok(/matchesRecordedSha512/.test(v), 'verify page checks the unlocked file against the recorded SHA-512');
  ok(/\.vopw/.test(v), 'verify page file picker accepts .vopw');
  const all = s + v + read('sealed-bundle-updates.js');
  ok(!/(seal|hash|fingerprint)[^."]{0,60}(does not|doesn.t|cannot|can.t) prove (the )?(truth|authenticity)|not proof of (truth|authenticity)/i.test(all), 'no wording that a seal or hash does not prove truth or authenticity');
}

console.log('\nsealed-bundle-updates: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
