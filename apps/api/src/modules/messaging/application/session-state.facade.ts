import type { TransactionScope } from '#platform/database/transaction-scope';
import { DomainError } from '#shared/domain/domain-error';

export type SessionResponsibility =
  | Readonly<{ state: 'none' }>
  | Readonly<{
      state: 'active';
      session_id: string;
      owner_user_id: string;
      group_id: string;
    }>
  | null;
export interface SessionState {
  readonly subject_id: string;
  readonly subject_version: number;
  readonly assignment_version: number;
  readonly dialog_generation: number;
  readonly current_group_id: string | null;
  readonly claim_group_ids: readonly string[];
  readonly responsibility: SessionResponsibility;
}
export class SessionResourceUnavailableError extends DomainError {
  readonly code = 'RESOURCE_UNAVAILABLE';
  readonly kind = 'not_found';
  constructor() {
    super('Resource unavailable.');
  }
}
/** Finite current read projection. It never grants mutation, send or history authority. */
export abstract class SessionStateReader {
  abstract find(
    scope: TransactionScope,
    plan: unknown,
    subjectId: string,
  ): Promise<SessionState | null>;
  abstract findInContext(
    scope: TransactionScope,
    context: unknown,
    subjectId: string,
  ): Promise<SessionState | null>;
  abstract findCurrent(
    scope: TransactionScope,
    proof: unknown,
    subjectId: string,
  ): Promise<SessionState | null>;
}
