import { createElement, useId, useLayoutEffect, useRef, useState } from 'react';
import type { ChangeEvent, ReactElement } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { MessageBoxConnectorLogQuery } from '@app/contracts';
import type { MessageBoxConnectorLogPageResponse } from '@app/contracts';
import { HttpFailure } from '#shared/api';
import { Button, State } from '#shared/ui';
import type { AccountsAccess } from './api/requests';
import { useAccountHealth, useAccountLogs } from './model/use-state';
import { capabilityAvailabilityLabel, readiness } from './ui/diagnostic-labels';
import { View } from './ui/View';
import type { AccountSelection, DiagnosticsProps } from './ui/View';
import styles from './ui/View.module.css';

export type { AccountsAccess } from './api/requests';
export type AccountsViewProps = AccountSelection &
  Readonly<{
    access: AccountsAccess | null;
    onAccessLost: () => void;
  }>;

function useScopeKey(access: AccountsAccess | null): string {
  const signal = access?.scope.signal;
  const [partition, setPartition] = useState({ signal, epoch: 0 });
  const epoch = signal === partition.signal ? partition.epoch : partition.epoch + 1;
  if (epoch !== partition.epoch) setPartition({ signal, epoch });
  return JSON.stringify([access?.scope.identity, access?.session.principal, epoch]);
}

function useLifetime(access: AccountsAccess, onAccessLost: () => void) {
  const { signal } = access.scope;
  const client = useQueryClient();
  const instance = useId();
  const [prefix] = useState(() => [
    'provider-accounts',
    access.scope.identity,
    access.session.principal,
    instance,
  ]);
  const denied = useRef(false);
  const [closed, setClosed] = useState(signal.aborted);
  useLayoutEffect(() => {
    const revoke = (): void => {
      client.removeQueries({ queryKey: prefix });
      setClosed(true);
    };
    if (signal.aborted) revoke();
    signal.addEventListener('abort', revoke);
    return () => {
      signal.removeEventListener('abort', revoke);
      client.removeQueries({ queryKey: prefix });
    };
  }, [client, prefix, signal]);

  function active(current: AbortSignal): boolean {
    return !denied.current && !signal.aborted && !current.aborted;
  }
  async function guard<T>(current: AbortSignal, run: () => Promise<T>): Promise<T> {
    if (!active(current)) throw new HttpFailure('cancelled');
    try {
      const result = await run();
      if (!active(current)) throw new HttpFailure('cancelled');
      return result;
    } catch (error) {
      if (
        active(current) &&
        error instanceof HttpFailure &&
        [401, 403].includes(error.status ?? 0)
      ) {
        denied.current = true;
        setClosed(true);
        client.removeQueries({ queryKey: prefix });
        onAccessLost();
      }
      throw error;
    }
  }
  return { access, client, prefix, closed: closed || signal.aborted, active, guard };
}

function connectionLabel(connected: boolean | null): string {
  if (connected === null) return 'Неизвестно';
  return connected ? 'Подключён' : 'Не подключён';
}

function accountUnavailable(error: unknown): boolean {
  return error instanceof HttpFailure && error.status === 404;
}

function Health({
  lifetime,
  account,
  isBusy,
}: Pick<DiagnosticsProps, 'account' | 'lifetime' | 'isBusy'>): ReactElement {
  const health = useAccountHealth(lifetime, account);
  const refresh = (): void => {
    void health.refetch({ cancelRefetch: false });
  };
  if (health.isPending || (health.isFetching && !health.data)) {
    return createElement(State, { kind: 'loading', message: 'Загружаем состояние коннектора.' });
  }
  if (accountUnavailable(health.error)) {
    return createElement(State, {
      kind: 'error',
      message: 'Состояние коннектора для аккаунта недоступно.',
    });
  }
  if (health.isError) {
    return createElement(State, {
      kind: 'error',
      message: 'Не удалось прочитать состояние коннектора.',
      retry: isBusy ? undefined : refresh,
    });
  }
  return createElement(
    'div',
    { className: styles['diagnostics'] },
    createElement(
      'dl',
      { className: styles['health'], 'aria-live': 'polite' },
      createElement('dt', null, 'Подключение аккаунта'),
      createElement('dd', null, connectionLabel(health.data.connected)),
      createElement('dt', null, 'Готовность коннектора'),
      createElement('dd', null, readiness[health.data.runtimeReadiness]),
    ),
    createElement(
      Button,
      { onClick: refresh, disabled: isBusy, busy: health.isFetching, variant: 'secondary' },
      'Обновить состояние коннектора',
    ),
  );
}

function Capabilities({ capabilities }: Pick<DiagnosticsProps, 'capabilities'>): ReactElement {
  const availability = capabilities && capabilityAvailabilityLabel(capabilities.availability);
  const fallback = capabilities
    ? 'Нет данных о поддержке операций.'
    : 'Возможности аккаунта недоступны.';
  const facts = capabilities?.facts.map(
    ({ operation, direction, chatKind, support, readiness: status }) => {
      const name = [operation, direction, chatKind]
        .filter((term) => term !== 'not_applicable')
        .join(' · ');
      const label =
        support === null ? 'Неизвестно' : support ? 'Поддерживается' : 'Не поддерживается';
      return [name, label, 'Готовность операции · ' + readiness[status]].join(' — ');
    },
  );
  return createElement(
    'section',
    { 'aria-label': 'Возможности аккаунта' },
    availability && createElement('p', null, availability),
    createElement('p', { className: styles['facts'] }, facts?.length ? facts.join('\n') : fallback),
  );
}

