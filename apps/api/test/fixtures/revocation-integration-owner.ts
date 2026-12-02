import type { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type { IntegrationRevocationProducer, IntegrationRevocationState } from '#modules/access';
import { AccessContextUnavailableError } from '../../src/modules/access/application/access-policy.js';
import { RevocationDeniedError } from '../../src/modules/access/domain/revocation.js';

/** Controlled contract source only; NOT an integration authentication implementation. */
export class ControlledRevocationOwner implements IntegrationRevocationProducer {
  private readonly contexts = new WeakMap<object, IntegrationRevocationState>();
  unavailable = false;
  afterRead: (() => void) | undefined;
  constructor(private readonly runner: TransactionRunner) {}
  issue(state: IntegrationRevocationState): object {
    const context = Object.freeze({});
    this.contexts.set(context, Object.freeze({ ...state }));
    return context;
  }
  state(context: object): IntegrationRevocationState {
    const state = this.contexts.get(context);
    if (!state) throw new RevocationDeniedError();
    return state;
  }
  replace(context: object, patch: Partial<IntegrationRevocationState>): void {
    this.contexts.set(context, Object.freeze({ ...this.state(context), ...patch }));
  }
  revoke(context: object): void {
    this.contexts.delete(context);
  }
  requireCurrent(scope: TransactionScope, context: unknown): Promise<IntegrationRevocationState> {
    const binding = this.runner.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'shared',
    });
    if (this.unavailable) throw new AccessContextUnavailableError();
    if (typeof context !== 'object' || context === null) throw new RevocationDeniedError();
    const state = this.state(context);
    if (state.tenantId !== binding.tenantId || state.actorUserId !== binding.actorId)
      throw new RevocationDeniedError();
    const hook = this.afterRead;
    this.afterRead = undefined;
    hook?.();
    return Promise.resolve(state);
  }
}
export function barrier(): Readonly<{ ready: Promise<void>; release: () => void }> {
  let release: () => void = () => {
    throw new Error('Barrier uninitialized');
  };
  const ready = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { ready, release };
}
