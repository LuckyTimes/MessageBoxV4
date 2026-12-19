import { Providers, useAccessContext } from './providers';
import { Shell } from './Shell';
import { Page as AccountsPage } from '#pages/accounts-ui';
import { Page as ClientAdminPage } from '#pages/client-admin-ui';
import { Page as CommunityPage } from '#pages/community-ui';
import { Page as ComposerPage } from '#pages/composer-ui';
import { Page as ContactsPage } from '#pages/contacts-ui';
import { Page as DialogIframePage } from '#pages/dialog-iframe-ui';
import { Page as FullIframePage } from '#pages/full-iframe-ui';
import { Page as FreshnessPage } from '#pages/freshness-ui';
import { Page as InboxPage, type InboxPageFilters } from '#pages/inbox-ui';
import { Page as IntegrationPage } from '#pages/integration-ui';
import { Page as MediaPage } from '#pages/media-ui';
import { Page as SessionPage } from '#pages/session-ui';
import { Page as TimelinePage } from '#pages/timeline-ui';
import type { AuthenticatedLocalSession } from '#features/login-workspace-ui';
import type { AccessScope } from '#shared/api';
import { MessageBoxDialogListQuery } from '@app/contracts';
import { CabinetSession } from './cabinet-session';
import { useLayoutEffect, useRef, useState, type ComponentProps, type ReactElement } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';

type Page = 'messages' | 'contacts' | 'accounts' | 'employees' | 'integrations';
type Filter = 'all' | 'queue' | 'mine';
export interface MessageBoxRoute {
  page: Page;
  selection: string;
  filter: Filter;
  channel: string;
  groupIds?: InboxPageFilters['groupIds'];
  searchMode?: InboxPageFilters['searchMode'];
  search?: string;
}
export interface ParsedRoute {
  route: MessageBoxRoute;
  canonical: string;
  invalid: boolean;
}
const selector = /^[A-Za-z0-9_-]{1,200}$/;

function readSelection(value: string | undefined): string {
  if (!value) return '';
  try {
    const decoded = decodeURIComponent(value);
    return selector.test(decoded) ? decoded : '';
  } catch {
    return '';
  }
}

function inboxSearch(route: MessageBoxRoute): string {
  const query = new URLSearchParams();
  if (route.filter !== 'all') query.set('filter', route.filter);
  if (route.channel !== 'all') query.set('channel', route.channel);
  if (route.groupIds?.length) query.set('group_ids', route.groupIds.join(','));
  if (route.searchMode === 'server') query.set('search', route.searchMode);
  if (route.search) query.set('q', route.search);
  return query.toString();
}

export function serializeRoute(route: MessageBoxRoute): string {
  const selected = route.page === 'messages' || route.page === 'accounts';
  const path =
    '/' +
    route.page +
    (selected && route.selection ? '/' + encodeURIComponent(route.selection) : '');
  const search = route.page === 'messages' ? inboxSearch(route) : '';
  return path + (search ? '?' + search : '');
}

function readPage(value: string | undefined): Page {
  switch (value) {
    case 'contacts':
    case 'accounts':
    case 'employees':
    case 'integrations':
      return value;
    default:
      return 'messages';
  }
}

function readInboxQuery(params: URLSearchParams) {
  const rawSearch = params.get('search') ?? 'local';
  const searchMode = rawSearch === 'server' ? 'server' : 'local';
  const parsed = MessageBoxDialogListQuery.safeParse({ group_ids: params.get('group_ids') ?? '' });
  return {
    fields: {
      groupIds: parsed.success ? parsed.data.group_ids : [],
      searchMode,
      search: params.get('q') ?? '',
    } satisfies Pick<MessageBoxRoute, 'groupIds' | 'searchMode' | 'search'>,
    invalid: !parsed.success || rawSearch !== searchMode,
  };
}

function queryState(page: Page, search: string) {
  const params = new URLSearchParams(search);
  const rawFilter = params.get('filter') ?? 'all';
  const filter: Filter = rawFilter === 'queue' || rawFilter === 'mine' ? rawFilter : 'all';
  const rawChannel = params.get('channel') ?? 'all';
  const channel = selector.test(rawChannel) ? rawChannel : 'all';
  const invalid = rawFilter !== filter || !selector.test(rawChannel);
  if (page !== 'messages') return { fields: { filter: 'all', channel: 'all' } as const, invalid };
  const inbox = readInboxQuery(params);
  return { fields: { filter, channel, ...inbox.fields }, invalid: invalid || inbox.invalid };
}

