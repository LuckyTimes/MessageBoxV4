import {
  AttachmentUploadControl,
  AttachmentUploadResponse,
  MediaDeliveryParams,
  MediaDeliveryQuery,
  MediaDeliveryStateResponse,
  MessageBoxUuid,
  VoiceRecordingCancelRequest,
  VoiceRecordingParams,
  VoiceRecordingResponse,
} from '@app/contracts';
import type { MessageBoxHistoryAttachment } from '@app/contracts';
import { HttpFailure, requestJson, requestMultipartJson, requestPrivateBlob } from '#shared/api';
import type { PrivateBlob, PrivateBlobLimits } from '#shared/api';
import type {
  MediaContext,
  MediaSend,
  MediaSendContext,
  OutgoingMediaPolicy,
  VoiceComposeContext,
} from '..';

export function documentError(file: File, maximum: number): string | undefined {
  if (!file.size) return 'Файл пуст.';
  if (file.size > maximum) return 'Файл превышает допустимый размер.';
  if (!uploadTypes.includes(file.type)) return 'Этот тип файла не поддерживается.';
  if (!file.name.trim() || file.name.length > 255) return 'Неподходящее имя файла.';
  return undefined;
}

type MediaAccess = Pick<MediaContext, 'scope' | 'credentials'>;
type BinaryRequest = MediaAccess & {
  endpoint: string;
  signal: AbortSignal;
};

export type MediaBinaryTransport = Readonly<{
  upload: (
    input: BinaryRequest & { kind: 'document' | 'voice'; body: FormData },
  ) => Promise<unknown>;
  download: (input: BinaryRequest & PrivateBlobLimits) => Promise<PrivateBlob>;
}>;

export const mediaHttpTransport: MediaBinaryTransport = {
  upload({ kind, ...input }) {
    return kind === 'voice'
      ? requestMultipartJson({ ...input, schema: VoiceRecordingResponse })
      : requestMultipartJson({ ...input, schema: AttachmentUploadResponse });
  },
  download: requestPrivateBlob,
};

const maxDocumentBytes = 52_428_800;
const maxVoiceBytes = 20_971_520;
const maxWhatsAppVoiceBytes = 16_777_216;
const imageTypes = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
const audioTypes = ['audio/ogg', 'audio/wav'];
const videoTypes = ['video/mp4', 'video/webm'];
const documentTypes = ['application/octet-stream', 'application/pdf', 'text/plain'];
const uploadTypes = [...documentTypes, 'image/png', 'image/jpeg'];
const deliveryTypes: Record<MessageBoxHistoryAttachment['kind'], readonly string[]> = {
  document: [...documentTypes, ...imageTypes, ...audioTypes, ...videoTypes],
  image: imageTypes,
  audio: audioTypes,
  voice: ['audio/ogg'],
  video: videoTypes,
  sticker: ['image/png', 'image/webp', 'video/webm'],
  unsupported: [],
};
export const documentAccept = uploadTypes.join(',');

export function outgoingLimit(policy: OutgoingMediaPolicy, maximum = maxVoiceBytes): number {
  const { support, readiness, maxBytes } = policy;
  if (support !== true || readiness !== 'ready' || maxBytes === null) return 0;
  return Number.isSafeInteger(maxBytes) && maxBytes > 0 ? Math.min(maxBytes, maximum) : 0;
}

export function mediaLimit(context: MediaSendContext, kind: 'document' | 'voice'): number {
  if (kind === 'document') return outgoingLimit(context.document, maxDocumentBytes);
  return outgoingLimit(
    context.voice,
    context.provider === 'whatsapp' ? maxWhatsAppVoiceBytes : maxVoiceBytes,
  );
}

export function mediaContextKey(context: MediaContext): string {
  return JSON.stringify([
    context.scope.identity,
    context.subjectId,
    context.generation,
    context.accessRevision,
  ]);
}

export function mediaSendKey(context: MediaSendContext): string {
  return JSON.stringify([
    mediaContextKey(context),
    context.accountId,
    context.accountGeneration,
    context.conversationId,
    context.sessionId,
    context.assignmentVersion,
    context.provider,
  ]);
}

function bind(context: MediaAccess, endpoint: string, signal: AbortSignal): BinaryRequest {
  const { scope, credentials } = context;
  const current = AbortSignal.any([scope.signal, signal]);
  current.throwIfAborted();
  return { endpoint, scope, credentials, signal: current };
}

function voiceEndpoint(context: VoiceComposeContext): string {
  const { subjectId, accountId, conversationId } = VoiceRecordingParams.parse({
    subjectId: context.subjectId,
    accountId: context.accountId,
    conversationId: context.conversationId,
  });
  return '/v1/subjects/' + subjectId + '/voice-recordings/' + accountId + '/' + conversationId;
}

function recordingControl(context: VoiceComposeContext, key: string): VoiceRecordingCancelRequest {
  return VoiceRecordingCancelRequest.parse({
    key,
    session_id: context.sessionId,
    dialog_generation: context.generation,
    assignment_version: context.assignmentVersion,
  });
}

type MediaUpload = Omit<BinaryRequest, 'endpoint'> &
  Pick<MediaContext, 'subjectId'> & { file: File; control: Readonly<AttachmentUploadControl> };

