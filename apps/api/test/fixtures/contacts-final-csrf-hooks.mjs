import { sql } from 'drizzle-orm';
import { DATABASE } from '../../dist/platform/database/transaction.js';
import { TransactionRunner } from '../../dist/platform/database/transaction-runner.js';
import { LocalMutationSessionFacade } from '../../dist/modules/identity/index.js';
import { LocalSessionReader } from '../../dist/modules/identity/application/local-auth.js';
import { CreateContactOperation } from '../../dist/modules/messaging/application/create-contact.operation.js';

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

async function staged(ctx, scope, contact, input) {
  const result = await connection(ctx, scope).execute(sql`
    SELECT
      (SELECT count(*)::int FROM messaging.subjects
       WHERE tenant_id=${scope.tenantId}::uuid AND id=${contact.id}::uuid) AS subjects,
      (SELECT count(*)::int FROM messaging.contacts
       WHERE tenant_id=${scope.tenantId}::uuid AND id=${contact.id}::uuid) AS contacts,
      (SELECT count(*)::int FROM audit.events
       WHERE tenant_id=${scope.tenantId}::uuid AND entity_id=${contact.id}::uuid
         AND correlation_id=${input.correlationId}::uuid AND action='contact.create') AS audits
  `);
  const counts = result.rows[0];
  if (counts?.subjects !== 1 || counts.contacts !== 1 || counts.audits !== 1)
    throw new Error('Actual contact business/audit writes did not stage');
  ctx.send({
    type: 'business-audit-complete',
    id: contact.id,
    correlationId: input.correlationId,
    ...counts,
  });
}

async function pause(ctx) {
  let timer;
  const waiting = new Promise((resolve, reject) => {
    ctx.release = resolve;
    timer = setTimeout(() => reject(new Error('Contact final session barrier expired')), 6000);
  });
  ctx.send({ type: 'runner-final-session-read' });
  try {
    await waiting;
  } finally {
    clearTimeout(timer);
    ctx.release = undefined;
  }
}

function observeBusiness(ctx, target) {
  const original = target.execute;
  target.execute = async function (scope, proof, input) {
    const contact = await original.call(this, scope, proof, input);
    const arm = ctx.arm;
    if (arm?.tenantId === scope.tenantId && arm.actorId === input.binding.actorId) {
      if (arm.scope) throw new Error('Contact fixture arm already used');
      arm.scope = scope;
      await staged(ctx, scope, contact, input);
    }
    return contact;
  };
  ctx.restore.push(() => {
    target.execute = original;
  });
}

function observeConsumer(ctx, target) {
  const original = target.revalidate;
  target.revalidate = async function (scope, intent) {
    await original.call(this, scope, intent);
    if (ctx.arm?.scope === scope) {
      ctx.arm.checked = true;
      ctx.send({ type: 'consumer-csrf-complete' });
    }
  };
  ctx.restore.push(() => {
    target.revalidate = original;
  });
  const finish = target.finish;
  target.finish = function (intent) {
    finish.call(this, intent);
    if (ctx.arm?.checked) {
      ctx.send({ type: 'intent-finished' });
      ctx.arm = undefined;
    }
  };
  ctx.restore.push(() => {
    target.finish = finish;
  });
}

function observeFinalSession(ctx, target) {
  const original = target.findCurrent;
  target.findCurrent = async function (scope, binding, reference) {
    const current = await original.call(this, scope, binding, reference);
    const arm = ctx.arm;
    if (
      arm?.checked &&
      arm.scope === scope &&
      !arm.paused &&
      arm.sessionId === reference.sessionId &&
      arm.tenantId === binding.tenantId
    ) {
      if (!current) throw new Error('Original final session query returned no session');
      arm.paused = true;
      await pause(ctx);
    }
    return current;
  };
  ctx.restore.push(() => {
    target.findCurrent = original;
  });
}

export function installContactsFinalCsrfHooks(app, send) {
  const ctx = {
    database: app.get(DATABASE),
    runner: app.get(TransactionRunner),
    send,
    arm: undefined,
    release: undefined,
    restore: [],
  };
  observeBusiness(ctx, app.get(CreateContactOperation, { strict: false }));
  observeConsumer(ctx, app.get(LocalMutationSessionFacade, { strict: false }));
  observeFinalSession(ctx, app.get(LocalSessionReader, { strict: false }));
  return {
    arm(input) {
      if (ctx.arm) throw new Error('Contact fixture already armed');
      ctx.arm = { ...input, scope: undefined, checked: false, paused: false };
    },
    release() {
      if (!ctx.release) throw new Error('Contact fixture is not paused');
      ctx.release();
    },
    close() {
      ctx.release?.();
      for (const restore of ctx.restore.toReversed()) restore();
    },
  };
}
