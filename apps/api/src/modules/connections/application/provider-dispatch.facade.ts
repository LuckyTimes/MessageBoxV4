import type { TransactionRequest } from '#platform/database/transaction-runner';
import type { SessionLockHandle, TransactionScope } from '#platform/database/transaction-scope';
import type {
  CommittedDispatch,
  DispatchResult,
  DispatchObservation,
  DispatchResultAuthorization,
  CheckedDispatchOutcome,
} from '../domain/provider-outbound.js';

/** Requires live-handle assertions and real durable lease/authority bounds, never a private deadline. */
export abstract class ProviderDispatchFacade {
  abstract dispatch(
    request: TransactionRequest,
    handle: SessionLockHandle,
    committed: CommittedDispatch,
    signal: AbortSignal,
  ): Promise<DispatchResult>;
  abstract consume(
    scope: TransactionScope,
    authorization: DispatchResultAuthorization,
    observation: DispatchObservation,
  ): Promise<CheckedDispatchOutcome>;
}
