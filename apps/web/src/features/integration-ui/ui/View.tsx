import { useId, useRef, useState } from 'react';
import type { SubmitEvent, ReactElement } from 'react';
import type {
  MessageBoxIntegrationResponse,
  MessageBoxIntegrationMappingResponse,
} from '@app/contracts';
import { Button, Dialog, Field, State } from '#shared/ui';
import { parseConfigForm } from '../api/requests';
import type { ConfigIssues, IntegrationCommand, ActiveUser } from '../api/requests';
import styles from './View.module.css';

const textFields = [
  ['name', 'Название', 200],
  ['issuer', 'Issuer', 256],
  ['cabinetAudience', 'Audience кабинета', 256],
  ['dialogAudience', 'Audience диалога', 256],
] as const;

type Config = MessageBoxIntegrationResponse['config'];
interface KeyRow {
  row: number;
  initial?: Config['keys'][number];
}

function KeyFields({ initial, error }: { initial: Config['keys']; error?: string }): ReactElement {
  const [rows, setRows] = useState<KeyRow[]>(() =>
    initial.length ? initial.map((key, row) => ({ row, initial: key })) : [{ row: 0 }],
  );
  const errorId = useId();
  const next = useRef(initial.length || 1);
  function add(): void {
    const field = { row: next.current++ };
    setRows((items) => [...items, field]);
  }
  function remove(row: number): void {
    setRows((items) => items.filter((item) => item.row !== row));
  }
  return (
    <fieldset className={styles['fields']} aria-describedby={error ? errorId : undefined}>
      <legend>Открытые ключи RS256 (RSA от 2048 бит)</legend>
      {error && (
        <p id={errorId} className={styles['error']} role="alert">
          {error}
        </p>
      )}
      {rows.map((field, index) => (
        <fieldset className={styles['fields']} key={field.row}>
          <legend>Ключ {index + 1}</legend>
          <label>
            Идентификатор ключа
            <input name={`id-${field.row}`} defaultValue={field.initial?.id} maxLength={256} />
          </label>
          <label>
            Открытый ключ PEM
            <textarea name={`pem-${field.row}`} defaultValue={field.initial?.publicKey} rows={4} />
          </label>
          <Button
            variant="secondary"
            disabled={rows.length === 1}
            onClick={() => {
              remove(field.row);
            }}
          >
            Убрать ключ
          </Button>
        </fieldset>
      ))}
      <Button variant="secondary" onClick={add} disabled={rows.length >= 5}>
        Добавить ключ
      </Button>
    </fieldset>
  );
}

function ConfigFields({ config, errors }: { config?: Config; errors: ConfigIssues }): ReactElement {
  return (
    <>
      {textFields.map(([name, label, maxLength]) => (
        <Field key={name} label={label} error={errors[name]}>
          {(props) => (
            <input
              {...props}
              name={name}
              defaultValue={config?.[name] ?? ''}
              maxLength={maxLength}
            />
          )}
        </Field>
      ))}
      <Field label="HTTPS origins (по одному на строку)" error={errors.origins}>
        {(props) => (
          <textarea {...props} name="origins" rows={3} defaultValue={config?.origins.join('\n')} />
        )}
      </Field>
      <KeyFields initial={config?.keys ?? []} error={errors.keys} />
      <Field label="Завершение сеанса" error={errors.logoutMode}>
        {(props) => (
          <select {...props} name="logoutMode" defaultValue={config?.logoutMode ?? ''}>
            <option value="">Не настроено</option>
            <option value="bounded">По сроку действия</option>
            <option value="backchannel">Серверный отзыв (backchannel)</option>
          </select>
        )}
      </Field>
    </>
  );
}

interface ConfigProps {
  integration?: MessageBoxIntegrationResponse;
  blocked: boolean;
  submit: (command: IntegrationCommand) => void;
}

function Setup({ id, config }: MessageBoxIntegrationResponse): ReactElement {
  return (
    <details>
      <summary>Сохранённые условия SSO</summary>
      <p>
        ID интеграции <code>{id}</code>
      </p>
      <p>
        Issuer {config.issuer} · ключей RS256 {config.keys.length} · точных HTTPS origins{' '}
        {config.origins.length}
      </p>
      <p>Audience кабинета — {config.cabinetAudience ?? 'не задан'}</p>
      <p>Audience диалога — {config.dialogAudience ?? 'не задан'}</p>
      <p>Завершение сеанса — {config.logoutMode ?? 'не настроено'}</p>
    </details>
  );
}

function Settings({ integration, blocked, submit }: ConfigProps): ReactElement {
  const [errors, setErrors] = useState<ConfigIssues>({});
  const title = integration ? 'Настройки интеграции' : 'Новая интеграция';
  function save(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (blocked) return;
    const { config, errors, enabled } = parseConfigForm(new FormData(event.currentTarget));
    setErrors(errors);
    if (!config) return;
    submit(
      integration
        ? {
            kind: 'update',
            id: integration.id,
            input: { config, expectedRevision: integration.revision, enabled },
          }
        : { kind: 'create', input: { id: crypto.randomUUID(), config } },
    );
  }
  return (
    <form aria-label={title} onSubmit={save} noValidate autoComplete="off">
      {integration && <Setup {...integration} />}
      <fieldset disabled={blocked} className={styles['fields']}>
        <legend>{title}</legend>
        <ConfigFields config={integration?.config} errors={errors} />
        {integration && (
          <label className={styles['choice']}>
            <input name="enabled" type="checkbox" defaultChecked={integration.enabled} />
            Включена
          </label>
        )}
        {integration && <p>Сохранение меняет ревизию. Прежние запуски и сеансы теряют доступ.</p>}
        {Object.keys(errors).length > 0 && <p role="alert">Исправьте отмеченные поля.</p>}
        <Button type="submit">{integration ? 'Сохранить настройки' : 'Создать интеграцию'}</Button>
      </fieldset>
    </form>
  );
}

