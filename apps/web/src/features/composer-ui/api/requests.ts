import {
  AttachmentUploadControl,
  AttachmentUploadResponse,
  MessageBoxDeliveryParams,
  MessageBoxDeliveryResponse,
  MessageBoxDeliveryRetryRequest,
  MessageBoxDeliveryRetryResponse,
  MessageBoxOutgoingCommandRequest,
  MessageBoxOutgoingCommandResponse,
} from '@app/contracts';
import { HttpFailure, requestJson } from '#shared/api';
import type {
  ComposerWorkspaceAccess,
  ComposerRetryMessage,
  ComposerReplyContext,
  PrepareDocument,
  PreparedVoice,
} from '..';

type Transport = Readonly<{ access: ComposerWorkspaceAccess; signal: AbortSignal }>;
export type ConfirmedCommand =
  | Readonly<{ kind: 'send'; response: MessageBoxOutgoingCommandResponse }>
  | Readonly<{ kind: 'retry'; response: MessageBoxDeliveryRetryResponse }>;

export type CommandLock =
  | Readonly<{ kind: 'conflict'; refreshVersion: number }>
  | Readonly<{ kind: 'retry'; messageId: string; attemptId: string; initialAttemptId: string }>;

export type CommandFailure =
  'access-lost' | 'conflict' | 'unknown' | 'invalid' | 'rate-limit' | 'unavailable';

function commandFields(reply: ComposerReplyContext, intent: CommandIntent) {
  const prepared = intent.kind === 'send' ? intent.prepared : undefined;
  return {
    subject_id: reply.subjectId,
    account_id: reply.accountId,
    conversation_id: reply.conversationId,
    session_id: reply.sessionId,
    expected_version: reply.subjectVersion,
    expected_assignment_version: reply.assignmentVersion,
    dialog_generation: reply.dialogGeneration,
    idempotency_key: prepared?.idempotencyKey ?? crypto.randomUUID(),
  };
}

export type OriginalSend = Readonly<ReturnType<typeof commandFields>>;
type CommandFields = OriginalSend &
  Pick<MessageBoxOutgoingCommandRequest, 'consent_id' | 'consent_version'>;

function transport({ access, signal }: Transport) {
  const credentials =
    access.scope.cabinet?.credentials() ??
    ({ mode: 'local', csrf: access.session.csrfToken } as const);
  return { scope: access.scope, signal, credentials };
}

function messagePath(messageId: string): string {
  const parsed = MessageBoxDeliveryParams.safeParse({ messageId });
  if (!parsed.success) throw new HttpFailure('configuration');
  return '/v1/messages/' + parsed.data.messageId;
}

async function postSend(
  connection: Transport,
  fields: CommandFields,
  text: string,
  attachmentId: string | null,
): Promise<CommandResult> {
  const parsed = MessageBoxOutgoingCommandRequest.safeParse({
    ...fields,
    text: text || null,
    attachment_ids: attachmentId === null ? [] : [attachmentId],
  });
  if (!parsed.success) throw new HttpFailure('configuration');
  const response = await requestJson({
    ...transport(connection),
    endpoint: '/v1/messages',
    method: 'POST',
    body: parsed.data,
    schema: MessageBoxOutgoingCommandResponse,
  });
  if (response.status === 'unknown') return { kind: 'failed', failure: 'unknown' };
  return { kind: 'send', response };
}

export function readOriginalSend(
  connection: Transport,
  original: OriginalSend,
): Promise<MessageBoxOutgoingCommandResponse> {
  const { idempotency_key: idempotencyKey, ...selectors } = original;
  const query = new URLSearchParams(
    Object.entries(selectors).map(([name, value]) => [name, String(value)]),
  );
  const bytes = new TextEncoder().encode(idempotencyKey);
  const encoded = btoa(String.fromCharCode(...bytes)).replace(/=+$/u, '');
  const originalSendKey = encoded.replace(/[+/]/gu, (char) => (char === '+' ? '-' : '_'));
  return requestJson({
    ...transport(connection),
    endpoint: '/v1/messages/outgoing-outcome?' + query.toString(),
    originalSendKey,
    schema: MessageBoxOutgoingCommandResponse,
  });
}

