import { useId, useMemo, useState, useSyncExternalStore, type ReactElement } from 'react';
import { useQuery, useQueryClient, type QueryCache } from '@tanstack/react-query';
import { useLocation } from 'react-router';
import {
  MessageBoxContactDetailsParams,
  type MessageBoxContactDetailsResponse,
  MessageBoxSessionStateResponse,
  MessageBoxTransferStateResponse,
  MessageBoxUuid,
  type MessageBoxScopedOutboundPolicyResponse,
} from '@app/contracts';
import type { ComposerAccess, ComposerContext } from '#features/composer-ui';
import { CallConsole, createLocalCallPort, type CallBinding } from '#features/calls-ui';
import type { SessionReplyContext } from '#features/session-ui';
import { HttpFailure, requestContactJson } from '#shared/api';

type CurrentCallsProps = Readonly<{
  access: ComposerAccess;
  reply: SessionReplyContext;
  operator: boolean;
  clientInstanceId: string;
}>;

function CurrentCalls({
  access: {
    scope,
    session: { csrfToken },
  },
  reply,
  operator,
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
      canAcquire: operator,
      canControl: () => operator && scope.canMutate?.() !== false,
      port: createLocalCallPort(scope, csrfToken),
    }),
    [scope, csrfToken, reply, clientInstanceId, operator],
  );
  return <CallConsole binding={binding} />;
}

type CallsProps = Readonly<{
  access: ComposerAccess;
  context: ComposerContext | null | undefined;
  policy: MessageBoxScopedOutboundPolicyResponse | null;
}>;

function ownsSelection(context: ComposerContext, reply: SessionReplyContext, userId: string) {
  const { current, channel } = context;
  const active = current.responsibility;
  return (
    active?.state === 'active' &&
    active.owner_user_id === userId &&
    active.session_id === reply.sessionId &&
    channel?.accountId === reply.accountId &&
    channel.conversationId === reply.conversationId &&
    sameDialog(current, reply)
  );
}

function sameDialog(current: ComposerContext['current'], reply: SessionReplyContext) {
  return (
    current.subject_id === reply.subjectId &&
    current.subject_version === reply.subjectVersion &&
    current.assignment_version === reply.assignmentVersion &&
    current.dialog_generation === reply.dialogGeneration
  );
}

function matchesConsent({ consent, accountId, assignmentVersion }: SessionReplyContext) {
  return (
    !consent ||
    (consent.account_id === accountId && consent.assignment_version === assignmentVersion)
  );
}

type Current = ComposerContext['current'];
type ReaderProps = Readonly<{
  access: ComposerAccess;
  clientInstanceId: string;
  current: Current;
  sessionId: string;
  accountId: string;
}>;

// The composer drops its reply context when the current operator has no
// eligible sender. Only consider an active, completed selection in this scope.
function observed(cache: QueryCache, queryKey: readonly unknown[]): unknown {
  const matches = cache.findAll({ queryKey, type: 'active' });
  const [query] = matches;
  if (matches.length !== 1 || !query) return;
  const { state } = query;
  if (state.status === 'success' && state.fetchStatus === 'idle' && !state.isInvalidated)
    return state.data;
  return undefined;
}

function readOnlySelection(
  cache: QueryCache,
  access: ComposerAccess,
  subject: string,
  accountId: string,
): unknown {
  const { identity } = access.scope;
  const value = observed(cache, [identity, 'inbox-subject', subject]);
  const parsed = MessageBoxSessionStateResponse.safeParse(value);
  if (!parsed.success || parsed.data.subject_id !== subject) return;
  const current = parsed.data;
  if (current.responsibility?.state !== 'active') return;
  if (current.responsibility.owner_user_id !== access.session.principal.userId) return value;
  const revision = [
    subject,
    current.subject_version,
    current.assignment_version,
    current.dialog_generation,
  ];
  const channels = observed(cache, [identity, 'session-channels', revision]);
  const candidates = MessageBoxTransferStateResponse.shape.candidates.safeParse(channels);
  if (candidates.success && !candidates.data.some((row) => row.account_id === accountId))
    return value;
  return undefined;
}

