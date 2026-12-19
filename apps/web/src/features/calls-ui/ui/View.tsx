import { useId, type JSX } from 'react';
import type { Action, CallBinding, CallCapability, CallRecord, Direction } from '../api/requests';
import { canUseMicrophone } from '../model/browser-call-audio';
import { capability, type CallProjection } from '../api/requests';
import { useCallConsole, type Snapshot } from '../model/use-state';
import styles from './View.module.css';

const labels: Record<CallRecord['state'], string> = {
  prepared: 'Звонок подготовлен',
  ringing: 'Входящий звонок',
  connecting: 'Соединение устанавливается',
  active: 'Звонок активен',
  unknown: 'Исход звонка неизвестен',
  ended: 'Звонок завершён',
  failed: 'Ошибка звонка',
};
const capabilityLabels: Record<CallCapability, string> = {
  supported: 'поддерживаются',
  unsupported: 'недоступны',
  unknown: 'доступность не подтверждена',
};

function actions(
  { call, micMuted }: Snapshot,
  local: boolean,
): readonly [Action, Direction, string][] {
  if (!call || call.state === 'ended' || call.state === 'failed')
    return [
      ['prepare', 'outgoing', 'Подготовить звонок'],
      ['prepare', 'incoming', 'Проверить входящий'],
    ];
  const { direction, state } = call;
  if (state === 'prepared')
    return [
      ['start', direction, 'Позвонить'],
      ['resume', direction, 'Восстановить подготовку'],
      ['cancel', direction, 'Отменить подготовку'],
    ];
  if (state === 'ringing')
    return [
      ['answer', direction, 'Ответить'],
      ['reject', direction, 'Отклонить'],
    ];
  return mediaActions(call, local, micMuted);
}

function mediaActions(
  call: CallRecord,
  local: boolean,
  micMuted: boolean,
): readonly [Action, Direction, string][] {
  const { direction, state } = call;
  if (local && (state === 'active' || state === 'connecting'))
    return [
      ['mute', direction, micMuted ? 'Включить микрофон' : 'Выключить микрофон'],
      ['hangup', direction, 'Завершить звонок'],
    ];
  if (state === 'active')
    return [
      ['mute', direction, call.muted ? 'Включить звук' : 'Выключить звук'],
      ['hangup', direction, 'Завершить звонок'],
    ];
  if (state === 'connecting') return [['hangup', direction, 'Завершить звонок']];
  return [];
}

function currentLabel({ ready, call, views }: Snapshot) {
  if (!ready) return null;
  if (call) return labels[call.state];
  return views?.length ? null : 'Текущего звонка нет.';
}

function CallStatus({ state }: { state: Snapshot }): JSX.Element {
  const { ready, closed, busy, uncertain, notice } = state;
  const label = currentLabel(state);
  if (closed) return <p role="status">Доступ к звонкам закрыт.</p>;
  return (
    <div role="status" aria-atomic="true">
      {label && <p>{label}</p>}
      {!ready && !notice && <p>Нет подтверждённого состояния звонка.</p>}
      {uncertain && <p>Исход не подтверждён. Обновите состояние звонка.</p>}
      {busy === 'mic' && <p>Ожидаем доступ к микрофону и готовность аудиоканала.</p>}
      {busy === 'command' && <p>Ожидаем ответ на команду.</p>}
      {notice && <p>{notice}</p>}
    </div>
  );
}

export function View({ binding }: { readonly binding: CallBinding }): JSX.Element {
  const title = useId();
  const [state, controller] = useCallConsole(binding);
  const { direct, port } = binding;
  const focusableWhilePending =
    port.kind === 'synthetic' && state.busy === 'command' ? 'mute' : null;
  return (
    <section className={styles['console']} aria-labelledby={title}>
      <h2 id={title}>Звонки</h2>
      {port.kind === 'synthetic' && <p>Синтетическая проверка звонков</p>}
      <CallStatus state={state} />
      {!state.closed && (
        <>
          <CallList views={state.views} />
          <Directions binding={binding} state={state} />
          {!direct && <p>Звонки доступны в личном диалоге.</p>}
          {!canUseMicrophone(port) && <p>Аудиоканал с микрофоном недоступен в этом контексте.</p>}
          <div className={styles['actions']}>
            <button type="button" disabled={!direct} onClick={controller.refresh}>
              Обновить состояние
            </button>
            {actions(state, port.kind === 'local').map(([action, direction, label]) => (
              <button
                type="button"
                key={action + ':' + direction}
                disabled={action !== focusableWhilePending && !controller.allows(action, direction)}
                aria-disabled={action === focusableWhilePending || undefined}
                onClick={() => {
                  controller.run(state, action, direction);
                }}
              >
                {label}
              </button>
            ))}
            {state.busy === 'mic' && (
              <button
                type="button"
                onClick={() => {
                  controller.cancelMicrophone(state);
                }}
              >
                Отменить запрос микрофона
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}

const providers = { telegram: 'Telegram', whatsapp: 'WhatsApp', max: 'MAX' };

function CallList({ views }: Pick<CallProjection, 'views'>): JSX.Element | null {
  if (!views?.length) return null;
  return (
    <ul aria-label="Звонки по выбранному каналу">
      {views.map(({ id, provider, direction, state, mine, can_claim: canClaim }) => (
        <li key={id ?? 'incoming'}>
          {providers[provider]} · {direction === 'incoming' ? 'Входящий' : 'Исходящий'} ·{' '}
          {labels[state]}
          {mine && ' · Ваш звонок'}
          {canClaim && ' · Можно запросить принятие'}
        </li>
      ))}
    </ul>
  );
}

function Directions({ binding, state }: { binding: CallBinding; state: Snapshot }): JSX.Element {
  const support = (direction: Direction) => capabilityLabels[capability(binding, state, direction)];
  const incoming = state.directions?.incoming;
  return (
    <>
      <p>Входящие: {support('incoming')}.</p>
      <p>Исходящие: {support('outgoing')}.</p>
      {incoming?.reason === 'no_incoming_call' && <p>Нет подходящего входящего звонка.</p>}
      {state.directions?.outgoing.reason === 'busy' && !state.call && <p>Канал занят.</p>}
      {!binding.canControl() && <p>Доступен только просмотр звонков.</p>}
    </>
  );
}
