import type { TransactionScope } from '#platform/database/transaction-scope';
import type {
  SessionSubjectSnapshot,
  ResponsibilitySnapshot,
  SessionTransition,
} from '../domain/dialog-sessions.js';
import { DialogCommandRepository } from './dialog-command.repository.js';

export interface LoadedSessionResource {
  readonly subject: SessionSubjectSnapshot;
  readonly active: ResponsibilitySnapshot | null;
  readonly proof: object;
}
export interface SessionPersistenceChange {
  readonly before: SessionSubjectSnapshot;
  readonly transition: SessionTransition;
  readonly intentId: string;
  readonly reason: 'start' | 'takeover' | 'close' | 'transfer';
}
export abstract class DialogSessionRepository extends DialogCommandRepository {
  abstract load(scope: TransactionScope, subjectId: string): Promise<LoadedSessionResource | null>;
  abstract loadBindingTargets(
    scope: TransactionScope,
    subjectIds: readonly string[],
  ): Promise<readonly LoadedSessionResource[]>;
  abstract loadTransferState(
    scope: TransactionScope,
    context: object,
    subjectId: string,
  ): Promise<LoadedSessionResource | null>;
  abstract apply(scope: TransactionScope, change: SessionPersistenceChange): Promise<void>;
}
