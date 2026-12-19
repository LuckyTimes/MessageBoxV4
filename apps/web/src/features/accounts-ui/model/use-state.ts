import { useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useInfiniteQuery, useIsFetching, useQuery } from '@tanstack/react-query';
import type {
  InfiniteData,
  QueryClient,
  UseInfiniteQueryResult,
  UseQueryResult,
} from '@tanstack/react-query';
import type {
  MessageBoxConnectorLogPageResponse,
  MessageBoxConnectorLogQuery,
  MessageBoxProvider,
  MessageBoxProviderAccountCatalogResponse,
  MessageBoxProviderAccountHealthWithHistoryResponse,
  MessageBoxProviderAccountResponse,
} from '@app/contracts';
import { HttpFailure } from '#shared/api';
import { allowedActions, useOperations } from './use-operations';
import {
  canReadAuthorization,
  catalogLimit,
  changeAuthorization,
  createAccount,
  readAccount,
  readCatalog,
  readHealth,
  readLogs,
  retryStop,
  updateAccount,
} from '../api/requests';
import type { AccountDetails, AccountEdit, AccountsAccess, AuthAction } from '../api/requests';

export type AccountsLifetime = Readonly<{
  access: AccountsAccess;
  client: QueryClient;
  prefix: readonly unknown[];
  active: (signal: AbortSignal) => boolean;
  guard: <T>(signal: AbortSignal, run: () => Promise<T>) => Promise<T>;
}>;
const queryOptions = {
  retry: false,
  gcTime: 0,
  staleTime: Infinity,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
} as const;

interface CatalogState {
  lifetime: AccountsLifetime;
  ops: ReturnType<typeof useOperations>;
  catalog: UseInfiniteQueryResult<InfiniteData<MessageBoxProviderAccountCatalogResponse>>;
  create: (provider: MessageBoxProvider, name: string) => void;
}
export function useAccounts(lifetime: AccountsLifetime): CatalogState {
  const ops = useOperations(lifetime);
  const catalog = useInfiniteQuery({
    ...queryOptions,
    queryKey: [...lifetime.prefix, 'catalog'],
    initialPageParam: null as string | null,
    queryFn: ({ signal, pageParam }) =>
      lifetime.guard(signal, () => readCatalog({ access: lifetime.access, signal }, pageParam)),
    getNextPageParam: ({ accounts }) =>
      accounts.length === catalogLimit ? accounts.at(-1)?.id : undefined,
  });
  function create(provider: MessageBoxProvider, name: string): void {
    if (!catalog.isSuccess || catalog.isFetching) return;
    ops.launch('catalog', async (signal) => {
      await createAccount({ access: lifetime.access, signal }, { provider, name });
      if (lifetime.active(signal)) await catalog.refetch();
      return 'saved';
    });
  }
  return { lifetime, ops, catalog, create };
}

function useExpired(expiresAt: string | null | undefined): boolean {
  const deadline = expiresAt ? Date.parse(expiresAt) : Infinity;
  return useSyncExternalStore(
    (notify) => {
      let timer: ReturnType<typeof setTimeout> | undefined;
      function schedule(): void {
        const delay = deadline - Date.now();
        if (delay <= 0) notify();
        else timer = setTimeout(schedule, Math.min(delay, 2_147_483_647));
      }
      if (Number.isFinite(deadline) && deadline > Date.now()) schedule();
      return () => {
        clearTimeout(timer);
      };
    },
    () => Date.now() >= deadline,
    () => false,
  );
}

function useDetails(lifetime: AccountsLifetime, accountId: string) {
  const { access, client, guard, prefix } = lifetime;
  const base = [...prefix, 'detail', accountId];
  const key = [...base, useId()];
  const healthKey = [...prefix, 'diagnostics', accountId, 'health'];
  const query = useQuery({
    ...queryOptions,
    queryKey: key,
    queryFn: ({ signal }) => guard(signal, () => readAccount({ access, signal }, accountId)),
  });
  async function refresh(signal: AbortSignal): Promise<void> {
    await client.cancelQueries({ queryKey: base });
    if (lifetime.active(signal)) await client.invalidateQueries({ queryKey: base });
  }
  async function refreshHealth(): Promise<void> {
    await client.refetchQueries({ queryKey: healthKey, type: 'active' }, { cancelRefetch: false });
  }
  function rememberAuth(auth: NonNullable<AccountDetails['auth']>): void {
    client.setQueryData<AccountDetails>(key, (old) => old && { ...old, auth });
  }
  return { query, refresh, refreshHealth, rememberAuth };
}

type QrImage = Readonly<{ value: string; revision: number }>;
function visibleQr(image: QrImage | null, revision?: number): string | null {
  return image && image.revision === revision ? image.value : null;
}

function useQr(state: AccountDetails['auth'], current: boolean) {
  const [image, setImage] = useState<QrImage | null>(null);
  const expired = useExpired(state?.expiresAt);
  const qr = current && !expired ? visibleQr(image, state?.revision) : null;
  if (image && !qr) setImage(null);
  function showQr({ state, qr }: Awaited<ReturnType<typeof changeAuthorization>>): void {
    if (qr && state.phase === 'waiting_qr' && state.expiresAt)
      setImage({ value: qr, revision: state.revision });
  }
  return {
    qr,
    expired,
    showQr,
    clearQr: () => {
      setImage(null);
    },
  };
}

