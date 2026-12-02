import { Inject, Injectable } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DATABASE, TenantDatabase } from '#platform/database/transaction';
import type { TransactionScope, TrustedTenantBinding } from '#platform/database/transaction-scope';
import { AuditRepository } from '../../application/record-event.js';
import type { AuditEvent } from '../../domain/audit-event.js';
import { auditEvents } from './audit-event.table.js';
import { toAuditInsert, isSameAuditEvent } from './audit-event.mapper.js';

@Injectable()
export class DrizzleAuditRepository extends AuditRepository {
  constructor(@Inject(DATABASE) private readonly database: TenantDatabase) {
    super();
  }

  async append(
    scope: TransactionScope,
    binding: TrustedTenantBinding,
    event: AuditEvent,
  ): Promise<'staged' | 'duplicate_staged' | 'conflict'> {
    const database = this.database.resolve(scope, binding);
    const inserted = await database
      .insert(auditEvents)
      .values(toAuditInsert(event))
      .onConflictDoNothing({ target: [auditEvents.tenantId, auditEvents.id] })
      .returning({ id: auditEvents.id });
    if (inserted.length === 1) return 'staged';
    const [existing] = await database
      .select()
      .from(auditEvents)
      .where(and(eq(auditEvents.tenantId, binding.tenantId), eq(auditEvents.id, event.id)))
      .limit(1);
    return existing && isSameAuditEvent(existing, event) ? 'duplicate_staged' : 'conflict';
  }
}
