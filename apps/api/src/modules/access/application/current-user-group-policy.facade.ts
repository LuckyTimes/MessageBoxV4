import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { MessageBoxUuid } from '@app/contracts';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  AccessDeniedError,
  AccessFacade,
  CurrentAccessFactsPort,
  type CheckedAdministrationFacts,
  type CurrentAccessFacts,
  AccessContextUnavailableError,
} from './access-policy.js';
import {
  UserGroupPolicyFacade,
  UserGroupPolicyVersionConflictError,
  type UserGroupPolicyCommand,
  type UserGroupPolicyChange,
  type UserGroupPolicyChangeResult,
  type UserPolicyOwnerFacts,
  type UserGroupPolicyRequest,
  type UserGroupPolicySnapshot,
} from './user-group-policy.facade.js';

import { SendPolicy } from '../domain/groups-policy.js';
import { GroupGrantsRepository, GrantsStateRepository } from './groups-policy.js';

function sameIds(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && right.every((id) => left.includes(id));
}
function snapshotCommand(command: UserGroupPolicyCommand): UserGroupPolicyCommand {
  if (command.kind === 'groups')
    return Object.freeze({ ...command, groupIds: Object.freeze([...command.groupIds]) });
  const policy =
    command.policy.mode === 'inherit'
      ? Object.freeze({ mode: 'inherit' } as const)
      : Object.freeze({
          mode: 'selected' as const,
          accountIds: Object.freeze([...command.policy.accountIds]),
        });
  return Object.freeze({ ...command, policy });
}

@Injectable()
export class CurrentUserGroupPolicyFacade extends UserGroupPolicyFacade {
  constructor(
    private readonly access: AccessFacade,
    private readonly currentFacts: CurrentAccessFactsPort,
    private readonly groups: GroupGrantsRepository,
    private readonly grants: GrantsStateRepository,
  ) {
    super();
  }

  async read(
    scope: TransactionScope,
    permission: unknown,
    request: UserGroupPolicyRequest,
  ): Promise<UserGroupPolicySnapshot> {
    const parsed = MessageBoxUuid.safeParse(request.userId);
    if (!parsed.success) throw new AccessDeniedError();
    const userId = parsed.data.toLowerCase();
    const before = await this.requirePermission(scope, permission, userId);
    const result = await this.currentFacts.find(scope, { userId, accountIds: [] });
    const after = await this.requirePermission(scope, permission, userId);
    this.requireStableAuthority(before.authority, after.authority);
    if (
      result.status !== 'found' ||
      result.facts.tenantId !== scope.tenantId ||
      result.facts.userId !== userId ||
      result.facts.accessRevision !== after.authority.accessRevision ||
      before.identityConfigVersion !== after.identityConfigVersion
    ) {
      throw new AccessDeniedError();
    }
    const facts = result.facts;
    const policy =
      facts.sendPolicy.mode === 'inherit'
        ? Object.freeze({ mode: 'inherit' } as const)
        : Object.freeze({
            mode: 'selected' as const,
            accountIds: Object.freeze([...facts.sendPolicy.accountIds]),
          });
    return Object.freeze({
      userId,
      identityConfigVersion: after.identityConfigVersion.toString(),
      accessConfigVersion: facts.configVersion,
      accessRevision: facts.accessRevision,
      groupIds: Object.freeze([...facts.userGroupIds]),
      policy,
    });
  }

  async change(
    scope: TransactionScope,
    permission: unknown,
    input: UserGroupPolicyChange,
  ): Promise<UserGroupPolicyChangeResult> {
    const command = snapshotCommand(input.command);
    const owners = Object.freeze({
      ...input.owners,
      accounts: Object.freeze(
        input.owners.accounts.map((account) => Object.freeze({ ...account })),
      ),
    });
    const before = await this.requireMutation(scope, permission, command);
    const current = await this.currentFacts.find(scope, { userId: command.userId, accountIds: [] });
    if (current.status !== 'found') throw new AccessDeniedError();
    this.requireVersions(scope, command, { owners, current: current.facts, authority: before });
    const policy = await this.nextPolicy(scope, command, owners, current.facts);
    const admitted = await this.requireMutation(scope, permission, command);
    this.requireStableAuthority(before, admitted);
    const change = {
      userId: command.userId,
      expectedVersion: command.expectedAccessConfigVersion,
      policy,
    };
    const changed =
      command.kind === 'groups'
        ? await this.groups.stageUserGroups(scope, { ...change, groupIds: command.groupIds })
        : await this.grants.stageUserSendPolicy(scope, change);
    if (changed)
      await this.grants.finalizeAuthorityChange(scope, {
        expectedRevision: current.facts.accessRevision,
        eventId: randomUUID(),
      });
    await this.requireMutation(scope, permission, command);
    return Object.freeze({ changed });
  }

  private async requireMutation(
    scope: TransactionScope,
    permission: unknown,
    command: UserGroupPolicyCommand,
  ): Promise<CheckedAdministrationFacts> {
    const facts = await this.access.revalidateAdministration(scope, permission);
    const operation = command.kind === 'groups' ? 'user_groups_replace' : 'user_send_policy_set';
    if (
      facts.tenantId !== scope.tenantId ||
      facts.operation !== operation ||
      facts.targets.length !== 1 ||
      facts.targets[0]?.userId !== command.userId
    )
      throw new AccessDeniedError();
    return facts;
  }

