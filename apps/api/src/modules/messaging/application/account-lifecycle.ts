import type { TransactionScope } from '#platform/database/transaction-scope';

/** Cancels only queued outgoing messages after the owning account is disabled. */
export abstract class AccountLifecycleFacade {
  abstract cancelQueued(scope: TransactionScope, proof: unknown, accountId: string): Promise<void>;
}
