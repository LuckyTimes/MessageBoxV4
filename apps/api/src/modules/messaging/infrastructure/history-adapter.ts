import type { OwningMessageReference } from '../application/message-resource-references.facade.js';
import { Inject, Injectable } from '@nestjs/common';
import type { SQL } from 'drizzle-orm';
import {
  AccessReadFacade,
  HistoryReadResourceRegistration,
  type CheckedAccessReadPlan,
  type HistoryReadResourceIssuer,
  type HistoryReadResourceProducer,
} from '#modules/access';
import { DATABASE, TenantDatabase } from '#platform/database/transaction';
import { TransactionRunner, DatabaseUnavailableError } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { DomainError } from '#shared/domain/domain-error';
import {
  HistoryRepository,
  type HistorySubjectSnapshot,
  type HistoryMessageQuery,
  type HistoryServiceQuery,
  type HistoryMessageFact,
  type HistoryServiceFact,
  type HistoryReferenceQuery,
} from '../application/history-repository.js';
import { historySubjectStatement } from './persistence/history-subject.query.js';
import { historyMessagesStatement } from './persistence/history-messages.query.js';
import { historyServicesStatement } from './persistence/history-sessions.query.js';
import {
  restoreHistorySubject,
  restoreHistoryMessages,
  restoreHistoryServices,
} from './persistence/history-projection.js';

import {
  historyReferenceStatement,
  restoreHistoryReference,
} from './persistence/history-reference.query.js';

interface HistoryStatementResult {
  readonly rows: readonly unknown[];
  readonly authority: CheckedAccessReadPlan;
}
/** Sole owning issuer for read facts; the session mutation issuer remains elsewhere. */
@Injectable()
export class PostgresHistoryReader
  extends HistoryRepository
  implements HistoryReadResourceProducer
{
  private issuer: HistoryReadResourceIssuer | undefined;
  constructor(
    private readonly transactions: TransactionRunner,
    @Inject(DATABASE) private readonly database: TenantDatabase,
    private readonly reads: AccessReadFacade,
    registration: HistoryReadResourceRegistration,
  ) {
    super();
    registration.registerProducer(this);
  }
  bindIssuer(issuer: HistoryReadResourceIssuer): void {
    if (this.issuer) throw new DatabaseUnavailableError();
    this.issuer = issuer;
  }

  async subject(
    scope: TransactionScope,
    plan: unknown,
    subjectId: string,
  ): Promise<HistorySubjectSnapshot | null> {
    const result = await this.read(scope, plan, subjectId, (authority) =>
      historySubjectStatement(authority, subjectId),
    );
    if (result.rows.length === 0) return null;
    if (result.rows.length !== 1 || !this.issuer) throw new DatabaseUnavailableError();
    const subject = restoreHistorySubject(result.rows[0]);
    const resource = this.issuer.issue(scope, {
      tenantId: result.authority.tenantId,
      actorUserId: result.authority.actorUserId,
      subjectId: subject.subjectId,
      currentGroupId: subject.currentGroupId,
      subjectVersion: subject.subjectVersion,
      assignmentVersion: subject.assignmentVersion,
      dialogGeneration: subject.dialogGeneration,
      isArchived: subject.isArchived,
      conversationAccountIds: subject.conversationAccountIds,
    });
    this.connection(scope, subjectId);
    return Object.freeze({ ...subject, resource });
  }

  async reference(
    scope: TransactionScope,
    plan: unknown,
    query: HistoryReferenceQuery,
  ): Promise<OwningMessageReference | null> {
    this.transactions.assertActive(scope, {
      rank: 40,
      namespace: 'messaging-message',
      tenantId: scope.tenantId,
      resourceId: query.messageId,
      mode: 'shared',
    });
    const result = await this.read(scope, plan, query.subjectId, (authority) =>
      historyReferenceStatement(authority, query),
    );
    this.transactions.assertActive(scope, {
      rank: 40,
      namespace: 'messaging-message',
      tenantId: scope.tenantId,
      resourceId: query.messageId,
      mode: 'shared',
    });
    return restoreHistoryReference(result.rows);
  }

  async messages(
    scope: TransactionScope,
    plan: unknown,
    query: HistoryMessageQuery,
  ): Promise<readonly HistoryMessageFact[]> {
    const result = await this.read(scope, plan, query.subjectId, (authority) =>
      historyMessagesStatement(authority, query),
    );
    return restoreHistoryMessages(result.rows);
  }

  async services(
    scope: TransactionScope,
    plan: unknown,
    query: HistoryServiceQuery,
  ): Promise<readonly HistoryServiceFact[]> {
    const result = await this.read(scope, plan, query.subjectId, (authority) =>
      historyServicesStatement(authority, query),
    );
    return restoreHistoryServices(result.rows);
  }

  private async read(
    scope: TransactionScope,
    plan: unknown,
    subjectId: string,
    statement: (authority: CheckedAccessReadPlan) => SQL,
  ): Promise<HistoryStatementResult> {
    const current = await this.reads.revalidate(scope, plan);
    const database = this.connection(scope, subjectId);
    try {
      const result = await database.execute(statement(current));
      this.connection(scope, subjectId);
      const authority = await this.reads.revalidate(scope, plan);
      this.connection(scope, subjectId);
      return Object.freeze({ rows: result.rows, authority });
    } catch (error: unknown) {
      if (error instanceof DomainError) throw error;
      throw new DatabaseUnavailableError();
    }
  }

  private connection(scope: TransactionScope, subjectId: string) {
    const binding = this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'shared',
    });
    this.transactions.assertActive(scope, {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId: scope.tenantId,
      resourceId: subjectId,
      mode: 'shared',
    });
    return this.database.resolve(scope, binding);
  }
}
