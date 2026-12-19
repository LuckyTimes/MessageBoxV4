import {
  MessageBoxCallContext,
  MessageBoxCallControlRequest,
  MessageBoxCallListRequest,
  MessageBoxCallListResponse,
  MessageBoxCallResponse,
} from '@app/contracts';
import { HttpFailure, requestJson, type AccessScope } from '#shared/api';
import {
  openLocalCallMedia,
  checkCallAccess,
  type MediaHttpOptions,
  type MediaInput,
} from './local-media';

type QueryContext = MessageBoxCallListRequest['contexts'][number];
export type CallContext = Omit<
  QueryContext,
  'include_call_views' | 'include_directional_availability'
>;
export type Direction = MessageBoxCallResponse['direction'];
export type CallRecord = MessageBoxCallResponse;
type CallAction = MessageBoxCallControlRequest['action'];
export type Action = Exclude<CallAction, 'claim' | 'reconcile' | 'renew'>;
export type CallMicrophone = Readonly<{
  update: (streaming: boolean, muted: boolean) => void;
  renew?: (call: CallRecord, signal: AbortSignal) => Promise<void>;
}>;
type MediaLease = Readonly<{ lost: AbortSignal; close: () => void }> & Partial<CallMicrophone>;

export type CallPort = Readonly<{
  read: (context: QueryContext, signal: AbortSignal) => Promise<MessageBoxCallListResponse>;
  command: (request: MessageBoxCallControlRequest, signal: AbortSignal) => Promise<CallRecord>;
}> &
  (
    | {
        readonly kind: 'local';
        readonly openMedia: (
          input: MediaInput & { microphone: Promise<MediaStream> },
        ) => Promise<MediaLease>;
      }
    | {
        readonly kind: 'synthetic';
        readonly openMedia?: (input: MediaInput & { stream: MediaStream }) => Promise<MediaLease>;
      }
  );

export type CallCapability = 'supported' | 'unsupported' | 'unknown';
export type CallBinding = Readonly<{
  context: CallContext;
  scope: AccessScope;
  signal: AbortSignal;
  direct: boolean;
  canAcquire: boolean;
  canControl: () => boolean;
  capabilities?: Readonly<Record<Direction, CallCapability>>;
  port: CallPort;
}>;
const controlEndpoint = '/v1/calls/control';

export function createLocalCallPort(scope: AccessScope, csrf: string): CallPort {
  return callPort({ scope, credentials: { mode: 'local', csrf }, method: 'POST' });
}

export function callPort(
  options: MediaHttpOptions,
  coordinate?: <T>(work: () => Promise<T>) => Promise<T>,
): Extract<CallPort, { kind: 'local' }> {
  return {
    kind: 'local',
    openMedia: (input) => openLocalCallMedia(options, input, coordinate),
    read: (context, signal) =>
      checkCallAccess(
        options,
        requestJson({
          ...options,
          signal,
          endpoint: controlEndpoint + '/query',
          body: MessageBoxCallListRequest.parse({ contexts: [context] }),
          schema: MessageBoxCallListResponse,
        }),
      ),
    command: (request, signal) =>
      checkCallAccess(
        options,
        requestJson({
          ...options,
          signal,
          endpoint: controlEndpoint,
          body: MessageBoxCallControlRequest.parse(request),
          schema: MessageBoxCallResponse,
        }),
      ),
  };
}

export function isValidCallContext(context: CallContext): boolean {
  return MessageBoxCallContext.safeParse(context).success;
}

export function requireCallContext(call: CallRecord, context: CallContext): CallRecord {
  if (
    call.account_id !== context.account_id ||
    call.subject_id !== context.subject_id ||
    call.conversation_id !== context.conversation_id
  )
    throw new HttpFailure('protocol');
  return call;
}

function hasLease(call: CallRecord | null): call is CallRecord {
  return call !== null && call.controls_available && Date.parse(call.lease_expires_at) > Date.now();
}

export function sameLease(call: CallRecord | null, before: CallRecord): call is CallRecord {
  return (
    hasLease(call) && call.id === before.id && call.lease_generation === before.lease_generation
  );
}

const actionsByState: Record<CallRecord['state'], readonly Action[]> = {
  prepared: ['resume', 'start', 'cancel'],
  ringing: ['answer', 'reject'],
  connecting: ['hangup'],
  active: ['mute', 'hangup'],
  unknown: [],
  ended: ['prepare'],
  failed: ['prepare'],
};

export function nextCallRenewalAt(call: CallRecord, intervalMs: number): number {
  // Leave time for both control and media renewal when start used part of the existing lease.
  return Math.min(Date.now() + intervalMs, Date.parse(call.lease_expires_at) - intervalMs);
}

export function needsMicrophone(action: Action | 'renew'): action is 'start' | 'answer' {
  return action === 'start' || action === 'answer';
}

function allowsCallAction(
  action: Action,
  direction: Direction,
  call: CallRecord | null,
  canAcquire: boolean,
): boolean {
  if (action === 'prepare')
    return canAcquire && (!call || actionsByState[call.state].includes(action));
  if (call?.direction !== direction || !actionsByState[call.state].includes(action)) return false;
  if (action === 'resume') return canAcquire && call.recovery === 'explicit_resume';
  if (!matchesDirection(action, direction)) return false;
  return hasLease(call);
}

