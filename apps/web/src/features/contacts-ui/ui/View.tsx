import { useState, useSyncExternalStore } from 'react';
import { Button, Dialog, Field, State } from '#shared/ui';
import { resolveErrorMessage } from '../api/requests';
import type { ContactsAccess, ResolveAccount, ResolveAddressKind } from '../api/requests';
import { useContactsState, useResolveAccounts, useResolveAddress } from '../model/use-state';
import { ContactList } from './ContactList';
import { ContactDetails } from './ContactDetails';
import { CreateContactForm } from './CreateContactForm';
import styles from './View.module.css';

export interface ContactsViewProps {
  readonly access: ContactsAccess;
  readonly onOpenSubject?: (subjectId: string) => void;
  readonly newTalk?: React.ReactNode;
}
type ContactsState = ReturnType<typeof useContactsState>;

function ContactsHeader({
  state,
  onCreate,
  newTalk,
}: {
  state: ContactsState;
  onCreate: () => void;
  newTalk: React.ReactNode;
}): React.JSX.Element {
  return (
    <header className={styles['header']}>
      <h2>Контакты</h2>
      <div className={styles['actions']}>
        {newTalk}
        <Button
          disabled={state.uncertain}
          onClick={() => {
            if (state.beginCreate()) onCreate();
          }}
        >
          Создать контакт
        </Button>
      </div>
    </header>
  );
}

function ContactSearch({ state }: { state: ContactsState }): React.JSX.Element {
  return (
    <Field label="Поиск контактов" help="По имени контакта.">
      {(props) => (
        <input
          {...props}
          type="search"
          value={state.query}
          onChange={(event) => {
            state.search(event.target.value);
          }}
        />
      )}
    </Field>
  );
}

function DetailsDialog({
  state,
  onOpenSubject,
}: {
  state: ContactsState;
  onOpenSubject: ContactsViewProps['onOpenSubject'];
}): React.JSX.Element {
  const subjectId = state.details?.metadata.id;
  return (
    <Dialog
      open={state.selectedId !== null}
      title="Карточка контакта"
      onClose={() => {
        state.select(null);
      }}
    >
      <ContactDetails
        contact={state.details}
        pending={state.detailsPending}
        error={state.detailsError}
      />
      {onOpenSubject &&
        subjectId === state.selectedId &&
        subjectId &&
        !state.detailsPending &&
        !state.detailsError && (
          <Button
            onClick={() => {
              onOpenSubject(subjectId);
            }}
          >
            Открыть диалог
          </Button>
        )}
    </Dialog>
  );
}

function CreationDialog({
  state,
  open,
  onClose,
}: {
  state: ContactsState;
  open: boolean;
  onClose: () => void;
}): React.JSX.Element {
  return (
    <>
      {state.uncertain && (
        <State
          kind="uncertain"
          message="Результат создания неизвестен. Автоматический повтор не выполняется."
        />
      )}
      {state.creationSucceeded && <p role="status">Контакт создан.</p>}
      <Dialog
        open={open && !state.creationSucceeded}
        title="Создать контакт"
        busy={state.creating}
        onClose={onClose}
      >
        <CreateContactForm
          key={state.createFormKey}
          pending={state.creating}
          uncertain={state.uncertain}
          error={state.creationError}
          onSubmit={state.submit}
        />
      </Dialog>
    </>
  );
}

const addressLabels = {
  phone: 'Телефон в международном формате',
  username: 'Имя пользователя Telegram',
} as const;

type NewTalkProps = Readonly<{
  mode: 'new-talk';
  access: ContactsAccess;
  onOpenSubject: NonNullable<ContactsViewProps['onOpenSubject']>;
}>;

