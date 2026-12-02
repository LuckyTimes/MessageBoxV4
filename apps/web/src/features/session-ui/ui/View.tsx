import { useState, type ReactElement, type ReactNode, type Ref } from 'react';
import type { MessageBoxSessionStateResponse } from '@app/contracts';
import { isSessionBusy } from '../api/requests';
import { Button, Dialog, State } from '#shared/ui';
import type { SessionAction, SessionContext } from '../api/requests';
import { confirmedChoice, useSessionControls, useSessionInput } from '../model/use-state';
import type {
  SessionConfirmation,
  SessionInvalidation,
  SessionReplyContext,
} from '../model/use-state';
import styles from './View.module.css';

export type SessionViewProps = Readonly<{
  context: SessionContext | null;
  onInvalidate: (reason: SessionInvalidation) => void;
  renderActions?: (context: SessionReplyContext | null) => ReactNode;
  confirmationRef?: Ref<HTMLDivElement>;
}>;

type Controls = ReturnType<typeof useSessionControls>;
type Options = NonNullable<Controls['options']>;
type Group = Readonly<{ id: string; name: string }>;
interface ConfirmationProps extends Pick<SessionViewProps, 'confirmationRef'> {
  modal: SessionConfirmation;
  options: Options;
  controls: Controls;
  context: SessionContext;
  close: () => void;
}

const actionLabels: Record<SessionAction, string> = {
  start: 'Начать сессию',
  claim: 'Забрать сессию',
  end: 'Завершить сессию',
  resume: 'Возобновить диалог',
};
const providerLabels = { telegram: 'Telegram', whatsapp: 'WhatsApp', max: 'MAX' };
const confirmations = {
  transfer: [
    'Передача диалога',
    'Подтвердить передачу',
    'Текущая рабочая сессия завершится, если она есть. Группы прежних сессий сохранятся. Перед первым ответом или звонком потребуется подтвердить канал.',
  ],
  archive: [
    'Архивирование диалога',
    'Подтвердить архивирование',
    'Архивирование завершит рабочую сессию, если она есть. История, вложения и контакт сохранятся. Для отправки понадобится новая сессия. Новое входящее сообщение может открыть новый цикл диалога.',
  ],
  resume: [
    'Возобновление диалога',
    'Подтвердить возобновление',
    'Начнётся новый цикл диалога и рабочая сессия. Сохранённая история останется доступна в пределах ваших прав.',
  ],
  consent: [
    'Подтверждение исходящего канала',
    'Подтвердить канал',
    'Подтвердите этот аккаунт для ответа или звонка в текущей сессии.',
  ],
} as const;

function ownerText(
  current: MessageBoxSessionStateResponse | null,
  actorId: string,
  isArchived: boolean,
): string {
  if (isArchived) return 'Диалог в архиве.';
  const owner = current?.responsibility;
  if (!owner) return 'Владелец сессии недоступен.';
  if (owner.state === 'none') return 'Нет активной сессии.';
  return 'Владелец сессии: ' + (owner.owner_user_id === actorId ? 'вы' : owner.owner_user_id);
}

