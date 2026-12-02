import { DomainError } from '#shared/domain/domain-error';

export type SessionAction = 'start' | 'takeover' | 'close';
export interface ResponsibilitySnapshot {
  readonly id: string;
  readonly tenantId: string;
  readonly subjectId: string;
  readonly ownerUserId: string;
  readonly startedByUserId: string | null;
  readonly groupId: string;
  readonly startedAt: string;
  readonly endedAt: string | null;
  readonly endedByUserId: string | null;
  readonly closeReason: string | null;
}
export interface SessionSubjectSnapshot {
  readonly id: string;
  readonly tenantId: string;
  readonly version: number;
  readonly assignmentVersion: number;
  readonly dialogGeneration: number;
  readonly currentGroupId: string | null;
  readonly archivedAt: string | null;
}
interface SessionRevisions {
  readonly expectedVersion: number;
  readonly expectedGeneration: number;
  readonly expectedAssignmentVersion?: number;
}
export interface SessionArchiveRequest extends Required<SessionRevisions> {
  readonly subjectId: string;
  readonly intentId: string;
}
export interface SessionTransitionInput extends SessionRevisions {
  readonly action: SessionAction;
  readonly actorUserId: string;
  readonly resumeArchived?: true;
  readonly expectedSessionId?: string;
  readonly claimGroupId?: string;
  readonly allowedClaimGroupIds: readonly string[];
  readonly newSessionId: string;
  readonly now: string;
}
export interface SessionTransition {
  readonly subject: SessionSubjectSnapshot;
  readonly closed: ResponsibilitySnapshot | null;
  readonly opened: ResponsibilitySnapshot | null;
  readonly attachPendingToSessionId: string | null;
  readonly initialHistoryGroupId: string | null;
  readonly changed: boolean;
}
export class SessionConflictError extends DomainError {
  readonly kind = 'conflict';
  constructor(readonly code: string) {
    super('The dialogue state changed. Refresh before retrying.');
  }
}
export class ClaimGroupRequiredError extends DomainError {
  readonly code = 'CLAIM_GROUP_REQUIRED';
  readonly kind = 'validation';
  constructor() {
    super('Choose an available claim group.');
  }
}
function increment(value: number): number {
  if (!Number.isSafeInteger(value) || value < 0 || value === Number.MAX_SAFE_INTEGER)
    throw new SessionConflictError('VERSION_EXHAUSTED');
  return value + 1;
}
function assertExpected(subject: SessionSubjectSnapshot, input: SessionRevisions): void {
  if (subject.version !== input.expectedVersion) throw new SessionConflictError('VERSION_CONFLICT');
  if (subject.dialogGeneration !== input.expectedGeneration)
    throw new SessionConflictError('GENERATION_CONFLICT');
  if (
    input.expectedAssignmentVersion !== undefined &&
    subject.assignmentVersion !== input.expectedAssignmentVersion
  )
    throw new SessionConflictError('ASSIGNMENT_CONFLICT');
}
function assertActive(
  subject: SessionSubjectSnapshot,
  active: ResponsibilitySnapshot | null,
): void {
  if (
    active !== null &&
    (active.tenantId !== subject.tenantId ||
      active.subjectId !== subject.id ||
      active.endedAt !== null)
  )
    throw new SessionConflictError('OWNERSHIP_CHANGED');
}
function assertArchiveResume(
  subject: SessionSubjectSnapshot,
  active: ResponsibilitySnapshot | null,
  input: SessionTransitionInput,
): void {
  if (input.resumeArchived !== true) {
    if (subject.archivedAt !== null) throw new SessionConflictError('DIALOG_ARCHIVED');
    return;
  }
  if (input.action !== 'start' || subject.archivedAt === null)
    throw new SessionConflictError('VERSION_CONFLICT');
  if (input.expectedAssignmentVersion === undefined)
    throw new SessionConflictError('ASSIGNMENT_CONFLICT');
  if (active !== null) throw new SessionConflictError('OWNERSHIP_CHANGED');
}

