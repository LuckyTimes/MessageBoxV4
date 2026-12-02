import { sql } from 'drizzle-orm';
import { DATABASE } from '../../dist/platform/database/transaction.js';
import { TransactionRunner } from '../../dist/platform/database/transaction-runner.js';
import {
  PostgresAdvisoryLocks,
  normalizeLocks,
} from '../../dist/platform/database/advisory-lock.adapter.js';
import { IdentityFacade, MembershipSelfChangeFacade } from '../../dist/modules/identity/index.js';
import { AuditRepository } from '../../dist/modules/audit/application/record-event.js';
import { LocalAuthActivationWorkflow } from '../../dist/modules/identity/infrastructure/local-auth-activation.adapter.js';
import { DrizzleLocalAuthRepository } from '../../dist/modules/identity/infrastructure/persistence/drizzle-local-auth.repository.js';

function current(ctx, userId, tenantId) {
  const arm = ctx.arm;
  return arm?.userId === userId && arm.tenantId === tenantId ? arm : undefined;
}
function connection(ctx, scope) {
  const binding = ctx.runner.assertActive(scope, {
    rank: 10,
    namespace: 'tenant-authority',
    tenantId: scope.tenantId,
    resourceId: scope.tenantId,
    mode: 'shared',
  });
  return ctx.database.resolve(scope, binding);
}
async function pause(ctx, arm, type, extra = {}) {
  arm.paused = true;
  let timer;
  const pending = new Promise((resolve, reject) => {
    ctx.release = resolve;
    timer = setTimeout(() => reject(new Error('Owned revocation fixture barrier expired')), 4000);
  });
  ctx.send({ type, ...extra });
  try {
    await pending;
  } finally {
    clearTimeout(timer);
    ctx.release = undefined;
    ctx.arm = undefined;
  }
}
function identityFault(ctx, target) {
  const original = target.revokeSessions;
  target.revokeSessions = async function (scope, input) {
    const result = await original.call(this, scope, input);
    const arm = current(ctx, result.userId, scope.tenantId);
    if (arm?.mode === 'poststate-sql') {
      ctx.arm = undefined;
      ctx.send({ type: 'poststate-written', userId: result.userId });
      await connection(ctx, scope).execute(sql`SELECT 1/0`);
    }
    return result;
  };
  ctx.restore.push(() => {
    target.revokeSessions = original;
  });
}
function auditFault(ctx, target) {
  const original = target.append;
  target.append = async function (scope, binding, event) {
    const arm = current(ctx, event.entityId, binding.tenantId);
    if (arm?.mode === 'audit-sql' && event.action === 'admin.change') {
      ctx.arm = undefined;
      ctx.send({ type: 'audit-savepoint-entered', userId: event.entityId });
      await connection(ctx, scope).execute(sql`SELECT 1/0`);
    }
    return original.call(this, scope, binding, event);
  };
  ctx.restore.push(() => {
    target.append = original;
  });
}
function receiptFault(ctx, target) {
  const original = target.requireTerminalContext;
  target.requireTerminalContext = async function (scope, receipt) {
    const result = await original.call(this, scope, receipt);
    const arm = current(ctx, result.userId, scope.tenantId);
    if (!arm || !['final-csrf', 'final-expiry'].includes(arm.mode)) return result;
    arm.receipts += 1;
    if (arm.receipts !== 5) return result;
    if (arm.mode === 'final-csrf') {
      await pause(ctx, arm, 'final-csrf-ready', { sessionId: arm.sessionId });
    } else {
      await pause(ctx, arm, 'final-receipt-ready', { sessionId: arm.sessionId });
    }
    return result;
  };
  ctx.restore.push(() => {
    target.requireTerminalContext = original;
  });
}
function preparedLogin(ctx, target) {
  const original = target.prepare;
  target.prepare = async function (...args) {
    const result = await original.apply(this, args);
    const binding = target.resolve(result.intent);
    const arm = current(ctx, binding.actorId, binding.tenantId);
    if (arm?.mode === 'login-prepared' && !arm.paused)
      await pause(ctx, arm, 'login-prepared', { userId: binding.actorId });
    return result;
  };
  ctx.restore.push(() => {
    target.prepare = original;
  });
}
function issuedLogin(ctx, target) {
  const original = target.issue;
  target.issue = async function (scope, input) {
    await original.call(this, scope, input);
    const arm = current(ctx, input.member.userId, input.member.tenantId);
    if (arm?.mode === 'login-issued' && !arm.paused)
      await pause(ctx, arm, 'login-issued', {
        userId: input.member.userId,
        sessionId: input.sessionId,
      });
  };
  ctx.restore.push(() => {
    target.issue = original;
  });
}
function deniedLock(args, key, result) {
  const checks = [
    args[0] === 'SELECT pg_try_advisory_xact_lock($1,$2) AS acquired',
    args[1]?.[0] === key.first,
    args[1]?.[1] === key.second,
    result.rows[0]?.acquired === false,
  ];
  return checks.every((value) => value);
}
function lockObserver(ctx) {
  const original = PostgresAdvisoryLocks.prototype.acquire;
  PostgresAdvisoryLocks.prototype.acquire = async function (client, plan, options) {
    const arm = ctx.arm;
    const key =
      arm?.mode === 'login-issued' && arm.paused
        ? normalizeLocks(
            [
              {
                rank: 10,
                namespace: 'tenant-authority',
                tenantId: arm.tenantId,
                resourceId: arm.tenantId,
                mode: 'exclusive',
              },
            ],
            arm.tenantId,
          )[0]
        : undefined;
    if (
      !key ||
      !plan.some((item) => item.exclusive && item.first === key.first && item.second === key.second)
    )
      return original.call(this, client, plan, options);
    const query = client.query;
    client.query = async function (...args) {
      const result = await query.apply(this, args);
      if (ctx.arm === arm && !arm.blocked && deniedLock(args, key, result)) {
        arm.blocked = true;
        ctx.send({ type: 'revoke-lock-blocked', acquired: false });
      }
      return result;
    };
    try {
      return await original.call(this, client, plan, options);
    } finally {
      client.query = query;
    }
  };
  ctx.restore.push(() => {
    PostgresAdvisoryLocks.prototype.acquire = original;
  });
}
export function installRevocationHooks(app, send) {
  const ctx = {
    database: app.get(DATABASE),
    runner: app.get(TransactionRunner),
    send,
    arm: undefined,
    release: undefined,
    restore: [],
  };
  identityFault(ctx, app.get(IdentityFacade, { strict: false }));
  auditFault(ctx, app.get(AuditRepository, { strict: false }));
  receiptFault(ctx, app.get(MembershipSelfChangeFacade, { strict: false }));
  preparedLogin(ctx, app.get(LocalAuthActivationWorkflow, { strict: false }));
  issuedLogin(ctx, app.get(DrizzleLocalAuthRepository, { strict: false }));
  lockObserver(ctx);
  return {
    arm(input) {
      ctx.arm = { ...input, receipts: 0, paused: false, blocked: false };
    },
    release() {
      ctx.release?.();
    },
    close() {
      ctx.release?.();
      for (const restore of ctx.restore.toReversed()) restore();
    },
  };
}
