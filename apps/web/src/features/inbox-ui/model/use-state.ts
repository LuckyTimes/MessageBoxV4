import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import type { QueryClient, QueryKey } from '@tanstack/react-query';
import { useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { MessageBoxCurrentAccessResponse, MessageBoxDialogResponse } from '@app/contracts';
import { HttpFailure } from '#shared/api';
import { getInboxClassification } from '../api/requests';
import type { InboxAccess, InboxFilters } from '../api/requests';
import { readDialogPage, readInboxCatalog } from './read-recovery';
import { useSelection } from './use-selection';
import type { InboxNavigation, SelectionChange } from './use-selection';

export type { InboxSelection } from './use-selection';
type Classification = MessageBoxCurrentAccessResponse;
type Lifetime = Readonly<{
  scope: InboxAccess['scope'];
  client: QueryClient;
  prefix: QueryKey;
  closed: boolean;
  reject: (error: unknown, signal: AbortSignal) => void;
}>;
type Admission = Readonly<{
  lifetime: Lifetime;
  classification: Classification | undefined;
  error: Error | null;
  retry: () => void;
}>;

const queryDefaults = {
  retry: false,
  gcTime: 0,
  placeholderData: undefined,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
} as const;
const initialFilters: InboxFilters = {
  mode: 'all',
  groupIds: [],
  accountId: '',
  searchMode: 'local',
  search: '',
};

export function inboxKey({ scope, principal }: InboxAccess): QueryKey {
  return [scope.identity, 'inbox', principal];
}

export function classificationKey(access: Classification): string {
  return JSON.stringify([
    access.accessRevision,
    access.role,
    access.hasOwnerGrant,
    [...access.groupIds].sort(),
  ]);
}

function useLifetime(access: InboxAccess, onAccessLost: () => void): Lifetime {
  const { scope } = access;
  const client = useQueryClient();
  const instance = useId();
  const [prefix] = useState(() => [...inboxKey(access), instance]);
  const [denied, setDenied] = useState(false);
  const revoked = useSyncExternalStore(
    (notify) => {
      scope.signal.addEventListener('abort', notify);
      return () => {
        scope.signal.removeEventListener('abort', notify);
      };
    },
    () => scope.signal.aborted,
    () => true,
  );
  useLayoutEffect(() => {
    const purge = (): void => {
      client.removeQueries({ queryKey: prefix });
    };
    scope.signal.addEventListener('abort', purge);
    return () => {
      scope.signal.removeEventListener('abort', purge);
      purge();
    };
  }, [client, prefix, scope.signal]);
  function reject(error: unknown, signal: AbortSignal): void {
    if (signal.aborted || scope.signal.aborted || !(error instanceof HttpFailure)) return;
    if (error.status !== 401 && error.status !== 403) return;
    setDenied(true);
    client.removeQueries({ queryKey: prefix });
    onAccessLost();
  }
  return { scope, client, prefix, closed: revoked || denied, reject };
}

async function guardedRead<T>(
  lifetime: Lifetime,
  signal: AbortSignal,
  read: () => Promise<T>,
): Promise<T> {
  try {
    const result = await read();
    if (signal.aborted || lifetime.scope.signal.aborted) throw new HttpFailure('cancelled');
    return result;
  } catch (error) {
    lifetime.reject(error, signal);
    throw error;
  }
}

async function refreshInbox(
  client: QueryClient,
  prefix: QueryKey,
  signal: AbortSignal,
): Promise<void> {
  const isCancelled = (): boolean => signal.aborted;
  const queryKey = [...prefix, 'access'];
  const previous = client.getQueryData<Classification>(queryKey);
  await client.cancelQueries({ queryKey: prefix });
  if (isCancelled()) return;
  await client.refetchQueries({ queryKey, exact: true, type: 'active' });
  if (isCancelled()) return;
  const updated = client.getQueryState<Classification>(queryKey);
  if (!previous || updated?.status !== 'success' || !updated.data) return;
  const partition = classificationKey(previous);
  const match = { queryKey: [...prefix, 'projection', partition] };
  if (classificationKey(updated.data) !== partition) client.removeQueries(match);
  else await client.invalidateQueries(match);
}

function useRefresh({ client, prefix, scope, closed }: Lifetime, version: number): () => void {
  const [retry, setRetry] = useState(0);
  const last = useRef({ version, retry });
  useLayoutEffect(() => {
    if (closed || (last.current.version === version && last.current.retry === retry)) return;
    last.current = { version, retry };
    const refresh = new AbortController();
    void refreshInbox(client, prefix, AbortSignal.any([scope.signal, refresh.signal]));
    return () => {
      refresh.abort();
    };
  }, [client, prefix, scope.signal, closed, version, retry]);
  return () => {
    setRetry((count) => count + 1);
  };
}

export function useInboxAccess(
  access: InboxAccess,
  refreshVersion: number,
  onAccessLost: () => void,
): Admission {
  const lifetime = useLifetime(access, onAccessLost);
  const query = useQuery({
    ...queryDefaults,
    queryKey: [...lifetime.prefix, 'access'],
    enabled: !lifetime.closed,
    queryFn: ({ signal }) =>
      guardedRead(lifetime, signal, () => getInboxClassification(lifetime.scope, signal)),
  });
  const retry = useRefresh(lifetime, refreshVersion);
  return { lifetime, classification: query.data, error: query.error, retry };
}

function requestFilters(filters: InboxFilters): InboxFilters {
  return filters.searchMode === 'local' ? { ...filters, search: '' } : filters;
}

function isExpiredCursor(error: unknown): boolean {
  return error instanceof HttpFailure && error.status === 409 && error.code === 'CURSOR_EXPIRED';
}

function uniqueDialogs(
  pages: readonly { items: readonly MessageBoxDialogResponse[] }[],
): MessageBoxDialogResponse[] {
  const rows = new Map<string, MessageBoxDialogResponse>();
  for (const page of pages) {
    for (const row of page.items) rows.set(row.kind + ':' + row.id, row);
  }
  return [...rows.values()];
}

type PageInput = Readonly<{
  lifetime: Lifetime;
  filters: InboxFilters;
  queryKey: QueryKey;
  expire: () => void;
}>;

async function readPage(input: PageInput, cursor: string | null, signal: AbortSignal) {
  const { lifetime } = input;
  try {
    return await guardedRead(lifetime, signal, () =>
      readDialogPage(lifetime.scope, input.filters, cursor, signal),
    );
  } catch (error) {
    if (isExpiredCursor(error) && !signal.aborted && !lifetime.scope.signal.aborted) {
      input.expire();
      lifetime.client.removeQueries({ queryKey: input.queryKey, exact: true });
    }
    throw error;
  }
}

function useDialogs(lifetime: Lifetime, prefix: QueryKey, navigation?: InboxNavigation) {
  const [localFilters, setLocalFilters] = useState(initialFilters);
  const filters = navigation?.filters ?? localFilters;
  const request = requestFilters(filters);
  const filterKey = JSON.stringify(request);
  const [chain, setChain] = useState({ filterKey, generation: 0 });
  const generation = chain.filterKey === filterKey ? chain.generation : chain.generation + 1;
  if (chain.filterKey !== filterKey) setChain({ filterKey, generation });
  const [expiredGeneration, setExpiredGeneration] = useState<number>();
  const expired = expiredGeneration === generation;
  const queryKey = [...prefix, 'list', generation, request];
  function expire(): void {
    setExpiredGeneration(generation);
  }
  const list = useInfiniteQuery({
    ...queryDefaults,
    queryKey,
    enabled: !expired,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) =>
      readPage({ lifetime, filters: request, queryKey, expire }, pageParam, signal),
    getNextPageParam: (page, _pages, _cursor, cursors) =>
      cursors.includes(page.next_cursor) ? null : page.next_cursor,
  });
  function change(patch: Partial<InboxFilters>): void {
    const next = { ...filters, ...patch };
    if (JSON.stringify(requestFilters(next)) !== filterKey)
      void lifetime.client.cancelQueries({ queryKey, exact: true });
    (navigation?.onFiltersChange ?? setLocalFilters)(next);
  }
  function loadMore(): void {
    if (expired || !list.hasNextPage || list.isFetching || lifetime.scope.signal.aborted) return;
    void list.fetchNextPage({ cancelRefetch: false });
  }
  function retry(): void {
    if (expired) setChain({ filterKey, generation: generation + 1 });
    else if (list.isFetchNextPageError) loadMore();
    else void list.refetch({ cancelRefetch: false });
  }
  const pages = expired ? [] : (list.data?.pages ?? []);
  return { filters, change, loadMore, retry, expired, list, pages, rows: uniqueDialogs(pages) };
}

