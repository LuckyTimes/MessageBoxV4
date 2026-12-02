import { Injectable } from '@nestjs/common';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { AccessDeniedError } from '../application/access-policy.js';
import { AccessReadFacade, type CheckedAccessReadPlan } from '../application/access-read-plan.js';
import { GroupCatalogRepository, type GroupCatalogEntry } from '../application/groups-policy.js';
import {
  ContactGroupGrantFacade,
  type ContactGroupRequest,
  type CheckedContactGroupGrant,
} from '../application/contact-group-grant.js';

import { SessionResourceAuthorityFacade } from '../application/session-resource-authority.js';

interface GrantEntry {
  readonly scope: TransactionScope;
  readonly plan: object;
  readonly groupId: string | null;
  readonly bindingPermission?: object;
}
function chooseGroup(
  request: ContactGroupRequest,
  facts: CheckedAccessReadPlan,
  groups: readonly GroupCatalogEntry[],
): string | null {
  if (request.groupId !== undefined) return request.groupId;
  return (
    groups.find((group) => facts.isTenantAdmin || facts.userGroupIds.includes(group.id))?.id ?? null
  );
}
function requireGroup(
  groupId: string | null,
  facts: CheckedAccessReadPlan,
  groups: readonly GroupCatalogEntry[],
): void {
  if (groupId === null) {
    if (!facts.isTenantAdmin) throw new AccessDeniedError();
    return;
  }
  if (!groups.some((group) => group.id === groupId)) throw new AccessDeniedError();
  if (!facts.isTenantAdmin && !facts.userGroupIds.includes(groupId)) throw new AccessDeniedError();
}
@Injectable()
export class CurrentContactGroupGrantFacade extends ContactGroupGrantFacade {
  private readonly grants = new WeakMap<object, GrantEntry>();
  constructor(
    private readonly reads: AccessReadFacade,
    private readonly catalog: GroupCatalogRepository,
    private readonly resources: SessionResourceAuthorityFacade,
  ) {
    super();
  }
  async authorize(
    scope: TransactionScope,
    context: unknown,
    request: ContactGroupRequest,
  ): Promise<object> {
    const input = Object.freeze({ ...request });
    const plan = await this.reads.create(scope, context);
    const groups = await this.catalog.list(scope);
    const facts = await this.reads.revalidate(scope, plan);
    const groupId = chooseGroup(input, facts, groups);
    requireGroup(groupId, facts, groups);
    const entry = Object.freeze({ scope, plan, groupId });
    const grant = Object.freeze({});
    this.grants.set(grant, entry);
    return grant;
  }
  async authorizeBinding(
    scope: TransactionScope,
    context: unknown,
    sourceResource: unknown,
  ): Promise<object> {
    const permission = await this.resources.authorize(scope, context, sourceResource, {
      action: 'bind',
      target: { kind: 'new' },
    });
    const checked = await this.resources.revalidate(scope, permission);
    if (checked.action !== 'bind') throw new AccessDeniedError();
    const plan = await this.reads.create(scope, context);
    const entry = Object.freeze({
      scope,
      plan,
      groupId: checked.resource.currentGroupId,
      bindingPermission: permission,
    });
    const grant = Object.freeze({});
    this.grants.set(grant, entry);
    return grant;
  }
  async revalidate(scope: TransactionScope, grant: unknown): Promise<CheckedContactGroupGrant> {
    if (typeof grant !== 'object' || grant === null) throw new AccessDeniedError();
    const entry = this.grants.get(grant);
    if (entry?.scope !== scope) throw new AccessDeniedError();
    await this.reads.revalidate(scope, entry.plan);
    const groups = await this.catalog.list(scope);
    const authority = await this.reads.revalidate(scope, entry.plan);
    if (entry.bindingPermission !== undefined) {
      const binding = await this.resources.revalidate(scope, entry.bindingPermission);
      if (binding.action !== 'bind' || binding.resource.currentGroupId !== entry.groupId)
        throw new AccessDeniedError();
      if (entry.groupId !== null && !groups.some((group) => group.id === entry.groupId))
        throw new AccessDeniedError();
    } else requireGroup(entry.groupId, authority, groups);
    return Object.freeze({ purpose: 'create_contact', groupId: entry.groupId, authority });
  }
}
