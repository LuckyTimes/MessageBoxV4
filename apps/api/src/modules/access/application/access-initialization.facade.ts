import type { TransactionScope } from '#platform/database/transaction-scope';

export type InitialMemberSendPolicy =
  Readonly<{ mode: 'inherit' }> | Readonly<{ mode: 'selected'; accountIds: readonly string[] }>;
export interface InitializeMemberAccess {
  readonly newMembershipProof: unknown;
  readonly groupIds: readonly string[];
  readonly policy: InitialMemberSendPolicy;
}
export interface InitializedMemberAccess {
  readonly userId: string;
  readonly configVersion: number;
  readonly accessRevision: number;
}
export abstract class AccessInitializationFacade {
  abstract initializeAccount(
    scope: TransactionScope,
    proof: unknown,
    accountId: string,
  ): Promise<void>;
  abstract initializeMember(
    scope: TransactionScope,
    permission: unknown,
    input: InitializeMemberAccess,
  ): Promise<InitializedMemberAccess>;
}
