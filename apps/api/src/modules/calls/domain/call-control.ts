import { DomainError } from '#shared/domain/domain-error';

export type CallState =
  'prepared' | 'ringing' | 'connecting' | 'active' | 'unknown' | 'ended' | 'failed';
export type CallAction =
  'claim' | 'resume' | 'start' | 'answer' | 'reject' | 'mute' | 'hangup' | 'renew' | 'cancel';
export type CallDirection = 'incoming' | 'outgoing';
export interface CallOwner {
  readonly tenantId: string;
  readonly actorId: string;
  readonly authKind: 'local_cookie' | 'full_iframe' | 'dialog_iframe';
  readonly loginSessionHash: string;
  readonly clientInstanceId: string;
  readonly authorityStamp: string;
  readonly sessionId: string;
  readonly assignmentVersion: number;
  readonly dialogGeneration: number;
  readonly accountGeneration: number;
}
export interface CallRecord {
  readonly id: string;
  readonly tenantId: string;
  readonly accountId: string;
  readonly subjectId: string;
  readonly conversationId: string;
  readonly provider: 'telegram' | 'whatsapp' | 'max';
  readonly direction: CallDirection;
  readonly owner: CallOwner;
  readonly state: CallState;
  readonly revision: number;
  readonly leaseGeneration: number;
  readonly leaseUntil: number;
  readonly muted: boolean;
  readonly pendingEffectId: string | null;
  readonly providerCallId: string | null;
  readonly native?: Readonly<{
    accountId: string;
    externalId: string;
    generation: string;
    selectionVersion: number;
  }>;
  readonly lastEvidenceSequence: number;
}
export interface CallEvidence {
  readonly callId: string;
  readonly effectId: string;
  readonly leaseGeneration: number;
  readonly accountGeneration: number;
  readonly providerCallId: string;
  readonly sequence: number;
  readonly state: 'connecting' | 'active' | 'ended' | 'failed' | 'unknown';
}
export interface CallTransition {
  readonly record: CallRecord;
  readonly effect: 'start' | 'answer' | 'reject' | 'mute' | 'hangup' | null;
}
export class CallDeniedError extends DomainError {
  readonly code = 'RESOURCE_UNAVAILABLE';
  readonly kind = 'not_found';
  constructor() {
    super('Call is unavailable.');
  }
}
export class CallConflictError extends DomainError {
  readonly kind = 'conflict';
  constructor(
    readonly code:
      | 'CALL_BUSY'
      | 'CALL_VERSION_CONFLICT'
      | 'CALL_OWNER_CHANGED'
      | 'CALL_OUTCOME_UNKNOWN'
      | 'CALL_STATE_CONFLICT'
      | 'IDEMPOTENCY_CONFLICT',
  ) {
    super('Call control state changed.');
  }
}
export class CallUnavailableError extends DomainError {
  readonly code = 'DEPENDENCY_UNAVAILABLE';
  readonly kind = 'unavailable';
  constructor() {
    super('Call control is unavailable.');
  }
}
const ownerFields = [
  'tenantId',
  'actorId',
  'authKind',
  'loginSessionHash',
  'clientInstanceId',
  'authorityStamp',
  'sessionId',
  'assignmentVersion',
  'dialogGeneration',
  'accountGeneration',
] as const;
export function sameCallOwner(before: CallOwner, after: CallOwner): boolean {
  return ownerFields.every((field) => before[field] === after[field]);
}
export function currentCallRoute(
  row: CallRecord,
  owner: CallOwner,
  target: Readonly<{ account_id: string; conversation_id: string; subject_id: string }>,
): boolean {
  return (
    row.tenantId === owner.tenantId &&
    row.owner.tenantId === owner.tenantId &&
    row.accountId === target.account_id &&
    row.subjectId === target.subject_id &&
    row.conversationId === target.conversation_id &&
    row.owner.accountGeneration === owner.accountGeneration &&
    row.owner.dialogGeneration === owner.dialogGeneration &&
    row.owner.assignmentVersion === owner.assignmentVersion &&
    row.owner.sessionId === owner.sessionId
  );
}

