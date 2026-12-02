import type { ProviderAuthStateResponse } from '@app/contracts';
import { projectAuthPhase, type ProviderAuthState } from '../domain/provider-auth.js';

export function projectProviderAuth(state: ProviderAuthState): ProviderAuthStateResponse {
  return {
    accountId: state.accountId,
    attemptId: state.attemptGeneration === 0 ? null : state.attemptId,
    generation: state.attemptGeneration,
    revision: state.stateRevision,
    phase: projectAuthPhase(state, Date.now()),
    expiresAt: state.expiresAt,
    firstConnectedAt: state.firstConnectedAt,
    credentialsConfigured: state.credentialsConfigured,
    error: state.safeError,
  };
}