function Reader({
  access,
  clientInstanceId,
}: {
  access: ComposerAccess;
  clientInstanceId: string;
}): ReactElement | null {
  const { pathname, search } = useLocation();
  const subject = /^\/messages\/([^/]+)\/?$/u.exec(pathname)?.[1]?.toLowerCase() ?? '';
  const accountId = new URLSearchParams(search).get('channel')?.toLowerCase() ?? '';
  const cache = useQueryClient().getQueryCache();
  const value = useSyncExternalStore(
    (listener) => cache.subscribe(listener),
    () => readOnlySelection(cache, access, subject, accountId),
  );
  const parsed = MessageBoxSessionStateResponse.safeParse(value);
  if (!parsed.success || !MessageBoxUuid.safeParse(accountId).success) return null;
  const current = parsed.data;
  const active = current.responsibility;
  if (active?.state !== 'active') return null;
  return (
    <ReaderChannel
      {...{ access, clientInstanceId, current, accountId }}
      sessionId={active.session_id}
    />
  );
}

function confirmsSession(
  { current, sessionId }: ReaderProps,
  contact: Omit<MessageBoxContactDetailsResponse, 'phones'>,
): boolean {
  return (
    contact.id === current.subject_id &&
    contact.subject_version === current.subject_version &&
    contact.dialog_generation === current.dialog_generation &&
    contact.assignment_version === current.assignment_version &&
    contact.responsibility?.state === 'active' &&
    contact.responsibility.session_id === sessionId &&
    current.responsibility?.state === 'active' &&
    contact.responsibility.owner_user_id === current.responsibility.owner_user_id
  );
}

async function readChannel(
  props: ReaderProps,
  signal: AbortSignal,
): Promise<SessionReplyContext | null> {
  const { current, accountId, sessionId, access } = props;
  const params = MessageBoxContactDetailsParams.parse({ id: current.subject_id });
  const result = await requestContactJson({
    endpoint: '/v1/contacts/' + params.id,
    responseKind: 'details',
    credentials: { mode: 'local' },
    scope: access.scope,
    signal,
  });
  if (result.kind !== 'details' || !confirmsSession(props, result.contact.metadata))
    throw new HttpFailure('protocol');
  const matches = result.contact.metadata.conversations.filter(
    (row) => row.kind === 'direct' && row.account_id === accountId,
  );
  const [selected] = matches;
  if (matches.length !== 1 || !selected) return null;
  return {
    subjectId: current.subject_id,
    subjectVersion: current.subject_version,
    assignmentVersion: current.assignment_version,
    dialogGeneration: current.dialog_generation,
    sessionId,
    accountId,
    conversationId: selected.id,
    consent: null,
  };
}

function ReaderChannel(props: ReaderProps): ReactElement | null {
  const { access, clientInstanceId, accountId, current } = props;
  const instance = useId();
  const result = useQuery({
    queryKey: [access.scope.identity, 'call-channel', instance, current, accountId],
    queryFn: ({ signal }) => readChannel(props, signal),
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  if (result.isError) return <p role="status">Не удалось подтвердить канал звонков.</p>;
  if (!result.isSuccess || !result.data || result.isFetching) return null;
  return <CurrentCalls {...{ access, clientInstanceId }} reply={result.data} operator={false} />;
}

export function Calls({ access, context, policy }: CallsProps): ReactElement | null {
  const [clientInstanceId] = useState(() =>
    globalThis.isSecureContext ? crypto.randomUUID() : null,
  );
  if (!clientInstanceId || access.scope.signal.aborted || context === undefined) return null;
  if (!context?.channel) return <Reader {...{ access, clientInstanceId }} />;
  if (context.accessRevision === undefined) return null;
  return (
    <Operator key={context.accessRevision} {...{ access, context, policy, clientInstanceId }} />
  );
}

function Operator({
  access,
  context,
  policy,
  clientInstanceId,
}: CallsProps & { context: ComposerContext; clientInstanceId: string }): ReactElement | null {
  const { reply } = context;
  if (context.isStale || !reply || !policy) return null;
  if (policy.chatKind !== 'direct') return <p>Звонки доступны в личном диалоге.</p>;
  if (!ownsSelection(context, reply, access.session.principal.userId) || !matchesConsent(reply))
    return null;
  return <CurrentCalls {...{ access, reply, clientInstanceId }} operator />;
}
