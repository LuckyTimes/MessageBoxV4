import { MessageBoxTransferStateResponse } from '@app/contracts';
import { useQuery } from '@tanstack/react-query';
import { useCallback, useEffectEvent, useLayoutEffect, type ReactElement } from 'react';
import {
  isSessionBusy,
  SessionView,
  type SessionContext,
  type SessionInvalidation,
  type SessionReplyContext,
  type SessionViewProps,
} from '#features/session-ui';
import { HttpFailure, requestJson } from '#shared/api';
import { State } from '#shared/ui';

export type SessionPageProps = Pick<SessionContext, 'scope' | 'session' | 'refreshVersion'> &
  Pick<SessionViewProps, 'renderActions'> &
  Readonly<{
    current: SessionContext['current'] | null;
    accountFilter: string;
    refresh: () => void;
    onAccessLost: () => void;
    onModalChange?: (open: boolean) => void;
    onReplyChange?: (context: SessionContext, reply: SessionReplyContext | null) => void;
  }>;

type Candidates = Readonly<MessageBoxTransferStateResponse['candidates']>;

function subjectRevision(current: SessionContext['current']) {
  return [
    current.subject_id,
    current.subject_version,
    current.assignment_version,
    current.dialog_generation,
  ];
}

async function readCandidates(
  scope: SessionContext['scope'],
  current: SessionContext['current'],
  signal: AbortSignal,
): Promise<Candidates> {
  const state = await requestJson({
    endpoint: '/v1/subjects/' + encodeURIComponent(current.subject_id) + '/transfer-state',
    schema: MessageBoxTransferStateResponse,
    scope,
    signal,
    credentials: { mode: 'local' },
  });
  const expected = subjectRevision(current);
  if (subjectRevision(state.current).some((value, index) => value !== expected[index])) {
    throw new HttpFailure('protocol', 409);
  }
  return state.candidates;
}

function useChannels({ scope, session, current, refreshVersion, onAccessLost }: SessionPageProps) {
  const responsibility = current?.responsibility;
  const ownsSession =
    responsibility?.state === 'active' && responsibility.owner_user_id === session.principal.userId;
  const result = useQuery({
    queryKey: [
      scope.identity,
      'session-channels',
      current ? subjectRevision(current) : null,
      refreshVersion,
    ],
    queryFn: ({ signal }) => {
      if (!current) throw new HttpFailure('closed');
      return readCandidates(scope, current, signal);
    },
    enabled: ownsSession && !scope.signal.aborted,
    gcTime: 0,
    retry: (failureCount, error) => failureCount < 1 && isSessionBusy(error),
    networkMode: 'always',
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
  });
  const isAccessLost =
    result.error instanceof HttpFailure && [401, 403, 404].includes(result.error.status ?? 0);
  useLayoutEffect(() => {
    if (isAccessLost) onAccessLost();
  }, [isAccessLost, onAccessLost]);
  return {
    candidates: result.isSuccess ? result.data : [],
    isAccessLost,
    isLoading: result.isFetching,
    isChecked: result.isSuccess && !result.isFetching,
  };
}

function selectChannel(candidates: Candidates, accountFilter: string): SessionContext['channel'] {
  const accountId = accountFilter.toLowerCase();
  const matches = accountId
    ? candidates.filter(({ account_id: id }) => id.toLowerCase() === accountId)
    : candidates;
  const [selected] = matches;
  if (matches.length !== 1 || !selected) return null;
  return {
    accountId: selected.account_id,
    conversationId: selected.conversation_id,
    label: 'Аккаунт ' + selected.account_id,
  };
}

function ReplyUpdate({
  context,
  reply,
  publish,
}: {
  context: SessionContext;
  reply: SessionReplyContext | null;
  publish: NonNullable<SessionPageProps['onReplyChange']>;
}): null {
  const { current, refreshVersion, channel } = context;
  const selection = JSON.stringify([channel, reply]);
  const announce = useEffectEvent(() => {
    publish(context, reply);
  });
  useLayoutEffect(() => {
    announce();
  }, [current, refreshVersion, selection]);
  return null;
}

function replyActions(
  context: SessionContext | null,
  isChecked: boolean,
  { renderActions, onReplyChange }: SessionPageProps,
): SessionViewProps['renderActions'] {
  if (!context || !isChecked || !onReplyChange) return renderActions;
  return (reply) => (
    <>
      {renderActions?.(reply)}
      <ReplyUpdate context={context} reply={reply} publish={onReplyChange} />
    </>
  );
}

export function Page(props: SessionPageProps): ReactElement {
  const {
    scope,
    session,
    current,
    refreshVersion,
    refresh,
    onAccessLost,
    accountFilter,
    onModalChange,
  } = props;
  const { candidates, isAccessLost, isLoading, isChecked } = useChannels(props);
  const confirmationRef = useCallback(
    (content: HTMLDivElement | null) => {
      onModalChange?.(content !== null);
    },
    [onModalChange],
  );
  const context =
    current && !isAccessLost && !isLoading && !scope.signal.aborted
      ? {
          scope,
          session,
          current,
          refreshVersion,
          channel: selectChannel(candidates, accountFilter),
          isStale: false,
        }
      : null;
  function invalidate(reason: SessionInvalidation): void {
    if (reason === 'access-lost') onAccessLost();
    else refresh();
  }
  return (
    <>
      {isLoading && <State kind="loading" message="Проверяем исходящие каналы." />}
      <div hidden={context === null}>
        <SessionView
          context={context}
          onInvalidate={invalidate}
          renderActions={replyActions(context, isChecked, props)}
          confirmationRef={confirmationRef}
        />
      </div>
    </>
  );
}
