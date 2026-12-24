/*
 * scan-awake.js — keeps a long scan going on a phone (seal-document.html).
 *
 * A phone that turns its screen off, or shows another app, stops the page: timers
 * freeze and the network is cut. A scan of 199 pages on 24 December 2026 lost 49
 * scanned pages and 147 pages of AI reading that way, because every time limit had
 * run out by the time the phone came back, and every call in between failed at once.
 *
 *   hold / release   ask the phone to keep the screen on while a scan runs. A phone
 *                    may refuse (battery saver), so the rest does not rely on it.
 *   limit            a time limit that counts only while the page is on screen.
 *   time             milliseconds the page has been on screen, for longer budgets.
 *   again            after a call that never reached the service: waits until the page
 *                    is on screen and online, and says whether to try once more.
 *
 * It reads no clock: it counts its own ticks, which stop when the page stops. It
 * sends nothing and sees no document.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory;
  else root.VoAwake = factory(root);
})(typeof window !== 'undefined' ? window : this, function (env) {
  'use strict';

  var TICK_MS = 500;
  var WAITS_MS = [1000, 3000, 8000];   // between tries of one call
  var OFFLINE_LIMIT_MS = 180000;       // on screen and still no network: stop waiting
  var MOST_PAUSES = 20;                // one call is not retried for ever
  var doc = env.document, nav = env.navigator || {};
  var ticks = 0, pauses = 0, limits = [], held = 0, lock = null, linkDown = false;

  function onScreen() { return !doc || doc.visibilityState !== 'hidden'; }
  function online() { return nav.onLine !== false; }
  function listen(target, name, fn) { if (target && target.addEventListener) target.addEventListener(name, fn); }

  env.setInterval(function () {
    if (!onScreen()) return;
    ticks++;
    limits.slice().forEach(function (l) {
      if (ticks < l.at) return;
      limits.splice(limits.indexOf(l), 1);
      l.done();
    });
  }, TICK_MS);

  function limit(ms, done) {
    var l = { at: ticks + Math.max(1, Math.ceil(ms / TICK_MS)), done: done };
    limits.push(l);
    return function () { var i = limits.indexOf(l); if (i >= 0) limits.splice(i, 1); };
  }
  function wait(ms) { return new Promise(function (go) { limit(ms, go); }); }

  function askLock() {
    if (!held || lock || !onScreen() || !nav.wakeLock || !nav.wakeLock.request) return;
    lock = 'asked';
    nav.wakeLock.request('screen').then(function (l) {
      if (!held) { lock = null; l.release(); return; }
      lock = l;
      listen(l, 'release', function () { if (lock === l) lock = null; });
    }, function () { lock = null; });
  }
  function hold() { held++; askLock(); }
  function release() {
    held = Math.max(0, held - 1);
    if (!held && lock && lock.release) { var l = lock; lock = null; try { l.release(); } catch (e) {} }
  }

  listen(doc, 'visibilitychange', function () { if (onScreen()) askLock(); else pauses++; });
  listen(env, 'offline', function () { pauses++; });

  // A call notes mark() before it starts. tries: how many times it has failed while the
  // page was on screen and online throughout.
  function mark() { return { pauses: pauses, tries: 0, rounds: 0 }; }
  async function again(m) {
    var broken = pauses !== m.pauses || !onScreen() || !online();
    if (++m.rounds > MOST_PAUSES) return false;
    var stop = ticks + OFFLINE_LIMIT_MS / TICK_MS;
    while (!onScreen() || !online()) {
      if (ticks >= stop) { linkDown = true; return false; }
      await wait(TICK_MS);
    }
    if (!broken) {
      // The service itself cannot be reached. After one call has given up, the next
      // ones try once, so a scan is not held up at every call.
      if (linkDown || m.tries >= WAITS_MS.length) { linkDown = true; return false; }
      m.tries++;
    }
    await wait(WAITS_MS[broken ? 0 : m.tries - 1]);
    m.pauses = pauses;
    return true;
  }
  function reached() { linkDown = false; }

  return {
    hold: hold, release: release, limit: limit, mark: mark, again: again, reached: reached,
    paused: function (m) { return pauses !== m.pauses; },
    time: function () { return ticks * TICK_MS; }
  };
});
