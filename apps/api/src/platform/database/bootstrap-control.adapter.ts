import { createHash } from 'node:crypto';
import { z } from 'zod';
import {
  BootstrapControlPort,
  BootstrapControlRegistration,
  type BootstrapStatements,
  type BootstrapAllocation,
} from './bootstrap-control.js';
import { DatabasePool } from './transaction.js';
import { DatabaseUnavailableError } from './transaction-runner.js';
import { executeControlWrite } from './control-write.transaction.js';

const hashes: Readonly<Record<keyof BootstrapStatements, string>> = {
  allocationLock: '1b7ca001393cb7a4f9c6d2d5d9ff3582418e87cd9fe53e398ed12c67373bc77b',
  cleanupExpired: '943cb7aff0db2b591452696b32843f176106f3f81000fe76aa6a56671125a257',
  countAllocations: '7f52988b985422552c2e988bfb54e484361810dea88dca45fcaddf2b145735f8',
  insertNew: '657b36a5b3ef53d81a38aa6293655d4f1b66525a85d3ba30e1f4830349fd4367',
  restore: '7872775470dbb8c9609b01a992dfe55d7d76adf1cb2240d2ec57ebc2c2a275e9',
};
export class PinnedBootstrapStatements extends BootstrapControlRegistration {
  private statements: BootstrapStatements | undefined;
  registerBootstrap(statements: BootstrapStatements): void {
    for (const [name, expected] of Object.entries(hashes)) {
      const statement: unknown = Reflect.get(statements, name);
      if (
        typeof statement !== 'string' ||
        createHash('sha256').update(statement).digest('hex') !== expected
      )
        throw new DatabaseUnavailableError();
    }
    this.statements = Object.freeze({ ...statements });
  }
  require(): BootstrapStatements {
    if (!this.statements) throw new DatabaseUnavailableError();
    return this.statements;
  }
}
const digest = z.string().regex(/^[0-9a-f]{64}$/);
const allocation = z.strictObject({ tokenDigest: digest, csrfDigest: digest, ipDigest: digest });
const restoreInput = z.strictObject({ tokenDigest: digest });
const counts = z.strictObject({
  live_count: z.number().int().min(0).max(100000),
  ip_count: z.number().int().min(0).max(30),
});
const restored = z.strictObject({ csrf_hash: digest });
export class PostgresBootstrapControl extends BootstrapControlPort {
  constructor(
    private readonly pool: DatabasePool,
    private readonly registry: PinnedBootstrapStatements,
  ) {
    super();
  }
  async allocate(input: BootstrapAllocation, signal?: AbortSignal): Promise<void> {
    const parsed = allocation.safeParse(input);
    if (!parsed.success) throw new DatabaseUnavailableError();
    const value = parsed.data;
    const statements = this.registry.require();
    await executeControlWrite(this.pool, 1000, signal, async (checkout) => {
      await checkout.client.query(
        "SELECT set_config('messagebox.control_purpose','identity.bootstrap.allocate',true),set_config('messagebox.bootstrap_sha256',$1,true),set_config('messagebox.bootstrap_ip_sha256',$2,true)",
        [value.tokenDigest, value.ipDigest],
      );
      await checkout.client.query(statements.allocationLock);
      await checkout.client.query(statements.cleanupExpired);
      const result = await checkout.client.query<Record<string, unknown>>(
        statements.countAllocations,
        [Buffer.from(value.ipDigest, 'hex')],
      );
      const size = counts.safeParse(result.rows[0]);
      if (
        result.rows.length !== 1 ||
        !size.success ||
        size.data.live_count >= 100000 ||
        size.data.ip_count >= 30
      )
        throw new DatabaseUnavailableError();
      const inserted = await checkout.client.query(statements.insertNew, [
        Buffer.from(value.tokenDigest, 'hex'),
        Buffer.from(value.csrfDigest, 'hex'),
        Buffer.from(value.ipDigest, 'hex'),
      ]);
      if (inserted.rowCount !== 1) throw new DatabaseUnavailableError();
    });
  }
  async restore(
    input: Readonly<{ tokenDigest: string }>,
    signal?: AbortSignal,
  ): Promise<string | null> {
    const parsed = restoreInput.safeParse(input);
    if (!parsed.success) throw new DatabaseUnavailableError();
    const statements = this.registry.require();
    return executeControlWrite(this.pool, 1000, signal, async (checkout) => {
      await checkout.client.query(
        "SELECT set_config('messagebox.control_purpose','identity.bootstrap.restore',true),set_config('messagebox.bootstrap_sha256',$1,true)",
        [parsed.data.tokenDigest],
      );
      const result = await checkout.client.query<Record<string, unknown>>(statements.restore, [
        Buffer.from(parsed.data.tokenDigest, 'hex'),
      ]);
      if (result.rows.length === 0) return null;
      const row = restored.safeParse(result.rows[0]);
      if (result.rows.length !== 1 || !row.success) throw new DatabaseUnavailableError();
      return row.data.csrf_hash;
    });
  }
}
