import { Injectable } from '@nestjs/common';
import {
  AccessFacade,
  GroupsCatalogFacade,
  UserGroupPolicyFacade,
  type CatalogGroup,
  type UserGroupPolicySnapshot,
} from '#modules/access';
import {
  MembershipDirectoryFacade,
  type MembershipDirectoryEntry,
  type MembershipDirectoryQuery,
} from '#modules/identity';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import { DomainError } from '#shared/domain/domain-error';

export type TenantAdminOverviewEntry = MembershipDirectoryEntry &
  Readonly<{
    groupIds: readonly string[];
    policy: UserGroupPolicySnapshot['policy'];
    accessConfigVersion: number;
    accessRevision: number;
  }>;
export type TenantAdminOverviewResult = Readonly<{
  items: readonly TenantAdminOverviewEntry[];
  nextAfterUserId: string | null;
  groups: readonly CatalogGroup[];
}>;
class TenantAdminOverviewDeniedError extends DomainError {
  readonly code = 'ACCESS_DENIED';
  readonly kind = 'forbidden';
  constructor() {
    super('Tenant administration overview is not permitted');
  }
}

/** Read-only composition of owning facts under one genuine tenant authority fence. */
@Injectable()
export class TenantAdminOverviewOperation {
  constructor(
    private readonly access: AccessFacade,
    private readonly directory: MembershipDirectoryFacade,
    private readonly groups: GroupsCatalogFacade,
    private readonly policies: UserGroupPolicyFacade,
  ) {}
  async execute(
    scope: TransactionScope,
    proof: unknown,
    query: MembershipDirectoryQuery,
    kind: 'full_iframe' | 'local_cookie' = 'local_cookie',
  ): Promise<TenantAdminOverviewResult> {
    const input = Object.freeze({ ...query });
    const context = await this.access.resolveCurrentContext(scope, { kind, proof });
    const membersPermission = await this.permission(scope, context, 'membership_list');
    const groupsPermission = await this.permission(scope, context, 'group_list');
    const directory = await this.directory.list(scope, input);
    await this.validate(scope, membersPermission, 'membership_list');
    const groups = await this.groups.list(scope, groupsPermission);
    await this.validate(scope, groupsPermission, 'group_list');
    const items = await this.readMembers(scope, context, directory.items, groups);
    const result = Object.freeze({
      items,
      nextAfterUserId: directory.nextAfterUserId,
      groups: Object.freeze(groups.map(copyGroup)),
    });
    await this.validate(scope, membersPermission, 'membership_list');
    await this.validate(scope, groupsPermission, 'group_list');
    return result;
  }
  private async permission(
    scope: TransactionScope,
    context: unknown,
    operation: 'membership_list' | 'group_list',
  ): Promise<object> {
    const permission = await this.access.authorizeAdministration(scope, context, {
      operation,
      targetUserIds: [],
    });
    await this.validate(scope, permission, operation);
    return permission;
  }
  private async validate(
    scope: TransactionScope,
    permission: unknown,
    operation: 'membership_list' | 'group_list',
  ): Promise<void> {
    const facts = await this.access.revalidateAdministration(scope, permission);
    if (
      facts.tenantId !== scope.tenantId ||
      facts.operation !== operation ||
      facts.targets.length !== 0
    )
      throw new TenantAdminOverviewDeniedError();
  }
  private async readMembers(
    scope: TransactionScope,
    context: unknown,
    entries: readonly MembershipDirectoryEntry[],
    groups: readonly CatalogGroup[],
  ): Promise<readonly TenantAdminOverviewEntry[]> {
    const items: TenantAdminOverviewEntry[] = [];
    for (const entry of entries) items.push(await this.readMember(scope, context, entry, groups));
    return Object.freeze(items);
  }
  private async readMember(
    scope: TransactionScope,
    context: unknown,
    entry: MembershipDirectoryEntry,
    groups: readonly CatalogGroup[],
  ): Promise<TenantAdminOverviewEntry> {
    const permission = await this.access.authorizeAdministration(scope, context, {
      operation: 'user_group_policy_read',
      targetUserIds: [entry.id],
    });
    const policy = await this.policies.read(scope, permission, { userId: entry.id });
    if (
      policy.userId !== entry.id ||
      policy.identityConfigVersion !== entry.configVersion ||
      policy.groupIds.some((id) => !groups.some((group) => group.id === id))
    )
      throw new DatabaseUnavailableError();
    return combine(entry, policy);
  }
}
function combine(
  entry: MembershipDirectoryEntry,
  policy: UserGroupPolicySnapshot,
): TenantAdminOverviewEntry {
  return Object.freeze({
    id: entry.id,
    email: entry.email,
    name: entry.name,
    role: entry.role,
    enabled: entry.enabled,
    hasOwnerGrant: entry.hasOwnerGrant,
    configVersion: entry.configVersion,
    groupIds: Object.freeze([...policy.groupIds]),
    policy: policy.policy,
    accessConfigVersion: policy.accessConfigVersion,
    accessRevision: policy.accessRevision,
  });
}
function copyGroup(group: CatalogGroup): CatalogGroup {
  return Object.freeze({ id: group.id, name: group.name, configVersion: group.configVersion });
}
