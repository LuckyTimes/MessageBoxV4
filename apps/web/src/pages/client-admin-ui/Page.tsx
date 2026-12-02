import { useState, useLayoutEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PlatformView, TenantAdminView, type TenantAdminProps } from '#features/client-admin-ui';

type PageProps = ({ readonly mode?: 'tenant' } & TenantAdminProps) | { readonly mode: 'platform' };
function PlatformPage(): React.JSX.Element {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
      }),
  );
  useLayoutEffect(
    () => () => {
      client.clear();
    },
    [client],
  );
  return (
    <QueryClientProvider client={client}>
      <PlatformView />
    </QueryClientProvider>
  );
}
export function Page(props: PageProps): React.JSX.Element {
  return props.mode === 'platform' ? <PlatformPage /> : <TenantAdminView {...props} />;
}
