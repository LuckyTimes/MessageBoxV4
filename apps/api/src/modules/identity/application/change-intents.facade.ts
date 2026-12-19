import type { TransactionScope } from '#platform/database/transaction-scope';
export type IdentityChangeIntent = Readonly<{
  id: string;
  tenantId: string;
  actorUserId: string;
  userId: string;
  sessionId?: string | null;
  reason: string;
  configVersion: bigint;
  membershipRevision: bigint;
  credentialRevision: bigint;
  authRevision: bigint;
}>;
export type IdentityIntentConsumer = 'realtime';
export abstract class IdentityChangeIntentsFacade {
  abstract pending(
    scope: TransactionScope,
    input: Readonly<{ consumer: IdentityIntentConsumer; limit: number }>,
  ): Promise<readonly IdentityChangeIntent[]>;
  abstract acknowledge(
    scope: TransactionScope,
    input: Readonly<{ consumer: IdentityIntentConsumer; eventId: string }>,
  ): Promise<void>;
}
