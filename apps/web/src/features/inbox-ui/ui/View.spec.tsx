import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode, act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { MessageBoxDialogResponse, MessageBoxProviderAccountResponse } from '@app/contracts';
import { InboxView } from '../index';
import type { InboxAccess } from '../index';

const id = (value: number): string => '00000000-0000-4000-8000-' + String(value).padStart(12, '0');
type WireRequest = RequestInit & { url: URL };
type Route = (request: WireRequest) => Response | Promise<Response>;
let host: HTMLElement;
let root: Root;
let client: QueryClient;
let controller: AbortController;
let requests: WireRequest[];
const select = vi.fn();
const lost = vi.fn();
const cursor = 'opaque+/=?';
const principal = {
  tenantId: id(1),
  userId: id(2),
  sessionId: id(3),
  membershipId: id(4),
  role: 'manager',
  hasOwnerGrant: false,
  authKind: 'local_cookie',
  purpose: 'cabinet',
  membershipRevision: '1',
  authRevision: '2',
  credentialRevision: '3',
} as const;

function classification(accessRevision = 1, role = 'manager'): Response {
  return Response.json({
    role,
    hasOwnerGrant: false,
    groupIds: [id(8)],
    sendPolicy: { mode: 'selected', accountIds: [] },
    configVersion: 1,
    accessRevision,
  });
}
function dialog(name: string, value = 11): MessageBoxDialogResponse {
  return {
    id: id(value),
    display_name: name,
    kind: 'contact',
    current_group_id: id(8),
    claim_group_ids: [id(8)],
    responsibility: { state: 'active', owner_user_id: id(2), session_id: id(90), group_id: id(8) },
    unread_count: 2,
    unassigned_count: 5,
    conversations: [],
    preview: { id: id(value + 200), occurred_at: '2026-11-28', text: 'needle visible' },
  };
}
function page(items: MessageBoxDialogResponse[], nextCursor: string | null = null): Response {
  return Response.json({ items, next_cursor: nextCursor });
}
function error(status: number, code: string): Response {
  const data = { code, message: 'Не выводить детали', correlationId: id(62) };
  return Response.json({ error: data }, { status });
}
function single(name: string, next: string | null = null): Response {
  return page([dialog(name)], next);
}

function lastParams(): URLSearchParams | undefined {
  return requests.findLast(({ url }) => url.pathname === '/api/v1/subjects')?.url.searchParams;
}
function cachedData(): string {
  const values = client
    .getQueryCache()
    .getAll()
    .map((query) => query.state.data);
  return JSON.stringify(values);
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  host = document.body;
  root = createRoot(host);
  client = new QueryClient();
  controller = new AbortController();
  requests = [];
  vi.clearAllMocks();
});
afterEach(() => {
  act(() => {
    root.unmount();
  });
  client.clear();
  vi.unstubAllGlobals();
});

function render(context: Partial<InboxAccess['principal']> = {}, refreshVersion = 0): void {
  const access = {
    scope: { identity: 'cabinet-synthetic', signal: controller.signal },
    principal: { ...principal, ...context },
  };
  const props = { access, refreshVersion, onSelectionChange: select, onAccessLost: lost };
  act(() => {
    root.render(
      <StrictMode>
        <QueryClientProvider client={client}>
          <InboxView {...props} />
        </QueryClientProvider>
      </StrictMode>,
    );
  });
}

function mount(route: Route, accessRoute = () => classification()): void {
  vi.stubGlobal('fetch', (url: URL, init: RequestInit) => {
    const request = { ...init, url };
    requests.push(request);
    return url.pathname.endsWith('/access/current') ? accessRoute() : route(request);
  });
  render();
}

async function flush(): Promise<void> {
  await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
}
async function show(text: string): Promise<void> {
  await vi.waitFor(async () => {
    await flush();
    expect(host.textContent).toContain(text);
  });
}
function button(text: string): HTMLButtonElement {
  const buttons = [...host.querySelectorAll('button')];
  const match =
    buttons.find(({ textContent }) => textContent === text) ??
    buttons.find(({ textContent }) => textContent.startsWith(text));
  if (!match) throw new Error('Missing button: ' + text);
  return match;
}
function click(text: string): void {
  act(() => {
    button(text).click();
  });
}
function choose(label: string, value: string): void {
  const node = [...host.querySelectorAll('label')].find(
    (entry) => entry.textContent === label,
  )?.control;
  if (!(node instanceof HTMLInputElement || node instanceof HTMLSelectElement))
    throw new Error(label);
  act(() => {
    if (node instanceof HTMLSelectElement) node.value = value;
    else
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(node, value);
    node.dispatchEvent(
      new Event(node instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }),
    );
  });
}

async function selectAndLoadMore(name: string): Promise<void> {
  await show(name);
  click(name);
  click('Загрузить ещё');
}

it('searches loaded names locally and sends preview searches only in server mode', async () => {
  mount(({ url }) => page(url.searchParams.get('q') ? [dialog('Gamma', 12)] : [dialog('aLpHa')]));
  await show('aLpHa');
  const initialReads = requests.length;
  choose('Поиск диалогов', 'ALPHA');
  expect(host.textContent).toContain('aLpHa');
  choose('Поиск диалогов', 'needle');
  await show('В загруженных диалогах нет совпадений.');
  expect(requests).toHaveLength(initialReads);
  expect(
    requests.every(({ method, credentials }) => method === 'GET' && credentials === 'same-origin'),
  ).toBe(true);
  choose('Область поиска', 'server');
  await show('Gamma');
  expect(lastParams()?.get('q')).toBe('needle');
});

