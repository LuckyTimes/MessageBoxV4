import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import { VersioningType } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import pg from 'pg';
import { AppModule } from '../../dist/app.module.js';
import { AuditLegacyAccountLogs } from '../../dist/modules/audit/index.js';
import { ConnectionFacade } from '../../dist/modules/connections/index.js';
import { LocalAuthenticationFacade } from '../../dist/modules/identity/index.js';
import {
  createLocalCredential,
  parseLocalCredential,
} from '../../dist/modules/identity/infrastructure/local-auth-adapter.js';
import { PasswordCodecAdapter } from '../../dist/modules/identity/infrastructure/password-codec.adapter.js';
import { TransactionRunner } from '../../dist/platform/database/transaction-runner.js';
import { DomainExceptionFilter } from '../../dist/platform/http/errors.js';

const min = '-9223372036854775808';
const max = '9223372036854775807';
const time = '2026-03-01T04:05:06.123456Z';
const later = '2026-03-01T04:05:06.123457Z';
const sourceDatabaseId = randomUUID();
const digest = 'event:' + 'd'.repeat(32);
const privateCanary = 'synthetic-private-log-value';
const invalid = 'LEGACY_ACCOUNT_LOG_INVALID';
const scopeDenied = 'LEGACY_ACCOUNT_LOG_SCOPE';
const conflict = 'LEGACY_ACCOUNT_LOG_CONFLICT';
const operations = [
  'account_create',
  'account_update',
  'account_delete',
  'account_state',
  'auth_command',
  'message_live',
  'message_history',
  'message_status',
  'media_load',
  'pipeline_refresh',
  'pipeline_events',
  'pipeline_ack',
  'pipeline_media',
  'historical_message',
  'historical_account',
  'historical_history',
  'historical_status',
  'historical_event',
  'dialog_delete',
  'dialog_purge',
];

let admin;
let runtime;
let app;
let address;
let authentication;
let runner;
let connections;
let audit;
let a;
let b;

function fixtureUrl(value, role) {
  const url = new URL(value);
  assert.ok(url.host === '127.0.0.1:15433' && url.pathname === '/mb4_synthetic_verify');
  assert.ok(url.username === role);
  return url.href;
}

async function seed(credentialHash) {
  const tenantId = randomUUID();
  const accountId = randomUUID();
  const otherAccountId = randomUUID();
  const user = randomUUID();
  const membership = randomUUID();
  const credential = createLocalCredential(tenantId);
  const hash = Buffer.from(parseLocalCredential(credential).credentialHash, 'hex');
  await admin.query(
    "INSERT INTO workspaces.workspaces(id,provisioning_operation_id,state,lifecycle_revision) VALUES($1,$2,'active',1)",
    [tenantId, randomUUID()],
  );
  await admin.query(
    "INSERT INTO identity.users(id,tenant_id,email,name,enabled) VALUES($1,$2,$3,'Synthetic admin',true)",
    [user, tenantId, user + '@example.invalid'],
  );
  await admin.query(
    "INSERT INTO identity.memberships(id,tenant_id,user_id,role,enabled,has_owner_grant,config_version,membership_revision,auth_revision) VALUES($1,$2,$3,'tenant_admin',true,true,1,1,1)",
    [membership, tenantId, user],
  );
  await admin.query(
    'INSERT INTO identity.password_credentials(id,tenant_id,user_id,encoded_hash,credential_revision) VALUES($1,$2,$3,$4,1)',
    [randomUUID(), tenantId, user, credentialHash],
  );
  await admin.query(
    "INSERT INTO identity.local_auth_sessions(id,tenant_id,user_id,membership_id,token_hash,csrf_hash,credential_revision,auth_revision,membership_revision,row_version,expires_at) VALUES($1,$2,$3,$4,$5,$6,1,1,1,1,now()+interval '1 hour')",
    [randomUUID(), tenantId, user, membership, hash, Buffer.alloc(32, 7)],
  );
  await admin.query(
    'INSERT INTO access.authority_revisions(id,tenant_id,access_revision) VALUES($1,$2,1)',
    [randomUUID(), tenantId],
  );
  await admin.query(
    "INSERT INTO access.user_send_policies(id,tenant_id,user_id,mode,config_version) VALUES($1,$2,$3,'inherit',1)",
    [randomUUID(), tenantId, user],
  );
  await admin.query(
    "INSERT INTO connections.accounts(id,tenant_id,provider,name,enabled,archived,config_version,account_generation,native_connected) VALUES($1,$2,'telegram','Synthetic account',true,false,1,1,false),($3,$2,'telegram','Synthetic other account',true,false,1,1,false)",
    [accountId, tenantId, otherAccountId],
  );
  const mapping = Object.freeze({
    sourceDatabaseId,
    sourceCompanyId: randomUUID(),
    sourceAccountId: randomUUID(),
    tenantId,
    accountId,
  });
  return { mapping, credential, otherAccountId };
}

