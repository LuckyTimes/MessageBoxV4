import { DomainError } from '#shared/domain/domain-error';

export type VoiceProvider = 'telegram' | 'whatsapp' | 'max';
export type VoiceFailure = 'invalid' | 'busy' | 'timeout' | 'cancelled' | 'unavailable';
export class VoiceRecordingError extends DomainError {
  readonly code: string;
  readonly kind: 'validation' | 'conflict' | 'unavailable';
  constructor(readonly reason: VoiceFailure) {
    super('Voice preparation ' + reason + '.');
    const codes = {
      invalid: 'VALIDATION_FAILED',
      busy: 'DEPENDENCY_UNAVAILABLE',
      timeout: 'DEPENDENCY_UNAVAILABLE',
      cancelled: 'SCOPE_CHANGED',
      unavailable: 'DEPENDENCY_UNAVAILABLE',
    } as const;
    this.code = codes[reason];
    this.kind =
      reason === 'invalid' ? 'validation' : reason === 'cancelled' ? 'conflict' : 'unavailable';
  }
}
export function voiceByteLimit(provider: VoiceProvider): number {
  return provider === 'whatsapp' ? 16777216 : 20971520;
}
export function assertVoiceBytes(bytes: number, provider: VoiceProvider): void {
  if (!Number.isSafeInteger(bytes) || bytes <= 0 || bytes > voiceByteLimit(provider))
    throw new VoiceRecordingError('invalid');
}
export interface VoiceProbe {
  readonly streams: readonly Readonly<{ codec_type: string; codec_name?: string }>[];
  readonly format: Readonly<{ format_name: string; duration?: string }>;
}
export function assertVoiceProbe(probe: VoiceProbe, normalized: boolean): number | null {
  const stream = probe.streams[0];
  if (probe.streams.length !== 1 || stream?.codec_type !== 'audio')
    throw new VoiceRecordingError('invalid');
  const formats = probe.format.format_name.split(',');
  if (!formats.some((name) => ['ogg', 'webm', 'matroska', 'mov', 'mp4', 'wav'].includes(name)))
    throw new VoiceRecordingError('invalid');
  if (normalized && (probe.format.format_name !== 'ogg' || stream.codec_name !== 'opus'))
    throw new VoiceRecordingError('invalid');
  return voiceDuration(probe.format.duration, normalized);
}
function voiceDuration(raw: string | undefined, normalized: boolean): number | null {
  if (raw === undefined && !normalized) return null;
  const duration = Number(raw);
  if (raw?.trim() === '' || !Number.isFinite(duration) || duration <= 0 || duration > 600)
    throw new VoiceRecordingError('invalid');
  return duration;
}
export interface NormalizedVoice {
  readonly bytes: Uint8Array;
  readonly durationSeconds: number;
  readonly mime: 'audio/ogg';
  readonly kind: 'voice';
}
export abstract class VoiceNormalizer {
  abstract normalize(
    input: Readonly<{
      bytes: Uint8Array;
      provider: VoiceProvider;
      signal: AbortSignal;
      job?: Readonly<{ id: string; attempt: number }>;
    }>,
  ): Promise<NormalizedVoice>;
}
export interface VoiceNativeRequest {
  readonly operation: 'probe' | 'normalize';
  readonly input: string;
  readonly output: string;
  readonly maximumBytes: number;
}
export interface VoiceNativeHandle {
  /** Bounded stdout (<=1MiB), successful exit only; process errors are safe domain errors. */
  readonly result: Promise<string>;
  /** Must kill if live, close pipes, and confirm reap before resolving. Always called. */
  stop(): Promise<void>;
}
/** No implementation is admitted into the API by the bounded-development grant.
 * 102/021 must supply the exact guarded scratch-image transport, never a binary copy. */
export abstract class VoiceNativeProcess {
  abstract start(request: VoiceNativeRequest): VoiceNativeHandle;
}
