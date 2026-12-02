import type { UploadContent, StoredAttachment } from '../domain/attachments.js';
export abstract class AttachmentStorage {
  abstract write(row: StoredAttachment, content: UploadContent): Promise<void>;
  abstract verify(row: StoredAttachment): Promise<void>;
  abstract remove(row: StoredAttachment): Promise<void>;
  abstract read(row: StoredAttachment): Promise<Uint8Array>;
}
