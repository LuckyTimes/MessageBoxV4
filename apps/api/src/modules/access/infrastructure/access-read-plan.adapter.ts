import { Injectable } from '@nestjs/common';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  AccessContextResolver,
  type CurrentAccessAuthority,
} from '../application/access-context.js';
import { AccessDeniedError } from '../application/access-policy.js';
import {
  AccessReadFacade,
  CurrentReadAccessFactsPort,
  type CheckedAccessReadPlan,
  type CurrentReadAccessFacts,
} from '../application/access-read-plan.js';

interface ReadPlanEntry {
  readonly scope: TransactionScope;
  readonly context: unknown;
}
function requireCurrentRole(authority: CurrentAccessAuthority): void {
  switch (authority.actor.role) {
    case 'tenant_admin':
    case 'supervisor':
    case 'manager':
      return;
    default:
      throw new AccessDeniedError();
  }
}
function snapshot(
  authority: CurrentAccessAuthority,
  facts: CurrentReadAccessFacts,
): CheckedAccessReadPlan {
  return Object.freeze({
    policyVersion: 'current-and-historical-v1',
    tenantId: authority.actor.tenantId,
    actorUserId: authority.actor.userId,
    isTenantAdmin: authority.actor.role === 'tenant_admin',
    userGroupIds: Object.freeze([...facts.userGroupIds]),
    permittedAccountIds: Object.freeze([...facts.permittedAccountIds]),
    accountGroups: Object.freeze(
      facts.accountGroups.map((account) =>
        Object.freeze({
          accountId: account.accountId,
          groupIds: Object.freeze([...account.groupIds]),
        }),
      ),
    ),
    lifecycleRevision: authority.workspace.lifecycleRevision,
    membershipRevision: authority.actor.membershipRevision,
    credentialRevision: authority.actor.credentialRevision,
    authRevision: authority.actor.authRevision,
    accessRevision: facts.accessRevision,
    configVersion: facts.configVersion,
  });
}
@Injectable()
export class CurrentAccessReadFacade extends AccessReadFacade {
  private readonly plans = new WeakMap<object, ReadPlanEntry>();
  constructor(
    private readonly contexts: AccessContextResolver,
    private readonly facts: CurrentReadAccessFactsPort,
  ) {
    super();
  }
  async create(scope: TransactionScope, context: unknown): Promise<object> {
    const entry = Object.freeze({ scope, context });
    await this.check(entry);
    const plan = Object.freeze({});
    this.plans.set(plan, entry);
    return plan;
  }
  async revalidate(scope: TransactionScope, plan: unknown): Promise<CheckedAccessReadPlan> {
    if (typeof plan !== 'object' || plan === null) throw new AccessDeniedError();
    const entry = this.plans.get(plan);
    if (entry?.scope !== scope) throw new AccessDeniedError();
    return this.check(entry);
  }
  private async check(entry: ReadPlanEntry): Promise<CheckedAccessReadPlan> {
    const before = await this.contexts.current(entry.scope, entry.context, 'shared');
    requireCurrentRole(before);
    const result = await this.facts.find(entry.scope, before.actor.userId);
    const current = await this.contexts.current(entry.scope, entry.context, 'shared');
    requireCurrentRole(current);
    if (
      result.status !== 'found' ||
      result.facts.tenantId !== entry.scope.tenantId ||
      result.facts.userId !== current.actor.userId ||
      current.actor.membershipRevision !== before.actor.membershipRevision ||
      current.workspace.lifecycleRevision !== before.workspace.lifecycleRevision
    )
      throw new AccessDeniedError();
    return snapshot(current, result.facts);
  }
}
