import type { InboundOrigin, NativeInboundEnvelope } from '#modules/connections';
import type { InboundTarget } from '../application/inbound-ingest.repository.js';
import { InboundIdentityConflictError, compareInboundTime } from '../domain/inbound-ingest.js';
import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
export function inboundId(parts: readonly string[]): string {
  const h = createHash('sha256').update(JSON.stringify(parts)).digest('hex');
  return (
    h.slice(0, 8) +
    '-' +
    h.slice(8, 12) +
    '-5' +
    h.slice(13, 16) +
    '-a' +
    h.slice(17, 20) +
    '-' +
    h.slice(20, 32)
  );
}
export function envelopeHash(value: unknown): string {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex');
}
export function sameInbound(left: unknown, right: unknown): boolean {
  return isDeepStrictEqual(left, right);
}

export function inboundStoredTime(value: string): string {
  return value
    .replace(' ', 'T')
    .replace(/([+-]\d{2})$/u, '$1:00')
    .replace(/([+-]\d{2})(\d{2})$/u, '$1:$2');
}

export function currentInboundTarget(
  targets: readonly InboundTarget[],
  previous: InboundTarget,
): InboundTarget {
  const target = targets.find(
    (t) =>
      t.accountId === previous.accountId &&
      t.conversationId === previous.conversationId &&
      t.messageId === previous.messageId &&
      t.externalConversationId === previous.externalConversationId &&
      t.externalMessageId === previous.externalMessageId,
  );
  if (!target) throw new InboundIdentityConflictError();
  return target;
}

export function sameInboundSource(left: InboundOrigin, right: InboundOrigin): boolean {
  const key = (o: InboundOrigin): readonly unknown[] => [
    o.tenantId,
    o.accountId,
    o.provider,
    o.connectorId,
    o.companyId,
    o.nativeAccountId,
    o.profile,
    o.nativeIdentityFingerprint,
    o.effectiveCutoff,
  ];
  return (
    sameInbound(key(left), key(right)) &&
    right.accountGeneration >= left.accountGeneration &&
    right.configVersion >= left.configVersion &&
    right.resourceRevision >= left.resourceRevision
  );
}

export function ignored(e: NativeInboundEnvelope, o: InboundOrigin): boolean {
  return (
    (e.kind === 'message' || e.kind === 'contact_story') &&
    compareInboundTime(e.payload.occurred_at, o.effectiveCutoff) < 0
  );
}
