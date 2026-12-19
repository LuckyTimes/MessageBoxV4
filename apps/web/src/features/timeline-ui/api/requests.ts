import type { QueryClient } from '@tanstack/react-query';
import {
  MessageBoxHistoryParams,
  MessageBoxHistoryQuery,
  MessageBoxHistoryResponseWithCalls,
  MessageBoxMarkReadRequest,
  MessageBoxMarkReadResponse,
} from '@app/contracts';
import type {
  MessageBoxHistoryEntryWithCalls,
  MessageBoxHistoryMessage,
  MessageBoxHistoryOrderKey,
} from '@app/contracts';
import { HttpFailure, requestJson } from '#shared/api';
import type { TimelineViewProps } from '../index';

export type MessengerFilter = NonNullable<MessageBoxHistoryQuery['messenger']> | '';
export type HistoryInput = Pick<TimelineViewProps, 'access' | 'current'> & {
  readonly messenger: MessengerFilter;
};
export type HistoryProjection = Readonly<{
  head: MessageBoxHistoryResponseWithCalls;
  items: readonly MessageBoxHistoryEntryWithCalls[];
  next: string | null;
  cursors: readonly string[];
}>;

class HistoryContextChanged extends Error {}

function isAccessLost(error: unknown): boolean {
  return error instanceof HttpFailure && (error.status === 401 || error.status === 403);
}

export function isUnavailable(error: unknown): boolean {
  return isAccessLost(error) || (error instanceof HttpFailure && error.status === 404);
}

function isCursorExpired(error: unknown): boolean {
  return error instanceof HttpFailure && error.status === 409 && error.code === 'CURSOR_EXPIRED';
}

function subjectRoute(subjectId: string): string {
  return '/v1/subjects/' + MessageBoxHistoryParams.parse({ subjectId }).subjectId;
}

async function historyPage(
  { access, current, messenger }: HistoryInput,
  cursor: string | null,
  signal: AbortSignal,
): Promise<MessageBoxHistoryResponseWithCalls> {
  const query = MessageBoxHistoryQuery.parse({
    messenger: messenger || undefined,
    cursor: cursor ?? undefined,
    direction: cursor === null ? undefined : 'older',
  });
  const params = new URLSearchParams({ include_calls: '1' });
  if (query.messenger) params.set('messenger', query.messenger);
  if (query.cursor) params.set('cursor', query.cursor);
  if (query.direction) params.set('direction', query.direction);
  const response = await requestJson({
    endpoint: subjectRoute(current.subject_id) + '/history?' + params.toString(),
    schema: MessageBoxHistoryResponseWithCalls,
    scope: access.scope,
    credentials: access.scope.cabinet?.credentials() ?? { mode: 'local' },
    signal,
  });
  validateHistoryPage(response, current, access.scope.cabinet);
  return response;
}

function validateHistoryPage(
  response: MessageBoxHistoryResponseWithCalls,
  current: HistoryInput['current'],
  cabinet: HistoryInput['access']['scope']['cabinet'],
): void {
  if (cabinet && response.access_revision !== cabinet.revision) {
    cabinet.revoke();
    throw new HttpFailure('closed');
  }
  if (response.subject_id !== current.subject_id.toLowerCase()) throw new HttpFailure('protocol');
  if (
    response.dialog_generation !== current.dialog_generation ||
    response.assignment_version !== current.assignment_version ||
    response.subject_version < current.subject_version
  )
    throw new HistoryContextChanged();
  if (response.has_more !== Boolean(response.older_cursor)) throw new HttpFailure('protocol');
}

function sameRevision(a: HistoryProjection['head'], b: HistoryProjection['head']): boolean {
  return (
    a.access_revision === b.access_revision &&
    a.subject_version === b.subject_version &&
    a.assignment_version === b.assignment_version &&
    a.dialog_generation === b.dialog_generation
  );
}

