import { randomUUID } from 'node:crypto';
import { beforeAll, afterAll, expect, it } from 'vitest';
import { MessageBoxApiError, MessageBoxHistoryResponse } from '@app/contracts';
import { WorkerFixture } from '../fixtures/outbound-worker-fixture.js';
let fixture: WorkerFixture;
beforeAll(async () => {
  fixture = await WorkerFixture.open();
});
afterAll(async () => {
  await fixture.close();
});
it.each([
  [
    'user_disabled',
    'UPDATE identity.users SET enabled=$3 WHERE tenant_id=$1 AND id=$2',
    'UPDATE identity.users SET enabled=true WHERE tenant_id=$1 AND id=$2',
  ],
  [
    'membership_disabled',
    'UPDATE identity.memberships SET enabled=$3 WHERE tenant_id=$1 AND user_id=$2',
    'UPDATE identity.memberships SET enabled=true WHERE tenant_id=$1 AND user_id=$2',
  ],
])(
  'POLICY-001 %s after enqueue denies a worker without provider invocation',
  async (_name, deny, restore) => {
    const job = await fixture.job();
    const sends = fixture.transport.sends.length;
    const actor = fixture.outgoing.principals.sender;
    try {
      await fixture.outgoing.state.admin.query(deny, [actor.tenantId, actor.actorId, false]);
      expect((await fixture.execute(job)).ok).toBe(false);
      expect((await fixture.snapshot(job)).status).toBe('queued');
      expect(fixture.transport.sends.length).toBe(sends);
    } finally {
      await fixture.outgoing.state.admin.query(restore, [actor.tenantId, actor.actorId]);
    }
  },
);
it.each([
  [
    'disabled',
    'UPDATE connections.accounts SET enabled=false WHERE tenant_id=$1 AND id=$2',
    'UPDATE connections.accounts SET enabled=true WHERE tenant_id=$1 AND id=$2',
  ],
  [
    'archived',
    'UPDATE connections.accounts SET archived=true,enabled=false WHERE tenant_id=$1 AND id=$2',
    'UPDATE connections.accounts SET archived=false,enabled=true WHERE tenant_id=$1 AND id=$2',
  ],
  [
    'not_connected',
    'UPDATE connections.accounts SET native_connected=false WHERE tenant_id=$1 AND id=$2',
    'UPDATE connections.accounts SET native_connected=true WHERE tenant_id=$1 AND id=$2',
  ],
])('POLICY-002 current account %s blocks the committed intent', async (_name, deny, restore) => {
  const job = await fixture.job();
  const sends = fixture.transport.sends.length;
  try {
    await fixture.outgoing.state.admin.query(deny, [job.seed.tenantId, job.seed.accountId]);
    expect((await fixture.execute(job)).ok).toBe(false);
    expect(fixture.transport.sends.length).toBe(sends);
  } finally {
    await fixture.outgoing.state.admin.query(restore, [job.seed.tenantId, job.seed.accountId]);
  }
});
it('POLICY-003 selected-empty through genuine policy HTTP denies queued work', async () => {
  const job = await fixture.job();
  const sends = fixture.transport.sends.length;
  const actors = fixture.outgoing.principals;
  try {
    expect(
      (
        await fixture.outgoing.policy(actors.admin, actors.sender.actorId, 'send-policy', {
          policy: { mode: 'selected', accountIds: [] },
        })
      ).status,
    ).toBe(200);
    expect((await fixture.execute(job)).ok).toBe(false);
    expect(fixture.transport.sends.length).toBe(sends);
  } finally {
    expect(
      (
        await fixture.outgoing.policy(actors.admin, actors.sender.actorId, 'send-policy', {
          policy: { mode: 'inherit' },
        })
      ).status,
    ).toBe(200);
  }
});
it('POLICY-004 generation changed after enqueue cannot dispatch an old intent', async () => {
  const job = await fixture.job();
  const sends = fixture.transport.sends.length;
  await fixture.outgoing.state.admin.query(
    'UPDATE messaging.subjects SET dialog_generation=dialog_generation+1 WHERE tenant_id=$1 AND id=$2',
    [job.seed.tenantId, job.seed.subjectId],
  );
  expect((await fixture.execute(job)).ok).toBe(false);
  expect(fixture.transport.sends.length).toBe(sends);
});
it('POLICY-005 a forged actor or tenant selector never substitutes another original session', async () => {
  const job = await fixture.job();
  const sends = fixture.transport.sends.length;
  const actors = fixture.outgoing.principals;
  expect(
    (await fixture.execute({ ...job, seed: { ...job.seed, actorId: actors.admin.actorId } })).ok,
  ).toBe(false);
  expect(
    (await fixture.execute({ ...job, seed: { ...job.seed, tenantId: actors.foreign.tenantId } }))
      .ok,
  ).toBe(false);
  expect(fixture.transport.sends.length).toBe(sends);
});
it('POLICY-006 changed payload does not match the immutable original command fingerprint', async () => {
  const job = await fixture.job();
  const sends = fixture.transport.sends.length;
  await fixture.outgoing.state.admin.query(
    'UPDATE messaging.messages SET text=$3 WHERE tenant_id=$1 AND id=$2',
    [job.seed.tenantId, job.seed.messageId, 'tampered payload'],
  );
  expect((await fixture.execute(job)).ok).toBe(false);
  expect(fixture.transport.sends.length).toBe(sends);
});
it('POLICY-007 reference from a different committed intent is not job authority', async () => {
  const first = await fixture.job();
  const second = await fixture.job(fixture.outgoing.principals.admin);
  const sends = fixture.transport.sends.length;
  expect(
    (await fixture.execute({ ...first, seed: { ...first.seed, reference: second.seed.reference } }))
      .ok,
  ).toBe(false);
  expect(fixture.transport.sends.length).toBe(sends);
});
it.each(['operator', 'admin'] as const)(
  'POLICY-009 current %s can read the group history without owning the responsibility',
  async (role) => {
    const { client, principals } = fixture.outgoing;
    const job = await fixture.job();
    const history = await client.get(
      principals[role],
      'subjects/' + job.seed.subjectId + '/history',
    );

    expect(history.status).toBe(200);
    const timeline = MessageBoxHistoryResponse.parse(await history.json());
    expect(timeline.items).toContainEqual(expect.objectContaining({ id: job.seed.messageId }));
  },
  20000,
);

