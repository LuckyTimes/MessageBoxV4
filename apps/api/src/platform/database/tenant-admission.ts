import {
  NativeAccountServiceAdmission,
  runtimeControllerLocks,
  type RuntimeControllerVerifier,
} from './native-account-service.js';
import { normalizeLocks, type EncodedLock } from './advisory-lock.adapter.js';
import {
  DatabaseUnavailableError,
  TransactionBusyError,
  type TransactionRequest,
} from './transaction-runner.js';
import type { TransactionScope, TrustedTenantBinding } from './transaction-scope.js';

export abstract class IdentityTenantAdmissionVerifier {
  abstract resolve(proof: unknown): TrustedTenantBinding;
  abstract revalidate(scope: TransactionScope, proof: unknown): Promise<void>;
}

export abstract class ProviderReceiptAdmissionVerifier {
  abstract owns(proof: unknown): boolean;
  abstract resolve(proof: unknown): TrustedTenantBinding;
  abstract revalidate(scope: TransactionScope, proof: unknown): Promise<void>;
}

export abstract class IntegrationAdmissionVerifier extends ProviderReceiptAdmissionVerifier {}

export abstract class OriginalSessionAdmissionVerifier {
  abstract owns(proof: unknown): boolean;
  abstract resolve(proof: unknown): TrustedTenantBinding;
  abstract revalidate(scope: TransactionScope, proof: unknown): Promise<void>;
}

function privacyLock(
  lock: TransactionRequest['locks'][number],
  tenantId: string,
  mode: 'shared' | 'exclusive',
) {
  return (
    lock.rank === 10 &&
    lock.namespace === 'tenant-authority' &&
    lock.resourceId === tenantId &&
    lock.tenantId === tenantId &&
    lock.mode === mode
  );
}

/** Registered once by the owning identity module after dependency construction. */
export class TenantAdmissionRegistry {
  constructor(private readonly nativeAccounts?: NativeAccountServiceAdmission) {}

  private controllers?: RuntimeControllerVerifier;
  registerRuntimeController(verifier: RuntimeControllerVerifier): void {
    if (this.controllers) throw new DatabaseUnavailableError();
    this.controllers = verifier;
  }

  private privacyRegistered = false;
  private readonly privacyProofs = new WeakMap<object, TrustedTenantBinding>();

  /** Trusted worker composition fixes its partitions at startup. No client or session proof is accepted. */
  registerRealtimePrivacyWorker(tenants: readonly string[]): (tenantId: string) => object {
    if (this.privacyRegistered || !tenants.length || tenants.some((id) => !uuid.test(id)))
      throw new DatabaseUnavailableError();
    const partitions = new Map<string, object>();
    for (const tenantId of tenants) {
      const proof = Object.freeze({});
      partitions.set(tenantId, proof);
      this.privacyProofs.set(
        proof,
        Object.freeze({ tenantId, actorId: 'realtime-privacy-worker' }),
      );
    }
    this.privacyRegistered = true;
    return (tenantId) => {
      const proof = partitions.get(tenantId);
      if (!proof) throw new DatabaseUnavailableError();
      return proof;
    };
  }

  private privacyBinding(proof: unknown) {
    return typeof proof === 'object' && proof !== null ? this.privacyProofs.get(proof) : undefined;
  }

  private requireControllerPlan(
    proof: unknown,
    plan: Pick<TransactionRequest, 'operationId' | 'locks'>,
  ): boolean {
    const controller = this.controllers?.binding(proof);
    if (controller) {
      const expected = runtimeControllerLocks(controller);
      if (
        plan.operationId !== controller.operationId ||
        plan.locks.length !== expected.length ||
        !expected.every((required, index) => {
          const actual = plan.locks[index];
          return (
            actual?.rank === required.rank &&
            actual.namespace === required.namespace &&
            actual.resourceId === required.resourceId &&
            actual.tenantId === required.tenantId &&
            actual.mode === required.mode
          );
        })
      )
        throw new DatabaseUnavailableError();
      return true;
    }
    if (plan.operationId === 'native-runtime:open' || plan.operationId === 'native-runtime:require')
      throw new DatabaseUnavailableError();
    return false;
  }

  requirePermittedPlan(
    proof: unknown,
    plan: Pick<TransactionRequest, 'operationId' | 'locks'>,
  ): void {
    if (this.requireControllerPlan(proof, plan)) return;
    const binding = this.privacyBinding(proof);
    const mode =
      plan.operationId === 'realtime:privacy:scan'
        ? 'shared'
        : plan.operationId === 'realtime:privacy:settle'
          ? 'exclusive'
          : undefined;
    if (!binding) {
      if (mode) throw new DatabaseUnavailableError();
      return;
    }
    const [lock] = plan.locks;
    if (!mode || plan.locks.length !== 1 || !lock || !privacyLock(lock, binding.tenantId, mode))
      throw new DatabaseUnavailableError();
  }

