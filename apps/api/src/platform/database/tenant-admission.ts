import { NativeAccountServiceAdmission } from './native-account-service.js';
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

/** Registered once by the owning identity module after dependency construction. */
export class TenantAdmissionRegistry {
  constructor(private readonly nativeAccounts?: NativeAccountServiceAdmission) {}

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
    if (this.nativeAccounts?.admits(proof)) return this.nativeAccounts.admissionBinding(proof);
    if (this.integration?.owns(proof)) return Object.freeze({ ...this.integration.resolve(proof) });
    if (this.providerReceipts?.owns(proof))
      return Object.freeze({ ...this.providerReceipts.resolve(proof) });
    if (this.originalSessions?.owns(proof))
      return Object.freeze({ ...this.originalSessions.resolve(proof) });
    if (!this.verifier) throw new DatabaseUnavailableError();
    return Object.freeze({ ...this.verifier.resolve(proof) });
  }

  async revalidate(scope: TransactionScope, proof: unknown): Promise<void> {
    if (this.nativeAccounts?.admits(proof)) {
      await this.nativeAccounts.revalidateAdmission(scope, proof);
      return;
    }
    if (this.integration?.owns(proof)) {
      await this.integration.revalidate(scope, proof);
      return;
    }
    if (this.providerReceipts?.owns(proof)) {
      await this.providerReceipts.revalidate(scope, proof);
      return;
    }
    if (this.originalSessions?.owns(proof)) {
      await this.originalSessions.revalidate(scope, proof);
      return;
    }
    if (!this.verifier) throw new DatabaseUnavailableError();
    await this.verifier.revalidate(scope, proof);
  }
}

export type AdmittedRequest = TransactionRequest & Readonly<{ binding: TrustedTenantBinding }>;

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function admitTransactionRequest(
  input: TransactionRequest,
  admission: TenantAdmissionRegistry,
): AdmittedRequest {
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
