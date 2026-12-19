import {
  MediaDeliveryParams,
  MediaDeliveryQuery,
  MediaDeliveryStateResponse,
} from '@app/contracts';
import type { MessageBoxHistoryAttachment } from '@app/contracts';
import { HttpFailure, requestJson } from '#shared/api';
import type { PrivateBlob } from '#shared/api';
import type { MediaContext } from '..';
import { bind, type BinaryRequest } from './bind';
import type { MediaBinaryTransport } from './requests';
import { verifyAnimation, type VerifiedAnimation, type StickerProof } from './sticker';

export const maxDocumentBytes = 52_428_800;
const imageTypes = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
const audioTypes = ['audio/ogg', 'audio/wav'];
const videoTypes = ['video/mp4', 'video/webm'];
export const documentTypes = ['application/octet-stream', 'application/pdf', 'text/plain'];
const deliveryTypes: Record<MessageBoxHistoryAttachment['kind'], readonly string[]> = {
  document: [...documentTypes, ...imageTypes, ...audioTypes, ...videoTypes],
  image: imageTypes,
  audio: audioTypes,
  voice: ['audio/ogg'],
  video: videoTypes,
  sticker: ['image/png', 'image/webp', 'video/webm'],
  unsupported: [],
};
interface MediaDelivery {
  context: MediaContext;
  attachment: MessageBoxHistoryAttachment;
  messageId: string;
  signal: AbortSignal;
}

function mediaEndpoint(input: MediaDelivery, suffix: string): string {
  const { subjectId, attachmentId } = MediaDeliveryParams.parse({
    subjectId: input.context.subjectId,
    attachmentId: input.attachment.id,
  });
  const query = {
    dialog_generation: String(input.context.generation),
    message_id: input.messageId,
  };
  MediaDeliveryQuery.parse(query);
  return `/v1/subjects/${subjectId}/attachments/${attachmentId}${suffix}?${new URLSearchParams(query).toString()}`;
}

export type MediaContent =
  | { phase: 'ready'; blob: Blob; filename: string; animation?: VerifiedAnimation }
  | {
      phase: 'pending' | 'failed' | 'unsupported' | 'unavailable';
      retryAt?: string | null;
      terminal?: boolean;
    };

function safeDelivery(
  contentTypes: readonly string[],
  { blob, filename }: PrivateBlob,
): MediaContent {
  if (!blob.size || blob.size > maxDocumentBytes || !contentTypes.includes(blob.type))
    return { phase: 'unsupported' };
  const safeName = filename
    ?.replace(/[\\/\p{Cc}]/gu, '_')
    .trim()
    .slice(0, 255);
  return { phase: 'ready', blob, filename: safeName?.length ? safeName : 'Вложение' };
}

// Media fences reads of one subject. Keep concurrent players from competing for the
// same fence, including while a second verified body is still being transferred.
function withStickerRead<T>(
  context: MediaContext,
  signal: AbortSignal,
  read: () => Promise<T>,
): Promise<T> {
  const active = AbortSignal.any([context.scope.signal, signal]);
  active.throwIfAborted();
  const browser: { locks?: LockManager } = navigator;
  const { locks } = browser;
  return locks
    ? locks.request('messagebox:sticker:' + context.subjectId, { signal: active }, read)
    : read();
}

async function loadVector(
  download: MediaBinaryTransport['download'],
  request: BinaryRequest,
  proof: StickerProof,
  status: (signal: AbortSignal) => Promise<StickerProof | undefined>,
): Promise<MediaContent> {
  const { blob } = await download({
    ...request,
    contentTypes: ['application/octet-stream'],
    maxBytes: proof.bytes,
  });
  const animation = await verifyAnimation({ blob, proof, signal: request.signal, status });
  return animation
    ? { phase: 'ready', blob, filename: 'Стикер', animation }
    : { phase: 'unavailable', terminal: true };
}

export async function loadMedia(
  input: MediaDelivery,
  transport: MediaBinaryTransport | null,
): Promise<MediaContent> {
  const { context } = input;
  try {
    const metadata = (signal: AbortSignal) => {
      const read = () =>
        requestJson({
          ...bind(input.context, mediaEndpoint(input, ''), signal),
          schema: MediaDeliveryStateResponse,
        });
      return input.attachment.kind === 'sticker'
        ? withStickerRead(input.context, signal, read)
        : read();
    };
    const status = await metadata(input.signal);
    if (status.id !== input.attachment.id) throw new HttpFailure('protocol');
    if (status.state !== 'available') return { phase: status.state, retryAt: status.retry_at };
    if (!transport) return { phase: 'unavailable', terminal: true };
    const proof = status.sticker;
    if (proof) {
      if (input.attachment.kind !== 'sticker') return { phase: 'unsupported' };
      const request = bind(input.context, mediaEndpoint(input, '/content'), input.signal);
      const orderedDownload: MediaBinaryTransport['download'] = (input) =>
        withStickerRead(context, input.signal, () => transport.download(input));
      return await loadVector(orderedDownload, request, proof, async (signal) => {
        const fresh = await metadata(signal);
        return fresh.id === status.id && fresh.state === 'available' ? fresh.sticker : undefined;
      });
    }
    const contentTypes = deliveryTypes[input.attachment.kind];
    if (!contentTypes.length) return { phase: 'unsupported' };
    const request = bind(input.context, mediaEndpoint(input, '/content'), input.signal);
    const content = await transport.download({
      ...request,
      contentTypes,
      maxBytes: maxDocumentBytes,
    });
    request.signal.throwIfAborted();
    return safeDelivery(contentTypes, content);
  } catch (error) {
    return unavailable(error);
  }
}

function unavailable(error: unknown): MediaContent {
  if (error instanceof HttpFailure && [401, 403, 404].includes(error.status ?? 0))
    return { phase: 'unavailable', terminal: true };
  return { phase: 'unavailable' };
}
