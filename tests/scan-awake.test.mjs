/**
 * scan-awake.js (ENGINE.md §13.14): a scan on a phone survives the screen going off.
 * A pretend phone: its timers stop and its network fails while the page is hidden.
 */
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const require = createRequire(import.meta.url);
const make = require('../scan-awake.js');
const html = readFileSync('seal-document.html', 'utf8');
const source = readFileSync('scan-awake.js', 'utf8');
let pass = 0, fail = 0;
const ok = (c, n) => { if (c) pass++; else { fail++; console.error('  FAIL: ' + n); } };

// One tick is half a second on the phone and nothing here: the test drives it.
function phone() {
  const on = { doc: {}, win: {} };
  let tick = null;
  const p = {
    asked: 0, released: 0, refuse: false, frozen: false,
    document: { visibilityState: 'visible', addEventListener: (n, f) => { on.doc[n] = f; } },
    navigator: { onLine: true, wakeLock: { request: async () => { p.asked++; if (p.refuse) throw new Error('battery saver'); return { addEventListener() {}, release: () => { p.released++; } }; } } },
    addEventListener: (n, f) => { on.win[n] = f; },
    setInterval: (f) => { tick = f; }
  };
  p.run = async (seconds) => { for (let i = 0; i < seconds * 2; i++) { if (!p.frozen) tick(); for (let k = 0; k < 12; k++) await null; } };
  p.sleep = () => { p.document.visibilityState = 'hidden'; on.doc.visibilitychange(); p.frozen = true; };
  p.wake = () => { p.frozen = false; p.document.visibilityState = 'visible'; on.doc.visibilitychange(); };
  p.offline = () => { p.navigator.onLine = false; on.win.offline(); };
  return p;
}
const settle = async (n = 40) => { for (let i = 0; i < n; i++) await null; };

// 1. Limits count time on screen only.
{
  const p = phone(), a = make(p);
  let late = 0;
  a.limit(60000, () => late++);
  await p.run(30); p.sleep(); await p.run(600); p.wake(); await p.run(29);
  ok(late === 0, 'ten minutes asleep do not count against a limit of a minute');
  await p.run(2);
  ok(late === 1 && Math.abs(a.time() - 61000) < 1001, 'the limit still ends the wait: 60 seconds on screen');
  const stop = a.limit(1000, () => late++); stop(); await p.run(5);
  ok(late === 1, 'a limit that was stopped never fires');
}

// 2. The screen is kept on for the run, and again after coming back; a refusal is harmless.
{
  const p = phone(), a = make(p);
  a.hold(); await settle();
  ok(p.asked === 1, 'the phone is asked to keep the screen on while a scan runs');
  a.release(); await settle();
  ok(p.released === 1, 'and let go when it ends');
  p.wake(); await settle();
  ok(p.asked === 1, 'nothing is asked outside a run');
  const q = phone(), b = make(q); q.refuse = true;
  b.hold(); await settle(); q.sleep(); q.wake(); await settle();
  ok(q.asked === 2, 'a phone that refuses is asked again when the page comes back');
  b.release();
}