function compareOrder(a: MessageBoxHistoryOrderKey, b: MessageBoxHistoryOrderKey): number {
  for (let index = 0; index < a.length; index += 1) {
    const left = a[index];
    const right = b[index];
    if (left !== undefined && right !== undefined && left !== right) return left < right ? -1 : 1;
  }
  return 0;
}

export function entryKey(entry: MessageBoxHistoryEntryWithCalls): string {
  return entry.kind + ':' + entry.id;
}

function mergeEntries(
  newest: readonly MessageBoxHistoryEntryWithCalls[],
  older: readonly MessageBoxHistoryEntryWithCalls[],
): MessageBoxHistoryEntryWithCalls[] {
  const entries = new Map(older.map((entry) => [entryKey(entry), entry]));
  for (const entry of newest) entries.set(entryKey(entry), entry);
  return [...entries.values()].sort((a, b) => compareOrder(a.order_key, b.order_key));
}

async function loadOlder(
  input: HistoryInput,
  previous: HistoryProjection,
  signal: AbortSignal,
): Promise<HistoryProjection> {
  const cursor = previous.next;
  if (cursor === null) return previous;
  const page = await historyPage(input, cursor, signal);
  if (!sameRevision(previous.head, page)) throw new HistoryContextChanged();
  const items = mergeEntries(previous.items, page.items);
  const cursors = [...previous.cursors, cursor];
  const next = page.older_cursor;
  if (next !== null && (cursors.includes(next) || items.length === previous.items.length)) {
    throw new HttpFailure('protocol');
  }
  return { head: previous.head, items, next, cursors };
}

function covers(
  fresh: readonly MessageBoxHistoryEntryWithCalls[],
  previous: readonly MessageBoxHistoryEntryWithCalls[],
): boolean {
  // The server paginates messages and the combined service facts independently.
  return [true, false].every((isMessage) => {
    const matches = (entry: MessageBoxHistoryEntryWithCalls) =>
      (entry.kind === 'message') === isMessage;
    const before = previous.find(matches);
    const now = fresh.find(matches);
    return !before || (now !== undefined && compareOrder(now.order_key, before.order_key) <= 0);
  });
}

async function refreshHistory(
  input: HistoryInput,
  previous: HistoryProjection | null,
  signal: AbortSignal,
): Promise<HistoryProjection> {
  const head = await historyPage(input, null, signal);
  let expanded: HistoryProjection = {
    head,
    items: mergeEntries(head.items, []),
    next: head.older_cursor,
    cursors: [],
  };
  if (!previous || !sameRevision(head, previous.head)) return expanded;
  while (expanded.next !== null && !covers(expanded.items, previous.items)) {
    expanded = await loadOlder(input, expanded, signal);
  }
  return expanded;
}

export async function markRead(
  { access, current, csrfToken }: Pick<TimelineViewProps, 'access' | 'current' | 'csrfToken'>,
  sessionId: string,
  ids: readonly string[],
  signal: AbortSignal,
): Promise<MessageBoxMarkReadResponse> {
  const body = MessageBoxMarkReadRequest.parse({
    session_id: sessionId,
    dialog_generation: current.dialog_generation,
    expected_assignment_version: current.assignment_version,
    message_ids: ids,
  });
  const result = await requestJson({
    endpoint: subjectRoute(current.subject_id) + '/read',
    method: 'POST',
    schema: MessageBoxMarkReadResponse,
    scope: access.scope,
    credentials: access.scope.cabinet?.credentials() ?? { mode: 'local', csrf: csrfToken },
    body,
    signal,
  });
  const accepted = new Set(result.accepted_message_ids);
  if (
    result.subject_id !== current.subject_id.toLowerCase() ||
    result.session_id !== sessionId ||
    accepted.size !== result.accepted_message_ids.length ||
    [...accepted].some((id) => !ids.includes(id))
  )
    throw new HttpFailure('protocol');
  return result;
}

