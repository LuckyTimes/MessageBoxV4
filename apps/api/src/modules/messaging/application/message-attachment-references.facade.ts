import type { TransactionScope } from '#platform/database/transaction-scope';
import type { AttachmentKind } from '#modules/media';
export interface RecordMessageAttachmentReferences {
  readonly subjectId: string;
  readonly messageId: string;
  readonly kinds: readonly AttachmentKind[];
}
export interface RecordedMessageAttachmentReferences {
  readonly messageId: string;
  readonly attachmentIds: readonly string[];
}
/** Trusted owner persistence composition, not user/ingress/send authorization.
 * Calling workflow must authorize its operation before this participant runs.
 * Actual locked message facts precede Media staging; any failure aborts the scope.
 */
export abstract class MessageAttachmentReferencesFacade {
  abstract record(
    scope: TransactionScope,
    input: RecordMessageAttachmentReferences,
  ): Promise<RecordedMessageAttachmentReferences>;
}
