import { Injectable, type OnModuleInit } from '@nestjs/common';
import { IdentityFacade } from '#modules/identity';
import { WorkspaceFacade } from '#modules/workspaces';
import {
  DialogEmbedFacade,
  IntegrationDeliveryOrigin,
  CabinetLocalRegistration,
  CabinetSsoFacade,
  type CabinetLocalAuthority,
} from '#modules/integrations';
import {
  TenantAdmissionRegistry,
  type IntegrationAdmissionVerifier,
} from '#platform/database/tenant-admission';
import type { TransactionScope, TrustedTenantBinding } from '#platform/database/transaction-scope';
import { TransactionRunner } from '#platform/database/transaction-runner';
import { DomainError } from '#shared/domain/domain-error';
class CabinetAuthorityDenied extends DomainError {
  readonly code = 'ACCESS_DENIED';
  readonly kind = 'forbidden';
  constructor() {
    super('Access denied.');
  }
}
@Injectable()
export class CabinetLocalAuthorityProducer implements OnModuleInit {
  constructor(
    private readonly identity: IdentityFacade,
    private readonly workspaces: WorkspaceFacade,
    private readonly registration: CabinetLocalRegistration,
    private readonly runner: TransactionRunner,
  ) {}
  onModuleInit(): void {
    this.registration.register(this);
  }
  async current(scope: TransactionScope, userId: string): Promise<CabinetLocalAuthority> {
    const b = this.runner.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'shared',
    });
    if (b.actorId !== userId) throw new CabinetAuthorityDenied();
    const member = await this.identity.findMembership(scope, { userId });
    const workspace = await this.workspaces.requireActive(scope);
    if (
      !member?.userEnabled ||
      !member.membershipEnabled ||
      member.tenantId !== b.tenantId ||
      workspace.tenantId !== b.tenantId
    )
      throw new CabinetAuthorityDenied();
    return {
      membershipId: member.membershipId,
      membershipRevision: member.membershipRevision.toString(),
      credentialRevision: member.credentialRevision.toString(),
      authRevision: member.authRevision.toString(),
      lifecycleRevision: workspace.lifecycleRevision,
      role: member.role,
    };
  }
}
@Injectable()
export class CabinetAdmission implements IntegrationAdmissionVerifier, OnModuleInit {
  constructor(
    private readonly sso: CabinetSsoFacade,
    private readonly registry: TenantAdmissionRegistry,
    private readonly dialog: DialogEmbedFacade,
    private readonly originals: IntegrationDeliveryOrigin,
  ) {}
  onModuleInit(): void {
    this.registry.registerIntegrationVerifier(this);
  }
  owns(proof: unknown): boolean {
    return this.sso.owns(proof) || this.dialog.owns(proof) || this.originals.owns(proof);
  }
  resolve(proof: unknown): TrustedTenantBinding {
    if (this.originals.owns(proof)) return this.originals.resolve(proof);
    return this.dialog.owns(proof) ? this.dialog.resolve(proof) : this.sso.resolve(proof);
  }
  async revalidate(scope: TransactionScope, proof: unknown): Promise<void> {
    if (this.originals.owns(proof)) await this.originals.revalidate(scope, proof);
    else if (this.dialog.owns(proof)) await this.dialog.revalidateAdmission(scope, proof);
    else await this.sso.revalidate(scope, proof);
  }
}
