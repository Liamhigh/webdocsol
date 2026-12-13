/**
 * The record's own advocacy is not the engine's finding.
 * 11 December 2026 case-file run (source seal VO-6C263A308CB7).
 *
 * The forensic narrative's Part I carried six sentences. Three of them adopted
 * the sealed file's own claims as fact, each with a page citation that made them
 * look anchored:
 *
 *   "the UAE government's silence ... accrued liability at USD 45.9 billion per
 *    day, as stated on page 15"
 *   "This equals approximately USD 8.35 trillion in compounded liability"
 *   "sealed with SHA-512 hashes, watermarks, and QR codes, guaranteeing
 *    authenticity and chain of custody"
 *
 * The third contradicts the platform's own position in section 30: the seal
 * verifies the exact state of the document, not its truth, authorship or legal
 * effect. The first two are a conclusion of law and a hedge on a figure, both of
 * which rule 1 forbids outright. A page citation does not make any of them the
 * engine's to assert.
 *
 * The gate lives in worker/verum-rules.js. These functions are module-internal,
 * so the suite loads the exact source slice rather than a copy - if the slice
 * ever moves, this fails loudly instead of passing vacuously.
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

let pass = 0, fail = 0;
const ok = (c, n) => { if (c) pass++; else { fail++; console.error('  FAIL: ' + n); } };

console.log('======================================================');
console.log('RUN  narrative-source-claims.test.mjs');
console.log('======================================================\n');

const src = fs.readFileSync(path.join(process.cwd(), 'worker', 'verum-rules.js'), 'utf8');
const start = src.indexOf('var HUMAN_BANNED_RES = [');
const endMarker = '__name(humanSentenceBanned, "humanSentenceBanned");';
const end = src.indexOf(endMarker);

ok(start > 0, 'the language gate is found in worker/verum-rules.js');
ok(end > start, 'the language gate slice is complete');

let banned = () => { throw new Error('gate not loaded'); };
if (start > 0 && end > start) {
  const ctx = { __name: (f) => f, console };
  vm.createContext(ctx);
  vm.runInContext(src.slice(start, end + endMarker.length), ctx);
  banned = ctx.humanSentenceBanned;
  ok(typeof banned === 'function', 'humanSentenceBanned is callable from the slice');
}

// ---- §1 The record's own claims are not adopted ---------------------------
const adopted = {
  'accrued liability for the UAE government': 'On 13 April 2025, the UAE government\u2019s silence in the face of certified fraud evidence accrued liability at USD 45.9 billion per day, as stated on page 15.',
  'a hedged compounded total': 'As of 12 October 2025, this equals approximately USD 8.35 trillion in compounded liability, as stated on page 15.',
  'sealing that guarantees authenticity': 'All files were forensically sealed with SHA-512 hashes, watermarks, and QR codes, guaranteeing authenticity and chain of custody, as stated on page 16.',
};
for (const [name, s] of Object.entries(adopted)) {
  ok(banned(s) === true, 'dropped: ' + name);
}

// ---- §3 An examination limit is not evidence of anything ------------------
{
  // Southbridge, 12 December 2026: the narrative told a court that "The
  // unreadable pages [F8] ... further support the pattern of misconduct" --
  // the engine's own disclosure that it could not read 8 pages, used as
  // support for the allegation. The technical report says the opposite.
  const limit = 'The unreadable pages [F8] and lack of chain-of-custody documentation [F9] further support the pattern of misconduct.';
  ok(banned(limit) === true, 'dropped: an examination limit used as support for misconduct');
  const disclosed = 'Eight pages of this bundle were not read and must be reviewed by a human before any conclusion about them is drawn.';
  ok(banned(disclosed) === false, 'kept: the limit disclosed as a limit, drawing no conclusion from it');
}

// ---- §2 The record's plain statements still print -------------------------
const kept = {
  'a dated event with its clause reference': 'On 29 January 2016, Des Smith\u2019s termination letter was sent, quoting clause 11 in terms and being silent on clauses 4.4 and 4.5.2 (p. 116).',
  'a figure from the record with no hedge': 'The invoice of 2 June 2026 records R1,133,618.40 paid to Bright Idea Projects (p. 117).',
  'what the seal actually does': 'The seal records the exact state of the document at the sealing instant (p. 3).',
  'an ordinary sentence naming a document': 'A certified, sealed and circulated case file was delivered on 25 March 2025 (p. 22).',
};
for (const [name, s] of Object.entries(kept)) {
  ok(banned(s) === false, 'kept: ' + name);
}

// ---- §3 The patterns say what they mean ----------------------------------
// Verified quotations are masked upstream in humanGate before this runs, so a
// verbatim quote of the record survives even when the quoted words would be
// banned in the narrator's own voice. Asserted here as documentation of the
// contract: the guard is on adoption, not on the record's words.
{
  const quoted = 'The letter records the claim "approximately USD 8.35 trillion in compounded liability" as the writer\u2019s own figure (p. 15).';
  ok(banned(quoted) === true,
    'the raw gate does trip on a quotation - protection comes from the upstream quote mask, not from this function');
}

console.log('\n[narrative-source-claims] PASS=' + pass + ' FAIL=' + fail);
if (fail) process.exit(1);
console.log('[narrative-source-claims] ALL GREEN');
