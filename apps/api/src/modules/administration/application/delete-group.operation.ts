import { adminPrincipal } from './cabinet-credentials.js';
import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { AccessFacade, GroupsCatalogFacade, type DeleteCatalogGroup } from '#modules/access';
import { GroupReferencesFacade } from '#modules/messaging';
import { AuditFacade } from '#modules/audit';
import type { TransactionScope, TrustedTenantBinding } from '#platform/database/transaction-scope';
@Injectable()
export class DeleteGroupOperation {
  constructor(
    private readonly access: AccessFacade,
    private readonly catalog: GroupsCatalogFacade,
    private readonly references: GroupReferencesFacade,
    private readonly audit: AuditFacade,
  ) {}
  async execute(
    scope: TransactionScope,
    proof: object,
    input: Readonly<{
      command: DeleteCatalogGroup;
      binding: TrustedTenantBinding;
      correlationId: string;
    }>,
  ): Promise<void> {
    const command = Object.freeze({ ...input.command });
    const context = await this.access.resolveCurrentContext(scope, adminPrincipal(proof));
    const permission = await this.access.authorizeAdministration(scope, context, {
      operation: 'group_delete',
      targetUserIds: [],
    });
    await this.catalog.preflightDelete(scope, permission, command);
    await this.references.assertUnreferenced(scope, { groupId: command.id });
    await this.catalog.delete(scope, permission, command);
    await this.audit.execute(scope, input.binding, {
      schemaVersion: 1,
      id: randomUUID(),
      tenantId: scope.tenantId,
      actorId: input.binding.actorId,
      entityId: command.id,
      correlationId: input.correlationId,
      occurredAt: new Date().toISOString(),
      action: 'admin.change',
      level: 'info',
      outcome: 'staged',
      reason: 'none',
    });
    await this.access.revalidateAdministration(scope, permission);
  }
}
