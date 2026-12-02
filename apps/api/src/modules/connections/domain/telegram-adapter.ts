import type { DeliveryAttemptSnapshot } from './delivery-observation.js';
import type {
  NativeDispatchTarget,
  NativeRoute,
  ProviderDispatchInvocation,
} from './provider-outbound.js';

const reviewedProfile = 'v3:c5148946340d06c9549ea3a539daab723c88fad5:telegram';
const maxPeerId = 2n ** 63n - 1n;
const maxMessageId = 2147483647n;

const telegramMaxTextCharacters = 4096;
const telegramMaxDocumentBytes = 50 * 1024 * 1024;
const telegramMaxVoiceBytes = 20 * 1024 * 1024;

export type TelegramAccountIdentity = Pick<
  NativeRoute,
  'tenantId' | 'accountId' | 'nativeAccountId' | 'nativeIdentityFingerprint' | 'accountGeneration'
>;

export type TelegramAttemptOrigin = Readonly<
  Pick<DeliveryAttemptSnapshot, 'conversationId' | 'messageId' | 'attemptId' | 'providerKey'> & {
    peerId: string;
    chatKind: 'direct';
  }
>;

type TelegramDocument = Readonly<{
  name: string;
  mime_type: string;
  size: number;
  content_base64: string;
}> &
  (Readonly<{ kind: 'document' }> | Readonly<{ kind: 'voice'; duration_ms?: number }>);

export type TelegramSendPayload = Readonly<{
  idempotency_key: string;
  external_conversation_id: string;
  text: string | null;
  documents: readonly TelegramDocument[];
}>;

export function isTelegramRoute(route: NativeRoute): boolean {
  return route.provider === 'telegram' && route.profile === reviewedProfile;
}

export function sameTelegramAccount(route: NativeRoute, binding: TelegramAccountIdentity): boolean {
  return (
    route.tenantId === binding.tenantId &&
    route.accountId === binding.accountId &&
    route.nativeAccountId === binding.nativeAccountId &&
    route.nativeIdentityFingerprint === binding.nativeIdentityFingerprint &&
    route.accountGeneration === binding.accountGeneration
  );
}

export function isTelegramDirectPeer(value: string): boolean {
  return /^[1-9][0-9]{0,18}$/u.test(value) && BigInt(value) <= maxPeerId;
}

export function telegramDirectTarget(target: NativeDispatchTarget): boolean {
  return (
    target.chatKind === 'direct' &&
    target.externalConversationId === target.externalPeerId &&
    isTelegramDirectPeer(target.externalPeerId)
  );
}

export function telegramMessageMatchesPeer(id: string, peerId: string): boolean {
  const [peer, message, extra] = id.split(':', 3);
  return (
    peer === peerId &&
    message !== undefined &&
    extra === undefined &&
    /^[1-9][0-9]{0,9}$/u.test(message) &&
    BigInt(message) <= maxMessageId
  );
}

export function sameTelegramAttempt(
  origin: TelegramAttemptOrigin,
  expected: Pick<
    TelegramAttemptOrigin,
    'conversationId' | 'messageId' | 'attemptId' | 'providerKey'
  >,
): boolean {
  return (
    origin.conversationId === expected.conversationId &&
    origin.messageId === expected.messageId &&
    origin.attemptId === expected.attemptId &&
    origin.providerKey === expected.providerKey
  );
}

function matchesAttachment(
  payload: Exclude<ProviderDispatchInvocation['payload'], { operation: 'message.text' }>,
  attachment: NonNullable<ProviderDispatchInvocation['preparedAttachment']>,
): boolean {
  const isVoice = payload.operation === 'message.voice';
  const maximum = isVoice ? telegramMaxVoiceBytes : telegramMaxDocumentBytes;
  return (
    attachment.uploadId === payload.attachmentId &&
    attachment.attachmentId === payload.messageAttachmentId &&
    attachment.sha256 === payload.sha256 &&
    attachment.bytes.byteLength === payload.bytes &&
    attachment.bytes.byteLength <= maximum &&
    attachment.mimeType === payload.mimeType &&
    (!isVoice || attachment.mimeType === 'audio/ogg')
  );
}

function validFilename(filename: string): boolean {
  return (
    filename.length > 0 &&
    filename !== '.' &&
    filename !== '..' &&
    !filename.includes('/') &&
    !filename.includes('\0') &&
    filename.isWellFormed() &&
    Array.from(filename).length <= 255
  );
}

function telegramDocument(record: ProviderDispatchInvocation): TelegramDocument | undefined {
  const { payload, preparedAttachment: attachment } = record;
  if (payload.operation === 'message.text' || !attachment) return undefined;
  const { filename, mimeType, bytes } = attachment;
  if (!matchesAttachment(payload, attachment) || !validFilename(filename)) return undefined;
  const document = {
    name: filename,
    mime_type: mimeType,
    size: bytes.byteLength,
    content_base64: Buffer.from(bytes).toString('base64'),
  };
  if (payload.operation === 'message.document') return { ...document, kind: 'document' };
  if (payload.durationSeconds === null) return { ...document, kind: 'voice' };
  const durationMs = Math.round(payload.durationSeconds * 1000);
  if (!Number.isSafeInteger(durationMs) || durationMs < 0) return undefined;
  return { ...document, kind: 'voice', duration_ms: durationMs };
}

export function telegramSendPayload(
  record: ProviderDispatchInvocation,
): TelegramSendPayload | undefined {
  const { payload } = record;
  if (payload.text !== null && Array.from(payload.text).length > telegramMaxTextCharacters)
    return undefined;
  const base = {
    idempotency_key: record.providerKey,
    external_conversation_id: record.nativeTarget.externalConversationId,
    text: payload.text,
  };
  if (payload.operation === 'message.text')
    return payload.text.trim() && !record.preparedAttachment
      ? { ...base, documents: [] }
      : undefined;
  const document = telegramDocument(record);
  return document ? { ...base, documents: [document] } : undefined;
}
