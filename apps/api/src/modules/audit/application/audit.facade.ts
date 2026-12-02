import type { TransactionScope, TrustedTenantBinding } from '#platform/database/transaction-scope';
import type { AuditEvent } from '../domain/audit-event.js';

export type AuditStageOutcome =
  'staged' | 'duplicate_staged' | 'conflict' | 'failed_safe' | 'invalid_input';
export abstract class AuditFacade {
  abstract execute(
    scope: TransactionScope,
    binding: TrustedTenantBinding,
    event: AuditEvent,
  ): Promise<AuditStageOutcome>;
}
