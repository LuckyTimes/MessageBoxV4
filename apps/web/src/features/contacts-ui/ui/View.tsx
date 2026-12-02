import { useState, useSyncExternalStore } from 'react';
import { Button, Dialog, Field, State } from '#shared/ui';
import type { ContactsAccess } from '../api/requests';
import { useContactsState } from '../model/use-state';
import { ContactList } from './ContactList';
import { ContactDetails } from './ContactDetails';
import { CreateContactForm } from './CreateContactForm';
import styles from './View.module.css';

export interface ContactsViewProps {
  readonly access: ContactsAccess;
}
type ContactsState = ReturnType<typeof useContactsState>;

function ContactsHeader({
  state,
  onCreate,
}: {
  state: ContactsState;
  onCreate: () => void;
}): React.JSX.Element {
  return (
    <header className={styles['header']}>
      <h2>Контакты</h2>
      <Button
        disabled={state.uncertain}
        onClick={() => {
          if (state.beginCreate()) onCreate();
        }}
      >
        Создать контакт
      </Button>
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

function DetailsDialog({ state }: { state: ContactsState }): React.JSX.Element {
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

function ContactsSurface({ access }: ContactsViewProps): React.JSX.Element {
  const state = useContactsState(access);
  const [creating, setCreating] = useState(false);
  if (state.closed) return <State kind="error" message="Доступ завершён. Войдите снова." />;
  return (
    <section className={styles['contacts']} aria-label="Контакты">
      <ContactsHeader
        state={state}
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
      <DetailsDialog state={state} />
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

export function View({ access }: ContactsViewProps): React.JSX.Element {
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
  return <ContactsSurface key={access.scope.identity} access={access} />;
}
