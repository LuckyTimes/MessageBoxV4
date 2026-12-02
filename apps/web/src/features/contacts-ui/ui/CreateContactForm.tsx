import { useState } from 'react';
import type { SyntheticEvent } from 'react';
import { Button, Field, State } from '#shared/ui';
import { contactErrorMessage } from '../api/requests';
import type { NewContact } from '../api/requests';
import styles from './View.module.css';

interface CreateContactFormProps {
  pending: boolean;
  uncertain: boolean;
  error: unknown;
  onSubmit: (input: NewContact) => void;
}

function ContactFields({
  name,
  phones,
  onName,
  onPhones,
}: {
  name: string;
  phones: string;
  onName: (value: string) => void;
  onPhones: (value: string) => void;
}): React.JSX.Element {
  return (
    <>
      <Field label="Имя контакта">
        {(props) => (
          <input
            {...props}
            required
            value={name}
            onChange={(event) => {
              onName(event.target.value);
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
            inputMode="tel"
            rows={4}
            value={phones}
            onChange={(event) => {
              onPhones(event.target.value);
            }}
          />
        )}
      </Field>
    </>
  );
}

export function CreateContactForm({
  pending,
  uncertain,
  error,
  onSubmit,
}: CreateContactFormProps): React.JSX.Element {
  const [name, setName] = useState('');
  const [phones, setPhones] = useState('');
  function submit(event: SyntheticEvent<HTMLFormElement>): void {
    event.preventDefault();
    onSubmit({ displayName: name, phones: phones.split(/\r?\n/).filter((phone) => phone !== '') });
  }
  return (
    <form className={styles['form']} onSubmit={submit}>
      <ContactFields name={name} phones={phones} onName={setName} onPhones={setPhones} />
      <p>Контакт будет создан в доступной группе по умолчанию.</p>
      {uncertain ? (
        <State
          kind="uncertain"
          message="Результат создания неизвестен. Повтор заблокирован, чтобы не создать ещё один контакт."
        />
      ) : error ? (
        <State kind="error" message={contactErrorMessage(error)} />
      ) : null}
      <Button type="submit" busy={pending} disabled={uncertain}>
        Создать
      </Button>
    </form>
  );
}
