import { randomUUID } from 'node:crypto';
import { DatabaseUnavailableError, TransactionRunner } from './transaction-runner.js';
import type { LockPlan, TransactionScope, TrustedTenantBinding } from './transaction-scope.js';
import { ScopeRegistry } from './transaction.js';

export type RuntimeControllerOperation = 'native-runtime:open' | 'native-runtime:require';
export type RuntimeControllerBinding = TrustedTenantBinding &
  Readonly<{
    accountId: string;
    operationId: RuntimeControllerOperation;
  }>;
export interface RuntimeControllerVerifier {
  binding(proof: unknown): RuntimeControllerBinding | undefined;
  revalidate(proof: unknown): Promise<void>;
}
export function runtimeControllerLocks(binding: RuntimeControllerBinding): LockPlan {
  const { tenantId, accountId } = binding;
  return [
    { rank: 10, namespace: 'tenant-authority', tenantId, resourceId: tenantId, mode: 'exclusive' },
    {
      rank: 20,
      namespace: 'connections-account',
      tenantId,
      resourceId: accountId,
      mode: 'exclusive',
    },
  ];
}

export type NativeAccountServicePrincipal = Readonly<{
  kind: 'native_account_service';
  purpose: 'native_account_inbound';
  principalId: string;
  sourceId: string;
  runtimeEpoch: string;
  expiresAt: string;
  workspaceRevision: number;
  origin: Readonly<{
    tenantId: string;
    accountId: string;
    provider: 'telegram' | 'whatsapp' | 'max';
    connectorId: string;
    companyId: string;
    nativeAccountId: string;
    profile: string;
    nativeIdentityFingerprint: string;
    accountGeneration: number;
    configVersion: number;
    resourceRevision: number;
    effectiveCutoff: string;
  }>;
}>;
export interface NativeAccountServiceVerifier {
  owns(proof: unknown): boolean;
  resolve(proof: unknown): NativeAccountServicePrincipal;
  revalidate(scope: TransactionScope, proof: unknown): Promise<NativeAccountServicePrincipal>;
}
/** Prepared only by a privately registered owning source; never a caller-supplied request. */
export interface NativeAccountBootstrapAttempt {
  readonly tenantId: string;
  readonly accountId: string;
  revalidate(scope: TransactionScope): Promise<void>;
  issue(scope: TransactionScope): Promise<unknown>;
  revoke(proof: unknown): void;
}
export interface NativeAccountBootstrapAuthority {
  prepare(reference: object): NativeAccountBootstrapAttempt;
}
type BootstrapState = Readonly<{
  attempt: NativeAccountBootstrapAttempt;
  binding: TrustedTenantBinding;
}>;

/** Public verifier bridge for Access/tenant infrastructure; no Connections dependency. */
export class NativeAccountServiceAdmission {
  private sealed = false;
  private verifier: NativeAccountServiceVerifier | undefined;
  private readonly bootstraps = new WeakMap<object, BootstrapState>();
  private readonly authorities = new WeakSet<NativeAccountBootstrapAuthority>();

  constructor(private readonly scopes: ScopeRegistry) {}

