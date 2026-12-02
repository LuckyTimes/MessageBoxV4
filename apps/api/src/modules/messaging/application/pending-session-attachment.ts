import type { TransactionScope } from '#platform/database/transaction-scope';
import type { SessionTransition } from '../domain/dialog-sessions.js';

/** Owning pending writes after the opened responsibility exists, before resource remint. */
export abstract class PendingSessionAttachment {
  abstract attach(scope: TransactionScope, transition: SessionTransition): Promise<void>;
}
