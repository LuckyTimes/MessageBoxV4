import { sameIds } from './group-grants.mapper.js';
import type { UserSelectionChange } from '../../application/groups-policy.js';
import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { and, eq, inArray } from 'drizzle-orm';
import { DATABASE, TenantDatabase } from '#platform/database/transaction';
import type { DatabaseConnection } from '#platform/database/transaction';
import { DatabaseUnavailableError, TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  AccessRecordIds,
  AccessStateConflictError,
  GrantsStateRepository,
} from '../../application/groups-policy.js';
import type {
  AuthorityChange,
  InitialAccountAccess,
  InitialUserAccess,
} from '../../application/groups-policy.js';
import type { SendPolicySnapshot } from '../../domain/groups-policy.js';
import {
  accountAssignmentStates,
  authorityRevisions,
  userSendAccounts,
  userSendPolicies,
} from './groups-policy.table.js';
import { accessChangeIntents } from './change-intents.table.js';

@Injectable()
export class CryptoAccessRecordIds extends AccessRecordIds {
  next(): string {
    return randomUUID();
  }
}

@Injectable()
export class DrizzleGrantsStateRepository extends GrantsStateRepository {
  constructor(
    private readonly transactions: TransactionRunner,
    @Inject(DATABASE) private readonly database: TenantDatabase,
    private readonly ids: AccessRecordIds,
  ) {
    super();
  }

  async initializeTenant(scope: TransactionScope, id: string): Promise<void> {
    const database = this.connection(scope, 'exclusive');
    const rows = await database
      .insert(authorityRevisions)
      .values({ id, tenantId: scope.tenantId, accessRevision: 1 })
      .onConflictDoNothing()
      .returning({ id: authorityRevisions.id });
    if (rows.length !== 1) throw new AccessStateConflictError();
  }

  async initializeUser(scope: TransactionScope, input: InitialUserAccess): Promise<void> {
    const snapshot = Object.freeze({
      id: input.id,
      userId: input.userId,
      policy: input.policy.snapshot,
    });
    const database = this.connection(scope, 'exclusive');
    await this.requireTenantState(database, scope.tenantId);
    await this.requireAccountStates(database, scope.tenantId, snapshot.policy);
    const rows = await database
      .insert(userSendPolicies)
      .values({
        id: snapshot.id,
        tenantId: scope.tenantId,
        userId: snapshot.userId,
        configVersion: 1,
        mode: snapshot.policy.mode,
      })
      .onConflictDoNothing()
      .returning({ id: userSendPolicies.id });
    if (rows.length !== 1) throw new AccessStateConflictError();
    if (snapshot.policy.mode === 'selected' && snapshot.policy.accountIds.length !== 0) {
      await database.insert(userSendAccounts).values(
        snapshot.policy.accountIds.map((accountId) => ({
          id: this.ids.next(),
          tenantId: scope.tenantId,
          userId: snapshot.userId,
          accountId,
        })),
      );
    }
  }

  async initializeAccount(scope: TransactionScope, input: InitialAccountAccess): Promise<void> {
    const snapshot = Object.freeze({ ...input });
    const database = this.connection(scope, 'exclusive');
    await this.requireTenantState(database, scope.tenantId);
    const rows = await database
      .insert(accountAssignmentStates)
      .values({
        id: snapshot.id,
        tenantId: scope.tenantId,
        accountId: snapshot.accountId,
        configVersion: 1,
      })
      .onConflictDoNothing()
      .returning({ id: accountAssignmentStates.id });
    if (rows.length !== 1) throw new AccessStateConflictError();
  }

  async findUserConfig(scope: TransactionScope, userId: string): Promise<number | null> {
    const database = this.connection(scope, 'shared');
    const [row] = await database
      .select({ configVersion: userSendPolicies.configVersion })
      .from(userSendPolicies)
      .where(
        and(eq(userSendPolicies.tenantId, scope.tenantId), eq(userSendPolicies.userId, userId)),
      );
    return row?.configVersion ?? null;
  }

  async findUsersSelectingAccount(
    scope: TransactionScope,
    accountId: string,
  ): Promise<readonly string[]> {
    const database = this.connection(scope, 'shared');
    const rows = await database
      .select({ userId: userSendAccounts.userId })
      .from(userSendAccounts)
      .where(
        and(
          eq(userSendAccounts.tenantId, scope.tenantId),
          eq(userSendAccounts.accountId, accountId),
        ),
      )
      .orderBy(userSendAccounts.userId);
    return Object.freeze(rows.map((row) => row.userId));
  }

