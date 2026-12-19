import { useState, type ReactElement } from 'react';
import { CallConsole, createDialogCallPort, type CallBinding } from '#features/calls-ui';
import { HttpFailure } from '#shared/api';
import { sessionFence } from '#features/composer-ui';
import { retryBusyRead, useDialogConsent, type ProjectedChannel } from '#features/dialog-iframe-ui';
import type { DialogActionsProps } from './Page';
import { DialogReply } from './Voice';

type Props = DialogActionsProps & { channel: ProjectedChannel };
type Selection = Props & { reply: ReturnType<typeof useDialogConsent>['reply'] };

// Snapshot polling and call ticket/upgrade take overlapping authority locks.
// Use the current frame lease through the handshake. Never replay a command.
function withDialogLease({ session, projection }: Selection) {
  const fence = sessionFence(projection.data.current);
  return async <T,>(work: () => Promise<T>): Promise<T> => {
    const current = session.getSnapshot().projection;
    if (current?.scope !== projection.scope || sessionFence(current.data.current) !== fence)
      throw new HttpFailure('closed');
    const lease = session.beginMutation(current);
    if (!lease) throw new HttpFailure('closed');
    try {
      return await work();
    } finally {
      lease.finish();
    }
  };
}

function currentBinding(selection: Selection): CallBinding | null {
  const { projection, channel, session, reply } = selection;
  const {
    scope,
    credentials,
    data: { current },
  } = projection;
  const { accountId, conversationId, kind } = channel;
  const sessionId =
    current.responsibility?.state === 'active' ? current.responsibility.session_id : null;
  const { assignment_version: assignment, dialog_generation: generation } = current;
  const consent = reply?.consent;
  const operator = !!reply;
  if (!sessionId || kind !== 'direct') return null;
  return {
    scope: scope.accessScope,
    signal: scope.accessScope.signal,
    context: {
      account_id: accountId,
      subject_id: scope.subjectId,
      conversation_id: conversationId,
      session_id: sessionId,
      client_instance_id: crypto.randomUUID(),
      expected_assignment_version: assignment,
      dialog_generation: generation,
      ...(consent && {
        consent_id: consent.consent_id,
        consent_version: consent.consent_version,
      }),
    },
    direct: true,
    canAcquire: operator,
    canControl: () =>
      operator && session.getSnapshot().status === 'ready' && !scope.accessScope.signal.aborted,
    port: createDialogCallPort(
      {
        scope: scope.accessScope,
        scopeRevision: scope.scopeRevision,
        credentials,
        onDenied: session.revoke,
      },
      withDialogLease(selection),
      retryBusyRead,
    ),
  };
}

function Calls(props: Selection) {
  const [binding] = useState(() => currentBinding(props));
  return binding && <CallConsole binding={binding} />;
}

function canDisplay(props: Selection): boolean {
  return (
    props.channel.kind === 'direct' &&
    props.projection.data.current.responsibility?.state === 'active'
  );
}

function Phone(props: Selection) {
  const { reply } = props;
  const [showCalls, open] = useState(false);
  const direct = canDisplay(props);
  if (!direct) return null;
  return (
    <>
      {' '}
      {!showCalls && (
        <button
          type="button"
          disabled={props.disabled}
          onClick={() => {
            open(true);
          }}
        >
          Открыть звонки
        </button>
      )}
      {showCalls && !props.disabled && (
        <Calls
          {...props}
          reply={reply}
          key={reply?.consent?.consent_id ?? (reply ? 'operator' : 'observer')}
        />
      )}
    </>
  );
}

export function ChannelActions(props: Props): ReactElement {
  const { required, busy, status, confirm, reply } = useDialogConsent(props);
  return (
    <>
      {required && (
        <section aria-label="Выбор канала">
          <p>Для ответа после передачи подтвердите выбранный канал «{props.channel.name}».</p>
          <button type="button" disabled={busy} onClick={() => void confirm()}>
            Подтвердить канал
          </button>
          {status && <p role="status">{status}</p>}
        </section>
      )}
      <DialogReply {...props} reply={reply} />
      <Phone {...props} reply={reply} />
    </>
  );
}
