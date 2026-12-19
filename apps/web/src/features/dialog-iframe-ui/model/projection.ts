import {
  MessageBoxOutgoingCommandRequest,
  MessageBoxOutgoingCommandResponse,
  type MessageBoxChannelConsentResponse,
  type MessageBoxHistoryEntryWithCalls,
  type MessageBoxHistoryMessage,
  type MessageBoxHistoryQuery,
  type MessageBoxHistoryResponseWithCalls,
} from '@app/contracts';
import { HttpFailure, requestJson } from '#shared/api';
import { resourceRequest, type DialogChannel } from '../api/requests';
import type { DialogScope, DialogSnapshot, DialogTransport } from '../api/requests';

export type Status = 'loading' | 'ready' | 'stale' | 'denied' | 'expired' | 'error';
export type CloseStatus = Extract<Status, 'denied' | 'expired' | 'error'>;
export type CleanupReason =
  'scope-change' | 'conflict' | 'watchdog' | 'denied' | 'expired' | 'unmount';
export type Deadline = Readonly<{ wall: number; elapsed: number }>;

export type DialogProjection = Readonly<{
  scope: DialogScope;
  data: DialogSnapshot;
  credentials: DialogTransport['credentials'];
  expiresAt: number;
  canDispatch: () => boolean;
  beginVoice: () => { signal: AbortSignal; finish: () => void } | null;
  transferTargets: DialogSnapshot['targets'];
  transfer: (targetGroupId: string) => boolean;
}>;

export type DialogCleanup = (
  event: Readonly<{ scope: DialogScope; reason: CleanupReason }>,
) => void;
type TransferNotice = 'pending' | 'uncertain' | 'rejected' | 'transferred' | 'revoked' | 'updated';

export type DialogIframeModel = Readonly<{
  status: Status;
  projection: DialogProjection | null;
  transferNotice: TransferNotice | null;
  refresh: () => void;
}>;
export const initialDialogState = {
  status: 'loading',
  projection: null,
  transferNotice: null,
} as const;
export const pollMs = 5_000;
export const watchdogMs = 20_000;

export function deadlineAt(wall: number, current?: Deadline | null): Deadline {
  const elapsed = performance.now() + (wall - Date.now());
  return current
    ? { wall: Math.min(current.wall, wall), elapsed: Math.min(current.elapsed, elapsed) }
    : { wall, elapsed };
}

export function remaining(deadline: Deadline | null): number {
  return deadline
    ? Math.min(deadline.wall - Date.now(), deadline.elapsed - performance.now())
    : Infinity;
}

export type ProjectedChannel = DialogChannel & {
  name: string;
  kind: MessageBoxHistoryMessage['conversation_kind'];
  peer?: MessageBoxHistoryMessage;
};

export function scopedChannels({ data }: DialogProjection): ProjectedChannel[] {
  const channels = new Map<string, ProjectedChannel>();
  for (const candidate of data.candidates)
    channels.set(candidate.conversationId, { ...candidate, kind: 'unknown', name: 'Канал' });
  for (const entry of data.history.items) {
    if (entry.kind !== 'message') continue;
    const { conversation_id: conversationId, conversation_kind: kind, account } = entry;
    const previous = channels.get(conversationId);
    if (previous && previous.accountId !== account.id) continue;
    const incoming =
      kind === 'direct' && entry.direction === 'inbound' && entry.author.kind === 'peer';
    const peer = incoming ? entry : previous?.peer;
    channels.set(conversationId, {
      conversationId,
      accountId: account.id,
      name: account.name,
      kind,
      peer,
    });
  }
  return [...channels.values()];
}

export function historyLabel(item: MessageBoxHistoryEntryWithCalls): string {
  switch (item.kind) {
    case 'message':
      return item.content.text ?? 'Сообщение без текста';
    case 'session_started':
      return 'Сессия началась';
    case 'session_ended':
      return 'Сессия завершилась';
    case 'call_started':
      return item.direction === 'inbound' ? 'Входящий звонок' : 'Исходящий звонок';
    case 'call_ended':
      return {
        completed: 'Звонок завершён',
        local_ended: 'Звонок завершён здесь',
        rejected: 'Звонок отклонён',
        error: 'Ошибка звонка',
        unknown: 'Исход звонка неизвестен',
        interrupted: 'Звонок прерван',
      }[item.outcome];
  }
}

export function replySelection(
  { data, scope }: DialogProjection,
  channel: DialogChannel,
  consent: MessageBoxChannelConsentResponse | null = null,
): {
  subjectId: string;
  sessionId: string;
  accountId: string;
  conversationId: string;
  assignmentVersion: number;
  dialogGeneration: number;
  subjectVersion: number;
  consent: MessageBoxChannelConsentResponse | null;
} | null {
  const { current, candidates, requiresAck } = data;
  const { accountId, conversationId } = channel;
  if (current.responsibility?.state !== 'active') return null;
  if (
    requiresAck &&
    (consent?.account_id !== accountId || consent.assignment_version !== current.assignment_version)
  )
    return null;
  if (!candidates.some((c) => c.accountId === accountId && c.conversationId === conversationId))
    return null;
  return {
    subjectId: scope.subjectId,
    sessionId: current.responsibility.session_id,
    accountId,
    conversationId,
    assignmentVersion: current.assignment_version,
    dialogGeneration: current.dialog_generation,
    subjectVersion: current.subject_version,
    consent: requiresAck ? consent : null,
  };
}

type DialogReplyTarget = NonNullable<ReturnType<typeof replySelection>>;
export type DialogSend = MessageBoxOutgoingCommandRequest;
export type DialogSendStatus =
  | 'idle'
  | 'busy'
  | 'retryable'
  | 'unconfirmed'
  | 'accepted'
  | 'failed'
  | 'invalid'
  | 'denied'
  | 'conflict'
  | 'upload-failed';

