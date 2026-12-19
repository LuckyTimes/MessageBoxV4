import { DomainError } from '#shared/domain/domain-error';

export type UploadKind = 'document' | 'voice';
export type UploadState = 'pending' | 'uploaded' | 'failed' | 'cleanup' | 'purged';
export interface UploadOwner {
  readonly tenantId: string;
  readonly uploaderId: string;
  readonly subjectId: string;
  readonly sessionId: string;
  readonly generation: number;
  readonly assignmentVersion: number;
}
export interface UploadMetadata extends UploadOwner {
  readonly id: string;
  readonly key: string;
  readonly fingerprint: string;
  readonly storageKey: string;
  readonly kind: UploadKind;
  readonly filename: string;
  readonly mime: string;
  readonly bytes: number;
  readonly sha256: string;
  readonly state: UploadState;
  readonly messageId: string | null;
  readonly attachmentId: string | null;
}
export interface UploadContent {
  readonly kind: UploadKind;
  readonly filename: string;
  readonly mime: string;
  readonly bytes: Uint8Array;
}
export class AttachmentUnavailableError extends DomainError {
  readonly code = 'RESOURCE_UNAVAILABLE';
  readonly kind = 'not_found';
  constructor() {
    super('Attachment is unavailable.');
  }
}
export class AttachmentStorageUnavailableError extends DomainError {
  readonly code = 'DEPENDENCY_UNAVAILABLE';
  readonly kind = 'unavailable';
  constructor() {
    super('Attachment storage is unavailable.');
  }
}
export class AttachmentConflictError extends DomainError {
  readonly code = 'COMMAND_CONFLICT';
  readonly kind = 'conflict';
  constructor() {
    super('Attachment command conflicts with its recorded outcome.');
  }
}
export class InvalidAttachmentError extends DomainError {
  readonly code = 'VALIDATION_FAILED';
  readonly kind = 'validation';
  constructor() {
    super('Invalid attachment.');
  }
}
export function uploadLimit(kind: UploadKind): number {
  return kind === 'voice' ? 20971520 : 52428800;
}
export function safeAttachmentName(name: string): string {
  const value = name
    .normalize('NFC')
    .replace(/[\\/\p{Cc}]/gu, '_')
    .trim();
  if (value.length === 0 || value.length > 255) throw new InvalidAttachmentError();
  return value;
}
export function assertUploadOwner(stored: UploadOwner, expected: UploadOwner): void {
  if (
    stored.tenantId !== expected.tenantId ||
    stored.uploaderId !== expected.uploaderId ||
    stored.subjectId !== expected.subjectId ||
    stored.sessionId !== expected.sessionId ||
    stored.generation !== expected.generation ||
    stored.assignmentVersion !== expected.assignmentVersion
  )
    throw new AttachmentUnavailableError();
}
function starts(bytes: Uint8Array, signature: readonly number[]): boolean {
  return signature.every((byte, index) => bytes[index] === byte);
}
export function validateUploadContent(input: UploadContent): void {
  if (input.bytes.byteLength < 1 || input.bytes.byteLength > uploadLimit(input.kind))
    throw new InvalidAttachmentError();
  if (input.kind === 'voice') {
    if (input.mime !== 'audio/ogg' || !starts(input.bytes, [79, 103, 103, 83]))
      throw new InvalidAttachmentError();
    return;
  }
  if (!documentMimeMatches(input.mime, input.bytes)) throw new InvalidAttachmentError();
}
function documentMimeMatches(mime: string, bytes: Uint8Array): boolean {
  switch (mime) {
    case 'application/octet-stream':
      return true;
    case 'application/pdf':
      return starts(bytes, [37, 80, 68, 70, 45]);
    case 'image/png':
      return starts(bytes, [137, 80, 78, 71, 13, 10, 26, 10]);
    case 'image/jpeg':
      return starts(bytes, [255, 216, 255]);
    case 'text/plain':
      return isPlainText(bytes);
    default:
      return false;
  }
}
function isPlainText(bytes: Uint8Array): boolean {
  try {
    new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    return !bytes.some((byte) => byte < 32 && ![9, 10, 13].includes(byte));
  } catch {
    return false;
  }
}

export type UploadLookup = Pick<UploadOwner, 'tenantId' | 'uploaderId' | 'subjectId'>;
export interface NativeStickerSource {
  readonly attachmentId: string;
  readonly jobId: string;
  readonly format: 'tgs' | 'was';
  readonly bytes: number;
}
export interface AttachmentReadAuthority extends UploadLookup {
  readonly generation: number;
  readonly messageId: string | null;
  readonly attachmentIds: readonly string[];
  readonly messageBinding?: Readonly<{
    sticker?: NativeStickerSource | null;
    accountId: string;
    conversationId: string;
    sessionId: string | null;
  }>;
}
export interface PrivateAttachmentBytes {
  readonly id: string;
  readonly filename: string;
  readonly mime: string;
  readonly sha256: string;
  readonly bytes: Uint8Array;
}

export function assertAttachmentRead(
  row: UploadMetadata,
  authority: AttachmentReadAuthority,
): void {
  if (row.generation !== authority.generation) throw new AttachmentUnavailableError();
  if (row.messageId === null) {
    if (authority.messageId !== null || row.uploaderId !== authority.uploaderId)
      throw new AttachmentUnavailableError();
    return;
  }
  if (
    row.messageId !== authority.messageId ||
    row.attachmentId === null ||
    !authority.attachmentIds.includes(row.attachmentId)
  )
    throw new AttachmentUnavailableError();
}

export type StoredAttachment = Pick<UploadMetadata, 'tenantId' | 'storageKey' | 'bytes' | 'sha256'>;

export interface OutboundAttachmentAuthority extends AttachmentReadAuthority {
  readonly sessionId: string;
  readonly assignmentVersion: number;
  readonly accountId: string;
  readonly conversationId: string;
  readonly accountGeneration: number;
  readonly provider: 'telegram' | 'whatsapp' | 'max';
}
export interface BoundOutboundAttachment {
  readonly upload: UploadMetadata;
  readonly durationSeconds: number | null;
}
export interface PreparedOutboundAttachment {
  readonly uploadId: string;
  readonly attachmentId: string;
  readonly kind: UploadKind;
  readonly durationSeconds: number | null;
  readonly content: PrivateAttachmentBytes;
}

export interface OutboundAttachmentMetadata {
  readonly uploadId: string;
  readonly attachmentId: string;
  readonly kind: UploadKind;
  readonly durationSeconds: number | null;
  readonly mimeType: string;
  readonly sha256: string;
  readonly bytes: number;
}
