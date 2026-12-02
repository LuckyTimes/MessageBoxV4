import { useState, type SubmitEvent } from 'react';
import {
  MessageBoxUpdateUserGroupsRequest,
  MessageBoxUpdateUserSendPolicyRequest,
} from '@app/contracts';
import { Button, Field } from '#shared/ui';
import type { AdminMember, TenantAdminModel } from '../model/types';
import styles from './View.module.css';
interface Props {
  readonly member: AdminMember;
  readonly model: TenantAdminModel;
}
function groupsCommand(member: AdminMember, data: FormData) {
  return MessageBoxUpdateUserGroupsRequest.safeParse({
    expectedIdentityConfigVersion: member.configVersion,
    expectedAccessConfigVersion: member.accessConfigVersion,
    groupIds: data.getAll('groupIds'),
  });
}
function policyCommand(member: AdminMember, data: FormData) {
  const mode = data.get('policy');
  return MessageBoxUpdateUserSendPolicyRequest.safeParse({
    expectedIdentityConfigVersion: member.configVersion,
    expectedAccessConfigVersion: member.accessConfigVersion,
    policy: mode === 'selected' ? { mode, accountIds: data.getAll('accountIds') } : { mode },
  });
}
export function AccessForm({ member, model }: Props): React.JSX.Element {
  const { error, submit } = useAccessSubmit({ member, model });
  return (
    <section aria-label="Настройки доступа сотрудника">
      <UserGroups member={member} model={model} submit={submit} />
      <UserPolicy member={member} model={model} submit={submit} />
      {error && <p role="alert">{error}</p>}
    </section>
  );
}

function useAccessSubmit({ member, model }: Props) {
  const [error, setError] = useState('');
  const submit = (event: SubmitEvent<HTMLFormElement>, kind: 'user-groups' | 'user-policy') => {
    event.preventDefault();
    if (model.blocked || (kind === 'user-policy' && model.catalog.hasNextPage)) return;
    const data = new FormData(event.currentTarget);
    if (kind === 'user-groups') {
      const parsed = groupsCommand(member, data);
      if (parsed.success) model.submit({ kind, userId: member.id, input: parsed.data });
      else setError('Проверьте группы.');
    } else {
      const parsed = policyCommand(member, data);
      if (parsed.success) model.submit({ kind, userId: member.id, input: parsed.data });
      else setError('Проверьте политику.');
    }
  };
  return { error, submit };
}

type FormProps = Props & {
  submit: (event: SubmitEvent<HTMLFormElement>, kind: 'user-groups' | 'user-policy') => void;
};
function UserGroups({ member, model, submit }: FormProps): React.JSX.Element {
  return (
    <form
      className={styles['form']}
      aria-label="Группы сотрудника"
      onSubmit={(event) => {
        submit(event, 'user-groups');
      }}
    >
      <fieldset disabled={model.blocked}>
        <legend>Группы сотрудника</legend>
        {model.groups.map((group) => (
          <label key={group.id}>
            <input
              type="checkbox"
              name="groupIds"
              value={group.id}
              defaultChecked={member.groupIds.includes(group.id)}
            />
            {group.name}
          </label>
        ))}
        <Button type="submit">Сохранить группы сотрудника</Button>
      </fieldset>
    </form>
  );
}
function UserPolicy({ member, model, submit }: FormProps): React.JSX.Element {
  return (
    <form
      className={styles['form']}
      aria-label="Политика сотрудника"
      onSubmit={(event) => {
        submit(event, 'user-policy');
      }}
    >
      {model.catalog.hasNextPage && <p>Загрузите оставшиеся каналы перед изменением политики.</p>}
      <fieldset disabled={model.blocked || model.catalog.hasNextPage}>
        <legend>Политика отправки сотрудника</legend>
        <Field label="Политика отправки">
          {(props) => (
            <select {...props} name="policy" defaultValue={member.policy.mode}>
              <option value="inherit">Наследовать</option>
              <option value="selected">Выбранные каналы (пустой выбор запрещает отправку)</option>
            </select>
          )}
        </Field>
        <PolicyAccounts member={member} model={model} />
        <p>
          Каналы кабинета. Допустимость выбора проверяет сервер; выбор не подтверждает возможность
          отправки.
        </p>
        <Button type="submit">Сохранить политику сотрудника</Button>
      </fieldset>
    </form>
  );
}
function PolicyAccounts({ member, model }: Props): React.JSX.Element {
  const missing =
    member.policy.mode === 'selected'
      ? member.policy.accountIds.filter(
          (id) => !model.accounts.some((account) => account.id === id),
        )
      : [];
  return (
    <>
      {' '}
      {model.accounts.map((account) => (
        <label key={account.id}>
          <input
            type="checkbox"
            name="accountIds"
            value={account.id}
            defaultChecked={
              member.policy.mode === 'selected' && member.policy.accountIds.includes(account.id)
            }
          />
          {account.name}
          {account.archived ? ' (архив)' : ''}
        </label>
      ))}
      {missing.map((id) => (
        <label key={id}>
          <input type="checkbox" name="accountIds" value={id} defaultChecked />
          Сохранённый недоступный канал
        </label>
      ))}
    </>
  );
}
