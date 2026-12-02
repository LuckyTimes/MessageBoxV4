import { z } from 'zod';
import { MessageBoxUuid } from './ids.js';

export const AttachmentUploadControl = z.strictObject({
  key: MessageBoxUuid,
  session_id: MessageBoxUuid,
  dialog_generation: z.int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  assignment_version: z.int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  kind: z.enum(['document', 'voice']),
});
export type AttachmentUploadControl = z.infer<typeof AttachmentUploadControl>;
export const AttachmentAssociationRequest = z.strictObject({
  upload_id: MessageBoxUuid,
  key: MessageBoxUuid,
  session_id: MessageBoxUuid,
  dialog_generation: z.int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  assignment_version: z.int().nonnegative().max(Number.MAX_SAFE_INTEGER),
});
export type AttachmentAssociationRequest = z.infer<typeof AttachmentAssociationRequest>;
export const AttachmentUploadResponse = z.strictObject({
  id: MessageBoxUuid,
  subject_id: MessageBoxUuid,
  kind: z.enum(['document', 'voice']),
  filename: z.string().max(255),
  mime: z.string().max(127),
  bytes: z.int().nonnegative().max(52428800),
  sha256: z.string().regex(/^[a-f0-9]{64}$/u),
  state: z.enum(['pending', 'uploaded', 'failed', 'cleanup', 'purged']),
  message_id: MessageBoxUuid.nullable(),
  attachment_id: MessageBoxUuid.nullable(),
});
export type AttachmentUploadResponse = z.infer<typeof AttachmentUploadResponse>;
