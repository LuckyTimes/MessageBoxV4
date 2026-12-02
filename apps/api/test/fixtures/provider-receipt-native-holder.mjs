import { AsyncLocalStorage } from 'node:async_hooks';
import { sql } from 'drizzle-orm';
import { AppConfig } from '../../dist/platform/config/app-config.js';
import { DatabaseRuntime } from '../../dist/platform/database/database.module.js';
import { DATABASE } from '../../dist/platform/database/transaction.js';
import { TransactionRunner } from '../../dist/platform/database/transaction-runner.js';
import { LocalAuthenticationFacade } from '../../dist/modules/identity/index.js';
import { ConnectionFacade } from '../../dist/modules/connections/index.js';
import { AccessFacade, SessionResourceAuthorityFacade } from '../../dist/modules/access/index.js';
import { DialogSessionRepository } from '../../dist/modules/messaging/application/dialog-session.repository.js';
export class ProviderNativeHolder {
  constructor(app, emit) {
    this.app = app;
    this.emit = emit;
    this.gates = new Map();
    this.restores = [];
    this.context = new AsyncLocalStorage();
    this.requests = new Map();
  }
  middleware(request, response, next) {
    const context = { response, path: request.originalUrl ?? request.url, committed: false };
    const original = response.end;
    response.end = (...args) => {
      response.end = original;
      if (context.drop && response.statusCode === 200) {
        if (!context.committed) throw Error('Drop before actual COMMIT');
        response.destroy();
        this.emit({ type: 'response-dropped', pid: context.pid });
        return response;
      }
      return original.apply(response, args);
    };
    this.context.run(context, next);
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
    const rows = await this.connection(scope).execute(sql`SELECT pg_backend_pid() AS pid`);
    return Number(rows.rows[0].pid);
  }
  async markDrop(scope) {
    const context = this.context.getStore();
    if (!context || context.path !== '/api/v1/internal/provider-read-receipts')
      throw Error('Actual receipt HTTP context absent');
    context.pid = await this.pid(scope);
    context.drop = true;
    this.requests.set(context.pid, context);
    this.emit({ type: 'drop-scope', pid: context.pid });
  }
  install() {
    const pool = this.app.get(DatabaseRuntime).pool,
      original = pool.checkout.bind(pool);
    const wrapped = new WeakSet();
    pool.checkout = async (signal) => {
      const selected = await original(signal);
      if (!wrapped.has(selected.client)) {
        wrapped.add(selected.client);
        this.observe(selected.client);
      }
      return selected;
    };
    this.restores.push(() => {
      pool.checkout = original;
    });
  }
  observe(client) {
    const original = client.query;
    client.query = (...args) => {
      const result = original.apply(client, args);
      const text = args[0];
      if (typeof text !== 'string') return result;
      const lock = /^SELECT pg_try_advisory_xact_lock(_shared)?\(\$1,\$2\) AS acquired$/u.test(
        text,
      );
      if (!lock && text !== 'COMMIT' && text !== 'ROLLBACK') return result;
      return result.then((row) => {
        if (lock && typeof row.rows[0]?.acquired !== 'boolean')
          throw Error('Actual lock result is not boolean');
        if (lock)
          this.emit({
            type: 'lock-attempt',
            pid: client.processID,
            first: args[1][0],
            second: args[1][1],
            shared: text.includes('_shared'),
            acquired: row.rows[0].acquired,
          });
        else this.completed(client.processID, text, row.command);
        return row;
      });
    };
    this.restores.push(() => {
      client.query = original;
    });
  }
  completed(pid, text, command) {
    const context = this.requests.get(pid);
    if (!context) return;
    this.requests.delete(pid);
    if (text === 'COMMIT' && command === 'COMMIT') {
      context.committed = true;
      this.emit({ type: 'transaction-commit', pid });
    }
  }
  wait(kind, pid, stage) {
    if (this.gates.has(kind)) throw Error('Native gate already waiting');
    return new Promise((resolve, reject) => {
      const finish = (error) => {
        clearTimeout(timer);
        this.gates.delete(kind);
        if (error) reject(error);
        else resolve();
      };
      const timer = setTimeout(() => finish(Error('Native pause deadline')), 1500);
      this.gates.set(kind, finish);
      this.emit({ type: kind === 'holder' ? 'holder-ready' : 'race-paused', pid, stage });
    });
  }
  release(kind) {
    this.gates.get(kind)?.();
  }
  async authorize(input) {
    const key = this.app
      .get(AppConfig)
      .providerReceiptKeys.find(
        (k) => k.tenantId === input.tenantId && k.accountId === input.accountId,
      );
    if (!key) throw Error('Unknown own native target');
    const auth = this.app.get(LocalAuthenticationFacade);
    const proof = await auth.verifyCookie(input.cookie.replace(/^mb_session=/u, ''));
    if (auth.resolve(proof).tenantId !== input.tenantId) throw Error('Wrong own tenant');
    await this.app.get(TransactionRunner).run(
      {
        admission: proof,
        operationId: 'provider-fixture:discover',
        locks: [this.lock(input, 10, 'shared'), this.lock(input, 30, 'exclusive')],
      },
      (scope) => this.requireSubject(scope, proof, input),
    );
    return proof;
  }
  lock(input, rank, mode) {
    return {
      rank,
      mode,
      tenantId: input.tenantId,
      namespace: { 10: 'tenant-authority', 20: 'connections-account', 30: 'messaging-subject' }[
        rank
      ],
      resourceId: rank === 10 ? input.tenantId : rank === 20 ? input.accountId : input.subjectId,
    };
  }
  async requireSubject(scope, proof, input) {
    const context = await this.app
      .get(AccessFacade)
      .resolveCurrentContext(scope, { kind: 'local_cookie', proof });
    const loaded = await this.app.get(DialogSessionRepository).load(scope, input.subjectId);
    if (!loaded) throw Error('Missing own resource');
    const authority = this.app.get(SessionResourceAuthorityFacade);
    const permission = await authority.authorizeReplay(scope, context, loaded.proof, {
      expectedGeneration: loaded.subject.dialogGeneration,
    });
    const current = await authority.revalidateReplay(scope, permission);
    if (!current.resource.conversationAccountIds.includes(input.accountId))
      throw Error('Account outside actual own resource');
  }
  async hold(input) {
    try {
      const proof = await this.authorize(input);
      const locks = [
        this.lock(input, 10, input.mode === 'tenant' ? 'exclusive' : 'shared'),
        this.lock(input, 20, input.mode === 'account' ? 'exclusive' : 'shared'),
      ];
      await this.app.get(TransactionRunner).run(
        {
          admission: proof,
          operationId: 'provider-fixture:hold',
          locks,
        },
        async (scope) => {
          const account = await this.app.get(ConnectionFacade).findCurrent(scope, input.accountId);
          if (account?.tenantId !== input.tenantId) throw Error('Current own account absent');
          await this.wait('holder', await this.pid(scope), input.mode);
        },
      );
      this.emit({ type: 'holder-done', denied: false });
    } catch (error) {
      this.emit({
        type: 'holder-done',
        denied: true,
        code: typeof error?.code === 'string' ? error.code : 'UNKNOWN',
      });
    }
  }
  close() {
    for (const finish of this.gates.values()) finish(Error('Native holder closing'));
    for (const restore of this.restores.reverse()) restore();
    this.requests.clear();
  }
}