const columns = [
  ['level', 'Уровень'],
  ['operation', 'Операция'],
  ['direction', 'Направление'],
  ['outcome', 'Результат'],
  ['code', 'Код'],
  ['httpStatus', 'HTTP'],
] as const;

function LogTable({ items }: { items: MessageBoxConnectorLogPageResponse['items'] }): ReactElement {
  const head = columns.map(([key, label]) => createElement('th', { key, scope: 'col' }, label));
  const rows = items.map((row) =>
    createElement(
      'tr',
      { key: row.id },
      columns.map(([key]) => createElement('td', { key }, row[key] ?? '—')),
    ),
  );
  return createElement(
    'div',
    { className: styles['logTable'], tabIndex: 0, role: 'region', 'aria-label': 'Записи журнала' },
    createElement(
      'table',
      null,
      createElement('thead', null, createElement('tr', null, head)),
      createElement('tbody', null, rows),
    ),
  );
}

type LogLevel = MessageBoxConnectorLogQuery['level'];
type JournalProps = Pick<DiagnosticsProps, 'lifetime' | 'isBusy'> & {
  accountId: string;
  level: LogLevel;
};
function Journal({ lifetime, accountId, level, isBusy }: JournalProps): ReactElement {
  const { query, refresh } = useAccountLogs(lifetime, accountId, level);
  const more = (): void => {
    void query.fetchNextPage({ cancelRefetch: false });
  };
  if (accountUnavailable(query.error)) {
    return createElement(State, {
      kind: 'error',
      message: 'Журнал недоступен для этого аккаунта.',
    });
  }
  const items = query.data?.pages.flatMap((page) => page.items) ?? [];
  return createElement(
    'div',
    { className: styles['diagnostics'], 'aria-busy': query.isFetching },
    journalStatus(query, items.length === 0),
    items.length > 0 && createElement(LogTable, { items }),
    query.hasNextPage &&
      !query.isError &&
      createElement(
        Button,
        { onClick: more, disabled: isBusy || query.isFetching, variant: 'secondary' },
        'Ещё записи',
      ),
    createElement(
      Button,
      {
        onClick: refresh,
        disabled: isBusy || (query.isFetching && !query.isFetchingNextPage),
        variant: 'secondary',
      },
      'Обновить журнал',
    ),
  );
}

type LogQuery = ReturnType<typeof useAccountLogs>['query'];
function journalStatus(query: LogQuery, empty: boolean): ReactElement | null {
  const { isPending, isFetching, error } = query;
  if (isPending || isFetching)
    return createElement(State, { kind: 'loading', message: 'Загружаем журнал.' });
  if (error instanceof HttpFailure && error.code === 'CURSOR_EXPIRED') {
    return createElement(State, {
      kind: 'error',
      message: 'Срок продолжения истёк. Обновите журнал.',
    });
  }
  if (error) {
    return createElement(State, {
      kind: 'error',
      message: 'Не удалось загрузить журнал. Обновите журнал, чтобы повторить чтение.',
    });
  }
  return empty ? createElement(State, { kind: 'empty', message: 'Записей журнала нет.' }) : null;
}

const levels: Record<LogLevel, string> = {
  all: 'Все уровни',
  info: 'Информация',
  warning: 'Предупреждения',
  error: 'Ошибки',
};

function DiagnosticDetails({
  account,
  capabilities,
  lifetime,
  isBusy,
}: Omit<DiagnosticsProps, 'isCurrent'>): ReactElement {
  const [level, setLevel] = useState<LogLevel>('all');
  function selectLevel({ currentTarget }: ChangeEvent<HTMLSelectElement>): void {
    const value = MessageBoxConnectorLogQuery.shape.level.safeParse(currentTarget.value);
    if (value.success) setLevel(value.data);
  }
  const filter = { value: level, onChange: selectLevel, disabled: isBusy };
  const options = Object.entries(levels).map(([value, label]) =>
    createElement('option', { key: value, value }, label),
  );
  return createElement(
    'div',
    { className: styles['section'] },
    createElement(Health, { account, lifetime, isBusy }),
    createElement(
      'details',
      null,
      createElement('summary', null, 'Диагностика'),
      createElement(Capabilities, { capabilities }),
      createElement(
        'section',
        { className: styles['section'], 'aria-label': 'Журнал аккаунта' },
        createElement(
          'label',
          { className: styles['logFilter'] },
          'Уровень журнала',
          createElement('select', filter, options),
        ),
        createElement(Journal, { key: level, level, accountId: account.id, lifetime, isBusy }),
      ),
    ),
  );
}

function Diagnostics({ isCurrent, ...props }: DiagnosticsProps): ReactElement | null {
  const { account } = props;
  if (!isCurrent || account.archived) return null;
  const key = [account.accountGeneration, account.configVersion, account.resourceRevision].join(
    '/',
  );
  return createElement(DiagnosticDetails, { key, ...props });
}

type ScopedProps = Omit<AccountsViewProps, 'access'> & { access: AccountsAccess };
const deniedMessage = 'Доступ к управлению аккаунтами закрыт.';
function ScopedAccounts({ access, onAccessLost, ...selection }: ScopedProps): ReactElement {
  const { closed, ...lifetime } = useLifetime(access, onAccessLost);
  if (closed) return createElement(State, { kind: 'error', message: deniedMessage });
  return createElement(View, { ...selection, lifetime, diagnostics: Diagnostics });
}

export function AccountsView({ access, ...props }: AccountsViewProps): ReactElement {
  const key = useScopeKey(access);
  if (access?.session.principal.role !== 'tenant_admin') {
    return createElement(State, { kind: 'error', message: deniedMessage });
  }
  return createElement(ScopedAccounts, { ...props, key, access });
}
