import { randomUUID } from 'node:crypto';
import {
  LocalSessionTerminationPort,
  LocalSessionTerminationRegistration,
  LocalSessionTerminationWorkflow,
} from './local-session-termination.js';
import { DatabaseUnavailableError } from './transaction-runner.js';
import { PostgresTransactionRunner } from './transaction-runner.adapter.js';
import { IdentityTenantAdmissionVerifier, TenantAdmissionRegistry } from './tenant-admission.js';
import { DatabasePool, ScopeRegistry } from './transaction.js';
import type { TransactionScope, TrustedTenantBinding } from './transaction-scope.js';

export class PinnedLocalSessionTermination extends LocalSessionTerminationRegistration {
  private workflow: LocalSessionTerminationWorkflow | undefined;
  registerLocalSessionTermination(workflow: LocalSessionTerminationWorkflow): void {
    if (this.workflow && this.workflow !== workflow) throw new DatabaseUnavailableError();
    this.workflow = workflow;
  }
  require(): LocalSessionTerminationWorkflow {
    if (!this.workflow) throw new DatabaseUnavailableError();
    return this.workflow;
  }
}
class TerminationVerifier extends IdentityTenantAdmissionVerifier {
  constructor(
    private readonly registry: PinnedLocalSessionTermination,
    private readonly scopes: ScopeRegistry,
  ) {
    super();
  }
  resolve(intent: unknown): TrustedTenantBinding {
    return this.registry.require().resolve(intent);
  }
  async revalidate(scope: TransactionScope, intent: unknown): Promise<void> {
    const workflow = this.registry.require();
    const binding = workflow.resolve(intent);
    const entry = this.scopes.entry(scope);
    if (entry.binding.tenantId !== binding.tenantId || entry.binding.actorId !== binding.actorId)
      throw new DatabaseUnavailableError();
    const digest = workflow.sessionDigest(intent);
    if (!/^[0-9a-f]{64}$/.test(digest)) throw new DatabaseUnavailableError();
    await entry.checkout.client.query(
      "SELECT set_config('messagebox.session_action','terminate',true),set_config('messagebox.session_write_sha256',$1,true)",
      [digest],
    );
    await workflow.revalidate(scope, intent);
  }
}
export class PostgresLocalSessionTermination extends LocalSessionTerminationPort {
  private readonly runner: PostgresTransactionRunner;
  constructor(
    pool: DatabasePool,
    scopes: ScopeRegistry,
    private readonly registry: PinnedLocalSessionTermination,
  ) {
    super();
    const admission = new TenantAdmissionRegistry();
    admission.registerIdentityVerifier(new TerminationVerifier(registry, scopes));
    this.runner = new PostgresTransactionRunner(pool, scopes, admission);
  }
  async terminate(intent: unknown, signal?: AbortSignal): Promise<void> {
    const workflow = this.registry.require();
    const binding = workflow.resolve(intent);
    await this.runner.run(
      {
        admission: intent,
        operationId: randomUUID(),
        locks: [
          {
            rank: 10,
            namespace: 'tenant-authority',
            tenantId: binding.tenantId,
            resourceId: binding.tenantId,
            mode: 'exclusive',
          },
        ],
        ...(signal ? { signal } : {}),
      },
      (scope) => workflow.terminate(scope, intent),
    );
  }
}
