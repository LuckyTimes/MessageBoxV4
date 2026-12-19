import { useCallback, useState } from 'react';
import { Button } from '#shared/ui';
import { SessionView, type SessionContext, type SessionReplyContext } from '#features/session-ui';
import type { Selected } from './Workspace';
import { Timeline } from './Timeline';
import { Calls } from './Calls';

function sessionContext(
  { current, actions, channel, row, degraded }: Selected,
  refreshVersion: number,
): SessionContext {
  return {
    scope: actions.scope,
    session: actions.session,
    current,
    refreshVersion,
    isStale: degraded,
    subjectLabel: row.display_name,
    channel: channel && {
      accountId: channel.account_id,
      conversationId: channel.id,
      label: [
        channel.identity.messenger,
        channel.identity.username ?? channel.identity.phone ?? channel.account_id,
      ].join(' · '),
    },
  };
}

function Actions({ selection, reply }: { selection: Selected; reply: SessionReplyContext | null }) {
  const { workspace, projection, current, channel } = selection;
  if (!channel) return null;
  return (
    <Calls
      {...{ workspace, projection, current }}
      channel={channel}
      consent={reply?.consent ?? null}
    />
  );
}

function Confirm({
  submit,
  label,
  disabled,
}: {
  submit: () => void;
  label: string;
  disabled: boolean;
}) {
  const [confirm, ask] = useState(false);
  function click() {
    if (confirm) submit();
    ask(!confirm);
  }
  return (
    <>
      <Button variant="secondary" disabled={disabled} onClick={click}>
        {confirm ? 'Подтвердить действие «' + label + '»' : label}
      </Button>
      {confirm && (
        <Button
          variant="quiet"
          onClick={() => {
            ask(false);
          }}
        >
          Отмена
        </Button>
      )}
    </>
  );
}

export function Conversation(props: Selected): React.JSX.Element {
  const { manual, degraded, refresh, workspace } = props;
  const [commands, update] = useState(0);
  const [modal, setModal] = useState(false);
  const confirmationRef = useCallback((element: HTMLDivElement | null) => {
    setModal(element !== null);
  }, []);
  const context = sessionContext(props, commands + manual);
  function invalidate() {
    update((value) => value + 1);
    refresh();
  }
  return (
    <SessionView
      context={context}
      confirmationRef={confirmationRef}
      renderSessionAction={(action) => <Confirm key={props.current.subject_version} {...action} />}
      onInvalidate={(reason) => {
        if (reason === 'access-lost') workspace.session.revoke();
        else invalidate();
      }}
      renderActions={(reply) => (
        <>
          {!degraded && <Actions selection={props} reply={reply} />}
          <Timeline {...{ selection: props, context, modal, reply, invalidate }} />
        </>
      )}
    />
  );
}
