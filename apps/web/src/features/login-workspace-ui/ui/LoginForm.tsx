import { useRef, useState, type SubmitEvent } from 'react';
import { MessageBoxLocalLoginRequest } from '@app/contracts';
import { Button, Field } from '#shared/ui';
import styles from './View.module.css';

interface LoginFormProps {
  onSubmit: (input: MessageBoxLocalLoginRequest) => void;
}
function LoginInputs(): React.JSX.Element {
  return (
    <>
      <Field label="ID организации" help="ID выдал администратор. Сервер проверит доступ.">
        {(props) => (
          <input
            {...props}
            name="tenantId"
            required
            pattern="[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}"
            autoComplete="off"
            spellCheck={false}
          />
        )}
      </Field>
      <Field label="Email">
        {(props) => <input {...props} name="email" type="email" required autoComplete="username" />}
      </Field>
      <Field label="Пароль">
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
    </>
  );
}
export function LoginForm({ onSubmit }: LoginFormProps): React.JSX.Element {
  const submitted = useRef(false);
  const [validationError, setValidationError] = useState(false);
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitted.current) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const parsed = MessageBoxLocalLoginRequest.safeParse({
      tenantId: data.get('tenantId'),
      email: data.get('email'),
      password: data.get('password'),
    });
    if (!parsed.success) {
      setValidationError(true);
      return;
    }
    setValidationError(false);
    submitted.current = true;
    const password = form.elements.namedItem('password');
    if (password instanceof HTMLInputElement) password.value = '';
    onSubmit(parsed.data);
  };
  return (
    <form className={styles['form']} onSubmit={submit} aria-label="Вход в организацию">
      <LoginInputs />
      {validationError && <p role="alert">Проверьте ID организации, email и пароль.</p>}
      <Button type="submit">Войти</Button>
    </form>
  );
}
