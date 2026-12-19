import { Injectable } from '@nestjs/common';
import {
  MediaDeliveryRepresentation,
  deliveryRange,
  type PreparedMediaDelivery,
  type StickerPlayback,
} from '../domain/media-delivery.js';
import {
  AttachmentStorageUnavailableError,
  type PrivateAttachmentBytes,
} from '../domain/attachments.js';
import { validateTgsSticker } from './tgs-sticker-validation.js';
import { inspectWasSticker } from './was-sticker-validation.js';

function starts(bytes: Uint8Array, prefix: readonly number[]): boolean {
  return prefix.every((value, index) => bytes[index] === value);
}
function ascii(bytes: Uint8Array, start: number, value: string): boolean {
  for (let index = 0; index < value.length; index++) {
    if (bytes[start + index] !== value.charCodeAt(index)) return false;
  }
  return true;
}
function safeMime(content: PrivateAttachmentBytes): string {
  const b = content.bytes;
  const image = imageMime(b);
  if (image) return image;
  if (ascii(b, 0, 'OggS')) return 'audio/ogg';
  if (ascii(b, 0, 'RIFF') && ascii(b, 8, 'WAVE')) return 'audio/wav';
  if (ascii(b, 4, 'ftyp')) return 'video/mp4';
  if (starts(b, [26, 69, 223, 163])) return 'video/webm';
  return documentMime(content);
}
function documentMime(content: PrivateAttachmentBytes): string {
  if (ascii(content.bytes, 0, '%PDF-')) return 'application/pdf';
  return content.mime === 'text/plain' ? 'text/plain' : 'application/octet-stream';
}
@Injectable()
export class BoundedMediaDeliveryRepresentation extends MediaDeliveryRepresentation {
  async sticker(
    format: StickerPlayback['format'],
    content: PrivateAttachmentBytes,
  ): Promise<StickerPlayback | null> {
    const { bytes, sha256 } = content;
    if (format === 'tgs') {
      return (await validateTgsSticker(bytes)) === 'valid'
        ? { format, bytes: bytes.length, sha256 }
        : null;
    }
    const entry = await inspectWasSticker(bytes);
    return entry ? { format, bytes: bytes.length, sha256, entry } : null;
  }

  prepare(content: PrivateAttachmentBytes, range: string | undefined): PreparedMediaDelivery {
    if (content.bytes.byteLength > 52428800) throw new AttachmentStorageUnavailableError();
    const mime = safeMime(content);
    return Object.freeze({
      content,
      range: deliveryRange(content.bytes.byteLength, range),
      mime,
      disposition:
        mime.startsWith('image/') || mime.startsWith('audio/') || mime.startsWith('video/')
          ? 'inline'
          : 'attachment',
    });
  }
}

function imageMime(b: Uint8Array): string | null {
  if (starts(b, [137, 80, 78, 71, 13, 10, 26, 10])) return 'image/png';
  if (starts(b, [255, 216, 255])) return 'image/jpeg';
  if (ascii(b, 0, 'GIF87a') || ascii(b, 0, 'GIF89a')) return 'image/gif';
  if (ascii(b, 0, 'RIFF') && ascii(b, 8, 'WEBP')) return 'image/webp';
  return null;
}
