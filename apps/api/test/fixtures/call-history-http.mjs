import 'reflect-metadata';
import assert from 'node:assert/strict';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { admittedPolicyReceipt } from './user-policy-runtime-admission.mjs';
import { createServer } from 'node:http';
import { VersioningType } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { MessageBoxHistoryResponse, MessageBoxHistoryResponseWithCalls } from '@app/contracts';
import pg from 'pg';
import { AppModule } from '../../dist/app.module.js';
import { ProviderInboundRegistration } from '../../dist/modules/connections/index.js';
import { CurrentInboundAccounts } from '../../dist/modules/connections/infrastructure/provider-inbound-accounts.js';
import { LocalAuthenticationFacade } from '../../dist/modules/identity/index.js';
import {
  createLocalCredential,
  parseLocalCredential,
} from '../../dist/modules/identity/infrastructure/local-auth-adapter.js';
import {
  deriveLocalSessionCsrf,
  hashLocalCsrf,
} from '../../dist/modules/identity/infrastructure/local-auth-csrf.js';
import { PasswordCodecAdapter } from '../../dist/modules/identity/infrastructure/password-codec.adapter.js';
import {
  InboundRuntimeRegistrationFacade,
  registerContactBodyParsers,
} from '../../dist/modules/messaging/index.js';
import { TransactionRunner } from '../../dist/platform/database/transaction-runner.js';
import { DomainExceptionFilter } from '../../dist/platform/http/errors.js';

const profile = 'v3:c5148946340d06c9549ea3a539daab723c88fad5:telegram';
const observed = '2026-01-02T03:04:05.001234Z';
const ended = '2026-01-02T03:04:06.001234Z';
const futureMessageTime = '2090-01-02T03:04:05.001234Z';
const peer = '9007199254740993';

function fixtureUrl(value, role) {
  const url = new URL(value);
  assert.equal(url.host, '127.0.0.1:15433');
  assert.equal(url.pathname, '/mb4_synthetic_verify');
  assert.equal(url.username, role);
  return url.href;
}

function source() {
  const routes = new WeakMap();
  let issuer;
  function resolve(ref) {
    const route = routes.get(ref);
    if (!route) throw new Error('Unregistered synthetic journal');
    return route;
  }
  return {
    bindIssuer(admission) {
      assert.equal(issuer, undefined);
      issuer = admission;
    },
    resolve,
    requireCurrent: (_scope, ref) => {
      assert.ok(issuer);
      return Promise.resolve(resolve(ref));
    },
    reference(origin) {
      const ref = Object.freeze({});
      routes.set(ref, {
        purpose: 'native_account_inbound',
        origin,
        runtimeEpoch: 'synthetic-065',
        expiresAt: new Date(Date.now() + 60_000).toISOString(),
      });
      return ref;
    },
  };
}

function snapshot(changes = {}) {
  return {
    call_id: randomUUID(),
    generation: randomUUID(),
    external_conversation_id: peer,
    revision: 1,
    direction: 'inbound',
    state: 'ringing',
    created_at: observed,
    started_at: observed,
    active_at: null,
    ended_at: null,
    duration_ms: null,
    outcome: null,
    evidence: 'none',
    ...changes,
  };
}

function terminal(prior, changes = {}) {
  return {
    ...prior,
    revision: prior.revision + 1,
    state: 'ended',
    ended_at: ended,
    outcome: 'interrupted',
    evidence: 'process_restart',
    ...changes,
  };
}

function event(actor, payload) {
  return {
    kind: 'call',
    schema_version: '1',
    event_id: randomUUID(),
    account_id: actor.binding.nativeAccountId,
    occurred_at: payload.ended_at ?? observed,
    payload,
  };
}