function useCatalog(lifetime: Lifetime, prefix: QueryKey, classification: Classification) {
  const query = useQuery({
    ...queryDefaults,
    queryKey: [...prefix, 'catalog'],
    enabled: classification.role === 'tenant_admin',
    queryFn: ({ signal }) =>
      guardedRead(lifetime, signal, () => readInboxCatalog(lifetime.scope, signal)),
  });
  return {
    data: query.data,
    error: query.error,
    retry: () => {
      void query.refetch({ cancelRefetch: false });
    },
  };
}

export type InboxState = ReturnType<typeof useDialogs> &
  ReturnType<typeof useSelection> & {
    catalog: ReturnType<typeof useCatalog>;
  };

export function useInboxState(
  lifetime: Lifetime,
  classification: Classification,
  onSelectionChange: SelectionChange,
  navigation?: InboxNavigation,
): InboxState {
  const prefix = [...lifetime.prefix, 'projection', classificationKey(classification)];
  const dialogs = useDialogs(lifetime, prefix, navigation);
  const catalog = useCatalog(lifetime, prefix, classification);
  const selection = useSelection(
    { rows: dialogs.rows, hasProjection: Boolean(dialogs.list.data), expired: dialogs.expired },
    onSelectionChange,
    lifetime.scope.signal,
    navigation,
  );
  return { ...dialogs, ...selection, catalog };
}
