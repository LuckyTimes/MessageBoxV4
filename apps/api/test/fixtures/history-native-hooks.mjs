import { sql } from 'drizzle-orm';
import { DatabaseRuntime } from '../../dist/platform/database/database.module.js';
import { DATABASE, sqlState } from '../../dist/platform/database/transaction.js';
import { TransactionRunner } from '../../dist/platform/database/transaction-runner.js';
import { HistoryPage } from '../../dist/modules/messaging/application/history-page.js';
import { HistoryRepository } from '../../dist/modules/messaging/application/history-repository.js';
import { HistoryOwners } from '../../dist/modules/messaging/application/history-owners.js';

export class HistoryNativeHooks {
  constructor(app, emit) {
    this.app = app;
    this.emit = emit;
    this.arm = null;
    this.releaseRead = () => undefined;
  }
  install() {
    this.captureLocks();
    const page = this.app.get(HistoryPage),
      execute = page.execute.bind(page);
    page.execute = async (scope, authorization, query) => {
      if (this.matches(scope, 'pause') && query.subjectId === this.arm.subjectId)
        await this.pause(scope);
      const result = await execute(scope, authorization, query);
      if (this.matches(scope, 'pause-after') && query.subjectId === this.arm.subjectId)
        await this.pause(scope);
      return result;
    };
    this.fault(this.app.get(HistoryRepository), 'messages', 'fault-message');
    this.fault(this.app.get(HistoryOwners), 'authority', 'fault-context');
  }
  async pause(scope) {
    this.arm = null;
    const pid = await this.pid(scope);
    const wait = new Promise((resolve) => {
      this.releaseRead = resolve;
    });
    this.emit({ type: 'paused', pid });
    await wait;
  }
  matches(scope, mode) {
    return this.arm?.tenantId === scope.tenantId && this.arm.mode === mode;
  }
  connection(scope) {
    const binding = this.app.get(TransactionRunner).assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'shared',
    });
    return this.app.get(DATABASE).resolve(scope, binding);
  }
  async pid(scope) {
    const result = await this.connection(scope).execute(sql`SELECT pg_backend_pid() AS pid`);
    return Number(result.rows[0].pid);
  }
  fault(owner, method, mode) {
    const original = owner[method].bind(owner);
    owner[method] = async (scope, ...args) => {
      const result = await original(scope, ...args);
      const subjectId = mode === 'fault-message' ? args[1].subjectId : result.subject.subjectId;
      if (this.matches(scope, mode) && subjectId === this.arm.subjectId) {
        this.arm = null;
        try {
          await this.connection(scope).execute(sql`SELECT 1 / 0`);
        } catch (error) {
          this.emit({ type: 'fault', code: sqlState(error) });
          throw error;
        }
        throw new Error('Native SQL fault did not occur');
      }
      return result;
    };
  }
  captureLocks() {
    const pool = this.app.get(DatabaseRuntime).pool,
      checkout = pool.checkout.bind(pool);
    const wrapped = new WeakSet();
    pool.checkout = async (signal) => {
      const selected = await checkout(signal),
        client = selected.client;
      if (!wrapped.has(client)) {
        wrapped.add(client);
        this.captureClient(client);
      }
      return selected;
    };
  }
  captureClient(client) {
    const query = client.query.bind(client);
    client.query = (...args) => {
      const result = query(...args);
      const text = args[0],
        values = args[1];
      if (
        typeof text !== 'string' ||
        !/^SELECT pg_try_advisory_xact_lock(_shared)?\(\$1,\$2\) AS acquired$/u.test(text)
      )
        return result;
      return result.then((row) => {
        this.emit({
          type: 'attempt',
          pid: client.processID,
          first: values[0],
          second: values[1],
          shared: text.includes('_shared'),
          acquired: row.rows[0]?.acquired === true,
        });
        return row;
      });
    };
  }
}
