import {
  MessageBoxCallMediaRenewRequest,
  MessageBoxCallMediaRenewResponse,
  MessageBoxCallMediaTicketRequest,
  MessageBoxCallMediaTicketResponse,
  type MessageBoxCallResponse,
} from '@app/contracts';
import { HttpFailure, requestJson, type AccessScope } from '#shared/api';
import {
  openBrowserCallAudio,
  pcmFrameBytes,
  pcmQueueLimit,
  type BrowserCallAudio,
} from '../model/browser-call-audio';
import type { CallContext, CallMicrophone } from './requests';

type MediaLifetime = Readonly<{ signal: AbortSignal; close: () => void }>;
export type MediaHttpOptions = Readonly<{ scope: AccessScope; method: 'POST' }> &
  (
    | Readonly<{ credentials: { mode: 'local'; csrf: string } }>
    | Readonly<{
        credentials: { mode: 'bearer'; token: string };
        scopeRevision: number;
        baseUrl: '/api';
        onDenied: () => void;
      }>
  );

export async function checkCallAccess<T>(
  options: MediaHttpOptions,
  request: Promise<T>,
): Promise<T> {
  try {
    return await request;
  } catch (error) {
    if (
      'onDenied' in options &&
      error instanceof HttpFailure &&
      [401, 403, 410].includes(error.status ?? 0)
    )
      options.onDenied();
    throw error;
  }
}

type LocalMedia = Required<CallMicrophone> & Readonly<{ lost: AbortSignal; close: () => void }>;

const mediaEndpoint = '/v1/calls/media';
const mediaProtocol = 'mb-call-media-v1';

export type MediaInput = Readonly<{
  context: CallContext;
  call: MessageBoxCallResponse;
  signal: AbortSignal;
}>;

function mediaRequest({ context, call }: MediaInput): MessageBoxCallMediaTicketRequest {
  if (
    call.account_id !== context.account_id ||
    call.subject_id !== context.subject_id ||
    call.conversation_id !== context.conversation_id ||
    !call.controls_available ||
    Date.parse(call.lease_expires_at) <= Date.now()
  )
    throw new HttpFailure('protocol');
  return MessageBoxCallMediaTicketRequest.parse({
    ...context,
    call_id: call.id,
    direction: call.direction,
    expected_revision: call.revision,
  });
}

function relayAudio(
  socket: WebSocket,
  audio: BrowserCallAudio,
  { signal, close }: MediaLifetime,
  expiresAt: number,
): Promise<void> {
  socket.binaryType = 'arraybuffer';
  signal.addEventListener(
    'abort',
    () => {
      if (socket.readyState < WebSocket.CLOSING) socket.close();
    },
    { once: true },
  );
  socket.addEventListener('close', close, { signal });
  socket.addEventListener('error', close, { signal });

  return new Promise((resolve, reject) => {
    let ready = false;
    const timeout = setTimeout(close, expiresAt - Date.now());
    const fail = () => {
      clearTimeout(timeout);
      reject(new HttpFailure('network'));
    };
    signal.addEventListener('abort', fail, { once: true });
    socket.addEventListener(
      'message',
      ({ data }: MessageEvent<unknown>) => {
        if (!ready) {
          if (data !== '{"type":"ready"}' || socket.protocol !== mediaProtocol) {
            close();
            return;
          }
          ready = true;
          clearTimeout(timeout);
          signal.removeEventListener('abort', fail);
          resolve();
          return;
        }
        if (data instanceof ArrayBuffer && data.byteLength === pcmFrameBytes) audio.play(data);
        else close();
      },
      { signal },
    );
  });
}

function sendAudio(socket: WebSocket, frame: ArrayBuffer): void {
  if (
    socket.readyState === WebSocket.OPEN &&
    socket.bufferedAmount + frame.byteLength <= pcmFrameBytes * pcmQueueLimit
  ) {
    socket.send(frame);
  }
}

async function issueTicket(
  options: MediaHttpOptions,
  body: MessageBoxCallMediaTicketRequest,
  call: MessageBoxCallResponse,
  signal: AbortSignal,
) {
  const issued = await checkCallAccess(
    options,
    requestJson({
      ...options,
      signal,
      endpoint: mediaEndpoint + '/ticket',
      body,
      schema: MessageBoxCallMediaTicketResponse,
    }),
  );
  signal.throwIfAborted();
  const expiresAt = Math.min(Date.parse(issued.expires_at), Date.parse(call.lease_expires_at));
  if (expiresAt <= Date.now()) throw new HttpFailure('protocol');
  return { ticket: issued.ticket, expiresAt };
}

export async function openLocalCallMedia(
  options: MediaHttpOptions,
  input: MediaInput & { microphone: Promise<MediaStream> },
  coordinate: <T>(work: () => Promise<T>) => Promise<T> = (work) => work(),
): Promise<LocalMedia> {
  const life = new AbortController();
  const close = () => {
    life.abort();
  };
  const signal = AbortSignal.any([input.signal, options.scope.signal, life.signal]);
  const body = mediaRequest(input);
  const url = new URL('/api/v1/calls/' + body.call_id + '/media/ws', window.location.origin);
  if (url.protocol !== 'https:') throw new HttpFailure('configuration');
  url.protocol = 'wss:';

  try {
    const audio = await openBrowserCallAudio(input.microphone, { signal, close });
    const socket = await coordinate(async () => {
      const ticket = await issueTicket(options, body, input.call, signal);
      const prefix = options.credentials.mode === 'bearer' ? 'mb-embed-media.' : 'mb-call-media.';
      const connection = new WebSocket(url, [mediaProtocol, prefix + ticket.ticket]);
      await relayAudio(connection, audio, { signal, close }, ticket.expiresAt);
      return connection;
    });
    signal.throwIfAborted();
    audio.onFrame((frame) => {
      sendAudio(socket, frame);
    });

    const renew = mediaRenewal(options, input, { signal, close });
    return {
      lost: signal,
      close,
      update: audio.update,
      renew: (call, operation) => coordinate(() => renew(call, operation)),
    };
  } catch (error) {
    close();
    throw error;
  }
}

function mediaRenewal(
  options: MediaHttpOptions,
  input: MediaInput,
  { signal, close }: MediaLifetime,
): (call: MessageBoxCallResponse, operation: AbortSignal) => Promise<void> {
  let cutoff: ReturnType<typeof setTimeout> | undefined;
  signal.addEventListener(
    'abort',
    () => {
      clearTimeout(cutoff);
    },
    { once: true },
  );
  return async (call, operation) => {
    if (
      call.id !== input.call.id ||
      call.direction !== input.call.direction ||
      call.lease_generation !== input.call.lease_generation
    )
      throw new HttpFailure('protocol');
    const renewal = AbortSignal.any([signal, operation]);
    const result = await checkCallAccess(
      options,
      requestJson({
        ...options,
        signal: renewal,
        endpoint: mediaEndpoint + '/renew',
        body: MessageBoxCallMediaRenewRequest.parse(mediaRequest({ ...input, call })),
        schema: MessageBoxCallMediaRenewResponse,
      }),
    );
    renewal.throwIfAborted();
    const delay =
      Math.min(Date.parse(result.lease_expires_at), Date.parse(call.lease_expires_at)) - Date.now();
    if (delay <= 0) throw new HttpFailure('protocol');
    clearTimeout(cutoff);
    cutoff = setTimeout(close, delay);
  };
}
