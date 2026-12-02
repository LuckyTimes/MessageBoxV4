import { useState, type SubmitEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { MessageBoxUpdateAccountGroupsRequest } from '@app/contracts';
import { Button, Field, State } from '#shared/ui';
import { readAccountGroups } from '../api/access-requests';
import type { TenantAdminModel } from '../model/types';
import styles from './View.module.css';
export function AccountGroupsForm({
  model,
}: {
  readonly model: TenantAdminModel;
}): React.JSX.Element {
  const { id, setId, query, submit } = useAccountGroups(model);
  return (
    <section aria-label="Группы каналов">
      <h3>Группы каналов</h3>
      <Field label="Канал кабинета">
        {(props) => (
          <select
            {...props}
            value={id}
            disabled={model.blocked}
            onChange={(event) => {
              setId(event.currentTarget.value);
            }}
          >
            <option value="">Выберите канал</option>
            {model.accounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.name}
              </option>
            ))}
          </select>
        )}
      </Field>
      {id && query.isPending && <State kind="loading" message="Загружаем назначения канала…" />}
      {query.error && <State kind="error" message="Назначения недоступны. Обновите данные." />}
      {query.data && !query.error && (
        <Assignments model={model} id={id} query={query} submit={submit} />
      )}
    </section>
  );
}

function useAccountGroups(model: TenantAdminModel) {
  const [id, setId] = useState('');
  const query = useQuery({
    queryKey: [...model.queryKey, 'account-groups', id],
    enabled: !!id && model.snapshot.active,
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    queryFn: async ({ signal }) => {
      const result = await readAccountGroups(model.access(), id, signal);
      model.access();
      return result;
    },
  });
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!query.data || model.blocked || query.isFetching) return;
    const parsed = MessageBoxUpdateAccountGroupsRequest.safeParse({
      expectedAccessConfigVersion: query.data.accessConfigVersion,
      groupIds: new FormData(event.currentTarget).getAll('groupIds'),
    });
    if (parsed.success) model.submit({ kind: 'account-groups', accountId: id, input: parsed.data });
  };
  return { id, setId, query, submit };
}

function Assignments({
  model,
  id,
  query,
  submit,
}: { model: TenantAdminModel } & Pick<
  ReturnType<typeof useAccountGroups>,
  'id' | 'query' | 'submit'
>): React.JSX.Element | null {
  if (!query.data) return null;
  return (
    <form
      className={styles['form']}
      aria-label="Назначения канала"
      key={
        id +
        ':' +
        String(query.data.accessConfigVersion) +
        ':' +
        String(model.snapshot.formRevision)
      }
      onSubmit={submit}
    >
      <fieldset disabled={model.blocked || query.isFetching}>
        <legend>Назначения канала</legend>
        {model.groups.map((group) => (
          <label key={group.id}>
            <input
              type="checkbox"
              name="groupIds"
              value={group.id}
              defaultChecked={query.data.groupIds.includes(group.id)}
            />
            {group.name}
          </label>
        ))}
        <Button type="submit">Сохранить группы канала</Button>
      </fieldset>
    </form>
  );
}
