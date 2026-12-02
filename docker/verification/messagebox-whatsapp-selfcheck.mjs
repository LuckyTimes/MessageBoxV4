import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import {
  admissionPath,
  executionPaths,
  formatterPath,
  formatterSha,
  hash,
  ownRoot,
  requireValue,
  safePath,
  snapshot,
  validateAdmission,
} from './messagebox-whatsapp-admission.mjs';
import { confirmedAbsent, inspectProof, receiptLine } from './messagebox-whatsapp-inspection.mjs';
import { classifyGo, classifyGuard, parseGoEvents } from './messagebox-whatsapp-result.mjs';

import { createFixtures, event, output } from './messagebox-whatsapp-selfcheck-fixtures.mjs';
const { expected, events, raw, proofExpected, validInspect, admission, cid } = createFixtures();
const sourceBefore = snapshot(executionPaths);
writeFileSync(
  safePath(ownRoot() + '/source-before.json'),
  JSON.stringify(sourceBefore, null, 2) + '\n',
  { flag: 'wx' },
);
function quality() {
  const files = executionPaths.filter((path) => path.endsWith('.mjs'));
  const rules = [
    '--rule',
    'complexity: [error, 10]',
    '--rule',
    'max-depth: [error, 3]',
    '--rule',
    'max-lines: [error, {max: 300, skipBlankLines: false, skipComments: false}]',
    '--rule',
    'max-lines-per-function: [error, {max: 50, skipBlankLines: false, skipComments: false}]',
  ];
  for (const [name, args] of [
    ['lint', ['exec', 'eslint', ...files, ...rules, '--format', 'json']],
    ['format', ['exec', 'prettier', '--check', ...files]],
  ]) {
    const result = spawnSync('pnpm', args, {
      encoding: 'utf8',
      timeout: 60000,
      maxBuffer: 8388608,
    });
    writeFileSync(
      safePath(ownRoot() + '/' + name + '.log'),
      (result.stdout ?? '') + (result.stderr ?? ''),
      { flag: 'wx' },
    );
    requireValue(result.status === 0 && !result.signal && !result.error, name + '-failed');
  }
}
quality();
const results = [];
function verify(name, check) {
  check();
  results.push({ name, status: 'PASS' });
}
verify('valid-parent-and-child', () => {
  const parsed = classifyGo(raw, 'synthetic', expected);
  assert.equal(parsed.status, 'PASS');
  assert.equal(parsed.executed, 1);
  assert.equal(parsed.children.length, 1);
});
for (const [name, patch] of [
  ['nonzero-container', { exit: 1 }],
  ['attach-error', { attachExit: 1 }],
  ['wait-error', { waitCommandExit: 1 }],
  ['wait-mismatch', { waitExit: 2 }],
  ['controller-error', { controllerExit: 1 }],
  ['cleanup-error', { cleanupExit: 1 }],
  ['absence-not-proven', { absenceConfirmed: false }],
  ['timeout', { timedOut: true }],
  ['oom', { oomKilled: true }],
  ['setup-error', { setupError: true }],
  ['overflow', { overflow: true }],
  ['signal', { signal: 'SIGTERM' }],
  ['input-drift', { drift: ['file'] }],
  ['stderr', { stderr: 'unexpected' }],
  [
    'expected-red-output',
    {
      stdout: output([
        events[0],
        event('output', undefined, { Output: 'EXPECTED RED' }),
        ...events.slice(1),
      ]),
    },
  ],
  ['malformed-json', { stdout: 'invalid\n' }],
  ['truncated-jsonl', { stdout: output(events).trim() }],
])
  verify(name, () =>
    assert.equal(classifyGo({ ...raw, ...patch }, 'synthetic', expected).status, 'FAIL'),
  );
