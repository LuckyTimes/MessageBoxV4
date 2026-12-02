import { useEffectEvent, useId, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { HttpFailure } from '#shared/api';
import {
  listActiveUsers,
  listIntegrations,
  integrationId,
  listMappings,
  readIntegration,
  readBack,
  requestFailure,
  writeIntegration,
} from '../api/requests';
import type { IntegrationAccess, IntegrationCommand } from '../api/requests';

interface Review {
  command: IntegrationCommand;
  kind: 'unknown' | 'conflict';
  observed?: number | null;
  acknowledged?: boolean;
}
interface Operation {
  review?: Review;
  pending?: boolean;
  outcome?: string;
  secret?: string;
}

function deadline(signal: AbortSignal): AbortSignal {
  return AbortSignal.any([signal, AbortSignal.timeout(15_000)]);
}

const queryPolicy = {
  retry: false,
  staleTime: Infinity,
  gcTime: 0,
  refetchOnReconnect: false,
} as const;
interface ReadScope {
  key: readonly unknown[];
  enabled: boolean;
}
function usePages<T>(
  scope: ReadScope,
  read: (cursor: string | null, signal: AbortSignal) => Promise<T>,
  next: (page: T) => string | null,
) {
  return useInfiniteQuery({
    ...queryPolicy,
    enabled: scope.enabled,
    queryKey: scope.key,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) => read(pageParam, deadline(signal)),
    getNextPageParam: (page) => next(page) ?? undefined,
  });
}

function useReads(access: IntegrationAccess, { key, enabled }: ReadScope, selected: string | null) {
  const list = usePages(
    { key: [...key, 'list'], enabled },
    (after, signal) => listIntegrations(access, after, signal),
    (page) => page.nextAfter,
  );
  const detail = useQuery({
    ...queryPolicy,
    enabled: enabled && selected !== null,
    queryKey: [...key, 'detail', selected],
    queryFn: ({ signal }) => readIntegration(access, selected ?? '', deadline(signal)),
  });
  const integration = detail.data;
  const ready = enabled && !!integration;
  const mappingKey = [...key, 'mappings', integration?.id, integration?.revision];
  const mappings = usePages(
    { key: mappingKey, enabled: ready },
    (after, signal) => {
      if (!integration) throw new HttpFailure('closed');
      return listMappings(access, integration, after, signal);
    },
    (page) => page.nextAfter,
  );
  const users = usePages(
    { key: [...key, 'active-users'], enabled: ready },
    (after, signal) => listActiveUsers(access, after, signal),
    (page) => page.nextAfterUserId,
  );
  return { list, detail, mappings, users };
}

interface ScopePolicy {
  prefix: readonly unknown[];
  reset: () => void;
  onAccessLost: () => void;
}
function useLifetime(
  { scope, session }: IntegrationAccess,
  { prefix, reset, onAccessLost }: ScopePolicy,
) {
  const client = useQueryClient();
  const [closed, setClosed] = useState(false);
  const controller = useRef<AbortController | null>(null);
  const expires = Date.parse(session.expiresAt);
  const { signal } = scope;
  const close = (notify: boolean): void => {
    if (!controller.current) return;
    controller.current.abort();
    controller.current = null;
    client.removeQueries({ queryKey: prefix });
    reset();
    setClosed(true);
    if (notify) onAccessLost();
  };
  const retire = useEffectEvent(close);
  useLayoutEffect(() => {
    const mounted = new AbortController();
    controller.current = mounted;
    const revoke = (): void => {
      retire(true);
    };
    const pagehide = (): void => {
      flushSync(() => {
        retire(false);
      });
    };
    const timer = window.setTimeout(revoke, Math.max(0, expires - Date.now()));
    signal.addEventListener('abort', revoke, { once: true });
    window.addEventListener('pagehide', pagehide);
    if (signal.aborted || !(expires > Date.now())) revoke();
    return () => {
      controller.current = null;
      mounted.abort();
      window.clearTimeout(timer);
      signal.removeEventListener('abort', revoke);
      window.removeEventListener('pagehide', pagehide);
      client.removeQueries({ queryKey: prefix });
    };
  }, [client, expires, prefix, signal]);
  const current = (mounted: AbortController): boolean =>
    controller.current === mounted && !signal.aborted && expires > Date.now();
  return { controller, current, close, available: !closed && !signal.aborted };
}

type Result = Awaited<ReturnType<typeof readBack>> & { state: Operation };

async function reconcile(
  access: IntegrationAccess,
  review: Review,
  signal: AbortSignal,
): Promise<Result> {
  const { data, denied } = await readBack(access, integrationId(review.command), deadline(signal));
  return data === undefined
    ? {
        state: { review, outcome: 'Не удалось проверить состояние. Повторите только чтение.' },
        denied,
      }
    : { state: { review: { ...review, observed: data?.revision ?? null } }, data };
}

