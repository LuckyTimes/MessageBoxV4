import { DomainError } from '#shared/domain/domain-error';

export class InboundIdentityConflictError extends DomainError {
  readonly code = 'INBOUND_IDENTITY_CONFLICT';
  readonly kind = 'conflict';
  constructor() {
    super('Inbound identity is unavailable.');
  }
}

export type InboundNamespace = Readonly<{
  tenantId: string;
  provider: 'telegram' | 'whatsapp' | 'max';
  connectorId: string;
  accountId: string;
}>;
export type InboundPeer = Readonly<{
  messenger: InboundNamespace['provider'];
  external_peer_id: string;
  username: string | null;
  phone: string | null;
}>;
export type InboundMessageIdentity = Readonly<{
  conversationId: string;
  messageId: string;
}>;
export type InboundMessageInput = Readonly<{
  identity: InboundMessageIdentity;
  peer: InboundPeer;
  sender: InboundPeer | null;
  direction: 'inbound' | 'outbound';
  source: 'live' | 'history';
  occurredAt: string;
}>;
export type InboundCanonicalBinding = Readonly<{
  canonicalKey: string;
  messageId: string;
  subjectId: string;
  conversationId: string;
  sessionId: string | null;
  historyGroupId: string | null;
}>;
export type InboundMessageDecision =
  | Readonly<{ kind: 'ignored-before-cutoff'; eventKey: string }>
  | Readonly<{
      kind: 'duplicate';
      eventKey: string;
      canonicalKey: string;
      binding: InboundCanonicalBinding;
    }>
  | Readonly<{
      kind: 'insert';
      eventKey: string;
      canonicalKey: string;
      peer: InboundPeer;
      sender: InboundPeer | null;
      direction: 'inbound' | 'outbound';
      source: 'live' | 'history';
      occurredAt: string;
      canCreatePeerContact: boolean;
      mayUseActiveResponsibility: boolean;
    }>;

function opaque(value: string): string {
  if (!value || !value.isWellFormed() || value.includes('\0'))
    throw new InboundIdentityConflictError();
  return value;
}
function namespace(value: InboundNamespace): readonly string[] {
  if (!['telegram', 'whatsapp', 'max'].includes(value.provider))
    throw new InboundIdentityConflictError();
  return [
    opaque(value.tenantId),
    value.provider,
    opaque(value.connectorId),
    opaque(value.accountId),
  ];
}
/** Event and canonical identities intentionally do not include reconnect generation or source. */
export function inboundEventKey(owner: InboundNamespace, eventId: string): string {
  return JSON.stringify(['mb4-inbox-v1', ...namespace(owner), opaque(eventId)]);
}
export function inboundCanonicalKey(
  owner: InboundNamespace,
  identity: InboundMessageIdentity,
): string {
  namespace(owner);
  return JSON.stringify([
    'mb4-message-v1',
    owner.tenantId,
    owner.accountId,
    opaque(identity.conversationId),
    opaque(identity.messageId),
  ]);
}

function timestamp(value: string): Readonly<{ seconds: number; fraction: string }> {
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}:\d{2})(?:\.(\d+))?(Z|[+-]\d{2}:\d{2})$/u.exec(
    value,
  );
  const [, day, clock, fraction = '', zone] = match ?? [];
  if (!day || !clock || !zone) throw new InboundIdentityConflictError();
  const local = day + 'T' + clock + '.000Z';
  const utc = Date.parse(local);
  const adjusted = Date.parse(day + 'T' + clock + '.000' + zone);
  if (!Number.isFinite(utc) || !Number.isFinite(adjusted) || new Date(utc).toISOString() !== local)
    throw new InboundIdentityConflictError();
  return { seconds: adjusted / 1000, fraction };
}
/** Timestamp ordering only; native event IDs/cursors never enter this comparison. */
export function compareInboundTime(left: string, right: string): -1 | 0 | 1 {
  const a = timestamp(left);
  const b = timestamp(right);
  if (a.seconds !== b.seconds) return a.seconds < b.seconds ? -1 : 1;
  const length = Math.max(a.fraction.length, b.fraction.length);
  const af = a.fraction.padEnd(length, '0');
  const bf = b.fraction.padEnd(length, '0');
  return af === bf ? 0 : af < bf ? -1 : 1;
}

function peer(value: InboundPeer, provider: InboundNamespace['provider']): InboundPeer {
  if (value.messenger !== provider) throw new InboundIdentityConflictError();
  opaque(value.external_peer_id);
  return Object.freeze({ ...value });
}

export type InboundMessagePlan = Readonly<{
  owner: InboundNamespace;
  eventId: string;
  effectiveCutoff: string | null;
  message: InboundMessageInput;
  existing: InboundCanonicalBinding | null;
}>;

/** Pure decisions over validated044 values and owning rows; never an ingest or ACK grant. */
export function planInboundMessage(input: InboundMessagePlan): InboundMessageDecision {
  const eventKey = inboundEventKey(input.owner, input.eventId);
  const message = input.message;
  if (input.effectiveCutoff === null) throw new InboundIdentityConflictError();
  if (compareInboundTime(message.occurredAt, input.effectiveCutoff) < 0)
    return Object.freeze({ kind: 'ignored-before-cutoff', eventKey });
  const canonicalKey = inboundCanonicalKey(input.owner, message.identity);
  const currentPeer = peer(message.peer, input.owner.provider);
  const sender = message.sender === null ? null : peer(message.sender, input.owner.provider);
  if (
    !['inbound', 'outbound'].includes(message.direction) ||
    !['live', 'history'].includes(message.source)
  )
    throw new InboundIdentityConflictError();
  if (input.existing) {
    if (input.existing.canonicalKey !== canonicalKey) throw new InboundIdentityConflictError();
    return Object.freeze({
      kind: 'duplicate',
      eventKey,
      canonicalKey,
      binding: Object.freeze({ ...input.existing }),
    });
  }
  return Object.freeze({
    kind: 'insert',
    eventKey,
    canonicalKey,
    peer: currentPeer,
    sender,
    direction: message.direction,
    source: message.source,
    occurredAt: message.occurredAt,
    canCreatePeerContact: message.direction === 'inbound',
    mayUseActiveResponsibility: message.source === 'live' && message.direction === 'inbound',
  });
}

export class InvalidInboundRequestError extends DomainError {
  readonly code = 'VALIDATION_FAILED';
  readonly kind = 'validation';
  constructor() {
    super('Invalid inbound request.');
  }
}

export class InboundStoryMediaUnavailableError extends DomainError {
  readonly code = 'DEPENDENCY_UNAVAILABLE';
  readonly kind = 'unavailable';
  constructor() {
    super('Native story media participant is unavailable.');
  }
}
