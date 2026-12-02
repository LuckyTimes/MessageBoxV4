import { useState } from 'react';
import type { ChangeEvent, MouseEvent, ReactElement } from 'react';
import type { MessageBoxDialogResponse } from '@app/contracts';
import { Badge, Button, Field, State } from '#shared/ui';
import { inboxErrorMessage, visibleAccounts } from '../api/requests';
import type { InboxAccess } from '../api/requests';
import { classificationKey, inboxKey, useInboxAccess, useInboxState } from '../model/use-state';
import type { InboxSelection, InboxState } from '../model/use-state';
import type { InboxNavigation } from '../model/use-selection';
import styles from './View.module.css';

export type InboxViewProps = Readonly<{
  access: InboxAccess | null;
  refreshVersion?: number;
  navigation?: InboxNavigation;
  onAccessLost: () => void;
  onSelectionChange: (selection: InboxSelection | null) => void;
}>;
type Admission = ReturnType<typeof useInboxAccess>;
type Classification = NonNullable<Admission['classification']>;
type ActiveProps = Omit<InboxViewProps, 'access'> & { access: InboxAccess };
const providers = { telegram: 'Telegram', whatsapp: 'WhatsApp', max: 'MAX' } as const;
const modes = [
  ['all', 'Все'],
  ['queue', 'Очередь'],
  ['mine', 'Мои'],
] as const;
const unavailable = 'Доступ к диалогам недоступен.';
const dateFormat = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'short', timeStyle: 'short' });

function connectionLabel(connected: boolean | null): string {
  if (connected === null) return 'Состояние неизвестно';
  return connected ? 'В сети' : 'Не в сети';
}

function Accounts({ state }: { state: InboxState }): ReactElement {
  const catalog = state.catalog;
  const accounts =
    catalog.data?.accounts.filter((account) => !account.archived) ?? visibleAccounts(state.rows);
  const active = state.filters.accountId;
  function choose({ currentTarget }: MouseEvent<HTMLButtonElement>): void {
    state.change({ accountId: currentTarget.value });
  }
  return (
    <aside className={styles['sidebar']} aria-label="Аккаунты">
      {catalog.error && <State kind="error" message="Каталог недоступен." retry={catalog.retry} />}
      {!catalog.data && <p className={styles['muted']}>Аккаунты из загруженных диалогов.</p>}
      <div className={styles['accounts']} role="group" aria-label="Фильтр аккаунта">
        <Button variant="secondary" aria-pressed={!active} onClick={choose}>
          Все аккаунты
        </Button>
        {accounts.map(({ id, name, provider, connected }) => (
          <div key={id} className={styles['account']}>
            <Button variant="secondary" value={id} aria-pressed={active === id} onClick={choose}>
              {name} · {providers[provider]}
            </Button>
            <Badge tone={connected ? 'success' : 'neutral'}>{connectionLabel(connected)}</Badge>
          </div>
        ))}
        {active && !accounts.some(({ id }) => id === active) && <p>Выбранный аккаунт</p>}
      </div>
    </aside>
  );
}

function Search({ filters, change }: Pick<InboxState, 'filters' | 'change'>): ReactElement {
  const help =
    filters.searchMode === 'local'
      ? 'По имени среди загруженных диалогов.'
      : 'По имени и доступному превью.';
  function mode({ currentTarget }: ChangeEvent<HTMLSelectElement>): void {
    change({ searchMode: currentTarget.value === 'server' ? 'server' : 'local' });
  }
  function search({ currentTarget }: ChangeEvent<HTMLInputElement>): void {
    change({ search: currentTarget.value });
  }
  return (
    <div className={styles['controls']}>
      <Field label="Область поиска">
        {(control) => (
          <select {...control} value={filters.searchMode} onChange={mode}>
            <option value="local">В загруженных диалогах</option>
            <option value="server">По имени и превью</option>
          </select>
        )}
      </Field>
      <Field label="Поиск диалогов" help={help}>
        {(control) => <input {...control} type="search" value={filters.search} onChange={search} />}
      </Field>
    </div>
  );
}

type FilterProps = Readonly<{ state: InboxState; classification: Classification }>;

function Groups({ state, classification }: FilterProps): ReactElement | null {
  const groups =
    state.catalog.data?.groups ??
    classification.groupIds.map((id) => ({ id, name: 'Группа ' + id }));
  if (!groups.length) return null;
  const selected = state.filters.groupIds;
  function toggle({ currentTarget: { value, checked } }: ChangeEvent<HTMLInputElement>): void {
    const groupIds = checked ? [...selected, value].sort() : selected.filter((id) => id !== value);
    state.change({ groupIds });
  }
  return (
    <fieldset className={styles['groups']}>
      <legend>Группы</legend>
      {groups.map(({ id, name }) => (
        <label key={id}>
          <input type="checkbox" value={id} checked={selected.includes(id)} onChange={toggle} />
          {name}
        </label>
      ))}
    </fieldset>
  );
}

function Filters({ state, classification }: FilterProps): ReactElement {
  const active = state.filters.mode;
  const reset = (): void => {
    state.change({ groupIds: [], accountId: '' });
  };
  return (
    <>
      <div className={styles['modes']} role="group" aria-label="Режим списка">
        {modes.map(([mode, label]) => (
          <Button
            key={mode}
            variant={active === mode ? 'primary' : 'secondary'}
            aria-pressed={active === mode}
            onClick={() => {
              state.change({ mode });
            }}
          >
            {label}
          </Button>
        ))}
      </div>
      <Search filters={state.filters} change={state.change} />
      <Groups state={state} classification={classification} />
      <Button
        variant="quiet"
        disabled={!state.filters.accountId && !state.filters.groupIds.length}
        onClick={reset}
      >
        Сбросить фильтры
      </Button>
    </>
  );
}

