import { sourceSnapshot, provenanceSelfcheck } from './messagebox-provenance.mjs';
import { canonicalSelfcheck, classifyRunner, guardSynthetic } from './messagebox-canonical.mjs';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { resolve, relative, sep } from 'node:path';
import { spawnSync } from 'node:child_process';

function assess(input) {
  return (
    !input.selectionError &&
    input.child.status === 0 &&
    !input.child.signal &&
    input.report.success === true &&
    input.validFiles &&
    input.selected.length > 0 &&
    input.assertions.length === input.selected.length &&
    input.passed === input.selected.length &&
    new Set(input.names).size === input.names.length &&
    input.failed === 0 &&
    input.skipped === 0
  );
}

if (process.argv[2] === 'selfcheck') {
  const good = {
    selectionError: '',
    child: { status: 0, signal: null },
    report: { success: true },
    validFiles: true,
    selected: [1],
    assertions: [1],
    passed: 1,
    failed: 0,
    skipped: 0,
    names: ['case'],
  };
  const negatives = [
    { selected: [] },
    { assertions: [] },
    { child: { status: 2, signal: null } },
    { child: { status: null, signal: 'SIGTERM' } },
    { report: { success: false } },
    { validFiles: false },
    { passed: 0, failed: 1 },
    { passed: 0, skipped: 1 },
    { names: ['duplicate', 'duplicate'] },
    { selectionError: 'Malformed JSON' },
  ];
  if (!assess(good) || negatives.some((delta) => assess({ ...good, ...delta })))
    throw new Error('Normalizer selfcheck failed');
  process.stdout.write(
    JSON.stringify({
      status: 'PASS',
      positive: 1,
      rejected: negatives.length,
      canonical: canonicalSelfcheck(),
      provenance: provenanceSelfcheck(),
    }) + '\n',
  );
  process.exit(0);
}

const root = realpathSync(process.cwd());
const task = process.env.TASK_ID;
const run = process.env.RUN_ID;
const seed = process.env.SEED;
const file = process.env.F;
const mode = process.argv[2];
const fail = (reason) => {
  process.stderr.write(reason + '\n');
  process.exit(1);
};
if (mode !== 'unit') fail('blocked_tooling: runner not implemented');
if (!/^MB4-\d{3}$/.test(task ?? '') || !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/.test(run ?? ''))
  fail('Invalid task/run identity');
try {
  guardSynthetic({
    root,
    seed,
    run,
    family: 'unit',
    url: process.env.MESSAGEBOX_TARGET_URL,
    store: process.env.MESSAGEBOX_TARGET_STORE,
  });
} catch (error) {
  fail(error.message);
}
const isStandardSpec =
  /^(apps\/(api|web)\/(src|test\/(fixtures|integration))|packages\/contracts\/src\/messagebox)\/[a-zA-Z0-9_./-]+\.spec\.(ts|tsx)$/.test(
    file ?? '',
  );
const isDeferredAcceptanceSpec = [
  'apps/api/test/acceptance/nfr-acceptance.spec.ts',
  'apps/api/test/acceptance/migration-rehearsal.spec.ts',
  'apps/api/test/acceptance/rollback-rehearsal.spec.ts',
  'apps/api/test/acceptance/security-review.spec.ts',
  'apps/api/test/acceptance/final-parity.spec.ts',
].includes(file);
const isAcceptanceSpec =
  isDeferredAcceptanceSpec ||
  file === 'apps/api/test/acceptance/tenant-isolation.spec.ts' ||
  file === 'apps/api/test/acceptance/domain-regressions.spec.ts' ||
  file === 'apps/api/test/acceptance/advanced-regressions.spec.ts' ||
  file === 'apps/api/test/acceptance/integration-acceptance.spec.ts';
const isControllerSpec = file === 'docker/providers/runtime-controller.spec.ts';
if ((!isStandardSpec && !isAcceptanceSpec && !isControllerSpec) || file.split('/').includes('..'))
  fail('Exact existing spec required');
const spec = resolve(root, file);
if (
  relative(root, spec) !== file ||
  !existsSync(spec) ||
  realpathSync(spec) !== spec ||
  !statSync(spec).isFile()
)
  fail('Exact existing regular spec without symlinks required');
// The default tools service uses host networking. Collection already imports the spec.
if (
  isDeferredAcceptanceSpec &&
  Object.values(networkInterfaces())
    .flat()
    .some((ip) => !ip.internal)
)
  fail('Deferred acceptance requires a loopback-only synthetic fixture');
const project = file.startsWith('apps/api/')
  ? 'api'
  : file.startsWith('apps/web/')
    ? 'web'
    : isControllerSpec
      ? 'provider-controller'
      : 'contracts';
