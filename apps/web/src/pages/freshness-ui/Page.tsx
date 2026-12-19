import {
  MessageBoxCurrentAccessResponse,
  MessageBoxDialogListResponse,
  MessageBoxUuid,
} from '@app/contracts';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useLocation } from 'react-router';
import { useCallback, useId, useLayoutEffect, useMemo, useState } from 'react';
import type { ReactElement, ReactNode } from 'react';
import {
  FreshnessView,
  useCabinetRealtime,
  useFreshness,
  type FreshnessOptions,
  type FreshnessSnapshot,
} from '#features/freshness-ui';
import type { AuthenticatedLocalSession } from '#features/login-workspace-ui';
import {
  createWorkspaceReadSchedule,
  HttpFailure,
  requestJson,
  requestLocalSession,
  type AccessScope,
} from '#shared/api';

type Confirmation = Readonly<{ accessRevision: number; refreshVersion: number }>;
type Content = (scope: AccessScope, refreshVersion: number, onDenied: () => void) => ReactNode;
type PageProps = Readonly<{
  scope: AccessScope;
  session: AuthenticatedLocalSession;
  children: Content;
}>;

function sameSession(expected: AuthenticatedLocalSession, received: AuthenticatedLocalSession) {
  return (
    expected.csrfToken === received.csrfToken &&
    Date.parse(expected.expiresAt) === Date.parse(received.expiresAt) &&
    JSON.stringify(expected.principal) === JSON.stringify(received.principal)
  );
}

async function readDuringPublication<T>(read: () => Promise<T>, signal: AbortSignal): Promise<T> {
  try {
    return await read();
  } catch (error) {
    // Committed hints can arrive while the realtime worker is settling its database write.
    if (!(
      error instanceof HttpFailure &&
      error.status === 409 &&
      error.code === 'TRANSACTION_BUSY'
    ))
      throw error;
  }

  const wait = AbortSignal.any([signal, AbortSignal.timeout(250)]);
  if (!wait.aborted) {
    await new Promise<void>((resolve) => {
      wait.addEventListener(
        'abort',
        () => {
          resolve();
        },
        { once: true },
      );
    });
  }
  signal.throwIfAborted();
  return read();
}

function inboxRead(
  expected: AuthenticatedLocalSession,
  advance: () => number,
): FreshnessOptions<Confirmation>['read'] {
  return async ({ scope, contextKey }, signal) => {
    const readSignal = AbortSignal.any([scope.signal, signal]);
    const current = await requestLocalSession({ signal: readSignal });
    if (current.state !== 'authenticated' || !sameSession(expected, current))
      throw new HttpFailure('http', 401);

    const request = { scope, signal, credentials: { mode: 'local' } as const };
    const access = await readDuringPublication(
      () =>
        requestJson({
          ...request,
          endpoint: '/v1/access/current',
          schema: MessageBoxCurrentAccessResponse,
        }),
      readSignal,
    );
    if (
      access.role !== current.principal.role ||
      access.hasOwnerGrant !== current.principal.hasOwnerGrant
    )
      throw new HttpFailure('http', 403);

    // The Inbox owns filter, subject and history reads. Confirm its base
    // projection here without inserting a response into its query cache.
    await readDuringPublication(
      () =>
        requestJson({
          ...request,
          endpoint: '/v1/subjects?mode=all&q=',
          schema: MessageBoxDialogListResponse,
        }),
      readSignal,
    );
    return {
      scope,
      contextKey,
      data: { accessRevision: access.accessRevision, refreshVersion: advance() },
    };
  };
}

type ProjectionProps = Readonly<{
  identity: string;
  snapshot: FreshnessSnapshot<Confirmation>;
  onDenied: () => void;
  children: Content;
}>;

