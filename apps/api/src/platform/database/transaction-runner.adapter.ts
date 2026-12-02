import {
  TenantAdmissionRegistry,
  normalizeAdmittedLocks,
  admitTransactionRequest,
  type AdmittedRequest,
} from './tenant-admission.js';
import { PostgresAdvisoryLocks } from './advisory-lock.adapter.js';
import {
  CommitUnknownError,
  DatabaseUnavailableError,
  TransactionBusyError,
  TransactionRunner,
  type SavepointResult,
  type TransactionRequest,
} from './transaction-runner.js';
import type {
  LockKey,
  TrustedTenantBinding,
  SessionLockHandle,
  TransactionScope,
} from './transaction-scope.js';
import {
  Checkout,
  DatabasePool,
  ScopeRegistry,
  bounded,
  sqlState,
  isDefiniteCommitRejection,
} from './transaction.js';

interface SessionEntry {
  readonly checkout: Checkout;
  readonly request: AdmittedRequest;
  readonly deadline: number;
  busy: boolean;
}
export class PostgresTransactionRunner extends TransactionRunner {
  private readonly sessions = new WeakMap<SessionLockHandle, SessionEntry>();
  private readonly locks = new PostgresAdvisoryLocks();
  private dispatchCount = 0;

  constructor(
    private readonly pool: DatabasePool,
    private readonly database: ScopeRegistry,
    private readonly admission: TenantAdmissionRegistry,
  ) {
    super();
  }

  async run<T>(
    input: TransactionRequest,
    work: (scope: TransactionScope) => Promise<T>,
  ): Promise<T> {
    const request = admitTransactionRequest(input, this.admission);
    const attempts = request.dbOnlyAttempts ?? 1;
    const deadline = performance.now() + Math.min(request.timeoutMs ?? 5000, 5000);
    for (let attempt = 1; ; attempt += 1) {
      try {
        return await this.checkoutWork(
          { ...request, timeoutMs: Math.max(1, deadline - performance.now()) },
          5000,
          (checkout, signal, deadline) =>
            this.transaction(checkout, request, { signal, deadline }, work),
        );
      } catch (error) {
        const code = sqlState(error);
        if (attempt >= attempts || (code !== '40001' && code !== '40P01')) throw error;
      }
    }
  }
  private async checkoutWork<T>(
    request: TransactionRequest,
    maximum: number,
    work: (checkout: Checkout, signal: AbortSignal, deadline: number) => Promise<T>,
  ): Promise<T> {
    const controller = new AbortController();
    const signal = request.signal
      ? AbortSignal.any([request.signal, controller.signal])
      : controller.signal;
    const duration = Math.min(request.timeoutMs ?? maximum, maximum);
    const deadline = performance.now() + duration;
    let checkout: Checkout | undefined;
    const expire = (): void => {
      if (checkout) this.pool.discard(checkout);
    };
    signal.addEventListener('abort', expire, { once: true });
    const timer = setTimeout(() => {
      controller.abort();
    }, duration);
    try {
      checkout = await this.pool.checkout(signal);
      await this.pool.verify(checkout);
      const activeCheckout = checkout;
      return await this.pool.withContext(activeCheckout, () =>
        work(activeCheckout, signal, deadline),
      );
    } finally {
      clearTimeout(timer);
      signal.removeEventListener('abort', expire);
      if (checkout) {
        const releaseTimer = setTimeout(() => {
          if (checkout) this.pool.discard(checkout);
        }, 1000);
        try {
          await this.releaseCheckout(checkout);
        } finally {
          clearTimeout(releaseTimer);
        }
      }
    }
  }
  private async releaseCheckout(checkout: Checkout): Promise<void> {
    try {
      await this.pool.release(checkout);
    } catch {
      this.pool.discard(checkout);
    }
  }
  private scope(
    checkout: Checkout,
    request: AdmittedRequest,
    budget: Readonly<{ signal: AbortSignal; deadline: number }>,
  ): TransactionScope {
    const scope = Object.freeze({
      tenantId: request.binding.tenantId,
      operationId: request.operationId,
      locks: request.locks,
    });
    this.database.register(scope, {
      checkout,
      binding: request.binding,
      ...budget,
      childActive: false,
    });
    return scope;
  }
  private async transaction<T>(
    checkout: Checkout,
    request: AdmittedRequest,
    budget: Readonly<{ signal: AbortSignal; deadline: number }>,
    work: (scope: TransactionScope) => Promise<T>,
  ): Promise<T> {
    checkout.assertActive();
    await checkout.client.query('BEGIN ISOLATION LEVEL READ COMMITTED');
    const scope = this.scope(checkout, request, budget);
    let committing = false;
    try {
      const statementTimeout = String(Math.max(1, Math.floor(budget.deadline - performance.now())));
      await checkout.client.query(
        "SELECT set_config('messagebox.tenant_id', $1, true), set_config('statement_timeout', $2, true)",
        [request.binding.tenantId, statementTimeout],
      );
      await this.locks.acquire(checkout.client, normalizeAdmittedLocks(request, this.admission), {
        session: false,
        nowait: request.lockWait === 'nowait',
        signal: budget.signal,
        deadline: Math.min(budget.deadline, performance.now() + 1000),
      });
      await bounded(this.admission.revalidate(scope, request.admission), budget.signal);
      const value = await bounded(
        work(scope),
        AbortSignal.any([budget.signal, checkout.controller.signal]),
      );
      await bounded(this.admission.revalidate(scope, request.admission), budget.signal);
      this.database.entry(scope);
      committing = true;
      const commit = await checkout.client.query('COMMIT');
      committing = false;
      if (commit.command !== 'COMMIT') throw new DatabaseUnavailableError();
      return value;
    } catch (error) {
      if (committing && !isDefiniteCommitRejection(error)) {
        this.pool.discard(checkout);
        throw new CommitUnknownError();
      }
      try {
        await checkout.client.query('ROLLBACK');
      } catch {
        this.pool.discard(checkout);
      }
      throw error;
    } finally {
      this.database.close(scope);
    }
  }

