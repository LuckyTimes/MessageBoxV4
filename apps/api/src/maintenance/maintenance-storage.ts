import { spawn } from 'node:child_process';
import { constants } from 'node:fs';
import { open, lstat, realpath } from 'node:fs/promises';
import type { MaintenanceFile } from '#modules/media';
import { hash, privateFile, requireProof } from './maintenance-proof.js';

async function absent(path: string) {
  try {
    await lstat(path);
    return false;
  } catch (error: unknown) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return true;
    throw error;
  }
}

// PrivateAttachmentStorage owns unlink and hashes keys within the tenant directory.
export async function verifyStorage(
  tenantId: string,
  files: readonly MaintenanceFile[],
  phase: 'before' | 'pending' | 'after',
): Promise<void> {
  if (!files.length) return;
  const dir = '/results/media/' + tenantId;
  requireProof((await realpath(dir)) === dir && ((await lstat(dir)).mode & 0o077) === 0);
  for (const file of files) {
    const path = dir + '/' + hash(file.key);
    requireProof(await absent(path + '.pending'));
    const missing = await absent(path);
    if (phase === 'after') requireProof(missing);
    else if (!missing || phase === 'before') {
      const bytes = await privateFile(path, file.bytes);
      requireProof(bytes.length === file.bytes && hash(bytes) === file.sha256);
    }
  }
}

export async function stopped(instance: string): Promise<void> {
  const dir = '/results/instance';
  const stat = await lstat(dir);
  requireProof(stat.isDirectory() && (stat.mode & 0o077) === 0 && (await realpath(dir)) === dir);
  requireProof(hash(String(stat.dev) + ':' + String(stat.ino)) === instance);
  requireProof((await privateFile(dir + '/assigned-intent')).toString() === 'stopped\n');
  requireProof(await absent(dir + '/assigned-writer'));
}

// The child locks the inherited open file description. Its parent retains it across both commits.
export async function withStoppedInstance<T>(instance: string, work: () => Promise<T>): Promise<T> {
  const fd = await open(
    '/results/instance',
    constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW,
  );
  try {
    const stat = await fd.stat();
    requireProof(hash(String(stat.dev) + ':' + String(stat.ino)) === instance);
    const lock = spawn('/usr/bin/flock', ['-xn', '3'], {
      stdio: ['ignore', 'ignore', 'ignore', fd.fd],
      env: {},
      timeout: 2000,
    });
    const code = await new Promise<number | null>((resolve, reject) => {
      lock.once('error', reject);
      lock.once('close', (code) => {
        resolve(code);
      });
    });
    requireProof(code === 0);
    await stopped(instance);
    return await work();
  } finally {
    await fd.close();
  }
}