// 3. The page's own call: aiApiPost with the module.
const i0 = html.indexOf('function voAiBody('), i1 = html.indexOf('// Gatekeep advisory:', i0);
ok(i0 > 0 && i1 > i0, 'aiApiPost is present');
function page(p, answer) {
  const calls = [];
  const c = { console, Promise, Date, JSON, Error, AbortController, setTimeout, clearTimeout, window: {}, gpsCoords: null, VoAwake: make(p),
    fetch: (path, init) => new Promise((yes, no) => {
      calls.push(path);
      const abort = () => { const e = new Error('aborted'); e.name = 'AbortError'; no(e); };
      init.signal.addEventListener('abort', abort);
      answer(calls.length, yes, no);
    }) };
  vm.createContext(c);
  vm.runInContext(html.slice(i0, i1) + '\nthis.post = aiApiPost; this.reason = voAiFailureReason;', c);
  return { post: c.post, reason: c.reason, calls };
}
const good = { ok: true, status: 200, json: async () => ({ answered: true }) };
const cut = () => new TypeError('Failed to fetch');
{
  // The call is in the air when the phone sleeps; the network is cut.
  const p = phone(); let drop;
  const t = page(p, (n, yes, no) => { if (n === 1) drop = no; else yes(good); });
  const seen = {};
  let got = null; t.post('/api/v1/ai/read', {}, 52000, seen).then((r) => { got = r; });
  await p.run(5); p.sleep(); drop(cut()); await p.run(300);
  ok(got === null && t.calls.length === 1, 'nothing is tried while the phone sleeps');
  p.wake(); await p.run(3);
  ok(got && got.answered === true && t.calls.length === 2, 'the call is made again when the page is back');
  ok(seen.repeats === 1, 'and the caller is told, because the service may have counted the first one');
}
{
  // Asleep past the call's own limit: the limit did not run, and a cut-off reply is asked for again.
  const p = phone();
  const t = page(p, (n, yes) => { if (n === 2) yes(good); });
  let got = null; t.post('/api/v1/ai/read', {}, 10000).then((r) => { got = r; });
  await p.run(4); p.sleep(); await p.run(200); p.wake(); await p.run(8);
  ok(got && got.answered === true && t.calls.length === 2, 'a call the pause cut off is not counted as too slow');
}
{
  // A blip, then an outage of the service itself.
  const p = phone();
  const t = page(p, (n, yes, no) => (n === 2 ? yes(good) : no(cut())));
  let got = null, err = null;
  t.post('/api/v1/ai/read', {}, 10000).then((r) => { got = r; });
  await p.run(5);
  ok(got && t.calls.length === 2, 'one dropped connection is tried again');
  const run = (label) => { err = null; t.post(label, {}, 10000).catch((e) => { err = e; }); };
  run('/down'); await p.run(30);
  ok(err && t.reason(err) === 'network' && t.calls.filter((c) => c === '/down').length === 4, 'a service that cannot be reached is tried four times, then reported');
  run('/next'); await p.run(1);
  ok(err && t.calls.filter((c) => c === '/next').length === 1, 'the next calls do not wait again');
}
{
  const p = phone();
  const t = page(p, (n, yes) => yes({ ok: false, status: 429, json: async () => ({}) }));
  let err = null; t.post('/api/v1/ai/read', {}, 10000).catch((e) => { err = e; }); await p.run(5);
  ok(err && t.calls.length === 1 && err.voAiError.status === 429, 'an answer from the service stands, even an error');
  const q = phone(), s = page(q, () => {});
  let late = null; s.post('/api/v1/ai/read', {}, 10000).catch((e) => { late = e; }); await q.run(11);
  ok(late && s.reason(late) === 'timeout' && s.calls.length === 1, 'a service that is too slow is still a timeout');
}
{
  // On screen, network off: it waits, then gives up.
  const p = phone(); let up = false;
  const t = page(p, (n, yes, no) => (up ? yes(good) : no(cut())));
  let got = null; t.post('/a', {}, 10000).then((r) => { got = r; });
  p.offline(); await p.run(60); ok(t.calls.length === 1 && !got, 'no call is wasted while there is no network');
  up = true; p.navigator.onLine = true; await p.run(4);
  ok(got && t.calls.length === 2, 'it carries on when the network is back');
  const q = phone(), s = page(q, (n, yes, no) => no(cut())); let err = null;
  q.offline(); s.post('/b', {}, 10000).catch((e) => { err = e; }); await q.run(200);
  ok(err && s.calls.length === 1, 'three minutes on screen with no network end the wait');
}

// 4. The page uses it everywhere a long scan waits.
ok(/<script src="\/scan-awake\.js\?v=[^"]+"><\/script>/.test(html), 'the seal page loads scan-awake.js from the site');
ok(/VoAwake\.hold\(\);\s+try \{\s+return await task\(\);\s+\} finally \{\s+if \(typeof VoAwake !== 'undefined'\) VoAwake\.release\(\);/.test(html), 'the screen is held for the whole run and let go after it, a failed run included');
ok((html.match(/var clock = typeof VoAwake !== 'undefined' \? VoAwake\.time : Date\.now;/g) || []).length === 4, 'the four AI budgets count time on screen');
ok(!/AI_READ_BUDGET_MS - \(Date\.now\(\)|Date\.now\(\) - t0 > AI_SWEEP_BUDGET_MS|Date\.now\(\) - startedAt\)? > VO_HUMAN_TOTAL_BUDGET_MS/.test(html), 'no budget runs while a phone sleeps');
ok(/id="keepOpenNote"[^>]*>Keep this page open until it finishes\./.test(html), 'the page tells the person to keep it open');
{
  // The voice note's own call, cut out of the page.
  const from = html.indexOf("var tBody = JSON.stringify("), to = html.indexOf('var tRaw = await tRes.text()', from);
  ok(from > 0 && to > from, 'the voice-note call is present');
  const p = phone(); let calls = 0, drop = null, out = null;
  const run = new Function('VoAwake', 'fetch', 'btoa', 'tB64', 'tf', 'return (async () => {' + html.slice(from, to) + 'return tRes; })()');
  run(make(p), () => new Promise((yes, no) => { calls++; if (calls === 1) drop = no; else yes(good); }), String, 'x', { name: 'note.ogg' }).then((r) => { out = r; });
  await settle(); p.sleep(); drop(cut()); await p.run(60); ok(calls === 1 && !out, 'a voice note waits while the phone sleeps');
  p.wake(); await p.run(3); ok(out === good && calls === 2, 'and is sent again when the page is back');
}
ok(!/Date|fetch\(|localStorage|Math\.random/.test(source.replace(/\/\*[\s\S]*?\*\//g, '')), 'the module reads no clock, sends nothing and stores nothing');

console.log(`\n[scan-awake] PASS=${pass} FAIL=${fail}`);
if (fail) process.exit(1);
