import { classifyRunner } from './messagebox-canonical.mjs';

function requireValue(value, code) {
  if (!value) throw new Error(code);
}
function inventory(ids, expected) {
  requireValue(Array.isArray(ids) && ids.length === expected.length, 'inventory-count');
  requireValue(new Set(ids).size === ids.length, 'inventory-duplicate');
  requireValue(
    [...ids].sort().every((id, index) => id === [...expected].sort()[index]),
    'inventory-id',
  );
}
export function parseNative(stdout, expected, mode) {
  requireValue(
    expected.length > 0 && new Set(expected).size === expected.length,
    'expected-inventory',
  );
  const lines = stdout.trim().split('\n');
  const state = { guarded: false, collected: false, finished: false, active: null, cases: [] };
  for (const line of lines) {
    const event = JSON.parse(line);
    requireValue(
      event !== null && typeof event === 'object' && !Array.isArray(event),
      'jsonl-object',
    );
    consume(event, state, expected, mode);
  }
  requireValue(state.guarded && state.collected && state.active === null, 'missing-boundary');
  if (mode === 'collect') {
    requireValue(!state.finished && state.cases.length === 0, 'collection-executed-tests');
    return { status: 'COLLECTED', collected: expected.length, executed: 0, failed: 0, skipped: 0 };
  }
  requireValue(state.finished, 'missing-suite-result');
  inventory(
    state.cases.map((item) => item.id),
    expected,
  );
  return {
    collected: expected.length,
    nativeSuitePassed: state.nativeSuitePassed,
    suiteSummary: state.suiteSummary,
    executed: state.cases.length,
    failed: state.cases.filter((item) => item.outcome !== 'pass' && item.outcome !== 'skip').length,
    skipped: state.cases.filter((item) => item.outcome === 'skip').length,
    cases: state.cases,
  };
}
function acceptGuard(event, state, expected, mode) {
  requireValue(!state.guarded && !state.collected, 'duplicate-guard');
  requireValue(event.mode === mode && event.caseCount === expected.length, 'wrong-guard');
  state.guarded = true;
}
function acceptCollection(event, state, expected) {
  requireValue(state.guarded && !state.collected && !state.finished, 'collection-order');
  inventory(event.ids, expected);
  requireValue(event.count === expected.length, 'declared-collection-count');
  state.collected = true;
}
function startCase(event, state, expected, mode) {
  requireValue(
    mode === 'run' && state.collected && !state.finished && state.active === null,
    'case-order',
  );
  requireValue(
    expected.includes(event.id) && !state.cases.some((item) => item.id === event.id),
    'case-id',
  );
  state.active = event.id;
}
function finishCase(event, state) {
  requireValue(state.active === event.id && !state.finished, 'unpaired-case');
  requireValue(
    [
      'pass',
      'fail',
      'error',
      'skip',
      'expected_failure',
      'unexpected_success',
      'subtest_failure',
    ].includes(event.outcome),
    'case-outcome',
  );
  state.cases.push({ id: event.id, outcome: event.outcome });
  state.active = null;
}
const handlers = Object.freeze({
  fixture_guard_accepted: acceptGuard,
  suite_collected: acceptCollection,
  case_started: startCase,
  case_finished: finishCase,
  suite_finished: finish,
});
function consume(event, state, expected, mode) {
  requireValue(Object.hasOwn(handlers, event.type), 'unknown-or-failed-native-event');
  handlers[event.type](event, state, expected, mode);
}
function finish(event, state, expected, mode) {
  requireValue(
    mode === 'run' && state.collected && !state.finished && state.active === null,
    'suite-order',
  );
  requireValue(
    event.testsRun === state.cases.length && event.testsRun === expected.length,
    'suite-count',
  );
  const passes = state.cases.filter((item) => item.outcome === 'pass').length;
  requireValue(event.passes === passes, 'suite-passes');
  requireValue(
    [
      event.failures,
      event.errors,
      event.skips,
      event.expectedFailures,
      event.unexpectedSuccesses,
    ].every((n) => Number.isSafeInteger(n) && n >= 0),
    'suite-count-type',
  );
  const accepted =
    passes === expected.length &&
    [
      event.failures,
      event.errors,
      event.skips,
      event.expectedFailures,
      event.unexpectedSuccesses,
    ].every((n) => n === 0);
  requireValue(event.passed === accepted, 'suite-success-inconsistent');
  state.suiteSummary = {
    testsRun: event.testsRun,
    passes: event.passes,
    failures: event.failures,
    errors: event.errors,
    skips: event.skips,
    expectedFailures: event.expectedFailures,
    unexpectedSuccesses: event.unexpectedSuccesses,
    passed: event.passed,
  };
  state.nativeSuitePassed = accepted;
  state.finished = true;
}
function lifecycleFailure(raw) {
  return [
    raw.attachExit !== 0,
    raw.controllerExit !== 0,
    raw.waitExit !== raw.exit,
    raw.waitCommandExit !== 0,
    raw.cleanupExit !== 0,
    raw.oomKilled,
    raw.setupError,
  ].some(Boolean);
}
function malformedResult(raw, parsed, mode) {
  return Boolean(
    parsed.malformed ||
    raw.overflow ||
    raw.drift.length > 0 ||
    (mode === 'run' && parsed.nativeSuitePassed !== true),
  );
}
function collectionResult(raw, parsed, malformed, lifecycle) {
  const valid = [
    !malformed,
    !lifecycle,
    !raw.timedOut,
    !raw.signal,
    raw.exit === 0,
    !/EXPECTED[ _-]+RED/i.test(raw.stdout + raw.stderr),
  ].every(Boolean);
  return { ...parsed, status: valid ? 'COLLECTED' : 'FAIL', productStatus: 'NOT_RUN', valid };
}
export function classifyNative(raw, expected, mode) {
  let parsed;
  try {
    parsed = parseNative(raw.stdout, expected, mode);
  } catch {
    parsed = { malformed: true };
  }
  const teardownError = lifecycleFailure(raw),
    malformed = malformedResult(raw, parsed, mode);
  if (mode === 'collect') return collectionResult(raw, parsed, malformed, teardownError);
  return {
    ...parsed,
    ...classifyRunner({ ...raw, ...parsed, teardownError, malformed }),
    productScope: 'frozen95-selected-TG-tests-only',
  };
}
export function classifyMissingProof(raw) {
  let events;
  try {
    events = raw.stdout
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line));
  } catch {
    return { status: 'FAIL', guardCheckPassed: false, productStatus: 'NOT_RUN' };
  }
  const event = events[0];
  const validEvent = event !== null && typeof event === 'object';
  const passed = [
    raw.exit === 2,
    [0, 2].includes(raw.attachExit),
    raw.waitExit === 2,
    raw.waitCommandExit === 0,
    raw.controllerExit === 0,
    raw.cleanupExit === 0,
    !raw.timedOut,
    !raw.oomKilled,
    !raw.overflow,
    !raw.signal,
    !raw.setupError,
    raw.drift.length === 0,
    events.length === 1,
    validEvent,
    event?.type === 'fixture_failure',
    event?.code === 'missing_or_symbolic_fixture_input',
    event?.providerRuntimeAccepted === false,
  ].every(Boolean);
  return {
    status: passed ? 'GUARD_REJECTED_AS_EXPECTED' : 'FAIL',
    guardCheckPassed: passed,
    productStatus: 'NOT_RUN',
    executed: 0,
  };
}
