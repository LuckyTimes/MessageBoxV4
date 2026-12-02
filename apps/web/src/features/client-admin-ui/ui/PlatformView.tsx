import { Button, State } from '#shared/ui';
import { usePlatformState, type PlatformModel } from '../model/use-platform-state';
import { ConnectorConfigurationForm } from './ConnectorConfigurationForm';
import { PlatformLoginForm } from './PlatformLoginForm';
import { ProvisioningForm } from './ProvisioningForm';
import { WorkspaceLifecycleForm } from './WorkspaceLifecycleForm';
import styles from './View.module.css';
export function PlatformView(): React.JSX.Element {
  const model = usePlatformState();
  const { session, auth } = model;
  return (
    <section className={styles['panel']} aria-label="Администрирование платформы">
      <h2>Администрирование платформы</h2>
      <p>Отдельная платформенная сессия. Доступ к переписке клиентов не предоставляется.</p>
      {session.message && <p role="status">{session.message}</p>}
      {session.phase === 'restoring' && (
        <State kind="loading" message="Проверяем платформенную сессию…" />
      )}
      {session.phase === 'anonymous' && (
        <PlatformLoginForm
          pending={session.pending}
          onSubmit={(input) => {
            model.login(auth.prepareLogin(input));
          }}
        />
      )}
      {session.phase !== 'authenticated' && (
        <Button
          disabled={session.pending || session.phase === 'restoring'}
          onClick={() => {
            auth.check();
          }}
        >
          Проверить платформенную сессию
        </Button>
      )}
      {session.phase === 'authenticated' && <Workspaces model={model} />}
    </section>
  );
}

function Recovery({ model }: { model: PlatformModel }): React.JSX.Element {
  const { snapshot, workspaces, auth } = model;
  return (
    <section aria-label="Восстановление создания">
      <p>Результат неизвестен. Проверьте и завершите исходное создание.</p>
      <Button
        disabled={snapshot.pending}
        onClick={() => {
          model.submit(workspaces.recover());
        }}
      >
        Сверить исходное создание
      </Button>
      <Button
        disabled={snapshot.pending}
        onClick={() => {
          workspaces.clear();
          auth.close('Локальные данные закрыты. Исход создания остаётся неизвестным.');
        }}
      >
        Закрыть и очистить данные
      </Button>
    </section>
  );
}

function ProvisionResult({ model }: { model: PlatformModel }): React.JSX.Element | null {
  const { snapshot, workspaces } = model;
  if (!snapshot.result) return null;
  return (
    <section aria-label="Созданный кабинет">
      <p>Кабинет: {snapshot.result.tenantId}; состояние: Активен</p>
      <Button
        disabled={snapshot.pending}
        onClick={() => {
          model.submit(workspaces.inspect(snapshot.result?.tenantId ?? ''));
        }}
      >
        Проверить созданный кабинет
      </Button>
    </section>
  );
}

function Workspaces({ model }: { model: PlatformModel }): React.JSX.Element {
  const { snapshot, workspaces } = model;
  return (
    <>
      <Button onClick={model.logout}>Выйти из платформы</Button>
      <ConnectorConfigurationForm auth={model.auth} />
      {snapshot.pending && <State kind="loading" message="Ожидаем сервер…" />}
      {snapshot.message && <p role="status">{snapshot.message}</p>}
      {snapshot.uncertain && <Recovery model={model} />}
      <ProvisioningForm
        disabled={snapshot.pending || snapshot.uncertain}
        onSubmit={(input) => {
          model.submit(workspaces.prepare(input));
        }}
      />
      <ProvisionResult model={model} />
      <WorkspaceLifecycleForm
        pending={snapshot.pending || snapshot.uncertain}
        workspace={snapshot.workspace}
        onInspect={(id) => {
          model.submit(workspaces.inspect(id));
        }}
        onChange={(state) => {
          model.submit(workspaces.change(state));
        }}
      />
    </>
  );
}
