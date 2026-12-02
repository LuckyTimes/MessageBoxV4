import { CallDeniedError, sameCallOwner, type CallOwner, type CallRecord } from './call-control.js';

export const callMediaTicketTtlMs = 30_000;
export const callMediaLeaseTtlMs = 15_000;
export const callMediaTicketPattern = /^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/;

export type CallMediaTarget = Readonly<{
  tenantId: string;
  accountId: string;
  subjectId: string;
  conversationId: string;
  callId: string;
  transportEpoch: string;
}>;

export type CallMediaBinding = Readonly<{
  owner: CallOwner;
  provider: CallRecord['provider'];
  direction: CallRecord['direction'];
  leaseGeneration: number;
  origin: string;
}>;

export type CallMediaState = Readonly<{ target: CallMediaTarget }> &
  (
    | Readonly<{
        kind: 'ticket';
        binding: CallMediaBinding;
        digest: string;
        expiresAt: number;
        callRevision: number;
      }>
    | Readonly<{
        kind: 'lease';
        binding: CallMediaBinding;
        callRevision: number;
        leaseId: string;
        expiresAt: number;
      }>
    | Readonly<{ kind: 'closed' }>
  );

export type CallMediaWrite = Readonly<{
  previous: CallMediaState | null;
  next: CallMediaState;
  validUntil?: number;
}>;

export type CallMediaLease = Extract<CallMediaState, { kind: 'lease' }>;
type LiveCallMediaState = Exclude<CallMediaState, { kind: 'closed' }>;
export type CallMediaLeaseCredential =
  | Readonly<{ kind: 'ticket'; digest: string; leaseId: string }>
  | Readonly<{ kind: 'lease'; leaseId: string }>;

export function sameCallMediaTarget(left: CallMediaTarget, right: CallMediaTarget): boolean {
  return (
    left.tenantId === right.tenantId &&
    left.accountId === right.accountId &&
    left.subjectId === right.subjectId &&
    left.conversationId === right.conversationId &&
    left.callId === right.callId &&
    left.transportEpoch === right.transportEpoch
  );
}

export function sameCallMediaBinding(left: CallMediaBinding, right: CallMediaBinding): boolean {
  return (
    left.provider === right.provider &&
    left.direction === right.direction &&
    left.leaseGeneration === right.leaseGeneration &&
    left.origin === right.origin &&
    sameCallOwner(left.owner, right.owner)
  );
}

function requireCallMediaCredential(
  previous: CallMediaState | null,
  binding: CallMediaBinding,
  revision: number,
  credential: CallMediaLeaseCredential,
): asserts previous is LiveCallMediaState {
  if (
    previous === null ||
    previous.kind === 'closed' ||
    !sameCallMediaBinding(previous.binding, binding)
  )
    throw new CallDeniedError();
  if (credential.kind === 'ticket') {
    if (
      previous.kind !== 'ticket' ||
      previous.digest !== credential.digest ||
      previous.callRevision !== revision
    )
      throw new CallDeniedError();
  } else if (previous.kind !== 'lease' || previous.leaseId !== credential.leaseId) {
    throw new CallDeniedError();
  }
}

export function matchesMediaOwner(
  recorded: CallOwner,
  current: CallOwner,
  principal: Pick<CallOwner, 'tenantId' | 'actorId' | 'authKind' | 'loginSessionHash'>,
  context: Readonly<{
    client_instance_id: string;
    session_id: string;
    expected_assignment_version: number;
    dialog_generation: number;
  }>,
): boolean {
  return (
    sameCallOwner(recorded, current) &&
    current.tenantId === principal.tenantId &&
    current.actorId === principal.actorId &&
    current.authKind === principal.authKind &&
    current.loginSessionHash === principal.loginSessionHash &&
    current.clientInstanceId === context.client_instance_id &&
    current.sessionId === context.session_id &&
    current.assignmentVersion === context.expected_assignment_version &&
    current.dialogGeneration === context.dialog_generation
  );
}

