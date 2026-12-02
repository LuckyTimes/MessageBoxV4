import { createHash, randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { and, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { DATABASE, TenantDatabase } from '#platform/database/transaction';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope, TrustedTenantBinding } from '#platform/database/transaction-scope';
import {
  AccountLogStoragePort,
  type AccountLogInput,
  type AccountLogStageOutcome,
} from '../../application/account-log.facade.js';
import { accountLogs } from './account-log.table.js';
import { mapAccountLog, type SafeAccountLog } from './account-log.mapper.js';

@Injectable()
export class DrizzleAccountLogRepository extends AccountLogStoragePort {
  constructor(
    @Inject(DATABASE) private readonly database: TenantDatabase,
    private readonly transactions: TransactionRunner,
  ) {
    super();
  }

  async append(
    scope: TransactionScope,
    binding: TrustedTenantBinding,
    input: AccountLogInput,
  ): Promise<AccountLogStageOutcome> {
    const value = mapAccountLog(input);
    if (!value) return 'invalid_input';
    this.transactions.assertActive(scope, {
      rank: 20,
      namespace: 'account',
      tenantId: binding.tenantId,
      resourceId: value.accountId,
      mode: 'exclusive',
    });
    const database = this.database.resolve(scope, binding);
    const clock = await database.execute(
      sql`SELECT floor(extract(epoch FROM clock_timestamp())/30)::text AS bucket`,
    );
    const { bucket } = z.object({ bucket: z.string().regex(/^[0-9]+$/) }).parse(clock.rows[0]);
    const dedupeKey = value.throttle
      ? createHash('sha256')
          .update(value.operation + ':' + (value.code ?? '') + ':' + bucket)
          .digest('hex')
      : value.dedupe === null
        ? null
        : createHash('md5').update(value.dedupe).digest('hex');
    if (value.throttle) {
      const recent = await database
        .select({ id: accountLogs.id })
        .from(accountLogs)
        .where(
          and(
            eq(accountLogs.tenantId, binding.tenantId),
            eq(accountLogs.accountId, value.accountId),
            eq(accountLogs.operation, value.operation),
            sql`${accountLogs.code} IS NOT DISTINCT FROM ${value.code}`,
            sql`${accountLogs.createdAt} > clock_timestamp() - interval '30 seconds'`,
          ),
        )
        .limit(1);
      if (recent.length) return 'throttled';
    }
    return this.insert(scope, binding, value, dedupeKey);
  }

  private async insert(
    scope: TransactionScope,
    binding: TrustedTenantBinding,
    value: Readonly<SafeAccountLog>,
    dedupeKey: string | null,
  ): Promise<AccountLogStageOutcome> {
    const database = this.database.resolve(scope, binding);
    const rows = await database
      .insert(accountLogs)
      .values({
        id: randomUUID(),
        tenantId: binding.tenantId,
        accountId: value.accountId,
        operation: value.operation,
        direction: value.direction,
        outcome: value.outcome,
        level: value.level,
        code: value.code,
        httpStatus: value.httpStatus,
        dedupeKey,
        createdAt: sql`clock_timestamp()`,
        updatedAt: sql`clock_timestamp()`,
      })
      .onConflictDoNothing({
        target: [accountLogs.tenantId, accountLogs.accountId, accountLogs.dedupeKey],
      })
      .returning({ id: accountLogs.id });
    return rows.length ? 'staged' : 'duplicate_staged';
  }
}
