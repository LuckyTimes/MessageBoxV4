import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import {
  ownRoot,
  pins,
  selectProfile,
  normalizeBundle,
  admitProfile,
} from './messagebox-native-admission.mjs';
import { inspectProof } from './messagebox-native-inspection.mjs';
import { classifyNative, classifyMissingProof } from './messagebox-native-result.mjs';

const expected = ['synthetic.Test.one'];
const events = [
  { type: 'fixture_guard_accepted', mode: 'run', caseCount: 1 },
  { type: 'suite_collected', ids: expected, count: 1 },
  { type: 'case_started', id: expected[0] },
  { type: 'case_finished', id: expected[0], outcome: 'pass' },
  {
    type: 'suite_finished',
    testsRun: 1,
    passes: 1,
    failures: 0,
    errors: 0,
    skips: 0,
    expectedFailures: 0,
    unexpectedSuccesses: 0,
    passed: true,
  },
];
const output = (items) => items.map((item) => JSON.stringify(item)).join('\n') + '\n';
const raw = {
  stdout: output(events),
  stderr: '',
  exit: 0,
  attachExit: 0,
  controllerExit: 0,
  waitExit: 0,
  waitCommandExit: 0,
  cleanupExit: 0,
  timedOut: false,
  signal: null,
  oomKilled: false,
  overflow: false,
  drift: [],
};
const results = [];
for (const family of ['telegram', 'max']) {
  const selected = selectProfile(family);
  assert.equal(selected.caseCount, family === 'max' ? 22 : 95);
  assert.equal(selected.family, family);
  results.push({ name: 'closed-profile-' + family, status: 'PASS' });
}
for (const family of [undefined, '', 'wa', 'MAX', '../max', '__proto__']) {
  assert.throws(() => selectProfile(family));
  results.push({ name: 'profile-rejects-' + String(family), status: 'REJECTED' });
}
const foreign = pins.family === 'max' ? 'telegram' : 'max';
assert.throws(() => normalizeBundle({ schema: selectProfile(foreign).bundleSchema }));
assert.throws(() => admitProfile({ family: foreign }, {}));
results.push({ name: 'cross-family-descriptors-rejected', status: 'REJECTED' });
function verify(name, value, status = 'FAIL') {
  const result = classifyNative(value, expected, 'run');
  assert.equal(result.status, status, name);
  results.push({ name, result });
}
verify('valid-synthetic-stream', raw, 'PASS');
for (const [name, changes] of [
  ['container-nonzero', { exit: 7, waitExit: 7 }],
  ['attach-error', { attachExit: 1 }],
  ['wait-inconsistent', { waitExit: 8 }],
  ['wait-controller-error', { waitCommandExit: 124 }],
  ['cleanup-error', { cleanupExit: 1 }],
  ['timeout', { timedOut: true }],
  ['signal', { signal: 'SIGTERM' }],
  ['oom', { oomKilled: true }],
  ['output-overflow', { overflow: true }],
  ['source-drift', { drift: ['synthetic-input'] }],
  ['malformed-jsonl', { stdout: 'not JSON' }],
  ['expected-red', { stderr: 'EXPECTED RED' }],
])
  verify(name, { ...raw, ...changes });
function changed(index, patch) {
  return events.map((item, i) => (i === index ? { ...item, ...patch } : item));
}
for (const [name, data] of [
  ['wrong-guard-mode', changed(0, { mode: 'collect' })],
  ['wrong-inventory', changed(1, { ids: ['unknown.Test.case'] })],
  ['duplicate-inventory', changed(1, { ids: [...expected, ...expected] })],
  ['unknown-case', changed(2, { id: 'foreign.Test.case' })],
  ['unpaired-case', changed(3, { id: 'foreign.Test.case' })],
  ['skip', changed(3, { outcome: 'skip' })],
  ['expected-failure', changed(3, { outcome: 'expected_failure' })],
  ['wrong-suite-count', changed(4, { testsRun: 0 })],
  ['suite-error-with-passed-cases', changed(4, { errors: 1, passed: false })],
  ['unknown-event', [...events, { type: 'unexpected' }]],
  ['duplicate-case', [...events.slice(0, 4), ...events.slice(2)]],
  ['zero-execution', events.slice(0, 2)],
])
  verify(name, { ...raw, stdout: output(data) });
