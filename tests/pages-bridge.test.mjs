/**
 * The Pages bridge (functions/[[path]].js): while www.verumglobal.foundation is
 * still answered by the legacy Cloudflare Pages project, every request Pages
 * receives is handed to the webdocsol Worker and the Worker's answer returned
 * unchanged — site, API and forensic service alike. Locks: the target keeps
 * path and query; method, headers and body pass through; redirects pass
 * through untouched; a request marked by the Worker's own serving chain is
 * answered from the static files (never bridged back — a loop); Markdown is
 * denied on both static-file paths; an unreachable Worker falls back to the
 * static files with an honest header; the bridge never ships as a Worker asset.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { ok, done } = require('./_assert.js');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const B = await import(pathToFileURL(path.join(root, 'functions', '[[path]].js')).href);
const sp = await import(pathToFileURL(path.join(root, 'worker', 'static-proxy.js')).href);

console.log('======================================================');
console.log('RUN  pages-bridge.test.mjs');
console.log('======================================================\n');

ok(B.bridgeTarget('https://www.verumglobal.foundation/api/v1/site/health?x=1') === 'https://webdocsol.liamhigh78.workers.dev/api/v1/site/health?x=1', 'the target is the same path and query on the Worker');
ok(B.bridgeTarget('https://www.verumglobal.foundation/seal-document.html', 'https://other.example/') === 'https://other.example/seal-document.html', 'VO_WORKER_ORIGIN overrides the Worker address');

const assetsCalls = [];
// The fake static host types a file by its extension, as Pages does for a file it carries.
const FAKE_TYPES = { png: 'image/png', js: 'application/javascript', wasm: 'application/wasm' };
const env = { ASSETS: { fetch: async (req) => { const p = new URL(req.url).pathname; assetsCalls.push(p); const ext = (/\.([a-z0-9]+)$/i.exec(p) || [])[1]; return new Response('static ' + p, { status: 200, headers: { 'content-type': FAKE_TYPES[ext] || 'text/html' } }); } } };

// 1. An ordinary request is handed to the Worker with method, headers and body.
{
  let seen = null;
  const fake = async (req) => { seen = { url: req.url, method: req.method, headers: Object.fromEntries(req.headers), body: await req.text() }; return new Response('{"ok":true}', { status: 200, headers: { 'content-type': 'application/json; charset=utf-8', 'x-vo-site-source': 'assets' } }); };
  const req = new Request('https://www.verumglobal.foundation/api/v1/ai/narrate?v=2', { method: 'POST', headers: { 'content-type': 'application/json', 'host': 'www.verumglobal.foundation', 'cf-connecting-ip': '203.0.113.9', 'x-admin-token': 't' }, body: '{"findingsKept":[]}' });
  const res = await B.bridge(req, env, fake);
  ok(seen && seen.url === 'https://webdocsol.liamhigh78.workers.dev/api/v1/ai/narrate?v=2', 'the request reaches the Worker at the same path and query (' + (seen && seen.url) + ')');
  ok(seen && seen.method === 'POST' && seen.body === '{"findingsKept":[]}', 'method and body pass through');
  ok(seen && seen.headers['content-type'] === 'application/json' && seen.headers['x-admin-token'] === 't', 'request headers pass through');
  ok(seen && seen.headers['x-forwarded-host'] === 'www.verumglobal.foundation' && seen.headers['x-forwarded-for'] === '203.0.113.9', 'the original host and client address travel as X-Forwarded-*');
  ok(res.status === 200 && res.headers.get('content-type') === 'application/json; charset=utf-8' && res.headers.get('x-vo-site-source') === 'assets' && res.headers.get('x-vo-bridge') === 'pages-to-worker' && (await res.text()) === '{"ok":true}',
    'the Worker\'s answer returns unchanged, with the bridge named in a header');
  ok(assetsCalls.length === 0, 'the static files are not consulted when the Worker answers');
}

// 2. A redirect from the Worker passes through as a redirect (the seal page is /seal-document).
{
  const fake = async () => new Response(null, { status: 307, headers: { location: '/seal-document' } });
  const res = await B.bridge(new Request('https://www.verumglobal.foundation/seal-document.html'), env, fake);
  ok(res.status === 307 && res.headers.get('location') === '/seal-document', 'a 307 with a relative Location is returned as-is (' + res.status + ')');
}

// 3. The Worker's own chain request is answered from the static files, never bridged back.
{
  let workerCalled = false;
  const fake = async () => { workerCalled = true; return new Response('x'); };
  const res = await B.bridge(new Request('https://verumglobal.pages.dev/images/logo-full.png', { headers: { 'x-vo-chain': 'worker' } }), env, fake);
  ok(!workerCalled && assetsCalls[assetsCalls.length - 1] === '/images/logo-full.png' && (await res.text()) === 'static /images/logo-full.png', 'a request marked X-VO-Chain is served from the static files (no loop)');
}

// 4. The Pages static paths never expose root Markdown files.
{
  const before = assetsCalls.length;
  const chained = await B.bridge(new Request('https://verumglobal.pages.dev/AGENTS.md', { headers: { 'x-vo-chain': 'worker' } }), env, async () => new Response('unexpected'));
  ok(chained.status === 404 && (await chained.text()) === 'not found' && assetsCalls.length === before, 'a chained root Markdown request is denied before static assets are fetched');

  const fake = async () => { throw new Error('connect failed'); };
  const fallback = await B.bridge(new Request('https://www.verumglobal.foundation/AGENTS.md'), env, fake);
  ok(fallback.status === 404 && fallback.headers.get('x-vo-bridge') === 'worker-unreachable' && (await fallback.text()) === 'not found' && assetsCalls.length === before, 'an unreachable Worker cannot expose a root Markdown file through static fallback');
}

// 5. An unreachable Worker falls back to the static site with an honest header.
{
  const fake = async () => { throw new Error('connect failed'); };
  const res = await B.bridge(new Request('https://www.verumglobal.foundation/'), env, fake);
  ok(res.status === 200 && res.headers.get('x-vo-bridge') === 'worker-unreachable' && (await res.text()) === 'static /', 'the static home page answers when the Worker cannot be reached, and says so');
}

// 5a. Phase 1: Pages answers a missing path with the home page under 200. An asset path
// (script, Wasm, image, JSON, .gz) whose answer is HTML is a missing asset and says 404,
// on the Worker's chained request and on the unreachable-Worker fallback alike.
{
  const missing = { ASSETS: { fetch: async () => new Response('<!DOCTYPE html><title>home</title>', { status: 200, headers: { 'content-type': 'text/html; charset=utf-8' } }) } };
  for (const p of ['/vendor/qpdf-wasm/qpdf.wasm', '/forensic-engine-page.js', '/vendor/eng.traineddata.gz', '/images/missing.png', '/data.json', '/x.mjs']) {
    const chained = await B.bridge(new Request('https://verumglobal.pages.dev' + p, { headers: { 'x-vo-chain': 'worker' } }), missing, async () => new Response('unexpected'));
    ok(chained.status === 404 && (await chained.text()) === 'not found', 'a missing asset ' + p + ' answered with HTML is a 404, not the home page under 200');
    const fallback = await B.bridge(new Request('https://www.verumglobal.foundation' + p), missing, async () => { throw new Error('connect failed'); });
    ok(fallback.status === 404 && fallback.headers.get('x-vo-bridge') === 'worker-unreachable', 'with the Worker unreachable, a missing asset ' + p + ' is still a 404');
  }
  const page = await B.bridge(new Request('https://verumglobal.pages.dev/seal-document.html', { headers: { 'x-vo-chain': 'worker' } }), missing, async () => new Response('unexpected'));
  ok(page.status === 200, 'an HTML page path keeps its HTML answer');
  const route = await B.bridge(new Request('https://verumglobal.pages.dev/seal-document', { headers: { 'x-vo-chain': 'worker' } }), missing, async () => new Response('unexpected'));
  ok(route.status === 200, 'an extension-less route keeps its HTML answer');
  const js = await B.bridge(new Request('https://verumglobal.pages.dev/vendor/pdf.min.js', { headers: { 'x-vo-chain': 'worker' } }), env, async () => new Response('unexpected'));
  ok(js.status === 200 && js.headers.get('content-type') === 'application/javascript', 'a present script is served unchanged');
  ok(B.isAssetPath(new Request('https://x/a.wasm')) && !B.isAssetPath(new Request('https://x/a.html')) && !B.isAssetPath(new Request('https://x/seal-document')), 'isAssetPath names extension paths other than HTML');
}

// 6. The Worker marks its own Pages-tier requests, and never ships the bridge as an asset.
{
  const h = sp.chainHeaders(new Request('https://x/y', { headers: { accept: '*/*' } }));
  ok(h.get('x-vo-chain') === 'worker' && h.get('accept') === '*/*', 'serveStatic marks its requests to the Pages origin with X-VO-Chain: worker');
  const src = fs.readFileSync(path.join(root, 'worker', 'static-proxy.js'), 'utf8');
  const body = src.slice(src.indexOf('export async function serveStatic'), src.indexOf('export async function serveStatic') + 4000);
  ok(!/headers: request\.headers,/.test(body) && (body.match(/chainHeaders\(request\)/g) || []).length === 2, 'both Pages-tier fetches in serveStatic use the marked headers');
  ok(sp.SITE_DENY_RE.test('/functions/[[path]].js') && sp.SITE_DENY_RE.test('/functions/x.js'), 'the Worker never serves /functions/');
  const ignore = fs.readFileSync(path.join(root, '.assetsignore'), 'utf8');
  ok(/^functions\/$/m.test(ignore), '.assetsignore excludes functions/ from the Worker\'s assets');
  ok(typeof B.onRequest === 'function', 'the Pages entry point is exported');
}

done('pages-bridge');
