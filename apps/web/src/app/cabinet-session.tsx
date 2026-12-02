import { useLayoutEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { Page } from '../pages/login-workspace-ui';
import { CabinetLifetime, type CabinetSnapshot } from './cabinet-lifetime';
import type { AccessScope } from '#shared/api';
import type { AuthenticatedLocalSession } from '#features/login-workspace-ui';
import { Providers } from './providers';
import { Shell } from './Shell';

interface CabinetContent {
  readonly session: AuthenticatedLocalSession;
  readonly scope: AccessScope;
}
interface CabinetSessionProps {
  readonly navigation: ReactNode;
  readonly notice?: ReactNode;
  readonly children: ReactNode | ((content: CabinetContent) => ReactNode);
}
function AuthenticatedContent({
  snapshot,
  children,
}: {
  snapshot: CabinetSnapshot;
  children: CabinetSessionProps['children'];
}): React.JSX.Element | null {
  if (!snapshot.context || !snapshot.session) return null;
  const content = { session: snapshot.session, scope: snapshot.context.scope };
  return (
    <Providers key={content.scope.identity} context={snapshot.context} disposalOwner="caller">
      {typeof children === 'function' ? children(content) : children}
    </Providers>
  );
}
export function CabinetSession({
  navigation,
  notice,
  children,
}: CabinetSessionProps): React.JSX.Element {
  const [lifetime] = useState(() => new CabinetLifetime());
  const snapshot = useSyncExternalStore(
    lifetime.subscribe,
    lifetime.getSnapshot,
    lifetime.getServerSnapshot,
  );
  useLayoutEffect(() => lifetime.start(), [lifetime]);
  return (
    <Providers context={null}>
      <Shell navigation={navigation}>
        {notice}
        {snapshot.authClient && (
          <QueryClientProvider key={snapshot.generation} client={snapshot.authClient}>
            <Page
              onAuthenticated={(session) => {
                lifetime.authenticated(snapshot.generation, session);
              }}
              onClose={() => {
                lifetime.close(snapshot.generation);
              }}
            />
          </QueryClientProvider>
        )}
        <AuthenticatedContent snapshot={snapshot}>{children}</AuthenticatedContent>
      </Shell>
    </Providers>
  );
}
