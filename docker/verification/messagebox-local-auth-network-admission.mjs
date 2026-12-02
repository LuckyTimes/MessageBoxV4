import { readFileSync, writeFileSync, renameSync } from 'node:fs';
import { resolve } from 'node:path';
import { writeOwnedJson } from './messagebox-local-auth-database.mjs';
function requireMetadataFields(actual, expected) {
  for (const [key, value] of Object.entries(expected)) {
    if (actual[key] !== value) throw new Error('Owned metadata binding rejected');
  }
}
function networkBinding(network) {
  requireMetadataFields(network, {
    Id: 'f20af7158c34ecce8fcf12b20ef42aaa0f5e8b8d465848b3d83535afcb20403c',
    Internal: true,
    Driver: 'bridge',
  });
  const addressing = network.IPAM.Config[0];
  if (addressing?.Subnet !== '10.213.95.0/28' || addressing.Gateway !== '10.213.95.1')
    throw new Error('Network addressing drift');
}
export function readNetworkContainer(config, kind) {
  const value = JSON.parse(readFileSync(resolve(config.secret, kind + '.json'), 'utf8'));
  const expectedImage = kind === 'api' ? process.env.MB4_API_IMAGE : process.env.MB4_WEB_IMAGE;
  if (!/^sha256:[a-f0-9]{64}$/.test(expectedImage ?? '')) throw new Error('Image rejected');
  requireMetadataFields(value, {
    Project: config.project,
    Service: kind,
    Name: '/' + config.project + '-' + kind + '-1',
    Image: expectedImage,
    Running: true,
  });
  if (kind === 'api') requireMetadataFields(value, { WorkingDir: '/app', User: 'node' });
  if (!/^[a-f0-9]{64}$/.test(value.Id)) throw new Error('Invalid container ID');
  const endpoint = value.Networks['messageboxv4-verification-browser'];
  if (endpoint?.NetworkID !== 'f20af7158c34ecce8fcf12b20ef42aaa0f5e8b8d465848b3d83535afcb20403c')
    throw new Error('Network identity changed');
  return { value, endpoint };
}
export function preflight(config) {
  const network = JSON.parse(readFileSync(resolve(config.secret, 'network-before.json'), 'utf8'));
  networkBinding(network);
  if (
    Object.values(network.Containers).some((entry) =>
      ['messageboxv4-fixture-api-1', 'messageboxv4-fixture-web-1'].includes(entry.Name),
    )
  )
    throw new Error('Old fixture alias active');
  if (Object.values(network.Containers).some((entry) => entry.IPv4Address === '10.213.95.14/28'))
    throw new Error('Static address occupied');
}
export function admit(config) {
  const network = JSON.parse(readFileSync(resolve(config.secret, 'network.json'), 'utf8'));
  networkBinding(network);
  const api = readNetworkContainer(config, 'api');
  if (api.endpoint.IPAddress !== '10.213.95.14') throw new Error('Static API address mismatch');
  const owners = Object.entries(network.Containers).filter(
    ([, entry]) => entry.IPv4Address === '10.213.95.14/28',
  );
  if (owners.length !== 1 || owners[0][0] !== api.value.Id) throw new Error('API IP collision');
  writeOwnedJson(resolve(config.secret, 'api-admitted.json'), {
    id: api.value.Id,
    address: '10.213.95.14',
  });
  return api;
}

function proxyBinding(config, api) {
  const proxy = JSON.parse(readFileSync(resolve(config.secret, 'proxy.json'), 'utf8'));
  requireMetadataFields(proxy, {
    Project: config.project,
    Service: 'proxy',
    Name: '/' + config.project + '-proxy-1',
    Image: process.env.MB4_API_IMAGE,
    Running: true,
    User: 'node',
    NetworkMode: 'container:' + api.value.Id,
  });
  if (!/^[a-f0-9]{64}$/.test(proxy.Id)) throw new Error('Proxy identity rejected');
  const ready = JSON.parse(
    readFileSync(resolve(config.root, 'api-control/proxy-ready.json'), 'utf8'),
  );
  requireMetadataFields(ready, {
    runId: config.runId,
    bind: '10.213.95.14',
    port: 15435,
    peer: '10.213.95.1',
    dbBind: '127.0.0.1',
    dbPort: 15434,
    listening: true,
    waitingChannels: 16,
    activePairs: 0,
    pendingClients: 0,
  });
  return proxy;
}
function relayBinding(config) {
  const relay = JSON.parse(readFileSync(resolve(config.secret, 'relay.json'), 'utf8'));
  requireMetadataFields(relay, {
    Project: config.project,
    Service: 'relay',
    Name: '/' + config.project + '-relay-1',
    Running: true,
    NetworkMode: 'host',
    Image: 'sha256:6d00ca9c1018b4f1cc45e11bb27439472e62c9fba9682a8a3b2f931b21c9fb53',
  });
  if (!/^[a-f0-9]{64}$/.test(relay.Id)) throw new Error('Relay identity rejected');
  const ready = JSON.parse(readFileSync(resolve(config.root, 'relay-ready.json'), 'utf8'));
  requireMetadataFields(ready, {
    runId: config.runId,
    mode: 'reverse',
    source: '10.213.95.1',
    peer: '10.213.95.14',
    peerPort: 15435,
    target: '127.0.0.1',
    targetPort: 15433,
    readyLinks: 16,
  });
  return relay;
}
export function reverseAdmit(config) {
  const api = admit(config);
  const proxy = proxyBinding(config, api);
  const relay = relayBinding(config);
  writeOwnedJson(resolve(config.root, 'transport-admitted.json'), {
    runId: config.runId,
    apiId: api.value.Id,
    proxyId: proxy.Id,
    relayId: relay.Id,
    peerBound: true,
    waitingChannels: 16,
  });
}
export function permit(config) {
  // Probe legitimately consumes one TCP pair; validate captured identities and its positive result.
  const api = admit(config);
  const proxy = JSON.parse(readFileSync(resolve(config.secret, 'proxy.json'), 'utf8'));
  requireMetadataFields(proxy, {
    Project: config.project,
    Service: 'proxy',
    Image: process.env.MB4_API_IMAGE,
    NetworkMode: 'container:' + api.value.Id,
    Running: true,
  });
  relayBinding(config);
  const proof = JSON.parse(readFileSync(resolve(config.root, 'db-preflight.json'), 'utf8'));
  requireMetadataFields(proof, {
    status: 'PASS',
    runId: config.runId,
    database: 'mb4_synthetic_verify',
    role: 'mb4_runtime',
    collationValid: true,
  });
  const file = resolve(config.root, 'gate/permit.tmp');
  writeFileSync(file, config.runId, { flag: 'wx', mode: 0o444 });
  renameSync(file, resolve(config.root, 'gate/permit'));
}
