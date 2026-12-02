import { z } from 'zod';
import { beforeAll, afterAll, beforeEach, expect, it } from 'vitest';
import { WorkerFixture } from '../fixtures/outbound-worker-fixture.js';
let fixture: WorkerFixture;
beforeAll(async () => {
  fixture = await WorkerFixture.open();
});
afterAll(async () => {
  fixture.transport.release();
  await fixture.close();
});
beforeEach(async () => {
  await fixture.configure();
});
it('FENCE-001 actual claimed commit crash before sending is recoverable by one authorized initiation', async () => {
  const job = await fixture.job();
  const sends = fixture.transport.sends.length;
  await fixture.configure('crash-after-claim');
  await expect(fixture.execute(job)).rejects.toThrow();
  expect((await fixture.snapshot(job)).status).toBe('queued');
  await fixture.restart(true);
  await fixture.expire(job);
  expect((await fixture.execute(job)).ok).toBe(true);
  expect(fixture.transport.sends.length - sends).toBe(1);
}, 20000);
it('FENCE-002 accepted staged outcome rolls back on failure then same-key lookup recovers without a new POST', async () => {
  const job = await fixture.job();
  const sends = fixture.transport.sends.length;
  await fixture.configure('outcome-failure');
  expect((await fixture.execute(job)).ok).toBe(false);
  expect((await fixture.snapshot(job)).status).toBe('sending');
  await fixture.configure();
  await fixture.expire(job);
  expect((await fixture.execute(job)).ok).toBe(true);
  expect((await fixture.snapshot(job)).status).toBe('accepted');
  expect(fixture.transport.sends.length - sends).toBe(1);
}, 20000);
it('FENCE-003 expired lease prevents a late completion update and the new claim reconciles original key', async () => {
  const job = await fixture.job();
  const sends = fixture.transport.sends.length;
  const entered = fixture.transport.holdSend();
  const work = fixture.execute(job);
  await entered;
  try {
    await fixture.expire(job);
  } finally {
    fixture.transport.release();
  }
  expect((await work).ok).toBe(false);
  expect((await fixture.snapshot(job)).status).toBe('sending');
  expect((await fixture.execute(job)).ok).toBe(true);
  expect(fixture.transport.sends.length - sends).toBe(1);
}, 20000);
it('FENCE-004 genuine not-initiated retries have a durable five-admission budget across restarts', async () => {
  const job = await fixture.job();
  const sends = fixture.transport.sends.length;
  await fixture.configure('not-ready');
  expect((await fixture.execute(job)).ok).toBe(true);
  const first = z
    .object({ dispatchAdmissionId: z.uuid() })
    .parse((await fixture.snapshot(job)).dispatch);
  await fixture.expire(job);
  expect((await fixture.execute(job)).ok).toBe(true);
  const second = z
    .object({ dispatchAdmissionId: z.uuid() })
    .parse((await fixture.snapshot(job)).dispatch);
  expect(second.dispatchAdmissionId).not.toBe(first.dispatchAdmissionId);
  await fixture.expire(job);
  expect((await fixture.execute(job)).ok).toBe(true);
  await fixture.restart();
  await fixture.configure('not-ready');
  await fixture.expire(job);
  expect((await fixture.execute(job)).ok).toBe(true);
  await fixture.expire(job);
  expect((await fixture.execute(job)).ok).toBe(true);
  await fixture.expire(job);
  expect((await fixture.execute(job)).result).toBe('busy');
  expect((await fixture.snapshot(job)).initiations).toBe('5');
  expect((await fixture.snapshot(job)).status).toBe('queued');
  expect(fixture.transport.sends.length).toBe(sends);
}, 30000);
it('FENCE-005 delivered SQL projection cannot be downgraded by a stale accepted worker completion', async () => {
  const job = await fixture.job();
  const entered = fixture.transport.holdSend();
  const work = fixture.execute(job);
  await entered;
  try {
    await fixture.outgoing.state.admin.query(
      "UPDATE messaging.send_attempts SET status='delivered' WHERE tenant_id=$1 AND message_id=$2",
      [job.seed.tenantId, job.seed.messageId],
    );
    await fixture.outgoing.state.admin.query(
      "UPDATE messaging.messages SET status='delivered' WHERE tenant_id=$1 AND id=$2",
      [job.seed.tenantId, job.seed.messageId],
    );
  } finally {
    fixture.transport.release();
  }
  expect((await work).ok).toBe(false);
  expect((await fixture.snapshot(job)).status).toBe('delivered');
}, 20000);
