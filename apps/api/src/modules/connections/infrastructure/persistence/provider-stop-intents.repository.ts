import { Inject, Injectable } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DATABASE, TenantDatabase } from '#platform/database/transaction';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { ProviderStopRepository } from '../../application/provider-account-lifecycle.js';
import type { StopSnapshot, StopOutcome } from '../../domain/provider-account-lifecycle.js';
import type { AccountStopIntent } from '../../domain/provider-accounts.js';
import { providerStopIntents } from './provider-accounts.table.js';
import { mapAccountStopIntent } from './provider-accounts.mapper.js';

@Injectable()
export class PostgresProviderStopRepository extends ProviderStopRepository {
  constructor(
    private readonly transactions: TransactionRunner,
    @Inject(DATABASE) private readonly database: TenantDatabase,
  ) {
    super();
  }
  async list(scope: TransactionScope, accountId: string): Promise<readonly AccountStopIntent[]> {
    const db = this.connection(scope, accountId);
    const rows = await db
      .select()
      .from(providerStopIntents)
      .where(
        and(
          eq(providerStopIntents.tenantId, scope.tenantId),
          eq(providerStopIntents.accountId, accountId),
        ),
      )
      .orderBy(providerStopIntents.accountGeneration, providerStopIntents.id);
    this.connection(scope, accountId);
    return rows.map(mapAccountStopIntent);
  }
  async finish(
    scope: TransactionScope,
    snapshot: StopSnapshot,
    outcome: StopOutcome,
  ): Promise<boolean> {
    const db = this.connection(scope, snapshot.account.id);
    const rows = await db
      .update(providerStopIntents)
      .set({ state: outcome, updatedAt: new Date() })
      .where(
        and(
          eq(providerStopIntents.tenantId, scope.tenantId),
          eq(providerStopIntents.accountId, snapshot.account.id),
          eq(providerStopIntents.id, snapshot.intent.id),
          eq(providerStopIntents.accountGeneration, snapshot.account.accountGeneration),
          eq(providerStopIntents.state, snapshot.intent.state),
        ),
      )
      .returning({ id: providerStopIntents.id });
    this.connection(scope, snapshot.account.id);
    return rows.length === 1;
  }
  private connection(scope: TransactionScope, id: string) {
    const binding = this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'exclusive',
    });
    this.transactions.assertActive(scope, {
      rank: 20,
      namespace: 'connections-account',
      tenantId: scope.tenantId,
      resourceId: id,
      mode: 'exclusive',
    });
    return this.database.resolve(scope, binding);
  }
}
