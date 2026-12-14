/**
 * wrangler.toml drift-lock.
 *
 * The Worker must deploy identically whether Cloudflare Workers Builds runs
 * `wrangler deploy` (no --env, which builds the TOP LEVEL) or someone follows
 * DEPLOYMENT.md's older `wrangler deploy --env production`. Passing --env at a
 * config with no such environment aborts instantly ("No environment found in
 * configuration with name production") — which is why Workers Builds failed on
 * every push while Cloudflare Pages kept serving the site, hiding the breakage.
 *
 * Both now exist, and this asserts they carry the SAME bindings. The original
 * bug that motivated flattening to one environment was the opposite failure:
 * bindings lived under [env.production] ONLY, so an --env-less deploy shipped a
 * Worker with no KV and no AI and every /api/v1/ai/* call returned 500. Either
 * way the danger is divergence, so divergence is what this test forbids.
 */
import { readFileSync } from 'node:fs';

let pass = 0, fail = 0;
const ok = (c, n) => { if (c) pass++; else { fail++; console.error('  FAIL: ' + n); } };

console.log('======================================================');
console.log('RUN  wrangler-config.test.mjs');
console.log('======================================================\n');

const toml = readFileSync('wrangler.toml', 'utf8');

// Line-based section reader. Handles both [table] and [[array-of-table]] and
// returns the body lines up to the next header. Comments are ignored.
function section(name) {
  const want = new Set([`[${name}]`, `[[${name}]]`]);
  let found = false, inside = false;
  const out = [];
  for (const raw of toml.split(/\r?\n/)) {
    const line = raw.trim();
    if (/^\[\[?[^\]]+\]\]?$/.test(line)) {
      inside = want.has(line);
      if (inside) found = true;
      continue;
    }
    if (inside && line && !line.startsWith('#')) out.push(line);
  }
  return found ? out.join('\n') : null;
}
function kv(body, key) {
  if (body == null) return null;
  const m = body.match(new RegExp('^\\s*' + key + '\\s*=\\s*(.+?)\\s*$', 'm'));
  return m ? m[1].replace(/^["']|["']$/g, '') : null;
}

// The top level must still be complete — an --env-less deploy is the one
// Workers Builds actually runs.
ok(/^name\s*=\s*"webdocsol"/m.test(toml), 'top-level worker name present');
ok(/^main\s*=\s*"worker\/verum-rules\.js"/m.test(toml), 'top-level entrypoint present');

const topKv = section('kv_namespaces');
const envKv = section('env.production.kv_namespaces');
ok(topKv && envKv, 'both top-level and env.production KV sections exist');
ok(kv(topKv, 'binding') === 'RULES_KV', 'top-level KV binding is RULES_KV');
ok(kv(envKv, 'binding') === kv(topKv, 'binding'), 'env.production KV binding matches top level');
ok(kv(envKv, 'id') === kv(topKv, 'id'), 'env.production KV namespace id matches top level (no divergence)');

const topVerifierUsage = section('durable_objects.bindings');
const envVerifierUsage = section('env.production.durable_objects.bindings');
ok(topVerifierUsage && envVerifierUsage, 'verifier usage limiter Durable Object is bound in both environments');
ok(kv(topVerifierUsage, 'name') === 'VERIFIER_USAGE' &&
  kv(topVerifierUsage, 'class_name') === 'VerifierUsageLimiter' &&
  kv(envVerifierUsage, 'name') === kv(topVerifierUsage, 'name') &&
  kv(envVerifierUsage, 'class_name') === kv(topVerifierUsage, 'class_name'),
  'production and top-level deployments share the same verifier usage limiter binding');
ok(/^\[\[migrations\]\]\s*\ntag\s*=\s*"verifier-usage-v1"\s*\nnew_sqlite_classes\s*=\s*\["VerifierUsageLimiter"\]/m.test(toml) &&
  /^\[\[env\.production\.migrations\]\]\s*\ntag\s*=\s*"verifier-usage-v1"\s*\nnew_sqlite_classes\s*=\s*\["VerifierUsageLimiter"\]/m.test(toml),
  'the verifier usage Durable Object has matching SQLite migrations for both environments');

const topAi = section('ai');
const envAi = section('env.production.ai');
ok(topAi && envAi, 'both top-level and env.production AI sections exist');
ok(kv(envAi, 'binding') === kv(topAi, 'binding') && kv(topAi, 'binding') === 'AI',
  'AI binding identical in both environments');

const topVars = section('vars');
const envVars = section('env.production.vars');
ok(topVars && envVars, 'both vars sections exist');
for (const key of ['ENVIRONMENT', 'SERVICE_VERSION', 'HUMAN_REPORT_MODEL']) {
  ok(kv(envVars, key) === kv(topVars, key), `${key} identical in both environments`);
}
ok(kv(topVars, 'ENVIRONMENT') === 'production' && kv(envVars, 'ENVIRONMENT') === 'production',
  'both deployments enforce production limiter behavior');
// PR #233 changed the code default to 70B because Scout lost every section at
// the anchor/language gate, but these deployment overrides restored Scout.
// Inherit the code default so configuration cannot reintroduce that failure.
ok(kv(topVars, 'HUMAN_REPORT_MODEL') === null && kv(envVars, 'HUMAN_REPORT_MODEL') === null,
  'neither deployment environment overrides the narrator model');
const workerSource = readFileSync('worker/verum-rules.js', 'utf8');
ok(/var AI_MODEL_HUMAN = "@cf\/meta\/llama-3\.3-70b-instruct-fp8-fast";/.test(workerSource) &&
  !/HUMAN_REPORT_MODEL\s*=\s*"@cf\/meta\/llama-4-scout/.test(toml),
  'the gate-compliant 70B narrator default cannot be replaced by a Scout config override');

const topObs = section('observability');
const envObs = section('env.production.observability');
ok(kv(envObs, 'enabled') === kv(topObs, 'enabled'), 'observability identical in both environments');

// The trainer run: the Worker curates and publishes signed rule packages on a
// schedule (founder direction 2026-09-07). The schedule and the switch must be
// identical in both environments, and the switch must default to on.
const topTrig = section('triggers');
const envTrig = section('env.production.triggers');
ok(topTrig && envTrig, 'both triggers sections exist');
ok(kv(topTrig, 'crons') === '["0 3 * * 1"]', 'the trainer runs weekly, Monday 03:00 UTC (' + kv(topTrig, 'crons') + ')');
ok(kv(envTrig, 'crons') === kv(topTrig, 'crons'), 'trainer schedule identical in both environments');
ok(kv(topVars, 'AUTO_CURATE') === 'on' && kv(envVars, 'AUTO_CURATE') === 'on', 'AUTO_CURATE is on in both environments');

// The site ships with the Worker as static assets — the Pages origin behind
// the proxy went stale (it 200-served its old home page for every missing
// file), so the repo root is the site now. Both environments must carry the
// same assets block, or an --env production deploy ships a Worker with no
// site — the same class of bug the binding drift-lock above exists for.
const topAssets = section('assets');
const envAssets = section('env.production.assets');
ok(topAssets && envAssets, 'both top-level and env.production assets sections exist');
ok(kv(topAssets, 'directory') === './', 'assets directory is the repo root');
ok(kv(envAssets, 'directory') === kv(topAssets, 'directory'), 'assets directory identical in both environments');
ok(kv(topAssets, 'binding') === 'ASSETS', 'assets binding is ASSETS');
ok(kv(envAssets, 'binding') === kv(topAssets, 'binding'), 'assets binding identical in both environments');
ok((kv(topAssets, 'run_worker_first') || '').includes('"/api/*"'), 'the API keeps running the Worker first');
ok(kv(envAssets, 'run_worker_first') === kv(topAssets, 'run_worker_first'), 'run_worker_first identical in both environments');

// The domain binding is two ZONE ROUTES — `verumglobal.foundation/*` and
// `www.verumglobal.foundation/*` — with this Worker as their target, in both
// environments. Resolved 2026-09-27: the bare domain had been held by the
// same `/*` route on the July Worker `verum-omnis-verify-production` (never
// a Custom Domain), the founder re-pointed it and added www in the zone's
// Workers Routes page, and this file now declares exactly that live state
// (the Custom Domain declaration it replaces never bound: every deploy's
// triggers step failed on the existing DNS records). The drift this lock
// guards against: the list narrowing (one host orphaned again), widening,
// a pattern that is not the whole host, or a quiet return to Custom Domains.
{
  const routeLines = toml.split(/\r?\n/).filter(l => /^\s*\{\s*pattern\s*=/.test(l));
  ok(routeLines.length === 4, 'exactly two routes, declared in both environments (' + routeLines.length + ')');
  const patterns = routeLines.map(l => (l.match(/pattern\s*=\s*"([^"]+)"/) || [])[1]).sort();
  ok(patterns.join(',') === 'verumglobal.foundation/*,verumglobal.foundation/*,www.verumglobal.foundation/*,www.verumglobal.foundation/*',
    'the declared routes are the whole apex and the whole www host, nothing narrower or wider (' + patterns.join(' ') + ')');
  for (const l of routeLines) ok(/zone_name\s*=\s*"verumglobal\.foundation"/.test(l), 'each route names its zone: ' + l.trim());
  for (const l of routeLines) ok(!/custom_domain/.test(l), 'no Custom Domain declaration survives beside the routes (they never bound): ' + l.trim());
}

console.log(`\n[wrangler-config] PASS=${pass} FAIL=${fail}`);
if (fail > 0) { console.log('[wrangler-config] FAILURES'); process.exit(1); }
console.log('[wrangler-config] ALL GREEN');