const collection = output([{ ...events[0], mode: 'collect' }, events[1]]);
const collected = classifyNative({ ...raw, stdout: collection }, expected, 'collect');
assert.equal(collected.status, 'COLLECTED');
assert.equal(collected.executed, 0);
assert.equal(collected.productStatus, 'NOT_RUN');
results.push({ name: 'collection-is-not-execution', result: collected });
const rejected = classifyMissingProof({
  ...raw,
  stdout: output([
    {
      type: 'fixture_failure',
      code: 'missing_or_symbolic_fixture_input',
      providerRuntimeAccepted: false,
    },
  ]),
  exit: 2,
  waitExit: 2,
});
assert.equal(rejected.guardCheckPassed, true);
assert.equal(rejected.executed, 0);
results.push({ name: 'synthetic-missing-proof-outcome', result: rejected });
const imported = classifyMissingProof({
  ...raw,
  stdout: output([
    {
      type: 'fixture_failure',
      code: 'missing_or_symbolic_fixture_input',
      providerRuntimeAccepted: true,
    },
  ]),
  exit: 2,
  waitExit: 2,
});
assert.equal(imported.guardCheckPassed, false);
results.push({ name: 'missing-proof-cannot-accept-provider-runtime', result: imported });

const inspection = [
  {
    Id: 'a'.repeat(64),
    Image: pins.image,
    State: { Running: false, Status: 'created' },
    Config: {
      Image: pins.image,
      Entrypoint: ['python', '-I', '/fixture/fixture.py'],
      Cmd: ['collect'],
      User: '10001:10001',
      WorkingDir: '/fixture',
      Labels: {
        'messagebox.task': 'MB4-021',
        'messagebox.run': 'synthetic',
        'messagebox.stage': 'collect',
      },
      Env: [
        'HOME=/scratch',
        'TMPDIR=/scratch',
        'CONNECTOR_TUNNEL_STATUS_FILE=/fixture/deny-status.json',
        'HTTP_PROXY=',
        'HTTPS_PROXY=',
        'ALL_PROXY=',
        'http_proxy=',
        'https_proxy=',
        'all_proxy=',
      ],
    },
    HostConfig: {
      Init: true,
      NetworkMode: 'none',
      ReadonlyRootfs: true,
      Privileged: false,
      CapAdd: null,
      CapDrop: ['ALL'],
      SecurityOpt: ['no-new-privileges=true'],
      Memory: 1073741824,
      NanoCpus: 2000000000,
      PidsLimit: 128,
      LogConfig: { Type: 'json-file', Config: { 'max-size': '8m', 'max-file': '1' } },
      Tmpfs: { '/scratch': 'rw,noexec,nosuid,size=256m,uid=10001,gid=10001,mode=0700' },
    },
    Mounts: [
      { Type: 'bind', Source: '/synthetic/readonly', Destination: '/run/fixture', RW: false },
    ],
  },
];
const options = {
  containerId: 'a'.repeat(64),
  stage: 'collect',
  run: 'synthetic',
  imageEnv: [],
  physicalRoot: '/synthetic/readonly',
};
assert.equal(inspectProof(inspection, options).imageId, pins.image);
for (const [name, mutate] of [
  [
    'network',
    (item) => {
      item.HostConfig.NetworkMode = 'host';
    },
  ],
  [
    'writable-root',
    (item) => {
      item.HostConfig.ReadonlyRootfs = false;
    },
  ],
  [
    'wrong-image',
    (item) => {
      item.Image = 'sha256:' + '0'.repeat(64);
    },
  ],
  [
    'writable-bind',
    (item) => {
      item.Mounts[0].RW = true;
    },
  ],
  [
    'extra-mount',
    (item) => {
      item.Mounts.push({ ...item.Mounts[0] });
    },
  ],
  [
    'unknown-env',
    (item) => {
      item.Config.Env.push('UNKNOWN=unapproved');
    },
  ],
  [
    'privileged',
    (item) => {
      item.HostConfig.Privileged = true;
    },
  ],
  [
    'wrong-command',
    (item) => {
      item.Config.Cmd = ['probe'];
    },
  ],
]) {
  const copy = structuredClone(inspection);
  mutate(copy[0]);
  assert.throws(() => inspectProof(copy, options), name);
  results.push({ name: 'inspect-rejects-' + name, status: 'REJECTED' });
}
const root = ownRoot();
mkdirSync(root);
const report = {
  status: 'PASS',
  scope: 'synthetic-native-parser-inspect-checks-only',
  actualNativeCases: 0,
  actualNativeContainers: 0,
  results,
  node: process.version,
};
writeFileSync(root + '/native-selfcheck.json', JSON.stringify(report, null, 2) + '\n');
process.stdout.write(
  JSON.stringify({ status: report.status, checks: results.length, actualNativeCases: 0 }) + '\n',
);
