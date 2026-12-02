import { DomainError } from '#shared/domain/domain-error';

export interface ProviderReadWatermark {
  readonly tenantId: string;
  readonly accountId: string;
  readonly externalConversationId: string;
  readonly maxMessageId: number;
  readonly observedAt: string;
}

export interface ProviderReadMessage {
  readonly tenantId: string;
  readonly accountId: string;
  readonly provider: string;
  readonly conversationKind: string;
  readonly externalConversationId: string;
  readonly externalMessageId: string | null;
  readonly direction: string;
}

export interface ProviderReadReceipt {
  readonly state: 'read';
  readonly observedAt: string;
}

/** Canonical positive signed-int64 Telegram direct peer; never converted to Number. */
export function isTelegramReadPeer(value: string): boolean {
  return /^[1-9][0-9]{0,18}$/.test(value) && (value.length < 19 || value <= '9223372036854775807');
}

export function isTelegramReadMessageId(value: number): boolean {
  return Number.isInteger(value) && value >= 1 && value <= 2147483647;
}

function matchesProviderScope(
  message: ProviderReadMessage,
  watermark: ProviderReadWatermark,
): boolean {
  return (
    message.provider === 'telegram' &&
    message.direction === 'outbound' &&
    message.conversationKind === 'direct' &&
    message.tenantId === watermark.tenantId &&
    message.accountId === watermark.accountId &&
    message.externalConversationId === watermark.externalConversationId &&
    isTelegramReadPeer(message.externalConversationId) &&
    isTelegramReadMessageId(watermark.maxMessageId)
  );
}

/** Projection only; the caller must authorize the owning message and account binding. */
export function projectProviderRead(
  message: ProviderReadMessage,
  watermark: ProviderReadWatermark | null,
): ProviderReadReceipt | null {
  if (watermark === null || !matchesProviderScope(message, watermark)) return null;
  const prefix = `${message.externalConversationId}:`;
  if (!message.externalMessageId?.startsWith(prefix)) return null;
  const raw = message.externalMessageId.slice(prefix.length);
  if (!/^[1-9][0-9]{0,9}$/.test(raw)) return null;
  const messageId = Number(raw);
  if (!isTelegramReadMessageId(messageId) || messageId > watermark.maxMessageId) return null;
  return Object.freeze({ state: 'read', observedAt: watermark.observedAt });
}

export interface ReadBatchFact {
  readonly id: string;
  readonly eligible: boolean;
}

/** Facts must already be scoped to authorized inbound messages by the owning query. */
export function selectAcceptedReadIds(
  requestedIds: readonly string[],
  authorizedFacts: readonly ReadBatchFact[],
): readonly string[] {
  const facts = new Map(authorizedFacts.map((fact) => [fact.id, fact.eligible]));
  if (requestedIds.some((id) => !facts.has(id))) throw new MessageReadUnavailableError();
  return requestedIds.filter((id) => facts.get(id) === true);
}

export class MessageReadUnavailableError extends DomainError {
  readonly code = 'RESOURCE_UNAVAILABLE';
  readonly kind = 'not_found';
  constructor() {
    super('The requested resource is unavailable.');
  }
}

export class InvalidReadRequestError extends DomainError {
  readonly code = 'INVALID_READ_REQUEST';
  readonly kind = 'validation';
  constructor() {
    super('The read request is invalid.');
  }
}
