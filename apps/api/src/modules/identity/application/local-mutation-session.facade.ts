import type { TransactionScope, TrustedTenantBinding } from '#platform/database/transaction-scope';
import type { LocalMutationHeaders } from './local-auth.js';

export abstract class LocalMutationSessionFacade {
  abstract prepare(headers: LocalMutationHeaders, signal?: AbortSignal): Promise<object>;
  abstract resolve(intent: unknown): TrustedTenantBinding;
  abstract proof(intent: unknown): object;
  abstract revalidate(scope: TransactionScope, intent: unknown): Promise<void>;
  abstract finish(intent: unknown): void;
}

export type LocalReadMutationPreparation =
  Readonly<{ kind: 'prepared'; intent: object }> | Readonly<{ kind: 'read_session_unavailable' }>;

/** Session preparation for the local cookie POST /api/v1/subjects/:id/read. */
export abstract class LocalReadMutationSessionFacade extends LocalMutationSessionFacade {
  abstract prepareRead(
    headers: LocalMutationHeaders,
    signal?: AbortSignal,
  ): Promise<LocalReadMutationPreparation>;
}
