import type { TransactionScope } from '#platform/database/transaction-scope';
import type { StopSnapshot, StopOutcome } from '../domain/provider-account-lifecycle.js';
import type { AccountStopIntent } from '../domain/provider-accounts.js';

export abstract class ProviderStopRepository {
  abstract list(scope: TransactionScope, accountId: string): Promise<readonly AccountStopIntent[]>;
  abstract finish(
    scope: TransactionScope,
    snapshot: StopSnapshot,
    outcome: StopOutcome,
  ): Promise<boolean>;
}
export type AccountStopStatus = Readonly<{
  state: AccountStopIntent['state'] | 'none';
  accountGeneration: number | null;
  current: boolean;
}>;
export abstract class ProviderAccountLifecycleFacade {
  abstract status(
    scope: TransactionScope,
    proof: unknown,
    accountId: string,
  ): Promise<AccountStopStatus>;
  abstract open(
    scope: TransactionScope,
    proof: unknown,
    accountId: string,
  ): Promise<StopSnapshot | null>;
  abstract finish(
    scope: TransactionScope,
    proof: unknown,
    input: Readonly<{
      snapshot: StopSnapshot;
      outcome: StopOutcome;
    }>,
  ): Promise<boolean>;
}

export type StopExecutionResult = Readonly<{
  state: StopOutcome | 'no_pending' | 'superseded';
}>;
export abstract class ProviderStopExecutor {
  abstract retry(
    initialProof: object,
    accountId: string,
    signal: AbortSignal,
  ): Promise<StopExecutionResult>;
}
