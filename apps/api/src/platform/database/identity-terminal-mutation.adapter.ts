import { randomUUID } from 'node:crypto';
import { Logger } from '@nestjs/common';
import {
  IdentityTerminalMutationPort,
  IdentityTerminalMutationRegistration,
  IdentityTerminalMutationWorkflow,
} from './identity-terminal-mutation.js';
import { DatabaseUnavailableError } from './transaction-runner.js';
import { PostgresTransactionRunner } from './transaction-runner.adapter.js';
import { IdentityTenantAdmissionVerifier, TenantAdmissionRegistry } from './tenant-admission.js';
import { DatabasePool, ScopeRegistry } from './transaction.js';
import type { TransactionScope, TrustedTenantBinding } from './transaction-scope.js';

export class PinnedIdentityTerminalMutation extends IdentityTerminalMutationRegistration {
  private workflow: IdentityTerminalMutationWorkflow | undefined;
  registerIdentityTerminalMutation(workflow: IdentityTerminalMutationWorkflow): void {
    if (this.workflow && this.workflow !== workflow) throw new DatabaseUnavailableError();
    this.workflow = workflow;
  }
  require(): IdentityTerminalMutationWorkflow {
    if (!this.workflow) throw new DatabaseUnavailableError();
    return this.workflow;
  }
}
type Invocation = Readonly<{
  workflow: IdentityTerminalMutationWorkflow;
  binding: TrustedTenantBinding;
  digest: string;
}> & { scope?: TransactionScope };

class TerminalVerifier extends IdentityTenantAdmissionVerifier {
  private readonly active = new WeakMap<object, Invocation>();
  constructor(private readonly scopes: ScopeRegistry) {
    super();
  }
  prepare(intent: object, workflow: IdentityTerminalMutationWorkflow): TrustedTenantBinding {
    const binding = Object.freeze({ ...workflow.resolve(intent) });
    const digest = workflow.sessionDigest(intent);
    if (typeof digest !== 'string' || !/^[0-9a-f]{64}$/.test(digest))
      throw new DatabaseUnavailableError();
    this.active.set(intent, { workflow, binding, digest });
    return binding;
  }
  close(intent: object): void {
    this.active.delete(intent);
  }
  private invocation(intent: unknown): Invocation {
    const current =
      typeof intent === 'object' && intent !== null ? this.active.get(intent) : undefined;
    if (!current) throw new DatabaseUnavailableError();
    const binding = current.workflow.resolve(intent);
    if (
      binding.tenantId !== current.binding.tenantId ||
      binding.actorId !== current.binding.actorId ||
      current.workflow.sessionDigest(intent) !== current.digest
    )
      throw new DatabaseUnavailableError();
    return current;
  }
  resolve(intent: unknown): TrustedTenantBinding {
    return this.invocation(intent).binding;
  }
  private verifyScope(scope: TransactionScope, current: Invocation): void {
    const entry = this.scopes.entry(scope);
    const fence = scope.locks.some(
      (lock) =>
        lock.rank === 10 &&
        lock.namespace === 'tenant-authority' &&
        lock.tenantId === current.binding.tenantId &&
        lock.resourceId === current.binding.tenantId &&
        lock.mode === 'exclusive',
    );
    if (
      entry.childActive ||
      !fence ||
      entry.binding.tenantId !== current.binding.tenantId ||
      entry.binding.actorId !== current.binding.actorId ||
      (current.scope !== undefined && current.scope !== scope)
    )
      throw new DatabaseUnavailableError();
    current.scope = scope;
  }
  async revalidate(scope: TransactionScope, intent: unknown): Promise<void> {
    const current = this.invocation(intent);
    this.verifyScope(scope, current);
    await this.scopes
      .entry(scope)
      .checkout.client.query(
        "SELECT set_config('messagebox.session_action','terminate',true),set_config('messagebox.session_write_sha256',$1,true)",
        [current.digest],
      );
    this.verifyScope(scope, current);
    await current.workflow.revalidate(scope, intent);
    this.invocation(intent);
    this.verifyScope(scope, current);
  }
}
export class PostgresIdentityTerminalMutation extends IdentityTerminalMutationPort {
  private readonly claimed = new WeakSet<object>();
  private readonly verifier: TerminalVerifier;
  private readonly runner: PostgresTransactionRunner;
  private readonly logger = new Logger(PostgresIdentityTerminalMutation.name);
  constructor(
    pool: DatabasePool,
    scopes: ScopeRegistry,
    private readonly registry: PinnedIdentityTerminalMutation,
  ) {
    super();
    this.verifier = new TerminalVerifier(scopes);
    const admission = new TenantAdmissionRegistry();
    admission.registerIdentityVerifier(this.verifier);
    this.runner = new PostgresTransactionRunner(pool, scopes, admission);
  }
  async execute(intent: unknown, signal?: AbortSignal): Promise<void> {
    if (typeof intent !== 'object' || intent === null || this.claimed.has(intent))
      throw new DatabaseUnavailableError();
    this.claimed.add(intent);
    let workflow: IdentityTerminalMutationWorkflow | undefined;
    try {
      workflow = this.registry.require();
      const owner = workflow;
      const binding = this.verifier.prepare(intent, owner);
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
        (scope) => owner.execute(scope, intent),
      );
    } finally {
      this.verifier.close(intent);
      if (workflow) this.finish(workflow, intent);
    }
  }
  private finish(workflow: IdentityTerminalMutationWorkflow, intent: object): void {
    try {
      workflow.finish(intent);
    } catch {
      try {
        this.logger.error('Identity terminal cleanup contract violated');
      } catch {
        // A failed diagnostic must not change the transaction outcome.
        return;
      }
    }
  }
}
