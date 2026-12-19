import type {
  MessageBoxChannelConsentResponse,
  MessageBoxDialogResponse,
  MessageBoxSessionStateResponse,
} from '@app/contracts';
import { useState } from 'react';
import { CallConsole, createDialogCallPort, type CallBinding } from '#features/calls-ui';
import { isCurrent, type CabinetProjection, type Workspace } from '#features/full-iframe-ui';
import { HttpFailure } from '#shared/api';

type Channel = MessageBoxDialogResponse['conversations'][number];
type Props = Readonly<{
  workspace: Workspace;
  projection: CabinetProjection;
  current: MessageBoxSessionStateResponse;
  channel: Channel;
  consent: MessageBoxChannelConsentResponse | null;
}>;
type Target = Readonly<{
  workspace: Workspace;
  context: CallBinding['context'];
  canAcquire: boolean;
}>;

function connection({ workspace, context, canAcquire }: Target): CallBinding {
  const { scope, session } = workspace;
  const control = <T,>(work: () => Promise<T>) => {
    if (!canAcquire || !isCurrent(workspace)) return Promise.reject<T>(new HttpFailure('closed'));
    return work();
  };
  const port = createDialogCallPort(
    {
      scope,
      credentials: scope.cabinet.credentials(),
      scopeRevision: scope.cabinet.revision,
      onDenied: session.revoke,
    },
    control,
    (work, signal) => {
      signal.throwIfAborted();
      if (!isCurrent(workspace)) throw new HttpFailure('closed');
      return work();
    },
  );
  return {
    context,
    scope,
    signal: scope.signal,
    direct: true,
    canAcquire,
    canControl: () => canAcquire && isCurrent(workspace),
    port,
  };
}

function Console(props: Target) {
  const [binding] = useState(() => connection(props));
  return <CallConsole binding={binding} />;
}

function target({ workspace, projection, current, consent }: Props, channel: Channel) {
  const responsibility = current.responsibility;
  if (responsibility?.state !== 'active') return null;
  const policy = projection.access.sendPolicy;
  const canAcquire =
    responsibility.owner_user_id === projection.principal.userId &&
    (policy.mode === 'inherit' || policy.accountIds.includes(channel.account_id));
  const context = {
    subject_id: current.subject_id,
    account_id: channel.account_id,
    conversation_id: channel.id,
    session_id: responsibility.session_id,
    client_instance_id: workspace.scope.identity,
    expected_assignment_version: current.assignment_version,
    dialog_generation: current.dialog_generation,
    ...(consent?.account_id === channel.account_id &&
      consent.assignment_version === current.assignment_version && {
        consent_id: consent.consent_id,
        consent_version: consent.consent_version,
      }),
  };
  return { workspace, context, canAcquire };
}

export function Calls(props: Props): React.JSX.Element {
  if (props.channel.kind !== 'direct') return <p>Звонки доступны только в личной переписке.</p>;
  const binding = target(props, props.channel);
  if (!binding) return <p>Для звонков нужна активная сессия диалога.</p>;
  return <Console {...binding} key={JSON.stringify([binding.context, binding.canAcquire])} />;
}
