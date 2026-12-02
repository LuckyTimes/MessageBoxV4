import { Injectable } from '@nestjs/common';
import { MessageBoxUuid, MessageBoxUpdateAccountGroupsRequest } from '@app/contracts';
import { IdentityFacade, type MembershipState } from '#modules/identity';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  AccessFacade,
  AccessDeniedError,
  AccessContextUnavailableError,
  type CheckedAdministrationFacts,
} from './access-policy.js';
import {
  AccountGroupPolicyFacade,
  type AccountGroupPolicyChange,
  type AccountGroupPolicyChangeResult,
  type AccountGroupPolicyCommand,
  type AccountGroupPolicyRequest,
  type AccountGroupPolicySnapshot,
} from './account-group-policy.facade.js';
import {
  AccountGroupPolicyStateReader,
  type AccountGroupState,
} from './account-group-policy-state.js';
import { AccessStateConflictError, InvalidGroupRecordError } from './groups-policy.js';
import {
  AccountGroupPolicyChanges,
  prepareAccountPolicies,
} from './account-group-policy-changes.js';

function accountId(value: string): string {
  const parsed = MessageBoxUuid.safeParse(value);
  if (!parsed.success) throw new InvalidGroupRecordError();
  return parsed.data.toLowerCase();
}
function snapshotCommand(input: AccountGroupPolicyCommand): AccountGroupPolicyCommand {
  const target = accountId(input.accountId);
  const parsed = MessageBoxUpdateAccountGroupsRequest.safeParse({
    expectedAccessConfigVersion: input.expectedAccessConfigVersion,
    groupIds: [...input.groupIds],
  });
  if (!parsed.success) throw new InvalidGroupRecordError();
  return Object.freeze({
    accountId: target,
    ...parsed.data,
    groupIds: Object.freeze(parsed.data.groupIds),
  });
}
function requireOwner(
  scope: TransactionScope,
  target: string,
  owner: Readonly<{ tenantId: unknown; accountId: unknown; archived: unknown }>,
): void {
  if (owner.tenantId !== scope.tenantId || owner.accountId !== target || owner.archived !== false)
    throw new AccessDeniedError();
}
function snapshot(state: AccountGroupState): AccountGroupPolicySnapshot {
  return Object.freeze({
    accountId: state.accountId,
    accessConfigVersion: state.configVersion,
    accessRevision: state.accessRevision,
    groupIds: Object.freeze([...state.groupIds]),
  });
}
function sameGroups(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && right.every((id) => left.includes(id));
}

@Injectable()
export class CurrentAccountGroupPolicyFacade extends AccountGroupPolicyFacade {
  constructor(
    private readonly access: AccessFacade,
    private readonly states: AccountGroupPolicyStateReader,
    private readonly changes: AccountGroupPolicyChanges,
    private readonly identity: IdentityFacade,
  ) {
    super();
  }

  async read(
    scope: TransactionScope,
    permission: unknown,
    request: AccountGroupPolicyRequest,
  ): Promise<AccountGroupPolicySnapshot> {
    const target = accountId(request.accountId);
    await this.requirePermission(scope, permission, 'account_groups_read');
    const state = await this.readState(scope, target);
    await this.requirePermission(scope, permission, 'account_groups_read');
    return snapshot(state);
  }
  async change(
    scope: TransactionScope,
    permission: unknown,
    input: AccountGroupPolicyChange,
  ): Promise<AccountGroupPolicyChangeResult> {
    const command = snapshotCommand(input.command);
    const owner = Object.freeze({
      tenantId: input.owner.tenantId,
      accountId: input.owner.accountId,
      archived: input.owner.archived,
    });
    requireOwner(scope, command.accountId, owner);
    const authority = await this.requirePermission(scope, permission, 'account_groups_replace');
    const state = await this.readState(scope, command.accountId);
    if (state.configVersion !== command.expectedAccessConfigVersion)
      throw new AccessStateConflictError();
    if (sameGroups(state.groupIds, command.groupIds)) return this.noop(scope, permission, state);
    const users = await this.states.selectingUsers(scope, command.accountId);
    const members = await this.readMembers(
      scope,
      users.map((user) => user.userId),
    );
    const delta = prepareAccountPolicies({ command, users, members });
    if (state.accessRevision !== authority.accessRevision) throw new AccessStateConflictError();
    await this.changes.execute(scope, { command, accessRevision: state.accessRevision, delta });
    await this.requirePermission(scope, permission, 'account_groups_replace');
    return Object.freeze({
      changed: true,
      snapshot: snapshot(await this.readState(scope, command.accountId)),
      prunedUsers: delta.prunedUsers,
    });
  }
  private async noop(
    scope: TransactionScope,
    permission: unknown,
    state: AccountGroupState,
  ): Promise<AccountGroupPolicyChangeResult> {
    await this.requirePermission(scope, permission, 'account_groups_replace');
    return Object.freeze({
      changed: false,
      snapshot: snapshot(state),
      prunedUsers: Object.freeze([]),
    });
  }
  private async readState(scope: TransactionScope, target: string): Promise<AccountGroupState> {
    const state = await this.states.account(scope, target);
    if (state?.accountId !== target) throw new AccessContextUnavailableError();
    return state;
  }
  private async readMembers(
    scope: TransactionScope,
    ids: readonly string[],
  ): Promise<ReadonlyMap<string, MembershipState>> {
    const result = new Map<string, MembershipState>();
    for (let offset = 0; offset < ids.length; offset += 100) {
      const batch = ids.slice(offset, offset + 100);
      const members = await this.identity.findMemberships(scope, { userIds: batch });
      if (members.length !== batch.length) throw new AccessContextUnavailableError();
      for (const member of members) {
        if (
          member.tenantId !== scope.tenantId ||
          !batch.includes(member.userId) ||
          result.has(member.userId)
        )
          throw new AccessContextUnavailableError();
        result.set(member.userId, Object.freeze({ ...member }));
      }
    }
    return result;
  }
  private async requirePermission(
    scope: TransactionScope,
    permission: unknown,
    operation: 'account_groups_read' | 'account_groups_replace',
  ): Promise<CheckedAdministrationFacts> {
    const current = await this.access.revalidateAdministration(scope, permission);
    if (
      current.tenantId !== scope.tenantId ||
      current.operation !== operation ||
      current.targets.length !== 0
    )
      throw new AccessDeniedError();
    return current;
  }
}
