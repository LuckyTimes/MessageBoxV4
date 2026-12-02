import type { MessageBoxLocalLoginRequest } from '@app/contracts';
import { Button, State } from '#shared/ui';
import type { LoginWorkspaceState } from '../model/auth-transition';
import { LoginForm } from './LoginForm';
import styles from './View.module.css';

interface ViewProps {
  state: LoginWorkspaceState;
  onLogin: (input: MessageBoxLocalLoginRequest) => void;
  onClose: () => void;
  onCheckSession: () => void;
}
function Status({ state }: { state: LoginWorkspaceState }): React.JSX.Element | null {
  if (state.phase === 'restoring') return <State kind="loading" message="Проверяем сессию…" />;
  if (state.phase === 'submitting' || state.phase === 'closing') {
    return <State kind="loading" message={state.message ?? 'Проверяем вход…'} />;
  }
  if (state.phase === 'error')
    return <State kind="error" message={state.message ?? 'Вход не выполнен.'} />;
  if (state.phase === 'signed-out' && state.message) return <p role="status">{state.message}</p>;
  return null;
}
function Recovery({
  state,
  onClose,
  onCheckSession,
}: Pick<ViewProps, 'state' | 'onClose' | 'onCheckSession'>): React.JSX.Element {
  return (
    <div className={styles['actions']}>
      <State
        kind="uncertain"
        message={state.message ?? 'Исход запроса не подтверждён. Данные скрыты.'}
      />
      <Button variant="secondary" onClick={onCheckSession}>
        Проверить сессию
      </Button>
      {state.canLogout && <Button onClick={onClose}>Подтвердить выход</Button>}
    </div>
  );
}
export function View({ state, onLogin, onClose, onCheckSession }: ViewProps): React.JSX.Element {
  const showForm = state.phase === 'signed-out' || state.phase === 'error';
  return (
    <section className={styles['panel']} aria-label="Сессия рабочего кабинета">
      <h2>Рабочий кабинет</h2>
      <Status state={state} />
      {showForm && <LoginForm onSubmit={onLogin} />}
      {state.phase === 'submitting' && (
        <Button variant="secondary" onClick={onClose}>
          Отменить вход
        </Button>
      )}
      {state.phase === 'ready' && state.session && (
        <div className={styles['session']}>
          <p>
            ID организации: <span>{state.session.principal.tenantId}</span>
          </p>
          <Button onClick={onClose}>Выйти</Button>
        </div>
      )}
      {state.phase === 'uncertain' && (
        <Recovery state={state} onClose={onClose} onCheckSession={onCheckSession} />
      )}
    </section>
  );
}