function statusLabels(dialog: MessageBoxDialogResponse, userId: string): readonly string[] {
  const { responsibility } = dialog;
  const labels = new Set(dialog.conversations.map(({ identity }) => providers[identity.messenger]));
  const summary: string[] = [...labels];
  if (dialog.preview?.has_attachments) summary.push('Вложение');
  if (responsibility?.state === 'active')
    summary.push(responsibility.owner_user_id === userId ? 'В работе у вас' : 'В работе');
  if (responsibility?.state === 'none') summary.push('Без ответственного');
  if (dialog.unread_count > 0) summary.push('Непрочитано ' + String(dialog.unread_count));
  if (dialog.unassigned_count > 0) summary.push('В очереди ' + String(dialog.unassigned_count));
  return summary;
}

type RowProps = Readonly<{
  dialog: MessageBoxDialogResponse;
  selected: boolean;
  userId: string;
  onSelect: () => void;
}>;
function Row({ dialog, selected, userId, onSelect }: RowProps): ReactElement {
  const preview = dialog.preview;
  const stamp = preview?.occurred_at;
  const date = Date.parse(stamp ?? '');
  return (
    <li>
      <button type="button" className={styles['row']} aria-pressed={selected} onClick={onSelect}>
        <strong>{dialog.display_name}</strong>
        {Number.isFinite(date) && <time dateTime={stamp}>{dateFormat.format(date)}</time>}
        {preview?.text && <span className={styles['preview']}>{preview.text}</span>}
        <span className={styles['details']}>
          {statusLabels(dialog, userId).map((label) => (
            <Badge key={label}>{label}</Badge>
          ))}
        </span>
      </button>
    </li>
  );
}

function ListFooter({ list, loadMore, pages }: InboxState): ReactElement | null {
  if (!list.hasNextPage && pages.length < 2) return null;
  const label = list.isFetchingNextPage
    ? 'Загружаем страницу…'
    : list.hasNextPage
      ? 'Загрузить ещё'
      : 'Все диалоги загружены';
  return (
    <div className={styles['footer']} aria-live="polite">
      <Button
        variant="secondary"
        aria-disabled={!list.hasNextPage || list.isFetching}
        onClick={loadMore}
      >
        {label}
      </Button>
    </div>
  );
}

function Dialogs({ state, userId }: { state: InboxState; userId: string }): ReactElement {
  const { list, expired, retry, filters, selected } = state;
  if (expired)
    return <State kind="error" message="Список изменился. Загрузите его заново." retry={retry} />;
  if (list.isPending) return <State kind="loading" message="Загружаем диалоги." />;
  const search = filters.searchMode === 'local' ? filters.search.toLowerCase() : '';
  const rows = state.rows.filter(({ display_name: name }) => name.toLowerCase().includes(search));
  const empty = state.rows.length
    ? 'В загруженных диалогах нет совпадений.'
    : 'Нет диалогов по выбранным условиям.';
  return (
    <>
      {list.error && <State kind="error" message={inboxErrorMessage(list.error)} retry={retry} />}
      {!list.error && !rows.length && <State kind="empty" message={empty} />}
      <ul className={styles['rows']} aria-label="Список диалогов" aria-busy={list.isFetching}>
        {rows.map((row) => (
          <Row
            key={row.kind + ':' + row.id}
            dialog={row}
            userId={userId}
            selected={selected?.subjectId === row.id && selected.kind === row.kind}
            onSelect={() => {
              state.select(row);
            }}
          />
        ))}
      </ul>
      <ListFooter {...state} />
    </>
  );
}

type InboxProps = Pick<InboxViewProps, 'navigation' | 'onSelectionChange'> & {
  lifetime: Admission['lifetime'];
  classification: Classification;
  userId: string;
};
function Inbox({ lifetime, classification, userId, ...events }: InboxProps): ReactElement {
  const state = useInboxState(
    lifetime,
    classification,
    events.onSelectionChange,
    events.navigation,
  );
  return (
    <div className={styles['layout']}>
      <Accounts state={state} />
      <section className={styles['main']} aria-label="Диалоги">
        <Filters state={state} classification={classification} />
        <Dialogs state={state} userId={userId} />
      </section>
    </div>
  );
}

function ScopedInbox({
  access,
  refreshVersion = 0,
  onAccessLost,
  ...events
}: ActiveProps): ReactElement {
  const { lifetime, classification, error, retry } = useInboxAccess(
    access,
    refreshVersion,
    onAccessLost,
  );
  if (lifetime.closed) return <State kind="error" message={unavailable} />;
  if (!classification)
    return error ? (
      <State kind="error" message={inboxErrorMessage(error)} retry={retry} />
    ) : (
      <State kind="loading" message="Проверяем доступ к диалогам." />
    );
  return (
    <div className={styles['region']}>
      {error && <State kind="error" message={inboxErrorMessage(error)} retry={retry} />}
      <Inbox
        key={classificationKey(classification)}
        lifetime={lifetime}
        classification={classification}
        userId={access.principal.userId}
        {...events}
      />
    </div>
  );
}

export function View({ access, ...props }: InboxViewProps): ReactElement {
  const signal = access?.scope.signal;
  const [epoch, setEpoch] = useState({ signal, version: 0 });
  const current = signal === epoch.signal ? epoch : { signal, version: epoch.version + 1 };
  if (current !== epoch) setEpoch(current);
  if (!access) return <State kind="error" message={unavailable} />;
  return (
    <ScopedInbox
      key={JSON.stringify([...inboxKey(access), current.version])}
      {...props}
      access={access}
    />
  );
}