verify('malformed-after-test-start-does-not-invent-zero-execution', () => {
  const result = classifyGo(
    { ...raw, stdout: output(events.slice(0, 2)) + 'invalid\n' },
    'synthetic',
    expected,
  );
  assert.equal(result.status, 'FAIL');
  assert.equal(result.executed, null);
});
const traceFailures = [
  ['zero', [event('start'), event('pass')]],
  ['missing-package-end', events.slice(0, -1)],
  ['duplicate-start', [events[0], ...events]],
  ['duplicate-run', [...events.slice(0, 2), events[1], ...events.slice(2)]],
  ['unselected', events.map((item) => (item.Test ? { ...item, Test: 'TestUnknown' } : item))],
  ['foreign-package', events.map((item) => ({ ...item, Package: 'foreign' }))],
  ['child-skip', events.map((item, index) => (index === 3 ? { ...item, Action: 'skip' } : item))],
  ['parent-fail', events.map((item, index) => (index === 4 ? { ...item, Action: 'fail' } : item))],
  ['package-fail', events.map((item, index) => (index === 5 ? { ...item, Action: 'fail' } : item))],
  ['terminal-without-run', [events[0], ...events.slice(3)]],
  ['event-after-end', [...events, event('output', undefined, { Output: 'late' })]],
];
for (const [name, items] of traceFailures) {
  verify(name, () =>
    assert.equal(
      classifyGo({ ...raw, stdout: output(items) }, 'synthetic', expected).status,
      'FAIL',
    ),
  );
}
verify('actual-trusted-converter-synthetic-input-no-sdk', () => {
  assert.equal(hash(formatterPath), formatterSha);
  const text =
    '\x16=== RUN   TestOne\n\x16=== RUN   TestOne/child\n\x16--- PASS: TestOne/child (0.00s)\n\x16--- PASS: TestOne (0.00s)\n\x16PASS\n';
  const converted = execFileSync(safePath(formatterPath), ['-t', '-p', 'synthetic'], {
    input: text,
    encoding: 'utf8',
    timeout: 5000,
    maxBuffer: 1048576,
  });
  assert.equal(parseGoEvents(converted, 'synthetic', expected).nativeSuitePassed, true);
});
const guard = {
  ...raw,
  stdout:
    JSON.stringify({
      type: 'fixture_failure',
      code: 'controller_proof_required',
      sdkStarted: false,
    }) + '\n',
  exit: 78,
  attachExit: 78,
  waitExit: 78,
};
verify('missing-proof-classifier-zero-cases', () =>
  assert.equal(classifyGuard(guard).guardCheckPassed, true),
);
verify('guard-sdk-start-claim-rejected', () =>
  assert.equal(classifyGuard({ ...guard, stdout: '{"sdkStarted":true}' }).status, 'FAIL'),
);
verify('actual-lowercase-docker-absence', () =>
  assert.equal(
    confirmedAbsent(
      { exit: 1, stdout: '[]\n', stderr: 'error: no such object: ' + cid + '\n' },
      cid,
    ),
    true,
  ),
);
verify('docker-daemon-error-not-absence', () =>
  assert.equal(
    confirmedAbsent({ exit: 1, stdout: '[]\n', stderr: 'permission denied' }, cid),
    false,
  ),
);
verify('wrong-cid-not-absence', () =>
  assert.equal(
    confirmedAbsent(
      { exit: 1, stdout: '[]\n', stderr: 'error: no such object: ' + 'b'.repeat(64) },
      cid,
    ),
    false,
  ),
);
verify('actual-inspect-shape-and-receipt', () =>
  assert.equal(inspectProof([validInspect], proofExpected).receipt, receiptLine(proofExpected)),
);
for (const [name, mutate] of [
  [
    'image',
    (value) => {
      value.Image = 'foreign';
    },
  ],
  [
    'user',
    (value) => {
      value.Config.User = '0:0';
    },
  ],
  [
    'network',
    (value) => {
      value.HostConfig.NetworkMode = 'host';
    },
  ],
  [
    'mount-write',
    (value) => {
      value.Mounts[0].RW = true;
    },
  ],
  [
    'extra-mount',
    (value) => {
      value.Mounts.push(value.Mounts[0]);
    },
  ],
  [
    'environment',
    (value) => {
      value.Config.Env.push('SECRET=forbidden');
    },
  ],
  [
    'budget',
    (value) => {
      value.HostConfig.Memory = 1;
    },
  ],
  [
    'already-started',
    (value) => {
      value.State.Running = true;
    },
  ],
])
  verify('preflight-rejects-' + name, () => {
    const value = structuredClone(validInspect);
    mutate(value);
    assert.throws(() => inspectProof([value], proofExpected));
  });
verify('nonce-and-package-receipt-binding', () => {
  assert.notEqual(
    receiptLine(proofExpected),
    receiptLine({ ...proofExpected, nonce: 'f'.repeat(64) }),
  );
  assert.notEqual(receiptLine(proofExpected), receiptLine({ ...proofExpected, key: 'relay' }));
});
verify('valid-finite-admission-shape', () =>
  assert.equal(validateAdmission(admission, 'run'), admission),
);
for (const [name, patch] of [
  ['missing-proof-purpose', { purposes: [] }],
  ['unapproved', { status: 'draft' }],
  ['foreign-tool', { formatterSha256: 'x' }],
  ['zero-cases', { caseCount: 0 }],
  ['extra-harness', { executionInputs: {} }],
])
  verify('admission-rejects-' + name, () =>
    assert.throws(() => validateAdmission({ ...admission, ...patch }, 'run')),
  );
const root = ownRoot();
const sourceAfter = snapshot(executionPaths);
assert.deepEqual(sourceAfter, sourceBefore);
writeFileSync(safePath(root + '/source-after.json'), JSON.stringify(sourceAfter, null, 2) + '\n', {
  flag: 'wx',
});
requireValue(
  results.length > 0 && !results.some((item) => item.status !== 'PASS'),
  'synthetic-check-failure',
);
writeFileSync(
  safePath(root + '/selfcheck.json'),
  JSON.stringify(
    {
      status: 'PASS',
      checks: results,
      executed: results.length,
      failed: 0,
      skipped: 0,
      sdkStarts: 0,
      admissionFileCreated: false,
      sourcePins: snapshot(executionPaths),
      formatterSha256: formatterSha,
      heldActualRuntimeAdmission: admissionPath,
    },
    null,
    2,
  ) + '\n',
  { flag: 'wx', mode: 0o644 },
);
