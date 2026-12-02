import { statSync } from 'node:fs';
import { EventEmitter } from 'node:events';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  LinuxVoiceSlots,
  VoiceDescriptors,
  voiceRoot,
  type VoiceLifetime,
} from './voice-native-slot.js';

const mocks = vi.hoisted(() => ({
  open: vi.fn(),
  lstat: vi.fn(),
  statfs: vi.fn(),
  spawn: vi.fn(),
}));
vi.mock('node:fs/promises', () => ({ open: mocks.open, lstat: mocks.lstat, statfs: mocks.statfs }));
vi.mock('node:child_process', () => ({ spawn: mocks.spawn }));
function stat(directory: boolean, ino = 1) {
  return Object.assign(statSync(import.meta.filename), {
    mode: directory ? 0o40700 : 0o100600,
    uid: 1000,
    gid: 1000,
    dev: 1,
    ino,
    nlink: 1,
  });
}
function fixture() {
  const controller = new AbortController(),
    close = vi.fn().mockResolvedValue(undefined);
  const lifetime: VoiceLifetime = {
    signal: controller.signal,
    hardAt: 30000000000n,
    quarantined: false,
    assertWork: vi.fn(),
    remaining: () => 30000,
    quarantine: vi.fn(),
  };
  const handles = [
    { fd: 10, close, stat: vi.fn().mockResolvedValue(stat(true)) },
    { fd: 11, close, stat: vi.fn().mockResolvedValue(stat(false)) },
    { fd: 12, close, stat: vi.fn().mockResolvedValue(stat(false)) },
  ];
  mocks.open
    .mockResolvedValueOnce(handles[0])
    .mockResolvedValueOnce(handles[1])
    .mockResolvedValueOnce(handles[2]);
  return { lifetime, close, handles, slots: new LinuxVoiceSlots('/safe/slots') };
}
beforeEach(() => {
  vi.resetAllMocks();
  mocks.lstat.mockImplementation((path: string) => Promise.resolve(stat(!path.endsWith('.lock'))));
  mocks.statfs.mockResolvedValue({ type: 0xef53 });
  mocks.spawn.mockImplementation(() => {
    const child = Object.assign(new EventEmitter(), {
      exitCode: null,
      signalCode: null,
      kill: vi.fn(),
    });
    queueMicrotask(() => {
      child.emit('close', 0, null);
    });
    return child;
  });
});
describe('controlled flock/filesystem contract; no flock executed', () => {
  it('passes the opened description as fd3 and never unlinks or unlocks', async () => {
    const f = fixture(),
      lease = await f.slots.acquire(f.lifetime);
    expect(lease.file.fd).toBe(11);
    expect(mocks.spawn).toHaveBeenCalledWith(
      '/usr/bin/flock',
      ['-x', '-n', '-E75', '3'],
      expect.objectContaining({ shell: false, stdio: ['ignore', 'ignore', 'ignore', 11] }),
    );
    expect(f.close).not.toHaveBeenCalled();
    await lease.release();
    expect(f.close).toHaveBeenCalledTimes(2);
  });
  it('reports busy only after both real-port75 responses and closes contenders', async () => {
    const f = fixture();
    mocks.spawn.mockImplementation(() => {
      const child = new EventEmitter();
      queueMicrotask(() => {
        child.emit('close', 75, null);
      });
      return child;
    });
    await expect(f.slots.acquire(f.lifetime)).rejects.toMatchObject({ reason: 'busy' });
    expect(mocks.spawn).toHaveBeenCalledTimes(2);
    expect(f.close).toHaveBeenCalledTimes(3);
  });
  it.each(['/safe/../slots', '/safe/./slots', '/safe//slots', '/safe/slots/', 'relative'])(
    'rejects noncanonical root %s before opening',
    async (path) => {
      await expect(voiceRoot(path, new VoiceDescriptors())).rejects.toMatchObject({
        reason: 'unavailable',
      });
      expect(mocks.open).not.toHaveBeenCalled();
    },
  );
  it('retains then closes an opened FD whose fstat fails', async () => {
    const f = fixture(),
      broken = f.handles[1];
    broken?.stat.mockRejectedValue(new Error('fstat'));
    await expect(f.slots.acquire(f.lifetime)).rejects.toThrow('fstat');
    expect(f.close).toHaveBeenCalledTimes(2);
    expect(mocks.spawn).not.toHaveBeenCalled();
  });
  it('quarantines owners when cleanup after failed acquisition cannot confirm close', async () => {
    const f = fixture();
    f.handles[1]?.stat.mockRejectedValue(new Error('fstat'));
    f.close.mockRejectedValue(new Error('close unknown'));
    await expect(f.slots.acquire(f.lifetime)).rejects.toThrow('close unknown');
    expect(f.lifetime.quarantine).toHaveBeenCalledOnce();
    await expect(f.slots.acquire(f.lifetime)).rejects.toMatchObject({ reason: 'unavailable' });
    expect(mocks.open).toHaveBeenCalledTimes(2);
  });
  it('rejects a hardlinked slot before executing the helper', async () => {
    const f = fixture();
    mocks.lstat
      .mockResolvedValueOnce(stat(true))
      .mockResolvedValueOnce(stat(true))
      .mockResolvedValueOnce(stat(true))
      .mockResolvedValueOnce(Object.assign(stat(false), { nlink: 2 }));
    await expect(f.slots.acquire(f.lifetime)).rejects.toMatchObject({ reason: 'unavailable' });
    expect(mocks.spawn).not.toHaveBeenCalled();
  });
  it('rejects network filesystem through the owned root FD and closes it without helper start', async () => {
    const f = fixture();
    mocks.statfs.mockResolvedValue({ type: 0x6969 });
    await expect(f.slots.acquire(f.lifetime)).rejects.toMatchObject({ reason: 'unavailable' });
    expect(mocks.open).toHaveBeenCalledOnce();
    expect(mocks.statfs).toHaveBeenCalledWith('/proc/self/fd/10');
    expect(f.close).toHaveBeenCalledOnce();
    expect(mocks.spawn).not.toHaveBeenCalled();
  });
  it('does not close quarantined owners or allow a second failed admission', async () => {
    const f = fixture(),
      lease = await f.slots.acquire(f.lifetime);
    Object.assign(f.lifetime, { quarantined: true });
    await expect(lease.release()).rejects.toMatchObject({ reason: 'unavailable' });
    await expect(f.slots.acquire(f.lifetime)).rejects.toMatchObject({ reason: 'unavailable' });
    expect(f.close).not.toHaveBeenCalled();
    expect(mocks.open).toHaveBeenCalledTimes(2);
  });
});