const account = {
  id: id(7),
  name: 'Тестовый аккаунт',
  provider: 'telegram',
  enabled: true,
  archived: false,
  configVersion: 1,
  accountGeneration: 1,
  resourceRevision: 1,
  connected: true,
  readiness: 'unknown',
} satisfies MessageBoxProviderAccountResponse;
function adminList({ url }: WireRequest): Response {
  if (url.pathname.endsWith('/groups'))
    return Response.json([{ id: id(8), name: 'Тестовая группа', configVersion: 1 }]);
  if (url.pathname.endsWith('/provider-accounts')) return Response.json({ accounts: [account] });
  return single('Строка');
}
it('combines filters and server modes with independent counts', async () => {
  mount(adminList, () => classification(1, 'tenant_admin'));
  await show('Тестовая группа');
  act(() => {
    host.querySelector<HTMLInputElement>('fieldset input')?.click();
  });
  click('Тестовый аккаунт');
  click('Очередь');
  await show('Строка');
  expect(Object.fromEntries(lastParams() ?? [])).toMatchObject({
    mode: 'queue',
    group_ids: id(8),
    account_id: id(7),
  });
  click('Мои');
  await show('В работе у вас');
  expect(lastParams()?.get('mode')).toBe('mine');
  expect(host.textContent).toMatch(/В сети.*Непрочитано 2.*В очереди 5/s);
  click('Сбросить фильтры');
  expect(lastParams()?.has('group_ids')).toBe(false);
  expect(lastParams()?.has('account_id')).toBe(false);
});

it('deduplicates pages and preserves selection and focus', async () => {
  const pending = Promise.withResolvers<Response>();
  mount(({ url }) =>
    url.searchParams.has('cursor') ? pending.promise : single('Строка A', cursor),
  );
  await show('Строка A');
  click('Строка A');
  button('Строка A').focus();
  const more = button('Загрузить ещё');
  act(() => {
    more.click();
    more.click();
  });
  pending.resolve(page([dialog('Строка A'), dialog('Строка B', 12)], cursor));
  await show('Строка B');
  expect(host.querySelectorAll('[aria-label="Список диалогов"] li')).toHaveLength(2);
  expect(requests.filter(({ url }) => url.searchParams.get('cursor') === cursor)).toHaveLength(1);
  expect(document.activeElement).toBe(button('Строка A'));
  expect(select).toHaveBeenLastCalledWith({ subjectId: id(11), kind: 'contact' });
  expect(button('Все диалоги загружены').getAttribute('aria-disabled')).toBe('true');
});

const changes = ['tenant', 'user', 'signal', 'access', 'filter', 'refresh'] as const;
it.each(changes)('drops an old page on %s change', async (change) => {
  const pending = Promise.withResolvers<Response>();
  let fresh = false;
  mount(
    ({ url }) => {
      if (url.searchParams.has('cursor')) return pending.promise;
      return fresh ? single('Новая проекция') : single('Первая проекция', cursor);
    },
    () => classification(fresh && change === 'access' ? 2 : 1),
  );
  await selectAndLoadMore('Первая проекция');
  const old = requests.at(-1);
  fresh = true;
  if (change === 'signal') controller = new AbortController();
  const context =
    change === 'tenant' ? { tenantId: id(20) } : change === 'user' ? { userId: id(21) } : {};
  if (change === 'filter') {
    click('Очередь');
    click('Все');
  } else render(context, ['access', 'refresh'].includes(change) ? 1 : 0);
  await show('Новая проекция');
  pending.resolve(single('Закрытая строка'));
  await flush();
  expect(old?.signal?.aborted).toBe(true);
  expect(lastParams()?.get('mode')).toBe('all');
  expect(cachedData()).not.toMatch(/Первая проекция|Закрытая строка/);
  expect(button('Новая проекция').getAttribute('aria-pressed')).toBe(
    ['filter', 'refresh'].includes(change) ? 'true' : 'false',
  );
});

const closures = ['abort', 'denial'] as const;
it.each(closures)('purges protected data on %s', async (event) => {
  const pending = Promise.withResolvers<Response>();
  mount(({ url }) =>
    url.searchParams.has('cursor') ? pending.promise : single('Закрытая строка', cursor),
  );
  await selectAndLoadMore('Закрытая строка');
  act(() => {
    if (event === 'abort') controller.abort();
    pending.resolve(event === 'abort' ? single('Поздний ответ') : error(403, 'ACCESS_DENIED'));
  });
  await show('Доступ к диалогам недоступен.');
  expect(host.textContent).not.toMatch(/Закрытая строка|Поздний ответ|Не выводить детали/);
  expect(select).toHaveBeenLastCalledWith(null);
  expect(lost).toHaveBeenCalledTimes(event === 'denial' ? 1 : 0);
  expect(cachedData()).not.toContain('Закрытая строка');
});

it.each([true, false])('recovers from a failed page (expired cursor: %s)', async (expired) => {
  let fails = true;
  mount(({ url }) => {
    if (!url.searchParams.has('cursor'))
      return single(fails ? 'Первая строка' : 'Новая строка', cursor);
    if (!fails) return single('Новая строка');
    return expired ? error(409, 'CURSOR_EXPIRED') : Response.json({ items: [{}] });
  });
  await selectAndLoadMore('Первая строка');
  await show(expired ? 'Список изменился.' : 'Ответ сервера не удалось подтвердить.');
  expect(host.textContent.includes('Первая строка')).toBe(!expired);
  expect(select).toHaveBeenLastCalledWith(expired ? null : { subjectId: id(11), kind: 'contact' });
  fails = false;
  click('Повторить');
  await show('Новая строка');
  expect(lastParams()?.get('cursor')).toBe(expired ? null : cursor);
});
