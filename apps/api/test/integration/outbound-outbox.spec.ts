import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { writeFile } from 'node:fs/promises';
import type { TransactionScope, LockPlan } from '#platform/database/transaction-scope';
import type { OutgoingNativeFixture } from '../fixtures/outgoing-native-fixture.js';
import { openOutboundOutboxFixture } from '../fixtures/outbound-outbox-fixture.js';
import type { PolicyScenario } from '../fixtures/user-group-policy.js';
import { PostgresOutboundOutbox } from '../../src/modules/messaging/infrastructure/outbound-outbox-adapter.js';
import type {
  OutboundClaim,
  OutboundClaimRequest,
} from '../../src/modules/messaging/domain/outbound-outbox.js';

let fixture: OutgoingNativeFixture | undefined;
let request: OutboundClaimRequest;
const observations: Readonly<Record<string, unknown>>[] = [];
function current(): OutgoingNativeFixture {
  if (!fixture) throw new Error('Outbox fixture unavailable');
  return fixture;
}
function repository(): PostgresOutboundOutbox {
  const services = current().access.services;
  return new PostgresOutboundOutbox(services.runner, services.database);
}
function locks(actor: PolicyScenario, input = request): LockPlan {
  const tenantId = actor.tenantId;
  return [
    { rank: 10, namespace: 'tenant-authority', tenantId, resourceId: tenantId, mode: 'shared' },
    {
      rank: 20,
      namespace: 'connections-account',
      tenantId,
      resourceId: input.accountId,
      mode: 'shared',
    },
    {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId,
      resourceId: input.subjectId,
      mode: 'exclusive',
    },
    {
      rank: 40,
      namespace: 'messaging-message',
      tenantId,
      resourceId: input.messageId,
      mode: 'exclusive',
    },
    {
      rank: 50,
      namespace: 'messaging-outbox',
      tenantId,
      resourceId: input.outboxId,
      mode: 'exclusive',
    },
  ];
}
async function run<T>(
  work: (scope: TransactionScope) => Promise<T>,
  actor = current().principals.sender,
  plan = locks(actor),
): Promise<T> {
  const { authentication, runner } = current().access.services;
  if (!actor.cookie.startsWith('mb_session=')) throw new Error('Invalid synthetic cookie');
  const proof = await authentication.verifyCookie(actor.cookie.slice('mb_session='.length));
  return runner.run({ admission: proof, operationId: randomUUID(), locks: plan }, work);
}
async function claim(input = request): Promise<OutboundClaim> {
  const value = await run((scope) => repository().claim(scope, input));
  if (!value) throw new Error('Expected durable claim');
  return value;
}
async function expire(): Promise<void> {
  await current().state.admin.query(
    "UPDATE messaging.outgoing_outbox SET claimed_at=clock_timestamp()-interval '2 seconds',lease_expires_at=clock_timestamp()-interval '1 second' WHERE tenant_id=$1 AND id=$2",
    [current().principals.sender.tenantId, request.outboxId],
  );
}
async function snapshot() {
  const result = await current().state.admin.query(
    'SELECT o.claim_revision::text AS revision,o.initiation_count::text AS count,a.provider_key::text AS key,a.status,a.revision::text AS "attemptRevision",m.status AS "messageStatus",m.author,m.session_id::text AS session FROM messaging.outgoing_outbox o JOIN messaging.send_attempts a ON a.tenant_id=o.tenant_id AND a.id=o.current_attempt_id JOIN messaging.messages m ON m.tenant_id=o.tenant_id AND m.id=o.message_id WHERE o.tenant_id=$1 AND o.id=$2',
    [current().principals.sender.tenantId, request.outboxId],
  );
  return z
    .object({
      revision: z.string(),
      count: z.string(),
      key: z.uuid(),
      status: z.string(),
      attemptRevision: z.string(),
      messageStatus: z.string(),
      author: z.unknown(),
      session: z.uuid(),
    })
    .parse(result.rows[0]);
}
beforeAll(async () => {
  fixture = await openOutboundOutboxFixture();
});
beforeEach(async () => {
  const f = current();
  const command = await f.command();
  const accepted = await f.accept(f.principals.sender, command);
  const result = await f.state.admin.query(
    'SELECT id FROM messaging.outgoing_outbox WHERE tenant_id=$1 AND message_id=$2',
    [f.principals.sender.tenantId, accepted.message_id],
  );
  request = {
    outboxId: z.object({ id: z.uuid() }).parse(result.rows[0]).id,
    subjectId: command.subject_id,
    accountId: command.account_id,
    messageId: accepted.message_id,
    claimId: randomUUID(),
    leaseMilliseconds: 60000,
  };
});
afterAll(async () => {
  try {
    await writeFile(
      new URL(
        '../../../../.cache/messagebox-v4/MB4-047/whole-task-20261116/storage-observations.json',
        import.meta.url,
      ),
      JSON.stringify(
        {
          boundary: 'real HTTP enqueue and PG storage only; no worker admission/dispatch proof',
          observations,
        },
        null,
        2,
      ) + '\n',
    );
  } finally {
    await fixture?.close();
  }
});

