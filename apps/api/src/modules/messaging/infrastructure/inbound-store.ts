import { Inject, Injectable, Optional } from '@nestjs/common';
import { DATABASE, TenantDatabase, type DatabaseConnection } from '#platform/database/transaction';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type { NativeInboundEnvelope } from '#modules/connections';
import { ignored } from './inbound-identity.js';
import { DialogPurgeFence } from './dialog-purge-fence.js';
import type { InboundTarget, InboundWork } from '../application/inbound-ingest.repository.js';
@Injectable()
export class InboundStore {
  constructor(
    private readonly runner: TransactionRunner,
    @Inject(DATABASE) private readonly database: TenantDatabase,
    @Optional() private readonly purgeFence?: DialogPurgeFence,
  ) {}
  async requirePurgeIngress(
    scope: TransactionScope,
    work: InboundWork,
    event: NativeInboundEnvelope,
  ): Promise<void> {
    await this.purgeFence?.requireIngress(scope, work.view.origin.accountId, event, {
      ignored: ignored(event, work.view.origin),
      creation: work.creations?.get(event.event_id),
    });
  }

  connection(scope: TransactionScope, accountId: string): DatabaseConnection {
    const binding = this.runner.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'shared',
    });
    this.runner.assertActive(scope, {
      rank: 20,
      namespace: 'connections-account',
      tenantId: scope.tenantId,
      resourceId: accountId,
      mode: 'shared',
    });
    this.runner.assertActive(scope, {
      rank: 20,
      namespace: 'messaging-inbound-stream',
      tenantId: scope.tenantId,
      resourceId: accountId,
      mode: 'exclusive',
    });
    return this.database.resolve(scope, binding);
  }
  message(scope: TransactionScope, messageId: string): void {
    this.runner.assertActive(scope, {
      rank: 40,
      namespace: 'messaging-message',
      tenantId: scope.tenantId,
      resourceId: messageId,
      mode: 'exclusive',
    });
  }
  subject(scope: TransactionScope, subjectId: string): void {
    this.runner.assertActive(scope, {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId: scope.tenantId,
      resourceId: subjectId,
      mode: 'exclusive',
    });
  }
  receipt(scope: TransactionScope, accountId: string, peer: string): DatabaseConnection {
    this.runner.assertActive(scope, {
      rank: 40,
      namespace: 'messaging-provider-read-peer',
      tenantId: scope.tenantId,
      resourceId: JSON.stringify([accountId, peer]),
      mode: 'exclusive',
    });
    return this.connection(scope, accountId);
  }
  target(scope: TransactionScope, target: InboundTarget): DatabaseConnection {
    this.runner.assertActive(scope, {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId: scope.tenantId,
      resourceId: target.subjectId,
      mode: 'exclusive',
    });
    this.runner.assertActive(scope, {
      rank: 40,
      namespace: 'messaging-message',
      tenantId: scope.tenantId,
      resourceId: target.messageId,
      mode: 'exclusive',
    });
    return this.connection(scope, target.accountId);
  }
}
