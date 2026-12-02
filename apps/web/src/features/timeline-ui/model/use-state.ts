import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffectEvent, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { RefObject } from 'react';
import type { MessageBoxHistoryEntry } from '@app/contracts';
import {
  bindHistoryLifetime,
  historyControls,
  fetchHistory,
  isUnavailable,
  markRead,
  projectionOf,
} from '../api/requests';
import type {
  HistoryControls,
  HistoryInput,
  HistoryProjection,
  HistoryState,
} from '../api/requests';
import type { TimelineViewProps } from '../index';
import type { TimelineScrollRef } from './use-scroll-anchor';

interface TimelineHistory extends HistoryControls {
  state: HistoryState | undefined;
  projection: HistoryProjection | null;
  busy: boolean;
}

export function useTimelineHistory(
  props: TimelineViewProps,
  messenger: HistoryInput['messenger'],
  positionRef: TimelineScrollRef,
): TimelineHistory {
  const client = useQueryClient();
  const instance = useId();
  const { identity, signal } = props.access.scope;
  const queryKey = useMemo(() => [identity, 'timeline', instance], [identity, instance]);
  const input = { access: props.access, current: props.current, messenger };
  const query = useQuery({
    queryKey,
    queryFn: ({ signal: requestSignal }) =>
      fetchHistory(
        input,
        projectionOf(client.getQueryData<HistoryState>(queryKey)),
        false,
        requestSignal,
      ),
    gcTime: 0,
    retry: false,
    networkMode: 'always',
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const controls = historyControls(client, input, queryKey, query.refetch);
  useLayoutEffect(() => bindHistoryLifetime(client, queryKey, signal), [client, queryKey, signal]);
  const version = props.refreshVersion ?? 0;
  const lastHint = useRef(version);
  const onHint = useEffectEvent(controls.refresh);
  useLayoutEffect(() => {
    if (version !== lastHint.current) onHint();
    lastHint.current = version;
  }, [version]);
  const { data } = query;
  const notifyParent = useEffectEvent(() => {
    if (signal.aborted) return;
    if (data?.phase === 'denied' && data.sessionLost) props.onAccessLost?.();
    if (data?.phase === 'stale') props.onContextChanged?.();
  });
  useLayoutEffect(() => {
    const phase = data?.phase;
    if (phase === 'denied' || phase === 'stale' || phase === 'expired') positionRef.current = null;
    notifyParent();
  }, [data, positionRef]);
  return { ...controls, state: data, projection: projectionOf(data), busy: query.isFetching };
}

interface ReadObservation {
  viewport: HTMLElement;
  ids: ReadonlySet<string>;
  send: (ids: readonly string[]) => void;
}

function onScreen(node: Element, viewport: HTMLElement): boolean {
  const row = node.getBoundingClientRect();
  const clip = viewport.getBoundingClientRect();
  return (
    Math.max(row.top, clip.top, 0) < Math.min(row.bottom, clip.bottom, window.innerHeight) &&
    Math.max(row.left, clip.left, 0) < Math.min(row.right, clip.right, window.innerWidth) &&
    getComputedStyle(node).visibility === 'visible'
  );
}

function observeReadCandidates({ viewport, ids, send }: ReadObservation): () => void {
  const events = new AbortController();
  const visible = new Map<Element, string>();
  let timer: number | undefined;
  let scheduled = '';
  function measure(): string[] {
    if (document.visibilityState !== 'visible' || !document.hasFocus()) return [];
    return [...visible].flatMap(([node, id]) => (onScreen(node, viewport) ? [id] : []));
  }
  function schedule(): void {
    const current = measure();
    const signature = current.join(',');
    if (signature === scheduled) return;
    scheduled = signature;
    window.clearTimeout(timer);
    if (!current.length) return;
    timer = window.setTimeout(() => {
      const latest = measure();
      if (latest.join(',') === scheduled) send(latest.slice(0, 100));
      else schedule();
    }, 200);
  }
  const observer = new IntersectionObserver(
    (records) => {
      for (const { target, isIntersecting, intersectionRect } of records) {
        const id = target.getAttribute('data-message-id');
        if (id && isIntersecting && intersectionRect.width * intersectionRect.height > 0)
          visible.set(target, id);
        else visible.delete(target);
      }
      schedule();
    },
    { threshold: [0, 0.000001] },
  );
  viewport.querySelectorAll('[data-message-id]').forEach((node) => {
    if (ids.has(node.getAttribute('data-message-id') ?? '')) observer.observe(node);
  });
  const options = { signal: events.signal, capture: true };
  document.addEventListener('visibilitychange', schedule, options);
  for (const event of ['focus', 'blur', 'scroll'])
    window.addEventListener(event, schedule, options);
  return () => {
    events.abort();
    observer.disconnect();
    window.clearTimeout(timer);
  };
}

interface ReadInput {
  readonly props: TimelineViewProps;
  readonly rows: readonly MessageBoxHistoryEntry[];
  readonly viewport: RefObject<HTMLDivElement | null>;
  readonly authorized: boolean;
  readonly onDenied: (error: unknown) => void;
}

interface ReadJournal {
  attempted: ReadonlySet<string>;
  confirmed: ReadonlySet<string>;
  unreadCount: number | undefined;
  version: number;
}

interface TimelineReads {
  confirmed: ReadonlySet<string>;
  unreadCount: number | undefined;
  failed: boolean;
  retry: () => void;
}

function useRequestSignal(signal: AbortSignal) {
  const request = useRef<AbortSignal | null>(null);
  useLayoutEffect(() => {
    const local = new AbortController();
    request.current = AbortSignal.any([signal, local.signal]);
    return () => {
      local.abort();
      request.current = null;
    };
  }, [signal]);
  return request;
}

function useReadMutation({ props, onDenied }: ReadInput) {
  const signal = useRequestSignal(props.access.scope.signal);
  const version = props.refreshVersion ?? 0;
  const [journal, setJournal] = useState<ReadJournal>(() => ({
    attempted: new Set(),
    confirmed: new Set(),
    unreadCount: undefined,
    version,
  }));
  const [failed, setFailed] = useState(false);
  const { mutate, isPending } = useMutation({
    gcTime: 0,
    retry: false,
    networkMode: 'always',
    mutationFn: (batch: {
      ids: readonly string[];
      signal: AbortSignal;
      session: string;
      version: number;
    }) => markRead(props, batch.session, batch.ids, batch.signal),
    onSuccess: (receipt, batch) => {
      if (batch.signal.aborted) return;
      setJournal((old) => ({
        attempted: new Set([...old.attempted, ...batch.ids]),
        confirmed: new Set([...old.confirmed, ...receipt.accepted_message_ids]),
        unreadCount: receipt.unread_count,
        version: batch.version,
      }));
      props.onReadConfirmed?.(receipt);
    },
    onError: (error, batch) => {
      if (batch.signal.aborted) return;
      if (isUnavailable(error)) onDenied(error);
      else setFailed(true);
    },
  });
  function send(ids: readonly string[], session: string): void {
    const requestSignal = signal.current;
    if (requestSignal) mutate({ ids, session, signal: requestSignal, version });
  }
  return {
    journal,
    send,
    failed,
    isPending,
    retry: () => {
      setFailed(false);
    },
  };
}

export function useTimelineReads(input: ReadInput): TimelineReads {
  const { props, viewport, rows, authorized } = input;
  const { journal, send, isPending, failed, retry } = useReadMutation(input);
  const session = props.current.responsibility;
  const owned =
    session?.state === 'active' && session.owner_user_id === props.access.principal.userId;
  const sessionId = owned ? session.session_id : null;
  const permit = authorized && Boolean(props.csrfToken) && !props.modalOpen;
  const post = useEffectEvent(send);
  useLayoutEffect(() => {
    if (!permit || !sessionId || isPending || failed || !viewport.current) return;
    const ids = new Set(
      rows.flatMap((row) =>
        row.kind === 'message' &&
        row.direction === 'inbound' &&
        row.session_id === sessionId &&
        !journal.attempted.has(row.id)
          ? [row.id]
          : [],
      ),
    );
    if (!ids.size) return;
    return observeReadCandidates({
      viewport: viewport.current,
      ids,
      send: (batch) => {
        post(batch, sessionId);
      },
    });
  }, [permit, isPending, rows, sessionId, viewport, journal.attempted, failed]);
  const unreadCount =
    journal.version === (props.refreshVersion ?? 0) ? journal.unreadCount : undefined;
  return {
    confirmed: journal.confirmed,
    unreadCount: unreadCount ?? props.unreadCount,
    failed,
    retry,
  };
}