export type HistoryState =
  | { phase: 'ready'; projection: HistoryProjection }
  | { phase: 'error'; projection: HistoryProjection | null; older: boolean }
  | { phase: 'denied'; sessionLost: boolean }
  | { phase: 'stale' | 'expired' };

function deniedHistory(error: unknown): HistoryState {
  return { phase: 'denied', sessionLost: isAccessLost(error) };
}

export function projectionOf(state: HistoryState | undefined): HistoryProjection | null {
  return state?.phase === 'ready' || state?.phase === 'error' ? state.projection : null;
}

export async function fetchHistory(
  input: HistoryInput,
  previous: HistoryProjection | null,
  older: boolean,
  signal: AbortSignal,
): Promise<HistoryState> {
  try {
    const projection =
      older && previous
        ? await loadOlder(input, previous, signal)
        : await refreshHistory(input, previous, signal);
    signal.throwIfAborted();
    return { phase: 'ready', projection };
  } catch (error) {
    if (signal.aborted || input.access.scope.signal.aborted) throw error;
    if (isUnavailable(error)) return deniedHistory(error);
    if (isCursorExpired(error)) return { phase: 'expired' };
    if (error instanceof HistoryContextChanged) return { phase: 'stale' };
    return { phase: 'error', projection: previous, older };
  }
}

export interface HistoryControls {
  refresh: () => void;
  loadEarlier: () => void;
  rejectRead: (error: unknown) => void;
}

export function historyControls(
  client: QueryClient,
  input: HistoryInput,
  queryKey: readonly string[],
  refetch: () => Promise<unknown>,
): HistoryControls {
  const { signal } = input.access.scope;
  const match = { queryKey, exact: true };
  function refresh(): void {
    if (signal.aborted) return;
    void client.cancelQueries(match);
    void refetch();
  }
  function loadEarlier(): void {
    if (signal.aborted || client.getQueryState(queryKey)?.fetchStatus === 'fetching') return;
    const previous = projectionOf(client.getQueryData<HistoryState>(queryKey));
    if (!previous?.next) return;
    void client
      .query({
        queryKey,
        gcTime: 0,
        staleTime: 0,
        retry: false,
        networkMode: 'always',
        queryFn: ({ signal: requestSignal }) => fetchHistory(input, previous, true, requestSignal),
      })
      .catch(() => {
        // The query observer owns the visible outcome, including cancellation.
      });
  }
  function rejectRead(error: unknown): void {
    void client.cancelQueries(match);
    client.setQueryData<HistoryState>(queryKey, deniedHistory(error));
  }
  return { refresh, loadEarlier, rejectRead };
}

export function bindHistoryLifetime(
  client: QueryClient,
  queryKey: readonly string[],
  signal: AbortSignal,
): () => void {
  const purge = (): void => {
    client.removeQueries({ queryKey, exact: true });
  };
  signal.addEventListener('abort', purge);
  return () => {
    signal.removeEventListener('abort', purge);
    purge();
  };
}

export function historyText(content: MessageBoxHistoryMessage['content']): string | null {
  switch (content.kind) {
    case 'poll':
      return [content.question, ...content.options].join('\n');
    case 'contacts':
      return content.items
        .map((item) => [item.display_name || 'Контакт', item.vcard].join('\n'))
        .join('\n');
    case 'location':
      return [content.name, content.address, [content.latitude, content.longitude].join(', ')]
        .filter(Boolean)
        .join('\n');
    case 'unsupported':
      return content.text?.trim() ? content.text : 'Неподдерживаемое сообщение';
    case 'text':
    case 'attachments':
      return content.text;
  }
}

export function historyAuthor({ author, sender, account }: MessageBoxHistoryMessage): string {
  const named = [author.display_name, sender?.username, sender?.external_peer_id].find((value) =>
    value?.trim(),
  );
  return (
    named ??
    (author.kind === 'external_account' && account.name ? account.name : 'Отправитель неизвестен')
  );
}
