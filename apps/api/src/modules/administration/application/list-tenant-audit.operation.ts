import { adminPrincipal } from './cabinet-credentials.js';
import { Injectable } from '@nestjs/common';
import { AccessFacade, type CheckedAdministrationFacts } from '#modules/access';
import { AuditReadFacade, type AuditEvent } from '#modules/audit';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { DomainError } from '#shared/domain/domain-error';
import { TenantAuditCursor } from './tenant-audit.cursor.js';

export type TenantAuditQuery = Readonly<{ limit: number; cursor?: string }>;
export type TenantAuditResult = Readonly<{
  items: readonly AuditEvent[];
  nextCursor: string | null;
}>;

class TenantAuditDeniedError extends DomainError {
  readonly code = 'ACCESS_DENIED';
  readonly kind = 'forbidden';
  constructor() {
    super('Administrative audit is not permitted');
  }
}

@Injectable()
export class ListTenantAuditOperation {
  constructor(
    private readonly access: AccessFacade,
    private readonly audit: AuditReadFacade,
    private readonly cursors: TenantAuditCursor,
  ) {}
  async execute(
    scope: TransactionScope,
    proof: unknown,
    query: TenantAuditQuery,
  ): Promise<TenantAuditResult> {
    const input = Object.freeze({ ...query });
    const context = await this.access.resolveCurrentContext(scope, adminPrincipal(proof));
    const permission = await this.access.authorizeAdministration(scope, context, {
      operation: 'audit_read',
      targetUserIds: [],
    });
    const authority = await this.validate(scope, permission);
    this.cursors.assertAvailable();
    const cursorContext = { authority, limit: input.limit };
    const previous =
      input.cursor === undefined ? null : this.cursors.open(cursorContext, input.cursor);
    const page = await this.audit.list(scope, {
      limit: input.limit,
      ...(previous === null ? {} : { continuation: previous.window }),
    });
    await this.validate(scope, permission);
    const nextCursor =
      page.next === null
        ? null
        : this.cursors.seal(
            cursorContext,
            { upperWindow: page.upperWindow, after: page.next },
            previous,
          );
    await this.validate(scope, permission);
    return Object.freeze({ items: page.items, nextCursor });
  }
  private async validate(
    scope: TransactionScope,
    permission: unknown,
  ): Promise<CheckedAdministrationFacts> {
    const authority = await this.access.revalidateAdministration(scope, permission);
    if (
      authority.operation !== 'audit_read' ||
      authority.tenantId !== scope.tenantId ||
      authority.targets.length !== 0
    )
      throw new TenantAuditDeniedError();
    return authority;
  }
}
