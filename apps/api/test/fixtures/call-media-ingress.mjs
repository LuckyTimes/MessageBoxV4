import 'reflect-metadata';
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { Global, Module, VersioningType } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import pg from 'pg';
import { AppModule } from '../../dist/app.module.js';
import { CallMediaNativeBindings, CallsModule } from '../../dist/modules/calls/index.js';
import { NestDiagnosticSink, StructuredLogger } from '../../dist/platform/logging/logger.js';
import { normalizeLocks } from '../../dist/platform/database/advisory-lock.adapter.js';
import { DomainExceptionFilter } from '../../dist/platform/http/errors.js';
import { CallProvider } from '../../dist/modules/calls/application/call-control-ports.js';
import { ConnectionFacade } from '../../dist/modules/connections/index.js';
import {
  deriveLocalSessionCsrf,
  hashLocalCsrf,
} from '../../dist/modules/identity/infrastructure/local-auth-csrf.js';
import {
  createLocalCredential,
  parseLocalCredential,
} from '../../dist/modules/identity/infrastructure/local-auth-adapter.js';
import { PasswordCodecAdapter } from '../../dist/modules/identity/infrastructure/password-codec.adapter.js';
import { openNativeFixture } from './call-media-native-fixture.mjs';
import { wsChecks } from './call-media-ws-cases.mjs';

const origin = 'https://calls.example.invalid';
const database = 'mb4_synthetic_verify';
function fixtureUrl(value, user) {
  const url = new URL(value);
  assert.ok(
    url.host === '127.0.0.1:15433' && url.pathname === '/' + database && url.username === user,
  );
  return url.href;
}
const admin = new pg.Client({
  connectionString: fixtureUrl(process.env.DATABASE_BOOTSTRAP_URL, 'mb4_fixture_admin'),
});
fixtureUrl(process.env.DATABASE_URL, 'mb4_runtime');
const cases = [];
const safeLogs = [];
const secrets = [];
let currentCase = 'startup';
async function verify(name, work) {
  currentCase = name;
  await work();
  cases.push(name);
  process.stdout.write('PASS ' + name + '\n');
}

let providerAdmitted = true;
let native;
let connections;
const incomingCalls = new Map();
let observations = 0;
function SyntheticNativeBoundary() {
  // Nest metadata is applied below to this fixture-only constructor.
}
Global()(SyntheticNativeBoundary);
Module({
  providers: [
    {
      provide: CallMediaNativeBindings,
      useValue: {
        admitted: (_scope, call) => {
          observations += 1;
          return Promise.resolve(providerAdmitted && native.admitted(call));
        },
        reservation: async (scope, call) =>
          native.reserve(call, await connections.findCurrent(scope, call.accountId)),
        connect: (...args) => native.connect(...args),
        renew: (...args) => native.renew(...args),
      },
    },
  ],
  exports: [CallMediaNativeBindings],
})(SyntheticNativeBoundary);
function TestRoot() {
  // Nest metadata is applied below to this fixture-only constructor.
}
Module({ imports: [AppModule, SyntheticNativeBoundary] })(TestRoot);
async function seedIdentity(encoded) {
  const tenantId = randomUUID(),
    actorId = randomUUID(),
    membershipId = randomUUID();
  const cookie = createLocalCredential(tenantId);
  const hash = Buffer.from(parseLocalCredential(cookie).credentialHash, 'hex');
  const csrf = deriveLocalSessionCsrf(cookie);
  await admin.query(
    "INSERT INTO workspaces.workspaces(id,provisioning_operation_id,state,lifecycle_revision) VALUES($1,$2,'active',1)",
    [tenantId, randomUUID()],
  );
  await admin.query(
    "INSERT INTO identity.users(id,tenant_id,email,name,enabled) VALUES($1,$2,$3,'Synthetic calls actor',true)",
    [actorId, tenantId, actorId + '@example.invalid'],
  );
  await admin.query(
    "INSERT INTO identity.memberships(id,tenant_id,user_id,role,enabled,has_owner_grant,config_version,membership_revision,auth_revision) VALUES($1,$2,$3,'manager',true,false,1,1,1)",
    [membershipId, tenantId, actorId],
  );
  await admin.query(
    'INSERT INTO identity.password_credentials(id,tenant_id,user_id,encoded_hash,credential_revision) VALUES($1,$2,$3,$4,1)',
    [randomUUID(), tenantId, actorId, encoded],
  );
  await admin.query(
    "INSERT INTO identity.local_auth_sessions(id,tenant_id,user_id,membership_id,token_hash,csrf_hash,credential_revision,auth_revision,membership_revision,row_version,expires_at) VALUES($1,$2,$3,$4,$5,$6,1,1,1,1,now()+interval '1 hour')",
    [randomUUID(), tenantId, actorId, membershipId, hash, hashLocalCsrf(csrf)],
  );
  await admin.query(
    'INSERT INTO access.authority_revisions(id,tenant_id,access_revision) VALUES($1,$2,1)',
    [randomUUID(), tenantId],
  );
  return { tenantId, actorId, cookie, csrf };
}

