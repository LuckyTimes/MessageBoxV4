import { CabinetSsoFacade } from '#modules/integrations';
import { Inject, Injectable } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { AccessFacade } from '#modules/access';
import { ConnectionFacade } from '#modules/connections';
import { DATABASE, TenantDatabase } from '#platform/database/transaction';
import { TransactionRunner, DatabaseUnavailableError } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { AccountLifecycleFacade } from '../../application/account-lifecycle.js';
import { messages } from './messages.table.js';

@Injectable()
export class PostgresAccountLifecycle extends AccountLifecycleFacade {
  @Inject(CabinetSsoFacade) private readonly cabinet: CabinetSsoFacade | null = null;
  constructor(
    private readonly transactions: TransactionRunner,
    @Inject(DATABASE) private readonly database: TenantDatabase,
    private readonly access: AccessFacade,
    private readonly accounts: ConnectionFacade,
  ) {
    super();
  }
  async cancelQueued(scope: TransactionScope, proof: unknown, accountId: string): Promise<void> {
    const db = this.connection(scope, accountId);
    const kind = this.cabinet?.owns(proof) ? 'full_iframe' : 'local_cookie';
    const context = await this.access.resolveCurrentContext(scope, { kind, proof });
    await this.check(scope, context, accountId);
    await db
      .update(messages)
      .set({
        status: 'failed',
        error: { code: 'ACCOUNT_DISABLED' },
        updatedAt: new Date().toISOString(),
      })
      .where(
        and(
          eq(messages.tenantId, scope.tenantId),
          eq(messages.accountId, accountId),
          eq(messages.direction, 'outbound'),
          eq(messages.status, 'queued'),
        ),
      );
    await this.check(scope, context, accountId);
  }
  private async check(scope: TransactionScope, context: unknown, id: string): Promise<void> {
    this.connection(scope, id);
    const authority = await this.access.currentProjection(scope, context);
    if (authority.role !== 'tenant_admin') throw new DatabaseUnavailableError();
    const account = await this.accounts.findCurrent(scope, id);
    if (!account || account.enabled) throw new DatabaseUnavailableError();
    this.connection(scope, id);
  }
  private connection(scope: TransactionScope, id: string) {
    const binding = this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'exclusive',
    });
    this.transactions.assertActive(scope, {
      rank: 20,
      namespace: 'connections-account',
      tenantId: scope.tenantId,
      resourceId: id,
      mode: 'exclusive',
    });
    return this.database.resolve(scope, binding);
  }
}
