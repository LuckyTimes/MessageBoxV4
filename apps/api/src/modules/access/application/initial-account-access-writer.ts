import { CabinetSsoFacade } from '#modules/integrations';
import { Inject, Injectable } from '@nestjs/common';
import { MessageBoxUuid } from '@app/contracts';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { AccessDeniedError, AccessFacade } from './access-policy.js';
import { AccessRecordIds, GrantsStateRepository } from './groups-policy.js';

@Injectable()
export class InitialAccountAccessWriter {
  @Inject(CabinetSsoFacade) private readonly cabinet: CabinetSsoFacade | null = null;
  constructor(
    private readonly access: AccessFacade,
    private readonly grants: GrantsStateRepository,
    private readonly ids: AccessRecordIds,
    private readonly transactions: TransactionRunner,
  ) {}
  async initialize(scope: TransactionScope, proof: unknown, value: string): Promise<void> {
    const id = MessageBoxUuid.parse(value).toLowerCase();
    this.assertLocks(scope, id);
    const kind = this.cabinet?.owns(proof) ? 'full_iframe' : 'local_cookie';
    const context = await this.access.resolveCurrentContext(scope, { kind, proof });
    const before = await this.access.currentProjection(scope, context);
    if (before.role !== 'tenant_admin') throw new AccessDeniedError();
    this.assertLocks(scope, id);
    await this.grants.initializeAccount(scope, { id: this.ids.next(), accountId: id });
    const current = await this.access.currentProjection(scope, context);
    if (current.role !== 'tenant_admin' || current.accessRevision !== before.accessRevision)
      throw new AccessDeniedError();
    await this.grants.finalizeAuthorityChange(scope, {
      expectedRevision: before.accessRevision,
      eventId: this.ids.next(),
    });
    const after = await this.access.currentProjection(scope, context);
    if (after.role !== 'tenant_admin' || after.accessRevision !== before.accessRevision + 1)
      throw new AccessDeniedError();
    this.assertLocks(scope, id);
  }
  private assertLocks(scope: TransactionScope, id: string): void {
    this.transactions.assertActive(scope, {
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
  }
}
