import { TenantAdmissionRegistry } from '#platform/database/tenant-admission';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope, LockMode } from '#platform/database/transaction-scope';

export class PrivacyPartitions {
  readonly tenants: readonly string[];
  private readonly admission: (tenantId: string) => object;
  constructor(
    tenants: readonly string[],
    registry: TenantAdmissionRegistry,
    private readonly runner: TransactionRunner,
  ) {
    this.tenants = Object.freeze([...new Set(tenants)]);
    this.admission = registry.registerRealtimePrivacyWorker(this.tenants);
  }

  requireTenant(tenantId: string): void {
    this.admission(tenantId);
  }

  run<T>(
    tenantId: string,
    mode: LockMode,
    work: (scope: TransactionScope) => Promise<T>,
  ): Promise<T> {
    return this.runner.run(
      {
        admission: this.admission(tenantId),
        operationId: mode === 'shared' ? 'realtime:privacy:scan' : 'realtime:privacy:settle',
        locks: [{ rank: 10, namespace: 'tenant-authority', tenantId, resourceId: tenantId, mode }],
      },
      work,
    );
  }
}