  private requireVersions(
    scope: TransactionScope,
    command: UserGroupPolicyCommand,
    input: Readonly<{
      owners: UserPolicyOwnerFacts;
      current: CurrentAccessFacts;
      authority: CheckedAdministrationFacts;
    }>,
  ): void {
    const { owners, current, authority } = input;
    if (
      owners.tenantId !== scope.tenantId ||
      owners.userId !== command.userId ||
      current.tenantId !== scope.tenantId ||
      current.userId !== command.userId
    )
      throw new AccessDeniedError();
    if (
      command.expectedIdentityConfigVersion !== authority.targets[0]?.configVersion.toString() ||
      command.expectedIdentityConfigVersion !== owners.identityConfigVersion ||
      command.expectedAccessConfigVersion !== current.configVersion
    )
      throw new UserGroupPolicyVersionConflictError();
  }

  private async nextPolicy(
    scope: TransactionScope,
    command: UserGroupPolicyCommand,
    owners: UserPolicyOwnerFacts,
    current: CurrentAccessFacts,
  ): Promise<SendPolicy> {
    if (command.kind === 'groups' && sameIds(command.groupIds, current.userGroupIds)) {
      const retained = current.sendPolicy.mode === 'selected' ? current.sendPolicy.accountIds : [];
      return SendPolicy.create(current.sendPolicy, retained);
    }
    const selection = command.kind === 'policy' ? command.policy : current.sendPolicy;
    if (selection.mode === 'inherit') return SendPolicy.create(selection, []);
    const groupIds = command.kind === 'groups' ? command.groupIds : current.userGroupIds;
    const allowed = await this.authorizedAccounts(scope, current, {
      ids: selection.accountIds,
      groupIds,
      owners,
    });
    const policy = SendPolicy.create(selection, selection.accountIds);
    return command.kind === 'groups'
      ? policy.pruneRevokedAccounts(allowed)
      : SendPolicy.create(selection, allowed);
  }

  private async authorizedAccounts(
    scope: TransactionScope,
    current: CurrentAccessFacts,
    input: Readonly<{
      ids: readonly string[];
      groupIds: readonly string[];
      owners: UserPolicyOwnerFacts;
    }>,
  ): Promise<readonly string[]> {
    const allowed: string[] = [];
    const owners = new Map(input.owners.accounts.map((account) => [account.accountId, account]));
    if (owners.size !== input.ids.length) throw new AccessContextUnavailableError();
    for (let offset = 0; offset < input.ids.length; offset += 100) {
      const ids = input.ids.slice(offset, offset + 100);
      const result = await this.currentFacts.find(scope, {
        userId: current.userId,
        accountIds: ids,
      });
      if (result.status !== 'found') throw new AccessContextUnavailableError();
      if (
        result.facts.configVersion !== current.configVersion ||
        result.facts.accessRevision !== current.accessRevision
      )
        throw new UserGroupPolicyVersionConflictError();
      for (const account of result.facts.accountGroups) {
        const owner = owners.get(account.accountId);
        if (
          this.isAuthorizedAccount(scope, {
            owner,
            groupIds: account.groupIds,
            proposedGroupIds: input.groupIds,
            role: input.owners.role,
          })
        )
          allowed.push(account.accountId);
      }
    }
    return Object.freeze(allowed);
  }

  private isAuthorizedAccount(
    scope: TransactionScope,
    input: Readonly<{
      owner: UserPolicyOwnerFacts['accounts'][number] | undefined;
      groupIds: readonly string[];
      proposedGroupIds: readonly string[];
      role: UserPolicyOwnerFacts['role'];
    }>,
  ): boolean {
    if (input.owner?.tenantId !== scope.tenantId) throw new AccessContextUnavailableError();
    return (
      !input.owner.archived &&
      (input.role === 'tenant_admin' ||
        input.groupIds.some((id) => input.proposedGroupIds.includes(id)))
    );
  }

  private async requirePermission(
    scope: TransactionScope,
    permission: unknown,
    userId: string,
  ): Promise<Readonly<{ authority: CheckedAdministrationFacts; identityConfigVersion: bigint }>> {
    const authority = await this.access.revalidateAdministration(scope, permission);
    const target = authority.targets[0];
    if (
      authority.tenantId !== scope.tenantId ||
      authority.operation !== 'user_group_policy_read' ||
      authority.targets.length !== 1 ||
      target?.userId !== userId
    ) {
      throw new AccessDeniedError();
    }
    return { authority, identityConfigVersion: target.configVersion };
  }

  private requireStableAuthority(
    before: CheckedAdministrationFacts,
    after: CheckedAdministrationFacts,
  ): void {
    if (
      before.actorUserId !== after.actorUserId ||
      before.lifecycleRevision !== after.lifecycleRevision ||
      before.membershipRevision !== after.membershipRevision ||
      before.credentialRevision !== after.credentialRevision ||
      before.authRevision !== after.authRevision ||
      before.accessRevision !== after.accessRevision ||
      before.configVersion !== after.configVersion
    ) {
      throw new AccessDeniedError();
    }
  }
}