export function archiveSession(
  subject: SessionSubjectSnapshot,
  active: ResponsibilitySnapshot | null,
  input: Required<SessionRevisions> & Readonly<{ actorUserId: string; now: string }>,
): SessionTransition {
  assertExpected(subject, input);
  assertActive(subject, active);
  return Object.freeze({
    subject: Object.freeze({
      ...subject,
      archivedAt: subject.archivedAt ?? input.now,
      version: increment(subject.version),
      dialogGeneration: increment(subject.dialogGeneration),
    }),
    closed:
      active === null
        ? null
        : Object.freeze({
            ...active,
            endedAt: input.now,
            endedByUserId: input.actorUserId,
            closeReason: 'archive',
          }),
    opened: null,
    attachPendingToSessionId: null,
    initialHistoryGroupId: null,
    changed: true,
  });
}

function closeSession(
  active: ResponsibilitySnapshot,
  input: SessionTransitionInput,
): ResponsibilitySnapshot {
  return Object.freeze({
    ...active,
    endedAt: input.now,
    endedByUserId: input.actorUserId,
    closeReason: input.action === 'close' ? 'closed' : 'takeover',
  });
}
/** Pure transitions only: caller supplies freshly authorized, locked owning facts. */
export function transitionSession(
  subject: SessionSubjectSnapshot,
  active: ResponsibilitySnapshot | null,
  input: SessionTransitionInput,
): SessionTransition {
  assertExpected(subject, input);
  assertArchiveResume(subject, active, input);
  assertActive(subject, active);
  if (input.action === 'close') return finishSession(subject, active, input);
  if (active?.ownerUserId === input.actorUserId)
    return Object.freeze({
      subject,
      closed: null,
      opened: null,
      attachPendingToSessionId: null,
      initialHistoryGroupId: null,
      changed: false,
    });
  if (active !== null && input.action !== 'takeover')
    throw new SessionConflictError('ALREADY_OWNED');
  return startSession(subject, active, input);
}
function finishSession(
  subject: SessionSubjectSnapshot,
  active: ResponsibilitySnapshot | null,
  input: SessionTransitionInput,
): SessionTransition {
  if (
    active?.ownerUserId !== input.actorUserId ||
    (input.expectedSessionId !== undefined && input.expectedSessionId !== active.id)
  )
    throw new SessionConflictError('OWNERSHIP_CHANGED');
  return Object.freeze({
    subject: Object.freeze({ ...subject, version: increment(subject.version) }),
    closed: closeSession(active, input),
    opened: null,
    changed: true,
    attachPendingToSessionId: null,
    initialHistoryGroupId: null,
  });
}
function startSession(
  subject: SessionSubjectSnapshot,
  active: ResponsibilitySnapshot | null,
  input: SessionTransitionInput,
): SessionTransition {
  const groupId = subject.currentGroupId ?? input.claimGroupId;
  if (
    groupId === undefined ||
    (subject.currentGroupId === null && !input.allowedClaimGroupIds.includes(groupId))
  )
    throw new ClaimGroupRequiredError();
  const opened: ResponsibilitySnapshot = Object.freeze({
    id: input.newSessionId,
    tenantId: subject.tenantId,
    subjectId: subject.id,
    ownerUserId: input.actorUserId,
    startedByUserId: input.actorUserId,
    groupId,
    startedAt: input.now,
    endedAt: null,
    endedByUserId: null,
    closeReason: null,
  });
  return Object.freeze({
    subject: startedSubject(subject, groupId, input.resumeArchived === true),
    closed: active === null ? null : closeSession(active, input),
    opened,
    changed: true,
    // The pending queue predates generation-scoped message assignment.
    attachPendingToSessionId: input.resumeArchived === true ? null : opened.id,
    initialHistoryGroupId:
      input.resumeArchived !== true && subject.currentGroupId === null ? groupId : null,
  });
}

function startedSubject(
  subject: SessionSubjectSnapshot,
  groupId: string,
  resume: boolean,
): SessionSubjectSnapshot {
  return Object.freeze({
    ...subject,
    currentGroupId: groupId,
    version: increment(subject.version),
    ...(resume ? { archivedAt: null, dialogGeneration: increment(subject.dialogGeneration) } : {}),
    assignmentVersion:
      subject.currentGroupId === null
        ? increment(subject.assignmentVersion)
        : subject.assignmentVersion,
  });
}
