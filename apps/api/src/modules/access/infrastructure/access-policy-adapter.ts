import { Injectable } from '@nestjs/common';
import type { LockMode, TransactionScope } from '#platform/database/transaction-scope';
import { AccessContextResolver } from '../application/access-context.js';
import {
  AccessFacade,
  AccessDeniedError,
  CurrentAccessFactsPort,
  type AccessContextRequest,
  type CurrentAccessProjection,
  type AccessAdministrationRequest,
  type CheckedAdministrationFacts,
  type CheckedAdministrationTarget,
} from '../application/access-policy.js';

interface PermissionEntry {
  readonly scope: TransactionScope;
  readonly context: unknown;
  readonly request: AccessAdministrationRequest;
}
const operationRequiresUserTarget = Object.freeze({
  community_create_unassigned: false,
  provider_read_boundary: false,
  group_list: false,
  membership_list: false,
  audit_read: false,
  user_group_policy_read: true,
  group_create: false,
  group_rename: false,
  group_delete: false,
  account_groups_read: false,
  account_groups_replace: false,
  membership_create: false,
  user_groups_replace: true,
  user_send_policy_set: true,
  membership_update: true,
  sessions_revoke_all: true,
} satisfies Readonly<Record<AccessAdministrationRequest['operation'], boolean>>);

function requiresUserTarget(request: AccessAdministrationRequest): boolean {
  if (!Object.hasOwn(operationRequiresUserTarget, request.operation)) throw new AccessDeniedError();
  return operationRequiresUserTarget[request.operation];
}
function snapshotRequest(request: AccessAdministrationRequest): AccessAdministrationRequest {
  const targetUserIds = Object.freeze([...request.targetUserIds]);
  const expected = requiresUserTarget(request) ? 1 : 0;
  if (targetUserIds.length !== expected || targetUserIds.some((id) => id.length === 0)) {
    throw new AccessDeniedError();
  }
  return Object.freeze({ operation: request.operation, targetUserIds });
}
function requiredMode(request: AccessAdministrationRequest): LockMode {
  return request.operation === 'group_list' ||
    request.operation === 'membership_list' ||
    request.operation === 'audit_read' ||
    request.operation === 'user_group_policy_read' ||
    request.operation === 'account_groups_read'
    ? 'shared'
    : 'exclusive';
}

@Injectable()
export class CurrentAccessFacade extends AccessFacade {
  private readonly permissions = new WeakMap<object, PermissionEntry>();
  constructor(
    private readonly contexts: AccessContextResolver,
    private readonly currentFacts: CurrentAccessFactsPort,
  ) {
    super();
  }

  resolveCurrentContext(scope: TransactionScope, request: AccessContextRequest): Promise<object> {
    return this.contexts.create(scope, request);
  }

  async currentProjection(
    scope: TransactionScope,
    context: unknown,
  ): Promise<CurrentAccessProjection> {
    const before = await this.contexts.current(scope, context, 'shared');
    const result = await this.currentFacts.find(scope, {
      userId: before.actor.userId,
      accountIds: [],
    });
    const current = await this.contexts.current(scope, context, 'shared');
    if (
      result.status !== 'found' ||
      result.facts.tenantId !== scope.tenantId ||
      result.facts.userId !== current.actor.userId ||
      current.actor.membershipRevision !== before.actor.membershipRevision ||
      current.workspace.lifecycleRevision !== before.workspace.lifecycleRevision
    ) {
      throw new AccessDeniedError();
    }
    return Object.freeze({
      role: current.actor.role,
      hasOwnerGrant: current.actor.hasOwnerGrant,
      groupIds: Object.freeze([...result.facts.userGroupIds]),
      sendPolicy: result.facts.sendPolicy,
      configVersion: result.facts.configVersion,
      accessRevision: result.facts.accessRevision,
    });
  }

  async authorizeAdministration(
    scope: TransactionScope,
    context: unknown,
    request: AccessAdministrationRequest,
  ): Promise<object> {
    const entry = Object.freeze({ scope, context, request: snapshotRequest(request) });
    await this.check(entry);
    const permission = Object.freeze({});
    this.permissions.set(permission, entry);
    return permission;
  }

  async revalidateAdministration(
    scope: TransactionScope,
    permission: unknown,
  ): Promise<CheckedAdministrationFacts> {
    if (typeof permission !== 'object' || permission === null) throw new AccessDeniedError();
    const entry = this.permissions.get(permission);
    if (entry?.scope !== scope) throw new AccessDeniedError();
    return this.check(entry);
  }

  private async check(entry: PermissionEntry): Promise<CheckedAdministrationFacts> {
    const { scope, context, request } = entry;
    const mode = requiredMode(request);
    const before = await this.contexts.current(scope, context, mode);
    if (before.actor.role !== 'tenant_admin') throw new AccessDeniedError();
    const targets = await this.targets(entry, before.actor.hasOwnerGrant);
    const result = await this.currentFacts.find(scope, {
      userId: before.actor.userId,
      accountIds: [],
    });
    const current = await this.contexts.current(scope, context, mode);
    if (
      current.actor.role !== 'tenant_admin' ||
      current.actor.membershipRevision !== before.actor.membershipRevision ||
      current.workspace.lifecycleRevision !== before.workspace.lifecycleRevision
    )
      throw new AccessDeniedError();
    if (
      result.status !== 'found' ||
      result.facts.tenantId !== scope.tenantId ||
      result.facts.userId !== current.actor.userId
    )
      throw new AccessDeniedError();
    return Object.freeze({
      tenantId: scope.tenantId,
      actorUserId: current.actor.userId,
      operation: request.operation,
      lifecycleRevision: current.workspace.lifecycleRevision,
      membershipRevision: current.actor.membershipRevision,
      credentialRevision: current.actor.credentialRevision,
      authRevision: current.actor.authRevision,
      accessRevision: result.facts.accessRevision,
      configVersion: result.facts.configVersion,
      targets,
    });
  }

  private async targets(
    entry: PermissionEntry,
    isOwner: boolean,
  ): Promise<readonly CheckedAdministrationTarget[]> {
    if (entry.request.targetUserIds.length === 0) return Object.freeze([]);
    const targets = await this.contexts.targets(
      entry.scope,
      entry.context,
      entry.request.targetUserIds,
      requiredMode(entry.request),
    );
    if (targets.length !== entry.request.targetUserIds.length) throw new AccessDeniedError();
    return Object.freeze(
      targets.map((target) => {
        if (
          target.tenantId !== entry.scope.tenantId ||
          target.userId !== entry.request.targetUserIds[0] ||
          (target.hasOwnerGrant && !isOwner && entry.request.operation !== 'user_group_policy_read')
        )
          throw new AccessDeniedError();
        return Object.freeze({
          userId: target.userId,
          hasOwnerGrant: target.hasOwnerGrant,
          configVersion: target.configVersion,
        });
      }),
    );
  }
}
