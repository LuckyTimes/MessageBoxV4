import { randomUUID } from 'node:crypto';
import {
  LocalSessionActivationPort,
  LocalSessionActivationRegistration,
  LocalSessionActivationWorkflow,
} from './local-session-activation.js';
import { DatabaseUnavailableError } from './transaction-runner.js';
import { PostgresTransactionRunner } from './transaction-runner.adapter.js';
import { IdentityTenantAdmissionVerifier, TenantAdmissionRegistry } from './tenant-admission.js';
import { DatabasePool, ScopeRegistry } from './transaction.js';
import type { TransactionScope, TrustedTenantBinding } from './transaction-scope.js';

export class PinnedLocalSessionActivation extends LocalSessionActivationRegistration {
  private workflow: LocalSessionActivationWorkflow | undefined;
  registerLocalSessionActivation(workflow: LocalSessionActivationWorkflow): void {
    if (this.workflow && this.workflow !== workflow) throw new DatabaseUnavailableError();
    this.workflow = workflow;
  }
  require(): LocalSessionActivationWorkflow {
    if (!this.workflow) throw new DatabaseUnavailableError();
    return this.workflow;
  }
}
class ActivationVerifier extends IdentityTenantAdmissionVerifier {
  constructor(
    private readonly registry: PinnedLocalSessionActivation,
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
    const digest = workflow.bootstrapDigest(intent);
    const session = workflow.sessionDigest(intent);
    const predecessor = workflow.predecessorDigest(intent);
    if (
      ![digest, session].every((value) => /^[0-9a-f]{64}$/.test(value)) ||
      (predecessor !== null && !/^[0-9a-f]{64}$/.test(predecessor))
    )
      throw new DatabaseUnavailableError();
    await entry.checkout.client.query(
      "SELECT set_config('messagebox.bootstrap_sha256',$1,true),set_config('messagebox.session_action','activate',true),set_config('messagebox.session_write_sha256',$2,true),set_config('messagebox.session_predecessor_sha256',$3,true)",
      [digest, session, predecessor ?? ''],
    );
    await workflow.revalidate(scope, intent);
  }
}
export class PostgresLocalSessionActivation extends LocalSessionActivationPort {
  private readonly runner: PostgresTransactionRunner;
  constructor(
    pool: DatabasePool,
    scopes: ScopeRegistry,
    private readonly registry: PinnedLocalSessionActivation,
  ) {
    super();
    const admission = new TenantAdmissionRegistry();
    admission.registerIdentityVerifier(new ActivationVerifier(registry, scopes));
    this.runner = new PostgresTransactionRunner(pool, scopes, admission);
  }
  async activate(intent: unknown, signal?: AbortSignal): Promise<void> {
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
      (scope) => workflow.activate(scope, intent),
    );
  }
}