it.each(['operator', 'admin', 'foreign'] as const)(
  'POLICY-010 %s cannot use another actor’s origin to read delivery, retry or dispatch',
  async (role) => {
    const { client, principals, state } = fixture.outgoing;
    const job = await fixture.job();
    const actor = principals[role];
    const { messageId, attemptId } = job.seed;
    const scope = state.scope(principals.sender.tenantId, principals.sender.actorId, job.command);
    const before = await fixture.snapshot(job);
    const counts = await state.counts(scope);
    const sends = fixture.transport.sends.length;
    const lookups = fixture.transport.lookups.length;

    const read = await client.get(actor, 'messages/' + messageId + '/delivery');
    expect(read.status).toBe(404);
    expect(MessageBoxApiError.parse(await read.json()).error.code).toBe('RESOURCE_UNAVAILABLE');

    const retry = await client.post(actor, 'messages/' + messageId + '/retry', {
      subject_id: job.command.subject_id,
      account_id: job.command.account_id,
      conversation_id: job.command.conversation_id,
      session_id: job.command.session_id,
      expected_version: job.command.expected_version,
      expected_assignment_version: job.command.expected_assignment_version,
      dialog_generation: job.command.dialog_generation,
      expected_attempt_id: attemptId,
      idempotency_key: randomUUID(),
    });
    expect(retry.status).toBe(404);
    expect(MessageBoxApiError.parse(await retry.json()).error.code).toBe('RESOURCE_UNAVAILABLE');

    const dispatch = await fixture.execute({
      ...job,
      seed: { ...job.seed, tenantId: actor.tenantId, actorId: actor.actorId },
    });
    expect(dispatch.ok).toBe(false);
    expect(await fixture.snapshot(job)).toEqual(before);
    expect(await state.counts(scope)).toEqual(counts);
    expect(fixture.transport.lookups).toHaveLength(lookups);
    expect(fixture.transport.sends).toHaveLength(sends);
  },
  20000,
);

it('POLICY-008 actual original logout denies queued job even while another login remains active', async () => {
  const job = await fixture.job();
  const sends = fixture.transport.sends.length;
  expect(
    (await fixture.outgoing.client.post(fixture.outgoing.principals.sender, 'auth/logout', {}))
      .status,
  ).toBe(200);
  expect((await fixture.execute(job)).ok).toBe(false);
  expect(fixture.transport.sends.length).toBe(sends);
});
