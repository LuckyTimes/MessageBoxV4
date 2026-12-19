import { skipToken, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLayoutEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { HttpFailure } from '#shared/api';
import type { SessionContext } from '../index';
import { readDeletionOutcome } from '../api/deletion-outcome';
import type { DeletionAttempt } from '../api/deletion-outcome';
import { completeSessionIntent, isAccessDenied, sendSessionIntent } from '../api/requests';
import type { Completed, DeletionOperation, SessionCommand } from '../api/requests';

type DeletionRecord =
  | Readonly<{ kind: 'command'; version: number; generation: number }>
  | Readonly<{ kind: 'unresolved'; attempt: DeletionAttempt }>
  | Readonly<{ kind: 'confirmed'; operation: DeletionOperation }>
  | Readonly<{ kind: 'closed' }>;
type ScopedDeletion = Readonly<{ signal: AbortSignal; record: DeletionRecord }>;

export type OutcomeFeedback = Readonly<{
  busy: boolean;
  message: string;
  read: (() => void) | null;
  confirmation: string | null;
}>;

export function useLifetime(
  scope: AbortSignal,
  isUnavailable: boolean,
): { lifetime: RefObject<AbortSignal | null>; isAborted: boolean } {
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

function useScopedDeletion(context: SessionContext) {
  const client = useQueryClient();
  const { identity, signal } = context.scope;
  const { tenantId, userId, sessionId } = context.session.principal;
  const key = [
    identity,
    'session-deletion-outcome',
    tenantId,
    userId,
    sessionId,
    context.current.subject_id,
  ];
  // The cabinet owns these records across dialog refreshes and clears them on access loss.
  const { data } = useQuery<ScopedDeletion | null>({
    queryKey: key,
    queryFn: skipToken,
    gcTime: Infinity,
    structuralSharing: false,
  });
  const own = (value?: ScopedDeletion | null) => (value?.signal === signal ? value.record : null);
  return {
    entry: own(data),
    replace(expected: DeletionRecord | null, record: DeletionRecord | null): boolean {
      if (signal.aborted || own(client.getQueryData(key)) !== expected) return false;
      if (expected !== record) client.setQueryData(key, record ? { signal, record } : null);
      return true;
    },
  };
}

type DeletionStore = ReturnType<typeof useScopedDeletion>;

async function executeScoped(command: SessionCommand, deletion: DeletionStore): Promise<Completed> {
  const {
    intent,
    context: { current },
  } = command;
  const pending =
    intent.endpoint === 'deletion-commands'
      ? ({
          kind: 'unresolved',
          attempt: {
            body: intent.body,
            before: {
              subject_id: current.subject_id,
              subject_version: current.subject_version,
              assignment_version: current.assignment_version,
              dialog_generation: current.dialog_generation,
            },
          },
        } as const)
      : null;
  if (!pending && command.context.scope.cabinet) return executeCabinet(command, deletion);
  if (!deletion.replace(deletion.entry, pending)) throw new HttpFailure('closed');
  if (!pending) return sendSessionIntent(command);

  const result = await completeSessionIntent(() => sendSessionIntent(command));
  if (!command.signal.aborted && result.kind !== 'unknown') {
    deletion.replace(pending, result.kind === 'revoked' ? { kind: 'closed' } : null);
  }
  return result;
}

// Preserve the lock across navigation until the server confirms a new version.
function unresolvedCommand(entry: DeletionRecord | null, { current }: SessionContext) {
  return (
    entry?.kind === 'command' &&
    entry.generation === current.dialog_generation &&
    current.subject_version <= entry.version
  );
}

async function executeCabinet(command: SessionCommand, store: DeletionStore): Promise<Completed> {
  const { current } = command.context;
  const pending = {
    kind: 'command',
    version: current.subject_version,
    generation: current.dialog_generation,
  } as const;
  if (unresolvedCommand(store.entry, command.context) || !store.replace(store.entry, pending))
    throw new HttpFailure('closed');
  const result = await completeSessionIntent(() => sendSessionIntent(command));
  if (result.kind !== 'unknown' && result.kind !== 'changed') store.replace(pending, null);
  return result;
}

async function lookup(
  context: SessionContext,
  attempt: DeletionAttempt,
  signal: AbortSignal,
): Promise<DeletionRecord | null> {
  try {
    const operation = await readDeletionOutcome(
      context,
      attempt,
      AbortSignal.any([signal, AbortSignal.timeout(30_000)]),
    );
    return { kind: 'confirmed', operation };
  } catch (error) {
    return isAccessDenied(error) ? { kind: 'closed' } : null;
  }
}

const confirmedMessages = {
  archive: 'Архивирование подтверждено.',
  purge: 'Очистка истории подтверждена.',
};
const unknownMessage = 'Исход команды неизвестен. Для нового действия нужна серверная сверка.';
const outcomeMessages = {
  idle: unknownMessage,
  reading: 'Проверяем исход удаления.',
  failed: 'Исход команды неизвестен. Сервер не подтвердил результат.',
  confirmed: unknownMessage,
};

function useDeletionLookup(
  context: SessionContext,
  deletion: DeletionStore,
  onConfirmed: () => void,
) {
  const [status, setStatus] = useState<'idle' | 'reading' | 'failed' | 'confirmed'>('idle');
  const { entry } = deletion;
  const scope = context.scope.signal;
  const { lifetime } = useLifetime(scope, entry?.kind === 'closed');
  const reading = useRef(false);

  async function read(pending: Extract<DeletionRecord, { kind: 'unresolved' }>) {
    const signal = lifetime.current;
    if (!signal || signal.aborted || reading.current) return;
    const isCurrent = () => !signal.aborted && !scope.aborted;
    reading.current = true;
    setStatus('reading');
    const result = await lookup(context, pending.attempt, signal);
    reading.current = false;
    if (!isCurrent()) return;
    if (!result) {
      setStatus('failed');
      return;
    }
    if (!deletion.replace(pending, result)) return;
    if (result.kind === 'confirmed') {
      setStatus('confirmed');
      onConfirmed();
    }
  }

  const canRead = !context.isStale && context.session.principal.role === 'tenant_admin';
  const feedback: OutcomeFeedback = {
    busy: status === 'reading',
    message: outcomeMessages[status],
    read:
      canRead && entry?.kind === 'unresolved'
        ? () => {
            void read(entry);
          }
        : null,
    confirmation: entry?.kind === 'confirmed' ? confirmedMessages[entry.operation] : null,
  };
  return { feedback, isRefreshing: status === 'confirmed' };
}

type SessionAttempt = Readonly<{
  feedback: OutcomeFeedback;
  isRefreshing: boolean;
  isUnresolved: boolean;
  isRevoked: boolean;
  execute: (command: SessionCommand) => Promise<Completed>;
  revoke: () => void;
}>;

export function useSessionAttempt(
  context: SessionContext,
  onConfirmed: () => void,
): SessionAttempt {
  const deletion = useScopedDeletion(context);
  const { entry } = deletion;
  const { feedback, isRefreshing } = useDeletionLookup(context, deletion, onConfirmed);
  return {
    feedback,
    isRefreshing,
    isUnresolved: entry?.kind === 'unresolved' || unresolvedCommand(entry, context),
    isRevoked: entry?.kind === 'closed',
    execute: (command) => executeScoped(command, deletion),
    revoke: () => {
      if (entry && entry.kind !== 'closed') deletion.replace(entry, { kind: 'closed' });
    },
  };
}
