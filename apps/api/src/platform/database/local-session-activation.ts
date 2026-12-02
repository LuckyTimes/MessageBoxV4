import type { TransactionScope, TrustedTenantBinding } from './transaction-scope.js';

/** Implemented only by the Identity workflow owning private activation intents. */
export abstract class LocalSessionActivationWorkflow {
  abstract resolve(intent: unknown): TrustedTenantBinding;
  abstract bootstrapDigest(intent: unknown): string;
  abstract sessionDigest(intent: unknown): string;
  abstract predecessorDigest(intent: unknown): string | null;
  abstract revalidate(scope: TransactionScope, intent: unknown): Promise<void>;
  abstract activate(scope: TransactionScope, intent: unknown): Promise<void>;
}
export abstract class LocalSessionActivationRegistration {
  abstract registerLocalSessionActivation(workflow: LocalSessionActivationWorkflow): void;
}
export abstract class LocalSessionActivationPort {
  abstract activate(intent: unknown, signal?: AbortSignal): Promise<void>;
}
