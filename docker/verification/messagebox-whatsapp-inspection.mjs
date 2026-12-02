import {
  imageId,
  imageReference,
  formatterSha,
  requireValue,
} from './messagebox-whatsapp-admission.mjs';

export function envMap(values) {
  requireValue(Array.isArray(values), 'env-array');
  const pairs = values.map((value) => {
    requireValue(typeof value === 'string' && value.includes('='), 'env-value');
    const index = value.indexOf('=');
    return [value.slice(0, index), value.slice(index + 1)];
  });
  requireValue(new Set(pairs.map(([name]) => name)).size === pairs.length, 'duplicate-env');
  return Object.fromEntries(pairs);
}
export function receiptLine(expected) {
  const fields = [
    'mb4-wa-controller-v1',
    expected.run,
    'run',
    expected.key,
    expected.nonce,
    expected.binarySha,
    formatterSha,
    expected.admissionSha,
    expected.suiteSha,
  ];
  requireValue(
    fields.every((item) => typeof item === 'string' && /^[A-Za-z0-9_-]+$/.test(item)),
    'receipt-field',
  );
  return fields.join('|');
}
export function fixedEnvironment(expected) {
  return {
    ...envMap(expected.imageEnv),
    HOME: '/scratch',
    TMPDIR: '/scratch',
    GOTOOLCHAIN: 'local',
    GOENV: 'off',
    GOPROXY: 'off',
    GOSUMDB: 'off',
    GOWORK: 'off',
    HTTP_PROXY: '',
    HTTPS_PROXY: '',
    ALL_PROXY: '',
    http_proxy: '',
    https_proxy: '',
    all_proxy: '',
    MB4_WA_RUN: expected.run,
    MB4_WA_PACKAGE: expected.key,
    MB4_WA_IMPORT: expected.importPath,
    MB4_WA_SELECTOR: expected.selector,
    MB4_WA_NONCE: expected.nonce,
    MB4_WA_BINARY_SHA: expected.binarySha,
    MB4_WA_TOOL_SHA: formatterSha,
    MB4_WA_ADMISSION_SHA: expected.admissionSha,
    MB4_WA_SUITE_SHA: expected.suiteSha,
  };
}
function identity(item, expected) {
  requireValue(/^[0-9a-f]{64}$/.test(expected.cid) && item.Id === expected.cid, 'container-id');
  requireValue(item.Image === imageId && item.Config.Image === imageReference, 'container-image');
  requireValue(item.State.Status === 'created' && item.State.Running === false, 'already-started');
  requireValue(
    item.Path === '/bin/sh' &&
      JSON.stringify(item.Args) === JSON.stringify(['/fixture/entrypoint.sh', 'run', expected.key]),
    'container-argv',
  );
  requireValue(
    JSON.stringify(item.Config.Entrypoint) === '["/bin/sh"]' &&
      JSON.stringify(item.Config.Cmd) ===
        JSON.stringify(['/fixture/entrypoint.sh', 'run', expected.key]),
    'container-entrypoint',
  );
  requireValue(
    item.Config.User === '1000:1000' && item.Config.WorkingDir === '/scratch',
    'container-user',
  );
  const labels = {
    'messagebox.task': 'MB4-021',
    'messagebox.run': expected.run,
    'messagebox.stage': expected.stage,
    'messagebox.package': expected.key,
  };
  requireValue(
    Object.keys(item.Config.Labels ?? {})
      .sort()
      .join('|') === Object.keys(labels).sort().join('|') &&
      Object.entries(labels).every(([key, value]) => item.Config.Labels[key] === value),
    'container-labels',
  );
  requireValue(
    item.Config.Tty === false && item.Config.OpenStdin === false,
    'interactive-container',
  );
}
function resources(host) {
  requireValue(
    [host.Memory === 1073741824, host.NanoCpus === 2000000000, host.PidsLimit === 128].every(
      Boolean,
    ),
    'resource-budget',
  );
  requireValue(
    [
      host.LogConfig.Type === 'json-file',
      host.LogConfig.Config['max-size'] === '8m',
      host.LogConfig.Config['max-file'] === '1',
    ].every(Boolean),
    'log-budget',
  );
  requireValue(
    JSON.stringify(host.Tmpfs) ===
      JSON.stringify({
        '/scratch': 'rw,noexec,nosuid,nodev,size=256m,uid=1000,gid=1000,mode=0700',
      }),
    'tmpfs',
  );
}
function security(host) {
  requireValue(
    [
      host.NetworkMode === 'none',
      host.ReadonlyRootfs === true,
      host.Privileged === false,
      JSON.stringify(host.CapDrop) === '["ALL"]',
      (host.CapAdd ?? []).length === 0,
    ].every(Boolean),
    'security-boundary',
  );
  requireValue(
    host.SecurityOpt?.length === 1 &&
      ['no-new-privileges', 'no-new-privileges:true', 'no-new-privileges=true'].includes(
        host.SecurityOpt[0],
      ),
    'security-options',
  );
  requireValue(
    [
      !host.PidMode,
      !host.UTSMode,
      host.IpcMode === 'private',
      Object.keys(host.PortBindings ?? {}).length === 0,
      (host.Devices ?? []).length === 0,
    ].every(Boolean),
    'namespaces-ports-devices',
  );
  resources(host);
}

function mounts(actual, expected) {
  const wanted = [
    [expected.binaryPhysical, '/fixture.test'],
    [expected.formatterPhysical, '/fixture/test2json'],
    [expected.entryPhysical, '/fixture/entrypoint.sh'],
    [expected.proofPhysical, '/run/fixture'],
  ];
  requireValue(Array.isArray(actual) && actual.length === wanted.length, 'mount-count');
  for (const [source, destination] of wanted) {
    const entry = actual.find((item) => item.Destination === destination);
    requireValue(
      entry?.Type === 'bind' && entry.Source === source && entry.RW === false,
      'mount-binding',
    );
  }
}
export function inspectProof(items, expected) {
  requireValue(Array.isArray(items) && items.length === 1, 'single-inspect');
  const item = items[0];
  identity(item, expected);
  security(item.HostConfig);
  mounts(item.Mounts, expected);
  const actual = envMap(item.Config.Env),
    wanted = fixedEnvironment(expected);
  requireValue(
    Object.keys(actual).length === Object.keys(wanted).length &&
      Object.entries(wanted).every(([key, value]) => actual[key] === value),
    'fixed-environment',
  );
  return {
    schema: 'mb4-wa-controller-proof-v1',
    containerId: item.Id,
    imageId,
    run: expected.run,
    stage: expected.stage,
    package: expected.key,
    nonce: expected.nonce,
    binarySha256: expected.binarySha,
    formatterSha256: formatterSha,
    admissionSha256: expected.admissionSha,
    suiteSha256: expected.suiteSha,
    network: 'none',
    readOnlyRoot: true,
    productionMounts: [],
    receipt: receiptLine(expected),
  };
}
export function confirmedAbsent(result, cid) {
  return (
    /^[0-9a-f]{64}$/.test(cid) &&
    result.exit === 1 &&
    result.stdout.trim() === '[]' &&
    new RegExp(
      '^(?:error:\\s*|error response from daemon:\\s*)?no such (?:object|container):?\\s*' +
        cid +
        '\\s*$',
      'i',
    ).test(result.stderr)
  );
}
