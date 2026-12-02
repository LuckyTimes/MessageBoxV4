import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import type { SocketConstructorOpts } from 'node:net';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LinuxVoiceNativeProcess } from './voice-native-process.js';
import { VoiceStderrPair } from './voice-native-stderr.js';
import { VoiceDeadline } from './voice-native-job.js';

const mocks = vi.hoisted(() => ({
  spawn: vi.fn(),
  options: vi.fn<(options: SocketConstructorOpts) => void>(),
}));
vi.mock('node:child_process', () => ({ spawn: mocks.spawn }));
vi.mock('node:net', async () => {
  const { EventEmitter: Events } = await import('node:events');
  return {
    createServer: () => new Events(),
    Socket: class extends Events {
      readableLength = 0;
      constructor(options: SocketConstructorOpts) {
        super();
        mocks.options(options);
      }
      destroy() {
        this.emit('close');
      }
    },
  };
});
function fixture(hwm = 65536) {
  const controller = new AbortController(),
    lifetime = new VoiceDeadline(controller.signal);
  const stdout = new PassThrough({ highWaterMark: hwm });
  const child = Object.assign(new EventEmitter(), { stdout, kill: vi.fn() });
  mocks.spawn.mockReturnValue(child);
  const stderr = {
    inherit: vi.fn().mockReturnValue(new PassThrough()),
    spawned: vi.fn(),
    wait: vi.fn().mockResolvedValue(undefined),
    cleanup: vi.fn().mockResolvedValue(undefined),
  };
  const descriptors = vi.fn((postprobe: boolean): readonly [number, number] =>
    postprobe ? [15, 15] : [14, 15],
  );
  const native = new LinuxVoiceNativeProcess({
    lifetime,
    leaseFd: 9,
    maximumBytes: 20971520,
    cwd: '/private',
    maximumPipeRead: 65536,
    descriptors,
    stderr: () => Promise.resolve(stderr),
  });
  const request = {
    operation: 'probe' as const,
    input: '/proc/self/fd/4',
    output: '/proc/self/fd/5',
    maximumBytes: 20971520,
  };
  return { controller, lifetime, stdout, child, stderr, native, request, descriptors };
}
beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});
describe('real process adapter with mocked spawn, no executable launched', () => {
  it('uses fixed argv, exact environment and the same lease fd3', async () => {
    const f = fixture();
    await f.native.prepare();
    const handle = f.native.start(f.request);
    f.child.emit('spawn');
    f.child.emit('exit', 0);
    f.child.emit('close', 0, null);
    await expect(handle.result).resolves.toBe('');
    await handle.stop();
    expect(mocks.spawn).toHaveBeenCalledWith(
      '/opt/native/bin/ffprobe',
      expect.any(Array),
      expect.objectContaining({
        shell: false,
        stdio: ['ignore', 'pipe', expect.any(PassThrough), 9, 14, 15],
        env: {
          LANG: 'C',
          LC_ALL: 'C',
          TZ: 'UTC',
          PATH: '/usr/local/bin:/usr/bin:/opt/native/bin',
          NODE_ENV: 'production',
        },
      }),
    );
    expect(f.stderr.spawned).toHaveBeenCalledOnce();
    f.lifetime.dispose();
  });
  it('inherits one lease across all three operations and remaps output for postprobe', async () => {
    const f = fixture();
    await f.native.prepare();
    const first = f.native.start(f.request);
    f.child.emit('exit', 0);
    f.child.emit('close', 0, null);
    await first.result;
    await first.stop();
    await f.native.prepare();
    const second = f.native.start({ ...f.request, operation: 'normalize' });
    f.child.emit('exit', 0);
    f.child.emit('close', 0, null);
    await second.result;
    await second.stop();
    await f.native.prepare();
    const third = f.native.start(f.request);
    f.child.emit('exit', 0);
    f.child.emit('close', 0, null);
    await third.result;
    await third.stop();
    expect(f.descriptors.mock.calls).toEqual([[false], [false], [true]]);
    expect(mocks.spawn).toHaveBeenLastCalledWith(
      '/opt/native/bin/ffprobe',
      expect.any(Array),
      expect.objectContaining({ stdio: ['ignore', 'pipe', expect.any(PassThrough), 9, 15, 15] }),
    );
    f.lifetime.dispose();
  });
  it('does not settle on exit before close and stderr EOF', async () => {
    const f = fixture();
    let eof: (() => void) | undefined;
    f.stderr.wait.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          eof = resolve;
        }),
    );
    await f.native.prepare();
    const handle = f.native.start(f.request),
      settled = vi.fn();
    void handle.result.then(settled);
    f.child.emit('exit', 0);
    await Promise.resolve();
    expect(settled).not.toHaveBeenCalled();
    f.child.emit('close', 0, null);
    await Promise.resolve();
    expect(settled).not.toHaveBeenCalled();
    eof?.();
    await handle.result;
    expect(settled).toHaveBeenCalledOnce();
    f.lifetime.dispose();
  });
  it('uses actual default64KiB HWM and preserves a small probe result', async () => {
    const f = fixture();
    await f.native.prepare();
    const handle = f.native.start(f.request);
    f.stdout.write(Buffer.from('{"ok":true}'));
    await Promise.resolve();
    f.stdout.emit('readable');
    f.child.emit('exit', 0);
    f.child.emit('close', 0, null);
    await expect(handle.result).resolves.toBe('{"ok":true}');
    expect(f.stdout.readableHighWaterMark).toBe(65536);
    f.lifetime.dispose();
  });
  it('rejects unknown stdout HWM instead of using tiny mock assumptions', async () => {
    const f = fixture(16);
    await f.native.prepare();
    const handle = f.native.start(f.request);
    f.child.emit('exit', 0);
    f.child.emit('close', 0, null);
    await expect(handle.result).rejects.toMatchObject({ reason: 'unavailable' });
    expect(f.child.kill).toHaveBeenCalledWith('SIGTERM');
    f.lifetime.dispose();
  });
  it('rejects stdout retained+pending+allocation overflow before copying', async () => {
    const f = fixture();
    await f.native.prepare();
    const handle = f.native.start(f.request);
    f.stdout.write(Buffer.alloc(262145));
    f.stdout.emit('readable');
    f.child.emit('exit', 0);
    f.child.emit('close', 0, null);
    await expect(handle.result).rejects.toMatchObject({ reason: 'invalid' });
    f.lifetime.dispose();
  });
  it('maps nonzero exit to a safe failure and waits for close', async () => {
    const f = fixture();
    await f.native.prepare();
    const handle = f.native.start(f.request);
    f.child.emit('exit', 2);
    f.child.emit('close', 2, null);
    await expect(handle.result).rejects.toMatchObject({ reason: 'invalid' });
    f.lifetime.dispose();
  });
  it('orders idempotent TERM then KILL without treating kill return as reap', async () => {
    const f = fixture();
    await f.native.prepare();
    const handle = f.native.start(f.request);
    f.controller.abort();
    const a = handle.stop(),
      b = handle.stop();
    await vi.advanceTimersByTimeAsync(250);
    expect(f.child.kill.mock.calls).toEqual([['SIGTERM'], ['SIGKILL']]);
    f.child.emit('exit', null);
    f.child.emit('close', null, 'SIGKILL');
    await expect(handle.result).rejects.toMatchObject({ reason: 'cancelled' });
    await Promise.all([a, b]);
    f.lifetime.dispose();
  });
  it('preserves cancellation after child exit while stderr EOF is pending', async () => {
    const f = fixture();
    let failed: ((error: Error) => void) | undefined;
    f.stderr.wait.mockImplementation(
      () =>
        new Promise<void>((_resolve, reject) => {
          failed = reject;
        }),
    );
    f.stderr.cleanup.mockImplementation(() => {
      failed?.(new Error('closed without EOF'));
      return Promise.resolve();
    });
    await f.native.prepare();
    const handle = f.native.start(f.request);
    f.child.emit('exit', 0);
    f.child.emit('close', 0, null);
    f.controller.abort();
    await expect(handle.result).rejects.toMatchObject({ reason: 'cancelled' });
    expect(f.child.kill).not.toHaveBeenCalled();
    f.lifetime.dispose();
  });
  it('still escalates to KILL when stderr cleanup fails during cancellation', async () => {
    const f = fixture();
    f.stderr.cleanup.mockRejectedValue(new Error('unknown socket identity'));
    await f.native.prepare();
    const handle = f.native.start(f.request);
    f.controller.abort();
    const stop = handle.stop();
    expect(handle.stop()).toBe(stop);
    const rejected = expect(stop).rejects.toThrow('unknown socket identity');
    await vi.advanceTimersByTimeAsync(250);
    expect(f.child.kill.mock.calls).toEqual([['SIGTERM'], ['SIGKILL']]);
    f.child.emit('exit', null);
    f.child.emit('close', null, 'SIGKILL');
    await expect(handle.result).rejects.toMatchObject({ reason: 'cancelled' });
    await rejected;
    expect(f.lifetime.quarantined).toBe(true);
    f.lifetime.dispose();
  });
  it('rejects caller-selected paths before spawn', async () => {
    const f = fixture();
    await f.native.prepare();
    expect(() => f.native.start({ ...f.request, input: '/user/file' })).toThrow();
    expect(mocks.spawn).not.toHaveBeenCalled();
    f.lifetime.dispose();
  });
});
describe('onread source logic with mocked sockets, not actual socket lifecycle proof', () => {
  it('reuses exactly64KiB with no retained stderr body and rejects cumulative+1', async () => {
    const lifetime = new VoiceDeadline(new AbortController().signal);
    const pair = new VoiceStderrPair('/private/stderr', lifetime);
    const onread = mocks.options.mock.calls[0]?.[0].onread;
    if (!onread || typeof onread.buffer === 'function')
      throw new Error('Missing fixed onread buffer');
    expect(onread.buffer.byteLength).toBe(65536);
    expect(onread.callback(65536, onread.buffer)).toBe(true);
    expect(onread.callback(1, onread.buffer)).toBe(false);
    pair.reader.emit('end');
    pair.reader.emit('close');
    await expect(pair.wait()).rejects.toMatchObject({ reason: 'invalid' });
    lifetime.dispose();
  });
  it('rejects an unexpected callback allocation', async () => {
    const lifetime = new VoiceDeadline(new AbortController().signal);
    const pair = new VoiceStderrPair('/private/stderr', lifetime);
    const onread = mocks.options.mock.calls[0]?.[0].onread;
    expect(onread?.callback(1, Buffer.alloc(1))).toBe(false);
    pair.reader.emit('close');
    await expect(pair.wait()).rejects.toMatchObject({ reason: 'invalid' });
    lifetime.dispose();
  });
});
