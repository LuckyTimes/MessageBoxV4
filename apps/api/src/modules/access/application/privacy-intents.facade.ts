import type { TransactionScope } from '#platform/database/transaction-scope';
export abstract class AccessPrivacyIntents {
  abstract pending(
    scope: TransactionScope,
  ): Promise<Readonly<{ id: string; revision: number }> | null>;
  abstract acknowledge(scope: TransactionScope, eventId: string): Promise<void>;
}
