import { randomUUID, createHash } from 'node:crypto';
import { constants } from 'node:fs';
import { lstat, mkdir, open, rename } from 'node:fs/promises';
import { dirname, isAbsolute, join, parse } from 'node:path';
import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { AppConfig } from '#platform/config/app-config';
import { ProviderAuthPrivateStorage } from '../application/provider-auth-private.js';
import {
  ProviderAuthUnavailableError,
  type ProviderAuthBinding,
  type ProviderAuthStore,
} from '../domain/provider-auth.js';

const storedSchema = z.strictObject({
  binding: z.string(),
  credentials: z.strictObject({ appId: z.int().positive(), appHash: z.string().min(1) }).optional(),
  graph: z.array(z.strictObject({ name: z.string().min(1), bytes: z.base64() })),
});
function owner(binding: ProviderAuthBinding): string {
  return createHash('sha256').update(JSON.stringify(binding)).digest('hex');
}
function privateMode(mode: number, uid: number): void {
  if ((mode & 0o077) !== 0 || (process.getuid && uid !== process.getuid()))
    throw new ProviderAuthUnavailableError();
}
@Injectable()
export class PrivateProviderAuthStorage extends ProviderAuthPrivateStorage {
  constructor(private readonly config: AppConfig) {
    super();
  }
  private async directory(binding: ProviderAuthBinding): Promise<string> {
    const root = this.config.providerAuthStorageRoot;
    if (!root || !isAbsolute(root)) throw new ProviderAuthUnavailableError();
    let current = root;
    while (current !== parse(current).root) {
      const stat = await lstat(current);
      if (!stat.isDirectory() || stat.isSymbolicLink()) throw new ProviderAuthUnavailableError();
      current = dirname(current);
    }
    const stat = await lstat(root);
    privateMode(stat.mode, stat.uid);
    const directory = join(root, owner(binding));
    await mkdir(directory, { mode: 0o700 }).catch((error: unknown) => {
      if (!(error instanceof Error && 'code' in error && error.code === 'EEXIST')) throw error;
    });
    const account = await lstat(directory);
    if (!account.isDirectory() || account.isSymbolicLink())
      throw new ProviderAuthUnavailableError();
    privateMode(account.mode, account.uid);
    return directory;
  }
  async read(binding: ProviderAuthBinding, reference: string): Promise<ProviderAuthStore> {
    try {
      const id = z.uuid().parse(reference);
      const directory = await this.directory(binding);
      const file = await open(join(directory, id), constants.O_RDONLY | constants.O_NOFOLLOW);
      try {
        const stat = await file.stat();
        privateMode(stat.mode, stat.uid);
        if (!stat.isFile()) throw new ProviderAuthUnavailableError();
        const raw: unknown = JSON.parse(await file.readFile('utf8'));
        const parsed = storedSchema.parse(raw);
        if (parsed.binding !== owner(binding)) throw new ProviderAuthUnavailableError();
        const graph = parsed.graph.map((entry) => ({
          name: entry.name,
          bytes: Buffer.from(entry.bytes, 'base64'),
        }));
        if (new Set(graph.map((entry) => entry.name)).size !== graph.length)
          throw new ProviderAuthUnavailableError();
        return { ...(parsed.credentials ? { credentials: parsed.credentials } : {}), graph };
      } finally {
        await file.close();
      }
    } catch {
      throw new ProviderAuthUnavailableError();
    }
  }
  async write(binding: ProviderAuthBinding, store: ProviderAuthStore): Promise<string> {
    try {
      const directory = await this.directory(binding);
      const reference = randomUUID();
      const pending = join(directory, reference + '.pending');
      const file = await open(
        pending,
        constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | constants.O_NOFOLLOW,
        0o600,
      );
      try {
        const value = storedSchema.parse({
          binding: owner(binding),
          ...('credentials' in store ? { credentials: store.credentials } : {}),
          graph: store.graph.map((entry) => ({
            name: entry.name,
            bytes: Buffer.from(entry.bytes).toString('base64'),
          })),
        });
        if (new Set(value.graph.map((entry) => entry.name)).size !== value.graph.length)
          throw new ProviderAuthUnavailableError();
        await file.writeFile(JSON.stringify(value));
        await file.sync();
      } finally {
        await file.close();
      }
      await rename(pending, join(directory, reference));
      const parent = await open(
        directory,
        constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW,
      );
      try {
        await parent.sync();
      } finally {
        await parent.close();
      }
      await this.read(binding, reference);
      return reference;
    } catch {
      throw new ProviderAuthUnavailableError();
    }
  }
}
