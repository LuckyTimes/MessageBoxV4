import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { expect } from 'vitest';
import { z } from 'zod';
import { normalizeLocks } from '../../src/platform/database/advisory-lock.adapter.js';
import type { DeliveryCase } from './delivery-native-case.js';
import type { OutgoingNativeEvent } from './delivery-native-client.js';
export async function deliveryArm(
  c: DeliveryCase,
  action: 'pause' | 'fault' | 'drop',
  stage: 'authorized' | 'before-commit' | 'committed',
): Promise<number> {
  const offset = c.f.client.events.length;
  await c.f.client.control({
    type: 'arm',
    operation: 'send',
    action,
    stage,
    tenantId: c.actor.tenantId,
    subjectId: c.command.subject_id,
    accountId: c.command.account_id,
  });
  return offset;
}
function deliveryLocks(c: DeliveryCase): ReturnType<typeof normalizeLocks> {
  const tenantId = c.actor.tenantId;
  return normalizeLocks(
    [
      { rank: 10, namespace: 'tenant-authority', tenantId, resourceId: tenantId, mode: 'shared' },
      {
        rank: 20,
        namespace: 'connections-account',
        tenantId,
        resourceId: c.command.account_id,
        mode: 'exclusive',
      },
      {
        rank: 30,
        namespace: 'messaging-subject',
        tenantId,
        resourceId: c.command.subject_id,
        mode: 'exclusive',
      },
    ],
    tenantId,
  );
}
async function heldDelivery(
  c: DeliveryCase,
  pid: number,
  denial: OutgoingNativeEvent,
): Promise<
  readonly Readonly<{
    pid: number;
    mode: 'ShareLock' | 'ExclusiveLock';
    granted: true;
    objsubid: 2;
  }>[]
> {
  const result = await c.f.access.database.admin.query(
    "SELECT pid,mode,granted,objsubid FROM pg_locks WHERE locktype='advisory' AND objsubid=2 AND pid=$1 AND classid=$2::oid AND objid=($3::bigint & 4294967295)::oid AND granted",
    [pid, denial.first, denial.second],
  );
  const owners = z
    .array(
      z.object({
        pid: z.int(),
        mode: z.enum(['ShareLock', 'ExclusiveLock']),
        granted: z.literal(true),
        objsubid: z.literal(2),
      }),
    )
    .min(1)
    .parse(result.rows);
  for (const owner of owners) {
    expect(owner.pid).toBe(pid);
    if (denial.shared) expect(owner.mode).toBe('ExclusiveLock');
  }

  return owners;
}
export async function deliveryWitness(
  c: DeliveryCase,
  holder: OutgoingNativeEvent,
  offset: number,
): Promise<void> {
  const pid = z.int().positive().parse(holder.pid);
  const keys = deliveryLocks(c);
  const deadline = performance.now() + 600;
  while (performance.now() < deadline) {
    const denial = c.f.client.events
      .slice(offset)
      .find(
        (e) =>
          e.type === 'attempt' &&
          e.acquired === false &&
          e.pid !== pid &&
          keys.some((k) => k.first === e.first && k.second === e.second),
      );
    if (denial) {
      const owners = await heldDelivery(c, pid, denial);
      c.f.client.events.push({
        type: 'delivery-result',
        result: {
          operation: 'lock-witness',
          holderPid: pid,
          deniedPid: denial.pid,
          first: denial.first,
          second: denial.second,
          owners,
        },
      });
      return;
    }
    await delay(10);
  }
  throw new Error('Actual delivery lock contention absent');
}
export function closeCommand(c: DeliveryCase): Promise<Response> {
  const command = c.command;
  return c.f.client.post(c.actor, 'subjects/' + command.subject_id + '/session-commands', {
    action: 'close',
    idempotency_key: randomUUID(),
    expected_version: command.expected_version,
    expected_assignment_version: command.expected_assignment_version,
    dialog_generation: command.dialog_generation,
    session_id: command.session_id,
  });
}
