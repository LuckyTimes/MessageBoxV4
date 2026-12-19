import type { CommandLock } from '../api/requests';
import type { DraftSelection } from './use-draft-selection';
import { skipToken, useQuery, useQueryClient } from '@tanstack/react-query';
import { MessageBoxUuid, type MessageBoxSessionStateResponse } from '@app/contracts';
import { useEffect, useEffectEvent, useLayoutEffect, useState } from 'react';
import type {
  ComposerWorkspaceAccess,
  ComposerContext,
  ComposerReplyContext,
  ComposerViewProps,
  PendingSend,
  SendRecovery,
} from '..';

export type ComposerDraft = Readonly<{ text: string; file: File | null }>;
type Draft = ComposerDraft & { revision: symbol; selection?: { current: DraftSelection | null } };
export type DraftBinding = Readonly<{
  draft: Draft | undefined;
  replaceDraft: (revision: symbol | undefined, value: ComposerDraft | null) => void;
}>;

export function sessionFence(
  current: ComposerContext['current'] | null | undefined,
): string | null {
  return current
    ? JSON.stringify([
        current.subject_id,
        current.current_group_id,
        current.responsibility,
        current.assignment_version,
        current.dialog_generation,
      ])
    : null;
}

type Entry = Readonly<{ session: string; channel: string; consent: string; draft: Draft }>;

export function useCabinetDrafts(signal: AbortSignal): {
  signal: AbortSignal;
  entries: Map<string, Entry>;
  locks: Map<string, CommandLock>;
} {
  const [store] = useState(() => ({
    signal,
    entries: new Map<string, Entry>(),
    locks: new Map<string, CommandLock>(),
  }));
  useLayoutEffect(() => {
    const clear = () => {
      store.entries.clear();
      store.locks.clear();
    };
    signal.addEventListener('abort', clear, { once: true });
    return () => {
      signal.removeEventListener('abort', clear);
      clear();
    };
  }, [signal, store]);
  return store;
}

type DraftOwner = Pick<ComposerViewProps, 'context' | 'subjectId'> & {
  lost: boolean;
  memory?: ReturnType<typeof useCabinetDrafts>;
  reply: ComposerReplyContext | null;
};

function channelFence(context: DraftOwner['context'], reply: ComposerReplyContext | null) {
  const { channel, accessRevision } = context ?? {};
  // Keep the draft visible after a confirmed history read while reply readiness is checked.
  if (!channel || (!reply && accessRevision === undefined)) return null;
  return JSON.stringify([channel.accountId, channel.conversationId, accessRevision]);
}

function selectedDraft({ context, subjectId, reply }: DraftOwner) {
  return {
    id: subjectId ?? context?.current.subject_id ?? '',
    session: sessionFence(context?.current),
    channel: channelFence(context, reply),
    consent: reply && JSON.stringify([reply.consent?.consent_id, reply.consent?.consent_version]),
    denied: context === null,
  };
}

function invalidDraft(
  entry: Entry | undefined,
  { session, channel, consent, denied }: ReturnType<typeof selectedDraft>,
) {
  if (!entry) return false;
  if (denied || (session !== null && session !== entry.session)) return true;
  return (
    (channel !== null && channel !== entry.channel) ||
    (consent !== null && consent !== entry.consent)
  );
}

export function useDrafts(input: DraftOwner): DraftBinding {
  const { memory } = input;
  const [drafts, setDrafts] = useState(() => new Map<string, Entry>(memory?.entries));
  useLayoutEffect(() => {
    if (!memory || memory.signal.aborted) return;
    memory.entries.clear();
    for (const [id, entry] of drafts) memory.entries.set(id, entry);
  }, [drafts, memory]);
  const selection = selectedDraft(input);
  const { id, session, channel, consent } = selection;
  const stored = drafts.get(id);
  const invalid = invalidDraft(stored, selection);
  const lost = input.lost || (selection.denied && !id);
  if (lost && drafts.size) setDrafts(new Map());
  else if (invalid) {
    const next = new Map(drafts);
    next.delete(id);
    setDrafts(next);
  }
  return {
    draft: !lost && !invalid && channel ? stored?.draft : undefined,
    replaceDraft(revision, value) {
      if (value && (!channel || !consent)) return;
      setDrafts((previous) => {
        if (previous.get(id)?.draft.revision !== revision) return previous;
        const next = new Map(previous);
        if (value && session && channel && consent && (value.text || value.file))
          next.set(id, {
            session,
            channel,
            consent,
            draft: {
              ...value,
              revision: Symbol(),
              ...(memory && { selection: { current: null } }),
            },
          });
        else next.delete(id);
        return next;
      });
    },
  };
}

function consentMatches(reply: ComposerReplyContext): boolean {
  const { consent, accountId, assignmentVersion } = reply;
  return (
    !consent ||
    (consent.account_id === accountId && consent.assignment_version === assignmentVersion)
  );
}

