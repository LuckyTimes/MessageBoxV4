import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { and, eq, gt, inArray } from 'drizzle-orm';
import { MessageBoxUuid } from '@app/contracts';
import { DomainError } from '#shared/domain/domain-error';
import { DATABASE, TenantDatabase, type DatabaseConnection } from '#platform/database/transaction';
import { DatabaseUnavailableError, TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  ProviderAccountRepository,
  type CreateProviderAccount,
  type AccountCatalogRequest,
  type PolicyAccountFactsRequest,
  type PolicyAccountFactsResult,
} from '../../application/provider-accounts.js';
import {
  ProviderAccountEntity,
  InvalidProviderAccountError,
  ProviderAccountUnavailableError,
  ProviderAccountConflictError,
  type AccountMutation,
  type AccountChange,
  type ProviderAccount,
  type AccountStopIntent,
} from '../../domain/provider-accounts.js';
import { providerAccounts, providerStopIntents } from './provider-accounts.table.js';
import { mapProviderAccount, mapAccountStopIntent } from './provider-accounts.mapper.js';

function policyAccountIds(request: PolicyAccountFactsRequest): readonly string[] {
  const ids = request.accountIds.map((value) => {
    const parsed = MessageBoxUuid.safeParse(value);
    if (!parsed.success) throw new InvalidProviderAccountError();
    return parsed.data.toLowerCase();
  });
  if (ids.length > 100 || new Set(ids).size !== ids.length) throw new InvalidProviderAccountError();
  return Object.freeze(ids);
}

@Injectable()
export class DrizzleProviderAccountRepository extends ProviderAccountRepository {
  constructor(
    private readonly transactions: TransactionRunner,
    @Inject(DATABASE) private readonly database: TenantDatabase,
  ) {
    super();
  }
  async catalog(
    scope: TransactionScope,
    request: AccountCatalogRequest,
  ): Promise<readonly ProviderAccount[]> {
    if (!Number.isInteger(request.limit) || request.limit < 1 || request.limit > 100)
      throw new InvalidProviderAccountError();
    const database = this.policyConnection(scope);
    const rows = await database
      .select()
      .from(providerAccounts)
      .where(
        and(
          eq(providerAccounts.tenantId, scope.tenantId),
          request.after ? gt(providerAccounts.id, request.after) : undefined,
        ),
      )
      .orderBy(providerAccounts.id)
      .limit(request.limit);
    this.policyConnection(scope);
    return Object.freeze(rows.map(mapProviderAccount));
  }
  async findPolicyAccounts(
    scope: TransactionScope,
    request: PolicyAccountFactsRequest,
  ): Promise<PolicyAccountFactsResult> {
    const ids = policyAccountIds(request);
    const database = this.policyConnection(scope);
    if (ids.length === 0) return Object.freeze({ status: 'found', accounts: Object.freeze([]) });
    try {
      const rows = await database
        .select({
          accountId: providerAccounts.id,
          tenantId: providerAccounts.tenantId,
          archived: providerAccounts.archived,
          configVersion: providerAccounts.configVersion,
          accountGeneration: providerAccounts.accountGeneration,
        })
        .from(providerAccounts)
        .where(
          and(
            eq(providerAccounts.tenantId, scope.tenantId),
            inArray(providerAccounts.id, [...ids]),
          ),
        );
      this.policyConnection(scope);
      if (rows.length !== ids.length) return Object.freeze({ status: 'missing' });
      return Object.freeze({
        status: 'found',
        accounts: Object.freeze(rows.map((row) => Object.freeze(row))),
      });
    } catch (error) {
      if (error instanceof DomainError) throw error;
      throw new DatabaseUnavailableError();
    }
  }
  private policyConnection(scope: TransactionScope): DatabaseConnection {
    const binding = this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'exclusive',
    });
    return this.database.resolve(scope, binding);
  }
  async find(scope: TransactionScope, id: string): Promise<ProviderAccount | null> {
    const database = this.connection(scope, id, 'shared');
    const [row] = await database
      .select()
      .from(providerAccounts)
      .where(and(eq(providerAccounts.tenantId, scope.tenantId), eq(providerAccounts.id, id)));
    this.connection(scope, id, 'shared');
    return row ? mapProviderAccount(row) : null;
  }
  async create(scope: TransactionScope, input: CreateProviderAccount): Promise<ProviderAccount> {
    const initial = ProviderAccountEntity.create({ ...input, tenantId: scope.tenantId }).snapshot();
    const database = this.connection(scope, input.id, 'exclusive');
    const [row] = await database.insert(providerAccounts).values(initial).returning();
    this.connection(scope, input.id, 'exclusive');
    if (!row) throw new DatabaseUnavailableError();
    return mapProviderAccount(row);
  }
  async change(
    scope: TransactionScope,
    id: string,
    input: AccountMutation,
  ): Promise<AccountChange> {
    const database = this.connection(scope, id, 'exclusive');
    const current = await this.find(scope, id);
    if (!current) throw new ProviderAccountUnavailableError();
    const next = ProviderAccountEntity.restore(current).change(input);
    if (!next.changed) return next;
    return this.persistChange(database, scope, current, next);
  }
  private async persistChange(
    database: DatabaseConnection,
    scope: TransactionScope,
    current: ProviderAccount,
    next: AccountChange,
  ): Promise<AccountChange> {
    const [row] = await database
      .update(providerAccounts)
      .set({
        name: next.account.name,
        enabled: next.account.enabled,
        nativeConnected: next.account.nativeConnected,
        archived: next.account.archived,
        resourceRevision: next.account.resourceRevision,
        configVersion: next.account.configVersion,
        accountGeneration: next.account.accountGeneration,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(providerAccounts.tenantId, scope.tenantId),
          eq(providerAccounts.id, current.id),
          eq(providerAccounts.resourceRevision, current.resourceRevision),
          eq(providerAccounts.configVersion, current.configVersion),
          eq(providerAccounts.accountGeneration, current.accountGeneration),
        ),
      )
      .returning();
    if (!row) throw new ProviderAccountConflictError();
    if (next.stopReason)
      await database.insert(providerStopIntents).values({
        id: randomUUID(),
        tenantId: scope.tenantId,
        accountId: current.id,
        accountGeneration: next.account.accountGeneration,
        reason: next.stopReason,
        state: 'pending',
        nativeBinding: current.nativeBinding,
      });
    this.connection(scope, current.id, 'exclusive');
    return Object.freeze({ ...next, account: mapProviderAccount(row) });
  }
  async pendingStops(scope: TransactionScope, id: string): Promise<readonly AccountStopIntent[]> {
    const database = this.connection(scope, id, 'shared');
    const rows = await database
      .select()
      .from(providerStopIntents)
      .where(
        and(
          eq(providerStopIntents.tenantId, scope.tenantId),
          eq(providerStopIntents.accountId, id),
          eq(providerStopIntents.state, 'pending'),
        ),
      )
      .orderBy(providerStopIntents.accountGeneration, providerStopIntents.id);
    this.connection(scope, id, 'shared');
    return Object.freeze(rows.map(mapAccountStopIntent));
  }
  private connection(
    scope: TransactionScope,
    id: string,
    mode: 'shared' | 'exclusive',
  ): DatabaseConnection {
    const binding = this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode,
    });
    this.transactions.assertActive(scope, {
      rank: 20,
      namespace: 'connections-account',
      tenantId: scope.tenantId,
      resourceId: id,
      mode,
    });
    return this.database.resolve(scope, binding);
  }
}