async function seedDialog({ tenantId, actorId }) {
  const accountId = randomUUID(),
    groupId = randomUUID(),
    subjectId = randomUUID();
  const conversationId = randomUUID(),
    sessionId = randomUUID();
  await admin.query(
    "INSERT INTO access.groups(id,tenant_id,name,config_version) VALUES($1,$2,'Synthetic calls group',1)",
    [groupId, tenantId],
  );
  await admin.query(
    "INSERT INTO access.user_send_policies(id,tenant_id,user_id,mode,config_version) VALUES($1,$2,$3,'inherit',1)",
    [randomUUID(), tenantId, actorId],
  );
  await admin.query(
    'INSERT INTO access.user_groups(id,tenant_id,user_id,group_id) VALUES($1,$2,$3,$4)',
    [randomUUID(), tenantId, actorId, groupId],
  );
  await admin.query(
    `INSERT INTO connections.accounts(id,tenant_id,provider,name,enabled,archived,config_version,account_generation,native_binding,native_connected)
     VALUES($1::uuid,$2::uuid,'telegram','Synthetic calls account',true,false,1,1,
       jsonb_build_object('connectorId',$1::text,'companyId',$2::text,'nativeAccountId',$1::text,
         'credentialRef','synthetic','profile','synthetic'),true)`,
    [accountId, tenantId],
  );
  await admin.query(
    'INSERT INTO access.account_assignment_states(id,tenant_id,account_id,config_version) VALUES($1,$2,$3,1)',
    [randomUUID(), tenantId, accountId],
  );
  await admin.query(
    'INSERT INTO access.account_groups(id,tenant_id,account_id,group_id) VALUES($1,$2,$3,$4)',
    [randomUUID(), tenantId, accountId, groupId],
  );
  await admin.query(
    "INSERT INTO messaging.subjects(id,tenant_id,kind,display_name,current_group_id,dialog_generation) VALUES($1,$2,'contact','Synthetic calls subject',$3,7)",
    [subjectId, tenantId, groupId],
  );
  await admin.query(
    "INSERT INTO messaging.contacts(id,tenant_id,phones) VALUES($1,$2,'[]'::jsonb)",
    [subjectId, tenantId],
  );
  await admin.query(
    "INSERT INTO messaging.conversations(id,tenant_id,subject_id,account_id,external_id,identity,kind) VALUES($1,$2,$3,$4,$5,$6::jsonb,'direct')",
    [
      conversationId,
      tenantId,
      subjectId,
      accountId,
      conversationId,
      JSON.stringify({
        messenger: 'telegram',
        external_peer_id: conversationId,
        username: null,
        phone: null,
      }),
    ],
  );
  await admin.query(
    'INSERT INTO messaging.responsibilities(id,tenant_id,subject_id,owner_user_id,started_by_user_id,group_id) VALUES($1,$2,$3,$4,$4,$5)',
    [sessionId, tenantId, subjectId, actorId, groupId],
  );
  return { accountId, subjectId, conversationId, sessionId };
}