function matchesRevision(
  reply: ComposerReplyContext,
  current: MessageBoxSessionStateResponse,
): boolean {
  return (
    reply.subjectId === current.subject_id &&
    reply.subjectVersion === current.subject_version &&
    reply.assignmentVersion === current.assignment_version &&
    reply.dialogGeneration === current.dialog_generation
  );
}

export function currentReply(
  context: ComposerContext,
  sessionId: string,
): ComposerReplyContext | null {
  const { reply, current, channel, isStale } = context;
  if (!reply || !channel || isStale) return null;
  const matches =
    reply.sessionId === sessionId &&
    reply.accountId === channel.accountId &&
    reply.conversationId === channel.conversationId;
  return matches && matchesRevision(reply, current) && consentMatches(reply) ? reply : null;
}

function interruptedByWatchdog(signal: AbortSignal): boolean {
  const reason: unknown = signal.reason;
  return (
    reason instanceof DOMException && reason.name === 'AbortError' && reason.message === 'watchdog'
  );
}

export function useSendRecovery(
  { scope }: ComposerWorkspaceAccess,
  refresh: () => void,
  subjectId?: string,
): SendRecovery {
  const client = useQueryClient();
  const { identity, signal } = scope;
  const queryKey = [identity, 'composer-original-send', ...(subjectId ? [subjectId] : [])];
  const { data } = useQuery<PendingSend | null>({
    queryKey,
    queryFn: skipToken,
    gcTime: Infinity,
    structuralSharing: false,
    meta: { retainOnWatchdog: true },
  });

  useLayoutEffect(() => {
    const key = [identity, 'composer-original-send', ...(subjectId ? [subjectId] : [])];
    function releasePost() {
      if (!interruptedByWatchdog(signal)) return;
      const entry = client.getQueryData<PendingSend | null>(key);
      if (entry?.signal !== signal) return;
      // Preserve the original lookup when the watchdog aborts before POST settles.
      const { original, kind } = entry;
      client.setQueryData(key, { original, kind, posting: false, signal });
    }
    signal.addEventListener('abort', releasePost, { once: true });
    return () => {
      signal.removeEventListener('abort', releasePost);
    };
  }, [client, identity, signal, subjectId]);

  const owned = (entry: PendingSend | null | undefined) =>
    entry && (entry.signal === signal || interruptedByWatchdog(entry.signal)) ? entry : null;
  const pending = owned(data);
  useReconnect(pending?.posting === false, refresh);
  return {
    pending,
    replace(expected, next) {
      if (signal.aborted || owned(client.getQueryData(queryKey)) !== expected) return false;
      if (expected !== next) client.setQueryData(queryKey, next);
      return true;
    },
  };
}

export function isOriginalSelection(
  pending: PendingSend | null,
  reply: ComposerReplyContext | null,
): boolean {
  if (!pending || pending.posting || !reply) return false;
  const { original } = pending;
  return (
    original.subject_id === reply.subjectId &&
    original.account_id === reply.accountId &&
    original.conversation_id === reply.conversationId &&
    original.session_id === reply.sessionId &&
    original.expected_assignment_version === reply.assignmentVersion &&
    original.dialog_generation === reply.dialogGeneration
  );
}

function useReconnect(enabled: boolean, refresh: () => void) {
  const reconnect = useEffectEvent(refresh);
  useEffect(() => {
    if (!enabled) return;
    const online = () => {
      reconnect();
    };
    window.addEventListener('online', online);
    return window.removeEventListener.bind(window, 'online', online);
  }, [enabled]);
}

export function retryTarget(
  access: ComposerWorkspaceAccess,
  retryMessage: ComposerViewProps['retryMessage'],
  reply: ComposerReplyContext | null,
): Pick<NonNullable<ComposerViewProps['retryMessage']>, 'id' | 'status'> | null {
  if (!reply || !retryMessage || !MessageBoxUuid.safeParse(retryMessage.id).success) return null;
  const {
    id,
    account,
    author,
    direction,
    conversation_id: conversationId,
    session_id: sessionId,
    status,
  } = retryMessage;
  const sameChannel = account.id === reply.accountId && conversationId === reply.conversationId;
  const sameActor = author.kind === 'user' && author.user_id === access.session.principal.userId;
  return sameChannel && sameActor && direction === 'outbound' && sessionId === reply.sessionId
    ? { id, status }
    : null;
}

export function ownSession(
  current: MessageBoxSessionStateResponse,
  access: ComposerWorkspaceAccess,
): Extract<MessageBoxSessionStateResponse['responsibility'], { state: 'active' }> | null {
  const owner = current.responsibility;
  return owner?.state === 'active' && owner.owner_user_id === access.session.principal.userId
    ? owner
    : null;
}
