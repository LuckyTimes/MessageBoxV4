import { Inject, Injectable } from '@nestjs/common';
import { and, eq, inArray } from 'drizzle-orm';
import { DomainError } from '#shared/domain/domain-error';
import { DATABASE, TenantDatabase } from '#platform/database/transaction';
import type { DatabaseConnection } from '#platform/database/transaction';
import { DatabaseUnavailableError, TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  CurrentAccessFactsPort,
  maxCurrentAccessAccountIds,
} from '../application/access-policy.js';
import type {
  CurrentAccessFactsRequest,
  CurrentAccessFactsResult,
  CurrentAccountGroupFacts,
} from '../application/access-policy.js';
import type { SendPolicySnapshot } from '../domain/groups-policy.js';
import {
  accountAssignmentStates,
  accountGroups,
  authorityRevisions,
  userGroups,
  userSendAccounts,
  userSendPolicies,
} from './persistence/groups-policy.table.js';

class InvalidCurrentFactsRequestError extends DomainError {
  readonly code = 'VALIDATION_FAILED';
  readonly kind = 'validation';
  constructor() {
    super('Invalid current access facts request');
  }
}

function snapshotRequest(request: CurrentAccessFactsRequest): CurrentAccessFactsRequest {
  const accountIds = [...request.accountIds];
  if (
    request.userId.length === 0 ||
    accountIds.length > maxCurrentAccessAccountIds ||
    new Set(accountIds).size !== accountIds.length ||
    accountIds.some((id) => id.length === 0)
  )
    throw new InvalidCurrentFactsRequestError();
  return Object.freeze({ userId: request.userId, accountIds: Object.freeze(accountIds) });
}

@Injectable()
export class DrizzleCurrentAccessFacts extends CurrentAccessFactsPort {
  constructor(
    private readonly transactions: TransactionRunner,
    @Inject(DATABASE) private readonly database: TenantDatabase,
  ) {
    super();
  }

  async find(
    scope: TransactionScope,
    request: CurrentAccessFactsRequest,
  ): Promise<CurrentAccessFactsResult> {
    const snapshot = snapshotRequest(request);
    const binding = this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'shared',
    });
    const database = this.database.resolve(scope, binding);
    try {
      return await this.read(database, scope.tenantId, snapshot);
    } catch (error) {
      if (error instanceof DomainError) throw error;
      throw new DatabaseUnavailableError();
    }
  }

  private async read(
    database: DatabaseConnection,
    tenantId: string,
    request: CurrentAccessFactsRequest,
  ): Promise<CurrentAccessFactsResult> {
    const [policy] = await database
      .select({
        mode: userSendPolicies.mode,
        configVersion: userSendPolicies.configVersion,
        accessRevision: authorityRevisions.accessRevision,
      })
      .from(userSendPolicies)
      .innerJoin(authorityRevisions, eq(authorityRevisions.tenantId, userSendPolicies.tenantId))
      .where(
        and(eq(userSendPolicies.tenantId, tenantId), eq(userSendPolicies.userId, request.userId)),
      );
    if (!policy) return { status: 'missing' };
    const accounts = await this.readAccounts(database, tenantId, request.accountIds);
    if (accounts === null) return { status: 'missing' };
    const memberships = await database
      .select({ groupId: userGroups.groupId })
      .from(userGroups)
      .where(and(eq(userGroups.tenantId, tenantId), eq(userGroups.userId, request.userId)));
    const selection = await database
      .select({ accountId: userSendAccounts.accountId })
      .from(userSendAccounts)
      .where(
        and(eq(userSendAccounts.tenantId, tenantId), eq(userSendAccounts.userId, request.userId)),
      );
    if (policy.mode === 'inherit' && selection.length !== 0) throw new DatabaseUnavailableError();
    const sendPolicy: SendPolicySnapshot =
      policy.mode === 'inherit'
        ? Object.freeze({ mode: 'inherit' })
        : Object.freeze({
            mode: 'selected',
            accountIds: Object.freeze(selection.map((row) => row.accountId)),
          });
    return Object.freeze({
      status: 'found',
      facts: Object.freeze({
        tenantId,
        userId: request.userId,
        accessRevision: policy.accessRevision,
        configVersion: policy.configVersion,
        userGroupIds: Object.freeze(memberships.map((row) => row.groupId)),
        sendPolicy,
        accountGroups: accounts,
      }),
    });
  }

  private async readAccounts(
    database: DatabaseConnection,
    tenantId: string,
    accountIds: readonly string[],
  ): Promise<readonly CurrentAccountGroupFacts[] | null> {
    if (accountIds.length === 0) return Object.freeze([]);
    const rows = await database
      .select({
        accountId: accountAssignmentStates.accountId,
        configVersion: accountAssignmentStates.configVersion,
        groupId: accountGroups.groupId,
      })
      .from(accountAssignmentStates)
      .leftJoin(
        accountGroups,
        and(
          eq(accountGroups.tenantId, accountAssignmentStates.tenantId),
          eq(accountGroups.accountId, accountAssignmentStates.accountId),
        ),
      )
      .where(
        and(
          eq(accountAssignmentStates.tenantId, tenantId),
          inArray(accountAssignmentStates.accountId, [...accountIds]),
        ),
      );
    const facts = new Map<
      string,
      { accountId: string; configVersion: number; groupIds: string[] }
    >();
    for (const row of rows) {
      const account = facts.get(row.accountId) ?? {
        accountId: row.accountId,
        configVersion: row.configVersion,
        groupIds: [],
      };
      if (row.groupId !== null) account.groupIds.push(row.groupId);
      facts.set(row.accountId, account);
    }
    if (facts.size !== accountIds.length) return null;
    return Object.freeze(
      [...facts.values()].map((account) =>
        Object.freeze({
          accountId: account.accountId,
          configVersion: account.configVersion,
          groupIds: Object.freeze(account.groupIds),
        }),
      ),
    );
  }
}
