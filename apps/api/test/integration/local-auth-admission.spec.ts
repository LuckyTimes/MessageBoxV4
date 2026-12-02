import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  openLocalAuthFixture,
  type LocalAuthFixture,
  type LocalAuthScenario,
} from '../fixtures/local-auth.js';
let fixture: LocalAuthFixture | undefined;
function current(): LocalAuthFixture {
  if (!fixture) throw new Error('Fixture missing');
  return fixture;
}
function execute(
  scenario: LocalAuthScenario,
  proof: unknown,
  work: (scope: TransactionScope) => Promise<void>,
) {
  return current().services.runner.run(
    {
      admission: proof,
      operationId: randomUUID(),
      locks: [
        {
          rank: 10,
          namespace: 'tenant-authority',
          tenantId: scenario.tenantId,
          resourceId: scenario.tenantId,
          mode: 'shared',
        },
      ],
    },
    work,
  );
}
async function deniedAfterChange(statement: string): Promise<void> {
  const scenario = await current().seed();
  const proof = await current().services.authentication.verifyCookie(scenario.cookie);
  await current().database.admin.query(statement, [scenario.tenantId]);
  let invoked = false;
  await expect(
    execute(scenario, proof, () => {
      invoked = true;
      return Promise.resolve();
    }),
  ).rejects.toThrow();
  expect(invoked).toBe(false);
}
describe('actual session admission and commit freshness', () => {
  beforeAll(async () => {
    fixture = await openLocalAuthFixture();
  });
  afterAll(async () => {
    await fixture?.close();
  });
  it('admits live cookie through current membership workspace and session readers', async () => {
    const scenario = await current().seed();
    let calls = 0;
    await current().run(scenario, 'shared', async (scope, proof) => {
      await current().services.authentication.revalidate(scope, proof);
      expect(scope.tenantId).toBe(scenario.tenantId);
      calls += 1;
    });
    expect(calls).toBe(1);
  });
  it('rejects forged and cloned objects before business work', async () => {
    const scenario = await current().seed();
    const real = await current().services.authentication.verifyCookie(scenario.cookie);
    let calls = 0;
    for (const proof of [{ tenantId: scenario.tenantId, actorId: scenario.actorId }, { ...real }]) {
      await expect(
        execute(scenario, proof, () => {
          calls += 1;
          return Promise.resolve();
        }),
      ).rejects.toThrow();
    }
    expect(calls).toBe(0);
  });
  it('denies transfer of real proof to another tenant lock plan', async () => {
    const scenario = await current().seed();
    const other = await current().seed();
    const proof = await current().services.authentication.verifyCookie(scenario.cookie);
    let invoked = false;
    await expect(
      execute(other, proof, () => {
        invoked = true;
        return Promise.resolve();
      }),
    ).rejects.toThrow();
    expect(invoked).toBe(false);
  });
  it.each([
    [
      'revocation',
      'UPDATE identity.local_auth_sessions SET revoked_at=clock_timestamp() WHERE tenant_id=$1',
    ],
    [
      'expiration',
      "UPDATE identity.local_auth_sessions SET expires_at=created_at+interval '1 microsecond' WHERE tenant_id=$1",
    ],
    [
      'substituted session',
      'UPDATE identity.local_auth_sessions SET id=gen_random_uuid() WHERE tenant_id=$1',
    ],
    ['disabled membership', 'UPDATE identity.memberships SET enabled=false WHERE tenant_id=$1'],
    [
      'membership revision',
      'UPDATE identity.memberships SET membership_revision=membership_revision+1 WHERE tenant_id=$1',
    ],
    [
      'credential revision',
      'UPDATE identity.password_credentials SET credential_revision=credential_revision+1 WHERE tenant_id=$1',
    ],
    [
      'workspace suspension',
      "UPDATE workspaces.workspaces SET state='suspended',lifecycle_revision=2 WHERE id=$1",
    ],
  ])('rejects changed current facts: %s', async (_name, statement) => {
    await deniedAfterChange(statement);
  });
  it('denies retained proof revalidation on a closed scope', async () => {
    const scenario = await current().seed();
    let captured: { scope: TransactionScope; proof: object } | undefined;
    await current().run(scenario, 'shared', (scope, proof) => {
      captured = { scope, proof };
      return Promise.resolve();
    });
    if (!captured) throw new Error('Scope not captured');
    await expect(
      current().services.authentication.revalidate(captured.scope, captured.proof),
    ).rejects.toThrow();
  });
  it('rolls back mutation when session expires during held work before COMMIT', async () => {
    const scenario = await current().seed();
    await current().database.admin.query(
      "UPDATE identity.local_auth_sessions SET expires_at=clock_timestamp()+interval '2 seconds' WHERE id=$1",
      [scenario.sessionId],
    );
    let invoked = false;
    await expect(
      current().run(scenario, 'shared', async (scope, proof) => {
        const binding = current().services.authentication.resolve(proof);
        const connection = current().services.tenantDatabase.resolve(scope, binding);
        await connection.execute(
          sql`UPDATE identity.users SET name='must rollback' WHERE id=${scenario.actorId}`,
        );
        invoked = true;
        await connection.execute(sql`SELECT pg_sleep(2.2)`);
      }),
    ).rejects.toThrow();
    expect(invoked).toBe(true);
    const row = await current().database.admin.query<{ name: string }>(
      'SELECT name FROM identity.users WHERE id=$1',
      [scenario.actorId],
    );
    expect(row.rows[0]?.name).toBe('Local auth actor');
  });
});
