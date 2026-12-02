import type { MessageBoxDeliveryResponse } from '@app/contracts';
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import {
  canRetry,
  commandFailure,
  deliveryKey,
  executeCommand,
  fileProblem,
  readDelivery,
  readOriginalSend,
  retryHasAdvanced,
  retryIntent,
  validateDraft,
} from '../api/requests';
import type {
  CommandIntent,
  CommandResult,
  ConfirmedCommand,
  OriginalSend,
  WriteFailure,
} from '../api/requests';
import type { EditorInput, PendingSend, PreparedVoice } from '..';
import type { ComposerDraft } from './scoped-state';

type Notice =
  | Exclude<WriteFailure, 'access-lost' | 'unknown'>
  | 'read-failed'
  | { status: MessageBoxDeliveryResponse['status'] };
type Stage = 'voice-prepare' | 'prepare' | 'send' | 'retry' | 'read';
type ReadFact = Readonly<{ fence: string; delivery: MessageBoxDeliveryResponse }>;
const empty: ComposerDraft = { text: '', file: null };
const timeoutMs = 30_000;

function useFlight(scope: AbortSignal) {
  const active = useRef(false);
  const lifetime = useRef<AbortSignal | null>(null);
  const [stage, setStage] = useState<Stage | null>(null);
  useLayoutEffect(() => {
    const controller = new AbortController();
    lifetime.current = AbortSignal.any([scope, controller.signal]);
    return controller.abort.bind(controller);
  }, [scope]);

  function start(nextStage: Stage) {
    const live = lifetime.current;
    if (active.current || !live || live.aborted) return null;
    active.current = true;
    setStage(nextStage);
    return {
      live,
      signal: AbortSignal.any([live, AbortSignal.timeout(timeoutMs)]),
      finish: () => {
        active.current = false;
        if (!live.aborted) setStage(null);
      },
    };
  }
  return { stage, start, setStage };
}

function useEpoch(key: string | null): string | null {
  const [previous, setPrevious] = useState({ key, epoch: 0 });
  if (previous.key !== key) setPrevious({ key, epoch: previous.epoch + 1 });
  return key === null ? null : JSON.stringify([key, previous.epoch]);
}

function useRuntime(input: EditorInput) {
  const lock = input.locks.get(input.subjectId);
  const fence = useEpoch(input.writeKey);
  const original = input.canReadOriginal ? input.recovery.pending : null;
  const readKey = input.recovery.pending
    ? original && JSON.stringify(['original-send', input.refreshVersion])
    : deliveryKey(fence, input.retryMessage, lock);
  const readFence = useEpoch(readKey);
  const latest = useRef({ input, fence, readFence });
  useLayoutEffect(() => {
    latest.current = { input, fence, readFence };
  });
  const isConflict = lock?.kind === 'conflict' && input.refreshVersion <= lock.refreshVersion;
  return { fence, lock, original, readFence, latest, isConflict };
}

type Runtime = ReturnType<typeof useRuntime>;
type Flight = ReturnType<typeof useFlight>;

function useFeedback({ latest }: Runtime) {
  const [notice, setNotice] = useState<Notice | null>(null);
  function showFailure(failure: WriteFailure | 'read-failed') {
    const { onInvalidate, refreshVersion, subjectId, locks } = latest.current.input;
    if (failure === 'access-lost' || failure === 'unknown') {
      onInvalidate?.(failure);
      return;
    }
    if (failure === 'conflict') {
      if (locks.get(subjectId)?.kind !== 'retry')
        locks.set(subjectId, { kind: 'conflict', refreshVersion });
      onInvalidate?.(failure);
    }
    setNotice(failure);
  }
  function confirm(command: ConfirmedCommand, pending?: PendingSend | null) {
    const draftRevision = pending?.draftRevision;
    const { onConfirmed, onInvalidate, replaceDraft } = latest.current.input;
    if (draftRevision) replaceDraft(draftRevision, null);
    setNotice({ status: command.response.status });
    onConfirmed?.(command);
    onInvalidate?.('changed');
  }
  return { notice, setNotice, confirm, showFailure };
}

