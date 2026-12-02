import {
  MessageBoxCallContext,
  MessageBoxCallControlRequest,
  MessageBoxCallListRequest,
  MessageBoxCallListResponse,
  MessageBoxCallResponse,
} from '@app/contracts';
import { HttpFailure, requestJson, type AccessScope } from '#shared/api';

export type CallContext = MessageBoxCallListRequest['contexts'][number];
export type Direction = MessageBoxCallResponse['direction'];
export type CallRecord = MessageBoxCallResponse;
type CallAction = MessageBoxCallControlRequest['action'];
export type Action = Exclude<CallAction, 'claim' | 'reconcile' | 'renew'>;
type MediaLease = Readonly<{ lost: AbortSignal; close: () => void }>;

export type CallPort = Readonly<{
  read: (context: CallContext, signal: AbortSignal) => Promise<MessageBoxCallListResponse>;
  command: (request: MessageBoxCallControlRequest, signal: AbortSignal) => Promise<CallRecord>;
}> &
  (
    | { readonly kind: 'local' }
    | {
        readonly kind: 'synthetic';
        readonly openMedia?: (input: {
          context: CallContext;
          call: CallRecord;
          stream: MediaStream;
          signal: AbortSignal;
        }) => Promise<MediaLease>;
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
  capabilities: Readonly<Record<Direction, CallCapability>>;
  port: CallPort;
}>;
const controlEndpoint = '/v1/calls/control';

export function createLocalCallPort(scope: AccessScope, csrf: string): CallPort {
  const options = { scope, credentials: { mode: 'local' as const, csrf }, method: 'POST' as const };
  return {
    kind: 'local',
    read: (context, signal) =>
      requestJson({
        ...options,
        signal,
        endpoint: controlEndpoint + '/query',
        body: MessageBoxCallListRequest.parse({ contexts: [context] }),
        schema: MessageBoxCallListResponse,
      }),
    command: (request, signal) =>
      requestJson({
        ...options,
        signal,
        endpoint: controlEndpoint,
        body: MessageBoxCallControlRequest.parse(request),
        schema: MessageBoxCallResponse,
      }),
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

export function selectCall(
  response: MessageBoxCallListResponse,
  context: CallContext,
  previous: CallRecord | null,
): CallRecord | null {
  const [account] = response.accounts;
  if (response.accounts.length !== 1 || account?.account_id !== context.account_id)
    throw new HttpFailure('protocol');
  const calls = account.calls.map((call) => requireCallContext(call, context));
  const live = calls.filter((call) => call.state !== 'ended' && call.state !== 'failed');
  if (live.length > 1) throw new HttpFailure('protocol');
  return live[0] ?? calls.find((call) => call.id === previous?.id) ?? null;
}

export function canUseMicrophone(port: CallPort): boolean {
  return (
    port.kind === 'synthetic' &&
    !!port.openMedia &&
    globalThis.isSecureContext &&
    typeof navigator.mediaDevices !== 'undefined' &&
    typeof navigator.mediaDevices.getUserMedia === 'function'
  );
}

export async function openCallMicrophone(input: {
  port: CallPort;
  call: CallRecord;
  context: CallContext;
  signal: AbortSignal;
  onLost: () => void;
  checkCurrent: () => void;
}): Promise<(muted: boolean) => void> {
  const { port, call, context, signal, onLost } = input;
  if (!canUseMicrophone(port) || port.kind !== 'synthetic' || !port.openMedia)
    throw new HttpFailure('configuration');
  signal.throwIfAborted();
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const tracks = stream.getTracks();
  const stop = () => {
    for (const track of tracks) track.stop();
  };
  stopOnAbort(signal, stop);
  signal.throwIfAborted();
  const liveAudio = () =>
    tracks.some((track) => track.kind === 'audio' && track.readyState === 'live');
  if (!liveAudio()) throw new DOMException('No live audio', 'NotFoundError');
  for (const track of tracks) {
    track.enabled = false;
    track.addEventListener('ended', onLost, { signal, once: true });
  }
  input.checkCurrent();
  signal.throwIfAborted();
  const media = await port.openMedia({ context, call, stream, signal });
  stopOnAbort(signal, () => {
    media.close();
  });
  signal.throwIfAborted();
  media.lost.addEventListener('abort', onLost, { signal, once: true });
  if (media.lost.aborted || !liveAudio()) onLost();
  signal.throwIfAborted();
  return (muted) => {
    for (const track of tracks) track.enabled = !muted;
  };
}

function stopOnAbort(signal: AbortSignal, stop: () => void): void {
  if (signal.aborted) stop();
  else signal.addEventListener('abort', stop, { once: true });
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

export function needsMicrophone(action: Action | 'renew'): action is 'start' | 'answer' {
  return action === 'start' || action === 'answer';
}

export function allowsCallAction(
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

export function microphoneFailure(error: unknown): string {
  if (error instanceof DOMException && error.name === 'NotAllowedError')
    return 'Доступ к микрофону отклонён.';
  if (error instanceof DOMException && error.name === 'NotFoundError') return 'Микрофон не найден.';
  return 'Микрофон или аудиоканал недоступен.';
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
