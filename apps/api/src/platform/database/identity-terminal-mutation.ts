import type { TransactionScope, TrustedTenantBinding } from './transaction-scope.js';

export abstract class IdentityTerminalMutationWorkflow {
  abstract resolve(intent: unknown): TrustedTenantBinding;
  abstract sessionDigest(intent: unknown): string;
  abstract revalidate(scope: TransactionScope, intent: unknown): Promise<void>;
  abstract execute(scope: TransactionScope, intent: unknown): Promise<void>;
  abstract finish(intent: unknown): void;
}
export abstract class IdentityTerminalMutationRegistration {
  abstract registerIdentityTerminalMutation(workflow: IdentityTerminalMutationWorkflow): void;
}
export abstract class IdentityTerminalMutationPort {
  abstract execute(intent: unknown, signal?: AbortSignal): Promise<void>;
}
