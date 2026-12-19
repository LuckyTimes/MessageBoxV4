import { useState, type ComponentProps } from 'react';
import { useNavigate } from 'react-router';
import { ContactBinding, ContactsView } from '#features/contacts-ui';
import type { AuthenticatedLocalSession } from '#features/login-workspace-ui';
import type { AccessScope } from '#shared/api';
import { Button, Dialog } from '#shared/ui';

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

function ContactsPage({ session, scope, onAccessLost }: PageProps): React.JSX.Element {
  const navigate = useNavigate();
  const [newTalk, setNewTalk] = useState(false);
  const access = {
    scope,
    credentials: { mode: 'local', csrf: session.csrfToken } as const,
    onAccessLost,
  };
  function openSubject(subjectId: string): void {
    if (!scope.signal.aborted) void navigate('/messages/' + encodeURIComponent(subjectId));
  }
  return (
    <ContactsView
      access={access}
      onOpenSubject={openSubject}
      newTalk={
        <>
          <Button
            onClick={() => {
              setNewTalk(true);
            }}
          >
            Новый разговор
          </Button>
          <Dialog
            open={newTalk}
            title="Новый разговор"
            onClose={() => {
              setNewTalk(false);
            }}
          >
            {newTalk && (
              <ContactsView mode="new-talk" access={access} onOpenSubject={openSubject} />
            )}
          </Dialog>
        </>
      }
    />
  );
}

export function Page(props: PageProps | BindingPageProps): React.JSX.Element | null {
  if ('mode' in props) return <BindingSlot {...props} />;
  return <ContactsPage {...props} />;
}
