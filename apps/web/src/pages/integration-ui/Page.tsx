import { useLayoutEffect, type ReactElement } from 'react';
import { IntegrationView, type IntegrationAccess } from '#features/integration-ui';

type PageProps = IntegrationAccess &
  Readonly<{
    onAccessLost: () => void;
    history: { readonly deniedIntegrationSessions: Set<string> };
  }>;

export function Page({ session, scope, onAccessLost, history }: PageProps): ReactElement {
  const { role, sessionId } = session.principal;
  const { deniedIntegrationSessions } = history;
  const canManage =
    role === 'tenant_admin' && !scope.signal.aborted && !deniedIntegrationSessions.has(sessionId);

  function loseAccess(): void {
    if (scope.signal.aborted) return;
    // Keep this session closed if the cabinet restores the same cookie after a denial.
    deniedIntegrationSessions.add(sessionId);
    onAccessLost();
  }

  useLayoutEffect(() => {
    if (!canManage) return;
    function restore(event: PageTransitionEvent): void {
      // The feature discards its projection on pagehide. Restore through the cabinet.
      if (event.persisted) window.location.reload();
    }
    window.addEventListener('pageshow', restore);
    return () => {
      window.removeEventListener('pageshow', restore);
    };
  }, [canManage]);

  return (
    <>
      {canManage && (
        <p>
          Запуск SSO заблокирован до проверки SDK 1.0.0 с доверенной страницей запуска и приёмки
          серверного и браузерного примеров.
        </p>
      )}
      <IntegrationView access={canManage ? { session, scope } : null} onAccessLost={loseAccess} />
    </>
  );
}
