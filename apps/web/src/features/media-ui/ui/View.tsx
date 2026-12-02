import { useCallback, useRef, useState } from 'react';
import type { ChangeEvent, JSX, MouseEvent } from 'react';
import { Button, Field, State } from '#shared/ui';
import { documentAccept, documentError, mediaLimit } from '../api/requests';
import type { MediaContent } from '../api/requests';
import {
  bindMedia,
  documentDraftFor,
  useMediaSignal,
  useMediaSubmission,
  useVoiceRecording,
} from '../model/use-state';
import type { MediaDocumentDraft, MediaSendContext, MediaViewProps } from '..';
import styles from './View.module.css';

type ComposerProps = Extract<MediaViewProps, { mode: 'compose' }> & {
  context: MediaSendContext;
  documentHint: string | undefined;
  voiceHint: string | undefined;
};
type AttachmentKind = Extract<MediaViewProps, { mode: 'attachment' }>['attachment']['kind'];
export type ViewerState = MediaContent | { phase: 'closed' } | { phase: 'loading' };
interface ViewerProps {
  mode: 'attachment';
  kind: AttachmentKind;
  viewer: {
    view: Extract<ViewerState, { phase: 'closed' | 'loading' | 'ready' }>;
    load: () => void;
    close: () => void;
    failed: () => void;
  };
}

function useBlobRef(blob: Blob, animated = false) {
  return useCallback(
    (node: HTMLMediaElement | HTMLImageElement | HTMLAnchorElement | null) =>
      node ? bindMedia(node, blob, animated) : undefined,
    [blob, animated],
  );
}

function useDocument(
  { context, onDocumentChange }: ComposerProps,
  draft: MediaDocumentDraft | null,
  locked: boolean,
) {
  const [error, setError] = useState<string>();
  const maximum = mediaLimit(context, 'document');
  function change(next: MediaDocumentDraft | null) {
    if (!context.scope.signal.aborted) onDocumentChange(next, context);
  }
  function select({ currentTarget }: ChangeEvent<HTMLInputElement>) {
    const file = currentTarget.files?.item(0);
    currentTarget.value = '';
    if (!file || locked || draft || !maximum) return;
    const invalid = documentError(file, maximum);
    setError(invalid);
    if (!invalid) change(documentDraftFor(file, context));
  }
  return {
    maximum,
    error,
    clear: () => {
      change(null);
    },
    input: {
      type: 'file',
      accept: documentAccept,
      disabled: locked || !!draft || !maximum,
      onChange: select,
    },
  };
}

interface DraftActionsProps {
  name: string;
  send: () => void;
  discard: (event: MouseEvent<HTMLButtonElement>) => void;
  busy: boolean;
  canSend: boolean;
  sendLabel?: string;
}
function DraftActions({ name, send, discard, busy, canSend, sendLabel }: DraftActionsProps) {
  return (
    <div className={styles['actions']}>
      <Button variant="secondary" disabled={busy} onClick={discard}>
        {'Удалить ' + name}
      </Button>
      <Button disabled={!canSend} onClick={send}>
        {sendLabel ?? 'Отправить ' + name}
      </Button>
    </div>
  );
}

const sendMessages = {
  prepared: 'Запись подготовлена.',
  busy: 'Готовим вложение к отправке.',
  accepted: 'Команда отправки принята.',
  retryable: 'Можно повторить отправку.',
  unknown: 'Результат отправки неизвестен. Проверьте состояние сообщения.',
  rejected: 'Вложение не отправлено.',
};

function composerActions(
  props: ComposerProps,
  voice: ReturnType<typeof useVoiceRecording>['voice'],
  submission: ReturnType<typeof useMediaSubmission>['submission'],
) {
  const draft = props.documentDraft;
  const busy = submission?.phase === 'busy';
  const currentKey = draft?.key ?? (voice.phase === 'preview' ? voice.draft.key : null);
  const final = submission?.key === currentKey && submission.phase !== 'retryable';
  return { draft, busy, canSend: !!props.transport && !busy && !final };
}

function Composer(props: ComposerProps) {
  const { context, transport, onSend } = props;
  const lifetime = useMediaSignal(context.scope);
  const recording = useVoiceRecording(lifetime, mediaLimit(context, 'voice'));
  const sender = useMediaSubmission({ context, transport, lifetime, onSend });
  const { voice } = recording;
  const { submission } = sender;
  const { draft, busy, canSend } = composerActions(props, voice, submission);
  const document = useDocument(props, draft, busy || voice.phase !== 'idle');
  const notice = submission && (submission.notice ?? sendMessages[submission.phase]);
  const hint = props.voiceHint;
  const voiceProps = { busy, canStart: !hint && !draft && !busy, canSend, recording, sender, hint };
  return (
    <section className={styles['surface']} aria-label="Вложения сообщения">
      <Field label="Документ" help={props.documentHint} error={document.error}>
        {(input) => <input {...input} {...document.input} />}
      </Field>
      {draft && (
        <>
          <p className={styles['filename']}>{draft.file.name}</p>
          <p className={styles['detail']}>
            {draft.file.type} · {draft.file.size.toLocaleString('ru-RU')} Б
          </p>
          <DraftActions
            name="документ"
            busy={busy}
            discard={document.clear}
            canSend={canSend && draft.file.size <= document.maximum}
            send={() => void sender.send(draft, 'document', document.clear)}
          />
        </>
      )}
      <VoiceControls {...voiceProps} />
      {!transport && <p role="status">Отправка вложений пока недоступна.</p>}
      {notice && <p role="status">{notice}</p>}
    </section>
  );
}

