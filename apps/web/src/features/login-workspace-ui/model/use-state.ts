import { useId, useLayoutEffect, useState, useSyncExternalStore } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { MessageBoxLocalLoginRequest } from '@app/contracts';
import { localAuthRequests } from '../api/requests';
import { AuthLifetime, type AuthLifetimeSnapshot } from './auth-lifetime';
import type { LoginWorkspaceCallbacks, LoginWorkspaceModel } from './auth-state';

function useAuthActions(id: string, lifetime: AuthLifetime) {
  const login = useMutation({
    mutationKey: ['local-auth', id, 'login'],
    mutationFn: (intent: object) => lifetime.login(intent),
    retry: false,
  });
  const logout = useMutation({
    mutationKey: ['local-auth', id, 'logout'],
    mutationFn: (intent: object) => lifetime.logout(intent),
    retry: false,
  });
  return {
    onLogin: (input: MessageBoxLocalLoginRequest) => {
      const intent = lifetime.prepareLogin(input);
      if (intent) login.mutate(intent);
    },
    onClose: () => {
      const intent = lifetime.requestClose();
      if (intent) logout.mutate(intent);
    },
  };
}
function useAuthQuery(id: string, lifetime: AuthLifetime, snapshot: AuthLifetimeSnapshot) {
  return useQuery({
    queryKey: ['local-auth', id, snapshot.generation, 'session'],
    queryFn: ({ signal }) => lifetime.restore(snapshot.generation, signal),
    enabled: snapshot.mounted && snapshot.state.phase === 'restoring',
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    refetchOnMount: false,
  });
}
export function useLoginWorkspace(callbacks: LoginWorkspaceCallbacks): LoginWorkspaceModel {
  const id = useId();
  const queryClient = useQueryClient();
  const [lifetime] = useState(() => new AuthLifetime());
  const snapshot = useSyncExternalStore(
    lifetime.subscribe,
    lifetime.getSnapshot,
    lifetime.getServerSnapshot,
  );
  useLayoutEffect(() => {
    lifetime.setCallbacks(callbacks);
  }, [lifetime, callbacks]);
  useLayoutEffect(
    () => lifetime.start({ id, queryClient, requests: localAuthRequests }),
    [lifetime, id, queryClient],
  );
  const actions = useAuthActions(id, lifetime);
  const session = useAuthQuery(id, lifetime, snapshot);
  return {
    state: snapshot.state,
    ...actions,
    onCheckSession: () => {
      void session.refetch();
    },
  };
}
