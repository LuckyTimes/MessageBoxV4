import type { CallMicrophone, CallPort, CallRecord } from '../api/requests';
import type { MediaInput } from '../api/local-media';
import { HttpFailure } from '#shared/api';
import pcmWorkletUrl from './pcm-worklet.ts?worker&url';

export const pcmFrameBytes = 1920;
export const pcmQueueLimit = 5;
const pcmSampleRate = 16_000;

export type PcmWorkletOptions = Readonly<{ frameBytes: number; queueLimit: number }>;
export type PcmInput =
  ArrayBuffer | 'captured' | Readonly<{ generation: number; capture: boolean }>;
export type PcmOutput = 'played' | Readonly<{ generation: number; frame: ArrayBuffer }>;

export type BrowserCallAudio = Readonly<{
  update: (streaming: boolean, muted: boolean) => void;
  play: (frame: ArrayBuffer) => void;
  onFrame: (send: (frame: ArrayBuffer) => void) => void;
}>;

function connectAudioNode(
  context: AudioContext,
  microphone: MediaStream,
  { signal, close }: { signal: AbortSignal; close: () => void },
): AudioWorkletNode {
  const node = new AudioWorkletNode(context, 'messagebox-call-pcm', {
    channelCount: 1,
    channelCountMode: 'explicit',
    outputChannelCount: [1],
    processorOptions: {
      frameBytes: pcmFrameBytes,
      queueLimit: pcmQueueLimit,
    } satisfies PcmWorkletOptions,
  });
  node.addEventListener('processorerror', close, { signal });
  const source = context.createMediaStreamSource(microphone);
  signal.addEventListener(
    'abort',
    () => {
      node.port.close();
      source.disconnect();
      node.disconnect();
    },
    { once: true },
  );
  source.connect(node);
  node.connect(context.destination);
  return node;
}

function exchangeFrames(node: AudioWorkletNode, signal: AbortSignal): BrowserCallAudio {
  let send: ((frame: ArrayBuffer) => void) | undefined;
  let streaming = false;
  let capture = false;
  let generation = 0;
  let pendingPlayback = 0;
  node.port.onmessage = ({ data }: MessageEvent<PcmOutput>) => {
    if (signal.aborted) return;
    if (data === 'played') pendingPlayback -= 1;
    else {
      node.port.postMessage('captured' satisfies PcmInput);
      if (capture && data.generation === generation) send?.(data.frame);
    }
  };

  return {
    update(isStreaming, muted) {
      streaming = isStreaming;
      const next = streaming && !muted;
      if (signal.aborted || next === capture) return;
      capture = next;
      generation += 1;
      node.port.postMessage({ generation, capture } satisfies PcmInput);
    },
    play(frame) {
      if (signal.aborted || !streaming || pendingPlayback >= pcmQueueLimit) return;
      pendingPlayback += 1;
      node.port.postMessage(frame satisfies PcmInput, [frame]);
    },
    onFrame(accept) {
      send = accept;
    },
  };
}

export async function openBrowserCallAudio(
  microphone: Promise<MediaStream>,
  { signal, close }: { signal: AbortSignal; close: () => void },
): Promise<BrowserCallAudio> {
  signal.throwIfAborted();
  const context = new AudioContext({ sampleRate: pcmSampleRate, latencyHint: 'interactive' });
  signal.addEventListener(
    'abort',
    () => {
      void context.close().catch(() => undefined);
    },
    { once: true },
  );
  // Resume while the explicit start/answer gesture still has browser activation.
  const [stream] = await Promise.all([
    microphone,
    context.resume(),
    context.audioWorklet.addModule(pcmWorkletUrl),
  ]);
  signal.throwIfAborted();
  if (context.state !== 'running' || context.sampleRate !== pcmSampleRate)
    throw new HttpFailure('configuration');
  context.addEventListener(
    'statechange',
    () => {
      if (context.state !== 'running') close();
    },
    { signal },
  );
  return exchangeFrames(connectAudioNode(context, stream, { signal, close }), signal);
}
export function canUseMicrophone(port: CallPort): boolean {
  return (
    !!port.openMedia &&
    globalThis.isSecureContext &&
    typeof navigator.mediaDevices !== 'undefined' &&
    typeof navigator.mediaDevices.getUserMedia === 'function' &&
    (port.kind === 'synthetic' ||
      (window.location.protocol === 'https:' &&
        typeof AudioContext === 'function' &&
        typeof AudioWorkletNode === 'function' &&
        typeof WebSocket === 'function'))
  );
}

