import { AttachmentUnavailableError } from '../domain/attachments.js';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type {
  AttachmentReadAuthority,
  UploadLookup,
  OutboundAttachmentAuthority,
  BoundOutboundAttachment,
  UploadMetadata,
  UploadOwner,
  UploadState,
} from '../domain/attachments.js';

export abstract class AttachmentRepository {
  boundOutbound(
    _scope: TransactionScope,
    _authority: OutboundAttachmentAuthority,
    _id: string,
  ): Promise<BoundOutboundAttachment> {
    return Promise.reject(new AttachmentUnavailableError());
  }
  abstract invalidate(scope: TransactionScope, subjectId: string): Promise<number>;
  abstract recoveryRows(
    scope: TransactionScope,
    subjectId: string,
  ): Promise<readonly UploadMetadata[]>;
  abstract recoveryState(
    scope: TransactionScope,
    row: UploadMetadata,
    state: 'cleanup' | 'failed',
  ): Promise<void>;

  abstract findKey(
    scope: TransactionScope,
    owner: UploadOwner,
    key: string,
  ): Promise<UploadMetadata | null>;
  abstract find(
    scope: TransactionScope,
    owner: UploadLookup,
    id: string,
  ): Promise<UploadMetadata | null>;
  abstract findForDelivery(
    scope: TransactionScope,
    authority: AttachmentReadAuthority,
    id: string,
  ): Promise<UploadMetadata | null>;
  abstract insert(scope: TransactionScope, row: UploadMetadata): Promise<void>;
  abstract transition(
    scope: TransactionScope,
    row: UploadMetadata,
    state: UploadState,
  ): Promise<void>;
  abstract associate(
    scope: TransactionScope,
    row: UploadMetadata,
    target: Readonly<{
      messageId: string;
      attachmentId: string;
      key: string;
    }>,
  ): Promise<void>;
}
