import type { ComponentProps } from 'react';
import { ContactBinding, ContactsView } from '#features/contacts-ui';
import type { AuthenticatedLocalSession } from '#features/login-workspace-ui';
import type { AccessScope } from '#shared/api';

interface PageProps {
  readonly session: AuthenticatedLocalSession;
  readonly scope: AccessScope;
  readonly onAccessLost: () => void;
}

type Binding = ComponentProps<typeof ContactBinding>;
type Source = Binding['source'];
type BindingPageProps = Readonly<{
  mode: 'binding';
  session: AuthenticatedLocalSession;
  access: { scope: AccessScope };
  kind: 'contact' | 'conversation' | null;
  current: Source['current'];
  bindingChannel: Pick<Source, 'accountId' | 'conversationId'> | undefined;
  selectSubject: (subjectId: string | null, replace?: boolean) => void;
  refresh: () => void;
  onAccessLost: () => void;
  onBindingRevoked: () => void;
}>;

function BindingSlot(props: BindingPageProps): React.JSX.Element | null {
  if (props.kind === 'contact') return null;
  if (!props.bindingChannel)
    return <p>Привязка недоступна, пока выбранный аккаунт и разговор не подтверждены.</p>;
  return (
    <ContactBinding
      access={{
        scope: props.access.scope,
        credentials: { mode: 'local', csrf: props.session.csrfToken },
        onAccessLost: props.onAccessLost,
      }}
      source={{ current: props.current, ...props.bindingChannel }}
      onRefresh={props.refresh}
      onBound={(subject) => {
        props.selectSubject(subject, true);
        props.refresh();
      }}
      onRevoked={(reason) => {
        if (reason === 'session') props.onAccessLost();
        else props.onBindingRevoked();
      }}
    />
  );
}

export function Page(props: PageProps | BindingPageProps): React.JSX.Element | null {
  if ('mode' in props) return <BindingSlot {...props} />;
  const { session, scope, onAccessLost } = props;
  return (
    <ContactsView
      access={{ scope, credentials: { mode: 'local', csrf: session.csrfToken }, onAccessLost }}
    />
  );
}