  async finalizeAuthorityChange(scope: TransactionScope, change: AuthorityChange): Promise<number> {
    const snapshot = Object.freeze({ ...change });
    if (
      !Number.isSafeInteger(snapshot.expectedRevision) ||
      snapshot.expectedRevision < 1 ||
      snapshot.expectedRevision >= Number.MAX_SAFE_INTEGER
    ) {
      throw new AccessStateConflictError();
    }
    const database = this.connection(scope, 'exclusive');
    const [row] = await database
      .update(authorityRevisions)
      .set({
        accessRevision: snapshot.expectedRevision + 1,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(authorityRevisions.tenantId, scope.tenantId),
          eq(authorityRevisions.accessRevision, snapshot.expectedRevision),
        ),
      )
      .returning({ accessRevision: authorityRevisions.accessRevision });
    if (!row) throw new AccessStateConflictError();
    await database.insert(accessChangeIntents).values({
      id: snapshot.eventId,
      tenantId: scope.tenantId,
      kind: 'access_changed',
      accessRevision: row.accessRevision,
      deliveryState: 'pending',
    });
    return row.accessRevision;
  }

  async stageUserSendPolicy(
    scope: TransactionScope,
    change: UserSelectionChange,
  ): Promise<boolean> {
    const snapshot = Object.freeze({
      userId: change.userId,
      expectedVersion: change.expectedVersion,
      policy: change.policy.snapshot,
    });
    const database = this.connection(scope, 'exclusive');
    const [current] = await database
      .select()
      .from(userSendPolicies)
      .where(
        and(
          eq(userSendPolicies.tenantId, scope.tenantId),
          eq(userSendPolicies.userId, snapshot.userId),
        ),
      );
    if (current?.configVersion !== snapshot.expectedVersion) throw new AccessStateConflictError();
    await this.requireAccountStates(database, scope.tenantId, snapshot.policy);
    const selection = await database
      .select({ accountId: userSendAccounts.accountId })
      .from(userSendAccounts)
      .where(
        and(
          eq(userSendAccounts.tenantId, scope.tenantId),
          eq(userSendAccounts.userId, snapshot.userId),
        ),
      );
    const nextIds = snapshot.policy.mode === 'selected' ? snapshot.policy.accountIds : [];
    if (
      current.mode === snapshot.policy.mode &&
      sameIds(
        selection.map((row) => row.accountId),
        nextIds,
      )
    )
      return false;
    if (current.configVersion >= Number.MAX_SAFE_INTEGER) throw new AccessStateConflictError();
    await this.writePolicy(database, scope.tenantId, snapshot, nextIds);
    return true;
  }
  private async writePolicy(
    database: DatabaseConnection,
    tenantId: string,
    change: Readonly<{ userId: string; expectedVersion: number; policy: SendPolicySnapshot }>,
    nextIds: readonly string[],
  ): Promise<void> {
    const rows = await database
      .update(userSendPolicies)
      .set({
        configVersion: change.expectedVersion + 1,
        mode: change.policy.mode,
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
    await database
      .delete(userSendAccounts)
      .where(
        and(eq(userSendAccounts.tenantId, tenantId), eq(userSendAccounts.userId, change.userId)),
      );
    if (nextIds.length !== 0) {
      await database.insert(userSendAccounts).values(
        nextIds.map((accountId) => ({
          id: this.ids.next(),
          tenantId: tenantId,
          userId: change.userId,
          accountId,
        })),
      );
    }
  }

  private connection(scope: TransactionScope, mode: 'shared' | 'exclusive'): DatabaseConnection {
    const binding = this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode,
    });
    return this.database.resolve(scope, binding);
  }

  private async requireTenantState(database: DatabaseConnection, tenantId: string): Promise<void> {
    const [row] = await database
      .select({ id: authorityRevisions.id })
      .from(authorityRevisions)
      .where(eq(authorityRevisions.tenantId, tenantId));
    if (!row) throw new DatabaseUnavailableError();
  }

  private async requireAccountStates(
    database: DatabaseConnection,
    tenantId: string,
    policy: SendPolicySnapshot,
  ): Promise<void> {
    if (policy.mode === 'inherit' || policy.accountIds.length === 0) return;
    const rows = await database
      .select({ id: accountAssignmentStates.id })
      .from(accountAssignmentStates)
      .where(
        and(
          eq(accountAssignmentStates.tenantId, tenantId),
          inArray(accountAssignmentStates.accountId, [...policy.accountIds]),
        ),
      );
    if (rows.length !== policy.accountIds.length) throw new DatabaseUnavailableError();
  }
}