function AddressFields({
  kinds,
  invalid,
  busy,
}: {
  kinds: readonly ResolveAddressKind[];
  invalid: boolean;
  busy: boolean;
}) {
  return (
    <>
      <Field label="Способ поиска">
        {(props) => (
          <select {...props} name="kind" disabled={busy}>
            {kinds.map((kind) => (
              <option key={kind} value={kind}>
                {addressLabels[kind]}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field
        label="Адрес"
        error={invalid ? 'Проверьте адрес для выбранного способа поиска.' : undefined}
      >
        {(props) => <input {...props} name="address" autoComplete="off" disabled={busy} />}
      </Field>
    </>
  );
}

function ResolveAddressForm({
  access,
  account,
  onOpenSubject,
}: Omit<NewTalkProps, 'mode'> & { account: ResolveAccount }): React.JSX.Element {
  const { result, submit } = useResolveAddress(access, account);
  const [invalid, setInvalid] = useState(false);
  if (result.data) {
    const { subject_id: subject } = result.data;
    const open = (): void => {
      onOpenSubject(subject);
    };
    return <Button onClick={open}>Открыть найденный диалог</Button>;
  }
  return (
    <form
      className={styles['form']}
      onSubmit={(event) => {
        event.preventDefault();
        setInvalid(!submit(new FormData(event.currentTarget)));
      }}
    >
      <AddressFields kinds={account.addressKinds} invalid={invalid} busy={result.isPending} />
      {result.isError && <State kind="error" message={resolveErrorMessage(result.error)} />}
      {result.isPending && <State kind="loading" message="Ищем разговор…" />}
      <Button type="submit" disabled={result.isPending}>
        Найти разговор
      </Button>
    </form>
  );
}

function NewTalk({ access, onOpenSubject }: NewTalkProps): React.JSX.Element {
  const accounts = useResolveAccounts(access);
  const [accountId, setAccountId] = useState('');
  if (accounts.isFetching)
    return <State kind="loading" message="Загружаем подключённые аккаунты…" />;
  if (accounts.isError) return <State kind="error" message={resolveErrorMessage(accounts.error)} />;
  if (!accounts.data?.accounts.length)
    return <State kind="empty" message="Нет аккаунтов с доступными способами поиска." />;
  const choices = accounts.data.accounts;
  const account = choices.find(({ id }) => id === accountId);
  return (
    <div className={styles['form']}>
      <Field label="Аккаунт мессенджера">
        {(props) => (
          <select
            {...props}
            value={account?.id ?? ''}
            onChange={(event) => {
              setAccountId(event.target.value);
            }}
          >
            <option value="">Выберите аккаунт</option>
            {choices.map(({ id, name, provider }) => (
              <option key={id} value={id}>
                {name} · {provider}
              </option>
            ))}
          </select>
        )}
      </Field>
      {account && (
        <ResolveAddressForm
          key={`${accounts.data.accessRevision}:${account.id}`}
          {...{ access, account, onOpenSubject }}
        />
      )}
    </div>
  );
}

function ContactsSurface({ access, onOpenSubject, newTalk }: ContactsViewProps): React.JSX.Element {
  const state = useContactsState(access);
  const [creating, setCreating] = useState(false);
  if (state.closed) return <State kind="error" message="Доступ завершён. Войдите снова." />;
  return (
    <section className={styles['contacts']} aria-label="Контакты">
      <ContactsHeader
        state={state}
        newTalk={newTalk}
        onCreate={() => {
          setCreating(true);
        }}
      />
      <ContactSearch state={state} />
      <ContactList
        items={state.items}
        selectedId={state.selectedId}
        query={state.query}
        pending={state.listPending}
        error={state.listError}
        expired={state.expired}
        loadingMore={state.loadingMore}
        hasMore={state.hasMore}
        onSelect={state.select}
        onMore={state.loadMore}
        onRestart={state.restart}
      />
      <DetailsDialog state={state} onOpenSubject={onOpenSubject} />
      <CreationDialog
        state={state}
        open={creating}
        onClose={() => {
          setCreating(false);
        }}
      />
    </section>
  );
}

export function View(props: ContactsViewProps | NewTalkProps): React.JSX.Element {
  const { access } = props;
  const retired = useSyncExternalStore(
    (notify) => {
      access.scope.signal.addEventListener('abort', notify);
      return () => {
        access.scope.signal.removeEventListener('abort', notify);
      };
    },
    () => access.scope.signal.aborted,
    () => true,
  );
  if (retired) return <State kind="error" message="Доступ завершён." />;
  return 'mode' in props ? (
    <NewTalk key={access.scope.identity} {...props} />
  ) : (
    <ContactsSurface key={access.scope.identity} {...props} />
  );
}
