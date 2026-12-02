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
import type {
  MessageBoxLocalSessionResponse,
  MessageBoxSessionStateResponse,
} from '@app/contracts';
import { HttpFailure, requestJson } from '#shared/api';
import type { AccessScope } from '#shared/api';

type CabinetSession = Extract<MessageBoxLocalSessionResponse, { state: 'authenticated' }>;
type SessionChannel = Readonly<{ accountId: string; conversationId: string; label: string }>;

export type SessionContext = Readonly<{
  scope: AccessScope;
  session: CabinetSession;
  current: MessageBoxSessionStateResponse;
  channel: SessionChannel | null;
  refreshVersion: number;
  isStale: boolean;
  subjectLabel?: string;
}>;

export type SessionOptions = Readonly<{
  transfer: MessageBoxTransferStateResponse;
  deletion: MessageBoxDeletionPreviewResponse | null;
}>;

export type SessionAction = 'start' | 'claim' | 'end' | 'resume';

export type SessionChoice =
  | Readonly<{ kind: 'session'; action: SessionAction; groupId?: string }>
  | Readonly<{ kind: 'transfer'; groupId: string }>
  | Readonly<{ kind: 'archive'; deletionVersion: string }>
  | Readonly<{ kind: 'consent'; channel: SessionChannel; sessionId: string }>;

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

type SubjectRevision = Pick<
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

function subjectPath(id: string): string {
  return '/v1/subjects/' + encodeURIComponent(MessageBoxUuid.parse(id).toLowerCase()) + '/';
}

export async function readSessionOptions(
  { scope, session, current }: SessionContext,
  signal: AbortSignal,
): Promise<SessionOptions> {
  const prefix = subjectPath(current.subject_id);
  const options = { scope, signal, credentials: { mode: 'local' } as const };
  const [transfer, deletion] = await Promise.all([
    requestJson({
      ...options,
      endpoint: prefix + 'transfer-state',
      schema: MessageBoxTransferStateResponse,
    }),
    session.principal.role === 'tenant_admin'
      ? requestJson({
          ...options,
          endpoint: prefix + 'deletion-preview',
          schema: MessageBoxDeletionPreviewResponse,
        })
      : null,
  ]);
  if (!sameRevision(current, transfer.current) || (deletion && !sameRevision(current, deletion))) {
    throw new HttpFailure('protocol', 409);
  }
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
    case 'archive':
      return frozen({
        endpoint: 'deletion-commands',
        body: MessageBoxDeletionCommandRequest.parse({
          operation: 'archive',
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

function changedArchive(
  before: SubjectRevision,
  { current, outcome }: MessageBoxDeletionCommandResponse,
): ChangedSession {
  if (
    outcome.subject_id !== before.subject_id ||
    outcome.applied_subject_version !== before.subject_version + 1 ||
    outcome.applied_dialog_generation !== before.dialog_generation + 1 ||
    current.subject_version !== outcome.applied_subject_version ||
    current.dialog_generation !== outcome.applied_dialog_generation ||
    !current.archived
  ) {
    throw new HttpFailure('protocol');
  }
  return { kind: 'changed', current: null, isArchived: true };
}

export async function sendSessionIntent(input: {
  context: SessionContext;
  intent: Intent;
  signal: AbortSignal;
}): Promise<SessionResult> {
  const { context, intent, signal } = input;
  const { scope, session } = context;
  const current = { ...context.current };
  const options = {
    scope,
    signal,
    method: 'POST' as const,
    endpoint: subjectPath(current.subject_id) + intent.endpoint,
    body: intent.body,
    credentials: { mode: 'local', csrf: session.csrfToken } as const,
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
      return changedArchive(current, response);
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

export function sessionSubjectKey({ session: { principal }, current }: SessionContext): string {
  return JSON.stringify([principal.tenantId, principal.userId, current.subject_id]);
}

export function sessionContextKey(context: SessionContext): string {
  const {
    scope,
    current,
    session: { principal },
    channel,
    refreshVersion,
    isStale,
  } = context;
  return JSON.stringify([
    sessionSubjectKey(context),
    scope.identity,
    principal.membershipId,
    principal.sessionId,
    principal.role,
    principal.hasOwnerGrant,
    principal.membershipRevision,
    principal.authRevision,
    principal.credentialRevision,
    current.subject_version,
    current.assignment_version,
    current.dialog_generation,
    channel?.accountId,
    channel?.conversationId,
    refreshVersion,
    isStale,
  ]);
}

export type Completed =
  | SessionResult
  | Readonly<{ kind: 'busy' | 'conflict' | 'rejected' | 'unknown' }>;
export function isAccessDenied(error: unknown): boolean {
  return error instanceof HttpFailure && [401, 403, 404].includes(error.status ?? 0);
}

export function isSessionConflict(error: unknown): error is HttpFailure & { status: 409 } {
  return error instanceof HttpFailure && error.status === 409;
}

export function isSessionBusy(error: unknown): boolean {
  return isSessionConflict(error) && error.code === 'TRANSACTION_BUSY';
}

export async function completeSessionIntent(
  send: () => Promise<SessionResult>,
): Promise<Completed> {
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
