import { useId, useState, useSyncExternalStore, type SyntheticEvent } from 'react';
import { Button, Dialog, Field, State } from '#shared/ui';
import { contactErrorMessage } from '../api/requests';
import type { BindingSource, BindingTarget, ContactsAccess } from '../api/requests';
import { useContactBinding } from '../model/use-contact-binding';
import type { BindingInvalidation } from '../model/use-contact-binding';
import { useContactsState } from '../model/use-state';
import styles from './View.module.css';

type Props = Readonly<{
  access: ContactsAccess;
  source: BindingSource;
  onBound: (subjectId: string) => void;
  onRevoked: (reason: BindingInvalidation) => void;
  onRefresh: () => void;
}>;

type FormProps = Readonly<{
  disabled: boolean;
  statusId: string;
  submit: (target: BindingTarget) => void;
}>;

function NewTarget({ disabled, statusId, submit }: FormProps): React.JSX.Element {
  const [name, setName] = useState('');
  const [phones, setPhones] = useState('');
  function onSubmit(event: SyntheticEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!disabled)
      submit({
        kind: 'new',
        displayName: name,
        phones: phones.split(/\r?\n/).filter((phone) => phone !== ''),
      });
  }
  return (
    <form className={styles['form']} onSubmit={onSubmit} aria-describedby={statusId}>
      <Field label="Имя контакта">
        {(props) => (
          <input
            {...props}
            required
            disabled={disabled}
            value={name}
            onChange={(event) => {
              setName(event.target.value);
            }}
          />
        )}
      </Field>
      <Field
        label="Телефоны, по одному в строке"
        help="Необязательно. Номера сохраняются как текст."
      >
        {(props) => (
          <textarea
            {...props}
            disabled={disabled}
            inputMode="tel"
            rows={4}
            value={phones}
            onChange={(event) => {
              setPhones(event.target.value);
            }}
          />
        )}
      </Field>
      <Button type="submit" disabled={disabled}>
        Создать и привязать
      </Button>
    </form>
  );
}

type Contacts = ReturnType<typeof useContactsState>;

function TargetMatches({ state, disabled }: { state: Contacts; disabled: boolean }) {
  if (state.listPending) return <State kind="loading" message="Загружаем контакты…" />;
  if (state.listError)
    return (
      <State kind="error" message={contactErrorMessage(state.listError)} retry={state.restart} />
    );
  if (!state.items.length) return <State kind="empty" message="Контакты не найдены." />;
  return (
    <>
      <ul className={styles['list']} aria-label="Найденные контакты">
        {state.items.map(({ metadata }) => (
          <li className={styles['card']} key={metadata.id}>
            <Button
              disabled={disabled}
              variant="quiet"
              aria-pressed={state.selectedId === metadata.id}
              onClick={() => {
                state.select(metadata.id);
              }}
            >
              {metadata.display_name}
            </Button>
          </li>
        ))}
      </ul>
      {state.hasMore && (
        <Button
          variant="secondary"
          disabled={disabled}
          busy={state.loadingMore}
          onClick={state.loadMore}
        >
          Загрузить ещё
        </Button>
      )}
    </>
  );
}

function ExistingTarget({
  access,
  disabled,
  statusId,
  submit,
}: FormProps & { access: ContactsAccess }): React.JSX.Element {
  const state = useContactsState(access);
  const { details, detailsError, detailsPending, selectedId } = state;
  const target =
    !detailsError && !detailsPending && details?.metadata.id === selectedId ? details : undefined;
  function onSubmit(event: SyntheticEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (target && !disabled) submit({ kind: 'existing', details: target });
  }
  if (state.closed) return <State kind="error" message="Доступ завершён." />;
  return (
    <form className={styles['form']} onSubmit={onSubmit} aria-describedby={statusId}>
      <Field label="Поиск контактов">
        {(props) => (
          <input
            {...props}
            type="search"
            value={state.query}
            disabled={disabled}
            onChange={(event) => {
              state.search(event.target.value);
            }}
          />
        )}
      </Field>
      <TargetMatches state={state} disabled={disabled} />
      {detailsPending && <State kind="loading" message="Проверяем выбранный контакт…" />}
      {detailsError && <State kind="error" message="Выбранный контакт недоступен." />}
      {target && (
        <div>
          <p>Выбран контакт «{target.metadata.display_name}».</p>
          <pre className={styles['phones']} aria-label="Телефоны контакта">
            {target.phonesJson}
          </pre>
        </div>
      )}
      <Button type="submit" disabled={disabled || !target}>
        Привязать выбранный контакт
      </Button>
    </form>
  );
}

