import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const origin = 'https://cabinet109.test:8443';
const brokerPath = '.cache/cabinet-broker.json';
const settingsPath = '.cache/cabinet-realtime.env';
const secret = () => randomBytes(32).toString('base64url');

async function prepare() {
  const root = '/workspace/apps/web';
  const web = createRequire(root + '/package.json');
  const { build } = await import(pathToFileURL(web.resolve('vite')).href);
  const input = root + '/cabinet-entry.mjs';
  const source = await readFile('docker/gateway/cabinet-view.mjs', 'utf8');
  const output = await build({
    root,
    configFile: false,
    envDir: false,
    resolve: { conditions: ['source', 'browser'] },
    plugins: [
      {
        name: 'local-cabinet-entry',
        resolveId: (id) => (id === input ? id : null),
        load: (id) => (id === input ? source : null),
      },
    ],
    build: { write: false, rolldownOptions: { input } },
  });
  const js = output.output.filter((item) => item.type === 'chunk');
  const css = output.output.filter((item) => item.type === 'asset');
  assert.equal(js.length, 1);
  assert.equal(css.length, 1);
  assert.match(css[0].fileName, /[.]css$/);
  assert.doesNotMatch(css[0].source, /<\/style/i);
  const html =
    '<!doctype html><html lang="ru"><meta charset="utf-8"><title>Кабинет · MessageBox</title>' +
    '<style>' +
    css[0].source +
    '</style><div id="root"></div><script type="module">' +
    js[0].code.replace(/<\/script/gi, '<\\/script') +
    '</script></html>';
  await writeFile('.cache/cabinet-entry.html', html);
  const settings = {
    apiOrigin: 'http://cabinet-broker:8001',
    apiKey: secret(),
    proxyKey: secret(),
    signingKey: secret(),
    ttlSeconds: 60,
    tenants: Array.from({ length: 5 }, () => randomUUID()),
  };
  const config = {
    client: {
      allowed_origins: [origin],
      proxy: {
        connect: {
          enabled: true,
          endpoint: 'http://cabinet-api:18081/api/v1/realtime/broker/connect',
          timeout: '4s',
          http: { static_headers: { 'X-MessageBox-Broker-Key': settings.proxyKey } },
        },
      },
    },
    channel: {
      without_namespace: { allow_subscribe_for_client: false, allow_publish_for_client: false },
    },
    http_server: { port: 8000, internal_port: 8001 },
    http_api: { key: settings.apiKey, external: false },
    log: { level: 'none' },
  };
  const limits = { perSession: 8, total: 32, ttlMs: 120000 };
  const env = [
    'MESSAGEBOX_REALTIME_BROKER=' + JSON.stringify(settings),
    'MESSAGEBOX_REALTIME_CONTROL_LIMITS=' + JSON.stringify(limits),
    'LOCAL_AUTH_RATE_KEY=' + secret(),
  ];
  await writeFile(settingsPath, env.join('\n') + '\n', { flag: 'wx', mode: 0o600 });
  await writeFile(brokerPath, JSON.stringify(config), { flag: 'wx', mode: 0o600 });
}

// The existing token phase prepares the isolated fixture. Only the API may issue WSS tickets.
async function prepareTenants() {
  const settings = await readFile(settingsPath, 'utf8');
  const [broker] = settings.split('\n');
  const { tenants } = JSON.parse(broker.slice('MESSAGEBOX_REALTIME_BROKER='.length));
  const fixture = await readFile(new URL('./runtime-fixture.mjs', import.meta.url), 'utf8');
  const field = 'tenantId: randomUUID(),';
  assert.equal(fixture.split(field).length, 2);
  const source = 'const approvedTenants = ' + JSON.stringify(tenants) + ';\n' +
    fixture.replace(field, 'tenantId: approvedTenants.shift(),');
  await writeFile(new URL('./broker-fixture.mjs', import.meta.url), source, { flag: 'wx' });
}

if (import.meta.main) {
  if (process.argv[2] === 'prepare') await prepare();
  else if (process.argv[2] === 'token') await prepareTenants();
  else throw new Error('Expected prepare or token');
}

export const revocations = [
  [
    'membership disabled',
    'UPDATE identity.memberships SET enabled=false WHERE user_id=$1',
    (i) => i.owner.targetId,
  ],
  [
    'mapping disabled',
    'UPDATE integrations.mappings SET enabled=false WHERE id=$1',
    (i) => i.mappingId,
  ],
  [
    'configuration rotated',
    'UPDATE integrations.configurations SET revision=revision+1 WHERE id=$1',
    (i) => i.id,
  ],
  [
    'workspace revision changed',
    'UPDATE workspaces.workspaces SET lifecycle_revision=lifecycle_revision+1 WHERE id=$1',
    (i) => i.owner.tenantId,
  ],
];

async function broker(page, credentials) {
  return page.evaluate(
    ({ ticket, channel }) =>
      new Promise((resolve, reject) => {
        const ws = new WebSocket('wss://cabinet109.test:8443/connection/websocket');
        const timer = setTimeout(() => {
          ws.close();
          reject(new Error('broker deadline'));
        }, 15000);
        const done = (value) => {
          clearTimeout(timer);
          ws.close();
          resolve(value);
        };
        ws.onopen = () => {
          const connect = ticket ? { data: { ticket } } : {};
          ws.send(JSON.stringify({ id: 1, connect }));
        };
        ws.onmessage = (event) => {
          if (ticket && event.data.includes(ticket)) return done('echo');
          for (const line of event.data.trim().split('\n')) {
            const reply = JSON.parse(line);
            if (reply.error) return done('error');
            const channels = Object.keys(reply.connect?.subs ?? {});
            if (reply.connect?.client && channels.length === 1 && channels[0] === channel)
              return done('personal');
          }
        };
        ws.onclose = (e) => {
          clearTimeout(timer);
          resolve(e.code === 3503 ? 'denied' : 'closed');
        };
      }),
    credentials,
  );
}

export async function inspectBroker(page, post, safeDocument) {
  const path = '/api/v1/realtime/subscriptions';
  const tab = randomBytes(32).toString('base64url');
  const body = { subject_id: null, tab_proof: tab };
  const reply = await post(path, body);
  safeDocument(reply, 200);
  const { MessageBoxRealtimeSubscriptionResponse } = await import(
    '../../../packages/contracts/dist/index.js'
  );
  const grant = MessageBoxRealtimeSubscriptionResponse.parse(JSON.parse(reply.body));
  const { ticket, expires_at } = grant.broker;
  assert.ok(expires_at > Date.now() && expires_at <= Date.now() + 60_000);
  const offer = { ticket, channel: grant.channel };
  assert.equal(await broker(page, offer), 'personal');
  assert.equal(await broker(page, offer), 'denied');
  assert.equal(await broker(page, { channel: grant.channel }), 'denied');
  const unknown = { ...offer, ticket: randomBytes(32).toString('base64url') };
  assert.equal(await broker(page, unknown), 'denied');
  safeDocument(await post('/api/v1/cabinet-sso/logout', {}), 200);
  const revoked = await post(path, body);
  assert.ok([401, 403, 410].includes(revoked.status));
  safeDocument(revoked, revoked.status);
  return {
    personal: true, replay: 'denied', anonymous: 'denied', unknown: 'denied', afterLogout: revoked.status,
  };
}
