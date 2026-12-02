import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { MembershipState } from '#modules/identity';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { AccessContextUnavailableError } from './access-policy.js';
import {
  GrantsStateRepository,
  GroupGrantsRepository,
  AccessStateConflictError,
} from './groups-policy.js';
import type {
  AccountGroupPolicyCommand,
  PrunedAccountSelection,
} from './account-group-policy.facade.js';
import type { AccountSelectingUser } from './account-group-policy-state.js';
import { SendPolicy } from '../domain/groups-policy.js';
import type { UserSelectionChange } from './groups-policy.js';

export type AccountPolicyDelta = Readonly<{
  users: readonly UserSelectionChange[];
  prunedUsers: readonly PrunedAccountSelection[];
}>;
export function prepareAccountPolicies(
  input: Readonly<{
    command: AccountGroupPolicyCommand;
    users: readonly AccountSelectingUser[];
    members: ReadonlyMap<string, MembershipState>;
  }>,
): AccountPolicyDelta {
  const users: UserSelectionChange[] = [];
  const prunedUsers: PrunedAccountSelection[] = [];
  for (const user of input.users) {
    const member = input.members.get(user.userId);
    if (
      member?.userId !== user.userId ||
      user.policy.mode !== 'selected' ||
      !user.policy.accountIds.includes(input.command.accountId)
    )
      throw new AccessContextUnavailableError();
    const allowed =
      member.role === 'tenant_admin' ||
      input.command.groupIds.some((id) => user.groupIds.includes(id));
    const policy = SendPolicy.create(user.policy, user.policy.accountIds);
    const next = allowed
      ? policy
      : policy.pruneRevokedAccounts(
          user.policy.accountIds.filter((id) => id !== input.command.accountId),
        );
    users.push(
      Object.freeze({ userId: user.userId, expectedVersion: user.configVersion, policy: next }),
    );
    if (!allowed)
      prunedUsers.push(
        Object.freeze({
          userId: user.userId,
          expectedIdentityConfigVersion: member.configVersion,
        }),
      );
  }
  return Object.freeze({ users: Object.freeze(users), prunedUsers: Object.freeze(prunedUsers) });
}

@Injectable()
export class AccountGroupPolicyChanges {
  constructor(
    private readonly groups: GroupGrantsRepository,
    private readonly grants: GrantsStateRepository,
  ) {}
  async execute(
    scope: TransactionScope,
    input: Readonly<{
      command: AccountGroupPolicyCommand;
      accessRevision: number;
      delta: AccountPolicyDelta;
    }>,
  ): Promise<void> {
    const changed = await this.groups.stageAccountGroups(scope, {
      accountId: input.command.accountId,
      expectedVersion: input.command.expectedAccessConfigVersion,
      groupIds: input.command.groupIds,
      users: input.delta.users,
    });
    if (!changed) throw new AccessStateConflictError();
    await this.grants.finalizeAuthorityChange(scope, {
      expectedRevision: input.accessRevision,
      eventId: randomUUID(),
    });
  }
}
