import { beforeAll, afterAll, it, expect } from 'vitest';
import { MessageBoxApiError, MessageBoxDeliveryRetryResponse } from '@app/contracts';
import { z } from 'zod';
import {
  openDeliveryNativeFixture,
  type DeliveryNativeFixture,
} from '../fixtures/delivery-native-fixture.js';
import { DeliveryCase } from '../fixtures/delivery-native-case.js';
import { deliveryArm } from '../fixtures/delivery-native-race-support.js';
import { openDatabaseFixture } from '../fixtures/database.js';
let fixture: DeliveryNativeFixture | undefined;
function current(): DeliveryNativeFixture {
  if (!fixture) throw new Error('Delivery fixture unavailable');
  return fixture;
}
beforeAll(async () => {
  fixture = await openDeliveryNativeFixture();
}, 30000);
afterAll(async () => {
  if (fixture) await fixture.close();
}, 30000);
it('RECOVERY-014 bounded concurrent same-key conflict replays the winner after commit', async () => {
  const c = await DeliveryCase.create(current());
  await c.receive();
  await c.lookup('failed');
  const body = c.body();
  const responses = await Promise.all([c.retry(body), c.retry(body)]);
  const statuses = responses.map((r) => r.status);
  expect(statuses).toContain(202);
  expect(statuses.every((s) => s === 202 || s === 409)).toBe(true);
  for (const response of responses.filter((r) => r.status === 409)) {
    const denied = MessageBoxApiError.parse(await response.json());
    expect(denied.error.code).toBe('TRANSACTION_BUSY');
    expect(c.f.client.events.some((e) => e.type === 'attempt' && e.acquired === false)).toBe(true);
    c.f.observations.push({ caseId: 'RECOVERY-014-TRANSACTION_BUSY', responseStatus: 409 });
  }
  const winner = responses.find((r) => r.status === 202);
  if (!winner) throw new Error('Winner missing');
  const result = MessageBoxDeliveryRetryResponse.parse(await winner.json()),
    before = await c.snapshot();
  const replay = await c.retry(body);
  expect(replay.status).toBe(202);
  expect(MessageBoxDeliveryRetryResponse.parse(await replay.json()).intent_id).toBe(
    result.intent_id,
  );
  expect(await c.snapshot()).toEqual(before);
  expect(before.rows).toHaveLength(2);
}, 30000);
it('RECOVERY-032 actual COMMIT then same HTTP socket loss survives fresh connection and process restart', async () => {
  const c = await DeliveryCase.create(current());
  await c.receive();
  await c.lookup('failed');
  const body = c.body();
  const offset = await deliveryArm(c, 'drop', 'committed');
  expect(
    await c.retry(body).then(
      () => false,
      () => true,
    ),
  ).toBe(true);
  const dropped = await c.f.client.wait('dropped', offset);
  expect(c.f.client.events.slice(offset)).toContainEqual(
    expect.objectContaining({
      type: 'commit',
      pid: dropped.pid,
      requestId: dropped.requestId,
      operationId: dropped.operationId,
    }),
  );
  const database = await openDatabaseFixture('generated');
  try {
    const pid = z
      .object({ pid: z.int() })
      .parse((await database.admin.query('SELECT pg_backend_pid() AS pid')).rows[0]).pid;
    expect(pid).not.toBe(dropped.pid);
    const rows = await database.admin.query(
      'SELECT id FROM messaging.send_attempts WHERE tenant_id=$1 AND message_id=$2',
      [c.actor.tenantId, c.sent.message_id],
    );
    expect(rows.rows).toHaveLength(2);
  } finally {
    await database.close();
  }
  await c.f.restart();
  const replay = await c.retry(body);
  expect(replay.status).toBe(202);
  expect(MessageBoxDeliveryRetryResponse.parse(await replay.json())).toMatchObject({
    message_id: c.sent.message_id,
    initial_attempt_id: c.sent.initial_attempt_id,
    status: 'queued',
  });
}, 30000);