async function write(
  access: IntegrationAccess,
  command: IntegrationCommand,
  signal: AbortSignal,
): Promise<Result> {
  try {
    const written = await writeIntegration(access, command, deadline(signal));
    const outcome = 'Изменение подтверждено сервером.';
    if (!written.secret)
      return { state: { outcome }, data: command.kind === 'delete' ? null : written.integration };
    const read = await readBack(access, integrationId(command), deadline(signal));
    const secret =
      read.data?.revision === written.integration.revision ? written.secret : undefined;
    return {
      ...read,
      state: {
        secret,
        outcome: secret
          ? outcome
          : 'Изменение подтверждено. Актуальная ревизия для показа секрета недоступна.',
      },
    };
  } catch (error) {
    const kind = requestFailure(error);
    if (kind === 'denied') return { state: {}, denied: true };
    if (kind === 'invalid')
      return { state: { outcome: 'Сервер отклонил изменение. Проверьте значения полей.' } };
    return await reconcile(
      access,
      { command, kind: kind === 'missing' ? 'conflict' : kind },
      signal,
    );
  }
}

type Lifetime = ReturnType<typeof useLifetime>;
interface CommandScope {
  access: IntegrationAccess;
  lifetime: Lifetime;
  apply: (command: IntegrationCommand, result: Result) => void;
  start: () => void;
}

function useCommandRunner({ access, lifetime, apply, start }: CommandScope) {
  const running = useRef<AbortController | null>(null);
  return async (command: IntegrationCommand, review?: Review): Promise<void> => {
    const mounted = lifetime.controller.current;
    if (!mounted || !lifetime.current(mounted) || running.current === mounted) return;
    running.current = mounted;
    start();
    try {
      const result = review
        ? await reconcile(access, review, mounted.signal)
        : await write(access, command, mounted.signal);
      if (!lifetime.current(mounted)) return;
      if (result.denied) lifetime.close(true);
      else apply(command, result);
    } finally {
      if (running.current === mounted) running.current = null;
    }
  };
}

function useSelection() {
  const [generation, setGeneration] = useState(0);
  const [selected, select] = useState<string | null>(null);
  const refresh = (): void => {
    setGeneration((value) => value + 1);
  };
  return { generation, selected, select, refresh };
}

export type IntegrationModel = ReturnType<typeof useReads> &
  Operation &
  ReturnType<typeof integrationActions> &
  Pick<ReturnType<typeof useSelection>, 'generation' | 'selected'> & { available: boolean };

export function useIntegrationState(
  access: IntegrationAccess,
  onAccessLost: () => void,
): IntegrationModel {
  const instance = useId();
  const [prefix] = useState(() => ['integration-admin', access.scope.identity, instance]);
  const selection = useSelection();
  const [operation, record] = useState<Operation>({});
  const reset = (): void => {
    record({});
  };
  const lifetime = useLifetime(access, { prefix, reset, onAccessLost });
  const readScope = { key: [...prefix, selection.generation], enabled: lifetime.available };
  const reads = useReads(access, readScope, selection.selected);
  const unauthorized = Object.values(reads).some(({ error }) => requestFailure(error) === 'denied');
  const close = useEffectEvent(lifetime.close);
  useLayoutEffect(() => {
    if (unauthorized) close(true);
  }, [unauthorized]);

  const run = useCommandRunner({
    access,
    lifetime,
    start: () => {
      record({ pending: true });
    },
    apply: (command, result) => {
      record(result.state);
      if (result.data !== undefined) selection.refresh();
      if (command.kind === 'create' && result.data) selection.select(result.data.id);
      if (result.data === null && selection.selected === integrationId(command))
        selection.select(null);
    },
  });
  const state = {
    ...reads,
    ...selection,
    ...operation,
    available: lifetime.available && !unauthorized,
  };
  return { ...state, ...integrationActions({ operation, record, run, selection }) };
}

interface ActionInput {
  operation: Operation;
  record: React.Dispatch<React.SetStateAction<Operation>>;
  run: ReturnType<typeof useCommandRunner>;
  selection: ReturnType<typeof useSelection>;
}

function integrationActions({ operation, record, run, selection }: ActionInput) {
  const { review } = operation;
  const blocked = !!operation.pending || !!(review && !review.acknowledged);
  const closeSecret = (): void => {
    record((state) => ({ ...state, secret: undefined }));
  };
  function change(id?: string | null): void {
    if (blocked) return;
    closeSecret();
    if (id === undefined) selection.refresh();
    else selection.select(id);
  }
  return {
    blocked,
    closeSecret,
    select: change,
    refresh: (): void => {
      change();
    },
    submit: (command: IntegrationCommand): void => {
      if (!blocked) void run(command);
    },
    recheck: (): void => {
      if (review) void run(review.command, review);
    },
    acknowledge: (): void => {
      if (review?.observed !== undefined) record({ review: { ...review, acknowledged: true } });
    },
  };
}
