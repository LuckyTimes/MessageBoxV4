import type { TransactionScope, TrustedTenantBinding } from './transaction-scope.js';

/** Implemented only by the Identity workflow owning private termination intents. */
export abstract class LocalSessionTerminationWorkflow {
  abstract resolve(intent: unknown): TrustedTenantBinding;
  abstract sessionDigest(intent: unknown): string;
  abstract revalidate(scope: TransactionScope, intent: unknown): Promise<void>;
  abstract terminate(scope: TransactionScope, intent: unknown): Promise<void>;
}
export abstract class LocalSessionTerminationRegistration {
  abstract registerLocalSessionTermination(workflow: LocalSessionTerminationWorkflow): void;
}
export abstract class LocalSessionTerminationPort {
  abstract terminate(intent: unknown, signal?: AbortSignal): Promise<void>;
}
