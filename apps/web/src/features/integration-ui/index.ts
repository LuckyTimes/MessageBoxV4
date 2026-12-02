import { createElement as h, useId, useState } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { MessageBoxLocalSessionResponse } from '@app/contracts';
import type { MessageBoxIntegrationResponse } from '@app/contracts';
import { HttpFailure } from '#shared/api';
import { Button, State } from '#shared/ui';
import type { IntegrationAccess, IntegrationCommand } from './api/requests';
import { useIntegrationState } from './model/use-state';
import type { IntegrationModel } from './model/use-state';
import { View } from './ui/View';
import type { MappingRow } from './ui/View';
import styles from './ui/View.module.css';

export type { IntegrationAccess } from './api/requests';
export type IntegrationViewProps = Readonly<{
  access: IntegrationAccess | null;
  onAccessLost: () => void;
}>;

const closed = 'Доступ к настройкам интеграций закрыт.';

export function IntegrationView({ access, onAccessLost }: IntegrationViewProps): ReactElement {
  const signal = access?.scope.signal;
  const csrf = access?.session.csrfToken;
  const [partition, setPartition] = useState({ signal, csrf, epoch: 0 });
  const changed = signal !== partition.signal || csrf !== partition.csrf;
  const epoch = partition.epoch + Number(changed);
  if (changed) setPartition({ signal, csrf, epoch });

  const session = MessageBoxLocalSessionResponse.safeParse(access?.session);
  if (
    !access ||
    session.data?.state !== 'authenticated' ||
    session.data.principal.role !== 'tenant_admin'
  )
    return h(State, { kind: 'error', message: closed });
  const sessionKey = [
    access.scope.identity,
    access.session.principal,
    access.session.expiresAt,
    epoch,
  ];
  return h(IntegrationPanel, { key: JSON.stringify(sessionKey), access, onAccessLost });
}

function action(label: string, onClick: () => void, disabled: boolean): ReactElement {
  return h(Button, { key: label, variant: 'secondary', onClick, disabled }, label);
}

type PageControl = Pick<IntegrationModel['list'], 'hasNextPage' | 'isFetching'> & {
  fetchNextPage: () => Promise<unknown>;
};
function more(label: string, page: PageControl, blocked: boolean): ReactNode {
  const load = (): void => {
    void page.fetchNextPage();
  };
  return page.hasNextPage && action(label, load, blocked || page.isFetching);
}

function Catalog({ model }: { model: IntegrationModel }): ReactNode {
  const { list, selected, select, blocked, refresh } = model;
  if (list.isPending) return h(State, { kind: 'loading', message: 'Загружаем интеграции.' });
  if (list.isError)
    return h(State, {
      kind: 'error',
      message: 'Не удалось загрузить интеграции.',
      retry: blocked ? undefined : refresh,
    });
  const items = list.data.pages.flatMap((page) => page.items);
  if (!items.length) return h(State, { kind: 'empty', message: 'Интеграций пока нет.' });
  const rows = items.map(({ id, config, enabled }) => {
    const open = (): void => {
      select(id);
    };
    const text = config.name + (enabled ? ' · включена' : ' · отключена');
    const props = {
      variant: 'secondary' as const,
      'aria-pressed': selected === id,
      disabled: blocked,
      onClick: open,
    };
    return h('li', { key: id }, h(Button, props, text));
  });
  return [
    h('ul', { key: 'list', className: styles['list'], 'aria-label': 'Список интеграций' }, rows),
    more('Ещё интеграции', list, blocked),
  ];
}

const commandLabel = {
  create: 'Создание интеграции',
  update: 'Изменение настроек',
  rotate: 'Ротация секрета',
  delete: 'Удаление интеграции',
  'put-mapping': 'Сохранение сопоставления',
  'delete-mapping': 'Удаление сопоставления',
};

function Review({ model }: { model: IntegrationModel }): ReactNode {
  const { review, pending } = model;
  if (!review) return pending && h(State, { kind: 'loading', message: 'Отправляем изменение.' });
  const conflict = review.kind === 'conflict';
  const label = commandLabel[review.command.kind];
  const message =
    label + (conflict ? ' отклонено из-за конфликта состояния.' : ': исход команды неизвестен.');
  const revision =
    review.observed === null
      ? 'Текущая запись недоступна.'
      : `Текущая ревизия по данным сервера: ${review.observed ?? '—'}.`;
  const summary = conflict
    ? revision
    : revision + ' Чтение не подтверждает исход команды или выдачу секрета.';
  return h(
    'section',
    { 'aria-label': 'Результат команды' },
    h(State, { kind: conflict ? 'error' : 'uncertain', message }),
    review.observed !== undefined && h('p', null, summary),
    h(ReviewAction, { model }),
  );
}

function ReviewAction({ model }: { model: IntegrationModel }): ReactNode {
  if (model.pending) return h(State, { kind: 'loading', message: 'Проверяем текущее состояние.' });
  if (model.review?.observed === undefined)
    return action('Проверить состояние', model.recheck, false);
  return (
    !model.review.acknowledged &&
    action('Продолжить с текущим состоянием', model.acknowledge, false)
  );
}

const prompts = {
  rotate: 'Ротировать секрет? Прежний секрет, запуски и сеансы потеряют доступ.',
  delete: 'Удалить интеграцию? Прежние запуски и сеансы потеряют доступ.',
  'delete-mapping': 'Удалить сопоставление? Внешний идентификатор потеряет доступ.',
  'put-mapping': 'Изменить доступ по сопоставлению? Прежние запуски и сеансы потеряют доступ.',
} as const;

