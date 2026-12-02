import { DomainError } from '#shared/domain/domain-error';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { AccessDeniedError } from './access-policy.js';
import type { CheckedAccessReadPlan } from './access-read-plan.js';

export interface SessionResourceFacts {
  readonly tenantId: string;
  readonly subjectId: string;
  readonly kind: 'contact' | 'conversation';
  readonly currentGroupId: string | null;
  readonly subjectVersion: number;
  readonly assignmentVersion: number;
  readonly dialogGeneration: number;
  readonly isArchived: boolean;
  readonly activeSession: Readonly<{ id: string; ownerUserId: string; groupId: string }> | null;
  readonly conversationAccountIds: readonly string[];
}
export interface SessionResourceIssuer {
  issue(scope: TransactionScope, facts: SessionResourceFacts): object;
  issueTransferStateRead(
    scope: TransactionScope,
    context: unknown,
    facts: SessionResourceFacts,
  ): Promise<object>;
}
export interface SessionResourceProducer {
  bindIssuer(issuer: SessionResourceIssuer): void;
}
/** Fixed startup registration gives the owning repository its private issuer once. */
export abstract class SessionResourceRegistration {
  abstract registerProducer(producer: SessionResourceProducer): void;
}
export interface MarkReadResourceRequest {
  readonly action: 'mark_read';
  readonly expectedSessionId: string;
  readonly expectedGeneration: number;
  readonly expectedAssignmentVersion: number;
}
export type BindingResourceTarget =
  Readonly<{ kind: 'existing'; resource: unknown }> | Readonly<{ kind: 'new' }>;
interface MediaResourceVersions {
  readonly expectedSessionId: string;
  readonly expectedGeneration: number;
  readonly expectedAssignmentVersion: number;
}
export type MediaResourceRequest = MediaResourceVersions &
  (Readonly<{ action: 'media_upload' }> | Readonly<{ action: 'media_attach' }>);
export type SessionResourceRequest =
  | MediaResourceRequest
  | Readonly<{ action: 'bind'; target: BindingResourceTarget }>
  | MarkReadResourceRequest
  | Readonly<{ action: 'transfer'; targetGroupId: string }>
  | Readonly<{
      action: 'channel_consent';
      expectedSessionId: string;
      expectedGeneration: number;
      expectedAssignmentVersion: number;
    }>
  | Readonly<{
      action: 'start' | 'takeover' | 'close';
      claimGroupId?: string;
      expectedSessionId?: string;
    }>;
export type ResumeReplayRequest = Readonly<{
  action: 'start';
  resumeArchived: true;
  expectedGeneration: number;
  expectedAssignmentVersion: number;
}>;
export interface CheckedSessionReplayPermission<
  Purpose extends 'session_replay' | 'resume_replay' = 'session_replay',
> {
  readonly purpose: Purpose;
  readonly actorUserId: string;
  readonly resource: SessionResourceFacts;
}
export class SessionResourceUnavailableError extends DomainError {
  readonly code = 'RESOURCE_UNAVAILABLE';
  readonly kind = 'not_found';
  constructor() {
    super('Resource is unavailable.');
  }
}
export class SessionOwnershipChangedError extends DomainError {
  readonly code = 'OWNERSHIP_CHANGED';
  readonly kind = 'conflict';
  constructor() {
    super('Dialogue ownership changed.');
  }
}
export class SessionClaimGroupRequiredError extends DomainError {
  readonly code = 'CLAIM_GROUP_REQUIRED';
  readonly kind = 'validation';
  constructor() {
    super('Choose an available claim group.');
  }
}
export class SessionResourceVersionError extends DomainError {
  readonly kind = 'conflict';
  constructor(readonly code: 'GENERATION_CONFLICT' | 'ASSIGNMENT_CONFLICT') {
    super('Dialogue state changed.');
  }
}
interface CheckedSessionResourceBase {
  readonly actorUserId: string;
  readonly resource: SessionResourceFacts;
  readonly allowedClaimGroupIds: readonly string[];
}
export type CheckedSessionResourcePermission =
  | (CheckedSessionResourceBase &
      Readonly<{ action: Exclude<SessionResourceRequest['action'], 'channel_consent'> }>)
  | (CheckedSessionResourceBase & Readonly<{ action: 'channel_consent'; authorityStamp: string }>);
