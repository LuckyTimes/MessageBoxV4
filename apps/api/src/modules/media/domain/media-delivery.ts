import { DomainError } from '#shared/domain/domain-error';
import type { PrivateAttachmentBytes } from './attachments.js';
export interface DeliveryRange {
  readonly status: 200 | 206;
  readonly start: number;
  readonly length: number;
  readonly total: number;
}
export class InvalidMediaRangeError extends DomainError {
  readonly code = 'RANGE_NOT_SATISFIABLE';
  readonly kind = 'validation';
  constructor(readonly total: number) {
    super('Range is not satisfiable.');
  }
}
function integer(value: string, total: number): number {
  if (!/^\d+$/u.test(value) || value.length > 16) throw new InvalidMediaRangeError(total);
  const result = Number(value);
  if (!Number.isSafeInteger(result)) throw new InvalidMediaRangeError(total);
  return result;
}
export function deliveryRange(total: number, header: string | undefined): DeliveryRange {
  if (header === undefined) return { status: 200, start: 0, length: total, total };
  const match = /^bytes=(\d*)-(\d*)$/u.exec(header);
  if (!match || total === 0) throw new InvalidMediaRangeError(total);
  const left = match[1] ?? '';
  const right = match[2] ?? '';
  if (left === '') return suffixRange(total, right);
  const start = integer(left, total);
  const end = right === '' ? total - 1 : integer(right, total);
  if (start >= total || end < start) throw new InvalidMediaRangeError(total);
  return { status: 206, start, length: Math.min(end, total - 1) - start + 1, total };
}
export interface PreparedMediaDelivery {
  readonly content: PrivateAttachmentBytes;
  readonly range: DeliveryRange;
  readonly mime: string;
  readonly disposition: 'inline' | 'attachment';
}
export type StickerPlayback = Readonly<{ bytes: number; sha256: string }> &
  (
    | Readonly<{ format: 'tgs' }>
    | Readonly<{
        format: 'was';
        entry: Readonly<{ offset: number; length: number; compression: 'stored' | 'deflate-raw' }>;
      }>
  );
export abstract class MediaDeliveryRepresentation {
  abstract sticker(
    format: StickerPlayback['format'],
    content: PrivateAttachmentBytes,
  ): Promise<StickerPlayback | null>;
  abstract prepare(
    content: PrivateAttachmentBytes,
    range: string | undefined,
  ): PreparedMediaDelivery;
}
export interface MediaDeliveryState {
  readonly sticker?: StickerPlayback;
  readonly id: string;
  readonly state: 'pending' | 'available' | 'failed' | 'unsupported';
  readonly retry_at: string | null;
}

function suffixRange(total: number, right: string): DeliveryRange {
  const suffix = integer(right, total);
  if (suffix === 0) throw new InvalidMediaRangeError(total);
  const length = Math.min(total, suffix);
  return { status: 206, start: total - length, length, total };
}
