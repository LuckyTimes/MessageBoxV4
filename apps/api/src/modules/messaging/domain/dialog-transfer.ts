import { DomainError } from '#shared/domain/domain-error';
import type {
  ResponsibilitySnapshot,
  SessionSubjectSnapshot,
  SessionTransition,
} from './dialog-sessions.js';
import { SessionConflictError } from './dialog-sessions.js';

export interface TransferInput {
  readonly expectedVersion: number;
  readonly expectedAssignmentVersion: number;
  readonly expectedGeneration: number;
  readonly targetGroupId: string;
  readonly actorUserId: string;
  readonly now: string;
}
export interface ConsentReference {
  readonly consentId: string;
  readonly consentVersion: number;
}
export interface ChannelSelection {
  readonly subjectId: string;
  readonly expectedAssignmentVersion: number;
  readonly expectedGeneration: number;
  readonly expectedSessionId: string;
  readonly conversationId: string;
  readonly accountId: string;
}
export interface ChannelConsent extends ChannelSelection, ConsentReference {
  readonly authorityStamp: string;
  readonly tenantId: string;
  readonly actorUserId: string;
}
export class ChannelConsentError extends DomainError {
  readonly kind = 'conflict';
  constructor(readonly code: 'CHANNEL_CHOICE_REQUIRED' | 'CONSENT_SUPERSEDED') {
    super('Confirm the current channel before continuing.');
  }
}
export function nextTransferVersion(value: number): number {
  if (!Number.isSafeInteger(value) || value < 0 || value === Number.MAX_SAFE_INTEGER)
    throw new SessionConflictError('VERSION_EXHAUSTED');
  return value + 1;
}
function assertTransfer(
  subject: SessionSubjectSnapshot,
  active: ResponsibilitySnapshot | null,
  input: TransferInput,
): void {
  if (subject.version !== input.expectedVersion) throw new SessionConflictError('VERSION_CONFLICT');
  if (subject.assignmentVersion !== input.expectedAssignmentVersion)
    throw new SessionConflictError('ASSIGNMENT_CONFLICT');
  if (subject.dialogGeneration !== input.expectedGeneration)
    throw new SessionConflictError('GENERATION_CONFLICT');
  if (subject.archivedAt !== null) throw new SessionConflictError('DIALOG_ARCHIVED');
  if (
    active !== null &&
    (active.tenantId !== subject.tenantId ||
      active.subjectId !== subject.id ||
      active.endedAt !== null)
  )
    throw new SessionConflictError('OWNERSHIP_CHANGED');
}
function transferredSubject(
  subject: SessionSubjectSnapshot,
  input: TransferInput,
): SessionSubjectSnapshot {
  return Object.freeze({
    ...subject,
    currentGroupId: input.targetGroupId,
    version: nextTransferVersion(subject.version),
    assignmentVersion: nextTransferVersion(subject.assignmentVersion),
  });
}
export function transitionTransfer(
  subject: SessionSubjectSnapshot,
  active: ResponsibilitySnapshot | null,
  input: TransferInput,
): SessionTransition {
  assertTransfer(subject, active, input);
  const changed = subject.currentGroupId !== input.targetGroupId;
  return Object.freeze({
    subject: changed ? transferredSubject(subject, input) : subject,
    closed:
      changed && active !== null
        ? Object.freeze({
            ...active,
            endedAt: input.now,
            endedByUserId: input.actorUserId,
            closeReason: 'transfer',
          })
        : null,
    opened: null,
    changed,
    attachPendingToSessionId: null,
    initialHistoryGroupId: changed ? input.targetGroupId : null,
  });
}
export function requireConsentMatch(
  stored: ChannelConsent | null,
  wanted: ChannelSelection & ConsentReference,
): void {
  if (
    stored?.consentId !== wanted.consentId ||
    stored.consentVersion !== wanted.consentVersion ||
    stored.subjectId !== wanted.subjectId ||
    stored.expectedAssignmentVersion !== wanted.expectedAssignmentVersion ||
    stored.expectedGeneration !== wanted.expectedGeneration ||
    stored.expectedSessionId !== wanted.expectedSessionId ||
    stored.conversationId !== wanted.conversationId ||
    stored.accountId !== wanted.accountId
  )
    throw new ChannelConsentError('CHANNEL_CHOICE_REQUIRED');
}
