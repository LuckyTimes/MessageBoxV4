import { createHash, randomUUID } from 'node:crypto';
import { constants } from 'node:fs';
import { lstat, mkdir, open, rename, unlink } from 'node:fs/promises';
import { dirname, isAbsolute, join, parse } from 'node:path';
import { Injectable, type Provider } from '@nestjs/common';
import { z } from 'zod';
import { AppConfig } from '#platform/config/app-config';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import {
  TelegramCompanyAuthority,
  TelegramCompanyPairs,
  TelegramCompanyRepository,
  TelegramCompanyScope,
  TelegramCompanySettings,
  TelegramCompanyStorage,
  type TelegramApplicationPair,
} from '../application/telegram-company-settings.js';

import { PostgresTelegramCompanyRepository } from './persistence/telegram-company-settings.repository.js';

const storedPair = z.strictObject({
  owner: z.string(),
  appId: z.int().min(1).max(2147483647),
  appHash: z
    .string()
    .length(32)
    .regex(/^[0-9a-f]{32}$/i),
});

function owner(tenantId: string): string {
  const digest = createHash('sha256').update(z.uuid().parse(tenantId)).digest('hex');
  return 'telegram-company-' + digest;
}

function requirePrivate(mode: number, uid: number, expected: number): void {
  if ((mode & 0o777) !== expected || (process.getuid && uid !== process.getuid()))
    throw new DatabaseUnavailableError();
}

async function syncDirectory(path: string): Promise<void> {
  const dir = await open(path, constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW);
  try {
    await dir.sync();
  } finally {
    await dir.close();
  }
}

async function bestEffortUnlink(path: string): Promise<void> {
  try {
    await unlink(path);
  } catch {
    // Cleanup can leave an unreferenced private file.
  }
}

@Injectable()
export class PrivateTelegramCompanyStorage extends TelegramCompanyStorage {
  constructor(private readonly config: AppConfig) {
    super();
  }

  async read(tenantId: string, reference: string): Promise<TelegramApplicationPair> {
    try {
      const directory = await this.directory(tenantId, false);
      const file = await open(
        join(directory, z.uuid().parse(reference)),
        constants.O_RDONLY | constants.O_NOFOLLOW,
      );
      try {
        const stat = await file.stat();
        requirePrivate(stat.mode, stat.uid, 0o600);
        if (!stat.isFile() || stat.nlink !== 1 || stat.size > 256)
          throw new DatabaseUnavailableError();
        const raw: unknown = JSON.parse(await file.readFile('utf8'));
        const value = storedPair.parse(raw);
        if (value.owner !== owner(tenantId)) throw new DatabaseUnavailableError();
        return { appId: value.appId, appHash: value.appHash };
      } finally {
        await file.close();
      }
    } catch {
      throw new DatabaseUnavailableError();
    }
  }

  async write(tenantId: string, pair: TelegramApplicationPair): Promise<string> {
    try {
      const directory = await this.directory(tenantId, true);
      const reference = randomUUID();
      await this.writePair(directory, reference, { ...pair, owner: owner(tenantId) });
      return reference;
    } catch {
      throw new DatabaseUnavailableError();
    }
  }

  private async writePair(
    directory: string,
    reference: string,
    value: z.infer<typeof storedPair>,
  ): Promise<void> {
    const path = join(directory, reference);
    const pending = path + '.pending';
    const file = await open(
      pending,
      constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | constants.O_NOFOLLOW,
      0o600,
    );
    let renamed = false;
    try {
      try {
        await file.chmod(0o600);
        await file.writeFile(JSON.stringify(storedPair.parse(value)));
        await file.sync();
      } finally {
        await file.close();
      }
      await rename(pending, path);
      renamed = true;
      await syncDirectory(directory);
    } catch (error) {
      await bestEffortUnlink(renamed ? path : pending);
      throw error;
    }
  }

  async discard(tenantId: string, reference: string): Promise<void> {
    try {
      const directory = await this.directory(tenantId, false);
      await bestEffortUnlink(join(directory, z.uuid().parse(reference)));
    } catch {
      // The database outcome is authoritative. Cleanup never changes it.
    }
  }

  private async directory(tenantId: string, create: boolean): Promise<string> {
    const root = this.config.providerAuthStorageRoot;
    if (!root || !isAbsolute(root)) throw new DatabaseUnavailableError();
    for (let current = root; current !== parse(current).root; current = dirname(current)) {
      const stat = await lstat(current);
      if (!stat.isDirectory() || stat.isSymbolicLink()) throw new DatabaseUnavailableError();
      if (current === root) requirePrivate(stat.mode, stat.uid, 0o700);
    }
    const directory = join(root, owner(tenantId));
    if (create) {
      await mkdir(directory, { mode: 0o700 }).catch((error: unknown) => {
        if (!(error instanceof Error && 'code' in error && error.code === 'EEXIST')) throw error;
      });
      await syncDirectory(root);
    }
    const stat = await lstat(directory);
    if (!stat.isDirectory() || stat.isSymbolicLink()) throw new DatabaseUnavailableError();
    requirePrivate(stat.mode, stat.uid, 0o700);
    return directory;
  }
}

export const telegramCompanyProviders: readonly Provider[] = [
  TelegramCompanyAuthority,
  TelegramCompanyPairs,
  TelegramCompanyScope,
  TelegramCompanySettings,
  { provide: TelegramCompanyRepository, useClass: PostgresTelegramCompanyRepository },
  { provide: TelegramCompanyStorage, useClass: PrivateTelegramCompanyStorage },
];
