import { useLayoutEffect, type ReactElement } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { MessageBoxUuid } from '@app/contracts';
import { AccountsView } from '#features/accounts-ui';
import type { AuthenticatedLocalSession } from '#features/login-workspace-ui';
import type { AccessScope } from '#shared/api';

type PageProps = Readonly<{
  session: AuthenticatedLocalSession;
  scope: AccessScope;
  accountId: string | null;
  history: {
    entries: Map<string, AbortSignal>;
    deniedAccountSessions: Set<string>;
  };
  onAccessLost: () => void;
}>;

export function Page({
  session,
  scope,
  accountId,
  history,
  onAccessLost,
}: PageProps): ReactElement {
  const navigate = useNavigate();
  const { key } = useLocation();
  const { signal } = scope;
  const { role, sessionId } = session.principal;
  const { entries, deniedAccountSessions } = history;
  const authorized = role === 'tenant_admin' && !deniedAccountSessions.has(sessionId);
  const canManage = authorized && !signal.aborted;
  const entryScope = entries.get(key);

  useLayoutEffect(() => {
    if (canManage && accountId && !entryScope) entries.set(key, signal);
  }, [accountId, canManage, entries, entryScope, key, signal]);

  if (accountId && entryScope && entryScope !== signal) return <Navigate to="/accounts" replace />;

  function changeAccount(id: string): void {
    const parsed = MessageBoxUuid.safeParse(id);
    if (!authorized || signal.aborted || !parsed.success) return;
    const selected = parsed.data.toLowerCase();
    if (selected !== accountId) void navigate('/accounts/' + selected);
  }

  function loseAccess(): void {
    // The cabinet can restore the same cookie after a route-level denial.
    deniedAccountSessions.add(sessionId);
    onAccessLost();
  }

  return (
    <>
      <AccountsView
        access={canManage ? { session, scope } : null}
        accountId={accountId}
        onAccountChange={changeAccount}
        onAccessLost={loseAccess}
      />
      {canManage && <p>Настройка общего адреса коннектора недоступна в кабинете.</p>}
    </>
  );
}
