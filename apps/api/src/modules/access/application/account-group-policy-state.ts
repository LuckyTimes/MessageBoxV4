import type { TransactionScope } from '#platform/database/transaction-scope';
import type { SendPolicySnapshot } from '../domain/groups-policy.js';

export type AccountGroupState = Readonly<{
  accountId: string;
  configVersion: number;
  accessRevision: number;
  groupIds: readonly string[];
}>;
export type AccountSelectingUser = Readonly<{
  userId: string;
  configVersion: number;
  groupIds: readonly string[];
  policy: SendPolicySnapshot;
}>;

/** Owning facts only; missing account state is never an inferred empty assignment. */
export abstract class AccountGroupPolicyStateReader {
  abstract account(scope: TransactionScope, accountId: string): Promise<AccountGroupState | null>;
  abstract selectingUsers(
    scope: TransactionScope,
    accountId: string,
  ): Promise<readonly AccountSelectingUser[]>;
}
