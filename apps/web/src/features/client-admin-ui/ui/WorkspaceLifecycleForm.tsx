import { useState, type SubmitEvent } from 'react';
import { MessageBoxUuid, type MessageBoxWorkspaceLifecycleResponse } from '@app/contracts';
import { Button, Field } from '#shared/ui';
import styles from './View.module.css';
export function WorkspaceLifecycleForm({
  pending,
  workspace,
  onInspect,
  onChange,
}: {
  readonly pending: boolean;
  readonly workspace: MessageBoxWorkspaceLifecycleResponse | null;
  readonly onInspect: (id: string) => void;
  readonly onChange: (state: 'active' | 'suspended') => void;
}): React.JSX.Element {
  const [error, setError] = useState('');
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const id = MessageBoxUuid.safeParse(new FormData(event.currentTarget).get('workspaceId'));
    if (!id.success) {
      setError('Введите корректный ID кабинета.');
      return;
    }
    setError('');
    onInspect(id.data);
  };
  return (
    <section aria-label="Жизненный цикл кабинета">
      <form className={styles['form']} onSubmit={submit}>
        <fieldset disabled={pending}>
          <legend>Проверить известный кабинет</legend>
          <Field label="ID кабинета">
            {(props) => <input {...props} name="workspaceId" required />}
          </Field>
          <Button type="submit">Проверить состояние</Button>
        </fieldset>
        {error && <p role="alert">{error}</p>}
      </form>
      {workspace && <LifecycleChange pending={pending} workspace={workspace} onChange={onChange} />}
      <p>Удаление кабинета недоступно по действующей политике хранения.</p>
    </section>
  );
}

function LifecycleChange({
  pending,
  workspace,
  onChange,
}: {
  pending: boolean;
  workspace: MessageBoxWorkspaceLifecycleResponse;
  onChange: (state: 'active' | 'suspended') => void;
}): React.JSX.Element {
  return (
    <form
      className={styles['form']}
      key={workspace.id + ':' + String(workspace.lifecycleRevision)}
      onSubmit={(event) => {
        event.preventDefault();
        onChange(workspace.state === 'suspended' ? 'active' : 'suspended');
      }}
    >
      <fieldset disabled={pending || workspace.state === 'provisioning'}>
        <legend>Изменить состояние</legend>
        <p>
          {workspace.displayName ?? workspace.id}:{' '}
          {workspace.state === 'active'
            ? 'Активен'
            : workspace.state === 'suspended'
              ? 'Приостановлен'
              : 'Создаётся'}
        </p>
        <p>Версия: {workspace.lifecycleRevision}</p>
        <label>
          <input type="checkbox" required /> Подтверждаю изменение состояния этого кабинета
        </label>
        <Button type="submit">
          {workspace.state === 'suspended' ? 'Включить кабинет' : 'Приостановить кабинет'}
        </Button>
      </fieldset>
    </form>
  );
}
