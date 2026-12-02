import { createElement, useCallback, useRef, useState, useSyncExternalStore } from 'react';
import type { JSX, ReactNode } from 'react';
import { State } from '#shared/ui';
import {
  cancellationNotice,
  loadMedia,
  mediaContextKey,
  mediaLimit,
  mediaSendKey,
  outgoingLimit,
  submitMedia,
} from './api/requests';
import type { MediaBinaryTransport, Submission } from './api/requests';
import { View, VoiceControls } from './ui/View';
import type { ViewerState } from './ui/View';
import { useMediaSignal, useVoiceRecording } from './model/use-state';
import type {
  MessageBoxCapabilityReadiness,
  MessageBoxCapabilitySupport,
  MessageBoxHistoryAttachment,
  MessageBoxProvider,
} from '@app/contracts';
import type { AccessScope, Credentials } from '#shared/api';

export { mediaHttpTransport, prepareDocumentUpload } from './api/requests';
export type { MediaBinaryTransport } from './api/requests';

export type MediaDocumentDraft = Readonly<{
  file: File;
  key: string;
  idempotencyKey: string;
  contextKey: string;
  scopeSignal: AbortSignal;
}>;

export type MediaContext = Readonly<{
  scope: AccessScope;
  credentials: Credentials;
  subjectId: string;
  generation: number;
  accessRevision: number;
}>;

export type OutgoingMediaPolicy = Readonly<{
  support: MessageBoxCapabilitySupport;
  readiness: MessageBoxCapabilityReadiness;
  maxBytes: number | null;
}>;

export type VoiceComposeContext = MediaContext &
  Readonly<{
    accountId: string;
    conversationId: string;
    sessionId: string;
    assignmentVersion: number;
    voice: OutgoingMediaPolicy;
  }>;
export type MediaSendContext = VoiceComposeContext &
  Readonly<{
    accountGeneration: number;
    provider: MessageBoxProvider;
    document: OutgoingMediaPolicy;
  }>;

export type MediaSend = (input: {
  context: MediaSendContext;
  kind: 'document' | 'voice';
  uploadId: string;
  idempotencyKey: string;
  signal: AbortSignal;
}) => Promise<'accepted' | 'retryable' | 'unknown' | 'rejected'>;

export type MediaViewProps =
  | {
      mode: 'compose';
      context: MediaSendContext | null;
      transport: MediaBinaryTransport | null;
      documentDraft: MediaDocumentDraft | null;
      onDocumentChange: (draft: MediaDocumentDraft | null, context: MediaSendContext) => void;
      onSend: MediaSend;
    }
  | {
      mode: 'attachment';
      context: MediaContext | null;
      transport: MediaBinaryTransport | null;
      messageId: string;
      attachment: MessageBoxHistoryAttachment;
      incoming: MessageBoxCapabilitySupport;
    };

function policyHint(
  { support, readiness, maxBytes }: OutgoingMediaPolicy,
  limit: number,
): string | undefined {
  if (limit) return undefined;
  if (support === false) return 'Тип вложения не поддерживается.';
  if (support === null || readiness === 'unknown' || maxBytes === null)
    return 'Возможность отправки пока не подтверждена.';
  return 'Отправка временно недоступна.';
}

type AuthorizedAttachment = Extract<MediaViewProps, { mode: 'attachment' }> & {
  context: MediaContext;
};
function matchingDocument(
  draft: MediaDocumentDraft | null,
  context: MediaSendContext,
): MediaDocumentDraft | null {
  return draft?.scopeSignal === context.scope.signal && draft.contextKey === mediaSendKey(context)
    ? draft
    : null;
}

function useViewer({ context, attachment, messageId, transport }: AuthorizedAttachment) {
  const lifetime = useMediaSignal(context.scope);
  const [view, setView] = useState<ViewerState>({ phase: 'closed' });
  const request = useRef<AbortController | null>(null);
  const failed = useCallback(() => {
    setView({ phase: 'failed' });
  }, []);
  async function load() {
    const instance = lifetime.current;
    if (!instance || instance.aborted || request.current) return;
    if ('retryAt' in view && view.retryAt && Date.parse(view.retryAt) > Date.now()) return;
    const controller = new AbortController();
    request.current = controller;
    const signal = AbortSignal.any([instance, controller.signal]);
    setView({ phase: 'loading' });
    const content = await loadMedia({ context, attachment, messageId, signal }, transport);
    if (signal.aborted) return;
    request.current = null;
    setView(content);
  }
  function close() {
    request.current?.abort();
    request.current = null;
    setView({ phase: 'closed' });
  }
  return {
    view,
    load: () => {
      void load();
    },
    close,
    failed,
  };
}

const deliveryMessages = {
  pending: 'Вложение готовится.',
  failed: 'Не удалось открыть вложение.',
  unavailable: 'Вложение недоступно.',
  unsupported: 'Формат вложения не поддерживается.',
};

