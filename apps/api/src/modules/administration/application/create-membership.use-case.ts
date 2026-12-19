import { adminPrincipal } from './cabinet-credentials.js';
import { Injectable } from '@nestjs/common';
import {
  AccessFacade,
  AccessInitializationFacade,
  type InitialMemberSendPolicy,
  type InitializedMemberAccess,
} from '#modules/access';
import {
  IdentityMembershipCreationFacade,
  type MembershipCreationInput,
  type MembershipState,
} from '#modules/identity';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { DomainError } from '#shared/domain/domain-error';

class MembershipCreationDeniedError extends DomainError {
  readonly code = 'ACCESS_DENIED';
  readonly kind = 'forbidden';
  constructor() {
    super('Membership creation is not permitted.');
  }
}
export type CreateMemberCommand = MembershipCreationInput &
  Readonly<{ groupIds: readonly string[]; policy: InitialMemberSendPolicy }>;
@Injectable()
export class CreateMembershipUseCase {
  constructor(
    private readonly runner: TransactionRunner,
    private readonly access: AccessFacade,
    private readonly identity: IdentityMembershipCreationFacade,
    private readonly initialization: AccessInitializationFacade,
  ) {}
  async execute(
    scope: TransactionScope,
    sessionProof: unknown,
    input: CreateMemberCommand,
  ): Promise<Readonly<{ membership: MembershipState; access: InitializedMemberAccess }>> {
    const command = {
      ...input,
      groupIds: [...input.groupIds],
      policy:
        input.policy.mode === 'inherit'
          ? { mode: 'inherit' as const }
          : { mode: 'selected' as const, accountIds: [...input.policy.accountIds] },
    };
    const binding = this.runner.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'exclusive',
    });
    const context = await this.access.resolveCurrentContext(scope, adminPrincipal(sessionProof));
    const permission = await this.access.authorizeAdministration(scope, context, {
      operation: 'membership_create',
      targetUserIds: [],
    });
    const checked = await this.access.revalidateAdministration(scope, permission);
    if (
      checked.tenantId !== binding.tenantId ||
      checked.actorUserId !== binding.actorId ||
      checked.operation !== 'membership_create' ||
      checked.targets.length !== 0
    )
      throw new MembershipCreationDeniedError();
    const created = await this.identity.createMembership(scope, command);
    const access = await this.initialization.initializeMember(scope, permission, {
      newMembershipProof: created.newMembershipProof,
      groupIds: command.groupIds,
      policy: command.policy,
    });
    return { membership: created.membership, access };
  }
}
