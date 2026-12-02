import { spawn } from 'node:child_process';
import { constants, type Stats } from 'node:fs';
import { lstat, open, statfs, type FileHandle } from 'node:fs/promises';
import { dirname, isAbsolute, normalize, parse } from 'node:path';
import { VoiceRecordingError } from '../domain/voice-recording.js';

export interface VoiceLifetime {
  readonly signal: AbortSignal;
  readonly hardAt: bigint;
  readonly quarantined: boolean;
  assertWork(): void;
  remaining(): number;
  quarantine(): void;
}
export const voiceNativeEnvironment = Object.freeze({
  LANG: 'C',
  LC_ALL: 'C',
  TZ: 'UTC',
  PATH: '/usr/local/bin:/usr/bin:/opt/native/bin',
  NODE_ENV: 'production',
});
export function voiceUnavailable(): never {
  throw new VoiceRecordingError('unavailable');
}
export function voiceIdentity(actual: Stats, expected: Stats): void {
  voiceSafeIdentity(actual);
  voiceSafeIdentity(expected);
  if (actual.dev !== expected.dev || actual.ino !== expected.ino) voiceUnavailable();
}
export function voicePrivate(stat: Stats, directory: boolean): void {
  const validType = directory ? stat.isDirectory() : stat.isFile();
  const mode = directory ? 0o700 : 0o600;
  if (!validType || stat.uid !== 1000 || stat.gid !== 1000 || (stat.mode & 0o7777) !== mode)
    voiceUnavailable();
  if (!directory && stat.nlink !== 1) voiceUnavailable();
}
export function voiceAnchor(file: FileHandle): string {
  return '/proc/self/fd/' + String(file.fd);
}
export class VoiceDescriptors {
  private readonly handles = new Set<FileHandle>();
  retain(file: FileHandle): FileHandle {
    this.handles.add(file);
    return file;
  }
  async close(file: FileHandle): Promise<void> {
    await file.close();
    this.handles.delete(file);
  }
  async closeAll(lifetime: VoiceLifetime): Promise<void> {
    for (const file of this.handles) {
      if (lifetime.quarantined || lifetime.remaining() <= 0) voiceUnavailable();
      await this.close(file);
    }
  }
}
/** Roots are preprovisioned; neither admission nor recovery creates lock inodes. */
export async function voiceRoot(path: string, owners: VoiceDescriptors): Promise<FileHandle> {
  if (
    !isAbsolute(path) ||
    normalize(path) !== path ||
    path.endsWith('/') ||
    path.split('/').some((part) => part === '.' || part === '..')
  )
    voiceUnavailable();
  let current = path;
  while (current !== parse(current).root) {
    const stat = await lstat(current);
    voiceAncestor(stat);
    current = dirname(current);
  }
  const expected = await lstat(path);
  voicePrivate(expected, true);
  const root = owners.retain(
    await open(path, constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW),
  );
  const actual = await root.stat();
  voicePrivate(actual, true);
  voiceIdentity(actual, expected);
  const fs = await statfs(voiceAnchor(root));
  if (![0xef53, 0x58465342, 0x9123683e, 0x01021994].includes(fs.type)) voiceUnavailable();
  return root;
}
export interface VoiceSlot {
  readonly file: FileHandle;
  release(): Promise<void>;
}
class LinuxVoiceSlot implements VoiceSlot {
  constructor(
    readonly file: FileHandle,
    private readonly releaseOwned: () => Promise<void>,
  ) {}
  release(): Promise<void> {
    return this.releaseOwned();
  }
}
export class LinuxVoiceSlots {
  private readonly owners = new VoiceDescriptors();
  private occupied = false;
  constructor(private readonly rootPath: string) {}
  async acquire(lifetime: VoiceLifetime): Promise<VoiceSlot> {
    if (this.occupied) voiceUnavailable();
    this.occupied = true;
    lifetime.assertWork();
    try {
      const root = await voiceRoot(this.rootPath, this.owners);
      const first = await this.contender(root, 0, lifetime);
      if (first) return first;
      const second = await this.contender(root, 1, lifetime);
      if (second) return second;
      throw new VoiceRecordingError('busy');
    } catch (error) {
      if (!lifetime.quarantined && lifetime.remaining() > 0) {
        try {
          await this.owners.closeAll(lifetime);
        } catch (closeError) {
          lifetime.quarantine();
          throw closeError;
        }
        this.occupied = false;
      } else lifetime.quarantine();
      throw error;
    }
  }
  private async contender(root: FileHandle, index: number, lifetime: VoiceLifetime) {
    lifetime.assertWork();
    const path = voiceAnchor(root) + '/voice-slot-' + String(index) + '.lock';
    const expected = await lstat(path);
    voicePrivate(expected, false);
    const file = this.owners.retain(await open(path, constants.O_RDWR | constants.O_NOFOLLOW));
    voiceIdentity(await file.stat(), expected);
    const code = await this.lock(file, lifetime);
    lifetime.assertWork();
    if (code === 75) {
      await this.owners.close(file);
      return null;
    }
    if (code !== 0) voiceUnavailable();
    return new LinuxVoiceSlot(file, async () => {
      if (lifetime.quarantined || lifetime.remaining() <= 0) voiceUnavailable();
      voiceIdentity(await lstat(path), expected);
      voicePrivate(await file.stat(), false);
      voiceIdentity(await file.stat(), expected);
      await this.owners.closeAll(lifetime);
      this.occupied = false;
    });
  }
  private lock(file: FileHandle, lifetime: VoiceLifetime): Promise<number> {
    lifetime.assertWork();
    const child = spawn('/usr/bin/flock', ['-x', '-n', '-E75', '3'], {
      shell: false,
      detached: false,
      env: voiceNativeEnvironment,
      stdio: ['ignore', 'ignore', 'ignore', file.fd],
    });
    return new Promise((resolve, reject) => {
      let failure: Error | undefined;
      let killTimer: ReturnType<typeof setTimeout> | undefined;
      const cancel = () => {
        if (child.exitCode === null && child.signalCode === null) child.kill('SIGTERM');
        killTimer ??= setTimeout(
          () => {
            if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
          },
          Math.max(0, Math.min(250, lifetime.remaining() - 1500)),
        );
      };
      child.once('error', () => {
        failure = new VoiceRecordingError('unavailable');
      });
      child.once('close', (code, signal) => {
        lifetime.signal.removeEventListener('abort', cancel);
        clearTimeout(killTimer);
        if (failure || signal || code === null)
          reject(failure ?? new VoiceRecordingError('unavailable'));
        else resolve(code);
      });
      lifetime.signal.addEventListener('abort', cancel, { once: true });
      if (lifetime.signal.aborted) cancel();
    });
  }
}
export function voiceCleanup(lifetime: VoiceLifetime): void {
  if (lifetime.quarantined || lifetime.remaining() <= 0) voiceUnavailable();
}
export function voiceSocket(stat: Stats): void {
  if (
    !stat.isSocket() ||
    stat.uid !== 1000 ||
    stat.gid !== 1000 ||
    (stat.mode & 0o7777) !== 0o600 ||
    stat.nlink !== 1
  )
    voiceUnavailable();
}
function voiceAncestor(stat: Stats): void {
  if (
    !stat.isDirectory() ||
    stat.isSymbolicLink() ||
    (stat.mode & 0o022) !== 0 ||
    (stat.uid !== 0 && stat.uid !== 1000)
  )
    voiceUnavailable();
}
function voiceSafeIdentity(stat: Stats): void {
  if (
    !Number.isSafeInteger(stat.dev) ||
    stat.dev < 0 ||
    !Number.isSafeInteger(stat.ino) ||
    stat.ino <= 0
  )
    voiceUnavailable();
}
