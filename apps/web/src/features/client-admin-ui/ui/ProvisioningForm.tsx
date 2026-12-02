import type { SubmitEvent } from 'react';
import { MessageBoxProvisionWorkspaceRequest } from '@app/contracts';
import { useState } from 'react';
import { Button, Field } from '#shared/ui';
import styles from './View.module.css';
type Input = Omit<MessageBoxProvisionWorkspaceRequest, 'intentKey'>;
export function ProvisioningForm({
  disabled,
  onSubmit,
}: {
  readonly disabled: boolean;
  readonly onSubmit: (input: Input) => void;
}): React.JSX.Element {
  const { error, submit } = useProvisionSubmit(onSubmit);
  return (
    <form className={styles['form']} onSubmit={submit}>
      <fieldset disabled={disabled}>
        <legend>Создать клиентский кабинет</legend>
        <Field label="Название кабинета">
          {(props) => <input {...props} name="workspaceName" required maxLength={200} />}
        </Field>
        <Field label="Email владельца">
          {(props) => <input {...props} name="ownerEmail" type="email" required />}
        </Field>
        <Field label="Имя владельца">
          {(props) => <input {...props} name="ownerName" required />}
        </Field>
        <Field label="Временный пароль владельца">
          {(props) => (
            <input
              {...props}
              name="password"
              type="password"
              minLength={12}
              required
              autoComplete="new-password"
            />
          )}
        </Field>
        <Button type="submit">Создать кабинет</Button>
      </fieldset>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}

function useProvisionSubmit(onSubmit: (input: Input) => void) {
  const [error, setError] = useState('');
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const parsed = MessageBoxProvisionWorkspaceRequest.safeParse({
      intentKey: 'validation',
      workspaceName: data.get('workspaceName'),
      ownerEmail: data.get('ownerEmail'),
      ownerName: data.get('ownerName'),
      password: data.get('password'),
    });
    event.currentTarget.reset();
    if (!parsed.success || parsed.data.password.length < 12) {
      setError('Проверьте поля; пароль должен содержать не менее 12 символов.');
      return;
    }
    setError('');
    onSubmit(parsed.data);
  };
  return { error, submit };
}
