import {
  MessageBoxChannelConsentRequest,
  MessageBoxChannelConsentResponse,
  MessageBoxDeletionCommandRequest,
  MessageBoxDeletionCommandResponse,
  MessageBoxDeletionPreviewResponse,
  MessageBoxSessionCommandRequest,
  MessageBoxSessionCommandResponse,
  MessageBoxTransferRequest,
  MessageBoxTransferResponse,
  MessageBoxTransferStateResponse,
  MessageBoxUuid,
} from '@app/contracts';
import type { MessageBoxSessionStateResponse } from '@app/contracts';
import { HttpFailure, requestJson, type Credentials } from '#shared/api';
import type { SessionContext } from '../index';

export type SessionOptions = Readonly<{
  transfer: MessageBoxTransferStateResponse;
  deletion: MessageBoxDeletionPreviewResponse | null;
}>;

export type DeletionOperation = MessageBoxDeletionCommandRequest['operation'];
export type SessionAction = 'start' | 'claim' | 'end' | 'resume';

export type SessionChoice =
  | Readonly<{ kind: 'session'; action: SessionAction; groupId?: string }>
  | Readonly<{ kind: 'transfer'; groupId: string }>
  | Readonly<{ kind: 'deletion'; operation: DeletionOperation; deletionVersion: string }>
  | Readonly<{
      kind: 'consent';
      channel: NonNullable<SessionContext['channel']>;
      sessionId: string;
    }>;

type Intent =
  | Readonly<{ endpoint: 'session-commands'; body: Readonly<MessageBoxSessionCommandRequest> }>
  | Readonly<{ endpoint: 'transfers'; body: Readonly<MessageBoxTransferRequest> }>
  | Readonly<{ endpoint: 'deletion-commands'; body: Readonly<MessageBoxDeletionCommandRequest> }>
  | Readonly<{ endpoint: 'channel-consents'; body: Readonly<MessageBoxChannelConsentRequest> }>;

export type ChangedSession = Readonly<{
  kind: 'changed';
  current: MessageBoxSessionStateResponse | null;
  isArchived: boolean;
}>;

export type SessionResult =
  | ChangedSession
  | Readonly<{ kind: 'revoked' }>
  | Readonly<{ kind: 'consent'; consent: MessageBoxChannelConsentResponse }>;

export type SubjectRevision = Pick<
  MessageBoxSessionStateResponse,
  'subject_id' | 'subject_version' | 'assignment_version' | 'dialog_generation'
>;

function sameRevision(left: SubjectRevision, right: SubjectRevision): boolean {
  return (
    left.subject_id === right.subject_id &&
    left.subject_version === right.subject_version &&
    left.assignment_version === right.assignment_version &&
    left.dialog_generation === right.dialog_generation
  );
}

export function subjectPath(id: string): string {
  return '/v1/subjects/' + encodeURIComponent(MessageBoxUuid.parse(id).toLowerCase()) + '/';
}

function credentials(scope: SessionContext['scope'], csrf?: string): Credentials {
  return scope.cabinet?.credentials() ?? { mode: 'local', csrf };
}
export async function readDeletionPreview(
  { scope, current }: SessionContext,
  signal: AbortSignal,
  operation: DeletionOperation,
): Promise<MessageBoxDeletionPreviewResponse> {
  const preview = await requestJson({
    scope,
    signal,
    credentials: credentials(scope),
    endpoint:
      subjectPath(current.subject_id) +
      'deletion-preview' +
      (operation === 'purge' ? '?operation=purge' : ''),
    schema: MessageBoxDeletionPreviewResponse,
  });
  if (!sameRevision(current, preview)) throw new HttpFailure('protocol', 409);
  if (!preview.available_operations.includes(operation)) throw new HttpFailure('protocol');
  return preview;
}

export async function readSessionOptions(
  context: SessionContext,
  signal: AbortSignal,
): Promise<SessionOptions> {
  const { scope, session, current } = context;
  const options = {
    scope,
    signal,
    credentials: credentials(scope),
  };
  const transferRead = requestJson({
    ...options,
    endpoint: subjectPath(current.subject_id) + 'transfer-state',
    schema: MessageBoxTransferStateResponse,
  });
  const [transfer, deletion] = await Promise.all([
    transferRead,
    session.principal.role === 'tenant_admin'
      ? readDeletionPreview(context, signal, 'archive')
      : null,
  ]);
  if (!sameRevision(current, transfer.current)) throw new HttpFailure('protocol', 409);
  return { transfer, deletion };
}

function sessionBody(
  current: MessageBoxSessionStateResponse,
  choice: Extract<SessionChoice, { kind: 'session' }>,
  idempotencyKey: string,
): MessageBoxSessionCommandRequest {
  const actions = { start: 'start', claim: 'takeover', end: 'close', resume: 'start' } as const;
  const active = current.responsibility?.state === 'active' ? current.responsibility : null;
  return MessageBoxSessionCommandRequest.parse({
    action: actions[choice.action],
    idempotency_key: idempotencyKey,
    expected_version: current.subject_version,
    expected_assignment_version: current.assignment_version,
    dialog_generation: current.dialog_generation,
    ...(active ? { session_id: active.session_id } : {}),
    ...(choice.groupId ? { group_id: choice.groupId } : {}),
    ...(choice.action === 'resume' ? { resume_archived: true } : {}),
  });
}

function frozen<T extends Intent>(intent: T): Readonly<T> {
  Object.freeze(intent.body);
  return Object.freeze(intent);
}

