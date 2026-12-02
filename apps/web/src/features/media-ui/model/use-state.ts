import { useLayoutEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import type { AccessScope } from '#shared/api';
import { cancellationNotice, mediaLimit, mediaSendKey, submitMedia } from '../api/requests';
import type { Submission } from '../api/requests';
import type { MediaBinaryTransport, MediaDocumentDraft, MediaSend, MediaSendContext } from '..';

type MediaDraft = Pick<MediaDocumentDraft, 'file' | 'key' | 'idempotencyKey'>;
export function useMediaSignal(scope: AccessScope): RefObject<AbortSignal | null> {
  const signal = useRef<AbortSignal | null>(null);
  useLayoutEffect(() => {
    const instance = new AbortController();
    signal.current = AbortSignal.any([instance.signal, scope.signal]);
    return () => {
      instance.abort();
      signal.current = null;
    };
  }, [scope.signal]);
  return signal;
}

function draftFor(file: File): MediaDraft {
  return { file, key: crypto.randomUUID(), idempotencyKey: crypto.randomUUID() };
}

export function documentDraftFor(file: File, context: MediaSendContext): MediaDocumentDraft {
  return {
    ...draftFor(file),
    contextKey: mediaSendKey(context),
    scopeSignal: context.scope.signal,
  };
}

const maxVoiceDurationMs = 600_000;
const voiceCodecs = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4'];
const voiceExtensions = new Map([
  ['audio/webm', 'webm'],
  ['audio/ogg', 'ogg'],
  ['audio/mp4', 'm4a'],
]);

type VoiceState =
  | { phase: 'idle' | 'requesting' | 'recording'; notice?: string }
  | { phase: 'preview'; notice?: string; draft: MediaDraft };

interface Capture {
  cancel: AbortController;
  stop: (() => void) | null;
}
interface Recording {
  signal: AbortSignal;
  maximum: number;
  publish: (state: VoiceState) => void;
}

function stopTracks(stream: MediaStream): void {
  stream.getTracks().forEach((track) => {
    if (track.readyState !== 'ended') track.stop();
  });
}

function completeVoice(
  chunks: Blob[],
  mimeType: string,
  notice: string | undefined,
  exceedsLimit: boolean,
): VoiceState {
  if (exceedsLimit) return { phase: 'idle', notice: 'Запись превышает допустимый размер.' };
  if (chunks.length === 0) return { phase: 'idle', notice: 'Запись пуста.' };
  const mime = mimeType.split(';')[0] ?? '';
  const extension = voiceExtensions.get(mime);
  if (!extension) return { phase: 'idle', notice: 'Формат записи не поддерживается.' };
  const file = new File(chunks, 'voice.' + extension, { type: mime });
  return { phase: 'preview', draft: draftFor(file), ...(notice ? { notice } : {}) };
}

function recordStream(stream: MediaStream, mime: string, recording: Recording): () => void {
  const recorder = new MediaRecorder(stream, { mimeType: mime });
  const chunks: Blob[] = [];
  let bytes = 0;
  let notice: string | undefined;
  function stop(reason?: string) {
    notice ??= reason;
    if (recorder.state !== 'inactive') recorder.stop();
    stopTracks(stream);
  }
  function ended() {
    stop('Микрофон отключился.');
  }
  function release() {
    window.clearTimeout(timer);
    recorder.ondataavailable = null;
    recorder.onstop = null;
    recorder.onerror = null;
    recording.signal.removeEventListener('abort', release);
    stream.getTracks().forEach((track) => {
      track.removeEventListener('ended', ended);
    });
    stop();
  }
  recorder.ondataavailable = ({ data }) => {
    if (data.size === 0) return;
    bytes += data.size;
    if (bytes <= recording.maximum) chunks.push(data);
    if (bytes >= recording.maximum) stop('Достигнут предел размера записи.');
  };
  recorder.onstop = () => {
    release();
    recording.publish(
      completeVoice(chunks, recorder.mimeType || mime, notice, bytes > recording.maximum),
    );
  };
  recorder.onerror = () => {
    release();
    recording.publish({ phase: 'idle', notice: 'Не удалось записать звук.' });
  };
  recorder.start(250);
  const timer = window.setTimeout(() => {
    stop('Достигнут предел в 10 минут.');
  }, maxVoiceDurationMs);
  recording.signal.addEventListener('abort', release, { once: true });
  stream.getTracks().forEach((track) => {
    track.addEventListener('ended', ended);
  });
  return stop;
}

function microphoneError(error: unknown): string {
  const name = error instanceof Error ? error.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'Доступ к микрофону запрещён.';
  return 'Не удалось включить микрофон. Проверьте доступность устройства.';
}

async function beginRecording(capture: Capture, recording: Recording): Promise<void> {
  const { signal, publish } = recording;
  if (!window.isSecureContext) {
    publish({
      phase: 'idle',
      notice: 'Для микрофона нужен защищённый адрес и доступное устройство.',
    });
    return;
  }
  const mime =
    typeof MediaRecorder === 'function' &&
    voiceCodecs.find((format) => MediaRecorder.isTypeSupported(format));
  if (!mime) {
    publish({ phase: 'idle', notice: 'Браузер не поддерживает доступные форматы записи.' });
    return;
  }
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch (error) {
    publish({ phase: 'idle', notice: microphoneError(error) });
    return;
  }
  if (signal.aborted) {
    stopTracks(stream);
    return;
  }
  try {
    capture.stop = recordStream(stream, mime, recording);
    publish({ phase: 'recording' });
  } catch {
    stopTracks(stream);
    publish({ phase: 'idle', notice: 'Не удалось запустить запись звука.' });
  }
}

interface VoiceRecording {
  voice: VoiceState;
  record: () => void;
  stop: () => void;
  discard: () => void;
}

export function useVoiceRecording(
  lifetime: RefObject<AbortSignal | null>,
  maximum: number,
): VoiceRecording {
  const [voice, setVoice] = useState<VoiceState>({ phase: 'idle' });
  const active = useRef<Capture | null>(null);
  function record() {
    const owner = lifetime.current;
    if (!owner || owner.aborted || maximum === 0 || active.current) return;
    const capture: Capture = { cancel: new AbortController(), stop: null };
    const signal = AbortSignal.any([owner, capture.cancel.signal]);
    active.current = capture;
    setVoice({ phase: 'requesting' });
    void beginRecording(capture, {
      signal,
      maximum,
      publish: (state) => {
        if (signal.aborted || active.current !== capture) return;
        if (state.phase !== 'recording') active.current = null;
        setVoice(state);
      },
    });
  }
  function discard() {
    active.current?.cancel.abort();
    active.current = null;
    setVoice({ phase: 'idle' });
  }
  return {
    voice,
    record,
    discard,
    stop: () => {
      active.current?.stop?.();
    },
  };
}

interface SubmitOptions {
  context: MediaSendContext;
  transport: MediaBinaryTransport | null;
  lifetime: RefObject<AbortSignal | null>;
  onSend: MediaSend;
}

interface MediaSubmission {
  submission: Submission | null;
  send: (draft: MediaDraft, kind: 'document' | 'voice', accepted: () => void) => Promise<void>;
  discard: (draft: MediaDraft) => Promise<void>;
}

function live(signal: AbortSignal | null): signal is AbortSignal {
  return signal !== null && !signal.aborted;
}

function cannotSubmit(previous: Submission | null, draft: MediaDraft): boolean {
  return (
    previous?.phase === 'busy' || (previous?.key === draft.key && previous.phase !== 'retryable')
  );
}

export function useMediaSubmission(options: SubmitOptions): MediaSubmission {
  const { context, transport, lifetime } = options;
  const [submission, setSubmission] = useState<Submission | null>(null);
  const latest = useRef<Submission | null>(null);
  function publish(next: Submission) {
    latest.current = next;
    setSubmission(next);
  }
  async function send(draft: MediaDraft, kind: 'document' | 'voice', onAccepted: () => void) {
    const signal = lifetime.current;
    const previous = latest.current;
    if (!transport || !live(signal) || cannotSubmit(previous, draft)) return;
    if (draft.file.size > mediaLimit(context, kind)) return;
    const uploadId = previous?.key === draft.key ? previous.uploadId : null;
    const attempt = { draft, kind, uploadId, signal };
    publish({ key: draft.key, uploadId: attempt.uploadId, phase: 'busy' });
    const result = await submitMedia({ ...options, transport }, attempt);
    if (!live(signal)) return;
    publish(result);
    if (result.phase === 'accepted') onAccepted();
  }
  async function discard(draft: MediaDraft) {
    const signal = lifetime.current;
    const previous = latest.current;
    if (!live(signal) || previous?.key !== draft.key) return;
    if (previous.phase !== 'retryable' && !(previous.phase === 'rejected' && previous.uploadId))
      return;
    publish({ ...previous, phase: 'busy' });
    const notice = await cancellationNotice(context, draft.key, signal);
    if (live(signal)) publish({ ...previous, phase: 'rejected', notice });
  }
  return { submission, send, discard };
}

function restrictSticker(video: HTMLVideoElement): () => void {
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let visible = false;
  function update() {
    video.controls = visible && !motion.matches && !document.hidden;
    if (!video.controls) video.pause();
  }
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry?.isIntersecting === true;
    update();
  });
  observer.observe(video);
  document.addEventListener('visibilitychange', update);
  motion.addEventListener('change', update);
  video.addEventListener('play', update);
  return () => {
    observer.disconnect();
    document.removeEventListener('visibilitychange', update);
    motion.removeEventListener('change', update);
    video.removeEventListener('play', update);
  };
}

export function bindMedia(
  node: HTMLMediaElement | HTMLImageElement | HTMLAnchorElement,
  blob: Blob,
  animated: boolean,
): () => void {
  const url = URL.createObjectURL(blob);
  const release =
    animated && node instanceof HTMLVideoElement && typeof IntersectionObserver === 'function'
      ? restrictSticker(node)
      : undefined;
  if (node instanceof HTMLAnchorElement) node.href = url;
  else node.src = url;
  return () => {
    release?.();
    if (node instanceof HTMLMediaElement) {
      node.pause();
      node.removeAttribute('src');
      node.load();
    }
    URL.revokeObjectURL(url);
  };
}
