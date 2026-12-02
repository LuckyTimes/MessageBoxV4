import { useId, useLayoutEffect, useState, useSyncExternalStore } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { PlatformAuthSnapshot } from './platform-auth-state';
import type { ProvisionSnapshot } from './provisioning-state';
import type { QueryClient } from '@tanstack/react-query';
import { PlatformAuth } from './platform-auth-state';
import { ProvisioningState } from './provisioning-state';

export interface PlatformModel {
  readonly auth: PlatformAuth;
  readonly workspaces: ProvisioningState;
  readonly session: PlatformAuthSnapshot;
  readonly snapshot: ProvisionSnapshot;
  readonly login: (key: object | null) => void;
  readonly submit: (key: object | null) => void;
  readonly logout: () => void;
}
export function usePlatformState(): PlatformModel {
  const id = useId();
  const client = useQueryClient();
  const [auth] = useState(() => new PlatformAuth());
  const [workspaces] = useState(() => new ProvisioningState(auth));
  const session = useSyncExternalStore(auth.subscribe, auth.getSnapshot, auth.getSnapshot);
  const snapshot = useSyncExternalStore(
    workspaces.subscribe,
    workspaces.getSnapshot,
    workspaces.getSnapshot,
  );
  usePlatformLifetime({ auth, workspaces, client, id });
  usePlatformSession(auth, id, session);
  const actions = usePlatformActions(auth, workspaces, id);
  return { auth, workspaces, session, snapshot, ...actions };
}
function usePlatformLifetime({
  auth,
  workspaces,
  client,
  id,
}: {
  auth: PlatformAuth;
  workspaces: ProvisioningState;
  client: QueryClient;
  id: string;
}) {
  useLayoutEffect(() => {
    const stop = auth.start();
    const unsubscribe = auth.subscribe(() => {
      if (auth.getSnapshot().phase !== 'authenticated') workspaces.clear();
    });
    return () => {
      unsubscribe();
      workspaces.clear();
      stop();
      client.removeQueries({ queryKey: ['platform-admin', id] });
      const cache = client.getMutationCache();
      for (const mutation of cache.findAll({ mutationKey: ['platform-admin', id] }))
        cache.remove(mutation);
    };
  }, [auth, workspaces, client, id]);
}
function usePlatformSession(auth: PlatformAuth, id: string, session: PlatformAuthSnapshot) {
  useQuery({
    queryKey: [
      'platform-admin',
      id,
      'session',
      session.phase === 'restoring' ? session.revision : 0,
    ],
    enabled: session.phase === 'restoring',
    queryFn: () => auth.restore(),
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}
function usePlatformActions(auth: PlatformAuth, workspaces: ProvisioningState, id: string) {
  const login = useMutation({
    mutationKey: ['platform-admin', id, 'login'],
    mutationFn: (key: object) => auth.login(key),
    retry: false,
    gcTime: 0,
  });
  const logout = useMutation({
    mutationKey: ['platform-admin', id, 'logout'],
    mutationFn: () => auth.logout(),
    retry: false,
    gcTime: 0,
  });
  const action = useMutation({
    mutationKey: ['platform-admin', id, 'workspaces'],
    mutationFn: (key: object) => workspaces.execute(key),
    retry: false,
    gcTime: 0,
  });
  return {
    login: (key: object | null) => {
      if (key) login.mutate(key);
    },
    submit: (key: object | null) => {
      if (key) action.mutate(key);
    },
    logout: () => {
      logout.mutate();
    },
  };
}
