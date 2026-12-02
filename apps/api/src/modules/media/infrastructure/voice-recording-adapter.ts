import { z } from 'zod';
import {
  VoiceNormalizer,
  VoiceRecordingError,
  assertVoiceProbe,
  type NormalizedVoice,
  type VoiceNativeRequest,
  type VoiceNativeHandle,
} from '../domain/voice-recording.js';
import type { VoiceJob, VoiceJobInput, VoiceNativeJobs } from './voice-native-job.js';

const probeSchema = z.object({
  streams: z.array(z.object({ codec_type: z.string(), codec_name: z.string().optional() })).max(2),
  format: z.object({ format_name: z.string(), duration: z.string().optional() }),
});
export { voiceNativeArguments } from './voice-native-arguments.js';
/** Construction does not enable the production binding. */
export class BoundedVoiceNormalizer extends VoiceNormalizer {
  constructor(private readonly jobs: VoiceNativeJobs) {
    super();
  }
  normalize(input: VoiceJobInput): Promise<NormalizedVoice> {
    return this.jobs.run(input, (job) => this.normalizeJob(job));
  }
  private async normalizeJob(job: VoiceJob): Promise<NormalizedVoice> {
    const request = {
      input: '/proc/self/fd/4',
      output: '/proc/self/fd/5',
      maximumBytes: job.maximumBytes,
    };
    await this.probe(job, request, false);
    await this.execute(job, { ...request, operation: 'normalize' });
    await job.validateOutput();
    const duration = await this.probe(job, request, true);
    const bytes = await job.read();
    job.assertWork();
    if (duration === null) throw new VoiceRecordingError('invalid');
    return Object.freeze({ bytes, durationSeconds: duration, mime: 'audio/ogg', kind: 'voice' });
  }
  private async probe(
    job: VoiceJob,
    request: Omit<VoiceNativeRequest, 'operation'>,
    normalized: boolean,
  ): Promise<number | null> {
    const raw = await this.execute(job, { ...request, operation: 'probe' });
    if (Buffer.byteLength(raw) > 1048576) throw new VoiceRecordingError('invalid');
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new VoiceRecordingError('invalid');
    }
    const result = probeSchema.safeParse(parsed);
    if (!result.success) throw new VoiceRecordingError('invalid');
    return assertVoiceProbe(result.data, normalized);
  }
  private async execute(job: VoiceJob, request: VoiceNativeRequest): Promise<string> {
    job.assertWork();
    await job.prepare();
    job.assertWork();
    const child = job.process.start(request);
    let failure: Error | undefined;
    const stop = voiceStop(child, job);
    const cancel = () => {
      try {
        job.assertWork();
      } catch (error) {
        failure ??= voiceFailure(error);
      }
      void stop();
    };
    job.signal.addEventListener('abort', cancel, { once: true });
    if (job.signal.aborted) cancel();
    let result: string | undefined;
    try {
      result = await child.result;
      job.assertWork();
    } catch (error) {
      failure ??= voiceFailure(error);
    }
    const cleanupError = await stop();
    job.signal.removeEventListener('abort', cancel);
    if (failure) throw failure;
    job.assertWork();
    if (cleanupError) throw cleanupError;
    return result ?? '';
  }
}
export class UnadmittedVoiceNormalizer extends VoiceNormalizer {
  normalize(): Promise<NormalizedVoice> {
    return Promise.reject(new VoiceRecordingError('unavailable'));
  }
}
function voiceFailure(error: unknown): Error {
  return error instanceof Error ? error : new VoiceRecordingError('unavailable');
}
function voiceStop(child: VoiceNativeHandle, job: VoiceJob): () => Promise<Error | undefined> {
  let stopped: Promise<Error | undefined> | undefined;
  return () => {
    stopped ??= Promise.resolve()
      .then(() => child.stop())
      .then(
        () => undefined,
        (error: unknown) => {
          job.quarantine();
          return voiceFailure(error);
        },
      );
    return stopped;
  };
}
