import { skipToken, useQuery, useQueryClient } from '@tanstack/react-query';
import type { MessageBoxSessionStateResponse } from '@app/contracts';
import { useEffect, useEffectEvent, useLayoutEffect, useState } from 'react';
import type {
  ComposerAccess,
  ComposerContext,
  ComposerReplyContext,
  ComposerViewProps,
  PendingSend,
  SendRecovery,
} from '..';

export type ComposerDraft = Readonly<{ text: string; file: File | null }>;
type Draft = ComposerDraft & { revision: symbol };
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

type Entry = Readonly<{ session: string; channel: string; draft: Draft }>;

function channelFence(reply: ComposerReplyContext | null, revision: number | undefined) {
  return (
    reply &&
    JSON.stringify([
      reply.accountId,
      reply.conversationId,
      reply.consent?.consent_id,
      reply.consent?.consent_version,
      revision,
    ])
  );
}

type DraftOwner = Pick<ComposerViewProps, 'context' | 'subjectId'> & {
  lost: boolean;
  reply: ComposerReplyContext | null;
};

function selectedDraft({ context, subjectId, reply }: DraftOwner) {
  return {
    id: subjectId ?? context?.current.subject_id ?? '',
    session: sessionFence(context?.current),
    channel: channelFence(reply, context?.accessRevision),
    denied: context === null,
  };
}

function invalidDraft(
  entry: Entry | undefined,
  { session, channel, denied }: ReturnType<typeof selectedDraft>,
) {
  if (!entry) return false;
  if (denied || (session !== null && session !== entry.session)) return true;
  return channel !== null && channel !== entry.channel;
}

export function useDrafts(input: DraftOwner): DraftBinding {
  const [drafts, setDrafts] = useState(() => new Map<string, Entry>());
  const selection = selectedDraft(input);
  const { id, session, channel } = selection;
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
    // A pending read keeps the entry in memory and withholds it from the editor.
    draft: !lost && !invalid && channel ? stored?.draft : undefined,
    replaceDraft(revision, value) {
      if (value && !channel) return;
      setDrafts((previous) => {
        if (previous.get(id)?.draft.revision !== revision) return previous;
        const next = new Map(previous);
        if (value && session && channel && (value.text || value.file))
          next.set(id, { session, channel, draft: { ...value, revision: Symbol() } });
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

export function useSendRecovery({ scope }: ComposerAccess, refresh: () => void): SendRecovery {
  const client = useQueryClient();
  const { identity, signal } = scope;
  const queryKey = [identity, 'composer-original-send'];
  const { data } = useQuery<PendingSend | null>({
    queryKey,
    queryFn: skipToken,
    gcTime: Infinity,
    structuralSharing: false,
    meta: { retainOnWatchdog: true },
  });

  useLayoutEffect(() => {
    const key = [identity, 'composer-original-send'];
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
  }, [client, identity, signal]);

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
