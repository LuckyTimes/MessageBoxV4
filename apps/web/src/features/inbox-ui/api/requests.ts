import {
  MessageBoxCurrentAccessResponse,
  MessageBoxDialogListQuery,
  MessageBoxDialogListResponse,
  MessageBoxGroupResponse,
  MessageBoxProviderAccountCatalogResponse,
} from '@app/contracts';
import type {
  MessageBoxCabinetExchangeResponse,
  MessageBoxDialogResponse,
  MessageBoxLocalSessionResponse,
  MessageBoxProviderAccountResponse,
} from '@app/contracts';
import { followsIdCursor, HttpFailure, requestJson } from '#shared/api';
import type { AccessScope } from '#shared/api';
import { z } from 'zod';

type InboxScope = AccessScope & {
  role?: MessageBoxCurrentAccessResponse['role'];
  contactsOnly?: boolean;
  acceptRows?: (items: readonly MessageBoxDialogResponse[], append: boolean) => void;
};
type Principal =
  | Extract<MessageBoxLocalSessionResponse, { state: 'authenticated' }>['principal']
  | z.infer<typeof MessageBoxCabinetExchangeResponse>['principal'];
export type InboxAccess = Readonly<{
  scope: InboxScope;
  principal: Pick<Principal, keyof Principal>;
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

function lifetime(scope: AccessScope, signal: AbortSignal) {
  return scope.cabinet ? AbortSignal.any([signal, AbortSignal.timeout(15000)]) : signal;
}

function credentials(scope: AccessScope) {
  return scope.cabinet?.credentials() ?? ({ mode: 'local' } as const);
}

export async function getInboxClassification(
  scope: InboxScope,
  signal: AbortSignal,
): Promise<MessageBoxCurrentAccessResponse> {
  const access = await requestJson({
    endpoint: scope.cabinet ? '/v1/cabinet-sso/current' : '/v1/access/current',
    schema: MessageBoxCurrentAccessResponse,
    scope,
    credentials: credentials(scope),
    signal: lifetime(scope, signal),
  });
  if (
    scope.cabinet &&
    (scope.cabinet.revision !== access.accessRevision || scope.role !== access.role)
  ) {
    scope.cabinet.revoke();
    throw new HttpFailure('closed');
  }
  return access;
}

export async function listDialogs(
  scope: InboxScope,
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
  const page = await requestJson({
    endpoint: '/v1/subjects?' + params.toString(),
    schema: MessageBoxDialogListResponse,
    scope,
    credentials: credentials(scope),
    signal: lifetime(scope, signal),
  });
  signal.throwIfAborted();
  const items = scope.contactsOnly
    ? page.items.filter((row) => row.kind === 'contact')
    : page.items;
  scope.acceptRows?.(items, cursor !== null);
  return { ...page, items };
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
      credentials: credentials(scope),
      signal: lifetime(scope, signal),
    });
    if (!followsIdCursor(page.accounts, after ?? null)) throw new HttpFailure('protocol');
    accounts.push(...page.accounts);
    if (page.accounts.length < limit) return accounts;
    const last = page.accounts.at(-1)?.id;
    if (!last) throw new HttpFailure('protocol');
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
      credentials: credentials(scope),
      signal: lifetime(scope, signal),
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
