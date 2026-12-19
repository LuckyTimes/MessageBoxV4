import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { MessageBoxProviderAccountResponse } from '@app/contracts';
import { AccountsView, type AccountsAccess } from '../index';
import { account, base, capabilities, fail, id, json, qr, route, state } from './view-fixtures';

const { getContext } = HTMLCanvasElement.prototype;
const lost = vi.fn();
const unknownHistory = { freshness: 'unknown', state: null, observedAt: null };
type Reply = () => Response | Promise<Response>;
let root: Root;
let client: QueryClient;
let access: AccountsAccess;
let controller: AbortController;
let accounts: MessageBoxProviderAccountResponse[];
let selected: string;
let writes: [path: string, body: unknown][];
let replies: Map<string, Reply>;

const writtenPaths = () => writes.map(([path]) => path);

function fixture(url: string): Response {
  if (url === base) return json({ accounts });
  const pos = accounts.findIndex((a) => url.startsWith(base + '/' + a.id));
  const a = accounts[pos];
  if (!a) return fail(404, 'RESOURCE_UNAVAILABLE');
  if (url.endsWith('/auth')) return json(state('idle', 0, pos + 1));
  if (url.endsWith('/capabilities')) return capabilities(a);
  if (url.endsWith('/logs')) return json({ items: [], nextCursor: null });
  if (url.endsWith('/health')) {
    const { id: accountId, provider } = a;
    const health = { accountId, provider, connected: false, runtimeReadiness: 'ready' };
    return json({ ...health, history: unknownHistory });
  }
  return json(a);
}
function mock(method: string, path: string, reply: Reply): void {
  replies.set(method + ' ' + path, reply);
}
function render(): void {
  const props = { access, accountId: selected, onAccessLost: lost, onAccountChange: vi.fn() };
  act(() => {
    root.render(
      <QueryClientProvider client={client}>
        <AccountsView {...props} />
      </QueryClientProvider>,
    );
  });
}
function button(text: string): HTMLButtonElement | undefined {
  return [...document.querySelectorAll('button')].find((b) => b.textContent === text);
}
function click(text: string): void {
  const b = button(text);
  if (!b || b.matches(':disabled')) throw new Error('Button unavailable: ' + text);
  act(b.click.bind(b));
}
function fill(name: string, value: string): HTMLInputElement {
  const input = document.querySelector<HTMLInputElement>('input[name="' + name + '"]');
  if (!input) throw new Error('Field unavailable: ' + name);
  input.value = value;
  return input;
}
async function waitFor(text: string, interactive = false): Promise<void> {
  await vi.waitFor(async () => {
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
    if (interactive) expect(button(text)?.matches(':enabled')).toBe(true);
    else expect(document.body.textContent).toContain(text);
  });
}
async function start(): Promise<void> {
  render();
  await waitFor('Начать авторизацию', true);
  click('Начать авторизацию');
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal(
    'createImageBitmap',
    vi.fn().mockResolvedValue({ width: 1, height: 1, close: vi.fn() }),
  );
  vi.stubGlobal('fetch', (url: URL, init: RequestInit) => {
    const method = init.method ?? 'GET';
    if (method !== 'GET') {
      const body: unknown = typeof init.body === 'string' ? JSON.parse(init.body) : null;
      expect(new Headers(init.headers).has('X-CSRF-Token')).toBe(true);
      writes.push([url.pathname, body]);
    }
    if (url.pathname.endsWith('/health')) expect(url.search).toBe('?include=history');
    return replies.get(method + ' ' + url.pathname)?.() ?? fixture(url.pathname);
  });
  vi.clearAllMocks();
  Reflect.set(HTMLCanvasElement.prototype, 'getContext', () => ({ drawImage: vi.fn() }));
  root = createRoot(document.body);
  client = new QueryClient();
  controller = new AbortController();
  accounts = [account(1), account(2)];
  selected = id(1);
  replies = new Map();
  writes = [];
  access = {
    scope: { identity: 'synthetic-cabinet', signal: controller.signal },
    session: {
      state: 'authenticated',
      csrfToken: 'S'.repeat(43),
      expiresAt: '2099-11-28T00:00:00Z',
      principal: {
        tenantId: id(40),
        userId: id(41),
        membershipId: id(42),
        sessionId: id(43),
        role: 'tenant_admin',
        authKind: 'local_cookie',
        purpose: 'cabinet',
        hasOwnerGrant: false,
        membershipRevision: '1',
        authRevision: '1',
        credentialRevision: '1',
      },
    },
  };
});
afterEach(() => {
  act(() => {
    root.unmount();
  });
  client.clear();
  vi.unstubAllGlobals();
  Reflect.set(HTMLCanvasElement.prototype, 'getContext', getContext);
});

