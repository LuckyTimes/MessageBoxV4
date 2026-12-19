import { AccessForm } from './AccessForm';
import { AccountGroupsForm } from './AccountGroupsForm';
import { useState } from 'react';
import { Button, State } from '#shared/ui';
import { useTenantAdmin } from '../model/use-state';
import { adminReadFailure } from '../model/mutation-outcome';
import type { AdminMember, TenantAdminModel, TenantAdminProps } from '../model/types';
import { MembershipForm } from './MembershipForm';
import { GroupForm } from './GroupForm';
import styles from './View.module.css';

type Model = TenantAdminModel;
function Outcome({ model }: { model: Model }): React.JSX.Element | null {
  const { snapshot } = model;
  if (snapshot.pending) return <State kind="loading" message="Сохраняем изменение…" />;
  if (!snapshot.outcome) return null;
  if (snapshot.outcome.kind === 'success') return <p role="status">{snapshot.outcome.message}</p>;
  return (
    <State
      kind={snapshot.outcome.kind === 'uncertain' ? 'uncertain' : 'error'}
      message={snapshot.outcome.message}
    />
  );
}
function StoredAccess({ member }: { member: AdminMember }): React.JSX.Element {
  return (
    <div className={styles['details']}>
      <p>
        Политика отправки:{' '}
        {member.policy.mode === 'inherit'
          ? 'наследовать'
          : member.policy.accountIds.length === 0
            ? 'запрещена (пустой выбор)'
            : 'сохранённый выбор каналов'}
      </p>
    </div>
  );
}
function MemberRows({
  model,
  onSelect,
}: {
  model: Model;
  onSelect: (id: string) => void;
}): React.JSX.Element {
  return (
    <>
      {model.members.length === 0 && (
        <State kind="empty" message="Сотрудников на этой странице нет." />
      )}
      <ul className={styles['list']}>
        {model.members.map((member) => (
          <li key={member.id}>
            <Button
              variant="quiet"
              disabled={model.blocked}
              onClick={() => {
                onSelect(member.id);
              }}
            >
              {member.name}
            </Button>
            <span>
              {member.role}, {member.enabled ? 'включён' : 'заблокирован'}
              {member.hasOwnerGrant ? ', владелец' : ''}
            </span>
          </li>
        ))}
      </ul>
      {model.overview.hasNextPage && (
        <Button
          disabled={model.overview.isFetching}
          onClick={() => {
            void model.overview.fetchNextPage({ cancelRefetch: false });
          }}
        >
          Ещё сотрудники
        </Button>
      )}
    </>
  );
}
function MemberEditor({
  member,
  model,
  session,
}: {
  member: AdminMember | null;
  model: Model;
  session: TenantAdminProps['session'];
}): React.JSX.Element {
  if (
    member &&
    session.principal.authKind === 'full_iframe' &&
    member.id === session.principal.userId
  )
    return <p>Изменить собственную учётную запись можно только при локальном входе.</p>;
  if (member?.hasOwnerGrant && !session.principal.hasOwnerGrant)
    return <p>Изменять доступ владельца может только действующий владелец.</p>;
  const identity = member ? member.id + ':' + member.configVersion : 'new';
  return (
    <MembershipForm
      key={identity + ':' + String(model.snapshot.formRevision)}
      member={member}
      groups={model.groups}
      accounts={model.accounts}
      disabled={model.blocked}
      onSubmit={model.submit}
    />
  );
}
function Members({
  model,
  session,
}: {
  model: Model;
  session: TenantAdminProps['session'];
}): React.JSX.Element {
  const [selection, setSelection] = useState<string | null>(null);
  const selected = model.members.find((member) => member.id === selection) ?? null;
  return (
    <section aria-label="Сотрудники">
      <h3>Сотрудники</h3>
      <Button
        variant="secondary"
        disabled={model.blocked}
        onClick={() => {
          setSelection(null);
        }}
      >
        Новый сотрудник
      </Button>
      <MemberRows model={model} onSelect={setSelection} />
      {selected && <StoredAccess member={selected} />}
      <MemberEditor member={selected} model={model} session={session} />
      {selected && (!selected.hasOwnerGrant || session.principal.hasOwnerGrant) && (
        <AccessForm
          key={
            selected.id +
            ':' +
            selected.configVersion +
            ':' +
            String(selected.accessConfigVersion) +
            ':' +
            String(model.snapshot.formRevision)
          }
          member={selected}
          model={model}
        />
      )}
    </section>
  );
}
function Groups({ model }: { model: Model }): React.JSX.Element {
  const [selection, setSelection] = useState<string | null>(null);
  const group = model.groups.find((item) => item.id === selection) ?? null;
  return (
    <section aria-label="Группы">
      <h3>Группы</h3>
      <Button
        variant="secondary"
        disabled={model.blocked}
        onClick={() => {
          setSelection(null);
        }}
      >
        Новая группа
      </Button>
      <ul className={styles['list']}>
        {model.groups.map((item) => (
          <li key={item.id}>
            <Button
              variant="quiet"
              disabled={model.blocked}
              onClick={() => {
                setSelection(item.id);
              }}
            >
              {item.name}
            </Button>
          </li>
        ))}
      </ul>
      <GroupForm
        key={
          (group?.id ?? 'new') +
          ':' +
          String(group?.configVersion ?? '') +
          ':' +
          String(model.snapshot.formRevision)
        }
        group={group}
        disabled={model.blocked}
        onSubmit={model.submit}
      />
    </section>
  );
}
function Audit({ model }: { model: Model }): React.JSX.Element {
  return (
    <section aria-label="Безопасный журнал">
      <h3>Журнал административных событий</h3>
      {model.audit.isPending && <State kind="loading" message="Загружаем журнал…" />}
      {model.audit.error && (
        <State kind="error" message="Журнал недоступен. Обновите данные вручную." />
      )}
      {!model.audit.isPending && !model.audit.error && model.events.length === 0 && (
        <State kind="empty" message="Административных событий пока нет." />
      )}
      {!model.audit.error && (
        <ul className={styles['list']}>
          {model.events.map((event) => (
            <li key={event.id}>
              {event.occurredAt}: {event.action}, {event.outcome}, {event.reason}
            </li>
          ))}
        </ul>
      )}
      {model.audit.hasNextPage && (
        <Button
          disabled={model.audit.isFetching}
          onClick={() => {
            void model.audit.fetchNextPage({ cancelRefetch: false });
          }}
        >
          Ещё события
        </Button>
      )}
    </section>
  );
}
function AdminScreen(props: TenantAdminProps): React.JSX.Element {
  const model = useTenantAdmin(props);
  if (model.snapshot.closed) return <State kind="error" message="Доступ закрыт. Данные скрыты." />;
  if (!model.snapshot.active || model.overview.isPending)
    return <State kind="loading" message="Загружаем управление кабинетом…" />;
  return (
    <section className={styles['panel']} aria-label="Управление кабинетом">
      <h2>Управление своим кабинетом</h2>
      <p>Организация: {props.session.principal.tenantId}</p>
      <Outcome model={model} />
      <RecoveryAndCatalog model={model} />
      <Button
        variant="secondary"
        disabled={model.snapshot.pending || model.overview.isFetching}
        onClick={model.refresh}
      >
        Обновить данные
      </Button>
      {model.overview.error ? (
        <State kind="error" message={adminReadFailure(model.overview.error)} />
      ) : (
        <div className={styles['columns']}>
          <Members model={model} session={props.session} />
          <Groups model={model} />
          <AccountGroupsForm model={model} />
        </div>
      )}
      <Audit model={model} />
    </section>
  );
}
export function View(props: TenantAdminProps): React.JSX.Element {
  if (props.scope.signal.aborted || props.session.principal.role !== 'tenant_admin')
    return <State kind="error" message="Управление кабинетом недоступно для этой сессии." />;
  return <AdminScreen key={props.scope.identity} {...props} />;
}

function RecoveryAndCatalog({ model }: { model: Model }): React.JSX.Element {
  return (
    <>
      {' '}
      {model.snapshot.outcome?.kind === 'uncertain' && (
        <section aria-label="Сверка изменения">
          <p>Обновите данные и проверьте сохранённое состояние. Прежний запрос не повторяется.</p>
          <Button
            disabled={
              !model.snapshot.reconciled || model.overview.isFetching || model.catalog.isFetching
            }
            onClick={model.acknowledge}
          >
            Данные проверены, продолжить
          </Button>
        </section>
      )}
      {model.catalog.error && (
        <State kind="error" message="Каталог каналов недоступен. Обновите данные." />
      )}
      {model.catalog.hasNextPage && (
        <Button
          disabled={model.catalog.isFetching}
          onClick={() => {
            void model.catalog.fetchNextPage({ cancelRefetch: false });
          }}
        >
          Ещё каналы кабинета
        </Button>
      )}
    </>
  );
}
