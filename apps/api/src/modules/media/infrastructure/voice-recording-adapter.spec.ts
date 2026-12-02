import { describe, expect, it, vi } from 'vitest';
import { BoundedVoiceNormalizer, voiceNativeArguments } from './voice-recording-adapter.js';
import { VoiceNativeJobs, type VoiceJobInput } from './voice-native-job.js';
import {
  VoiceNativeProcess,
  VoiceRecordingError,
  assertVoiceBytes,
  assertVoiceProbe,
  type VoiceNativeRequest,
  type NormalizedVoice,
} from '../domain/voice-recording.js';

class ControlledProcess extends VoiceNativeProcess {
  readonly calls: VoiceNativeRequest[] = [];
  stopped = 0;
  format = 'ogg';
  duration = '1';
  streams = [{ codec_type: 'audio', codec_name: 'opus' }];
  failure = false;
  raw: string | undefined;
  stopFailure: Error | undefined;
  stopResult: Promise<void> | undefined;
  onStart: (() => void) | undefined;
  onStop: (() => void) | undefined;
  start(request: VoiceNativeRequest) {
    this.calls.push(request);
    this.onStart?.();
    return {
      result: this.failure
        ? Promise.reject(new VoiceRecordingError('invalid'))
        : Promise.resolve(
            this.raw ??
              JSON.stringify({
                streams: this.streams,
                format: { format_name: this.format, duration: this.duration },
              }),
          ),
      stop: () => {
        this.stopped++;
        this.onStop?.();
        return (
          this.stopResult ??
          (this.stopFailure ? Promise.reject(this.stopFailure) : Promise.resolve())
        );
      },
    };
  }
}
class ControlledJobs extends VoiceNativeJobs {
  readonly process = new ControlledProcess();
  cleaned = false;
  quarantined = false;
  output = Buffer.from('OggS controlled bytes, not real encoded media');
  async run(
    input: VoiceJobInput,
    work: Parameters<VoiceNativeJobs['run']>[1],
  ): Promise<NormalizedVoice> {
    assertVoiceBytes(input.bytes.byteLength, input.provider);
    const assertWork = () => {
      if (this.quarantined) throw new VoiceRecordingError('unavailable');
      if (input.signal.aborted) throw new VoiceRecordingError('cancelled');
    };
    assertWork();
    try {
      return await work({
        process: this.process,
        signal: input.signal,
        maximumBytes: input.provider === 'whatsapp' ? 16777216 : 20971520,
        assertWork,
        quarantine: () => {
          this.quarantined = true;
        },
        prepare: () => Promise.resolve(),
        read: () => {
          assertVoiceBytes(this.output.length, input.provider);
          return Promise.resolve(this.output);
        },
        validateOutput: () => Promise.resolve(),
      });
    } finally {
      this.cleaned = true;
    }
  }
}
function fixture() {
  const jobs = new ControlledJobs(),
    controller = new AbortController();
  return {
    jobs,
    process: jobs.process,
    controller,
    normalizer: new BoundedVoiceNormalizer(jobs),
    input: {
      bytes: Buffer.from('controlled input'),
      provider: 'telegram' as const,
      signal: controller.signal,
    },
  };
}
function rejectingStopFixture(abort: boolean) {
  const f = fixture();
  f.process.failure = true;
  f.process.stopFailure = new Error('cleanup rejected');
  f.process.onStart = () => {
    if (abort) f.controller.abort();
  };
  return f;
}
describe('MB4-060 job-scoped adapter orchestration; no native execution', () => {
  it.each([
    { label: 'abort', abort: true, reason: 'cancelled' },
    { label: 'domain', abort: false, reason: 'invalid' },
  ])('owns rejecting stop and preserves primary $label failure', async ({ abort, reason }) => {
    const f = rejectingStopFixture(abort);
    const unhandled = vi.fn();
    process.on('unhandledRejection', unhandled);
    try {
      await expect(f.normalizer.normalize(f.input)).rejects.toMatchObject({ reason });
      await new Promise<void>((resolve) => {
        setImmediate(resolve);
      });
      expect(f.process.stopped).toBe(1);
      expect(f.jobs.quarantined).toBe(true);
      expect(f.jobs.cleaned).toBe(true);
      expect(unhandled).not.toHaveBeenCalled();
    } finally {
      process.removeListener('unhandledRejection', unhandled);
    }
  });
  it('waits for the retained stop promise before returning the primary cancellation', async () => {
    const f = rejectingStopFixture(true),
      settled = vi.fn();
    let rejectStop: ((error: Error) => void) | undefined;
    f.process.stopResult = new Promise<void>((_resolve, reject) => {
      rejectStop = reject;
    });
    const pending = f.normalizer.normalize(f.input).catch((error: unknown) => {
      settled();
      return error;
    });
    await new Promise<void>((resolve) => {
      setImmediate(resolve);
    });
    expect(f.process.stopped).toBe(1);
    expect(settled).not.toHaveBeenCalled();
    rejectStop?.(new Error('delayed cleanup rejection'));
    expect(await pending).toMatchObject({ reason: 'cancelled' });
    expect(f.jobs.quarantined).toBe(true);
  });
  it('preserves cancellation arriving while the shared stop promise is pending', async () => {
    const f = fixture();
    f.process.stopFailure = new Error('secondary cleanup');
    f.process.onStop = () => {
      f.controller.abort();
    };
    await expect(f.normalizer.normalize(f.input)).rejects.toMatchObject({ reason: 'cancelled' });
    await new Promise<void>((resolve) => {
      setImmediate(resolve);
    });
    expect(f.process.stopped).toBe(1);
    expect(f.jobs.quarantined).toBe(true);
  });
  it('preprobes, normalizes and postprobes through one owned job', async () => {
    const f = fixture();
    const result = await f.normalizer.normalize(f.input);
    expect(result).toMatchObject({ kind: 'voice', mime: 'audio/ogg', durationSeconds: 1 });
    expect(f.process.calls.map((request) => request.operation)).toEqual([
      'probe',
      'normalize',
      'probe',
    ]);
    expect(f.process.stopped).toBe(3);
    expect(f.jobs.cleaned).toBe(true);
  });
  it('rejects cancellation before creating a process', async () => {
    const f = fixture();
    f.controller.abort();
    await expect(f.normalizer.normalize(f.input)).rejects.toMatchObject({ reason: 'cancelled' });
    expect(f.process.calls).toEqual([]);
  });
  it('cleans a failed operation and allows the next logical job', async () => {
    const f = fixture();
    f.process.failure = true;
    await expect(f.normalizer.normalize(f.input)).rejects.toMatchObject({ reason: 'invalid' });
    expect(f.jobs.cleaned).toBe(true);
    f.process.failure = false;
    await expect(f.normalizer.normalize(f.input)).resolves.toMatchObject({ kind: 'voice' });
  });
  it.each(['video', 'subtitle'])('rejects a %s stream before conversion', async (type) => {
    const f = fixture();
    f.process.streams = [{ codec_type: type, codec_name: 'opus' }];
    await expect(f.normalizer.normalize(f.input)).rejects.toMatchObject({ reason: 'invalid' });
    expect(f.process.calls).toHaveLength(1);
  });
  it('rejects multiple streams before conversion', async () => {
    const f = fixture();
    f.process.streams.push({ codec_type: 'audio', codec_name: 'opus' });
    await expect(f.normalizer.normalize(f.input)).rejects.toMatchObject({ reason: 'invalid' });
    expect(f.process.calls).toHaveLength(1);
  });
  it.each([
    { label: 'empty', raw: '' },
    { label: 'shape', raw: '{}' },
    { label: 'text', raw: 'not-json' },
    { label: 'oversized', raw: 'x'.repeat(1048577) },
  ])('rejects $label probe', async ({ raw }) => {
    const f = fixture();
    f.process.raw = raw;
    await expect(f.normalizer.normalize(f.input)).rejects.toMatchObject({ reason: 'invalid' });
    expect(f.process.stopped).toBe(1);
  });
  it('rejects oversized WhatsApp output', async () => {
    const f = fixture();
    f.jobs.output = Buffer.alloc(16777217);
    await expect(
      f.normalizer.normalize({ ...f.input, provider: 'whatsapp' }),
    ).rejects.toMatchObject({ reason: 'invalid' });
  });
  it('constructs fixed file-only 32k Opus arguments', () => {
    const args = voiceNativeArguments({
      operation: 'normalize',
      input: '/proc/self/fd/4',
      output: '/proc/self/fd/5',
      maximumBytes: 20971520,
    });
    expect(args).toContain('libopus');
    expect(args).toContain('32k');
    expect(args).toContain('file');
    expect(args).toContain('20971521');
    expect(args).not.toContain('http');
    expect(args).not.toContain('/bin/sh');
  });
});
describe('voice byte and probe predicates', () => {
  it.each(['telegram', 'max', 'whatsapp'] as const)(
    'accepts exact %s ceiling and rejects +1',
    (provider) => {
      const maximum = provider === 'whatsapp' ? 16777216 : 20971520;
      expect(() => {
        assertVoiceBytes(maximum, provider);
      }).not.toThrow();
      expect(() => {
        assertVoiceBytes(maximum + 1, provider);
      }).toThrow(VoiceRecordingError);
      expect(() => {
        assertVoiceBytes(0, provider);
      }).toThrow(VoiceRecordingError);
    },
  );
  it.each(['0', '-1', 'NaN', 'Infinity', '', '600.001'])(
    'rejects invalid duration %s',
    (duration) => {
      expect(() =>
        assertVoiceProbe(
          {
            streams: [{ codec_type: 'audio', codec_name: 'opus' }],
            format: { format_name: 'ogg', duration },
          },
          true,
        ),
      ).toThrow(VoiceRecordingError);
    },
  );
  it('accepts exactly600 seconds', () => {
    expect(
      assertVoiceProbe(
        {
          streams: [{ codec_type: 'audio', codec_name: 'opus' }],
          format: { format_name: 'ogg', duration: '600' },
        },
        true,
      ),
    ).toBe(600);
  });
});
