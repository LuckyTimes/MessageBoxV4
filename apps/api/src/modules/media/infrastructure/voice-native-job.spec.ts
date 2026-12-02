import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  LinuxVoiceNativeJobs,
  VoiceDeadline,
  VoiceExecutionBinding,
  type VoiceExecutionUnit,
  type VoiceJobInput,
} from './voice-native-job.js';
import { VoiceRecordingError } from '../domain/voice-recording.js';

const state = vi.hoisted(() => ({
  acquire: vi.fn(),
  release: vi.fn(),
  create: vi.fn(),
  cleanup: vi.fn(),
  stop: vi.fn(),
  read: vi.fn(),
  validate: vi.fn(),
  context: vi.fn(),
}));
vi.mock('./voice-native-slot.js', async (original) => {
  const actual = await original<typeof import('./voice-native-slot.js')>();
  return {
    ...actual,
    LinuxVoiceSlots: class {
      acquire = state.acquire;
    },
  };
});
vi.mock('./voice-native-files.js', () => ({
  LinuxVoiceFiles: class {
    create = state.create;
    cleanup = state.cleanup;
    read = state.read;
    validateOutput = state.validate;
    descriptors = () => [4, 5];
  },
}));
vi.mock('./voice-native-process.js', () => ({
  LinuxVoiceNativeProcess: class {
    constructor(context: unknown) {
      state.context(context);
    }
    stop = state.stop;
  },
}));
class ControlledBinding extends VoiceExecutionBinding {
  readonly empty = vi.fn().mockImplementation(() =>
    Promise.resolve({
      unitId: 'a'.repeat(64),
      generation: 'b'.repeat(32),
      cgroupInode: '1:2',
      observedAt: process.hrtime.bigint(),
      nativePids: [],
    }),
  );
  readonly admit = vi.fn().mockImplementation(() => Promise.resolve(this.unit()));
  unit(): VoiceExecutionUnit {
    return {
      unitId: 'a'.repeat(64),
      generation: 'b'.repeat(32),
      cgroupInode: '1:2',
      admittedAt: process.hrtime.bigint(),
      maximumPipeRead: 65536,
      nodeVersion: process.version,
      guardReviewSha256: 'c'.repeat(64),
      confirmNativeEmpty: this.empty,
    };
  }
}
function fixture() {
  const binding = new ControlledBinding(),
    controller = new AbortController();
  const input: VoiceJobInput = {
    bytes: Buffer.from('synthetic'),
    provider: 'telegram',
    signal: controller.signal,
  };
  const jobs = new LinuxVoiceNativeJobs(
    { slots: '/slots', input: '/input', output: '/output' },
    binding,
  );
  const result = {
    bytes: Buffer.from('OggS'),
    durationSeconds: 1,
    kind: 'voice' as const,
    mime: 'audio/ogg' as const,
  };
  return { jobs, binding, controller, input, result };
}
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'hrtime'] });
  vi.clearAllMocks();
  state.acquire.mockResolvedValue({ file: { fd: 9 }, release: state.release });
  state.release.mockResolvedValue(undefined);
  state.create.mockResolvedValue(undefined);
  state.cleanup.mockResolvedValue(undefined);
  state.stop.mockResolvedValue(undefined);
});
afterEach(() => {
  vi.useRealTimers();
});
describe('whole-job lifetime with controlled ports, no real unit proof', () => {
  it('retains lease through native stop, external receipt and file cleanup', async () => {
    const f = fixture(),
      order: string[] = [];
    state.stop.mockImplementation(() => {
      order.push('stop');
      return Promise.resolve();
    });
    state.cleanup.mockImplementation(() => {
      order.push('cleanup');
      return Promise.resolve();
    });
    state.release.mockImplementation(() => {
      order.push('release');
      return Promise.resolve();
    });
    await expect(f.jobs.run(f.input, () => Promise.resolve(f.result))).resolves.toEqual(f.result);
    expect(f.binding.admit).toHaveBeenCalledWith(expect.anything(), {
      provider: 'telegram',
      maximumBytes: 20971520,
    });
    expect(order).toEqual(['stop', 'cleanup', 'release']);
    expect(f.binding.empty).toHaveBeenCalledOnce();
    expect(state.acquire).toHaveBeenCalledOnce();
  });
  it('fails closed without external binding before acquiring anything', async () => {
    const f = fixture(),
      jobs = new LinuxVoiceNativeJobs({ slots: '/slots', input: '/input', output: '/output' });
    await expect(jobs.run(f.input, () => Promise.resolve(f.result))).rejects.toMatchObject({
      reason: 'unavailable',
    });
    expect(state.acquire).not.toHaveBeenCalled();
  });
  it('provisions WhatsApp budget inside the original admission deadline', async () => {
    const f = fixture();
    f.binding.admit.mockImplementation(async () => {
      await vi.advanceTimersByTimeAsync(28000);
      return f.binding.unit();
    });
    await expect(
      f.jobs.run({ ...f.input, provider: 'whatsapp' }, () => Promise.resolve(f.result)),
    ).rejects.toMatchObject({ reason: 'timeout' });
    expect(f.binding.admit).toHaveBeenCalledWith(expect.anything(), {
      provider: 'whatsapp',
      maximumBytes: 16777216,
    });
    expect(state.acquire).not.toHaveBeenCalled();
  });
  it('quarantines a partial second-root creation with failed exact cleanup', async () => {
    const f = fixture();
    state.create.mockRejectedValue(new VoiceRecordingError('unavailable'));
    state.cleanup.mockRejectedValue(new VoiceRecordingError('unavailable'));
    await expect(f.jobs.run(f.input, () => Promise.resolve(f.result))).rejects.toMatchObject({
      reason: 'unavailable',
    });
    expect(state.release).not.toHaveBeenCalled();
    await expect(f.jobs.run(f.input, () => Promise.resolve(f.result))).rejects.toMatchObject({
      reason: 'unavailable',
    });
    expect(state.create).toHaveBeenCalledOnce();
  });
  it('rejects preadmission cancellation without a helper', async () => {
    const f = fixture();
    f.controller.abort();
    await expect(f.jobs.run(f.input, () => Promise.resolve(f.result))).rejects.toMatchObject({
      reason: 'cancelled',
    });
    expect(state.acquire).not.toHaveBeenCalled();
  });
  it('includes slow slot admission in the same28/30 second clock', async () => {
    const f = fixture();
    state.acquire.mockImplementation(async () => {
      await vi.advanceTimersByTimeAsync(27000);
      return { file: { fd: 9 }, release: state.release };
    });
    await expect(
      f.jobs.run(f.input, async (job) => {
        await vi.advanceTimersByTimeAsync(1000);
        job.assertWork();
        return f.result;
      }),
    ).rejects.toMatchObject({ reason: 'timeout' });
    expect(state.release).toHaveBeenCalledOnce();
  });
  it('keeps a pending filesystem continuation and lease quarantined after30 seconds', async () => {
    const f = fixture();
    let complete: (() => void) | undefined;
    state.create.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          complete = resolve;
        }),
    );
    const pending = f.jobs
      .run(f.input, () => Promise.resolve(f.result))
      .catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(30000);
    expect(await pending).toMatchObject({ reason: 'timeout' });
    complete?.();
    await vi.advanceTimersByTimeAsync(1);
    expect(state.release).not.toHaveBeenCalled();
    await expect(f.jobs.run(f.input, () => Promise.resolve(f.result))).rejects.toMatchObject({
      reason: 'unavailable',
    });
    expect(state.create).toHaveBeenCalledOnce();
  });
  it('rejects a forged or survivor-bearing empty receipt and never releases', async () => {
    const f = fixture();
    f.binding.empty.mockResolvedValue({
      unitId: 'wrong',
      generation: 'b'.repeat(32),
      cgroupInode: '1:2',
      observedAt: 0n,
      nativePids: [5],
    });
    await expect(f.jobs.run(f.input, () => Promise.resolve(f.result))).rejects.toMatchObject({
      reason: 'unavailable',
    });
    expect(state.release).not.toHaveBeenCalled();
  });
  it('quarantines cleanup failure instead of returning successful bytes', async () => {
    const f = fixture();
    state.cleanup.mockRejectedValue(new VoiceRecordingError('unavailable'));
    await expect(f.jobs.run(f.input, () => Promise.resolve(f.result))).rejects.toMatchObject({
      reason: 'unavailable',
    });
    expect(state.release).not.toHaveBeenCalled();
  });
  it('preserves the primary domain failure while quarantining failed cleanup', async () => {
    const f = fixture();
    state.cleanup.mockRejectedValue(new VoiceRecordingError('unavailable'));
    await expect(
      f.jobs.run(f.input, () => Promise.reject(new VoiceRecordingError('invalid'))),
    ).rejects.toMatchObject({ reason: 'invalid' });
    expect(state.release).not.toHaveBeenCalled();
    await expect(f.jobs.run(f.input, () => Promise.resolve(f.result))).rejects.toMatchObject({
      reason: 'unavailable',
    });
  });
  it('does not return a result cancelled during cleanup', async () => {
    const f = fixture();
    state.cleanup.mockImplementation(() => {
      f.controller.abort();
      return Promise.resolve();
    });
    await expect(f.jobs.run(f.input, () => Promise.resolve(f.result))).rejects.toMatchObject({
      reason: 'cancelled',
    });
    expect(state.release).toHaveBeenCalledOnce();
  });
  it('starts absolute deadline before admission and preserves timeout reason', async () => {
    const deadline = new VoiceDeadline(new AbortController().signal);
    await vi.advanceTimersByTimeAsync(28000);
    expect(() => {
      deadline.assertWork();
    }).toThrow(VoiceRecordingError);
    expect(deadline.remaining()).toBe(2000);
    deadline.dispose();
  });
});
