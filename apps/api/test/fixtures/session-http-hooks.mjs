import { failAfterSessionClose } from './session-close-fault.mjs';
import { UserGroupPolicyChanges } from '../../dist/modules/administration/application/manage-user-group-policy.use-case.js';
import { AsyncLocalStorage } from 'node:async_hooks';
import { sql } from 'drizzle-orm';
import { DATABASE } from '../../dist/platform/database/transaction.js';
import { DatabaseRuntime } from '../../dist/platform/database/database.module.js';
import {
  TransactionRunner,
  CommitUnknownError,
} from '../../dist/platform/database/transaction-runner.js';
import { LocalMutationSessionFacade } from '../../dist/modules/identity/index.js';
import { LocalSessionReader } from '../../dist/modules/identity/application/local-auth.js';
import { DialogSessionRepository } from '../../dist/modules/messaging/application/dialog-session.repository.js';
import { DialogSessionsOperation } from '../../dist/modules/messaging/application/dialog-sessions.operation.js';
import { PendingSessionAttachment } from '../../dist/modules/messaging/application/pending-session-attachment.js';
import { SessionStateReader, DialogSessionsFacade } from '../../dist/modules/messaging/index.js';

function lockDenial(args, result) {
  return (
    typeof args[0] === 'string' &&
    args[0].startsWith('SELECT pg_try_advisory_') &&
    result.rows?.[0]?.acquired === false &&
    Array.isArray(args[1])
  );
}
export class SessionHttpHooks {
  arm;
  gates = [];
  context = new AsyncLocalStorage();
  constructor(app, emit) {
    this.app = app;
    this.emit = emit;
  }
  setArm(input) {
    this.arm = { ...input, checked: false, paused: false, denied: new Set() };
  }
  release() {
    for (const release of this.gates.splice(0)) release();
  }
  selected(scope, subjectId) {
    return (
      this.arm?.mode.startsWith('session-') &&
      this.arm.tenantId === scope.tenantId &&
      this.arm.targetId === subjectId &&
      this.arm.actorId === this.binding(scope).actorId
    );
  }
  binding(scope) {
    return this.app.get(TransactionRunner).assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'shared',
    });
  }
  database(scope) {
    return this.app.get(DATABASE).resolve(scope, this.binding(scope));
  }
  async pause(stage) {
    let timer;
    const pending = new Promise((resolve, reject) => {
      this.gates.push(resolve);
      timer = setTimeout(() => reject(new Error('Session barrier deadline')), 4000);
    });
    this.emit({ type: 'paused', stage });
    try {
      await pending;
    } finally {
      clearTimeout(timer);
    }
  }
  async pauseInScope(scope, stage) {
    const result = await this.database(scope).execute(sql`SELECT pg_backend_pid() AS pid`);
    if (result.rows.length !== 1 || typeof result.rows[0]?.pid !== 'number')
      throw new Error('Actual held backend PID unavailable');
    this.arm.holderPid = result.rows[0].pid;
    this.emit({ type: 'staged', stage: 'actual-held-backend', pid: result.rows[0].pid });
    await this.pause(stage);
  }
  install() {
    this.installPending();
    this.installLedger();
    this.installOperation();
    this.installRead();
    this.installCsrf();
    this.installResponse();
    this.installCommit();
    this.installRevoke();
  }
  installPending() {
    const target = this.app.get(PendingSessionAttachment),
      original = target.attach;
    target.attach = async (scope, transition) => {
      const selected = this.selected(scope, transition.subject.id);
      if (selected && this.arm.mode === 'session-call-guard') {
        const result = await this.database(scope).execute(sql`SELECT count(*)::int AS count
          FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
          WHERE n.nspname='messaging' AND c.relname LIKE 'call%' AND c.relkind IN ('r','p','f')`);
        if (result.rows.length !== 1 || typeof result.rows[0]?.count !== 'number')
          throw new Error('Actual call catalog observation unavailable');
        this.emit({
          type: 'staged',
          stage: 'actual-pending-call-catalog',
          count: result.rows[0].count,
        });
      }
      const result = await original.call(target, scope, transition);
      if (selected && this.arm.mode === 'session-pending-sql') {
        this.emit({ type: 'staged', stage: 'actual-pending-updated' });
        await this.database(scope).execute(sql`SELECT 1/0`);
      }
      return result;
    };
  }
  installLedger() {
    const target = this.app.get(DialogSessionRepository),
      original = target.insert;
    target.insert = async (scope, outcome) => {
      const result = await original.call(target, scope, outcome);
      if (this.selected(scope, outcome.subjectId)) {
        this.arm.scope = scope;
        this.arm.checkout = this.context.getStore();
        if (this.arm.mode === 'session-ledger-sql') {
          this.emit({ type: 'staged', stage: 'actual-ledger-inserted' });
          await this.database(scope).execute(sql`SELECT 1/0`);
        }
      }
      return result;
    };
  }
  installOperation() {
    const target = this.app.get(DialogSessionsOperation),
      original = target.execute;
    target.execute = async (scope, proof, command) => {
      if (this.selected(scope, command.subjectId)) this.arm.checkout = this.context.getStore();
      const result = await original.call(target, scope, proof, command);
      if (this.selected(scope, command.subjectId)) {
        this.arm.scope = scope;
        this.emit({ type: 'staged', stage: 'actual-command-staged' });
        if (this.arm.mode === 'session-command-pause' && !this.arm.paused) {
          this.arm.paused = true;
          await this.pauseInScope(scope, 'command-before-commit');
        }
      }
      return result;
    };
  }
  installRead() {
    const target = this.app.get(SessionStateReader),
      original = target.find;
    target.find = async (scope, plan, subjectId) => {
      const result = await original.call(target, scope, plan, subjectId);
      if (
        this.selected(scope, subjectId) &&
        this.arm.mode === 'session-read-pause' &&
        !this.arm.paused
      ) {
        this.arm.paused = true;
        await this.pauseInScope(scope, 'actual-read-before-publish');
      }
      return result;
    };
  }
  installCsrf() {
    const sessions = this.app.get(LocalMutationSessionFacade),
      original = sessions.revalidate;
    sessions.revalidate = async (scope, intent) => {
      await original.call(sessions, scope, intent);
      if (this.arm?.scope === scope && this.arm.mode === 'session-final-csrf') {
        this.arm.checked = true;
        this.emit({ type: 'consumer', stage: 'actual-original-csrf-consumed' });
      }
    };
    const reader = this.app.get(LocalSessionReader),
      find = reader.findCurrent;
    reader.findCurrent = async (scope, binding, reference) => {
      const result = await find.call(reader, scope, binding, reference);
      if (
        this.arm?.scope === scope &&
        this.arm.checked &&
        !this.arm.paused &&
        this.arm.sessionId === reference.sessionId
      ) {
        this.arm.paused = true;
        await this.pauseInScope(scope, 'before-final-original-csrf-query');
      }
      return result;
    };
  }
  installResponse() {
    const target = this.app.get(DialogSessionsFacade),
      original = target.execute;
    target.execute = async (headers, command) => {
      const result = await original.call(target, headers, command);
      if (this.arm?.targetId === command.subjectId && this.arm.mode === 'session-lost-response') {
        this.arm.mode = 'consumed';
        this.emit({ type: 'staged', stage: 'known-committed-response-lost' });
        throw new CommitUnknownError();
      }
      return result;
    };
  }
  async observeDenied(checkout, args, result, query) {
    if (!this.arm?.paused || !this.arm.mode.startsWith('session-')) return;
    if (!lockDenial(args, result)) return;
    const [lockFirst, lockSecond] = args[1];
    if (typeof lockFirst !== 'number' || typeof lockSecond !== 'number') return;
    const backend = await query.call(checkout.client, 'SELECT pg_backend_pid() AS pid');
    const pid = backend.rows?.[0]?.pid;
    if (typeof pid !== 'number') throw new Error('Actual denied backend unavailable');
    const key = pid + ':' + lockFirst + ':' + lockSecond;
    if (this.arm.denied.has(key)) return;
    this.arm.denied.add(key);
    this.emit({
      type: 'staged',
      stage: 'actual-pg-try-denied',
      pid,
      holderPid: this.arm.holderPid,
      lockFirst,
      lockSecond,
    });
  }
  installCommit() {
    const pool = this.app.get(DatabaseRuntime).pool,
      original = pool.withContext;
    pool.withContext = (checkout, work) => {
      const query = checkout.client.query;
      checkout.client.query = async (...args) => {
        const result = await query.apply(checkout.client, args);
        await failAfterSessionClose(this, checkout, args, result);
        await this.observeDenied(checkout, args, result, query);
        if (
          args[0] === 'COMMIT' &&
          this.arm?.mode === 'session-unknown-commit' &&
          this.arm.checkout === checkout
        ) {
          this.arm.mode = 'consumed';
          this.emit({ type: 'staged', stage: 'server-commit-client-ack-lost' });
          throw Object.assign(new Error('Synthetic commit acknowledgement loss'), {
            code: 'ECONNRESET',
          });
        }
        return result;
      };
      return original
        .call(pool, checkout, () => this.context.run(checkout, work))
        .finally(() => {
          checkout.client.query = query;
        });
    };
  }
  installRevoke() {
    const target = this.app.get(UserGroupPolicyChanges),
      original = target.apply;
    target.apply = async (scope, ...args) => {
      const result = await original.call(target, scope, ...args);
      if (
        this.arm?.mode === 'session-revoke-pause' &&
        this.arm.tenantId === scope.tenantId &&
        this.arm.actorId === this.binding(scope).actorId &&
        !this.arm.paused
      ) {
        this.arm.paused = true;
        await this.pauseInScope(scope, 'actual-revoke-before-commit');
      }
      return result;
    };
  }
}