type MicrophoneInput = MediaInput & {
  port: CallPort;
  onLost: () => void;
  onGranted: () => void;
};

export async function openCallMicrophone(input: MicrophoneInput): Promise<CallMicrophone> {
  const { port, call, context, signal, onLost } = input;
  if (!canUseMicrophone(port)) throw new HttpFailure('configuration');
  signal.throwIfAborted();
  const microphone = acquireMicrophone(input);
  const mediaInput = { context, call, signal };
  const opening =
    port.kind === 'local'
      ? port.openMedia({ ...mediaInput, microphone })
      : microphone.then((stream) => port.openMedia?.({ ...mediaInput, stream }));
  const [media, stream] = await Promise.all([opening, microphone]);
  if (!media) throw new HttpFailure('configuration');
  stopOnAbort(signal, () => {
    media.close();
  });
  signal.throwIfAborted();
  media.lost.addEventListener('abort', onLost, { signal, once: true });
  const tracks = stream.getTracks();
  if (media.lost.aborted || !hasLiveAudio(tracks)) onLost();
  signal.throwIfAborted();
  return {
    update(streaming, muted) {
      for (const track of tracks) track.enabled = streaming && !muted;
      media.update?.(streaming, muted);
    },
    ...(media.renew === undefined ? {} : { renew: media.renew }),
  };
}

function hasLiveAudio(tracks: readonly MediaStreamTrack[]): boolean {
  return tracks.some((track) => track.kind === 'audio' && track.readyState === 'live');
}

async function acquireMicrophone({
  signal,
  onLost,
  onGranted,
}: MicrophoneInput): Promise<MediaStream> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const tracks = stream.getTracks();
  const stop = () => {
    for (const track of tracks) track.stop();
  };
  stopOnAbort(signal, stop);
  signal.throwIfAborted();
  if (!hasLiveAudio(tracks)) throw new DOMException('No live audio', 'NotFoundError');
  for (const track of tracks) {
    track.enabled = false;
    track.addEventListener('ended', onLost, { signal, once: true });
  }
  onGranted();
  signal.throwIfAborted();
  return stream;
}

function stopOnAbort(signal: AbortSignal, stop: () => void): void {
  if (signal.aborted) stop();
  else signal.addEventListener('abort', stop, { once: true });
}

export function microphoneFailure(error: unknown): string {
  if (error instanceof DOMException && error.name === 'NotAllowedError')
    return 'Доступ к микрофону отклонён.';
  if (error instanceof DOMException && error.name === 'NotFoundError') return 'Микрофон не найден.';
  return 'Микрофон или аудиоканал недоступен.';
}
export interface Capture {
  life: AbortController;
  call: CallRecord;
  microphone?: CallMicrophone;
  negotiating?: boolean;
  renewAt?: number;
}

export function watchBrowser(
  signal: AbortSignal,
  check: () => void,
  close: () => void,
  refresh: () => void,
): () => void {
  const pollMs = 2000;
  let poll = setInterval(refresh, pollMs);
  signal.addEventListener(
    'abort',
    () => {
      clearInterval(poll);
    },
    { once: true },
  );
  window.addEventListener('pagehide', close, { signal });
  document.addEventListener('visibilitychange', check, { signal });
  window.addEventListener('focus', check, { signal });
  return () => {
    // A confirmed command supplies current state. Poll again on the next 2 s tick.
    clearInterval(poll);
    if (!signal.aborted) poll = setInterval(refresh, pollMs);
  };
}
