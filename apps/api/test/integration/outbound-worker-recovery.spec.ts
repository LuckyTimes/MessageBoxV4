import { beforeAll, afterAll, expect, it } from 'vitest';
import { WorkerFixture, type WorkerJob } from '../fixtures/outbound-worker-fixture.js';
let fixture: WorkerFixture;
let closeFixture: (() => Promise<void>) | undefined;
beforeAll(async () => {
  fixture = await WorkerFixture.open();
  closeFixture = async () => {
    try {
      await fixture.closePeer();
    } finally {
      await fixture.close();
    }
  };
  await fixture.startPeer();
}, 30000);
afterAll(() => closeFixture?.());
it('WORKER-002 remote accept with lost answer becomes unknown then original-key reconciliation without second POST', async () => {
  const job = await fixture.job();
  const before = await fixture.snapshot(job);
  const sends = fixture.transport.sends.length;
  const lookups = fixture.transport.lookups.length;
  const effects = fixture.transport.native.size;
  fixture.transport.mode = 'lost';
  expect(await fixture.execute(job)).toEqual({ ok: true, result: 'settled' });
  const unknown = await fixture.snapshot(job);
  expect(unknown).toMatchObject({
    status: 'unknown',
    key: job.seed.messageId,
    attemptId: job.seed.attemptId,
    claim: '1',
    initiations: '1',
  });
  const originalPost = fixture.transport.sends.at(sends);
  expect(originalPost).toMatchObject({
    accountId: job.seed.accountId,
    attemptId: job.seed.attemptId,
    providerKey: job.seed.messageId,
  });
  expect(fixture.transport.native.size - effects).toBe(1);
  fixture.transport.mode = 'accepted';
  await fixture.restart();
  await fixture.expire(job);
  const recovery = executeUntil(fixture.transport.holdLookup(), job);
  try {
    await recovery.entered;
    const owner = await fixture.snapshot(job);
    expect(owner).toMatchObject({
      status: 'unknown',
      attemptId: job.seed.attemptId,
      key: unknown.key,
      claim: '2',
      leaseActive: true,
      initiations: '1',
    });
    expect(owner.claimId).toBeTruthy();
    expect(owner.claimId).not.toBe(unknown.claimId);
    expect(await fixture.execute(job, 'peer')).toEqual({ ok: true, result: 'busy' });
    expect(await fixture.snapshot(job)).toEqual(owner);
  } finally {
    fixture.transport.release();
  }
  expect(await recovery.result).toEqual({ ok: true, result: 'settled' });
  const after = await fixture.snapshot(job);
  expect(after).toMatchObject({
    status: 'accepted',
    attemptId: job.seed.attemptId,
    key: unknown.key,
    claim: '2',
    initiations: '1',
    author: before.author,
    session: before.session,
  });
  expect(after.dispatch).toEqual(unknown.dispatch);
  expect(fixture.transport.sends.slice(sends)).toEqual([originalPost]);
  expect(fixture.transport.lookups.slice(lookups)).toEqual([unknown.key]);
  expect(fixture.transport.native.size - effects).toBe(1);
}, 20000);
it('WORKER-003 crash after sending COMMIT before initiation never invents absence or blindly resends after restart', async () => {
  const job = await fixture.job();
  const sends = fixture.transport.sends.length;
  await fixture.configure('crash-after-commit');
  await expect(fixture.execute(job)).rejects.toThrow();
  expect((await fixture.snapshot(job)).status).toBe('sending');
  await fixture.restart(true);
  await fixture.expire(job);
  expect((await fixture.execute(job)).ok).toBe(false);
  expect((await fixture.snapshot(job)).status).toBe('sending');
  expect(fixture.transport.sends.length - sends).toBe(0);
}, 20000);
it('WORKER-004 process dies after remote acceptance; restarted worker queries same key and does not resend', async () => {
  const job = await fixture.job();
  const sends = fixture.transport.sends.length;
  await fixture.configure('crash-after-send');
  await expect(fixture.execute(job)).rejects.toThrow();
  expect((await fixture.snapshot(job)).status).toBe('sending');
  await fixture.restart(true);
  await fixture.expire(job);
  expect(await fixture.execute(job)).toEqual({ ok: true, result: 'settled' });
  expect((await fixture.snapshot(job)).status).toBe('accepted');
  expect(fixture.transport.sends.length - sends).toBe(1);
}, 20000);
it('WORKER-005 unknown and not-found remain reconcile-only across repeated process restarts', async () => {
  const job = await fixture.job();
  const sends = fixture.transport.sends.length;
  fixture.transport.mode = 'unknown';
  expect((await fixture.execute(job)).ok).toBe(true);
  await fixture.restart();
  await fixture.expire(job);
  expect((await fixture.execute(job)).ok).toBe(false);
  await fixture.restart();
  await fixture.expire(job);
  expect((await fixture.execute(job)).ok).toBe(false);
  expect((await fixture.snapshot(job)).status).toBe('unknown');
  expect(fixture.transport.sends.length - sends).toBe(1);
  fixture.transport.mode = 'accepted';
}, 20000);
it('WORKER-006 genuine gateway not-initiated stays queued and later current-authorized initiation retains the key', async () => {
  const job = await fixture.job();
  const sends = fixture.transport.sends.length;
  await fixture.configure('not-ready');
  expect((await fixture.execute(job)).ok).toBe(true);
  expect((await fixture.snapshot(job)).status).toBe('queued');
  expect(fixture.transport.sends.length - sends).toBe(0);
  await fixture.configure();
  await fixture.expire(job);
  expect((await fixture.execute(job)).ok).toBe(true);
  expect((await fixture.snapshot(job)).status).toBe('accepted');
  expect(fixture.transport.sends.at(-1)?.providerKey).toBe(job.seed.messageId);
  expect(fixture.transport.sends.length - sends).toBe(1);
}, 20000);
it('WORKER-007 unqualified MAX-like negative can never turn uncertainty into queued retry authority', async () => {
  const job = await fixture.job(fixture.outgoing.principals.sender, 2);
  const sends = fixture.transport.sends.length;
  const lookups = fixture.transport.lookups.length;
  const effects = fixture.transport.native.size;
  fixture.transport.mode = 'negative';
  try {
    expect(await fixture.execute(job)).toEqual({ ok: true, result: 'settled' });
    const unknown = await fixture.snapshot(job);
    expect(unknown).toMatchObject({
      status: 'unknown',
      key: job.seed.messageId,
      attemptId: job.seed.attemptId,
      initiations: '1',
    });
    await fixture.expire(job);
    expect(await fixture.execute(job)).toMatchObject({
      ok: false,
      code: 'DELIVERY_EVIDENCE_UNAVAILABLE',
    });
    expect(await fixture.snapshot(job)).toMatchObject({
      status: 'unknown',
      key: unknown.key,
      attemptId: unknown.attemptId,
      initiations: unknown.initiations,
    });
    expect(fixture.transport.sends.length - sends).toBe(1);
    expect(fixture.transport.lookups.slice(lookups)).toEqual([unknown.key]);
    expect(fixture.transport.native.size).toBe(effects);
  } finally {
    fixture.transport.mode = 'accepted';
  }
}, 20000);
it('WORKER-008 concurrent real claims dispatch once and preserve original origin and author', async () => {
  const job = await fixture.job();
  const sends = fixture.transport.sends.length;
  const before = await fixture.snapshot(job);
  const effects = fixture.transport.native.size;
  const lookups = fixture.transport.lookups.length;
  const dispatch = executeUntil(fixture.transport.holdSend(), job);
  try {
    await dispatch.entered;
    const owner = await fixture.snapshot(job);
    expect(owner).toMatchObject({
      status: 'sending',
      claim: '1',
      leaseActive: true,
      attemptId: job.seed.attemptId,
      key: job.seed.messageId,
      initiations: '1',
    });
    expect(owner.claimId).toBeTruthy();
    expect(await fixture.execute(job, 'peer')).toMatchObject({
      ok: false,
      code: 'TRANSACTION_BUSY',
    });
    expect(await fixture.snapshot(job)).toEqual(owner);
  } finally {
    fixture.transport.release();
  }
  expect(await dispatch.result).toEqual({ ok: true, result: 'settled' });
  expect(await fixture.execute(job)).toEqual({ ok: true, result: 'busy' });
  const after = await fixture.snapshot(job);
  expect(after).toMatchObject({
    status: 'accepted',
    claim: '1',
    attemptId: job.seed.attemptId,
    key: before.key,
    initiations: '1',
    author: before.author,
    session: before.session,
  });
  expect(fixture.transport.sends.slice(sends)).toEqual([
    expect.objectContaining({
      accountId: job.seed.accountId,
      attemptId: job.seed.attemptId,
      providerKey: before.key,
    }),
  ]);
  expect(fixture.transport.native.size - effects).toBe(1);
  expect(fixture.transport.lookups).toHaveLength(lookups);
}, 20000);

