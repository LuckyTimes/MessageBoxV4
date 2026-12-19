import { useLayoutEffect, type ReactElement } from 'react';
import { IntegrationView, type IntegrationAccess } from '#features/integration-ui';

type PageProps = IntegrationAccess &
  Readonly<{
    onAccessLost: () => void;
    history: { readonly deniedIntegrationSessions: Set<string> };
  }>;

// The local SDK distribution supplies both reference files alongside the workspace.
const references = import.meta.glob<string>('./docs/integrations/{server,browser}-reference.md', {
  base: '../../../../..',
  eager: true,
  import: 'default',
  query: '?url',
});

function Reference({ name, label }: { name: 'server' | 'browser'; label: string }): ReactElement {
  const path = 'docs/integrations/' + name + '-reference.md';
  const url = references['./' + path];
  return url ? (
    <a href={url} download={name + '-reference.md'}>
      {label}
    </a>
  ) : (
    <span>
      {label} (<code>{path}</code>)
    </span>
  );
}

function SetupGuide(): ReactElement {
  return (
    <details>
      <summary>Как подключить SSO и SDK</summary>
      <ol>
        <li>
          На сервере портала определяйте пользователя по его сессии и проверяйте CSRF при запросах
          из браузера. В MessageBox сопоставьте его внешний идентификатор с активным сотрудником
          организации. Секрет интеграции и закрытый ключ RS256 храните на сервере портала. В
          настройках укажите открытый ключ с его идентификатором, issuer и точный HTTPS origin
          портала.
        </li>
        <li>
          Для входа в кабинет задайте audience кабинета и режим завершения сеанса. Кабинет
          использует отдельный HTTP API. Доверенный сервер вызывает{' '}
          <code>/api/v1/cabinet-sso/launch</code>. Для серверного отзыва используйте{' '}
          <code>/api/v1/cabinet-sso/revoke</code> в режиме backchannel.
        </li>
        <li>
          Для отдельного диалога задайте свой audience. Сервер портала проверяет доступ к выбранному
          диалогу, вызывает <code>/api/v1/dialog-embed/sdk-launch</code> и подтверждает привязку
          iframe через <code>/api/v1/dialog-embed/sdk-confirm</code>. В браузере используйте{' '}
          <code>@messagebox/browser-sdk</code> 1.0.0 для iframe диалога с HTTP v1 и событиями v1.
          Укажите точный HTTPS origin MessageBox. Фрейм обменивает одноразовый код с отключёнными
          cookie.
        </li>
        <li>
          При отказе или истечении доступа закройте фрейм. При потере ответа на выдачу или обмен
          кода сначала сверьте состояние на сервере. Отключение сопоставления отзывает доступ
          связанных сеансов.
        </li>
      </ol>
      <p>
        Совместимость диалогового SDK проверена в Chromium 156.0.8078.80. Вход через IdP вашей
        организации требует отдельной проверки.
      </p>
      <ul aria-label="Руководства по интеграции">
        <li>
          <Reference name="server" label="Серверный пример на PHP (HTTP v1)" />
        </li>
        <li>
          <Reference name="browser" label="Браузерный пример на TypeScript (SDK 1.0.0)" />
        </li>
      </ul>
    </details>
  );
}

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
      <IntegrationView access={canManage ? { session, scope } : null} onAccessLost={loseAccess} />
      {canManage && <SetupGuide />}
    </>
  );
}
