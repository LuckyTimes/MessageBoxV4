import { createHash } from 'node:crypto';
import { z } from 'zod';
import type { LockKey, TransactionScope } from '#platform/database/transaction-scope';
import type {
  DeliveryEventPlan,
  DeliveryObservationPlan,
} from '../application/delivery-observation.facade.js';
import {
  DeliveryObservationUnavailableError,
  type DeliveryAttemptSnapshot,
  type VerifiedDeliveryEvent,
  type VerifiedDeliveryObservation,
} from '../domain/delivery-observation.js';

export function preparationLocks(value: DeliveryAttemptSnapshot): readonly LockKey[] {
  const tenantId = value.tenantId;
  const result: LockKey[] = [
    { rank: 10, namespace: 'tenant-authority', tenantId, resourceId: tenantId, mode: 'shared' },
    {
      rank: 20,
      namespace: 'connections-account',
      tenantId,
      resourceId: value.accountId,
      mode: 'shared',
    },
    {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId,
      resourceId: value.subjectId,
      mode: 'exclusive',
    },
  ];
  if (value.commandKey !== null)
    result.push({
      rank: 50,
      namespace: 'messaging-command',
      tenantId,
      resourceId: value.actorId + ':' + value.commandKey,
      mode: 'exclusive',
    });
  return result;
}
export function sameDeliveryLock(actual: LockKey, required: LockKey): boolean {
  return (
    actual.rank === required.rank &&
    actual.namespace === required.namespace &&
    actual.tenantId === required.tenantId &&
    actual.resourceId === required.resourceId &&
    (actual.mode === required.mode || (actual.mode === 'exclusive' && required.mode === 'shared'))
  );
}
function eventLock(
  input: Readonly<{
    tenantId: string;
    accountId: string;
    issuerId: string;
    eventId: string;
  }>,
): LockKey {
  const key = createHash('sha256')
    .update(JSON.stringify([input.tenantId, input.accountId, input.issuerId, input.eventId]))
    .digest('hex');
  return Object.freeze({
    rank: 50,
    namespace: 'messaging-delivery-event',
    tenantId: input.tenantId,
    resourceId: key,
    mode: 'exclusive',
  });
}
export function deliveryEventPlan(event: VerifiedDeliveryEvent): DeliveryEventPlan {
  const tenantId = event.tenantId;
  const key = eventLock(event);
  const plan: readonly LockKey[] = [
    { rank: 10, namespace: 'tenant-authority', tenantId, resourceId: tenantId, mode: 'shared' },
    {
      rank: 20,
      namespace: 'connections-account',
      tenantId,
      resourceId: event.accountId,
      mode: 'exclusive',
    },
    key,
  ];
  return Object.freeze({
    tenantId,
    accountId: event.accountId,
    operationId: 'delivery:event:' + key.resourceId,
    locks: Object.freeze(plan.map((lock) => Object.freeze(lock))),
    event,
  });
}
export function deliveryObservationPlan(
  observation: VerifiedDeliveryObservation,
): DeliveryObservationPlan {
  const { snapshot, issuerId, eventId } = observation;
  const plan = preparationLocks(snapshot).map((lock): LockKey =>
    lock.rank === 20 ? { ...lock, mode: 'exclusive' } : lock,
  );
  plan.push(eventLock({ ...snapshot, issuerId, eventId }));
  return Object.freeze({
    snapshot,
    issuerId,
    eventId,
    externalId: observation.externalId,
    operationId: 'delivery:apply:' + snapshot.operationId,
    locks: Object.freeze(plan.map((lock) => Object.freeze(lock))),
  });
}
function isSubjectLock(lock: LockKey, tenantId: string): boolean {
  return (
    lock.rank === 30 &&
    lock.namespace === 'messaging-subject' &&
    lock.tenantId === tenantId &&
    lock.mode === 'exclusive' &&
    z.uuid().safeParse(lock.resourceId).success
  );
}
/** Structural plan validation is followed by actual issuer validation of EVERY scope lock. */
export function requireDeliveryPlan(
  scope: TransactionScope,
  required: readonly LockKey[],
  allowSubjects: boolean,
): void {
  if (scope.locks.length > 128) throw new DeliveryObservationUnavailableError();
  for (const expected of required) {
    if (scope.locks.filter((lock) => sameDeliveryLock(lock, expected)).length !== 1)
      throw new DeliveryObservationUnavailableError();
  }
  for (const actual of scope.locks) {
    if (required.some((lock) => sameDeliveryLock(actual, lock))) continue;
    if (isWorkerFence(actual, scope.tenantId)) continue;
    if (!allowSubjects || !isSubjectLock(actual, scope.tenantId))
      throw new DeliveryObservationUnavailableError();
  }
  const keys = scope.locks.map((lock) =>
    JSON.stringify([lock.rank, lock.namespace, lock.tenantId, lock.resourceId, lock.mode]),
  );
  if (new Set(keys).size !== keys.length) throw new DeliveryObservationUnavailableError();
}

function isWorkerFence(lock: LockKey, tenantId: string): boolean {
  if (lock.tenantId !== tenantId || !z.uuid().safeParse(lock.resourceId).success) return false;
  return (
    (lock.rank === 20 && lock.namespace === 'connections-account') ||
    (lock.mode === 'exclusive' &&
      ((lock.rank === 40 && lock.namespace === 'messaging-message') ||
        (lock.rank === 50 &&
          ['messaging-outbox', 'messaging-send-attempt'].includes(lock.namespace))))
  );
}

export function requiredDeliveryLocks(
  snapshot: DeliveryAttemptSnapshot,
  phase: 'prepare' | 'apply',
  applyPlan?: DeliveryObservationPlan,
): readonly LockKey[] {
  if (phase === 'prepare') return preparationLocks(snapshot);
  if (!applyPlan || JSON.stringify(snapshot) !== JSON.stringify(applyPlan.snapshot))
    throw new DeliveryObservationUnavailableError();
  return applyPlan.locks;
}
