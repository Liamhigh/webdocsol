/**
 * OCR-rescue hardening: the verified-global retry loader (the "pdf.js
 * unavailable" total-failure was the deployment intermittently serving HTML
 * instead of JS -- onload fired, global never appeared, no retry), the pinned
 * CDN fallback ordering, and the per-page rescued/noText/renderFailed
 * accounting in the extraction note.
 *
 * The code under test is page-native in seal-document.html, so the block is
 * extracted by marker and evaluated with stubbed document/pdfjs/Tesseract.
 */
import { readFileSync } from 'node:fs';

let pass = 0, fail = 0;
const ok = (c, n) => { if (c) pass++; else { fail++; console.error('  FAIL: ' + n); } };

console.log('======================================================');
console.log('RUN  ocr-rescue.test.mjs');
console.log('======================================================\n');

const html = readFileSync('seal-document.html', 'utf8');
const start = html.indexOf('var VO_OCR_MAX_PAGES');
const end = html.indexOf('// ==================== ANONYMOUS PATTERN SHARING');
ok(start !== -1 && end > start, 'OCR block located in seal-document.html');
const src = html.slice(start, end);

// Dialog estimates use the existing per-page figure and retain both choices.
{
  let message = '';
  let choice = false;
  const ask = new Function('window', 'confirm',
    src + '\nreturn { ask: voOcrAskToContinue, seconds: VO_OCR_SECONDS_PER_PAGE };'
  )({}, text => { message = text; return choice; });
  for (const extra of [1, 4, 20, 21, 119]) {
    ok(ask.ask(extra, 200) === false, 'cancel keeps the OCR limit for ' + extra + ' extra pages');
    const times = message.match(/reading all \d+ takes roughly (\d+) minutes; keeping the limit reads 200 in roughly (\d+) minutes\. The extra \d+ add roughly (\d+) minute/);
    ok(message.includes('This bundle has ' + (200 + extra) + ' scanned pages') && !!times,
      'dialog names all scanned pages and both time estimates for ' + extra + ' extra pages');
    if (times) {
      ok(+times[1] - +times[2] === +times[3] &&
        +times[2] === Math.ceil(200 * ask.seconds / 60) &&
        +times[3] === Math.max(1, Math.ceil(extra * ask.seconds / 60)),
      'dialog totals agree with the existing per-page and marginal estimates');
    }
    ok(message.includes('Cancel = keep the limit (the unread pages are named in the report)'),
      'cancel disclosure remains unchanged');
  }
  choice = true;
  ok(ask.ask(4, 200) === true, 'OK continues OCR beyond the limit');
  ok(new Function('window', 'confirm', src + '\nreturn voOcrAskToContinue(4, 200);')(
    { voOcrContinueAll: false }, () => { throw new Error('unexpected prompt'); }) === false,
  'headless override retains cancel semantics');
}

// The UI clock measures the entire OCR pass and never feeds the analysis hook.
{
  const progressSrc = html.slice(html.indexOf('var _voOcrPaceT0'), start);
  let now = 1000, status = '';
  const progress = new Function('Date', 'updateStep', progressSrc +
    '\nreturn { reset: voOcrProgressReset, tick: voOcrProgress };')(
    { now: () => now }, (_name, _state, text) => { status = text; });
  progress.reset();
  now += 6000;
  progress.tick(431, 1, 204, 2);
  ok(status.startsWith('OCR 1/204 — page 432 done') && !status.includes('min left'),
    'first completed page has a complete counter but no ETA');
  now += 6000;
  progress.tick(431, 2, 204, 2);
  ok(status.includes('≈20 min left'), 'ETA includes elapsed time before the first completed page');
  now = 1000 + 94 * 6000;
  progress.tick(431, 94, 204, 2);
  ok(status.startsWith('OCR 94/204 — page 432 done') && status.includes('≈11 min left'),
    'full counter leads the status and measured ETA decreases at a steady rate');
  progress.tick(431, 204, 204, 2);
  ok(!status.includes('min left'), 'ETA is hidden when no pages remain');
  progress.reset();
  progress.tick(431, 2, 204, 2);
  ok(!status.includes('min left'), 'zero elapsed time does not fabricate an ETA');
  ok(/#stepFraud \.detail\s*\{[^}]*flex-basis:\s*100%[^}]*overflow:\s*visible;[^}]*white-space:\s*normal/s.test(html),
    'forensic status has its own wrapping, non-truncated row');
}

