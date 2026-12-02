import type { MessageBoxProviderAccountCatalogResponse } from '@app/contracts';
import { readAccountCatalog } from '../api/access-requests';
import { useId, useLayoutEffect, useState, useSyncExternalStore } from 'react';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { InfiniteData } from '@tanstack/react-query';
import { readAudit, readOverview } from '../api/requests';
import { AdminLifetime } from './mutation-outcome';
import type {
  AdminAudit,
  AdminCommand,
  AdminOverview,
  AdminMember,
  AdminSnapshot,
  TenantAdminModel,
  TenantAdminProps,
} from './types';

function useOverview(
  lifetime: AdminLifetime,
  key: readonly unknown[],
  active: boolean,
  generation: number,
) {
  return useInfiniteQuery<
    AdminOverview,
    Error,
    InfiniteData<AdminOverview>,
    readonly unknown[],
    string | null
  >({
    queryKey: [...key, 'overview'],
    enabled: active,
    initialPageParam: null,
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    getNextPageParam: (page) => page.nextAfterUserId,
    queryFn: async ({ signal, pageParam }) => {
      const access = lifetime.access(generation);
      const value = await readOverview(access, pageParam, signal);
      lifetime.access(generation);
      return value;
    },
  });
}
function useAudit(
  lifetime: AdminLifetime,
  key: readonly unknown[],
  active: boolean,
  generation: number,
) {
  return useInfiniteQuery<
    AdminAudit,
    Error,
    InfiniteData<AdminAudit>,
    readonly unknown[],
    string | null
  >({
    queryKey: [...key, 'audit'],
    enabled: active,
    initialPageParam: null,
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    getNextPageParam: (page) => page.nextCursor,
    queryFn: async ({ signal, pageParam }) => {
      const access = lifetime.access(generation);
      const value = await readAudit(access, pageParam, signal);
      lifetime.access(generation);
      return value;
    },
  });
}
function useCatalog(lifetime: AdminLifetime, key: readonly unknown[], snapshot: AdminSnapshot) {
  return useInfiniteQuery<
    MessageBoxProviderAccountCatalogResponse,
    Error,
    InfiniteData<MessageBoxProviderAccountCatalogResponse>,
    readonly unknown[],
    string | null
  >({
    queryKey: [...key, 'catalog'],
    enabled: snapshot.active,
    initialPageParam: null,
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    getNextPageParam: (page) =>
      page.accounts.length === 100 ? page.accounts.at(-1)?.id : undefined,
    queryFn: async ({ signal, pageParam }) => {
      const result = await readAccountCatalog(
        lifetime.access(snapshot.generation),
        pageParam,
        signal,
      );
      lifetime.access(snapshot.generation);
      return result;
    },
  });
}
function useAdminActions(lifetime: AdminLifetime, key: readonly unknown[]) {
  const mutation = useMutation({
    mutationKey: [...key, 'write'],
    mutationFn: (intent: object) => lifetime.execute(intent),
    retry: false,
    gcTime: 0,
  });
  return (command: AdminCommand) => {
    const intent = lifetime.prepare(command);
    if (intent) mutation.mutate(intent);
  };
}
function overviewMembers(data: InfiniteData<AdminOverview> | undefined): readonly AdminMember[] {
  return [
    ...new Map(
      data?.pages.flatMap((page) => page.items.map((member) => [member.id, member] as const)),
    ).values(),
  ];
}
function latestGroups(data: InfiniteData<AdminOverview> | undefined): AdminOverview['groups'] {
  return data?.pages.at(-1)?.groups ?? [];
}
function auditEvents(
  data: InfiniteData<AdminAudit> | undefined,
): readonly AdminAudit['items'][number][] {
  return [
    ...new Map(
      data?.pages.flatMap((page) => page.items.map((event) => [event.id, event] as const)),
    ).values(),
  ];
}
function mutationsBlocked(
  snapshot: AdminSnapshot,
  overview: TenantAdminModel['overview'],
): boolean {
  return (
    snapshot.pending ||
    overview.isFetching ||
    !!overview.error ||
    snapshot.outcome?.kind === 'conflict' ||
    snapshot.outcome?.kind === 'uncertain'
  );
}
export function useTenantAdmin(props: TenantAdminProps): TenantAdminModel {
  const id = useId();
  const client = useQueryClient();
  const [lifetime] = useState(() => new AdminLifetime());
  const snapshot = useSyncExternalStore(
    lifetime.subscribe,
    lifetime.getSnapshot,
    lifetime.getServerSnapshot,
  );
  const { session, scope } = props;
  useLayoutEffect(
    () => lifetime.start({ id, client, session, scope }),
    [lifetime, id, client, session, scope],
  );
  const key = ['client-admin', id, scope.identity, snapshot.generation];
  const overview = useOverview(lifetime, key, snapshot.active, snapshot.generation);
  const audit = useAudit(lifetime, key, snapshot.active, snapshot.generation);
  const catalog = useCatalog(lifetime, key, snapshot);
  const submit = useAdminActions(lifetime, key);
  return {
    snapshot,
    queryKey: key,
    access: () => lifetime.access(snapshot.generation),
    acknowledge: () => {
      lifetime.acknowledge();
    },
    catalog,
    accounts: [
      ...new Map(
        catalog.data?.pages.flatMap((page) =>
          page.accounts.map((account) => [account.id, account] as const),
        ),
      ).values(),
    ],
    overview,
    audit,
    submit,
    refresh: () => {
      lifetime.refresh();
    },
    members: overviewMembers(overview.data),
    groups: latestGroups(overview.data),
    events: auditEvents(audit.data),
    blocked:
      mutationsBlocked(snapshot, overview) ||
      catalog.isPending ||
      catalog.isFetching ||
      !!catalog.error,
  };
}
