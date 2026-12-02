import {
  MessageBoxScopedOutboundPolicyQuery,
  MessageBoxScopedOutboundPolicyResponse,
} from '@app/contracts';
import { useQuery } from '@tanstack/react-query';
import { useId, useLayoutEffect, useState } from 'react';
import type { SessionReplyContext } from '#features/session-ui';
import { HttpFailure, requestJson, type AccessScope } from '#shared/api';

function readPolicy(scope: AccessScope, reply: SessionReplyContext, signal: AbortSignal) {
  const { consent } = reply;
  const query = {
    subject_id: reply.subjectId,
    account_id: reply.accountId,
    conversation_id: reply.conversationId,
    session_id: reply.sessionId,
    expected_version: String(reply.subjectVersion),
    expected_assignment_version: String(reply.assignmentVersion),
    dialog_generation: String(reply.dialogGeneration),
    ...(consent && {
      consent_id: consent.consent_id,
      consent_version: String(consent.consent_version),
    }),
  };
  if (!MessageBoxScopedOutboundPolicyQuery.safeParse(query).success)
    throw new HttpFailure('configuration');
  return requestJson({
    endpoint: '/v1/messages/outbound-policy?' + new URLSearchParams(query).toString(),
    schema: MessageBoxScopedOutboundPolicyResponse,
    credentials: { mode: 'local' },
    scope,
    signal,
  });
}

export function accessDenied(error: unknown): boolean {
  return (
    error instanceof HttpFailure &&
    ([401, 403, 404].includes(error.status ?? 0) || error.code === 'SCOPE_CHANGED')
  );
}

function usePolicyEpoch(signal: AbortSignal, key: string): number {
  const [previous, setPrevious] = useState({ signal, key, epoch: 0 });
  if (previous.key === key && previous.signal === signal) return previous.epoch;
  const epoch = previous.epoch + 1;
  setPrevious({ signal, key, epoch });
  return epoch;
}

type PolicyInput = Readonly<{
  scope: AccessScope;
  reply: SessionReplyContext | null;
  refreshVersion: number;
  onAccessLost: () => void;
}>;

export function useOutboundPolicy({ scope, reply, refreshVersion, onAccessLost }: PolicyInput): {
  current: MessageBoxScopedOutboundPolicyResponse | null;
  denied: boolean;
} {
  const instance = useId();
  // Returning to an earlier reply starts a fresh observation, even with identical revisions.
  const epoch = usePolicyEpoch(scope.signal, JSON.stringify([reply, refreshVersion]));
  const enabled = reply !== null && !scope.signal.aborted;
  const result = useQuery({
    queryKey: [scope.identity, 'composer-outbound-policy', instance, epoch],
    enabled,
    queryFn: ({ signal }) => {
      if (!reply) throw new HttpFailure('closed');
      return readPolicy(scope, reply, signal);
    },
    gcTime: 0,
    retry: false,
    networkMode: 'always',
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const { error } = result;
  useLayoutEffect(() => {
    if (error instanceof HttpFailure && (error.status === 401 || error.code === 'SCOPE_CHANGED'))
      onAccessLost();
  }, [error, onAccessLost]);
  return {
    current: enabled && result.isSuccess && !result.isFetching ? result.data : null,
    denied: accessDenied(error),
  };
}
