import { beforeAll, afterAll, it, expect } from 'vitest';
import { MessageBoxApiError } from '@app/contracts';
import {
  openDeliveryNativeFixture,
  type DeliveryNativeFixture,
} from '../fixtures/delivery-native-fixture.js';
import { DeliveryCase } from '../fixtures/delivery-native-case.js';
import {
  deliveryArm,
  deliveryWitness,
  closeCommand,
} from '../fixtures/delivery-native-race-support.js';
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
it('RECOVERY-031 PostgreSQL precommit fault rolls back attempt, outbox, fact and command together', async () => {
  const c = await DeliveryCase.create(current());
  await c.receive();
  await c.lookup('failed');
  const before = await c.snapshot(),
    offset = await deliveryArm(c, 'fault', 'before-commit');
  const response = await c.retry();
  expect(response.status).toBe(409);
  expect(MessageBoxApiError.parse(await response.json()).error.code).toBe(
    'COMMAND_OUTCOME_UNKNOWN',
  );
  expect(
    c.f.client.events.slice(offset).some((e) => e.type === 'fault' && e.stage === 'before-commit'),
  ).toBe(true);
  expect(await c.snapshot()).toEqual(before);
}, 30000);
it('RECOVERY-033 retry authorization holds actual subject fence before concurrent close', async () => {
  const c = await DeliveryCase.create(current());
  await c.receive();
  await c.lookup('failed');
  const offset = await deliveryArm(c, 'pause', 'authorized'),
    retry = c.retry();
  const holder = await c.f.client.wait('paused', offset),
    close = closeCommand(c);
  try {
    await deliveryWitness(c, holder, offset);
  } finally {
    await c.f.client.control({ type: 'release' });
  }
  expect((await retry).status).toBe(202);
  expect((await close).status).toBe(200);
  expect((await c.snapshot()).rows).toHaveLength(2);
}, 30000);
it('RECOVERY-034 real close fence wins before retry and prevents any new attempt', async () => {
  const c = await DeliveryCase.create(current());
  await c.receive();
  await c.lookup('failed');
  const offset = c.f.client.events.length;
  await c.f.client.control({
    type: 'arm',
    operation: 'session',
    action: 'pause',
    stage: 'authorized',
    tenantId: c.actor.tenantId,
    subjectId: c.command.subject_id,
    accountId: c.command.account_id,
  });
  const close = closeCommand(c),
    holder = await c.f.client.wait('paused', offset),
    retry = c.retry();
  try {
    await deliveryWitness(c, holder, offset);
  } finally {
    await c.f.client.control({ type: 'release' });
  }
  expect((await close).status).toBe(200);
  expect([403, 404, 409]).toContain((await retry).status);
  expect((await c.snapshot()).rows).toHaveLength(1);
}, 30000);
