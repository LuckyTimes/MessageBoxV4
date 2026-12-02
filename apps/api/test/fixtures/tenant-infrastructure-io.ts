import { createHash, randomUUID } from 'node:crypto';
import { constants } from 'node:fs';
import { lstat, mkdir, open, realpath, symlink, unlink } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { z } from 'zod';
import type { InfrastructureIdentity } from '../../src/modules/access/application/tenant-infrastructure.js';

const stored = z.object({ identity: z.unknown(), value: z.string() }).strict();
function tuple(identity: InfrastructureIdentity): object {
  return {
    key: identity.key,
    tenantId: identity.tenantId,
    namespaceId: identity.namespaceId,
    provider: identity.provider,
    accountId: identity.accountId,
    accountGeneration: identity.accountGeneration,
    kind: identity.kind,
    localId: identity.localId,
  };
}
function missing(error: unknown): boolean {
  return error instanceof Error && 'code' in error && error.code === 'ENOENT';
}
/** Synthetic actual IO only; callers must obtain fresh owning authorization separately. */
export class InfrastructureFixtureIO {
  unavailable = false;
  writes = 0;
  reads = 0;
  private constructor(
    readonly root: string,
    private readonly pinned: string,
  ) {}

  static async create(): Promise<InfrastructureFixtureIO> {
    const root = fileURLToPath(
      new URL(
        '../../../../.cache/messagebox-v4/MB4-030/B-io-' + randomUUID() + '/data/',
        import.meta.url,
      ),
    );
    await mkdir(root, { recursive: true, mode: 0o700 });
    return new InfrastructureFixtureIO(root, await realpath(root));
  }
  private path(identity: InfrastructureIdentity): string {
    return join(this.root, createHash('sha256').update(identity.key).digest('hex') + '.json');
  }
  private async assertRoot(): Promise<void> {
    if (this.unavailable) throw new Error('FIXTURE_IO_UNAVAILABLE');
    const entry = await lstat(this.root);
    if (
      entry.isSymbolicLink() ||
      !entry.isDirectory() ||
      (await realpath(this.root)) !== this.pinned
    )
      throw new Error('FIXTURE_IO_DENIED');
  }
  async read(identity: InfrastructureIdentity): Promise<string | null> {
    await this.assertRoot();
    try {
      const handle = await open(this.path(identity), constants.O_RDONLY | constants.O_NOFOLLOW);
      try {
        this.reads += 1;
        const result = stored.parse(JSON.parse(await handle.readFile('utf8')));
        await this.assertRoot();
        if (JSON.stringify(result.identity) !== JSON.stringify(tuple(identity)))
          throw new Error('FIXTURE_BINDING_MISMATCH');
        return result.value;
      } finally {
        await handle.close();
      }
    } catch (error: unknown) {
      if (missing(error)) return null;
      throw new Error('FIXTURE_IO_DENIED', { cause: error });
    }
  }
  async write(identity: InfrastructureIdentity, value: string): Promise<void> {
    await this.assertRoot();
    const handle = await open(
      this.path(identity),
      constants.O_WRONLY | constants.O_CREAT | constants.O_TRUNC | constants.O_NOFOLLOW,
      0o600,
    );
    try {
      await handle.writeFile(JSON.stringify({ identity: tuple(identity), value }) + '\n');
      await this.assertRoot();
      this.writes += 1;
    } finally {
      await handle.close();
    }
  }
  async remove(identity: InfrastructureIdentity): Promise<void> {
    await this.assertRoot();
    const path = this.path(identity);
    const entry = await lstat(path);
    if (entry.isSymbolicLink()) throw new Error('FIXTURE_IO_DENIED');
    await unlink(path);
    await this.assertRoot();
    this.writes += 1;
  }
  async claim(identity: InfrastructureIdentity, fingerprint: string): Promise<string> {
    await this.assertRoot();
    try {
      const handle = await open(
        this.path(identity),
        constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | constants.O_NOFOLLOW,
        0o600,
      );
      try {
        await handle.writeFile(JSON.stringify({ identity: tuple(identity), value: fingerprint }));
        this.writes += 1;
      } finally {
        await handle.close();
      }
      return fingerprint;
    } catch (error: unknown) {
      if (!(error instanceof Error) || !('code' in error) || error.code !== 'EEXIST') throw error;
      if ((await this.read(identity)) !== fingerprint)
        throw new Error('FIXTURE_CLAIM_CONFLICT', { cause: error });
      return fingerprint;
    }
  }
  async createCanary(): Promise<string> {
    const canary = join(this.root, '..', 'escape-canary.txt');
    const handle = await open(
      canary,
      constants.O_WRONLY | constants.O_CREAT | constants.O_TRUNC | constants.O_NOFOLLOW,
      0o600,
    );
    try {
      await handle.writeFile('fixture-canary');
    } finally {
      await handle.close();
    }
    return canary;
  }
  async escapeCanary(identity: InfrastructureIdentity): Promise<string> {
    const canary = join(this.root, '..', 'escape-canary.txt');
    await this.createCanary();
    await symlink(canary, this.path(identity));
    return canary;
  }
  async canaryValue(canary: string): Promise<string> {
    if (canary !== join(this.root, '..', 'escape-canary.txt')) throw new Error('FIXTURE_IO_DENIED');
    const handle = await open(canary, constants.O_RDONLY | constants.O_NOFOLLOW);
    try {
      return await handle.readFile('utf8');
    } finally {
      await handle.close();
    }
  }
}
