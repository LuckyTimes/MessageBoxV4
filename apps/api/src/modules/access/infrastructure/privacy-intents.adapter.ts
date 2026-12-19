import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { and, eq, isNull } from 'drizzle-orm';
import { DATABASE, TenantDatabase } from '#platform/database/transaction';
import { TransactionRunner, DatabaseUnavailableError } from '#platform/database/transaction-runner';
import type { TransactionScope, LockMode } from '#platform/database/transaction-scope';
import { AccessPrivacyIntents } from '../application/privacy-intents.facade.js';
import { accessChangeIntents as intents } from './persistence/change-intents.table.js';
import { accessPrivacyReceipts as receipts } from './persistence/realtime-receipts.table.js';

@Injectable()
export class PostgresAccessPrivacyIntents extends AccessPrivacyIntents {
  constructor(
    private readonly runner: TransactionRunner,
    @Inject(DATABASE) private readonly database: TenantDatabase,
  ) {
    super();
  }
  async pending(
    scope: TransactionScope,
  ): Promise<Readonly<{ id: string; revision: number }> | null> {
    const [row] = await this.db(scope, 'shared')
      .select({ id: intents.id, revision: intents.accessRevision })
      .from(intents)
      .leftJoin(
        receipts,
        and(eq(receipts.tenantId, intents.tenantId), eq(receipts.eventId, intents.id)),
      )
      .where(
        and(
          eq(intents.tenantId, scope.tenantId),
          eq(intents.kind, 'access_changed'),
          isNull(receipts.id),
        ),
      )
      .orderBy(intents.createdAt, intents.id)
      .limit(1);
    if (!row) return null;
    if (row.revision === null) throw new DatabaseUnavailableError();
    return { id: row.id, revision: row.revision };
  }
  async acknowledge(scope: TransactionScope, eventId: string): Promise<void> {
    await this.db(scope, 'exclusive')
      .insert(receipts)
      .values({ id: randomUUID(), tenantId: scope.tenantId, eventId })
      .onConflictDoNothing();
  }
  private db(scope: TransactionScope, mode: LockMode) {
    const tenantId = scope.tenantId;
    return this.database.resolve(
      scope,
      this.runner.assertActive(scope, {
        rank: 10,
        namespace: 'tenant-authority',
        tenantId,
        resourceId: tenantId,
        mode,
      }),
    );
  }
}
