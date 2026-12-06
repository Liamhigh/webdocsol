import { readFileSync } from 'node:fs';
import vm from 'node:vm';

let pass = 0;
let fail = 0;
const ok = (condition, name) => {
  if (condition) pass++;
  else {
    fail++;
    console.error('  FAIL: ' + name);
  }
};

function grab(html, name) {
  const start = html.indexOf('function ' + name);
  if (start < 0) throw new Error('could not extract ' + name);
  const brace = html.indexOf('{', start);
  let depth = 0;
  let quote = null;
  let escaped = false;
  for (let i = brace; i < html.length; i++) {
    const ch = html[i];
    if (quote) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') quote = ch;
    else if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) return html.slice(start, i + 1);
    }
  }
  throw new Error('could not finish extracting ' + name);
}

const root = readFileSync('seal-document.html', 'utf8');
const snapshot = readFileSync('seal-module/web/seal-document.html', 'utf8');
const sandbox = {};
vm.createContext(sandbox);
vm.runInContext(grab(root, 'voParseVerumSealSubject') + '; this.voParseVerumSealSubject = voParseVerumSealSubject;', sandbox);

const hash = 'a'.repeat(128);
const recognized = sandbox.voParseVerumSealSubject(`VO-SEAL2|${hash}|VO-ABC123DEF456`);
ok(recognized && recognized.sealId === 'VO-ABC123DEF456', 'recognizes a strict VO-SEAL2 subject');
ok(sandbox.voParseVerumSealSubject(`VO-SEAL2|short|VO-ABC123DEF456`) === null, 'rejects a short seal hash');
ok(sandbox.voParseVerumSealSubject(`VO-SEAL2|${hash}|VO-not-valid`) === null, 'rejects a malformed seal ID');
ok(sandbox.voParseVerumSealSubject(`VO-SEAL|${hash}|VO-ABC123DEF456`) !== null, 'recognizes a legacy VO-SEAL subject');

for (const [name, html] of [['root', root], ['seal-module snapshot', snapshot]]) {
  const lower = html.toLowerCase();
  ok(lower.includes('recognized as sealed verum omnis artifact'), name + ' has the recognition wording');
  ok(lower.includes('verified intact against its anchor certificate'), name + ' has the certificate-verification wording');
  ok(lower.includes('tamper indicator (packaging-level signal, not a ct finding)'), name + ' has the packaging tamper wording');
  ok(html.includes('no re-seal'), name + ' explicitly prevents re-sealing');
  ok(html.includes('voInspectSealInput'), name + ' has the seal recognition branch');
}

console.log(`\n[seal-idempotence] PASS=${pass} FAIL=${fail}`);
if (fail > 0) process.exit(1);
console.log('[seal-idempotence] ALL GREEN');