export function freezeIntent(
  current: MessageBoxSessionStateResponse,
  choice: SessionChoice,
): Intent {
  const idempotencyKey = Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
  const revision = {
    expected_assignment_version: current.assignment_version,
    dialog_generation: current.dialog_generation,
  };
  switch (choice.kind) {
    case 'session':
      return frozen({
        endpoint: 'session-commands',
        body: sessionBody(current, choice, idempotencyKey),
      });
    case 'transfer':
      return frozen({
        endpoint: 'transfers',
        body: MessageBoxTransferRequest.parse({
          ...revision,
          idempotency_key: idempotencyKey,
          expected_version: current.subject_version,
          target_group_id: choice.groupId,
        }),
      });
    case 'consent':
      return frozen({
        endpoint: 'channel-consents',
        body: MessageBoxChannelConsentRequest.parse({
          ...revision,
          idempotency_key: idempotencyKey,
          session_id: choice.sessionId,
          account_id: choice.channel.accountId,
          conversation_id: choice.channel.conversationId,
        }),
      });
    case 'deletion':
      return frozen({
        endpoint: 'deletion-commands',
        body: MessageBoxDeletionCommandRequest.parse({
          operation: choice.operation,
          idempotency_key: idempotencyKey,
          deletion_version: choice.deletionVersion,
        }),
      });
  }
}

function changedSession(
  before: SubjectRevision,
  { current, outcome }: MessageBoxSessionCommandResponse,
  generation: number,
): ChangedSession {
  if (
    outcome.subject_id !== before.subject_id ||
    outcome.version !== before.subject_version + 1 ||
    current.subject_id !== before.subject_id ||
    current.subject_version !== outcome.version ||
    current.dialog_generation !== generation
  ) {
    throw new HttpFailure('protocol');
  }
  return { kind: 'changed', current, isArchived: false };
}

export function verifyDeletion(
  before: SubjectRevision,
  operation: DeletionOperation,
  { current, outcome }: MessageBoxDeletionCommandResponse,
): boolean {
  const version = before.subject_version + 1;
  const generation = before.dialog_generation + 1;
  const isOriginal = current.subject_version === version;
  if (
    outcome.subject_id !== before.subject_id ||
    outcome.operation !== operation ||
    outcome.applied_subject_version !== version ||
    outcome.applied_dialog_generation !== generation ||
    current.subject_version < version ||
    current.dialog_generation < generation ||
    (isOriginal && (!current.archived || current.dialog_generation !== generation))
  )
    throw new HttpFailure('protocol');
  return isOriginal;
}

export type SessionCommand = Readonly<{
  context: SessionContext;
  intent: Intent;
  signal: AbortSignal;
}>;

export async function sendSessionIntent(input: SessionCommand): Promise<SessionResult> {
  const { context, intent, signal } = input;
  const { scope, session } = context;
  const current = { ...context.current };
  const options = {
    scope,
    signal,
    method: 'POST' as const,
    endpoint: subjectPath(current.subject_id) + intent.endpoint,
    body: intent.body,
    credentials: credentials(scope, session.csrfToken),
  };
  switch (intent.endpoint) {
    case 'session-commands': {
      const response = await requestJson({ ...options, schema: MessageBoxSessionCommandResponse });
      const generation = current.dialog_generation + (intent.body.resume_archived ? 1 : 0);
      return changedSession(current, response, generation);
    }
    case 'transfers': {
      const response = await requestJson({ ...options, schema: MessageBoxTransferResponse });
      return response.status === 'access_revoked'
        ? { kind: 'revoked' }
        : changedSession(current, response, current.dialog_generation);
    }
    case 'deletion-commands': {
      const response = await requestJson({ ...options, schema: MessageBoxDeletionCommandResponse });
      const isArchived = verifyDeletion(current, intent.body.operation, response);
      return { kind: 'changed', current: null, isArchived };
    }
    case 'channel-consents': {
      const consent = await requestJson({ ...options, schema: MessageBoxChannelConsentResponse });
      if (
        consent.account_id !== intent.body.account_id ||
        consent.assignment_version !== intent.body.expected_assignment_version
      ) {
        throw new HttpFailure('protocol');
      }
      return { kind: 'consent', consent };
    }
  }
}

export type Completed =
  SessionResult | Readonly<{ kind: 'busy' | 'conflict' | 'rejected' | 'unknown' }>;
export function isAccessDenied(error: unknown): boolean {
  return error instanceof HttpFailure && [401, 403, 404].includes(error.status ?? 0);
}

export function isSessionConflict(error: unknown): error is HttpFailure & { status: 409 } {
  return error instanceof HttpFailure && error.status === 409;
}

export function isSessionBusy(error: unknown): boolean {
  return isSessionConflict(error) && error.code === 'TRANSACTION_BUSY';
}

export async function completeSessionIntent(send: () => Promise<Completed>): Promise<Completed> {
  try {
    return await send();
  } catch (error) {
    if (isAccessDenied(error)) return { kind: 'revoked' };
    if (error instanceof HttpFailure && error.kind === 'http') {
      if (error.code === 'COMMAND_OUTCOME_UNKNOWN') return { kind: 'unknown' };
      if (isSessionBusy(error)) return { kind: 'busy' };
      if (isSessionConflict(error)) return { kind: 'conflict' };
      if (error.status === 400 || error.status === 422) return { kind: 'rejected' };
    }
    return { kind: 'unknown' };
  }
}
