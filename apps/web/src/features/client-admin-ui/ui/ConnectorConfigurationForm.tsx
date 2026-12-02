import { useState, type SubmitEvent } from 'react';
import type { MessageBoxPlatformConnectorConfigurationResponse } from '@app/contracts';
import { Button, Field, State } from '#shared/ui';
import { parseConnectorKey, type ConnectorKey } from '../api/connector-requests';
import type { PlatformAuth } from '../model/platform-auth-state';
import { useConnectorConfiguration } from '../model/use-connector-configuration';
import styles from './View.module.css';

type SelectorProps = Readonly<{ disabled: boolean; onSelect: (key: ConnectorKey) => void }>;

function Selector({ disabled, onSelect }: SelectorProps): React.JSX.Element {
  const [error, setError] = useState<string>();
  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const key = parseConnectorKey(fields.get('provider'), fields.get('connectorId'));
    setError(key ? undefined : 'Введите точный ID коннектора из конфигурации платформы.');
    if (key) onSelect(key);
  }

  return (
    <form className={styles['form']} onSubmit={submit}>
      <fieldset disabled={disabled}>
        <legend>Выбор коннектора</legend>
        <Field label="Провайдер">
          {(props) => (
            <select {...props} name="provider" required>
              <option value="telegram">Telegram</option>
              <option value="whatsapp">WhatsApp</option>
              <option value="max">MAX</option>
            </select>
          )}
        </Field>
        <Field label="ID коннектора" error={error}>
          {(props) => (
            <input {...props} name="connectorId" required maxLength={128} autoComplete="off" />
          )}
        </Field>
        <Button type="submit">Открыть конфигурацию</Button>
      </fieldset>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}

type EndpointFormProps = Readonly<{
  configuration: MessageBoxPlatformConnectorConfigurationResponse;
  draft: string;
  disabled: boolean;
  onEdit: (endpoint: string) => void;
  onSave: () => void;
}>;

function EndpointForm({
  configuration,
  draft,
  disabled,
  onEdit,
  onSave,
}: EndpointFormProps): React.JSX.Element {
  return (
    <form
      className={styles['form']}
      onSubmit={(event) => {
        event.preventDefault();
        onSave();
      }}
    >
      <fieldset disabled={disabled}>
        <legend>Адрес коннектора</legend>
        <p>Утверждённый адрес: {configuration.approvedEndpoint}</p>
        <p>Сохранённый адрес: {configuration.endpoint ?? 'Не задан'}</p>
        <p>Версия: {configuration.configVersion}</p>
        <p>Готовность коннектора: Неизвестно</p>
        <Field label="Endpoint" help="Сервер принимает только утверждённый адрес.">
          {(props) => (
            <input
              {...props}
              name="endpoint"
              type="url"
              required
              maxLength={2048}
              value={draft}
              onChange={(event) => {
                onEdit(event.currentTarget.value);
              }}
            />
          )}
        </Field>
        <Button type="submit" disabled={configuration.endpoint === draft}>
          Сохранить endpoint
        </Button>
      </fieldset>
    </form>
  );
}

export function ConnectorConfigurationForm({
  auth,
}: {
  readonly auth: PlatformAuth;
}): React.JSX.Element {
  const model = useConnectorConfiguration(auth);
  const { selection } = model;
  const { configuration, pending, readback } = selection ?? {};

  return (
    <section aria-label="Конфигурация коннектора">
      <h3>Конфигурация коннектора</h3>
      <Selector disabled={pending === 'save'} onSelect={model.select} />
      {selection && (
        <>
          <p>
            Выбранный коннектор: {selection.key.provider} / {selection.key.connectorId}
          </p>
          {pending && (
            <State
              kind="loading"
              message={pending === 'read' ? 'Читаем конфигурацию…' : 'Сохраняем конфигурацию…'}
            />
          )}
          {selection.error && <p role="alert">{selection.error}</p>}
          {selection.notice && <p role="status">{selection.notice}</p>}
          {configuration && (
            <EndpointForm
              configuration={configuration}
              draft={selection.draft ?? configuration.approvedEndpoint}
              disabled={Boolean(pending ?? readback)}
              onEdit={model.edit}
              onSave={model.save}
            />
          )}
          <Button disabled={Boolean(pending)} onClick={model.reload}>
            Перечитать конфигурацию
          </Button>
        </>
      )}
    </section>
  );
}
