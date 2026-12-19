import type { ChangeEvent, ComponentProps, ComponentType, ReactElement, SubmitEvent } from 'react';
import { MessageBoxProvider, MessageBoxUuid } from '@app/contracts';
import { Button, State } from '#shared/ui';
import { HttpFailure } from '#shared/api';
import type { AccountDetails } from '../api/requests';
import { needsReadback, type Notice } from '../model/use-operations';
import { useAccount, useAccounts } from '../model/use-state';
import { AccountAuthorization } from './AccountAuthorization';
import type { AccountsLifetime } from '../model/use-state';
import { TelegramCompanySettings } from './TelegramCompanySettings';
import styles from './View.module.css';

export type AccountSelection = Readonly<{
  accountId: string | null;
  onAccountChange: (accountId: string) => void;
}>;
export type DiagnosticsProps = Pick<AccountDetails, 'account' | 'capabilities'> & {
  lifetime: AccountsLifetime;
  isCurrent: boolean;
  isBusy: boolean;
};
type ViewProps = AccountSelection & {
  lifetime: AccountsLifetime;
  diagnostics: ComponentType<DiagnosticsProps>;
};

type CatalogModel = ReturnType<typeof useAccounts>;
type AccountModel = ReturnType<typeof useAccount>;
const unavailable = 'Аккаунт недоступен.';
const providers = { telegram: 'Telegram', whatsapp: 'WhatsApp', max: 'MAX' } as const;
const notices = {
  conflict: 'Состояние изменилось. Перечитайте данные перед новой командой.',
  uncertain: 'Результат не подтверждён. Перечитайте данные на сервере.',
  rejected: 'Команда отклонена.',
  missing: unavailable,
} as const;

function Feedback({ notice }: { notice: Notice }): ReactElement | null {
  if (!notice) return null;
  if (notice === 'saved') return <p role="status">Сервер подтвердил изменение.</p>;
  return <State kind={notice === 'uncertain' ? 'uncertain' : 'error'} message={notices[notice]} />;
}

type ActionProps = Pick<ComponentProps<typeof Button>, 'disabled' | 'onClick' | 'variant'> & {
  text: string;
};
function Action({ text, ...props }: ActionProps): ReactElement {
  return <Button {...props}>{text}</Button>;
}
function submit(save: (fields: FormData) => void) {
  return (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    save(fields);
  };
}
function read(fields: FormData, name: string): string {
  const entry = fields.get(name);
  return typeof entry === 'string' ? entry : '';
}

interface NameProps {
  disabled: boolean;
  save: (fields: FormData) => void;
  name?: string;
}
function NameForm({ name, disabled, save }: NameProps): ReactElement {
  const create = name === undefined;
  const text = create ? 'Добавить аккаунт' : 'Сохранить имя';
  return (
    <form onSubmit={submit(save)}>
      <fieldset className={styles['form']} disabled={disabled}>
        {create && (
          <select name="provider" aria-label="Мессенджер">
            <option value="telegram">Telegram</option>
            <option value="whatsapp">WhatsApp</option>
            <option value="max">MAX</option>
          </select>
        )}
        <label>
          {create ? 'Имя нового аккаунта' : 'Имя аккаунта'}
          <input name={create ? 'newName' : 'name'} defaultValue={name} maxLength={200} required />
        </label>
        <Button type="submit">{text}</Button>
      </fieldset>
    </form>
  );
}

type CatalogProps = AccountSelection & { model: CatalogModel };
function Catalog({ model, accountId, onAccountChange }: CatalogProps): ReactElement {
  const { catalog, ops } = model;
  const notice = ops.notice('catalog');
  const rows = catalog.data?.pages.flatMap(({ accounts }) => accounts) ?? [];
  const busy = ops.busy || catalog.isFetching;
  function save(fields: FormData): void {
    const provider = MessageBoxProvider.safeParse(fields.get('provider'));
    if (provider.success) model.create(provider.data, read(fields, 'newName'));
  }
  const reload = (): void => {
    ops.reload('catalog', catalog.refetch);
  };
  const more = (): void => {
    void catalog.fetchNextPage();
  };
  function choose({ currentTarget }: ChangeEvent<HTMLSelectElement>): void {
    if (currentTarget.value) onAccountChange(currentTarget.value);
  }
  return (
    <aside className={styles['panel']} aria-label="Каталог аккаунтов">
      <select aria-label="Аккаунты" value={accountId ?? ''} onChange={choose}>
        <option value="">Выберите аккаунт</option>
        {rows.map(({ id, name, provider }) => (
          <option key={id} value={id}>
            {name + ' · ' + providers[provider]}
          </option>
        ))}
      </select>
      {catalog.isPending && <State kind="loading" message="Загружаем аккаунты." />}
      {catalog.isError && <State kind="error" message="Каталог недоступен." />}
      {catalog.hasNextPage && <Action disabled={busy} onClick={more} text="Ещё аккаунты" />}
      <Action disabled={busy} onClick={reload} text="Обновить каталог" />
      <Feedback notice={notice} />
      <NameForm disabled={busy || !catalog.isSuccess || needsReadback(notice)} save={save} />
    </aside>
  );
}

