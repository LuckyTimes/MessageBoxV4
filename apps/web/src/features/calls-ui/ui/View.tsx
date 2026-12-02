import { useId, type JSX } from 'react';
import type { Action, CallBinding, CallCapability, CallRecord, Direction } from '../api/requests';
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

function actions(call: CallRecord | null): readonly [Action, Direction, string][] {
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
  if (state === 'active')
    return [
      ['mute', direction, call.muted ? 'Включить звук' : 'Выключить звук'],
      ['hangup', direction, 'Завершить звонок'],
    ];
  if (state === 'connecting') return [['hangup', direction, 'Завершить звонок']];
  return [];
}

function CallStatus({ state }: { state: Snapshot }): JSX.Element {
  const { ready, call, closed, busy, uncertain, notice } = state;
  if (closed) return <p role="status">Доступ к звонкам закрыт.</p>;
  return (
    <div role="status" aria-atomic="true">
      {ready && <p>{call ? labels[call.state] : 'Текущего звонка нет.'}</p>}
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
  const { state, controller, canUseMicrophone } = useCallConsole(binding);
  const { capabilities, direct, port } = binding;
  return (
    <section className={styles['console']} aria-labelledby={title}>
      <h2 id={title}>Звонки</h2>
      {port.kind === 'synthetic' && <p>Синтетическая проверка звонков</p>}
      <CallStatus state={state} />
      {!state.closed && (
        <>
          <p>Входящие: {capabilityLabels[capabilities.incoming]}.</p>
          <p>Исходящие: {capabilityLabels[capabilities.outgoing]}.</p>
          {!direct && <p>Звонки доступны в личном диалоге.</p>}
          {!canUseMicrophone && <p>Аудиоканал с микрофоном недоступен в этом контексте.</p>}
          <div className={styles['actions']}>
            <button type="button" disabled={!direct} onClick={controller.refresh}>
              Обновить состояние
            </button>
            {actions(state.call).map(([action, direction, label]) => (
              <button
                type="button"
                key={label}
                disabled={!controller.allows(action, direction)}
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