async function protect(work) {
  try {
    await work();
  } catch (error) {
    if (
      error instanceof assert.AssertionError &&
      error.operator === '==' &&
      !error.generatedMessage
    )
      assert.fail(error.message);
    const sqlState =
      error instanceof Error && typeof error.code === 'string' && /^[0-9A-Z]{5}$/u.test(error.code)
        ? ' (SQLSTATE ' + error.code + ')'
        : '';
    assert.fail('Synthetic fixture operation failed' + sqlState);
  }
}

before(() =>
  protect(async () => {
    admin = new pg.Client({
      connectionString: fixtureUrl(process.env.DATABASE_BOOTSTRAP_URL, 'mb4_fixture_admin'),
    });
    runtime = new pg.Client({
      connectionString: fixtureUrl(process.env.DATABASE_URL, 'mb4_runtime'),
    });
    await admin.connect();
    const marker = await admin.query(
      "SELECT shobj_description(oid, 'pg_database') AS marker FROM pg_database WHERE datname=current_database()",
    );
    assert.ok(
      marker.rows[0]?.marker === 'messagebox-fixture:mb4020_mb4_052_legacy_20261201',
      'Fixture marker',
    );
    await runtime.connect();
    process.env.LOCAL_AUTH_PUBLIC_ORIGIN = 'https://legacy-fixture.example.invalid';
    process.env.LOCAL_AUTH_RATE_KEY = randomBytes(32).toString('base64url');
    process.env.LIST_CURSOR_KEY = randomBytes(32).toString('base64url');
    const hash = await new PasswordCodecAdapter().hash('synthetic-legacy-log');
    a = await seed(hash);
    b = await seed(hash);
    app = await NestFactory.create(AppModule, { logger: false, abortOnError: false });
    app.useGlobalFilters(app.get(DomainExceptionFilter));
    app.setGlobalPrefix('api');
    app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
    await app.listen(0, '127.0.0.1');
    address = await app.getUrl();
    authentication = app.get(LocalAuthenticationFacade);
    runner = app.get(TransactionRunner);
    connections = app.get(ConnectionFacade);
    audit = app.get(AuditLegacyAccountLogs);
  }),
);
after(() =>
  protect(async () => {
    await app?.close();
    await runtime?.end();
    await admin?.end();
  }),
);

function row(mapping, id, fields = {}) {
  return {
    id,
    company_id: mapping.sourceCompanyId,
    account_id: mapping.sourceAccountId,
    occurred_at: time,
    operation: 'auth_command',
    direction: 'system',
    outcome: 'info',
    level: 'info',
    code: null,
    http_status: null,
    dedupe_key: null,
    ...fields,
  };
}

async function transaction(owner, work, mapping = owner.mapping) {
  const admission = await authentication.verifyCookie(owner.credential);
  const { tenantId } = authentication.resolve(admission);
  const locks = [
    { rank: 10, namespace: 'tenant-authority', tenantId, resourceId: tenantId, mode: 'shared' },
    {
      rank: 20,
      namespace: 'connections-account',
      tenantId,
      resourceId: mapping.accountId,
      mode: 'shared',
    },
  ];
  // Simulates the server manifest for one source account. Current authority is stock Connections.
  const currentMapping = async (scope) => {
    if (scope.tenantId !== mapping.tenantId) return null;
    const account = await connections.findAdministration(scope, admission, mapping.accountId);
    return account?.tenantId === tenantId && account.id === mapping.accountId ? mapping : null;
  };
  return runner.run({ admission, operationId: randomUUID(), locks }, (scope) =>
    work(scope, currentMapping),
  );
}
const stage = (owner, input, mapping) =>
  transaction(owner, (scope, resolve) => audit.stage(scope, resolve, input), mapping);
const page = (owner, boundary = null) =>
  transaction(owner, (scope, resolve) => audit.readPage(scope, resolve, boundary));
const scenario = (name, work) => test(name, () => protect(work));

async function rejects(work, code) {
  await assert.rejects(
    work,
    (error) => error.code === code && !error.message.includes(privateCanary),
  );
}
async function carrierCount() {
  const result = await admin.query('SELECT count(*)::int AS count FROM audit.legacy_account_logs');
  return result.rows[0].count;
}
function sameRows(actual, rows) {
  const sortFields = (value) =>
    Object.entries(value).sort(([left], [right]) => left.localeCompare(right));
  assert.ok(
    JSON.stringify(actual.map(sortFields)) === JSON.stringify(rows.map(sortFields)),
    'Expected exact metadata and ordered provenance',
  );
}
const boundary = ({ id, occurred_at }) => ({ id, occurred_at });

async function assertStages(owner, rows, expectedStatus) {
  for (const entry of rows) assert.ok((await stage(owner, entry)) === expectedStatus);
}

async function rejectVariations(owner, row, variations, code) {
  for (const fields of variations) await rejects(stage(owner, { ...row, ...fields }), code);
}

export {
  a,
  address,
  admin,
  assertStages,
  audit,
  b,
  boundary,
  carrierCount,
  conflict,
  digest,
  invalid,
  later,
  max,
  min,
  operations,
  page,
  privateCanary,
  rejects,
  rejectVariations,
  row,
  runtime,
  sameRows,
  scenario,
  scopeDenied,
  sourceDatabaseId,
  stage,
  time,
  transaction,
};