  private verifier: IdentityTenantAdmissionVerifier | undefined;
  private originalSessions: OriginalSessionAdmissionVerifier | undefined;
  private integration: IntegrationAdmissionVerifier | undefined;
  private providerReceipts: ProviderReceiptAdmissionVerifier | undefined;

  registerIdentityVerifier(verifier: IdentityTenantAdmissionVerifier): void {
    if (this.verifier && this.verifier !== verifier) throw new DatabaseUnavailableError();
    this.verifier = verifier;
  }

  registerOriginalSessionVerifier(verifier: OriginalSessionAdmissionVerifier): void {
    if (this.originalSessions && this.originalSessions !== verifier)
      throw new DatabaseUnavailableError();
    this.originalSessions = verifier;
  }

  registerProviderReceiptVerifier(verifier: ProviderReceiptAdmissionVerifier): void {
    if (this.providerReceipts && this.providerReceipts !== verifier)
      throw new DatabaseUnavailableError();
    this.providerReceipts = verifier;
  }

  registerIntegrationVerifier(verifier: IntegrationAdmissionVerifier): void {
    if (this.integration && this.integration !== verifier) throw new DatabaseUnavailableError();
    this.integration = verifier;
  }

  lockLimit(proof: unknown): 128 | 256 {
    return this.nativeAccounts?.owns(proof) ? 256 : 128;
  }
  resolve(proof: unknown): TrustedTenantBinding {
    const privacy = this.privacyBinding(proof);
    if (privacy) return privacy;
    const controller = this.controllers?.binding(proof);
    if (controller)
      return Object.freeze({ tenantId: controller.tenantId, actorId: controller.actorId });
    if (this.nativeAccounts?.admits(proof)) return this.nativeAccounts.admissionBinding(proof);
    return Object.freeze({ ...this.sessionVerifier(proof).resolve(proof) });
  }

  async revalidate(scope: TransactionScope, proof: unknown): Promise<void> {
    const privacy = this.privacyBinding(proof);
    this.requirePermittedPlan(proof, scope);
    const controllers = this.controllers;
    const controller = controllers?.binding(proof);
    if (controllers && controller) {
      if (scope.tenantId !== controller.tenantId) throw new DatabaseUnavailableError();
      await controllers.revalidate(proof);
      return;
    }
    if (privacy) {
      if (scope.tenantId !== privacy.tenantId) throw new DatabaseUnavailableError();
      return;
    }
    if (this.nativeAccounts?.admits(proof)) {
      await this.nativeAccounts.revalidateAdmission(scope, proof);
      return;
    }
    await this.sessionVerifier(proof).revalidate(scope, proof);
  }
  private sessionVerifier(proof: unknown): IdentityTenantAdmissionVerifier {
    if (this.integration?.owns(proof)) return this.integration;
    if (this.providerReceipts?.owns(proof)) return this.providerReceipts;
    if (this.originalSessions?.owns(proof)) return this.originalSessions;
    if (!this.verifier) throw new DatabaseUnavailableError();
    return this.verifier;
  }
}

export type AdmittedRequest = TransactionRequest & Readonly<{ binding: TrustedTenantBinding }>;

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function admitTransactionRequest(
  input: TransactionRequest,
  admission: TenantAdmissionRegistry,
): AdmittedRequest {
  admission.requirePermittedPlan(input.admission, input);
  const request = { ...input, binding: admission.resolve(input.admission) };
  if (!uuid.test(request.binding.tenantId) || !request.binding.actorId || !request.operationId)
    throw new DatabaseUnavailableError();
  if (
    request.timeoutMs !== undefined &&
    (!Number.isFinite(request.timeoutMs) || request.timeoutMs <= 0)
  )
    throw new TransactionBusyError();
  const locks = Object.freeze(request.locks.map((key) => Object.freeze({ ...key })));
  normalizeLocks(locks, request.binding.tenantId, admission.lockLimit(input.admission));
  return Object.freeze({ ...request, binding: Object.freeze({ ...request.binding }), locks });
}

export function normalizeAdmittedLocks(
  request: AdmittedRequest,
  admission: TenantAdmissionRegistry,
): readonly EncodedLock[] {
  return normalizeLocks(
    request.locks,
    request.binding.tenantId,
    admission.lockLimit(request.admission),
  );
}
