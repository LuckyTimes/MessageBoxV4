import type { OutgoingOperationObservation } from './outgoing-operation-capabilities.js';
import { DomainError } from '#shared/domain/domain-error';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import type { OutgoingCommand } from '../domain/outgoing-command.js';
import type {
  AuthorizedOutgoingAttachment,
  OutgoingPayloadContext,
  OutgoingPayloadLimits,
} from './outgoing-command-payload.js';

/** Fresh server proof only; messageId is null before insertion, original owning ID on replay. */
export interface OutgoingAttachmentAuthority {
  readonly operationObservation?: OutgoingOperationObservation;
  readonly proof: unknown;
  /** Binding of the admitted cookie or D03 bearer and scope revision to the durable preparation. */
  readonly credentialBindingHash: string | null;
  readonly command: OutgoingCommand;
  readonly messageId: string | null;
}
/** A trusted owning adapter must return this only after its same-scope durable association. */
export interface OutgoingAttachmentBinding extends OutgoingPayloadContext {
  readonly attachmentId: string;
  readonly messageId: string;
  readonly messageAttachmentId: string;
  readonly kind: 'document' | 'voice';
  readonly bytes: number;
  readonly durationSeconds: number | null;
  readonly sha256: string;
}
export function attachmentFingerprint(item: AuthorizedOutgoingAttachment): string {
  if (typeof item.sha256 !== 'string' || !/^[a-f0-9]{64}$/u.test(item.sha256))
    throw new DatabaseUnavailableError();
  return JSON.stringify([
    item.tenantId,
    item.actorId,
    item.subjectId,
    item.accountId,
    item.conversationId,
    item.dialogGeneration,
    item.accountGeneration,
    item.provider,
    item.attachmentId,
    item.kind,
    item.bytes,
    item.durationSeconds,
    item.sha256,
  ]);
}
export function requireAttachmentBinding(
  item: AuthorizedOutgoingAttachment,
  binding: OutgoingAttachmentBinding | undefined,
  messageId: string,
): void {
  if (
    binding?.messageId !== messageId ||
    !/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/u.test(
      binding.messageAttachmentId,
    ) ||
    attachmentFingerprint(binding) !== attachmentFingerprint(item)
  )
    throw new DatabaseUnavailableError();
}

export class UnsupportedOutgoingPayloadError extends DomainError {
  readonly code = 'UNSUPPORTED_OUTGOING_PAYLOAD';
  readonly kind = 'validation';
  constructor() {
    super('The selected payload is not supported.');
  }
}
function sameContext(actual: OutgoingPayloadContext, expected: OutgoingPayloadContext): boolean {
  return (
    actual.tenantId === expected.tenantId &&
    actual.actorId === expected.actorId &&
    actual.subjectId === expected.subjectId &&
    actual.accountId === expected.accountId &&
    actual.conversationId === expected.conversationId &&
    actual.dialogGeneration === expected.dialogGeneration &&
    actual.accountGeneration === expected.accountGeneration &&
    actual.provider === expected.provider
  );
}
export function validateAttachment(
  item: AuthorizedOutgoingAttachment,
  context: OutgoingPayloadContext,
  id: string,
  limits: OutgoingPayloadLimits,
): void {
  validateAttachmentIdentity(item, context, id);
  if (limits.kind !== 'known' || (item.kind === 'document' ? !limits.documents : !limits.voice))
    throw new UnsupportedOutgoingPayloadError();
  validateAttachmentSize(item, context, limits);
  validateDuration(item);
}
function validateAttachmentIdentity(
  item: AuthorizedOutgoingAttachment,
  context: OutgoingPayloadContext,
  id: string,
): void {
  if (
    !['document', 'voice'].includes(item.kind) ||
    !sameContext(item, context) ||
    item.attachmentId !== id ||
    !Number.isSafeInteger(item.bytes) ||
    item.bytes <= 0
  )
    throw new DatabaseUnavailableError();
}
function validateDuration(item: AuthorizedOutgoingAttachment): void {
  if (
    item.kind === 'voice' &&
    (item.durationSeconds === null ||
      !Number.isFinite(item.durationSeconds) ||
      item.durationSeconds <= 0 ||
      item.durationSeconds > 600)
  )
    throw new UnsupportedOutgoingPayloadError();
  if (item.kind === 'document' && item.durationSeconds !== null)
    throw new DatabaseUnavailableError();
}

function validateAttachmentSize(
  item: AuthorizedOutgoingAttachment,
  context: OutgoingPayloadContext,
  limits: Extract<OutgoingPayloadLimits, { kind: 'known' }>,
): void {
  const documentMaximum = limits.documentBytes ?? 50 * 1024 * 1024;
  if (!Number.isSafeInteger(documentMaximum) || documentMaximum <= 0)
    throw new UnsupportedOutgoingPayloadError();
  const maximum =
    item.kind === 'voice' ? 20 * 1024 * 1024 : Math.min(50 * 1024 * 1024, documentMaximum);
  if (
    item.bytes > maximum ||
    (item.kind === 'voice' && context.provider === 'whatsapp' && item.bytes > 16 * 1024 * 1024)
  )
    throw new UnsupportedOutgoingPayloadError();
}
