import { createHash, randomUUID } from 'node:crypto';
import type { LockKey, LockPlan, TrustedTenantBinding } from '#platform/database/transaction-scope';
import {
  DeliveryEvidenceUnavailableError,
  deliveryRetryCanonicalRequest,
  type DeliveryRetryCommand,
} from '../domain/delivery-recovery.js';
import type { DeliveryLocation } from './delivery-recovery.repository.js';

export function deliveryTenantLocks(tenantId: string): LockPlan {
  return [
    { rank: 10, namespace: 'tenant-authority', tenantId, resourceId: tenantId, mode: 'shared' },
  ];
}
export function deliveryMessageLocks(
  binding: TrustedTenantBinding,
  location: DeliveryLocation,
  command: DeliveryRetryCommand | null,
  exclusiveAccount = true,
): LockPlan {
  const tenantId = binding.tenantId;
  const result: LockKey[] = [
    ...deliveryTenantLocks(tenantId),
    {
      rank: 20,
      namespace: 'connections-account',
      tenantId,
      resourceId: location.accountId,
      mode: exclusiveAccount ? 'exclusive' : 'shared',
    },
    {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId,
      resourceId: location.subjectId,
      mode: 'exclusive',
    },
  ];
  if (command !== null)
    result.push({
      rank: 50,
      namespace: 'messaging-command',
      tenantId,
      resourceId: binding.actorId + ':' + command.idempotencyKey,
      mode: 'exclusive',
    });
  return result;
}
export function deliveryFinalLocks(base: LockPlan, subjectIds: readonly string[]): LockPlan {
  const tenantId = base[0]?.tenantId;
  if (!tenantId) throw new DeliveryEvidenceUnavailableError();
  const result: LockKey[] = base.filter((lock) => lock.rank !== 30);
  for (const id of [...new Set(subjectIds)].sort())
    result.push({
      rank: 30,
      namespace: 'messaging-subject',
      tenantId,
      resourceId: id,
      mode: 'exclusive',
    });
  return result;
}
export function retryFingerprint(
  binding: TrustedTenantBinding,
  command: DeliveryRetryCommand,
): string {
  return createHash('sha256')
    .update(
      deliveryRetryCanonicalRequest(
        {
          tenantId: binding.tenantId,
          actorUserId: binding.actorId,
        },
        command,
      ),
    )
    .digest('hex');
}
export function retryIdentifiers(): Readonly<{
  intentId: string;
  retryAttemptId: string;
  providerKey: string;
  changeIntentId: string;
}> {
  return Object.freeze({
    intentId: randomUUID(),
    retryAttemptId: randomUUID(),
    providerKey: randomUUID(),
    changeIntentId: randomUUID(),
  });
}
