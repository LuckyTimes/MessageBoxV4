import type { TransactionScope } from '#platform/database/transaction-scope';
import { DomainError } from '#shared/domain/domain-error';
import type { MembershipRole } from '#modules/identity';
import type { SendPolicySnapshot } from '../domain/groups-policy.js';

export type UserGroupPolicyRequest = Readonly<{ userId: string }>;

export type UserGroupPolicySnapshot = Readonly<{
  userId: string;
  identityConfigVersion: string;
  accessConfigVersion: number;
  accessRevision: number;
  groupIds: readonly string[];
  policy: SendPolicySnapshot;
}>;

export type UserGroupPolicyVersions = Readonly<{
  userId: string;
  expectedIdentityConfigVersion: string;
  expectedAccessConfigVersion: number;
}>;
export type UserGroupPolicyCommand = UserGroupPolicyVersions &
  (
    | Readonly<{ kind: 'groups'; groupIds: readonly string[] }>
    | Readonly<{ kind: 'policy'; policy: SendPolicySnapshot }>
  );
export type UserPolicyOwnerFacts = Readonly<{
  tenantId: string;
  userId: string;
  identityConfigVersion: string;
  role: MembershipRole;
  accounts: readonly Readonly<{ accountId: string; tenantId: string; archived: boolean }>[];
}>;
export type UserGroupPolicyChange = Readonly<{
  command: UserGroupPolicyCommand;
  owners: UserPolicyOwnerFacts;
}>;
export type UserGroupPolicyChangeResult = Readonly<{ changed: boolean }>;

export class UserGroupPolicyVersionConflictError extends DomainError {
  readonly code = 'VERSION_CONFLICT';
  readonly kind = 'conflict';
  constructor() {
    super('User group configuration changed');
  }
}

/** Reads stored target policy using a current target-bound administration permission. */
export abstract class UserGroupPolicyFacade {
  /** Locked Administration supplies actual same-scope Identity and Connections owner facts. */
  abstract change(
    scope: TransactionScope,
    permission: unknown,
    input: UserGroupPolicyChange,
  ): Promise<UserGroupPolicyChangeResult>;

  abstract read(
    scope: TransactionScope,
    permission: unknown,
    request: UserGroupPolicyRequest,
  ): Promise<UserGroupPolicySnapshot>;
}