function useDeliveryReader({ input, runtime, flight, feedback }: Operations) {
  const { readFence, latest, original } = runtime;
  const [fact, setFact] = useState<ReadFact | null>(null);
  const clear = setFact.bind(null, null);

  function review() {
    const target = original ?? input.retryMessage;
    if (!target || !readFence || latest.current.readFence !== readFence) return;
    if (original && !input.recovery.replace(original, original)) return;
    const attempt = flight.start('read');
    if (!attempt) return;
    const isCurrent = () => !attempt.live.aborted && latest.current.readFence === readFence;
    const connection = { access: input.access, signal: attempt.signal };
    const inspect = async () => {
      if ('original' in target) {
        if (input.access.scope.canMutate?.() === false) return;
        const response = await readOriginalSend(connection, target.original);
        if (isCurrent() && response.status !== 'unknown' && input.recovery.replace(target, null))
          feedback.confirm({ kind: 'send', response }, target);
        return;
      }
      const delivery = await readDelivery(connection, target.id);
      if (!isCurrent()) return;
      const { locks, subjectId } = input;
      if (retryHasAdvanced(locks.get(subjectId), delivery)) locks.delete(subjectId);
      setFact({ fence: readFence, delivery });
    };
    clear();
    feedback.setNotice(null);
    void inspect()
      .catch((error: unknown) => {
        if (!isCurrent()) return;
        const failure = commandFailure(error, !!original);
        if (!original) feedback.showFailure(failure === 'unknown' ? 'read-failed' : failure);
        else if (failure === 'access-lost' && input.recovery.replace(original, null))
          feedback.showFailure(failure);
      })
      .finally(attempt.finish);
  }

  const checked = useRef<string | null>(null);
  const recheck = useEffectEvent(() => {
    if (!original || !readFence || checked.current === readFence || flight.stage !== null) return;
    checked.current = readFence;
    review();
  });
  useEffect(() => {
    if (original && readFence) queueMicrotask(recheck);
  }, [original, readFence, flight.stage]);

  return { clear, review, delivery: readFence && fact?.fence === readFence ? fact.delivery : null };
}

type Operations = Readonly<{
  input: EditorInput;
  runtime: Runtime;
  flight: Flight;
  feedback: ReturnType<typeof useFeedback>;
}>;

function beginWrite(
  { input, runtime, flight }: Operations,
  intent: CommandIntent,
  original: OriginalSend | null,
  post: { pending: PendingSend | null },
): boolean {
  const { fence, latest, readFence } = runtime;
  if (latest.current.fence !== fence) return false;
  if (intent.kind === 'retry' && latest.current.readFence !== readFence) return false;
  if (original) {
    const { signal } = input.access.scope;
    const draftRevision =
      intent.kind === 'send' && !intent.prepared ? input.draft?.revision : undefined;
    const pending: PendingSend = { kind: 'send', original, posting: true, signal, draftRevision };
    if (!input.recovery.replace(null, pending)) return false;
    post.pending = pending;
  } else if (intent.kind === 'retry') input.locks.set(input.subjectId, intent);
  flight.setStage(intent.kind);
  return true;
}

function finishWrite(
  { input, feedback }: Operations,
  pending: PendingSend | null,
  result: CommandResult,
  live: AbortSignal,
) {
  const unknown = result.kind === 'failed' && result.failure === 'unknown';
  if (pending) {
    const next = live.aborted || unknown ? { ...pending, posting: false } : null;
    if (!input.recovery.replace(pending, next)) return true;
  }
  if (live.aborted) return !!pending;
  if (result.kind === 'superseded') {
    feedback.showFailure('conflict');
    return;
  }
  if (!unknown) input.locks.delete(input.subjectId);
  if (result.kind === 'failed') {
    feedback.showFailure(result.failure);
    return unknown;
  }
  feedback.confirm(result, pending);
  return true;
}

