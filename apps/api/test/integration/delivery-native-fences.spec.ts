import {
  registerDeliveryStages,
  registerDeliveryAttachment,
  registerDeliveryHistory,
} from '../fixtures/delivery-native-stages-cases.js';
import { beforeAll, afterAll, it, expect } from 'vitest';
import {
  openDeliveryNativeFixture,
  type DeliveryNativeFixture,
} from '../fixtures/delivery-native-fixture.js';
import { DeliveryCase } from '../fixtures/delivery-native-case.js';
import { deliveryArm, deliveryWitness } from '../fixtures/delivery-native-race-support.js';
import {
  deliveryMutation,
  type DeliveryMutationKind,
} from '../fixtures/delivery-native-mutations.js';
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
const cases: readonly { id: string; kind: DeliveryMutationKind; retryFirst: boolean }[] = [
  { id: 'RECOVERY-037', kind: 'revoke', retryFirst: true },
  { id: 'RECOVERY-039', kind: 'send-policy', retryFirst: true },
  { id: 'RECOVERY-041', kind: 'account', retryFirst: true },
];
it.each(cases)(
  '$id actual owning $kind fence retryFirst=$retryFirst',
  async (row) => {
    const c = await DeliveryCase.create(current());
    await c.receive();
    await c.lookup('failed');
    const mutation = await deliveryMutation(c, row.kind),
      pending: Promise<unknown>[] = [];
    try {
      if (row.retryFirst) {
        const offset = await deliveryArm(c, 'pause', 'authorized'),
          retry = c.retry();
        pending.push(retry);
        const holder = await c.f.client.wait('paused', offset),
          change = mutation.run();
        pending.push(change);
        try {
          await deliveryWitness(c, holder, offset);
        } finally {
          await c.f.client.control({ type: 'release' });
        }
        expect((await retry).status).toBe(202);
        await change;
        expect((await c.snapshot()).rows).toHaveLength(2);
      } else {
        const offset = c.f.client.events.length;
        await c.f.client.control({
          type: 'arm',
          operation: mutation.operation,
          action: 'pause',
          stage: 'before-commit',
          tenantId: c.actor.tenantId,
          subjectId: c.command.subject_id,
          accountId: c.command.account_id,
        });
        const change = mutation.run();
        pending.push(change);
        const holder = await c.f.client.wait('paused', offset),
          retry = c.retry();
        pending.push(retry);
        try {
          await deliveryWitness(c, holder, offset);
        } finally {
          await c.f.client.control({ type: 'release' });
        }
        await change;
        expect([403, 404, 409]).toContain((await retry).status);
        expect((await c.snapshot()).rows).toHaveLength(1);
      }
    } finally {
      await Promise.allSettled(pending);
      await mutation.restore();
    }
  },
  30000,
);

registerDeliveryStages(current);
registerDeliveryAttachment(current);
registerDeliveryHistory(current);
