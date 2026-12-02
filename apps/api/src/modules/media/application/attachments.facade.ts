import { AttachmentUnavailableError } from '../domain/attachments.js';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type {
  AttachmentReadAuthority,
  OutboundAttachmentAuthority,
  PreparedOutboundAttachment,
  OutboundAttachmentMetadata,
  PrivateAttachmentBytes,
  UploadContent,
  UploadMetadata,
  UploadOwner,
} from '../domain/attachments.js';

export interface PrepareAttachmentUpload {
  readonly owner: UploadOwner;
  readonly id: string;
  readonly key: string;
  readonly storageKey: string;
  readonly content: UploadContent;
}
/** Trusted workflow participant. Caller holds current owning ACL/operation fences;
 * these methods neither authenticate a browser nor send a message. */
export abstract class AttachmentsFacade {
  describeOutbound(
    _scope: TransactionScope,
    _authority: OutboundAttachmentAuthority,
    _attachmentId: string,
  ): Promise<OutboundAttachmentMetadata> {
    return Promise.reject(new AttachmentUnavailableError());
  }
  prepareOutbound(
    _scope: TransactionScope,
    _authority: OutboundAttachmentAuthority,
    _attachmentId: string,
  ): Promise<PreparedOutboundAttachment> {
    return Promise.reject(new AttachmentUnavailableError());
  }
  abstract read(
    scope: TransactionScope,
    authority: AttachmentReadAuthority,
    id: string,
  ): Promise<PrivateAttachmentBytes>;
  abstract prepare(
    scope: TransactionScope,
    input: PrepareAttachmentUpload,
  ): Promise<UploadMetadata>;
  abstract write(row: UploadMetadata, content: UploadContent): Promise<void>;
  abstract finalize(
    scope: TransactionScope,
    owner: UploadOwner,
    id: string,
  ): Promise<UploadMetadata>;
  abstract cleanup(scope: TransactionScope, owner: UploadOwner, id: string): Promise<void>;
  abstract fail(scope: TransactionScope, owner: UploadOwner, id: string): Promise<void>;
  abstract find(scope: TransactionScope, owner: UploadOwner, id: string): Promise<UploadMetadata>;
  abstract associate(
    scope: TransactionScope,
    owner: UploadOwner,
    input: Readonly<{
      id: string;
      key: string;
      messageId: string;
      attachmentId: string;
    }>,
  ): Promise<UploadMetadata>;
}
