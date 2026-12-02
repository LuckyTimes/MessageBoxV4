import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DATABASE, TenantDatabase } from '#platform/database/transaction';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { ProviderAuthRepository } from '../../application/provider-auth.js';
import { ProviderAuthConflictError, type ProviderAuthState } from '../../domain/provider-auth.js';
import { providerAuth } from './provider-auth.table.js';
import { providerAccounts } from './provider-accounts.table.js';

@Injectable()
export class PostgresProviderAuthRepository extends ProviderAuthRepository {
  constructor(
    private readonly transactions: TransactionRunner,
    @Inject(DATABASE) private readonly database: TenantDatabase,
  ) {
    super();
  }
  private connection(scope: TransactionScope, accountId: string) {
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
      resourceId: accountId,
      mode: 'exclusive',
    });
    return this.database.resolve(scope, binding);
  }
  async find(scope: TransactionScope, accountId: string): Promise<ProviderAuthState | null> {
    const rows = await this.connection(scope, accountId)
      .select()
      .from(providerAuth)
      .where(and(eq(providerAuth.tenantId, scope.tenantId), eq(providerAuth.accountId, accountId)))
      .limit(1);
    this.connection(scope, accountId);
    const row = rows[0];
    return row
      ? {
          tenantId: row.tenantId,
          accountId: row.accountId,
          ...this.mutable(row),
          expiresAt: row.expiresAt ? new Date(row.expiresAt).toISOString() : null,
          firstConnectedAt: row.firstConnectedAt
            ? new Date(row.firstConnectedAt).toISOString()
            : null,
        }
      : null;
  }
  private mutable(state: ProviderAuthState) {
    return {
      attemptId: state.attemptId,
      attemptGeneration: state.attemptGeneration,
      accountGeneration: state.accountGeneration,
      configVersion: state.configVersion,
      stateRevision: state.stateRevision,
      phase: state.phase,
      expiresAt: state.expiresAt,
      firstConnectedAt: state.firstConnectedAt,
      storeReference: state.storeReference,
      storeRevision: state.storeRevision,
      credentialsConfigured: state.credentialsConfigured,
      safeError: state.safeError,
    };
  }
  async save(
    scope: TransactionScope,
    state: ProviderAuthState,
    previousRevision: number,
  ): Promise<void> {
    if (state.tenantId !== scope.tenantId) throw new ProviderAuthConflictError();
    const database = this.connection(scope, state.accountId);
    const rows =
      previousRevision === 0
        ? await database
            .insert(providerAuth)
            .values({ id: randomUUID(), ...state })
            .onConflictDoNothing()
            .returning({ id: providerAuth.id })
        : await database
            .update(providerAuth)
            .set({ ...this.mutable(state), updatedAt: new Date() })
            .where(
              and(
                eq(providerAuth.tenantId, scope.tenantId),
                eq(providerAuth.accountId, state.accountId),
                eq(providerAuth.stateRevision, previousRevision),
              ),
            )
            .returning({ id: providerAuth.id });
    this.connection(scope, state.accountId);
    if (rows.length !== 1) throw new ProviderAuthConflictError();
    if (state.phase === 'connected') await this.connected(scope, state);
  }
  private async connected(scope: TransactionScope, state: ProviderAuthState): Promise<void> {
    const rows = await this.connection(scope, state.accountId)
      .update(providerAccounts)
      .set({ nativeConnected: true, updatedAt: new Date() })
      .where(
        and(
          eq(providerAccounts.tenantId, scope.tenantId),
          eq(providerAccounts.id, state.accountId),
          eq(providerAccounts.accountGeneration, state.accountGeneration),
          eq(providerAccounts.configVersion, state.configVersion),
          eq(providerAccounts.enabled, true),
          eq(providerAccounts.archived, false),
        ),
      )
      .returning({ id: providerAccounts.id });
    if (rows.length !== 1) throw new ProviderAuthConflictError();
    this.connection(scope, state.accountId);
  }
}
