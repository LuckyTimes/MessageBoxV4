import type { TransactionScope } from '#platform/database/transaction-scope';
import type { AttachmentKind } from '../domain/attachment-descriptors.js';
export interface RecordedAttachmentMessage {
  readonly tenantId: string;
  readonly subjectId: string;
  readonly messageId: string;
  readonly conversationId: string;
  readonly accountId: string;
  readonly dialogGeneration: number;
}
export interface AttachmentBindingRelocation {
  readonly sourceSubjectId: string;
  readonly targetSubjectId: string;
  readonly conversationId: string;
  readonly accountId: string;
  readonly sourceGeneration: number;
  readonly targetGeneration: number;
}
export interface StageAttachmentReferences {
  readonly message: RecordedAttachmentMessage;
  readonly kinds: readonly AttachmentKind[];
}
/** Internal participants of trusted Messaging composition, never user/dispatch authority.
 * Messaging loads the real locked message binding before stage. No browser endpoint
 * may accept these bindings or treat a staging receipt as permission to attach/send.
 */
export abstract class AttachmentReferenceFacade {
  /** Trusted Messaging bind participant under both current subject fences, never browser authority. */
  abstract relocateBinding(
    scope: TransactionScope,
    input: AttachmentBindingRelocation,
  ): Promise<void>;
  abstract stage(scope: TransactionScope, input: StageAttachmentReferences): Promise<object>;
  abstract consume(
    scope: TransactionScope,
    receipt: unknown,
    message: RecordedAttachmentMessage,
  ): Promise<readonly string[]>;
}