async function seedCall(app, identity) {
  const { cookie } = identity;
  const { accountId, subjectId, conversationId, sessionId } = await seedDialog(identity);
  const context = {
    account_id: accountId,
    subject_id: subjectId,
    conversation_id: conversationId,
    direction: 'incoming',
    session_id: sessionId,
    client_instance_id: randomUUID(),
    expected_assignment_version: 0,
    dialog_generation: 7,
  };
  const nativeCallId = randomUUID();
  incomingCalls.set(accountId, nativeCallId);
  const nativeState = native.add(nativeCallId);
  const headers = { cookie: 'mb_session=' + cookie, 'x-csrf-token': identity.csrf };
  const call = await control(app, { headers, context }, 'prepare', 0);
  assert.equal(call.state, 'ringing');
  return {
    ...identity,
    nativeCallId,
    nativeState,
    headers,
    context: { ...context, call_id: call.id, expected_revision: call.revision },
  };
}

async function control(app, actor, action, revision) {
  const response = await fetch((await app.getUrl()) + '/api/v1/calls/control', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin, ...actor.headers },
    body: JSON.stringify({
      ...actor.context,
      action,
      expected_revision: revision,
      idempotency_key: randomUUID(),
    }),
  });
  assert.equal(response.status, 200);
  return response.json();
}

function bindControlProvider(app) {
  const provider = app.select(CallsModule).get(CallProvider, { strict: true });
  const observe = (context) =>
    Promise.resolve({
      context,
      support: true,
      connected: true,
      chatKind: 'direct',
      incomingCall: { providerCallId: incomingCalls.get(context.accountId), sequence: 1 },
    });
  const control = ({ record, effectId, effect }) => {
    assert.ok(effect === 'reject' || effect === 'hangup');
    return Promise.resolve({
      state: 'ended',
      providerCallId: record.providerCallId,
      sequence: record.lastEvidenceSequence + 1,
      leaseGeneration: record.leaseGeneration,
      accountGeneration: record.owner.accountGeneration,
      callId: record.id,
      effectId,
    });
  };
  Object.assign(provider, { reserve: undefined, bind: undefined, observe, control });
}

async function start(root) {
  const app = await NestFactory.create(root, { logger: false, abortOnError: false });
  const filter = app.get(DomainExceptionFilter);
  const logger = app.get(StructuredLogger);
  app.get(NestDiagnosticSink).write = (record) => {
    safeLogs.push(record);
  };
  app.use((req, res, next) => {
    const correlationId = filter.assignCorrelation(req);
    logger.observeHttp(res, correlationId, () => filter.errorCode(req));
    next();
  });
  app.useGlobalFilters(filter);
  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  await app.listen(0, '127.0.0.1');
  return app;
}

async function post(app, actor, method, options = {}) {
  const response = await fetch((await app.getUrl()) + '/api/v1/calls/media/' + method, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin, ...actor.headers, ...options.headers },
    body: JSON.stringify(options.body ?? actor.context),
  });
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const body = await response.json();
  if (typeof body.ticket === 'string') secrets.push(body.ticket);
  if (options.status !== undefined) {
    assert.equal(response.status, options.status);
    assert.equal(body.error?.code, options.code);
    assert.deepEqual(Object.keys(body), ['error']);
    assert.deepEqual(Object.keys(body.error).sort(), ['code', 'correlationId', 'message']);
    for (const secret of [actor.cookie, actor.csrf, actor.context.call_id, actor.nativeCallId]) {
      assert.ok(!JSON.stringify(body).includes(secret));
    }
  } else assert.equal(response.status, 200);
  return body;
}