export function parseRoute(pathname: string, search: string): ParsedRoute {
  const segments = pathname.replace(/\/$/, '').split('/').slice(1);
  const page = readPage(segments[0]);
  const selected = page === 'messages' || page === 'accounts';
  const selection = selected ? readSelection(segments[1]) : '';
  const query = queryState(page, search);
  const route: MessageBoxRoute = { page, selection, ...query.fields };
  const canonical = serializeRoute(route);
  const path = canonical.split('?')[0] ?? '/messages';
  const validPath = pathname === '/' || pathname === path || pathname === path + '/';
  return { route, canonical, invalid: !validPath || query.invalid };
}

function wasCorrected(state: unknown): boolean {
  if (!state || typeof state !== 'object') return false;
  return 'invalidRoute' in state && state.invalidRoute === true;
}

type CabinetHistory = ComponentProps<typeof AccountsPage>['history'] & {
  deniedIntegrationSessions: Set<string>;
};

function inboxFilters(route: MessageBoxRoute): InboxPageFilters {
  return {
    mode: route.filter,
    groupIds: route.groupIds ?? [],
    accountId: route.channel === 'all' ? '' : route.channel,
    searchMode: route.searchMode ?? 'local',
    search: route.search ?? '',
  };
}

function withInboxFilters(
  route: MessageBoxRoute,
  { mode: filter, accountId, ...criteria }: InboxPageFilters,
): MessageBoxRoute {
  return { ...route, ...criteria, filter, channel: accountId || 'all' };
}

function renderInboxSelection(
  scope: AccessScope,
  session: AuthenticatedLocalSession,
  subjectId: string | null,
  cabinet: NonNullable<ComponentProps<typeof CommunityPage>['cabinet']>,
): NonNullable<ComponentProps<typeof InboxPage>['renderSelection']> {
  const accountFilter = cabinet.filters.accountId;
  const access = { scope, principal: session.principal };
  return ({ refreshList, ...selection }) => (
    <ComposerPage
      {...selection}
      access={{ scope, session }}
      accountFilter={accountFilter}
      subjectId={subjectId}
      refreshList={refreshList}
      renderConversation={({ onReplyChange, timelineVersion, onReplyHistory, renderRetry }) => (
        <MediaPage
          current={selection.current}
          scope={scope}
          refreshVersion={timelineVersion}
          onReplyHistory={onReplyHistory}
          renderTimeline={(media) => (
            <TimelinePage
              {...selection}
              {...media}
              renderRetry={renderRetry}
              refreshVersion={timelineVersion}
              access={access}
              accountId={accountFilter.toLowerCase() || null}
              csrfToken={session.csrfToken}
              onReadConfirmed={refreshList}
              renderSession={(onModalChange) => (
                <CommunityPage
                  {...selection}
                  {...{ access, accountId: accountFilter, onModalChange, cabinet }}
                  renderSession={(onModalChange) => (
                    <SessionPage
                      {...selection}
                      {...{ session, scope, accountFilter, onModalChange, onReplyChange }}
                    />
                  )}
                />
              )}
            />
          )}
        />
      )}
    />
  );
}

interface InboxRouteProps {
  session: AuthenticatedLocalSession;
  scope: AccessScope;
  route: MessageBoxRoute;
  entries: Map<string, AbortSignal>;
}