it.each(['telegram', 'whatsapp', 'max'] as const)(
  'isolates the late QR of two %s accounts',
  async (provider) => {
    accounts = [account(1, provider), account(2, provider)];
    const late = Promise.withResolvers<Response>();
    mock('POST', route(1, '/auth/start'), () => late.promise);
    mock('POST', route(2, '/auth/start'), () => qr(2));
    await start();
    selected = id(2);
    render();
    late.resolve(qr(1));
    await waitFor('Начать авторизацию', true);
    expect(document.querySelector('canvas')).toBeNull();
    click('Начать авторизацию');
    await waitFor('Обновить QR', true);
    expect(document.querySelector('canvas')?.ariaLabel).toBe('QR для Аккаунт 2');
    expect(writtenPaths()).toEqual([route(1, '/auth/start'), route(2, '/auth/start')]);
    mock('POST', route(2, '/auth/refresh'), () => qr(2, 2, 160));
    click('Обновить QR');
    await waitFor('Срок попытки истёк');
  },
);

it('clears entered code and password and sends the current attempt with CSRF', async () => {
  mock('GET', route(1, '/auth'), () => json(state('waiting_code', 2)));
  mock('POST', route(1, '/auth/code'), () => json({ state: state('waiting_password', 4) }));
  mock('POST', route(1, '/auth/password'), () => {
    mock('GET', route(1, '/auth'), () => json(state('connected', 6)));
    mock('GET', route(1, '/health'), () =>
      json({
        accountId: id(1),
        provider: 'telegram',
        connected: true,
        runtimeReadiness: 'unknown',
        history: unknownHistory,
      }),
    );
    return json({ state: state('connected', 6) });
  });
  render();
  await waitFor('Подтвердить код', true);
  const code = fill('secret', 'synthetic-code');
  click('Подтвердить код');
  expect(code.value).toBe('');
  await waitFor('Подтвердить пароль', true);
  const password = fill('secret', 'synthetic-password');
  click('Подтвердить пароль');
  expect(password.value).toBe('');
  await waitFor('Авторизация подтверждена');
  await waitFor('Подключение аккаунтаПодключёнГотовность коннектораНеизвестно');
  expect(writes[1]?.[1]).toMatchObject({ attemptId: id(101), expectedRevision: 4 });
  expect(client.getMutationCache().getAll()).toHaveLength(0);
});

it('preserves a rename draft across version conflict and readback', async () => {
  mock('PATCH', route(1), () => fail(409, 'CONFIG_CONFLICT'));
  render();
  await waitFor('Сохранить имя', true);
  fill('name', 'Новое имя');
  click('Сохранить имя');
  await waitFor('Состояние изменилось.');
  expect(button('Сохранить имя')?.matches(':disabled')).toBe(true);
  accounts[0] = { ...account(1), name: 'Другая вкладка', configVersion: 3 };
  click('Обновить аккаунт');
  await waitFor('Сохранить имя', true);
  const next = { ...account(1), name: 'Новое имя', configVersion: 4 };
  mock('PATCH', route(1), () => {
    accounts[0] = next;
    return json(next);
  });
  click('Сохранить имя');
  await waitFor('Сервер подтвердил изменение.');
  expect(writes.map(([, body]) => body)).toEqual([
    { name: 'Новое имя', expectedVersion: 1 },
    { name: 'Новое имя', expectedVersion: 3 },
  ]);
});

