import { z } from 'zod';
import { HistoryAccountsFacade } from '#modules/connections';
import type { HistoryCutoffAccount } from '../application/history-repository.js';
import { Inject, Injectable } from '@nestjs/common';
import { AccessReadFacade, type CheckedAccessReadPlan } from '#modules/access';
import { DATABASE, TenantDatabase } from '#platform/database/transaction';
import { DatabaseUnavailableError, TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  DialogListReader,
  DialogListAccessDeniedError,
  type DialogListQuery,
  type DialogListSnapshot,
} from '../application/dialog-list.js';
import {
  dialogListStatement,
  dialogUnreadAccountsStatement,
} from './persistence/dialog-list.query.js';
import { restoreDialogList } from './persistence/dialog-list.mapper.js';

function assertFilters(plan: CheckedAccessReadPlan, query: DialogListQuery): void {
  if (plan.isTenantAdmin) return;
  if (query.groupIds.some((group) => !plan.userGroupIds.includes(group)))
    throw new DialogListAccessDeniedError();
  if (query.accountId !== null && !plan.permittedAccountIds.includes(query.accountId))
    throw new DialogListAccessDeniedError();
}
@Injectable()
export class PostgresDialogListReader extends DialogListReader {
  constructor(
    private readonly transactions: TransactionRunner,
    @Inject(DATABASE) private readonly database: TenantDatabase,
    private readonly reads: AccessReadFacade,
    private readonly accounts: HistoryAccountsFacade,
  ) {
    super();
  }

  async snapshot(
    scope: TransactionScope,
    plan: unknown,
    query: DialogListQuery,
  ): Promise<DialogListSnapshot> {
    const facts = await this.reads.revalidate(scope, plan);
    assertFilters(facts, query);
    const cutoffs = await this.cutoffs(scope, facts);
    const binding = this.assertScope(scope);
    const result = await this.database
      .resolve(scope, binding)
      .execute(dialogListStatement(facts, cutoffs));
    await this.reads.revalidate(scope, plan);
    this.assertScope(scope);
    if (result.rows.length !== 1) throw new DatabaseUnavailableError();
    return restoreDialogList(result.rows[0], facts, query);
  }

  private async cutoffs(
    scope: TransactionScope,
    plan: CheckedAccessReadPlan,
  ): Promise<readonly HistoryCutoffAccount[]> {
    const binding = this.assertScope(scope);
    const result = await this.database
      .resolve(scope, binding)
      .execute(dialogUnreadAccountsStatement(plan));
    this.assertScope(scope);
    const rows = z.array(z.strictObject({ accountId: z.uuid() })).safeParse(result.rows);
    if (!rows.success) throw new DatabaseUnavailableError();
    const accounts = await this.accounts.readUnreadSnapshot(scope, {
      accountIds: rows.data.map((row) => row.accountId),
    });
    this.assertScope(scope);
    return Object.freeze(
      accounts.map((account) => {
        if (account.effectiveCutoff === null) throw new DatabaseUnavailableError();
        return Object.freeze({
          accountId: account.accountId,
          effectiveCutoff: account.effectiveCutoff,
        });
      }),
    );
  }

  private assertScope(scope: TransactionScope) {
    return this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'exclusive',
    });
  }
}
