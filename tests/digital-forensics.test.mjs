/**
 * Digital-forensics module (raw PDF structure): revision snapshots, saves after
 * a digital signature, embedded active content, XMP vs Info disagreement.
 * Synthetic byte fixtures — every check must fire on the doctored case and stay
 * quiet on the clean single-save case (a Verum-sealed output's shape).
 */
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const ENGINE = require('../forensic-engine-page.js');
const SCAN = ENGINE.voDigitalForensicsScan;

let pass = 0, fail = 0;
const ok = (c, n) => { if (c) pass++; else { fail++; console.error('  FAIL: ' + n); } };

console.log('======================================================');
console.log('RUN  digital-forensics.test.mjs');
console.log('======================================================\n');

const bytes = (s) => Uint8Array.from(s, (ch) => ch.charCodeAt(0) & 0xff);
const pad = 'x'.repeat(200);
const fakeDoc = (over = {}) => ({
  getProducer: () => over.producer ?? 'pdf-lib (https://github.com/Hopding/pdf-lib)',
  getCreator: () => over.creator ?? '',
  getCreationDate: () => over.creationDate ?? new Date('2026-01-10T10:00:00Z'),
  getModificationDate: () => over.modDate ?? new Date('2026-01-10T10:00:00Z'),
});

// Clean single-save file (the shape of Verum's own sealed output): quiet.
{
  const f = SCAN(bytes('%PDF-1.7\n' + pad + '\nstartxref\n123\n%%EOF\n'), fakeDoc());
  ok(f.length === 0, 'clean single-revision file yields ZERO digital-forensics findings: got ' + f.map(x => x.type).join(','));
}

// Linearized file (2 EOFs) must NOT flag revisions.
{
  const f = SCAN(bytes('%PDF-1.7\n%%EOF\n' + pad + '\n%%EOF\n'), fakeDoc());
  ok(!f.some(x => x.type === 'CT30'), 'two EOFs (linearized) does not flag revision history');
}

// Phase 1 (ENGINE.md §12.46): revision history is read from the file's structure.
// A file ending is "startxref <n> %%EOF"; each later ending closes one update,
// classified by the objects it adds.
const end = (n) => '\nxref\n0 1\n0000000000 65535 f \ntrailer\n<< /Size 9 >>\nstartxref\n' + n + '\n%%EOF\n';
const pageUpdate = (n) => n + ' 0 obj\n<< /Length 20 >>\nstream\nBT (changed) Tj ET\nendstream\nendobj\n' + (n + 1) + ' 0 obj\n<< /Type /Page /Contents ' + n + ' 0 R >>\nendobj\n';
const fontUpdate = '7 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n';
const infoUpdate = '8 0 obj\n<< /Producer (Microsoft Word) /ModDate (D:20260101) >>\nendobj\n';
const xmpUpdate = '9 0 obj\n<< /Type /Metadata /Subtype /XML /Length 10 >>\nstream\n<x:xmpmeta/>\nendstream\nendobj\n';
const xrefStmUpdate = '10 0 obj\n<< /Type /XRef /Size 11 /W [1 2 1] /Length 4 >>\nstream\nabcd\nendstream\nendobj\n';
const original = '%PDF-1.7\n1 0 obj\n<< /Type /Catalog >>\nendobj\n' + pad + end(9);