const destination = resolve(
  root,
  '.cache/messagebox-v4',
  task,
  ...(task === 'MB4-059' ? ['orca-continuation'] : []),
  run,
);
let ancestor = resolve(root, '.cache');
while (ancestor !== destination) {
  if (existsSync(ancestor) && realpathSync(ancestor) !== ancestor) fail('Symlinked artifact root');
  const rest = relative(ancestor, destination).split(sep);
  if (!rest[0] || rest[0] === '..') fail('Unsafe artifact path');
  ancestor = resolve(ancestor, rest[0]);
}
if (existsSync(destination)) fail('Run already exists; choose a fresh RUN_ID');
mkdirSync(destination, { recursive: true });
for (const path of ['tmp', 'home', 'cache']) mkdirSync(resolve(destination, path));
const write = (name, value) =>
  writeFileSync(resolve(destination, name), JSON.stringify(value, null, 2) + '\n');
const hash = (path) => createHash('sha256').update(readFileSync(path)).digest('hex');
const env = {
  ...process.env,
  TMPDIR: resolve(destination, 'tmp'),
  HOME: resolve(destination, 'home'),
  XDG_CACHE_HOME: resolve(destination, 'cache'),
};
delete env.NODE_OPTIONS;
delete env.DATABASE_URL;
const cli = resolve(root, 'node_modules/vitest/vitest.mjs');
const common = [
  '--project',
  project,
  '--maxWorkers=1',
  '--passWithNoTests=false',
  '--allowOnly=false',
];
const runChild = (args) =>
  spawnSync(process.execPath, [cli, ...args], {
    cwd: root,
    env,
    encoding: 'utf8',
    timeout: 120000,
    maxBuffer: 8 * 1024 * 1024,
  });
