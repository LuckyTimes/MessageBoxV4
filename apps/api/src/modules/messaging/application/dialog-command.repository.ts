import type { TransactionScope } from '#platform/database/transaction-scope';
import type { DialogCommandIdentity, DialogCommandOutcome } from '../domain/dialog-command.js';

/** Caller owns rank10 authority, subject30 and command50 locks and fresh authorization. */
export abstract class DialogCommandRepository {
  abstract find(
    scope: TransactionScope,
    identity: DialogCommandIdentity,
  ): Promise<DialogCommandOutcome | null>;
  /** Insert is in the session/intent transaction; this method alone does not mean committed. */
  abstract insert(scope: TransactionScope, outcome: DialogCommandOutcome): Promise<void>;
}
