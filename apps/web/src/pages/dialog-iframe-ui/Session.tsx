import { useState, type ReactElement } from 'react';
import type { MessageBoxHistoryEntryWithCalls } from '@app/contracts';
import {
  historyLabel,
  DialogAttachment,
  useDialogSession,
  useVisibleRead,
} from '#features/dialog-iframe-ui';
import type { DialogActionsProps } from './Page';

type Model = ReturnType<typeof useDialogSession>;

function Group({
  projection,
  group,
  select,
}: {
  projection: DialogActionsProps['projection'];
  group: string | undefined;
  select: (id: string) => void;
}) {
  const { current } = projection.data;
  return (
    <label>
      Группа сессии
      <select
        value={group ?? ''}
        onChange={(event) => {
          select(event.currentTarget.value);
        }}
      >
        <option value="">Выберите группу</option>
        {current.claim_group_ids.map((id) => (
          <option key={id} value={id}>
            {projection.data.targets.find((t) => t.id === id)?.name ?? id}
          </option>
        ))}
      </select>
    </label>
  );
}

function SessionControls({
  model,
  projection,
}: {
  model: Model;
  projection: DialogActionsProps['projection'];
}) {
  const {
    data: { current, candidates },
  } = projection;
  const active = current.responsibility?.state === 'active';
  const choose = current.current_group_id === null;
  const [choice, select] = useState('');
  const group = current.claim_group_ids.find((id) => id === choice);
  const missing = choose && !group;
  const { archived } = model;
  return (
    <>
      {choose && <Group projection={projection} group={group} select={select} />}
      {!active && (
        <button
          type="button"
          disabled={missing}
          onClick={() => void model.change(archived ? 'resume' : 'start', group)}
        >
          {archived ? 'Вернуть из архива и начать сессию' : 'Начать сессию'}
        </button>
      )}
      {active && candidates.length === 0 && (
        <button
          type="button"
          disabled={missing}
          onClick={() => void model.change('takeover', group)}
        >
          Забрать сессию
        </button>
      )}
      {active && (
        <button type="button" onClick={() => void model.change('close')}>
          Завершить свою сессию
        </button>
      )}
    </>
  );
}

function DeletionControls({ model }: { model: Model }) {
  if (model.pending)
    return (
      <button type="button" onClick={() => void model.commit()}>
        Проверить результат по исходному ключу
      </button>
    );
  if (!model.confirmation)
    return (
      <>
        <button type="button" onClick={() => void model.preview('archive')}>
          Проверить архивацию
        </button>
        <button type="button" onClick={() => void model.preview('purge')}>
          Проверить удаление истории
        </button>
      </>
    );
  const { operation, preview } = model.confirmation;
  const archive = operation === 'archive';
  return (
    <section aria-label="Подтверждение действия">
      <p>
        {archive
          ? 'История останется в архиве.'
          : 'История диалога будет удалена без возможности восстановления.'}{' '}
        Контакт сохранится.
      </p>
      {preview.active_session_id && <p>Текущая сессия завершится.</p>}
      <p>Затронуто каналов {preview.channels.length}.</p>
      <button type="button" onClick={model.cancel}>
        Отмена
      </button>
      <button type="button" onClick={() => void model.commit()}>
        {archive ? 'Подтвердить архивацию' : 'Подтвердить удаление истории'}
      </button>
    </section>
  );
}

export function Session(props: DialogActionsProps): ReactElement {
  const model = useDialogSession(props);
  return (
    <fieldset disabled={model.busy} data-dialog-reply="">
      <legend>Рабочая сессия</legend>
      {!model.confirmation && !model.pending && (
        <>
          <button type="button" onClick={() => void model.check()}>
            Проверить сессию
          </button>
          <SessionControls projection={props.projection} model={model} />
        </>
      )}
      <DeletionControls model={model} />
      {model.status && <p role="status">{model.status}</p>}
    </fieldset>
  );
}

function ReadMessage(props: DialogActionsProps & { id: string }) {
  const { read, busy, status, mark } = useVisibleRead(props, props.id);
  const { current, candidates } = props.projection.data;
  if (current.responsibility?.state !== 'active' || !candidates.length) return null;
  return (
    <>
      {!read && (
        <button type="button" disabled={busy} onClick={(event) => void mark(event.currentTarget)}>
          Отметить прочитанным
        </button>
      )}
      {status && <span role="status">{status}</span>}
    </>
  );
}
export function HistoryItem({
  item,
  projection,
  session,
}: Pick<DialogActionsProps, 'projection' | 'session'> & {
  item: MessageBoxHistoryEntryWithCalls;
}): ReactElement {
  return (
    <li>
      <time dateTime={item.occurred_at}>{new Date(item.occurred_at).toLocaleString('ru-RU')}</time>{' '}
      <span data-dialog-message="">{historyLabel(item)}</span>
      {item.kind === 'message' && item.direction === 'inbound' && (
        <ReadMessage
          id={item.id}
          session={session}
          projection={projection}
          disabled={session.getSnapshot().status !== 'ready'}
        />
      )}
      {item.kind === 'message' &&
        item.attachments
          .filter(({ kind }) => kind !== 'unsupported')
          .map((attachment) => (
            <DialogAttachment
              key={attachment.id}
              projection={projection}
              messageId={item.id}
              attachment={attachment}
              recheck={(denied) => {
                if (denied) session.revoke();
                else session.refresh();
              }}
            />
          ))}
    </li>
  );
}
