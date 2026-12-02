import { request, type IncomingMessage } from 'node:http';
import { lstat } from 'node:fs/promises';
import { join } from 'node:path';
import {
  VoiceNormalizer,
  VoiceRecordingError,
  assertVoiceBytes,
  type NormalizedVoice,
  type VoiceFailure,
  type VoiceProvider,
} from '../domain/voice-recording.js';

const voiceWorkerSocket = '.voice-worker/job.sock';

const failureStatus = {
  invalid: 422,
  busy: 429,
  timeout: 504,
  cancelled: 409,
  unavailable: 503,
} as const satisfies Record<VoiceFailure, number>;

export function voiceWorkerStatus(reason: VoiceFailure): number {
  return failureStatus[reason];
}

function voiceWorkerFailure(status: number | undefined): VoiceFailure {
  if (status === failureStatus.invalid) return 'invalid';
  if (status === failureStatus.busy) return 'busy';
  if (status === failureStatus.timeout) return 'timeout';
  if (status === failureStatus.cancelled) return 'cancelled';
  return 'unavailable';
}

export async function readVoiceWorkerBody(
  message: IncomingMessage,
  provider: VoiceProvider,
): Promise<Buffer> {
  const size = Number(message.headers['content-length']);
  assertVoiceBytes(size, provider);
  const bytes = Buffer.alloc(size);
  let used = 0;
  for await (const chunk of message) {
    if (!Buffer.isBuffer(chunk) || chunk.length > size - used)
      throw new VoiceRecordingError('invalid');
    used += chunk.copy(bytes, used);
  }
  if (used !== size || !message.complete) throw new VoiceRecordingError('invalid');
  return bytes;
}

async function privateSocketPath(mediaRoot: string): Promise<string> {
  const parentPath = join(mediaRoot, '.voice-worker');
  const socketPath = join(mediaRoot, voiceWorkerSocket);
  const [root, parent, socket] = await Promise.all([
    lstat(mediaRoot),
    lstat(parentPath),
    lstat(socketPath),
  ]);
  if (!root.isDirectory() || !parent.isDirectory() || !socket.isSocket())
    throw new VoiceRecordingError('unavailable');
  if (
    (root.mode & 0o7777) !== 0o700 ||
    (parent.mode & 0o7777) !== 0o700 ||
    (socket.mode & 0o7777) !== 0o600 ||
    root.uid !== parent.uid ||
    parent.uid !== socket.uid
  )
    throw new VoiceRecordingError('unavailable');
  return socketPath;
}

export class PrivateVoiceNormalizer extends VoiceNormalizer {
  constructor(private readonly mediaRoot: string | undefined) {
    super();
  }

  async normalize(input: Parameters<VoiceNormalizer['normalize']>[0]): Promise<NormalizedVoice> {
    assertVoiceBytes(input.bytes.byteLength, input.provider);
    try {
      if (!this.mediaRoot || !input.job) throw new VoiceRecordingError('unavailable');
      input.signal.throwIfAborted();
      const socketPath = await privateSocketPath(this.mediaRoot);
      const deadline = AbortSignal.timeout(30000);
      const signal = AbortSignal.any([input.signal, deadline]);
      try {
        return await this.exchange(socketPath, input, signal);
      } catch (error) {
        if (deadline.aborted) throw new VoiceRecordingError('timeout');
        throw error;
      }
    } catch (error) {
      if (input.signal.aborted) throw new VoiceRecordingError('cancelled');
      throw error instanceof VoiceRecordingError ? error : new VoiceRecordingError('unavailable');
    }
  }

  private exchange(
    socketPath: string,
    input: Parameters<VoiceNormalizer['normalize']>[0],
    signal: AbortSignal,
  ): Promise<NormalizedVoice> {
    return new Promise((resolve, reject) => {
      const job = input.job;
      if (!job) throw new VoiceRecordingError('unavailable');
      const identity = job.id + ':' + String(job.attempt);
      const outgoing = request(
        {
          socketPath,
          method: 'POST',
          path: '/' + input.provider,
          agent: false,
          signal,
          headers: {
            'Content-Length': input.bytes.byteLength,
            'X-Voice-Job': identity,
          },
        },
        (incoming) => {
          void this.receive(incoming, input.provider, identity).then(resolve, (error: unknown) => {
            incoming.destroy();
            reject(error instanceof Error ? error : new VoiceRecordingError('unavailable'));
          });
        },
      );
      outgoing.on('error', reject);
      outgoing.end(input.bytes);
    });
  }

  private async receive(
    incoming: IncomingMessage,
    provider: VoiceProvider,
    identity: string,
  ): Promise<NormalizedVoice> {
    if (incoming.statusCode !== 200)
      throw new VoiceRecordingError(voiceWorkerFailure(incoming.statusCode));
    if (
      incoming.headers['x-voice-job'] !== identity ||
      incoming.headers['content-type'] !== 'audio/ogg'
    )
      throw new VoiceRecordingError('unavailable');
    const durationSeconds = Number(incoming.headers['x-voice-duration']);
    if (!Number.isFinite(durationSeconds) || durationSeconds <= 0 || durationSeconds > 600)
      throw new VoiceRecordingError('unavailable');
    const bytes = await readVoiceWorkerBody(incoming, provider);
    if (bytes.subarray(0, 4).toString() !== 'OggS') throw new VoiceRecordingError('unavailable');
    return { bytes, durationSeconds, mime: 'audio/ogg', kind: 'voice' };
  }
}