// Two content updates after the original save = embedded revision snapshots (CT30, low severity).
{
  const f = SCAN(bytes(original + pageUpdate(3) + end(100) + fontUpdate + end(200)), fakeDoc());
  const hit = f.find(x => x.type === 'CT30');
  ok(!!hit && hit.severity <= 2 && /2 embedded revision snapshots/.test(hit.evidence) && /pages/.test(hit.evidence) && /fonts/.test(hit.evidence),
    'two content updates flag embedded revision snapshots at low severity, naming what they touched (' + (hit && hit.evidence) + ')');
}
// One content update stays below the threshold, as under the former rule.
{
  const f = SCAN(bytes(original + pageUpdate(3) + end(100)), fakeDoc());
  ok(!f.some(x => x.type === 'CT30') && !f.voRevisionNote, 'a single content update (two endings) does not flag revision history and needs no note');
}
// Linearized file, then one real edit: three endings, one content update. Not a revision history.
{
  const lin = '%PDF-1.7\n1 0 obj\n<< /Linearized 1 /L 5000 /N 1 >>\nendobj\n' + end(0) + '2 0 obj\n<< /Type /Catalog >>\nendobj\n' + pad + end(400);
  const f = SCAN(bytes(lin + pageUpdate(3) + end(900)), fakeDoc());
  ok(!f.some(x => x.type === 'CT30'), 'a linearized file with one later edit (three %%EOF) does not flag revision history');
  ok(/linearized/.test(f.voRevisionNote || '') && /1 incremental update that adds/.test(f.voRevisionNote || ''),
    'the suppression is disclosed as an engine note (' + f.voRevisionNote + ')');
  const R = ENGINE.voPdfRevisions(bytes(lin + pageUpdate(3) + end(900)));
  ok(R.linearized === true && R.updates.length === 1 && R.contentUpdates.length === 1, 'voPdfRevisions reads the linearized first-page section as part of the original save');
}
// Updates that add only metadata (Info dictionary, XMP stream) or only an xref are not edits.
{
  const f = SCAN(bytes(original + infoUpdate + end(100) + xmpUpdate + xrefStmUpdate + end(200) + end(300)), fakeDoc());
  ok(!f.some(x => x.type === 'CT30'), 'updates adding only metadata, an xref stream or nothing do not flag revision history');
  ok(/3 update\(s\) add only metadata or no objects/.test(f.voRevisionNote || ''), 'the metadata-only updates are named in the note (' + f.voRevisionNote + ')');
}
// "%%EOF" inside a stream is text, not a file ending.
{
  const f = SCAN(bytes(original.replace(pad, '4 0 obj\n<< /Length 30 >>\nstream\nsee %%EOF and %%EOF here\nendstream\nendobj\n')), fakeDoc());
  ok(!f.some(x => x.type === 'CT30') && /not file endings/.test(f.voRevisionNote || ''), 'a %%EOF string inside a stream is not counted as a file ending, and that is disclosed');
}
// Two content updates plus benign ones: only the content updates are counted, and the rest are named.
{
  const f = SCAN(bytes(original + infoUpdate + end(100) + pageUpdate(3) + end(200) + pageUpdate(5) + end(300)), fakeDoc());
  const hit = f.find(x => x.type === 'CT30');
  ok(!!hit && /2 embedded revision snapshots/.test(hit.evidence) && /1 update\(s\) adding only metadata or no objects/.test(hit.evidence),
    'only content updates are counted, and the benign ones are named in the finding');
}
// Determinism: the same bytes give the same reading.
{
  const b = bytes(original + pageUpdate(3) + end(100) + fontUpdate + end(200));
  ok(JSON.stringify(ENGINE.voPdfRevisions(b)) === JSON.stringify(ENGINE.voPdfRevisions(b)), 'voPdfRevisions is deterministic');
}

// Saves after a digital signature (CT41): /ByteRange then 2 EOFs after it.
{
  const f = SCAN(bytes('%PDF-1.7\n%%EOF\n /ByteRange [0 100 200 50] ' + pad + '%%EOF\n' + pad + '%%EOF\n'), fakeDoc());
  const hit = f.find(x => x.type === 'CT41');
  ok(!!hit && /AFTER a digital signature/.test(hit.evidence), 'save after signature flags CT41');
}
// Signature as the LAST revision (normal signing) must NOT flag CT41.
{
  const f = SCAN(bytes('%PDF-1.7\n%%EOF\n' + pad + ' /ByteRange [0 100 200 50] ' + pad + '%%EOF\n'), fakeDoc());
  ok(!f.some(x => x.type === 'CT41'), 'signature in the final revision does not flag post-signing saves');
}

// Embedded JavaScript flags CT42 (low severity).
{
  const f = SCAN(bytes('%PDF-1.7\n /JavaScript (app.alert) ' + pad + '%%EOF\n'), fakeDoc());
  ok(f.some(x => x.type === 'CT42' && x.severity <= 2), 'embedded /JavaScript flags active content at low severity');
}

// XMP vs Info creation-date disagreement beyond 26h flags CT29.
{
  const xmp = '<x:xmpmeta xmlns:x="adobe:ns:meta/"><xmp:CreateDate>2018-05-01T09:00:00Z</xmp:CreateDate></x:xmpmeta>';
  const f = SCAN(bytes('%PDF-1.7\n' + xmp + '\n' + pad + '%%EOF\n'), fakeDoc({ creationDate: new Date('2026-01-10T10:00:00Z') }));
  const hit = f.find(x => x.type === 'CT29');
  ok(!!hit && /metadata stores disagree/.test(hit.evidence), 'XMP vs Info creation-date gap flags CT29');
}
// Same date within tolerance stays quiet.
{
  const xmp = '<x:xmpmeta xmlns:x="adobe:ns:meta/"><xmp:CreateDate>2026-01-10T11:30:00Z</xmp:CreateDate></x:xmpmeta>';
  const f = SCAN(bytes('%PDF-1.7\n' + xmp + '\n' + pad + '%%EOF\n'), fakeDoc({ creationDate: new Date('2026-01-10T10:00:00Z') }));
  ok(!f.some(x => x.type === 'CT29'), 'XMP vs Info dates within tolerance stay quiet');
}

// XMP vs Info producer mismatch flags CT24; substring agreement stays quiet.
{
  const xmp = '<x:xmpmeta><pdf:Producer>Microsoft Word 2016</pdf:Producer></x:xmpmeta>';
  const f = SCAN(bytes('%PDF-1.7\n' + xmp + '\n' + pad + '%%EOF\n'), fakeDoc({ producer: 'Adobe Acrobat Pro DC' }));
  ok(f.some(x => x.type === 'CT24' && /different creating tools/.test(x.evidence)),
    'XMP vs Info producer mismatch flags CT24');
}
{
  const xmp = '<x:xmpmeta><pdf:Producer>Adobe Acrobat</pdf:Producer></x:xmpmeta>';
  const f = SCAN(bytes('%PDF-1.7\n' + xmp + '\n' + pad + '%%EOF\n'), fakeDoc({ producer: 'Adobe Acrobat Pro DC' }));
  ok(!f.some(x => x.type === 'CT24'), 'XMP producer that is a substring of Info producer stays quiet');
}

