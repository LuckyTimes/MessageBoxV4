import 'reflect-metadata';
import assert from 'node:assert/strict';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { after, before } from 'node:test';
import { VersioningType } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import pg from 'pg';
import {
  MessageBoxApiError,
  MessageBoxPlatformConnectorConfigurationResponse,
} from '@app/contracts';
import { AppModule } from '../../dist/app.module.js';
import { PlatformConnectorAuditPort } from '../../dist/modules/audit/index.js';
import {
  createLocalCredential,
  parseLocalCredential,
} from '../../dist/modules/identity/infrastructure/local-auth-adapter.js';
import { PasswordCodecAdapter } from '../../dist/modules/identity/infrastructure/password-codec.adapter.js';
import {
  createPlatformCredential,
  derivePlatformCsrf,
} from '../../dist/modules/identity/infrastructure/platform-auth-adapter.js';
import { DatabaseRuntime } from '../../dist/platform/database/database.module.js';
import { DomainExceptionFilter } from '../../dist/platform/http/errors.js';
import { NestDiagnosticSink, StructuredLogger } from '../../dist/platform/logging/logger.js';

const runId = randomUUID();
const browserOrigin = 'https://platform.example.invalid';
const canary = 'private-p04-' + runId;
const platformActor = 'Synthetic platform actor';

function fixtureUrl(raw, role) {
  const url = new URL(raw);
  assert.equal(url.host, '127.0.0.1:15433');
  assert.equal(url.pathname, '/mb4_synthetic_verify');
  assert.equal(url.username, role);
  return url.href;
}
const admin = new pg.Client({
  connectionString: fixtureUrl(process.env.DATABASE_BOOTSTRAP_URL, 'mb4_fixture_admin'),
});
fixtureUrl(process.env.DATABASE_URL, 'mb4_runtime');

let upstreamCalls = 0;
const upstream = createServer((_request, response) => {
  upstreamCalls += 1;
  response.writeHead(302, { location: 'http://127.0.0.1:1/' }).end();
});
const connector = (name, provider = 'telegram') => ({ provider, connectorId: runId + '-' + name });
const primary = connector('primary');
const neighbor = connector('primary', 'whatsapp');
const other = connector('other');
const rejection = connector('rejection');
const revocation = connector('revocation');
const uncertain = connector('uncertain');
const auditFailure = connector('audit-failure');
const connectors = [primary, neighbor, other, rejection, revocation, uncertain, auditFailure];

let app;
let address;
let approvedEndpoint;
let first;
let second;
let tenant;
const diagnostics = [];
const checksum = (value) => createHash('sha256').update(value).digest();

async function seedPlatform(encoded) {
  const id = randomUUID();
  const sessionId = randomUUID();
  const credential = createPlatformCredential(id);
  const csrf = derivePlatformCsrf(credential);
  await admin.query(
    'INSERT INTO identity.platform_principals(id,email,name,enabled,credential_revision,auth_revision) VALUES($1,$2,$3,true,1,1)',
    [id, id + '@example.invalid', platformActor],
  );
  await admin.query(
    'INSERT INTO identity.platform_credentials(principal_id,encoded_hash) VALUES($1,$2)',
    [id, encoded],
  );
  await admin.query(
    "INSERT INTO identity.platform_grants(principal_id,role,enabled,grant_revision) VALUES($1,'platform_admin',true,1)",
    [id],
  );
  await admin.query(
    "INSERT INTO identity.platform_auth_sessions(id,principal_id,token_hash,csrf_hash,credential_revision,auth_revision,grant_revision,row_version,expires_at) VALUES($1,$2,$3,$4,1,1,1,1,now()+interval '1 hour')",
    [sessionId, id, checksum(credential), checksum(csrf)],
  );
  return {
    id,
    sessionId,
    credential,
    headers: { cookie: 'mb_platform_session=' + credential, 'x-csrf-token': csrf },
  };
}

async function seedTenant(encoded) {
  const id = randomUUID();
  const user = randomUUID();
  const membership = randomUUID();
  const accountId = randomUUID();
  const credential = createLocalCredential(id);
  const hash = Buffer.from(parseLocalCredential(credential).credentialHash, 'hex');
  await admin.query(
    "INSERT INTO workspaces.workspaces(id,provisioning_operation_id,state,lifecycle_revision) VALUES($1,$2,'active',1)",
    [id, randomUUID()],
  );
  await admin.query(
    "INSERT INTO identity.users(id,tenant_id,email,name,enabled) VALUES($1,$2,$3,'Synthetic tenant admin',true)",
    [user, id, user + '@example.invalid'],
  );
  await admin.query(
    "INSERT INTO identity.memberships(id,tenant_id,user_id,role,enabled,has_owner_grant,config_version,membership_revision,auth_revision) VALUES($1,$2,$3,'tenant_admin',true,true,1,1,1)",
    [membership, id, user],
  );
  await admin.query(
    'INSERT INTO identity.password_credentials(id,tenant_id,user_id,encoded_hash,credential_revision) VALUES($1,$2,$3,$4,1)',
    [randomUUID(), id, user, encoded],
  );
  await admin.query(
    "INSERT INTO identity.local_auth_sessions(id,tenant_id,user_id,membership_id,token_hash,csrf_hash,credential_revision,auth_revision,membership_revision,row_version,expires_at) VALUES($1,$2,$3,$4,$5,$6,1,1,1,1,now()+interval '1 hour')",
    [randomUUID(), id, user, membership, hash, Buffer.alloc(32, 7)],
  );
  await admin.query(
    'INSERT INTO access.authority_revisions(id,tenant_id,access_revision) VALUES($1,$2,1)',
    [randomUUID(), id],
  );
  await admin.query(
    "INSERT INTO access.user_send_policies(id,tenant_id,user_id,mode,config_version) VALUES($1,$2,$3,'inherit',1)",
    [randomUUID(), id, user],
  );
  await admin.query(
    "INSERT INTO connections.accounts(id,tenant_id,provider,name,enabled,archived,config_version,account_generation,native_connected) VALUES($1,$2,'telegram','P04 synthetic account',true,false,1,1,false)",
    [accountId, id],
  );
  return { accountId, cookie: 'mb_session=' + credential };
}

