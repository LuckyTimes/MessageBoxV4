import {
  MessageBoxCurrentAccessResponse,
  MessageBoxDialogListQuery,
  MessageBoxDialogListResponse,
  MessageBoxGroupResponse,
  MessageBoxProviderAccountCatalogResponse,
} from '@app/contracts';
import type {
  MessageBoxDialogResponse,
  MessageBoxLocalSessionResponse,
  MessageBoxProviderAccountResponse,
} from '@app/contracts';
import { HttpFailure, requestJson } from '#shared/api';
import type { AccessScope } from '#shared/api';
import { z } from 'zod';

export type InboxAccess = Readonly<{
  scope: AccessScope;
  principal: Extract<MessageBoxLocalSessionResponse, { state: 'authenticated' }>['principal'];
}>;

export type InboxFilters = Readonly<{
  mode: MessageBoxDialogListQuery['mode'];
  groupIds: readonly string[];
  accountId: string;
  searchMode: 'local' | 'server';
  search: string;
}>;

type InboxCatalog = Readonly<{
  groups: readonly MessageBoxGroupResponse[];
  accounts: readonly MessageBoxProviderAccountResponse[];
}>;

const credentials = { mode: 'local' } as const;

export function getInboxClassification(
  scope: AccessScope,
  signal: AbortSignal,
): Promise<MessageBoxCurrentAccessResponse> {
  return requestJson({
    endpoint: '/v1/access/current',
    schema: MessageBoxCurrentAccessResponse,
    scope,
    credentials,
    signal,
  });
}

export function listDialogs(
  scope: AccessScope,
  filters: InboxFilters,
  cursor: string | null,
  signal: AbortSignal,
): Promise<MessageBoxDialogListResponse> {
  const input = MessageBoxDialogListQuery.parse({
    mode: filters.mode,
    group_ids: filters.groupIds.join(','),
    account_id: filters.accountId || undefined,
    q: filters.searchMode === 'server' ? filters.search : '',
    cursor: cursor ?? undefined,
  });
  const params = new URLSearchParams({ mode: input.mode, q: input.q });
  if (input.group_ids.length) params.set('group_ids', input.group_ids.join(','));
  if (input.account_id !== undefined) params.set('account_id', input.account_id);
  if (input.cursor !== undefined) params.set('cursor', input.cursor);
  return requestJson({
    endpoint: '/v1/subjects?' + params.toString(),
    schema: MessageBoxDialogListResponse,
    scope,
    credentials,
    signal,
  });
}

async function listAccounts(
  scope: AccessScope,
  signal: AbortSignal,
): Promise<readonly MessageBoxProviderAccountResponse[]> {
  const limit = 100;
  const accounts: MessageBoxProviderAccountResponse[] = [];
  let after: string | undefined;
  for (;;) {
    const params = new URLSearchParams({ limit: String(limit) });
    if (after !== undefined) params.set('after', after);
    const page = await requestJson({
      endpoint: '/v1/provider-accounts?' + params.toString(),
      schema: MessageBoxProviderAccountCatalogResponse,
      scope,
      credentials,
      signal,
    });
    accounts.push(...page.accounts);
    if (page.accounts.length < limit) return accounts;
    const last = page.accounts.at(-1)?.id;
    if (!last || (after !== undefined && last <= after)) throw new HttpFailure('protocol');
    after = last;
  }
}

export async function getInboxCatalog(
  scope: AccessScope,
  signal: AbortSignal,
): Promise<InboxCatalog> {
  const [groups, accounts] = await Promise.all([
    requestJson({
      endpoint: '/v1/groups',
      schema: z.array(MessageBoxGroupResponse),
      scope,
      credentials,
      signal,
    }),
    listAccounts(scope, signal),
  ]);
  return { groups, accounts };
}

export function inboxErrorMessage(error: unknown): string {
  if (error instanceof HttpFailure) {
    if (error.kind === 'network') return 'Нет связи с сервером.';
    if (error.kind === 'protocol') return 'Ответ сервера не удалось подтвердить.';
  }
  return 'Данные диалогов временно недоступны.';
}

type InboxAccount = Pick<
  MessageBoxProviderAccountResponse,
  'id' | 'name' | 'provider' | 'connected'
>;

export function visibleAccounts(
  rows: readonly MessageBoxDialogResponse[],
): readonly InboxAccount[] {
  const accounts = new Map<string, InboxAccount>();
  for (const row of rows) {
    for (const conversation of row.conversations) {
      const id = conversation.account_id;
      accounts.set(id, {
        id,
        name: 'Аккаунт ' + id,
        provider: conversation.identity.messenger,
        connected: null,
      });
    }
  }
  return [...accounts.values()];
}
