import { AsyncLocalStorage } from 'node:async_hooks';
import { Logger } from '@nestjs/common';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { DatabaseError, type Pool, type PoolClient } from 'pg';
import { DatabaseUnavailableError, type SavepointResult } from './transaction-runner.js';
import type { TransactionScope, TrustedTenantBinding } from './transaction-scope.js';

export function isDefiniteCommitRejection(error: unknown): boolean {
  return error instanceof DatabaseError && ['40001', '40P01', '23505'].includes(error.code ?? '');
}

export function sqlState(error: unknown): string | undefined {
  let current = error;
  for (let depth = 0; depth < 5; depth += 1) {
    if (!(current instanceof Error)) return undefined;
    if ('code' in current && typeof current.code === 'string') return current.code;
    current = current.cause;
  }
  return undefined;
}
export async function bounded<T>(work: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) throw new DatabaseUnavailableError();
  let stop: () => void = () => undefined;
  const abort = new Promise<never>((_resolve, reject) => {
    stop = (): void => {
      reject(new DatabaseUnavailableError());
    };
    signal.addEventListener('abort', stop, { once: true });
  });
  try {
    return await Promise.race([work, abort]);
  } finally {
    signal.removeEventListener('abort', stop);
  }
}

export const DATABASE = Symbol('MESSAGEBOX_DATABASE');
export type DatabaseConnection = NodePgDatabase;

export class Checkout {
  private closed = false;
  private readonly onError = (): void => {
    this.destroy();
  };
  readonly controller = new AbortController();
  constructor(readonly client: PoolClient) {
    client.on('error', this.onError);
  }
  assertActive(): void {
    if (this.closed) throw new DatabaseUnavailableError();
  }
  destroy(): void {
    if (this.closed) return;
    this.closed = true;
    this.controller.abort();
    this.client.release(true);
  }
  release(): void {
    this.assertActive();
    this.closed = true;
    this.client.removeListener('error', this.onError);
    this.controller.abort();
    this.client.release();
  }
}
export interface ScopeEntry {
  readonly checkout: Checkout;
  readonly binding: TrustedTenantBinding;
  readonly deadline: number;
  readonly signal: AbortSignal;
  childActive: boolean;
}

export class ScopeRegistry {
  private readonly scopes = new WeakMap<TransactionScope, ScopeEntry>();
  register(scope: TransactionScope, entry: ScopeEntry): void {
    this.scopes.set(scope, entry);
  }
  close(scope: TransactionScope): void {
    this.scopes.delete(scope);
  }
  entry(scope: TransactionScope): ScopeEntry {
    const entry = this.scopes.get(scope);
    if (!entry || entry.signal.aborted || performance.now() >= entry.deadline)
      throw new DatabaseUnavailableError();
    entry.checkout.assertActive();
    return entry;
  }
  async withSavepoint<T>(
    parent: TransactionScope,
    work: (child: TransactionScope) => Promise<T>,
  ): Promise<SavepointResult<T>> {
    const entry = this.entry(parent);
    if (entry.childActive) throw new DatabaseUnavailableError();
    entry.childActive = true;
    const child = Object.freeze({ ...parent });
    const deadline = Math.min(entry.deadline, performance.now() + 250);
    this.register(child, { ...entry, deadline, childActive: false });
    const timer = setTimeout(
      () => {
        entry.checkout.destroy();
      },
      Math.max(1, deadline - performance.now()),
    );
    try {
      return await this.savepointWork(child, entry, work);
    } finally {
      clearTimeout(timer);
      this.close(child);
      entry.childActive = false;
    }
  }

  private async savepointWork<T>(
    child: TransactionScope,
    entry: ScopeEntry,
    work: (child: TransactionScope) => Promise<T>,
  ): Promise<SavepointResult<T>> {
    await entry.checkout.client.query('SAVEPOINT optional_diagnostic');
    try {
      const value = await bounded(
        work(child),
        AbortSignal.any([entry.signal, entry.checkout.controller.signal]),
      );
      this.entry(child);
      await entry.checkout.client.query('RELEASE SAVEPOINT optional_diagnostic');
      return { status: 'staged', value };
    } catch (error) {
      const code = sqlState(error);
      if (
        entry.signal.aborted ||
        !code ||
        code === '40001' ||
        code === '40P01' ||
        code === '57014' ||
        code.startsWith('08')
      ) {
        entry.checkout.destroy();
        throw error;
      }
      try {
        await entry.checkout.client.query('ROLLBACK TO SAVEPOINT optional_diagnostic');
        await entry.checkout.client.query('RELEASE SAVEPOINT optional_diagnostic');
      } catch (rollbackError) {
        entry.checkout.destroy();
        throw rollbackError;
      }
      return { status: 'rolled_back' };
    }
  }
}

