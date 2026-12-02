import { DomainError } from '#shared/domain/domain-error';
export const attachmentKinds = [
  'document',
  'voice',
  'image',
  'video',
  'audio',
  'sticker',
  'unsupported',
] as const;
export type AttachmentKind = (typeof attachmentKinds)[number];
export class AttachmentReceiptDeniedError extends DomainError {
  readonly code = 'ACCESS_DENIED';
  readonly kind = 'forbidden';
  constructor() {
    super('Attachment reference receipt is unavailable.');
  }
}
export class InvalidAttachmentDescriptorError extends DomainError {
  readonly code = 'VALIDATION_FAILED';
  readonly kind = 'validation';
  constructor() {
    super('Invalid attachment descriptors.');
  }
}
