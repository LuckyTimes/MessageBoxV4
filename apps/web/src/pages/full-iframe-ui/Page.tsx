import type { MessageBoxDialogResponse } from '@app/contracts';
import {
  QueryClient,
  QueryClientProvider,
  useQueryClient,
  useIsMutating,
  useIsFetching,
} from '@tanstack/react-query';
import { useCallback, useLayoutEffect, useMemo, useState } from 'react';
import { useCabinetRealtime } from '#features/freshness-ui';
import {
  FullIframeView,
  useCabinetRoute,
  sessionKey,
  isCurrent,
  type CabinetSession,
  type CabinetProjection,
} from '#features/full-iframe-ui';
import { InboxView, type InboxViewProps, type InboxSelection } from '#features/inbox-ui';
import { Workspace } from './Workspace';
import { Admin } from './Admin';
import { Contacts } from './Contacts';
import { useCabinetDrafts } from '#features/composer-ui';

type Frame = Readonly<{ session: CabinetSession; projection: CabinetProjection }>;
type State = Frame & { actions: ReturnType<typeof useActions> };
function useActions({ session, projection }: Frame) {
  const { scope, principal } = projection;
  const drafts = useCabinetDrafts(scope.signal);
  return useMemo(
    () => ({
      scope: { ...scope, canMutate: () => navigator.onLine && isCurrent({ scope, session }) },
      session: { principal },
      drafts,
    }),
    [scope, session, principal, drafts],
  );
}
type Filters = NonNullable<InboxViewProps['navigation']>['filters'];
const roleNames = {
  manager: 'Менеджер',
  supervisor: 'Супервизор',
  tenant_admin: 'Администратор организации',
} as const;
const initial: Filters = {
  mode: 'all',
  groupIds: [],
  accountId: '',
  searchMode: 'local',
  search: '',
};
const sections = {
  messages: 'Диалоги',
  contacts: 'Контакты',
  employees: 'Сотрудники и группы',
  accounts: 'Аккаунты',
};
type Section = keyof typeof sections;

function Navigation({ section, admin }: { section: Section; admin: boolean }) {
  const links: Section[] = ['messages', 'contacts'];
  if (admin) links.push('employees', 'accounts');
  return (
    <nav aria-label="Разделы кабинета">
      {links.map((link) => (
        <a key={link} href={'#' + link} aria-current={section === link ? 'page' : undefined}>
          {sections[link]}
        </a>
      ))}
    </nav>
  );
}

function useUpdates({ session, projection }: State, subjectId: string | null) {
  const { scope } = projection;
  const [version, update] = useState(0);
  const [manual, bump] = useState(0);
  const [degraded, setDegraded] = useState(false);
  const client = useQueryClient();
  const invalidate = useCallback(() => {
    if (scope.signal.aborted) return;
    update((value) => value + 1);
    if (subjectId)
      void client.invalidateQueries(
        { queryKey: sessionKey({ scope, subjectId }) },
        { cancelRefetch: false },
      );
  }, [client, scope, subjectId]);
  const recover = useCallback(() => {
    setDegraded(false);
    invalidate();
  }, [invalidate]);
  const refresh = useCallback(() => {
    bump((value) => value + 1);
    invalidate();
  }, [invalidate]);
  const degrade = useCallback(() => {
    setDegraded(true);
  }, []);
  const pending = useIsMutating();
  const reload = useCabinetRealtime(
    { scope, subjectId, csrf: undefined },
    { degrade, invalidate: recover, refresh, revoke: session.revoke },
    pending === 0,
  );
  return { version, manual, degraded, reload, invalidate };
}

function useRows({ projection: { scope, principal } }: State, contactsOnly: boolean) {
  const [rows, update] = useState<ReadonlyMap<string, MessageBoxDialogResponse>>(new Map());
  const acceptRows = useCallback(
    (items: readonly MessageBoxDialogResponse[], append: boolean) => {
      if (scope.signal.aborted) return;
      update((previous) => {
        const next = new Map(append ? previous : undefined);
        for (const row of items) next.set(row.id, row);
        return next;
      });
    },
    [scope],
  );
  const access = useMemo(
    () => ({ scope: { ...scope, acceptRows, contactsOnly, role: principal.role }, principal }),
    [scope, principal, acceptRows, contactsOnly],
  );
  return { rows, access };
}

