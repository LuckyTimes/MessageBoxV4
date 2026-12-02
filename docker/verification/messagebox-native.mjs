import { chmodSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import {
  bytes,
  hash,
  json,
  loadAdmission,
  ownRoot,
  pins,
  requireValue,
  safePath,
  snapshot,
} from './messagebox-native-admission.mjs';
import { inspectProof } from './messagebox-native-inspection.mjs';
import { classifyMissingProof, classifyNative } from './messagebox-native-result.mjs';

function write(relative, data) {
  writeFileSync(safePath(relative), JSON.stringify(data, null, 2) + '\n');
  chmodSync(safePath(relative), 0o644);
}
function plan(root) {
  const profile = loadAdmission();
  requireValue(!existsSync(safePath(root)), 'run-already-exists');
  mkdirSync(safePath(root));
  chmodSync(safePath(root), 0o755);
  write(root + '/plan.json', {
    schema: 'mb4-021-native-plan-v2',
    family: pins.family,
    node: process.version,
    cwd: process.cwd(),
    run: process.env.RUN_ID,
    seed: 'MB4-D10-1',
    image: pins.image,
    ...profile,
    productScope: pins.productScope,
  });
}
function preflight(root, stage) {
  const profile = loadAdmission(),
    planned = json(root + '/plan.json');
  requireValue(
    planned.family === pins.family &&
      JSON.stringify(profile.hashes) === JSON.stringify(planned.hashes),
    'plan-drift',
  );
  const directory = root + '/' + stage;
  const proof = inspectProof(json(directory + '/inspect-before.json'), {
    stage,
    containerId: bytes(directory + '/container.id')
      .toString('utf8')
      .trim(),
    run: process.env.RUN_ID,
    imageEnv: profile.imageEnv,
    physicalRoot: '/home/vladimir/Documents/MessageBoxV4+/prog/' + directory,
  });
  writeFileSync(safePath(directory + '/image.id'), pins.image + '\n', { mode: 0o644 });
  chmodSync(safePath(directory + '/image.id'), 0o644);
  if (stage !== 'guard-negative') write(directory + '/controller-proof.json', proof);
  write(directory + '/preflight.json', {
    status: 'ADMITTED_FOR_FIXED_MODE',
    stage,
    image: pins.image,
    admissionSha256: hash(pins.admission),
    expectedCases: profile.expected.length,
    providerImportedByController: false,
  });
}
function exitFile(path) {
  const text = bytes(path).toString('utf8').trim();
  requireValue(/^[0-9]{1,3}$/.test(text), 'missing-numeric-outcome');
  const value = Number(text);
  requireValue(value <= 255, 'outcome-range');
  return value;
}
function rawResult(root, stage) {
  const directory = root + '/' + stage,
    final = json(directory + '/inspect-final.json');
  requireValue(
    final.length === 1 &&
      final[0].Image === pins.image &&
      final[0].State.Running === false &&
      final[0].State.Status === 'exited',
    'container-not-final',
  );
  const original = json(directory + '/inspect-before.json');
  requireValue(
    final[0].Id === original[0].Id &&
      final[0].Id ===
        bytes(directory + '/container.id')
          .toString('utf8')
          .trim(),
    'final-container-id',
  );
  const exit = exitFile(directory + '/container.exit');
  requireValue(exit === final[0].State.ExitCode, 'final-exit-inconsistent');
  const cleanup = json(directory + '/cleanup.json');
  requireValue(
    cleanup.containerId === final[0].Id &&
      cleanup.absenceConfirmed === true &&
      cleanup.inspectExit === 0,
    'cleanup-unconfirmed',
  );
  const before = json(root + '/plan.json').hashes,
    after = snapshot(Object.keys(before));
  const stdout = bytes(directory + '/stdout.log').toString('utf8');
  const stderr = bytes(directory + '/stderr.log').toString('utf8');
  const attachExit = exitFile(directory + '/attach.exit');
  return {
    stdout,
    stderr,
    exit,
    attachExit,
    controllerExit: exitFile(directory + '/controller.exit'),
    waitExit: exitFile(directory + '/wait.out'),
    waitCommandExit: exitFile(directory + '/wait.status'),
    cleanupExit: cleanup.exit,
    timedOut: attachExit === 124 || attachExit === 137,
    signal: null,
    oomKilled: final[0].State.OOMKilled === true,
    setupError: Boolean(final[0].State.Error),
    overflow: Buffer.byteLength(stdout) + Buffer.byteLength(stderr) > 16777216,
    drift: Object.keys(before).filter((path) => before[path] !== after[path]),
  };
}
function finalize(root, stage) {
  const raw = rawResult(root, stage),
    expected = json(root + '/plan.json').expected;
  const result =
    stage === 'guard-negative' ? classifyMissingProof(raw) : classifyNative(raw, expected, stage);
  write(root + '/' + stage + '/result.json', {
    ...result,
    productScope: pins.productScope,
    raw,
    selected: expected.length,
    image: pins.image,
  });
  const okay =
    stage === 'collect'
      ? result.status === 'COLLECTED'
      : stage === 'guard-negative'
        ? result.guardCheckPassed
        : result.status === 'PASS';
  requireValue(okay, 'native-stage-failed');
}
function summary(root, purpose) {
  if (purpose === 'missing-proof') {
    const result = json(root + '/guard-negative/result.json');
    write(root + '/summary.json', {
      status: result.status,
      scope: 'actual-preimport-guard-negative-only',
      executedProductCases: 0,
      result,
    });
    return;
  }
  const collected = json(root + '/collect/result.json'),
    run = json(root + '/run/result.json');
  requireValue(collected.status === 'COLLECTED' && run.status === 'PASS', 'pipeline-not-passed');
  write(root + '/summary.json', {
    status: 'PASS',
    scope: pins.productScope,
    independentlyCollected: collected.collected,
    executed: run.executed,
    failed: run.failed,
    skipped: run.skipped,
    image: pins.image,
    fullNativeCodecHookAdmission: false,
    productProviderAcceptance: false,
  });
}
const root = ownRoot(),
  command = process.argv[2],
  stage = process.argv[3];
try {
  requireValue(
    ['plan', 'preflight', 'finalize', 'summary'].includes(command),
    'finite-command-required',
  );
  if (command === 'plan') plan(root);
  if (command === 'preflight' || command === 'finalize') {
    requireValue(['collect', 'run', 'guard-negative'].includes(stage), 'finite-stage-required');
    if (command === 'preflight') preflight(root, stage);
    else finalize(root, stage);
  }
  if (command === 'summary') {
    requireValue(['test', 'missing-proof'].includes(stage), 'finite-purpose-required');
    summary(root, stage);
  }
} catch (error) {
  if (existsSync(safePath(root)))
    write(root + '/refusal.json', {
      status: 'FAIL',
      command,
      stage: stage ?? null,
      code: 'native-preflight-or-result-refused',
      errorType: error.name,
      productProviderAcceptance: false,
    });
  process.stderr.write('native-preflight-or-result-refused\n');
  process.exitCode = 1;
}