export async function readDelivery(
  connection: Transport,
  id: string,
): Promise<MessageBoxDeliveryResponse> {
  const current = await requestJson({
    ...transport(connection),
    endpoint: messagePath(id) + '/delivery',
    schema: MessageBoxDeliveryResponse,
  });
  if (current.message_id !== id) throw new HttpFailure('protocol');
  return current;
}

async function postRetry(
  connection: Transport,
  fields: CommandFields,
  { messageId, attemptId, initialAttemptId }: Extract<CommandIntent, { kind: 'retry' }>,
): Promise<ConfirmedCommand> {
  const parsed = MessageBoxDeliveryRetryRequest.safeParse({
    ...fields,
    expected_attempt_id: attemptId,
  });
  if (!parsed.success) throw new HttpFailure('configuration');
  const response = await requestJson({
    ...transport(connection),
    endpoint: messagePath(messageId) + '/retry',
    method: 'POST',
    body: parsed.data,
    schema: MessageBoxDeliveryRetryResponse,
  });
  if (
    response.message_id !== messageId ||
    response.initial_attempt_id !== initialAttemptId ||
    response.retry_attempt_id === attemptId
  ) {
    throw new HttpFailure('protocol');
  }
  return { kind: 'retry', response };
}

async function prepareAttachment(
  connection: Transport,
  reply: ComposerReplyContext,
  intent: CommandIntent,
  prepareDocument: PrepareDocument | undefined,
): Promise<string | null> {
  if (intent.kind === 'retry') return null;
  if (intent.prepared) return intent.prepared.uploadId;
  const { file } = intent;
  if (!file) return null;
  if (!prepareDocument) throw new HttpFailure('configuration');
  const control = Object.freeze(
    AttachmentUploadControl.parse({
      key: crypto.randomUUID(),
      kind: 'document',
      session_id: reply.sessionId,
      dialog_generation: reply.dialogGeneration,
      assignment_version: reply.assignmentVersion,
    }),
  );
  const prepared = await prepareDocument({ ...connection, reply, file, control });
  connection.signal.throwIfAborted();
  const upload = AttachmentUploadResponse.safeParse(prepared.upload);
  if (
    !upload.success ||
    AttachmentUploadControl.keyof().options.some(
      (field) => control[field] !== prepared.control[field],
    )
  )
    throw new HttpFailure('protocol');
  return checkedDocumentId(upload.data, reply.subjectId, file.size);
}

function checkedDocumentId(upload: AttachmentUploadResponse, subject: string, size: number) {
  if (upload.subject_id !== subject || upload.message_id !== null)
    throw new HttpFailure('protocol');
  if (upload.kind !== 'document' || upload.state !== 'uploaded' || upload.bytes !== size)
    throw new HttpFailure('protocol');
  return upload.id;
}

const knownRejections = new Map<number, CommandFailure>([
  [400, 'invalid'],
  [413, 'invalid'],
  [422, 'invalid'],
  [409, 'conflict'],
  [429, 'rate-limit'],
]);

function rejectedCommand(error: HttpFailure): CommandFailure {
  if (error.code === 'COMMAND_OUTCOME_UNKNOWN') return 'unknown';
  if (error.status === 503 && error.code === 'DEPENDENCY_UNAVAILABLE') return 'unavailable';
  return knownRejections.get(error.status ?? 0) ?? 'unknown';
}

export function commandFailure(error: unknown, originalRead = false): CommandFailure {
  if (!(error instanceof HttpFailure)) return 'unknown';
  if (
    [401, 403].includes(error.status ?? 0) ||
    (!originalRead && error.status === 404) ||
    error.code === 'SCOPE_CHANGED'
  )
    return 'access-lost';
  if (error.kind === 'http') return rejectedCommand(error);
  return ['configuration', 'closed'].includes(error.kind) ? 'invalid' : 'unknown';
}

export type CommandIntent =
  | Readonly<{ kind: 'send'; text: string; file: File | null; prepared?: PreparedVoice }>
  | Readonly<{ kind: 'retry'; messageId: string; attemptId: string; initialAttemptId: string }>;

