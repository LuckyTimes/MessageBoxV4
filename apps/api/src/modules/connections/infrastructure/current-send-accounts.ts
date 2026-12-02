import { Inject, Injectable } from '@nestjs/common';
import { and, eq, inArray } from 'drizzle-orm';
import { MessageBoxUuid } from '@app/contracts';
import { DATABASE, TenantDatabase } from '#platform/database/transaction';
import { TransactionRunner, DatabaseUnavailableError } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { DomainError } from '#shared/domain/domain-error';
import {
  SendAccountFactsRegistration,
  type SendAccountFactsProducer,
  type SendAccountFactsRequest,
  type CurrentSendAccountFlags,
} from '#modules/access';
import { providerAccounts } from './persistence/provider-accounts.table.js';
@Injectable()
export class CurrentSendAccounts implements SendAccountFactsProducer {
  constructor(
    private readonly transactions: TransactionRunner,
    @Inject(DATABASE) private readonly database: TenantDatabase,
    registration: SendAccountFactsRegistration,
  ) {
    registration.registerProducer(this);
  }
  async find(
    scope: TransactionScope,
    input: SendAccountFactsRequest,
  ): Promise<readonly CurrentSendAccountFlags[]> {
    const ids = input.accountIds.map((value) => {
      const id = MessageBoxUuid.safeParse(value);
      if (!id.success) throw new DatabaseUnavailableError();
      return id.data.toLowerCase();
    });
    if (ids.length > 100 || new Set(ids).size !== ids.length) throw new DatabaseUnavailableError();
    const db = this.connection(scope, ids);
    if (ids.length === 0) return Object.freeze([]);
    try {
      const rows = await db
        .select({
          tenantId: providerAccounts.tenantId,
          accountId: providerAccounts.id,
          enabled: providerAccounts.enabled,
          archived: providerAccounts.archived,
          nativeConnected: providerAccounts.nativeConnected,
        })
        .from(providerAccounts)
        .where(
          and(eq(providerAccounts.tenantId, scope.tenantId), inArray(providerAccounts.id, ids)),
        );
      this.connection(scope, ids);
      return Object.freeze(rows.map((row) => Object.freeze({ ...row })));
    } catch (error: unknown) {
      if (error instanceof DomainError) throw error;
      throw new DatabaseUnavailableError();
    }
  }
  private connection(scope: TransactionScope, ids: readonly string[]) {
    const binding = this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'shared',
    });
    for (const id of ids)
      this.transactions.assertActive(scope, {
        rank: 20,
        namespace: 'connections-account',
        tenantId: scope.tenantId,
        resourceId: id,
        mode: 'shared',
      });
    return this.database.resolve(scope, binding);
  }
}
