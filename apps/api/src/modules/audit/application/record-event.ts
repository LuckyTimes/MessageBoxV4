import { Injectable } from '@nestjs/common';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope, TrustedTenantBinding } from '#platform/database/transaction-scope';
import { parseAuditEvent, type AuditEvent } from '../domain/audit-event.js';
import { AuditFacade, type AuditStageOutcome } from './audit.facade.js';

export abstract class AuditRepository {
  abstract append(
    scope: TransactionScope,
    binding: TrustedTenantBinding,
    event: AuditEvent,
  ): Promise<'staged' | 'duplicate_staged' | 'conflict'>;
}

@Injectable()
export class RecordEventUseCase extends AuditFacade {
  constructor(
    private readonly transactions: TransactionRunner,
    private readonly repository: AuditRepository,
  ) {
    super();
  }

  async execute(
    scope: TransactionScope,
    binding: TrustedTenantBinding,
    event: AuditEvent,
  ): Promise<AuditStageOutcome> {
    const immutableEvent = parseAuditEvent(event);
    if (immutableEvent === null) return 'invalid_input';
    if (
      scope.tenantId !== immutableEvent.tenantId ||
      binding.tenantId !== immutableEvent.tenantId ||
      (immutableEvent.actorId !== null && immutableEvent.actorId !== binding.actorId)
    )
      return 'invalid_input';
    const result = await this.transactions.withSavepoint(scope, (child) =>
      this.repository.append(child, binding, immutableEvent),
    );
    return result.status === 'staged' ? result.value : 'failed_safe';
  }
}