async function write(writer: Operations, intent: CommandIntent) {
  const { input, runtime, flight, feedback } = writer;
  const { access, reply, prepareDocument } = input;
  if (!reply || runtime.latest.current.fence !== runtime.fence) return;
  const attempt = flight.start(intent.kind === 'send' && intent.file ? 'prepare' : intent.kind);
  if (!attempt) return;
  const prepared = intent.kind === 'send' ? intent.prepared : undefined;
  const live = prepared ? AbortSignal.any([attempt.live, prepared.signal]) : attempt.live;
  feedback.setNotice(null);
  const post: { pending: PendingSend | null } = { pending: null };
  try {
    const result = await executeCommand({
      access,
      signal: AbortSignal.any([attempt.signal, live]),
      reply,
      intent,
      prepareDocument,
      begin: (original) => beginWrite(writer, intent, original, post),
    });
    return finishWrite(writer, post.pending, result, live);
  } finally {
    attempt.finish();
  }
}

function useCommands(input: EditorInput) {
  const runtime = useRuntime(input);
  const { fence, lock, readFence, isConflict } = runtime;
  const flight = useFlight(input.access.scope.signal);
  const feedback = useFeedback(runtime);
  const operations = { input, runtime, flight, feedback };
  const reader = useDeliveryReader(operations);
  const unresolved = input.recovery.pending ?? (lock?.kind === 'retry' ? lock : null);
  const idle = flight.stage === null && !isConflict;
  const maySend = idle && !!fence && !unresolved;
  const mayReview = idle && !!readFence;
  const mayRetry = maySend && canRetry(reader.delivery, input.retryMessage);
  function activate(intent: CommandIntent) {
    reader.clear();
    return write(operations, intent);
  }

  return {
    stage: flight.stage,
    notice: feedback.notice,
    isConflict,
    unresolved,
    delivery: reader.delivery,
    mayReview,
    mayRetry,
    maySend,
    review: reader.review,
    prepareVoice: () => (maySend ? flight.start('voice-prepare') : null),
    send: (value: ComposerDraft | PreparedVoice) => {
      if (!maySend) return;
      if ('file' in value)
        return activate({ kind: 'send', text: value.text.trim(), file: value.file });
      if (value.signal.aborted) return;
      return activate({ kind: 'send', text: '', file: null, prepared: value });
    },
    retry: () => {
      if (mayRetry && reader.delivery) void activate(retryIntent(reader.delivery));
    },
  };
}

function useEditor(input: EditorInput) {
  const draft = input.draft ?? empty;
  const revision = input.draft?.revision;
  const [selection, setSelection] = useState<readonly [symbol | undefined, string] | null>(null);
  const commands = useCommands(input);
  const { textLimit, documentPolicy } = input;
  const { textError, fileError, isSendable } = validateDraft(draft, textLimit, documentPolicy);
  const canEdit = !!input.reply && commands.stage === null;

  return {
    ...commands,
    draft,
    textLimit,
    textError,
    canSend: commands.maySend && isSendable,
    chooseFiles(files: readonly File[]) {
      if (!canEdit) return;
      const file = files[0] ?? null;
      const problem =
        files.length > 1
          ? 'Можно выбрать один документ.'
          : file && fileProblem(file, documentPolicy);
      setSelection(problem ? [revision, problem] : null);
      if (!problem) input.replaceDraft(revision, { ...draft, file });
    },
    fileError: canEdit && selection && selection[0] === revision ? selection[1] : fileError,
    documentAccept: documentPolicy?.types.join(',') ?? null,
    changeText(text: string) {
      if (canEdit) input.replaceDraft(revision, { ...draft, text });
    },
  };
}

export const useComposerState = (input: EditorInput): ReturnType<typeof useEditor> =>
  useEditor(input);
