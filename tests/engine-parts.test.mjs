/**
 * Engine parts (Phase 2 of the December 2026 contradiction-extraction audit;
 * ENGINE.md §12.50). forensic-engine-page.js is assembled, byte for byte, from
 * the parts listed in src/engine/parts.json by scripts/build-engine.mjs. The
 * committed file must equal the joined parts, so an edit made to one and not
 * the other fails here (and in `npm run check`). The assembler transforms
 * nothing, so findings cannot move because of the split.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const partsDir = path.join(root, 'src', 'engine');
const { readManifest, assemble } = await import('../scripts/build-engine.mjs');

let pass = 0, fail = 0;
const ok = (c, n) => { if (c) pass++; else { fail++; console.error('  FAIL: ' + n); } };

console.log('======================================================');
console.log('RUN  engine-parts.test.mjs');
console.log('======================================================\n');

const manifest = readManifest();
const committed = fs.readFileSync(path.join(root, 'forensic-engine-page.js'));
const { output, bytes } = assemble();

// 1. The committed engine is exactly the joined parts.
ok(output === 'forensic-engine-page.js', 'the parts assemble forensic-engine-page.js');
ok(bytes.equals(committed), 'forensic-engine-page.js is byte-identical to the joined src/engine parts (' + committed.length + ' bytes)');
{
  const joined = Buffer.concat(manifest.parts.map(p => fs.readFileSync(path.join(partsDir, p))));
  ok(joined.equals(bytes), 'the assembler is a plain concatenation in manifest order (no transform, no header)');
}

// 2. The manifest is complete, ordered and unambiguous.
const onDisk = fs.readdirSync(partsDir).filter(f => f.endsWith('.js')).sort();
ok(JSON.stringify(onDisk) === JSON.stringify(manifest.parts.slice().sort()), 'every .js file in src/engine is listed once in parts.json, and every listed part exists');
ok(manifest.parts.every((p, i) => i === 0 || p > manifest.parts[i - 1]), 'parts are listed in file-name order, so the number prefix shows the order');
ok(manifest.parts.length >= 20, 'the engine is split into ' + manifest.parts.length + ' parts');
ok(fs.readdirSync(partsDir).every(f => f === 'parts.json' || f.endsWith('.js')), 'src/engine holds only parts and the manifest');

// 3. Each part is a real slice: not empty, line-complete, and within budget.
const texts = manifest.parts.map(p => fs.readFileSync(path.join(partsDir, p), 'utf8'));
ok(texts.every(t => t.length > 0), 'no part is empty');
ok(texts.slice(0, -1).every(t => t.endsWith('\n')), 'every part but the last ends at a line end (no line is split across parts)');
{
  const biggest = Math.max(...texts.map(t => Buffer.byteLength(t)));
  ok(biggest <= 64 * 1024, 'no part exceeds 64 KB (largest ' + biggest + ' bytes)');
}

// 4. Every detector lives in exactly one part, and in a detector part.
{
  const keyRe = /^ {2}(D[0-9]{2}[A-Z]?_[A-Z0-9_]+): function/mg;
  const owner = {};
  let dup = [];
  texts.forEach((t, i) => {
    let m;
    keyRe.lastIndex = 0;
    while ((m = keyRe.exec(t)) !== null) {
      if (owner[m[1]]) dup.push(m[1]);
      owner[m[1]] = manifest.parts[i];
    }
  });
  const ENGINE = require('../forensic-engine-page.js');
  const registered = Object.keys(ENGINE.DETECTORS);
  ok(dup.length === 0, 'no detector is defined in two parts: ' + dup.join(','));
  ok(registered.length > 0 && registered.every(k => owner[k]), 'every registered detector (' + registered.length + ') is found in a part');
  ok(Object.values(owner).every(p => /^1[0-9]-detectors-/.test(p)), 'detectors are defined only in the 1x-detectors parts');
  ok(/^var DETECTORS = \{/.test(texts[manifest.parts.findIndex(p => /^10-/.test(p))]), 'the first detector part opens the DETECTORS object');
}

// 5. The inline copy in seal-document.html is still the assembled engine.
{
  const page = fs.readFileSync(path.join(root, 'seal-document.html'), 'utf8');
  const a = page.indexOf('/* VO-INLINE:forensic-engine-page.js:START */');
  const b = page.indexOf('/* VO-INLINE:forensic-engine-page.js:END */');
  ok(a !== -1 && b > a, 'seal-document.html carries the inline engine markers');
  ok(a !== -1 && b > a && page.slice(a, b).includes(texts[texts.length - 1].slice(0, 200)), 'the inline engine includes the last part');
}

// 6. The parts stay off the public site.
{
  const ignore = fs.readFileSync(path.join(root, '.assetsignore'), 'utf8').split(/\r?\n/).map(l => l.trim());
  ok(ignore.includes('src/'), '.assetsignore excludes src/');
}

console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
