import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { AccessFacade } from '#modules/access';
import { AuditFacade } from '#modules/audit';
import {
  IdentityFacade,
  type IdentitySessionRevocation,
  type MembershipState,
} from '#modules/identity';
import { TransactionRunner, DatabaseUnavailableError } from '#platform/database/transaction-runner';
import type { TransactionScope, TrustedTenantBinding } from '#platform/database/transaction-scope';
import { DomainError } from '#shared/domain/domain-error';

class RevocationAdministrationDeniedError extends DomainError {
  readonly code = 'ACCESS_DENIED';
  readonly kind = 'forbidden';
  constructor() {
    super('Session revocation is not permitted.');
  }
}
@Injectable()
export class RevokeAccessUseCase {
  constructor(
    private readonly transactions: TransactionRunner,
    private readonly access: AccessFacade,
    private readonly identity: IdentityFacade,
    private readonly audit: AuditFacade,
  ) {}
  async execute(
    scope: TransactionScope,
    proof: unknown,
    input: Readonly<{ command: IdentitySessionRevocation; correlationId: string }>,
  ): Promise<MembershipState> {
    const command = Object.freeze({ ...input.command });
    const correlationId = input.correlationId;
    const binding = this.binding(scope);
    if (command.userId === binding.actorId) throw new RevocationAdministrationDeniedError();
    const context = await this.access.resolveCurrentContext(scope, { kind: 'local_cookie', proof });
    const permission = await this.access.authorizeAdministration(scope, context, {
      operation: 'sessions_revoke_all',
      targetUserIds: [command.userId],
    });
    await this.validate(scope, permission, command.userId);
    const changed = await this.identity.revokeSessions(scope, command);
    this.binding(scope);
    await this.record(scope, binding, changed.userId, correlationId);
    await this.validate(scope, permission, command.userId);
    this.binding(scope);
    return changed;
  }
  private binding(scope: TransactionScope): TrustedTenantBinding {
    return this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'exclusive',
    });
  }
  private async validate(
    scope: TransactionScope,
    permission: unknown,
    userId: string,
  ): Promise<void> {
    const checked = await this.access.revalidateAdministration(scope, permission);
    const binding = this.binding(scope);
    if (
      checked.tenantId !== binding.tenantId ||
      checked.actorUserId !== binding.actorId ||
      checked.operation !== 'sessions_revoke_all' ||
      checked.targets.length !== 1 ||
      checked.targets[0]?.userId !== userId
    )
      throw new RevocationAdministrationDeniedError();
  }
  private async record(
    scope: TransactionScope,
    binding: TrustedTenantBinding,
    userId: string,
    correlationId: string,
  ): Promise<void> {
    const outcome = await this.audit.execute(scope, binding, {
      schemaVersion: 1,
      id: randomUUID(),
      tenantId: binding.tenantId,
      actorId: binding.actorId,
      entityId: userId,
      correlationId,
      occurredAt: new Date().toISOString(),
      action: 'admin.change',
      level: 'info',
      outcome: 'staged',
      reason: 'none',
    });
    if (outcome !== 'staged' && outcome !== 'duplicate_staged')
      throw new DatabaseUnavailableError();
  }
}
