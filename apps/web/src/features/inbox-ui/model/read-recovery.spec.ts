import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { MessageBoxProviderAccountResponse } from '@app/contracts';
import { getInboxCatalog, type InboxFilters } from '../api/requests';
import { readDialogPage, readInboxCatalog } from './read-recovery';

const fetchMock = vi.fn<(url: URL, init: RequestInit) => Promise<Response>>();
const id = (n: number): string => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const filters: InboxFilters = {
  mode: 'queue',
  searchMode: 'server',
  search: 'Чат + A',
  accountId: id(2),
  groupIds: [id(3)],
};
const cursor = 'opaque+/=?';
let scope: AbortController;
let query: AbortController;

beforeEach(() => {
  scope = new AbortController();
  query = new AbortController();
  vi.useFakeTimers();
  vi.stubGlobal('fetch', fetchMock.mockReset());
});
afterEach(() => {
  scope.abort();
  query.abort();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function access() {
  return { identity: 'synthetic-inbox', signal: scope.signal };
}
function dialogs() {
  return readDialogPage(access(), filters, cursor, query.signal);
}
function catalog() {
  return readInboxCatalog(access(), query.signal);
}
function failure(status = 409, code = 'TRANSACTION_BUSY'): Response {
  const error = { code, message: 'Синтетический отказ', correlationId: id(7) };
  return Response.json({ error }, { status });
}
function account(n: number): MessageBoxProviderAccountResponse {
  return {
    id: id(n),
    name: 'Синтетический аккаунт',
    provider: 'telegram',
    enabled: true,
    archived: false,
    configVersion: 1,
    accountGeneration: 1,
    resourceRevision: 1,
    connected: true,
    readiness: 'unknown',
  };
}

it('recovers the exact filtered GET and opaque cursor without replaying another page', async () => {
  const page = { items: [], next_cursor: 'next' };
  fetchMock.mockResolvedValueOnce(failure()).mockResolvedValueOnce(Response.json(page));
  const pending = dialogs();
  await vi.advanceTimersByTimeAsync(249);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(1);
  await expect(pending).resolves.toEqual(page);
  const params = new URLSearchParams({
    mode: 'queue',
    q: filters.search,
    group_ids: id(3),
    account_id: id(2),
    cursor,
  });
  const expected = ['GET', 'same-origin', '/api/v1/subjects?' + params.toString()];
  expect(
    fetchMock.mock.calls.map(([url, init]) => [
      init.method,
      init.credentials,
      url.pathname + url.search,
    ]),
  ).toEqual([expected, expected]);
});

it.each([
  ['with recovery', catalog],
  ['directly', () => getInboxCatalog(access(), query.signal)],
] as const)('rejects a partial catalog page that repeats an account %s', async (_mode, load) => {
  const first = Array.from({ length: 100 }, (_, i) => account(i + 1));
  fetchMock
    .mockResolvedValueOnce(Response.json([]))
    .mockResolvedValueOnce(Response.json({ accounts: first }))
    .mockResolvedValueOnce(Response.json({ accounts: [account(100), account(101)] }));

  await expect(load()).rejects.toMatchObject({ kind: 'protocol' });
  expect(fetchMock).toHaveBeenCalledTimes(3);
});

it('retries only the failed account page and keeps the original order', async () => {
  const groups = [{ id: id(3), name: 'Группа', configVersion: 1 }];
  const first = Array.from({ length: 100 }, (_, i) => account(i + 1));
  fetchMock
    .mockResolvedValueOnce(Response.json(groups))
    .mockResolvedValueOnce(Response.json({ accounts: first }))
    .mockResolvedValueOnce(failure())
    .mockResolvedValueOnce(Response.json({ accounts: [account(101)] }));
  const pending = catalog();
  await vi.advanceTimersByTimeAsync(250);
  await expect(pending).resolves.toEqual({ groups, accounts: [...first, account(101)] });
  const firstUrl = '/api/v1/provider-accounts?limit=100';
  const secondUrl = firstUrl + '&after=' + id(100);
  expect(fetchMock.mock.calls.map(([url]) => url.pathname + url.search)).toEqual([
    '/api/v1/groups',
    firstUrl,
    secondUrl,
    secondUrl,
  ]);
  expect(fetchMock.mock.calls.every(([, init]) => init.method === 'GET')).toBe(true);
});

it.each([
  [409, 'CURSOR_EXPIRED'],
  [409, 'SCOPE_CHANGED'],
  [409, 'VERSION_CONFLICT'],
  [409, 'GENERATION_CONFLICT'],
  [401, 'AUTHENTICATION_REQUIRED'],
  [403, 'ACCESS_DENIED'],
  [503, 'TRANSACTION_BUSY'],
] as const)('propagates %i %s without another attempt', async (status, code) => {
  fetchMock.mockResolvedValueOnce(failure(status, code));
  await expect(dialogs()).rejects.toMatchObject({ kind: 'http', status, code });
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

it('does not interpret an invalid 409 envelope or network failure as busy', async () => {
  fetchMock
    .mockResolvedValueOnce(Response.json({ code: 'TRANSACTION_BUSY' }, { status: 409 }))
    .mockRejectedValueOnce(new TypeError('offline'));
  await expect(dialogs()).rejects.toMatchObject({ kind: 'protocol', status: 409 });
  await expect(dialogs()).rejects.toMatchObject({ kind: 'network' });
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

it('never retries the groups request when it returns busy', async () => {
  fetchMock.mockResolvedValueOnce(failure()).mockResolvedValueOnce(Response.json({ accounts: [] }));
  await expect(catalog()).rejects.toMatchObject({ code: 'TRANSACTION_BUSY' });
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

it('propagates a groups denial while the account page is backing off', async () => {
  const groups = Promise.withResolvers<Response>();
  fetchMock.mockReturnValueOnce(groups.promise).mockResolvedValueOnce(failure());
  const pending = catalog();
  await vi.advanceTimersByTimeAsync(100);
  groups.resolve(failure(403, 'ACCESS_DENIED'));
  await expect(pending).rejects.toMatchObject({ status: 403, code: 'ACCESS_DENIED' });
  await vi.advanceTimersByTimeAsync(4_000);
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

it('stops on an access denial during recovery', async () => {
  fetchMock.mockResolvedValueOnce(failure()).mockResolvedValueOnce(failure(403, 'ACCESS_DENIED'));
  const denied = expect(dialogs()).rejects.toMatchObject({ status: 403, code: 'ACCESS_DENIED' });
  await vi.advanceTimersByTimeAsync(4_000);
  await denied;
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

it('surfaces persistent busy after two retries and permits a fresh manual read', async () => {
  const page = { items: [], next_cursor: null };
  fetchMock
    .mockResolvedValueOnce(failure())
    .mockResolvedValueOnce(failure())
    .mockResolvedValueOnce(failure())
    .mockResolvedValueOnce(Response.json(page));
  const exhausted = expect(dialogs()).rejects.toMatchObject({
    status: 409,
    code: 'TRANSACTION_BUSY',
  });
  await vi.advanceTimersByTimeAsync(849);
  expect(fetchMock).toHaveBeenCalledTimes(2);
  await vi.advanceTimersByTimeAsync(4_000);
  await exhausted;
  expect(fetchMock).toHaveBeenCalledTimes(3);
  await expect(dialogs()).resolves.toEqual(page);
});

it('aborts a stalled retry at the deadline and reports the confirmed conflict', async () => {
  fetchMock.mockResolvedValueOnce(failure()).mockImplementationOnce((_url, init) =>
    new Promise<Response>((_resolve, reject) => {
      init.signal?.addEventListener('abort', () => {
        reject(new Error('aborted'));
      });
    }),
  );
  const exhausted = expect(dialogs()).rejects.toMatchObject({
    status: 409,
    code: 'TRANSACTION_BUSY',
  });
  await vi.advanceTimersByTimeAsync(4_000);
  await exhausted;
  expect(fetchMock.mock.calls[1]?.[1].signal?.aborted).toBe(true);
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

it.each(['query', 'scope'])('cancels both pending retries when the %s ends', async (end) => {
  fetchMock
    .mockResolvedValueOnce(failure())
    .mockResolvedValueOnce(Response.json([]))
    .mockResolvedValueOnce(failure());
  const list = expect(dialogs()).rejects.toMatchObject({ kind: 'cancelled' });
  const accounts = expect(catalog()).rejects.toMatchObject({ kind: 'cancelled' });
  await vi.advanceTimersByTimeAsync(100);
  const controller = end === 'query' ? query : scope;
  controller.abort();
  await Promise.all([list, accounts]);
  await vi.advanceTimersByTimeAsync(4_000);
  expect(fetchMock).toHaveBeenCalledTimes(3);
});

it('drops a late account page when the scope is revoked during a retry', async () => {
  const late = Promise.withResolvers<Response>();
  fetchMock
    .mockResolvedValueOnce(Response.json([]))
    .mockResolvedValueOnce(failure())
    .mockReturnValueOnce(late.promise);
  const pending = catalog();
  await vi.advanceTimersByTimeAsync(250);
  scope.abort();
  late.resolve(Response.json({ accounts: [account(1)] }));
  await expect(pending).rejects.toMatchObject({ kind: 'cancelled' });
  expect(fetchMock.mock.calls[2]?.[1].signal?.aborted).toBe(true);
});

it('stops a pending page when the observer switches generation and then unmounts', async () => {
  const client = new QueryClient();
  fetchMock.mockResolvedValueOnce(failure()).mockResolvedValueOnce(failure());
  const options = {
    queryKey: ['inbox', 1],
    retry: false,
    queryFn: ({ signal }: { signal: AbortSignal }) =>
      readDialogPage(access(), filters, null, signal),
  };
  const observer = new QueryObserver(client, options);
  const unsubscribe = observer.subscribe(() => undefined);
  await vi.advanceTimersByTimeAsync(100);
  observer.setOptions({ ...options, queryKey: ['inbox', 2] });
  await vi.advanceTimersByTimeAsync(100);
  unsubscribe();
  await vi.advanceTimersByTimeAsync(4_000);
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(fetchMock.mock.calls.map(([, init]) => init.signal?.aborted)).toEqual([true, true]);
  client.clear();
});