function Projection({ identity, snapshot, onDenied, children }: ProjectionProps): ReactNode {
  const client = useQueryClient();
  const [controller] = useState(() => new AbortController());
  const signal = useMemo(
    () => AbortSignal.any([controller.signal, snapshot.signal]),
    [controller, snapshot.signal],
  );
  const scope = useMemo(
    () => ({
      identity,
      signal,
      canMutate: snapshot.canMutate,
      schedule: createWorkspaceReadSchedule(),
    }),
    [identity, signal, snapshot.canMutate],
  );

  // A child may report a denial after its projection was replaced.
  const revokeProjection = useCallback(() => {
    if (!signal.aborted) onDenied();
  }, [signal, onDenied]);

  useLayoutEffect(() => {
    const unsubscribe = client.getQueryCache().subscribe(({ query, ...event }) => {
      const key: unknown = query.queryKey;
      if (signal.aborted || !Array.isArray(key) || key.at(0) !== identity) return;
      if (event.type !== 'updated' || event.action.type !== 'error') return;
      const error: unknown = event.action.error;
      if (error instanceof HttpFailure && (error.status === 401 || error.status === 403))
        revokeProjection();
    });
    return () => {
      unsubscribe();
      controller.abort();
      const reason: unknown = snapshot.signal.reason;
      const watchdog = reason instanceof DOMException && reason.message === 'watchdog';
      client.removeQueries({
        queryKey: [identity],
        predicate: (query) => !watchdog || query.meta?.['retainOnWatchdog'] !== true,
      });
    };
  }, [client, controller, identity, signal, snapshot.signal, revokeProjection]);

  return children(scope, snapshot.data.refreshVersion, revokeProjection);
}

function useRecoveryCleanup(client: QueryClient, prefix: string, revision: number | undefined) {
  const { pathname, search } = useLocation();
  const filters = new URLSearchParams(search);
  const account = filters.get('channel')?.toLowerCase() ?? '';
  const groups = filters.get('group_ids') ?? '';
  useLayoutEffect(() => {
    // Drop a retained lookup when the recovered cabinet has a different access revision.
    if (revision === undefined) return;
    client.removeQueries({
      predicate: ({ queryKey: [identity], meta }) =>
        meta?.['retainOnWatchdog'] === true &&
        typeof identity === 'string' &&
        identity.startsWith(prefix) &&
        identity !== prefix + String(revision),
    });
  }, [client, prefix, revision]);

  useLayoutEffect(
    () => () => {
      // The selection and group filter can change while the protected subtree is absent.
      for (const { queryKey } of client.getQueryCache().findAll({
        predicate: ({ queryKey: [identity], meta }) =>
          meta?.['retainOnWatchdog'] === true &&
          typeof identity === 'string' &&
          identity.startsWith(prefix),
      }))
        client.setQueryData(queryKey, null);
    },
    [client, prefix, pathname, account, groups],
  );
}

export function Page({ scope, session, children }: PageProps): ReactElement {
  const { pathname } = useLocation();
  const subjectId = MessageBoxUuid.safeParse(pathname.split('/')[2]?.toLowerCase()).data ?? null;
  const client = useQueryClient();
  const instance = useId();
  const [advance] = useState(() => {
    let version = 0;
    return () => ++version;
  });
  const prefix = JSON.stringify([scope.identity, instance]) + ':';
  const model = useFreshness({
    scope,
    contextKey: subjectId ?? 'cabinet-inbox',
    expiresAt: Date.parse(session.expiresAt),
    read: inboxRead(session, advance),
    onCleanup: (reason) => {
      client.removeQueries({
        predicate: ({ queryKey: [identity], meta }) =>
          typeof identity === 'string' &&
          identity.startsWith(prefix) &&
          (reason !== 'watchdog' || meta?.['retainOnWatchdog'] !== true),
      });
    },
  });

  useRecoveryCleanup(client, prefix, model.snapshot?.data.accessRevision);
  const refresh = useCabinetRealtime(
    { scope, subjectId, csrf: session.csrfToken },
    model,
    model.status !== 'denied' && model.status !== 'expired',
  );

  return (
    <FreshnessView model={{ ...model, refresh }}>
      {(snapshot) => {
        const identity = prefix + String(snapshot.data.accessRevision);
        return (
          <Projection
            key={identity}
            identity={identity}
            snapshot={snapshot}
            onDenied={model.revoke}
          >
            {children}
          </Projection>
        );
      }}
    </FreshnessView>
  );
}