  register(verifier: NativeAccountServiceVerifier): void {
    if (this.verifier && this.verifier !== verifier) throw new DatabaseUnavailableError();
    this.verifier = verifier;
  }
  owns(proof: unknown): boolean {
    return this.verifier?.owns(proof) === true;
  }
  resolve(proof: unknown): NativeAccountServicePrincipal {
    if (!this.verifier?.owns(proof)) throw new DatabaseUnavailableError();
    const principal = this.verifier.resolve(proof);
    if (
      !principal.principalId.startsWith('native-account-service:') ||
      Date.parse(principal.expiresAt) <= Date.now()
    )
      throw new DatabaseUnavailableError();
    return principal;
  }
  async revalidate(
    scope: TransactionScope,
    proof: unknown,
  ): Promise<NativeAccountServicePrincipal> {
    const principal = this.resolve(proof);
    this.requireScope(scope, this.binding(principal), principal.origin.accountId);
    if (!this.verifier) throw new DatabaseUnavailableError();
    const current = await this.verifier.revalidate(scope, proof);
    this.requireScope(scope, this.binding(principal), principal.origin.accountId);
    if (this.resolve(proof) !== principal || current !== principal)
      throw new DatabaseUnavailableError();
    return principal;
  }
  private binding(principal: NativeAccountServicePrincipal): TrustedTenantBinding {
    return Object.freeze({ tenantId: principal.origin.tenantId, actorId: principal.principalId });
  }
  private bootstrap(proof: unknown): BootstrapState | undefined {
    return typeof proof === 'object' && proof !== null ? this.bootstraps.get(proof) : undefined;
  }
  admits(proof: unknown): boolean {
    return this.bootstrap(proof) !== undefined || this.owns(proof);
  }
  admissionBinding(proof: unknown): TrustedTenantBinding {
    return this.bootstrap(proof)?.binding ?? this.binding(this.resolve(proof));
  }
  async revalidateAdmission(scope: TransactionScope, proof: unknown): Promise<void> {
    const state = this.bootstrap(proof);
    if (!state) {
      await this.revalidate(scope, proof);
      return;
    }
    this.requireScope(scope, state.binding, state.attempt.accountId);
    await state.attempt.revalidate(scope);
    this.requireScope(scope, state.binding, state.attempt.accountId);
    if (this.bootstrap(proof) !== state) throw new DatabaseUnavailableError();
  }
  /** Trusted composition only. The returned closure can issue proofs, never execute arbitrary work. */
  registerBootstrap(
    authority: NativeAccountBootstrapAuthority,
    runner: TransactionRunner,
  ): (reference: object) => Promise<unknown> {
    if (this.sealed || this.authorities.has(authority)) throw new DatabaseUnavailableError();
    this.authorities.add(authority);
    return (reference) => this.renew(authority.prepare(reference), runner);
  }
  private async renew(attempt: NativeAccountBootstrapAttempt, runner: TransactionRunner) {
    this.sealed = true;
    const binding = Object.freeze({
      tenantId: attempt.tenantId,
      actorId: 'native-account-bootstrap:' + randomUUID(),
    });
    const admission = Object.freeze({});
    let issued: unknown;
    const guardedAttempt = {
      ...attempt,
      revalidate: async (scope: TransactionScope): Promise<void> => {
        await attempt.revalidate(scope);
        if (issued !== undefined) this.resolve(issued);
      },
    };
    this.bootstraps.set(admission, Object.freeze({ attempt: guardedAttempt, binding }));
    try {
      return await runner.run(
        {
          admission,
          operationId: randomUUID(),
          locks: bootstrapLocks(binding.tenantId, attempt.accountId),
        },
        async (scope) => {
          issued = await attempt.issue(scope);
          const principal = this.resolve(issued);
          if (
            principal.origin.tenantId !== binding.tenantId ||
            principal.origin.accountId !== attempt.accountId
          )
            throw new DatabaseUnavailableError();
          return issued;
        },
      );
    } catch (error: unknown) {
      if (issued !== undefined) attempt.revoke(issued);
      throw error;
    } finally {
      this.bootstraps.delete(admission);
    }
  }
  private requireScope(scope: TransactionScope, binding: TrustedTenantBinding, accountId: string) {
    const entry = this.scopes.entry(scope);
    if (
      entry.childActive ||
      entry.binding.tenantId !== binding.tenantId ||
      entry.binding.actorId !== binding.actorId ||
      scope.tenantId !== binding.tenantId
    )
      throw new DatabaseUnavailableError();
    for (const [rank, namespace, resourceId] of [
      [10, 'tenant-authority', binding.tenantId],
      [20, 'connections-account', accountId],
    ] as const) {
      if (
        !scope.locks.some(
          (lock) =>
            lock.rank === rank &&
            lock.namespace === namespace &&
            lock.tenantId === binding.tenantId &&
            lock.resourceId === resourceId,
        )
      )
        throw new DatabaseUnavailableError();
    }
  }
}

function bootstrapLocks(tenantId: string, accountId: string): LockPlan {
  return [
    {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId,
      resourceId: tenantId,
      mode: 'shared',
    },
    {
      rank: 20,
      namespace: 'connections-account',
      tenantId,
      resourceId: accountId,
      mode: 'shared',
    },
  ];
}
