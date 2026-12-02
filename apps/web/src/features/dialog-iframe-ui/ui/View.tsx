import { Fragment, useState, type ReactElement, type ReactNode } from 'react';
import type { DialogIframeModel, DialogProjection } from '../model/use-state';
import styles from './View.module.css';

type ViewProps = Readonly<{
  model: DialogIframeModel;
  renderDialog: (projection: DialogProjection) => ReactNode;
}>;

function statusMessage({ status, projection, transferNotice }: DialogIframeModel): string {
  switch (status) {
    case 'loading':
      return 'Проверяем доступ к диалогу…';
    case 'ready':
      return '';
    case 'stale':
      return projection
        ? 'Не удалось подтвердить актуальность диалога.'
        : 'Диалог скрыт до проверки доступа.';
    case 'denied':
      if (transferNotice === 'revoked') return transferMessages.revoked;
      return 'Доступ к диалогу завершён. Откройте диалог заново из внешней системы.';
    case 'expired':
      return 'Срок доступа истёк. Откройте диалог заново из внешней системы.';
    case 'error':
      return 'Не удалось открыть диалог. Откройте диалог заново из внешней системы.';
  }
}

const transferMessages: Record<NonNullable<DialogIframeModel['transferNotice']>, string> = {
  pending: 'Передаём диалог…',
  uncertain: 'Результат передачи пока не подтверждён. Проверяем состояние диалога.',
  rejected: 'Сервер отклонил передачу.',
  transferred: 'Диалог передан.',
  revoked: 'Диалог передан. Ваш доступ к нему завершён.',
  updated: 'Состояние диалога обновлено по данным сервера.',
};

function TransferForm({
  projection,
  disabled,
}: Readonly<{ projection: DialogProjection; disabled: boolean }>): ReactElement {
  const [selected, setSelected] = useState('');
  const [readInProgress, setReadInProgress] = useState(false);
  const target = projection.transferTargets.find(({ id }) => id === selected);

  return (
    <form
      className={styles['transfer']}
      aria-label="Передача диалога"
      onSubmit={(event) => {
        event.preventDefault();
        if (!target || disabled) return;
        const started = projection.transfer(target.id);
        setReadInProgress(!started);
        if (started) setSelected('');
      }}
    >
      <label className={styles['group']}>
        Группа для передачи
        <select
          value={target?.id ?? ''}
          disabled={disabled}
          onChange={(event) => {
            setSelected(event.currentTarget.value);
            setReadInProgress(false);
          }}
        >
          <option value="">Выберите группу</option>
          {projection.transferTargets.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </label>
      {target && (
        <p>
          Передача завершит текущую рабочую сессию, если она есть. Доступ к диалогу может
          завершиться.
        </p>
      )}
      <button type="submit" disabled={!target || disabled}>
        Подтвердить передачу
      </button>
      {readInProgress && <p role="status">Дождитесь проверки доступа и подтвердите передачу.</p>}
    </form>
  );
}

export function View({ model, renderDialog }: ViewProps): ReactElement {
  const { status, projection, refresh, transferNotice } = model;
  return (
    <main className={styles['view']} aria-label="Диалог" aria-busy={status === 'loading'}>
      <p className={styles['status']} role="status">
        {statusMessage(model)}
      </p>
      <p className={styles['status']} role="status">
        {transferNotice && transferNotice !== 'revoked' && transferMessages[transferNotice]}
      </p>
      {status === 'stale' && (
        <button type="button" onClick={refresh}>
          Проверить доступ
        </button>
      )}
      {projection && (
        <Fragment key={projection.scope.accessScope.identity}>
          {renderDialog(projection)}
          {projection.transferTargets.length > 0 && (
            <TransferForm
              projection={projection}
              disabled={status !== 'ready' || transferNotice === 'pending'}
            />
          )}
        </Fragment>
      )}
    </main>
  );
}
