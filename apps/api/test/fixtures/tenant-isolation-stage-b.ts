import { randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import {
  MessageBoxChangeWorkspaceLifecycleResponse,
  MessageBoxSessionCommandResponse,
  MessageBoxWorkspaceLifecycleResponse,
} from '@app/contracts';
import { openDatabaseFixture, type DatabaseFixture } from './database.js';
import { sessionCommand } from './session-race-support.js';
import type { Tenant, TenantIsolationCorpus } from './tenant-isolation-corpus.js';
import {
  changeMembership,
  createStaff,
  error,
  expectErrorCode,
  history,
  http,
  login,
  membership,
  read,
  session,
  subjectPath,
  update,
  type Actor,
  type RequestHeaders,
} from './tenant-isolation-fixture.js';
import { terminalOrigin } from './local-membership-terminal-session.js';
import { openSelfWorkflowFixture } from './membership-self-mutation-fault.js';

type Corpus = TenantIsolationCorpus;
type Case = readonly [title: string, execute: (corpus: Corpus) => Promise<void>];

async function withDatabase(verify: (database: DatabaseFixture) => Promise<void>): Promise<void> {
  const database = await openDatabaseFixture('generated');
  try {
    await verify(database);
  } finally {
    await database.close();
  }
}

function checkpoint(facts: object): void {
  const observation = { test: expect.getState().currentTestName, ...facts };
  process.stdout.write('MB4031_CASE ' + JSON.stringify(observation) + '\n');
}

async function disableMember(corpus: Corpus, owner: Actor, actor: Actor, version: string) {
  await changeMembership(owner.headers, actor.userId, {
    enabled: false,
    expectedConfigVersion: version,
  });
  const revoked = await corpus.storedMembership(actor);
  expect(revoked).toMatchObject({ userEnabled: false, membershipEnabled: false });
  expect(BigInt(revoked.authRevision)).toBe(BigInt(actor.authRevision) + 1n);
  return revoked;
}

async function expectNoAudit({ admin }: DatabaseFixture, tenantId: string, correlation: string) {
  const { rows } = await admin.query<{ count: number }>(
    'SELECT count(*)::int AS count FROM audit.events WHERE tenant_id=$1 AND correlation_id=$2',
    [tenantId, correlation],
  );
  expect(rows).toEqual([{ count: 0 }]);
}

async function revokePreparedMutation(corpus: Corpus, own: Tenant): Promise<void> {
  const { owner, current } = own;
  const { input, member } = await createStaff(owner, 'tenant_admin', [current.id]);
  const actor = await login(input);
  const { userId, tenantId, headers } = actor;
  const control = await changeMembership(headers, userId, {
    name: 'Authorized self update',
    expectedConfigVersion: member.configVersion,
  });
  const command = {
    userId,
    input: { name: 'Prepared self update', expectedConfigVersion: control.configVersion },
    correlationId: randomUUID(),
  };
  const fixture = await openSelfWorkflowFixture();
  const { workflow, executor } = fixture;
  try {
    const prepared = await workflow.prepare(
      {
        cookie: headers['cookie'],
        csrfToken: headers['x-csrf-token'],
        authorization: undefined,
        origin: terminalOrigin,
      },
      command,
    );
    try {
      expect(workflow.resolve(prepared)).toEqual({ tenantId, actorId: userId });
      const revoked = await disableMember(corpus, owner, actor, control.configVersion);
      await corpus.unchanged(async () => {
        const code = 'SESSION_UNAVAILABLE';
        await expect(executor.execute(prepared)).rejects.toMatchObject({ code });
        const patch = { ...command.input, expectedConfigVersion: revoked.configVersion };
        await expectErrorCode(update(headers, userId, patch), 401, code);
      });
      const { database } = fixture.terminal.seed;
      await expectNoAudit(database, tenantId, command.correlationId);
      expect((await membership(owner.headers, userId)).name).toBe(control.name);
      const revisions = [actor.authRevision, revoked.authRevision];
      checkpoint({ prepared: true, revisions, status: 401, effects: 0 });
    } finally {
      workflow.release(prepared);
    }
  } finally {
    await fixture.close();
  }
}

function command(headers: RequestHeaders, id: string, body: unknown): Promise<Response> {
  return http('POST', subjectPath(id, 'session-commands'), headers, body);
}

async function ledger({ admin }: DatabaseFixture, key: string): Promise<string[]> {
  const { rows } = await admin.query<{ binding: string }>(
    "SELECT concat_ws('/',tenant_id,actor_user_id,subject_id) AS binding FROM messaging.dialog_commands WHERE client_key=$1",
    [key],
  );
  return rows.map(({ binding }) => binding).sort();
}

async function ledgerIsolation(corpus: Corpus): Promise<void> {
  const { A, B } = corpus.tenants;
  const key = randomUUID();
  const body = sessionCommand({ idempotency_key: key });
  const actors = [
    [A, A.manager],
    [B, B.manager],
    [A, A.supervisor],
  ] as const;
  const requests = await Promise.all(
    actors.map(async ([tenant, actor]) => {
      const { id } = await corpus.freshSubject(tenant, 'conversation');
      return { actor, id, submit: (input = body) => command(actor.headers, id, input) };
    }),
  );
  const schema = MessageBoxSessionCommandResponse;
  const accepted = await Promise.all(requests.map(({ submit }) => read(submit(), 200, schema)));
  await corpus.unchanged(async () => {
    await Promise.all(
      requests.map(async ({ actor, id, submit }, index) => {
        expect(accepted[index]).toMatchObject({
          outcome: { subject_id: id, version: 1 },
          current: { subject_id: id, responsibility: { owner_user_id: actor.userId } },
        });
        expect(await read(submit(), 200, schema)).toEqual(accepted[index]);
        const changed = submit({ ...body, expected_version: 1 });
        await expectErrorCode(changed, 409, 'IDEMPOTENCY_CONFLICT');
      }),
    );
  });
  await withDatabase(async (database) => {
    const expected = requests.map(({ actor, id }) => [actor.tenantId, actor.userId, id].join('/'));
    expect(await ledger(database, key)).toEqual(expected.sort());
  });
  checkpoint({ tenantRows: [2, 1], replayEffects: 0 });
}

async function requestIsolation(corpus: Corpus): Promise<void> {
  const { A, B } = corpus.tenants;
  await withDatabase(async ({ admin }) => {
    const { rows } = await admin.query<{ externalId: string }>(
      'SELECT external_id AS "externalId" FROM messaging.messages WHERE id=ANY($1::uuid[])',
      [[A.visible, B.visible]],
    );
    expect(rows).toEqual([{ externalId: '12345' }, { externalId: '12345' }]);
  });
  const inspect = async (own: Tenant) => {
    const { items, subject_id: subjectId } = await history(own.manager.headers, own.subject.id);
    expect(subjectId).toBe(own.subject.id);
    expect(items.filter(({ kind }) => kind === 'message')).toMatchObject([
      { id: own.visible, external_message_id: '12345', account: { id: own.account.id } },
    ]);
    expect(items.every((item) => item.session_id === own.session)).toBe(true);
  };
  await corpus.unchanged(async () => {
    await inspect(A);
    await inspect(B);
    await Promise.all([inspect(B), inspect(A)]);
  });
  checkpoint({ sharedExternalIds: 1, isolatedProjections: 4, effects: 0 });
}

async function authorityUnavailable(corpus: Corpus): Promise<void> {
  const key = randomUUID(),
    body = sessionCommand({ idempotency_key: key });
  const requests = await Promise.all(
    Object.values(corpus.tenants).map(async (tenant) => {
      const { id } = await corpus.freshSubject(tenant, 'conversation'),
        headers = tenant.manager.headers;
      await session(headers, id);
      const path = subjectPath(id, 'session');
      return { get: () => http('GET', path, headers), post: () => command(headers, id, body) };
    }),
  );
  await withDatabase(async (database) => {
    const { admin } = database;
    await corpus.unchanged(async () => {
      await admin.query('BEGIN');
      try {
        await admin.query('LOCK TABLE identity.local_auth_sessions IN ACCESS EXCLUSIVE MODE');
        const affected = requests.flatMap(({ get, post }) => [get(), post()]);
        const responses = await Promise.all(affected);
        for (const response of responses) {
          await expectErrorCode(Promise.resolve(response), 503, 'DEPENDENCY_UNAVAILABLE');
        }
      } finally {
        await admin.query('ROLLBACK');
      }
    });
    expect(await ledger(database, key)).toEqual([]);
    const schema = MessageBoxSessionCommandResponse;
    await Promise.all(requests.map(({ post }) => read(post(), 200, schema)));
    expect(await ledger(database, key)).toHaveLength(2);
  });
  checkpoint({ dependencyFailures: 4, faultEffects: 0, recoveryLedgerRows: 2 });
}

async function revokedReplay(corpus: Corpus, own: Tenant): Promise<void> {
  const { owner, current } = own;
  const { member, input } = await createStaff(owner, 'manager', [current.id]);
  const actor = await login(input);
  const { id } = await corpus.freshSubject(own, 'conversation');
  const body = sessionCommand();
  const apply = () => command(actor.headers, id, body);
  const accepted = () => read(apply(), 200, MessageBoxSessionCommandResponse);
  expect(await accepted()).toEqual(await accepted());
  const set = (enabled: boolean, expectedConfigVersion: string) =>
    changeMembership(owner.headers, actor.userId, { enabled, expectedConfigVersion });
  const denied = () => corpus.unchanged(() => expectErrorCode(apply(), 401, 'SESSION_UNAVAILABLE'));
  const disabled = await set(false, member.configVersion);
  await denied();
  const restored = await set(true, disabled.configVersion);
  await denied();
  const fresh = await login(input);
  expect(fresh.sessionId).not.toBe(actor.sessionId);
  expect((await session(fresh.headers, id)).subject_id).toBe(id);
  const versions = [member.configVersion, disabled.configVersion, restored.configVersion];
  checkpoint({ versions, priorCommit: 1, replay: 401, effects: 0, freshLogin: 200 });
}

async function workspaceLifecycle(corpus: Corpus, own: Tenant, other: Tenant): Promise<void> {
  const path = (tenant: Tenant) => 'platform/workspaces/' + tenant.tenantId + '/lifecycle';
  const platform = corpus.platform,
    schema = MessageBoxWorkspaceLifecycleResponse;
  const get = (tenant: Tenant) => read(http('GET', path(tenant), platform), 200, schema);
  const change = (targetState: 'active' | 'suspended', expectedLifecycleRevision: number) =>
    read(
      http('PATCH', path(own), platform, { targetState, expectedLifecycleRevision }),
      200,
      MessageBoxChangeWorkspaceLifecycleResponse,
    );
  const { lifecycleRevision: revision } = await get(own);
  const outside = await get(other);
  const headers = own.manager.headers,
    id = own.subject.id;
  const projection = await session(headers, id);
  const { workspace: suspended } = await change('suspended', revision);
  expect(suspended.state).toBe('suspended');
  expect(suspended.lifecycleRevision).toBe(revision + 1);
  await corpus.unchanged(() =>
    expectErrorCode(http('GET', subjectPath(id, 'session'), headers), 404, 'RESOURCE_UNAVAILABLE'),
  );
  expect(await get(other)).toEqual(outside);
  const neighbor = await session(other.manager.headers, other.subject.id);
  expect(neighbor.subject_id).toBe(other.subject.id);
  const { workspace: resumed } = await change('active', revision + 1);
  expect(resumed.state).toBe('active');
  expect(resumed.lifecycleRevision).toBe(revision + 2);
  expect(await change('active', revision + 2)).toEqual({ changed: false, workspace: resumed });
  expect(await session(headers, id)).toEqual(projection);
  expect(await corpus.activeOwnerIds(own.tenantId)).toEqual([own.owner.userId]);
  checkpoint({
    revisions: [revision, revision + 1, revision + 2],
    neighborRevision: outside.lifecycleRevision,
  });
}

async function platformDeny(corpus: Corpus, own: Tenant): Promise<void> {
  const { id } = await corpus.freshSubject(own, 'conversation');
  const body = sessionCommand();
  const load = (headers?: RequestHeaders) => http('GET', subjectPath(id, 'session'), headers);
  const start = (headers: RequestHeaders = {}) => command(headers, id, body);
  await corpus.unchanged(async () => {
    expect(await error(load(corpus.platform), 401)).toEqual(await error(load(), 401));
    expect(await error(start(corpus.platform), 401)).toEqual(await error(start(), 401));
  });
  await read(start(own.manager.headers), 200, MessageBoxSessionCommandResponse);
  checkpoint({ platformRead: 401, platformWrite: 401, localWrite: 200 });
}

function both(
  group: string,
  title: string,
  run: (corpus: Corpus, own: Tenant, other: Tenant) => Promise<void>,
): Case[] {
  return (['A', 'B'] as const).map((key) => [
    group + ' ' + key + ' ' + title,
    (corpus) => run(corpus, corpus.tenants[key], corpus.tenants[key === 'A' ? 'B' : 'A']),
  ]);
}

export const stageBCases: readonly Case[] = [
  ...both('T06', 'declines prepared self update after disable', revokePreparedMutation),
  ['T07 stores one independent command per tenant and actor under the same key', ledgerIsolation],
  ['T07 isolates repeated and concurrent histories with the same external ID', requestIsolation],
  ['T08 denies both tenants during faulty authority lookup and recovers', authorityUnavailable],
  ...both('T08', 'denies old replay through membership re-enable', revokedReplay),
  ...both('T09', 'suspends and resumes only the selected workspace', workspaceLifecycle),
  ...both('T09', 'denies dialog content to platform session', platformDeny),
];
