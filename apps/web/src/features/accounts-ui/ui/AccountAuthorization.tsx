import { useEffect, useRef, useState } from 'react';
import type { ReactElement, SubmitEvent } from 'react';
import type { ProviderAuthStateResponse } from '@app/contracts';
import { Button, State } from '#shared/ui';
import type { AccountDetails } from '../api/requests';
import { drawQr, type useAccount } from '../model/use-state';
import styles from './View.module.css';

type AccountModel = ReturnType<typeof useAccount>;

const actions = {
  start: 'Начать авторизацию',
  refresh: 'Обновить QR',
  recover: 'Проверить восстановление сессии',
  code: 'Подтвердить код',
  password: 'Подтвердить пароль',
  credentials: 'Сохранить данные Telegram',
} as const;
type AuthKind = AccountModel['actions'][number];
function AuthAction({ kind, model }: { kind: AuthKind; model: AccountModel }): ReactElement {
  const text = actions[kind];
  if (kind === 'start' || kind === 'refresh' || kind === 'recover') {
    const run = (): void => {
      model.authorize({ kind });
    };
    return (
      <Button disabled={model.isReadingDiagnostics} onClick={run}>
        {text}
      </Button>
    );
  }
  return <AuthSecret kind={kind} model={model} />;
}

interface SecretProps {
  model: AccountModel;
  kind: 'code' | 'password' | 'credentials';
}

function AuthSecret({ kind, model }: SecretProps): ReactElement {
  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    event.currentTarget.reset();
    const value = fields.get('secret');
    if (typeof value !== 'string') return;
    if (kind === 'credentials')
      model.authorize({ kind, appId: Number(fields.get('appId')), appHash: value });
    if (kind === 'code' || kind === 'password') model.authorize({ kind, value });
  }
  const labels = { code: 'Код подтверждения', password: 'Пароль', credentials: 'API hash' };
  return (
    <form className={styles['form']} onSubmit={submit} autoComplete="off">
      {kind === 'credentials' && (
        <label>
          API ID{' '}
          <input
            name="appId"
            type="number"
            min={1}
            required
            disabled={model.isReadingDiagnostics}
          />
        </label>
      )}
      <label>
        {labels[kind]}{' '}
        <input
          name="secret"
          type="password"
          autoComplete="new-password"
          required
          ref={clearSecretOnDetach}
          disabled={model.isReadingDiagnostics}
        />
      </label>
      <Button type="submit" disabled={model.isReadingDiagnostics}>
        {actions[kind]}
      </Button>
    </form>
  );
}

function clearSecretOnDetach(input: HTMLInputElement | null): (() => void) | undefined {
  if (!input) return undefined;
  return () => {
    input.value = '';
  };
}

const phases: Record<ProviderAuthStateResponse['phase'], string> = {
  idle: 'Авторизация не начата',
  credentials_required: 'Требуются данные приложения Telegram',
  waiting_qr: 'Ожидается сканирование QR',
  waiting_code: 'Ожидается код',
  waiting_password: 'Ожидается пароль',
  confirming: 'Ожидается подтверждение',
  expired: 'Срок попытки истёк',
  connected: 'Авторизация подтверждена',
  error: 'Ошибка авторизации',
  uncertain: 'Исход авторизации неизвестен',
};
function Qr({ value, name }: { value: string; name: string }): ReactElement {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const work = new AbortController();
    void drawQr(element, value, work.signal).catch(() => {
      if (!work.signal.aborted) setFailed(true);
    });
    return () => {
      work.abort();
      element.width = 0;
    };
  }, [value]);
  if (failed) return <State kind="error" message="Формат QR не удалось отобразить." />;
  return (
    <canvas ref={canvas} className={styles['qr']} hidden role="img" aria-label={'QR для ' + name} />
  );
}
function phaseFor(auth: ProviderAuthStateResponse, expired: boolean): string {
  return phases[expired && auth.phase.startsWith('waiting_') ? 'expired' : auth.phase];
}
type AuthorizationProps = Pick<AccountDetails, 'auth' | 'account'> & {
  model: AccountModel;
  blocked: boolean;
};

export function AccountAuthorization({
  auth,
  account,
  model,
  blocked,
}: AuthorizationProps): ReactElement {
  if (!auth) return <p>Состояние авторизации недоступно.</p>;
  const configured = auth.credentialsConfigured ? 'настроены' : 'не настроены';
  return (
    <section className={styles['section']} aria-label="Авторизация">
      <p role="status">{phaseFor(auth, model.expired)}</p>
      {auth.expiresAt && <time dateTime={auth.expiresAt}>{auth.expiresAt}</time>}
      {auth.error === 'provider_unavailable' && <p>Провайдер недоступен.</p>}
      {auth.error === 'store_unavailable' && <p>Хранилище авторизации недоступно.</p>}
      {account.provider === 'telegram' && <p>Данные Telegram {configured}.</p>}
      {!blocked &&
        model.actions.map((kind) => (
          <AuthAction key={kind + ':' + String(auth.revision)} kind={kind} model={model} />
        ))}
      {!blocked && model.qr && <Qr key={auth.revision} value={model.qr} name={account.name} />}
    </section>
  );
}