interface MappingProps {
  integration: MessageBoxIntegrationResponse;
  mapping: MappingRow | null;
  users: readonly ActiveUser[];
  blocked: boolean;
  submit: ConfigProps['submit'];
  close: () => void;
}

function MappingForm(props: MappingProps): ReactElement {
  const { integration, mapping, users, blocked, submit, close } = props;
  function save(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const user = users.find(({ id }) => id === form.get('user'));
    const subject = form.get('subject');
    if (blocked || !user || typeof subject !== 'string' || !subject) return;
    const input = {
      expectedRevision: integration.revision,
      subject,
      userId: user.id,
      enabled: true,
    };
    submit({
      kind: 'put-mapping',
      id: integration.id,
      mappingId: mapping?.id ?? crypto.randomUUID(),
      input,
    });
  }
  return (
    <form onSubmit={save} autoComplete="off">
      <fieldset className={styles['fields']} disabled={blocked}>
        <legend>{mapping ? 'Изменить сопоставление' : 'Новое сопоставление'}</legend>
        <label>
          Внешний идентификатор (subject)
          <input name="subject" defaultValue={mapping?.subject} maxLength={512} required />
        </label>
        <label>
          Активный сотрудник
          <select name="user" defaultValue={mapping?.userId ?? ''} required>
            <option value="">Выберите сотрудника</option>
            {users.map(({ id, name, email }) => (
              <option value={id} key={id}>{`${name} (${email})`}</option>
            ))}
          </select>
        </label>
        <Button type="submit">Сохранить сопоставление</Button>
        <Button variant="secondary" onClick={close}>
          Отмена
        </Button>
      </fieldset>
    </form>
  );
}

export type MappingRow = MessageBoxIntegrationMappingResponse;
type MappingCommand = Extract<IntegrationCommand, { mappingId: string }>;

interface RowsProps {
  integration: MessageBoxIntegrationResponse;
  rows: readonly MappingRow[];
  users: readonly ActiveUser[];
  blocked: boolean;
  confirm: (command: MappingCommand) => void;
  edit: (row: MappingRow) => void;
}

interface RowProps extends Omit<RowsProps, 'rows' | 'users'> {
  row: MappingRow;
  member?: ActiveUser;
}
function Row({ integration, row, member, blocked, confirm, edit }: RowProps): ReactElement {
  const { id, revision: expectedRevision } = integration;
  const { id: mappingId, subject, userId, enabled, revision } = row;
  const input = { subject, userId, enabled: !enabled, expectedRevision };
  const toggle = (): void => {
    confirm({ kind: 'put-mapping', id, mappingId, input });
  };
  const remove = (): void => {
    confirm({ kind: 'delete-mapping', id, mappingId, input: { expectedRevision } });
  };
  const editRow = (): void => {
    edit(row);
  };
  const status = enabled ? 'Включено' : 'Отключено';
  return (
    <li>
      <strong>{subject}</strong>
      <p>
        {member?.name ?? 'Сотрудник вне списка активных'} · {status} · ревизия {revision}
      </p>
      <div className={styles['actions']}>
        {enabled && (
          <Button variant="secondary" disabled={blocked || !member} onClick={editRow}>
            Изменить
          </Button>
        )}
        <Button variant="secondary" disabled={blocked || !member} onClick={toggle}>
          {enabled ? 'Отключить' : 'Включить'}
        </Button>
        {enabled && (
          <Button variant="secondary" disabled={blocked} onClick={remove}>
            Удалить сопоставление
          </Button>
        )}
      </div>
    </li>
  );
}

function Rows({ rows, users, ...props }: RowsProps): ReactElement {
  if (!rows.length) return <State kind="empty" message="Сопоставлений пока нет." />;
  const items = rows.map((row) => {
    const member = users.find(({ id }) => id === row.userId);
    return <Row key={row.id} row={row} member={member} {...props} />;
  });
  return <ul className={styles['list']}>{items}</ul>;
}

type ViewProps =
  | ({ mode: 'settings' } & ConfigProps)
  | ({ mode: 'mapping' } & MappingProps)
  | ({ mode: 'rows' } & RowsProps)
  | { mode: 'secret'; value: string; close: () => void };

export function View(props: ViewProps): ReactElement {
  switch (props.mode) {
    case 'settings':
      return <Settings {...props} />;
    case 'mapping':
      return <MappingForm {...props} />;
    case 'rows':
      return <Rows {...props} />;
    case 'secret':
      return (
        <Dialog open title="Секрет интеграции" onClose={props.close}>
          <p>Сохраните секрет на доверенном сервере. После закрытия он больше не появится.</p>
          <code className={styles['secret']}>{props.value}</code>
        </Dialog>
      );
  }
}
