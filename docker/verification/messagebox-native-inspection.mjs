import { pins, requireValue } from './messagebox-native-admission.mjs';

function envMap(values) {
  requireValue(Array.isArray(values), 'container-env');
  const pairs = values.map((value) => {
    requireValue(typeof value === 'string' && value.includes('='), 'container-env-value');
    const index = value.indexOf('=');
    return [value.slice(0, index), value.slice(index + 1)];
  });
  requireValue(new Set(pairs.map(([name]) => name)).size === pairs.length, 'duplicate-env');
  return Object.fromEntries(pairs);
}
function identity(item, options) {
  const config = item.Config;
  requireValue(
    /^[0-9a-f]{64}$/.test(options.containerId) && item.Id === options.containerId,
    'container-id',
  );
  const mode = options.stage === 'guard-negative' ? 'collect' : options.stage;
  requireValue(
    ['collect', 'run'].includes(mode) && item.Image === pins.image && config.Image === pins.image,
    'container-image',
  );
  requireValue(
    JSON.stringify(config.Entrypoint) === JSON.stringify(['python', '-I', '/fixture/fixture.py']) &&
      JSON.stringify(config.Cmd) === JSON.stringify([mode]),
    'container-command',
  );
  requireValue(config.User === '10001:10001' && config.WorkingDir === '/fixture', 'container-user');
  requireValue(
    config.Labels['messagebox.task'] === 'MB4-021' &&
      config.Labels['messagebox.run'] === options.run &&
      config.Labels['messagebox.stage'] === options.stage,
    'container-label',
  );
}
function security(host) {
  requireValue(
    host.NetworkMode === 'none' &&
      host.ReadonlyRootfs === true &&
      host.Privileged === false &&
      !host.CapAdd?.length &&
      JSON.stringify(host.CapDrop) === '["ALL"]' &&
      host.SecurityOpt.includes('no-new-privileges=true'),
    'container-security',
  );
  requireValue(
    host.Init === true &&
      host.PidMode !== 'host' &&
      host.IpcMode !== 'host' &&
      host.UTSMode !== 'host',
    'container-namespaces',
  );
}
function resources(host) {
  requireValue(
    host.Memory === 1073741824 && host.NanoCpus === 2000000000 && host.PidsLimit === 128,
    'container-budget',
  );
  requireValue(
    host.LogConfig.Type === 'json-file' &&
      host.LogConfig.Config['max-size'] === '8m' &&
      host.LogConfig.Config['max-file'] === '1',
    'container-log-budget',
  );
}
function mounts(item, options) {
  const mount = item.Mounts[0],
    tmpfs = item.HostConfig.Tmpfs;
  requireValue(
    item.Mounts.length === 1 &&
      mount.Type === 'bind' &&
      mount.Source === options.physicalRoot &&
      mount.Destination === '/run/fixture' &&
      mount.RW === false,
    'container-mount',
  );
  requireValue(
    Object.keys(tmpfs).length === 1 && typeof tmpfs['/scratch'] === 'string',
    'container-tmpfs',
  );
  requireValue(
    ['rw', 'noexec', 'nosuid', 'size=256m', 'uid=10001', 'gid=10001', 'mode=0700'].every((part) =>
      tmpfs['/scratch'].split(',').includes(part),
    ),
    'container-tmpfs-options',
  );
}
function environment(config, imageEnv) {
  const actual = envMap(config.Env);
  const expected = {
    ...envMap(imageEnv),
    HOME: '/scratch',
    TMPDIR: '/scratch',
    CONNECTOR_TUNNEL_STATUS_FILE: '/fixture/deny-status.json',
    HTTP_PROXY: '',
    HTTPS_PROXY: '',
    ALL_PROXY: '',
    http_proxy: '',
    https_proxy: '',
    all_proxy: '',
  };
  requireValue(
    Object.keys(actual).length === Object.keys(expected).length &&
      Object.entries(expected).every(([key, value]) => actual[key] === value),
    'container-env-drift',
  );
}
export function inspectProof(items, options) {
  requireValue(Array.isArray(items) && items.length === 1, 'single-container');
  const item = items[0];
  identity(item, options);
  security(item.HostConfig);
  resources(item.HostConfig);
  mounts(item, options);
  environment(item.Config, options.imageEnv);
  requireValue(
    item.State.Running === false && item.State.Status === 'created',
    'container-already-started',
  );
  return {
    schema: 'mb4-offline-controller-proof-v1',
    imageId: pins.image,
    networkMode: 'none',
    readonlyRootfs: true,
    configSha256: pins.configSha,
    productionMounts: [],
    capDrop: ['ALL'],
    noNewPrivileges: true,
  };
}
