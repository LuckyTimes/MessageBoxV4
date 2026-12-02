import { ThemeProvider } from './theme/ThemeProvider';
import './styles/reset.css';
import './styles/tokens.css';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createContext, useContext, useLayoutEffect, useSyncExternalStore } from 'react';
import type { ReactElement, ReactNode } from 'react';
import type { AccessScope } from '#shared/api';

export class AccessContext {
  readonly scope: AccessScope;
  readonly queryClient: QueryClient;
  private readonly controller = new AbortController();

  constructor(identity: string) {
    if (!identity) throw new Error('Access context identity is required.');
    this.scope = { identity, signal: this.controller.signal };
    this.queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
  }

  queryKey(resource: readonly unknown[]): readonly unknown[] {
    return [this.scope.identity, ...resource];
  }

  retire(): void {
    this.controller.abort();
    void this.queryClient.cancelQueries();
    this.queryClient.clear();
  }
}

const accessContext = createContext<AccessContext | null>(null);

export function useAccessContext(): AccessContext | null {
  return useContext(accessContext);
}

interface ProvidersProps {
  context: AccessContext | null;
  appearanceMode?: 'cabinet' | 'full-frame' | 'dialog';
  disposalOwner?: 'provider' | 'caller';
  children: ReactNode;
}

export function Providers({
  context,
  children,
  appearanceMode = 'cabinet',
  disposalOwner = 'provider',
}: ProvidersProps): ReactElement {
  useLayoutEffect(
    () => () => {
      if (disposalOwner === 'provider') context?.retire();
    },
    [context, disposalOwner],
  );
  const retired = useSyncExternalStore(
    (notify) => {
      context?.scope.signal.addEventListener('abort', notify);
      return () => context?.scope.signal.removeEventListener('abort', notify);
    },
    () => context?.scope.signal.aborted ?? true,
    () => true,
  );
  if (!context || retired) {
    return (
      <ThemeProvider mode={appearanceMode}>
        <accessContext.Provider value={null}>{children}</accessContext.Provider>
      </ThemeProvider>
    );
  }
  return (
    <ThemeProvider mode={appearanceMode}>
      <accessContext.Provider value={context}>
        <QueryClientProvider client={context.queryClient}>{children}</QueryClientProvider>
      </accessContext.Provider>
    </ThemeProvider>
  );
}
