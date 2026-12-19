import { Injectable } from '@nestjs/common';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { AttachmentsFacade } from './attachments.facade.js';
import { AttachmentRepository } from './attachment-repository.js';
import {
  AttachmentAvailabilityFacade,
  type AttachmentAvailabilityTarget,
} from './attachment-availability.facade.js';
import {
  blocksAttachment,
  type AttachmentAvailabilityMetadata,
} from '../domain/attachment-availability.js';
import {
  assertAttachmentRead,
  AttachmentUnavailableError,
  AttachmentStorageUnavailableError,
  type AttachmentReadAuthority,
  type NativeStickerSource,
  type PrivateAttachmentBytes,
} from '../domain/attachments.js';
import {
  MediaDeliveryRepresentation,
  type PreparedMediaDelivery,
  type MediaDeliveryState,
} from '../domain/media-delivery.js';

@Injectable()
export class MediaDelivery {
  constructor(
    private readonly attachments: AttachmentsFacade,
    private readonly repository: AttachmentRepository,
    private readonly availability: AttachmentAvailabilityFacade,
    private readonly representation: MediaDeliveryRepresentation,
  ) {}
  async prepare(
    scope: TransactionScope,
    authority: AttachmentReadAuthority,
    input: Readonly<{ id: string; range: string | undefined }>,
  ): Promise<PreparedMediaDelivery> {
    const content = await this.readContent(scope, authority, input.id);
    return this.representation.prepare(content, input.range);
  }
  async describe(
    scope: TransactionScope,
    authority: AttachmentReadAuthority,
    id: string,
  ): Promise<MediaDeliveryState> {
    const upload = await this.repository.findForDelivery(scope, authority, id);
    if (upload) {
      assertAttachmentRead(upload, authority);
      if (upload.state === 'purged' || upload.state === 'cleanup')
        throw new AttachmentUnavailableError();
      return {
        id,
        state: upload.state === 'uploaded' ? 'available' : upload.state,
        retry_at: null,
      };
    }
    if (!authority.messageId || !authority.attachmentIds.includes(id))
      throw new AttachmentUnavailableError();
    const target = {
      id,
      subjectId: authority.subjectId,
      messageId: authority.messageId,
      generation: authority.generation,
    };
    return this.describeAvailable(scope, target, authority.messageBinding?.sticker);
  }

  private async describeAvailable(
    scope: TransactionScope,
    target: AttachmentAvailabilityTarget,
    source: NativeStickerSource | null | undefined,
  ): Promise<MediaDeliveryState> {
    const value = await this.availability.describe(scope, target);
    if (blocksAttachment(value.provenance, target.generation))
      throw new AttachmentUnavailableError();
    const state = { id: target.id, state: value.state, retry_at: value.retryAt };
    if (!source || !matchesSticker(source, value)) return state;
    const content = await this.availability.read(scope, target);
    if (content.sha256 !== value.sha256 || content.bytes.length !== source.bytes) return state;
    const sticker = await this.representation.sticker(source.format, content);
    return sticker ? { ...state, sticker } : state;
  }
  private async readContent(
    scope: TransactionScope,
    authority: AttachmentReadAuthority,
    id: string,
  ): Promise<PrivateAttachmentBytes> {
    const upload = await this.repository.findForDelivery(scope, authority, id);
    if (upload) {
      assertAttachmentRead(upload, authority);
      assertDeliverySize(upload.bytes);
      return this.attachments.read(scope, authority, upload.id);
    }
    if (!authority.messageId || !authority.attachmentIds.includes(id))
      throw new AttachmentUnavailableError();
    const target = {
      id,
      subjectId: authority.subjectId,
      messageId: authority.messageId,
      generation: authority.generation,
    };
    const metadata = await this.availability.describe(scope, target);
    if (metadata.state !== 'available') throw new AttachmentUnavailableError();
    assertDeliverySize(metadata.bytes ?? undefined);
    return this.availability.read(scope, target);
  }
}

function matchesSticker(
  source: NativeStickerSource,
  stored: AttachmentAvailabilityMetadata,
): boolean {
  const maxBytes = source.format === 'tgs' ? 65_536 : 1_048_576;
  return (
    stored.state === 'available' &&
    source.attachmentId === stored.id &&
    source.jobId === stored.jobId &&
    source.bytes === stored.bytes &&
    source.bytes > 0 &&
    source.bytes <= maxBytes
  );
}

function assertDeliverySize(bytes: number | undefined): void {
  if (bytes === undefined || !Number.isSafeInteger(bytes) || bytes < 1 || bytes > 52428800)
    throw new AttachmentStorageUnavailableError();
}
