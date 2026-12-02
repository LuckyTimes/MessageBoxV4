import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import {
  serviceDatabase,
  serviceRequest,
  type ServiceContext,
} from './native-account-service-cases.js';

export async function protectedColumnCases(c: ServiceContext): Promise<void> {
  for (const kind of ['native', 'cutoff']) await protectedRollback(c, kind);
}
async function protectedRollback(c: ServiceContext, kind: string): Promise<void> {
  const admin = c.h.gateway.auth.database.admin;
  const accountId = c.scenario.record.accountId;
  const before = await admin.query<{ native_binding: object; cutoff: string }>(
    'SELECT native_binding,accept_messages_after::text AS cutoff FROM connections.accounts WHERE id=$1',
    [accountId],
  );
  const original = before.rows[0];
  assert(original);
  const markerId = randomUUID();
  try {
    await assert.rejects(
      c.h.gateway.runner.run(serviceRequest(c), async (scope) => {
        await serviceDatabase(c, scope).execute(
          sql`INSERT INTO fixture_transaction.records(tenant_id,id,amount) VALUES(${c.scenario.actor.tenantId},${markerId},1)`,
        );
        await mutateProtected(c, kind);
      }),
      { code: 'PROVIDER_INBOUND_UNAVAILABLE' },
    );
    const marker = await admin.query(
      'SELECT id FROM fixture_transaction.records WHERE tenant_id=$1 AND id=$2',
      [c.scenario.actor.tenantId, markerId],
    );
    assert.equal(marker.rowCount, 0);
    c.results.push(
      'pre-COMMIT actual protected ' +
        kind +
        ' change rejects and rolls back staged marker; grants unchanged',
    );
  } finally {
    await admin.query(
      'UPDATE connections.accounts SET native_binding=$1,accept_messages_after=$2 WHERE id=$3',
      [original.native_binding, original.cutoff, accountId],
    );
    await admin.query('DELETE FROM fixture_transaction.records WHERE tenant_id=$1 AND id=$2', [
      c.scenario.actor.tenantId,
      markerId,
    ]);
  }
}

async function mutateProtected(c: ServiceContext, kind: string): Promise<void> {
  if (kind === 'native') {
    await c.h.gateway.auth.database.admin.query(
      "UPDATE connections.accounts SET native_binding=jsonb_set(native_binding, '{nativeAccountId}', '\"changed\"') WHERE id=$1",
      [c.scenario.record.accountId],
    );
  } else {
    await c.h.gateway.auth.database.admin.query(
      "UPDATE connections.accounts SET accept_messages_after=accept_messages_after+interval '1 microsecond' WHERE id=$1",
      [c.scenario.record.accountId],
    );
  }
}