async function persisted(actor) {
  const { rows } = await admin.query(
    'select kind, ticket_digest, lease_id, expires_at, to_jsonb(e)::text as witness from calls.media_epochs e where call_id=$1',
    [actor.context.call_id],
  );
  return rows;
}

async function httpControls(app, stock, owner, foreign) {
  const unavailable = { status: 503, code: 'DEPENDENCY_UNAVAILABLE' };
  const noResource = { status: 404, code: 'RESOURCE_UNAVAILABLE' };
  await verify(
    'stock ticket and renew fail closed without provider admission and leave no rows',
    async () => {
      await post(stock, owner, 'ticket', unavailable);
      await post(stock, owner, 'renew', unavailable);
      assert.equal((await persisted(owner)).length, 0);
    },
  );
  await verify('strict JSON, query and revision shape', async () => {
    for (const [path, body] of [
      ['ticket', { ...owner.context, ticket: 'caller-controlled' }],
      ['ticket', { ...owner.context, direction: undefined }],
      ['ticket?ticket=redacted', owner.context],
      ['renew', { ...owner.context, expected_revision: 0 }],
      ['renew', { ...owner.context, lease_id: randomUUID() }],
    ])
      await post(app, owner, path, { body, status: 400, code: 'VALIDATION_FAILED' });
  });
  await verify('exact HTTPS Origin and CSRF required', async () => {
    for (const headers of [{ origin: origin + '/' }, { origin: 'null' }, { 'x-csrf-token': '' }]) {
      await post(app, owner, 'ticket', { headers, status: 403, code: 'ACCESS_DENIED' });
    }
  });
  await verify('missing admission and unadmitted iframe bearer are rejected', async () => {
    for (const headers of [
      { cookie: '' },
      { authorization: 'Bearer fixture-full' },
      { authorization: 'Bearer fixture-dialog' },
    ])
      await post(app, owner, 'ticket', { headers, status: 401, code: 'AUTHENTICATION_REQUIRED' });
  });
  await verify('foreign tenant cannot see owner or revision', async () => {
    await post(app, foreign, 'ticket', {
      ...noResource,
      body: { ...owner.context, expected_revision: 9 },
    });
    await post(app, owner, 'ticket', {
      ...noResource,
      body: { ...owner.context, client_instance_id: randomUUID() },
    });
    await post(app, owner, 'ticket', {
      body: { ...owner.context, expected_revision: 9 },
      status: 409,
      code: 'VERSION_CONFLICT',
    });
  });
  await verify('unavailable native capability leaves no ticket', async () => {
    providerAdmitted = false;
    try {
      await post(app, owner, 'ticket', unavailable);
      assert.equal((await persisted(owner)).length, 0);
    } finally {
      providerAdmitted = true;
    }
  });
  await verify('ticket JSON is opaque, bounded and stored only as a digest', async () => {
    const before = Date.now();
    const issued = await post(app, owner, 'ticket');
    owner.nativeState.browserTicket = issued.ticket;
    assert.deepEqual(Object.keys(issued).sort(), ['expires_at', 'ticket']);
    assert.ok(
      typeof issued.ticket === 'string' && Buffer.from(issued.ticket, 'base64url').length === 32,
    );
    assert.ok(Date.parse(issued.expires_at) - before <= 32_000);
    const rows = await persisted(owner);
    assert.equal(rows.length, 1);
    assert.ok(rows[0].ticket_digest === createHash('sha256').update(issued.ticket).digest('hex'));
    assert.equal(rows[0].lease_id, null);
    assert.equal(rows[0].kind, 'ticket');
    assert.ok(
      [issued.ticket, owner.cookie, owner.csrf].every(
        (secret) => !rows[0].witness.includes(secret),
      ),
    );
    assert.equal(rows[0].expires_at.toISOString(), issued.expires_at);
    const counts = await admin.query(
      'select count(*)::int as count from calls.control_commands where tenant_id=$1',
      [owner.tenantId],
    );
    assert.deepEqual(counts.rows, [{ count: 1 }]);
  });
  await verify('renew rejects a valid owner without an acknowledged socket binding', async () => {
    await post(app, owner, 'renew', noResource);
    assert.equal((await persisted(owner))[0].kind, 'ticket');
  });
}

