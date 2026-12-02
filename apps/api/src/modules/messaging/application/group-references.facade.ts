import type { TransactionScope } from '#platform/database/transaction-scope';
import { DomainError } from '#shared/domain/domain-error';
export class GroupReferenceConflictError extends DomainError {
  readonly code = 'ASSIGNMENT_CONFLICT';
  readonly kind = 'conflict';
  constructor() {
    super('Group configuration cannot be removed.');
  }
}
/** Component of the trusted deletion workflow, not standalone delete authority.
 * Checks every retained Messaging reference in the same opaque tenant-X transaction.
 * Unknown rows or dependency errors never establish absence.
 */
export abstract class GroupReferencesFacade {
  abstract assertUnreferenced(
    scope: TransactionScope,
    input: Readonly<{ groupId: string }>,
  ): Promise<void>;
}
