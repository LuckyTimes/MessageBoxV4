import { compareAttachmentTime } from './attachment-time.js';
import { InvalidAttachmentError } from './attachments.js';
export type AttachmentAvailability = 'pending' | 'available' | 'failed' | 'unsupported';
export interface AttachmentProvenance {
  readonly generation: number;
  readonly sourceAt: string;
  readonly cutoffAt: string;
  readonly protected: boolean;
  readonly viewOnce: boolean;
  readonly control: boolean;
  readonly tombstone: boolean;
}
export interface AttachmentAvailabilityMetadata {
  readonly id: string;
  readonly subjectId: string;
  readonly messageId: string;
  readonly jobId: string;
  readonly state: AttachmentAvailability;
  readonly provenance: AttachmentProvenance;
  readonly retryAt: string | null;
  readonly bytes: number | null;
  readonly sha256: string | null;
}
export function blocksAttachment(
  provenance: AttachmentProvenance,
  currentGeneration: number,
): boolean {
  return (
    !Number.isFinite(Date.parse(provenance.sourceAt)) ||
    !Number.isFinite(Date.parse(provenance.cutoffAt)) ||
    provenance.protected ||
    provenance.viewOnce ||
    provenance.control ||
    provenance.tombstone ||
    provenance.generation !== currentGeneration ||
    compareAttachmentTime(provenance.sourceAt, provenance.cutoffAt) < 0
  );
}
export function validateAttachmentProvenance(value: AttachmentProvenance): void {
  if (
    !Number.isSafeInteger(value.generation) ||
    value.generation < 0 ||
    !Number.isFinite(Date.parse(value.sourceAt)) ||
    !Number.isFinite(Date.parse(value.cutoffAt))
  )
    throw new InvalidAttachmentError();
}
/** Explicit reversible manifest entry. Hidden credential trees never enter media export. */
export function validateImportMapping(
  input: Readonly<{
    sourceRelativePath: string;
    targetKey: string;
    sha256: string;
    bytes: number;
  }>,
): Readonly<typeof input> {
  const parts = input.sourceRelativePath.replaceAll('\\', '/').split('/');
  if (
    parts.length === 0 ||
    parts.some((part) => part.length === 0 || part.startsWith('.')) ||
    input.sourceRelativePath.includes(':') ||
    /[\p{Cc}]/u.test(input.sourceRelativePath) ||
    !/^[a-f0-9]{64}$/u.test(input.sha256) ||
    !Number.isSafeInteger(input.bytes) ||
    input.bytes < 1 ||
    !/^[a-zA-Z0-9:_-]+$/u.test(input.targetKey)
  )
    throw new InvalidAttachmentError();
  return Object.freeze({ ...input });
}
