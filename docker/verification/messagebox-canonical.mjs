import assert from 'node:assert/strict';

const seedPattern = /^MB4-D10-1$/;
export function guardSynthetic(input) {
  if (input.root !== '/workspace') throw new Error('Unapproved workspace');
  if (!seedPattern.test(input.seed ?? '')) throw new Error('Unapproved seed');
  if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/.test(input.run ?? ''))
    throw new Error('Unsafe run identity');
  if (input.family === 'unit') {
    if (input.url || input.store) throw new Error('Unit runner cannot admit target URL/store');
    return true;
  }
  if (input.family !== 'differential') throw new Error('Unknown synthetic family');
  if (!['http://web:8080', 'http://web-dev:5173'].includes(input.url))
    throw new Error('Unapproved synthetic URL');
  if (
    input.store !== 'memory:' + input.run + ':' + input.version ||
    !['v3', 'v4'].includes(input.version)
  )
    throw new Error('Unapproved isolated store');
  return true;
}

// Only these top-level observation fields are nondeterministic. Nested IDs,
// event times, ACL decisions, data effects and provider requests remain exact.
export const normalizedObservationFields = Object.freeze(['observationId', 'observedAt']);
function ordered(value) {
  if (Array.isArray(value)) return value.map(ordered);
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((key) => [key, ordered(value[key])]),
    );
  return value;
}
export function canonicalOutcome(outcome) {
  if (
    !outcome ||
    !['input', 'outcome', 'acl', 'dataEffects', 'providerRequests'].every((key) =>
      Object.hasOwn(outcome, key),
    )
  )
    throw new Error('Incomplete canonical outcome');
  return ordered(
    Object.fromEntries(
      Object.entries(outcome).filter(([key]) => !normalizedObservationFields.includes(key)),
    ),
  );
}
export function compareOutcomes(v3, v4) {
  const left = canonicalOutcome(v3),
    right = canonicalOutcome(v4);
  const differences = [...new Set([...Object.keys(left), ...Object.keys(right)])].filter(
    (key) => JSON.stringify(left[key]) !== JSON.stringify(right[key]),
  );
  return { status: differences.length ? 'FAIL' : 'PASS', differences, v3: left, v4: right };
}
export function classifyRunner(result) {
  if (result.missingTool) return { status: 'blocked_external', reason: 'missing runner/tool' };
  if (result.signal || result.timedOut) return { status: 'FAIL', reason: 'signal/timeout' };
  if (result.setupError || result.teardownError)
    return { status: 'FAIL', reason: 'fixture lifecycle' };
  if (
    /EXPECTED[ _-]+RED/i.test(result.stdout ?? '') ||
    /EXPECTED[ _-]+RED/i.test(result.stderr ?? '')
  )
    return { status: 'FAIL', reason: 'expected-red uncovered behavior' };
  if (
    result.exit !== 0 ||
    result.malformed ||
    !Number.isSafeInteger(result.executed) ||
    result.executed <= 0 ||
    result.skipped !== 0 ||
    result.failed !== 0
  )
    return { status: 'FAIL', reason: 'invalid/incomplete execution' };
  return { status: 'PASS', reason: '' };
}

export function canonicalSelfcheck() {
  const input = { command: 'read', actor: 'owner-A', resource: 'dialog-A', seed: 'MB4-D10-1' };
  const base = {
    input,
    outcome: 'allowed',
    acl: { allowed: true },
    dataEffects: [{ id: 'logical-read', count: 1 }],
    providerRequests: [],
    observationId: 'random-v3',
    observedAt: '2026-01-01T00:00:00Z',
  };
  const right = { ...base, observationId: 'random-v4', observedAt: '2026-01-02T00:00:00Z' };
  const stores = new Map([
    ['v3', new Map([['scenario', structuredClone(base)]])],
    ['v4', new Map([['scenario', structuredClone(right)]])],
  ]);
  const equal = compareOutcomes(stores.get('v3').get('scenario'), stores.get('v4').get('scenario'));
  stores.get('v3').get('scenario').dataEffects[0].count = 99;
  assert.equal(stores.get('v4').get('scenario').dataEffects[0].count, 1);
  stores.get('v3').set('scenario', structuredClone(base));
  assert.deepEqual(
    compareOutcomes(stores.get('v3').get('scenario'), stores.get('v4').get('scenario')),
    equal,
  );
  assert.equal(equal.status, 'PASS');
  const mutations = {
    acl: { allowed: false },
    dataEffects: [],
    providerRequests: [{ operation: 'send' }],
    input: { ...input, actor: 'owner-B' },
    outcome: 'denied',
    unexpected: true,
  };
  const diffs = Object.entries(mutations).map(([key, value]) => {
    const result = compareOutcomes(base, { ...right, [key]: value });
    assert.equal(result.status, 'FAIL');
    return result;
  });
  assert.throws(() => compareOutcomes({}, base), /Incomplete/);
  const good = { exit: 0, executed: 1, skipped: 0, failed: 0 };
  assert.equal(classifyRunner(good).status, 'PASS');
  const faults = [
    { stdout: 'EXPECTED RED: MessageReads missing' },
    { stderr: 'EXPECTED RED' },
    { exit: 1 },
    { signal: 'SIGTERM' },
    { timedOut: true },
    { malformed: true },
    { executed: 0 },
    { skipped: 1 },
    { failed: 1 },
    { missingTool: true },
    { setupError: true },
    { teardownError: true },
  ];
  for (const fault of faults) assert.notEqual(classifyRunner({ ...good, ...fault }).status, 'PASS');
  const safe = {
    root: '/workspace',
    seed: 'MB4-D10-1',
    run: 'canonical-1',
    family: 'differential',
    url: 'http://web:8080',
    version: 'v3',
    store: 'memory:canonical-1:v3',
  };
  assert.equal(guardSynthetic(safe), true);
  assert.equal(guardSynthetic({ ...safe, version: 'v4', store: 'memory:canonical-1:v4' }), true);
  const unsafe = [
    { seed: '' },
    { seed: 'production' },
    { root: '/foreign' },
    { run: '../escape' },
    { url: '' },
    { url: 'http://192.168.56.102' },
    { url: 'https://production.example' },
    { url: 'http://web:8080@evil.example' },
    { store: 'postgres://production' },
    { store: 'memory:other:v3' },
    { version: 'v5' },
  ];
  let ioAttempts = 0;
  for (const delta of unsafe)
    assert.throws(() => {
      guardSynthetic({ ...safe, ...delta });
      ioAttempts += 1;
    });
  assert.equal(ioAttempts, 0);
  return {
    status: 'PASS',
    equal,
    intentionalDifferences: diffs,
    rejectedFaults: faults.length,
    rejectedUnsafeInputs: unsafe.length,
    ioAttempts,
    isolatedStores: [safe.store, 'memory:canonical-1:v4'],
    normalization: normalizedObservationFields,
    scope: 'synthetic comparator; no V3/V4 product execution',
  };
}
