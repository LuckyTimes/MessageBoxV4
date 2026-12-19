import { waitUntil, retryBusyRead } from './api/session';
import {
  MessageBoxDialogExchangeRequest,
  MediaDeliveryStateResponse,
  type MessageBoxHistoryAttachment,
  type MessageBoxHistoryQuery,
  MessageBoxHistoryResponseWithCalls,
} from '@app/contracts';
import { useLayoutEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react';
import { HttpFailure, requestJson, requestPrivateBlob, type PrivateBlob } from '#shared/api';
import { classifyDialogRead, resourceRequest } from './api/requests';
import type { DialogReadContext, DialogScope, DialogScopeChange } from './api/requests';
import { DialogIframeSession } from './model/use-state';
import type { DialogCleanup, DialogIframeModel, DialogProjection } from './model/use-state';

export type {
  DialogCleanup,
  DialogIframeModel,
  DialogIframeSession,
  DialogProjection,
  DialogScope,
} from './model/use-state';
export {
  bindDialog,
  resourceRequest,
  openDialogCommunity,
  readDialogBindTargets,
  readDialogCommunity,
  type DialogChannel,
} from './api/requests';
export { DialogAttachment, ScopedBind, useDialogAttachment } from './ui/View';
export { View as DialogIframeView, type DialogAttachmentProps } from './ui/View';

export function createDialogIframeSession(
  input: MessageBoxDialogExchangeRequest | null,
  entry: 'url' | 'scrubbed' = 'url',
): DialogIframeSession {
  const parsed = MessageBoxDialogExchangeRequest.safeParse(input);
  return new DialogIframeSession(parsed.success ? parsed.data : null, entry);
}

export function useDialogIframe(
  session: DialogIframeSession,
  onCleanup?: DialogCleanup,
): DialogIframeModel {
  const state = useSyncExternalStore(
    session.subscribe,
    session.getSnapshot,
    session.getServerSnapshot,
  );
  useLayoutEffect(() => {
    session.configure(onCleanup);
  }, [session, onCleanup]);
  useLayoutEffect(() => session.attach(), [session]);
  return { ...state, refresh: session.refresh };
}

function historyParameters(query: MessageBoxHistoryQuery): URLSearchParams {
  const parameters = new URLSearchParams();
  if (query.include_calls) parameters.set('include_calls', query.include_calls);
  if (query.messenger) parameters.set('messenger', query.messenger);
  if (query.cursor && query.direction) {
    parameters.set('cursor', query.cursor);
    parameters.set('direction', query.direction);
  }
  return parameters;
}

export async function readDialogHistory(
  context: DialogReadContext,
  query: MessageBoxHistoryQuery,
  signal: AbortSignal,
): Promise<MessageBoxHistoryResponseWithCalls> {
  const response = await requestJson({
    ...resourceRequest(context, signal),
    endpoint: '/v1/dialog-embed/history?' + historyParameters(query).toString(),
    schema: MessageBoxHistoryResponseWithCalls,
  });
  const { scope, data } = context;
  if (
    response.subject_id.toLowerCase() !== scope.subjectId ||
    response.assignment_version !== data.current.assignment_version ||
    response.dialog_generation !== data.current.dialog_generation ||
    response.access_revision !== data.history.access_revision ||
    response.has_more !== Boolean(response.older_cursor) ||
    (query.cursor !== undefined && response.older_cursor === query.cursor)
  ) {
    throw new HttpFailure('protocol');
  }
  return response;
}

const imageTypes = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
const videoTypes = ['video/mp4', 'video/webm'];
const audioTypes = ['audio/ogg', 'audio/wav'];
const documentTypes = ['application/octet-stream', 'application/pdf', 'text/plain'];
const attachmentTypes: Record<MessageBoxHistoryAttachment['kind'], readonly string[]> = {
  document: [...documentTypes, ...imageTypes, ...audioTypes, ...videoTypes],
  image: imageTypes,
  video: videoTypes,
  audio: audioTypes,
  voice: ['audio/ogg'],
  sticker: ['image/png', 'image/webp', 'video/webm', 'application/octet-stream'],
  unsupported: [],
};

export async function readDialogAttachment(
  context: DialogReadContext,
  selection: { messageId: string; attachment: MessageBoxHistoryAttachment },
  signal: AbortSignal,
): Promise<PrivateBlob> {
  const { messageId, attachment } = selection;
  const contentTypes = attachmentTypes[attachment.kind];
  if (!contentTypes.length) throw new HttpFailure('configuration');
  const query =
    '?' +
    new URLSearchParams({
      dialog_generation: String(context.data.current.dialog_generation),
      message_id: messageId,
    }).toString();
  const endpoint = '/v1/dialog-embed/attachments/' + attachment.id;
  const access = resourceRequest(context, signal);
  const metadata = await requestJson({
    ...access,
    endpoint: endpoint + query,
    schema: MediaDeliveryStateResponse,
  });
  if (metadata.id !== attachment.id || metadata.state !== 'available')
    throw new HttpFailure('protocol');
  return requestPrivateBlob({
    ...access,
    endpoint: endpoint + '/content' + query,
    contentTypes,
    maxBytes: 52_428_800,
  });
}

export {
  historyCursor,
  dialogHistoryKey,
  mergeDialogHistory,
  scopedChannels,
  fileTypes,
  draftError,
  dialogSendMessage,
  historyLabel,
  replySelection,
  dialogCommand,
  sendFailure,
  submitDialogMessage,
  type ProjectedChannel,
  type DialogSend,
  type DialogSendStatus,
} from './model/projection';

type ScopeChangeResult =
  { kind: 'committed'; apply: () => void } | { kind: 'denied' | 'unconfirmed' };

export async function changeDialogScope(
  session: DialogIframeSession,
  scope: DialogScope,
  execute: (projection: DialogProjection, signal: AbortSignal) => Promise<DialogScopeChange>,
  signal = scope.accessScope.signal,
): Promise<ScopeChangeResult> {
  const projection = session.getSnapshot().projection;
  if (projection?.scope !== scope || signal.aborted) return { kind: 'denied' };
  const mutation = session.beginMutation(projection);
  if (!mutation) return { kind: 'unconfirmed' };
  const active = AbortSignal.any([signal, mutation.signal, scope.accessScope.signal]);
  try {
    const next = await execute(projection, active);
    active.throwIfAborted();
    if (next.status === 'access_revoked') {
      session.revoke();
      return { kind: 'denied' };
    }
    if (next.scopeRevision <= scope.scopeRevision) throw new HttpFailure('protocol');
    return {
      kind: 'committed',
      apply: () => {
        void session.readSnapshot(projection, next);
      },
    };
  } catch (error) {
    return reconcileScopeFailure(session, projection, error);
  } finally {
    mutation.finish();
  }
}

function reconcileScopeFailure(
  session: DialogIframeSession,
  projection: DialogProjection,
  error: unknown,
): ScopeChangeResult {
  const status = error instanceof HttpFailure ? error.status : undefined;
  if (projection.scope.accessScope.signal.aborted) return { kind: 'denied' };
  if (status === 401 || status === 403 || status === 410) {
    session.rejectRead(classifyDialogRead(error));
    return { kind: 'denied' };
  }
  void session.readSnapshot(projection);
  return { kind: 'unconfirmed' };
}

export async function recheckScope(
  session: DialogIframeSession,
  scope: DialogScope,
  signal: AbortSignal,
): Promise<{ kind: 'denied' | 'unconfirmed' | 'unchanged' }> {
  if (signal.aborted || session.getSnapshot().projection?.scope !== scope)
    return { kind: 'denied' } as const;
  const read = session.readSnapshot();
  if (read) await read;
  const state = session.getSnapshot();
  signal.throwIfAborted();
  if (!read || state.status !== 'ready') return { kind: 'unconfirmed' } as const;
  return { kind: state.projection?.scope === scope ? 'unchanged' : 'denied' } as const;
}

// The private gateway limits tree and joined_pair together to one observation per five seconds.
const communityWindow = new WeakMap<DialogIframeSession, AbortSignal>();
export async function communityRequest<T>(
  session: DialogIframeSession,
  signal: AbortSignal,
  issue: () => Promise<T>,
): Promise<T> {
  const timer = communityWindow.get(session);
  if (timer) await waitUntil(signal, timer);
  signal.throwIfAborted();
  return issue().finally(() => {
    communityWindow.set(session, AbortSignal.timeout(5250));
  });
}

export { retryBusyRead };
function abortHistoryRead(request: RefObject<AbortController | null>) {
  request.current?.abort();
  request.current = null;
}

type DialogHistoryReader = Readonly<{
  page: MessageBoxHistoryResponseWithCalls | null;
  feedback: 'loading' | 'failed' | null;
  load: (query: MessageBoxHistoryQuery) => Promise<void>;
  reset: () => void;
}>;

type DialogHistoryInput = Readonly<{
  projection: DialogProjection;
  session: DialogIframeSession;
}>;

export function useDialogHistory(input: DialogHistoryInput): DialogHistoryReader {
  const { projection, session } = input;
  const [page, setPage] = useState<MessageBoxHistoryResponseWithCalls | null>(null);
  const [feedback, setFeedback] = useState<'loading' | 'failed' | null>(null);
  const request = useRef<AbortController | null>(null);

  useLayoutEffect(
    () => () => {
      abortHistoryRead(request);
    },
    [],
  );

  async function load(query: MessageBoxHistoryQuery) {
    const scope = projection.scope.accessScope.signal;
    if (request.current || scope.aborted) return;
    const controller = new AbortController();
    const signal = AbortSignal.any([scope, controller.signal]);
    request.current = controller;
    setFeedback('loading');
    try {
      const next = await retryBusyRead(() => readDialogHistory(projection, query, signal), signal);
      signal.throwIfAborted();
      setPage((previous) => ({
        ...next,
        items: query.cursor ? [...next.items, ...(previous?.items ?? [])] : next.items,
      }));
      setFeedback(null);
    } catch (error) {
      if (signal.aborted) return;
      setFeedback('failed');
      if (error instanceof HttpFailure && error.code === 'CURSOR_EXPIRED') setPage(null);
      else {
        session.rejectRead(classifyDialogRead(error));
        session.refresh();
      }
    } finally {
      if (request.current === controller) request.current = null;
    }
  }

  return {
    page,
    feedback,
    load,
    reset: () => {
      abortHistoryRead(request);
      setPage(null);
      setFeedback(null);
    },
  };
}

export { useDialogSession, useVisibleRead } from './model/use-session';
export { useDialogConsent } from './model/use-consent';
