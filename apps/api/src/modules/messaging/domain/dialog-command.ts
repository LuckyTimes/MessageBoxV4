import { DomainError } from '#shared/domain/domain-error';
import type { OutgoingCommandResult } from './outgoing-command.js';
import type { DeliveryRetryResult } from './delivery-recovery.js';

export interface DialogCommandIdentity {
  readonly tenantId: string;
  readonly actorUserId: string;
  readonly clientKey: string;
}
export interface SessionCommandResult {
  readonly kind: 'session';
  readonly subjectId: string;
  readonly sessionId: string | null;
  readonly ownerUserId: string | null;
  readonly subjectVersion: number;
  readonly assignmentVersion: number;
  readonly dialogGeneration: number;
  readonly currentGroupId: string | null;
}
/** Historical outcome metadata, never current control or access authority. */
export interface TransferCommandResult {
  readonly kind: 'transfer';
  readonly subjectId: string;
  readonly subjectVersion: number;
  readonly assignmentVersion: number;
  readonly currentGroupId: string | null;
  readonly fromGroupId: string | null;
}
export interface ConsentCommandResult {
  readonly kind: 'channel_consent';
  readonly subjectId: string;
  readonly subjectVersion: number;
  readonly consentId: string;
  readonly consentVersion: number;
}
export interface BindingCommandResult {
  readonly kind: 'binding';
  readonly subjectId: string;
  readonly subjectVersion: number;
  readonly sourceSubjectId: string;
  readonly conversationId: string;
  readonly accountId: string;
  readonly sourceVersion: number;
  readonly sourceAssignmentVersion: number;
  readonly sourceGeneration: number;
  readonly targetAssignmentVersion: number;
  readonly targetGeneration: number;
  readonly fromGroupId: string | null;
  readonly currentGroupId: string | null;
  readonly movedSessionId: string | null;
  readonly closedSessionId: string | null;
  readonly sourceBefore: Readonly<{
    version: number;
    assignmentVersion: number;
    dialogGeneration: number;
  }>;
  readonly targetBefore: Readonly<{
    version: number;
    assignmentVersion: number;
    dialogGeneration: number;
  }>;
}
/** Versions and reconciliation status at archive commit. */
export type ArchiveCommandResult = Readonly<{
  kind: 'archive';
  subjectId: string;
  subjectVersion: number;
  dialogGeneration: number;
  sendReconciliationRequired: boolean;
  cleanup: 'not_required';
}>;
export type PurgeCommandResult = Readonly<{
  kind: 'purge';
  subjectId: string;
  boundaryId: string;
  subjectVersion: number;
  dialogGeneration: number;
  sendReconciliationRequired: boolean;
  cleanup: 'not_required' | 'pending';
}>;
export type DialogCommandResult =
  | PurgeCommandResult
  | ArchiveCommandResult
  | SessionCommandResult
  | TransferCommandResult
  | ConsentCommandResult
  | BindingCommandResult
  | OutgoingCommandResult
  | DeliveryRetryResult
  | Readonly<{ kind: 'historical_outbox'; subjectVersion: number }>;
export interface DialogCommandOutcome extends DialogCommandIdentity {
  readonly operation: string;
  readonly requestHash: string;
  readonly subjectId: string;
  readonly resultId: string;
  readonly result: DialogCommandResult;
}
export abstract class DialogCommandFingerprint {
  /** Includes operation and the complete normalized request; never stores raw payload. */
  abstract digest(operation: string, canonicalRequest: string): string;
}
export class DialogCommandConflictError extends DomainError {
  readonly code = 'IDEMPOTENCY_CONFLICT';
  readonly kind = 'conflict';
  constructor() {
    super('The command key was already used for a different request.');
  }
}
export function matchDialogCommand(
  stored: DialogCommandOutcome,
  expected: DialogCommandOutcome,
): void {
  if (
    stored.tenantId !== expected.tenantId ||
    stored.actorUserId !== expected.actorUserId ||
    stored.clientKey !== expected.clientKey ||
    stored.operation !== expected.operation ||
    stored.requestHash !== expected.requestHash ||
    stored.subjectId !== expected.subjectId
  )
    throw new DialogCommandConflictError();
}
