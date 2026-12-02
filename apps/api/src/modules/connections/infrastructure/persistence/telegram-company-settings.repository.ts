import { Inject, Injectable } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DATABASE, TenantDatabase } from '#platform/database/transaction';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { LockKey, TransactionScope } from '#platform/database/transaction-scope';
import {
  TelegramCompanyRepository,
  TelegramCompanyVersionConflict,
  telegramCompanyLock,
  type TelegramCompanyMetadata,
} from '../../application/telegram-company-settings.js';
import { telegramCompanySettings as settings } from './telegram-company-settings.table.js';

const metadata = {
  apiId: settings.apiId,
  configVersion: settings.configVersion,
  storeReference: settings.storeReference,
};

@Injectable()
export class PostgresTelegramCompanyRepository extends TelegramCompanyRepository {
  constructor(
    private readonly transactions: TransactionRunner,
    @Inject(DATABASE) private readonly database: TenantDatabase,
  ) {
    super();
  }

  private connection(scope: TransactionScope, mode: LockKey['mode']) {
    const binding = this.transactions.assertActive(
      scope,
      telegramCompanyLock(scope.tenantId, mode),
    );
    return this.database.resolve(scope, binding);
  }

  async find(scope: TransactionScope): Promise<TelegramCompanyMetadata | null> {
    const [row] = await this.connection(scope, 'shared')
      .select(metadata)
      .from(settings)
      .where(eq(settings.tenantId, scope.tenantId));
    this.connection(scope, 'shared');
    return row ?? null;
  }

  async compareAndSwap(
    scope: TransactionScope,
    next: TelegramCompanyMetadata,
    expectedVersion: string | null,
  ): Promise<void> {
    const db = this.connection(scope, 'exclusive');
    const changed =
      expectedVersion === null
        ? await db
            .insert(settings)
            .values({ ...next, tenantId: scope.tenantId })
            .onConflictDoNothing()
            .returning({ version: settings.configVersion })
        : await db
            .update(settings)
            .set({ ...next, updatedAt: new Date() })
            .where(
              and(
                eq(settings.tenantId, scope.tenantId),
                eq(settings.configVersion, expectedVersion),
              ),
            )
            .returning({ version: settings.configVersion });
    this.connection(scope, 'exclusive');
    if (changed.length !== 1) throw new TelegramCompanyVersionConflict();
  }
}
