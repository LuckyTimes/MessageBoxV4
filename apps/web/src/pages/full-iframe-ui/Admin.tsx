import { useMemo } from 'react';
import { AccountsView } from '#features/accounts-ui';
import { TenantAdminView } from '#features/client-admin-ui';
import type { CabinetProjection, WorkspaceScope } from '#features/full-iframe-ui';

interface Props {
  actions: { scope: WorkspaceScope; session: { principal: CabinetProjection['principal'] } };
  projection: CabinetProjection;
  section: 'employees' | 'accounts';
  selected: string | null;
}

export function Admin({ actions, projection, section, selected }: Props): React.JSX.Element | null {
  const { scope } = actions;
  const {
    principal,
    access: { hasOwnerGrant },
  } = projection;
  const session = useMemo(
    () => ({ principal: { ...principal, hasOwnerGrant } }),
    [principal, hasOwnerGrant],
  );
  if (principal.role !== 'tenant_admin' || scope.signal.aborted) return null;
  if (section === 'employees') return <TenantAdminView scope={scope} session={session} />;
  return (
    <AccountsView
      access={{ scope, session: actions.session }}
      onAccessLost={scope.cabinet.revoke}
      accountId={selected}
      onAccountChange={(id) => {
        if (!scope.signal.aborted) window.location.hash = 'accounts/' + id;
      }}
    />
  );
}