function BindingForm({ access, ...form }: FormProps & { access: ContactsAccess }) {
  const [mode, setMode] = useState('existing');
  return (
    <>
      <Field label="Куда привязать диалог">
        {(props) => (
          <select
            {...props}
            value={mode}
            disabled={form.disabled}
            onChange={(event) => {
              setMode(event.target.value);
            }}
          >
            <option value="existing">К существующему контакту</option>
            <option value="new">К новому контакту</option>
          </select>
        )}
      </Field>
      {mode === 'existing' ? <ExistingTarget {...form} access={access} /> : <NewTarget {...form} />}
    </>
  );
}

type Phase = ReturnType<typeof useContactBinding>['phase'];

function BindingFeedback({
  phase,
  id,
  recover,
  refresh,
}: {
  phase: Phase;
  id: string;
  recover: () => void;
  refresh: () => void;
}) {
  return (
    <div id={id}>
      {phase.kind === 'pending' && <State kind="loading" message="Выполняем привязку…" />}
      {phase.kind === 'unknown' && (
        <>
          <State
            kind="uncertain"
            message="Результат неизвестен. Можно проверить исходную привязку."
          />
          <Button onClick={recover}>Проверить исходную привязку</Button>
        </>
      )}
      {(phase.kind === 'error' || phase.kind === 'conflict') && (
        <State kind="error" message={phase.message} />
      )}
      {phase.kind === 'conflict' && <Button onClick={refresh}>Обновить данные диалога</Button>}
    </div>
  );
}

function BindingDialog({ access, source, onBound, onRevoked, onRefresh }: Props) {
  const [open, setOpen] = useState(false);
  const statusId = useId();
  const { phase, submit, recover } = useContactBinding({ access, source, onBound, onRevoked });
  const pending = phase.kind === 'pending';
  const showForm = phase.kind !== 'unknown' && !(pending && phase.recovering);
  if (phase.kind === 'closed') return null;
  return (
    <>
      <Button
        onClick={() => {
          setOpen(true);
        }}
      >
        Привязать к контакту
      </Button>
      <Dialog
        open={open}
        title="Привязать диалог к контакту"
        busy={pending}
        onClose={() => {
          setOpen(false);
        }}
      >
        {open && showForm && (
          <BindingForm
            access={access}
            statusId={statusId}
            disabled={pending || phase.kind === 'conflict'}
            submit={submit}
          />
        )}
        {open && (
          <BindingFeedback
            phase={phase}
            id={statusId}
            recover={recover}
            refresh={() => {
              setOpen(false);
              onRefresh();
            }}
          />
        )}
      </Dialog>
    </>
  );
}

export function ContactBinding(props: Props): React.JSX.Element | null {
  const { scope } = props.access;
  const { current, accountId, conversationId } = props.source;
  const retired = useSyncExternalStore(
    (notify) => {
      scope.signal.addEventListener('abort', notify);
      return () => {
        scope.signal.removeEventListener('abort', notify);
      };
    },
    () => scope.signal.aborted,
    () => true,
  );
  if (retired) return null;
  return (
    <BindingDialog
      {...props}
      key={JSON.stringify([scope.identity, current.subject_id, accountId, conversationId])}
    />
  );
}