function GroupField({
  label,
  groups,
  value,
  onChange,
  disabled,
}: {
  label: string;
  groups: readonly Group[];
  value: string;
  onChange: (id: string) => void;
  disabled: boolean;
}): ReactElement {
  if (!groups.length) return <p>Нет доступных групп.</p>;
  return (
    <label className={styles['group']}>
      {label}
      <select
        value={value}
        disabled={disabled}
        onChange={(event) => {
          onChange(event.currentTarget.value);
        }}
      >
        <option value="">Выберите группу</option>
        {groups.map(({ id, name }) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}

function SessionButton({ options, controls, open }: ToolbarProps): ReactElement | null {
  const [group, setGroup] = useState('');
  const { sessionAction, claimGroups } = options;
  if (!sessionAction) return null;
  const groups = sessionAction === 'resume' ? null : claimGroups;
  const disabled = !controls.canSubmit;
  return (
    <>
      {groups && (
        <GroupField
          label="Группа для захвата"
          groups={groups}
          value={group}
          onChange={setGroup}
          disabled={disabled}
        />
      )}
      <Button
        variant="secondary"
        disabled={disabled || (groups !== null && !groups.some(({ id }) => id === group))}
        onClick={() => {
          if (sessionAction === 'resume') open('resume');
          else
            controls.submit({
              kind: 'session',
              action: sessionAction,
              ...(groups ? { groupId: group } : {}),
            });
        }}
      >
        {actionLabels[sessionAction]}
      </Button>
    </>
  );
}

type ToolbarProps = Pick<ConfirmationProps, 'options' | 'controls'> & {
  open: (modal: SessionConfirmation) => void;
};
function Toolbar({ options, controls, open }: ToolbarProps): ReactElement {
  const buttons = [
    { modal: 'transfer', label: 'Перенести в другую группу', visible: options.targets.length > 0 },
    { modal: 'archive', label: 'Архивировать диалог', visible: options.preview !== null },
    {
      modal: 'consent',
      label: 'Подтвердить исходящий канал',
      visible: options.requiresConsent && options.candidate && !controls.reply,
    },
  ] as const;
  return (
    <div className={styles['actions']}>
      <SessionButton options={options} controls={controls} open={open} />
      {buttons
        .filter(({ visible }) => visible)
        .map(({ modal, label }) => (
          <Button
            key={modal}
            variant="secondary"
            disabled={!controls.canSubmit}
            onClick={() => {
              open(modal);
            }}
          >
            {label}
          </Button>
        ))}
      {options.requiresConsent && !options.candidate && (
        <p>Выберите доступный исходящий канал для подтверждения.</p>
      )}
    </div>
  );
}

function ConfirmationDetails({ modal, options, context }: ConfirmationProps): ReactElement | null {
  const { preview, candidate } = options;
  if (modal === 'consent') {
    const source = candidate?.is_original ? 'Исходный канал' : 'Новый канал';
    return (
      <p>
        {source}: {context.channel?.label}
      </p>
    );
  }
  if (modal !== 'archive' || !preview) return null;
  return (
    <>
      <p>{context.subjectLabel ?? options.current.subject_id}</p>
      <ul aria-label="Затрагиваемые каналы">
        {preview.channels.map(({ conversation_id: id, platform, label, account_id: accountId }) => (
          <li key={id}>
            {providerLabels[platform]} · {label ?? accountId}
          </li>
        ))}
      </ul>
    </>
  );
}

function Confirmation(props: ConfirmationProps): ReactElement | null {
  const { modal, options, context, controls, close, confirmationRef } = props;
  const [group, setGroup] = useState('');
  const choice = confirmedChoice(modal, options, context.channel, group);
  if (!choice || (modal === 'consent' && controls.reply)) return null;
  const groups = {
    transfer: options.targets,
    resume: options.claimGroups,
    archive: null,
    consent: null,
  }[modal];
  const canConfirm = controls.canSubmit && (!groups || groups.some(({ id }) => id === group));
  const [title, button, message] = confirmations[modal];
  return (
    <Dialog open title={title} onClose={close} busy={controls.isPending}>
      <div ref={confirmationRef} className={styles['confirmation']}>
        <ConfirmationDetails {...props} />
        <p>{message}</p>
        {groups && (
          <GroupField
            label={modal === 'resume' ? 'Группа новой сессии' : 'Целевая группа'}
            groups={groups}
            value={group}
            onChange={setGroup}
            disabled={!controls.canSubmit}
          />
        )}
        <Button
          variant={modal === 'archive' ? 'danger' : 'primary'}
          busy={controls.isPending}
          disabled={!canConfirm}
          onClick={() => {
            controls.submit(choice);
          }}
        >
          {button}
        </Button>
      </div>
    </Dialog>
  );
}

const mutationFeedback = {
  changed: 'Действие подтверждено. Обновляем диалог.',
  pending: 'Выполняем команду.',
  unknown: 'Исход команды неизвестен. Для нового действия нужна серверная сверка.',
};

const refreshFeedback: Partial<Record<Controls['phase']['kind'], string>> = {
  rejected: 'Команда отклонена. Обновите состояние.',
  busy: 'Диалог занят. Перечитайте состояние и подтвердите действие заново.',
  conflict: 'Диалог изменился. Обновите состояние и подтвердите действие заново.',
};

function Feedback({
  controls,
  onInvalidate,
}: {
  controls: Controls;
  onInvalidate: SessionViewProps['onInvalidate'];
}): ReactElement | null {
  const { phase, error, readConflict } = controls;
  if (controls.isUnknown) return <State kind="uncertain" message={mutationFeedback.unknown} />;
  if (phase.kind === 'pending' || phase.kind === 'changed')
    return <State kind="loading" message={mutationFeedback[phase.kind]} />;
  const status = isSessionBusy(error) ? 'busy' : readConflict ? 'conflict' : phase.kind;
  const message = refreshFeedback[status];
  if (message) {
    const retry = onInvalidate.bind(null, 'conflict');
    return <State kind="error" message={message} retry={retry} />;
  }
  if (controls.isLoading) return <State kind="loading" message="Проверяем состояние диалога." />;
  if (error)
    return <State kind="error" message="Не удалось загрузить диалог." retry={controls.retryRead} />;
  return null;
}

type ActiveProps = Parameters<typeof useSessionControls>[0] &
  Pick<SessionViewProps, 'renderActions' | 'confirmationRef'>;
function ActiveView({ renderActions, confirmationRef, ...input }: ActiveProps): ReactElement {
  const { context, onInvalidate } = input;
  const controls = useSessionControls(input);
  const [modal, setModal] = useState<SessionConfirmation | null>(null);
  const close = setModal.bind(null, null);
  const { phase, options } = controls;
  const interactive = options && (controls.canSubmit || controls.isPending);
  if (controls.isLost) return <State kind="error" message="Доступ к диалогу закрыт." />;
  const ownership = phase.kind === 'changed' ? phase : options;
  const actorId = context.session.principal.userId;
  return (
    <section className={styles['panel']} aria-label="Рабочая сессия диалога">
      {ownership && <p>{ownerText(ownership.current, actorId, ownership.isArchived)}</p>}
      <Feedback controls={controls} onInvalidate={onInvalidate} />
      {interactive && <Toolbar options={options} controls={controls} open={setModal} />}
      {interactive && modal && (
        <Confirmation {...{ modal, options, controls, context, close, confirmationRef }} />
      )}
      {renderActions?.(controls.reply)}
    </section>
  );
}

export function View({ context, onInvalidate, ...composition }: SessionViewProps): ReactElement {
  const input = useSessionInput(context, onInvalidate);
  if (!input) return <State kind="empty" message="Выберите доступный диалог." />;
  return <ActiveView key={input.contextKey} {...input} {...composition} />;
}
