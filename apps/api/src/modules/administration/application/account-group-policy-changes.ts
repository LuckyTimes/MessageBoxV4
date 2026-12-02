import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { IdentityFacade } from '#modules/identity';
import { AuditFacade } from '#modules/audit';
import type { PrunedAccountSelection } from '#modules/access';
import type { TransactionScope, TrustedTenantBinding } from '#platform/database/transaction-scope';

@Injectable()
export class AccountGroupPolicyEffects {
  constructor(
    private readonly identity: IdentityFacade,
    private readonly audit: AuditFacade,
  ) {}
  async apply(
    scope: TransactionScope,
    binding: TrustedTenantBinding,
    input: Readonly<{
      accountId: string;
      prunedUsers: readonly PrunedAccountSelection[];
      correlationId: string;
    }>,
  ): Promise<void> {
    const accountId = input.accountId;
    const correlationId = input.correlationId;
    const users = input.prunedUsers.map((user) => Object.freeze({ ...user }));
    for (const user of users)
      await this.identity.updateMembership(scope, {
        userId: user.userId,
        expectedConfigVersion: user.expectedIdentityConfigVersion,
        patch: {},
      });
    await this.audit.execute(scope, binding, {
      schemaVersion: 1,
      id: randomUUID(),
      tenantId: binding.tenantId,
      actorId: binding.actorId,
      entityId: accountId,
      correlationId,
      occurredAt: new Date().toISOString(),
      action: 'admin.change',
      level: 'info',
      outcome: 'staged',
      reason: 'none',
    });
  }
}
