import { DomainError } from '#shared/domain/domain-error';
import type { ResponsibilitySnapshot, SessionSubjectSnapshot } from './dialog-sessions.js';

export interface BindingVersion {
  readonly version: number;
  readonly assignmentVersion: number;
  readonly dialogGeneration: number;
}
export interface BindingSubject {
  readonly kind: 'contact' | 'conversation';
  readonly state: SessionSubjectSnapshot;
  readonly active: ResponsibilitySnapshot | null;
}
export interface BindingTransitionInput {
  readonly expectedSource: BindingVersion;
  readonly expectedTarget: BindingVersion;
  readonly actorUserId: string;
  readonly now: string;
}
export interface BindingTransition {
  readonly source: SessionSubjectSnapshot;
  readonly target: SessionSubjectSnapshot;
  readonly moved: ResponsibilitySnapshot | null;
  readonly closed: ResponsibilitySnapshot | null;
  readonly targetActive: ResponsibilitySnapshot | null;
  readonly initialHistoryGroupId: string | null;
}
export class ContactBindingConflictError extends DomainError {
  readonly kind = 'conflict';
  constructor(readonly code: string) {
    super('The conversation binding changed. Refresh before retrying.');
  }
}
function increment(value: number): number {
  if (!Number.isSafeInteger(value) || value < 0 || value === Number.MAX_SAFE_INTEGER)
    throw new ContactBindingConflictError('VERSION_EXHAUSTED');
  return value + 1;
}
function assertVersion(subject: SessionSubjectSnapshot, expected: BindingVersion): void {
  if (subject.version !== expected.version)
    throw new ContactBindingConflictError('VERSION_CONFLICT');
  if (subject.assignmentVersion !== expected.assignmentVersion)
    throw new ContactBindingConflictError('ASSIGNMENT_CONFLICT');
  if (subject.dialogGeneration !== expected.dialogGeneration)
    throw new ContactBindingConflictError('GENERATION_CONFLICT');
  if (subject.archivedAt !== null) throw new ContactBindingConflictError('DIALOG_ARCHIVED');
}
function assertActive(subject: BindingSubject): void {
  const active = subject.active;
  if (
    active !== null &&
    (active.tenantId !== subject.state.tenantId ||
      active.subjectId !== subject.state.id ||
      active.endedAt !== null ||
      active.groupId !== subject.state.currentGroupId)
  )
    throw new ContactBindingConflictError('OWNERSHIP_CHANGED');
}
function advance(subject: SessionSubjectSnapshot): SessionSubjectSnapshot {
  return Object.freeze({
    ...subject,
    version: increment(subject.version),
    assignmentVersion: increment(subject.assignmentVersion),
    dialogGeneration: increment(subject.dialogGeneration),
  });
}
function responsibility(
  source: BindingSubject,
  target: BindingSubject,
  input: BindingTransitionInput,
): Readonly<{ moved: ResponsibilitySnapshot | null; closed: ResponsibilitySnapshot | null }> {
  const active = source.kind === 'conversation' ? source.active : null;
  if (active === null) return Object.freeze({ moved: null, closed: null });
  if (target.active === null && active.groupId === target.state.currentGroupId)
    return Object.freeze({
      moved: Object.freeze({ ...active, subjectId: target.state.id }),
      closed: null,
    });
  return Object.freeze({
    moved: null,
    closed: Object.freeze({
      ...active,
      endedAt: input.now,
      endedByUserId: input.actorUserId,
      closeReason: 'binding',
    }),
  });
}
/** The caller supplies genuine current authority and both locked owning subjects. */
export function transitionBinding(
  source: BindingSubject,
  target: BindingSubject,
  input: BindingTransitionInput,
): BindingTransition {
  if (source.state.tenantId !== target.state.tenantId || target.kind !== 'contact')
    throw new ContactBindingConflictError('BINDING_CONFLICT');
  if (source.state.id === target.state.id) throw new ContactBindingConflictError('ALREADY_BOUND');
  assertVersion(source.state, input.expectedSource);
  assertVersion(target.state, input.expectedTarget);
  assertActive(source);
  assertActive(target);
  const changed = responsibility(source, target, input);
  return Object.freeze({
    source: advance(source.state),
    target: advance(target.state),
    ...changed,
    targetActive: changed.moved ?? target.active,
    initialHistoryGroupId:
      source.state.currentGroupId === null ? target.state.currentGroupId : null,
  });
}