export function dialogCommand(
  reply: DialogReplyTarget,
  text: string,
  uploadId: string | null,
  idempotencyKey: string,
): DialogSend {
  return MessageBoxOutgoingCommandRequest.parse({
    subject_id: reply.subjectId,
    account_id: reply.accountId,
    conversation_id: reply.conversationId,
    session_id: reply.sessionId,
    ...(reply.consent && {
      consent_id: reply.consent.consent_id,
      consent_version: reply.consent.consent_version,
    }),
    expected_version: reply.subjectVersion,
    expected_assignment_version: reply.assignmentVersion,
    dialog_generation: reply.dialogGeneration,
    idempotency_key: idempotencyKey,
    text: text || null,
    attachment_ids: uploadId ? [uploadId] : [],
  });
}

async function readOriginal(projection: DialogProjection, body: DialogSend, signal: AbortSignal) {
  const query = new URLSearchParams({
    subject_id: body.subject_id,
    account_id: body.account_id,
    conversation_id: body.conversation_id,
    session_id: body.session_id,
    expected_version: String(body.expected_version),
    expected_assignment_version: String(body.expected_assignment_version),
    dialog_generation: String(body.dialog_generation),
  });
  return requestJson({
    ...resourceRequest(projection, signal),
    endpoint: '/v1/messages/outgoing-outcome?' + query.toString(),
    originalSendKey: btoa(body.idempotency_key),
    schema: MessageBoxOutgoingCommandResponse,
  });
}

function sendResult({ status }: MessageBoxOutgoingCommandResponse): DialogSendStatus {
  if (status === 'unknown') return 'unconfirmed';
  return status === 'failed' ? 'failed' : 'accepted';
}

export function sendFailure(error: unknown): DialogSendStatus {
  if (!(error instanceof HttpFailure)) return 'unconfirmed';
  if (error.code === 'TRANSACTION_BUSY') return 'retryable';
  if ([401, 403, 410].includes(error.status ?? 0)) return 'denied';
  if (error.status === 409) return 'conflict';
  return [400, 404, 413, 422].includes(error.status ?? 0) ? 'invalid' : 'unconfirmed';
}

export async function submitDialogMessage(
  projection: DialogProjection,
  body: DialogSend,
  signal: AbortSignal,
  readOnly: boolean,
): Promise<DialogSendStatus> {
  if (!readOnly) {
    try {
      const result = await requestJson({
        ...resourceRequest(projection, signal),
        endpoint: '/v1/messages',
        method: 'POST',
        body,
        schema: MessageBoxOutgoingCommandResponse,
      });
      if (result.status !== 'unknown') return sendResult(result);
    } catch (error) {
      const failure = sendFailure(error);
      if (failure !== 'unconfirmed') return failure;
    }
  }
  signal.throwIfAborted();
  try {
    return sendResult(await readOriginal(projection, body, signal));
  } catch (error) {
    const failure = sendFailure(error);
    return failure === 'denied' || failure === 'conflict' ? failure : 'unconfirmed';
  }
}

function compareHistory(
  left: MessageBoxHistoryEntryWithCalls,
  right: MessageBoxHistoryEntryWithCalls,
): number {
  for (const [index, order] of left.order_key.entries()) {
    const other = right.order_key[index] ?? '';
    if (order !== other) return order < other ? -1 : 1;
  }
  return 0;
}

export function dialogHistoryKey(item: MessageBoxHistoryEntryWithCalls): string {
  return item.kind + ':' + item.id;
}

export function mergeDialogHistory(
  snapshot: MessageBoxHistoryResponseWithCalls,
  older: MessageBoxHistoryResponseWithCalls | null,
  messenger: MessageBoxHistoryQuery['messenger'],
): MessageBoxHistoryEntryWithCalls[] {
  const entries = new Map<string, MessageBoxHistoryEntryWithCalls>();
  for (const item of [...(older?.items ?? []), ...snapshot.items]) {
    if (!messenger || item.kind !== 'message' || item.account.messenger === messenger)
      entries.set(dialogHistoryKey(item), item);
  }
  return [...entries.values()].sort(compareHistory);
}

export const fileTypes = [
  'application/octet-stream',
  'application/pdf',
  'text/plain',
  'image/png',
  'image/jpeg',
];
export function draftError({ text, file }: { text: string; file: File | null }): string {
  if (!text.isWellFormed() || text.includes('\0') || Array.from(text.trim()).length > 65536)
    return 'Проверьте текст и длину сообщения.';
  if (!file) return '';
  if (!file.size || file.size > 52428800) return 'Выберите непустой файл до 50 МБ.';
  if (!fileTypes.includes(file.type) || !file.name.trim() || file.name.length > 255)
    return 'Проверьте имя и формат файла.';
  return '';
}

export const dialogSendMessage: Record<DialogSendStatus, string> = {
  idle: '',
  busy: 'Проверяем отправку…',
  retryable: 'Диалог занят. Повторите отправку.',
  unconfirmed: 'Результат отправки пока неизвестен.',
  accepted: 'Команда отправки принята.',
  failed: 'Отправка завершилась ошибкой.',
  denied: 'Доступ к диалогу завершён.',
  conflict: 'Диалог изменился. Проверьте адресата и текст.',
  invalid: 'Сервер отклонил отправку.',
  'upload-failed': 'Не удалось подтвердить загрузку файла. Сообщение не отправлено.',
};

export function historyCursor(
  filter: MessageBoxHistoryQuery,
  page: MessageBoxHistoryResponseWithCalls | null,
  fallback: string | null,
): string | null {
  if (page) return page.older_cursor;
  return filter.messenger || filter.include_calls ? null : fallback;
}
