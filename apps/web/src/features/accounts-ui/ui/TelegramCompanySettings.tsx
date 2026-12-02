import { useCallback, useRef } from 'react';
import type { ReactElement, SubmitEvent } from 'react';
import { Button, Field, State } from '#shared/ui';
import { useTelegramCompanySettings } from '../model/use-telegram-company-settings';
import type { AccountsLifetime } from '../model/use-state';
import styles from './View.module.css';

function useHashInput(signal: AbortSignal) {
  const hash = useRef<HTMLInputElement>(null);
  const attachHash = useCallback(
    (input: HTMLInputElement | null) => {
      if (!input) return;
      hash.current = input;
      const clear = (): void => {
        input.value = '';
      };
      signal.addEventListener('abort', clear, { once: true });
      return () => {
        clear();
        signal.removeEventListener('abort', clear);
        hash.current = null;
      };
    },
    [signal],
  );
  function takeHash(): string {
    const input = hash.current;
    if (!input) return '';
    const secret = input.value;
    input.value = '';
    return secret;
  }
  return { attachHash, takeHash };
}

type Model = ReturnType<typeof useTelegramCompanySettings>;
type FormProps = Pick<Model, 'canSave' | 'pending' | 'save'> & {
  apiId: number | null;
  signal: AbortSignal;
};

function SettingsForm({ apiId, canSave, pending, save, signal }: FormProps): ReactElement {
  const id = useRef<HTMLInputElement>(null);
  const { attachHash, takeHash } = useHashInput(signal);

  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    save(id.current?.valueAsNumber ?? NaN, takeHash());
  }
  return (
    <form onSubmit={submit} autoComplete="off" noValidate>
      <fieldset className={styles['form']} disabled={!canSave}>
        <Field label="API ID">
          {(props) => (
            <input {...props} ref={id} type="number" defaultValue={apiId ?? ''} required />
          )}
        </Field>
        <Field label="API hash" help="Введите новый hash при смене API ID.">
          {(props) => (
            <input {...props} ref={attachHash} type="password" autoComplete="new-password" />
          )}
        </Field>
        <Button type="submit" busy={pending === 'save'}>
          Сохранить настройки Telegram
        </Button>
      </fieldset>
    </form>
  );
}

function Feedback({ feedback }: Pick<Model, 'feedback'>): ReactElement | null {
  if (!feedback) return null;
  if (feedback.kind === 'saved') return <p role="status">{feedback.message}</p>;
  return (
    <State
      kind={feedback.kind === 'uncertain' ? 'uncertain' : 'error'}
      message={feedback.message}
    />
  );
}

export function TelegramCompanySettings({
  lifetime,
}: {
  lifetime: AccountsLifetime;
}): ReactElement {
  const { configuration, pending, canSave, feedback, draftApiId, save, reload } =
    useTelegramCompanySettings(lifetime);
  return (
    <section
      className={styles['panel']}
      aria-label="Настройки Telegram организации"
      aria-busy={pending !== null}
    >
      <h2>Настройки Telegram организации</h2>
      {pending === 'read' && <State kind="loading" message="Загружаем настройки Telegram." />}
      {configuration && (
        <>
          <p role="status">
            {configuration.hash_configured ? 'API hash настроен.' : 'API hash не настроен.'}
          </p>
          {draftApiId !== undefined && draftApiId !== configuration.api_id && (
            <p>Сохранённый API ID: {configuration.api_id ?? '—'}</p>
          )}
          <SettingsForm
            key={configuration.config_version ?? 'empty'}
            apiId={draftApiId ?? configuration.api_id}
            canSave={canSave}
            pending={pending}
            save={save}
            signal={lifetime.access.scope.signal}
          />
        </>
      )}
      <Feedback feedback={feedback} />
      <Button variant="secondary" disabled={pending !== null} onClick={reload}>
        Перечитать настройки Telegram
      </Button>
    </section>
  );
}