it('reads back a lost start response and recovers without replay', async () => {
  mock('POST', route(1, '/auth/start'), () => {
    mock('GET', route(1, '/auth'), () => fail(503, 'PROVIDER_AUTH_UNAVAILABLE'));
    return Promise.reject(new Error('fixture response lost after commit'));
  });
  mock('POST', route(1, '/auth/recover'), () => {
    mock('GET', route(1, '/auth'), () => json(state('connected', 4)));
    return json({ state: state('connected', 4) });
  });
  await start();
  await waitFor('Результат не подтверждён.');
  expect(button('Начать авторизацию')).toBeUndefined();
  await waitFor('Обновить аккаунт', true);
  click('Обновить аккаунт');
  await waitFor('Обновить аккаунт', true);
  await waitFor('Результат не подтверждён.');
  expect(button('Проверить восстановление сессии')).toBeUndefined();
  expect(writtenPaths()).toEqual([route(1, '/auth/start')]);

  mock('GET', route(1, '/auth'), () => json(state('uncertain', 2)));
  click('Обновить аккаунт');
  await waitFor('Проверить восстановление сессии', true);
  click('Проверить восстановление сессии');
  await waitFor('Авторизация подтверждена');
  expect(writtenPaths()).toEqual([route(1, '/auth/start'), route(1, '/auth/recover')]);
});

it.each(['abort', '403'] as const)(
  'purges the protected data when access is revoked by %s',
  async (fault) => {
    const late = Promise.withResolvers<Response>();
    mock('POST', route(1, '/auth/start'), () => late.promise);
    await start();
    if (fault === 'abort') act(controller.abort.bind(controller));
    late.resolve(fault === 'abort' ? qr(1) : fail(403, 'ACCESS_DENIED'));
    await waitFor('Доступ к управлению аккаунтами закрыт.');
    const cached = client
      .getQueryCache()
      .getAll()
      .map(({ state }) => state.data);
    expect(cached.filter(Boolean)).toHaveLength(0);
    expect(lost).toHaveBeenCalledTimes(Number(fault === '403'));
  },
);

it('reads authorization before displaying capability availability and connector health', async () => {
  const auth = vi.fn(() => json(state()));
  const caps = route(1, '/capabilities');
  mock('GET', route(1, '/auth'), () => Promise.resolve().then(auth));
  mock('GET', caps, () => (auth.mock.calls.length ? fixture(caps) : fail(409, 'TRANSACTION_BUSY')));
  render();
  await waitFor('Записей журнала нет.');
  await waitFor('Аккаунт не подключён.');
  await waitFor('Подключение аккаунтаНе подключёнГотовность коннектораГотов');
  expect(writes).toHaveLength(0);
});

it('waits for account diagnostics before allowing Telegram start after credentials are requested', async () => {
  const health = Promise.withResolvers<Response>();
  mock('GET', route(1, '/health'), () => health.promise);
  mock('GET', route(1, '/auth'), () => json(state('credentials_required', 2)));
  mock('POST', route(1, '/auth/start'), () => qr(1, 2));
  render();
  await waitFor('Загружаем состояние коннектора.');
  expect(button('Начать авторизацию')?.matches(':disabled')).toBe(true);
  expect(writtenPaths()).toHaveLength(0);

  health.resolve(fixture(route(1, '/health')));
  await waitFor('Начать авторизацию', true);
  click('Начать авторизацию');
  await waitFor('Обновить QR', true);
  expect(writes).toEqual([[route(1, '/auth/start'), { expectedRevision: 2 }]]);
});

it.each([
  ['stale', 'Наблюдение устарело для текущего состояния аккаунта.'],
  ['unknown', 'Подтверждённых наблюдений пока нет.'],
])('replaces confirmed history after account refresh with %s', async (freshness, message) => {
  const path = route(1, '/health');
  const observedAt = '2090-01-02T03:00:00.000002+03:00';
  const health = {
    accountId: id(1),
    provider: 'telegram',
    connected: false,
    runtimeReadiness: 'ready',
  };
  mock('GET', path, () =>
    json({ ...health, history: { freshness: 'current', state: 'partial', observedAt } }),
  );
  render();
  await waitFor('История восстановлена частично.');
  expect(document.querySelector('time')?.dateTime).toBe(observedAt);

  mock('GET', path, () => json({ ...health, history: { ...unknownHistory, freshness } }));
  await waitFor('Обновить аккаунт', true);
  click('Обновить аккаунт');
  await waitFor(message);
  expect(document.querySelector('time')).toBeNull();
  expect(writtenPaths()).toEqual([]);
});