async function revokeScope({ tenantId }) {
  const [lock] = normalizeLocks(
    [
      {
        rank: 10,
        namespace: 'tenant-authority',
        tenantId,
        resourceId: tenantId,
        mode: 'exclusive',
      },
    ],
    tenantId,
  );
  await admin.query('begin');
  try {
    await admin.query('select pg_advisory_xact_lock($1,$2)', [lock.first, lock.second]);
    await admin.query(
      'update access.authority_revisions set access_revision=access_revision+1 where tenant_id=$1',
      [tenantId],
    );
    await admin.query('commit');
  } catch (error) {
    await admin.query('rollback');
    throw error;
  }
}

await admin.connect();
try {
  assert.equal((await readFile('/proc/net/route', 'utf8')).trim().split('\n').length, 1);
  const result = await admin.query('select current_database() as name, current_user as role');
  assert.deepEqual(result.rows, [{ name: database, role: 'mb4_fixture_admin' }]);
  currentCase = 'stock composition';
  native = await openNativeFixture(origin);
  const stock = await start(AppModule);
  currentCase = 'synthetic native composition';
  const app = await start(TestRoot);
  try {
    currentCase = 'seed authority';
    connections = app.get(ConnectionFacade);
    bindControlProvider(app);
    const encoded = await new PasswordCodecAdapter().hash('synthetic-calls-ingress-only');
    const owner = await seedCall(app, await seedIdentity(encoded));
    const foreign = await seedCall(app, await seedIdentity(encoded));
    secrets.push(
      owner.cookie,
      owner.csrf,
      owner.nativeCallId,
      owner.context.call_id,
      foreign.cookie,
      foreign.csrf,
    );
    await httpControls(app, stock, owner, foreign);
    if (process.env.MB4064_HTTP_ONLY !== '1') {
      await wsChecks({
        app,
        owner,
        foreign,
        origin,
        control,
        post,
        persisted,
        verify,
        seed: async () => seedCall(app, await seedIdentity(encoded)),
        revokeScope,
        expireTicket: (actor) =>
          admin.query(
            "update calls.media_epochs set expires_at=clock_timestamp()-interval '1 second' where call_id=$1",
            [actor.context.call_id],
          ),
      });
    }
    await verify(
      'stock structured HTTP logs carry no request headers, route IDs or raw credentials',
      async () => {
        assert.ok(safeLogs.length >= 15);
        const captured = JSON.stringify(safeLogs);
        assert.ok(secrets.every((secret) => !captured.includes(secret)));
        assert.ok(!captured.includes('mb-call-media.'));
      },
    );
    assert.deepEqual(native.errors, []);
  } finally {
    await app.close();
    await stock.close();
    await native.close();
  }
  process.stdout.write(
    JSON.stringify({ cases: cases.length, observations, providerEgress: 0 }) + '\n',
  );
} catch (error) {
  const location =
    error instanceof Error
      ? error.stack
          ?.split('\n')
          .find((line) => / at .*call-media-(?:ingress|ws-cases|native-fixture)\.mjs/.test(line))
      : '';
  const kind = error instanceof Error ? error.constructor.name : typeof error;
  const diagnostic =
    kind === 'UnknownDependenciesException'
      ? error.message.split('\n')[0]
      : typeof error.actual === 'number' && typeof error.expected === 'number'
        ? 'expected=' + error.expected + ' actual=' + error.actual
        : '';
  process.stderr.write(
    'FAIL ' + currentCase + ' ' + kind + ' ' + diagnostic + ' ' + (location ?? '') + '\n',
  );
  process.stderr.write(JSON.stringify({ privateWireFailures: native?.errors ?? [] }) + '\n');
  process.exitCode = 1;
} finally {
  await admin.end();
}
