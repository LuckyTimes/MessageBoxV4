import { useState, type ReactElement } from 'react';
import type { MessageBoxDeletionPreviewResponse } from '@app/contracts';
import { Button, Dialog, State } from '#shared/ui';
import type { SessionAction, SessionChoice } from '../api/requests';
import {
  confirmedChoice,
  refreshMessage,
  usePurgePreview,
  useSessionControls,
  type ControlsInput,
  type SessionConfirmation,
} from '../model/use-state';
import type { SessionContext, SessionViewProps } from '../index';
import type { OutcomeFeedback } from '../model/use-session-attempt';
import { DeletionOutcome } from './DeletionOutcome';
import styles from './View.module.css';

type Controls = ReturnType<typeof useSessionControls>;
type Options = NonNullable<Controls['options']>;
type Group = Readonly<{ id: string; name: string }>;
interface ConfirmationProps extends Pick<SessionViewProps, 'confirmationRef' | 'onInvalidate'> {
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
  transfer: ['Передача диалога', 'Подтвердить передачу'],
  archive: ['Архивирование диалога', 'Подтвердить архивирование'],
  purge: ['Очистка истории диалога', 'Подтвердить очистку истории'],
  resume: ['Возобновление диалога', 'Подтвердить возобновление'],
  consent: ['Подтверждение исходящего канала', 'Подтвердить канал'],
} as const;
const consequences = {
  transfer:
    'Текущая рабочая сессия завершится, если она есть. Группы прежних сессий сохранятся. Перед первым ответом или звонком потребуется подтвердить канал.',
  archive:
    'Архивирование завершит рабочую сессию, если она есть. История, вложения и контакт сохранятся. Для отправки понадобится новая сессия. Новое входящее сообщение может открыть новый цикл диалога.',
  purge:
    'Локальная история и вложения будут удалены без возможности восстановления. Рабочая сессия завершится, если она есть. Контакт сохранится. Новое входящее сообщение может открыть новый цикл диалога.',
  resume:
    'Начнётся новый цикл диалога и рабочая сессия. Сохранённая история останется доступна в пределах ваших прав.',
  consent: 'Подтвердите этот аккаунт для ответа или звонка в текущей сессии.',
} as const;

type Ownership = Readonly<{ current: Options['current'] | null; isArchived: boolean }>;
function ownerText(ownership: Ownership | null, actorId: string): string {
  if (!ownership) return '';
  const { current, isArchived } = ownership;
  if (isArchived) return 'Диалог в архиве.';
  const owner = current?.responsibility;
  if (!owner) return current ? 'Владелец сессии недоступен.' : '';
  if (owner.state === 'none') return 'Нет активной сессии.';
  return 'Владелец сессии: ' + (owner.owner_user_id === actorId ? 'вы' : owner.owner_user_id);
}

