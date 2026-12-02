import assert from 'node:assert/strict';
import { sql } from 'drizzle-orm';
import { DATABASE, TenantDatabase } from '#platform/database/transaction';
import { serviceDatabase, serviceRequest } from './native-account-service-cases.js';
import {
  freshPolicyContext,
  policyRequest,
  type PolicyContext,
} from './native-inbound-policy-cases.js';
import type { NativeInboundServiceOperation } from '#modules/access';

function barrier() {
  let release = (): void => {
    throw Error('Uninitialized barrier');
  };
  const wait = new Promise<void>((resolve) => {
    release = resolve;
  });
  return {
    wait,
    release: () => {
      release();
    },
  };
}
async function waitBlocked(c: PolicyContext): Promise<void> {
  const deadline = Date.now() + 2000;
  while (Date.now() < deadline) {
    const result = await c.h.gateway.auth.database.admin.query(
      "SELECT pid FROM pg_stat_activity WHERE datname=current_database() AND state='idle in transaction' AND query LIKE 'SELECT pg_try_advisory_xact_lock%'",
    );
    if (result.rowCount) return;
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 10);
    });
  }
  throw Error('Expected actual PostgreSQL try-lock polling backend');
}
export async function policyLockCases(c: PolicyContext): Promise<void> {
  for (const rank of [10, 20]) {
    for (const operation of ['poll', 'ingest', 'committed_readback', 'ack'] as const) {
      await writerFirst(c, rank, operation);
      await serviceFirst(c, rank, operation);
    }
  }
}
async function writerFirst(
  base: PolicyContext,
  rank: number,
  operation: NativeInboundServiceOperation,
): Promise<void> {
  const c = await freshPolicyContext(base);
  const entered = barrier(),
    release = barrier();
  const request = await c.h.gateway.request(c.scenario);
  const writer = c.h.gateway.runner.run(
    {
      ...request,
      locks: serviceRequest(c).locks.map((lock) =>
        lock.rank === rank ? { ...lock, mode: 'exclusive' as const } : lock,
      ),
    },
    async (scope) => {
      entered.release();
      await release.wait;
      const db = c.h.gateway.app.get<TenantDatabase>(DATABASE).resolve(scope, c.scenario.actor);
      await db.execute(
        sql`UPDATE connections.accounts SET enabled=false WHERE id=${c.scenario.record.accountId}`,
      );
    },
  );
  await entered.wait;
  let worked = false;
  const reader = c.h.gateway.runner.run(serviceRequest(c), async (scope) => {
    worked = true;
    await c.policy.authorize(scope, c.proof, policyRequest(c, operation));
  });
  const rejected = assert.rejects(reader, { code: 'PROVIDER_INBOUND_UNAVAILABLE' });
  try {
    await waitBlocked(c);
  } finally {
    release.release();
  }
  await writer;
  await rejected;
  assert.equal(worked, false);
  c.results.push(
    operation + ' T' + String(rank) + ' writer first: actual waiter then fresh deny before work',
  );
}
async function serviceFirst(
  base: PolicyContext,
  rank: number,
  operation: NativeInboundServiceOperation,
): Promise<void> {
  const c = await freshPolicyContext(base);
  const request = await c.h.gateway.request(c.scenario);
  const entered = barrier(),
    release = barrier();
  const service = c.h.gateway.runner.run(serviceRequest(c), async (scope) => {
    const input = policyRequest(c, operation);
    const permission = await c.policy.authorize(scope, c.proof, input);
    await serviceDatabase(c, scope).execute(sql`SELECT 1`);
    entered.release();
    await release.wait;
    await c.policy.revalidate(scope, permission, input);
  });
  await entered.wait;
  const writer = c.h.gateway.runner.run(
    {
      ...request,
      locks: serviceRequest(c).locks.map((lock) =>
        lock.rank === rank ? { ...lock, mode: 'exclusive' as const } : lock,
      ),
    },
    async (scope) => {
      const db = c.h.gateway.app.get<TenantDatabase>(DATABASE).resolve(scope, c.scenario.actor);
      await db.execute(
        sql`UPDATE connections.accounts SET enabled=false WHERE id=${c.scenario.record.accountId}`,
      );
    },
  );
  try {
    await waitBlocked(c);
  } finally {
    release.release();
  }
  await service;
  await writer;
  await assert.rejects(c.h.gateway.runner.run(serviceRequest(c), () => Promise.resolve()));
  c.results.push(
    operation +
      ' T' +
      String(rank) +
      ' service first: actual waiter and committed boundary then deny',
  );
}
