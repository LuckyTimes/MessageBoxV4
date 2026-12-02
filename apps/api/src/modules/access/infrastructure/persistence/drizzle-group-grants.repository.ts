import { writeAccountGroupDelta } from './account-group-grants.writer.js';
import { Inject, Injectable } from '@nestjs/common';
import { and, eq, inArray } from 'drizzle-orm';
import { DATABASE, TenantDatabase } from '#platform/database/transaction';
import type { DatabaseConnection } from '#platform/database/transaction';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  AccessRecordIds,
  AccessStateConflictError,
  GroupGrantsRepository,
  GroupUnavailableError,
  InvalidGroupRecordError,
} from '../../application/groups-policy.js';
import type {
  AccountGroupChange,
  UserGroupChange,
  InitialUserGroups,
} from '../../application/groups-policy.js';
import { groups, userGroups, userSendAccounts, userSendPolicies } from './groups-policy.table.js';
import {
  prepareUserChange,
  snapshotAccountDelta,
  snapshotUserDelta,
} from './group-grants.mapper.js';
import type { UserGroupsDelta } from './group-grants.mapper.js';

@Injectable()
export class DrizzleGroupGrantsRepository extends GroupGrantsRepository {
  constructor(
    private readonly transactions: TransactionRunner,
    @Inject(DATABASE) private readonly database: TenantDatabase,
    private readonly ids: AccessRecordIds,
  ) {
    super();
  }

  async validateInitialUserGroups(
    scope: TransactionScope,
    input: InitialUserGroups,
  ): Promise<void> {
    const userId = input.userId;
    const groupIds = Object.freeze([...input.groupIds]);
    if (!userId || groupIds.some((id) => !id) || new Set(groupIds).size !== groupIds.length)
      throw new InvalidGroupRecordError();
    const database = this.connection(scope);
    await this.requireGroups(database, scope.tenantId, groupIds);
    const priorPolicy = await database
      .select({ id: userSendPolicies.id })
      .from(userSendPolicies)
      .where(
        and(eq(userSendPolicies.tenantId, scope.tenantId), eq(userSendPolicies.userId, userId)),
      );
    const priorGroups = await database
      .select({ id: userGroups.id })
      .from(userGroups)
      .where(and(eq(userGroups.tenantId, scope.tenantId), eq(userGroups.userId, userId)));
    if (priorPolicy.length !== 0 || priorGroups.length !== 0) throw new AccessStateConflictError();
  }

  async initializeUserGroups(scope: TransactionScope, input: InitialUserGroups): Promise<void> {
    const userId = input.userId;
    const groupIds = Object.freeze([...input.groupIds]);
    if (!userId || groupIds.some((id) => !id) || new Set(groupIds).size !== groupIds.length)
      throw new InvalidGroupRecordError();
    const database = this.connection(scope);
    await this.requireGroups(database, scope.tenantId, groupIds);
    const [policy] = await database
      .select({ version: userSendPolicies.configVersion })
      .from(userSendPolicies)
      .where(
        and(eq(userSendPolicies.tenantId, scope.tenantId), eq(userSendPolicies.userId, userId)),
      );
    const priorGroups = await database
      .select({ id: userGroups.id })
      .from(userGroups)
      .where(and(eq(userGroups.tenantId, scope.tenantId), eq(userGroups.userId, userId)));
    if (policy?.version !== 1 || priorGroups.length !== 0) throw new AccessStateConflictError();
    if (groupIds.length === 0) return;
    await database.insert(userGroups).values(
      groupIds.map((groupId) => ({
        id: this.ids.next(),
        tenantId: scope.tenantId,
        userId,
        groupId,
      })),
    );
  }

  async stageUserGroups(scope: TransactionScope, input: UserGroupChange): Promise<boolean> {
    const change = snapshotUserDelta(input);
    const database = this.connection(scope);
    const [current] = await database
      .select()
      .from(userSendPolicies)
      .where(
        and(
          eq(userSendPolicies.tenantId, scope.tenantId),
          eq(userSendPolicies.userId, change.userId),
        ),
      );
    if (!current) throw new GroupUnavailableError();
    const oldGroups = await database
      .select({ groupId: userGroups.groupId })
      .from(userGroups)
      .where(and(eq(userGroups.tenantId, scope.tenantId), eq(userGroups.userId, change.userId)));
    const selection = await database
      .select({ accountId: userSendAccounts.accountId })
      .from(userSendAccounts)
      .where(
        and(
          eq(userSendAccounts.tenantId, scope.tenantId),
          eq(userSendAccounts.userId, change.userId),
        ),
      );
    await this.requireGroups(database, scope.tenantId, change.groupIds);
    const plan = prepareUserChange(
      change,
      current,
      oldGroups.map((row) => row.groupId),
      selection.map((row) => row.accountId),
    );
    if (!plan.changed) return false;
    await this.bumpUser(database, scope.tenantId, change);
    await this.replaceUserGroups(database, scope.tenantId, change);
    if (plan.removed.length !== 0) {
      await database
        .delete(userSendAccounts)
        .where(
          and(
            eq(userSendAccounts.tenantId, scope.tenantId),
            eq(userSendAccounts.userId, change.userId),
            inArray(userSendAccounts.accountId, [...plan.removed]),
          ),
        );
    }
    return true;
  }

  async stageAccountGroups(scope: TransactionScope, input: AccountGroupChange): Promise<boolean> {
    const change = snapshotAccountDelta(input);
    return writeAccountGroupDelta(this.connection(scope), scope.tenantId, change, this.ids);
  }

  private connection(scope: TransactionScope): DatabaseConnection {
    const binding = this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'exclusive',
    });
    return this.database.resolve(scope, binding);
  }

  private async requireGroups(
    database: DatabaseConnection,
    tenantId: string,
    ids: readonly string[],
  ): Promise<void> {
    if (ids.length === 0) return;
    const rows = await database
      .select({ id: groups.id })
      .from(groups)
      .where(and(eq(groups.tenantId, tenantId), inArray(groups.id, [...ids])));
    if (rows.length !== ids.length) throw new GroupUnavailableError();
  }

  private async bumpUser(
    database: DatabaseConnection,
    tenantId: string,
    change: UserGroupsDelta,
  ): Promise<void> {
    const rows = await database
      .update(userSendPolicies)
      .set({
        configVersion: change.expectedVersion + 1,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(userSendPolicies.tenantId, tenantId),
          eq(userSendPolicies.userId, change.userId),
          eq(userSendPolicies.configVersion, change.expectedVersion),
        ),
      )
      .returning({ id: userSendPolicies.id });
    if (rows.length !== 1) throw new AccessStateConflictError();
  }

  private async replaceUserGroups(
    database: DatabaseConnection,
    tenantId: string,
    change: UserGroupsDelta,
  ): Promise<void> {
    await database
      .delete(userGroups)
      .where(and(eq(userGroups.tenantId, tenantId), eq(userGroups.userId, change.userId)));
    if (change.groupIds.length === 0) return;
    await database.insert(userGroups).values(
      change.groupIds.map((groupId) => ({
        id: this.ids.next(),
        tenantId,
        userId: change.userId,
        groupId,
      })),
    );
  }
}
