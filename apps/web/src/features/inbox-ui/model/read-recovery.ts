import { MessageBoxGroupResponse, MessageBoxProviderAccountCatalogResponse } from '@app/contracts';
import type { MessageBoxProviderAccountResponse } from '@app/contracts';
import { followsIdCursor, HttpFailure, requestJson } from '#shared/api';
import { z } from 'zod';
import { getInboxCatalog, listDialogs } from '../api/requests';
import type { InboxAccess, InboxFilters } from '../api/requests';

const retryDelaysMs = [250, 600] as const;
const recoveryWindowMs = 4_000;
type Read<T> = (signal: AbortSignal) => Promise<T>;

function isBusy(error: unknown): error is HttpFailure {
  return (
    error instanceof HttpFailure &&
    error.kind === 'http' &&
    error.status === 409 &&
    error.code === 'TRANSACTION_BUSY'
  );
}

function pause(signal: AbortSignal, delay: number): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(finish, delay);
    function finish(): void {
      clearTimeout(timer);
      signal.removeEventListener('abort', finish);
      resolve();
    }
    signal.addEventListener('abort', finish, { once: true });
    if (signal.aborted) finish();
  });
}

async function recover<T>(signal: AbortSignal, read: Read<T>, busy: HttpFailure): Promise<T> {
  const deadline = performance.now() + recoveryWindowMs;
  let last = busy;
  for (const delay of retryDelaysMs) {
    if (deadline - performance.now() <= delay) break;
    await pause(signal, delay);
    if (signal.aborted) throw new HttpFailure('cancelled');
    const remaining = deadline - performance.now();
    if (remaining <= 0) break;
    const timeout = new AbortController();
    const timer = setTimeout(() => {
      timeout.abort();
    }, remaining);
    try {
      return await read(AbortSignal.any([signal, timeout.signal]));
    } catch (error) {
      if (timeout.signal.aborted && error instanceof HttpFailure && error.kind === 'cancelled')
        break;
      if (!isBusy(error)) throw error;
      last = error;
    } finally {
      clearTimeout(timer);
    }
  }
  throw last;
}

async function readWithRecovery<T>(signal: AbortSignal, read: Read<T>): Promise<T> {
  try {
    return await read(signal);
  } catch (error) {
    if (!isBusy(error)) throw error;
    return recover(signal, read, error);
  }
}

export function readDialogPage(
  scope: InboxAccess['scope'],
  filters: InboxFilters,
  cursor: string | null,
  signal: AbortSignal,
): ReturnType<typeof listDialogs> {
  return readWithRecovery(AbortSignal.any([scope.signal, signal]), (attempt) =>
    listDialogs(scope, filters, cursor, attempt),
  );
}

// The aggregate catalog loses the failing endpoint. Retry just the failed account
// page so a concurrent groups denial is never swallowed or retried.
const credentials = { mode: 'local' } as const;

async function readAccounts(scope: InboxAccess['scope'], signal: AbortSignal) {
  const accounts: MessageBoxProviderAccountResponse[] = [];
  const limit = 100;
  const params = new URLSearchParams({ limit: String(limit) });
  for (;;) {
    const endpoint = '/v1/provider-accounts?' + params.toString();
    const page = await readWithRecovery(signal, (attempt) =>
      requestJson({
        scope,
        credentials,
        endpoint,
        signal: attempt,
        schema: MessageBoxProviderAccountCatalogResponse,
      }),
    );
    if (!followsIdCursor(page.accounts, params.get('after'))) throw new HttpFailure('protocol');
    accounts.push(...page.accounts);
    if (page.accounts.length < limit) return accounts;
    const last = page.accounts.at(-1)?.id;
    if (!last) throw new HttpFailure('protocol');
    params.set('after', last);
  }
}

export async function readInboxCatalog(
  scope: InboxAccess['scope'],
  signal: AbortSignal,
): ReturnType<typeof getInboxCatalog> {
  // A full iframe owns its credentials and request policy in the catalog API.
  if ('cabinet' in scope) return getInboxCatalog(scope, signal);
  const pending = new AbortController();
  const active = AbortSignal.any([scope.signal, signal, pending.signal]);
  try {
    const [groups, accounts] = await Promise.all([
      requestJson({
        scope,
        credentials,
        endpoint: '/v1/groups',
        schema: z.array(MessageBoxGroupResponse),
        signal: active,
      }),
      readAccounts(scope, active),
    ]);
    return { groups, accounts };
  } catch (error) {
    pending.abort();
    throw error;
  }
}
