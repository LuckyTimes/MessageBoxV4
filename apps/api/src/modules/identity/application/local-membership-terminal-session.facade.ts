import type { TransactionScope, TrustedTenantBinding } from '#platform/database/transaction-scope';
import type { LocalMutationHeaders } from './local-auth.js';

export abstract class LocalMembershipTerminalSessionFacade {
  abstract prepare(headers: LocalMutationHeaders, signal?: AbortSignal): Promise<object>;
  abstract resolve(intent: unknown): TrustedTenantBinding;
  abstract sessionDigest(intent: unknown): string;
  abstract revalidateBefore(scope: TransactionScope, intent: unknown): Promise<void>;
  abstract originalProof(scope: TransactionScope, intent: unknown): object;
  abstract applyPoststate(
    scope: TransactionScope,
    intent: unknown,
    receipt: unknown,
  ): Promise<void>;
  abstract revalidateAfter(
    scope: TransactionScope,
    intent: unknown,
    receipt: unknown,
  ): Promise<void>;
  abstract finish(intent: unknown): void;
}