it('OUTBOX-001 claims actual atomic HTTP intent without changing sender, key or outcome', async () => {
  const before = await snapshot();
  const value = await claim();
  expect(value.action).toBe('authorize_send');
  expect(value.providerKey).toBe(before.key);
  expect(value.claimRevision).toBe(1);
  expect(await snapshot()).toEqual({ ...before, revision: '1' });
  observations.push({ case: 'OUTBOX-001', state: 'queued', claimRevision: 1, initiations: 0 });
});
it('OUTBOX-002 concurrent claims have exactly one storage winner', async () => {
  const values = await Promise.all([
    run((scope) => repository().claim(scope, { ...request, claimId: randomUUID() })),
    run((scope) => repository().claim(scope, { ...request, claimId: randomUUID() })),
  ]);
  expect(values.filter((value) => value !== null)).toHaveLength(1);
  expect((await snapshot()).revision).toBe('1');
});
it('OUTBOX-003 expired pre-initiation claim retains key and fences the late owner', async () => {
  const first = await claim();
  await expire();
  const second = await claim({ ...request, claimId: randomUUID() });
  expect(second.claimRevision).toBe(first.claimRevision + 1);
  expect(second.providerKey).toBe(first.providerKey);
  expect(await run((scope) => repository().markSending(scope, first))).toBe(false);
  expect((await snapshot()).count).toBe('0');
});
it('OUTBOX-004 committed sending is uncertain and cannot be initiated twice', async () => {
  const first = await claim();
  expect(await run((scope) => repository().markSending(scope, first))).toBe(true);
  expect(await run((scope) => repository().markSending(scope, first))).toBe(false);
  const after = await snapshot();
  expect(after).toMatchObject({
    status: 'sending',
    messageStatus: 'sending',
    count: '1',
    attemptRevision: '1',
  });
  await expire();
  const recovered = await claim({ ...request, claimId: randomUUID() });
  expect(recovered.action).toBe('reconcile');
  expect(recovered.providerKey).toBe(first.providerKey);
  expect(await run((scope) => repository().markSending(scope, recovered))).toBe(false);
  expect((await snapshot()).count).toBe('1');
  observations.push({ case: 'OUTBOX-004', action: 'reconcile', initiations: 1, providerPosts: 0 });
});
it('OUTBOX-005 claim rollback leaves no partial claim or sending boundary', async () => {
  const before = await snapshot();
  await expect(
    run(async (scope) => {
      const value = await repository().claim(scope, request);
      if (!value) throw new Error('Claim not acquired');
      expect(await repository().markSending(scope, value)).toBe(true);
      throw new Error('controlled rollback');
    }),
  ).rejects.toThrow('controlled rollback');
  expect(await snapshot()).toEqual(before);
  expect((await claim()).claimRevision).toBe(1);
});
it('OUTBOX-006 repository reconstruction preserves lease and attempts after restart', async () => {
  const first = await claim();
  expect(
    await run((scope) =>
      new PostgresOutboundOutbox(
        current().access.services.runner,
        current().access.services.database,
      ).claim(scope, { ...request, claimId: randomUUID() }),
    ),
  ).toBeNull();
  await expire();
  expect((await claim({ ...request, claimId: randomUUID() })).providerKey).toBe(first.providerKey);
});
it('OUTBOX-007 same-tenant different actor cannot claim the original send', async () => {
  const actor = current().principals.admin;
  expect(await run((scope) => repository().claim(scope, request), actor)).toBeNull();
  expect((await snapshot()).revision).toBe('0');
});
it('OUTBOX-008 foreign tenant cannot claim substituted message, account or outbox', async () => {
  const actor = current().principals.foreign;
  expect(await run((scope) => repository().claim(scope, request), actor)).toBeNull();
  expect((await snapshot()).revision).toBe('0');
});
it('OUTBOX-009 missing locks and copied or closed scopes fail without mutation', async () => {
  await expect(run((scope) => repository().claim(scope, request), undefined, [])).rejects.toThrow();
  await expect(run((scope) => repository().claim({ ...scope }, request))).rejects.toThrow();
  let closed: TransactionScope | undefined;
  await run(async (scope) => {
    closed = scope;
    return Promise.resolve();
  });
  if (!closed) throw new Error('Missing closed scope');
  await expect(repository().claim(closed, request)).rejects.toThrow();
  expect((await snapshot()).revision).toBe('0');
});
it.each(['accepted', 'delivered', 'failed'] as const)(
  'OUTBOX-010 terminal %s is never claimed or downgraded',
  async (status) => {
    await current().state.admin.query(
      'UPDATE messaging.send_attempts SET status=$3 WHERE tenant_id=$1 AND message_id=$2',
      [current().principals.sender.tenantId, request.messageId, status],
    );
    expect(await run((scope) => repository().claim(scope, request))).toBeNull();
    expect((await snapshot()).status).toBe(status);
  },
);
it('OUTBOX-011 persisted unknown never returns send permission or resets to queued', async () => {
  await current().state.admin.query(
    "UPDATE messaging.send_attempts SET status='unknown' WHERE tenant_id=$1 AND message_id=$2",
    [current().principals.sender.tenantId, request.messageId],
  );
  const value = await claim();
  expect(value.action).toBe('reconcile');
  expect(await run((scope) => repository().markSending(scope, value))).toBe(false);
  expect((await snapshot()).status).toBe('unknown');
});
it('OUTBOX-012 current attempt revision mismatch denies stale markSending', async () => {
  const value = await claim();
  await current().state.admin.query(
    'UPDATE messaging.send_attempts SET revision=revision+1 WHERE tenant_id=$1 AND message_id=$2',
    [current().principals.sender.tenantId, request.messageId],
  );
  expect(await run((scope) => repository().markSending(scope, value))).toBe(false);
  expect((await snapshot()).count).toBe('0');
});
it('OUTBOX-013 invalid lease rejects before any SQL or claim change', async () => {
  for (const leaseMilliseconds of [0, -1, 0.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])
    await expect(
      run((scope) => repository().claim(scope, { ...request, leaseMilliseconds })),
    ).rejects.toThrow('Outbound lease');
  expect((await snapshot()).revision).toBe('0');
});
it('OUTBOX-014 revoke of genuine admission blocks storage access without replacement principal', async () => {
  const actor = current().principals.sender;
  await current().state.admin.query(
    'UPDATE identity.local_auth_sessions SET revoked_at=now() WHERE tenant_id=$1 AND id=$2',
    [actor.tenantId, actor.sessionId],
  );
  try {
    await expect(run((scope) => repository().claim(scope, request))).rejects.toThrow();
    expect((await snapshot()).revision).toBe('0');
  } finally {
    await current().state.admin.query(
      'UPDATE identity.local_auth_sessions SET revoked_at=NULL WHERE tenant_id=$1 AND id=$2',
      [actor.tenantId, actor.sessionId],
    );
  }
});
it('OUTBOX-015 nonqueued canonical outcome cannot partially advance an attempt', async () => {
  const value = await claim();
  await current().state.admin.query(
    "UPDATE messaging.messages SET status='delivered' WHERE tenant_id=$1 AND id=$2",
    [current().principals.sender.tenantId, request.messageId],
  );
  expect(await run((scope) => repository().markSending(scope, value))).toBe(false);
  expect(await snapshot()).toMatchObject({
    count: '0',
    status: 'queued',
    messageStatus: 'delivered',
  });
});
