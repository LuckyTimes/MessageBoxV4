import { Inject, Injectable } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DomainError } from '#shared/domain/domain-error';
import { DATABASE, TenantDatabase, type DatabaseConnection } from '#platform/database/transaction';
import { DatabaseUnavailableError, TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  CurrentReadAccessFactsPort,
  type CurrentReadAccessFactsResult,
} from '../application/access-read-plan.js';
import {
  accountGroups,
  authorityRevisions,
  userGroups,
  userSendPolicies,
} from './persistence/groups-policy.table.js';

class InvalidReadFactsRequestError extends DomainError {
  readonly code = 'VALIDATION_FAILED';
  readonly kind = 'validation';
  constructor() {
    super('Invalid current read access facts request');
  }
}

@Injectable()
export class DrizzleCurrentReadAccessFacts extends CurrentReadAccessFactsPort {
  constructor(
    private readonly transactions: TransactionRunner,
    @Inject(DATABASE) private readonly database: TenantDatabase,
  ) {
    super();
  }

  async find(scope: TransactionScope, userId: string): Promise<CurrentReadAccessFactsResult> {
    if (userId.length === 0) throw new InvalidReadFactsRequestError();
    const binding = this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'shared',
    });
    const database = this.database.resolve(scope, binding);
    try {
      return await this.read(database, scope.tenantId, userId);
    } catch (error) {
      if (error instanceof DomainError) throw error;
      throw new DatabaseUnavailableError();
    }
  }

  private async read(
    database: DatabaseConnection,
    tenantId: string,
    userId: string,
  ): Promise<CurrentReadAccessFactsResult> {
    const [policy] = await database
      .select({
        configVersion: userSendPolicies.configVersion,
        accessRevision: authorityRevisions.accessRevision,
      })
      .from(userSendPolicies)
      .innerJoin(authorityRevisions, eq(authorityRevisions.tenantId, userSendPolicies.tenantId))
      .where(and(eq(userSendPolicies.tenantId, tenantId), eq(userSendPolicies.userId, userId)));
    if (!policy) return Object.freeze({ status: 'missing' });
    const memberships = await database
      .select({ groupId: userGroups.groupId })
      .from(userGroups)
      .where(and(eq(userGroups.tenantId, tenantId), eq(userGroups.userId, userId)))
      .orderBy(userGroups.groupId);
    const assignments = await this.readAccountGroups(database, tenantId);
    const userGroupIds = Object.freeze(memberships.map((row) => row.groupId));
    const groupSet = new Set(userGroupIds);
    const accountIds = Object.freeze(
      assignments
        .filter((assignment) => assignment.groupIds.some((id) => groupSet.has(id)))
        .map((assignment) => assignment.accountId),
    );
    return Object.freeze({
      status: 'found',
      facts: Object.freeze({
        tenantId,
        userId,
        ...policy,
        userGroupIds,
        accountGroups: assignments,
        permittedAccountIds: accountIds,
      }),
    });
  }

  private async readAccountGroups(
    database: DatabaseConnection,
    tenantId: string,
  ): Promise<readonly Readonly<{ accountId: string; groupIds: readonly string[] }>[]> {
    const rows = await database
      .select({ accountId: accountGroups.accountId, groupId: accountGroups.groupId })
      .from(accountGroups)
      .where(eq(accountGroups.tenantId, tenantId))
      .orderBy(accountGroups.accountId, accountGroups.groupId);
    const assignments = new Map<string, string[]>();
    for (const row of rows) {
      const groups = assignments.get(row.accountId) ?? [];
      groups.push(row.groupId);
      assignments.set(row.accountId, groups);
    }
    return Object.freeze(
      [...assignments].map(([accountId, groupIds]) =>
        Object.freeze({ accountId, groupIds: Object.freeze(groupIds) }),
      ),
    );
  }
}