export function isMyCall(row: CallRecord, owner: CallOwner, now: number): boolean {
  if (sameCallOwner(row.owner, owner)) return true;
  // A prepared reservation can be explicitly resumed in a replacement tab after expiry.
  return (
    row.state === 'prepared' &&
    row.pendingEffectId === null &&
    row.leaseUntil <= now &&
    sameCallOwner(row.owner, { ...owner, clientInstanceId: row.owner.clientInstanceId })
  );
}
export function requireCallOwner(record: CallRecord, owner: CallOwner, now: number): void {
  if (record.tenantId !== owner.tenantId) throw new CallDeniedError();
  if (!sameCallOwner(record.owner, owner) || record.leaseUntil <= now)
    throw new CallConflictError('CALL_OWNER_CHANGED');
}
export function terminalCall(record: CallRecord): boolean {
  return record.state === 'ended' || record.state === 'failed';
}
export function prepareCall(input: {
  readonly id: string;
  readonly accountId: string;
  readonly subjectId: string;
  readonly conversationId: string;
  readonly provider: CallRecord['provider'];
  readonly owner: CallOwner;
  readonly now: number;
}): CallRecord {
  return Object.freeze({
    id: input.id,
    tenantId: input.owner.tenantId,
    accountId: input.accountId,
    subjectId: input.subjectId,
    conversationId: input.conversationId,
    provider: input.provider,
    owner: Object.freeze({ ...input.owner }),
    direction: 'outgoing',
    state: 'prepared',
    revision: 1,
    leaseGeneration: 1,
    leaseUntil: input.now + 15000,
    muted: false,
    pendingEffectId: null,
    providerCallId: null,
    lastEvidenceSequence: 0,
  });
}
export function transitionCall(input: {
  readonly record: CallRecord;
  readonly owner: CallOwner;
  readonly action: CallAction;
  readonly expectedRevision: number;
  readonly now: number;
  readonly effectId: string;
  readonly mediaReady: boolean;
  readonly muted: boolean;
}): CallTransition {
  const { record, action, now } = input;
  if (record.tenantId !== input.owner.tenantId) throw new CallDeniedError();
  if (record.revision !== input.expectedRevision)
    throw new CallConflictError('CALL_VERSION_CONFLICT');
  if (action === 'resume' || action === 'claim') return claimCall(input);
  requireCallOwner(record, input.owner, now);
  if (terminalCall(record)) throw new CallConflictError('CALL_STATE_CONFLICT');
  if (action === 'renew') return changed(record, { leaseUntil: now + 15000 }, null);
  if (record.state === 'unknown') throw new CallConflictError('CALL_OUTCOME_UNKNOWN');
  if (record.pendingEffectId !== null) throw new CallConflictError('CALL_BUSY');
  if (action === 'cancel') return cancelPrepared(record, now);
  return providerTransition(input);
}
function claimCall(input: {
  readonly record: CallRecord;
  readonly owner: CallOwner;
  readonly action: CallAction;
  readonly now: number;
}): CallTransition {
  const { record, owner, now } = input;
  if (record.state !== 'prepared' && record.state !== 'ringing')
    throw new CallConflictError('CALL_STATE_CONFLICT');
  if (record.pendingEffectId !== null) throw new CallConflictError('CALL_BUSY');
  if (record.leaseUntil > now && !sameCallOwner(record.owner, owner))
    throw new CallConflictError('CALL_BUSY');
  // Expiry allows explicit prepared recovery in another tab of this login only.
  if (!isMyCall(record, owner, now)) throw new CallConflictError('CALL_OWNER_CHANGED');
  return changed(
    record,
    {
      owner: Object.freeze({ ...owner }),
      leaseUntil: now + 15000,
      leaseGeneration: record.leaseGeneration + 1,
    },
    null,
  );
}
function providerTransition(input: {
  readonly record: CallRecord;
  readonly action: CallAction;
  readonly effectId: string;
  readonly mediaReady: boolean;
  readonly muted: boolean;
}): CallTransition {
  const { record, action } = input;
  if (action === 'start' || action === 'answer') {
    requireStart(record, action, input.mediaReady);
    return changed(record, { state: 'connecting', pendingEffectId: input.effectId }, action);
  }
  if (action === 'reject') {
    if (record.direction !== 'incoming' || record.state !== 'ringing')
      throw new CallConflictError('CALL_STATE_CONFLICT');
    return changed(record, { pendingEffectId: input.effectId }, action);
  }
  if (action === 'mute') {
    if (record.state !== 'active') throw new CallConflictError('CALL_STATE_CONFLICT');
    return changed(record, { muted: input.muted, pendingEffectId: input.effectId }, action);
  }
  if (action === 'hangup') {
    if (record.state === 'prepared') throw new CallConflictError('CALL_STATE_CONFLICT');
    return changed(record, { pendingEffectId: input.effectId }, action);
  }
  throw new CallConflictError('CALL_STATE_CONFLICT');
}
function changed(
  record: CallRecord,
  patch: Partial<CallRecord>,
  effect: CallTransition['effect'],
): CallTransition {
  return Object.freeze({
    record: Object.freeze({ ...record, ...patch, revision: record.revision + 1 }),
    effect,
  });
}
/** Loss of authority is not a provider terminal event and cannot fabricate business history. */
export function expireCallAuthority(record: CallRecord, now: number): CallRecord {
  return Object.freeze({
    ...record,
    leaseUntil: Math.min(record.leaseUntil, now),
    leaseGeneration: record.leaseGeneration + 1,
    revision: record.revision + 1,
  });
}
/** Late effects may inform reconciliation, but cannot revive controls or another generation. */
export function applyCallEvidence(record: CallRecord, evidence: CallEvidence): CallRecord {
  if (terminalCall(record)) return record;
  if (
    evidence.callId !== record.id ||
    evidence.accountGeneration !== record.owner.accountGeneration ||
    evidence.leaseGeneration !== record.leaseGeneration ||
    evidence.effectId !== record.pendingEffectId ||
    evidence.sequence <= record.lastEvidenceSequence
  )
    return record;
  if (record.providerCallId !== null && record.providerCallId !== evidence.providerCallId)
    throw new CallConflictError('CALL_STATE_CONFLICT');
  return Object.freeze({
    ...record,
    state: evidence.state,
    providerCallId: evidence.providerCallId,
    lastEvidenceSequence: evidence.sequence,
    revision: record.revision + 1,
    pendingEffectId: evidence.state === 'unknown' ? record.pendingEffectId : null,
  });
}
export function unknownCallEffect(record: CallRecord, effectId: string): CallRecord {
  if (record.pendingEffectId !== effectId || terminalCall(record)) return record;
  return Object.freeze({ ...record, state: 'unknown', revision: record.revision + 1 });
}

function cancelPrepared(record: CallRecord, now: number): CallTransition {
  if (record.state !== 'prepared') throw new CallConflictError('CALL_STATE_CONFLICT');
  return changed(record, { state: 'ended', leaseUntil: now }, null);
}
function requireStart(record: CallRecord, action: 'start' | 'answer', ready: boolean): void {
  const direction = action === 'start' ? 'outgoing' : 'incoming';
  const state = action === 'start' ? 'prepared' : 'ringing';
  if (record.direction !== direction || record.state !== state)
    throw new CallConflictError('CALL_STATE_CONFLICT');
  if (!ready) throw new CallUnavailableError();
}