function Manual({ updates }: { updates: ReturnType<typeof useUpdates> }) {
  const busy = useIsFetching() + useIsMutating() > 0;
  return (
    <div data-refresh="">
      <button type="button" disabled={busy} onClick={updates.reload}>
        Обновить
      </button>
      {updates.degraded && <span role="status">Восстанавливаем связь…</span>}
    </div>
  );
}

function Dialogs(props: State & { section: Section; selected: string | null }) {
  const { section, selected, projection, session } = props;
  const { rows, access } = useRows(props, section === 'contacts');
  const [choice, choose] = useState<InboxSelection | null>(null);
  const [filters, change] = useState(initial);
  const row = choice?.subjectId === selected ? rows.get(choice.subjectId) : undefined;
  const updates = useUpdates(props, row?.id ?? null);
  function select(selection: InboxSelection) {
    window.location.hash = section + '/' + selection.subjectId;
  }
  return (
    <>
      <Manual updates={updates} />
      <div data-dialogs="">
        <InboxView
          {...{ access }}
          refreshVersion={updates.version}
          onAccessLost={session.revoke}
          navigation={{
            filters,
            onFiltersChange: change,
            selectedSubjectId: selected,
            onSelect: select,
          }}
          onSelectionChange={choose}
        />
        <section aria-label="Выбранный диалог">
          {row ? (
            <Workspace
              key={row.id}
              {...{ projection, row, filters }}
              workspace={{ scope: projection.scope, session }}
              actions={props.actions}
              manual={updates.manual}
              degraded={updates.degraded}
              refresh={updates.invalidate}
            />
          ) : (
            <p>
              {selected
                ? 'Диалога пока нет в списке. Проверьте фильтры или загрузите следующую страницу.'
                : 'Выберите диалог из списка.'}
            </p>
          )}
        </section>
      </div>
    </>
  );
}

function SectionContent(props: State & ReturnType<typeof useCabinetRoute>) {
  const { section, selected, actions, projection, session } = props;
  if (section === 'employees' || section === 'accounts')
    return <Admin {...{ section, selected, actions, projection }} />;
  if (section === 'contacts' && !selected)
    return <Contacts scope={actions.scope} revoke={session.revoke} />;
  return <Dialogs {...props} key={section} />;
}

function Cabinet(props: Frame) {
  const { scope, access } = props.projection;
  const admin = access.role === 'tenant_admin';
  const route = useCabinetRoute(admin);
  const actions = useActions(props);
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: false,
            gcTime: 0,
            refetchOnWindowFocus: false,
            refetchOnReconnect: false,
          },
          mutations: { retry: false, gcTime: 0, networkMode: 'always' },
        },
      }),
  );
  useLayoutEffect(() => {
    const clear = () => {
      client.clear();
    };
    scope.signal.addEventListener('abort', clear, { once: true });
    return () => {
      scope.signal.removeEventListener('abort', clear);
      clear();
    };
  }, [client, scope]);
  return (
    <QueryClientProvider client={client}>
      <p>Ваша роль в организации — {roleNames[access.role]}.</p>
      <Navigation section={route.section} admin={admin} />
      {!admin && (
        <p>Управление сотрудниками, группами и аккаунтами доступно администратору организации.</p>
      )}
      <SectionContent {...props} {...route} actions={actions} />
    </QueryClientProvider>
  );
}

export function Page({ session }: Readonly<{ session: CabinetSession }>): React.JSX.Element {
  return (
    <>
      <h1>Кабинет MessageBox</h1>
      <FullIframeView session={session}>
        {(projection) => <Cabinet session={session} projection={projection} />}
      </FullIframeView>
    </>
  );
}