const configPaths = ['vitest.config.ts', 'pnpm-lock.yaml', 'package.json'];
configPaths.push('pnpm-workspace.yaml', 'Makefile');
const entries = [file, 'docker/verification/messagebox-result.mjs'];
if (isControllerSpec) {
  configPaths.push(
    'tsconfig.json',
    'tsconfig.base.json',
    'docker/verification/messagebox-runners.sh',
  );
  entries.push(
    'docker/providers/runtime-controller.sh',
    'docker/providers/telegram.Dockerfile',
    'docker/providers/telegram-relay/Dockerfile',
    'docker/providers/telegram-relay/NOTICE.md',
    'docker/providers/telegram-relay/relay.py',
    'docker/providers/telegram-relay/entrypoint.py',
    'docker/providers/telegram-relay/targets.mk',
    'docker/providers/telegram-relay/check-listener.py',
    'docker/providers/max.Dockerfile',
    'docker/providers/whatsapp.Dockerfile',
    'docker/providers/THIRD_PARTY_NOTICES.md',
    'docker/providers/runtime-compose.yaml',
    'docker/providers/network-profile.yaml',
    'docker/providers/network-readiness.sh',
    'compose.yaml',
  );
} else {
  const workspace = project === 'contracts' ? 'packages/contracts' : 'apps/' + project;
  if (project !== 'contracts') configPaths.push(workspace + '/vitest.config.ts');
  configPaths.push(workspace + '/package.json', workspace + '/tsconfig.json');
  if (existsSync(resolve(root, workspace, 'tsconfig.test.json')))
    configPaths.push(workspace + '/tsconfig.test.json');
}
const configHashes = Object.fromEntries(
  configPaths.map((path) => [path, hash(resolve(root, path))]),
);
const provenance = sourceSnapshot(root, entries);
const sourceHashes = provenance.hashes;
const manifest = {
  schemaVersion: 'messagebox-verification-v1',
  taskId: task,
  runId: run,
  seed,
  project,
  file,
  specSha256: hash(spec),
  configHashes,
  sourceHashes,
  provenance,
  vitest: JSON.parse(readFileSync(resolve(root, 'node_modules/vitest/package.json'), 'utf8'))
    .version,
  node: process.version,
  cwd: root,
  startedAt: new Date().toISOString(),
  argv: ['run', file, ...common],
};
write('run-manifest.json', manifest);
const selection = runChild(['list', file, ...common, '--json', '--staticParse=false']);
writeFileSync(resolve(destination, 'selection.stdout.log'), selection.stdout ?? '');
writeFileSync(resolve(destination, 'selection.stderr.log'), selection.stderr ?? '');
let selected = [];
let selectionError = '';
try {
  const inventory = JSON.parse(selection.stdout);
  if (
    !Array.isArray(inventory) ||
    !inventory.length ||
    selection.status !== 0 ||
    selection.signal ||
    selection.error
  )
    throw new Error('empty/failed inventory');
  selected = inventory;
} catch {
  selectionError = 'Invalid or empty case inventory';
}
const isName = (value) => typeof value === 'string' && value.trim().length > 0;
const exactCases = isAcceptanceSpec || isControllerSpec;
const expected = new Set(selected.map((item) => item?.name));
if (exactCases && !selectionError) {
  const valid = selected.every(
    (item) => item?.file === spec && item.projectName === project && isName(item.name),
  );
  if (!valid || expected.size !== selected.length)
    selectionError = 'Unexpected file, project, missing or duplicate case name';
}
write('selection.json', {
  cases: selected,
  exit: selection.status,
  signal: selection.signal,
  error: selectionError,
});
let child = { status: null, signal: null, stdout: '', stderr: '' };
let report = {};
if (!selectionError) {
  child = runChild([
    'run',
    file,
    ...common,
    '--reporter=json',
    '--outputFile=' + resolve(destination, 'results.json'),
  ]);
  try {
    report = JSON.parse(readFileSync(resolve(destination, 'results.json'), 'utf8'));
  } catch {
    selectionError = 'Missing or malformed result';
  }
}
writeFileSync(resolve(destination, 'stdout.log'), child.stdout ?? '');
writeFileSync(resolve(destination, 'stderr.log'), child.stderr ?? '');
const suites = Array.isArray(report?.testResults) ? report.testResults : [];
const assertions = suites.flatMap((suite) =>
  Array.isArray(suite?.assertionResults) ? suite.assertionResults : [],
);
const passed = assertions.filter((test) => test?.status === 'passed').length;
const failed = assertions.filter((test) => test?.status === 'failed').length;
const skipped = assertions.length - passed - failed;
const names = assertions.map((test) => test?.fullName);
const validFiles = suites.length === 1 && suites[0]?.name === spec;
if (exactCases && !selectionError) {
  const exact = assertions.every((item) => {
    if (!Array.isArray(item?.ancestorTitles)) return false;
    const parts = [...item.ancestorTitles, item.title];
    // Vitest list separates ancestors with " > ", the JSON reporter uses spaces.
    return (
      parts.every(isName) &&
      item.fullName === parts.join(' ') &&
      expected.delete(parts.join(' > '))
    );
  });
  if (!validFiles || !exact || expected.size) selectionError = 'Selection and executed cases differ';
}
if (isAcceptanceSpec && !selectionError) {
  const complete =
    suites[0].status === 'passed' &&
    suites[0].message === '' &&
    Number.isSafeInteger(report.numTotalTestSuites) &&
    report.numTotalTestSuites > 0 &&
    report.numPassedTestSuites === report.numTotalTestSuites &&
    report.numFailedTestSuites === 0 &&
    report.numPendingTestSuites === 0 &&
    report.numTotalTests === selected.length &&
    report.numPassedTests === selected.length &&
    report.numFailedTests === 0 &&
    report.numPendingTests === 0 &&
    report.numTodoTests === 0 &&
    assertions.every((test) => Array.isArray(test.failureMessages) && !test.failureMessages.length);
  if (!complete) selectionError = 'Incomplete or inconsistent acceptance report';
}
const classification = classifyRunner({
  malformed: Boolean(selectionError || child.error || !validFiles || report?.success !== true),
  exit: child.status,
  signal: child.signal,
  executed: passed + failed,
  failed,
  skipped,
  stdout: child.stdout,
  stderr: child.stderr,
});
const drift = Object.keys({ ...sourceHashes, ...configHashes }).filter(
  (path) =>
    !existsSync(resolve(root, path)) ||
    hash(resolve(root, path)) !== (sourceHashes[path] ?? configHashes[path]),
);
const gate =
  drift.length === 0 &&
  classification.status === 'PASS' &&
  assess({
    selectionError,
    child,
    report,
    validFiles,
    selected,
    assertions,
    passed,
    failed,
    skipped,
    names,
  });
const summary = {
  ...manifest,
  selectedCases: selected.length,
  executedCases: passed + failed,
  passedCases: passed,
  failedCases: failed,
  skippedCases: skipped,
  rawChildExitCode: child.status,
  classification,
  sourceDrift: drift,
  signal: child.signal,
  aggregateGatePassed: gate,
  status: gate ? 'PASS' : 'FAIL',
  reason: selectionError || (gate ? '' : 'Nonzero, incomplete, skipped or inconsistent execution'),
  finishedAt: new Date().toISOString(),
};
write('summary.json', summary);
process.stdout.write(JSON.stringify(summary) + '\n');
process.exit(gate ? 0 : 1);
