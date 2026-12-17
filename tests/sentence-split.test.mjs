/**
 * Abbreviation-aware sentence splitting (ENGINE.md §12.49). Five detectors cut
 * a page on /[.!?]+\s+/, so "Mr. Nortje", "clause no. 4" and "e.g. the" became
 * fragments judged on their own and quoted cut short. voSplitSentences keeps
 * them whole and splits everywhere else exactly as before.
 */
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const ENGINE = require('../forensic-engine-page.js');
const S = ENGINE.voSplitSentences;

let pass = 0, fail = 0;
const ok = (c, n) => { if (c) pass++; else { fail++; console.error('  FAIL: ' + n); } };
const eq = (t, want, n) => { const got = S(t); ok(JSON.stringify(got) === JSON.stringify(want), n + ': ' + JSON.stringify(got)); };
const old = (t) => String(t).split(/[.!?]+\s+/);

console.log('======================================================');
console.log('RUN  sentence-split.test.mjs');
console.log('======================================================\n');

ok(typeof S === 'function', 'voSplitSentences is exported');

// 1. Abbreviations that never end a sentence.
eq('Mr. Nortje signed. Then he left.', ['Mr. Nortje signed', 'Then he left.'], 'a title');
eq('Mrs. Dlamini and Dr. Pillay met Adv. Moodley and Prof. Naidoo. Done.', ['Mrs. Dlamini and Dr. Pillay met Adv. Moodley and Prof. Naidoo', 'Done.'], 'several titles');
eq('J. Smith wrote the letter. Fine.', ['J. Smith wrote the letter', 'Fine.'], 'an initial');
eq('Some terms, e.g. The Deposit, apply. Next.', ['Some terms, e.g. The Deposit, apply', 'Next.'], 'e.g. before a capital');
eq('Nortje v. Smith decided it. Next.', ['Nortje v. Smith decided it', 'Next.'], 'v. in a case name');
eq('Bright Idea Projects (Pty. Ltd) agreed. Next.', ['Bright Idea Projects (Pty. Ltd) agreed', 'Next.'], 'Pty.');
eq('He lives on St. Mary Road. Next.', ['He lives on St. Mary Road', 'Next.'], 'St.');

// 2. Reference abbreviations end a sentence only when no number follows.
eq('See clause no. 4 of the lease. It says so.', ['See clause no. 4 of the lease', 'It says so.'], 'no. before a number');
eq('The answer was no. Then we left.', ['The answer was no', 'Then we left.'], 'no. at a sentence end still ends it');
eq('See p. 12 and s. 3(a) of the Act. End.', ['See p. 12 and s. 3(a) of the Act', 'End.'], 'p. and s. before numbers');
eq('Read para. 7 and cl. (b) first. End.', ['Read para. 7 and cl. (b) first', 'End.'], 'para. and cl. before a number or bracket');
eq('Annexures in Vol. 2 and Fig. 3 agree. End.', ['Annexures in Vol. 2 and Fig. 3 agree', 'End.'], 'Vol. and Fig.');

// 3. A lower-case continuation is not a new sentence.
eq('Bright Idea Projects (Pty) Ltd. and the lessee agreed. Done!', ['Bright Idea Projects (Pty) Ltd. and the lessee agreed', 'Done!'], 'Ltd. before lower case');
eq('The company Ltd. The lessee agreed.', ['The company Ltd', 'The lessee agreed.'], 'Ltd. before a capital ends the sentence');

// 4. Unchanged where none of those cases occurs.
eq('Fine? Yes! Good.', ['Fine', 'Yes', 'Good.'], '? and ! always end');
eq('Wait... Really. Ok', ['Wait', 'Really', 'Ok'], 'an ellipsis ends as before');
eq('Total R5.00 paid. Next.', ['Total R5.00 paid', 'Next.'], 'a decimal is not a boundary');
eq('', [''], 'empty text');
ok(JSON.stringify(S(null)) === '[""]' && JSON.stringify(S(undefined)) === '[""]', 'null and undefined are empty text');
{
  const plain = 'The lessee paid the deposit on 3 March 2026. The lessor denied receiving it! Was it paid? The bank record shows it was.\nA second line follows. And a third.';
  ok(JSON.stringify(S(plain)) === JSON.stringify(old(plain)), 'text with no abbreviation splits exactly as the old pattern did');
}
{
  const t = 'Mr. A. B. Cee met Dr. D. Eff. They agreed.';
  ok(S(t).join('|') === S(t).join('|') && S(t).length === 2, 'deterministic, and initials chain');
}

// 5. A detector quote is no longer cut at "Mr.".
{
  const page = 'Correspondence follows. Dear Mr. Smith, your recollection is wrong and the meeting never took place on the farm in May 2026. The parties then met again.';
  const f = ENGINE.DETECTORS.D42_DETECT_REALITY_DENIAL([page, '', '']);
  const ev = f.length ? String(f[0].evidence) : '';
  ok(f.length === 1, 'D42 still fires on the passage');
  ok(/Dear Mr\. Smith, your recollection is wrong/.test(ev), 'the quoted passage keeps "Dear Mr. Smith": ' + ev.slice(0, 200));
  ok(old(page).some(x => /^Smith, your recollection/.test(x)), 'the old split cut the same passage at "Mr."');
}

console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
