import { DomainError } from '#shared/domain/domain-error';

export interface OutgoingCommand {
  readonly subjectId: string;
  readonly accountId: string;
  readonly conversationId: string;
  readonly sessionId: string;
  readonly expectedVersion: number;
  readonly expectedAssignmentVersion: number;
  readonly dialogGeneration: number;
  readonly idempotencyKey: string;
  readonly text: string | null;
  readonly attachmentIds: readonly string[];
  readonly consent: Readonly<{ id: string; version: number }> | null;
}
/** Immutable origin metadata. Current outcome and retry authority are never cached here. */
export interface OutgoingCommandResult {
  readonly kind: 'outgoing';
  readonly subjectId: string;
  readonly subjectVersion: number;
  readonly intentId: string;
  readonly messageId: string;
  readonly initialAttemptId: string;
}
export interface OutgoingCommandIdentity {
  readonly tenantId: string;
  readonly actorUserId: string;
}
export type OutgoingMessageStatus =
  'queued' | 'sending' | 'accepted' | 'delivered' | 'failed' | 'unknown';

export function captureOutgoingCommand(input: OutgoingCommand): OutgoingCommand {
  return Object.freeze({
    subjectId: input.subjectId.toLowerCase(),
    accountId: input.accountId.toLowerCase(),
    conversationId: input.conversationId.toLowerCase(),
    sessionId: input.sessionId.toLowerCase(),
    expectedVersion: input.expectedVersion,
    expectedAssignmentVersion: input.expectedAssignmentVersion,
    dialogGeneration: input.dialogGeneration,
    idempotencyKey: input.idempotencyKey,
    text: input.text,
    attachmentIds: Object.freeze(input.attachmentIds.map((id) => id.toLowerCase())),
    consent:
      input.consent === null
        ? null
        : Object.freeze({ id: input.consent.id.toLowerCase(), version: input.consent.version }),
  });
}
/** Hash this encoding with SHA256; current authority stamps must never enter it. */
export function outgoingCanonicalRequest(
  identity: OutgoingCommandIdentity,
  input: OutgoingCommand,
): string {
  const command = captureOutgoingCommand(input);
  return JSON.stringify([
    'messagebox-outgoing-request-v1',
    'send',
    identity.tenantId.toLowerCase(),
    identity.actorUserId.toLowerCase(),
    command.idempotencyKey,
    command.subjectId,
    command.accountId,
    command.conversationId,
    command.sessionId,
    command.expectedVersion,
    command.expectedAssignmentVersion,
    command.dialogGeneration,
    command.text,
    command.attachmentIds,
    command.consent,
  ]);
}
/** PHP8.5 trim emptiness only; literal text is never transformed. */
export function hasOutgoingText(text: string | null): boolean {
  if (text === null) return false;
  return Array.from(text).some((character) => {
    const point = character.codePointAt(0);
    return point !== undefined && ![0, 9, 10, 11, 13, 32].includes(point);
  });
}
export class InvalidOutgoingPayloadError extends DomainError {
  readonly code = 'INVALID_OUTGOING_PAYLOAD';
  readonly kind = 'validation';
  constructor() {
    super('Message content is invalid.');
  }
}
export function requireOutgoingPayload(
  command: OutgoingCommand,
  maximumTextCharacters: number,
): void {
  if (
    !Number.isSafeInteger(maximumTextCharacters) ||
    maximumTextCharacters < 0 ||
    command.attachmentIds.length > 1 ||
    (!hasOutgoingText(command.text) && command.attachmentIds.length === 0)
  )
    throw new InvalidOutgoingPayloadError();
  if (
    command.text !== null &&
    (!command.text.isWellFormed() ||
      command.text.includes('\0') ||
      Array.from(command.text).length > Math.min(65536, maximumTextCharacters))
  )
    throw new InvalidOutgoingPayloadError();
}