export function admitsCallMedia(
  call: CallRecord | null,
  target: CallMediaTarget,
): call is CallRecord {
  return (
    call !== null &&
    call.tenantId === target.tenantId &&
    call.accountId === target.accountId &&
    call.subjectId === target.subjectId &&
    call.conversationId === target.conversationId &&
    call.id === target.callId &&
    allowsMediaState(call)
  );
}

function allowsMediaState(record: CallRecord): boolean {
  switch (record.state) {
    case 'prepared':
      return record.direction === 'outgoing';
    case 'ringing':
      return record.direction === 'incoming';
    case 'connecting':
    case 'active':
      return true;
    case 'unknown':
    case 'ended':
    case 'failed':
      return false;
  }
}

export type CurrentCallMedia = Readonly<{
  target: CallMediaTarget;
  call: CallRecord;
  binding: CallMediaBinding;
}>;

export function stageCallMediaTicket(
  current: CurrentCallMedia,
  digest: string,
  expiresAt: number,
): CallMediaWrite {
  const { target, call, binding } = current;
  return {
    previous: null,
    next: Object.freeze({
      kind: 'ticket',
      target,
      binding,
      digest,
      expiresAt,
      callRevision: call.revision,
    }),
    validUntil: Math.min(call.leaseUntil, expiresAt),
  };
}

export function stageCallMediaLease(
  current: CurrentCallMedia,
  previous: CallMediaState | null,
  credential: CallMediaLeaseCredential,
  now: number,
): CallMediaWrite & Readonly<{ next: CallMediaLease; validUntil: number }> {
  const { target, call, binding } = current;
  requireCallMediaCredential(previous, binding, call.revision, credential);
  const expiresAt = Math.min(now + callMediaLeaseTtlMs, call.leaseUntil);
  return {
    previous,
    next: Object.freeze({
      kind: 'lease',
      target,
      binding: previous.binding,
      callRevision: previous.callRevision,
      expiresAt,
      leaseId: credential.leaseId,
    }),
    validUntil: Math.min(previous.expiresAt, expiresAt),
  };
}

export type CallMediaCapability = Readonly<{
  target: CallMediaTarget;
  origin: string;
  provider: CallRecord['provider'];
  direction: CallRecord['direction'];
  accountGeneration: number;
  direct: boolean | null;
  connected: boolean | null;
  supported: boolean | null;
}>;

export function matchesMediaCapability(
  capability: CallMediaCapability | null,
  target: CallMediaTarget,
  direction: CallRecord['direction'],
  origin: string,
): capability is CallMediaCapability {
  return (
    capability !== null &&
    capability.supported === true &&
    capability.direct === true &&
    capability.connected === true &&
    sameCallMediaTarget(capability.target, target) &&
    capability.direction === direction &&
    capability.origin === origin
  );
}

export type CallMediaTransportLease = Readonly<{
  target: CallMediaTarget;
  leaseId: string;
  provider: CallRecord['provider'];
  direction: CallRecord['direction'];
  expiresAt: number;
}>;

export function projectCallMediaLease(lease: CallMediaLease): CallMediaTransportLease {
  return Object.freeze({
    target: lease.target,
    leaseId: lease.leaseId,
    expiresAt: lease.expiresAt,
    provider: lease.binding.provider,
    direction: lease.binding.direction,
  });
}

export function bindCallMedia(call: CallRecord, origin: string): CallMediaBinding {
  return Object.freeze({
    provider: call.provider,
    direction: call.direction,
    leaseGeneration: call.leaseGeneration,
    owner: Object.freeze({ ...call.owner }),
    origin,
  });
}

/** Initiate the exact epoch/lease operation synchronously under a live fence, after commit. Enforce expiry at the transport. */
export abstract class CallMediaTransport {
  abstract open(lease: CallMediaTransportLease): undefined;
  abstract renew(lease: CallMediaTransportLease): undefined;
  abstract close(lease: CallMediaTransportLease): undefined;
}
