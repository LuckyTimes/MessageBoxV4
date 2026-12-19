import { useMutation, useQuery } from '@tanstack/react-query';
import { useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import type {
  MessageBoxChannelConsentResponse,
  MessageBoxSessionStateResponse,
} from '@app/contracts';
import {
  completeSessionIntent,
  freezeIntent,
  isAccessDenied,
  isSessionBusy,
  isSessionConflict,
  readDeletionPreview,
  readSessionOptions,
  type DeletionOperation,
  type SessionAction,
  type SessionCommand,
  type SessionChoice,
  type SessionOptions,
  type Completed,
} from '../api/requests';
import type { SessionContext, SessionInvalidation, SessionReplyContext } from '../index';

import { useLifetime } from './use-session-attempt';

type Invalidate = (reason: SessionInvalidation) => void;
type Phase = Exclude<Completed, { kind: 'consent' }> | Readonly<{ kind: 'idle' | 'pending' }>;
export type ControlsInput = Readonly<{
  context: SessionContext;
  contextKey: string;
  isLocked: boolean;
  canExecute: boolean;
  isRevoked: boolean;
  execute: (command: SessionCommand) => Promise<Completed>;
  setLocked: (isLocked: boolean) => void;
  onInvalidate: Invalidate;
}>;
type Controls = Readonly<{
  phase: Phase;
  options: ReturnType<typeof selectOptions>;
  reply: SessionReplyContext | null;
  isPending: boolean;
  canSubmit: boolean;
  isLost: boolean;
  isUnknown: boolean;
  isLoading: boolean;
  error: unknown;
  retryRead: () => void;
  submit: (choice: SessionChoice) => void;
}>;
type PurgePreview = Readonly<{
  preview: SessionOptions['deletion'];
  isLoading: boolean;
  retry: () => void;
}>;
const invalidationReasons: Partial<Record<Phase['kind'], SessionInvalidation>> = {
  changed: 'changed',
  conflict: 'conflict',
  rejected: 'conflict',
  unknown: 'unknown',
};

const refreshFeedback: Partial<Record<Controls['phase']['kind'], string>> = {
  rejected: 'Команда отклонена. Обновите состояние.',
  busy: 'Диалог занят. Перечитайте состояние и подтвердите действие заново.',
  conflict: 'Диалог изменился. Обновите состояние и подтвердите действие заново.',
};

export function refreshMessage({
  phase,
  error,
}: Pick<Controls, 'phase' | 'error'>): string | undefined {
  const status = isSessionBusy(error) ? 'busy' : isSessionConflict(error) ? 'conflict' : phase.kind;
  return refreshFeedback[status];
}

function useAttempt(
  { context, execute, setLocked, onInvalidate }: ControlsInput,
  isUnavailable: boolean,
) {
  const { lifetime, isAborted } = useLifetime(context.scope.signal, isUnavailable);
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });
  const [consent, setConsent] = useState<MessageBoxChannelConsentResponse | null>(null);
  const submitted = useRef(false);
  const hasConsent = useRef(false);
  const { mutateAsync } = useMutation({
    mutationFn: execute,
    retry: false,
    networkMode: 'always',
    gcTime: 0,
  });

  async function submit(
    current: MessageBoxSessionStateResponse,
    choice: SessionChoice,
  ): Promise<void> {
    const signal = lifetime.current;
    if (!signal || signal.aborted || submitted.current) return;
    if (hasConsent.current && choice.kind === 'consent') return;
    const isCurrent = () => !signal.aborted;
    submitted.current = true;
    setLocked(true);
    setPhase({ kind: 'pending' });
    const result = await completeSessionIntent(() =>
      mutateAsync({
        context: { ...context, current },
        intent: freezeIntent(current, choice),
        signal: AbortSignal.any([signal, AbortSignal.timeout(30_000)]),
      }),
    );
    if (!isCurrent()) return;
    if (result.kind !== 'unknown') setLocked(false);
    if (result.kind === 'consent') {
      setConsent(result.consent);
      setPhase({ kind: 'idle' });
      hasConsent.current = true;
      submitted.current = false;
      return;
    }
    setConsent(null);
    setPhase(result);
    const reason = invalidationReasons[result.kind];
    if (reason) onInvalidate(reason);
  }
  return { phase, consent, submit, isAborted };
}

function useAccessLoss(lost: boolean, onInvalidate: Invalidate): void {
  const announce = useEffectEvent(() => {
    onInvalidate('access-lost');
  });
  useLayoutEffect(() => {
    if (lost) announce();
  }, [lost]);
}

function selectAction(
  current: MessageBoxSessionStateResponse,
  isArchived: boolean,
  actorId: string,
): SessionAction | null {
  const { responsibility, current_group_id: groupId } = current;
  if (!responsibility) return null;
  if (isArchived) return responsibility.state === 'none' ? 'resume' : null;
  if (responsibility.state === 'active')
    return responsibility.owner_user_id === actorId ? 'end' : 'claim';
  return groupId === null ? 'claim' : 'start';
}

