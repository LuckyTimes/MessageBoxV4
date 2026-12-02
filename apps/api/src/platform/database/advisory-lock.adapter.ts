import { createHash } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import type { PoolClient } from 'pg';
import { TransactionBusyError } from './transaction-runner.js';
import type { LockKey, LockPlan } from './transaction-scope.js';

export type EncodedLock = Readonly<{
  rank: number;
  first: number;
  second: number;
  exclusive: boolean;
}>;

function encode(key: LockKey): EncodedLock {
  const parts = ['messagebox-lock-v1', key.namespace, key.tenantId, key.resourceId];
  const canonical = parts.map((part) => Buffer.byteLength(part).toString() + ':' + part).join('');
  const digest = createHash('sha256').update(canonical).digest();
  return {
    rank: key.rank,
    first: (key.rank << 16) | digest.readUInt16BE(0),
    second: digest.readInt32BE(2),
    exclusive: key.mode === 'exclusive',
  };
}

function validateKey(key: LockKey, tenantId: string): void {
  if (
    key.tenantId !== tenantId ||
    !key.namespace ||
    !key.resourceId ||
    key.namespace.length > 128 ||
    key.resourceId.length > 512
  )
    throw new TransactionBusyError();
  if (![0, 5, 10, 20, 30, 40, 50, 60].includes(key.rank)) throw new TransactionBusyError();
  if (!['shared', 'exclusive'].includes(key.mode)) throw new TransactionBusyError();
}

export function normalizeLocks(
  plan: LockPlan,
  tenantId: string,
  maximum: 128 | 256 = 128,
): readonly EncodedLock[] {
  if (plan.length === 0 || plan.length > maximum) throw new TransactionBusyError();
  const result = new Map<string, EncodedLock>();
  for (const key of plan) {
    validateKey(key, tenantId);
    const lock = encode(key);
    const id = lock.first.toString() + ':' + lock.second.toString();
    const prior = result.get(id);
    result.set(id, { ...lock, exclusive: lock.exclusive || prior?.exclusive === true });
  }
  if (
    !plan.some(
      (key) =>
        key.rank === 10 && key.namespace === 'tenant-authority' && key.resourceId === tenantId,
    )
  )
    throw new TransactionBusyError();
  return [...result.values()].sort(
    (a, b) => a.rank - b.rank || a.first - b.first || a.second - b.second,
  );
}

type AcquireOptions = Readonly<{
  session: boolean;
  signal: AbortSignal;
  deadline: number;
  nowait?: boolean;
}>;

export class PostgresAdvisoryLocks {
  async acquire(
    client: PoolClient,
    plan: readonly EncodedLock[],
    options: AcquireOptions,
  ): Promise<void> {
    for (const key of plan) await this.acquireOne(client, key, options);
  }

  private async acquireOne(
    client: PoolClient,
    key: EncodedLock,
    options: AcquireOptions,
  ): Promise<void> {
    const statement = options.session
      ? key.exclusive
        ? 'SELECT pg_try_advisory_lock($1,$2) AS acquired'
        : 'SELECT pg_try_advisory_lock_shared($1,$2) AS acquired'
      : key.exclusive
        ? 'SELECT pg_try_advisory_xact_lock($1,$2) AS acquired'
        : 'SELECT pg_try_advisory_xact_lock_shared($1,$2) AS acquired';
    while (!options.signal.aborted && performance.now() < options.deadline) {
      const result = await client.query<{ acquired: boolean }>(statement, [key.first, key.second]);
      if (result.rows[0]?.acquired === true) return;
      if (options.nowait) break;
      await delay(10, undefined, { signal: options.signal });
    }
    throw new TransactionBusyError();
  }

  async release(client: PoolClient, plan: readonly EncodedLock[]): Promise<void> {
    for (const key of [...plan].reverse()) {
      const statement = key.exclusive
        ? 'SELECT pg_advisory_unlock($1,$2) AS released'
        : 'SELECT pg_advisory_unlock_shared($1,$2) AS released';
      const result = await client.query<{ released: boolean }>(statement, [key.first, key.second]);
      if (result.rows[0]?.released !== true) throw new TransactionBusyError();
    }
  }
}