async function start(states) {
  const referenceSource = source();
  const server = createServer(async (request, response) => {
    try {
      const { pathname, searchParams } = new URL(request.url, 'http://fixture.invalid');
      const [, version, accounts, nativeId, events, ack] = pathname.split('/');
      const state = states.get(nativeId);
      assert.equal(version, 'v1');
      assert.equal(accounts, 'accounts');
      assert.ok(state);
      assert.equal(request.headers.authorization, 'Bearer synthetic-journal');
      if (events === 'creation-order') {
        response.end(JSON.stringify({ status: 'unknown' }));
        return;
      }
      assert.equal(events, 'events');
      if (ack === 'ack') {
        const chunks = [];
        for await (const chunk of request) chunks.push(chunk);
        const { cursor } = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        assert.equal(cursor, state.page.next_cursor);
        await state.beforeAck?.();
        state.acks += 1;
        if (state.loseAck) {
          response.destroy();
          return;
        }
        response.end(JSON.stringify({ acknowledged_cursor: cursor }));
      } else {
        state.cursor = searchParams.get('cursor');
        await state.beforePoll?.();
        response.end(JSON.stringify(state.page));
      }
    } catch (error) {
      response.statusCode = 500;
      response.end();
      process.stderr.write(String(error) + '\n');
    }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const app = await NestFactory.create(AppModule, { logger: false, abortOnError: false });
  registerContactBodyParsers(app);
  app.useGlobalFilters(app.get(DomainExceptionFilter));
  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  const register = app.get(ProviderInboundRegistration);
  register.registerTelegram(async (origin) => {
    const state = states.get(origin.nativeAccountId);
    if (!state || state.accountId !== origin.accountId || state.tenantId !== origin.tenantId)
      return undefined;
    return {
      ...state.binding,
      provider: 'telegram',
      origin: 'http://127.0.0.1:' + server.address().port,
      serviceCredential: 'synthetic-journal',
    };
  });
  for (const provider of ['whatsapp', 'max'])
    register.register({
      provider,
      poll: async ({ nativeAccountId }) => states.get(nativeAccountId).page,
      acknowledge: async ({ nativeAccountId }, cursor) => {
        states.get(nativeAccountId).acks += 1;
        return { acknowledged_cursor: cursor };
      },
    });
  await app.listen(0, '127.0.0.1');
  return {
    app,
    base: await app.getUrl(),
    close: async () => {
      await app.close();
      await new Promise((resolve) => server.close(resolve));
    },
    async credential(actor) {
      const { tenantId, accountId, cookie } = actor;
      const admission = await app.get(LocalAuthenticationFacade).verifyCookie(cookie);
      const { origin } = await app.get(TransactionRunner).run(
        {
          admission,
          operationId: randomUUID(),
          locks: [
            {
              rank: 10,
              namespace: 'tenant-authority',
              tenantId,
              resourceId: tenantId,
              mode: 'shared',
            },
            {
              rank: 20,
              namespace: 'connections-account',
              tenantId,
              resourceId: accountId,
              mode: 'shared',
            },
          ],
        },
        (scope) => app.get(CurrentInboundAccounts).capture(scope, accountId),
      );
      return app.get(InboundRuntimeRegistrationFacade).register({
        sourceId: 'mb4-065-test-source',
        source: referenceSource,
        reference: referenceSource.reference(origin),
      });
    },
  };
}

async function seed(admin, states, encoded, { provider = 'telegram', role = 'manager' } = {}) {
  const tenantId = randomUUID(),
    actorId = randomUUID(),
    membershipId = randomUUID();
  const groupId = randomUUID(),
    accountId = randomUUID(),
    conversationId = randomUUID();
  const subjectId = randomUUID();
  const cookie = createLocalCredential(tenantId);
  const cookieHash = Buffer.from(parseLocalCredential(cookie).credentialHash, 'hex');
  const binding = {
    connectorId: 'synthetic-call-history',
    companyId: tenantId,
    nativeAccountId: randomUUID(),
    credentialRef: 'synthetic-journal-ref',
    profile,
  };
  await admin.query(
    "INSERT INTO workspaces.workspaces(id,provisioning_operation_id,state,lifecycle_revision) VALUES($1,$2,'active',1)",
    [tenantId, randomUUID()],
  );
  await admin.query(
    "INSERT INTO identity.users(id,tenant_id,email,name,enabled) VALUES($1,$2,$3,'Synthetic history actor',true)",
    [actorId, tenantId, actorId + '@example.invalid'],
  );
  await admin.query(
    'INSERT INTO identity.memberships(id,tenant_id,user_id,role,enabled,has_owner_grant,config_version,membership_revision,auth_revision) VALUES($1,$2,$3,$4,true,false,1,1,1)',
    [membershipId, tenantId, actorId, role],
  );
  await admin.query(
    'INSERT INTO identity.password_credentials(id,tenant_id,user_id,encoded_hash,credential_revision) VALUES($1,$2,$3,$4,1)',
    [randomUUID(), tenantId, actorId, encoded],
  );
  await admin.query(
    "INSERT INTO identity.local_auth_sessions(id,tenant_id,user_id,membership_id,token_hash,csrf_hash,credential_revision,auth_revision,membership_revision,row_version,expires_at) VALUES($1,$2,$3,$4,$5,$6,1,1,1,1,now()+interval '1 hour')",
    [
      randomUUID(),
      tenantId,
      actorId,
      membershipId,
      cookieHash,
      hashLocalCsrf(deriveLocalSessionCsrf(cookie)),
    ],
  );
  await admin.query(
    'INSERT INTO access.authority_revisions(id,tenant_id,access_revision) VALUES($1,$2,1)',
    [randomUUID(), tenantId],
  );
  await admin.query(
    "INSERT INTO access.groups(id,tenant_id,name,config_version) VALUES($1,$2,'Synthetic history group',1)",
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
    "INSERT INTO connections.accounts(id,tenant_id,provider,name,enabled,archived,config_version,account_generation,native_binding,native_connected,accept_messages_after) VALUES($1,$2,$3,'Synthetic history account',true,false,1,1,$4,true,'2020-01-01')",
    [accountId, tenantId, provider, binding],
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
    "INSERT INTO messaging.subjects(id,tenant_id,kind,display_name,current_group_id,dialog_generation) VALUES($1,$2,'contact','Synthetic history subject',$3,7)",
    [subjectId, tenantId, groupId],
  );
  await admin.query(
    "INSERT INTO messaging.contacts(id,tenant_id,phones) VALUES($1,$2,'[]'::jsonb)",
    [subjectId, tenantId],
  );
  await admin.query(
    "INSERT INTO messaging.conversations(id,tenant_id,subject_id,account_id,external_id,identity,kind) VALUES($1,$2,$3,$4,$5,$6,'direct')",
    [
      conversationId,
      tenantId,
      subjectId,
      accountId,
      peer,
      {
        messenger: provider,
        external_peer_id: peer,
        username: null,
        phone: null,
      },
    ],
  );
  const actor = {
    tenantId,
    actorId,
    membershipId,
    cookie,
    groupId,
    accountId,
    conversationId,
    subjectId,
    binding,
    acks: 0,
    page: null,
  };
  states.set(binding.nativeAccountId, actor);
  return actor;
}

async function history(api, actor, query = {}, subjectId = actor.subjectId, expected = 200) {
  const response = await fetch(
    api.base +
      '/api/v1/subjects/' +
      subjectId +
      '/history?' +
      new URLSearchParams({ include_calls: '1', ...query }),
    { headers: { cookie: 'mb_session=' + actor.cookie } },
  );
  const body = await response.json();
  assert.equal(response.status, expected, JSON.stringify(body));
  if (expected !== 200) return body.error.code;
  assert.equal(response.headers.get('cache-control'), 'no-store');
  return MessageBoxHistoryResponseWithCalls.parse(body);
}

async function dialogBearer(api, admin, actor) {
  const { tenantId, actorId, membershipId, subjectId } = actor;
  const integrationId = randomUUID(),
    mappingId = randomUUID(),
    id = randomUUID();
  const parentOrigin = 'https://parent.history.example.invalid';
  const launch = 'mbdc1.' + tenantId + '.' + id + '.' + randomBytes(32).toString('base64url');
  const hash = (value) => createHash('sha256').update(value).digest('hex');
  const expiresAt = new Date(Date.now() + 120_000).toISOString();
  const state = {
    id,
    tenantId,
    integrationId,
    mappingId,
    userId: actorId,
    integrationRevision: 1,
    mappingRevision: 1,
    subject: 'synthetic-user',
    parentOrigin,
    subjectId,
    scopeRevision: 1,
    accessConfigVersion: 1,
    codeHash: hash(launch),
    tokenHash: null,
    expiresAt,
    assertionExpiresAt: expiresAt,
    consumed: false,
    revoked: false,
    local: {
      membershipId,
      membershipRevision: '1',
      credentialRevision: '1',
      authRevision: '1',
      lifecycleRevision: 1,
      role: 'manager',
    },
  };
  await admin.query(
    'INSERT INTO integrations.configurations(id,tenant_id,config,enabled,revision,token_hash) VALUES($1,$2,$3,true,1,$4)',
    [
      integrationId,
      tenantId,
      {
        name: 'Synthetic history integration',
        issuer: 'synthetic',
        cabinetAudience: null,
        dialogAudience: 'dialog',
        keys: [],
        origins: [parentOrigin],
        logoutMode: 'bounded',
      },
      hash(randomUUID()),
    ],
  );
  await admin.query(
    'INSERT INTO integrations.mappings(id,tenant_id,integration_id,subject,user_id,enabled,revision) VALUES($1,$2,$3,$4,$5,true,1)',
    [mappingId, tenantId, integrationId, state.subject, actorId],
  );
  await admin.query(
    'INSERT INTO integrations.dialog_launches(id,tenant_id,integration_id,code_hash,payload,expires_at) VALUES($1,$2,$3,$4,$5,$6)',
    [id, tenantId, integrationId, state.codeHash, state, expiresAt],
  );
  const origin = 'https://history.example.invalid';
  const response = await fetch(api.base + '/api/v1/dialog-embed/exchange', {
    method: 'POST',
    headers: { origin, 'content-type': 'application/json' },
    body: JSON.stringify({ code: launch, reference: id }),
  });
  const result = await response.json();
  assert.equal(response.status, 200, JSON.stringify(result.error));
  assert.match(result.bearer, /^mbdb1\./u);
  return { id, origin, bearer: result.bearer };
}

async function embedHistory(api, binding, query = {}, options = {}) {
  const { status = 200, revision = '1', extra = {} } = options;
  const response = await fetch(
    api.base + '/api/v1/dialog-embed/history?' + new URLSearchParams(query),
    {
      headers: {
        origin: binding.origin,
        authorization: 'Bearer ' + binding.bearer,
        'x-messagebox-scope-revision': revision,
        ...extra,
      },
    },
  );
  const body = await response.json();
  assert.equal(response.status, status, JSON.stringify(body));
  if (status !== 200) {
    assert.deepEqual(Object.keys(body), ['error']);
    return body.error.code;
  }
  assert.equal(response.headers.get('cache-control'), 'no-store');
  return query.include_calls === '1'
    ? MessageBoxHistoryResponseWithCalls.parse(body)
    : MessageBoxHistoryResponse.parse(body);
}

async function assertDialogHistory(api, admin, actor, foreign, expectedLines) {
  const binding = await dialogBearer(api, admin, actor);
  const basic = await embedHistory(api, binding);
  assert.equal(basic.subject_id, actor.subjectId);
  assert.deepEqual(lines(basic), []);
  const withCalls = await embedHistory(api, binding, { include_calls: '1' });
  assert.equal(withCalls.subject_id, actor.subjectId);
  assert.deepEqual(lines(withCalls), expectedLines);
  await embedHistory(
    api,
    binding,
    { include_calls: '1', subject_id: foreign.subjectId },
    { status: 400 },
  );
  const otherBinding = await dialogBearer(api, admin, foreign);
  const other = await embedHistory(api, otherBinding, { include_calls: '1' });
  await embedHistory(
    api,
    binding,
    {
      include_calls: '1',
      cursor: other.newer_cursor,
      direction: 'newer',
    },
    { status: 409 },
  );
  await embedHistory(
    api,
    binding,
    { include_calls: '1' },
    {
      status: 403,
      extra: { cookie: 'mb_session=' + actor.cookie },
    },
  );
  await admin.query(
    "UPDATE integrations.dialog_launches SET payload=payload || jsonb_build_object('scopeRevision',2) WHERE id=$1",
    [binding.id],
  );
  await embedHistory(api, binding, { include_calls: '1' }, { status: 409 });
  await embedHistory(api, binding, { include_calls: '1' }, { revision: '2' });
  await embedHistory(
    api,
    binding,
    {
      include_calls: '1',
      cursor: withCalls.newer_cursor,
      direction: 'newer',
    },
    { status: 409, revision: '2' },
  );
  await admin.query(
    "UPDATE integrations.dialog_launches SET payload=payload || jsonb_build_object('revoked',true) WHERE id=$1",
    [binding.id],
  );
  await embedHistory(api, binding, { include_calls: '1' }, { status: 410, revision: '2' });
}

async function poll(api, actor, items, credential, expected = 201) {
  actor.page = { items, next_cursor: randomUUID(), has_more: false };
  const { status, body } = await sendPoll(api, credential);
  assert.equal(status, expected, JSON.stringify(body));
  return body;
}

async function sendPoll(api, credential) {
  const response = await fetch(api.base + '/api/v1/service/inbound/poll', {
    method: 'POST',
    headers: { authorization: 'Bearer ' + credential, 'content-type': 'application/json' },
    body: '{}',
  });
  return { status: response.status, body: await response.json() };
}

function lines(page) {
  return page.items.filter(({ kind }) => kind === 'call_started' || kind === 'call_ended');
}

async function stored(admin, actor) {
  const { rows } = await admin.query(
    `SELECT h.call_id, h.native_generation, h.subject_id, h.session_id, h.history_group_id,
    v.revision, v.snapshot, v.start_stamp::text, v.end_stamp::text FROM messaging.call_histories h
    JOIN messaging.call_history_revisions v ON h.tenant_id=v.tenant_id AND h.id=v.history_id
    WHERE h.tenant_id=$1 ORDER BY v.revision, h.id`,
    [actor.tenantId],
  );
  return rows;
}

async function dialog(api, actor, path, body) {
  const request =
    body === undefined
      ? {}
      : {
          method: 'POST',
          body: JSON.stringify(body),
        };
  const response = await fetch(api.base + '/api/v1/' + path, {
    ...request,
    headers: {
      cookie: 'mb_session=' + actor.cookie,
      origin: 'https://history.example.invalid',
      'content-type': 'application/json',
      'x-csrf-token': deriveLocalSessionCsrf(actor.cookie),
    },
  });
  const result = await response.json();
  assert.equal(response.status, 200, JSON.stringify(result));
  return result;
}

async function assertAssociation(api, admin, actor, credential) {
  const subject = 'subjects/' + actor.subjectId;
  const started = snapshot();
  await poll(api, actor, [event(actor, started)], credential);
  const state = await dialog(api, actor, subject + '/session');
  const opened = await dialog(api, actor, subject + '/session-commands', {
    action: 'start',
    idempotency_key: randomUUID(),
    group_id: actor.groupId,
    expected_version: state.subject_version,
    expected_assignment_version: state.assignment_version,
    dialog_generation: state.dialog_generation,
  });
  const sessionId = opened.current.responsibility.session_id;
  assert.equal((await stored(admin, actor))[0].session_id, sessionId);
  const targetGroup = randomUUID();
  await admin.query(
    "INSERT INTO access.groups(id,tenant_id,name,config_version) VALUES($1,$2,'Synthetic new group',1)",
    [targetGroup, actor.tenantId],
  );
  const transferred = await dialog(api, actor, subject + '/transfers', {
    target_group_id: targetGroup,
    idempotency_key: randomUUID(),
    expected_version: opened.current.subject_version,
    expected_assignment_version: opened.current.assignment_version,
    dialog_generation: opened.current.dialog_generation,
  });
  assert.equal(transferred.current.current_group_id, targetGroup);
  const bound = await dialog(api, actor, 'conversations/' + actor.conversationId + '/bind', {
    source_subject_id: actor.subjectId,
    account_id: actor.accountId,
    expected_source_version: transferred.current.subject_version,
    expected_source_assignment_version: transferred.current.assignment_version,
    expected_source_generation: transferred.current.dialog_generation,
    idempotency_key: randomUUID(),
    target: { kind: 'new', display_name: 'Synthetic bound history', phones: [] },
  });
  assert.equal(bound.status, 'bound');
  const newSubject = bound.outcome.target_subject_id;
  await poll(api, actor, [event(actor, terminal(started))], credential);
  const rows = await stored(admin, actor);
  assert.deepEqual(
    rows.map(({ subject_id, session_id, history_group_id }) => [
      subject_id,
      session_id,
      history_group_id,
    ]),
    [
      [newSubject, sessionId, actor.groupId],
      [newSubject, sessionId, actor.groupId],
    ],
  );
  assert.deepEqual(
    lines(await history(api, actor, {}, newSubject)).map(({ kind }) => kind),
    ['call_started', 'call_ended'],
  );
}

async function deletion(api, actor, operation) {
  const subject = api.base + '/api/v1/subjects/' + actor.subjectId;
  const cookie = 'mb_session=' + actor.cookie;
  const preview = await fetch(subject + '/deletion-preview?operation=' + operation, {
    headers: { cookie },
  });
  const plan = await preview.json();
  assert.equal(preview.status, 200, JSON.stringify(plan));
  const result = await fetch(subject + '/deletion-commands', {
    method: 'POST',
    headers: {
      cookie,
      origin: 'https://history.example.invalid',
      'x-csrf-token': deriveLocalSessionCsrf(actor.cookie),
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      operation,
      idempotency_key: randomUUID(),
      deletion_version: plan.deletion_version,
    }),
  });
  const outcome = await result.json();
  assert.equal(result.status, 200, JSON.stringify(outcome));
  assert.equal(outcome.outcome.operation, operation);
}

async function run(admin) {
  const states = new Map();
  const encoded = await new PasswordCodecAdapter().hash('Synthetic call history password only');
  let api = await start(states);
  try {
    const a = await seed(admin, states, encoded);
    let credential = await api.credential(a);
    const [inbound, interrupted] = JSON.parse(await readFile(process.env.MB4_065_JOURNAL, 'utf8'));
    const first = event(a, inbound);
    const finish = event(a, interrupted);
    a.beforeAck = async () => {
      assert.equal((await stored(admin, a)).length, 1);
      const receipt = await admin.query(
        'SELECT count(*)::int AS count FROM messaging.call_history_receipts WHERE tenant_id=$1',
        [a.tenantId],
      );
      assert.equal(receipt.rows[0].count, 1);
    };
    assert.deepEqual(await poll(api, a, [first], credential), {
      status: 'acknowledged',
      events: 1,
    });
    a.beforeAck = null;
    const initial = await history(api, a);
    assert.deepEqual(
      lines(initial).map((line) => line.kind),
      ['call_started'],
    );
    assert.equal(lines(initial)[0].occurred_at, '2026-01-02T03:04:05.001234+00:00');
    a.loseAck = true;
    assert.equal((await poll(api, a, [finish], credential)).status, 'unknown');
    await api.close();
    api = undefined;
    api = await start(states);
    credential = await api.credential(a);
    a.loseAck = false;
    await poll(api, a, [finish], credential);
    const refreshed = lines(
      await history(api, a, { cursor: initial.newer_cursor, direction: 'newer' }),
    );
    assert.deepEqual(
      refreshed.map(({ kind, direction, outcome }) => [kind, direction, outcome]),
      [['call_ended', 'inbound', 'interrupted']],
    );
    assert.equal((await stored(admin, a)).length, 2);
    process.stdout.write(
      'PASS inbound start/end, committed before ACK, lost ACK and process restart\n',
    );

    const outbound = snapshot({ direction: 'outbound', call_id: inbound.call_id });
    const outboundEnd = terminal(outbound, { outcome: 'local_ended', evidence: 'local_hangup' });
    await poll(
      api,
      a,
      [event(a, outboundEnd), event(a, outbound), event(a, outboundEnd)],
      credential,
    );
    const after = lines(await history(api, a));
    assert.deepEqual(
      after.slice(-2).map(({ kind, direction, outcome }) => [kind, direction, outcome]),
      [
        ['call_started', 'outbound', null],
        ['call_ended', 'outbound', 'local_ended'],
      ],
    );
    assert.ok(after[2].order_key[0] < after[3].order_key[0]);
    assert.equal((await stored(admin, a)).length, 3);
    process.stdout.write(
      'PASS terminal-first, independent generation, stale replay and exact duplicate\n',
    );

    const b = await seed(admin, states, encoded);
    const bKey = await api.credential(b);
    await poll(api, b, [event(b, inbound)], bKey);
    assert.equal((await stored(admin, b)).length, 1);
    await history(api, b, {}, a.subjectId, 404);
    await assertDialogHistory(api, admin, a, b, after);
    process.stdout.write(
      'PASS dialog history opt-in, ordinary response, foreign scope/cursor, mixed credentials, revision and revoke\n',
    );

    const newCall = snapshot();
    const badOld = { ...inbound, direction: 'outbound' };
    const acks = a.acks;
    const failed = await poll(api, a, [event(a, newCall), event(a, badOld)], credential, 409);
    assert.equal(failed.error.code, 'VERSION_CONFLICT');
    assert.equal(a.acks, acks);
    assert.equal((await stored(admin, a)).length, 3);
    const badInbox = await admin.query(
      "SELECT count(*)::int AS count FROM messaging.inbound_inbox WHERE tenant_id=$1 AND envelope#>>'{payload,call_id}'=$2",
      [a.tenantId, newCall.call_id],
    );
    assert.equal(badInbox.rows[0].count, 0);
    process.stdout.write(
      'PASS foreign tenant denied, conflict with superseded revision rolls back whole page\n',
    );

    const c = await seed(admin, states, encoded);
    const cKey = await api.credential(c);
    const unstarted = snapshot({ started_at: null, state: 'prepared' });
    const preparation = terminal(unstarted, {
      direction: 'outbound',
      outcome: 'preparation_only',
      evidence: 'never_started',
    });
    const unknown = snapshot({ external_conversation_id: '99999999999' });
    await poll(
      api,
      c,
      [
        event(c, preparation),
        event(c, terminal({ ...unstarted, call_id: randomUUID() })),
        event(c, unknown),
      ],
      cKey,
    );
    assert.equal((await stored(admin, c)).length, 2);
    assert.deepEqual(lines(await history(api, c)), []);
    const bad = event(c, terminal(snapshot(), { outcome: 'completed', evidence: 'ambiguous_end' }));
    const cAcks = c.acks;
    await poll(api, c, [bad], cKey, 409);
    assert.equal(c.acks, cAcks);
    assert.equal((await stored(admin, c)).length, 2);
    for (const provider of ['whatsapp', 'max']) {
      const actor = await seed(admin, states, encoded, { provider });
      await poll(api, actor, [event(actor, inbound)], await api.credential(actor));
      assert.deepEqual(await stored(admin, actor), []);
    }
    process.stdout.write(
      'PASS unknown peer, preparation-only, never-started, false completion and WA/MAX history exclusion\n',
    );

    const mixed = await seed(admin, states, encoded);
    const mixedKey = await api.credential(mixed);
    const ids = [
      mixed.tenantId,
      mixed.subjectId,
      mixed.conversationId,
      mixed.accountId,
      mixed.groupId,
    ];
    await admin.query(
      `INSERT INTO messaging.messages(id,tenant_id,subject_id,conversation_id,account_id,external_id,
      history_group_id,direction,source,author,text,occurred_at) SELECT gen_random_uuid(),$1,$2,$3,$4,i::text,
      $5,'inbound','history','{"kind":"peer","user_id":null,"display_name":"Synthetic peer"}'::jsonb,'synthetic message',$6::timestamptz FROM generate_series(1,50) i`,
      [...ids, futureMessageTime],
    );
    const baseline = await history(api, mixed);
    assert.equal(baseline.items.length, 50);
    const facts = Array.from({ length: 25 }, () => event(mixed, terminal(snapshot())));
    await poll(api, mixed, facts, mixedKey);
    const mixedPage = await history(api, mixed);
    assert.equal(mixedPage.items.length, 100);
    assert.equal(new Set(mixedPage.items.map(({ id }) => id)).size, 100);
    const newer = await history(api, mixed, { cursor: baseline.newer_cursor, direction: 'newer' });
    assert.equal(lines(newer).length, 50);
    assert.equal(newer.items.length, 50);
    assert.equal(
      (await stored(admin, mixed)).filter(
        (row) => row.history_group_id === mixed.groupId && row.session_id === null,
      ).length,
      25,
    );
    await admin.query('DELETE FROM access.user_groups WHERE tenant_id=$1 AND user_id=$2', [
      mixed.tenantId,
      mixed.actorId,
    ]);
    await admin.query(
      'UPDATE access.authority_revisions SET access_revision=access_revision+1 WHERE tenant_id=$1',
      [mixed.tenantId],
    );
    await history(
      api,
      mixed,
      { cursor: mixedPage.newer_cursor, direction: 'newer' },
      mixed.subjectId,
      404,
    );
    process.stdout.write(
      'PASS mixed 50+50 and late refresh after future-dated message floor, cursor revoked\n',
    );
    const racing = await seed(admin, states, encoded);
    const racingKey = await api.credential(racing);
    const racingEvent = event(racing, terminal(snapshot()));
    const entered = Promise.withResolvers();
    const released = Promise.withResolvers();
    racing.beforePoll = () => {
      entered.resolve();
      return released.promise;
    };
    const accepted = poll(api, racing, [racingEvent], racingKey);
    await entered.promise;
    const competing = sendPoll(api, racingKey);
    released.resolve();
    await accepted;
    const second = await competing;
    assert.ok(second.status === 201 || second.status === 409, JSON.stringify(second.body));
    assert.equal(racing.acks, second.status === 201 ? 2 : 1);
    assert.equal((await stored(admin, racing)).length, 1);
    assert.deepEqual(
      lines(await history(api, racing)).map(({ kind }) => kind),
      ['call_started', 'call_ended'],
    );
    process.stdout.write('PASS concurrent polls serialize one durable terminal revision\n');

    const associated = await seed(admin, states, encoded, { role: 'tenant_admin' });
    await assertAssociation(api, admin, associated, await api.credential(associated));
    process.stdout.write(
      'PASS Start attaches pending history and transfer/bind preserve session/group on a late terminal revision\n',
    );

    const purged = await seed(admin, states, encoded, { role: 'tenant_admin' });
    const purgeKey = await api.credential(purged);
    const purgeStart = snapshot();
    const purgeEvent = event(purged, purgeStart);
    await poll(api, purged, [purgeEvent], purgeKey);
    await deletion(api, purged, 'archive');
    const archived = lines(await history(api, purged));
    assert.deepEqual(
      archived.map(({ kind }) => kind),
      ['call_started'],
    );
    assert.equal((await stored(admin, purged))[0].history_group_id, purged.groupId);
    await deletion(api, purged, 'purge');
    assert.deepEqual(lines(await history(api, purged)), []);
    assert.deepEqual(await stored(admin, purged), []);
    const purgeAcks = purged.acks;
    await poll(api, purged, [event(purged, terminal(purgeStart)), purgeEvent], purgeKey, 409);
    assert.deepEqual(await stored(admin, purged), []);
    assert.equal(purged.acks, purgeAcks);
    process.stdout.write(
      'PASS archive retains history and HTTP purge suppresses late revision and prior inbox replay\n',
    );
  } finally {
    await api?.close();
  }
}

const bootstrap = fixtureUrl(process.env.DATABASE_BOOTSTRAP_URL, 'mb4_fixture_admin');
// The exact-spec runner strips DATABASE_URL. Only use the attested synthetic
// runtime that belongs to the explicitly selected bootstrap connection.
if (process.env.DATABASE_URL === undefined) {
  const { manifest } = await admittedPolicyReceipt();
  if (
    manifest.generatedBatch !== '052_003' ||
    fixtureUrl(manifest.adminUrl, 'mb4_fixture_admin') !== bootstrap
  )
    throw new Error('Call history fixture target mismatch');
  process.env.DATABASE_URL = manifest.runtimeUrl;
}
fixtureUrl(process.env.DATABASE_URL, 'mb4_runtime');
const admin = new pg.Client({ connectionString: bootstrap });
await admin.connect();
try {
  assert.equal(
    (await admin.query('SELECT current_database() AS name')).rows[0].name,
    'mb4_synthetic_verify',
  );
  await run(admin);
} finally {
  await admin.end();
}
