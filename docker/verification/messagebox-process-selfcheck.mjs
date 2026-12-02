import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { verifyProcess } from './messagebox-process.mjs';

assert.equal(realpathSync(process.cwd()), '/workspace');
assert.match(process.env.RUN_ID ?? '', /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/);
const base = resolve('.cache/messagebox-v4/MB4-021');
for (const path of ['.cache', '.cache/messagebox-v4', base])
  if (existsSync(path)) assert.equal(realpathSync(path), resolve(path));
mkdirSync(base, { recursive: true });
const destination = resolve(base, process.env.RUN_ID);
mkdirSync(destination);
const good = JSON.stringify({ cases: [{ name: 'synthetic-case', status: 'passed' }] });
const print = (value) => 'process.stdout.write(' + JSON.stringify(value) + ');';
const options = {
  cwd: destination,
  env: { PATH: '/usr/local/bin:/usr/bin:/bin', HOME: destination, TMPDIR: destination },
  timeoutMs: 3000,
  maxBytes: 4096,
  expected: ['synthetic-case'],
  sourcePaths: [
    resolve('docker/verification/messagebox-process.mjs'),
    resolve('docker/verification/messagebox-process-selfcheck.mjs'),
    resolve('docker/verification/messagebox-canonical.mjs'),
  ],
};
const rows = [
  ['positive', print(good), 'PASS'],
  ['nonzero', print(good) + 'process.exitCode=7;', 'FAIL'],
  ['expected-red', print(good) + 'process.stderr.write("EXPECTED RED");', 'FAIL'],
  ['empty', print('{"cases":[]}'), 'FAIL'],
  ['skip', print('{"cases":[{"name":"synthetic-case","status":"skipped"}]}'), 'FAIL'],
  ['failure', print('{"cases":[{"name":"synthetic-case","status":"failed"}]}'), 'FAIL'],
  ['wrong-name', print('{"cases":[{"name":"other","status":"passed"}]}'), 'FAIL'],
  ['malformed', print('not JSON'), 'FAIL'],
  ['signal', 'process.kill(process.pid,"SIGTERM");', 'FAIL'],
  ['timeout', 'setInterval(()=>{},1000);', 'FAIL', { timeoutMs: 150 }],
  ['overflow', 'process.stdout.write("x".repeat(100000));setInterval(()=>{},1000);', 'FAIL'],
  ['missing-tool', '', 'blocked_external'],
];
const results = [];
for (const [name, script, expectedStatus, overrides] of rows) {
  const result = await verifyProcess(
    name === 'missing-tool' ? destination + '/absent-executable' : process.execPath,
    ['-e', script],
    { ...options, ...overrides },
  );
  results.push({ name, expectedStatus, result });
  writeFileSync(resolve(destination, name + '.json'), JSON.stringify(result, null, 2) + '\n');
  assert.equal(result.status, expectedStatus, name);
  if (name === 'timeout') assert.equal(result.raw.timedOut, true);
  if (name === 'overflow') assert.equal(result.raw.overflow, true);
}
const marker = resolve(destination, 'drift-input.txt');
writeFileSync(marker, 'before');
const drift = await verifyProcess(
  process.execPath,
  ['-e', 'require("fs").writeFileSync(' + JSON.stringify(marker) + ',"after");' + print(good)],
  { ...options, sourcePaths: [...options.sourcePaths, marker] },
);
assert.equal(drift.status, 'FAIL');
assert.deepEqual(drift.drift, [marker]);
results.push({ name: 'source-drift', expectedStatus: 'FAIL', result: drift });

// Descendant inherits the pipes. It must be killed along with the timed-out
// parent; otherwise close never fires and this selfcheck cannot finish.
const pidFile = resolve(destination, 'descendant.pid');
const descendantScript =
  'const c=require("child_process").spawn(process.execPath,' +
  '["-e","setInterval(()=>{},1000)"],{stdio:["ignore",1,2]});' +
  'require("fs").writeFileSync(' +
  JSON.stringify(pidFile) +
  ',String(c.pid));' +
  'setInterval(()=>{},1000);';
const descendant = await verifyProcess(process.execPath, ['-e', descendantScript], {
  ...options,
  timeoutMs: 500,
});
assert.equal(descendant.status, 'FAIL');
assert.equal(descendant.raw.timedOut, true);
const pid = Number(readFileSync(pidFile, 'utf8'));
let running = false;
try {
  const stat = readFileSync('/proc/' + pid + '/stat', 'utf8');
  running = stat.slice(stat.lastIndexOf(')') + 2).split(' ')[0] !== 'Z';
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
assert.equal(running, false, 'descendant still running');
results.push({ name: 'timeout-descendant', expectedStatus: 'FAIL', result: descendant });
const summary = {
  status: 'PASS',
  scope: 'harness process faults only; no native/product parity',
  positive: 1,
  rejected: results.length - 1,
  node: process.version,
  cwd: process.cwd(),
  results,
};
writeFileSync(resolve(destination, 'summary.json'), JSON.stringify(summary, null, 2) + '\n');
process.stdout.write(
  JSON.stringify({
    status: summary.status,
    positive: 1,
    rejected: summary.rejected,
    artifact: destination + '/summary.json',
  }) + '\n',
);
