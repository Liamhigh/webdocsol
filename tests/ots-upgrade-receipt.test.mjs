// upgradeReceipt: a calendar receipt's pending attestation sits after the
// calendar's own operations (nonce append, sha256, merkle joins). The upgraded
// proof is filed under the commitment reached there, not under the file
// digest. These checks build such a receipt synthetically (no real document)
// and confirm the page asks the right calendar for the right commitment and
// grafts the answer onto the receipt at that node.
import nodeAssert from 'node:assert/strict';
import { createHash, webcrypto } from 'node:crypto';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';

let assertions = 0;
const assert = new Proxy(nodeAssert, {
  get(target, key) {
    const value = target[key];
    return typeof value === 'function' ? (...args) => { assertions++; return value(...args); } : value;
  }
});
if (!globalThis.crypto) Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true });
createRequire(import.meta.url)('../ots-proof.js');
const ots = globalThis.VoOts;
const sha = b => createHash('sha256').update(b).digest();
const CAL = 'https://alice.btc.calendar.opentimestamps.org';

const digest = Buffer.alloc(32, 0x5a);
const nonce = Buffer.alloc(16, 0x33);
const sibling = Buffer.alloc(32, 0x44);
const tail = Buffer.from([1, 2, 3, 4]);
// Receipt chain: append nonce, sha256, prepend sibling, append tail, pending(alice)
const uri = Buffer.from(CAL);
const pendingPayload = Buffer.concat([Buffer.from([uri.length]), uri]);
const chain = Buffer.concat([
  Buffer.from([0xf0, nonce.length]), nonce, Buffer.from([0x08]),
  Buffer.from([0xf1, sibling.length]), sibling,
  Buffer.from([0xf0, tail.length]), tail,
  Buffer.from([0x00]), Buffer.from(ots.constants.TAG_PENDING), Buffer.from([pendingPayload.length]), pendingPayload
]);
const receipt = ots.buildFileFromFragment(digest.toString('hex'), chain);
const commitment = Buffer.concat([sibling, sha(Buffer.concat([digest, nonce])), tail]);
// Calendar answer for the commitment: sha256, append x, sha256, bitcoin(1000)
const x = Buffer.alloc(32, 0x66);
const answer = Buffer.concat([Buffer.from([0x08, 0xf0, 32]), x, Buffer.from([0x08, 0x00]),
  Buffer.from(ots.constants.TAG_BITCOIN), Buffer.from([2, 0xe8, 0x07])]);

const before = ots.parseSummary(receipt);
assert.equal(before.valid, true);
assert.equal(before.complete, false);

const originalFetch = globalThis.fetch;
let calls = [];
let mode = 'answer';
globalThis.fetch = async (url, opts) => {
  calls.push(url);
  assert.equal(opts.credentials, 'omit');
  if (mode === 'offline') throw new TypeError('Failed to fetch');
  if (mode === 'answer' && url === CAL + '/timestamp/' + commitment.toString('hex')) {
    return { ok: true, status: 200, arrayBuffer: async () => answer.buffer.slice(answer.byteOffset, answer.byteOffset + answer.length) };
  }
  return { ok: false, status: 404 };
};

try {
  const up = await ots.upgradeReceipt(receipt, ['https://a.pool.opentimestamps.org']);
  assert.equal(up.status, 'confirmed');
  assert.equal(up.calendar, CAL);
  assert.deepEqual(calls, [CAL + '/timestamp/' + commitment.toString('hex')],
    'asks the receipt\'s own calendar for the commitment, never the bare file digest');
  assert.equal(up.summary.digestHex, digest.toString('hex'));
  assert.deepEqual(up.summary.bitcoin.map(b => b.height), [1000]);
  assert.equal(up.summary.calendars[0], CAL, 'the pending attestation is kept beside the new branch');
  // The upgraded file is exactly the receipt with the answer grafted after the
  // pending attestation (the layout the reference client writes).
  const expected = Buffer.concat([Buffer.from(receipt.slice(0, receipt.length - (1 + 8 + 1 + pendingPayload.length))),
    Buffer.from([0xff, 0x00]), Buffer.from(ots.constants.TAG_PENDING), Buffer.from([pendingPayload.length]), pendingPayload, answer]);
  assert.equal(Buffer.from(up.otsBytes).toString('hex'), expected.toString('hex'));

  // Re-upgrading an already complete receipt is idempotent.
  calls = [];
  const again = await ots.upgradeReceipt(up.otsBytes, []);
  assert.equal(again.status, 'confirmed');
  assert.equal(Buffer.from(again.otsBytes).toString('hex'), expected.toString('hex'));

  calls = []; mode = 'notyet';
  assert.equal((await ots.upgradeReceipt(receipt, [])).status, 'pending');
  calls = []; mode = 'offline';
  assert.equal((await ots.upgradeReceipt(receipt, [])).status, 'offline');
  // A browser cannot read a calendar's "not yet" reply (no CORS header). The calendar still answered.
  const plainFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    if (init && init.mode === 'no-cors') return { type: 'opaque', status: 0, ok: false };
    throw new TypeError('Failed to fetch');
  };
  assert.equal((await ots.upgradeReceipt(receipt, [])).status, 'pending');
  globalThis.fetch = plainFetch;

  await assert.rejects(() => ots.upgradeReceipt(new Uint8Array([1, 2, 3]), []));
} finally {
  globalThis.fetch = originalFetch;
}

// The verify page's CSP must let the browser reach the calendars that real
// receipts name, or every upgrade fails as "could not be reached".
const html = readFileSync(new URL('../verify.html', import.meta.url), 'utf8');
const csp = (html.match(/Content-Security-Policy" content="([^"]+)"/) || [])[1] || '';
const connect = (csp.match(/connect-src([^;]*)/) || [])[1] || '';
for (const host of ['alice.btc.calendar.opentimestamps.org', 'bob.btc.calendar.opentimestamps.org',
  'finney.calendar.eternitywall.com', 'btc.calendar.catallaxy.com']) {
  assert.ok(connect.includes('https://' + host), 'connect-src allows ' + host);
}
assert.ok(/VoOts\.upgradeReceipt\(buf, OTS_ANCHOR_CALENDARS\)/.test(html), 'the receipt upload uses upgradeReceipt');

console.log(`[ots-upgrade-receipt] PASS=${assertions} FAIL=0`);