type GroupFieldProps = Readonly<{
  label: string;
  groups: readonly Group[];
  value: string;
  onChange: (id: string) => void;
  disabled: boolean;
}>;
function GroupField({ label, groups, value, onChange, disabled }: GroupFieldProps): ReactElement {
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

type ToolbarProps = Pick<SessionViewProps, 'renderSessionAction'> &
  Pick<ConfirmationProps, 'options' | 'controls'> & {
    open: (modal: SessionConfirmation) => void;
  };

function sessionButton(
  props: ToolbarProps,
  action: SessionAction,
  group: string,
  allowed: boolean,
) {
  const disabled = !props.controls.canSubmit || !allowed;
  function submit() {
    if (action === 'resume') props.open('resume');
    else props.controls.submit({ kind: 'session', action, ...(group ? { groupId: group } : {}) });
  }
  const label = actionLabels[action];
  if (props.renderSessionAction && action !== 'resume')
    return (
      <span key={group + action}>{props.renderSessionAction({ label, disabled, submit })}</span>
    );
  return (
    <Button variant="secondary" disabled={disabled} onClick={submit}>
      {label}
    </Button>
  );
}

function Toolbar(props: ToolbarProps): ReactElement {
  const { options, controls, open } = props;
  const [group, setGroup] = useState('');
  const { sessionAction: action, claimGroups } = options;
  const groups = action === 'resume' ? null : claimGroups;
  const groupField = { value: group, onChange: setGroup, disabled: !controls.canSubmit };
  const groupAllowed = groups === null || groups.some(({ id }) => id === group);
  const buttons = [
    ['transfer', 'Перенести в другую группу', options.targets.length > 0],
    ['archive', 'Архивировать диалог', options.preview !== null],
    ['purge', 'Очистить историю', options.canPurge],
    [
      'consent',
      'Подтвердить исходящий канал',
      options.requiresConsent && options.candidate && !controls.reply,
    ],
  ] as const;
  return (
    <div className={styles['actions']}>
      {groups && <GroupField {...groupField} groups={groups} label="Группа для захвата" />}
      {action && sessionButton(props, action, group, groupAllowed)}
      {buttons.map(([modal, label, visible]) =>
        visible ? (
          <Button
            key={modal}
            variant="secondary"
            disabled={!controls.canSubmit}
            onClick={open.bind(null, modal)}
          >
            {label}
          </Button>
        ) : null,
      )}
      {options.requiresConsent && !options.candidate && (
        <p>Выберите доступный исходящий канал для подтверждения.</p>
      )}
    </div>
  );
}

type ChannelsProps = Readonly<{
  preview: MessageBoxDeletionPreviewResponse | null;
  title: string;
  check: ReturnType<typeof usePurgePreview>;
}>;
function Channels({ preview, title, check }: ChannelsProps): ReactElement {
  if (!preview) {
    const { isLoading, retry } = check;
    const message = isLoading
      ? 'Проверяем затрагиваемые каналы.'
      : 'Не удалось проверить затрагиваемые каналы.';
    return <State kind={isLoading ? 'loading' : 'error'} message={message} retry={retry} />;
  }
  return (
    <>
      <p>{title}</p>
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

function choiceButton(controls: Controls, choice: SessionChoice | null, validGroup: boolean) {
  return {
    busy: controls.isPending,
    disabled: !controls.canSubmit || !validGroup || choice === null,
    onClick: choice ? controls.submit.bind(null, choice) : undefined,
  };
}

function Confirmation(props: ConfirmationProps): ReactElement | null {
  const { modal, options, context, controls, close, confirmationRef, onInvalidate } = props;
  const [group, setGroup] = useState('');
  const purge = usePurgePreview(context, modal === 'purge', onInvalidate);
  if (modal === 'consent' && controls.reply) return null;
  const [title, button] = confirmations[modal];
  const preview = modal === 'purge' ? purge.preview : options.preview;
  const [details, choice, groups] = confirmationFields(props, group, purge, preview);
  const validGroup = groups === null || groups.some(({ id }) => id === group);
  const groupField = { value: group, onChange: setGroup, disabled: !controls.canSubmit };
  return (
    <Dialog open title={title} onClose={close} busy={controls.isPending}>
      <div ref={confirmationRef} className={styles['confirmation']}>
        {details}
        <p>{consequences[modal]}</p>
        {groups && (
          <GroupField
            {...groupField}
            groups={groups}
            label={modal === 'resume' ? 'Группа новой сессии' : 'Целевая группа'}
          />
        )}
        <Button
          {...choiceButton(controls, choice, validGroup)}
          variant={choice?.kind === 'deletion' ? 'danger' : 'primary'}
        >
          {button}
        </Button>
      </div>
    </Dialog>
  );
}

function confirmationFields(
  { modal, context, options }: ConfirmationProps,
  group: string,
  check: ChannelsProps['check'],
  preview: ChannelsProps['preview'],
): readonly [ReactElement | null, SessionChoice | null, readonly Group[] | null] {
  if (modal === 'archive' || modal === 'purge') {
    const title = context.subjectLabel ?? options.current.subject_id;
    const choice =
      preview &&
      ({ kind: 'deletion', operation: modal, deletionVersion: preview.deletion_version } as const);
    return [<Channels {...{ preview, title, check }} />, choice, null];
  }
  const choice = confirmedChoice(modal, options, context.channel, group);
  if (modal === 'transfer') return [null, choice, options.targets];
  if (modal === 'resume') return [null, choice, options.claimGroups];
  const name = options.candidate?.is_original ? 'Исходный канал' : 'Новый канал';
  return [
    <p>
      {name}: {context.channel?.label}
    </p>,
    choice,
    null,
  ];
}

const mutationFeedback = {
  changed: 'Действие подтверждено. Обновляем диалог.',
  pending: 'Выполняем команду.',
};

function Feedback({
  controls,
  onInvalidate,
  outcome,
}: Pick<ConfirmationProps, 'controls' | 'onInvalidate'> & {
  outcome: OutcomeFeedback;
}): ReactElement | null {
  const { phase, error, options } = controls;
  if (controls.isUnknown) return <DeletionOutcome {...outcome} />;
  if (outcome.confirmation && options) return <p role="status">{outcome.confirmation}</p>;
  if (phase.kind === 'pending' || phase.kind === 'changed')
    return <State kind="loading" message={mutationFeedback[phase.kind]} />;
  const message = refreshMessage(controls);
  if (message)
    return <State kind="error" message={message} retry={onInvalidate.bind(null, 'conflict')} />;
  if (controls.isLoading) return <State kind="loading" message="Проверяем состояние диалога." />;
  if (error)
    return <State kind="error" message="Не удалось загрузить диалог." retry={controls.retryRead} />;
  return null;
}

type ViewProps = ControlsInput &
  Pick<SessionViewProps, 'renderActions' | 'confirmationRef' | 'renderSessionAction'> & {
    outcome: OutcomeFeedback;
  };

export function View(props: ViewProps): ReactElement {
  const { renderSessionAction, renderActions, confirmationRef, outcome, ...input } = props;
  const { context, onInvalidate } = input;
  const controls = useSessionControls(input);
  const [modal, setModal] = useState<SessionConfirmation | null>(null);
  const close = setModal.bind(null, null);
  const { phase, options } = controls;
  const interactive = options && (controls.canSubmit || controls.isPending);
  if (controls.isLost) return <State kind="error" message="Доступ к диалогу закрыт." />;
  const ownership = phase.kind === 'changed' ? phase : options;
  const owner = ownerText(ownership, context.session.principal.userId);
  return (
    <section className={styles['panel']} aria-label="Рабочая сессия диалога">
      {owner && <p>{owner}</p>}
      <Feedback controls={controls} onInvalidate={onInvalidate} outcome={outcome} />
      {interactive && <Toolbar {...{ options, controls, renderSessionAction }} open={setModal} />}
      {interactive && modal && (
        <Confirmation
          {...{ modal, options, controls, context, close, confirmationRef, onInvalidate }}
        />
      )}
      {renderActions?.(controls.reply)}
    </section>
  );
}
