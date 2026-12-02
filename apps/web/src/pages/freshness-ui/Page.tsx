import { MessageBoxCurrentAccessResponse, MessageBoxDialogListResponse } from '@app/contracts';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useLocation } from 'react-router';
import { useCallback, useId, useLayoutEffect, useMemo, useState } from 'react';
import type { ReactElement, ReactNode } from 'react';
import {
  FreshnessView,
  useFreshness,
  type FreshnessOptions,
  type FreshnessSnapshot,
} from '#features/freshness-ui';
import type { AuthenticatedLocalSession } from '#features/login-workspace-ui';
import { HttpFailure, requestJson, requestLocalSession, type AccessScope } from '#shared/api';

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

function inboxRead(
  expected: AuthenticatedLocalSession,
  advance: () => number,
): FreshnessOptions<Confirmation>['read'] {
  return async ({ scope, contextKey }, signal) => {
    const current = await requestLocalSession({ signal: AbortSignal.any([scope.signal, signal]) });
    if (current.state !== 'authenticated' || !sameSession(expected, current))
      throw new HttpFailure('http', 401);

    const request = { scope, signal, credentials: { mode: 'local' } as const };
    const access = await requestJson({
      ...request,
      endpoint: '/v1/access/current',
      schema: MessageBoxCurrentAccessResponse,
    });
    if (
      access.role !== current.principal.role ||
      access.hasOwnerGrant !== current.principal.hasOwnerGrant
    )
      throw new HttpFailure('http', 403);

    // The Inbox owns filter, subject and history reads. Confirm its base
    // projection here without inserting a response into its query cache.
    await requestJson({
      ...request,
      endpoint: '/v1/subjects?mode=all&q=',
      schema: MessageBoxDialogListResponse,
    });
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
  isStale: boolean;
  onDenied: () => void;
  children: Content;
}>;

function Projection({
  identity,
  snapshot,
  isStale,
  onDenied,
  children,
}: ProjectionProps): ReactElement {
  const client = useQueryClient();
  const [controller] = useState(() => new AbortController());
  const signal = useMemo(
    () => AbortSignal.any([controller.signal, snapshot.signal]),
    [controller, snapshot.signal],
  );
  const scope = useMemo(
    () => ({ identity, signal, canMutate: snapshot.canMutate }),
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

  return (
    <div hidden={isStale} inert={isStale}>
      {children(scope, snapshot.data.refreshVersion, revokeProjection)}
    </div>
  );
}

function useRecoveryCleanup(client: QueryClient, prefix: string, revision: number | undefined) {
  const { pathname, search } = useLocation();
  const account = new URLSearchParams(search).get('channel')?.toLowerCase() ?? '';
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
      // The selected subject/account can change while the protected subtree is absent.
      for (const { queryKey } of client.getQueryCache().findAll({
        predicate: ({ queryKey: [identity], meta }) =>
          meta?.['retainOnWatchdog'] === true &&
          typeof identity === 'string' &&
          identity.startsWith(prefix),
      }))
        client.setQueryData(queryKey, null);
    },
    [client, prefix, pathname, account],
  );
}

export function Page({ scope, session, children }: PageProps): ReactElement {
  const client = useQueryClient();
  const instance = useId();
  const [advance] = useState(() => {
    let version = 0;
    return () => ++version;
  });
  const prefix = JSON.stringify([scope.identity, instance]) + ':';
  const model = useFreshness({
    scope,
    contextKey: 'cabinet-inbox',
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
  useLayoutEffect(() => {
    window.addEventListener('offline', model.degrade);
    window.addEventListener('online', model.invalidate);
    return () => {
      window.removeEventListener('offline', model.degrade);
      window.removeEventListener('online', model.invalidate);
    };
  }, [model.degrade, model.invalidate]);

  return (
    <FreshnessView model={model}>
      {(snapshot) => {
        const identity = prefix + String(snapshot.data.accessRevision);
        return (
          <Projection
            key={identity}
            identity={identity}
            snapshot={snapshot}
            isStale={model.status === 'stale'}
            onDenied={model.revoke}
          >
            {children}
          </Projection>
        );
      }}
    </FreshnessView>
  );
}