export type WriteFailure = CommandFailure | 'prepare-failed';
export type CommandResult =
  ConfirmedCommand | { kind: 'failed'; failure: WriteFailure } | { kind: 'superseded' };
type CommandRequest = Transport &
  Readonly<{
    reply: ComposerReplyContext;
    intent: CommandIntent;
    prepareDocument: PrepareDocument | undefined;
    begin: (original: OriginalSend | null) => boolean;
  }>;

export async function executeCommand(request: CommandRequest): Promise<CommandResult> {
  const { access, signal, reply, intent, prepareDocument, begin } = request;
  const connection = { access, signal };
  let posted = false;
  try {
    const original = Object.freeze(commandFields(reply, intent));
    const fields = {
      ...original,
      ...(reply.consent && {
        consent_id: reply.consent.consent_id,
        consent_version: reply.consent.consent_version,
      }),
    };
    const attachmentId = await prepareAttachment(connection, reply, intent, prepareDocument);
    signal.throwIfAborted();
    if (!begin(intent.kind === 'send' ? original : null)) return { kind: 'superseded' };
    posted = true;
    return intent.kind === 'send'
      ? await postSend(connection, fields, intent.text, attachmentId)
      : await postRetry(connection, fields, intent);
  } catch (error) {
    const failure = commandFailure(error);
    return {
      kind: 'failed',
      failure: !posted && failure === 'unknown' ? 'prepare-failed' : failure,
    };
  }
}

export function fileProblem(file: File, policy: DocumentPolicy | null): string | null {
  if (!policy) return 'Отправка документов недоступна.';
  if (!file.size || file.size > policy.bytes) return 'Недопустимый размер файла.';
  if (!policy.types.includes(file.type)) return 'Этот тип файла не поддерживается.';
  if (!file.name.trim() || file.name.length > 255) return 'Недопустимое имя файла.';
  return null;
}

export function fitsText(text: string, limit: number): boolean {
  return text.isWellFormed() && !text.includes('\0') && Array.from(text.trim()).length <= limit;
}
export type DocumentPolicy = Readonly<{ bytes: number; types: readonly string[] }>;

type RetryRow = Pick<ComposerRetryMessage, 'id' | 'status'>;

export function deliveryKey(
  fence: string | null,
  row: RetryRow | null,
  lock: CommandLock | undefined,
): string | null {
  if (!fence || !row) return null;
  if (lock?.kind === 'retry' && lock.messageId !== row.id) return null;
  return JSON.stringify([fence, row.id, row.status]);
}

export function retryHasAdvanced(
  lock: CommandLock | undefined,
  delivery: MessageBoxDeliveryResponse,
): boolean {
  return (
    lock?.kind === 'retry' &&
    lock.messageId === delivery.message_id &&
    lock.initialAttemptId === delivery.initial_attempt_id &&
    lock.attemptId !== delivery.current_attempt_id
  );
}

export function canRetry(
  delivery: MessageBoxDeliveryResponse | null,
  row: RetryRow | null,
): boolean {
  return (
    !!delivery &&
    row?.status === 'failed' &&
    delivery.status === 'failed' &&
    delivery.current_attempt_status === 'failed' &&
    delivery.retryable &&
    delivery.retry_eligible &&
    !delivery.conflict
  );
}

export function retryIntent(delivery: MessageBoxDeliveryResponse): CommandIntent {
  return {
    kind: 'retry',
    messageId: delivery.message_id,
    attemptId: delivery.current_attempt_id,
    initialAttemptId: delivery.initial_attempt_id,
  };
}

export function validateDraft(
  { text, file }: Readonly<{ text: string; file: File | null }>,
  limit: number,
  policy: DocumentPolicy | null,
): { textError: string | null; fileError: string | null; isSendable: boolean } {
  const textError = fitsText(text, limit) ? null : 'Текст недопустим или превышает лимит.';
  const fileError = file && fileProblem(file, policy);
  return { textError, fileError, isSendable: !textError && !fileError && !!(text.trim() || file) };
}