// The block must no longer use the old un-verified loader.
ok(!/voLoadScriptOnce/.test(src), 'old un-verified voLoadScriptOnce is gone');

// DETERMINISM-LOCK (AGENTS.md: no Date.now()/Math.random() in analysis
// paths). The rescue hook runs inside runForensicEngine; the ETA clock lives
// in the UI-owned voOcrProgress OUTSIDE this block. Codex flagged the
// original in-hook Date.now() on PR #131 — this keeps it out for good.
ok(!/Date\.now|Math\.random/.test(src), 'OCR rescue hook contains no wall-clock or randomness');

// DRIFT-LOCK: the OCR candidate threshold must cover every page CT26 calls
// "near-empty ... most likely image-only pages not captured by OCR". They were
// 30 and 40, so pages carrying 30-39 chars were reported as unread-by-OCR while
// OCR never attempted them. Whichever way either threshold moves, this fails.
// The engine side is an exported constant (VO_NEAR_EMPTY_CHARS), so only the
// page-native VO_OCR_EMPTY_CHARS still has to be read out of source.
{
  const { createRequire } = await import('node:module');
  const ENGINE = createRequire(import.meta.url)('../forensic-engine-page.js');
  const nearEmpty = ENGINE.VO_NEAR_EMPTY_CHARS;
  const ocr = src.match(/var VO_OCR_EMPTY_CHARS\s*=\s*(\d+)/);
  ok(typeof nearEmpty === 'number', 'engine exports VO_NEAR_EMPTY_CHARS (CT26 near-empty threshold)');
  ok(!!ocr, 'page-native VO_OCR_EMPTY_CHARS is locatable');
  if (typeof nearEmpty === 'number' && ocr) {
    ok(Number(ocr[1]) >= nearEmpty,
      `OCR candidate threshold (${ocr[1]}) covers the CT26 near-empty threshold (${nearEmpty})`);
  }
}
ok(/pdfjs-dist@3\.11\.174/.test(src), 'CDN fallback pinned to the vendored pdf.js version (3.11.174)');

