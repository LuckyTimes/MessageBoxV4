import { useState, type SubmitEvent } from 'react';
import {
  MessageBoxCreateMembershipRequest,
  MessageBoxUpdateMembershipRequest,
} from '@app/contracts';
import { Button, Field } from '#shared/ui';
import type { AdminCommand, AdminMember, AdminOverview, TenantAdminModel } from '../model/types';
import styles from './View.module.css';

interface MembershipFormProps {
  readonly member: AdminMember | null;
  readonly groups: AdminOverview['groups'];
  readonly disabled: boolean;
  readonly accounts: TenantAdminModel['accounts'];
  readonly onSubmit: (command: AdminCommand) => void;
}
function IdentityFields({ member }: { member: AdminMember | null }): React.JSX.Element {
  return (
    <>
      {!member && (
        <Field label="Email">
          {(props) => <input {...props} name="email" type="email" required autoComplete="off" />}
        </Field>
      )}
      <Field label="Имя">
        {(props) => <input {...props} name="name" defaultValue={member?.name ?? ''} required />}
      </Field>
      <Field label="Роль">
        {(props) => (
          <select {...props} name="role" defaultValue={member?.role ?? 'manager'}>
            <option value="manager" disabled={member?.hasOwnerGrant}>
              Менеджер
            </option>
            <option value="supervisor" disabled={member?.hasOwnerGrant}>
              Супервизор
            </option>
            <option value="tenant_admin">Администратор кабинета</option>
          </select>
        )}
      </Field>
      <Field
        label={member ? 'Новый пароль (необязательно)' : 'Временный пароль'}
        help="Не менее 12 символов. Пароль очищается при отправке."
      >
        {(props) => (
          <input
            {...props}
            name="password"
            type="password"
            minLength={12}
            required={!member}
            autoComplete="new-password"
          />
        )}
      </Field>
    </>
  );
}
function CreationAccess({
  groups,
  accounts,
}: Pick<MembershipFormProps, 'groups' | 'accounts'>): React.JSX.Element {
  return (
    <>
      <fieldset>
        <legend>Начальные группы</legend>
        {groups.length === 0 && <p>В кабинете пока нет групп.</p>}
        {groups.map((group) => (
          <label key={group.id}>
            <input type="checkbox" name="groupIds" value={group.id} /> {group.name}
          </label>
        ))}
      </fieldset>
      <Field label="Начальная политика отправки">
        {(props) => (
          <select {...props} name="policy" defaultValue="inherit">
            <option value="inherit">Наследовать</option>
            <option value="selected">Выбранные каналы (пустой выбор запрещает отправку)</option>
          </select>
        )}
      </Field>
      <fieldset>
        <legend>Каналы кабинета</legend>
        {accounts
          .filter((account) => !account.archived)
          .map((account) => (
            <label key={account.id}>
              <input type="checkbox" name="accountIds" value={account.id} />
              {account.name}
            </label>
          ))}
        <p>Допустимость выбранных каналов проверяет сервер.</p>
      </fieldset>
    </>
  );
}
function membershipCommand(data: FormData, member: AdminMember | null): AdminCommand | null {
  const password = data.get('password');
  if (typeof password !== 'string' || (password !== '' && password.length < 12)) return null;
  if (member) {
    const parsed = MessageBoxUpdateMembershipRequest.safeParse({
      expectedConfigVersion: member.configVersion,
      name: data.get('name'),
      role: data.get('role'),
      enabled: data.get('enabled') === 'on',
      ...(password ? { password } : {}),
    });
    return parsed.success ? { kind: 'update-member', userId: member.id, input: parsed.data } : null;
  }
  const mode = data.get('policy');
  const parsed = MessageBoxCreateMembershipRequest.safeParse({
    email: data.get('email'),
    name: data.get('name'),
    role: data.get('role'),
    password,
    groupIds: data.getAll('groupIds'),
    policy: mode === 'selected' ? { mode, accountIds: data.getAll('accountIds') } : { mode },
  });
  return parsed.success ? { kind: 'create-member', input: parsed.data } : null;
}
function useMembershipSubmit({ member, disabled, onSubmit }: MembershipFormProps) {
  const [invalid, setInvalid] = useState(false);
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (disabled) return;
    const form = event.currentTarget;
    const command = membershipCommand(new FormData(form), member);
    if (!command) {
      setInvalid(true);
      return;
    }
    if (
      member?.enabled &&
      command.kind === 'update-member' &&
      command.input.enabled === false &&
      !window.confirm('Заблокировать доступ сотрудника? Активные сессии будут отозваны.')
    )
      return;
    const password = form.elements.namedItem('password');
    if (password instanceof HTMLInputElement) password.value = '';
    setInvalid(false);
    onSubmit(command);
  };
  return { invalid, submit };
}
export function MembershipForm(props: MembershipFormProps): React.JSX.Element {
  const { member, groups, accounts, disabled } = props;
  const { invalid, submit } = useMembershipSubmit(props);
  return (
    <form
      className={styles['form']}
      onSubmit={submit}
      aria-label={member ? 'Изменить сотрудника' : 'Создать сотрудника'}
    >
      <fieldset disabled={disabled}>
        <legend>{member ? 'Изменить доступ' : 'Дополнительный доступ'}</legend>
        {member && (
          <p>
            Email: {member.email}. Владелец: {member.hasOwnerGrant ? 'да' : 'нет'}.
          </p>
        )}
        <IdentityFields member={member} />
        {member ? (
          <label>
            <input type="checkbox" name="enabled" defaultChecked={member.enabled} /> Доступ включён
          </label>
        ) : (
          <CreationAccess groups={groups} accounts={accounts} />
        )}
        {invalid && <p role="alert">Проверьте поля и пароль длиной не менее 12 символов.</p>}
        <Button type="submit" disabled={disabled}>
          Сохранить сотрудника
        </Button>
      </fieldset>
    </form>
  );
}
