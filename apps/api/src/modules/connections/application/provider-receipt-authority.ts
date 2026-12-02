import type { MessageBoxPrivateProviderReadRequest } from '@app/contracts';
import { DomainError } from '#shared/domain/domain-error';
import type { TransactionScope, LockPlan } from '#platform/database/transaction-scope';

export interface ProviderReceiptRequest {
  readonly method: string;
  readonly path: string;
  readonly rawHeaders: readonly string[];
  readonly body: Uint8Array;
}
export type ProviderReceiptClaims = Readonly<MessageBoxPrivateProviderReadRequest>;
export interface ProviderReceiptPlan {
  readonly tenantId: string;
  readonly accountId: string;
  readonly operationId: string;
  readonly locks: LockPlan;
  readonly dbOnlyAttempts: 1;
}
export interface CheckedProviderReceipt {
  readonly purpose: 'scope' | 'receipt';
  readonly tenantId: string;
  readonly accountId: string;
  readonly nativeIdentityFingerprint: string;
  readonly claims: ProviderReceiptClaims;
}
/** Plain plans/results are never authority. Only this owner's opaque proof is admissible. */
export abstract class ProviderReceiptAuthority {
  abstract authenticate(request: ProviderReceiptRequest): object;
  abstract plan(proof: unknown): ProviderReceiptPlan;
  abstract revalidate(
    scope: TransactionScope,
    proof: unknown,
    purpose: 'scope' | 'receipt',
  ): Promise<CheckedProviderReceipt>;
}
export class ProviderReceiptAuthenticationError extends DomainError {
  readonly code = 'AUTHENTICATION_REQUIRED';
  readonly kind = 'unauthorized';
  constructor() {
    super('Provider receipt authentication required.');
  }
}
