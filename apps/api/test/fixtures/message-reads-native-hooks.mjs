import { DialogListReader } from '../../dist/modules/messaging/application/dialog-list.js';
import { sql } from 'drizzle-orm';
import { sqlState } from '../../dist/platform/database/transaction.js';
import { ConnectionFacade } from '../../dist/modules/connections/index.js';
import { HistoryNativeHooks } from './history-native-hooks.mjs';
import { LocalAuthenticationFacade } from '../../dist/modules/identity/index.js';
import { AccessFacade, SessionResourceAuthorityFacade } from '../../dist/modules/access/index.js';
import { TransactionRunner } from '../../dist/platform/database/transaction-runner.js';
import { MessageReadRepository } from '../../dist/modules/messaging/application/message-reads.js';
import { DialogSessionRepository } from '../../dist/modules/messaging/application/dialog-session.repository.js';
import { DialogTransferRepository } from '../../dist/modules/messaging/application/dialog-transfer.js';
export class MessageReadsHooks extends HistoryNativeHooks {
  releaseWriter = () => undefined;
  install() {
    this.captureLocks();
    const lists = this.app.get(DialogListReader),
      snapshot = lists.snapshot.bind(lists);
    lists.snapshot = async (scope, ...args) => {
      const result = await snapshot(scope, ...args);
      if (this.matches(scope, 'pause-list')) await this.pause(scope);
      return result;
    };
    this.after(
      this.app.get(MessageReadRepository),
      'insert',
      (args) => args[0].permission.resource.subjectId,
      'pause-read',
    );
    this.after(
      this.app.get(DialogSessionRepository),
      'apply',
      (args) => args[0].before.id,
      'pause-session',
    );
    this.after(
      this.app.get(DialogTransferRepository),
      'stage',
      (args) => args[0].subject.id,
      'pause-transfer',
    );
    const runner = this.app.get(TransactionRunner),
      run = runner.run.bind(runner);
    runner.run = async (request, work) => {
      const result = await run(request, work);
      if (request.operationId === 'message:read:discover' && this.arm?.mode === 'pause-discovery') {
        const target = request.locks.some(
          (lock) => lock.resourceId === this.arm.subjectId && lock.tenantId === this.arm.tenantId,
        );
        if (target) {
          this.arm = null;
          const gate = new Promise((resolve) => {
            this.releaseRead = resolve;
          });
          this.emit({ type: 'paused', stage: 'discovery-committed' });
          await gate;
        }
      }
      return result;
    };
  }
  after(owner, method, subject, mode) {
    const original = owner[method].bind(owner);
    owner[method] = async (scope, ...args) => {
      const result = await original(scope, ...args);
      if (this.arm?.tenantId !== scope.tenantId || subject(args) !== this.arm.subjectId)
        return result;
      if (mode === 'pause-read' && this.arm.mode === 'fault-read') {
        this.arm = null;
        try {
          await this.connection(scope).execute(sql`SELECT 1 / 0`);
        } catch (error) {
          this.emit({ type: 'fault', code: sqlState(error) });
          throw error;
        }
        throw new Error('Expected actual SQL fault');
      }
      if (this.arm.mode === mode) await this.pause(scope);
      return result;
    };
  }
  installResponse(app) {
    app.use((request, response, next) => {
      const end = response.end;
      response.end = (...args) => {
        if (
          this.arm?.mode === 'drop-response' &&
          request.originalUrl === '/api/v1/subjects/' + this.arm.subjectId + '/read' &&
          response.statusCode === 200
        ) {
          this.arm = null;
          response.destroy();
          this.emit({ type: 'dropped' });
          return response;
        }
        return end.apply(response, args);
      };
      next();
    });
  }
  async hold(input) {
    const auth = this.app.get(LocalAuthenticationFacade),
      runner = this.app.get(TransactionRunner);
    const proof = await auth.verifyCookie(input.cookie.replace(/^mb_session=/u, ''));
    const binding = auth.resolve(proof);
    if (binding.tenantId !== input.tenantId) throw new Error('Wrong own tenant');
    const locks = [
      {
        rank: 10,
        namespace: 'tenant-authority',
        tenantId: input.tenantId,
        resourceId: input.tenantId,
        mode: input.mode === 'authority' ? 'exclusive' : 'shared',
      },
      {
        rank: 20,
        namespace: 'connections-account',
        tenantId: input.tenantId,
        resourceId: input.accountId,
        mode: input.mode === 'account' ? 'exclusive' : 'shared',
      },
      {
        rank: 30,
        namespace: 'messaging-subject',
        tenantId: input.tenantId,
        resourceId: input.subjectId,
        mode: 'exclusive',
      },
    ];
    if (input.mode === 'account') {
      await runner.run(
        {
          admission: proof,
          operationId: 'read-fixture:account-discovery',
          locks: locks.filter((key) => key.rank !== 20),
        },
        async (scope) => {
          await this.requireSubject(scope, proof, input);
        },
      );
    }
    const heldLocks = input.mode === 'account' ? locks.filter((key) => key.rank !== 30) : locks;
    await runner.run(
      { admission: proof, operationId: 'read-fixture:hold', locks: heldLocks },
      async (scope) => {
        if (input.mode !== 'account') await this.requireSubject(scope, proof, input);
        const account = await this.app.get(ConnectionFacade).findCurrent(scope, input.accountId);
        if (!account || account.tenantId !== scope.tenantId)
          throw new Error('Missing actual account');
        const pid = await this.pid(scope);
        const gate = new Promise((resolve) => {
          this.releaseWriter = resolve;
        });
        this.emit({ type: 'held', pid });
        await gate;
        for (const lock of heldLocks) runner.assertActive(scope, lock);
        await auth.revalidate(scope, proof);
      },
    );
    this.emit({ type: 'writer-done' });
  }
  async requireSubject(scope, proof, input) {
    const context = await this.app
      .get(AccessFacade)
      .resolveCurrentContext(scope, { kind: 'local_cookie', proof });
    const loaded = await this.app.get(DialogSessionRepository).load(scope, input.subjectId);
    if (!loaded) throw new Error('Missing own subject');
    const authority = this.app.get(SessionResourceAuthorityFacade);
    const permission = await authority.authorizeReplay(scope, context, loaded.proof, {
      expectedGeneration: loaded.subject.dialogGeneration,
    });
    const current = await authority.revalidateReplay(scope, permission);
    if (!current.resource.conversationAccountIds.includes(input.accountId))
      throw new Error('Account not in actual subject');
  }
}