  async withSessionLocks<T>(
    input: TransactionRequest,
    work: (handle: SessionLockHandle) => Promise<T>,
  ): Promise<T> {
    if (this.dispatchCount >= 8) throw new TransactionBusyError();
    const request = admitTransactionRequest(input, this.admission);
    this.dispatchCount += 1;
    try {
      return await this.checkoutWork(request, 30000, async (checkout, signal, deadline) => {
        const plan = normalizeAdmittedLocks(request, this.admission);
        try {
          await this.locks.acquire(checkout.client, plan, {
            session: true,
            nowait: request.lockWait === 'nowait',
            signal,
            deadline: Math.min(deadline, performance.now() + 1000),
          });
        } catch (error) {
          this.pool.discard(checkout);
          throw error;
        }
        const handle = Object.freeze({
          tenantId: request.binding.tenantId,
          operationId: request.operationId,
          locks: request.locks,
          signal: AbortSignal.any([signal, checkout.controller.signal]),
        });
        this.sessions.set(handle, { checkout, request, deadline, busy: false });
        try {
          await this.runWithSessionLocks(handle, request, () => Promise.resolve());
          return await bounded(work(handle), handle.signal);
        } finally {
          this.sessions.delete(handle);
          // PostgreSQL releases session locks when a discarded checkout disconnects.
          if (!checkout.controller.signal.aborted) {
            await this.locks.release(checkout.client, plan);
          }
        }
      });
    } finally {
      this.dispatchCount -= 1;
    }
  }

  assertActive(scope: TransactionScope, required: LockKey): TrustedTenantBinding {
    const entry = this.database.entry(scope);
    const matches = scope.locks.some(
      (key) =>
        key.rank === required.rank &&
        key.namespace === required.namespace &&
        key.resourceId === required.resourceId &&
        key.tenantId === required.tenantId &&
        (key.mode === 'exclusive' || required.mode === 'shared'),
    );
    if (entry.childActive || !matches || required.tenantId !== scope.tenantId)
      throw new DatabaseUnavailableError();
    return entry.binding;
  }
  assertSessionActive(handle: SessionLockHandle): void {
    this.session(handle);
  }
  private session(handle: SessionLockHandle): SessionEntry {
    const entry = this.sessions.get(handle);
    if (!entry || handle.signal.aborted || performance.now() >= entry.deadline)
      throw new DatabaseUnavailableError();
    entry.checkout.assertActive();
    return entry;
  }

  async runWithSessionLocks<T>(
    handle: SessionLockHandle,
    input: TransactionRequest,
    work: (scope: TransactionScope) => Promise<T>,
  ): Promise<T> {
    const entry = this.session(handle);
    const request = admitTransactionRequest(input, this.admission);
    if (
      entry.busy ||
      request.binding.tenantId !== entry.request.binding.tenantId ||
      request.binding.actorId !== entry.request.binding.actorId
    )
      throw new DatabaseUnavailableError();
    if (
      JSON.stringify(normalizeAdmittedLocks(request, this.admission)) !==
      JSON.stringify(
        normalizeAdmittedLocks({ ...entry.request, locks: handle.locks }, this.admission),
      )
    )
      throw new DatabaseUnavailableError();
    entry.busy = true;
    const signal = request.signal
      ? AbortSignal.any([handle.signal, request.signal])
      : handle.signal;
    const timeout = Math.min(5000, request.timeoutMs ?? 5000, entry.deadline - performance.now());
    const timer = setTimeout(() => {
      this.pool.discard(entry.checkout);
    }, timeout);
    try {
      return await this.transaction(
        entry.checkout,
        request,
        { signal, deadline: performance.now() + timeout },
        work,
      );
    } finally {
      clearTimeout(timer);
      entry.busy = false;
    }
  }

  async withSavepoint<T>(
    parent: TransactionScope,
    work: (child: TransactionScope) => Promise<T>,
  ): Promise<SavepointResult<T>> {
    return this.database.withSavepoint(parent, work);
  }
}
