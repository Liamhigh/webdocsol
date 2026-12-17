#!/usr/bin/env node
// Assemble forensic-engine-page.js from its parts (Phase 2 of the December 2026
// contradiction-extraction audit; build method approved by the founder on
// 17 December 2026: "parts assembled", no bundler).
//
// The engine is edited as the files listed in src/engine/parts.json. This
// script joins them, byte for byte and in that order, into the committed
// forensic-engine-page.js. Nothing is transformed: no minifying, no wrapping,
// no generated header, so the assembled file is exactly the file the site has
// always shipped and the deploy is unchanged (no build step runs on
// Cloudflare). A part is a slice of one script, not a module: the detector
// parts are pieces of a single object literal and are valid JavaScript only
// once joined.
//
//   node scripts/build-engine.mjs           write forensic-engine-page.js
//   node scripts/build-engine.mjs --check   exit 1 if the committed file differs
//
// After writing, re-splice the inline copy in seal-document.html (ENGINE.md §9).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const partsDir = path.join(root, 'src', 'engine');

export function readManifest() {
  const manifest = JSON.parse(fs.readFileSync(path.join(partsDir, 'parts.json'), 'utf8'));
  if (!manifest || typeof manifest.output !== 'string' || !Array.isArray(manifest.parts) || !manifest.parts.length) {
    throw new Error('src/engine/parts.json must name an output and a non-empty parts list');
  }
  const seen = new Set();
  for (const p of manifest.parts) {
    if (typeof p !== 'string' || !/^[0-9]{2}-[a-z0-9-]+\.js$/.test(p)) throw new Error('bad part name in parts.json: ' + p);
    if (seen.has(p)) throw new Error('part listed twice in parts.json: ' + p);
    seen.add(p);
  }
  // Every .js file in src/engine must be listed: a part that is not listed
  // would silently drop out of the engine.
  for (const f of fs.readdirSync(partsDir)) {
    if (f.endsWith('.js') && !seen.has(f)) throw new Error('src/engine/' + f + ' is not listed in parts.json');
  }
  return manifest;
}

export function assemble() {
  const manifest = readManifest();
  const bufs = manifest.parts.map(p => fs.readFileSync(path.join(partsDir, p)));
  return { output: manifest.output, bytes: Buffer.concat(bufs) };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const { output, bytes } = assemble();
  const target = path.join(root, output);
  if (process.argv.includes('--check')) {
    const current = fs.existsSync(target) ? fs.readFileSync(target) : Buffer.alloc(0);
    if (!current.equals(bytes)) {
      console.error(output + ' differs from src/engine parts. Edit the parts, then run: node scripts/build-engine.mjs');
      process.exit(1);
    }
    console.log(output + ' matches src/engine parts (' + bytes.length + ' bytes)');
  } else {
    fs.writeFileSync(target, bytes);
    console.log('wrote ' + output + ' (' + bytes.length + ' bytes) from src/engine parts');
  }
}
