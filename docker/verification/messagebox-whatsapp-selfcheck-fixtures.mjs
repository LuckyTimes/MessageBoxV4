import {
  executionPaths,
  formatterSha,
  imageId,
  imageReference,
  supportingPins,
} from './messagebox-whatsapp-admission.mjs';
import { fixedEnvironment } from './messagebox-whatsapp-inspection.mjs';

export const event = (Action, Test, extra = {}) => ({
  Time: '2026-01-01T00:00:00Z',
  Action,
  Package: 'synthetic',
  ...(Test ? { Test } : {}),
  ...extra,
});
export const output = (items) => items.map((item) => JSON.stringify(item)).join('\n') + '\n';
function traceFixture() {
  const expected = ['TestOne'];
  const events = [
    event('start'),
    event('run', 'TestOne'),
    event('run', 'TestOne/child'),
    event('pass', 'TestOne/child', { Elapsed: 0 }),
    event('pass', 'TestOne', { Elapsed: 0 }),
    event('pass', undefined, { Elapsed: 0 }),
  ];
  const raw = {
    stdout: output(events),
    stderr: '',
    exit: 0,
    attachExit: 0,
    waitExit: 0,
    waitCommandExit: 0,
    controllerExit: 0,
    cleanupExit: 0,
    absenceConfirmed: true,
    timedOut: false,
    oomKilled: false,
    setupError: false,
    overflow: false,
    signal: null,
    drift: [],
  };
  return { expected, events, raw };
}
function proofExpectedFixture() {
  return {
    cid: 'a'.repeat(64),
    key: 'root',
    importPath: 'messagebox/whatsapp',
    run: 'synthetic',
    stage: 'run',
    binarySha: 'b'.repeat(64),
    nonce: 'c'.repeat(64),
    admissionSha: 'd'.repeat(64),
    suiteSha: 'e'.repeat(64),
    selector: '^(TestOne)$',
    imageEnv: ['PATH=/usr/bin'],
    binaryPhysical: '/owned/binary',
    formatterPhysical: '/owned/formatter',
    entryPhysical: '/owned/entry',
    proofPhysical: '/owned/proof',
  };
}
function configFixture(expected) {
  return {
    Image: imageReference,
    Entrypoint: ['/bin/sh'],
    Cmd: ['/fixture/entrypoint.sh', 'run', 'root'],
    User: '1000:1000',
    WorkingDir: '/scratch',
    Tty: false,
    OpenStdin: false,
    Labels: {
      'messagebox.package': 'root',
      'messagebox.run': 'synthetic',
      'messagebox.stage': 'run',
      'messagebox.task': 'MB4-021',
    },
    Env: Object.entries(fixedEnvironment(expected)).map(([key, value]) => key + '=' + value),
  };
}
function hostFixture() {
  return {
    NetworkMode: 'none',
    ReadonlyRootfs: true,
    Privileged: false,
    CapDrop: ['ALL'],
    CapAdd: null,
    SecurityOpt: ['no-new-privileges'],
    Memory: 1073741824,
    NanoCpus: 2000000000,
    PidsLimit: 128,
    PidMode: '',
    UTSMode: '',
    IpcMode: 'private',
    PortBindings: {},
    Devices: [],
    LogConfig: { Type: 'json-file', Config: { 'max-size': '8m', 'max-file': '1' } },
    Tmpfs: { '/scratch': 'rw,noexec,nosuid,nodev,size=256m,uid=1000,gid=1000,mode=0700' },
  };
}
function inspectionFixture(expected) {
  return {
    Id: expected.cid,
    Image: imageId,
    Path: '/bin/sh',
    Args: ['/fixture/entrypoint.sh', 'run', 'root'],
    State: { Status: 'created', Running: false },
    Config: configFixture(expected),
    HostConfig: hostFixture(),
    Mounts: [
      ['/owned/binary', '/fixture.test'],
      ['/owned/formatter', '/fixture/test2json'],
      ['/owned/entry', '/fixture/entrypoint.sh'],
      ['/owned/proof', '/run/fixture'],
    ].map(([Source, Destination]) => ({ Type: 'bind', Source, Destination, RW: false })),
  };
}
function admissionFixture() {
  return {
    schema: 'mb4-021-wa-execution-admission-v1',
    status: 'approved_development_fixture_execution',
    purposes: ['run'],
    imageId,
    imageReference,
    formatterSha256: formatterSha,
    caseCount: 47,
    supportingInputs: supportingPins,
    executionInputs: Object.fromEntries(executionPaths.map((path) => [path, 'a'.repeat(64)])),
  };
}
export function createFixtures() {
  const proofExpected = proofExpectedFixture();
  return {
    ...traceFixture(),
    proofExpected,
    validInspect: inspectionFixture(proofExpected),
    admission: admissionFixture(),
    cid: proofExpected.cid,
  };
}
