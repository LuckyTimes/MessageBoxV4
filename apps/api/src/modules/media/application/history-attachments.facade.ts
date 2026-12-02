import type { TransactionScope } from '#platform/database/transaction-scope';
import type { AttachmentKind } from '../domain/attachment-descriptors.js';

export interface HistoryAttachmentBinding {
  readonly tenantId: string;
  readonly subjectId: string;
  readonly messageId: string;
  readonly conversationId: string;
  readonly accountId: string;
  readonly dialogGeneration: number;
}
export interface HistoryAttachmentRequest {
  readonly message: HistoryAttachmentBinding;
  readonly attachmentIds: readonly string[];
}
export interface HistoricalAttachmentRequest {
  readonly message: Omit<HistoryAttachmentBinding, 'dialogGeneration'>;
  readonly attachmentIds: readonly string[];
  // A null historySubjectId selects the strict current-generation check for marked legacy rows.
  readonly binding: Readonly<{ historySubjectId: string | null; dialogGeneration: number }> | null;
}
export interface HistoryAttachmentResult {
  readonly messageId: string;
  readonly attachments: readonly Readonly<{ id: string; kind: AttachmentKind }>[];
}
/** Owning descriptor read for already authorized actual Messaging rows; no bytes grant. */
export abstract class HistoryAttachmentsFacade {
  abstract read(
    scope: TransactionScope,
    requests: readonly HistoryAttachmentRequest[],
  ): Promise<readonly HistoryAttachmentResult[]>;
  abstract readHistorical(
    scope: TransactionScope,
    requests: readonly HistoricalAttachmentRequest[],
  ): Promise<readonly HistoryAttachmentResult[]>;
}