/** Revalidate immediately before an effect; owning lifecycle/CAS checks remain mandatory. */
export abstract class SessionResourceAuthorityFacade {
  /** Registered latest same-scope owner facts only; never an authorization grant. */
  abstract currentSendResource(scope: TransactionScope, resource: unknown): SessionResourceFacts;

  abstract transferTargets(
    scope: TransactionScope,
    readProof: unknown,
  ): Promise<readonly Readonly<{ id: string; name: string }>[]>;
  /** Returns claim groups only for the current live owner of an unarchived subject. */
  abstract transferStateClaimGroups(
    scope: TransactionScope,
    readProof: unknown,
  ): Promise<readonly string[] | null>;
  abstract authorizeReplay(
    scope: TransactionScope,
    context: unknown,
    resource: unknown,
    request: Readonly<{ expectedGeneration: number }>,
  ): Promise<object>;
  abstract revalidateReplay(
    scope: TransactionScope,
    permission: unknown,
  ): Promise<CheckedSessionReplayPermission>;
  /** Allows only a lookup of a confirmed resume outcome in the immediately following generation. */
  abstract authorizeResumeReplay(
    scope: TransactionScope,
    context: unknown,
    resource: unknown,
    request: ResumeReplayRequest,
  ): Promise<object>;
  abstract revalidateResumeReplay(
    scope: TransactionScope,
    permission: unknown,
  ): Promise<CheckedSessionReplayPermission<'resume_replay'>>;
  abstract authorize(
    scope: TransactionScope,
    context: unknown,
    resource: unknown,
    request: SessionResourceRequest,
  ): Promise<object>;
  abstract revalidate(
    scope: TransactionScope,
    permission: unknown,
  ): Promise<CheckedSessionResourcePermission>;
}

export function transferStateReadRevision(plan: CheckedAccessReadPlan): string {
  return JSON.stringify([
    plan.tenantId,
    plan.actorUserId,
    plan.lifecycleRevision,
    String(plan.membershipRevision),
    String(plan.credentialRevision),
    String(plan.authRevision),
    plan.accessRevision,
    plan.configVersion,
  ]);
}

export function snapshotFacts(facts: SessionResourceFacts): SessionResourceFacts {
  return Object.freeze({
    ...facts,
    activeSession: facts.activeSession === null ? null : Object.freeze({ ...facts.activeSession }),
    conversationAccountIds: Object.freeze([...new Set(facts.conversationAccountIds)]),
  });
}
export function snapshotRequest(request: SessionResourceRequest): SessionResourceRequest {
  switch (request.action) {
    case 'bind':
      return Object.freeze({ ...request, target: Object.freeze({ ...request.target }) });
    case 'start':
    case 'takeover':
    case 'close':
    case 'media_upload':
    case 'media_attach':
    case 'mark_read':
    case 'transfer':
    case 'channel_consent':
      return Object.freeze({ ...request });
    default:
      throw new AccessDeniedError();
  }
}

export type ReplayRequest =
  | Readonly<{ purpose: 'session_replay'; expectedGeneration: number }>
  | (Readonly<{ purpose: 'resume_replay' }> & ResumeReplayRequest);
export function requireReplayVersion(request: ReplayRequest, facts: SessionResourceFacts): void {
  const generation = request.expectedGeneration;
  if (request.purpose === 'resume_replay') {
    if (
      !Number.isSafeInteger(generation) ||
      generation < 0 ||
      !Number.isSafeInteger(generation + 1) ||
      facts.dialogGeneration !== generation + 1
    )
      throw new SessionResourceVersionError('GENERATION_CONFLICT');
    if (
      !Number.isSafeInteger(request.expectedAssignmentVersion) ||
      request.expectedAssignmentVersion < 0
    )
      throw new SessionResourceVersionError('ASSIGNMENT_CONFLICT');
  } else if (facts.dialogGeneration !== generation) {
    throw new SessionResourceVersionError('GENERATION_CONFLICT');
  }
}