function confirm(
  model: IntegrationModel,
  command: Exclude<IntegrationCommand, { kind: 'create' | 'update' }>,
): void {
  if (window.confirm(prompts[command.kind])) model.submit(command);
}

function DirectoryStatus({ model }: { model: IntegrationModel }): ReactNode {
  const { users, mappings, blocked, refresh } = model;
  const retry = blocked ? undefined : refresh;
  if (mappings.isError) {
    const message =
      mappings.error instanceof HttpFailure && mappings.error.status === 409
        ? 'Сопоставления изменились. Обновите интеграцию.'
        : 'Не удалось прочитать сопоставления.';
    return h(State, { kind: 'error', message, retry });
  }
  if (users.isError)
    return h(State, {
      kind: 'error',
      message: 'Выбор сотрудника закрыт: список недоступен.',
      retry,
    });
  if (mappings.isPending || users.isPending)
    return h(State, { kind: 'loading', message: 'Загружаем сопоставления и сотрудников.' });
  return [more('Ещё сопоставления', mappings, blocked), more('Ещё сотрудники', users, blocked)];
}

function mappingFacts({ users, mappings, blocked }: IntegrationModel) {
  const ready = mappings.isSuccess && users.isSuccess;
  const rows = mappings.data?.pages.flatMap((page) => page.items) ?? [];
  const members = users.isSuccess ? users.data.pages.flatMap((page) => page.items) : [];
  return { rows, members, ready, blocked: blocked || mappings.isFetching || users.isFetching };
}

function Mappings({
  model,
  integration,
}: {
  model: IntegrationModel;
  integration: MessageBoxIntegrationResponse;
}): ReactNode {
  const [editor, setEditor] = useState<MappingRow | null | undefined>(undefined);
  const { rows, members, ready, blocked } = mappingFacts(model);
  const rowProps = {
    integration,
    rows,
    users: members,
    blocked,
    edit: setEditor,
    confirm: (command: Parameters<typeof confirm>[1]) => {
      confirm(model, command);
    },
  };
  const formProps = {
    integration,
    users: members,
    blocked,
    submit: model.submit,
    close: () => {
      setEditor(undefined);
    },
  };
  const editorView =
    editor === undefined
      ? action(
          'Добавить сопоставление',
          () => {
            setEditor(null);
          },
          blocked || members.length === 0,
        )
      : h(View, { mode: 'mapping', mapping: editor, key: editor?.id ?? 'new', ...formProps });
  return h(
    'section',
    { className: styles['section'], 'aria-label': 'Сопоставления' },
    h('h3', null, 'Сопоставления пользователей'),
    h(DirectoryStatus, { model }),
    model.mappings.isSuccess && h(View, { mode: 'rows', ...rowProps }),
    ready && editorView,
  );
}

function Details({
  model,
  integration,
}: {
  model: IntegrationModel;
  integration: MessageBoxIntegrationResponse;
}): ReactNode {
  const { id, revision } = integration;
  const input = { expectedRevision: revision };
  const status = integration.enabled ? 'Включена' : 'Отключена';
  return h(
    'div',
    { className: styles['section'] },
    h('h2', null, integration.config.name),
    h('p', null, `${status} · ревизия ${revision}`),
    h(View, { mode: 'settings', integration, blocked: model.blocked, submit: model.submit }),
    h('div', { className: styles['actions'] }, [
      action(
        'Ротировать секрет',
        () => {
          confirm(model, { kind: 'rotate', id, input });
        },
        model.blocked,
      ),
      action(
        'Удалить интеграцию',
        () => {
          confirm(model, { kind: 'delete', id, input });
        },
        model.blocked,
      ),
    ]),
    h(Mappings, { model, integration }),
  );
}

function WorkingArea({ model }: { model: IntegrationModel }): ReactNode {
  if (!model.selected)
    return (
      model.list.isSuccess &&
      h(View, {
        key: model.generation,
        mode: 'settings',
        blocked: model.blocked,
        submit: model.submit,
      })
    );
  if (model.detail.isError)
    return h(State, {
      kind: 'error',
      message: 'Не удалось прочитать интеграцию.',
      retry: model.blocked ? undefined : model.refresh,
    });
  const integration = model.detail.data;
  if (!integration) return h(State, { kind: 'loading', message: 'Загружаем интеграцию.' });
  return h(Details, {
    key: JSON.stringify([model.generation, integration.id, integration.revision]),
    model,
    integration,
  });
}

function IntegrationPanel({
  access,
  onAccessLost,
}: {
  access: IntegrationAccess;
  onAccessLost: () => void;
}): ReactElement {
  const model = useIntegrationState(access, onAccessLost);
  const title = useId();
  if (!model.available) return h(State, { kind: 'error', message: closed });
  const create = (): void => {
    model.select(null);
  };
  const close = (): void => {
    model.closeSecret();
    requestAnimationFrame(() => {
      document.getElementById(title)?.focus();
    });
  };
  const top = [
    action('Новая интеграция', create, model.blocked),
    action('Обновить', model.refresh, model.blocked || model.list.isFetching),
  ];
  return h(
    'section',
    { className: styles['view'], 'aria-labelledby': title },
    h('h1', { id: title, tabIndex: -1 }, 'Интеграции организации'),
    h('div', { className: styles['actions'] }, top),
    model.outcome && h('p', { role: 'status' }, model.outcome),
    h(Review, { model }),
    h(Catalog, { model }),
    h(WorkingArea, { model }),
    model.secret && h(View, { mode: 'secret', value: model.secret, close }),
  );
}
