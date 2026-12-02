import { randomBytes, createHash } from 'node:crypto';
import { existsSync, readdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import {
  admissionPath,
  bytes,
  executionPaths,
  formatterPath,
  formatterSha,
  hash,
  imageId,
  imageReference,
  json,
  loadAdmission,
  ownRoot,
  producer,
  requireValue,
  safePath,
  snapshot,
} from './messagebox-whatsapp-admission.mjs';
import { confirmedAbsent, inspectProof, receiptLine } from './messagebox-whatsapp-inspection.mjs';
import { classifyGo, classifyGuard } from './messagebox-whatsapp-result.mjs';

function write(path, value) {
  requireValue(!existsSync(safePath(path)), 'artifact-already-exists');
  writeFileSync(safePath(path), JSON.stringify(value, null, 2) + '\n', { flag: 'wx', mode: 0o644 });
}
function plan(purpose) {
  const root = ownRoot(),
    loaded = loadAdmission(purpose);
  requireValue(readdirSync(safePath(root)).length === 0, 'run-not-empty');
  const packages = loaded.packages.map((item) => ({
    ...item,
    nonce: randomBytes(32).toString('hex'),
  }));
  write(root + '/admission.snapshot.json', loaded.admission);
  write(root + '/plan.json', {
    schema: 'mb4-021-wa-plan-v1',
    purpose,
    run: process.env.RUN_ID,
    imageId,
    imageReference,
    formatterPath,
    formatterSha,
    packages,
    imageEnv: loaded.imageEnv,
    admissionSha: hash(admissionPath),
    suiteSha: hash(producer + 'expected-suite.json'),
    entrySha: hash('docker/verification/messagebox-whatsapp-entrypoint.sh'),
    hashes: loaded.hashes,
    adoptedInventory: { listed: 133, selected: 47, repeatedListProcesses: 0 },
  });
}
function expectedFor(key, stage) {
  const root = ownRoot(),
    planned = json(root + '/plan.json');
  requireValue(['run', 'guard-negative'].includes(stage), 'invalid-stage');
  requireValue(
    planned.purpose === (stage === 'run' ? 'run' : 'missing-controller-proof-negative'),
    'stage-purpose',
  );
  const item = planned.packages.find((entry) => entry.key === key);
  requireValue(
    item !== undefined && (stage !== 'guard-negative' || key === 'root'),
    'invalid-package',
  );
  requireValue(hash(admissionPath) === planned.admissionSha, 'admission-plan-drift');
  const directory = root + '/' + key;
  const physical = '/home/vladimir/Documents/MessageBoxV4+/prog/';
  return {
    ...item,
    run: process.env.RUN_ID,
    stage,
    binarySha: item.sha256,
    admissionSha: planned.admissionSha,
    suiteSha: planned.suiteSha,
    imageEnv: planned.imageEnv,
    binaryPhysical: physical + item.binary,
    formatterPhysical: physical + formatterPath,
    entryPhysical: physical + 'docker/verification/messagebox-whatsapp-entrypoint.sh',
    proofPhysical: physical + directory,
    directory,
  };
}
function field(name, key) {
  const p = json(ownRoot() + '/plan.json');
  const item = p.packages.find((entry) => entry.key === key);
  const allowed = {
    image: p.imageReference,
    imageId: p.imageId,
    tool: p.formatterPath,
    admissionSha: p.admissionSha,
    suiteSha: p.suiteSha,
    binary: item?.binary,
    binarySha: item?.sha256,
    nonce: item?.nonce,
    importPath: item?.importPath,
    selector: item?.selector,
  };
  requireValue(
    Object.hasOwn(allowed, name) &&
      typeof allowed[name] === 'string' &&
      !allowed[name].includes('\n'),
    'invalid-field',
  );
  process.stdout.write(allowed[name] + '\n');
}
function preflight(key, stage) {
  const expected = expectedFor(key, stage);
  const planned = json(ownRoot() + '/plan.json');
  const current = loadAdmission(planned.purpose);
  requireValue(
    JSON.stringify(current.hashes) === JSON.stringify(planned.hashes),
    'preflight-input-drift',
  );
  const cid = bytes(expected.directory + '/container.id')
    .toString('utf8')
    .trim();
  const proof = inspectProof(json(expected.directory + '/inspect-before.json'), {
    ...expected,
    cid,
  });
  if (stage === 'run') {
    const receipt = receiptLine(expected) + '\n';
    write(expected.directory + '/controller-proof.json', {
      ...proof,
      receiptSha256: createHash('sha256').update(receipt).digest('hex'),
    });
    writeFileSync(safePath(expected.directory + '/controller.receipt'), receipt, {
      flag: 'wx',
      mode: 0o644,
    });
  }
  write(expected.directory + '/preflight.json', {
    status: 'ADMITTED_FOR_FIXED_MODE',
    stage,
    containerId: cid,
    binarySha256: expected.binarySha,
    formatterSha256: formatterSha,
    sdkStartedByController: false,
  });
}
function integer(path) {
  const value = bytes(path).toString('utf8').trim();
  requireValue(/^[0-9]{1,3}$/.test(value) && Number(value) <= 255, 'invalid-exit');
  return Number(value);
}
function rawResult(expected) {
  const path = expected.directory,
    before = json(path + '/inspect-before.json')[0];
  const final = json(path + '/inspect-final.json')[0],
    planned = json(ownRoot() + '/plan.json');
  requireValue(
    final.Id === before.Id &&
      final.Image === imageId &&
      final.State.Running === false &&
      final.State.Status === 'exited',
    'final-container',
  );
  const cleanup = json(path + '/cleanup.json'),
    exit = integer(path + '/container.exit');
  requireValue(cleanup.containerId === final.Id && final.State.ExitCode === exit, 'final-exit-cid');
  const after = snapshot(Object.keys(planned.hashes));
  const stdout = bytes(path + '/stdout.log').toString('utf8'),
    stderr = bytes(path + '/stderr.log').toString('utf8');
  return {
    stdout,
    stderr,
    exit,
    attachExit: integer(path + '/attach.exit'),
    waitExit: integer(path + '/wait.out'),
    waitCommandExit: integer(path + '/wait.status'),
    controllerExit: integer(path + '/controller.exit'),
    cleanupExit: cleanup.exit,
    absenceConfirmed: cleanup.absenceConfirmed,
    timedOut: existsSync(safePath(path + '/timeout.failure')),
    oomKilled: final.State.OOMKilled === true,
    setupError: Boolean(final.State.Error),
    overflow: Buffer.byteLength(stdout) + Buffer.byteLength(stderr) > 8388608,
    signal: null,
    drift: Object.keys(after).filter((file) => after[file] !== planned.hashes[file]),
  };
}
function finalize(key, stage) {
  const expected = expectedFor(key, stage),
    raw = rawResult(expected);
  const result =
    stage === 'guard-negative'
      ? classifyGuard(raw)
      : classifyGo(raw, expected.importPath, expected.expected);
  write(expected.directory + '/result.json', {
    ...result,
    package: key,
    raw,
    productScope: 'frozen47-selected-WA-tests-only',
    admissionSha256: hash(admissionPath),
  });
  requireValue(
    stage === 'guard-negative' ? result.guardCheckPassed : result.status === 'PASS',
    'native-stage-failed',
  );
}
function summary() {
  const root = ownRoot(),
    planned = json(root + '/plan.json');
  const keys = planned.purpose === 'run' ? ['root', 'meowcaller', 'relay'] : ['root'];
  const results = keys.map((key) => json(root + '/' + key + '/result.json'));
  const total = results.reduce((count, item) => count + (item.executed ?? 0), 0);
  const passed =
    planned.purpose === 'run'
      ? results.every((item) => item.status === 'PASS') && total === 47
      : results.length === 1 && results[0].guardCheckPassed === true && total === 0;
  write(root + '/summary.json', {
    status: passed ? 'PASS' : 'FAIL',
    purpose: planned.purpose,
    productStatus:
      planned.purpose === 'run' ? (passed ? 'PASS_SELECTED47_ONLY' : 'FAIL') : 'NOT_RUN',
    adoptedListed: 133,
    selected: 47,
    executed: total,
    results,
    repeatedListProcesses: 0,
    formatterSha256: formatterSha,
  });
  requireValue(passed, 'summary-failed');
}
function cleanupReceipt(key) {
  const dir = ownRoot() + '/' + key;
  const cid = bytes(dir + '/container.id')
    .toString('utf8')
    .trim();
  const result = {
    exit: integer(dir + '/absence.exit'),
    stdout: bytes(dir + '/absence.out').toString('utf8'),
    stderr: bytes(dir + '/absence.err').toString('utf8'),
  };
  const confirmed = confirmedAbsent(result, cid);
  write(dir + '/cleanup.json', {
    containerId: cid,
    exit: integer(dir + '/remove.exit'),
    absenceConfirmed: confirmed,
    absence: result,
  });
  requireValue(confirmed, 'cleanup-unconfirmed');
}
function syntax() {
  const results = [];
  for (const path of executionPaths.filter((path) => path.endsWith('.mjs'))) {
    execFileSync(process.execPath, ['--check', safePath(path)], { encoding: 'utf8' });
    results.push({ path, status: 'PASS' });
  }
  for (const path of executionPaths.filter((path) => path.endsWith('.sh'))) {
    execFileSync('/bin/sh', ['-n', safePath(path)], { encoding: 'utf8' });
    results.push({ path, status: 'PASS' });
  }
  write(ownRoot() + '/syntax.json', {
    status: 'PASS',
    checks: results,
    sourcePins: snapshot(executionPaths),
  });
}
const [command, first, second] = process.argv.slice(2);
const commands = { plan, field, preflight, finalize, summary, cleanup: cleanupReceipt, syntax };
requireValue(Object.hasOwn(commands, command), 'unknown-controller-command');
commands[command](first, second);
