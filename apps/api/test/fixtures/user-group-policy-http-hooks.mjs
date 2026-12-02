import { installGroupDeletionHooks } from './group-delete-http-hooks.mjs';
import { sql } from 'drizzle-orm';
import { DATABASE } from '../../dist/platform/database/transaction.js';
import { TransactionRunner } from '../../dist/platform/database/transaction-runner.js';
import {
  IdentityFacade,
  LocalMutationSessionFacade,
  LocalAuthenticationFacade,
} from '../../dist/modules/identity/index.js';
import { LocalSessionReader } from '../../dist/modules/identity/application/local-auth.js';
import {
  GroupGrantsRepository,
  GrantsStateRepository,
} from '../../dist/modules/access/application/groups-policy.js';
import { ConnectionFacade } from '../../dist/modules/connections/index.js';
import { AuditFacade } from '../../dist/modules/audit/index.js';
import { AuditRepository } from '../../dist/modules/audit/application/record-event.js';
import {
  UserGroupPolicyChanges,
  UserGroupPolicyHttpUseCase,
} from '../../dist/modules/administration/application/manage-user-group-policy.use-case.js';

import { AccountGroupPolicyEffects } from '../../dist/modules/administration/application/account-group-policy-changes.js';

export class UserPolicyHttpHooks {
  arm;
  sequence = 0;
  intents = new WeakMap();
  gates = [];
  constructor(app, emit) {
    this.app = app;
    this.emit = emit;
  }
  install() {
    installGroupDeletionHooks(this);
    this.installSessions();
    this.installBarriers();
    this.installBulk();
    this.installAccountRace();
    this.installAccountDiscovery();
    this.installAccountFinalCsrf();
    this.afterSql(GroupGrantsRepository, 'stageAccountGroups', 'account-groups');
    this.afterSql(GroupGrantsRepository, 'stageUserGroups', 'groups');
    this.afterSql(GrantsStateRepository, 'finalizeAuthorityChange', 'finalize');
    this.afterSql(IdentityFacade, 'updateMembership', 'identity');
    this.afterSql(AuditFacade, 'execute', 'audit-fatal');
    this.afterSql(AuditRepository, 'append', 'audit-savepoint');
  }
  setArm(input) {
    this.arm = { ...input, checked: false, paused: false, scope: undefined };
  }
  release() {
    for (const release of this.gates.splice(0)) release();
  }
  active(scope) {
    const binding = this.app.get(TransactionRunner).assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'exclusive',
    });
    return this.arm?.tenantId === scope.tenantId && this.arm.actorId === binding.actorId;
  }
  database(scope) {
    const binding = this.app.get(TransactionRunner).assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'exclusive',
    });
    return this.app.get(DATABASE).resolve(scope, binding);
  }
  async pause(type) {
    let timer;
    const waiting = new Promise((resolve, reject) => {
      this.gates.push(resolve);
      timer = setTimeout(() => reject(new Error('Policy barrier deadline')), 10000);
    });
    this.emit({ type });
    try {
      await waiting;
    } finally {
      clearTimeout(timer);
    }
  }
  afterSql(token, method, stage) {
    const target = this.app.get(token, { strict: false });
    const original = target[method];
    target[method] = async (scope, ...args) => {
      const result = await original.call(target, scope, ...args);
      if (this.arm?.mode === stage && this.active(scope)) {
        if ((stage === 'groups' || stage === 'account-groups') && result !== true)
          throw new Error('Actual group delta was not staged');
        if (stage === 'identity' && result.userId !== this.arm.targetId)
          throw new Error('Actual Identity SQL target mismatch');
        if (stage.startsWith('audit') && !['staged', 'duplicate_staged'].includes(result))
          throw new Error('Actual audit append did not stage');
        this.emit({ type: 'staged', stage });
        await this.database(scope).execute(sql`SELECT 1/0`);
      }
      return result;
    };
  }
  installSessions() {
    const sessions = this.app.get(LocalMutationSessionFacade);
    const prepare = sessions.prepare;
    sessions.prepare = async (...args) => {
      const intent = await prepare.apply(sessions, args);
      this.intents.set(intent, ++this.sequence);
      this.emit({ type: 'prepared', sequence: this.sequence });
      return intent;
    };
    const finish = sessions.finish;
    sessions.finish = (intent) => {
      finish.call(sessions, intent);
      let closed = false;
      try {
        sessions.proof(intent);
      } catch {
        closed = true;
      }
      this.emit({ type: 'finished', sequence: this.intents.get(intent), closed });
    };
    const revalidate = sessions.revalidate;
    sessions.revalidate = async (scope, intent) => {
      await revalidate.call(sessions, scope, intent);
      if (this.arm?.scope === scope) {
        this.arm.checked = true;
        this.emit({ type: 'consumer' });
      }
    };
  }
  installBarriers() {
    const changes = this.app.get(UserGroupPolicyChanges);
    const apply = changes.apply;
    changes.apply = async (scope, ...args) => {
      const result = await apply.call(changes, scope, ...args);
      if (this.arm?.mode === 'final-csrf' && this.active(scope)) {
        this.arm.scope = scope;
        this.emit({ type: 'staged', stage: 'business-audit' });
      }
      return result;
    };
    const reader = this.app.get(LocalSessionReader);
    const find = reader.findCurrent;
    reader.findCurrent = async (scope, binding, reference) => {
      const result = await find.call(reader, scope, binding, reference);
      if (
        this.arm?.checked &&
        this.arm.scope === scope &&
        !this.arm.paused &&
        this.arm.sessionId === reference.sessionId
      ) {
        if (!result) throw new Error('Final actual session not found');
        this.arm.paused = true;
        await this.pause('paused');
      }
      return result;
    };
    const workflow = this.app.get(UserGroupPolicyHttpUseCase);
    const run = workflow.withMutation;
    workflow.withMutation = async (headers, mode, work) => {
      if (this.arm?.mode === 'race' && mode === 'exclusive') await this.pause('discovered');
      return run.call(workflow, headers, mode, work);
    };
  }
  installAccountRace() {
    const grants = this.app.get(GroupGrantsRepository);
    const original = grants.stageAccountGroups;
    grants.stageAccountGroups = async (scope, ...args) => {
      const result = await original.call(grants, scope, ...args);
      if (this.arm?.mode === 'account-race' && this.active(scope)) {
        if (result !== true) throw new Error('Account group SQL delta absent');
        this.emit({ type: 'staged', stage: 'account-group-sql' });
        await this.pause('paused');
      }
      return result;
    };
  }
  installAccountDiscovery() {
    const runner = this.app.get(TransactionRunner);
    const original = runner.run;
    runner.run = async (plan, work) => {
      const selected =
        this.arm?.mode === 'account-discovery' &&
        plan.locks.some(
          (lock) =>
            lock.rank === 10 && lock.mode === 'exclusive' && lock.tenantId === this.arm.tenantId,
        );
      if (selected) {
        const actor = this.app.get(LocalAuthenticationFacade).resolve(plan.admission);
        if (actor.actorId !== this.arm.actorId) throw new Error('Account admission actor mismatch');
        await this.pause('discovered');
      }
      return original.call(runner, plan, work);
    };
  }
  installAccountFinalCsrf() {
    const target = this.app.get(AccountGroupPolicyEffects);
    const original = target.apply;
    target.apply = async (scope, ...args) => {
      const result = await original.call(target, scope, ...args);
      if (this.arm?.mode === 'account-final-csrf' && this.active(scope)) {
        this.arm.scope = scope;
        this.emit({ type: 'staged', stage: 'account-business-audit' });
      }
      return result;
    };
  }
  installBulk() {
    const identity = this.app.get(IdentityFacade);
    const members = identity.findMemberships;
    identity.findMemberships = async (scope, input) => {
      const result = await members.call(identity, scope, input);
      if (this.arm?.mode.startsWith('account-'))
        this.emit({
          type: 'bulk',
          stage: 'identity',
          count: input.userIds.length,
          ranks: scope.locks.map((lock) => lock.rank),
        });
      return result;
    };
    const owner = this.app.get(ConnectionFacade);
    const find = owner.findPolicyAccounts;
    owner.findPolicyAccounts = async (scope, request) => {
      const result = await find.call(owner, scope, request);
      this.emit({
        type: 'bulk',
        count: request.accountIds.length,
        ranks: scope.locks.map((lock) => lock.rank),
      });
      return result;
    };
  }
}
