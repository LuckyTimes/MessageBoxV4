import { createHash } from 'node:crypto';
import { constants } from 'node:fs';
import { lstat, mkdir, open, rename, unlink } from 'node:fs/promises';
import { dirname, isAbsolute, join, parse } from 'node:path';
import { Injectable } from '@nestjs/common';
import { AppConfig } from '#platform/config/app-config';
import { AttachmentStorage } from '../application/attachment-storage.js';
import {
  AttachmentStorageUnavailableError,
  type UploadContent,
  type StoredAttachment,
} from '../domain/attachments.js';

function isMissing(error: unknown): boolean {
  return error instanceof Error && 'code' in error && error.code === 'ENOENT';
}
@Injectable()
export class PrivateAttachmentStorage extends AttachmentStorage {
  constructor(private readonly config: AppConfig) {
    super();
  }
  private async directory(row: StoredAttachment): Promise<string> {
    const root = this.config.mediaStorageRoot;
    if (!root || !isAbsolute(root) || !/^[a-f0-9-]{36}$/u.test(row.tenantId))
      throw new AttachmentStorageUnavailableError();
    await this.checkAncestors(root);
    const directory = join(root, row.tenantId);
    await mkdir(directory, { mode: 0o700 }).catch((error: unknown) => {
      if (!(error instanceof Error && 'code' in error && error.code === 'EEXIST')) throw error;
    });
    const stat = await lstat(directory);
    if (!stat.isDirectory() || stat.isSymbolicLink() || (stat.mode & 0o077) !== 0)
      throw new AttachmentStorageUnavailableError();
    return directory;
  }
  private async checkAncestors(root: string): Promise<void> {
    let current = root;
    while (current !== parse(current).root) {
      const stat = await lstat(current);
      if (!stat.isDirectory() || stat.isSymbolicLink())
        throw new AttachmentStorageUnavailableError();
      current = dirname(current);
    }
    const stat = await lstat(root);
    if ((stat.mode & 0o077) !== 0) throw new AttachmentStorageUnavailableError();
  }
  private async paths(row: StoredAttachment) {
    const directory = await this.directory(row);
    const key = createHash('sha256').update(row.storageKey).digest('hex');
    return { final: join(directory, key), pending: join(directory, key + '.pending') };
  }
  async write(row: StoredAttachment, content: UploadContent): Promise<void> {
    try {
      const paths = await this.paths(row);
      try {
        await this.verify(row);
        return;
      } catch (error: unknown) {
        if (!(error instanceof AttachmentStorageUnavailableError)) throw error;
      }
      await this.remove(row);
      const file = await open(
        paths.pending,
        constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | constants.O_NOFOLLOW,
        0o600,
      );
      try {
        await file.writeFile(content.bytes);
        await file.sync();
      } finally {
        await file.close();
      }
      await rename(paths.pending, paths.final);
      await this.verify(row);
    } catch {
      throw new AttachmentStorageUnavailableError();
    }
  }
  async verify(row: StoredAttachment): Promise<void> {
    const bytes = await this.read(row);
    if (
      bytes.byteLength !== row.bytes ||
      createHash('sha256').update(bytes).digest('hex') !== row.sha256
    )
      throw new AttachmentStorageUnavailableError();
  }
  async read(row: StoredAttachment): Promise<Uint8Array> {
    try {
      const paths = await this.paths(row);
      const file = await open(paths.final, constants.O_RDONLY | constants.O_NOFOLLOW);
      try {
        const stat = await file.stat();
        if (!stat.isFile() || stat.size !== row.bytes || (stat.mode & 0o077) !== 0)
          throw new AttachmentStorageUnavailableError();
        return await file.readFile();
      } finally {
        await file.close();
      }
    } catch {
      throw new AttachmentStorageUnavailableError();
    }
  }
  private async unlink(path: string): Promise<void> {
    try {
      await unlink(path);
    } catch (error: unknown) {
      if (!isMissing(error)) throw error;
    }
  }
  async remove(row: StoredAttachment): Promise<void> {
    try {
      const paths = await this.paths(row);
      await this.unlink(paths.pending);
      await this.unlink(paths.final);
    } catch {
      throw new AttachmentStorageUnavailableError();
    }
  }
}
