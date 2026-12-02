import { useEffect, useRef } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { useCabinetSession } from '../model/use-state';
import type { CabinetSession } from '../model/use-state';
import styles from './View.module.css';

type State = ReturnType<CabinetSession['getSnapshot']>;
interface FullIframeViewProps {
  session: CabinetSession;
  children: (projection: Extract<State, { status: 'ready' }>['projection']) => ReactNode;
}

const statusText = {
  loading: 'Проверяем доступ к кабинету…',
  launch_required: 'Откройте кабинет заново из внешней системы.',
  denied: 'Доступ к кабинету отклонён.',
  expired: 'Срок доступа истёк. Откройте кабинет заново.',
  revoked: 'Доступ к кабинету отозван или изменился.',
  error: 'Не удалось проверить данные запуска кабинета.',
  unknown: 'Подтверждение доступа не получено. Откройте кабинет заново.',
  disposed: 'Кабинет закрыт.',
  logging_out: 'Кабинет закрыт. Подтверждаем выход…',
  logged_out: 'Вы вышли из кабинета.',
  logout_unknown: 'Кабинет закрыт. Сервер не подтвердил выход.',
} satisfies Record<Exclude<State['status'], 'ready'>, string>;

export function FullIframeView({ session, children }: FullIframeViewProps): ReactElement {
  const state = useCabinetSession(session);
  const status = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (state.status !== 'ready' && state.status !== 'loading') status.current?.focus();
  }, [state.status]);

  if (state.status === 'ready') {
    return (
      <section className={styles['frame']} aria-label="Кабинет">
        <button className={styles['logout']} type="button" onClick={() => void session.logout()}>
          Выйти
        </button>
        <div key={state.projection.scope.identity}>{children(state.projection)}</div>
      </section>
    );
  }

  return (
    <section
      className={styles['frame']}
      aria-label="Кабинет"
      aria-busy={state.status === 'loading'}
    >
      <p className={styles['status']} ref={status} role="status" tabIndex={-1}>
        {statusText[state.status]}
      </p>
    </section>
  );
}
