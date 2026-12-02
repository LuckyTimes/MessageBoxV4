import { beforeAll, afterAll, beforeEach, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { WorkerFixture } from '../fixtures/outbound-worker-fixture.js';
let fixture: WorkerFixture;
beforeAll(async () => {
  fixture = await WorkerFixture.open();
});
beforeEach(async () => {
  await fixture.configure();
  fixture.transport.mode = 'accepted';
  fixture.transport.lookup = 'accepted';
});
afterAll(async () => {
  await fixture.close();
});
it('BIND-001 native target comes from exact committed conversation/identity strings and cannot change for that attempt', async () => {
  const job = await fixture.job();
  const sends = fixture.transport.sends.length;
  await fixture.outgoing.state.admin.query(
    "UPDATE messaging.conversations SET external_id=$3,identity=jsonb_set(identity,'{external_peer_id}',to_jsonb($4::text)) WHERE tenant_id=$1 AND id=$2",
    [
      job.seed.tenantId,
      job.command.conversation_id,
      '-9007199254740993',
      '0009007199254740995@lid',
    ],
  );
  expect((await fixture.execute(job)).ok).toBe(true);
  expect(fixture.transport.sends.at(-1)?.nativeTarget).toEqual({
    externalConversationId: '-9007199254740993',
    externalPeerId: '0009007199254740995@lid',
    chatKind: 'direct',
  });
  expect(fixture.transport.sends.length - sends).toBe(1);
});
it('BIND-002 committed target fingerprint rejects an altered target before a later no-initiation retry', async () => {
  const job = await fixture.job();
  const sends = fixture.transport.sends.length;
  await fixture.configure('not-ready');
  expect((await fixture.execute(job)).ok).toBe(true);
  await fixture.outgoing.state.admin.query(
    "UPDATE messaging.conversations SET identity=jsonb_set(identity,'{external_peer_id}',to_jsonb($3::text)) WHERE tenant_id=$1 AND id=$2",
    [job.seed.tenantId, job.command.conversation_id, 'different-target'],
  );
  await fixture.configure();
  await fixture.expire(job);
  expect((await fixture.execute(job)).ok).toBe(false);
  expect(fixture.transport.sends.length).toBe(sends);
});
it('BIND-003 missing legacy origin never acquires an arbitrary current login', async () => {
  const job = await fixture.job();
  const sends = fixture.transport.sends.length;
  await fixture.outgoing.state.admin.query(
    'UPDATE messaging.outgoing_outbox SET original_session_reference=NULL,original_command_key=NULL WHERE tenant_id=$1 AND id=$2',
    [job.seed.tenantId, job.seed.outboxId],
  );
  expect((await fixture.execute(job)).ok).toBe(false);
  expect((await fixture.snapshot(job)).status).toBe('queued');
  expect(fixture.transport.sends.length).toBe(sends);
});
it('BIND-004 well-shaped forged original-session integrity only routes and cannot authenticate work', async () => {
  const job = await fixture.job();
  const sends = fixture.transport.sends.length;
  const reference: unknown = JSON.parse(job.seed.reference);
  if (typeof reference !== 'object' || reference === null)
    throw new Error('Expected committed reference');
  expect(
    (
      await fixture.execute({
        ...job,
        seed: {
          ...job.seed,
          reference: JSON.stringify({ ...reference, integrity: '0'.repeat(64) }),
        },
      })
    ).ok,
  ).toBe(false);
  expect(fixture.transport.sends.length).toBe(sends);
});
it('BIND-005 complete multi-account owner resource and locks also survive same-key reconciliation', async () => {
  const job = await fixture.job();
  const sends = fixture.transport.sends.length;
  const account = fixture.outgoing.principals.sender.accountIds[1];
  if (!account) throw new Error('Second real account absent');
  const id = randomUUID();
  await fixture.outgoing.state.admin.query(
    `INSERT INTO messaging.conversations(id,tenant_id,subject_id,account_id,external_id,identity,kind) VALUES($1,$2,$3,$4,$6,$5,'direct')`,
    [
      id,
      job.seed.tenantId,
      job.seed.subjectId,
      account,
      { messenger: 'whatsapp', external_peer_id: id },
      id,
    ],
  );
  fixture.transport.mode = 'lost';
  expect((await fixture.execute(job)).ok).toBe(true);
  await fixture.expire(job);
  fixture.transport.mode = 'accepted';
  expect((await fixture.execute(job)).ok).toBe(true);
  expect((await fixture.snapshot(job)).status).toBe('accepted');
  expect(fixture.transport.sends.length - sends).toBe(1);
}, 20000);
it('BIND-006 mismatched by-key generation is rejected and cannot be used as accepted evidence', async () => {
  const job = await fixture.job();
  const sends = fixture.transport.sends.length;
  fixture.transport.mode = 'lost';
  expect((await fixture.execute(job)).ok).toBe(true);
  await fixture.expire(job);
  fixture.transport.lookup = 'mismatch';
  expect((await fixture.execute(job)).ok).toBe(false);
  expect((await fixture.snapshot(job)).status).toBe('unknown');
  fixture.transport.lookup = 'accepted';
  await fixture.expire(job);
  expect((await fixture.execute(job)).ok).toBe(true);
  expect(fixture.transport.sends.length - sends).toBe(1);
});
it('BIND-007 genuine delivered lookup is monotonic and never triggers another initiation', async () => {
  const job = await fixture.job();
  const sends = fixture.transport.sends.length;
  fixture.transport.mode = 'lost';
  expect((await fixture.execute(job)).ok).toBe(true);
  fixture.transport.lookup = 'delivered';
  await fixture.expire(job);
  expect((await fixture.execute(job)).ok).toBe(true);
  expect((await fixture.snapshot(job)).status).toBe('delivered');
  await fixture.expire(job);
  expect((await fixture.execute(job)).result).toBe('busy');
  expect(fixture.transport.sends.length - sends).toBe(1);
});

it('BIND-008 an unknown attempt without its original dispatch record cannot be reconciled', async () => {
  const job = await fixture.job();
  const sends = fixture.transport.sends.length;
  const lookups = fixture.transport.lookups.length;
  fixture.transport.mode = 'lost';
  expect(await fixture.execute(job)).toEqual({ ok: true, result: 'settled' });
  const original = await fixture.snapshot(job);
  expect(original.status).toBe('unknown');
  expect(original.dispatch).not.toBeNull();

  const db = fixture.outgoing.state.admin;
  await db.query(
    'UPDATE messaging.outgoing_outbox SET prepared_dispatch=NULL WHERE tenant_id=$1 AND id=$2',
    [job.seed.tenantId, job.seed.outboxId],
  );
  fixture.transport.mode = 'accepted';
  await fixture.restart();
  await fixture.expire(job);

  expect(await fixture.execute(job)).toMatchObject({
    ok: false,
    code: 'DEPENDENCY_UNAVAILABLE',
  });
  const denied = await fixture.snapshot(job);
  expect(denied).toMatchObject({
    status: 'unknown',
    messageStatus: 'unknown',
    key: original.key,
    attemptId: original.attemptId,
    initiations: original.initiations,
    dispatch: null,
  });
  expect(fixture.transport.lookups).toHaveLength(lookups);
  expect(fixture.transport.sends).toHaveLength(sends + 1);

  await db.query(
    'UPDATE messaging.outgoing_outbox SET prepared_dispatch=$3 WHERE tenant_id=$1 AND id=$2',
    [job.seed.tenantId, job.seed.outboxId, original.dispatch],
  );
  await fixture.expire(job);

  expect(await fixture.execute(job)).toEqual({ ok: true, result: 'settled' });
  expect(await fixture.snapshot(job)).toMatchObject({
    status: 'accepted',
    key: original.key,
    attemptId: original.attemptId,
    initiations: original.initiations,
    dispatch: original.dispatch,
  });
  expect(fixture.transport.lookups.slice(lookups)).toEqual([original.key]);
  expect(fixture.transport.sends).toHaveLength(sends + 1);
}, 20000);
