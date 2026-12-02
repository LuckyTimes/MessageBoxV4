import { createHash } from 'node:crypto';
import { readFileSync, realpathSync } from 'node:fs';

import {
  anchors,
  originalId,
  derivedId,
  image,
  producer,
  derivedRoot,
} from './messagebox-max-evidence-inputs.mjs';

function requireValue(value, code) {
  if (!value) throw new Error(code);
}
function digest(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}
function read(path) {
  requireValue(!path.startsWith('/') && !path.split('/').includes('..'), 'unsafe-input');
  requireValue(realpathSync(path) === '/workspace/' + path, 'symbolic-input');
  return readFileSync(path);
}
function checked(path, sha, state) {
  const bytes = state.reader(path);
  requireValue(Buffer.isBuffer(bytes) && bytes.length <= 16777216, 'input-size');
  requireValue(digest(bytes) === sha, 'input-hash');
  state.pins[path] = sha;
  return bytes;
}
function descriptor(ref, state) {
  requireValue(ref.path.startsWith('prog/'), 'descriptor-root');
  return checked(ref.path.slice(5), ref.sha256, state);
}
function parse(bytes) {
  return JSON.parse(bytes.toString('utf8'));
}
function load(reader = read) {
  const state = { reader, pins: {} },
    data = {};
  for (const path of [
    'docker/verification/messagebox-max-evidence.mjs',
    'docker/verification/messagebox-max-evidence-inputs.mjs',
    'docker/verification/messagebox-native.mk',
  ])
    state.pins[path] = digest(reader(path));
  for (const [key, [path, sha]] of Object.entries(anchors))
    data[key] = parse(checked(path, sha, state));
  for (const ref of data.review.checks)
    if (ref.path.startsWith('prog/.cache/')) descriptor(ref, state);
  for (const ref of data.derived.artifactRefs) descriptor(ref, state);
  for (const [path, sha] of Object.entries(data.derived.frozenInputPinsRelativeToProg))
    checked(path, sha, state);
  for (const [path, sha] of Object.entries(data.plan.hashes))
    if (path.startsWith(producer)) checked(path, sha, state);
  const bundle = parse(descriptor(data.original.bundle, state));
  data.inventory = parse(descriptor(bundle.entrypoint.expectedSuite, state));
  data.bundle = bundle;
  data.raw = parse(descriptor(data.original.stages.run.artifacts[0], state));
  const stdout = '.cache/messagebox-v4/MB4-021/ssh-native-max-1/run/stdout.log';
  requireValue(data.raw.raw.stdout === state.reader(stdout).toString('utf8'), 'raw-stdout');
  data.events = data.raw.raw.stdout
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line));
  const get = (suffix) => {
    const path = derivedRoot + 'runs/max-unknown-avatar-derived-1/' + suffix;
    requireValue(Object.hasOwn(state.pins, path), 'derived-input-unpinned');
    return state.reader(path);
  };
  data.derivedSummary = parse(get('summary.json'));
  data.derivedEvents = get('stdout.log').toString('utf8').trim().split('\n').map(JSON.parse);
  return { data, state };
}
function same(actual, expected, code) {
  requireValue(JSON.stringify(actual) === JSON.stringify(expected), code);
}
function ids(values, expected, code) {
  requireValue(new Set(values).size === values.length, code);
  same([...values].sort(), [...expected].sort(), code);
}
function originalCases(data) {
  const inventory = data.inventory.ids;
  requireValue(inventory.length === 22 && data.inventory.family === 'max', 'inventory');
  ids(data.plan.expected, inventory, 'plan-inventory');
  const finished = data.events.filter((event) => event.type === 'case_finished');
  ids(
    finished.map((event) => event.id),
    inventory,
    'finished-inventory',
  );
  const started = data.events.filter((event) => event.type === 'case_started');
  ids(
    started.map((event) => event.id),
    inventory,
    'started-inventory',
  );
  const collected = data.events.filter((event) => event.type === 'suite_collected');
  requireValue(collected.length === 1, 'collection-count');
  ids(collected[0].ids, inventory, 'collected-inventory');
  same(
    data.raw.cases,
    finished.map(({ id, outcome }) => ({ id, outcome })),
    'raw-case-mapping',
  );
  const failed = finished.filter((event) => event.outcome !== 'pass');
  same(
    failed.map(({ id, outcome }) => ({ id, outcome })),
    [{ id: originalId, outcome: 'fail' }],
    'original-failure-suppressed',
  );
  return finished.filter((event) => event.outcome === 'pass').map((event) => event.id);
}
function originalFailure(data) {
  requireValue(
    data.raw.status === 'FAIL' && data.raw.nativeSuitePassed === false,
    'original-status',
  );
  const summaries = data.events.filter((event) => event.type === 'suite_finished');
  requireValue(summaries.length === 1, 'original-summary-count');
  const expected = {
    testsRun: 22,
    passes: 21,
    failures: 1,
    errors: 0,
    skips: 0,
    expectedFailures: 0,
    unexpectedSuccesses: 0,
    passed: false,
  };
  for (const [key, value] of Object.entries(expected)) {
    requireValue(summaries[0][key] === value, 'original-summary');
    requireValue(data.raw.suiteSummary[key] === value, 'original-result-summary');
  }
  requireValue(data.original.stages.run.status === 'FAIL', 'original-report-status');
  requireValue(data.bundle.image.id === image && data.plan.image === image, 'image-ancestry');
}
function derivedMapping(data) {
  const mapping = data.derived.mapping;
  same(mapping, data.derivedReview.mapping, 'review-mapping');
  requireValue(mapping.originalID === originalId && mapping.derivedID === derivedId, 'ancestry');
  requireValue(!data.inventory.ids.includes(derivedId), 'derived-id-collision');
  requireValue(
    mapping.originalSourcePath === 'prog/' + producer + 'context/source/tests/test_boundaries.py',
    'original-source-ancestry',
  );
  requireValue(
    mapping.originalSourceSha256 ===
      '748c7cd770f85d73b0cbda7f9f4ea5367cd09b0e6f370cbabc0f99bb67783a3b',
    'original-body',
  );
  requireValue(
    mapping.derivedSourcePath === 'prog/' + derivedRoot + 'derived_fixture.py',
    'derived-source-ancestry',
  );
  requireValue(
    mapping.derivedSourceSha256 ===
      'abb52b1eac228dc25ed331c06410fc610854e0a9d09b6bc515bf0659b0a4621e',
    'inherited-body',
  );
}
function derivedOutcome(data) {
  const events = data.derivedEvents;
  requireValue(events.length === 2, 'derived-event-count');
  requireValue(events[0].type === 'original_guard_accepted', 'derived-guard');
  requireValue(events[0].target === derivedId, 'derived-target');
  requireValue(events[0].networkOverride === 'scoped-test-ready-only', 'derived-precondition');
  const result = events[1];
  requireValue(
    result.type === 'diagnostic_result' && result.derivedTestPassed === true,
    'derived-result',
  );
  for (const [key, value] of Object.entries({
    selected: 1,
    executed: 1,
    failed: 0,
    errors: 0,
    skipped: 0,
  }))
    requireValue(result[key] === value, 'derived-count');
  requireValue(result.scope === 'derived-single-scoped-ready-fixture', 'derived-scope');
  same(data.derivedSummary.result, result, 'derived-summary');
  requireValue(
    data.derivedSummary.caseExit === 0 && data.derivedSummary.controllerExit === 0,
    'derived-exit',
  );
  same(data.derivedSummary.inputDrift, [], 'derived-drift');
}
function validate(data) {
  originalFailure(data);
  const retained = originalCases(data);
  derivedMapping(data);
  derivedOutcome(data);
  return {
    status: 'EVIDENCE_ADOPTED',
    original_suite_status: 'FAIL',
    retained_original_pass: retained.length,
    retainedOriginalIds: retained,
    originalFailedId: originalId,
    derived_pass: 1,
    derivedId,
    executedThisInvocation: 0,
    latestTreeSuiteExecuted: false,
    scope: 'historical21-plus-derived1-evidence',
    fullTaskDone: false,
  };
}
function adopt() {
  const { data, state } = load(),
    result = validate(data);
  for (const [path, sha] of Object.entries(state.pins)) checked(path, sha, state);
  return { ...result, inputPins: state.pins, drift: [] };
}
function rejects(name, action, message) {
  try {
    action();
  } catch (error) {
    requireValue(error.message === message, name + '-wrong-rejection');
    return { name, outcome: 'rejected-as-required', reason: message };
  }
  throw new Error(name + '-not-rejected');
}
const mutations = [
  [
    'duplicate-id',
    (copy) => {
      copy.events[2].id = copy.events[4].id;
    },
    'started-inventory',
  ],
  [
    'ancestry',
    (copy) => {
      copy.derived.mapping.originalID = 'wrong';
    },
    'review-mapping',
  ],
  [
    'failure-suppression',
    (copy) => {
      copy.raw.status = 'PASS';
    },
    'original-status',
  ],
  [
    'derived-failure',
    (copy) => {
      copy.derivedEvents[1].derivedTestPassed = false;
    },
    'derived-result',
  ],
];
function selfcheck() {
  const { data } = load(),
    cases = [];
  requireValue(validate(data).status === 'EVIDENCE_ADOPTED', 'positive');
  cases.push({ name: 'historical-evidence-positive', outcome: 'accepted-evidence-only' });
  cases.push(
    rejects(
      'missing-input',
      () =>
        load(() => {
          throw new Error('missing-input');
        }),
      'missing-input',
    ),
  );
  cases.push(rejects('hash-mismatch', () => load(() => Buffer.from('changed')), 'input-hash'));
  for (const [name, mutate, reason] of mutations) {
    const copy = structuredClone(data);
    mutate(copy);
    cases.push(rejects(name, () => validate(copy), reason));
  }
  return {
    status: 'METADATA_SELFCHECK_PASSED',
    cases,
    executedSDKCases: 0,
    executedThisInvocation: 0,
    latestTreeSuiteExecuted: false,
  };
}
try {
  requireValue(process.cwd() === '/workspace', 'workspace-required');
  const mode = process.env.MB4_MAX_EVIDENCE_MODE ?? 'adopt';
  requireValue(['adopt', 'selfcheck'].includes(mode), 'finite-mode');
  process.stdout.write(JSON.stringify(mode === 'adopt' ? adopt() : selfcheck()) + '\n');
} catch (error) {
  process.stdout.write(
    JSON.stringify({
      status: 'EVIDENCE_REFUSED',
      reason: error.message,
      executedThisInvocation: 0,
      latestTreeSuiteExecuted: false,
    }) + '\n',
  );
  process.exitCode = 1;
}
