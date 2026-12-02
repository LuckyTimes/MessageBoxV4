import { useMemo, useState, type ReactElement } from 'react';
import type { MessageBoxScopedOutboundPolicyResponse } from '@app/contracts';
import type { ComposerAccess, ComposerContext } from '#features/composer-ui';
import { CallConsole, createLocalCallPort, type CallBinding } from '#features/calls-ui';
import type { SessionReplyContext } from '#features/session-ui';
import type { AccessScope } from '#shared/api';

type CurrentCallsProps = Readonly<{
  scope: AccessScope;
  csrfToken: string;
  reply: SessionReplyContext;
  accessRevision: number;
  clientInstanceId: string;
}>;

function CurrentCalls({
  scope,
  csrfToken,
  reply,
  accessRevision,
  clientInstanceId,
}: CurrentCallsProps): ReactElement {
  const binding = useMemo(
    (): CallBinding => ({
      context: {
        subject_id: reply.subjectId,
        conversation_id: reply.conversationId,
        account_id: reply.accountId,
        session_id: reply.sessionId,
        client_instance_id: clientInstanceId,
        expected_assignment_version: reply.assignmentVersion,
        dialog_generation: reply.dialogGeneration,
        ...(reply.consent && {
          consent_id: reply.consent.consent_id,
          consent_version: reply.consent.consent_version,
        }),
      },
      scope,
      signal: scope.signal,
      direct: true,
      // The cabinet has no scoped directional capability or media readiness projection yet.
      canAcquire: false,
      canControl: () => false,
      capabilities: { incoming: 'unknown', outgoing: 'unknown' },
      port: createLocalCallPort(scope, csrfToken),
    }),
    [scope, csrfToken, reply, clientInstanceId],
  );

  return <CallConsole key={accessRevision} binding={binding} />;
}

type CallsProps = Readonly<{
  access: ComposerAccess;
  context: ComposerContext | null | undefined;
  policy: MessageBoxScopedOutboundPolicyResponse | null;
}>;

export function Calls({
  access: { scope, session },
  context,
  policy,
}: CallsProps): ReactElement | null {
  const [clientInstanceId] = useState(() =>
    globalThis.isSecureContext ? crypto.randomUUID() : null,
  );
  const { reply, accessRevision } = context ?? {};
  if (!clientInstanceId || !reply || accessRevision === undefined) return null;
  if (context?.isStale || scope.signal.aborted || policy?.chatKind !== 'direct') return null;
  return (
    <CurrentCalls
      {...{ scope, reply, accessRevision, clientInstanceId }}
      csrfToken={session.csrfToken}
    />
  );
}