function InboxRoute({ session, scope, route, entries }: InboxRouteProps): ReactElement {
  const location = useLocation();
  const { key, pathname, search } = location;
  const navigate = useNavigate();
  const { signal } = scope;
  const entryScope = entries.get(key);
  const active = useRef<typeof location | null>(null);
  const address = pathname + search;
  useLayoutEffect(() => {
    active.current = location;
    // An in-tab history entry can outlive the cabinet epoch that used it.
    if (!entryScope && !signal.aborted && address !== '/messages') entries.set(key, signal);
    return () => {
      active.current = null;
    };
  }, [entries, entryScope, location, key, address, signal]);

  if (entryScope && entryScope !== signal) return <Navigate to="/messages" replace />;

  const filters = inboxFilters(route);
  const subject = route.selection.toLowerCase() || null;
  function change(next: MessageBoxRoute, replace = false): void {
    const target = serializeRoute(next);
    if (active.current === location && !signal.aborted && target !== address) {
      if (replace) entries.delete(key);
      void navigate(target, { replace });
    }
  }
  function select(selection: string | null, replace?: boolean) {
    change({ ...route, selection: selection ?? '' }, replace);
  }
  const cabinet = { filters, csrf: session.csrfToken, onOpenChild: select };
  return (
    <FreshnessPage scope={scope} session={session}>
      {(projection, refreshVersion, onInboxAccessLost) => (
        <InboxPage
          refreshVersion={refreshVersion}
          access={{ scope: projection, principal: session.principal }}
          onInboxAccessLost={onInboxAccessLost}
          filters={filters}
          subjectId={route.selection || null}
          onSubjectChange={select}
          onFiltersChange={(next) => {
            change(withInboxFilters(route, next), next.search !== filters.search);
          }}
          renderDialog={(dialog) => <ContactsPage mode="binding" session={session} {...dialog} />}
          renderSelection={renderInboxSelection(projection, session, subject, cabinet)}
        />
      )}
    </FreshnessPage>
  );
}

type CabinetPagesProps = Pick<InboxRouteProps, 'session' | 'route'> & { history: CabinetHistory };

function CabinetPages({ session, route, history }: CabinetPagesProps): ReactElement | null {
  const context = useAccessContext();
  if (!context) return null;
  const { scope } = context;
  if (route.page === 'messages')
    return <InboxRoute session={session} scope={scope} route={route} entries={history.entries} />;
  if (route.page === 'employees') return <ClientAdminPage session={session} scope={scope} />;
  const access = { session, scope, onAccessLost: context.retire.bind(context) };
  if (route.page === 'contacts') return <ContactsPage {...access} />;
  if (route.page === 'integrations') return <IntegrationPage {...access} history={history} />;
  return <AccountsPage {...access} accountId={route.selection || null} history={history} />;
}

export function MessageBoxRouter(): ReactElement {
  const location = useLocation();
  const [entry] = useState(location.pathname);
  const [history] = useState<CabinetHistory>(() => ({
    entries: new Map(),
    deniedAccountSessions: new Set(),
    deniedIntegrationSessions: new Set(),
  }));
  const path = ['/embed/launch', '/embed/cabinet/launch'].includes(entry)
    ? entry
    : location.pathname;
  if (path === '/embed/cabinet/launch') {
    const frame = <Shell navigation={null} children={<FullIframePage />} />;
    return <Providers context={null} appearanceMode="full-frame" children={frame} />;
  }
  if (path === '/embed/launch')
    return <Providers context={null} appearanceMode="dialog" children={<DialogIframePage />} />;
  if (path === '/platform/workspaces') {
    const back = <Link to="/messages">Кабинет</Link>;
    const platform = <Shell navigation={back} children={<ClientAdminPage mode="platform" />} />;
    return <Providers context={null} children={platform} />;
  }
  return <CabinetRoute history={history} />;
}
function CabinetRoute({ history }: { history: CabinetHistory }): ReactElement {
  const location = useLocation();
  const parsed = parseRoute(location.pathname, location.search);
  const corrected = wasCorrected(location.state);
  if (location.pathname + location.search + location.hash !== parsed.canonical) {
    return <Navigate to={parsed.canonical} replace state={{ invalidRoute: parsed.invalid }} />;
  }
  return (
    <CabinetSession
      notice={corrected && <p role="alert">Некорректный адрес исправлен.</p>}
      navigation={
        <nav aria-label="Разделы">
          <Link to="/messages">Сообщения</Link> <Link to="/contacts">Контакты</Link>{' '}
          <Link to="/accounts">Каналы</Link> <Link to="/employees">Сотрудники</Link>{' '}
          <Link to="/integrations">Интеграции</Link>
        </nav>
      }
    >
      {({ session }) => <CabinetPages session={session} route={parsed.route} history={history} />}
    </CabinetSession>
  );
}