interface VoiceControlsProps {
  recording: ReturnType<typeof useVoiceRecording>;
  sender: Pick<ReturnType<typeof useMediaSubmission>, 'send' | 'discard'>;
  prepare?: boolean;
  canStart: boolean;
  canSend: boolean;
  busy: boolean;
  hint: string | undefined;
}

function useRecordFocus() {
  const restoreFocusRef = useRef(false);
  const recordActions = useCallback((node: HTMLDivElement | null) => {
    if (!node || !restoreFocusRef.current) return;
    restoreFocusRef.current = false;
    if (node.isConnected) node.querySelector<HTMLButtonElement>('button:enabled')?.focus();
  }, []);
  return { recordActions, restoreFocusRef };
}

export function VoiceControls(props: VoiceControlsProps): JSX.Element {
  const { recording, sender, canStart, canSend, busy, hint } = props;
  const { voice, record, stop, discard } = recording;
  const { recordActions, restoreFocusRef } = useRecordFocus();
  if (voice.phase === 'preview') {
    const clip = voice.draft;
    function remove(event: MouseEvent<HTMLButtonElement>) {
      restoreFocusRef.current = event.detail === 0;
      discard();
      void sender.discard(clip);
    }
    const media: ReadyMedia = { phase: 'ready', blob: clip.file, filename: 'Аудиозапись' };
    return (
      <>
        <Received media={media} kind="voice" />
        {voice.notice && <p role="status">{voice.notice}</p>}
        <DraftActions
          name="запись"
          busy={busy}
          canSend={canSend}
          discard={remove}
          send={() => void sender.send(clip, 'voice', discard)}
          sendLabel={props.prepare ? 'Подготовить запись' : undefined}
        />
      </>
    );
  }
  const status =
    voice.phase === 'requesting' ? 'Ожидаем доступ к микрофону.' : (voice.notice ?? hint);
  return (
    <>
      <div className={styles['actions']} ref={recordActions}>
        {voice.phase === 'idle' && (
          <Button disabled={!canStart} busy={busy} onClick={record}>
            Записать голос
          </Button>
        )}
        {voice.phase === 'recording' && <Button onClick={stop}>Остановить запись</Button>}
        {voice.phase !== 'idle' && (
          <Button variant="secondary" onClick={discard}>
            Удалить запись
          </Button>
        )}
      </div>
      {status && <p role="status">{status}</p>}
    </>
  );
}

function StickerFrame({ blob, failed }: { blob: Blob; failed?: () => void }) {
  const ref = useCallback(
    (canvas: HTMLCanvasElement | null) => {
      const renderer = canvas?.getContext('bitmaprenderer');
      if (!canvas) return undefined;
      if (!renderer || typeof createImageBitmap !== 'function') {
        failed?.();
        return undefined;
      }
      let active = true;
      void createImageBitmap(blob)
        .then((frame) => {
          if (!active) {
            frame.close();
            return;
          }
          canvas.width = frame.width;
          canvas.height = frame.height;
          renderer.transferFromImageBitmap(frame);
        })
        .catch(() => {
          if (active) failed?.();
        });
      return () => {
        active = false;
      };
    },
    [blob, failed],
  );
  return <canvas ref={ref} className={styles['visual']} role="img" aria-label="Стикер" />;
}

type ReadyMedia = Extract<MediaContent, { phase: 'ready' }>;
function Received({
  media,
  kind,
  failed,
}: {
  media: ReadyMedia;
  kind: AttachmentKind;
  failed?: () => void;
}) {
  const { blob, filename } = media;
  const animated = kind === 'sticker' && blob.type === 'video/webm';
  const ref = useBlobRef(blob, animated);
  const props = { ref, className: styles['visual'], onError: failed };
  const player = { ...props, 'aria-label': filename, controls: true, preload: 'none' };
  if (kind === 'document')
    return (
      <a ref={ref} download={filename} className={styles['download']}>
        {filename}
      </a>
    );
  if (kind === 'image') return <img {...props} alt={filename} />;
  if (kind === 'audio' || kind === 'voice') return <audio {...player} />;
  if (kind === 'video') return <video {...player} playsInline />;
  if (!animated) return <StickerFrame blob={blob} failed={failed} />;
  const limit = ({ currentTarget }: React.SyntheticEvent<HTMLVideoElement>) => {
    if (!Number.isFinite(currentTarget.duration) || currentTarget.duration > 10) failed?.();
  };
  return (
    <video
      {...player}
      controls={false}
      muted
      playsInline
      preload="metadata"
      onLoadedMetadata={limit}
    />
  );
}

function Viewer({ kind, viewer }: ViewerProps) {
  const { view, load, close, failed } = viewer;
  const closed = view.phase === 'closed';
  const label = closed ? 'Открыть вложение' : 'Закрыть вложение';
  return (
    <div className={styles['group']}>
      <Button variant="quiet" onClick={closed ? load : close}>
        {label}
      </Button>
      {view.phase === 'ready' && <Received media={view} kind={kind} failed={failed} />}
      {view.phase === 'loading' && <State kind="loading" message="Загрузка вложения." />}
    </div>
  );
}

export function View(props: ComposerProps | ViewerProps): JSX.Element {
  return props.mode === 'compose' ? <Composer {...props} /> : <Viewer {...props} />;
}
