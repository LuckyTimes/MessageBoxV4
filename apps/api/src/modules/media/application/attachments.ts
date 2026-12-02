import { AttachmentAvailabilityFacade } from './attachment-availability.facade.js';
import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  AttachmentConflictError,
  AttachmentUnavailableError,
  AttachmentStorageUnavailableError,
  assertUploadOwner,
  assertAttachmentRead,
  safeAttachmentName,
  validateUploadContent,
  type AttachmentReadAuthority,
  type OutboundAttachmentAuthority,
  type PreparedOutboundAttachment,
  type OutboundAttachmentMetadata,
  type PrivateAttachmentBytes,
  type UploadContent,
  type UploadMetadata,
  type UploadOwner,
} from '../domain/attachments.js';
import { AttachmentRepository } from './attachment-repository.js';
import { AttachmentStorage } from './attachment-storage.js';
import { AttachmentsFacade, type PrepareAttachmentUpload } from './attachments.facade.js';

@Injectable()
export class ManageAttachments extends AttachmentsFacade {
  constructor(
    private readonly repository: AttachmentRepository,
    private readonly storage: AttachmentStorage,
    private readonly availability: AttachmentAvailabilityFacade,
  ) {
    super();
  }

  override async describeOutbound(
    scope: TransactionScope,
    authority: OutboundAttachmentAuthority,
    attachmentId: string,
  ): Promise<OutboundAttachmentMetadata> {
    const bound = await this.repository.boundOutbound(scope, authority, attachmentId);
    return Object.freeze({
      uploadId: bound.upload.id,
      attachmentId,
      kind: bound.upload.kind,
      durationSeconds: bound.durationSeconds,
      mimeType: bound.upload.mime,
      sha256: bound.upload.sha256,
      bytes: bound.upload.bytes,
    });
  }
  override async prepareOutbound(
    scope: TransactionScope,
    authority: OutboundAttachmentAuthority,
    attachmentId: string,
  ): Promise<PreparedOutboundAttachment> {
    const bound = await this.repository.boundOutbound(scope, authority, attachmentId);
    const content = await this.read(scope, authority, bound.upload.id);
    return Object.freeze({
      uploadId: bound.upload.id,
      attachmentId,
      kind: bound.upload.kind,
      durationSeconds: bound.durationSeconds,
      content,
    });
  }
  async read(
    scope: TransactionScope,
    authority: AttachmentReadAuthority,
    id: string,
  ): Promise<PrivateAttachmentBytes> {
    const row = await this.repository.find(scope, authority, id);
    if (!row && authority.messageId !== null && authority.attachmentIds.includes(id))
      return this.availability.read(scope, {
        id,
        subjectId: authority.subjectId,
        messageId: authority.messageId,
        generation: authority.generation,
      });
    if (row?.state !== 'uploaded') throw new AttachmentUnavailableError();
    assertAttachmentRead(row, authority);
    const bytes = await this.storage.read(row);
    if (createHash('sha256').update(bytes).digest('hex') !== row.sha256)
      throw new AttachmentStorageUnavailableError();
    return Object.freeze({
      id: row.id,
      filename: row.filename,
      mime: row.mime,
      sha256: row.sha256,
      bytes,
    });
  }
  async prepare(scope: TransactionScope, input: PrepareAttachmentUpload): Promise<UploadMetadata> {
    validateUploadContent(input.content);
    const filename = safeAttachmentName(input.content.filename);
    const sha256 = createHash('sha256').update(input.content.bytes).digest('hex');
    const fingerprint = createHash('sha256')
      .update(
        JSON.stringify([
          input.owner,
          input.content.kind,
          filename,
          input.content.mime,
          sha256,
          input.content.bytes.byteLength,
        ]),
      )
      .digest('hex');
    const previous = await this.repository.findKey(scope, input.owner, input.key);
    if (previous) {
      assertUploadOwner(previous, input.owner);
      if (previous.fingerprint !== fingerprint) throw new AttachmentConflictError();
      if (previous.state !== 'pending' && previous.state !== 'uploaded')
        throw new AttachmentConflictError();
      return previous;
    }
    const row: UploadMetadata = Object.freeze({
      ...input.owner,
      id: input.id,
      key: input.key,
      storageKey: input.storageKey,
      fingerprint,
      kind: input.content.kind,
      filename,
      mime: input.content.mime,
      bytes: input.content.bytes.byteLength,
      sha256,
      state: 'pending',
      messageId: null,
      attachmentId: null,
    });
    await this.repository.insert(scope, row);
    return row;
  }
  async write(row: UploadMetadata, content: UploadContent): Promise<void> {
    if (row.state === 'uploaded') return this.storage.verify(row);
    if (row.state !== 'pending') throw new AttachmentUnavailableError();
    validateUploadContent(content);
    if (createHash('sha256').update(content.bytes).digest('hex') !== row.sha256)
      throw new AttachmentConflictError();
    await this.storage.write(row, content);
  }
  async finalize(scope: TransactionScope, owner: UploadOwner, id: string): Promise<UploadMetadata> {
    const row = await this.find(scope, owner, id);
    if (row.state !== 'pending' && row.state !== 'uploaded') throw new AttachmentUnavailableError();
    await this.storage.verify(row);
    if (row.state === 'pending') await this.repository.transition(scope, row, 'uploaded');
    return Object.freeze({ ...row, state: 'uploaded' });
  }
  async cleanup(scope: TransactionScope, owner: UploadOwner, id: string): Promise<void> {
    const row = await this.find(scope, owner, id);
    if (row.state !== 'cleanup') return;
    await this.storage.remove(row);
    await this.repository.transition(scope, row, 'failed');
  }
  async fail(scope: TransactionScope, owner: UploadOwner, id: string): Promise<void> {
    const row = await this.find(scope, owner, id);
    if (row.state !== 'pending' && row.state !== 'cleanup') return;
    await this.repository.transition(scope, row, 'cleanup');
  }
  async find(scope: TransactionScope, owner: UploadOwner, id: string): Promise<UploadMetadata> {
    const row = await this.repository.find(scope, owner, id);
    if (!row) throw new AttachmentUnavailableError();
    assertUploadOwner(row, owner);
    return row;
  }
  async associate(
    scope: TransactionScope,
    owner: UploadOwner,
    input: Readonly<{
      id: string;
      key: string;
      messageId: string;
      attachmentId: string;
    }>,
  ): Promise<UploadMetadata> {
    const row = await this.find(scope, owner, input.id);
    if (row.state !== 'uploaded') throw new AttachmentUnavailableError();
    if (
      row.messageId !== null &&
      (row.messageId !== input.messageId || row.attachmentId !== input.attachmentId)
    )
      throw new AttachmentConflictError();
    await this.storage.verify(row);
    await this.repository.associate(scope, row, input);
    return Object.freeze({ ...row, messageId: input.messageId, attachmentId: input.attachmentId });
  }
}
