import type { TransactionScope } from '#platform/database/transaction-scope';

import type { NativeStickerSource } from '#modules/media';

export interface MessageResourceTarget {
  readonly stickerAttachmentId?: string;
  readonly subjectId: string;
  readonly messageId: string | null;
  readonly expectedGeneration: number;
}
export interface OwningMessageReference {
  readonly sticker?: NativeStickerSource | null;
  readonly messageId: string;
  readonly conversationId: string;
  readonly accountId: string;
  readonly sessionId: string | null;
  readonly attachmentIds: readonly string[];
}
export interface CheckedMessageResourceReference {
  readonly tenantId: string;
  readonly actorUserId: string;
  readonly subjectId: string;
  readonly subjectVersion: number;
  readonly assignmentVersion: number;
  readonly dialogGeneration: number;
  readonly activeSessionId: string | null;
  readonly activeOwnerUserId: string | null;
  readonly sessionResource: object;
  readonly message: OwningMessageReference | null;
}
/**
 * Owning current/historical ACL evidence, not upload/attach/download authorization.
 * The workflow must apply its operation-specific Access/integration policy before
 * disclosing facts or invoking effects. References never survive their transaction.
 * Plan T10S, all subject account T20S, subject T30X and exact message T40S upfront.
 */
export abstract class MessageResourceReferencesFacade {
  abstract load(
    scope: TransactionScope,
    readPlan: unknown,
    target: MessageResourceTarget,
  ): Promise<object>;
  abstract revalidate(
    scope: TransactionScope,
    reference: unknown,
  ): Promise<CheckedMessageResourceReference>;
}
