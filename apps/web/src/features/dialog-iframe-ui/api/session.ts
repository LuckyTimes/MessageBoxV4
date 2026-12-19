import {
  MessageBoxDeletionCommandRequest,
  MessageBoxDeletionCommandResponse,
  MessageBoxDeletionPreviewResponse,
  MessageBoxMarkReadRequest,
  MessageBoxMarkReadResponse,
  MessageBoxSessionCommandRequest,
  MessageBoxSessionCommandResponse,
  MessageBoxSessionStateResponse,
} from '@app/contracts';
import { HttpFailure, requestJson } from '#shared/api';
import { resourceRequest } from './requests';
import type { DialogProjection } from '../model/projection';

export type Preview = MessageBoxDeletionPreviewResponse;
export type Deletion = MessageBoxDeletionCommandRequest['operation'];
export type SessionChange = 'start' | 'takeover' | 'close' | 'resume';
interface Target {
  projection: DialogProjection;
  signal: AbortSignal;
}

function endpoint({ scope }: DialogProjection, path: string) {
  return '/v1/subjects/' + scope.subjectId + '/' + path;
}

function checkSubject(projection: DialogProjection, id: string) {
  if (id !== projection.scope.subjectId) throw new HttpFailure('protocol');
}

export async function readSession({
  projection,
  signal,
}: Target): Promise<MessageBoxSessionStateResponse> {
  const result = await requestJson({
    ...resourceRequest(projection, signal),
    endpoint: endpoint(projection, 'session'),
    schema: MessageBoxSessionStateResponse,
  });
  checkSubject(projection, result.subject_id);
  return result;
}

export async function changeSession(
  target: Target,
  action: SessionChange,
  groupId?: string,
): Promise<MessageBoxSessionStateResponse> {
  const { projection, signal } = target;
  const { current } = projection.data;
  const active = current.responsibility;
  const body = MessageBoxSessionCommandRequest.parse({
    action: action === 'resume' ? 'start' : action,
    idempotency_key: crypto.randomUUID(),
    expected_version: current.subject_version,
    expected_assignment_version: current.assignment_version,
    dialog_generation: current.dialog_generation,
    ...(active?.state === 'active' && { session_id: active.session_id }),
    ...(groupId && { group_id: groupId }),
    ...(action === 'resume' && { resume_archived: true }),
  });
  const result = await requestJson({
    ...resourceRequest(projection, signal),
    method: 'POST',
    endpoint: endpoint(projection, 'session-commands'),
    schema: MessageBoxSessionCommandResponse,
    body,
  });
  checkSubject(projection, result.outcome.subject_id);
  checkSubject(projection, result.current.subject_id);
  return result.current;
}

export async function previewDeletion(
  { projection, signal }: Target,
  operation: Deletion,
): Promise<Preview> {
  const result = await requestJson({
    ...resourceRequest(projection, signal),
    endpoint: endpoint(projection, 'deletion-preview?operation=' + operation),
    schema: MessageBoxDeletionPreviewResponse,
  });
  checkSubject(projection, result.subject_id);
  const { current } = projection.data;
  if (
    result.subject_version !== current.subject_version ||
    result.assignment_version !== current.assignment_version ||
    result.dialog_generation !== current.dialog_generation ||
    !result.available_operations.includes(operation)
  )
    throw new HttpFailure('protocol', 409);
  return result;
}

export function deletionIntent(
  preview: Preview,
  operation: Deletion,
): MessageBoxDeletionCommandRequest {
  return MessageBoxDeletionCommandRequest.parse({
    operation,
    idempotency_key: crypto.randomUUID(),
    deletion_version: preview.deletion_version,
  });
}

export async function deleteDialog(
  { projection, signal }: Target,
  body: MessageBoxDeletionCommandRequest,
  readOnly: boolean,
): Promise<MessageBoxDeletionCommandResponse> {
  const options = readOnly
    ? {
        endpoint: endpoint(projection, 'deletion-command-outcome'),
        originalSendKey: btoa(body.idempotency_key),
      }
    : {
        endpoint: endpoint(projection, 'deletion-commands'),
        method: 'POST' as const,
        body,
      };
  const result = await requestJson({
    ...resourceRequest(projection, signal),
    ...options,
    schema: MessageBoxDeletionCommandResponse,
  });
  checkSubject(projection, result.outcome.subject_id);
  if (result.outcome.operation !== body.operation) throw new HttpFailure('protocol');
  return result;
}

export async function markVisible({ projection, signal }: Target, id: string): Promise<boolean> {
  const { current } = projection.data;
  if (current.responsibility?.state !== 'active') throw new HttpFailure('closed');
  const sessionId = current.responsibility.session_id;
  const result = await requestJson({
    ...resourceRequest(projection, signal),
    endpoint: endpoint(projection, 'read'),
    method: 'POST',
    schema: MessageBoxMarkReadResponse,
    body: MessageBoxMarkReadRequest.parse({
      session_id: sessionId,
      expected_assignment_version: current.assignment_version,
      dialog_generation: current.dialog_generation,
      message_ids: [id],
    }),
  });
  checkSubject(projection, result.subject_id);
  if (
    result.session_id !== sessionId ||
    result.accepted_message_ids.some((message) => message !== id)
  )
    throw new HttpFailure('protocol');
  return result.accepted_message_ids.includes(id);
}

export async function waitUntil(signal: AbortSignal, timer: AbortSignal): Promise<void> {
  const wait = AbortSignal.any([signal, timer]);
  if (!wait.aborted)
    await new Promise<Event>((resolve) => {
      wait.addEventListener('abort', resolve, { once: true });
    });
  signal.throwIfAborted();
}

export async function retryBusyRead<T>(load: () => Promise<T>, signal: AbortSignal): Promise<T> {
  try {
    return await load();
  } catch (error) {
    if (!(error instanceof HttpFailure) || error.code !== 'TRANSACTION_BUSY') throw error;
    await waitUntil(signal, AbortSignal.timeout(250));
    return load();
  }
}