async function call(key, actor, options = {}) {
  const path =
    '/api/v1/platform/connectors/' + key.provider + '/' + key.connectorId + '/configuration';
  const headers = new Headers({ origin: browserOrigin, ...actor?.headers });
  for (const [name, value] of Object.entries(options.headers ?? {})) {
    if (value === undefined) headers.delete(name);
    else headers.set(name, value);
  }
  const method = options.method ?? 'GET';
  if (method === 'PATCH') headers.set('content-type', 'application/json');
  const response = await fetch(address + path + (options.suffix ?? ''), {
    method,
    headers,
    body: method === 'PATCH' ? JSON.stringify(options.body) : undefined,
    signal: AbortSignal.timeout(6000),
  });
  const raw = await response.text();
  assert.ok(
    !raw.includes(canary) && !raw.includes(first.credential) && !raw.includes(second.credential),
  );
  return {
    status: response.status,
    cache: response.headers.get('cache-control'),
    body: JSON.parse(raw),
  };
}

const save = (key, actor, expectedVersion, endpoint = approvedEndpoint) =>
  call(key, actor, { method: 'PATCH', body: { endpoint, expectedVersion } });

function expectVersion(result, configVersion, endpoint = approvedEndpoint) {
  assert.equal(result.status, 200);
  assert.equal(result.cache, 'no-store');
  assert.deepEqual(MessageBoxPlatformConnectorConfigurationResponse.parse(result.body), {
    approvedEndpoint,
    endpoint,
    configVersion,
  });
}
function expectError(result, status, code) {
  assert.equal(result.status, status);
  assert.equal(MessageBoxApiError.parse(result.body).error.code, code);
}
async function persisted(key) {
  const parameters = [key.provider, key.connectorId];
  const selection = await admin.query(
    'SELECT config_version::text AS version FROM connections.platform_connector_configurations WHERE provider=$1 AND connector_id=$2',
    parameters,
  );
  const audit = await admin.query(
    'SELECT config_version::text AS version,actor_id,correlation_id FROM audit.platform_connector_changes WHERE provider=$1 AND connector_id=$2 ORDER BY config_version',
    parameters,
  );
  return { selection: selection.rows[0]?.version, audit: audit.rows };
}

before(async () => {
  await admin.connect();
  const marker = await admin.query(
    "SELECT shobj_description(oid, 'pg_database') AS marker FROM pg_database WHERE datname=current_database()",
  );
  assert.match(marker.rows[0]?.marker, /^messagebox-fixture:mb4020_[a-z0-9_]+$/);
  upstream.listen(0, '127.0.0.1');
  await once(upstream, 'listening');
  approvedEndpoint = 'http://127.0.0.1:' + upstream.address().port;
  process.env.LOCAL_AUTH_PUBLIC_ORIGIN = browserOrigin;
  process.env.LOCAL_AUTH_RATE_KEY = randomBytes(32).toString('base64url');
  process.env.LIST_CURSOR_KEY = randomBytes(32).toString('base64url');
  process.env.MESSAGEBOX_PROVIDER_CAPABILITY_CONNECTORS = JSON.stringify(
    connectors.map((key) => ({
      ...key,
      origin: approvedEndpoint,
      companyId: canary,
      credentialRef: canary,
      profile: canary,
      serviceCredential: canary,
    })),
  );
  const encoded = await new PasswordCodecAdapter().hash('synthetic-p04-password');
  first = await seedPlatform(encoded);
  second = await seedPlatform(encoded);
  tenant = await seedTenant(encoded);
  app = await NestFactory.create(AppModule, { logger: false, abortOnError: false });
  const filter = app.get(DomainExceptionFilter);
  app.get(NestDiagnosticSink).write = (event) => diagnostics.push(event);
  app.useGlobalFilters(filter);
  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  app.use((request, response, next) => {
    const correlationId = filter.assignCorrelation(request);
    app.get(StructuredLogger).observeHttp(response, correlationId, () => filter.errorCode(request));
    next();
  });
  await app.listen(0, '127.0.0.1');
  address = await app.getUrl();
});

after(async () => {
  await app?.close();
  upstream.closeAllConnections();
  if (upstream.listening) await new Promise((resolve) => upstream.close(resolve));
  await admin.end();
});

export {
  admin,
  auditFailure,
  call,
  canary,
  DatabaseRuntime,
  diagnostics,
  expectError,
  expectVersion,
  neighbor,
  other,
  persisted,
  PlatformConnectorAuditPort,
  primary,
  rejection,
  revocation,
  runId,
  save,
  uncertain,
};
export { address, app, approvedEndpoint, first, second, tenant, upstreamCalls };
