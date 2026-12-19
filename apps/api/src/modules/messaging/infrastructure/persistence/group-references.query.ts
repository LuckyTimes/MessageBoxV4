import { Inject, Injectable } from '@nestjs/common';
import { and, eq, sql } from 'drizzle-orm';
import { DATABASE, TenantDatabase } from '#platform/database/transaction';
import { DatabaseUnavailableError, TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { DomainError } from '#shared/domain/domain-error';
import {
  GroupReferencesFacade,
  GroupReferenceConflictError,
} from '../../application/group-references.facade.js';
import { subjects } from './subjects.table.js';
import { responsibilities } from './dialog-sessions.table.js';
import { messages } from './messages.table.js';
import { dialogCommands } from './dialog-commands.table.js';
@Injectable()
export class PostgresGroupReferences extends GroupReferencesFacade {
  constructor(
    private readonly transactions: TransactionRunner,
    @Inject(DATABASE) private readonly database: TenantDatabase,
  ) {
    super();
  }
  async assertUnreferenced(
    scope: TransactionScope,
    input: Readonly<{ groupId: string }>,
  ): Promise<void> {
    const groupId = input.groupId;
    if (!groupId) throw new DatabaseUnavailableError();
    const db = this.connection(scope);
    try {
      const results = [
        await db
          .select({ id: subjects.id })
          .from(subjects)
          .where(and(eq(subjects.tenantId, scope.tenantId), eq(subjects.currentGroupId, groupId)))
          .limit(1),
        await db
          .select({ id: responsibilities.id })
          .from(responsibilities)
          .where(
            and(
              eq(responsibilities.tenantId, scope.tenantId),
              eq(responsibilities.groupId, groupId),
            ),
          )
          .limit(1),
        await db
          .select({ id: messages.id })
          .from(messages)
          .where(and(eq(messages.tenantId, scope.tenantId), eq(messages.historyGroupId, groupId)))
          .limit(1),
        await db
          .select({ id: dialogCommands.resultId })
          .from(dialogCommands)
          .where(
            and(
              eq(dialogCommands.tenantId, scope.tenantId),
              sql`(${dialogCommands.result}->>'currentGroupId' = ${groupId} OR ${dialogCommands.result}->>'fromGroupId' = ${groupId})`,
            ),
          )
          .limit(1),
      ];
      this.connection(scope);
      if (results.some((rows) => rows.length !== 0)) throw new GroupReferenceConflictError();
    } catch (error: unknown) {
      if (error instanceof DomainError) throw error;
      throw new DatabaseUnavailableError();
    }
  }
  private connection(scope: TransactionScope) {
    const binding = this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'exclusive',
    });
    return this.database.resolve(scope, binding);
  }
}