// SELF-SEAL GUARD. Verum's sealing pass sets Producer='Verum Omnis …' and
// CreationDate=now, so on any sealed file that carried pre-existing XMP the
// Info dictionary describes OUR SEAL while the XMP still describes the original
// — and CT29/CT24 fired every time. The AllFuels rerun reported "Timestamp
// Manipulation" whose real cause was the user's own seal; presenting that as
// tampering would get the bundle impeached. Both comparisons must be suppressed
// when the file is Verum-sealed, and the suppression must be disclosed.
{
  const xmp = '<x:xmpmeta xmlns:x="adobe:ns:meta/"><xmp:CreateDate>2026-01-07T10:08:41Z</xmp:CreateDate>' +
              '<pdf:Producer>Microsoft Word 2016</pdf:Producer></x:xmpmeta>';
  const sealed = fakeDoc({
    producer: 'Verum Omnis Document Sealing Service v1.3.0',
    creationDate: new Date('2026-08-02T14:22:53Z'),
  });
  const f = SCAN(bytes('%PDF-1.7\n' + xmp + '\n' + pad + '%%EOF\n'), sealed);
  ok(!f.some(x => x.type === 'CT29'),
    'a Verum-sealed file does NOT self-flag CT29 timestamp manipulation');
  ok(!f.some(x => x.type === 'CT24'),
    'a Verum-sealed file does NOT self-flag CT24 producer mismatch');
  ok(typeof f.voSelfSealNote === 'string' && /sealed by Verum Omnis/.test(f.voSelfSealNote),
    'the suppression is disclosed via voSelfSealNote, never silent');
}
// XMP-CARRIED SELF-SEAL (LPC complaint bundle live run, 31 Oct 2026): the
// v1.3.0 sealer writes its own name into the XMP pdf:Producer while a pdf-lib
// re-serialisation in the pipeline reverts the Info dictionary to pdf-lib's
// default — our name can sit in EITHER store, and both orientations must be
// recognised or every website-sealed file self-flags CT24/CT29.
{
  const xmp = '<x:xmpmeta><pdf:Producer>Verum Omnis Document Sealing Service v1.3.0</pdf:Producer>' +
              '<xmp:CreatorTool>Chromium</xmp:CreatorTool></x:xmpmeta>';
  const f = SCAN(bytes('%PDF-1.7\n' + xmp + '\n' + pad + '%%EOF\n'),
    fakeDoc({ producer: 'pdf-lib (https://github.com/Hopding/pdf-lib)' }));
  ok(!f.some(x => x.type === 'CT24'),
    'XMP naming Verum Omnis with pdf-lib Info does NOT self-flag CT24 (LPC bundle orientation)');
  ok(typeof f.voSelfSealNote === 'string' && /sealed by Verum Omnis/.test(f.voSelfSealNote),
    'the XMP-orientation suppression is also disclosed via voSelfSealNote');
}
// A genuinely third-party XMP producer still flags against pdf-lib Info.
{
  const xmp = '<x:xmpmeta><pdf:Producer>Microsoft Word 2016</pdf:Producer></x:xmpmeta>';
  const f = SCAN(bytes('%PDF-1.7\n' + xmp + '\n' + pad + '%%EOF\n'),
    fakeDoc({ producer: 'pdf-lib (https://github.com/Hopding/pdf-lib)' }));
  ok(f.some(x => x.type === 'CT24'), 'third-party XMP producer vs pdf-lib Info still flags CT24');
}
// A non-Verum producer is unaffected — real disagreements still flag.
{
  const xmp = '<x:xmpmeta xmlns:x="adobe:ns:meta/"><xmp:CreateDate>2018-05-01T09:00:00Z</xmp:CreateDate></x:xmpmeta>';
  const f = SCAN(bytes('%PDF-1.7\n' + xmp + '\n' + pad + '%%EOF\n'),
    fakeDoc({ producer: 'Adobe Acrobat Pro DC', creationDate: new Date('2026-01-10T10:00:00Z') }));
  ok(f.some(x => x.type === 'CT29'), 'an unsealed third-party file still flags a genuine date disagreement');
  ok(!f.voSelfSealNote, 'no self-seal note on a file Verum did not seal');
}

// Defensive: no doc / tiny input never throws.
{
  ok(SCAN(bytes('%PDF'), null).length === 0, 'tiny input + null doc yields no findings and no throw');
}

console.log(`\n[digital-forensics] PASS=${pass} FAIL=${fail}`);
if (fail > 0) { console.log('[digital-forensics] FAILURES'); process.exit(1); }
console.log('[digital-forensics] ALL GREEN');