function claimGroups(
  { current, targets }: SessionOptions['transfer'],
  action: ReturnType<typeof selectAction>,
) {
  if (current.current_group_id !== null || (action !== 'claim' && action !== 'resume')) return null;
  return current.claim_group_ids.map((id) => ({
    id,
    name: targets.find((target) => target.id === id)?.name ?? id,
  }));
}

function selectOptions(options: SessionOptions | null, context: SessionContext) {
  if (!options) return null;
  const { transfer, deletion } = options;
  const { current } = transfer;
  const isArchived = deletion?.archived === true;
  const sessionAction = selectAction(current, isArchived, context.session.principal.userId);
  const targets = isArchived
    ? []
    : transfer.targets.filter(({ id }) => id !== current.current_group_id);
  const channel = context.channel;
  const candidate =
    sessionAction === 'end' && channel
      ? transfer.candidates.find(
          (item) =>
            item.account_id === channel.accountId &&
            item.conversation_id === channel.conversationId,
        )
      : undefined;
  return {
    current,
    isArchived,
    sessionAction,
    claimGroups: claimGroups(transfer, sessionAction),
    targets,
    candidate,
    canPurge: deletion !== null,
    preview: isArchived ? null : deletion,
    requiresConsent: sessionAction === 'end' && transfer.requires_ack,
  };
}

function replyContext(
  channel: SessionContext['channel'],
  options: ReturnType<typeof selectOptions>,
  consent: MessageBoxChannelConsentResponse | null,
): SessionReplyContext | null {
  if (!options?.candidate || !channel || (options.requiresConsent && !consent)) return null;
  const { current, requiresConsent } = options;
  const active = current.responsibility;
  if (active?.state !== 'active') return null;
  return {
    subjectId: current.subject_id,
    subjectVersion: current.subject_version,
    assignmentVersion: current.assignment_version,
    dialogGeneration: current.dialog_generation,
    sessionId: active.session_id,
    accountId: channel.accountId,
    conversationId: channel.conversationId,
    consent: requiresConsent ? consent : null,
  };
}

const readPolicy = {
  retry: (failureCount: number, error: unknown) => failureCount < 1 && isSessionBusy(error),
  gcTime: 0,
  networkMode: 'always',
  refetchOnReconnect: false,
  refetchOnWindowFocus: false,
  refetchOnMount: 'always',
} as const;

export function usePurgePreview(
  context: SessionContext,
  enabled: boolean,
  onInvalidate: Invalidate,
): PurgePreview {
  const query = useQuery({
    ...readPolicy,
    queryKey: [context.scope.identity, 'purge-preview', context.current, context.refreshVersion],
    queryFn: ({ signal }) => readDeletionPreview(context, signal, 'purge'),
    enabled,
  });
  useAccessLoss(isAccessDenied(query.error), onInvalidate);
  const stale = isSessionConflict(query.error) && !isSessionBusy(query.error);
  return {
    preview: enabled && query.isSuccess && !query.isFetching ? query.data : null,
    isLoading: query.isFetching,
    retry: stale ? onInvalidate.bind(null, 'conflict') : () => void query.refetch(),
  };
}

export function useSessionControls(input: ControlsInput): Controls {
  const { context, contextKey, onInvalidate, isLocked, canExecute, isRevoked } = input;
  const query = useQuery({
    ...readPolicy,
    queryKey: [context.scope.identity, 'session-controls', contextKey],
    queryFn: ({ signal }) => readSessionOptions(context, signal),
    enabled: !context.isStale,
  });
  const deniedRead = isRevoked || isAccessDenied(query.error);
  const { phase, consent, submit, isAborted } = useAttempt(input, deniedRead);
  const isLost = isAborted || deniedRead || phase.kind === 'revoked';
  useAccessLoss(isLost, onInvalidate);
  const options = selectOptions(query.isSuccess && !query.isFetching ? query.data : null, context);
  const canSubmit = options !== null && phase.kind === 'idle' && canExecute;
  return {
    phase,
    options,
    isPending: phase.kind === 'pending',
    canSubmit,
    isLost,
    reply: canSubmit ? replyContext(context.channel, options, consent) : null,
    isUnknown: isLocked && phase.kind !== 'pending',
    isLoading: query.isFetching,
    error: query.error,
    retryRead: () => void query.refetch(),
    submit: (choice: SessionChoice) => {
      if (canSubmit && context.scope.canMutate?.() !== false) void submit(options.current, choice);
    },
  };
}

export type SessionConfirmation = 'transfer' | DeletionOperation | 'resume' | 'consent';

export function confirmedChoice(
  modal: Exclude<SessionConfirmation, DeletionOperation>,
  options: NonNullable<ReturnType<typeof selectOptions>>,
  channel: SessionContext['channel'],
  groupId: string,
): SessionChoice | null {
  if (modal === 'transfer') return { kind: 'transfer', groupId };
  if (modal === 'resume')
    return { kind: 'session', action: 'resume', ...(options.claimGroups ? { groupId } : {}) };
  const active = options.current.responsibility;
  return options.candidate && channel && active?.state === 'active'
    ? { kind: 'consent', channel, sessionId: active.session_id }
    : null;
}
