import { Inject, Injectable } from '@nestjs/common';
import { and, desc, eq, sql } from 'drizzle-orm';
import { DATABASE, TenantDatabase } from '#platform/database/transaction';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  LegacyAccountLogRepository,
  type BoundMapping,
  type LegacyAccountLogStage,
} from '../../application/legacy-account-log.facade.js';
import { LegacyAccountLogConflictError } from '../../domain/legacy-account-log.error.js';
import type {
  LegacyAccountLogBoundary,
  LegacyAccountLogRow,
  LegacyAccountLogMapping,
} from '../../domain/legacy-account-log.js';
import { legacyAccountLogs as logs } from './legacy-account-log.table.js';

function mappedAccount(mapping: LegacyAccountLogMapping) {
  return and(
    eq(logs.tenantId, mapping.tenantId),
    eq(logs.accountId, mapping.accountId),
    eq(logs.sourceDatabaseId, mapping.sourceDatabaseId),
    eq(logs.sourceCompanyId, mapping.sourceCompanyId),
    eq(logs.sourceAccountId, mapping.sourceAccountId),
  );
}

@Injectable()
export class DrizzleLegacyAccountLogRepository extends LegacyAccountLogRepository {
  constructor(@Inject(DATABASE) private readonly database: TenantDatabase) {
    super();
  }

  async append(
    scope: TransactionScope,
    bound: BoundMapping,
    row: LegacyAccountLogRow,
  ): Promise<LegacyAccountLogStage> {
    const { binding, mapping } = bound;
    const sourceLogId = BigInt(row.id);
    const database = this.database.resolve(scope, binding);
    try {
      const inserted = await database
        .insert(logs)
        .values({
          ...mapping,
          sourceLogId,
          occurredAt: row.occurred_at,
          level: row.level,
          operation: row.operation,
          direction: row.direction,
          outcome: row.outcome,
          code: row.code,
          httpStatus: row.http_status,
          dedupeKey: row.dedupe_key,
        })
        .onConflictDoNothing()
        .returning({ id: logs.sourceLogId });
      if (inserted.length === 1) return 'staged';
      // A fresh READ COMMITTED statement sees a concurrent winner, subject to tenant RLS.
      const rows = await database
        .select({ id: logs.sourceLogId })
        .from(logs)
        .where(
          and(
            mappedAccount(mapping),
            eq(logs.sourceLogId, sourceLogId),
            eq(logs.occurredAt, row.occurred_at),
            eq(logs.level, row.level),
            eq(logs.operation, row.operation),
            eq(logs.direction, row.direction),
            eq(logs.outcome, row.outcome),
            sql`${logs.code} IS NOT DISTINCT FROM ${row.code}`,
            sql`${logs.httpStatus} IS NOT DISTINCT FROM ${row.http_status}`,
            sql`${logs.dedupeKey} IS NOT DISTINCT FROM ${row.dedupe_key}`,
          ),
        );
      if (rows.length === 1) return 'exact_repeat';
    } catch {
      throw new DatabaseUnavailableError();
    }
    throw new LegacyAccountLogConflictError();
  }

  async readPage(
    scope: TransactionScope,
    bound: BoundMapping,
    before: LegacyAccountLogBoundary | null,
  ): Promise<readonly LegacyAccountLogRow[]> {
    const database = this.database.resolve(scope, bound.binding);
    try {
      return await database
        .select({
          id: sql<string>`${logs.sourceLogId}::text`,
          company_id: logs.sourceCompanyId,
          account_id: logs.sourceAccountId,
          occurred_at: sql<string>`to_char(${logs.occurredAt} AT TIME ZONE 'UTC',
            'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`,
          level: logs.level,
          operation: logs.operation,
          direction: logs.direction,
          outcome: logs.outcome,
          code: logs.code,
          http_status: logs.httpStatus,
          dedupe_key: logs.dedupeKey,
        })
        .from(logs)
        .where(
          and(
            mappedAccount(bound.mapping),
            before
              ? sql`(${logs.occurredAt}, ${logs.sourceLogId}) <
                  (${before.occurred_at}::timestamptz, ${before.id}::bigint)`
              : undefined,
          ),
        )
        .orderBy(desc(logs.occurredAt), desc(logs.sourceLogId))
        .limit(50);
    } catch {
      throw new DatabaseUnavailableError();
    }
  }
}
