import { Injectable } from '@nestjs/common';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope, TrustedTenantBinding } from '#platform/database/transaction-scope';
import { ProvisioningCompletionPort } from '#platform/database/platform-provisioning';
import { InitialOwnerRepository } from '../../application/initial-owner.js';
import { MembershipRepositoryFactory } from '../../application/memberships.js';
import { MembershipCreationWriter } from '../../application/membership-creation.js';
import { MembershipDeniedError, type MembershipState } from '../../domain/memberships.js';

@Injectable()
export class DrizzleInitialOwnerRepository extends InitialOwnerRepository {
  constructor(
    private readonly runner: TransactionRunner,
    private readonly completion: ProvisioningCompletionPort,
    private readonly factory: MembershipRepositoryFactory,
    private readonly writer: MembershipCreationWriter,
  ) {
    super();
  }
  async create(
    scope: TransactionScope,
    input: Readonly<{
      email: string;
      name: string;
      encodedCredential: string;
      membershipId: string;
    }>,
  ): Promise<MembershipState> {
    const { binding, ownerId } = this.binding(scope);
    const repository = this.factory.bind(scope, binding);
    if (await repository.find(ownerId)) throw new MembershipDeniedError();
    const membership: MembershipState = Object.freeze({
      tenantId: binding.tenantId,
      userId: ownerId,
      membershipId: input.membershipId,
      email: input.email,
      name: input.name,
      role: 'tenant_admin',
      userEnabled: true,
      membershipEnabled: true,
      hasOwnerGrant: true,
      hasUsableLocalCredential: true,
      configVersion: 1n,
      membershipRevision: 1n,
      credentialRevision: 1n,
      authRevision: 1n,
    });
    await this.writer.create(scope, binding, {
      membership,
      encodedCredential: input.encodedCredential,
    });
    const current = await this.current(scope);
    if (!current) throw new MembershipDeniedError();
    return current;
  }
  async current(scope: TransactionScope): Promise<MembershipState | null> {
    const { binding, ownerId } = this.binding(scope);
    const member = await this.factory.bind(scope, binding).find(ownerId);
    this.binding(scope);
    return member?.snapshot() ?? null;
  }
  private binding(
    scope: TransactionScope,
  ): Readonly<{ binding: TrustedTenantBinding; ownerId: string }> {
    const expected = this.completion.requireProvisioning(scope);
    const binding = this.runner.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'exclusive',
    });
    if (expected.tenantId !== binding.tenantId || expected.operationId !== scope.operationId)
      throw new MembershipDeniedError();
    return { binding, ownerId: expected.ownerId };
  }
}
