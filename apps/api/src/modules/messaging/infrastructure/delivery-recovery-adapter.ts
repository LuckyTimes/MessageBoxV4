import { isDeepStrictEqual } from 'node:util';
import { and, eq } from 'drizzle-orm';
import { outgoingOutbox } from './persistence/outgoing-command.table.js';
import { Inject, Injectable } from '@nestjs/common';
import { DATABASE, TenantDatabase, type DatabaseConnection } from '#platform/database/transaction';
import { TransactionRunner, DatabaseUnavailableError } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { DomainError } from '#shared/domain/domain-error';
import {
  DeliveryRecoveryRepository,
  DeliveryRetryAuthorization,
  type AcceptedDeliveryRetry,
  type CurrentDelivery,
  type DeliveryLocation,
  type DeliverySelection,
  type OriginalDeliveryOutcomeQuery,
} from '../application/delivery-recovery.repository.js';
import type { CurrentOutgoingOutcome } from '../application/outgoing-command.repository.js';
import { DeliveryObservationRepository } from '../application/delivery-observations.js';
import { DeliveryRecoveryConflictError } from '../domain/delivery-recovery.js';
import {
  deliveryStatusStatement,
  originalDeliveryOutcomeStatement,
  restoreDelivery,
} from './delivery-status-query.js';
import { restoreOriginalOutgoingOutcome } from './outgoing-outcome-query.js';
import { requireRetryCoherence, writeDeliveryRetry } from './delivery-retry-write.js';

@Injectable()
export class PostgresDeliveryRecovery extends DeliveryRecoveryRepository {
  constructor(
    private readonly transactions: TransactionRunner,
    @Inject(DATABASE) private readonly database: TenantDatabase,
    private readonly authorization: DeliveryRetryAuthorization,
    private readonly observations: DeliveryObservationRepository,
  ) {
    super();
  }
  async locate(scope: TransactionScope, messageId: string): Promise<DeliveryLocation | null> {
    const binding = this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'shared',
    });
    const database = this.database.resolve(scope, binding);
    const [row] = await database
      .select({
        messageId: outgoingOutbox.messageId,
        subjectId: outgoingOutbox.subjectId,
        accountId: outgoingOutbox.accountId,
        conversationId: outgoingOutbox.conversationId,
      })
      .from(outgoingOutbox)
      .where(
        and(eq(outgoingOutbox.tenantId, scope.tenantId), eq(outgoingOutbox.messageId, messageId)),
      )
      .limit(1);
    this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'shared',
    });
    return row ? Object.freeze(row) : null;
  }
  async read(
    scope: TransactionScope,
    readPlan: unknown,
    selection: DeliverySelection,
  ): Promise<CurrentDelivery | null> {
    const database = this.connection(scope, selection);
    const checked = await this.authorization.checkedRead(scope, readPlan);
    try {
      const result = await database.execute(deliveryStatusStatement(checked, selection));
      await this.authorization.checkedRead(scope, readPlan);
      this.connection(scope, selection);
      return restoreDelivery(result.rows);
    } catch (error: unknown) {
      if (error instanceof DomainError) throw error;
      throw new DatabaseUnavailableError();
    }
  }
  async readOriginal(
    scope: TransactionScope,
    readPlan: unknown,
    query: OriginalDeliveryOutcomeQuery,
  ): Promise<CurrentOutgoingOutcome | null> {
    const selected = { subjectId: query.origin.subjectId, accountId: query.accountId };
    const database = this.connection(scope, selected);
    const checked = await this.authorization.checkedRead(scope, readPlan);
    try {
      const result = await database.execute(originalDeliveryOutcomeStatement(checked, query));
      const original = restoreOriginalOutgoingOutcome(result.rows);
      if (original === null) return null;
      await this.authorization.requireOriginalRead(
        scope,
        original.originalSessionReference,
        query.proof,
      );
      const current = await this.authorization.checkedRead(scope, readPlan);
      this.connection(scope, selected);
      return isDeepStrictEqual(checked, current) ? original.outcome : null;
    } catch (error: unknown) {
      if (error instanceof DomainError) throw error;
      throw new DatabaseUnavailableError();
    }
  }
  async retry(
    scope: TransactionScope,
    readPlan: unknown,
    input: AcceptedDeliveryRetry,
  ): Promise<void> {
    const binding = this.transactions.assertActive(scope, {
      rank: 50,
      namespace: 'messaging-command',
      tenantId: scope.tenantId,
      resourceId: input.identity.actorUserId + ':' + input.identity.clientKey,
      mode: 'exclusive',
    });
    if (
      binding.actorId !== input.identity.actorUserId ||
      scope.tenantId !== input.identity.tenantId
    )
      throw new DeliveryRecoveryConflictError();
    const current = await this.read(scope, readPlan, input.selection);
    if (current === null) throw new DeliveryRecoveryConflictError();
    requireRetryCoherence(input, current);
    const database = this.connection(scope, input.selection);
    try {
      await this.authorization.authorizeRetry(scope, input);
      const evidence = await this.observations.takeRetry(scope, input, current);
      if (evidence.revision !== input.expectedRevision) throw new DeliveryRecoveryConflictError();
      this.connection(scope, input.selection);
      await writeDeliveryRetry(database, input, evidence);
      this.connection(scope, input.selection);
    } catch (error: unknown) {
      if (error instanceof DomainError) throw error;
      throw new DatabaseUnavailableError();
    }
  }
  private connection(
    scope: TransactionScope,
    selected: Pick<DeliverySelection, 'subjectId' | 'accountId'>,
  ): DatabaseConnection {
    const binding = this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'shared',
    });
    this.transactions.assertActive(scope, {
      rank: 20,
      namespace: 'connections-account',
      tenantId: scope.tenantId,
      resourceId: selected.accountId,
      mode: 'shared',
    });
    this.transactions.assertActive(scope, {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId: scope.tenantId,
      resourceId: selected.subjectId,
      mode: 'exclusive',
    });
    return this.database.resolve(scope, binding);
  }
}
