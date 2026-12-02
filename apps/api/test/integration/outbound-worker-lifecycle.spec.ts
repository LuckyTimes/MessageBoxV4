import { beforeAll, afterAll, expect, it } from 'vitest';
import { WorkerFixture } from '../fixtures/outbound-worker-fixture.js';
let fixture: WorkerFixture;
beforeAll(async () => {
  fixture = await WorkerFixture.open();
});
afterAll(async () => {
  await fixture.close();
});
it('LIFE-001 current account generation rejects an earlier committed origin before native initiation', async () => {
  const job = await fixture.job();
  const sends = fixture.transport.sends.length;
  await fixture.outgoing.state.admin.query(
    'UPDATE connections.accounts SET account_generation=account_generation+1 WHERE tenant_id=$1 AND id=$2',
    [job.seed.tenantId, job.seed.accountId],
  );
  expect((await fixture.execute(job)).ok).toBe(false);
  expect(fixture.transport.sends.length).toBe(sends);
});
it('LIFE-002 current suspended tenant rejects a genuine saved original-session proof', async () => {
  const job = await fixture.job();
  const sends = fixture.transport.sends.length;
  try {
    await fixture.outgoing.state.admin.query(
      "UPDATE workspaces.workspaces SET state='suspended' WHERE id=$1",
      [job.seed.tenantId],
    );
    expect((await fixture.execute(job)).ok).toBe(false);
    expect(fixture.transport.sends.length).toBe(sends);
  } finally {
    await fixture.outgoing.state.admin.query(
      "UPDATE workspaces.workspaces SET state='active' WHERE id=$1",
      [job.seed.tenantId],
    );
  }
});
it('LIFE-003 persisted selected-empty remains a denial for an owner/tenant administrator', async () => {
  const actor = fixture.outgoing.principals.admin;
  const job = await fixture.job(actor);
  const sends = fixture.transport.sends.length;
  try {
    await fixture.outgoing.state.admin.query(
      "UPDATE access.user_send_policies SET mode='selected' WHERE tenant_id=$1 AND user_id=$2",
      [actor.tenantId, actor.actorId],
    );
    await fixture.outgoing.state.admin.query(
      'DELETE FROM access.user_send_accounts WHERE tenant_id=$1 AND user_id=$2',
      [actor.tenantId, actor.actorId],
    );
    expect((await fixture.execute(job)).ok).toBe(false);
    expect(fixture.transport.sends.length).toBe(sends);
  } finally {
    await fixture.outgoing.state.admin.query(
      "UPDATE access.user_send_policies SET mode='inherit' WHERE tenant_id=$1 AND user_id=$2",
      [actor.tenantId, actor.actorId],
    );
  }
});
it('LIFE-006 a synthetic MAX readiness outage preserves the key and resumes with one Send', async () => {
  const job = await fixture.job(fixture.outgoing.principals.sender, 2);
  const initial = await fixture.snapshot(job);
  const sends = fixture.transport.sends.length;
  const lookups = fixture.transport.lookups.length;
  const effects = fixture.transport.native.size;

  await fixture.configure('not-ready');
  expect((await fixture.execute(job)).ok).toBe(true);
  expect(await fixture.snapshot(job)).toMatchObject({
    status: 'queued',
    key: initial.key,
    attemptId: initial.attemptId,
  });
  expect(fixture.transport.sends).toHaveLength(sends);
  expect(fixture.transport.native.size).toBe(effects);

  await fixture.configure();
  await fixture.expire(job);
  expect((await fixture.execute(job)).ok).toBe(true);
  expect(await fixture.snapshot(job)).toMatchObject({
    status: 'accepted',
    key: initial.key,
    attemptId: initial.attemptId,
    author: initial.author,
  });
  expect(fixture.transport.sends).toHaveLength(sends + 1);
  expect(fixture.transport.sends.at(-1)?.providerKey).toBe(initial.key);
  expect(fixture.transport.native.size).toBe(effects + 1);
  expect(fixture.transport.lookups).toHaveLength(lookups);
}, 20000);

it('LIFE-007 a recovered synthetic MAX backend cannot send after the original actor loses Send access', async () => {
  const { admin, sender } = fixture.outgoing.principals;
  const job = await fixture.job(sender, 2);
  const sends = fixture.transport.sends.length;
  const lookups = fixture.transport.lookups.length;
  const effects = fixture.transport.native.size;

  await fixture.configure('not-ready');
  expect((await fixture.execute(job)).ok).toBe(true);
  const waiting = await fixture.snapshot(job);
  expect(waiting.status).toBe('queued');

  try {
    expect(
      (
        await fixture.outgoing.policy(admin, sender.actorId, 'send-policy', {
          policy: { mode: 'selected', accountIds: [] },
        })
      ).status,
    ).toBe(200);
    await fixture.configure();
    await fixture.expire(job);
    expect((await fixture.execute(job)).ok).toBe(false);
    expect(await fixture.snapshot(job)).toMatchObject({
      status: 'queued',
      key: waiting.key,
      attemptId: waiting.attemptId,
      initiations: waiting.initiations,
    });
    expect(fixture.transport.sends).toHaveLength(sends);
    expect(fixture.transport.lookups).toHaveLength(lookups);
    expect(fixture.transport.native.size).toBe(effects);
  } finally {
    await fixture.configure();
    expect(
      (
        await fixture.outgoing.policy(admin, sender.actorId, 'send-policy', {
          policy: { mode: 'inherit' },
        })
      ).status,
    ).toBe(200);
  }
}, 20000);

it('LIFE-004 actual owning group-policy HTTP revocation after enqueue denies background send', async () => {
  const job = await fixture.job();
  const sends = fixture.transport.sends.length;
  const actors = fixture.outgoing.principals;
  expect((await fixture.outgoing.groups(actors.admin, actors.sender.actorId, [])).status).toBe(200);
  expect((await fixture.execute(job)).ok).toBe(false);
  expect(fixture.transport.sends.length).toBe(sends);
});
it('LIFE-005 changed current credential revision denies the original session rather than choosing another login', async () => {
  const actor = fixture.outgoing.principals.admin;
  const job = await fixture.job(actor);
  const sends = fixture.transport.sends.length;
  await fixture.outgoing.state.admin.query(
    'UPDATE identity.password_credentials SET credential_revision=credential_revision+1 WHERE tenant_id=$1 AND user_id=$2',
    [actor.tenantId, actor.actorId],
  );
  expect((await fixture.execute(job)).ok).toBe(false);
  expect(fixture.transport.sends.length).toBe(sends);
});
