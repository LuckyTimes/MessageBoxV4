import { useMutation, useQuery } from '@tanstack/react-query';
import { useLayoutEffect, useRef, useState } from 'react';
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
  readSessionOptions,
  sendSessionIntent,
  sessionContextKey,
  sessionSubjectKey,
} from '../api/requests';
import type {
  SessionAction,
  SessionChoice,
  SessionContext,
  SessionOptions,
  Completed,
} from '../api/requests';

export type SessionInvalidation = 'changed' | 'conflict' | 'unknown' | 'access-lost';
export type SessionReplyContext = Readonly<{
  subjectId: string;
  subjectVersion: number;
  assignmentVersion: number;
  dialogGeneration: number;
  sessionId: string;
  accountId: string;
  conversationId: string;
  consent: MessageBoxChannelConsentResponse | null;
}>;

type Invalidate = (reason: SessionInvalidation) => void;
type Phase = Exclude<Completed, { kind: 'consent' }> | Readonly<{ kind: 'idle' | 'pending' }>;
type ControlsInput = Readonly<{
  context: SessionContext;
  contextKey: string;
  isLocked: boolean;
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
  readConflict: boolean;
  retryRead: () => void;
  submit: (choice: SessionChoice) => void;
}>;

const commandTimeoutMs = 30_000;
const invalidationReasons: Partial<Record<Phase['kind'], SessionInvalidation>> = {
  changed: 'changed',
  conflict: 'conflict',
  rejected: 'conflict',
  unknown: 'unknown',
};

function useLifetime(scope: AbortSignal, isUnavailable: boolean) {
  const lifetime = useRef<AbortSignal | null>(null);
  const [isAborted, setAborted] = useState(scope.aborted);
  useLayoutEffect(() => {
    const controller = new AbortController();
    const abort = () => {
      controller.abort();
      setAborted(true);
    };
    if (isUnavailable || scope.aborted) controller.abort();
    lifetime.current = controller.signal;
    scope.addEventListener('abort', abort, { once: true });
    return () => {
      controller.abort();
      scope.removeEventListener('abort', abort);
    };
  }, [scope, isUnavailable]);
  return { lifetime, isAborted };
}

function useAttempt({ context, setLocked, onInvalidate }: ControlsInput, isUnavailable: boolean) {
  const { lifetime, isAborted } = useLifetime(context.scope.signal, isUnavailable);
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });
  const [consent, setConsent] = useState<MessageBoxChannelConsentResponse | null>(null);
  const submitted = useRef(false);
  const hasConsent = useRef(false);
  const { mutateAsync, reset } = useMutation({
    mutationFn: sendSessionIntent,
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
        signal: AbortSignal.any([signal, AbortSignal.timeout(commandTimeoutMs)]),
      }),
    );
    if (!isCurrent()) return;
    reset();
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
  const notified = useRef(false);
  useLayoutEffect(() => {
    if (lost && !notified.current) {
      notified.current = true;
      onInvalidate('access-lost');
    }
  }, [lost, onInvalidate]);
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
  action: SessionAction | null,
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
    preview: deletion?.available_operations.includes('archive') && !isArchived ? deletion : null,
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

function useOptions({ context, contextKey }: ControlsInput) {
  return useQuery({
    queryKey: ['session-controls', contextKey],
    queryFn: ({ signal }) => readSessionOptions(context, signal),
    enabled: !context.isStale && !context.scope.signal.aborted,
    retry: (failureCount, error) => failureCount < 1 && isSessionBusy(error),
    gcTime: 0,
    networkMode: 'always',
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
    refetchOnMount: 'always',
  });
}

export function useSessionControls(input: ControlsInput): Controls {
  const { context, onInvalidate, isLocked } = input;
  const query = useOptions(input);
  const deniedRead = isAccessDenied(query.error);
  const { phase, consent, submit, isAborted } = useAttempt(input, deniedRead);
  const isLost = isAborted || phase.kind === 'revoked' || deniedRead;
  useAccessLoss(isLost, onInvalidate);
  const options = selectOptions(query.isSuccess && !query.isFetching ? query.data : null, context);
  const canSubmit = options !== null && phase.kind === 'idle' && !isLocked;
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
    readConflict: context.isStale || isSessionConflict(query.error),
    retryRead: () => void query.refetch(),
    submit: (choice) => {
      if (canSubmit) void submit(options.current, choice);
    },
  };
}

export type SessionConfirmation = 'transfer' | 'archive' | 'resume' | 'consent';

function consentChoice(
  current: MessageBoxSessionStateResponse,
  channel: SessionContext['channel'],
): SessionChoice | null {
  const active = current.responsibility;
  if (!channel || active?.state !== 'active') return null;
  return { kind: 'consent', channel, sessionId: active.session_id };
}

export function confirmedChoice(
  modal: SessionConfirmation,
  options: NonNullable<Controls['options']>,
  channel: SessionContext['channel'],
  groupId: string,
): SessionChoice | null {
  switch (modal) {
    case 'transfer':
      return { kind: 'transfer', groupId };
    case 'resume':
      return { kind: 'session', action: 'resume', ...(options.claimGroups ? { groupId } : {}) };
    case 'archive':
      return (
        options.preview && { kind: 'archive', deletionVersion: options.preview.deletion_version }
      );
    case 'consent':
      return options.candidate ? consentChoice(options.current, channel) : null;
  }
}

export function useSessionInput(
  context: SessionContext | null,
  onInvalidate: Invalidate,
): ControlsInput | null {
  const [locked, setLocked] = useState<ReadonlySet<string>>(() => new Set());
  if (!context) return null;
  const key = sessionSubjectKey(context);
  return {
    context,
    onInvalidate,
    contextKey: sessionContextKey(context),
    isLocked: locked.has(key),
    setLocked: (value) => {
      setLocked((previous) => {
        const next = new Set(previous);
        if (value) next.add(key);
        else next.delete(key);
        return next;
      });
    },
  };
}