function ScopedAttachment(props: AuthorizedAttachment): JSX.Element {
  const viewer = useViewer(props);
  const { view, load } = viewer;
  if (view.phase === 'closed' || view.phase === 'loading' || view.phase === 'ready')
    return createElement(View, {
      mode: 'attachment',
      kind: props.attachment.kind,
      viewer: { ...viewer, view },
    });
  const retry = view.phase !== 'unsupported' && !view.terminal ? load : undefined;
  const at = view.retryAt;
  const status = createElement(State, {
    kind: 'empty',
    message: deliveryMessages[view.phase],
    retry,
  });
  if (!at) return status;
  const date = createElement('time', { dateTime: at }, new Date(at).toLocaleString('ru-RU'));
  return createElement(
    'div',
    null,
    status,
    createElement('p', null, 'Повторите после ', date, '.'),
  );
}

type VoiceDraft = Pick<MediaDocumentDraft, 'file' | 'key' | 'idempotencyKey'>;
type SubmitVoice = (value: {
  uploadId: string;
  idempotencyKey: string;
  signal: AbortSignal;
}) => Promise<boolean | undefined> | undefined;
type VoiceComposerProps = Readonly<{
  context: VoiceComposeContext;
  enabled: boolean;
  busy: boolean;
  prepare: () => { signal: AbortSignal; finish: () => void } | null;
  render: (voice?: {
    controls: ReactNode;
    active: boolean;
    send?: (submit: SubmitVoice) => void;
  }) => JSX.Element;
}>;

function usePreparedVoice({ context, prepare }: VoiceComposerProps) {
  const lifetime = useMediaSignal(context.scope);
  const [state, setState] = useState<Submission | null>(null);
  const recording = useVoiceRecording(lifetime, outgoingLimit(context.voice));
  const clip = recording.voice.phase === 'preview' ? recording.voice.draft : null;
  const prepared = state?.key === clip?.key ? state : null;

  async function run(work: (signal: AbortSignal) => Promise<void>) {
    const owner = lifetime.current;
    if (!owner || owner.aborted) return;
    const flight = prepare();
    if (!flight) return;
    try {
      await work(AbortSignal.any([flight.signal, owner]));
    } finally {
      flight.finish();
    }
  }

  function upload(draft: VoiceDraft) {
    return run(async (signal) => {
      const result = await submitMedia(
        { context },
        { draft, signal, kind: 'voice', uploadId: null },
      );
      if (lifetime.current?.aborted === false) setState(result);
    });
  }
  function discard(draft: VoiceDraft) {
    if (state?.key !== draft.key) return Promise.resolve();
    return run(async (signal) => {
      const notice = await cancellationNotice(context, draft.key, signal);
      if (!signal.aborted) setState({ ...state, notice });
    });
  }
  async function send(submit: SubmitVoice) {
    const signal = lifetime.current;
    if (!clip || !prepared?.uploadId || !signal) return;
    const consumed = await submit({
      uploadId: prepared.uploadId,
      idempotencyKey: clip.idempotencyKey,
      signal,
    });
    if (signal.aborted || consumed === undefined) return;
    if (consumed) recording.discard();
    setState(consumed ? null : { ...prepared, phase: 'rejected', notice: undefined });
  }
  return { recording, state, prepared, upload, discard, send };
}

export function VoiceComposer(props: VoiceComposerProps): JSX.Element {
  const { context, enabled, busy, render } = props;
  const { recording, state, prepared, upload, discard, send } = usePreparedVoice(props);
  const hint = policyHint(context.voice, outgoingLimit(context.voice));
  const controls = createElement(VoiceControls, {
    recording,
    sender: { send: upload, discard },
    busy,
    hint,
    prepare: true,
    canStart: enabled && !hint,
    canSend: enabled && (!prepared || prepared.phase === 'retryable'),
  });
  return render({
    controls: createElement(
      'div',
      null,
      controls,
      state?.notice && createElement('p', { role: 'status' }, state.notice),
    ),
    active: recording.voice.phase !== 'idle',
    send: prepared?.phase === 'prepared' ? (submit) => void send(submit) : undefined,
  });
}

export function MediaView(props: MediaViewProps): JSX.Element {
  const signal = props.context?.scope.signal;
  const [owner, setOwner] = useState({ signal, revision: 0 });
  if (owner.signal !== signal) setOwner({ signal, revision: owner.revision + 1 });
  const closed = useSyncExternalStore(
    (notify) => {
      signal?.addEventListener('abort', notify);
      return () => signal?.removeEventListener('abort', notify);
    },
    () => !signal || signal.aborted,
    () => true,
  );
  if (closed || !props.context)
    return createElement(State, { kind: 'empty', message: 'Вложения недоступны.' });
  if (props.mode === 'compose') {
    const { context } = props;
    const key = JSON.stringify([
      owner.revision,
      mediaSendKey(context),
      context.document,
      context.voice,
    ]);
    const documentDraft = matchingDocument(props.documentDraft, context);
    return createElement(View, {
      ...props,
      context,
      documentDraft,
      key,
      documentHint: policyHint(context.document, mediaLimit(context, 'document')),
      voiceHint: policyHint(context.voice, mediaLimit(context, 'voice')),
    });
  }
  if (props.incoming === false || props.attachment.kind === 'unsupported')
    return createElement(State, { kind: 'empty', message: 'Формат вложения не поддерживается.' });
  if (props.incoming === null)
    return createElement(State, { kind: 'uncertain', message: 'Доступность вложения уточняется.' });
  const key = JSON.stringify([
    owner.revision,
    mediaContextKey(props.context),
    props.messageId,
    props.attachment,
  ]);
  return createElement(ScopedAttachment, { ...props, context: props.context, key });
}