type DetailsProps = AccountDetails & { model: AccountModel; blocked: boolean };
function Editor({ account, model, blocked }: DetailsProps): ReactElement | null {
  if (account.archived) return null;
  const save = (fields: FormData): void => {
    model.edit({ kind: 'rename', name: read(fields, 'name') });
  };
  const toggle = (): void => {
    model.edit({ kind: 'set_enabled', enabled: !account.enabled });
  };
  const archive = (): void => {
    model.edit({ kind: 'archive' });
  };
  return (
    <>
      <NameForm name={account.name} disabled={blocked} save={save} />
      <Action
        disabled={blocked}
        onClick={toggle}
        text={account.enabled ? 'Отключить' : 'Включить'}
      />
      <details>
        <summary>Удаление аккаунта</summary>
        <p>История переписки и контакты сохранятся.</p>
        <Action disabled={blocked} variant="danger" onClick={archive} text="Подтвердить удаление" />
      </details>
    </>
  );
}

function StopRetry({ account, model, blocked }: DetailsProps) {
  if (!model.repeatStop || !account.stop?.current || account.stop.state !== 'unknown') return null;
  return (
    <Action
      disabled={blocked || model.isReadingDiagnostics}
      text="Повторить остановку аккаунта"
      onClick={model.repeatStop}
    />
  );
}

function Details(props: DetailsProps): ReactElement {
  const { account } = props;
  const lifecycle = account.archived ? 'В архиве' : account.enabled ? 'Включён' : 'Отключён';
  return (
    <>
      <h2>{account.name}</h2>
      <p>{[providers[account.provider], lifecycle].join(' · ')}</p>
      {account.stop?.current && <p>Остановка · {account.stop.state}</p>}
      <StopRetry {...props} />
      <Editor {...props} blocked={props.blocked || props.model.isReadingDiagnostics} />
      <AccountAuthorization {...props} />
    </>
  );
}

function missingAccount(notice: Notice, error: unknown): boolean {
  return notice === 'missing' || (error instanceof HttpFailure && error.status === 404);
}
type AccountPanelProps = Pick<ViewProps, 'diagnostics'> & { catalog: CatalogModel; id: string };
function AccountPanel({ catalog, id, diagnostics }: AccountPanelProps): ReactElement {
  const Diagnostics = diagnostics;
  const model = useAccount(catalog, id);
  const { query, isReadingDiagnostics, reload } = model;
  const notice = catalog.ops.notice(id);
  if (query.isPending) return <State kind="loading" message="Загружаем аккаунт." />;
  const missing = missingAccount(notice, query.error);
  const busy = catalog.ops.busy || query.isFetching;
  const blocked = busy || !query.isSuccess || needsReadback(notice);
  return (
    <section className={styles['panel']} aria-label="Выбранный аккаунт">
      {query.isError && (
        <p role="alert">{missing ? unavailable : 'Не удалось прочитать аккаунт.'}</p>
      )}
      {query.data && !missing && (
        <>
          <Details {...query.data} model={model} blocked={blocked} />
          <Diagnostics
            {...query.data}
            lifetime={catalog.lifetime}
            isCurrent={query.isSuccess}
            isBusy={busy}
          />
        </>
      )}
      <Feedback notice={notice} />
      <Action disabled={busy || isReadingDiagnostics} onClick={reload} text="Обновить аккаунт" />
    </section>
  );
}

export function View({
  lifetime,
  accountId,
  onAccountChange,
  diagnostics,
}: ViewProps): ReactElement {
  const model = useAccounts(lifetime);
  const result = MessageBoxUuid.safeParse(accountId);
  const id = result.success ? result.data.toLowerCase() : null;
  return (
    <div className={styles['layout']} aria-busy={model.ops.busy}>
      <Catalog model={model} accountId={id} onAccountChange={onAccountChange} />
      {accountId === null &&
        (lifetime.access.scope.cabinet ? (
          <p>
            Общие настройки Telegram доступны только при локальном входе. Адресами коннекторов
            управляет администратор платформы.
          </p>
        ) : (
          <TelegramCompanySettings lifetime={lifetime} />
        ))}
      {id && <AccountPanel key={id} catalog={model} id={id} diagnostics={diagnostics} />}
      {accountId && !id && <State kind="error" message={unavailable} />}
    </div>
  );
}
