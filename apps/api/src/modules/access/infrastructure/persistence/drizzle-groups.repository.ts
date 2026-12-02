import { Inject, Injectable } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DATABASE, TenantDatabase } from '#platform/database/transaction';
import type { DatabaseConnection } from '#platform/database/transaction';
import { DatabaseUnavailableError, TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  GroupCatalogRepository,
  GroupUnavailableError,
  GroupVersionConflictError,
  InvalidGroupRecordError,
  GroupAssignmentConflictError,
} from '../../application/groups-policy.js';
import type {
  DeleteGroupRecord,
  CreateGroupRecord,
  GroupCatalogChange,
  GroupCatalogEntry,
  RenameGroupRecord,
} from '../../application/groups-policy.js';
import { groups, userGroups, accountGroups } from './groups-policy.table.js';
import { accessChangeIntents } from './change-intents.table.js';
import { mapGroupCatalogEntry } from './groups-policy.mapper.js';

@Injectable()
export class DrizzleGroupCatalogRepository extends GroupCatalogRepository {
  constructor(
    private readonly transactions: TransactionRunner,
    @Inject(DATABASE) private readonly database: TenantDatabase,
  ) {
    super();
  }

  async find(scope: TransactionScope, id: string): Promise<GroupCatalogEntry | null> {
    const database = this.connection(scope, 'shared');
    const [row] = await database
      .select()
      .from(groups)
      .where(and(eq(groups.tenantId, scope.tenantId), eq(groups.id, id)));
    return row ? mapGroupCatalogEntry(row) : null;
  }

  async list(scope: TransactionScope): Promise<readonly GroupCatalogEntry[]> {
    const database = this.connection(scope, 'shared');
    const rows = await database
      .select()
      .from(groups)
      .where(eq(groups.tenantId, scope.tenantId))
      .orderBy(groups.name, groups.id);
    return Object.freeze(rows.map(mapGroupCatalogEntry));
  }

  async create(scope: TransactionScope, input: CreateGroupRecord): Promise<GroupCatalogEntry> {
    const snapshot = Object.freeze({ ...input });
    this.validate(snapshot);
    const database = this.connection(scope, 'exclusive');
    const [row] = await database
      .insert(groups)
      .values({
        id: snapshot.id,
        tenantId: scope.tenantId,
        name: snapshot.name,
        configVersion: 1,
      })
      .returning();
    if (!row) throw new DatabaseUnavailableError();
    await this.recordCatalogIntent(database, scope.tenantId, snapshot.eventId);
    return mapGroupCatalogEntry(row);
  }

  async rename(scope: TransactionScope, input: RenameGroupRecord): Promise<GroupCatalogChange> {
    const snapshot = Object.freeze({ ...input });
    this.validate(snapshot);
    const database = this.connection(scope, 'exclusive');
    const [current] = await database
      .select()
      .from(groups)
      .where(and(eq(groups.tenantId, scope.tenantId), eq(groups.id, snapshot.id)));
    if (!current) throw new GroupUnavailableError();
    if (current.configVersion !== snapshot.expectedVersion) throw new GroupVersionConflictError();
    if (current.name === snapshot.name)
      return { changed: false, group: mapGroupCatalogEntry(current) };
    if (current.configVersion >= Number.MAX_SAFE_INTEGER) throw new GroupVersionConflictError();
    const [row] = await database
      .update(groups)
      .set({
        name: snapshot.name,
        configVersion: current.configVersion + 1,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(groups.tenantId, scope.tenantId),
          eq(groups.id, snapshot.id),
          eq(groups.configVersion, snapshot.expectedVersion),
        ),
      )
      .returning();
    if (!row) throw new GroupVersionConflictError();
    await this.recordCatalogIntent(database, scope.tenantId, snapshot.eventId);
    return { changed: true, group: mapGroupCatalogEntry(row) };
  }

  async preflightDelete(
    scope: TransactionScope,
    input: Readonly<{ id: string; expectedVersion: number }>,
  ): Promise<void> {
    const snapshot = Object.freeze({ ...input });
    const db = this.connection(scope, 'exclusive');
    const [current] = await db
      .select()
      .from(groups)
      .where(and(eq(groups.tenantId, scope.tenantId), eq(groups.id, snapshot.id)));
    if (!current) throw new GroupUnavailableError();
    if (current.configVersion !== snapshot.expectedVersion) throw new GroupVersionConflictError();
    const refs = await Promise.all([
      db
        .select({ id: userGroups.id })
        .from(userGroups)
        .where(and(eq(userGroups.tenantId, scope.tenantId), eq(userGroups.groupId, snapshot.id)))
        .limit(1),
      db
        .select({ id: accountGroups.id })
        .from(accountGroups)
        .where(
          and(eq(accountGroups.tenantId, scope.tenantId), eq(accountGroups.groupId, snapshot.id)),
        )
        .limit(1),
    ]);
    this.connection(scope, 'exclusive');
    if (refs.some((rows) => rows.length !== 0)) throw new GroupAssignmentConflictError();
  }
  async delete(scope: TransactionScope, input: DeleteGroupRecord): Promise<GroupCatalogEntry> {
    const snapshot = Object.freeze({ ...input });
    await this.preflightDelete(scope, snapshot);
    const db = this.connection(scope, 'exclusive');
    const [row] = await db
      .delete(groups)
      .where(
        and(
          eq(groups.tenantId, scope.tenantId),
          eq(groups.id, snapshot.id),
          eq(groups.configVersion, snapshot.expectedVersion),
        ),
      )
      .returning();
    if (!row) throw new GroupVersionConflictError();
    await this.recordCatalogIntent(db, scope.tenantId, snapshot.eventId);
    return mapGroupCatalogEntry(row);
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

  private validate(input: CreateGroupRecord): void {
    if (input.id.length === 0 || input.name.length === 0 || input.eventId.length === 0) {
      throw new InvalidGroupRecordError();
    }
  }

  private async recordCatalogIntent(
    database: DatabaseConnection,
    tenantId: string,
    eventId: string,
  ): Promise<void> {
    await database.insert(accessChangeIntents).values({
      id: eventId,
      tenantId,
      kind: 'group_catalog_changed',
      accessRevision: null,
      deliveryState: 'pending',
    });
  }
}
