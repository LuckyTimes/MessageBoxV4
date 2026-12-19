import { Inject, Injectable } from '@nestjs/common';
import { DATABASE, TenantDatabase, type DatabaseConnection } from '#platform/database/transaction';
import { DatabaseUnavailableError, TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type { PurgeTarget } from '../../domain/dialog-delete.js';

@Injectable()
export class PurgeDatabase {
  constructor(
    private readonly transactions: TransactionRunner,
    @Inject(DATABASE) private readonly database: TenantDatabase,
  ) {}
  resolve(scope: TransactionScope, target: PurgeTarget): DatabaseConnection {
    const { tenantId, subject, channels } = target;
    if (scope.tenantId !== tenantId || channels.length === 0) throw new DatabaseUnavailableError();
    const binding = this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId,
      resourceId: tenantId,
      mode: 'exclusive',
    });
    this.transactions.assertActive(scope, {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId,
      resourceId: subject.id,
      mode: 'exclusive',
    });
    for (const channel of channels)
      this.transactions.assertActive(scope, {
        rank: 20,
        namespace: 'connections-account',
        tenantId,
        resourceId: channel.accountId,
        mode: 'shared',
      });
    return this.database.resolve(scope, binding);
  }
}