function matchesDirection(action: Action, direction: Direction): boolean {
  if (action === 'start') return direction === 'outgoing';
  if (action === 'answer' || action === 'reject') return direction === 'incoming';
  return true;
}

export function requireCurrentRevision(call: CallRecord | null, previous: CallRecord | null): void {
  if (
    call &&
    call.id === previous?.id &&
    (call.revision < previous.revision || call.lease_generation < previous.lease_generation)
  )
    throw new HttpFailure('protocol');
}

export async function sendCallCommand(
  port: CallPort,
  context: CallContext,
  {
    action,
    direction,
    call,
  }: { action: Action | 'renew'; direction: Direction; call: CallRecord | null },
  signal: AbortSignal,
): Promise<CallRecord> {
  signal.throwIfAborted();
  const result = requireCallContext(
    await port.command(
      {
        ...context,
        action,
        direction,
        call_id: call?.id,
        muted: action === 'mute' && !call?.muted,
        expected_revision: call?.revision ?? 0,
        idempotency_key: crypto.randomUUID(),
      },
      signal,
    ),
    context,
  );
  if (result.direction !== direction || (call && result.id !== call.id))
    throw new HttpFailure('protocol');
  return result;
}

type Account = MessageBoxCallListResponse['accounts'][number];
export type CallProjection = Readonly<{
  call: CallRecord | null;
  views: Account['call_views'];
  directions: Account['directional_availability'];
}>;
export const emptyProjection: CallProjection = {
  call: null,
  views: undefined,
  directions: undefined,
};

function currentCall(
  account: Account,
  context: CallContext,
  previous: CallRecord | null,
): CallRecord | null {
  const calls = account.calls.map((call) => requireCallContext(call, context));
  const live = calls.filter((call) => call.state !== 'ended' && call.state !== 'failed');
  if (live.length > 1) throw new HttpFailure('protocol');
  return live[0] ?? calls.find((call) => call.id === previous?.id) ?? null;
}

export async function readCalls(
  binding: CallBinding,
  previous: CallRecord | null,
  signal: AbortSignal,
): Promise<CallProjection> {
  const { port, context } = binding;
  const local = port.kind === 'local';
  const operator = binding.canControl();
  const query = local
    ? {
        ...context,
        include_call_views: true,
        ...(operator && { include_directional_availability: true }),
      }
    : context;
  const { accounts } = await port.read(query, signal);
  const [account] = accounts;
  if (accounts.length !== 1 || account?.account_id !== context.account_id)
    throw new HttpFailure('protocol');
  if (local && !account.call_views) throw new HttpFailure('protocol');
  const views = account.call_views;
  if (local && !operator) return { ...emptyProjection, views };
  const call = currentCall(account, context, previous);
  return { call, views, directions: account.directional_availability };
}

export function capability(
  binding: CallBinding,
  projection: CallProjection,
  direction: Direction,
): CallCapability {
  if (binding.port.kind === 'synthetic') return binding.capabilities?.[direction] ?? 'unknown';
  const value = projection.directions?.[direction];
  if (value?.readiness !== 'ready' || value.support === null) return 'unknown';
  return value.support ? 'supported' : 'unsupported';
}

function canReserve(
  binding: CallBinding,
  projection: CallProjection,
  direction: Direction,
): boolean {
  if (!binding.canAcquire) return false;
  return (
    binding.port.kind === 'synthetic' || projection.directions?.[direction].can_acquire === true
  );
}

export function lostCallAccess(error: unknown): boolean {
  return (
    error instanceof HttpFailure &&
    ([401, 403, 404].includes(error.status ?? 0) ||
      [
        'SCOPE_CHANGED',
        'OWNERSHIP_CHANGED',
        'ASSIGNMENT_CONFLICT',
        'GENERATION_CONFLICT',
        'CONSENT_SUPERSEDED',
      ].includes(error.code ?? ''))
  );
}

export function canOperate(
  binding: CallBinding,
  projection: CallProjection,
  direction: Direction,
): boolean {
  return (
    binding.direct &&
    binding.canControl() &&
    capability(binding, projection, direction) === 'supported'
  );
}

export function allowsAction(
  binding: CallBinding,
  projection: CallProjection,
  action: Action,
  direction: Direction,
): boolean {
  const { call } = projection;
  if (action === 'mute' && binding.port.kind === 'local')
    return (
      hasLease(call) &&
      call.direction === direction &&
      !call.muted &&
      (call.state === 'connecting' || call.state === 'active')
    );
  const acquire =
    action === 'prepare' ? canReserve(binding, projection, direction) : binding.canAcquire;
  return allowsCallAction(action, direction, call, acquire);
}

export function afterCommand(previous: CallProjection, call: CallRecord): CallProjection {
  const unchanged = previous.call?.id === call.id && previous.call.state === call.state;
  const finished = call.state === 'ended' || call.state === 'failed';
  return {
    call,
    views: unchanged ? previous.views : undefined,
    directions: finished ? undefined : previous.directions,
  };
}
