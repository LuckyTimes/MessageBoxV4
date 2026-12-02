import type { SubmitEvent } from 'react';
import type { MessageBoxPlatformLoginRequest } from '@app/contracts';
import { Button, Field } from '#shared/ui';
import styles from './View.module.css';
export function PlatformLoginForm({
  pending,
  onSubmit,
}: {
  readonly pending: boolean;
  readonly onSubmit: (input: MessageBoxPlatformLoginRequest) => void;
}): React.JSX.Element {
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const email = data.get('email');
    const password = data.get('password');
    event.currentTarget.reset();
    if (typeof email === 'string' && typeof password === 'string') onSubmit({ email, password });
  };
  return (
    <form className={styles['form']} onSubmit={submit}>
      <fieldset disabled={pending}>
        <legend>Вход администратора платформы</legend>
        <Field label="Email платформы">
          {(props) => (
            <input {...props} name="email" type="email" required autoComplete="username" />
          )}
        </Field>
        <Field label="Пароль платформы">
          {(props) => (
            <input
              {...props}
              name="password"
              type="password"
              required
              autoComplete="current-password"
            />
          )}
        </Field>
        <Button type="submit">Войти в платформу</Button>
      </fieldset>
    </form>
  );
}