// OCR blackout fix: tesseract must have a version-matched CDN fallback so a
// missing /vendor/ on the Pages deploy no longer means zero OCR. The vendored
// build is 5.1.1; the fallback (main + worker) must pin that exact version so
// the worker/API versions cannot mismatch.
ok(/tesseract\.js@5\.1\.1\/dist\/tesseract\.min\.js/.test(src), 'tesseract main CDN fallback pinned to vendored 5.1.1');
ok(/tesseract\.js@5\.1\.1\/dist\/worker\.min\.js/.test(src), 'tesseract worker CDN fallback version-matched to 5.1.1');
{
  const flat = src.replace(/\s+/g, ' ');
  ok(/\['\/vendor\/tesseract\.min\.js', 'https:\/\/cdn\.jsdelivr\.net\/npm\/tesseract\.js@5\.1\.1/.test(flat),
    'tesseract tries vendored first, then the CDN (order preserved)');
  ok(/createWorker.*_tessBases/.test(flat) || /_tessBases/.test(flat),
    'createWorker retries across asset bases (vendored <-> CDN)');
}

function build(env) {
  const fn = new Function(
    'document', 'updateStep', 'pdfjsLib', 'Tesseract', 'window', 'navigator', '_voRunEvidenceSnapshot',
    '"use strict";' + src + '\nreturn { voOcrLoadScript, voOcrRescuePages };'
  );
  // navigator is injectable so the worker-pool sizing (hardwareConcurrency)
  // is deterministic in tests regardless of the machine running them.
  return fn(env.document, env.updateStep || (() => {}), env.pdfjsLib, env.Tesseract, env.window || {},
    env.navigator || { hardwareConcurrency: 2 }, env.runEvidenceSnapshot || null);
}

// Fake DOM whose appendChild simulates one behaviour per URL.
// behaviours[urlPrefix] = 'ok' | 'html' (onload but no global) | 'err'
function fakeDom(behaviours, state) {
  return {
    head: {
      appendChild(s) {
        const kind = Object.keys(behaviours).find((k) => s.src.indexOf(k) === 0);
        const b = behaviours[kind] || 'err';
        state.attempts.push(s.src);
        setTimeout(() => {
          if (b === 'err') return s.onerror && s.onerror();
          if (b === 'ok') state.globalPresent = true; // real JS: defines the global
          s.onload && s.onload();                     // 'html': onload, no global
        }, 0);
      },
    },
    createElement(tag) {
      if (tag === 'script') return { remove() {} };
      throw new Error('unexpected createElement ' + tag);
    },
  };
}

// 1. Loader: vendored serves HTML twice, CDN works -> returns the CDN source.
{
  const state = { attempts: [], globalPresent: false };
  const dom = fakeDom({ '/vendor/pdf.min.js': 'html', 'https://unpkg.com': 'ok' }, state);
  const { voOcrLoadScript } = build({ document: dom });
  const winner = await voOcrLoadScript(
    ['/vendor/pdf.min.js', 'https://unpkg.com/pdfjs-dist@3.11.174/build/pdf.min.js'],
    () => state.globalPresent
  );
  ok(winner.indexOf('unpkg.com') !== -1, 'HTML-instead-of-JS on vendored falls through to CDN');
  ok(state.attempts.filter((u) => u.indexOf('/vendor/') === 0).length === 2 &&
     /vobust=/.test(state.attempts[1]),
     'vendored source got a cache-busted second attempt before falling back');
}

// 2. Loader: global already present -> no script tags appended at all.
{
  const state = { attempts: [], globalPresent: true };
  const dom = fakeDom({}, state);
  const { voOcrLoadScript } = build({ document: dom });
  await voOcrLoadScript(['/vendor/x.js'], () => true);
  ok(state.attempts.length === 0, 'loader short-circuits when the global already exists');
}

// 3. Loader: everything fails -> throws with the reasons joined.
{
  const state = { attempts: [], globalPresent: false };
  const dom = fakeDom({ '/vendor/t.js': 'html' }, state);
  const { voOcrLoadScript } = build({ document: dom });
  let threw = null;
  try { await voOcrLoadScript(['/vendor/t.js'], () => state.globalPresent); }
  catch (e) { threw = e; }
  ok(threw && /global missing/.test(threw.message), 'total failure throws with the HTML-served diagnosis in the message');
}

// 4. voOcrRescuePages: full per-page accounting (rescued / noText / renderFailed).
{
  const pageText = 'y'.repeat(400);
  const blocks = [pageText, pageText, '', '', '', pageText]; // pages 3,4,5 image-only
  const fakePdf = {
    async getPage(n) {
      if (n === 5) throw new Error('render exploded');   // page 5: renderFailed
      return {
        getViewport: () => ({ width: 100, height: 100 }),
        render: () => ({ promise: Promise.resolve() }),
        _n: n,
      };
    },
    async destroy() {},
  };
  const pdfjsLib = {
    GlobalWorkerOptions: {},
    getDocument: () => ({ promise: Promise.resolve(fakePdf) }),
  };
  let lastPage = 0;
  const Tesseract = {
    async createWorker() {
      return {
        async recognize(canvas) {
          // page 3 reads real text; page 4 reads nothing (photo/blank)
          return { data: { text: canvas._page === 3 ? 'recovered scanned affidavit text from the exhibit' : '' } };
        },
        async terminate() {},
      };
    },
  };
  // The canvas records which page is being rendered so recognize() can branch:
  const dom = {
    head: { appendChild() { throw new Error('no script load should happen: globals provided'); } },
    createElement: (tag) => {
      const c = { width: 0, height: 0, getContext: () => ({}), _page: 0 };
      return c;
    },
  };
  // Wire page number onto the canvas via render call order: patch getPage to tag.
  const origGetPage = fakePdf.getPage.bind(fakePdf);
  let currentCanvas = null;
  fakePdf.getPage = async (n) => {
    const p = await origGetPage(n);
    return {
      ...p,
      render: (opts) => { currentCanvas._page = n; return { promise: Promise.resolve() }; },
    };
  };
  const realCreate = dom.createElement;
  dom.createElement = (tag) => { currentCanvas = realCreate(tag); return currentCanvas; };

  const { voOcrRescuePages } = build({ document: dom, pdfjsLib, Tesseract });
  const res = await voOcrRescuePages(new Uint8Array([1, 2, 3]), blocks, () => {});
  ok(!!res && /recovered text on-device/.test(res.note), 'rescue note reports the recovered page');
  ok(/3\b/.test(res.note) && res.textBlocks[2].indexOf('[OCR]') === 0, 'page 3 text was rescued into the blocks');
  ok(/no legible text/.test(res.note) && /\b4\b/.test(res.note), 'page 4 named as rendered-but-no-legible-text');
  ok(/could not be rendered/.test(res.note) && /\b5\b/.test(res.note), 'page 5 named as render-failed');
}

// 5. Worker pool: on a multi-core machine the rescue spins up parallel
// tesseract workers (capped at 4) and still produces one result per page; on
// a single-core machine it stays at exactly one worker (the old behaviour).
// The single-worker sequential loop made a 187-page rasterized bundle take
// ~10 minutes of one-page-at-a-time OCR.
{
  const pageText = 'z'.repeat(400);
  const blocks = [pageText, '', '', '', '', pageText]; // pages 2-5 image-only
  const fakePdf = {
    async getPage(n) {
      return {
        getViewport: () => ({ width: 100, height: 100 }),
        render: (opts) => { opts.canvasContext._pg = n; return { promise: Promise.resolve() }; },
      };
    },
    async destroy() {},
  };
  const pdfjsLib = { GlobalWorkerOptions: {}, getDocument: () => ({ promise: Promise.resolve(fakePdf) }) };
  const mkTess = (counter) => ({
    async createWorker() {
      counter.created++;
      return {
        async recognize(canvas) {
          counter.recognized++;
          return { data: { text: 'recovered page text long enough to pass the empty threshold ok' } };
        },
        async terminate() { counter.terminated++; },
      };
    },
  });
  const dom = {
    head: { appendChild() { throw new Error('no script load should happen: globals provided'); } },
    createElement: () => {
      const ctx = {};
      return { width: 0, height: 0, _ctx: ctx, getContext: () => ctx };
    },
  };

  // 8 logical cores -> pool of 4 (1 probe + 3 extra), all terminated.
  const many = { created: 0, recognized: 0, terminated: 0 };
  const a = build({ document: dom, pdfjsLib, Tesseract: mkTess(many), navigator: { hardwareConcurrency: 8 } });
  const resA = await a.voOcrRescuePages(new Uint8Array([1]), blocks, () => {});
  ok(many.created === 4, `8-core machine creates a pool of 4 workers (got ${many.created})`);
  ok(many.recognized === 4, `each image-only page recognized exactly once (got ${many.recognized})`);
  ok(many.terminated === 4, `every pool worker is terminated (got ${many.terminated})`);
  ok(!!resA && [2, 3, 4, 5].every(p => resA.textBlocks[p - 1].indexOf('[OCR]') === 0),
    'all four image-only pages rescued through the pool');

  // 1 core -> exactly one worker, identical accounting.
  const solo = { created: 0, recognized: 0, terminated: 0 };
  const b = build({ document: dom, pdfjsLib, Tesseract: mkTess(solo), navigator: { hardwareConcurrency: 1 } });
  const resB = await b.voOcrRescuePages(new Uint8Array([1]), blocks, () => {});
  ok(solo.created === 1, `single-core machine keeps a single worker (got ${solo.created})`);
  ok(!!resB && /recovered text on-device/.test(resB.note), 'single-worker path still rescues and reports');
}

// Unread-pages disclosure (founder ruling: the AllFuels bundle had 119 pages
// the engine never read — a lease agreement among them — and the report said
// nothing beyond a count). The OCR block must record WHICH pages stayed
// unread and why, in a structured form the report builder receives.
{
  const pdfjsLib = {
    GlobalWorkerOptions: {},
    getDocument: () => ({ promise: Promise.resolve({
      async getPage() {
        return { getViewport: () => ({ width: 100, height: 100 }),
          render: () => ({ promise: Promise.resolve() }) };
      },
      async destroy() {},
    }) }),
  };
  let recognized = 0;
  const Tesseract = { async createWorker() { return {
    async recognize() { recognized++; return { data: { text: 'Recovered text long enough to pass the OCR empty threshold.' } }; },
    async terminate() {},
  }; } };
  const document = { createElement: () => ({ getContext: () => ({}) }) };
  for (const readAll of [false, true]) {
    recognized = 0;
    const api = build({ document, pdfjsLib, Tesseract, window: { voOcrContinueAll: readAll } });
    const result = await api.voOcrRescuePages(new Uint8Array([1]), Array(204).fill(''), () => {});
    ok(recognized === (readAll ? 204 : 200), 'OCR ' + (readAll ? 'reads all pages after OK' : 'retains the cap after cancel'));
    ok(readAll ? !/exceeded the OCR cap/.test(result.note) :
      /4 image-only page\(s\) exceeded the OCR cap \(200\) and remain unread: page\(s\) 201-204\./.test(result.note),
    'OCR disclosure reflects the selected choice');
  }
}

{
  const fn = new Function(
    'document', 'updateStep', 'pdfjsLib', 'Tesseract', 'window', 'navigator',
    '"use strict";' + src + '\nreturn { voPageRanges: voPageRanges };'
  );
  const api = fn({ head: { appendChild() {} } }, () => {}, {}, {}, {}, { hardwareConcurrency: 2 });
  ok(api.voPageRanges([210, 211, 212, 328]) === '210-212, 328', 'voPageRanges compresses runs for the disclosure line');
  ok(api.voPageRanges([]) === '', 'voPageRanges: empty input');

  ok(/remain unread: page\(s\) ' \+ voPageRanges\(cappedPages\)/.test(src),
    'the over-cap note names the exact unread pages, not just a count');
  ok(/_voUnreadPages = \{ capped: cappedPages, noText: noText\.slice\(\), renderFailed: renderFailed\.slice\(\), timedOut: timedOut\.slice\(\) \}/.test(src),
    'a structured unread-pages record is captured for the report builder');
  ok(/_voUnreadPages = null;[^]*?DISTINCT-content mass/.test(src),
    'the record is reset at rescue entry so a second document never inherits it');
  ok(/unreadPages: _voUnreadPages/.test(html) &&
     (html.match(/unreadPages: _voUnreadPages/g) || []).length >= 2,
    'unread-pages data is passed to BOTH the main report build and the narrative twin');
}

// ---- a wedged worker must never freeze the scan ----
// Field report: "OCR gets to page 3 or 4 and just stays there forever." A
// tesseract worker killed by the OS (out of memory on a phone) never settles
// its promise, so the Promise.all over that chunk waited for the rest of the
// session — no error, no progress, no way out. Every worker/renderer await is
// now bounded, the wedged worker is retired, and the page is disclosed unread.
{
  ok(/function voOcrDeadline/.test(src), 'the OCR hook defines a deadline helper');
  ok(/voOcrDeadline\(job\.worker\.recognize\(job\.canvas\), VO_OCR_RECOGNIZE_MS/.test(src),
    'recognition is bounded (this is the await that froze)');
  ok(/voOcrDeadline\(\s*page\.render/.test(src), 'page rendering is bounded');
  ok(/voOcrDeadline\(Tesseract\.createWorker/.test(src), 'worker creation is bounded');
  ok(/deadWorkers\.indexOf\(job\.worker\) === -1/.test(src) && /workers\.splice\(di, 1\)/.test(src),
    'a worker that blows its deadline is retired from the pool');
  ok(/if \(!workers\.length\)/.test(src) && /timedOut\.push\(queue\[rem\] \+ 1\)/.test(src),
    'if every worker wedges the remaining pages are recorded, not looped over');
  ok(/timedOut: timedOut\.slice\(\)/.test(src), 'timed-out pages reach the report disclosure');
  ok(/2200 \/ Math\.max/.test(src), 'the raster is capped so one huge page cannot exhaust memory');
  ok(/_dm <= 4\) POOL = Math\.min\(POOL, 2\)/.test(src), 'low-memory devices use a smaller worker pool');

  // The deadline helper itself: rejects a hung promise, passes a fast one
  // through, and never leaves a timer running behind a resolved promise.
  const fn2 = new Function('setTimeout', 'clearTimeout', 'Promise',
    '"use strict";' + src.slice(src.indexOf('function voOcrDeadline'), src.indexOf('// Structured record of every page')) +
    '\nreturn voOcrDeadline;');
  let cleared = 0;
  const dl = fn2(setTimeout, (t) => { cleared++; return clearTimeout(t); }, Promise);
  const hung = new Promise(() => {});          // never settles — the OOM case
  let hungErr = null;
  await dl(hung, 40, 'ocr-p3').catch((e) => { hungErr = e; });
  ok(hungErr && /VO_OCR_TIMEOUT:ocr-p3/.test(hungErr.message),
    'a promise that never settles rejects with a labelled timeout');
  const okVal = await dl(Promise.resolve('text'), 5000, 'ocr-p1');
  ok(okVal === 'text', 'a promise that settles in time passes its value through');
  ok(cleared > 0, 'the timer is cleared when the work finishes first (no leak)');
  let passErr = null;
  await dl(Promise.reject(new Error('render blew up')), 5000, 'render-p9').catch((e) => { passErr = e; });
  ok(passErr && /render blew up/.test(passErr.message), 'a real failure is passed through unchanged');
}

// ---- readers that stop answering are replaced, and no page is lost to a pause ----
// 24 December 2026: a phone slept during a scan of 59 scanned pages. Every limit had
// run out when it woke, all four readers were given up, and 49 pages stayed unread.
{
  const image = 'Legible synthetic scan text with enough characters for the OCR candidate threshold.';
  const run = async (answers, count) => {
    let made = 0;
    const reads = [];
    const pdfjsLib = {
      GlobalWorkerOptions: {},
      getDocument: () => ({ promise: Promise.resolve({ destroy: async () => {}, getPage: async (n) => ({
        getViewport: () => ({ width: 10, height: 10 }), render: (o) => { o.canvasContext.canvas.page = n; return { promise: Promise.resolve() }; } }) }) })
    };
    const Tesseract = { createWorker: async () => { const id = ++made; return {
      recognize: (canvas) => { reads.push([id, canvas.page]); return answers(id, canvas.page, reads) ? Promise.resolve({ data: { text: image + ' ' + canvas.page, confidence: 90 } }) : new Promise(() => {}); },
      terminate: async () => {} }; } };
    const document = { createElement: () => { const c = {}; c.getContext = () => ({ canvas: c }); return c; } };
    const limits = { limit: (ms, late) => { const t = setTimeout(late, 5); return () => clearTimeout(t); } }; // every limit is short here
    const fn = new Function('document', 'updateStep', 'pdfjsLib', 'Tesseract', 'window', 'navigator', '_voRunEvidenceSnapshot', 'VoAwake',
      '"use strict";' + src + '\nreturn voOcrRescuePages;');
    const rescue = fn(document, () => {}, pdfjsLib, Tesseract, {}, { hardwareConcurrency: 5 }, null, limits);
    const out = await rescue(new Uint8Array([1]), Array(count).fill(''), () => {});
    return { made, reads, unread: out.unreadPages.timedOut, read: out.ocrPages };
  };
  const slept = await run((id, page, reads) => !(id <= 4 && reads.length > 8), 59);
  ok(slept.unread.length === 0 && slept.read.length === 59 && slept.made === 5, 'all four readers stop after 8 pages: a new one reads the other 51, the interrupted pages included (' + slept.read.length + ' read, ' + slept.made + ' readers)');
  const bad = await run((id, page) => page !== 7, 20);
  ok(bad.unread.join() === '7' && bad.read.length === 19 && bad.reads.filter((r) => r[1] === 7).length === 2, 'a page no reader can finish is tried twice, then named; the rest are read');
  const dead = await run(() => false, 30);
  ok(dead.unread.length === 30 && dead.made <= 6, 'a device that reads nothing is not asked for ever: every page is named as unread');
}

console.log(`\n[ocr-rescue] PASS=${pass} FAIL=${fail}`);
if (fail > 0) { console.log('[ocr-rescue] FAILURES'); process.exit(1); }
console.log('[ocr-rescue] ALL GREEN');
