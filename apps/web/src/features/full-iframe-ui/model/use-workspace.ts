import { useSyncExternalStore } from 'react';
import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import type { MessageBoxSessionStateResponse } from '@app/contracts';
import { readSession, type Selection } from '../api/requests';
import type { CabinetSession, WorkspaceScope } from './use-state';

export type Workspace = Readonly<{
  scope: WorkspaceScope;
  session: CabinetSession;
}>;
type Current = MessageBoxSessionStateResponse;

export function isCurrent({ scope, session }: Workspace): boolean {
  const value = session.getSnapshot();
  return (
    value.status === 'ready' && value.projection.scope === scope && value.projection.canDispatch()
  );
}

export function sessionKey({ scope, subjectId }: Selection): readonly [string, 'session', string] {
  return [scope.identity, 'session', subjectId] as const;
}

export function useCurrentSession(input: Selection): UseQueryResult<Current> {
  return useQuery({
    queryKey: sessionKey(input),
    queryFn: ({ signal }) => readSession(input, signal),
  });
}

type Section = 'messages' | 'contacts' | 'employees' | 'accounts';
function subscribe(notify: () => void) {
  window.addEventListener('hashchange', notify);
  window.addEventListener('popstate', notify);
  return () => {
    window.removeEventListener('hashchange', notify);
    window.removeEventListener('popstate', notify);
  };
}
function fragment() {
  return window.location.hash;
}

export function useCabinetRoute(admin: boolean): { section: Section; selected: string | null } {
  const hash = useSyncExternalStore(subscribe, fragment);
  if (admin && hash === '#employees') return { section: 'employees', selected: null };
  const account = /^#accounts(?:\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}))?$/u.exec(hash);
  if (admin && account) return { section: 'accounts', selected: account[1] ?? null };
  const match = /^#(contacts|messages)(?:\/([0-9a-f-]{36}))?$/u.exec(hash);
  return {
    section: match?.[1] === 'contacts' ? 'contacts' : 'messages',
    selected: match?.[2] ?? null,
  };
}
