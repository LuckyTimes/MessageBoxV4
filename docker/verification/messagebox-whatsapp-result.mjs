import { requireValue } from './messagebox-whatsapp-admission.mjs';

const actions = [
  'start',
  'run',
  'pause',
  'cont',
  'pass',
  'fail',
  'output',
  'skip',
  'attr',
  'artifacts',
];
const fields = [
  'Time',
  'Action',
  'Package',
  'Test',
  'Elapsed',
  'Output',
  'FailedBuild',
  'Key',
  'Value',
  'Path',
];
function eventValue(line, packageName) {
  const event = JSON.parse(line);
  requireValue(
    event !== null && typeof event === 'object' && !Array.isArray(event),
    'event-object',
  );
  requireValue(
    Object.keys(event).every((key) => fields.includes(key)),
    'unknown-event-field',
  );
  requireValue(
    event.Package === packageName && actions.includes(event.Action),
    'event-package-action',
  );
  requireValue(
    typeof event.Time === 'string' && Number.isFinite(Date.parse(event.Time)),
    'event-time',
  );
  optionalFields(event);
  requireValue(event.FailedBuild === undefined, 'failed-build');
  return event;
}
function optionalFields(event) {
  requireValue(
    event.Test === undefined || (typeof event.Test === 'string' && event.Test.length > 0),
    'event-test',
  );
  requireValue(
    event.Elapsed === undefined ||
      (typeof event.Elapsed === 'number' && Number.isFinite(event.Elapsed) && event.Elapsed >= 0),
    'event-elapsed',
  );
}

function testRecord(event, state, expected) {
  const id = event.Test,
    root = id.split('/')[0];
  requireValue(expected.includes(root), 'unselected-test');
  if (id !== root)
    requireValue(state.tests.get(root)?.outcome === null, 'child-without-live-parent');
  const previous = state.tests.get(id);
  if (event.Action === 'run') {
    requireValue(previous === undefined, 'duplicate-run');
    state.tests.set(id, { id, parent: root, outcome: null, paused: false });
    return;
  }
  requireValue(previous !== undefined && previous.outcome === null, 'event-without-live-test');
  if (event.Action === 'pause' || event.Action === 'cont') {
    const paused = event.Action === 'pause';
    requireValue(previous.paused !== paused, 'pause-order');
    previous.paused = paused;
    return;
  }
  requireValue(
    ['pass', 'fail', 'skip'].includes(event.Action) && !previous.paused,
    'invalid-terminal',
  );
  previous.outcome = event.Action;
}
function consume(event, state, expected) {
  requireValue(!state.finished, 'event-after-package-end');
  if (event.Action === 'start') {
    requireValue(!state.started && event.Test === undefined, 'duplicate-package-start');
    state.started = true;
    return;
  }
  requireValue(state.started, 'missing-package-start');
  if (event.Action === 'output') {
    requireValue(typeof event.Output === 'string', 'event-output');
    if (event.Test !== undefined) requireValue(state.tests.has(event.Test), 'output-unknown-test');
    return;
  }
  if (event.Action === 'attr' || event.Action === 'artifacts') {
    metadataEvent(event, state);
    return;
  }
  if (event.Test === undefined) {
    requireValue(['pass', 'fail', 'skip'].includes(event.Action), 'package-terminal');
    state.finished = true;
    state.packageOutcome = event.Action;
    return;
  }
  testRecord(event, state, expected);
}
function metadataEvent(event, state) {
  requireValue(
    typeof event.Test === 'string' && state.tests.get(event.Test)?.outcome === null,
    'metadata-unknown-test',
  );
  requireValue(
    event.Action === 'attr'
      ? typeof event.Key === 'string' && typeof event.Value === 'string'
      : typeof event.Path === 'string',
    'metadata-shape',
  );
}

export function parseGoEvents(stdout, packageName, expected) {
  requireValue(
    expected.length > 0 && new Set(expected).size === expected.length,
    'expected-inventory',
  );
  requireValue(
    typeof stdout === 'string' && stdout.endsWith('\n') && stdout.trim().length > 0,
    'truncated-or-empty-output',
  );
  const state = { started: false, finished: false, packageOutcome: null, tests: new Map() };
  const lines = stdout.slice(0, -1).split('\n');
  for (const line of lines) consume(eventValue(line, packageName), state, expected);
  requireValue(state.started && state.finished, 'missing-package-boundary');
  const cases = [...state.tests.values()],
    parents = cases.filter((item) => item.id === item.parent);
  requireValue(
    parents.length === expected.length &&
      expected.every((id) => parents.some((item) => item.id === id)),
    'missing-selected-test',
  );
  requireValue(
    cases.every((item) => item.outcome !== null && !item.paused),
    'unfinished-test',
  );
  const success = state.packageOutcome === 'pass' && cases.every((item) => item.outcome === 'pass');
  return {
    nativeSuitePassed: success,
    selected: expected.length,
    executed: parents.length,
    passed: parents.filter((item) => item.outcome === 'pass').length,
    failed: parents.filter((item) => item.outcome === 'fail').length,
    skipped: cases.filter((item) => item.outcome === 'skip').length,
    children: cases.filter((item) => item.id !== item.parent),
    cases: parents,
    packageOutcome: state.packageOutcome,
    eventCount: lines.length,
  };
}
export function lifecycleValid(raw) {
  return [
    raw.exit === 0,
    raw.attachExit === 0,
    raw.waitExit === 0,
    raw.waitCommandExit === 0,
    raw.controllerExit === 0,
    raw.cleanupExit === 0,
    raw.absenceConfirmed === true,
    !raw.timedOut,
    !raw.oomKilled,
    !raw.setupError,
    !raw.overflow,
    !raw.signal,
    raw.drift.length === 0,
    raw.stderr === '',
    !/EXPECTED[ _-]+RED/i.test(raw.stdout + raw.stderr),
  ].every(Boolean);
}

export function classifyGo(raw, packageName, expected) {
  let parsed;
  try {
    parsed = parseGoEvents(raw.stdout, packageName, expected);
  } catch (error) {
    return { status: 'FAIL', malformed: true, reason: error.message, executed: null };
  }
  return { ...parsed, status: parsed.nativeSuitePassed && lifecycleValid(raw) ? 'PASS' : 'FAIL' };
}
export function classifyGuard(raw) {
  let event;
  try {
    event = JSON.parse(raw.stdout);
  } catch {
    return { status: 'FAIL', executed: 0 };
  }
  const boundary = { ...raw, exit: 0, attachExit: 0, waitExit: 0 };
  const accepted = [
    lifecycleValid(boundary),
    raw.exit === 78,
    [0, 78].includes(raw.attachExit),
    raw.waitExit === 78,
    event?.type === 'fixture_failure',
    event?.code === 'controller_proof_required',
    event?.sdkStarted === false,
    Object.keys(event ?? {}).length === 3,
  ].every(Boolean);
  return {
    status: accepted ? 'GUARD_REJECTED_AS_EXPECTED' : 'FAIL',
    guardCheckPassed: accepted,
    executed: 0,
    productStatus: 'NOT_RUN',
  };
}
