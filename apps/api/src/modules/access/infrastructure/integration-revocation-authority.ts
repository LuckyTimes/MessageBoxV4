import { Injectable } from '@nestjs/common';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope, TrustedTenantBinding } from '#platform/database/transaction-scope';
import { IdentityFacade, type MembershipState } from '#modules/identity';
import { WorkspaceFacade } from '#modules/workspaces';
import { CurrentAccessFactsPort } from '../application/access-policy.js';
import { RevocationDeniedError, type RevocationLocalState } from '../domain/revocation.js';

function requireActiveActor(
  actor: MembershipState | null,
  binding: Readonly<{ tenantId: string; actorId: string }>,
): asserts actor is MembershipState {
  if (
    !actor?.userEnabled ||
    !actor.membershipEnabled ||
    actor.tenantId !== binding.tenantId ||
    actor.userId !== binding.actorId
  )
    throw new RevocationDeniedError();
}

@Injectable()
export class IntegrationRevocationAuthority {
  constructor(
    private readonly transactions: TransactionRunner,
    private readonly identity: IdentityFacade,
    private readonly workspaces: WorkspaceFacade,
    private readonly facts: CurrentAccessFactsPort,
  ) {}
  binding(scope: TransactionScope): TrustedTenantBinding {
    return this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'shared',
    });
  }
  async dialogAccessVersion(scope: TransactionScope): Promise<number> {
    // The tenant-wide accessRevision also changes when other users are edited.
    return (await this.policy(scope, this.binding(scope))).configVersion;
  }
  private async policy(scope: TransactionScope, binding: TrustedTenantBinding) {
    const policy = await this.facts.find(scope, { userId: binding.actorId, accountIds: [] });
    this.binding(scope);
    if (
      policy.status !== 'found' ||
      policy.facts.tenantId !== binding.tenantId ||
      policy.facts.userId !== binding.actorId
    )
      throw new RevocationDeniedError();
    return policy.facts;
  }
  async load(scope: TransactionScope): Promise<RevocationLocalState> {
    const binding = this.binding(scope);
    const actor = await this.identity.findMembership(scope, { userId: binding.actorId });
    const workspace = await this.workspaces.requireActive(scope);
    const policy = await this.policy(scope, binding);
    requireActiveActor(actor, binding);
    if (workspace.tenantId !== binding.tenantId) throw new RevocationDeniedError();
    return Object.freeze({
      tenantId: binding.tenantId,
      actorUserId: binding.actorId,
      lifecycleRevision: workspace.lifecycleRevision,
      membershipRevision: actor.membershipRevision,
      credentialRevision: actor.credentialRevision,
      authRevision: actor.authRevision,
      accessRevision: policy.accessRevision,
      configVersion: policy.configVersion,
    });
  }
}
