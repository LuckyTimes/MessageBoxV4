import { copyAuditEvent, type AuditEvent } from '../../domain/audit-event.js';
import type { auditEvents } from './audit-event.table.js';

export function toAuditInsert(event: AuditEvent): typeof auditEvents.$inferInsert {
  return { ...copyAuditEvent(event) };
}
export function isSameAuditEvent(row: typeof auditEvents.$inferSelect, event: AuditEvent): boolean {
  const restored: AuditEvent = {
    schemaVersion: 1,
    id: row.id,
    tenantId: row.tenantId,
    actorId: row.actorId,
    entityId: row.entityId,
    correlationId: row.correlationId,
    occurredAt: new Date(row.occurredAt).toISOString(),
    action: row.action,
    level: row.level,
    outcome: row.outcome,
    reason: row.reason,
  };
  const normalized = {
    ...copyAuditEvent(event),
    occurredAt: new Date(event.occurredAt).toISOString(),
  };
  return row.schemaVersion === 1 && JSON.stringify(restored) === JSON.stringify(normalized);
}