async function uploadMedia(input: MediaUpload, endpoint: string, transport: MediaBinaryTransport) {
  const { control, file } = input;
  const request = bind(input, endpoint, input.signal);
  const body = new FormData();
  body.set('control', JSON.stringify(control));
  body.set('file', file);
  const result = await transport.upload({ ...request, kind: control.kind, body });
  request.signal.throwIfAborted();
  return result;
}

function preparedVoice(result: unknown, key: string): string {
  const voice = VoiceRecordingResponse.parse(result);
  if (voice.key === key && voice.state === 'prepared' && voice.upload_id) return voice.upload_id;
  throw new HttpFailure('protocol');
}

export async function prepareDocumentUpload(
  input: MediaUpload,
  transport = mediaHttpTransport,
): Promise<{ control: Readonly<AttachmentUploadControl>; upload: AttachmentUploadResponse }> {
  const { control, subjectId } = input;
  if (control.kind !== 'document') throw new HttpFailure('configuration');
  const endpoint = '/v1/subjects/' + MessageBoxUuid.parse(subjectId) + '/attachments';
  const upload = AttachmentUploadResponse.safeParse(await uploadMedia(input, endpoint, transport));
  if (
    !upload.success ||
    upload.data.subject_id !== subjectId ||
    upload.data.kind !== 'document' ||
    upload.data.state !== 'uploaded'
  )
    throw new HttpFailure('protocol');
  return { control, upload: upload.data };
}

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
  | { phase: 'ready'; blob: Blob; filename: string }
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

export async function loadMedia(
  input: MediaDelivery,
  transport: MediaBinaryTransport | null,
): Promise<MediaContent> {
  try {
    const status = await requestJson({
      ...bind(input.context, mediaEndpoint(input, ''), input.signal),
      schema: MediaDeliveryStateResponse,
    });
    if (status.id !== input.attachment.id) throw new HttpFailure('protocol');
    if (status.state !== 'available') return { phase: status.state, retryAt: status.retry_at };
    if (!transport) return { phase: 'unavailable', terminal: true };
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
    if (error instanceof HttpFailure && [401, 403, 404].includes(error.status ?? 0))
      return { phase: 'unavailable', terminal: true };
    return { phase: 'unavailable' };
  }
}

export type Submission = Readonly<{
  key: string;
  phase: 'busy' | 'prepared' | 'accepted' | 'retryable' | 'unknown' | 'rejected';
  uploadId: string | null;
  notice?: string;
}>;
function retryablePreparation({ kind, status }: HttpFailure, voice: boolean): boolean {
  if (!voice && status === undefined) return true;
  const received = status ?? 200;
  return received >= 500 || (kind === 'network' && received >= 200 && received < 300 && voice);
}
function prepareFailure(error: unknown, voice: boolean): Pick<Submission, 'phase' | 'notice'> {
  if (error instanceof HttpFailure && ![401, 403, 404].includes(error.status ?? 0)) {
    if (error.code === 'DEPENDENCY_UNAVAILABLE' || error.code === 'TRANSACTION_BUSY')
      return { phase: 'retryable', notice: 'Подготовка временно недоступна. Можно повторить.' };
    if (retryablePreparation(error, voice))
      return { phase: 'retryable', notice: 'Подготовку не удалось подтвердить. Можно повторить.' };
  }
  return { phase: 'rejected', notice: 'Не удалось подготовить вложение к отправке.' };
}

interface Attempt {
  draft: { file: File; key: string; idempotencyKey: string };
  kind: 'document' | 'voice';
  uploadId: string | null;
  signal: AbortSignal;
}

type SubmissionBinding =
  | { context: MediaSendContext; transport: MediaBinaryTransport; onSend: MediaSend }
  | { context: VoiceComposeContext; transport?: never; onSend?: never };

export async function submitMedia(
  options: SubmissionBinding,
  attempt: Attempt,
): Promise<Submission> {
  const { draft, kind, signal } = attempt;
  const { context, transport = mediaHttpTransport } = options;
  const key = draft.key;
  let uploadId = attempt.uploadId;
  try {
    if (uploadId === null) {
      const control = AttachmentUploadControl.parse({ ...recordingControl(context, key), kind });
      const input = { ...context, signal, file: draft.file, control };
      uploadId =
        kind === 'voice'
          ? preparedVoice(await uploadMedia(input, voiceEndpoint(context), transport), key)
          : (await prepareDocumentUpload(input, transport)).upload.id;
    }
  } catch (error) {
    const currentError = signal.aborted || context.scope.signal.aborted ? null : error;
    return { key, uploadId, ...prepareFailure(currentError, kind === 'voice') };
  }
  if (!options.onSend) return { key, phase: 'prepared', uploadId, notice: 'Запись подготовлена.' };
  try {
    signal.throwIfAborted();
    const phase = await options.onSend({
      context: options.context,
      kind,
      uploadId,
      signal,
      idempotencyKey: draft.idempotencyKey,
    });
    return { key, phase, uploadId };
  } catch {
    return { key, phase: 'unknown', uploadId };
  }
}

export async function cancellationNotice(
  context: VoiceComposeContext,
  key: string,
  signal: AbortSignal,
): Promise<string> {
  try {
    const result = await requestJson({
      ...bind(context, voiceEndpoint(context) + '/cancel', signal),
      method: 'POST',
      body: recordingControl(context, key),
      schema: VoiceRecordingResponse,
    });
    if (result.state !== 'cancelled' || result.key !== key) throw new HttpFailure('protocol');
    return 'Запись отменена.';
  } catch {
    return 'Не удалось подтвердить отмену записи.';
  }
}