export class TenantDatabase {
  constructor(private readonly registry: ScopeRegistry) {}
  resolve(scope: TransactionScope, binding: TrustedTenantBinding): DatabaseConnection {
    const entry = this.registry.entry(scope);
    if (
      entry.childActive ||
      entry.binding.tenantId !== binding.tenantId ||
      entry.binding.actorId !== binding.actorId
    )
      throw new DatabaseUnavailableError();
    const client = new Proxy(entry.checkout.client, {
      get: (target, property): unknown => {
        if (property !== 'query') {
          const value: unknown = Reflect.get(target, property);
          return value;
        }
        return new Proxy(target.query.bind(target), {
          apply: (query, _receiver, args): unknown => {
            const active = this.registry.entry(scope);
            if (active.childActive) throw new DatabaseUnavailableError();
            const result: unknown = Reflect.apply(query, target, args);
            return result;
          },
        });
      },
    });
    return drizzle(client, { casing: 'snake_case' });
  }
}

export class DatabasePool {
  private readonly context = new AsyncLocalStorage<Checkout>();
  withContext<T>(checkout: Checkout, work: () => Promise<T>): Promise<T> {
    if (this.context.getStore()) throw new DatabaseUnavailableError();
    return this.context.run(checkout, work);
  }
  /** Allows a fixed read-only control query while a tenant session lock is held. */
  independentControlRead<T>(work: () => Promise<T>): Promise<T> {
    return this.context.exit(work);
  }
  private closing = false;
  private pending = 0;
  private readonly active = new Set<Checkout>();
  private readonly logger = new Logger(DatabasePool.name);
  private readonly onPoolError = (): void => {
    this.logger.warn('Database idle connection failed');
  };
  constructor(
    private readonly pool: Pool,
    private readonly expectedRole: string,
  ) {
    pool.on('error', this.onPoolError);
  }

  private isAccepting(signal: AbortSignal): boolean {
    return !this.closing && !signal.aborted;
  }

  async checkout(signal: AbortSignal): Promise<Checkout> {
    if (this.context.getStore() || this.closing || signal.aborted || this.pending >= 64)
      throw new DatabaseUnavailableError();
    this.pending += 1;
    try {
      const client = await this.pool.connect();
      const checkout = new Checkout(client);
      if (!this.isAccepting(signal)) {
        checkout.destroy();
        throw new DatabaseUnavailableError();
      }
      this.active.add(checkout);
      return checkout;
    } finally {
      this.pending -= 1;
    }
  }

  async verify(checkout: Checkout): Promise<void> {
    checkout.assertActive();
    const result = await checkout.client.query<{ safe: boolean }>(
      `SELECT current_user = $1 AND session_user = $1
       AND NOT r.rolsuper AND NOT r.rolbypassrls AND NOT r.rolcreaterole AND NOT r.rolcreatedb
       AND NOT EXISTS (SELECT 1 FROM pg_auth_members WHERE member = r.oid)
       AND NOT EXISTS (SELECT 1 FROM pg_class WHERE relowner = r.oid AND relkind IN ('r','p','v','m','f'))
       AND NOT EXISTS (
         SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
         WHERE c.relkind IN ('r','p') AND n.nspname NOT LIKE 'pg_%'
         AND n.nspname <> 'information_schema'
         AND (has_table_privilege(c.oid,'SELECT,INSERT,UPDATE,DELETE') OR has_any_column_privilege(c.oid,'SELECT,INSERT,UPDATE'))
         AND (NOT c.relrowsecurity OR NOT c.relforcerowsecurity))
       AND COALESCE(current_setting('messagebox.tenant_id', true), '') = ''
       AND COALESCE(current_setting('messagebox.control_purpose', true), '') = ''
       AND COALESCE(current_setting('messagebox.lookup_tenant_id', true), '') = ''
       AND COALESCE(current_setting('messagebox.lookup_credential_sha256', true), '') = ''
       AND COALESCE(current_setting('messagebox.lookup_email_normalized', true), '') = ''
       AND NOT EXISTS (SELECT 1 FROM pg_locks WHERE pid = pg_backend_pid() AND locktype = 'advisory') AS safe
       FROM pg_roles r WHERE r.rolname = current_user`,
      [this.expectedRole],
    );
    if (result.rows[0]?.safe !== true) throw new DatabaseUnavailableError();
  }

  async release(checkout: Checkout): Promise<void> {
    try {
      checkout.assertActive();
      await checkout.client.query('RESET ROLE');
      await checkout.client.query('RESET ALL');
      await checkout.client.query('UNLISTEN *');
      await this.verify(checkout);
      checkout.release();
    } catch (error) {
      checkout.destroy();
      throw error;
    } finally {
      this.active.delete(checkout);
    }
  }
  discard(checkout: Checkout): void {
    checkout.destroy();
    this.active.delete(checkout);
  }

  async shutdown(): Promise<void> {
    if (this.closing) {
      for (const checkout of this.active) this.discard(checkout);
    }
    this.closing = true;
    const timer = setTimeout(() => {
      for (const checkout of this.active) this.discard(checkout);
    }, 35000);
    try {
      await this.pool.end();
    } finally {
      clearTimeout(timer);
    }
  }
}
