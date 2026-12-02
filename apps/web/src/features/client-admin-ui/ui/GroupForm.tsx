import { useState, type SubmitEvent } from 'react';
import { MessageBoxCreateGroupRequest, MessageBoxRenameGroupRequest } from '@app/contracts';
import { Button, Field } from '#shared/ui';
import type { AdminCommand, AdminOverview } from '../model/types';
import styles from './View.module.css';

interface GroupFormProps {
  readonly group: AdminOverview['groups'][number] | null;
  readonly disabled: boolean;
  readonly onSubmit: (command: AdminCommand) => void;
}
function useGroupSubmit({ group, disabled, onSubmit }: GroupFormProps) {
  const [invalid, setInvalid] = useState(false);
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (disabled) return;
    const name = new FormData(event.currentTarget).get('name');
    if (group) {
      const parsed = MessageBoxRenameGroupRequest.safeParse({
        name,
        expectedVersion: group.configVersion,
      });
      setInvalid(!parsed.success);
      if (parsed.success) onSubmit({ kind: 'rename-group', groupId: group.id, input: parsed.data });
    } else {
      const parsed = MessageBoxCreateGroupRequest.safeParse({ name });
      setInvalid(!parsed.success);
      if (parsed.success) onSubmit({ kind: 'create-group', input: parsed.data });
    }
  };
  return { invalid, submit };
}
export function GroupForm(props: GroupFormProps): React.JSX.Element {
  const { group, disabled } = props;
  const { invalid, submit } = useGroupSubmit(props);
  return (
    <form
      className={styles['form']}
      onSubmit={submit}
      aria-label={group ? 'Переименовать группу' : 'Создать группу'}
    >
      <fieldset disabled={disabled}>
        <legend>{group ? 'Название группы' : 'Новая группа'}</legend>
        <Field label="Название группы">
          {(props) => <input {...props} name="name" defaultValue={group?.name ?? ''} required />}
        </Field>
        {invalid && <p role="alert">Укажите непустое название группы.</p>}
        <Button type="submit" disabled={disabled}>
          Сохранить группу
        </Button>
      </fieldset>
      {group && (
        <Button
          variant="secondary"
          disabled={disabled}
          onClick={() => {
            if (
              window.confirm(
                'Удалить группу? Сервер разрешит удаление только при отсутствии назначений и истории.',
              )
            )
              props.onSubmit({
                kind: 'delete-group',
                groupId: group.id,
                input: { expectedVersion: group.configVersion },
              });
          }}
        >
          Удалить группу
        </Button>
      )}
    </form>
  );
}