it('WORKER-009 a held claim does not block another tenant with the same provider-local dialog', async () => {
  const own = await fixture.job();
  const foreign = await fixture.job(fixture.outgoing.principals.foreign);
  const externalId = '9007199254740993';
  const sends = fixture.transport.sends.length;
  const lookups = fixture.transport.lookups.length;
  const effects = fixture.transport.native.size;
  expect(own.seed.tenantId).not.toBe(foreign.seed.tenantId);
  const dialogs = await fixture.outgoing.state.admin.query(
    `UPDATE messaging.conversations SET external_id=$3,
      identity=jsonb_set(identity,'{external_peer_id}',to_jsonb($3::text))
      WHERE (tenant_id=$1 AND id=$2) OR (tenant_id=$4 AND id=$5)`,
    [
      own.seed.tenantId,
      own.command.conversation_id,
      externalId,
      foreign.seed.tenantId,
      foreign.command.conversation_id,
    ],
  );
  expect(dialogs.rowCount).toBe(2);

  fixture.transport.mode = 'lost';
  expect(await fixture.execute(own)).toEqual({ ok: true, result: 'settled' });
  expect(await fixture.snapshot(own)).toMatchObject({ status: 'unknown' });
  fixture.transport.mode = 'accepted';
  await fixture.expire(own);
  const recovery = executeUntil(fixture.transport.holdLookup(), own);
  try {
    await recovery.entered;
    const owner = await fixture.snapshot(own);
    expect(owner).toMatchObject({ status: 'unknown', claim: '2', leaseActive: true });
    expect(await fixture.execute(foreign, 'peer')).toEqual({ ok: true, result: 'settled' });
    expect(await fixture.snapshot(foreign)).toMatchObject({ status: 'accepted', claim: '1' });
    expect(await fixture.snapshot(own)).toEqual(owner);
  } finally {
    fixture.transport.release();
  }

  expect(await recovery.result).toEqual({ ok: true, result: 'settled' });
  expect(await fixture.snapshot(own)).toMatchObject({ status: 'accepted', claim: '2' });
  const nativeTarget = { externalConversationId: externalId, externalPeerId: externalId };
  expect(fixture.transport.sends.slice(sends)).toMatchObject([
    { tenantId: own.seed.tenantId, providerKey: own.seed.messageId, nativeTarget },
    { tenantId: foreign.seed.tenantId, providerKey: foreign.seed.messageId, nativeTarget },
  ]);
  expect(fixture.transport.lookups.slice(lookups)).toEqual([own.seed.messageId]);
  expect(fixture.transport.native.size - effects).toBe(2);
}, 20000);

function executeUntil(barrier: Promise<void>, job: WorkerJob) {
  const result = fixture.execute(job);
  const endedEarly = result.then((value) => {
    throw new Error(
      'Worker returned before reaching the transport barrier: ' + JSON.stringify(value),
    );
  });
  return { entered: Promise.race([barrier, endedEarly]), result };
}
