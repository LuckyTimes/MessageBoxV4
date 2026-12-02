import { Inject, Injectable } from '@nestjs/common';
import { and, eq, inArray } from 'drizzle-orm';
import { DomainError } from '#shared/domain/domain-error';
import { DATABASE, TenantDatabase, type DatabaseConnection } from '#platform/database/transaction';
import { DatabaseUnavailableError, TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope, LockMode } from '#platform/database/transaction-scope';
import { AccessContextUnavailableError } from '../../application/access-policy.js';
import {
  AccountGroupPolicyStateReader,
  type AccountGroupState,
  type AccountSelectingUser,
} from '../../application/account-group-policy-state.js';
import {
  accountAssignmentStates,
  accountGroups,
  authorityRevisions,
  userGroups,
  userSendAccounts,
  userSendPolicies,
} from './groups-policy.table.js';

type UserValue = Readonly<{ userId: string; value: string }>;
type SelectingUser = Readonly<{
  userId: string;
  configVersion: number | null;
  mode: 'inherit' | 'selected' | null;
}>;
function valuesByUser(rows: readonly UserValue[]): ReadonlyMap<string, readonly string[]> {
  const result = new Map<string, string[]>();
  for (const row of rows) {
    const values = result.get(row.userId) ?? [];
    values.push(row.value);
    result.set(row.userId, values);
  }
  return result;
}
function userSnapshots(
  rows: readonly SelectingUser[],
  groups: ReadonlyMap<string, readonly string[]>,
  selections: ReadonlyMap<string, readonly string[]>,
  accountId: string,
): readonly AccountSelectingUser[] {
  return Object.freeze(
    rows.map((row) => {
      const selected = selections.get(row.userId) ?? [];
      if (row.mode !== 'selected' || row.configVersion === null || !selected.includes(accountId))
        throw new AccessContextUnavailableError();
      return Object.freeze({
        userId: row.userId,
        configVersion: row.configVersion,
        groupIds: Object.freeze([...(groups.get(row.userId) ?? [])]),
        policy: Object.freeze({
          mode: 'selected' as const,
          accountIds: Object.freeze([...selected]),
        }),
      });
    }),
  );
}

@Injectable()
export class DrizzleAccountGroupPolicyStateReader extends AccountGroupPolicyStateReader {
  constructor(
    private readonly transactions: TransactionRunner,
    @Inject(DATABASE) private readonly database: TenantDatabase,
  ) {
    super();
  }

  async account(scope: TransactionScope, accountId: string): Promise<AccountGroupState | null> {
    const database = this.connection(scope, 'shared');
    try {
      const state = await this.readAccount(database, scope.tenantId, accountId);
      this.connection(scope, 'shared');
      return state;
    } catch (error) {
      if (error instanceof DomainError) throw error;
      throw new DatabaseUnavailableError();
    }
  }
  async selectingUsers(
    scope: TransactionScope,
    accountId: string,
  ): Promise<readonly AccountSelectingUser[]> {
    const database = this.connection(scope, 'exclusive');
    try {
      const result = await this.readUsers(database, scope.tenantId, accountId);
      this.connection(scope, 'exclusive');
      return result;
    } catch (error) {
      if (error instanceof DomainError) throw error;
      throw new DatabaseUnavailableError();
    }
  }
  private async readAccount(
    database: DatabaseConnection,
    tenantId: string,
    accountId: string,
  ): Promise<AccountGroupState | null> {
    const [state] = await database
      .select({
        configVersion: accountAssignmentStates.configVersion,
        accessRevision: authorityRevisions.accessRevision,
      })
      .from(accountAssignmentStates)
      .leftJoin(
        authorityRevisions,
        eq(authorityRevisions.tenantId, accountAssignmentStates.tenantId),
      )
      .where(
        and(
          eq(accountAssignmentStates.tenantId, tenantId),
          eq(accountAssignmentStates.accountId, accountId),
        ),
      );
    if (!state) return null;
    if (state.accessRevision === null) throw new AccessContextUnavailableError();
    const assignments = await database
      .select({ id: accountGroups.groupId })
      .from(accountGroups)
      .where(and(eq(accountGroups.tenantId, tenantId), eq(accountGroups.accountId, accountId)))
      .orderBy(accountGroups.groupId);
    return Object.freeze({
      accountId,
      configVersion: state.configVersion,
      accessRevision: state.accessRevision,
      groupIds: Object.freeze(assignments.map((row) => row.id)),
    });
  }
  private async readUsers(
    database: DatabaseConnection,
    tenantId: string,
    accountId: string,
  ): Promise<readonly AccountSelectingUser[]> {
    const rows = await this.readSelectors(database, tenantId, accountId);
    const groups = await this.readUserGroups(database, tenantId, accountId);
    const selections = await this.readSelections(database, tenantId, accountId);
    return userSnapshots(rows, valuesByUser(groups), valuesByUser(selections), accountId);
  }
  private async readSelectors(
    database: DatabaseConnection,
    tenantId: string,
    accountId: string,
  ): Promise<readonly SelectingUser[]> {
    return database
      .select({
        userId: userSendAccounts.userId,
        configVersion: userSendPolicies.configVersion,
        mode: userSendPolicies.mode,
      })
      .from(userSendAccounts)
      .leftJoin(
        userSendPolicies,
        and(
          eq(userSendPolicies.tenantId, userSendAccounts.tenantId),
          eq(userSendPolicies.userId, userSendAccounts.userId),
        ),
      )
      .where(
        and(eq(userSendAccounts.tenantId, tenantId), eq(userSendAccounts.accountId, accountId)),
      )
      .orderBy(userSendAccounts.userId);
  }
  private async readUserGroups(
    database: DatabaseConnection,
    tenantId: string,
    accountId: string,
  ): Promise<readonly UserValue[]> {
    const selectors = database
      .select({ userId: userSendAccounts.userId })
      .from(userSendAccounts)
      .where(
        and(eq(userSendAccounts.tenantId, tenantId), eq(userSendAccounts.accountId, accountId)),
      );
    return database
      .select({ userId: userGroups.userId, value: userGroups.groupId })
      .from(userGroups)
      .where(and(eq(userGroups.tenantId, tenantId), inArray(userGroups.userId, selectors)))
      .orderBy(userGroups.groupId);
  }
  private async readSelections(
    database: DatabaseConnection,
    tenantId: string,
    accountId: string,
  ): Promise<readonly UserValue[]> {
    const selectors = database
      .select({ userId: userSendAccounts.userId })
      .from(userSendAccounts)
      .where(
        and(eq(userSendAccounts.tenantId, tenantId), eq(userSendAccounts.accountId, accountId)),
      );
    return database
      .select({ userId: userSendAccounts.userId, value: userSendAccounts.accountId })
      .from(userSendAccounts)
      .where(
        and(eq(userSendAccounts.tenantId, tenantId), inArray(userSendAccounts.userId, selectors)),
      )
      .orderBy(userSendAccounts.accountId);
  }
  private connection(scope: TransactionScope, mode: LockMode): DatabaseConnection {
    const binding = this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode,
    });
    return this.database.resolve(scope, binding);
  }
}
