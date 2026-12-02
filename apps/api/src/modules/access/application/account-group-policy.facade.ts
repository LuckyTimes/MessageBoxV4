import type { TransactionScope } from '#platform/database/transaction-scope';

export type AccountGroupPolicyRequest = Readonly<{ accountId: string }>;
export type AccountGroupPolicySnapshot = Readonly<{
  accountId: string;
  accessConfigVersion: number;
  accessRevision: number;
  groupIds: readonly string[];
}>;
export type AccountGroupPolicyCommand = AccountGroupPolicyRequest &
  Readonly<{
    expectedAccessConfigVersion: number;
    groupIds: readonly string[];
  }>;
export type AccountGroupOwnerFacts = Readonly<{
  accountId: string;
  tenantId: string;
  archived: boolean;
}>;
export type AccountGroupPolicyChange = Readonly<{
  command: AccountGroupPolicyCommand;
  owner: AccountGroupOwnerFacts;
}>;
export type PrunedAccountSelection = Readonly<{
  userId: string;
  expectedIdentityConfigVersion: bigint;
}>;
export type AccountGroupPolicyChangeResult = Readonly<{
  changed: boolean;
  snapshot: AccountGroupPolicySnapshot;
  prunedUsers: readonly PrunedAccountSelection[];
}>;

/** Current administration permissions and the caller's actual same-scope owner facts are required. */
export abstract class AccountGroupPolicyFacade {
  abstract read(
    scope: TransactionScope,
    permission: unknown,
    request: AccountGroupPolicyRequest,
  ): Promise<AccountGroupPolicySnapshot>;

  abstract change(
    scope: TransactionScope,
    permission: unknown,
    input: AccountGroupPolicyChange,
  ): Promise<AccountGroupPolicyChangeResult>;
}