function useAuth(model: CatalogState, detail: ReturnType<typeof useDetails>, accountId: string) {
  const { lifetime, ops } = model;
  const { query } = detail;
  const mounted = useRef(false);
  useLayoutEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const state = query.isSuccess ? query.data.auth : null;
  const current = query.isSuccess && !query.isFetching;
  const { qr, expired, showQr, clearQr } = useQr(state, current);
  const actions = current ? allowedActions(query.data, expired) : [];
  function authorize(action: AuthAction): void {
    if (!state || !actions.includes(action.kind)) return;
    if (lifetime.client.isFetching({ queryKey: [...lifetime.prefix, 'diagnostics', accountId] }))
      return;
    clearQr();
    ops.launch(
      accountId,
      async (signal) => {
        const result = await changeAuthorization(
          { access: lifetime.access, signal },
          state,
          action,
        );
        if (!lifetime.active(signal)) return null;
        if (mounted.current) {
          detail.rememberAuth(result.state);
          showQr(result);
        }
        if (!mounted.current || result.state.phase === 'connected') {
          await detail.refresh(signal);
          if (lifetime.active(signal)) await detail.refreshHealth();
        }
        if (result.state.phase === 'uncertain') return 'uncertain';
        if (action.kind !== 'credentials') return null;
        return result.state.credentialsConfigured ? 'saved' : 'uncertain';
      },
      'auth',
    );
  }
  return { expired, qr, actions, authorize, clearQr };
}

type AccountModel = Omit<ReturnType<typeof useAuth>, 'clearQr'> & {
  query: ReturnType<typeof useDetails>['query'];
  isReadingDiagnostics: boolean;
  edit: (edit: AccountEdit) => void;
  repeatStop?: () => void;
  reload: () => void;
};
export function useAccount(model: CatalogState, accountId: string): AccountModel {
  const { lifetime, ops, catalog } = model;
  const detail = useDetails(lifetime, accountId);
  const { query } = detail;
  const { clearQr, ...auth } = useAuth(model, detail, accountId);
  const diagnostics = { queryKey: [...lifetime.prefix, 'diagnostics', accountId] };
  const isReadingDiagnostics = useIsFetching(diagnostics) > 0;
  // Diagnostics take a shared account lock, whereas lifecycle and auth readback can take it exclusively.
  function edit(command: AccountEdit): void {
    if (!query.isSuccess || query.isFetching || query.data.account.archived) return;
    if (lifetime.client.isFetching(diagnostics)) return;
    const { account } = query.data;
    clearQr();
    ops.launch(accountId, async (signal) => {
      await updateAccount({ access: lifetime.access, signal }, account, command);
      if (lifetime.active(signal)) await catalog.refetch();
      // The detail refresh can start diagnostics for the new account revision.
      await detail.refresh(signal);
      return 'saved';
    });
  }
  function repeatStop(): void {
    if (!query.isSuccess || query.isFetching || lifetime.client.isFetching(diagnostics)) return;
    if (!query.data.account.stop?.current || query.data.account.stop.state !== 'unknown') return;
    ops.launch(accountId, async (signal) => {
      const completed = await retryStop({ access: lifetime.access, signal }, accountId);
      await detail.refresh(signal);
      return completed ? 'saved' : 'uncertain';
    });
  }
  function reload(): void {
    if (lifetime.client.isFetching(diagnostics)) return;
    clearQr();
    ops.reload(accountId, async () => {
      const result = await query.refetch();
      if (!result.isSuccess) return result;
      await detail.refreshHealth();
      const { account, auth } = result.data;
      const needsAuth = ops.awaitsAuthorization(accountId) && canReadAuthorization(account);
      return { isSuccess: !needsAuth || auth !== null };
    });
  }
  return {
    query,
    ...auth,
    edit,
    reload,
    isReadingDiagnostics,
    repeatStop: lifetime.access.scope.cabinet ? repeatStop : undefined,
  };
}

function useDiagnosticKey({ client, prefix }: AccountsLifetime, ...parts: string[]) {
  const instance = useId();
  const [queryKey] = useState(() => [...prefix, 'diagnostics', ...parts, instance]);
  useLayoutEffect(() => () => void client.cancelQueries({ queryKey }), [client, queryKey]);
  return queryKey;
}

export function useAccountHealth(
  lifetime: AccountsLifetime,
  account: MessageBoxProviderAccountResponse,
): UseQueryResult<MessageBoxProviderAccountHealthWithHistoryResponse> {
  const { access, guard } = lifetime;
  return useQuery({
    ...queryOptions,
    queryKey: useDiagnosticKey(lifetime, account.id, 'health'),
    queryFn: ({ signal }) => guard(signal, () => readHealth({ access, signal }, account)),
  });
}

export function useAccountLogs(
  lifetime: AccountsLifetime,
  accountId: string,
  level: MessageBoxConnectorLogQuery['level'],
): {
  query: UseInfiniteQueryResult<InfiniteData<MessageBoxConnectorLogPageResponse>>;
  refresh: () => void;
} {
  const { access, client, guard } = lifetime;
  const queryKey = useDiagnosticKey(lifetime, accountId, 'logs', level);
  const query = useInfiniteQuery({
    ...queryOptions,
    queryKey,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ signal, pageParam }) =>
      guard(signal, () => readLogs({ access, signal }, accountId, { level, cursor: pageParam })),
    getNextPageParam: ({ nextCursor }) => nextCursor ?? undefined,
  });
  return { query, refresh: () => void client.resetQueries({ queryKey, exact: true }) };
}

export async function drawQr(
  canvas: HTMLCanvasElement,
  value: string,
  signal: AbortSignal,
): Promise<void> {
  const base64 = value.replace(/^data:image\/png;base64,/, '');
  if (!/^iVBORw0KGgo[A-Za-z0-9+/]*={0,2}$/.test(base64)) throw new HttpFailure('protocol');
  const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
  const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
  try {
    if (signal.aborted) return;
    const context = canvas.getContext('2d');
    if (!context) throw new HttpFailure('protocol');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    context.drawImage(bitmap, 0, 0);
    canvas.hidden = false;
  } finally {
    bitmap.close();
  }
}
