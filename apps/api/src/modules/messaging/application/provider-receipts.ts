import type { TransactionScope } from '#platform/database/transaction-scope';
import type { ProviderReadBoundary } from '../domain/provider-receipts.js';

export type ProviderReadObservation = Readonly<{ advanced: boolean }>;
/** Only the Connections-issued cryptographic proof grants admission, never a caller's facts. */
export abstract class ProviderReceiptsFacade {
  abstract metadata(scope: TransactionScope, proof: unknown): Promise<ProviderReadBoundary>;
  abstract observe(scope: TransactionScope, proof: unknown): Promise<ProviderReadObservation>;
}
