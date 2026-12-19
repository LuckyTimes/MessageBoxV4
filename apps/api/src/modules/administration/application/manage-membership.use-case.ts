import { adminPrincipal } from './cabinet-credentials.js';
import { Injectable } from '@nestjs/common';
import { AccessFacade } from '#modules/access';
import { IdentityFacade, type IdentityUpdate, type MembershipState } from '#modules/identity';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { DomainError } from '#shared/domain/domain-error';

class MembershipAdministrationDeniedError extends DomainError {
  readonly code = 'ACCESS_DENIED';
  readonly kind = 'forbidden';
  constructor() {
    super('Membership administration is not permitted.');
  }
}

@Injectable()
export class ManageMembershipUseCase {
  constructor(
    private readonly transactions: TransactionRunner,
    private readonly access: AccessFacade,
    private readonly identity: IdentityFacade,
  ) {}

  async execute(
    scope: TransactionScope,
    sessionProof: unknown,
    input: IdentityUpdate,
  ): Promise<MembershipState> {
    const command = Object.freeze({ ...input, patch: Object.freeze({ ...input.patch }) });
    const binding = this.requireScope(scope);
    const context = await this.access.resolveCurrentContext(scope, adminPrincipal(sessionProof));
    const permission = await this.access.authorizeAdministration(scope, context, {
      operation: 'membership_update',
      targetUserIds: [command.userId],
    });
    const checked = await this.access.revalidateAdministration(scope, permission);
    if (
      checked.tenantId !== binding.tenantId ||
      checked.actorUserId !== binding.actorId ||
      checked.operation !== 'membership_update' ||
      checked.targets.length !== 1 ||
      checked.targets[0]?.userId !== command.userId
    )
      throw new MembershipAdministrationDeniedError();
    this.requireScope(scope);
    const result = await this.identity.updateMembership(scope, command);
    this.requireScope(scope);
    return result;
  }

  private requireScope(scope: TransactionScope): Readonly<{ tenantId: string; actorId: string }> {
    return this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'exclusive',
    });
  }
}
